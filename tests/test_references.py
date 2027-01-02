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
                                                                       "asset_in_words", "_uploaded", "_klein_turnaround", "_asset_pose", "_klein_pose")
             or getattr(getattr(n, "targets", [None])[0], "id", None) in ("ASSET_VIEWS", "ASSET_STYLES", "FACE_BODY", "TURNAROUND_VIEWS", "ASSET_FRAMING", "LOCATION_ASPECT")]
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
index, fake_index = L.index, lambda dom: {"shape": ({}, None), "hourglass": ({"tags": "wide hips"}, "shape"), "tan": ({"tags": "tan"}, None)}
L.index = fake_index
a = {**L.get_asset("character", "mara"), "kind": "character", "picks": [{"d": "body", "id": "hourglass"}, {"d": "body", "id": "tan"}]}
a["refs"].append({"file": "body_001.png", "role": "face", "seed": 7})                       # a kept render is never copied
text, pictures, size = env["asset_in_words"](a, "face")
assert pictures == ["face_001.png"] and "portrait" in text and "tan" in text and "hips" not in text and "shorts" not in text
text, pictures, size = env["asset_in_words"](a)
assert pictures == ["body_001.png", "face_001.png"] and "wide hips" in text and size["width"] * size["height"] < 920_000
plain = L.assemble(env["_face_asset"](a))["pos"]                                             # the same close-up from tags only
assert plain == "tan"                                                                       # no outfit: no clothes in the prompt
assert L.assemble({"kind": "character", "picks": []})["pos"] == "" and L.assemble({"kind": "character", "base_layer": True})["pos"] == ""
worn = {"kind": "character", "picks": [{"d": "clothing", "id": i} for i in ("sports_bra", "briefs")]}
L.index = index
assert L.assemble({**worn, "picks": [{**worn["picks"][0], "color": "navy blue"}, worn["picks"][1]]})["pos"] == "navy blue sports bra, briefs"
assert "bra" not in L.assemble(env["_face_asset"](worn))["pos"]
for words in ("12 years old", "a teenage girl", "high school student"):                       # never a child in underwear
    assert L.assemble({**worn, "extra_tags": words})["pos"] == f"t-shirt, pants, {words}"
assert L.no_nudity({}) and not L.no_nudity({"no_nudity": False}) and L.no_nudity({"no_nudity": False, "notes": "a teenager"})
assert not L.is_child({"extra_tags": "blue kidney pin, 35 years old", "notes": "minority owner"})
L.index = fake_index
text, pictures, size = env["asset_in_words"]({**a, "refs": a["refs"][-1:]}, "face", style="Watercolor")      # no uploads: words only
assert pictures == [] and "image 1" not in text and "watercolor" in text and "Dressed in simple everyday clothes" in text
assert "Dressed in" not in env["asset_in_words"]({**a, "refs": [], "no_nudity": False})[0]
for who, word in (("female", "woman"), ("male", "man")):                                      # the gender is said in words
    L.index = lambda dom: {"female": ({"tags": "1girl"}, None), "male": ({"tags": "1boy"}, None)}
    assert f"Details: {word}" in env["asset_in_words"]({"kind": "character", "picks": [{"d": "body", "id": who}]})[0]
L.index = fake_index
assert env["_uploaded"]({"kind": "character", "refs": a["refs"]}) == []                       # an unsaved draft has no folder

# a FLUX turnaround draws each view in its own tall frame: three people on one wide sheet came out short and broad
env["_klein_graph"] = lambda text, pictures, size, seed, prefix: {"prompt": {
    **{k: {"class_type": k, "inputs": {}} for k in ("model", "clip", "vae", "noise", "sampler", "sigmas")},
    "positive": {"class_type": "CLIPTextEncode", "inputs": {"text": text}}, "latent": {"class_type": "latent", "inputs": dict(size)}}}
