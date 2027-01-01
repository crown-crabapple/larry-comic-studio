// Larry Comic Studio, 2027-01-01. Add your own reference pictures to a character or asset. A sheet with several views is
// cut into single views, because a picture with many copies of a person makes the model draw many people.
(() => {
  "use strict";
  const KINDS = [["character", "Character"], ["creature", "Creature"], ["clothing", "Clothing"], ["accessory", "Accessory"],
    ["item", "Object"], ["location", "Location"]];
  const LIVING = ["character", "creature"];
  const ROLES = [["body", "Full body"], ["face", "Face"], ["picture", "Other view"]];
  const inside = (p, r) => p.x + p.w / 2 > r.x && p.x + p.w / 2 < r.x + r.w && p.y + p.h / 2 > r.y && p.y + p.h / 2 < r.y + r.h;
  const grow = (r, l, t, rt, b) => {
    const x = Math.max(0, r.x - r.w * l), y = Math.max(0, r.y - r.h * t);
    return { x, y, w: Math.min(1, r.x + r.w * (1 + rt)) - x, h: Math.min(1, r.y + r.h * (1 + b)) - y };
  };

  /** Views worth keeping from the faces and bodies found on a sheet. Boxes are fractions of the picture. */
  function views({ pic, faces, bodies }) {
    const full = bodies.filter((b) => b.h > .3 && b.h * pic.h > 1.7 * b.w * pic.w)
      .map((b) => ({ b, face: Math.max(0, ...faces.filter((f) => inside(f, b)).map((f) => f.w)) }));
    // The widest face is the front view. It becomes the main picture.
    full.sort((a, z) => z.face - a.face || a.b.x - z.b.x);
    const close = faces.filter((f) => !full.some(({ b }) => inside(f, b))).sort((a, z) => z.w * z.h - a.w * a.h)[0];
    const face = close && grow(close, .45, .5, .45, .4);
    // Keep the feet of a figure higher up on the sheet out of the face picture.
    for (const { b } of face ? full : []) if (b.x < face.x + face.w && b.x + b.w > face.x && b.y + b.h < close.y) {
      const top = Math.min(close.y, b.y + b.h * 1.04);
      if (top > face.y) { face.h -= top - face.y; face.y = top; }
    }
    return [...full.slice(0, 8).map(({ b }) => ({ ...grow(b, .06, .03, .06, .03), role: "body" })),
      ...(close && close.h * pic.h > 96 ? [{ ...face, role: "face" }] : [])];
  }

  const WHOLE = { x: 0, y: 0, w: 1, h: 1 }, same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  let dialog, pics, target, settle;
  const el = (id) => dialog.querySelector("#" + id);
  const say = (text, bad) => { el("rfState").textContent = text; el("rfState").className = bad ? "error" : ""; };
  const living = () => LIVING.includes(target?.kind || el("rfKind").value);

  function build() {
    const css = document.createElement("style");
    css.textContent = `#refDialog{width:min(980px,94vw);max-height:92vh;overflow:auto;background:#151c25;color:#e8edf3;border:1px solid #394b60;border-radius:12px;padding:20px 24px}
      #refDialog::backdrop{background:#000a}#refDialog h2{margin:0 0 6px;font-size:20px}#refDialog p,#refDialog small{color:#aebdcc;line-height:1.5}
      #refDialog .line{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 0}#refDialog input[type=text],#refDialog select{padding:7px;min-width:0}
      #refDialog .error{color:#ffb4a8}#refDialog button:disabled{opacity:.5}
      #refDialog .sheet{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:14px;border-top:1px solid #2c3a4a;padding:14px 0}
      #refDialog .stage{position:relative;cursor:crosshair;touch-action:none;user-select:none;align-self:start}#refDialog .stage img{display:block;width:100%;pointer-events:none}
      #refDialog .box{position:absolute;border:2px solid #7ed0ff;background:#7ed0ff1f;pointer-events:none}#refDialog .box b{background:#7ed0ff;color:#08202e;font-size:12px;padding:1px 6px}
      #refDialog .view{display:flex;gap:6px;align-items:center;margin:0 0 8px}#refDialog .view select{flex:1}#refDialog .drop{outline:2px dashed #7ed0ff}
      @media(max-width:700px){#refDialog .sheet{grid-template-columns:1fr}}`;
    document.head.append(css);
    dialog = document.createElement("dialog"); dialog.id = "refDialog";
    dialog.setAttribute("aria-labelledby", "rfTitle");
    dialog.innerHTML = `<h2 id="rfTitle">Add reference pictures</h2>
      <p>Use a clear picture of one subject, or a sheet with several views. Pictures stay on this computer. Only add pictures you may use.</p>
      <div class="line" id="rfNew"><input type="text" id="rfName" placeholder="Name" aria-label="Name" maxlength="80">
        <select id="rfKind" aria-label="Type">${KINDS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></div>
      <div class="line"><input type="file" id="rfFile" aria-label="Pictures" accept="image/png,image/jpeg,image/webp" multiple><small>or drop or paste pictures here</small></div>
      <div id="rfSheets"></div>
      <label class="line" id="rfClothesRow"><input type="checkbox" id="rfClothes" checked> Wear the clothes in these pictures in every shot</label>
      <label class="line" id="rfMainRow"><input type="checkbox" id="rfMain" checked> Use these as the main pictures</label>
      <output id="rfState" role="status"></output>
      <div class="line"><button class="primary" id="rfSave">Save pictures</button><button id="rfCancel">Cancel</button></div>`;
    document.body.append(dialog);
    el("rfFile").onchange = (e) => { add([...e.target.files]); e.target.value = ""; };
    el("rfKind").onchange = () => { for (const p of pics) for (const v of p.views) v.role = living() ? v.role === "picture" ? "body" : v.role : "picture"; draw(); };
    el("rfSave").onclick = save;
    el("rfCancel").onclick = () => dialog.close();
    dialog.addEventListener("cancel", (e) => { if (el("rfSave").disabled) e.preventDefault(); });
    dialog.addEventListener("close", () => { for (const p of pics) URL.revokeObjectURL(p.url); pics = []; settle?.(null); settle = null; });
    dialog.addEventListener("dragover", (e) => { e.preventDefault(); dialog.classList.add("drop"); });
    dialog.addEventListener("dragleave", () => dialog.classList.remove("drop"));
    dialog.addEventListener("drop", (e) => { e.preventDefault(); dialog.classList.remove("drop"); add([...e.dataTransfer.files]); });
    dialog.addEventListener("paste", (e) => { if (e.clipboardData.files.length) { e.preventDefault(); add([...e.clipboardData.files]); } });
  }

  async function add(files) {
    for (const file of files) {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { say(`${file.name} is not a PNG, JPEG or WebP picture.`, true); continue; }
      const url = URL.createObjectURL(file), img = new Image();
      try { img.src = url; await img.decode(); } catch { URL.revokeObjectURL(url); say(`${file.name} could not be opened.`, true); continue; }
      pics.push({ file, url, img, views: [], whole: "body" });
      say("");
    }
    draw();
  }

  function draw() {
    el("rfClothesRow").hidden = (target?.kind || el("rfKind").value) !== "character";
    el("rfSave").disabled = !pics.length;
    const roles = (value, name) => `<select aria-label="${name}">${ROLES.map(([v, t]) => `<option value="${v}" ${v === value ? "selected" : ""}>${t}</option>`).join("")}</select>`;
    el("rfSheets").replaceChildren(...pics.map((p) => {
      const row = document.createElement("div"); row.className = "sheet";
      row.innerHTML = `<div class="stage"><img alt="" src="${p.url}">${p.views.map((v, i) =>
        `<div class="box" style="left:${v.x * 100}%;top:${v.y * 100}%;width:${v.w * 100}%;height:${v.h * 100}%"><b>${i + 1}</b></div>`).join("")}</div>
        <div>${p.views.map((v, i) => `<div class="view" data-i="${i}"><b>${i + 1}</b>${living() ? roles(v.role, "View " + (i + 1)) : "<span>Picture</span>"}<button title="Remove this view">&#x2715;</button></div>`).join("")
          || `<div class="view">${living() ? roles(p.whole, "What the picture shows") : ""}</div><p>The whole picture is used. For a sheet, drag a box around each view you want.</p>`}
          <div class="line">${living() ? '<button class="find">Find views</button>' : ""}${p.views.length ? '<button class="clear">Use whole picture</button>' : ""}<button class="drop1">Remove picture</button></div>
          ${p.views.length ? "<small>The first full body and the face are used in shots. The whole sheet is kept too.</small>" : ""}</div>`;
      const views = row.querySelectorAll(".view[data-i]");
      views.forEach((n) => {
        const i = +n.dataset.i;
        if (n.querySelector("select")) n.querySelector("select").onchange = (e) => { p.views[i].role = e.target.value; };
        n.querySelector("button").onclick = () => { p.views.splice(i, 1); draw(); };
      });
      if (!p.views.length && living()) row.querySelector(".view select").onchange = (e) => { p.whole = e.target.value; };
      row.querySelector(".drop1").onclick = () => { URL.revokeObjectURL(p.url); pics.splice(pics.indexOf(p), 1); draw(); };
      if (row.querySelector(".clear")) row.querySelector(".clear").onclick = () => { p.views = []; draw(); };
      if (row.querySelector(".find")) row.querySelector(".find").onclick = (e) => find(p, e.target);
      drag(row.querySelector(".stage"), p);
      return row;
    }));
  }

  function drag(stage, p) {
    stage.onpointerdown = (e) => {
      if (e.button) return;
      const r = stage.getBoundingClientRect(), at = (ev) => [Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))];
      const [x0, y0] = at(e), box = document.createElement("div"), v = {};
      box.className = "box"; stage.append(box); stage.setPointerCapture(e.pointerId);
      stage.onpointermove = (ev) => {
        const [x, y] = at(ev);
        Object.assign(v, { x: Math.min(x, x0), y: Math.min(y, y0), w: Math.abs(x - x0), h: Math.abs(y - y0) });
        box.style.cssText = `left:${v.x * 100}%;top:${v.y * 100}%;width:${v.w * 100}%;height:${v.h * 100}%`;
      };
      stage.onpointercancel = () => { stage.onpointermove = stage.onpointerup = null; box.remove(); };
      stage.onpointerup = () => {
        stage.onpointermove = stage.onpointerup = null;
        // Ignore a click or a box too small to be useful.
        if (v.w * p.img.naturalWidth >= 48 && v.h * p.img.naturalHeight >= 48)
          p.views.push({ ...v, role: !living() ? "picture" : v.h * p.img.naturalHeight > 1.5 * v.w * p.img.naturalWidth ? "body" : "face" });
        draw();
      };
    };
  }

  async function detect(p) {
    const form = new FormData(), name = "sheet_" + Date.now().toString(36) + ".png";
    form.append("image", await cut(p, WHOLE, 2048), name); form.append("type", "temp");
    const up = await fetch("/upload/image", { method: "POST", body: form });
    if (!up.ok) throw Error("ComfyUI did not accept the picture.");
    const saved = await up.json();
    return views(await window.CSBalloons.people(window.CSQueue.view({ filename: saved.name, subfolder: saved.subfolder || "", type: "temp" })));
  }
  async function find(p, button) {
    button.disabled = true; say("Looking for people…");
    try {
      const found = await detect(p);
      if (!pics.includes(p)) return;
      if (found.length) p.views = found;
      draw(); say(found.length ? `Found ${found.length} views. Check the boxes, remove any you do not want, or drag new ones.` : "No separate views found. Drag a box around each view.");
    } catch (e) { button.disabled = false; say(e.message, true); }
  }

  function cut(p, v, most) {
    const W = p.img.naturalWidth, H = p.img.naturalHeight, x = Math.round(v.x * W), y = Math.round(v.y * H);
    const w = Math.max(1, Math.min(W - x, Math.round(v.w * W))), h = Math.max(1, Math.min(H - y, Math.round(v.h * H)));
    const k = Math.min(1, most / Math.max(w, h)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = "high"; g.drawImage(p.img, x, y, w, h, 0, 0, c.width, c.height);
    return new Promise((done, fail) => c.toBlob((b) => b ? done(b) : fail(Error("Could not read the picture.")), "image/png"));
  }

  async function reply(res) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 404 || res.status === 405) throw Error(data.error || "Restart ComfyUI to finish installing picture uploads.");
    if (!res.ok) throw Error(data.error || "Could not save.");
    return data;
  }
  const json = (method, path, body) => fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(reply);

  /** Saves pictures [{img, views, whole}] to an asset. Without an id it makes a new asset and sets the id, so a retry adds to it. */
  async function store(asset, list, { main = true, clothes, tell = () => {} } = {}) {
    const { kind, name } = asset, alive = LIVING.includes(kind);
    const jobs = list.flatMap((p) => p.views.length
      ? [{ p, v: WHOLE, role: "sheet" }, ...p.views.map((v) => ({ p, v, role: alive ? v.role : "picture" }))]
      : [{ p, v: WHOLE, role: alive ? p.whole : "picture" }]);
    const first = jobs.find((j) => j.role === "body") || jobs.find((j) => j.role !== "sheet");
    if (!asset.id) {
      // A name that is already used must not replace that asset.
      const all = await fetch("/comic/api/assets").then(reply);
      if (all.some((a) => a.kind === kind && same(a.name, name))) throw Error(`"${name}" already exists. Add the pictures to it, or choose another name.`);
      const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || kind, ids = all.filter((a) => a.kind === kind).map((a) => a.id);
      let id = base; for (let n = 2; ids.includes(id); n++) id = base + "_" + n;
      asset.id = (await json("PUT", `/comic/api/asset/${kind}`, { id, name, picks: [], wear: [], extra_tags: "", extra_neg: "", notes: "", ...(kind === "character" ? { height_m: 1.7, base_layer: true } : {}) })).id;
    }
    let n = 0;
    for (const j of jobs) {
      tell(`Saving ${++n} of ${jobs.length}…`);
      const form = new FormData();
      form.append("kind", kind); form.append("id", asset.id); form.append("role", j.role);
      if (j === first && main) form.append("main", "1");
      if (kind === "character" && clothes !== undefined) form.append("keep_clothes", clothes ? "1" : "0");
      form.append("image", await cut(j.p, j.v, j.role === "sheet" ? 4096 : 2048), "picture.png");
      await fetch("/comic/api/asset_upload", { method: "POST", body: form }).then(reply);
    }
    return asset;
  }

  async function save() {
    const asset = target || { kind: el("rfKind").value, name: el("rfName").value.trim() };
    if (!asset.name) return say("Enter a name.", true);
    el("rfSave").disabled = el("rfCancel").disabled = true;
    try {
      await store(asset, pics, { main: el("rfMain").checked, clothes: el("rfClothes").checked, tell: say });
      const done = settle; settle = null;
      dialog.close(); done?.({ kind: asset.kind, id: asset.id, name: asset.name });
    } catch (e) { if (asset.id) target = asset; say(e.message, true); el("rfSave").disabled = false; }
    finally { el("rfCancel").disabled = false; }
  }

  /** Opens the window. asset: {kind, id, name} to add to, or {kind, name} as a start for a new one. Resolves to the asset or null. */
  function open(asset = {}) {
    if (!dialog) build();
    pics = []; target = asset.id ? { kind: asset.kind, id: asset.id, name: asset.name } : null;
    el("rfTitle").textContent = target ? `Add reference pictures to ${target.name}` : "New asset from pictures";
    el("rfNew").hidden = !!target; el("rfNew").style.display = target ? "none" : "";
    el("rfName").value = asset.name || ""; el("rfKind").value = asset.kind || "character";
    el("rfClothes").checked = asset.keep_clothes !== false; el("rfMain").checked = true;
    say(""); draw(); dialog.showModal();
    return new Promise((done) => { settle = done; });
  }
  window.CSReferences = { open, views, add, detect, store, same, KINDS: KINDS.map(([k]) => k), LIVING };
})();
