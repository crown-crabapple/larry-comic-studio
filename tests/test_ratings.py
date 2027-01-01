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
recipe = extract(recipes, {"_story_rating", "panel_background", "story_cast"},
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