b = {**L.get_asset("character", "mara"), "kind": "character"}
b["refs"].append({"file": "body_001.png", "role": "body", "seed": 7})
bodies = [r["file"] for r in b["refs"] if r["role"] == "body" and r.get("seed") is None]
assert len(bodies) == 2
for asset, count in ((b, 3), ({**b, "refs": []}, 0)):                                         # with uploads, and from words only
    G = env["asset_in_words"](asset, "turnaround")["prompt"]
    assert all(link[0] in G for n in G.values() for link in n["inputs"].values() if isinstance(link, list))
    assert G["latent"]["inputs"]["height"] == 2 * G["latent"]["inputs"]["width"]
    assert sum(n["class_type"] == "LoadImage" for n in G.values()) == count                   # each picture is loaded once
    seen = [G[f"positive{i}"]["inputs"]["text"] for i in range(3)]
    assert "from the front" in seen[0] and "in profile" in seen[1] and "from behind" in seen[2]
    assert ("image 1" in seen[0]) == bool(count) and all("image 1" in t and "clothes are the same" in t for t in seen[1:])
    latents = lambda v: [n["inputs"]["latent"][0] for k, n in G.items() if k.startswith(f"pos{v}_")]
    assert "sample0" not in latents(0) and latents(1)[-1] == latents(2)[-1] == "sample0"
    assert all(f"image {len(latents(v))}" in seen[v] and f"image {len(latents(v)) + 1}" not in seen[v] for v in (1, 2))
text, pictures, size = (env.update(_klein_graph=lambda text, pictures, size, seed, prefix: (text, pictures, size)), env["asset_in_words"](a))[1]
assert pictures == ["body_001.png", "face_001.png"]                                            # other renders keep two pictures

# "In this pose": own words, or a gallery pose redrawn as a bare mannequin first
shelf = Path(home.name) / "input" / "comic_poses"
for d, f in (("single", "sitting.png"), ("samples", "sitting.jpg"), ("single", "my_leap.png")):
    (shelf / d).mkdir(parents=True, exist_ok=True); (shelf / d / f).write_bytes(b"x")
env.update(INPUT_DIR=str(shelf.parent), POSE_STD=(896, 1152), _pose_tags=lambda: {"sitting": "sitting, on chair"},
           _pose_frame=lambda p: (1152, 896) if p == "my_leap" else None)
posed = lambda **kw: env["asset_in_words"](a, "pose", **kw)
text, pictures, size = posed(stance=" kneeling,  reaching out. ")
assert "feet, kneeling, reaching out." in text and "standing" not in text and "image 1 and image 2" in text and "Only the pose" in text
assert size["height"] > size["width"] and posed(stance="lying on the grass")[2]["width"] > 1000
for wrong, kw in (("Type a pose", {}), ("no longer", {"pose_id": "../sitting"}), ("no longer", {"pose_id": "gone"}), ("under 400", {"stance": "x" * 401})):
    refused(wrong, lambda: posed(**kw))
env["_klein_graph"] = lambda text, pictures, size, seed, prefix: {"size": size, "prompt": {
    "positive": {"class_type": "CLIPTextEncode", "inputs": {"text": text}}, "negative": {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["positive", 0]}},
    "pos0": {"class_type": "ReferenceLatent", "inputs": {"conditioning": ["positive", 0]}}, "neg0": {"class_type": "ReferenceLatent", "inputs": {"conditioning": ["negative", 0]}}}}
for pid, guide, word in (("sitting", "sitting.jpg", "Replace the person"), ("my_leap", "my_leap.png", "stick figure")):
    job = posed(pose_id=pid, stance="smiling"); G = job["prompt"]
    assert G["guide"]["inputs"]["image"] == guide and word in G["pose_text"]["inputs"]["text"] and "no clothes" in G["pose_text"]["inputs"]["text"]
    assert "mannequin in image 1" in G["positive"]["inputs"]["text"] and "image 2 and image 3" in G["positive"]["inputs"]["text"] and "smiling" in G["positive"]["inputs"]["text"]
    assert G["pos0"]["inputs"]["conditioning"] == ["figure_positive", 0] and G["neg0"]["inputs"]["conditioning"] == ["figure_negative", 0]
    assert G["figure_positive"]["inputs"]["conditioning"] == ["positive", 0] and G["negative"]["inputs"]["conditioning"] == ["positive", 0]
assert job["size"]["width"] > job["size"]["height"]                                           # the pose's own wide frame
js = [(root / "studio" / f).read_text(encoding="utf-8") for f in ("create_render.js", "storyboard.js")]
assert json.loads(re.search(r"const STYLES = (\[.*?\]);", js[0])[1]) == list(env["ASSET_STYLES"])
assert set(json.loads(re.search(r'options\("style", (\[.*?\])', js[1])[1])) < set(env["ASSET_STYLES"])
home.cleanup()
print("PASS reference uploads, choice of pictures and words")
