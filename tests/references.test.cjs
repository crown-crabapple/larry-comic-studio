const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const source = require("node:fs").readFileSync(require.resolve("../studio/references.js"), "utf8");
const window = {};
vm.runInNewContext(source, { window });
const views = (v) => JSON.parse(JSON.stringify(window.CSReferences.views(v)));
const pic = { w: 1800, h: 1000 }, body = (x) => ({ x, y: .05, w: .1, h: .55 });

test("a character sheet gives the front view first, the other views and one face", () => {
  const faces = [{ x: .24, y: .07, w: .012, h: .05 }, { x: .44, y: .07, w: .03, h: .05 }, { x: .22, y: .68, w: .1, h: .25 }];
  const torso = { x: .36, y: .62, w: .2, h: .37 };
  const found = views({ pic, faces, bodies: [body(.2), body(.4), body(.6), torso, { x: .1, y: .6, w: .2, h: .4 }] });
  assert.deepEqual(found.map((v) => v.role), ["body", "body", "body", "face"]);
  assert.ok(found[0].x < .41 && found[0].x > .38);
  assert.ok(found[3].w > .15 && found[3].y > .61 && found[3].y < .68 && found[3].y + found[3].h <= 1);
});
test("a picture without people gives no views", () => assert.deepEqual(views({ pic, faces: [], bodies: [] }), []));
