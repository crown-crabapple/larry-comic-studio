# Larry Comic Studio, 2027-01-01. Pass requests from the local MCP server (larry_comic_mcp.py) to the open studio tab.
"""The tab does the work, so an assistant and the author share one copy of the project and the same code.

Nothing happens until the author turns on assistant access in Connections: only then does a tab listen here.
"""
import asyncio
import ipaddress
import os
import sys
import time
import uuid
from collections import deque
from pathlib import Path
from urllib.parse import urlsplit

from aiohttp import web

ACTIONS = ("studio", "open_project", "create_project", "pages", "add_page", "edit_shot", "render_page", "redraw_shot", "view_page",
           "add_reference", "view_reference", "get_plan", "update_plan", "build_planned_page")
LISTENING, SILENT, KEEP = 40, 150, 50        # seconds since a tab asked for work, seconds without news, finished jobs kept


class Bridge:
    def __init__(self, clock=time.monotonic):
        self.clock, self.jobs, self.waiting = clock, {}, deque()
        self.seen, self.changed = -1e9, asyncio.Event()

    def notify(self):
        self.changed.set()
        self.changed = asyncio.Event()

    async def until(self, ready, seconds):
        end = self.clock() + seconds
        while (value := ready()) is None and (left := end - self.clock()) > 0:
            try:
                await asyncio.wait_for(self.changed.wait(), min(left, 5))
            except (asyncio.TimeoutError, TimeoutError):
                pass
        return value

    def expire(self):
        now = self.clock()
        busy = any(j["state"] == "running" for j in self.jobs.values())      # a long render holds up the rest
        for job in self.jobs.values():
            if job["state"] == "waiting" and not busy and now - job["at"] > LISTENING and now - self.seen > LISTENING \
                    or job["state"] == "running" and now - job["at"] > SILENT:
                job.update(params={}, state="error", error="The Comic Studio tab stopped answering. Check that it is still open.")

    def add(self, action, params):
        self.expire()
        busy = any(j["state"] == "running" for j in self.jobs.values())
        if not busy and self.clock() - self.seen > LISTENING:
            raise ValueError("Comic Studio is not listening. Ask the author to open it at /comic on the ComfyUI address and "
                             "turn on Connections > AI assistants.")
        if action not in ACTIONS or not isinstance(params, dict):
            raise ValueError("Unknown request.")
        if len(self.waiting) >= 20:
            raise ValueError("Too many requests are waiting.")
        job = {"id": uuid.uuid4().hex, "action": action, "params": params, "state": "waiting", "progress": "", "at": self.clock()}
        self.jobs[job["id"]] = job
        self.waiting.append(job["id"])
        done = [i for i, j in self.jobs.items() if j["state"] in ("done", "error")]
        for i in done[:-KEEP]:
            del self.jobs[i]
        self.notify()
        return job

    def take(self):
        self.seen = self.clock()
        self.expire()
        while self.waiting:
            job = self.jobs.get(self.waiting.popleft())
            if job and job["state"] == "waiting":
                job.update(state="running", at=self.clock())
                return job
        return None

    def put_back(self, job):
        job.update(state="waiting", at=self.clock())
        self.waiting.appendleft(job["id"])
        self.notify()

    def report(self, data):
        job = self.jobs.get(data.get("id"))
        if not job or job["state"] != "running":
            return False
        job["at"] = self.seen = self.clock()
        if "progress" in data:
            job["progress"] = str(data["progress"])[:300]
        elif "error" in data:
            job.update(state="error", error=str(data["error"])[:1000])
        else:
            job.update(state="done", result=data.get("result"))
        if job["state"] != "running":
            job["params"] = {}                                # a finished upload must not keep its picture in memory
        self.notify()
        return True

    def status(self, job):
        return {k: job[k] for k in ("id", "action", "state", "progress", "result", "error") if k in job}


def allowed(request, who):
    """Loopback only. The tab must be on this page's own address; the MCP server is not a browser, so it sends no origin."""
    try:
        here = ipaddress.ip_address(request.remote or "").is_loopback
        host = urlsplit("//" + request.host).hostname
    except ValueError:
        return False
    if not here or host not in ("localhost", "127.0.0.1", "::1") or request.headers.get("X-Comic-Studio") != who:
        return False
    origin = request.headers.get("Origin")
    return origin == f"{request.scheme}://{request.host}" if who == "assistant" else \
        origin is None and "Sec-Fetch-Site" not in request.headers


def setup():
    """What to paste into an AI app. ComfyUI's own MCP server is included when it is installed next to this one."""
    script = Path(__file__).with_name("larry_comic_mcp.py")
    servers = {"larry-comic": {"command": sys.executable, "args": [str(script)]}}
    bins = Path(sys.executable).parent
    comfy_mcp, comfy = (next((p for s in (".exe", "") if (p := bins / (n + s)).is_file()), None) for n in ("comfy-mcp", "comfy"))
    if comfy_mcp and comfy:
        servers["comfyui"] = {"command": str(comfy_mcp), "args": [], "env": {"COMFY_BIN": str(comfy)}}
    return {"mcpServers": servers}


def register(routes, bridge):
    no_store = {"Cache-Control": "no-store"}

    def guarded(who, work):
        async def handler(request):
            if not allowed(request, who):
                return web.json_response({"error": "Open Comic Studio directly on localhost."}, status=403)
            try:
                return web.json_response(await work(request), headers=no_store)
            except (ValueError, KeyError, TypeError, AttributeError) as e:
                return web.json_response({"error": str(e) or "Invalid request."}, status=400)
        return handler

    async def next_job(request):
        def ready():
            if request.transport is None or request.transport.is_closing():
                return False                                  # the tab left: do not hand it work
            return bridge.take()
        job = await bridge.until(ready, 20)
        if job and (request.transport is None or request.transport.is_closing()):
            bridge.put_back(job)
            job = None
        return {k: job[k] for k in ("id", "action", "params")} if job else {}

    async def report(request):
        return {"ok": bridge.report(await request.json())}

    async def command(request):
        data = await request.json()
        job = bridge.add(data["action"], data.get("params") or {})
        return await finished(job, data.get("wait", 20))

    async def finished(job, seconds):
        def ready():
            bridge.expire()
            return job if job["state"] in ("done", "error") else None
        await bridge.until(ready, max(0, min(float(seconds), 55)))
        return bridge.status(job)

    async def look(request):
        job = bridge.jobs.get(request.match_info["id"])
        if not job:
            raise ValueError("Unknown job.")
        return await finished(job, request.query.get("wait", 20))

    async def how(request):
        return setup()

    routes.post("/comic/api/assistant/next")(guarded("assistant", next_job))
    routes.post("/comic/api/assistant/report")(guarded("assistant", report))
    routes.post("/comic/api/assistant/setup")(guarded("assistant", how))
    routes.post("/comic/api/assistant/command")(guarded("mcp", command))
    routes.get("/comic/api/assistant/job/{id}")(guarded("mcp", look))
