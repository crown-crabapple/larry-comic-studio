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
klein = next(ast.literal_eval(node.value) for node in ast.parse(recipes.read_text(encoding="utf-8")).body
             if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", None) == "KLEIN")
bank = MagicMock()
bank.project = {"prompt": {"quality_pos": "quality", "quality_neg": "blur"}}
bank.assemble_location.return_value = {"plate": None}
bank.location_ids.return_value = ["loc"]
recipe = extract(recipes, {"_story_rating", "panel_background", "story_cast", "story_canvas", "story_models", "story_klein", "_klein_graph", "_klein_missing", "story_people", "_story_refs"},
                 _story_cast_list=lambda: [], _workflows=lambda: SimpleNamespace(saved=lambda: []), Bank=lambda _: bank, BANK_ROOT="", KLEIN=klein, _story_image=lambda ref, b: "example")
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
    assert recipe.story_models() == {"default":"base", "checkpoints":models["checkpoints"], "missing":[],
                                     "kleinMissing":[name for _, name in klein], "workflows":[], "cast":[]}
    try:
        recipe.story_klein("loc", "city")
    except ValueError as exc:
        assert "missing" in str(exc)
    else:
        raise AssertionError("Missing FLUX.2 Klein files accepted")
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
    for kind, name in klein:
        models.setdefault(kind, []).append(name)
    assert recipe.story_models()["kleinMissing"] == []
    plain = recipe.story_klein("loc", "Manga, Noir\ncity\nSingle comic panel, no text or lettering", rating="PG-13", seed=7)["prompt"]
    words = plain["positive"]["inputs"]["text"]
    assert "city" in words and profiles["PG-13"]["positive"] in words
    assert words.startswith("city") and "drawn as manga, noir artwork" in words
    assert "panel" not in words.lower() and "lettering" not in words and "blood" not in words     # the model draws what it reads
    assert plain["guider"]["inputs"]["positive"] == ["positive", 0] and plain["noise"]["inputs"]["noise_seed"] == 7
    assert plain["latent"]["inputs"]["width"] == 512
    assert plain["out"]["inputs"]["filename_prefix"].startswith("comic_studio/layers/")
    two = recipe.story_klein("loc", "city", [{"name": "Mara"}, {"name": "Leo"}])["prompt"]
    assert "Leo is the person in image 2" in two["positive"]["inputs"]["text"]
    assert two["guider"]["inputs"]["positive"] == ["pos1", 0] and two["pos1"]["inputs"]["conditioning"] == ["pos0", 0]
    for graph in (plain, two):                          # every link points at a node in the graph
        assert all(v[0] in graph for n in graph.values() for v in n["inputs"].values() if isinstance(v, list))
    for bad in (dict(location="other"), dict(location="loc", references=[{"name": "x"}] * 5),
                dict(location="loc", rating="typo")):
        try:
            recipe.story_klein(prompt="city", **bad)
        except ValueError:
            continue
        raise AssertionError(f"Accepted {bad}")
    graph = recipe.story_people("a_klein_00001_.png", "comic_studio\\layers")["prompt"]
    assert graph["image"]["inputs"]["image"] == "comic_studio/layers/a_klein_00001_.png [output]"
    assert all(v[0] in graph for n in graph.values() for v in n["inputs"].values() if isinstance(v, list))
    for bad in (("../secret.png",), ("a.png", "../.."), ("a.png", "", "etc"), ("/etc/passwd",)):
        try:
            recipe.story_people(*bad)
        except ValueError:
            continue
        raise AssertionError(f"Accepted {bad}")
print("PASS model inventory, Qwen canvas graph, checkpoint selection and missing files")
