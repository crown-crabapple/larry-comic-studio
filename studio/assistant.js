// Larry Comic Studio, 2027-01-01. Carry out requests from the local MCP server while the author allows it.
(() => {
  "use strict";
  const CS = window.CS, S = CS.S, P = window.CSPages, KEY = "larryComic.assistant";
  let on = localStorage.getItem(KEY) === "1", stop = null, label = () => {};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const need = (value, message) => { if (!value) throw Error(message); return value; };

  async function post(path, body = {}, signal) {
    const res = await fetch("/comic/api/assistant/" + path, { method: "POST", signal, cache: "no-store",
      headers: { "Content-Type": "application/json", "X-Comic-Studio": "assistant" }, body: JSON.stringify(body) });
    if (res.status === 404 || res.status === 405) throw Error("Restart ComfyUI to finish installing AI assistant access.");
    const data = await res.json();
    if (!res.ok) throw Error(data.error || "Request failed.");
    return data;
  }

  // ---------- what an assistant can do ----------
  const pageBy = (id) => need(S.project?.pages.find((p) => p.id === id), "Unknown page. Call get_pages for the ids.");
  const shotLine = (panel) => (panel.storyPrompt || "").split("\n");
  const placed = (page, frame) => page.bubbles.find((b) => window.CSBalloons.frameOf(page, b) === frame);
  function shots(page) {
    return page.frames.map((f) => {
      const panel = S.project.panels.find((p) => p.id === f.panelId), b = placed(page, f);
      if (!panel) return { empty: true };
      return { id: panel.id, name: panel.name, prompt: panel.storyPrompt ? shotLine(panel).at(-2) ?? "" : undefined,
        text: b?.text || "", type: b?.type, speaker: b?.speaker, model: panel.storyModel, rating: panel.storyRating,
        cast: (panel.storyCast || []).map((r) => r.name), drawn: panel.layers.some((l) => l.type === "panel" && l.imgUrl) };
    });
  }
  const summary = (page) => ({ id: page.id, name: page.name, shots: shots(page) });
  function findShot(id) {
    const panel = need(S.project?.panels.find((p) => p.id === id), "Unknown shot. Call get_pages for the ids.");
    const page = need(S.project.pages.find((p) => p.frames.some((f) => f.panelId === id)), "This shot is not on a page.");
    need(panel.storyPrompt, "This panel was made by hand. Only storyboard shots can be changed here.");
    return { panel, page, frame: page.frames.find((f) => f.panelId === id) };
  }
  function show(page) {
    S.pageId = page.id;
    if (S.mode !== "page") document.getElementById("modePage").click(); else P.selectPage(page.id);
  }

  const reads = {
    async studio() {
      const [projects, models] = await Promise.all([CS.api("/comic/api/projects"), window.CSStory.models()]);
      return { open_project: S.project && { id: S.project.id, name: S.project.name, pages: S.project.pages.length },
        projects: projects.map(({ id, name, panels }) => ({ id, name, panels })), cast: window.CSStory.cast().map((r) => r.name), ...models };
    },
    async pages({ page }) {
      need(S.project, "Open a project first.");
      return page ? summary(pageBy(page)) : { project: S.project.id,
        pages: S.project.pages.map((p) => ({ id: p.id, name: p.name, frames: p.frames.length, drawn: P.pageStatus(p).ready })) };
    },
    async view_page({ page }) {
      const full = await P.bookCanvas(pageBy(page)), c = document.createElement("canvas"), k = Math.min(1, 1100 / full.height);
      c.width = Math.round(full.width * k); c.height = Math.round(full.height * k);
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      g.imageSmoothingQuality = "high"; g.drawImage(full, 0, 0, c.width, c.height);
      return { image: c.toDataURL("image/jpeg", 0.85).split(",")[1] };
    },
  };
  const writes = {
    async open_project({ project }) {
      need((await CS.api("/comic/api/projects")).some((p) => p.id === project), "Unknown project. Call get_studio for the ids.");
      if (S.project?.id !== project) await CS.openProject(project);
      return reads.pages({});
    },
    async create_project({ name }) {
      need(typeof name === "string" && name.trim(), "Give the project a name.");
      const res = await fetch("/comic/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      const made = await res.json();
      need(res.ok && made.id, "Could not create the project.");
      await CS.openProject(made.id);
      return { project: made.id, name: made.name };
    },
    async add_page(spec, progress) {
      const page = await window.CSStory.addPage(spec, progress);
      show(page);
      return summary(page);
    },
    async edit_shot({ shot, prompt, text, type, speaker, model }) {
      const { panel, page, frame } = findShot(shot), old = placed(page, frame);
      if (model !== undefined) await window.CSStory.checkModel(model);
      CS.storePanel();
      const row = window.CSStory.row({ prompt: prompt ?? shotLine(panel).at(-2), text: text ?? old?.text ?? "", type: type ?? old?.type ?? "speech",
        speaker: speaker ?? old?.speaker ?? "guess" }, panel.storyCast || []);
      need(!row.speaker.startsWith("cast:") || prompt !== undefined, "Give the prompt too when a cast member speaks.");
      const plan = window.CSStory.speakerPlan(row);
      if (prompt !== undefined) { const lines = shotLine(panel); lines.splice(-2, 1, plan.shot); panel.storyPrompt = lines.join("\n"); }
      if (model !== undefined) panel.storyModel = model;
      if (text !== undefined || type !== undefined || speaker !== undefined) {
        const fresh = row.text && P.balloon(page, frame, { ...row, speaker: plan.speaker }, page.dir === "rtl");
        // A balloon the author has moved keeps its place and size.
        if (old && fresh && !old.auto) { old.text = row.text; old.type = row.type; if (plan.speaker) old.speaker = plan.speaker; else delete old.speaker; }
        else {
          page.bubbles = page.bubbles.filter((b) => b !== old);
          if (fresh) page.bubbles.push(fresh);
        }
        const art = panel.layers.filter((l) => l.type === "panel" && l.imgUrl && l.visible).at(-1);
        if (art) await window.CSBalloons.aimPanel(page, panel, art.imgUrl).catch((e) => console.warn("[Comic Studio] balloon not aimed:", e.message));
      }
      show(page); CS.save(); CS.draw();
      return shots(page).find((s) => s.id === shot);
    },
    async render_page({ page }, progress) {
      const target = pageBy(page);
      show(target);
      const { done, total } = await CS.renderStoryPage(page, progress, () => !on);
      return { drawn: done, of: total, ...summary(target) };
    },
    async redraw_shot({ shot }, progress) {
      const { page } = findShot(shot);
      show(page);
      await CS.renderStoryPage(page.id, progress, () => !on, "saved", shot);
      return shots(page).find((s) => s.id === shot);
    },
  };

  async function run({ id, action, params }) {
    let last = "";
    const tell = (text) => { last = text; post("report", { id, progress: text }).catch(() => {}); };
    const alive = setInterval(() => tell(last), 20000);
    try {
      const write = writes[action];
      if (write) {
        need(!S.loading, "The studio is loading a project. Try again in a moment.");
        need(!document.querySelector("dialog[open]"), "The author has a window open in Comic Studio. Ask them to close it, then try again.");
        CS.status("AI assistant: " + action.replace(/_/g, " "));
      }
      const result = await need(write || reads[action], "Unknown request.")(params, tell);
      await post("report", { id, result });
    } catch (e) { await post("report", { id, error: e.message || "Failed." }).catch(() => {}); }
    finally { clearInterval(alive); }
  }

  // One tab listens at a time. Another open tab takes over when this one closes.
  async function listen() {
    stop?.abort();
    const me = stop = new AbortController();
    const ready = "On. Listening for AI apps on this computer.";
    const work = async () => {
      label(ready);
      while (on && !me.signal.aborted) {
        try {
          const job = await post("next", {}, me.signal);
          label(ready);
          if (job.id) await run(job);
        } catch (e) {
          if (me.signal.aborted) return;
          label(e.message, true);
          await sleep(5000);
        }
      }
    };
    label("On. Another Comic Studio tab is answering.");
    if (navigator.locks) await navigator.locks.request("larry-comic-assistant", { signal: me.signal }, work).catch(() => {});
    else await work();
  }

  // ---------- Connections panel ----------
  const dialog = document.getElementById("larryConnections"), box = document.createElement("section");
  box.style.cssText = "border:1px solid #394b60;border-radius:10px;margin:16px 0 0;padding:12px 16px";
  box.innerHTML = `<strong style="font-size:16px">AI assistants (MCP)</strong>
    <label><input type="checkbox" id="asOn"> Let AI apps on this computer work in Comic Studio</label>
    <p>They can add pages, change storyboard shots, draw them and look at the result in this tab. They cannot delete pages or artwork.
      What an AI app reads is sent to its provider.</p>
    <output id="asState" role="status"></output>
    <details><summary>Connect an AI app</summary>
      <p>Add this to the app's MCP settings, then restart the app. It includes ComfyUI's own MCP server when that is installed.</p>
      <pre id="asSetup" style="white-space:pre-wrap;overflow-wrap:anywhere;background:#0f151c;padding:10px;border-radius:6px;user-select:all"></pre>
      <button id="asCopy">Copy settings</button></details>`;
  dialog.append(box);
  const el = (id) => box.querySelector("#" + id);
  label = (text, bad) => { el("asState").textContent = text; el("asState").className = bad ? "error" : ""; };
  el("asOn").checked = on;
  el("asOn").onchange = (e) => {
    on = e.target.checked; localStorage.setItem(KEY, on ? "1" : "0");
    if (on) listen(); else { stop?.abort(); label("Off."); }
  };
  box.querySelector("details").ontoggle = async () => {
    try { el("asSetup").textContent = JSON.stringify(await post("setup"), null, 2); } catch (e) { el("asSetup").textContent = e.message; }
  };
  el("asCopy").onclick = async () => {
    try { await navigator.clipboard.writeText(el("asSetup").textContent); label("Settings copied."); }
    catch { label("Clipboard unavailable. Select the text and copy it.", true); }
  };
  label(on ? "Starting…" : "Off.");
  window.CSAssistant = { run, reads, writes };
  CS.ready.then(() => { if (on) listen(); });
})();
