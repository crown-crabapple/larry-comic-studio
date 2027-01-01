"""Check how saved ComfyUI workflows are read and filled, without ComfyUI or a GPU."""
import copy
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pipeline"))
import comfy_workflow as flow


def node(kind, title=None, **inputs):
    return {"class_type": kind, "inputs": inputs, "_meta": {"title": title or kind}}


def fails(words, work):
    try:
        work()
    except flow.WorkflowError as e:
        assert words in str(e), e
        return
    raise AssertionError("Accepted: " + words)


info = {k: {"input": {}, "output_node": k.startswith(("Save", "Preview"))} for k in (
    "CLIPTextEncode", "KSampler", "EmptyLatentImage", "VAEDecode", "SaveImage", "PreviewImage", "PrimitiveInt",
    "PrimitiveStringMultiline", "LoadImage", "ControlNetApplyAdvanced", "Loader", "Paid", "Scheduler")}
info["Paid"]["api_node"] = True
info["Loader"]["input"] = {"required": {"name": (["here.safetensors"],)}}
base = {
    "1": node("Loader", name="here.safetensors"),
    "2": node("CLIPTextEncode", text="a cat", clip=["1", 1]), "3": node("CLIPTextEncode", text="blurry", clip=["1", 1]),
    "4": node("EmptyLatentImage", width=1024, height=1024, batch_size=1),
    "5": node("KSampler", seed=5, model=["1", 0], positive=["2", 0], negative=["3", 0], latent_image=["4", 0]),
    "6": node("VAEDecode", samples=["5", 0], vae=["1", 2]), "7": node("SaveImage", images=["6", 0], filename_prefix="x"),
}


def run(graph, pictures=(), size=(600, 1200)):
    before = copy.deepcopy(graph)
    job = flow.fill(flow.plan(graph, info), "a pilot", "blood", size, 99, list(pictures), "layers/a")["prompt"]
    assert graph == before                                  # the saved workflow is never changed
    return job


def but(**changes):
    return {**copy.deepcopy(base), **changes}


job = run(base)
assert job["2"]["inputs"]["text"] == "a pilot" and job["3"]["inputs"]["text"] == "blurry, blood"
assert job["5"]["inputs"]["seed"] == 99
w, h = job["4"]["inputs"]["width"], job["4"]["inputs"]["height"]
assert abs(h / w - 2) < .05 and abs(w * h / 1024 ** 2 - 1) < .05 and not w % 16 and not h % 16
assert "7" not in job and job["comic_output"]["inputs"] == {"images": ["6", 0], "filename_prefix": "layers/a"}

# Words and sizes set in other nodes, ControlNet in between, a second node that shares the size, and {prompt}.
job = run(but(**{
    "2": node("CLIPTextEncode", text=["8", 0]), "8": node("PrimitiveStringMultiline", value="ink style, {prompt}, sharp"),
    "9": node("ControlNetApplyAdvanced", positive=["2", 0], negative=["3", 0]),
    "5": node("KSampler", seed=["12", 0], positive=["9", 0], negative=["9", 1], latent_image=["4", 0], sigmas=["13", 0]),
    "10": node("PrimitiveInt", value=1024), "4": node("EmptyLatentImage", width=["10", 0], height=["10", 0]),
    "12": node("PrimitiveInt", value=3), "13": node("Scheduler", width=["10", 0], height=["10", 0])}))
assert job["8"]["inputs"]["value"] == "ink style, a pilot, sharp" and job["3"]["inputs"]["text"] == "blurry, blood"
assert [job["4"]["inputs"][k] for k in ("width", "height")] == [w, h] == [job["13"]["inputs"][k] for k in ("width", "height")]

# One text node feeding both sides is the prompt. The rating's words to avoid must not reach it.
same = run(but(**{"5": node("KSampler", seed=1, positive=["2", 0], negative=["2", 0], latent_image=["4", 0])}))
assert same["2"]["inputs"]["text"] == "a pilot"

two = but(**{"20": node("KSampler", seed=1, positive=["21", 0], negative=["3", 0], latent_image=["5", 0]),
             "21": node("CLIPTextEncode", text="detail"), "6": node("VAEDecode", samples=["20", 0])})
fails("several prompts", lambda: run(two))
two["21"]["_meta"]["title"] = "Comic Prompt"
assert run(two)["21"]["inputs"]["text"] == "a pilot" and run(two)["2"]["inputs"]["text"] == "a cat"

fails("no Save Image", lambda: run({k: v for k, v in base.items() if k != "7"}))
saves = but(**{"8": node("SaveImage", images=["6", 0])})
fails("several Save Image", lambda: run(saves))
saves["8"]["_meta"]["title"] = "Comic output"
run(saves)
fails("not installed: Mystery", lambda: run(but(**{"4": node("Mystery")})))
fails("gone.safetensors", lambda: run(but(**{"1": node("Loader", name="gone.safetensors")})))
fails("paid", lambda: run(but(**{"4": node("Paid")})))
run(but(**{"30": node("Paid")}))                            # not connected to the picture, so it never runs

cast = but(**{"40": node("LoadImage", "Comic reference 1", image="old.png"), "41": node("LoadImage", image="style.png"),
              "5": node("KSampler", seed=1, positive=["2", 0], negative=["3", 0], latent_image=["4", 0], a=["40", 0], b=["41", 0])})
fails("needs 1 cast picture ", lambda: run(cast))
job = run(cast, ["mara.png"])
assert job["40"]["inputs"]["image"] == "mara.png" and job["41"]["inputs"]["image"] == "style.png"
assert flow.types({"nodes": [{"type": "A"}], "definitions": {"subgraphs": [{"nodes": [{"type": "B"}]}]}}) >= {"A", "B"}
print("PASS workflow prompt, size, seed, cast, output and refusals")
