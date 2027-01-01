# Larry Comic Studio, 2027-01-01. Draw storyboard shots with workflows saved in ComfyUI.
"""Fill a saved workflow with a shot's prompt, size, seed and cast pictures. Nothing in the saved file changes.

The parts are found by following the graph. A node title set in ComfyUI wins over that: "Comic prompt",
"Comic negative", "Comic reference 1", "Comic reference 2" and "Comic output".
"""
import json
import os
from pathlib import Path

TEXT = ("text", "prompt", "value", "string", "clip_l", "clip_g", "t5xxl", "text_g", "text_l")


class WorkflowError(ValueError):
    pass


def link(value):
    return isinstance(value, list) and len(value) == 2 and isinstance(value[0], str) and isinstance(value[1], int)


def titled(graph, title):
    return [i for i, n in graph.items() if (n.get("_meta") or {}).get("title", "").strip().lower() == title]


def upstream(graph, node):
    seen, todo = set(), [node]
    while todo:
        i = todo.pop()
        if i in seen or i not in graph:
            continue
        seen.add(i)
        todo += [v[0] for v in graph[i]["inputs"].values() if link(v)]
    return seen


def text_of(graph, ref, side, seen=None):
    """The (node, input) pairs holding the words behind a conditioning or string link."""
    seen = set() if seen is None else seen
    node, slot = ref
    if node in seen or node not in graph:
        return set()
    seen.add(node)
    inputs = graph[node]["inputs"]
    words = {(node, k) for k in TEXT if isinstance(inputs.get(k), str)}
    linked = [inputs[k] for k in TEXT if link(inputs.get(k))]
    if words or linked:
        return words.union(*(text_of(graph, v, side, seen) for v in linked))
    if link(inputs.get("positive")) and link(inputs.get("negative")):      # ControlNet and similar: two in, two out
        return text_of(graph, inputs["negative" if slot == 1 or (slot and side == "negative") else "positive"], side, seen)
    skip = ("model", "clip", "vae", "image", "images", "pixels", "samples", "latent", "mask", "control_net", "clip_vision")
    return set().union(*(text_of(graph, v, side, seen) for k, v in inputs.items() if link(v) and k not in skip))


def prompts(graph, side):
    marked = titled(graph, "comic " + ("prompt" if side == "positive" else "negative"))
    if marked:
        return {(i, k) for i in marked for k in TEXT if isinstance(graph[i]["inputs"].get(k), str)}
    found = set()
    for n in graph.values():
        ins, kind = n["inputs"], n["class_type"]
        key = side if link(ins.get(side)) else "conditioning" if side == "positive" and "Guider" in kind else None
        if key and link(ins.get(key)) and ("Sampler" in kind or "Guider" in kind):
            found |= text_of(graph, ins[key], side)
    return found


def output(graph, info):
    def picture(i):
        return next((v for k in ("images", "image") if link(v := graph[i]["inputs"].get(k))), None)
    ends = [i for i in graph if picture(i) and (info.get(graph[i]["class_type"]) or {}).get("output_node")]
    found = titled(graph, "comic output") or next((ids for kind in ("SaveImage", "PreviewImage", "") if (
        ids := [i for i in ends if graph[i]["class_type"].startswith(kind)])), [])
    if len(found) != 1 or not picture(found[0]):
        raise WorkflowError("has no Save Image node" if not found else
                            "has several Save Image nodes. Title the right one \"Comic output\" in ComfyUI")
    return picture(found[0])


def number(graph, value):
    """The number behind an input, through number nodes. None when something else works it out."""
    for _ in range(8):
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            return value
        if not link(value) or value[0] not in graph:
            return None
        value = graph[value[0]]["inputs"].get("value")
    return None


def plan(graph, info):
    """Check a runnable graph and find what a shot has to fill in. Only what feeds the output is kept."""
    source = output(graph, info)
    graph = {i: n for i, n in graph.items() if i in upstream(graph, source[0])}
    unknown = sorted({n["class_type"] for n in graph.values() if n["class_type"] not in info})
    if unknown:
        raise WorkflowError("needs nodes that are not installed: " + ", ".join(unknown))
    if any(info[n["class_type"]].get("api_node") for n in graph.values()):
        raise WorkflowError("uses paid partner nodes. Run it in ComfyUI instead")
    missing = []
    for n in graph.values():
        spec = info[n["class_type"]]["input"]
        for key, kind in {**spec.get("required", {}), **spec.get("optional", {})}.items():
            value = n["inputs"].get(key)
            choices = kind[0] if isinstance(kind[0], (list, tuple)) else \
                (kind[1] if len(kind) > 1 else {}).get("options") if kind[0] == "COMBO" else None
            if choices is not None and isinstance(value, str) and "." in value and value not in choices \
                    and not n["class_type"].startswith("LoadImage"):
                missing.append(value)
    if missing:
        raise WorkflowError("needs files that are not installed: " + ", ".join(sorted(set(missing))))
    positive = prompts(graph, "positive")
    if not positive:
        raise WorkflowError("has no prompt I can find. Title the prompt node \"Comic prompt\" in ComfyUI")
    if len({i for i, _ in positive}) > 1:
        raise WorkflowError("has several prompts. Title the right one \"Comic prompt\" in ComfyUI")
    refs = []
    for n in (1, 2):
        ids = [i for i in titled(graph, f"comic reference {n}") if graph[i]["class_type"] == "LoadImage"]
        if not ids:
            break
        refs.append(ids)
    return {"graph": graph, "source": source, "positive": positive,
            "negative": prompts(graph, "negative") - positive, "references": refs}


