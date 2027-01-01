"""Check uploaded reference pictures: storage, which ones a shot uses, and the words that go with them."""
import io
import os
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace as NS

root = Path(__file__).resolve().parents[1]
home = tempfile.TemporaryDirectory()
os.environ["COMIC_BANK"] = home.name
sys.path[:0] = [str(root / "tests"), str(root / "pipeline")]
sys.dont_write_bytecode = True
from PIL import Image
import library as L


def picture(color="red", size=(64, 96), mode="RGB", kind="PNG"):
    f = io.BytesIO()
    Image.new(mode, size, color).save(f, kind)
    f.seek(0)
    return f


def refused(words, work):
    try:
        work()
    except ValueError as e:
        assert words in str(e), e
        return
    raise AssertionError("Accepted: " + words)


os.makedirs(os.path.join(L.ASSETS, "character", "mara"))
L._ysave(os.path.join(L.ASSETS, "character", "mara", "asset.yaml"), {"kind": "character", "id": "mara", "name": "Mara"})
os.makedirs(os.path.join(L.ASSETS, "item", "flask"))
L._ysave(os.path.join(L.ASSETS, "item", "flask", "asset.yaml"), {"kind": "item", "id": "flask", "name": "Flask"})

a = L.upload_ref("character", "mara", picture(kind="JPEG"), "sheet")
assert not a.get("preview") and not L.story_pictures(a)                  # a whole sheet is kept but never used in a shot
L.upload_ref("character", "mara", picture("blue"), "body", make_main=True, keep_clothes=True)
L.upload_ref("character", "mara", picture("green"), "body")
a = L.upload_ref("character", "mara", picture((0, 0, 0, 0), mode="RGBA"), "face", keep_clothes=True)
assert L.story_pictures(a) == [("body_001.png", "body"), ("face_001.png", "face")]      # main body, not the newest
with Image.open(os.path.join(L.ASSETS, "character", "mara", "refs", "face_001.png")) as im:
    assert im.mode == "RGB" and im.getpixel((0, 0)) == (255, 255, 255)
L.upload_ref("item", "flask", picture(), "picture")
listed = {x["id"]: x["pictures"] for x in L.list_assets()}
assert listed == {"mara": 2, "flask": 1}
refused("not a readable", lambda: L.upload_ref("item", "flask", io.BytesIO(b"<svg/>"), "picture"))
refused("32 pixels", lambda: L.upload_ref("item", "flask", picture(size=(8, 8)), "picture"))
refused("picture type", lambda: L.upload_ref("item", "flask", picture(), "../x"))
refused("bad asset", lambda: L.upload_ref("item", "../flask", picture(), "picture"))
assert len(L.get_asset("item", "flask")["refs"]) == 1

import ast, json, re
tree = ast.parse((root / "pipeline" / "recipes.py").read_text(encoding="utf-8"))
tree.body = [n for n in tree.body if getattr(n, "name", None) in ("_story_asset", "_story_refs", "_story_cast_list", "_face_asset", "_has_outfit",
                                                                       "asset_in_words", "_uploaded")
             or getattr(getattr(n, "targets", [None])[0], "id", None) in ("ASSET_VIEWS", "ASSET_STYLES", "FACE_BODY", "ASSET_FRAMING", "LOCATION_ASPECT")]
env = {"os": os, "_re": re, "_cast_copy": os.path.basename, "_story_image": lambda ref, bank: ref["file"]}
exec(compile(tree, "recipes.py", "exec"), env)
refs, mara, flask, leo = env["_story_refs"], {"name": "Mara", "kind": "character", "asset": "mara"}, \
    {"name": "Flask", "kind": "item", "asset": "flask"}, {"name": "Leo", "file": "leo.png"}
assert [x["id"] for x in env["_story_cast_list"]()] == ["mara", "flask"]
pictures, words = refs([mara, flask], None, 4)
assert pictures == ["body_001.png", "face_001.png", "picture_001.png"]
assert "image 1 (whole figure) and image 2 (face)" in words and "Flask is the object in image 3" in words
assert refs([mara, flask, leo], None, 3)[0] == ["body_001.png", "picture_001.png", "leo.png"]   # one each before a second
L.update_fields("character", "mara", keep_clothes=False)
pictures, words = refs([mara], None, 1)
assert pictures == ["face_001.png"] and "Only the clothes are different" in words
assert refs([], None, 4) == ([], "")
refused("at most four", lambda: refs([leo] * 5, None, 4))
refused("no longer in Assets", lambda: refs([{"name": "Old", "kind": "item", "asset": "old"}], None, 4))

# the Render buttons of an asset with uploaded pictures
env.update(_klein_missing=lambda: [], _klein_graph=lambda text, pictures, size, seed, prefix: (text, pictures, size))
L.index = lambda dom: {"shape": ({}, None), "hourglass": ({"tags": "wide hips"}, "shape"), "tan": ({"tags": "tan"}, None)}
a = {**L.get_asset("character", "mara"), "kind": "character", "picks": [{"d": "body", "id": "hourglass"}, {"d": "body", "id": "tan"}]}
a["refs"].append({"file": "body_001.png", "role": "face", "seed": 7})                       # a kept render is never copied
text, pictures, size = env["asset_in_words"](a, "face")
assert pictures == ["face_001.png"] and "portrait" in text and "tan" in text and "hips" not in text and "shorts" not in text
text, pictures, size = env["asset_in_words"](a)
assert pictures == ["body_001.png", "face_001.png"] and "wide hips" in text and size["width"] * size["height"] < 920_000
plain = L.assemble(env["_face_asset"](a))["pos"]                                             # the same close-up from tags only
assert "shirt" in plain and not any(w in plain for w in ("hips", "shorts", "barefoot"))
text, pictures, size = env["asset_in_words"]({**a, "refs": a["refs"][-1:]}, "face", style="Watercolor")      # no uploads: words only
assert pictures == [] and "image 1" not in text and "watercolor" in text and "shirt" in text
assert env["_uploaded"]({"kind": "character", "refs": a["refs"]}) == []                       # an unsaved draft has no folder
js = [(root / "studio" / f).read_text(encoding="utf-8") for f in ("create_render.js", "storyboard.js")]
assert json.loads(re.search(r"const STYLES = (\[.*?\]);", js[0])[1]) == list(env["ASSET_STYLES"])
assert set(json.loads(re.search(r'options\("style", (\[.*?\])', js[1])[1])) < set(env["ASSET_STYLES"])
home.cleanup()
print("PASS reference uploads, choice of pictures and words")
