"""Exercise the real aiohttp adapter with local fake services and temporary settings."""
import os
import sys
import json
import runpy
import asyncio
import tempfile
import types
from pathlib import Path
from unittest.mock import patch
from aiohttp import web, ClientSession

async def start(app):
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    return runner, "http://127.0.0.1:" + str(runner.addresses[0][1])

def load():
    routes = web.RouteTableDef()
    with patch.dict(sys.modules, {"comic.studio_api": types.SimpleNamespace(R=routes)}):
        module = runpy.run_path(str(Path(__file__).resolve().parents[1] / "larry_api.py"),
                                run_name="comic.larry_api")
    return module, routes

async def check():
    calls = []
    async def upstream(req):
        calls.append((req.path, req.headers.get("Authorization")))
        if req.method == "GET":
            return web.json_response({"books":[{"id":"demo","title":"Test"}]})
        data = await req.json()
        assert data["model"] == "local"
        return web.json_response({"choices":[{"message":{"content": "OK" if len(data["messages"]) == 1
                                  else '{"panels":[{"shot":"Day","text":"Hi"}]}'}}]})
    async def redirect(req):
        raise web.HTTPFound("/api/v1/books")
    async def denied(req):
        return web.json_response({"code":"PLUGIN_SCOPE"}, status=403)
    async def blocked(req):
        return web.Response(text="dummy-test-token", status=403)
    fake = web.Application()
    fake.router.add_get("/scope/api/v1/books", denied)
    fake.router.add_get("/blocked/api/v1/books", blocked)
    fake.router.add_get("/api/v1/books", upstream)
    fake.router.add_get("/redirect/api/v1/books", redirect)
    fake.router.add_post("/v1/chat/completions", upstream)
    upstream_runner, url = await start(fake)
    module, routes = load()
    app = web.Application()
    app.add_routes(routes)
    runner, base = await start(app)
    try:
        async with ClientSession() as client:
            async def request(body, status=200, origin=base):
                async with client.post(base+"/comic/api/larry", json=body,
                                       headers={"Origin":origin,"X-Comic-Studio":"storyboard"}) as r:
                    obj = await r.json()
                    assert r.status == status, (r.status, obj)
                    assert "dummy-test-token" not in json.dumps(obj)
                    if status == 200:
                        assert r.headers.get("Cache-Control") == "no-store"
                    return obj
            async def config(op, service="larry", status=200, **values):
                return await request(dict(action="settings", operation=op, service=service, **values),status)
            await request({"action":"settings","operation":"read","service":"larry"},403,"https://wrong.invalid")
            assert not (await config("read"))["hasSecret"]
            for suffix in ("", "/mcp", "/mcp/", "/api", "/api/v1", "/api/v1/books"):
                assert module["books_url"](url + "/sub" + suffix) == url + "/sub/api/v1/books"
            assert module["books_url"]("https://mcp") == "https://mcp/api/v1/books"
            assert "PLUGIN_SCOPE" in (await config("test",url=url+"/scope/mcp",secret="fresh",status=400))["error"]
            assert "proxy" in (await config("test",url=url+"/blocked/mcp",secret="fresh",status=400))["error"]
            cfg = dict(url=url+"/mcp/",secret="dummy-test-token")
            assert "1" in (await config("test",**cfg))["message"]
            assert not (await config("read"))["hasSecret"]
            assert (await config("save",**cfg))["hasSecret"]
            assert (await config("save",url=cfg["url"]))["hasSecret"]
            if os.name == "nt":
                path = module["_settings_path"]("larry")
                assert b"dummy-test-token" not in path.read_bytes()
                fresh,_ = load()
                assert fresh["_current"]("larry")["secret"] == cfg["secret"]
            assert (await request({"action":"books"}))[0]["id"] == "demo"
            assert calls[-1] == ("/api/v1/books","Bearer dummy-test-token")
            n = len(calls)
            await config("test",url=url+"/other",status=400)
            await config("test",url=url+"/redirect",secret="fresh",status=400)
            for bad in ("http://wrong.invalid","https://someone@wrong.invalid","https://wrong.invalid?q=key"):
                await config("save",url=bad,secret="fresh",status=400)
            assert len(calls)==n
            ai = dict(url=url+"/v1/chat/completions",model="local")
            assert "Connected" in (await config("test","ai",**ai))["message"]
            assert (await config("save","ai",**ai,secret="dummy-test-token"))["hasSecret"]
            result = await request({"action":"direct","spec":{"count":1}})
            assert result["panels"][0]["shot"]=="Day"
            assert calls[-1][1]=="Bearer dummy-test-token"
            assert not (await config("save","ai",**ai,clear=True))["hasSecret"]
            await config("test","ai",**ai)
            assert calls[-1][1] is None
            assert (await config("read"))["hasSecret"]
            os.environ.update(LARRY_TOKEN="env-token",LARRY_URL=url)
            assert (await config("reset"))["source"]=="environment"
            await config("test",url=url)
            assert calls[-1][1]=="Bearer env-token"
            await config("reset","ai")
            print("PASS settings HTTP, test/save, secret retention, redirect, origin, key removal, reset and environment fallback")
    finally:
        await runner.cleanup()
        await upstream_runner.cleanup()

if __name__=="__main__":
    with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {"LOCALAPPDATA":tmp},clear=True):
        asyncio.run(check())
