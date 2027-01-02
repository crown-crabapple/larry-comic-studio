"""Check the link between the MCP server and the studio tab: who may use it, hand-over, lost tabs and the tools."""
import asyncio
import importlib.util
import json
from pathlib import Path
import sys
from types import SimpleNamespace as NS

root = Path(__file__).resolve().parents[1]


def load(name):
    spec = importlib.util.spec_from_file_location(name, root / (name + ".py"))
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


api = load("assistant_api")


def request(who, host="127.0.0.1:8188", remote="127.0.0.1", **headers):
    return NS(remote=remote, host=host, scheme="http", headers={"X-Comic-Studio": who, **{k.replace("_", "-"): v for k, v in headers.items()}})


home = "http://127.0.0.1:8188"
assert api.allowed(request("assistant", Origin=home), "assistant")
assert api.allowed(request("mcp"), "mcp")
for bad, who in ((request("assistant"), "assistant"), (request("assistant", Origin="http://evil.test"), "assistant"),
                 (request("mcp", Origin=home), "mcp"), (request("mcp", Sec_Fetch_Site="same-origin"), "mcp"),
                 (request("mcp", remote="192.168.1.9"), "mcp"), (request("mcp", host="evil.test:8188"), "mcp"),
                 (request("storyboard"), "mcp"), (request("mcp", remote=None), "mcp")):
    assert not api.allowed(bad, who)

now = [0.0]
bridge = api.Bridge(lambda: now[0])


def refused(words, work):
    try:
        work()
    except (ValueError, RuntimeError) as e:
        assert words in str(e), e
        return
    raise AssertionError("Accepted: " + words)


refused("not listening", lambda: bridge.add("studio", {}))
assert bridge.take() is None                                 # a tab is here now
refused("Unknown request", lambda: bridge.add("delete_project", {}))
job = bridge.add("studio", {})
taken = bridge.take()
assert taken is job and bridge.take() is None
bridge.put_back(taken)                                       # the tab closed before it got the job
assert bridge.take() is job
assert bridge.report({"id": job["id"], "progress": "Drawing"}) and bridge.status(job)["progress"] == "Drawing"
waiting = bridge.add("pages", {})
now[0] += 100
bridge.expire()
assert job["state"] == "running" and waiting["state"] == "waiting"      # a long render does not drop what waits behind it
assert bridge.report({"id": job["id"], "result": {"a": 1}}) and bridge.status(job)["result"] == {"a": 1}
assert job["params"] == {}
assert not bridge.report({"id": job["id"], "result": 2}) and not bridge.report({"id": "nope"})
lost = bridge.take()
now[0] += 200
bridge.expire()
assert lost["state"] == "error" and "stopped answering" in lost["error"]
refused("not listening", lambda: bridge.add("studio", {}))

mcp = load("larry_comic_mcp")
sent = []
mcp.call = lambda path, data=None: sent.append((path, data)) or {"id": "j1", "state": "running", "progress": "1/4"}


async def tools():
    from mcp import Client
    async with Client(mcp.server) as client:
        listed = (await client.list_tools()).tools
        names = {t.name for t in listed}
        assert not any("delete" in n or "remove" in n for n in names)
        assert set(api.ACTIONS) - {"studio", "pages"} <= names
        shots = [{"prompt": "A pilot sits.", "text": "Hi.", "speaker": "left"}]
        result = await client.call_tool("add_page", {"shots": shots, "right_to_left": True})
        assert not result.is_error and "wait_for_job" in result.content[0].text
        path, data = sent[-1]
        assert path.endswith("/command") and data["action"] == "add_page" and data["params"]["rtl"] is True
        assert data["params"]["shots"][0]["speaker"] == "left" and "model" not in data["params"]
        await client.call_tool("update_plan", {"hook": {"logline": "A pilot must land."}, "beats": [{"title": "Landing", "kind": "climax"}]})
        data = sent[-1][1]
        assert data["action"] == "update_plan" and data["params"] == {"hook": {"logline": "A pilot must land."}, "beats": [{"title": "Landing", "kind": "climax"}]}
        count = len(sent)
        for name, args in (("update_plan", {"pages": [{"panels": [{"shot": "x"}] * 7}]}), ("add_page", {"shots": [{"prompt": "x" * 501}]}), ("wait_for_job", {"job": "../x"}),
                           ("save_workflow", {"name": "../x", "workflow": {}})):
            assert (await client.call_tool(name, args)).is_error
        assert len(sent) == count
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            good, fake = Path(d, "mara.png"), Path(d, "secret.png")
            good.write_bytes(b"\x89PNG\r\n\x1a\n123")
            fake.write_bytes(b"password")
            for bad in (str(fake), "mara.png", str(Path(d, "notes.txt")), str(Path(d, "gone.png")), r"\\server\share\a.png"):
                assert (await client.call_tool("add_reference", {"name": "Mara", "kind": "character", "file": bad})).is_error
            assert len(sent) == count
            await client.call_tool("add_reference", {"name": "Mara", "kind": "character", "file": str(good), "sheet": True, "keep_clothes": False})
        params = sent[-1][1]["params"]
        assert params["type"] == "image/png" and params["sheet"] and params["clothes"] is False and "views" not in params
        mcp.call = lambda path, data=None: {"id": "j2", "state": "error", "error": "Unknown shot."}
        failed = await client.call_tool("redraw_shot", {"shot": "x"})
        assert failed.is_error and "Unknown shot." in failed.content[0].text      # the assistant must see the reason

asyncio.run(tools())
print("PASS assistant access, hand-over, lost tabs and MCP tools")
