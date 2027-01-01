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
    async runRecipe(name,opt){jobs.push({...opt,recipe:name});return {subfolder:"comic_studio\\layers",url:"/view?shot="+opt.location}}};
  const run=vm.runInNewContext("("+render+")",ctx);
  return {ctx,panels,jobs,start:(stop=()=>false,model)=>run("page",()=>{},stop,model)};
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

test("only selected shots use Qwen with linked references",async()=>{
  const {jobs,start,panels}=setup();
  panels[0].storyCast=[{name:'Mara',character:'mara',entry:'e1',book:'b1'},{name:'Leo',file:'larry_cast/example.png'}];
  await start();
  assert.equal(jobs[0].recipe,"story_cast");
  assert.deepEqual(jobs[0].references,panels[0].storyCast);
  assert.equal(jobs[1].recipe,"panel_background");
  assert.equal(jobs[1].references,undefined);
});
const story=fs.readFileSync(__dirname+"/../studio/storyboard.js","utf8");
new vm.Script(story);
const match=vm.runInNewContext(story.slice(story.indexOf("const norm ="),story.indexOf("function castPicker"))+"\nmatchNames");
test("whole names and unambiguous first names only",()=>{
  const cast=[{name:"Anna Carter"},{name:"James Carter"},{name:"James Brown"}];
  assert.deepEqual(match("ANNA looks at James.",cast),[cast[0]]);
  assert.deepEqual(match("Joanna turns to James Brown.",cast),[cast[2]]);
  assert.deepEqual(match("A silent room.",cast),[]);
  assert.deepEqual(match("Élodie opens the door",[{name:"Élodie Bell"}]),[{name:"Élodie Bell"}]);
});

test("both render paths receive saved ratings and legacy shots default to PG-13",async()=>{
  const {jobs,start,panels}=setup();
  panels[0].storyCast=[{name:"Pilot"}];
  panels[0].storyRating="R";
  panels[1].storyRating="Unrated";
  await start();
  assert.deepEqual(jobs.map(j=>j.rating),["R","Unrated"]);
  const old=setup();
  await old.start();
  assert.equal(old.jobs[0].rating,"PG-13");
});

test("FLUX.2 Klein draws shots with and without cast",async()=>{
  const {panels,start,jobs}=setup();
  panels[0].storyCast=[{name:"Mara"}];
  panels[0].storyModel=panels[1].storyModel="klein";
  await start();
  assert.deepEqual(jobs.map(j=>j.recipe),["story_klein","story_klein"]);
  assert.deepEqual(jobs[0].references,panels[0].storyCast);
  assert.equal(jobs[1].references,undefined);
  assert.equal(jobs[1].storyboard,undefined);
  const next=setup();
  await next.start(undefined,"klein");
  assert.equal(next.panels[1].storyModel,"klein");
});

test("checkpoint and Qwen selections route separately and overrides preserve cast",async()=>{
  const {panels,start,jobs}=setup();
  panels[0].storyModel="checkpoint:ink.safetensors";
  panels[1].storyModel="qwen";
  await start();
  assert.equal(jobs[0].checkpoint,"ink.safetensors");
  assert.equal(jobs[1].recipe,"story_canvas");
  const next=setup();
  next.panels[0].storyCast=[{name:"Mara"}];
  await next.start(undefined,"checkpoint:ink.safetensors");
  assert.equal(next.jobs[0].recipe,"story_cast");
  assert.equal(next.jobs[0].checkpoint,undefined);
  assert.equal(next.jobs[1].checkpoint,"ink.safetensors");
  assert.equal(next.panels[1].storyModel,"checkpoint:ink.safetensors");
});

test("a saved ComfyUI workflow draws shots with and without cast",async()=>{
  const {jobs,start,panels}=setup();
  panels[0].storyCast=[{name:"Mara"}];
  await start(undefined,"workflow:My style/night");
  assert.deepEqual(jobs.map(j=>[j.recipe,j.workflow]),[["story_workflow","My style/night"],["story_workflow","My style/night"]]);
  assert.deepEqual(jobs[0].references,panels[0].storyCast);
  assert.equal(panels[1].storyModel,"workflow:My style/night");
});
test("redrawing one shot keeps its earlier picture hidden and leaves other shots alone",async()=>{
  const {ctx,jobs,start,panels}=setup();
  await start();
  const run=vm.runInNewContext("("+render+")",ctx);
  for(const id of ["a","b"]){
    jobs.length=0;
    assert.equal((await run("page",()=>{},()=>false,"saved",id)).done,1);
    assert.deepEqual(jobs.map(j=>j.location),[id]);
    assert.deepEqual(panels.find(p=>p.id===id).layers.map(l=>l.visible),[false,true]);
  }
  assert.equal(panels[2].layers.length,1);
});
test("objects need their full name in the shot; people can go by first name",()=>{
  const people=[{name:"Mara Voss",kind:"character",asset:"mara"},{name:"Black coat",kind:"clothing",asset:"coat"}];
  assert.deepEqual(Array.from(match("Mara waits by a black door.",people),p=>p.name),["Mara Voss"]);
  assert.deepEqual(Array.from(match("Mara wears the black coat.",people),p=>p.name),["Mara Voss","Black coat"]);
});