def fill(found, words, avoid, size, seed, pictures, prefix):
    """A finished job for one shot. {prompt} in the workflow's own text marks where the shot goes."""
    graph = json.loads(json.dumps(found["graph"]))
    for i, k in found["positive"]:
        old = graph[i]["inputs"][k]
        graph[i]["inputs"][k] = old.replace("{prompt}", words) if "{prompt}" in old else words
    for i, k in found["negative"]:
        graph[i]["inputs"][k] = ", ".join(filter(None, (graph[i]["inputs"][k].strip(" ,"), avoid)))
    if len(pictures) < len(found["references"]):
        n = len(found["references"])
        raise WorkflowError(f"needs {n} cast picture{'s' if n > 1 else ''} in every shot")
    for ids, picture in zip(found["references"], pictures):
        for i in ids:
            graph[i]["inputs"]["image"] = picture
    # Keep the workflow's own pixel count (about one megapixel if it works the size out), in the shape of the frame.
    def sides(n):
        pair = [n["inputs"].get(k) for k in ("width", "height")]
        known = [number(graph, v) for v in pair]
        return None if None in pair else tuple(str(v) if k is None else k for v, k in zip(pair, known))
    blank = {sides(n) for n in graph.values() if n["class_type"].startswith("Empty") and "Latent" in n["class_type"]} - {None}
    todo = [(n, pair) for n in graph.values() if (pair := sides(n)) in blank]
    for n, pair in todo:
        pixels = pair[0] * pair[1] if not any(isinstance(v, str) for v in pair) else 1024 * 1024
        scale = (pixels / (size[0] * size[1])) ** .5
        n["inputs"].update({k: max(256, round(v * scale / 16) * 16) for k, v in zip(("width", "height"), size)})
    for n in graph.values():
        for key in ("seed", "noise_seed"):
            if isinstance(n["inputs"].get(key), int):
                n["inputs"][key] = int(seed)
    graph["comic_output"] = {"class_type": "SaveImage", "inputs": {"images": found["source"], "filename_prefix": prefix}}
    return {"prompt": graph, "output_node": "comic_output"}


# ---------- saved files ----------
def folder():
    import folder_paths
    return Path(folder_paths.get_user_directory()).resolve() / "default" / "workflows"


def node_info(graph_or_types):
    """What ComfyUI says about the named node types (the same facts as its /object_info page)."""
    import nodes
    from comfy_api.internal import _ComfyNodeInternal
    out = {}
    for name in graph_or_types:
        cls = nodes.NODE_CLASS_MAPPINGS.get(name)
        if cls is None:
            continue
        if issubclass(cls, _ComfyNodeInternal):
            out[name] = cls.GET_NODE_INFO_V1()
            continue
        inputs = cls.INPUT_TYPES()
        out[name] = {"input": inputs, "input_order": {k: list(v) for k, v in inputs.items()},
                     "output": cls.RETURN_TYPES, "output_name": getattr(cls, "RETURN_NAMES", cls.RETURN_TYPES),
                     "output_is_list": getattr(cls, "OUTPUT_IS_LIST", [False] * len(cls.RETURN_TYPES)),
                     "output_node": bool(getattr(cls, "OUTPUT_NODE", False)), "name": name,
                     "api_node": bool(getattr(cls, "API_NODE", False))}
    return out


def types(data):
    """Every node type a saved file mentions, subgraphs included."""
    if isinstance(data, dict):
        own = {data[k] for k in ("type", "class_type") if isinstance(data.get(k), str)}
        return own.union(*(types(v) for v in data.values()))
    return set().union(*(types(v) for v in data)) if isinstance(data, list) else set()


def read(path):
    if path.stat().st_size > 20_000_000:
        raise WorkflowError("is too large")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except ValueError:
        raise WorkflowError("is not a readable workflow file") from None
    if not isinstance(data, dict):
        raise WorkflowError("is not a readable workflow file")
    info = node_info(types(data))
    if data and all(isinstance(n, dict) and "class_type" in n and isinstance(n.get("inputs"), dict) for n in data.values()):
        return plan(data, info)                               # saved with File > Export (API)
    try:
        from comfy_cli.workflow_to_api import convert_ui_to_api
    except ImportError:
        raise WorkflowError("must be saved with File > Export (API), or install comfy-cli in ComfyUI") from None
    try:
        graph = convert_ui_to_api(data, info)
    except Exception as e:
        raise WorkflowError(f"cannot be converted ({e}). Save it with File > Export (API)") from e
    if not graph:
        raise WorkflowError("is empty")
    return plan(graph, info)


def names():
    root = folder()
    return sorted((p.relative_to(root).with_suffix("").as_posix() for p in root.rglob("*.json")
                   if not any(part.startswith(".") for part in p.relative_to(root).parts)), key=str.lower)[:200] if root.is_dir() else []


def saved():
    """Every saved workflow: {name, references} when a shot can use it, {name, problem} when not."""
    out = []
    for name in names():
        try:
            out.append({"name": name, "references": len(load(name)["references"])})
        except Exception as e:
            out.append({"name": name, "problem": str(e) or type(e).__name__})
    return out


def load(name):
    if name not in names():
        raise WorkflowError("is no longer saved in ComfyUI")
    return read(folder() / (name + ".json"))
