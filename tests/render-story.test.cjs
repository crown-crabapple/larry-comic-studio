const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const src = fs.readFileSync(__dirname+"/../studio/studio.js","utf8");
const render = src.slice(src.indexOf("async function renderStoryPage("),src.indexOf("  window.CS = { renderStoryPage"));
function setup() {
  const panels = ["a","b","c"].map(id=>({id,storyPrompt:id,layers:[],loc:{id}}));
  panels[2].layers.push({type:"character"});
  const page = {id:"page",frames:["a","b","a","c"].map(panelId=>({panelId}))};
  const S = {project:{pages:[page],panels},panelId:"a",layers:[{type:"plate"}],loc:panels[0].loc};
  const jobs=[];
  const ctx={S,crypto:require("node:crypto").webcrypto,uid:10,draw(){},renderPanelList(){},
    storePanel(){panels[0].layers=S.layers.slice(1)},save(){ctx.storePanel()},
    Image:class { async decode(){} },
    async runRecipe(name,opt){jobs.push(opt);return {subfolder:"comic_studio\\layers",url:"/view?shot="+opt.location}}};
  const run=vm.runInNewContext("("+render+")",ctx);
  return {ctx,panels,jobs,start:(stop=()=>false)=>run("page",()=>{},stop)};
}
test("one job per blank shot, preserves existing art, supports active shot",async()=>{
  const {jobs,start,panels}=setup();
  assert.equal((await start()).done,2);
  assert.deepEqual(jobs.map(j=>j.location),["a","b"]);
  assert.ok(jobs.every(j=>j.storyboard));
  assert.equal(panels[0].layers[0].type,"panel");
  assert.equal(panels[2].layers[0].type,"character");
  await assert.rejects(start(),/No empty/);
});
test("stop after current shot and resume",async()=>{
  const {jobs,start}=setup();
  assert.equal((await start(()=>jobs.length>0)).done,1);
  assert.equal((await start()).done,1);
  assert.deepEqual(jobs.map(j=>j.location),["a","b"]);
});
test("discard result when project changes",async()=>{
  const {ctx,start,panels}=setup();
  const task=start();
  ctx.S.project=null;
  await assert.rejects(task,/changed/);
  assert.equal(panels[0].layers.length,0);
});
test("failed render leaves an empty shot",async()=>{
  const {ctx,start,panels}=setup();
  ctx.runRecipe=async()=>{throw Error("out of memory")};
  await assert.rejects(start(),/out of memory/);
  assert.equal(panels[0].layers.length,0);
});
