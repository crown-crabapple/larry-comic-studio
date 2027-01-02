// Larry Comic Studio, 2027-01-01. The Plan window: story, visual bible, format, thumbnails and reviews, before any final art.
(() => {
  "use strict";
  const CS = window.CS, S = CS.S, C = window.CSPlanCore, esc = (s) => CS.esc(String(s ?? "")).replace(/"/g, "&quot;");
  const STAGES = [["story", "Story", "Hook and beats"], ["bible", "Visual bible", "People, places, mood"], ["format", "Format & script", "Size and way of working"],
    ["pages", "Thumbnails", "Every page, roughly"], ["review", "Review", "Checks and feedback"]];
  let plan, rev = 0, project, stage = "story", pageId = "", assets = [], last = "", undo = [], stored = "", timer = 0, saving = Promise.resolve(), broken = "", spread = 0, larry = null, tool = "pen";

  // ---------- storage ----------
  async function request(pid, body) {
    const res = await fetch(`/comic/api/project/${pid}/plan`, body ? { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
    if (res.status === 404 || res.status === 405) throw Error("Restart ComfyUI once to finish installing Plan.");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Error(data.error || "The plan could not be saved.");
    return data;
  }
  async function read(pid) { const got = await request(pid); return { rev: got.rev, plan: C.clean(got.plan) }; }
  /** Artwork on the pages made from this plan. A review of the roughs covers exactly these pictures. */
  const artOf = (pr) => pr.pages.filter((p) => p.planPage).map((p) => [p.planPage, p.frames.map((f) => pr.panels.find((x) => x.id === f.panelId)?.layers.filter((l) => l.type === "panel" && l.imgUrl).map((l) => l.imgUrl) || [])]);
  const madeFrom = (id, pr = project) => pr.pages.filter((p) => p.planPage === id);

  // ---------- window ----------
  const d = document.createElement("dialog"); d.id = "planDialog"; d.setAttribute("aria-labelledby", "pnTitle");
  d.innerHTML = `<style>
    #planDialog{color-scheme:dark;background:#15191f;color:#ecf0f5;border:1px solid #414c59;border-radius:14px;padding:0;width:min(1280px,96vw);height:92vh;max-width:none;max-height:none;overflow:hidden;font:14px/1.45 system-ui}
    #planDialog[open]{display:flex;flex-direction:column}#planDialog::backdrop{background:#080b10cc}#planDialog *{box-sizing:border-box}#planDialog [hidden]{display:none!important}
    #planDialog :is(input:where(:not([type=checkbox],[type=radio])),select,textarea,button){font:inherit;color:#ecf0f5;background:#232b36;border:1px solid #435062;border-radius:6px;padding:7px 10px;min-width:0;max-width:100%}
    #planDialog :is(input:where(:not([type=checkbox],[type=radio],[type=color],.short)),textarea,.field select){width:100%}#planDialog textarea{resize:vertical;display:block}#planDialog label{color:#ecf0f5}#planDialog ::placeholder{color:#7d8b9a}#planDialog input[type=color]{width:42px;height:32px;padding:2px}
    #planDialog button{cursor:pointer}#planDialog button:disabled{opacity:.45;cursor:default}#planDialog :is(button:hover:enabled,:focus-visible){border-color:#81cdff}
    #planDialog .primary{background:#15557b;border-color:#3083b3;color:#fff}#planDialog .icon{padding:4px 9px}#planDialog .short{width:80px}
    #planDialog .top,#planDialog .line{display:flex;gap:10px;align-items:center;flex-wrap:wrap}#planDialog .top{padding:13px 20px;border-bottom:1px solid #343d48}#planDialog .line{margin:10px 0}
    #planDialog .grow{flex:1;min-width:120px;overflow-wrap:anywhere}#planDialog h2{font-size:20px;margin:0}#planDialog h3{font-size:17px;margin:22px 0 6px}#planDialog h3:first-child{margin-top:0}
    #planDialog small,#planDialog .sub{color:#a9bccf;font-size:13px}#planDialog .short{flex:none}
    #planDialog .work{flex:1;min-height:0;display:grid;grid-template-columns:190px minmax(0,1fr)}
    #planDialog nav{background:#1c222b;padding:12px;overflow:auto}#planDialog nav button{display:block;width:100%;text-align:left;background:none;border-color:transparent;margin-bottom:5px}
    #planDialog nav button[aria-current]{background:#15557b;border-color:#3083b3}#planDialog nav small{display:block}#planDialog main{overflow:auto;padding:20px 24px 40px}
    #planDialog .field{display:block;margin:10px 0}#planDialog .field>span{display:block;margin-bottom:4px;color:#c9d6e3}
    #planDialog .two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:0 18px}
    #planDialog .card{border:1px solid #384353;background:#1d242d;border-radius:9px;padding:11px 13px;margin:9px 0}#planDialog .card.cut{opacity:.55}
    #planDialog .card .line{margin:0 0 8px}#planDialog summary{cursor:pointer;color:#bcd7ec;padding:4px 0}
    #planDialog .ladder{display:flex;gap:3px;margin:10px 0;overflow:auto}#planDialog .ladder span{flex:1;min-width:56px;padding:5px 7px;border-radius:5px;background:#2a333f;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #planDialog .ladder .theme{background:#6b4a12}#planDialog .ladder .who{background:#1d5266}
    #planDialog .people{display:flex;gap:4px 14px;flex-wrap:wrap}#planDialog .people label{display:flex;gap:5px;align-items:center}
    #planDialog .pics{display:flex;flex-wrap:wrap;gap:12px;margin:10px 0}#planDialog .pics figure{margin:0;width:170px}#planDialog .pics img{width:170px;height:120px;object-fit:cover;border-radius:6px;display:block;margin-bottom:5px}
    #planDialog .line-up{display:flex;gap:12px;align-items:flex-end;overflow:auto;background:#e9e6df;border-radius:8px;padding:12px;color:#222}#planDialog .line-up canvas{display:block;height:200px;width:auto}#planDialog .line-up div{text-align:center;font-size:12px}
    #planDialog .spreads{display:flex;flex-wrap:wrap;gap:16px 20px;margin-top:12px}#planDialog .spread{display:flex;gap:2px}#planDialog .spread.rtl{flex-direction:row-reverse}
    #planDialog .thumb{padding:0;background:none;border:2px solid transparent;border-radius:4px;position:relative;line-height:0}#planDialog .thumb canvas{width:118px;height:auto;display:block}#planDialog .thumb[aria-pressed=true]{border-color:#81cdff}#planDialog .gap{width:122px}
    #planDialog .thumb b{position:absolute;right:4px;top:4px;background:#1f7a4d;color:#fff;font:11px/1.5 system-ui;padding:0 5px;border-radius:3px}
    #planDialog .editor{display:grid;grid-template-columns:minmax(200px,2fr) minmax(0,3fr);gap:20px;border:1px solid #384353;border-radius:10px;padding:14px;margin-top:16px;background:#1a2028}
    #planDialog .editor canvas{width:100%;height:auto;display:block;touch-action:none;cursor:crosshair;border-radius:3px}
    #planDialog .panelRow{display:grid;grid-template-columns:18px minmax(0,1.4fr) minmax(0,1fr);gap:6px 8px;margin:12px 0}#planDialog .panelRow .pair{grid-column:2/-1;display:flex;gap:8px}#planDialog .panelRow .pair select{flex:1}
    #planDialog .found{display:flex;gap:10px;align-items:baseline;padding:6px 0;border-bottom:1px solid #2b3541}#planDialog .found span:first-child{flex:none;width:96px;color:#f6c27d;font-size:13px}#planDialog .found.look span:first-child{color:#a9bccf}
    #planDialog .found button{margin-left:auto;flex:none}#planDialog output{color:#bfe3c9}#planDialog output.error{color:#ffb4a8}
    #planRead{position:absolute;inset:0;background:#0d1116;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px}#planRead .open{display:flex;flex:1;min-height:0;align-items:center;justify-content:center}#planRead .open.rtl{flex-direction:row-reverse}#planRead canvas{max-height:100%;max-width:47vw;height:72vh;width:auto;object-fit:contain}
    @media(max-width:800px){#planDialog .work{grid-template-columns:1fr;grid-template-rows:auto 1fr}#planDialog nav{display:flex;gap:4px;padding:6px}#planDialog nav button{width:auto;flex:none;margin:0}#planDialog nav small{display:none}#planDialog main{padding:14px}#planDialog .editor{grid-template-columns:minmax(0,1fr)}}
  </style>
  <div class="top"><div class="grow"><h2 id="pnTitle">Plan</h2><span class="sub" id="pnName"></span></div><output id="pnState" role="status"></output>
    <button data-do="undo" id="pnUndo">Undo</button><button data-do="close">Close</button></div>
  <div class="work"><nav aria-label="Planning steps"></nav><main id="pnMain"></main></div>
  <div id="planRead" hidden></div>`;
  document.body.append(d);
  const $ = (q) => d.querySelector(q), main = $("#pnMain");
  let told = "";
  const say = (text, bad) => { if (!/^Sav/.test(text)) told = bad ? "" : text; $("#pnState").textContent = text; $("#pnState").className = bad ? "error" : ""; };

  // ---------- changes: one undo step per pause in typing, saved right after ----------
  function commit() {
    clearTimeout(timer); timer = 0;
    const now = JSON.stringify(plan); if (now === last) return saving;
    undo.push(last); if (undo.length > 60) undo.shift();
    last = now; $("#pnUndo").disabled = false;
    return store();
  }
  function store() {
    if (broken) { say(broken, true); return saving; }
    say("Saving…");
    return saving = saving.then(async () => {
      if (broken) return;
      const now = last;
      try { rev = (await request(project.id, { plan: JSON.parse(now), rev })).rev; stored = now; say("Saved"); }
      catch (e) { if (/another tab|Restart/.test(e.message)) broken = e.message; say(e.message, true); }
    });
  }
  const touched = () => { clearTimeout(timer); timer = setTimeout(commit, 700); };

  // ---------- small pieces of page ----------
  const at = (path) => path.split(".").reduce((o, k) => o?.[k], plan);
  const field = (label, path, opt = {}) => `<label class="field"><span>${label}</span>${input(path, opt)}</label>`;
  function input(path, { rows = 0, hint = "", max = 2000, label = "", kind = "" } = {}) {
    const a = `data-p="${path}" maxlength="${max}" placeholder="${esc(hint)}"${label ? ` aria-label="${esc(label)}"` : ""}`;
    return rows ? `<textarea rows="${rows}" ${a}>${esc(at(path))}</textarea>` : `<input ${a} value="${esc(at(path))}" ${kind}>`;
  }
  const choose = (path, items, label = "", now = at(path)) => `<select data-p="${path}" data-r="1"${label ? ` aria-label="${esc(label)}"` : ""}>${items.map(([v, t]) => `<option value="${esc(v)}" ${String(now) === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
  const tick = (path, text) => `<label><input type="checkbox" data-p="${path}" data-r="1" ${at(path) ? "checked" : ""}> ${text}</label>`;
  const act = (name, text, arg = "", cls = "", more = "") => `<button data-do="${name}" data-arg="${esc(arg)}" class="${cls}" ${more}>${text}</button>`;
  const people = () => plan.bible.filter((e) => e.kind === "character" && e.name.trim());
  const order = (what, i, n) => act("up", "↑", what + ":" + i, "icon", `aria-label="Move up" ${i ? "" : "disabled"}`) + act("down", "↓", what + ":" + i, "icon", `aria-label="Move down" ${i < n - 1 ? "" : "disabled"}`);

  const VIEW = {
    story() {
      const on = C.active(plan), cast = people(), name = (f) => f === "theme" ? "Theme" : cast.find((e) => e.id === f)?.name || "—";
      return `<h3>Hook</h3><small>Get the book down to one or two sentences before you plan pages.</small>
        ${field("Logline", "hook.logline", { rows: 2, max: 400, hint: "Who wants what, and what stands in the way?" })}
        ${field("Premise or short pitch", "hook.premise", { rows: 4, max: 4000 })}
        <div class="two">${field("Why does this need to be visual?", "hook.why_visual", { rows: 3, hint: "What can pictures do here that prose cannot?" })}
        ${field("Theme, as a question or thesis", "hook.theme_question", { rows: 3, max: 600, hint: "Can you forgive someone who never asked?" })}
        ${field("Central conflict", "hook.central_conflict", { rows: 2 })}${field("What the lead wants", "hook.protagonist_goal", { rows: 2, max: 1000 })}
        ${field("What is at stake", "hook.stakes", { rows: 2, max: 1000 })}${field("Who is it for?", "hook.audience", { rows: 2, max: 300 })}</div>
        <h3>Beat sheet</h3><small>${on.length} beats · ${on.reduce((s, b) => s + b.pages, 0)} of ${plan.format.pages} pages. Reorder and cut here, before the page count is fixed. Cut beats are kept.</small>
        <div class="line"><select id="pnStructure" aria-label="Story structure">${Object.entries(C.STRUCTURES).map(([k, [t]]) => `<option value="${k}">${esc(t)}</option>`).join("")}</select>
        ${act("structure", "Add these beats")}${act("addBeat", "Add one beat")}${act("share", "Share out the pages", "", "", 'title="Gives beats with 0 pages a share of what is left"')}${act("larry", "Bring in from Larry")}</div>
        <div id="pnLarry" ${larry ? "" : "hidden"}>${larry ? larryBox() : ""}</div>
        ${on.length ? `<div class="ladder" aria-label="What each beat is about">${on.map((b) => `<span class="${b.focus === "theme" ? "theme" : b.focus ? "who" : ""}" title="${esc(b.title)}">${esc(name(b.focus))}</span>`).join("")}</div>
        <div class="line"><small class="grow">For a tight, theme-heavy cast, take turns between a character's arc and your central theme.</small>${act("alternate", "Alternate theme and characters", "", "", cast.length ? "" : "disabled title=\"Add characters to the visual bible first\"")}</div>` : ""}
        ${plan.beats.map((b, i) => `<div class="card ${b.cut ? "cut" : ""}" id="ref-${b.id}"><div class="line"><b>${i + 1}</b>
          <span class="grow">${input(`beats.${i}.title`, { max: 160, hint: "What happens?", label: "Beat title" })}</span>${choose(`beats.${i}.kind`, Object.entries(C.BEATS), "Kind of beat")}
          <label>Pages <input class="short" type="number" min="0" max="200" data-p="beats.${i}.pages" data-r="1" value="${b.pages}"></label>${order("beats", i, plan.beats.length)}${act("cut", b.cut ? "Put back" : "Cut", i)}${act("dropBeat", "Delete", i)}</div>
          ${input(`beats.${i}.summary`, { rows: 2, max: 4000, hint: "What changes in this scene?", label: "Summary" })}
          <details data-keep="${b.id}" ${kept.has(b.id) ? "open" : ""}><summary>About, people and theme</summary>
          <div class="two"><label class="field"><span>This beat is about</span>${choose(`beats.${i}.focus`, [["", "Not decided"], ["theme", "The theme"], ...cast.map((e) => [e.id, e.name + "'s arc"])])}</label>
          ${field("How it tests the theme", `beats.${i}.theme`, { max: 1000 })}</div>
          <div class="people">${cast.map((e) => `<label><input type="checkbox" data-who="${i}:${e.id}" ${b.who.includes(e.id) ? "checked" : ""}> ${esc(e.name)}</label>`).join("") || "<small>People you add to the visual bible can be ticked here.</small>"}</div></details></div>`).join("")}`;
    },
    bible() {
      const fits = { character: ["character", "creature"], prop: ["item", "accessory", "clothing"], place: ["location"] };
      return `<h3>People, props and settings</h3><small>Lock outfits, proportions and recurring props early. Linked entries bring their saved pictures into every shot that names them.</small>
        <div class="line">${Object.entries(C.KINDS).map(([k, t]) => act("addEntry", "Add " + t.toLowerCase(), k)).join("")}${act("larry", "Bring in from Larry")}</div>
        <div id="pnLarry" ${larry ? "" : "hidden"}>${larry ? larryBox() : ""}</div>
        ${plan.bible.map((e, i) => `<div class="card" id="ref-${e.id}"><div class="line"><span class="grow">${input(`bible.${i}.name`, { max: 80, hint: "Name", label: "Name" })}</span>${choose(`bible.${i}.kind`, Object.entries(C.KINDS), "Kind")}
          ${tick(`bible.${i}.locked`, "Design locked")}${order("bible", i, plan.bible.length)}${act("dropEntry", "Delete", i)}</div>
          ${field("Look, in the words every shot should repeat", `bible.${i}.look`, { max: 300, hint: e.kind === "place" ? "Narrow brick alley, green neon, always wet" : "Tall, grey braid, patched orange coat" })}
          <div class="line"><span>Pictures</span><select data-asset="${i}" aria-label="Saved asset"><option value="">Not linked to Assets</option>${assets.filter((a) => fits[e.kind].includes(a.kind) || a.id === e.asset?.id && a.kind === e.asset.kind)
            .map((a) => `<option value="${a.kind}/${a.id}" ${e.asset && a.kind === e.asset.kind && a.id === e.asset.id ? "selected" : ""}>${esc(a.name)}</option>`).join("")}${e.asset && !assets.some((a) => a.kind === e.asset.kind && a.id === e.asset.id) ? `<option selected value="${esc(e.asset.kind + "/" + e.asset.id)}">${esc(e.asset.name)} (missing)</option>` : ""}</select>${act("upload", "Upload pictures or a sheet", i)}</div>
          <details data-keep="${e.id}" ${kept.has(e.id) ? "open" : ""}><summary>${e.kind === "character" ? "Arc, silhouette and expressions" : "Details"}</summary>
          ${e.kind === "character" ? `<div class="two">${field("Role in the story", `bible.${i}.role`, { max: 300 })}${field("What they want", `bible.${i}.want`, { max: 1000 })}${field("How they change", `bible.${i}.arc`, { max: 1000 })}
          ${field("Silhouette and proportions", `bible.${i}.shape`, { max: 600, hint: "Readable as a black shape? How many heads tall?" })}</div>
          <div class="people"><span>Drawn and still fun to draw:</span>${C.FACES.map((f) => `<label><input type="checkbox" data-face="${i}:${f}" ${e.faces.includes(f) ? "checked" : ""}> ${f}</label>`).join("")}</div>` : ""}
          ${field("Notes", `bible.${i}.notes`, { rows: 3, max: 8000 })}</details></div>`).join("")}
        <h3>Silhouette line-up</h3><div class="line"><small class="grow">Shows linked characters as black shapes. If two look alike, change a shape before you draw further. Works best with plain backgrounds.</small>${act("lineup", "Show silhouettes", "", "", plan.bible.some((e) => e.kind === "character" && e.asset) ? "" : "disabled title=\"Link characters to Assets first\"")}</div><div id="pnLineup"></div>
        <h3>Mood and palette</h3><div class="two">${field("Art style", "look.style", { max: 200, hint: "Western comic" })}${field("Mood and light", "look.mood", { max: 300, hint: "Quiet, low winter sun" })}</div>
        <div class="line">${plan.look.palette.map((c, i) => `<input type="color" data-p="look.palette.${i}" data-r="1" value="${c}" aria-label="Color ${i + 1}" title="${esc(C.colorName(c))}">${act("dropColor", "×", i, "icon", 'aria-label="Remove color"')}`).join("")}
        ${act("addColor", "Add color", "", "", plan.look.palette.length < 8 ? "" : "disabled")}${act("fromPictures", "Take colors from the pictures", "", "", plan.look.pictures.length ? "" : "disabled")}</div>
        <small>Style, mood and palette go into every page you build: ${esc(C.styleLine(plan))}.</small>
        <div class="line"><input type="file" id="pnPics" class="grow" accept="image/png,image/jpeg,image/webp" multiple aria-label="Reference photos"><small>Photos, buildings, color ideas. Only for your own reference.</small></div>
        <div class="pics">${plan.look.pictures.map((p, i) => `<figure><img src="${picUrl(p.file)}" alt="${esc(p.note || "Mood picture")}">${input(`look.pictures.${i}.note`, { max: 300, hint: "What is it for?", label: "Picture note" })}${act("dropPic", "Remove", i)}</figure>`).join("")}</div>`;
    },
    format() {
      const f = plan.format, s = C.size(f), px = (mm) => Math.round(mm * f.dpi / 25.4), rest = (4 - f.pages % 4) % 4;
      return `<h3>Format</h3><small>Decide this before thumbnails, because page shape and count change the layouts. Pages you build use these settings.</small>
        <div class="two"><label class="field"><span>Trim size</span>${choose("format.trim", Object.entries(C.TRIMS).map(([k, t]) => [k, t[0]]))}</label>
        <label class="field"><span>Target page count</span><input type="number" min="1" max="1000" data-p="format.pages" data-r="1" value="${f.pages}"></label>
        ${f.trim === "custom" ? `<label class="field"><span>Width, mm</span><input type="number" min="50" max="500" step="0.1" data-p="format.w" data-r="1" value="${f.w}"></label><label class="field"><span>Height, mm</span><input type="number" min="50" max="500" step="0.1" data-p="format.h" data-r="1" value="${f.h}"></label>` : ""}
        <label class="field"><span>Print resolution</span>${choose("format.dpi", [[300, "300 dpi, usual for color"], [400, "400 dpi"], [600, "600 dpi, crisp line art"]])}</label>
        <label class="field"><span>Reading direction</span>${choose("format.rtl", [["false", "Left to right"], ["true", "Right to left (manga)"]])}</label></div>
        <small>${px(s.w)} × ${px(s.h)} px per page at trim, plus 3 mm bleed on each side. ${rest ? `A stapled book needs a multiple of 4: ${f.pages - f.pages % 4 || 4} or ${f.pages + rest} pages.` : "This count works for a stapled book."} If you ink on paper, scan line art at 600 dpi or more and size it down after cleanup. Ask your printer for their own limits.</small>
        <h3>How do you like to script?</h3>
        ${[["thumbnail", "Sketch tiny layouts with rough balloons and notes. Great for pacing, but it can fix your panels early."], ["prose", "Write scenes and dialogue first, then break them into pages. Easy to restructure, harder to predict the length."],
          ["panel", "Describe every panel, camera angle and caption. Best when someone else draws."]].map(([k, t]) => `<label class="card" style="display:block"><input type="radio" name="pnMethod" data-p="format.method" data-r="1" value="${k}" ${f.method === k ? "checked" : ""}> <b>${C.METHODS[k]}</b><br><small>${t}</small></label>`).join("")}
        <div class="line">${act("go", f.method === "prose" ? "Write scenes" : "Go to thumbnails", "pages", "primary")}</div>
        ${f.method === "panel" ? `<div class="line">${act("script", "Download the script for an artist")}<small>A plain text file with every page, panel, angle and line.</small></div>` : ""}`;
    },
    pages() {
      const n = plan.pages.length, missing = C.active(plan).reduce((s, b) => s + Math.max(0, b.pages - plan.pages.filter((p) => p.beat === b.id).length), 0);
      const thumb = (i) => i === null ? `<span class="gap"></span>` : `<button class="thumb" data-do="page" data-arg="${plan.pages[i - 1].id}" aria-pressed="${plan.pages[i - 1].id === pageId}" aria-label="Page ${i}"><canvas data-thumb="${i - 1}"></canvas>${madeFrom(plan.pages[i - 1].id).length ? "<b>Built</b>" : ""}</button>`;
      return `${plan.format.method === "prose" ? prose() : ""}<h3>Thumbnails</h3><small>${n} pages · target ${plan.format.pages}. Stick figures are enough. Plan every page, with room for balloons, before you polish one.</small>
        <div class="line">${act("fill", missing ? `Add ${missing} page${missing > 1 ? "s" : ""} from the beats` : "Add pages from the beats", "", missing ? "primary" : "", missing ? "" : "disabled")}${act("addPage", "Add one page")}
        ${act("read", "Read through", "", "", n ? "" : "disabled")}${act("print", "Print facing pages", "spreads", "", n ? "" : "disabled")}${act("print", "Print to fold and staple", "booklet", "", n ? "" : "disabled")}${act("build", "Build scripted pages", "", "", n ? "" : "disabled")}</div>
        <div class="spreads">${C.spreads(n).map((s) => `<div class="spread ${plan.format.rtl ? "rtl" : ""}">${s.map(thumb).join("")}</div>`).join("")}</div>${editor()}`;
    },
    review() {
      const art = artOf(project), found = C.check(plan, art), title = Object.fromEntries(STAGES), built = project.pages.filter((p) => p.planPage);
      const about = { outline: "Story and beats, before page counts are fixed.", thumbnails: "The whole book in rough form, before final art.", roughs: `First art in place, before final lettering. ${built.length} page${built.length === 1 ? "" : "s"} built.` };
      return `<h3>Review gates</h3><small>Ask for feedback while changes are still cheap. A gate reopens by itself when its part changes.</small>
        ${Object.entries(C.GATES).map(([g, t]) => { const state = C.gate(plan, g, art), open = plan.notes.filter((x) => x.stage === g && !x.done).length, empty = g === "outline" ? !plan.beats.length : g === "thumbnails" ? !plan.pages.length : !built.length;
          return `<div class="card"><div class="line"><b class="grow">${t}<br><small>${about[g]}</small></b><span>${state === "passed" ? "Passed " + new Date(plan.gates[g].at).toLocaleDateString() : state === "changed" ? "Changed since review" : open ? open + " open note" + (open > 1 ? "s" : "") : "Not reviewed"}</span>
            ${state === "passed" ? act("unpass", "Reopen", g) : act("pass", "Mark as reviewed", g, "", open || empty ? `disabled title="${open ? "Close the open notes first" : "Nothing to review yet"}"` : "")}</div></div>`; }).join("")}
        <h3>Feedback notes</h3><div class="line"><select id="pnNoteStage" aria-label="Stage">${Object.entries(C.GATES).map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select>
        <input id="pnNoteFrom" class="short" style="width:130px" maxlength="80" placeholder="From" aria-label="From"><input id="pnNote" class="grow" maxlength="2000" placeholder="What did the reader say?" aria-label="Note" style="width:auto">${act("addNote", "Add note")}</div>
        ${plan.notes.map((x, i) => { const pg = plan.pages.findIndex((p) => p.id === x.ref) + 1; return `<div class="found look"><span>${C.GATES[x.stage]}</span><label class="grow"><input type="checkbox" data-p="notes.${i}.done" data-r="1" ${x.done ? "checked" : ""}> ${pg ? "Page " + pg + ": " : ""}${esc(x.text)}${x.from ? ` <small>(${esc(x.from)})</small>` : ""}</label>${act("dropNote", "Delete", i)}</div>`; }).join("") || "<p class=sub>No notes yet.</p>"}
        <h3>Checks</h3><small>Simple rules of thumb. Ignore the ones that do not fit your book.</small>
        ${found.map((x) => `<div class="found ${x.level}"><span>${esc(title[x.stage])}</span><span>${esc(x.text)}</span>${x.stage === "review" ? "" : act("go", "Show", x.stage + ":" + x.ref)}</div>`).join("") || "<p>Nothing to point out.</p>"}
        <h3>Worth studying</h3><small>Scott McCloud, <i>Understanding Comics</i> and <i>Making Comics</i>. Marcos Mateu-Mestre, <i>Framed Ink</i>.</small>`;
    },
  };
  const prose = () => `<h3>Scenes and dialogue</h3><small>Write each beat as prose or a screenplay. Breaking it into pages adds panels below and keeps your text here.</small>
    <div class="line"><label>Panels per page <select id="pnPer">${[3, 4, 5, 6].map((v) => `<option ${v === 4 ? "selected" : ""}>${v}</option>`).join("")}</select></label></div>
    ${plan.beats.map((b, i) => b.cut ? "" : `<details class="card" data-keep="s${b.id}" ${kept.has("s" + b.id) ? "open" : ""}><summary>${i + 1}. ${esc(b.title || C.BEATS[b.kind])} <small>${b.script.trim().split(/\s+/).filter(Boolean).length} words</small></summary>
      ${input(`beats.${i}.script`, { rows: 8, max: 60000, label: "Scene text", hint: "INT. KITCHEN, NIGHT. Put spoken lines in double quotes." })}
      <div class="line">${b.scene ? act("sceneText", "Bring in the text from Larry", i) : ""}${act("split", "Break into pages", i, "", b.script.trim() ? "" : "")}</div></details>`).join("") || "<p>Add beats under Story first.</p>"}`;

  function editor() {
    const i = plan.pages.findIndex((p) => p.id === pageId), p = plan.pages[i]; if (!p) return plan.pages.length ? "<p class=sub>Choose a page to plan it.</p>" : "";
    const cast = people(), made = madeFrom(p.id), who = [["guess", "Speaker: guess"], ...cast.map((e) => [e.id, "Speaker: " + e.name]), ["left", "Person on the left"], ["right", "Person on the right"], ["main", "Largest person"], ["off", "Off panel"]];
    return `<div class="editor" id="ref-${p.id}"><div><canvas id="pnSketch" aria-label="Sketch page ${i + 1}"></canvas>
      <div class="line">${act("tool", "Draw", "pen", tool === "pen" ? "primary" : "")}${act("tool", "Erase", "eraser", tool === "eraser" ? "primary" : "")}${act("clearSketch", "Clear sketch", i, "", p.sketch.length ? "" : "disabled")}</div></div>
      <div><div class="line"><b class="grow">Page ${i + 1}, ${i === 0 ? "first page" : (i + 1) % 2 ? "facing page " + i : "right after a page turn"}</b>${order("pages", i, plan.pages.length)}${act("dropPage", "Delete page", i)}</div>
      <div class="two"><label class="field"><span>Beat</span>${choose(`pages.${i}.beat`, [["", "None"], ...plan.beats.map((b) => [b.id, (b.title || C.BEATS[b.kind]) + (b.cut ? " (cut)" : "")])])}</label>
      <label class="field"><span>Panels</span><select data-panels="${i}">${[0, 1, 2, 3, 4, 5, 6].map((v) => `<option ${v === p.panels.length ? "selected" : ""}>${v}</option>`).join("")}</select></label></div>
      ${tick(`pages.${i}.reveal`, "Page-turn reveal")}
      ${field("Notes", `pages.${i}.note`, { rows: 2, hint: "What must the reader feel or learn here?" })}
      ${p.panels.map((x, j) => `<div class="panelRow"><b>${j + 1}</b><textarea rows="3" data-p="pages.${i}.panels.${j}.shot" data-draw="1" maxlength="2000" aria-label="Panel ${j + 1} picture" placeholder="Angle, place, one visible action">${esc(x.shot)}</textarea>
        <textarea rows="3" data-p="pages.${i}.panels.${j}.text" data-draw="1" maxlength="400" aria-label="Panel ${j + 1} words" placeholder="Balloon or caption">${esc(x.text)}</textarea>
        <span class="pair">${choose(`pages.${i}.panels.${j}.type`, C.TYPES.map((t) => [t, t]), "Balloon type")}${choose(`pages.${i}.panels.${j}.speaker`, who, "Speaker")}</span></div>`).join("")}
      <div class="line">${made.length ? act("openMade", "Open the built page", p.id, "primary") : act("buildOne", "Build this page", p.id, "primary", p.panels.length ? "" : "disabled title=\"Choose the number of panels first\"")}${act("notePage", "Add a feedback note", p.id)}</div>
      <small>${made.length ? "This page is in Page mode now. Changes here do not alter it." : "Building adds an editable page to the project with this layout, lettering and cast. Drawing starts separately."}</small></div></div>`;
  }

  // ---------- Larry ----------
  async function ask(action, extra) {
    const res = await fetch("/comic/api/larry", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json", "X-Comic-Studio": "storyboard" }, body: JSON.stringify({ action, ...extra }) });
    const data = await res.json(); if (!res.ok || data.error) throw Error(data.error || "Larry did not answer."); return data;
  }
  const larryBox = () => `<div class="card"><div class="line"><label class="grow">Book <select id="pnBook"><option value="">Choose a book</option>${larry.books.map((b) => `<option value="${esc(b.id)}" ${b.id === larry.book ? "selected" : ""}>${esc(b.title)}</option>`).join("")}</select></label>${act("larryOff", "Hide")}</div>
    ${!larry.book ? "" : stage === "story" ? `<label class="field"><span>Chapters to bring in as beats</span><select id="pnPick" multiple size="8">${larry.chapters.map((c) => `<option value="${esc(c.id)}">${esc(c.title)} (${c.scenes.length})</option>`).join("")}</select></label>${act("larryBeats", "Add scenes as beats", "", "primary")} <small>Titles and links only. The text stays in Larry until you ask for it.</small>`
      : `<label class="field"><span>Codex entries to bring in</span><select id="pnPick" multiple size="10">${larry.entries.map((e) => `<option value="${esc(e.id)}">${esc(e.title)}</option>`).join("")}</select></label>${act("larryEntries", "Add to the visual bible", "", "primary")} <small>Their text goes into Notes. Write the visible look yourself.</small>`}
    <small style="display:block;margin-top:6px">Hold Ctrl to choose several. Nothing is written back to Larry.</small></div>`;
  async function larryBook(book) {
    larry.book = book; if (!book) return;
    [larry.chapters, larry.scenes, larry.entries] = await Promise.all(["chapters", "scenes", "entries"].map((a) => ask(a, { book })));
  }
  const picked = () => { const v = [...$("#pnPick").selectedOptions].map((o) => o.value); if (!v.length) throw Error("Choose something in the list first."); return v; };

  // ---------- pictures ----------
  const picUrl = (file) => `/view?type=input&subfolder=larry_plan&filename=${encodeURIComponent(file)}`;
  async function addPicture(file) {
    const image = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(image.width, image.height)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(image.width * k)); c.height = Math.max(1, Math.round(image.height * k));
    c.getContext("2d").drawImage(image, 0, 0, c.width, c.height); image.close();
    const blob = await new Promise((done) => c.toBlob(done, "image/png")), hash = new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()));
    const name = Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40) + ".png", form = new FormData();
    form.append("image", blob, name); form.append("subfolder", "larry_plan");
    const res = await fetch("/upload/image", { method: "POST", body: form }); if (!res.ok) throw Error("The picture could not be saved.");
    const saved = await res.json();
    if (!plan.look.pictures.some((p) => p.file === saved.name)) plan.look.pictures.push({ file: saved.name, note: "" });
  }
  const loadImage = async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; };
  function pixels(im, max) {
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height); return { c, g, data: g.getImageData(0, 0, c.width, c.height) };
  }
  /** Black shape of a figure: everything that the background does not reach from the edges. */
  function silhouette(im) {
    const { c, g, data } = pixels(im, 360), px = data.data, w = c.width, h = c.height, seen = new Uint8Array(w * h), stack = [];
    for (let x = 0; x < w; x++) stack.push([x, -1], [x + (h - 1) * w, -1]); for (let y = 0; y < h; y++) stack.push([y * w, -1], [y * w + w - 1, -1]);
    const far = (a, b) => Math.abs(px[a * 4] - px[b * 4]) + Math.abs(px[a * 4 + 1] - px[b * 4 + 1]) + Math.abs(px[a * 4 + 2] - px[b * 4 + 2]), corner = [0, w - 1, (h - 1) * w, h * w - 1];
    while (stack.length) {
      const [i, from] = stack.pop(); if (seen[i]) continue;
      const clear = px[i * 4 + 3] < 40; if (!clear && (from < 0 ? Math.min(...corner.map((k) => far(i, k))) > 60 : far(i, from) > 24 || Math.min(...corner.map((k) => far(i, k))) > 130)) continue;
      seen[i] = 1; const x = i % w; if (x) stack.push([i - 1, i]); if (x < w - 1) stack.push([i + 1, i]); if (i >= w) stack.push([i - w, i]); if (i < w * (h - 1)) stack.push([i + w, i]);
    }
    for (let i = 0; i < w * h; i++) { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 20; px[i * 4 + 3] = seen[i] ? 0 : 255; }
    g.putImageData(data, 0, 0); return c;
  }
  async function colorsFrom(files) {
    const bins = new Map();
    for (const f of files) { const { data } = pixels(await loadImage(picUrl(f)), 90); for (let i = 0; i < data.data.length; i += 4) { const [r, g, b] = data.data.slice(i, i + 3), k = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5), v = bins.get(k) || [0, 0, 0, 0]; v[0] += r; v[1] += g; v[2] += b; v[3]++; bins.set(k, v); } }
    const out = [];
    for (const [r, g, b, n] of [...bins.values()].sort((a, z) => z[3] - a[3])) { const c = [r / n, g / n, b / n]; if (out.every((o) => o.reduce((s, v, i) => s + Math.abs(v - c[i]), 0) > 90)) out.push(c); if (out.length === 6) break; }
    return out.map((c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""));
  }

  // ---------- thumbnails ----------
  /** One planned page on a canvas: frames, who is where in words, balloon space and the author's sketch. */
  function drawThumb(c, p, n, width) {
    const f = plan.format, s = C.size(f), W = width, H = Math.round(width * s.h / s.w), g = c.getContext("2d"); c.width = W; c.height = H;
    g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, W, H);
    const k = W / (s.w * 300 / 25.4), off = 3 * 300 / 25.4;
    if (p.panels.length) {
      const made = window.CSPages.storyPage(p.panels.map((x, i) => ({ id: "t" + i, text: x.text.trim(), type: x.type, speaker: "guess" })), f.rtl, "", { ...pageFormat(), dpi: 300 });
      made.frames.forEach((r, i) => {
        const x = (r.x - off) * k, y = (r.y - off) * k, w = r.w * k, h = r.h * k; g.save(); g.beginPath(); g.rect(x, y, w, h); g.strokeStyle = "#333"; g.lineWidth = Math.max(1, W / 300); g.stroke(); g.clip();
        if (width > 200) { g.fillStyle = "#6c7480"; g.font = `${W / 38}px system-ui`; wrap(g, p.panels[i].shot, w - W / 30).slice(0, 5).forEach((t, j, all) => g.fillText(t, x + W / 60, y + h - (all.length - j - .4) * W / 32)); }
        g.restore();
      });
      for (const b of made.bubbles) {
        const x = (b.x - off) * k, y = (b.y - off) * k, w = b.w * k, h = b.h * k; g.beginPath(); if (b.type === "caption") g.rect(x, y, w, h); else g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7);
        g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#55606d"; g.lineWidth = Math.max(1, W / 400); g.stroke();
        if (width > 200) { g.save(); g.clip(); g.fillStyle = "#222"; g.font = `${W / 42}px system-ui`; g.textAlign = "center"; const t = wrap(g, b.text, w * .8); t.forEach((v, j) => g.fillText(v, x + w / 2, y + h / 2 + (j - (t.length - 1) / 2 + .3) * W / 38)); g.restore(); }
      }
    } else if (p.note && width > 200) { g.fillStyle = "#6c7480"; g.font = `${W / 30}px system-ui`; wrap(g, p.note, W * .8).slice(0, 12).forEach((t, j) => g.fillText(t, W * .1, H * .15 + j * W / 24)); }
    g.strokeStyle = "#1b3f8f"; g.lineWidth = Math.max(1, W / 170); g.lineJoin = g.lineCap = "round";
    for (const q of p.sketch) { g.beginPath(); for (let i = 0; i < q.length; i += 2) g.lineTo(q[i] / 1000 * W, q[i + 1] / 1000 * H); if (q.length === 2) g.lineTo(q[0] / 1000 * W + 1, q[1] / 1000 * H); g.stroke(); }
    g.font = `bold ${Math.max(10, W / 24)}px system-ui`; g.fillStyle = p.reveal ? "#b3261e" : "#555"; g.textAlign = "center"; g.fillText(n + (p.reveal ? " ★" : ""), W / 2, H - Math.max(4, W / 90));
  }
  function wrap(g, s, max) { const out = []; let line = ""; for (const w of String(s || "").split(/\s+/)) { const t = line ? line + " " + w : w; if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; }
  const pageFormat = () => { const f = plan.format, s = C.size(f); return { size: f.trim, dpi: f.dpi, ...(f.trim === "custom" ? { custom: s } : {}) }; };
  function sketching(c, p, n) {
    let line = null; const show = () => drawThumb(c, p, n, 640), pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top].map((v, i) => Math.round(Math.max(0, Math.min(1, v / (i ? r.height : r.width))) * 1000)); };
    const erase = ([x, y]) => { const keep = p.sketch.filter((q) => { for (let i = 0; i < q.length; i += 2) if (Math.hypot(q[i] - x, q[i + 1] - y) < 25) return false; return true; }); if (keep.length !== p.sketch.length) { p.sketch = keep; show(); } };
    c.onpointerdown = (e) => { if (e.button) return; c.setPointerCapture(e.pointerId); if (tool === "eraser") { line = []; return erase(pos(e)); } if (p.sketch.length >= 600) return say("This sketch is full. Erase something first.", true); line = pos(e); p.sketch.push(line); show(); };
    c.onpointermove = (e) => { if (!line) return; const at = pos(e); if (tool === "eraser") return erase(at); if (line.length < 1200 && Math.hypot(at[0] - line.at(-2), at[1] - line.at(-1)) >= 5) { line.push(...at); show(); } };
    c.onpointerup = c.onpointercancel = () => { if (!line) return; line = null; commit(); const t = d.querySelector(`[data-thumb="${n - 1}"]`); if (t) drawThumb(t, p, n, 180); const b = d.querySelector('[data-do="clearSketch"]'); if (b) b.disabled = !p.sketch.length; };
    show();
  }
  function readThrough() {
    const all = C.spreads(plan.pages.length), box = $("#planRead"); spread = Math.max(0, Math.min(spread, all.length - 1));
    box.hidden = false;
    box.innerHTML = `<div class="open ${plan.format.rtl ? "rtl" : ""}">${all[spread].map((n) => n ? `<canvas data-read="${n}" aria-label="Page ${n}"></canvas>` : "").join("")}</div>
      <div class="line">${act("turn", plan.format.rtl ? "Next page" : "Back", plan.format.rtl ? 1 : -1)}<span>${spread + 1} of ${all.length}</span>${act("turn", plan.format.rtl ? "Back" : "Next page", plan.format.rtl ? -1 : 1)}
      <input id="pnReadNote" maxlength="2000" placeholder="Slow? Rushed? Note it here" aria-label="Note on these pages" style="width:280px">${act("readNote", "Add note")}${act("readOff", "Stop reading")}</div>`;
    box.querySelectorAll("canvas").forEach((c) => drawThumb(c, plan.pages[c.dataset.read - 1], +c.dataset.read, 900));
  }
  function printDummy(how) {
    const n = plan.pages.length, sides = how === "booklet" ? C.booklet(n, plan.format.rtl) : C.spreads(n).map((s) => plan.format.rtl ? [...s].reverse() : s);
    const frame = document.createElement("iframe"); frame.style.cssText = "position:fixed;width:1px;height:1px;bottom:0;border:none"; document.body.append(frame);
    const doc = frame.contentDocument;
    doc.head.innerHTML = "<style>@page{size:landscape;margin:8mm}body{margin:0}section{height:96vh;break-after:page;display:flex;justify-content:center}section:last-child{break-after:auto}div{width:50%;display:flex}div:first-child{justify-content:flex-end}canvas{height:100%;max-width:100%;object-fit:contain}</style>";
    for (const side of sides) { const s = doc.body.appendChild(doc.createElement("section")); for (const p of side) { const half = s.appendChild(doc.createElement("div")); if (p) drawThumb(half.appendChild(doc.createElement("canvas")), plan.pages[p - 1], p, 900); } }
    frame.contentWindow.onafterprint = () => frame.remove(); frame.contentWindow.print();
    say(how === "booklet" ? "Print on both sides, flip on the short edge, then fold and staple." : "Facing pages sent to the print window.");
  }
  function script() {
    const who = (v) => plan.bible.find((e) => e.id === v)?.name.toUpperCase() || "";
    const text = [project.name.toUpperCase(), plan.hook.logline, "", ...plan.pages.flatMap((p, i) => ["PAGE " + (i + 1) + (p.reveal ? " (page-turn reveal)" : "") + ", " + p.panels.length + " panels", ...(p.note ? ["Note: " + p.note] : []), "",
      ...p.panels.flatMap((x, j) => ["Panel " + (j + 1) + ". " + x.shot, ...(x.text.trim() ? ["    " + [who(x.speaker), x.type === "speech" ? "" : "(" + x.type + ")"].filter(Boolean).join(" ") + ": " + x.text.trim()] : []), ""])])].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = (project.name || "Comic").replace(/[\\/:*?"<>|]/g, "_") + " - script.txt"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  // ---------- building real pages ----------
  async function build(data, pageIds, tell, pr = S.project) {
    const before = plan; let made = [];
    for (const [i, pid] of pageIds.entries()) {
      const p = data.pages.find((x) => x.id === pid), n = data.pages.indexOf(p) + 1;
      if (!p) throw Error("Unknown planned page."); if (madeFrom(pid, pr).length) throw Error("Page " + n + " is already built.");
      let shots; try { shots = C.shots(data, p); } catch (e) { throw Error("Page " + n + ": " + e.message); }
      const s = C.size(data.format), home = data.beats.find((b) => b.id === p.beat);
      made.push(await window.CSStory.addPage({ shots, style: C.styleLine(data), rtl: data.format.rtl, name: n + ". " + (home?.title || "Page"), planPage: pid,
        format: { size: data.format.trim, dpi: data.format.dpi, ...(data.format.trim === "custom" ? { custom: s } : {}) } }, (t) => tell(`Page ${i + 1} of ${pageIds.length}: ${t}`)));
      if (S.project !== pr) throw Error("The project changed.");
    }
    // Keep built pages in the order of the plan, in the places they already take up among the other pages.
    const rank = (p) => data.pages.findIndex((x) => x.id === p.planPage), slots = pr.pages.map((p, i) => rank(p) >= 0 ? i : -1).filter((i) => i >= 0);
    const sorted = slots.map((i) => pr.pages[i]).sort((a, b) => rank(a) - rank(b)); slots.forEach((i, j) => { pr.pages[i] = sorted[j]; });
    CS.save(); return made;
  }
  async function buildHere(ids) {
    if (!ids.length) throw Error("No page is ready. Each panel needs a picture description first.");
    if (C.gate(plan, "thumbnails") !== "passed" && !confirm("The thumbnails have not been reviewed yet. Build " + (ids.length === 1 ? "this page" : ids.length + " pages") + " anyway?")) return;
    await commit(); const made = await build(plan, ids, say, project);
    say(`Built ${made.length} page${made.length === 1 ? "" : "s"}. Draw them from Page mode, Story to page or the Book dashboard.`);
  }

  // ---------- buttons ----------
  const DO = {
    undo() { commit(); const back = undo.pop(); if (!back) return; last = back; plan = C.clean(JSON.parse(back)); last = JSON.stringify(plan); store(); },
    async close() {
      await commit(); if (stored !== last && !broken) await store();
      if (stored !== last && !confirm("Your latest changes are not saved. " + (broken || "ComfyUI did not answer.") + " Close anyway and lose them?")) return false;
      d.close();
    },
    stage(v) { stage = v; larry = null; main.scrollTop = 0; },
    go(v) { const [s, ref] = v.split(":"); stage = s; larry = null; if (s === "pages" && plan.pages.some((p) => p.id === ref)) pageId = ref; draw(); (ref && d.querySelector("#ref-" + ref) || main).scrollIntoView({ block: ref ? "center" : "start" }); return false; },
    up(v) { const [k, i] = v.split(":"); C.move(plan[k], +i, +i - 1); }, down(v) { const [k, i] = v.split(":"); C.move(plan[k], +i, +i + 1); },
    structure() { C.addStructure(plan, $("#pnStructure").value); }, addBeat() { plan.beats.push(C.beat()); }, share() { C.sharePages(plan); }, alternate() { C.alternate(plan); },
    cut(i) { plan.beats[i].cut = !plan.beats[i].cut; }, dropBeat(i) { plan.beats.splice(i, 1); },
    addEntry(kind) { const e = C.entry({ kind }); plan.bible.unshift(e); },
    dropEntry(i) { const [e] = plan.bible.splice(i, 1); for (const b of plan.beats) { b.who = b.who.filter((x) => x !== e.id); if (b.focus === e.id) b.focus = ""; } for (const p of plan.pages) for (const x of p.panels) if (x.speaker === e.id) x.speaker = "guess"; },
    async upload(i) {
      const e = plan.bible[i], saved = await window.CSReferences.open(e.asset && assets.some((a) => a.id === e.asset.id && a.kind === e.asset.kind) ? { ...e.asset } : { name: e.name, kind: { character: "character", prop: "item", place: "location" }[e.kind] });
      if (!saved) return; e.asset = { kind: saved.kind, id: saved.id, name: saved.name }; e.name ||= saved.name; assets = await CS.api("/comic/api/assets");
    },
    async lineup() {
      const box = $("#pnLineup"); box.className = "line-up"; box.textContent = "Working…"; const out = [];
      for (const e of plan.bible.filter((x) => x.kind === "character" && x.asset)) {
        const a = await CS.api(`/comic/api/asset/${e.asset.kind}/${e.asset.id}`).catch(() => null), ref = a && ((a.refs || []).find((r) => r.role === "body") || (a.refs || []).find((r) => r.file === a.preview)); if (!ref) continue;
        try { const div = document.createElement("div"); div.append(silhouette(await loadImage(`/comic/api/asset_file/${e.asset.kind}/${e.asset.id}/refs/${ref.file}`)), e.name); out.push(div); } catch { /* a missing file leaves a gap */ }
      }
      box.replaceChildren(...(out.length ? out : ["No full-body pictures found."])); return false;
    },
    addColor() { plan.look.palette.push("#4a6a7a"); }, dropColor(i) { plan.look.palette.splice(i, 1); }, dropPic(i) { plan.look.pictures.splice(i, 1); },
    async fromPictures() { plan.look.palette = await colorsFrom(plan.look.pictures.map((p) => p.file)); },
    script() { script(); return false; },
    fill() { const n = C.fillPages(plan); pageId ||= plan.pages[0]?.id || ""; say("Added " + n + " pages."); },
    addPage() { const i = plan.pages.findIndex((p) => p.id === pageId), p = C.sheet({ beat: plan.pages[i]?.beat }); plan.pages.splice(i < 0 ? plan.pages.length : i + 1, 0, p); pageId = p.id; },
    dropPage(i) { plan.pages.splice(i, 1); pageId = plan.pages[Math.min(i, plan.pages.length - 1)]?.id || ""; },
    page(v) { pageId = v; }, tool(v) { tool = v; }, clearSketch(i) { plan.pages[i].sketch = []; },
    split(i) {
      const b = plan.beats[i]; if (!b.script.trim()) throw Error("Write or bring in the scene first.");
      const old = plan.pages.filter((p) => p.beat === b.id), used = old.filter((p) => p.panels.length || p.sketch.length || p.note);
      if (used.some((p) => madeFrom(p.id).length)) throw Error("This beat has pages that are already built.");
      if (used.length && !confirm("Replace the " + old.length + " planned pages of this beat? You can undo this.")) return false;
      const fresh = window.CSStory.split(b.script.split(/^\s*\*\*\*\s*$/m).filter((t) => t.trim()).map((body) => ({ body })), +$("#pnPer").value, 30).map((p) => C.sheet({ beat: b.id, panels: p.rows }));
      let at = plan.pages.findIndex((p) => p.beat === b.id);
      if (at < 0) { const before = new Set(plan.beats.slice(0, i).map((x) => x.id)); at = plan.pages.reduce((n, p, j) => before.has(p.beat) ? j + 1 : n, 0); }
      plan.pages = plan.pages.filter((p) => p.beat !== b.id); plan.pages.splice(at, 0, ...fresh); b.pages = fresh.length; pageId = fresh[0].id;
      say(`${fresh.length} pages. Turn the prose in each panel into one visible moment.`);
    },
    async sceneText(i) { const b = plan.beats[i]; if (b.script.trim() && !confirm("Replace the text of this beat with the scene from Larry?")) return false; const got = await ask("scene", { book: b.scene.book, scene: b.scene.scene }); b.script = got.body.slice(0, 60000); b.scene.sha256 = got.sha256 || ""; if (got.body.length > 60000) say("This scene is very long. Only the first 60,000 characters were brought in.", true); },
    read() { spread = 0; readThrough(); return false; }, turn(v) { spread += +v; readThrough(); return false; }, readOff() { $("#planRead").hidden = true; },
    readNote() { const t = $("#pnReadNote").value.trim(), n = C.spreads(plan.pages.length)[spread].find(Boolean); if (t) { plan.notes.push(C.note({ stage: "thumbnails", ref: plan.pages[n - 1].id, text: t })); commit(); } readThrough(); return false; },
    print(how) { printDummy(how); return false; },
    async buildOne(v) { await buildHere([v]); },
    async build() { await buildHere(plan.pages.filter((p) => p.panels.length && p.panels.every((x) => x.shot.trim()) && !madeFrom(p.id).length).map((p) => p.id)); },
    async openMade(v) { await commit(); const p = madeFrom(v)[0]; d.close(); S.pageId = p.id; document.getElementById("modePage").click(); window.CSPages.selectPage(p.id); return false; },
    notePage(v) { const t = prompt("Feedback on this page:"); if (t?.trim()) plan.notes.push(C.note({ stage: madeFrom(v).length ? "roughs" : "thumbnails", ref: v, text: t.trim() })); },
    addNote() { const t = $("#pnNote").value.trim(); if (!t) throw Error("Write the note first."); plan.notes.push(C.note({ stage: $("#pnNoteStage").value, from: $("#pnNoteFrom").value, text: t })); }, dropNote(i) { plan.notes.splice(i, 1); },
    pass(g) { plan.gates[g] = { at: Date.now(), mark: C.stamp(plan, g, artOf(project)) }; }, unpass(g) { delete plan.gates[g]; },
    async larry() { larry = { books: await ask("books"), book: "" }; if (larry.books.length === 1) await larryBook(larry.books[0].id); }, larryOff() { larry = null; },
    larryBeats() {
      const ids = new Set(picked()), have = new Set(plan.beats.map((b) => b.scene?.scene)); let n = 0;
      for (const c of larry.chapters.filter((x) => ids.has(x.id))) for (const s of c.scenes) if (!have.has(s)) { plan.beats.push(C.beat({ title: larry.scenes.find((x) => x.id === s)?.title || c.title, scene: { book: larry.book, scene: s } })); n++; }
      larry = null; say(n ? `Added ${n} scenes. Mark the turning points and cut what the comic can lose.` : "Those scenes are already here.");
    },
    async larryEntries() {
      const ids = picked(); let n = 0;
      for (const id of ids) {
        const label = larry.entries.find((e) => e.id === id)?.title || "", type = label.split(" · ")[0].toLowerCase(), got = await ask("entry", { book: larry.book, entry: id });
        say(`Reading ${++n} of ${ids.length}`); if (plan.bible.some((e) => e.name.toLowerCase() === got.name.toLowerCase())) continue;
        const asset = assets.find((a) => window.CSReferences.same(a.name, got.name));
        plan.bible.push(C.entry({ name: got.name, notes: got.body, kind: /char|person|people/.test(type) ? "character" : /loc|place|setting/.test(type) ? "place" : "prop", asset }));
      }
      larry = null; say("Added. Now write the look of each one in a few visible words.");
    },
  };
  const kept = new Set();
  let working = false;
  async function run(name, arg) {
    if (working) return; working = true;
    if (/^(beats|pages|bible):|^\d+$/.test(arg)) commit();                      // typing and the button are two undo steps
    try {
      told = ""; const again = await DO[name](/^\d+$/.test(arg) ? +arg : arg), message = told;
      if (d.open) { if (name !== "undo") commit(); if (again !== false) draw(); }
      if (message) saving.then(() => { if (stored === last) say(message); });  // "Saved" must not hide what just happened
    }
    catch (e) { say(e.message, true); } finally { working = false; }
  }
  d.addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (b && !b.disabled) run(b.dataset.do, b.dataset.arg || ""); });
  d.addEventListener("toggle", (e) => { const k = e.target.dataset?.keep; if (k && e.target.isConnected) e.target.open ? kept.add(k) : kept.delete(k); }, true);
  const set = (path, value) => { const keys = path.split("."), last = keys.pop(), o = keys.reduce((x, k) => x[k], plan); o[last] = value; };
  d.addEventListener("input", (e) => {
    const t = e.target, p = t.dataset.p; if (!p || t.dataset.r) return;
    set(p, t.value); touched();
    if (t.dataset.draw) { const i = +p.split(".")[1]; drawThumb($("#pnSketch"), plan.pages[i], i + 1, 640); }
  });
  d.addEventListener("change", async (e) => {
    const t = e.target, D = t.dataset;
    try {
      if (D.p && D.r) set(D.p, t.type === "checkbox" ? t.checked : D.p === "format.rtl" ? t.value === "true" : t.type === "number" || D.p === "format.dpi" ? +t.value : t.value);
      else if (D.who) { const [i, v] = D.who.split(":"), b = plan.beats[i]; b.who = t.checked ? [...b.who, v] : b.who.filter((x) => x !== v); }
      else if (D.face) { const [i, v] = D.face.split(":"), x = plan.bible[i]; x.faces = t.checked ? [...x.faces, v] : x.faces.filter((f) => f !== v); }
      else if (D.asset) { const a = assets.find((x) => x.kind + "/" + x.id === t.value); plan.bible[D.asset].asset = a ? { kind: a.kind, id: a.id, name: a.name } : null; }
      else if (D.panels) { const p = plan.pages[D.panels], n = +t.value, lost = p.panels.slice(n).some((x) => x.shot.trim() || x.text.trim()); if (!lost || confirm("Remove the last panels and what you wrote in them? You can undo this.")) { commit(); p.panels = Array.from({ length: n }, (_, i) => p.panels[i] || C.panel()); } }
      else if (t.id === "pnPics") { say("Adding pictures…"); for (const f of t.files) await addPicture(f); }
      else if (t.id === "pnBook") await larryBook(t.value);
      else return;
      plan = C.clean(plan); commit(); draw();
    } catch (err) { say(err.message, true); }
  });
  d.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (!$("#planRead").hidden && !/INPUT/.test(e.target.tagName) && /^Arrow(Left|Right)$/.test(e.key)) { spread += (e.key === "ArrowRight") !== plan.format.rtl ? 1 : -1; readThrough(); }
  });
  d.addEventListener("cancel", (e) => { if (e.target !== d) return; e.preventDefault(); if (!$("#planRead").hidden) run("readOff", ""); else run("close", ""); });

  function draw() {
    const focus = document.activeElement?.dataset?.p, top = main.scrollTop;
    const todo = C.check(plan, artOf(project)), count = (s) => todo.filter((x) => x.stage === s).length;
    $("nav").innerHTML = STAGES.map(([k, t, sub]) => `<button data-do="stage" data-arg="${k}" ${k === stage ? 'aria-current="step"' : ""}>${t}<small>${count(k) ? count(k) + " to look at" : sub}</small></button>`).join("");
    main.innerHTML = VIEW[stage](); $("#pnUndo").disabled = !undo.length; main.scrollTop = top; $("#planRead").hidden = true;
    d.querySelectorAll("[data-thumb]").forEach((c) => drawThumb(c, plan.pages[c.dataset.thumb], +c.dataset.thumb + 1, 180));
    const i = plan.pages.findIndex((p) => p.id === pageId); if (stage === "pages" && i >= 0) sketching($("#pnSketch"), plan.pages[i], i + 1);
    if (focus) d.querySelector(`[data-p="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  }
  async function open() {
    if (!S.project || S.loading) return CS.status("Open a project first.");
    try {
      await commitIfOpen(); CS.storePanel();
      const pr = S.project, [got, list] = await Promise.all([read(pr.id), CS.api("/comic/api/assets").catch(() => [])]);
      if (pr !== S.project) return;
      if (project !== pr) { stage = "story"; pageId = ""; kept.clear(); }
      project = pr; ({ plan, rev } = got); assets = list; last = stored = JSON.stringify(plan); undo = []; broken = ""; larry = null;
      $("#pnName").textContent = pr.name; say(rev ? "" : "New plan. It saves as you type."); d.showModal(); draw(); main.scrollTop = 0;
    } catch (e) { CS.status(e.message); }
  }
  const commitIfOpen = () => (d.open ? commit() : saving);
  document.getElementById("openPlan").onclick = open;

  // ---------- the same plan for AI apps (assistant.js). Requests only arrive while this window is closed. ----------
  const need = () => { if (!S.project) throw Error("Open a project first."); return S.project; };
  async function forAI() {
    await commitIfOpen(); const pr = need(), { plan: p } = await read(pr.id), art = artOf(pr);
    return { project: pr.name, ...p, pages: p.pages.map(({ sketch, ...x }, i) => ({ number: i + 1, ...x, sketched: sketch.length > 0, built: madeFrom(x.id, pr)[0]?.id })), beats: p.beats.map(({ script, ...b }) => ({ ...b, script_words: script.split(/\s+/).filter(Boolean).length })),
      reviews: Object.fromEntries(Object.keys(C.GATES).map((g) => [g, C.gate(p, g, art)])), gates: undefined, checks: C.check(p, art).map((x) => x.text) };
  }
  async function change(params) {
    await commitIfOpen(); const pr = need(), old = await read(pr.id), { plan: next, added } = C.patch(old.plan, params);
    await request(pr.id, { plan: next, rev: old.rev });
    return { saved: true, added, checks: C.check(next, artOf(pr)).map((x) => x.text) };
  }
  async function buildFor(pid, tell) { const pr = need(), { plan: p } = await read(pr.id); return (await build(p, [pid], tell, pr))[0]; }
  window.CSPlan = { open, read: forAI, change, build: buildFor };
})();
