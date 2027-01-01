const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const source = fs.readFileSync(__dirname+"/../studio/storyboard.js","utf8");
new vm.Script(source);
const core = source.slice(source.indexOf("function planChapter"),source.indexOf("let chapters ="));
const {planChapter,chapterJobs,preparePages,renderBatch} = vm.runInNewContext(core+";({planChapter,chapterJobs,preparePages,renderBatch})");
const chapters = [{body:'“Keys?” Anna waited.',source:{scene:"a"}},{body:"James opened his hand.",source:{scene:"b"}}];
test("separate scenes and preserve lettering",()=>{
  const plan=planChapter(chapters,4,50);
  assert.equal(plan.length,2);
  assert.equal(plan[0].rows[0].text,"Keys?");
  assert.equal(plan[1].source.scene,"b");
  assert.throws(()=>planChapter([{body:"  "}],4,50),/No prose/);
});
test("complete coverage and balanced layouts for a long chapter",()=>{
  const body=Array.from({length:4200},(_,i)=>"word"+i).join(" ");
  for(let width=1;width<=6;width++){
    const plan=planChapter([{body}],width,50);
    assert.equal(plan.flatMap(p=>p.rows.map(r=>r.shot)).join(" "),body);
    assert.ok(plan.every(p=>p.rows.length>=1 && p.rows.length<=width));
    if(width>=3) assert.ok(plan.at(-1).rows.length>1);
  }
});
const layout=rows=>({frames:rows.map(r=>({w:800,h:600,panelId:r.id}))});
const prepare=(project,create)=>preparePages(project,planChapter(chapters,4,50),"Ink",false,"batch","Chapter",layout,create,()=>{});
test("page ids are unique, sources retained and original project untouched during preparation",async()=>{
  const project={pages:[],panels:[]};
  const {newPages,panels}=await prepare(project,async p=>({id:p.panel}));
  assert.notEqual(newPages[0].id,newPages[1].id);
  assert.equal(newPages[1].storySource.scene,"b");
  assert.equal(panels[1].id,newPages[1].frames[0].panelId);
  assert.equal(project.pages.length,0);
  let n=0;
  await assert.rejects(prepare(project,async()=>++n===1?{id:"first"}:null),/location/);
  assert.equal(project.panels.length,0);
});
test("chapter selection, stop and resume ignore unrelated pages and existing art",async()=>{
  const project={pages:[],panels:[]};
  const {newPages,panels}=await prepare(project,async p=>({id:p.panel}));
  project.pages=[{id:"other"},...newPages]; project.panels=panels;
  const targets=chapterJobs(project,newPages[1].id);
  assert.equal(targets.length,2);
  assert.throws(()=>chapterJobs(project,"other"),/Select/);
  const seen=[];
  async function render(id){
    seen.push(id);
    panels[targets.findIndex(p=>p.id===id)].layers.push({type:"panel"});
    return {done:1};
  }
  for(const limit of [1,2]) assert.equal(await renderBatch(project,targets,render,()=>{},()=>seen.length===limit),1);
  assert.equal(await renderBatch(project,targets,render,()=>{},()=>false),0);
  assert.equal(new Set(seen).size,2);
});

const {speakerPlan} = vm.runInNewContext(core+";({speakerPlan})");
test("the speaker becomes a place in the picture and a line in the prompt",()=>{
  const refs=[{name:"Mara Voss"},{name:"Leo"}], row=(speaker,shot,more)=>speakerPlan({speaker,shot,text:"Hey.",type:"speech",refs,...more});
  assert.equal(row("guess","Mara sits.").speaker,undefined);
  assert.equal(row("guess","Mara sits.").shot,"Mara sits.");
  for(const side of ["left","right","main"])assert.deepEqual({...row(side,"Two people sit")},{speaker:side,shot:"Two people sit"});
  assert.equal(row("cast:Leo","Mara looks at Leo.").speaker,"right");
  assert.equal(row("cast:Mara Voss","Mara looks at Leo.").speaker,"left");
  assert.equal(row("cast:Mara Voss","Mara sits on the right. Leo stands.").speaker,"right");
  assert.equal(row("cast:Leo","Mara sits on the right. Leo stands.").speaker,"left");
  assert.match(row("cast:Leo","Mara looks at Leo.").shot,/Leo is on the right and is talking\. Mara Voss is on the left\.$/);
  assert.equal(row("cast:Leo","Leo sits.",{refs:[refs[1]]}).speaker,"main");
  assert.equal(row("cast:Gone","Leo sits.").speaker,undefined);
  assert.equal(row("off","An empty bar.").shot,"An empty bar.");
  for(const more of [{text:""},{type:"caption"}])assert.equal(row("left","Night.",more).speaker,undefined);
});
