// Larry Comic Studio, 2027-01-01. Aim balloons at the people a detector finds in the finished artwork.
(() => {
  "use strict";
  const found = new Map();                                   // picture address -> people, for this session
  const mid = r => r.x + r.w / 2;
  const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const pad = (r, k) => ({ x: r.x - r.w * k, y: r.y - r.h * k, w: r.w * (1 + 2 * k), h: r.h * (1 + 2 * k) });

  /** One head per person, left to right. A body with no visible face gets a head at its top. */
  function heads(faces, bodies) {
    const out = faces.map(f => ({ ...f }));
    for (const b of bodies) {
      if (faces.some(f => mid(f) > b.x && mid(f) < b.x + b.w && f.y + f.h / 2 > b.y && f.y + f.h / 2 < b.y + b.h)) continue;
      const h = Math.min(b.h * .2, b.w * .6), w = h * .8;
      out.push({ x: mid(b) - w / 2, y: b.y, w, h });
    }
    return out.sort((a, b) => mid(a) - mid(b));
  }

  /** Likely speakers first. Small background figures come last. */
  function order(people, shot = "", speaker = "") {
    const size = p => p.w * p.h, big = Math.max(0, ...people.map(size));
    const main = people.filter(p => size(p) >= big / 2), rest = people.filter(p => size(p) < big / 2);
    rest.sort((a, b) => size(b) - size(a));
    // With several people, the place of the speaking verb hints at who is described as talking.
    const verbs = [...shot.matchAll(/\b(says?|asks?|greets?|repl(?:y|ies)|answers?|shouts?|yells?|whispers?|mutters?|tells?|speaks?|warns?|jokes?|explains?)\b/gi)];
    if (speaker === "left" || speaker === "right") {          // the author's choice; bystanders count only when alone with one figure
      const from = (main.length > 1 ? main : people).slice().sort((a, b) => mid(a) - mid(b)), pick = from.at(speaker === "left" ? 0 : -1);
      return [pick, ...[...main, ...rest].filter(p => p !== pick)];
    }
    let first = main.indexOf(main.reduce((a, b) => size(b) > size(a) ? b : a, main[0]));
    if (main.length > 1 && verbs.length && speaker !== "main") first = Math.min(main.length - 1, Math.floor(verbs.at(-1).index / shot.length * main.length));
    return [...main.slice(first), ...main.slice(0, first), ...rest];
  }

  /** Tail tip on the way from the balloon to the mouth, stopping before the face. Null when there is no room. */
  function tail(b, head, frame) {
    const cx = mid(b), cy = b.y + b.h / 2, dx = mid(head) - cx, dy = head.y + head.h * .78 - cy, len = Math.hypot(dx, dy);
    if (!len) return null;
    const ux = dx / len, uy = dy / len, edge = 1 / Math.hypot(ux / (b.w / 2), uy / (b.h / 2)), face = pad(head, .12);
    let reach = len;
    const inFace = d => { const x = cx + ux * d, y = cy + uy * d; return x > face.x && x < face.x + face.w && y > face.y && y < face.y + face.h; };
    for (let d = edge; d <= reach; d += len / 200) if (inFace(d)) { reach = d; break; }
    // Pointing is enough: a tail that runs all the way to the face looks like a needle.
    reach = edge + Math.min(reach - edge, Math.max((reach - edge) * .65, b.h * .6), frame.h * .14);
    return reach < edge + b.h * .18 ? null : { x: cx + ux * reach, y: cy + uy * reach };
  }

  /** Where a balloon goes: near the speaker, high up, off every face and every other balloon. */
  function place(b, frame, people, speaker, others = []) {
    const edge = Math.min(24, frame.w * .03), spanX = Math.max(0, frame.w - b.w - 2 * edge), spanY = Math.max(0, frame.h - b.h - 2 * edge);
    let best = null;
    for (let j = 0; j <= 16; j++) for (let i = 0; i <= 16; i++) {
      const r = { ...b, x: frame.x + edge + spanX * i / 16, y: frame.y + edge + spanY * j / 16 }, tip = tail(r, speaker, frame);
      if (!tip) continue;
      // A little to one side, so the tail leans toward the mouth and does not drop onto the head.
      let cost = .8 * j / 16 + .6 * Math.abs(Math.abs(mid(r) - mid(speaker)) / frame.w - .24);
      for (const p of people) {
        cost += 10 * overlap(r, pad(p, .2)) / (p.w * p.h);
        if (p !== speaker) for (let t = 0; t <= 1; t += .1) {
          const x = mid(r) + (tip.x - mid(r)) * t, y = r.y + r.h / 2 + (tip.y - r.y - r.h / 2) * t;
          if (x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h) cost += 1;
        }
      }
      for (const o of others) cost += 20 * overlap(r, pad(o, .05)) / (b.w * b.h);
      if (!best || cost < best.cost - 1e-9) best = { cost, x: r.x, y: r.y, tail: tip };
    }
    return best && { x: best.x, y: best.y, tail: best.tail };
  }

  /** A spot just outside the frame, on the emptier side, for a voice from off panel. */
  function outside(frame, people) {
    const lean = people.reduce((n, p) => n + mid(p) - mid(frame), 0), w = frame.w * .05;
    return { x: lean > 0 ? frame.x - w * 1.5 : frame.x + frame.w + w * .5, y: frame.y + frame.h * .3, w, h: w };
  }

  /** From fractions of the picture to page units, the way the page crops it. */
  function onPage(r, f, pic) {
    const s = Math.max(f.w / pic.w, f.h / pic.h) * (f.zoom || 1), w = pic.w * s, h = pic.h * s;
    const x = f.x + (f.w - w) / 2 + (f.ox || 0) * f.w, y = f.y + (f.h - h) / 2 + (f.oy || 0) * f.h;
    return { x: x + r.x * w, y: y + r.y * h, w: r.w * w, h: r.h * h };
  }

  async function picture(url) { const im = new Image(); im.src = url; await im.decode(); return im; }
  async function box(image) {                                // a mask picture -> its bounds, as fractions
    const im = await picture(window.CSQueue.view(image)), k = Math.min(1, 384 / Math.max(im.width, im.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(im, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4] > 127) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return x1 < 0 ? null : { x: x0 / c.width, y: y0 / c.height, w: (x1 + 1 - x0) / c.width, h: (y1 + 1 - y0) / c.height };
  }
  async function people(url) {
    const q = new URL(url, location.href).searchParams;
    const res = await fetch("/comic/api/recipe/story_people", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename: q.get("filename"), subfolder: q.get("subfolder") || "", type: q.get("type") || "output" }) });
    const recipe = await res.json();
    if (!res.ok) throw Error(recipe.error || "Could not look for people.");
    const done = await window.CSQueue.run(recipe.prompt, { label: "Find people", kind: "find people" });
    const boxes = async id => (await Promise.all((done.outputs[id]?.images || []).map(box))).filter(Boolean);
    const im = await picture(url), [faces, bodies] = [await boxes("faces"), await boxes("bodies")];
    return { pic: { w: im.width, h: im.height }, faces, bodies };
  }
  async function detect(url) {
    if (found.has(url)) return found.get(url);
    const { pic, faces, bodies } = await people(url), result = { pic, heads: heads(faces, bodies) };
    found.set(url, result);
    return result;
  }

  /** The shot itself, without the wizard's style, notes and layout lines. */
  const shotOf = panel => (panel?.storyPrompt || "").split("\n").filter(l => l && !/^single comic panel/i.test(l)).at(-1) || "";
  const speaks = b => b.type !== "caption" && b.type !== "radio";

  function apply(b, page, frame, people, panel, step) {
    const inFrame = people.heads.map(h => onPage(h, frame, people.pic)).filter(h => overlap(h, frame) > h.w * h.h / 2);
    const off = b.speaker === "off" && !step;
    if (!inFrame.length && !off) return false;
    const turn = order(inFrame, shotOf(panel), b.speaker);
    const who = step ? ((b.who ?? 0) + step) % turn.length : 0, speaker = off ? outside(frame, inFrame) : turn[who];
    // Only a balloon the author has not moved may change place. Any other just turns its tail.
    const spot = b.auto ? place(b, frame, inFrame, speaker, page.bubbles.filter(o => o !== b)) : null;
    const tip = spot?.tail || tail(b, speaker, frame);
    if (!tip) return false;
    if (spot) { b.x = spot.x; b.y = spot.y; }
    b.tail = { x: Math.max(frame.x, Math.min(frame.x + frame.w, tip.x)), y: tip.y }; b.who = who;
    return true;
  }
  const frameOf = (page, b) => page.frames.find(f => mid(b) >= f.x && mid(b) <= f.x + f.w && b.y + b.h / 2 >= f.y && b.y + b.h / 2 <= f.y + f.h);

  /** Balloons the wizard placed in one freshly rendered panel. */
  async function aimPanel(page, panel, url) {
    const waiting = () => page.frames.filter(f => f.panelId === panel.id)
      .flatMap(f => page.bubbles.filter(b => b.auto && speaks(b) && frameOf(page, b) === f).map(b => [b, f]));
    if (!waiting().length) return 0;
    const people = await detect(url);
    return waiting().filter(([b, f]) => apply(b, page, f, people, panel, 0)).length;
  }
  /** One balloon, on request. step 1 moves on to the next person. Returns how many people were found. */
  async function aimOne(page, b, project, urlOf, step) {
    const frame = frameOf(page, b), url = frame?.panelId && urlOf(frame.panelId, page);
    if (!url) throw Error("Put the balloon over a panel with artwork first.");
    const people = await detect(url);
    if (!people.heads.length && (step || b.speaker !== "off")) throw Error("No people found in this panel. Drag the blue dot instead.");
    if (!apply(b, page, frame, people, project.panels.find(p => p.id === frame.panelId), step))
      throw Error("No room for a tail here. Move the balloon away from the face.");
    return people.heads.length;
  }
  window.CSBalloons = { heads, order, tail, place, outside, onPage, aimPanel, aimOne, speaks, frameOf, people };
})();
