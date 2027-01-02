"""The starter poses must land in the input folder ComfyUI really uses (--input-directory), not the install's own."""
import os, sys, tempfile, types
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "pipeline"))
with tempfile.TemporaryDirectory() as tmp:
    d = {k: os.path.join(tmp, k) for k in ("install", "shared", "user", "output")}
    fake = types.ModuleType("folder_paths")
    fake.__file__ = os.path.join(d["install"], "folder_paths.py")
    fake.get_input_directory, fake.get_user_directory, fake.get_output_directory = (lambda k=k: d[k] for k in ("shared", "user", "output"))
    sys.modules["folder_paths"] = fake
    os.environ.pop("COMFYUI_ROOT", None); os.environ.pop("COMIC_BANK", None)
    import paths, firstrun
    assert paths.INPUT_DIR == os.path.abspath(d["shared"])
    firstrun.ensure_bank()
    single = os.path.join(d["shared"], "comic_poses", "single")
    assert {"sitting.png", "waving.png"} <= set(os.listdir(single))
    assert not os.path.exists(os.path.join(d["install"], "input"))
    own = os.path.join(single, "my_pose.png")
    open(own, "wb").close(); os.remove(os.path.join(single, "waving.png"))
    firstrun.ensure_bank()
    assert os.path.isfile(own) and not os.path.exists(os.path.join(single, "waving.png"))     # an existing library is left alone
print("PASS input folder")
