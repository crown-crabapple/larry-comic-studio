// node --test tests/storyboard.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const code = file => fs.readFileSync(__dirname + "/../studio/" + file, "utf8");
const CS = {S:{project:{pages:[]}}, $:()=>({})};
const window = {CS};
vm.runInNewContext(code("pages.js"), {window});
new vm.Script(code("storyboard.js"));
new vm.Script(code("studio.js"));
for (const rtl of [false,true]) for (let n=1;n<=6;n++) {
  test(n + " panels " + (rtl ? "RTL" : "LTR"), () => {
    const rows = Array.from({length:n}, (_,i) => ({id:"p"+i,type:"speech",text:i?"こんにちは":"مرحبا"}));
    const page = window.CSPages.storyPage(rows,rtl,"Draft");
    assert.equal(page.frames.length,n);
    assert.equal(page.bubbles.length,n);
    page.frames.forEach((f,i) => {
      assert.equal(f.panelId,rows[i].id);
      const prev = page.frames[i-1];
      if (prev && prev.y === f.y) assert.equal(f.x < prev.x,rtl);
      const b = page.bubbles[i];
      assert.equal(b.text,rows[i].text);
      assert.ok(b.x>=f.x && b.x+b.w<=f.x+f.w && b.y+b.h<=f.y+f.h);
    });
    CS.S.project.pages.push(page);
    const ids = CS.S.project.pages.flatMap(p=>[...p.frames,...p.bubbles].map(o=>o.id));
    assert.equal(new Set(ids).size,ids.length);
  });
}
test("silent panel",()=>assert.equal(window.CSPages.storyPage([{id:"p1",text:""}],false,"Silent").bubbles.length,0));

test("short speech leaves the center of the frame clear",()=>{
  for (const rtl of [true,false]){
    const page=window.CSPages.storyPage([{id:"a",text:"Hey.",type:"speech"}],rtl,"Hello");
    const b=page.bubbles[0], f=page.frames[0];
    assert.ok(b.h<f.h*.2);
    assert.ok(rtl?b.x>f.x+f.w/2:b.x+b.w<f.x+f.w/2);
  }
});
