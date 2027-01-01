const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const script=name=>fs.readFileSync(__dirname+"/../studio/"+name+".js","utf8");
const S={project:{panels:[{id:"a",layers:[{type:"panel",imgUrl:"a.png",visible:true}]},
  {id:"b",storyPrompt:"B",loc:{id:"L"},layers:[]},{id:"c",layers:[{type:"character"}]}]}};
const window={CS:{S,$:()=>({})}};
for (const name of ["pages","book-formats"]) vm.runInNewContext(script(name),{window,Blob,TextEncoder});
new vm.Script(script("book-dashboard"));
const {build}=window.CSBook;
const render=async p=>({width:p.w,height:p.h,toBlob: (fn,type)=>fn(new Blob([p.data],{type}))});
const noop=()=>false;
const pages=[{w:300,h:600,dpi:300,data:"123456789"},{w:600,h:300,dpi:150,data:"second"}];
test("counts frames, flags stale B&W and de-duplicates empty jobs",()=>{
  const p={bw:{on:true},frames:["a","b","b","c",null].map(panelId=>({panelId}))};
  const status=window.CSPages.pageStatus(p);
  assert.deepEqual(JSON.parse(JSON.stringify(status)),{total:5,ready:1,stale:1,pending:["b"]});
});
test("CBZ has standard CRC32, directory offsets and padded names in order",async()=>{
  const b=Buffer.from(await (await build(pages,"cbz",render,noop,noop)).arrayBuffer());
  assert.equal(b.readUInt32LE(14),0xcbf43926);
  assert.equal(b.readUInt32LE(b.length-22),0x06054b50);
  assert.equal(b.readUInt16LE(b.length-12),2);
  let offset=b.readUInt32LE(b.length-6);
  for(const name of ["00001.png","00002.png"]){
    assert.equal(b.readUInt32LE(offset),0x02014b50);
    assert.equal(b.readUInt32LE(b.readUInt32LE(offset+42)),0x04034b50);
    assert.equal(b.toString("ascii",offset+46,offset+55),name);
    offset+=55;
  }
});
test("PDF uses page-specific size and byte offsets",async()=>{
  const b=Buffer.from(await (await build(pages,"pdf",render,noop,noop)).arrayBuffer()).toString("latin1");
  assert.ok(b.includes("/MediaBox [0 0 72.0000 144.0000]"));
  assert.ok(b.includes("/MediaBox [0 0 288.0000 144.0000]"));
  const lines=b.slice(Number(b.split("startxref\n")[1].split("\n")[0])).split("\n");
  assert.equal(lines[0],"xref");
  for(let i=1;i<=8;i++) assert.ok(b.slice(Number(lines[i+2].slice(0,10))).startsWith(i+" 0 obj"));
});
test("stop suppresses partial downloads and does not render remaining pages",async()=>{
  let count=0;
  assert.equal(await build(pages,"pdf",render,()=>count++,()=>count>0),null);
  assert.equal(count,1);
  await assert.rejects(build([],"pdf",render,noop,noop),/Select/);
});
test("encoding failure releases the canvas and aborts the book",async()=>{
  const c={width:200,height:400,toBlob:fn=>fn(null)};
  await assert.rejects(build(pages,"cbz",async()=>c,noop,noop),/encode page 1/);
  assert.equal(c.width,1);
});
