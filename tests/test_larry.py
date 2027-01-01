"""Run with python tests/test_larry.py. No live credentials or ComfyUI required."""
import asyncio
import tempfile
import json
import os
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
import sys
import types
import runpy

routes = SimpleNamespace(post=lambda path: lambda fn: fn)
modules = {"aiohttp": SimpleNamespace(web=SimpleNamespace(json_response=lambda data, **kw: (data, kw))),
           "comic.studio_api": SimpleNamespace(R=routes)}
with patch.dict(sys.modules, modules):
    adapter = runpy.run_path(str(Path(__file__).resolve().parents[1] / "larry_api.py"),
                             run_name="comic.larry_api")


class Session:
    def __init__(self, body):
        self.body = body

    def request(self, method, url, **kwargs):
        self.args = method, url, kwargs
        return self

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass

    status = 200

    async def json(self, **kwargs):
        return self.body


async def check():
    library = adapter["library"]
    for op, body, expected in [
        ("books", {"books":[{"id":"b","title":"Book"}]}, [{"id":"b","title":"Book"}]),
        ("chapters", {"acts":[{"chapters":[{"scenes":[]},{"chapter":3,"title":"Snow",
          "scenes":[{"id":"z"},{"id":"a"}]}]}, {"chapters":[{"chapter":3,"scenes":[{"id":"b"}]}]}]},
         [{"id":"1-2","title":"Act 1 · Chapter 3 · Snow","scenes":["z","a"]},
          {"id":"2-1","title":"Act 2 · Chapter 3","scenes":["b"]}]),
        ("scenes", {"acts":[{"chapters":[{"chapter":3,"scenes":[{"id":"s","title":"Test"}]}]}]},
         [{"id":"s","title":"3 · Test"}]),
        ("scene", {"body":"Prose","sha256":"abc"}, {"body":"Prose","sha256":"abc"}),
        ("entries", {"entries":[{"archived":True},{"type":"person","name":"A","id":"a"}]},
         [{"id":"a","title":"person · A"}]),
        ("entry", {"name":"A","body":"Notes"}, {"name":"A","body":"Notes"}),
    ]:
        session = Session(body)
        data = await library(session, dict(action=op,book="b",scene="s",entry="a"))
        assert data == expected
        method, url, args = session.args
        assert method == "GET" and url.startswith("https://test.invalid/api/v1/books")
        assert args["headers"]["Authorization"] == "Bearer test" and not args["allow_redirects"]
    for bad in ["..", "../foo", "b?token=1", "http://example.com"]:
        try:
            adapter["identifier"](bad)
        except ValueError:
            continue
        raise AssertionError(bad)
    result = {"panels":[{"shot":"Street","text":"Hello"}]}
    session = Session({"choices":[{"message":{"content":json.dumps(result)}}]})
    assert await adapter["direct"](session, {"spec":{"count":1}}) == result
    assert session.args[0] == "POST" and "Authorization" not in session.args[2]["headers"]
    for host, remote, origin in [("localhost","192.0.2.1","http://localhost"),
                                 ("localhost","127.0.0.1","https://evil.invalid"),
                                 ("evil.invalid","127.0.0.1","http://evil.invalid")]:
        req = SimpleNamespace(host=host, remote=remote, scheme="http",
                              headers={"Origin":origin,"X-Comic-Studio":"storyboard"})
        assert (await adapter["storyboard"](req))[1]["status"] == 403
    print("StoryForge, model routing, path and origin checks passed")


with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {"LOCALAPPDATA":tmp, "LARRY_URL":"https://test.invalid/api/v1", "LARRY_TOKEN":"test",
                             "LARRY_CHAT_URL":"http://localhost:8000/v1/chat/completions",
                             "LARRY_CHAT_MODEL":"mock"}, clear=True):
    asyncio.run(check())
