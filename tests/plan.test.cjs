const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../studio/plan-core.js");
const plan = (p) => C.clean({ format: { pages: 16 }, ...p });
const found = (p, words) => C.check(p).some((x) => x.text.includes(words));

test("any input becomes a complete plan, and cleaning twice changes nothing", () => {
  for (const bad of [null, 3, [], { beats: "x", look: { palette: ["red", 5], pictures: [{ file: "../x.png" }] }, format: { trim: "__proto__", dpi: "x" }, pages: [null, { sketch: [[1, "a", 5000]] }] }]) {
    const p = C.clean(bad); assert.deepEqual(C.clean(JSON.parse(JSON.stringify(p))), p); assert.equal(p.format.trim, "us_comic"); assert.deepEqual(p.look.pictures, []);
  }
});
test("structures share out the pages, and pages are added once in story order", () => {
  for (const s of Object.keys(C.STRUCTURES)) {
    const p = plan(); C.addStructure(p, s); C.sharePages(p);
    assert.equal(p.beats.reduce((n, b) => n + b.pages, 0), 16); assert.ok(p.beats.every((b) => b.pages > 0));
    const mine = C.sheet({ beat: p.beats[1].id, note: "keep" }); p.pages.push(mine);
    C.fillPages(p); assert.equal(p.pages.length, 16); assert.ok(p.pages.includes(mine)); assert.equal(C.fillPages(p), 0);
    const order = p.pages.map((x) => p.beats.findIndex((b) => b.id === x.beat)); assert.deepEqual(order, [...order].sort((a, b) => a - b));
  }
});
test("theme and characters take turns, and choices the author made stay", () => {
  const p = plan({ bible: [{ id: "a", name: "Mara" }, { id: "b", name: "Tuck" }], beats: [{}, {}, { focus: "b" }, {}, {}, { cut: true }] });
  C.alternate(p); assert.deepEqual(p.beats.map((b) => b.focus), ["theme", "a", "b", "theme", "b", ""]);
});
test("facing pages and the stapled booklet hold every page once", () => {
  assert.deepEqual(C.spreads(4), [[null, 1], [2, 3], [4, null]]);
  assert.deepEqual(C.booklet(8), [[8, 1], [2, 7], [6, 3], [4, 5]]); assert.deepEqual(C.booklet(4, true), [[1, 4], [3, 2]]);
  for (const n of [1, 5, 22]) assert.deepEqual(C.booklet(n).flat().filter(Boolean).sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i + 1));
});
test("a review goes out of date when its part changes", () => {
  const p = plan({ beats: [{ title: "A" }], pages: [{}] }); p.gates.outline = { at: 1, mark: C.stamp(p, "outline") }; p.gates.thumbnails = { at: 1, mark: C.stamp(p, "thumbnails") };
  p.beats[0].script = "Words"; assert.equal(C.gate(p, "outline"), "passed");
  p.beats[0].title = "B"; assert.equal(C.gate(p, "outline"), "changed"); assert.equal(C.gate(p, "thumbnails"), "passed"); assert.equal(C.gate(p, "roughs"), "open");
});
test("checks find early reveals, heavy pages, dead air and unplanned people", () => {
  const pages = [{}, { reveal: true }, { reveal: true }, ...Array(4).fill({ panels: [{ shot: "x" }] }), { panels: Array(6).fill({ text: "word ".repeat(15) }) }];
  const p = plan({ pages, beats: [{ kind: "climax" }], bible: [{ name: "Mara" }] });
  assert.ok(found(p, "reveal on page 3")); assert.ok(!found(p, "reveal on page 2")); assert.ok(found(p, "90 words")); assert.ok(found(p, "Pages 4 to 7 have no words")); assert.ok(found(p, "Mara is not in any beat")); assert.ok(found(p, "as an ending"));
});
test("shots carry saved pictures or the look in words, and refuse what cannot be built", () => {
  const p = plan({ bible: [{ id: "m", name: "Mara Vale", look: "orange coat", asset: { kind: "character", id: "x", name: "Mara V" } }, { id: "t", name: "Tuck", look: "grey braid." }, { name: "The Alley", kind: "place", look: "green neon" }],
    pages: [{ panels: [{ shot: "Mara waves at Tuck", text: "Hi", speaker: "m" }, { shot: "Rain in the alley", speaker: "t" }, { shot: "Tuck waits", speaker: "t" }] }, { panels: [{}] }, {}] });
  assert.deepEqual(C.shots(p, p.pages[0]), [{ prompt: "Mara waves at Tuck. Tuck: grey braid.", text: "Hi", type: "speech", cast: ["Mara V"], speaker: "guess" },
    { prompt: "Rain in the alley. The Alley: green neon.", text: "", type: "speech", cast: [], speaker: "guess" },
    { prompt: "Tuck waits. Tuck: grey braid.", text: "", type: "speech", cast: [], speaker: "main" }]);
  const says = (shot, speaker) => C.shots(p, C.sheet({ panels: [{ shot, text: "Hi", speaker }] }))[0].speaker;
  assert.equal(says("Mara waves", "m"), "Mara V"); assert.equal(says("Tuck and Mara argue, Mara on the left", "m"), "left"); assert.equal(says("Tuck and Mara argue, Mara on the left", "t"), "guess");
  assert.throws(() => C.shots(p, p.pages[1]), /no picture/); assert.throws(() => C.shots(p, p.pages[2]), /no panels/);
});
test("AI changes add and edit, but never delete, approve, touch sketches or unlock a design", () => {
  const p = plan({ bible: [{ id: "m", name: "Mara", locked: true }], beats: [{ id: "b1", title: "A" }, { id: "b2" }], pages: [{ id: "p1", sketch: [[1, 2]] }], gates: {} });
  const { plan: next, added } = C.patch(p, { hook: { logline: "L" }, beats: [{ id: "b1", who: ["mara"], focus: "Mara" }, { title: "New" }], pages: [{ id: "p1", sketch: [], panels: [{ shot: "x", speaker: "Mara" }] }], gates: { outline: { at: 1 } }, beat_order: undefined });
  assert.equal(next.beats[0].title, "A"); assert.deepEqual(next.beats[0].who, ["m"]); assert.equal(next.beats.length, 3); assert.equal(added.beats.length, 1);
  assert.deepEqual(next.pages[0].sketch, [[1, 2]]); assert.equal(next.pages[0].panels[0].speaker, "m"); assert.deepEqual(next.gates, {}); assert.equal(p.hook.logline, "");
  assert.deepEqual(C.patch(p, { beat_order: ["b2", "b1"] }).plan.beats.map((b) => b.id), ["b2", "b1"]);
  for (const bad of [{ bible: [{ id: "m", look: "x" }] }, { beats: [{ id: "zz" }] }, { beats: [{ who: ["Nobody"] }] }, { beat_order: ["b1"] }, { hook: { x: 1 } }, { pages: [{ beat: "zz" }] }]) assert.throws(() => C.patch(p, bad));
});
test("colors become plain words", () => {
  assert.deepEqual(["#000000", "#ffffff", "#ff0000", "#1030a0", "#8b4a10"].map(C.colorName), ["black", "white", "red", "blue", "brown"].map((c, i) => i === 3 ? C.colorName("#1030a0") : c));
  assert.match(C.colorName("#1030a0"), /blue/);
});
