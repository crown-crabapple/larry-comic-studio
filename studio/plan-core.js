// Larry Comic Studio, 2027-01-01. The rules of a comic plan: its shape, story structures, page order and checks.
// No page access here, so the same code serves the Plan window, AI requests and the tests.
(() => {
  "use strict";
  const BEATS = { opening: "Opening", inciting: "Inciting incident", rising: "Rising action", turn: "Turning point", midpoint: "Midpoint",
    low: "Low point", climax: "Climax", ending: "Ending", bridge: "Bridge scene" };
  const KINDS = { character: "Character", prop: "Prop or outfit", place: "Setting" };
  const METHODS = { thumbnail: "Thumbnails first", prose: "Scenes and dialogue first", panel: "Panel by panel" };
  const TRIMS = { us_comic: ["US comic, 6.625 × 10.25 in", 168, 260], graphic_novel: ["Graphic novel, 6 × 9 in", 152.4, 228.6],
    digest: ["Digest, 5.5 × 8.5 in", 139.7, 215.9], manga_b5: ["Manga B5, 182 × 257 mm", 182, 257], a4: ["A4, 210 × 297 mm", 210, 297],
    square: ["Square, 210 × 210 mm", 210, 210], custom: ["Custom size", 0, 0] };
  const GATES = { outline: "Outline", thumbnails: "Thumbnails", roughs: "Rough art" };
  const FACES = ["Calm", "Joy", "Anger", "Fear", "Grief", "Sly"];
  const TYPES = ["speech", "caption", "thought", "shout", "whisper", "radio"];
  const SPEAKERS = ["guess", "left", "right", "main", "off"];
  const HOOK = { logline: 400, premise: 4000, why_visual: 2000, theme_question: 600, central_conflict: 2000, protagonist_goal: 1000, stakes: 1000, audience: 300 };
  // [kind, title, what the beat has to do, share of the book]
  const STRUCTURES = {
    three: ["Three acts", [["opening", "Opening", "Show the lead's normal life and what is missing from it.", 2], ["inciting", "Inciting incident", "Something happens that cannot be ignored.", 1],
      ["turn", "First turning point", "The lead commits. There is no easy way back.", 2], ["rising", "Trials", "Attempts, allies and growing trouble.", 4],
      ["midpoint", "Midpoint", "A win or loss changes what the story is about.", 2], ["low", "Low point", "The old way of doing things fails.", 2],
      ["climax", "Climax", "The lead faces the central conflict and chooses.", 4], ["ending", "Ending", "Show what changed. Mirror the opening.", 1]]],
    four: ["Four parts (ki-shō-ten-ketsu)", [["opening", "Introduction", "Meet the people and the place.", 2], ["rising", "Development", "Spend time with them. Deepen without conflict if you like.", 3],
      ["turn", "Twist", "An unexpected view or event.", 3], ["ending", "Reconciliation", "Let the twist and the beginning meet.", 2]]],
    journey: ["Journey", [["opening", "Home", "The world the lead knows.", 2], ["inciting", "The call", "A reason to leave.", 1], ["bridge", "Hesitation", "What the lead is afraid to lose.", 1],
      ["turn", "Crossing over", "The lead enters an unfamiliar world.", 2], ["rising", "Tests and allies", "Learn its rules. Gather friends and enemies.", 4], ["low", "The ordeal", "The greatest fear, face to face.", 3],
      ["turn", "The prize", "What was won, and what it cost.", 1], ["climax", "Last test", "Prove the change is real.", 3], ["ending", "Return", "Bring something back.", 1]]],
    short: ["Short story", [["opening", "Situation", "One person, one place, one want.", 2], ["inciting", "Problem", "The want is blocked.", 1], ["rising", "Attempt", "It gets worse.", 3],
      ["climax", "Choice", "One decision that shows who they are.", 2], ["ending", "Last image", "The picture the reader keeps.", 1]]],
  };

  let n = 0;
  const id = () => Date.now().toString(36) + (n++ % 1296).toString(36).padStart(2, "0") + Math.random().toString(36).slice(2, 5);
  const text = (v, max = 2000) => typeof v === "string" ? v.slice(0, max) : "";
  const num = (v, lo, hi, or) => Number.isFinite(+v) && v !== "" && v !== null ? Math.min(hi, Math.max(lo, +v)) : or;
  const pick = (v, list, or) => (Array.isArray(list) ? list.includes(v) : Object.hasOwn(list, v)) ? v : or;
  const list = (v, max, make) => (Array.isArray(v) ? v : []).slice(0, max).filter((x) => x && typeof x === "object").map(make);
  const key = (v) => text(v, 40).replace(/[^\w-]/g, "") || id();

  const beat = (b = {}) => ({ id: key(b.id), title: text(b.title, 160), kind: pick(b.kind, BEATS, "rising"), summary: text(b.summary, 4000), focus: text(b.focus, 40),
    theme: text(b.theme, 1000), who: (Array.isArray(b.who) ? b.who : []).filter((x) => typeof x === "string").slice(0, 40), pages: Math.round(num(b.pages, 0, 200, 0)), cut: !!b.cut,
    script: text(b.script, 60000), scene: b.scene && typeof b.scene === "object" && typeof b.scene.scene === "string" ? { book: text(b.scene.book, 200), scene: text(b.scene.scene, 200), sha256: text(b.scene.sha256, 64) } : null });
  const entry = (e = {}) => ({ id: key(e.id), name: text(e.name, 80), kind: pick(e.kind, KINDS, "character"), role: text(e.role, 300), want: text(e.want, 1000), arc: text(e.arc, 1000),
    look: text(e.look, 300), shape: text(e.shape, 600), notes: text(e.notes, 8000), faces: (Array.isArray(e.faces) ? e.faces : []).filter((f) => FACES.includes(f)), locked: !!e.locked,
    asset: e.asset && typeof e.asset === "object" && e.asset.id ? { kind: text(e.asset.kind, 20), id: text(e.asset.id, 80), name: text(e.asset.name, 80) } : null });
  const panel = (p = {}) => ({ shot: text(p.shot, 2000), text: text(p.text, 400), type: pick(p.type, TYPES, "speech"), speaker: text(p.speaker, 80) || "guess" });
  const sheet = (p = {}) => ({ id: key(p.id), beat: text(p.beat, 40), note: text(p.note, 2000), reveal: !!p.reveal, panels: list(p.panels, 6, panel),
    sketch: (Array.isArray(p.sketch) ? p.sketch : []).slice(0, 600).filter(Array.isArray).map((s) => s.slice(0, 1200).map((v) => Math.round(num(v, 0, 1000, 0)))) });
  const note = (x = {}) => ({ id: key(x.id), stage: pick(x.stage, GATES, "outline"), ref: text(x.ref, 40), text: text(x.text, 2000), from: text(x.from, 80), done: !!x.done });

  /** A complete, valid plan from anything: an empty project, an older file or an edited one. */
  function clean(p) {
    p = p && typeof p === "object" ? p : {};
    const look = p.look || {}, f = p.format || {}, gates = {};
    for (const g of Object.keys(GATES)) if (p.gates?.[g]?.at) gates[g] = { at: num(p.gates[g].at, 0, 1e15, 0), mark: text(p.gates[g].mark, 20) };
    return {
      hook: Object.fromEntries(Object.entries(HOOK).map(([k, max]) => [k, text(p.hook?.[k], max)])),
      beats: list(p.beats, 300, beat), bible: list(p.bible, 300, entry),
      look: { style: text(look.style, 200), mood: text(look.mood, 300), palette: (Array.isArray(look.palette) ? look.palette : []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 8),
        pictures: list(look.pictures, 60, (x) => ({ file: /^[\w.-]{1,120}$/.test(x.file) ? x.file : "", note: text(x.note, 300) })).filter((x) => x.file) },
      format: { trim: pick(f.trim, TRIMS, "us_comic"), w: num(f.w, 50, 500, 168), h: num(f.h, 50, 500, 260), pages: Math.round(num(f.pages, 1, 1000, 24)), dpi: pick(+f.dpi, [300, 400, 600], 300),
        rtl: !!f.rtl, method: pick(f.method, METHODS, "thumbnail") },
      pages: list(p.pages, 1000, sheet), gates, notes: list(p.notes, 500, note),
    };
  }

  const active = (plan) => plan.beats.filter((b) => !b.cut);
  const living = (plan) => plan.bible.filter((e) => e.kind === "character");
  const size = (f) => f.trim === "custom" ? { w: f.w, h: f.h } : { w: TRIMS[f.trim][1], h: TRIMS[f.trim][2] };
  const mark = (x) => { let h = 5381; for (const c of JSON.stringify(x)) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
  /** What a review covered. When it changes afterwards, the review is out of date. Roughs depend on the artwork. */
  const stamp = (plan, gate, art = "") => mark(gate === "outline" ? [plan.hook, plan.beats.map(({ script, ...b }) => b)] : gate === "thumbnails" ? plan.pages : art);
  const gate = (plan, g, art) => !plan.gates[g] ? "open" : plan.gates[g].mark === stamp(plan, g, art) ? "passed" : "changed";

  const words = (s) => s.toLowerCase().normalize("NFKC").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  /** Bible entries named in a text. A first name is enough for a person when nobody else shares it. */
  function mentions(plan, s) {
    const hay = " " + words(s).join(" ") + " ", firsts = living(plan).map((e) => words(e.name)[0]);
    return plan.bible.filter((e) => {
      const w = words(e.name); if (!w.length) return false;
      return hay.includes(" " + w.join(" ") + " ") || e.kind === "character" && firsts.filter((f) => f === w[0]).length === 1 && hay.includes(" " + w[0] + " ");
    });
  }

  function addStructure(plan, which) {
    for (const [kind, title, summary] of STRUCTURES[which][1]) plan.beats.push(beat({ kind, title, summary }));
  }
  /** Give beats without a page count a share of the pages that are left. Every beat gets at least one. */
  function sharePages(plan) {
    const share = { bridge: 1, inciting: 1, ending: 1, rising: 4, climax: 4 }, open = active(plan).filter((b) => !b.pages);
    let left = Math.max(open.length, plan.format.pages - active(plan).reduce((s, b) => s + b.pages, 0));
    let weight = open.reduce((s, b) => s + (share[b.kind] || 2), 0);
    open.forEach((b, i) => {
      const w = share[b.kind] || 2, rest = open.length - i - 1;
      b.pages = i === open.length - 1 ? left : Math.min(left - rest, Math.max(1, Math.round(left * w / weight)));
      left -= b.pages; weight -= w;
    });
  }
  /** Alternate the theme with the characters, in order of the cast. Beats the author has set stay. */
  function alternate(plan) {
    const cast = living(plan); if (!cast.length) return;
    let turn = 0, before = "";
    for (const b of active(plan)) {
      if (!b.focus) b.focus = before === "theme" ? (cast.find((e) => b.who.includes(e.id) && e.id !== before) || cast[turn++ % cast.length]).id : "theme";
      before = b.focus;
    }
  }
  /** Add the pages that beats still need, in story order. Pages that exist are never removed or moved. */
  function fillPages(plan) {
    let at = 0, added = 0;
    for (const b of active(plan)) {
      const mine = plan.pages.map((p, i) => p.beat === b.id ? i : -1).filter((i) => i >= 0);
      if (mine.length) at = Math.max(at, mine.at(-1) + 1);
      for (let i = mine.length; i < b.pages; i++, added++) plan.pages.splice(at++, 0, sheet({ beat: b.id }));
    }
    return added;
  }
  const move = (arr, from, to) => { if (to >= 0 && to < arr.length) arr.splice(to, 0, ...arr.splice(from, 1)); };

  /** Facing pages in reading order. Page 1 stands alone, so an even page is always the first one seen after a turn. */
  function spreads(count) {
    const out = count ? [[null, 1]] : [];
    for (let i = 2; i <= count; i += 2) out.push([i, i < count ? i + 1 : null]);
    return out;
  }
  /** Sheet sides for a folded and stapled copy: [left, right], null for a blank. Sides 1 and 2 share a sheet. */
  function booklet(count, rtl) {
    const all = Math.ceil(count / 4) * 4, real = (v) => v <= count ? v : null;
    return Array.from({ length: all / 2 }, (_, i) => {
      const side = i % 2 ? [i + 1, all - i] : [all - i, i + 1];
      return (rtl ? side.reverse() : side).map(real);
    });
  }

  function colorName(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, d = hi - lo;
    if (d < .08) return l < .12 ? "black" : l < .4 ? "dark grey" : l < .7 ? "grey" : l < .93 ? "light grey" : "white";
    const h = (hi === r ? (g - b) / d + 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 % 360;
    const name = ["red", "orange", "yellow", "green", "teal", "blue", "purple", "pink"][[15, 45, 70, 165, 195, 255, 290, 345].findIndex((x) => h < x)] || "red";
    return (l < .3 ? "dark " : l > .75 ? "pale " : d / (1 - Math.abs(2 * l - 1)) < .35 ? "muted " : "") + (name === "orange" && l < .45 ? "brown" : name);
  }
  const styleLine = (plan) => [plan.look.style || "Western comic", plan.look.mood, plan.look.palette.length && "palette of " + [...new Set(plan.look.palette.map(colorName))].join(", ")].filter(Boolean).join(", ");

  /** Shots for one planned page. Entries with a saved asset bring their pictures, the others their look in words. */
  function shots(plan, page) {
    if (!page.panels.length) throw Error("This page has no panels yet.");
    return page.panels.map((p, i) => {
      let prompt = p.shot.replace(/\s+/g, " ").trim();
      if (!prompt) throw Error("Panel " + (i + 1) + " has no picture description.");
      if (prompt.length > 500) throw Error("Shorten the picture in panel " + (i + 1) + " to 500 characters. Describe one visible moment.");
      if (p.text.trim().length > 90) throw Error("Shorten the words in panel " + (i + 1) + " to 90 characters, or split the panel.");
      const here = mentions(plan, prompt), linked = here.filter((e) => e.asset);
      for (const e of here) if (!e.asset && e.look.trim()) {
        const more = prompt.replace(/([^.!?…])$/u, "$1.") + " " + e.name + ": " + e.look.replace(/\s+/g, " ").trim().replace(/\.?$/, ".");
        if (more.length <= 500) prompt = more;
      }
      const seen = here.filter((e) => e.kind === "character"), who = seen.find((e) => e.id === p.speaker);
      // The storyboard places people who have pictures. For anyone else use the side written in the shot, such as "Mara on the left".
      const side = who && p.shot.match(new RegExp(words(who.name)[0] + "\\W+(?:\\w+\\W+){0,2}?(?:on|to|at) the (left|right)", "i"))?.[1].toLowerCase();
      const speaker = SPEAKERS.includes(p.speaker) ? p.speaker : !who ? "guess" : seen.every((e) => e.asset) ? who.asset.name : side || (seen.length === 1 ? "main" : "guess");
      return { prompt, text: p.text.trim(), type: p.type, cast: linked.map((e) => e.asset.name), speaker };
    });
  }

  /** What to look at next. level: "fix" stops something from working, "look" is advice the author may ignore. */
  function check(plan, art) {
    const out = [], add = (stage, level, text, ref = "") => out.push({ stage, level, text, ref }), on = active(plan), at = (p) => plan.pages.indexOf(p) + 1;
    const name = (b) => "“" + (b.title || BEATS[b.kind]) + "”", people = living(plan);
    if (!plan.hook.logline.trim()) add("story", "look", "Write the logline: who wants what, and what stands in the way.");
    else if (plan.hook.logline.trim().split(/\s+/).length > 45) add("story", "look", "The logline has more than 45 words. Try one or two short sentences.");
    if (!plan.hook.why_visual.trim()) add("story", "look", "Say why this story needs pictures.");
    if (!on.length) add("story", "look", "Add the major beats.");
    else for (const [k, t] of [["climax", "a climax"], ["ending", "an ending"]]) if (!on.some((b) => b.kind === k)) add("story", "look", "No beat is marked as " + t + ".");
    if (on.length && !on.some((b) => b.kind === "inciting" || b.kind === "turn")) add("story", "look", "No beat is marked as an inciting incident or turning point.");
    for (let i = 2; i < on.length; i++) if (on[i].focus && on[i].focus === on[i - 1].focus && on[i].focus === on[i - 2].focus && on[i].focus !== on[i - 3]?.focus)
      add("story", "look", "Three beats in a row, up to " + name(on[i]) + ", follow " + (on[i].focus === "theme" ? "the theme" : "the same character") + ".", on[i].id);
    const sum = on.reduce((s, b) => s + b.pages, 0);
    if (on.length && sum && sum !== plan.format.pages) add("story", "look", "The beats add up to " + sum + " pages. The target is " + plan.format.pages + ".");
    for (const e of plan.bible) {
      if (!e.name.trim()) { add("bible", "fix", "An entry in the visual bible has no name.", e.id); continue; }
      if (!e.look.trim() && !e.asset) add("bible", "look", e.name + " has no look or picture yet.", e.id);
      if (e.kind === "character" && on.length && !on.some((b) => b.who.includes(e.id) || b.focus === e.id)) add("bible", "look", e.name + " is not in any beat.", e.id);
      if (e.kind === "character" && e.locked && e.faces.length < 3) add("bible", "look", "Test " + e.name + " in at least three expressions before you lock the design.", e.id);
    }
    for (const b of on) {
      const count = plan.pages.filter((p) => p.beat === b.id).length;
      if (plan.pages.length && count < b.pages) add("pages", "look", name(b) + " has " + count + " of " + b.pages + " pages.", b.id);
    }
    if (plan.pages.length % 4) add("pages", "look", plan.pages.length + " pages leave " + (4 - plan.pages.length % 4) + " blank in a stapled book. Stapled books use multiples of 4.");
    let same = 1, quiet = 0;
    plan.pages.forEach((p, i) => {
      const before = plan.pages[i - 1], words = p.panels.reduce((s, x) => s + x.text.trim().split(/\s+/).filter(Boolean).length, 0), home = plan.beats.find((b) => b.id === p.beat);
      if (p.reveal && !(at(p) % 2)) { /* seen only after the page turn */ }
      else if (p.reveal) add("pages", "look", "The reveal on page " + at(p) + " faces page " + (at(p) - 1) + ", so readers see it early. Move it to an even page.", p.id);
      if (home?.cut) add("pages", "look", "Page " + at(p) + " belongs to the cut beat " + name(home) + ".", p.id);
      if (!p.panels.length && !p.sketch.length && !p.note.trim()) add("pages", "look", "Page " + at(p) + " is empty.", p.id);
      if (words > 80) add("pages", "look", "Page " + at(p) + " has " + words + " words. Check that the pictures still have room.", p.id);
      p.panels.forEach((x, j) => { if (x.text.trim().length > 90) add("pages", "fix", "Page " + at(p) + ", panel " + (j + 1) + ": shorten the words to 90 characters.", p.id);
        if (x.shot.trim().length > 500) add("pages", "fix", "Page " + at(p) + ", panel " + (j + 1) + ": shorten the picture to 500 characters.", p.id); });
      same = before && p.panels.length && before.panels.length === p.panels.length ? same + 1 : 1;
      if (same === 4) add("pages", "look", "Pages " + (at(p) - 3) + " to " + at(p) + " all have " + p.panels.length + " panels. Vary the rhythm.", p.id);
      quiet = p.panels.length && !words ? quiet + 1 : 0;
      if (quiet === 4) add("pages", "look", "Pages " + (at(p) - 3) + " to " + at(p) + " have no words. Check for dead air.", p.id);
    });
    const climax = on.filter((b) => b.kind === "climax").reduce((s, b) => s + b.pages, 0), longest = Math.max(0, ...on.map((b) => b.pages));
    if (climax && climax * 2 < longest) add("story", "look", "The climax has " + climax + " pages and another beat has " + longest + ". It may feel rushed.");
    for (const g of Object.keys(GATES)) if (gate(plan, g, art) === "changed") add("review", "look", GATES[g] + " changed after its review.");
    return out;
  }

  /** Changes from an AI app. Items with a known id change, items without one are added. Nothing is deleted or approved. */
  function patch(old, change) {
    const plan = clean(JSON.parse(JSON.stringify(old))), ids = {};
    for (const part of ["hook", "look", "format"]) if (change[part]) for (const [k, v] of Object.entries(change[part])) {
      if (!Object.hasOwn(plan[part], k) || k === "pictures") throw Error("Unknown field " + k + ".");
      plan[part][k] = v;
    }
    const byName = (v) => v && (plan.bible.find((e) => e.id === v) || plan.bible.find((e) => e.name.trim().toLowerCase() === String(v).trim().toLowerCase()))?.id;
    const person = (v) => { const found = byName(v); if (!found) throw Error("“" + v + "” is not in the visual bible. Add it first."); return found; };
    for (const [part, make] of [["bible", entry], ["beats", beat], ["pages", sheet], ["notes", note]]) for (const raw of change[part] || []) {
      const item = { ...raw };
      if (part === "beats") { if (item.who) item.who = item.who.map(person); if (item.focus && item.focus !== "theme") item.focus = person(item.focus); }
      if (part === "pages") {
        delete item.sketch;
        if (item.beat && !plan.beats.some((b) => b.id === item.beat)) throw Error("Unknown beat " + item.beat + ".");
        if (item.panels) { if (item.panels.length > 6) throw Error("A page takes up to 6 panels."); item.panels = item.panels.map((p) => ({ ...p, speaker: !p.speaker || SPEAKERS.includes(p.speaker) ? p.speaker : person(p.speaker) })); }
      }
      if (part === "notes") delete item.done;
      const i = item.id ? plan[part].findIndex((x) => x.id === item.id) : -1;
      if (item.id && i < 0) throw Error("Unknown id " + item.id + " in " + part + ".");
      if (i >= 0) { if (plan[part][i].locked) throw Error(plan[part][i].name + " is locked by the author."); plan[part][i] = make({ ...plan[part][i], ...item }); }
      else { const made = make({ ...item, id: "", locked: false }); plan[part].push(made); (ids[part] ||= []).push(made.id); }
    }
    for (const part of ["beats", "pages"]) {
      const order = change[part.slice(0, -1) + "_order"]; if (!order) continue;
      if (new Set(order).size !== plan[part].length || order.length !== plan[part].length || order.some((x) => !plan[part].some((y) => y.id === x))) throw Error("The order must name every id in " + part + " once.");
      plan[part] = order.map((x) => plan[part].find((y) => y.id === x));
    }
    return { plan: clean(plan), added: ids };
  }

  const api = { BEATS, KINDS, METHODS, TRIMS, GATES, FACES, TYPES, SPEAKERS, STRUCTURES, clean, beat, entry, panel, sheet, note, active, living, size, stamp, gate, mentions,
    addStructure, sharePages, alternate, fillPages, move, spreads, booklet, colorName, styleLine, shots, check, patch };
  if (typeof module === "object") module.exports = api; else window.CSPlanCore = api;
})();
