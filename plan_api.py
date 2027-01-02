# Larry Comic Studio, 2027-01-01. Stores the plan of a comic project.
"""A plan has its own file, projects/plans/<project>.json, so saving or undoing artwork can never touch it.

Every save names the version it started from. A tab with an older copy is refused, not merged and not overwritten.
"""
import json
import os
import time

from aiohttp import web

LIMIT = 8_000_000


class Conflict(ValueError):
    pass


class Plans:
    def __init__(self, folder, write):
        self.folder, self.write = folder, write

    def path(self, pid):
        return os.path.join(self.folder, pid + ".json")

    def read(self, pid):
        try:
            with open(self.path(pid), encoding="utf-8") as f:
                return json.load(f)
        except FileNotFoundError:
            return {"rev": 0, "plan": None}

    def save(self, pid, data):
        plan, rev = data.get("plan"), data.get("rev")
        if not isinstance(plan, dict) or not isinstance(rev, int):
            raise ValueError("Invalid plan.")
        if len(json.dumps(plan)) > LIMIT:
            raise ValueError("The plan is too large. Clear some sketches.")
        if rev != self.read(pid)["rev"]:
            raise Conflict("This plan was changed in another tab. Close and reopen Plan to see the latest version.")
        self.write(self.path(pid), {"rev": rev + 1, "updated": time.time(), "plan": plan})
        return {"rev": rev + 1}

    def trash(self, pid):
        """Goes with a deleted project, so a new project with the same name starts empty."""
        if os.path.isfile(self.path(pid)):
            to = os.path.join(self.folder, "_trash")
            os.makedirs(to, exist_ok=True)
            os.replace(self.path(pid), os.path.join(to, f"{pid}_{time.time_ns()}.json"))


def register(routes, plans, project_path):
    def known(request):
        pid = request.match_info["pid"]
        if not os.path.isfile(project_path(pid)):             # project_path also refuses unsafe ids
            raise ValueError("Unknown project.")
        return pid

    async def get(request):
        try:
            return web.json_response(plans.read(known(request)), headers={"Cache-Control": "no-store"})
        except ValueError as e:
            return web.json_response({"error": str(e)}, status=400)

    async def put(request):
        try:
            return web.json_response(plans.save(known(request), await request.json()))
        except Conflict as e:
            return web.json_response({"error": str(e)}, status=409)
        except (ValueError, AttributeError) as e:
            return web.json_response({"error": str(e) or "Invalid plan."}, status=400)

    routes.get("/comic/api/project/{pid}/plan")(get)
    routes.put("/comic/api/project/{pid}/plan")(put)
