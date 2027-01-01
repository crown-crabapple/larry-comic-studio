const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const source = require("node:fs").readFileSync(require.resolve("../studio/storyboard.js"), "utf8");

// Exercise the editor's actual event handlers without a browser or live provider.
function open() {
  const e = {}, steps = [], stages = [];
  class Element {
    children = [];
    dataset = {};
    style = {};
    disabled = false;
    set value(v) { this.v = String(v); }
    get value() { return this.v ?? ""; }
    set innerHTML(html) {
      if (html.startsWith("<b>")) this.children = Array.from({length:4},()=>new Element());
      for (const [,id] of html.matchAll(/ id="([^"]+)"/g)) e[id]=new Element();
      for (const [,k,i] of html.matchAll(/data-(step|stage)="(\d)"/g)) {
        const item = new Element();
        item.dataset[k]=i;
        (k==="step"?steps:stages).push(item);
      }
    }
    replaceChildren(...xs) { this.children=xs; this.value=xs[0]?.value??""; }
    append(...xs) { this.children.push(...xs); }
    get lastElementChild() { return this.children.at(-1); }
    addEventListener(event,fn) { this["on"+event]=fn; }
    click() { if(!this.disabled)return this.onclick?.(); }
    querySelector(q) { return e[q.replace(/^#/,"")]; }
    querySelectorAll(q) { return q==="input:checked"?this.children.flatMap(c=>c.children||[]).filter(c=>c.checked):q==="[data-step]"?steps:q==="[data-stage]"?stages:[]; }
    setAttribute(k,v) { this[k]=v; }
    removeAttribute(k) { delete this[k]; }
    focus() {}
    select() {}
    showModal() {}
  }
  for(const id of ["openStory","fieldset","fieldset output"])e[id]=new Element();
  const project={name:"Test",panels:[],pages:[]};
  const S={project,mode:"page",bank:{characters:[]}};
  const CS={S,save(){},async reloadBank(){},async api(path){
    assert.equal(path,"/comic/api/story_models");
    return {default:"original",checkpoints:["original","ink.safetensors"],missing:e.missing||[],kleinMissing:e.kleinMissing,workflows:e.workflows,cast:e.assets};
  }};
  const CSPages={
    storyPage(rows,rtl,name){if(name!=="Preview")(e.rows??=[]).push(...rows);return {name,frames:rows.map((r,i)=>({x:i*100,y:0,w:100,h:100,panelId:r.id}))};},
    pageStatus(p){return {total:p.frames.length,ready:0,pending:p.frames};},
    selectPage(id){e.selected=id;}
  };
  const document={body:new Element(),createElement:()=>new Element(),getElementById:id=>e[id]};
  const fetch=async (url,{body})=>{
    e.requests=(e.requests||0)+1;
    const {action,scene}=JSON.parse(body);
    const data={books:[{id:"book"}],scenes:[{id:"a"},{id:"b"}],
      chapters:[{id:"ch",title:"Home",scenes:["a","b"]}],
      scene:{body:"Scene "+scene+".",sha256:"hash-"+scene}}[action]??{id:"location"};
    return {ok:true,json:async()=>data};
  };
  const navigator={clipboard:{async writeText(text){if(e.deny)throw Error("denied");e.copied=text;}}};
  vm.runInNewContext(source,{navigator,window:{CS,CSPages},document,fetch,crypto:require("node:crypto").webcrypto,
    confirm:()=>e.accept,Option:class {constructor(label,value){this.value=value;}}});
  e.pace.value=50;
  e.openStory.click();
  e.stage=()=>stages.findIndex(s=>!s.hidden);
  e.enter=text=>{e.source.value=text;e.source.oninput();};
  return {e,project,steps};
}

test("resume edits, confirm a rebuild, append once and select the new page",async()=>{
  const {e,project,steps}=open();
  assert.equal(e.toStyle.disabled,true);
  e.enter("One. Two.");
  e.toStyle.click();
  assert.match(e.estimate.textContent,/2 shots/);
  await e.build.click();
  assert.equal(e.stage(),2,e["fieldset output"].textContent);
  assert.equal(e.layoutPreview.children.length,2);
  const shot=e.draft.children[0].children[1];
  shot.value="Edited";
  e.back.click();
  e.style.value="Ink";
  await e.build.click();
  assert.equal(e.draft.children[0].children[1].value,"Edited");
  e.back.click();
  e.count.value=1;
  e.count.oninput();
  assert.equal(steps[2].disabled,true);
  await e.build.click();
  assert.equal(e.stage(),1);
  assert.equal(e.draft.children[0].children[1].value,"Edited");
  e.accept=true;
  await e.build.click();
  await e.add.click();
  assert.equal(e.stage(),3,e["fieldset output"].textContent);
  assert.equal(e.selected,project.pages[0].id);
  assert.equal(project.panels.length,1);
  await e.add.click();
  assert.equal(project.pages.length,1);
});

test("Larry chapter keeps scene links and shot edits across page navigation",async()=>{
  const {e,project}=open();
  await e.connect.click();
  await e.loadChapter.click();
  assert.equal(e.stage(),1,e["fieldset output"].textContent);
  await e.build.click();
  assert.equal(e.stage(),2,e["fieldset output"].textContent);
  e.draft.children[0].children[1].value="Long shot";
  e.next.click();
  assert.match(e.excerpt.textContent,/Scene b/);
  e.previous.click();
  assert.equal(e.draft.children[0].children[1].value,"Long shot");
  await e.add.click();
  assert.equal(project.pages.length,0);
  e.accept=true;
  await e.add.click();
  assert.deepEqual(project.pages.map(p=>p.storySource.sha256),["hash-a","hash-b"]);
  assert.match(project.panels[0].storyPrompt,/Long shot/);
  assert.equal(e.artProgress.max,2);
});

test("long prose needs adaptation before one-page rendering",()=>{
  const {e}=open();
  e.enter("A pilot looks out. ".repeat(160));
  e.toStyle.click();
  assert.equal(e.build.disabled,true);
  assert.match(e.estimate.textContent,/Chapter/);
  assert.equal(e.generateIdea.disabled,false);
});
test("closing quotation followed by narration is never dialogue",async()=>{
  const {e}=open();
  e.enter('End of a line." She set down a glass. "Nobody knows them."');
  e.toStyle.click();
  e.count.value=1;
  await e.build.click();
  assert.equal(e.draft.children[0].children[2].value,"Nobody knows them.");
});
test("numbered shots keep prompts, lettering and silent beats separate",async()=>{
  const {e,project}=open();
  e.enter("1. Wide shot. Docking bay. | All clear.\n2. Close on the pilot. |");
  e.toStyle.click();
  await e.build.click();
  assert.equal(e.draft.children.length,2);
  assert.equal(e.draft.children[0].children[2].value,"All clear.");
  assert.equal(e.draft.children[1].children[2].value,"");
  await e.add.click();
  assert.equal(project.panels.length,2);
  assert.doesNotMatch(project.panels[0].storyPrompt,/All clear/);
});

test("external scene prompt includes settings, copy works offline, invalid input keeps draft",async()=>{
  const {e,project}=open();
  e.enter("The pilot lands.");
  e.toStyle.click();
  assert.equal(e.rating.value,"PG-13");
  e.count.value=2;
  e.rating.value="R";
  e.cast.value="Pilot wears blue.";
  e.language.value="French";
  await e.copyAI.click();
  assert.match(e.copied,/Audience target R\./);
  assert.match(e.copied,/French/);
  assert.match(e.copied,/Pilot wears blue/);
  assert.match(e.copied,/The pilot lands/);
  assert.equal(e.requests,undefined);
  e.answer.value="1. Outside | \n2. Close on pilot | Bonjour";
  await e.applyAI.click();
  assert.equal(e.stage(),2,e["fieldset output"].textContent);
  e.answer.value="1. Wrong count |";
  await e.applyAI.click();
  assert.equal(e.draft.children[0].children[1].value,"Outside");
  await e.add.click();
  assert.equal(project.panels[0].storyRating,"R");
  assert.doesNotMatch(project.panels[0].storyPrompt,/fully clothed/);
});
test("chapter exchange preserves scene provenance and page-only revision",async()=>{
  const {e,project}=open();
  await e.connect.click();await e.loadChapter.click();
  e.rating.value="Unrated";e.deny=true;
  await e.copyAI.click();
  assert.equal(e.manualPrompt.hidden,false);
  assert.match(e.manualPrompt.value,/Scene b/);
  assert.doesNotMatch(e.manualPrompt.value,/hash-b/);
  e.answer.value="1. Arrive | \n***\n1. Leave | Bye";
  await e.applyAI.click();
  assert.equal(e.stage(),2,e["fieldset output"].textContent);
  e.next.click();
  await e.copyAI.click();
  assert.match(e.manualPrompt.value,/Leave/);
  assert.doesNotMatch(e.manualPrompt.value,/Arrive/);
  e.accept=true;e.answer.value="1. Exit | Bye";
  await e.applyAI.click();await e.add.click();
  assert.deepEqual(project.pages.map(p=>p.storySource.sha256),["hash-a","hash-b"]);
  assert.match(project.panels[1].storyPrompt,/Exit/);
  assert.equal(project.panels[0].storyRating,"Unrated");
});
test("all five audience guides agree with the render profiles",async()=>{
  const {e}=open();
  const profiles=require("../pipeline/story_ratings.json");
  e.enter("Nightfall.");e.toStyle.click();
  for(const rating of ["G","PG","PG-13","R","Unrated"]){
    e.rating.value=rating;e.rating.onchange();await e.copyAI.click();
    assert.ok(e.copied.includes(profiles[rating].guide));
  }
});

test("new stories start on FLUX.2 Klein unless it is missing or the author picks another model",async()=>{
  const {e,project}=open();
  e.kleinMissing=[];
  await e.reloadModels.click();
  assert.equal(e.artModel.value,"klein");
  assert.equal(e.renderModel.value,"saved");
  e.kleinMissing=["flux.safetensors"];
  await e.reloadModels.click();
  assert.equal(e.artModel.value,"auto");
  e.kleinMissing=[];
  e.artModel.value="checkpoint:ink.safetensors";e.artModel.onchange();
  await e.reloadModels.click();
  assert.equal(e.artModel.value,"checkpoint:ink.safetensors");
  const next=open();
  next.e.kleinMissing=[];
  await next.e.reloadModels.click();
  next.e.enter("The pilot sits.");next.e.toStyle.click();
  await next.e.build.click();await next.e.add.click();
  assert.equal(next.project.panels[0].storyModel,"klein");
});

test("available models refresh, persist on shots and stay separate from art direction",async()=>{
  const {e,project}=open();
  await e.reloadModels.click();
  assert.equal(e.artModel.value,"auto");
  assert.ok(e.artModel.children.some(o=>o.value==="qwen"));
  assert.ok(!e.artModel.children.some(o=>o.value==="klein"));
  e.kleinMissing=["flux.safetensors"];
  await e.reloadModels.click();
  assert.ok(!e.artModel.children.some(o=>o.value==="klein"));
  assert.match(e.modelInfo.textContent,/Klein missing flux/);
  e.kleinMissing=[];
  await e.reloadModels.click();
  assert.ok(e.artModel.children.some(o=>o.value==="klein"));
  e.missing=["vae"];
  await e.reloadModels.click();
  assert.ok(!e.artModel.children.some(o=>o.value==="qwen"));
  e.enter("The pilot sits.");e.toStyle.click();
  e.artModel.value="checkpoint:ink.safetensors";
  e.style.value="Graphic novel";
  await e.build.click();
  await e.add.click();
  assert.equal(project.panels[0].storyModel,"checkpoint:ink.safetensors");
  assert.match(project.panels[0].storyPrompt,/Graphic novel/);
  assert.doesNotMatch(project.panels[0].storyPrompt,/safetensors/);
  assert.equal(e.renderModel.value,"saved");
});

test("the speaker choice survives Back and page changes and reaches the saved shot",async()=>{
  const {e,project}=open();
  await e.connect.click();await e.loadChapter.click();await e.build.click();
  const card=()=>e.draft.children[0];
  assert.equal(card().children[4].value,"guess");
  card().children[2].value="Hey.";card().children[4].value="right";
  e.next.click();
  assert.equal(card().children[4].value,"guess");
  e.previous.click();
  assert.equal(card().children[4].value,"right");
  e.back.click();await e.build.click();
  assert.equal(card().children[4].value,"right");
  e.accept=true;await e.add.click();
  assert.deepEqual(e.rows.map(r=>r.speaker),["right",undefined]);
  assert.equal(project.pages.length,2);
});

test("workflows saved in ComfyUI can be chosen, and broken ones say why",async()=>{
  const {e,project}=open();
  e.workflows=[{name:"My style",references:1},{name:"Old",problem:"has no Save Image node"}];
  await e.reloadModels.click();
  assert.ok(e.artModel.children.some(o=>o.value==="workflow:My style"));
  assert.ok(!e.artModel.children.some(o=>o.value==="workflow:Old"));
  assert.match(e.workflowInfo.textContent,/"Old" has no Save Image node/);
  e.enter("The pilot sits.");e.toStyle.click();
  e.artModel.value="workflow:My style";e.artModel.onchange();
  await e.build.click();await e.add.click();
  assert.equal(project.panels[0].storyModel,"workflow:My style");
});
test("uploaded assets can be added, and the reference limit follows the model",async()=>{
  const {e,project}=open();
  e.kleinMissing=[];e.localPic.files=[];
  e.assets=["Mara","Flask","Coat","Bay"].map((name,i)=>({name,id:name.toLowerCase(),kind:["character","item","clothing","location"][i]}));
  await e.reloadModels.click();
  for(const a of e.assets){e.bankPerson.value="asset/"+a.kind+"/"+a.id;await e.addPerson.click();}
  e.enter("Mara lifts the flask, puts on the coat and leaves the bay.");e.toStyle.click();
  await e.build.click();
  e.artModel.value="qwen";e.artModel.onchange();await e.add.click();
  assert.equal(project.panels.length,0);
  e.artModel.value="klein";e.artModel.onchange();await e.add.click();
  assert.deepEqual(Array.from(project.panels[0].storyCast,r=>r.asset),["mara","flask","coat","bay"]);
});
