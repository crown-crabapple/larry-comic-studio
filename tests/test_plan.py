"""Plan storage: round trip, a second tab, deleted projects and bad requests."""
import asyncio
import importlib.util
import json
from pathlib import Path
import tempfile
from types import SimpleNamespace as NS

spec = importlib.util.spec_from_file_location("plan_api", Path(__file__).resolve().parents[1] / "plan_api.py")
api = importlib.util.module_from_spec(spec)
spec.loader.exec_module(api)


def write(path, data):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(data), encoding="utf-8")


with tempfile.TemporaryDirectory() as d:
    plans, handlers = api.Plans(str(Path(d, "plans")), write), {}
    routes = NS(get=lambda p: lambda f: handlers.update(get=f), put=lambda p: lambda f: handlers.update(put=f))
    api.register(routes, plans, lambda pid: str(Path(d, pid + ".json")))
    write(Path(d, "book.json"), {})

    def call(name, pid="book", body=None):
        async def read():
            return body
        r = asyncio.run(handlers[name](NS(match_info={"pid": pid}, json=read)))
        return r.status, json.loads(r.text)

    assert call("get") == (200, {"rev": 0, "plan": None})
    assert call("put", body={"rev": 0, "plan": {"a": "é"}}) == (200, {"rev": 1})
    status, data = call("put", body={"rev": 0, "plan": {"a": "old tab"}})
    assert status == 409 and "another tab" in data["error"]
    assert call("get")[1]["plan"] == {"a": "é"}
    for body in ({}, [], {"rev": 1, "plan": []}, {"rev": "1", "plan": {}}, {"rev": 1, "plan": {"x": "y" * api.LIMIT}}):
        assert call("put", body=body)[0] == 400
    assert call("get", pid="gone")[0] == 400
    plans.trash("book")
    plans.trash("book")
    assert call("get")[1]["rev"] == 0 and len(list(Path(d, "plans", "_trash").iterdir())) == 1
print("PASS plan storage")
