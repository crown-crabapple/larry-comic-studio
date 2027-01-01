// node --test tests/balloons.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const window = {};
vm.runInNewContext(require("node:fs").readFileSync(__dirname + "/../studio/balloons.js", "utf8"), { window });
const B = window.CSBalloons;
const frame = { x: 100, y: 100, w: 900, h: 1300 };
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const plain = v => JSON.parse(JSON.stringify(v));
const left = { x: 350, y: 470, w: 90, h: 130 }, right = { x: 720, y: 440, w: 90, h: 130 };

test("a body without a face gets a head, a body with one does not", () => {
  const face = { x: .3, y: .2, w: .1, h: .1 };
  assert.equal(B.heads([face], [{ x: .2, y: .15, w: .3, h: .8 }]).length, 1);
  const both = B.heads([face], [{ x: .2, y: .15, w: .3, h: .8 }, { x: .6, y: .2, w: .2, h: .7 }]);
  assert.equal(both.length, 2);
  assert.ok(both[1].y === .2 && both[1].x > .6 && both[1].x + both[1].w < .8);
});
test("the main figure speaks before background figures", () => {
  const small = { x: 150, y: 400, w: 40, h: 50 };
  assert.deepEqual(plain(B.order([small, left], "She says hi.")), [left, small]);
});
test("with two people the speaking verb picks one, and both can be reached", () => {
  assert.deepEqual(plain(B.order([left, right], "She looks up. A man takes the next stool and greets her.")), [right, left]);
  assert.deepEqual(plain(B.order([left, right], "She greets the man who has taken the next stool at the bar.")), [left, right]);
});
test("the chosen speaker beats the guess", () => {
  const small = { x: 150, y: 400, w: 40, h: 50 }, big = { x: 700, y: 400, w: 120, h: 160 }, shot = "He greets her.";
  assert.deepEqual(plain(B.order([left, right], shot, "left")[0]), left);
  assert.deepEqual(plain(B.order([left, right], shot, "right")[0]), right);
  assert.deepEqual(plain(B.order([left, big], "She asks.", "main")[0]), big);
  assert.deepEqual(plain(B.order([small, left, right], shot, "left")[0]), left);     // bystanders do not take the line
  assert.deepEqual(plain(B.order([small, big], shot, "left")[0]), small);
  assert.equal(B.order([small, left, right], shot, "right").length, 3);
});
test("a voice from off panel points at the emptier side", () => {
  const b = { x: 0, y: 0, w: 400, h: 110 };
  for (const [people, side] of [[[left], 1], [[right], -1], [[], 1]]) {
    const spot = B.place(b, frame, people, B.outside(frame, people));
    assert.equal(Math.sign(spot.tail.x - spot.x - b.w / 2), side);
  }
});
test("balloons stay in the frame, off faces and other balloons, with the tail short of the speaker", () => {
  for (const speaker of [left, right]) for (const w of [300, 500, 720]) {
    const b = { x: 0, y: 0, w, h: 110 }, other = { x: 120, y: 120, w: 250, h: 100 };
    const spot = B.place(b, frame, [left, right], speaker, [other]), r = { ...b, ...spot };
    assert.ok(r.x >= frame.x && r.y >= frame.y && r.x + r.w <= frame.x + frame.w && r.y + r.h <= frame.y + frame.h);
    for (const thing of [left, right, other]) assert.ok(!hit(r, thing));
    const off = p => Math.hypot(spot.tail.x - p.x - p.w / 2, spot.tail.y - p.y - p.h / 2);
    assert.ok(off(speaker) < off(speaker === left ? right : left));
    assert.ok(!hit({ ...spot.tail, w: 0, h: 0 }, speaker));
  }
});
test("no tail when the balloon sits on the face", () =>
  assert.equal(B.tail({ x: 330, y: 480, w: 140, h: 110 }, left, frame), null));
test("positions follow the page crop, zoom and pan", () => {
  const r = { x: .5, y: .5, w: .1, h: .1 }, f = { x: 0, y: 0, w: 100, h: 100 };
  assert.deepEqual(plain(B.onPage(r, f, { w: 200, h: 100 })), { x: 50, y: 50, w: 20, h: 10 });
  assert.deepEqual(plain(B.onPage(r, { ...f, zoom: 2, ox: .1 }, { w: 200, h: 100 })), { x: 60, y: 50, w: 40, h: 20 });
});
