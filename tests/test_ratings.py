"""Check prompts and graphs without sending prose or running a GPU job."""
import ast
import asyncio
import json
import os
from pathlib import Path
import re
import sys
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

root = Path(__file__).resolve().parents[1]
recipes = root / "pipeline" / "recipes.py"
profiles = json.loads((recipes.parent / "story_ratings.json").read_text(encoding="utf-8"))


def extract(path, names, **env):
    tree = ast.parse(path.read_text(encoding="utf-8"))
    tree.body = [node for node in tree.body if getattr(node, "name", None) in names]
    env.update(__file__=str(path), os=os, json=json, _re=re)
    exec(compile(tree, str(path), "exec"), env)
    return SimpleNamespace(**env)


async def capture(session, url, secret, payload):
    session.append(payload["messages"][0]["content"])
    return {"choices": [{"message": {"content": "{}"}}]}


api = extract(root / "larry_api.py", {"direct"}, call=capture, _url=str,
              _current=lambda service: dict(url="local", secret="", model="test"))
bank = MagicMock()
bank.project = {"prompt": {"quality_pos": "quality", "quality_neg": "blur"}}
bank.assemble_location.return_value = {"plate": None}
bank.location_ids.return_value = ["loc"]
recipe = extract(recipes, {"_story_rating", "panel_background", "story_cast", "story_canvas", "story_models"},
                 Bank=lambda _: bank, BANK_ROOT="", _story_image=lambda ref, b: "example")
image = MagicMock()
image.open.return_value.__enter__.return_value.size = (512, 512)
modules = {"creator": SimpleNamespace(route_assets=lambda graph: graph),
           "PIL": SimpleNamespace(Image=image),
           "qwen_edit": SimpleNamespace(edit_graph=lambda prompt, *a, **kw: prompt)}
with patch.dict(sys.modules, modules):
    for rating, profile in profiles.items():
        messages = []
        asyncio.run(api.direct(messages, {"spec": {"count": 1, "rating": rating}}))
        assert profile["guide"] in messages[0]
        graph = recipe.panel_background("loc", "shot", storyboard=True, rating=rating)["prompt"]
        pos, neg = [graph[k]["inputs"]["text"] for k in ("po", "ne")]
        assert profile["positive"] in pos and profile["negative"] in neg
        if rating == "Unrated":
            assert pos == "quality, shot" and neg == "blur, text, watermark, speech bubble, lettering, comic grid"
        cast = recipe.story_cast("loc", "shot", [{"name": "Pilot"}], rating=rating)
        assert profile["guide"] in cast["prompt"]
    try:
        recipe.panel_background("loc", storyboard=True, rating="typo")
    except ValueError:
        pass
    else:
        raise AssertionError("Unknown profile accepted")
print("PASS all audience targets for AI writing, background and cast rendering")

models = {"unet_gguf": ["edit.gguf"], "vae": ["vae"], "text_encoders": ["clip"],
          "loras": ["speed"], "checkpoints": ["base", "ink.safetensors"]}
bank.project["generation"] = {"checkpoint": "base"}
modules["folder_paths"] = SimpleNamespace(folder_names_and_paths=models, get_filename_list=models.get)
with patch.dict(sys.modules, modules):
    import runpy
    modules["creator"].queue = None
    edit = runpy.run_path(str(recipes.parent / "qwen_edit.py"))
    modules["qwen_edit"].edit_graph = edit["edit_graph"]
    modules["qwen_edit"].QWEN = dict(unet_gguf="edit.gguf", clip="clip", vae="vae", lightning={4:"speed"})
    assert recipe.story_models() == {"default":"base", "checkpoints":models["checkpoints"], "missing":[]}
    models["vae"].clear()
    assert recipe.story_models()["missing"] == ["vae"]
    canvas = recipe.story_canvas("loc", "city", rating="PG")["prompt"]
    assert canvas["canvas"]["class_type"] == "EmptyImage"
    assert canvas["11"]["inputs"]["image"] == ["canvas", 0]
    assert "city" in canvas["20"]["inputs"]["prompt"]
    assert profiles["PG"]["guide"] in canvas["20"]["inputs"]["prompt"]
    assert canvas["33"]["inputs"]["filename_prefix"].startswith("comic_studio/layers/")
    for name in (None, "ink.safetensors"):
        graph = recipe.panel_background("loc", storyboard=True, checkpoint=name)["prompt"]
        assert graph["ck"]["inputs"]["ckpt_name"] == (name or ["set", 0])
    try:
        recipe.panel_background("loc", storyboard=True, checkpoint="missing.safetensors")
    except ValueError:
        pass
    else:
        raise AssertionError("Unavailable checkpoint accepted")
print("PASS model inventory, Qwen canvas graph, checkpoint selection and missing files")
