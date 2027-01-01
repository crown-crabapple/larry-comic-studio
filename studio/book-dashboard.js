// Larry Comic Studio project dashboard, 2027-01-01
(() => {
  "use strict";
  const CS=window.CS, S=CS.S, pages=window.CSPages;
  const d=document.createElement("dialog");
  d.id="bookDashboard";
  d.innerHTML=`
  <style>
    #bookDashboard{color-scheme:dark;background:#15191f;color:#ecf0f5;border:1px solid #414c59;border-radius:16px;padding:0;width:min(1160px,94vw);height:88vh;overflow:hidden;font:14px/1.45 system-ui}
    #bookDashboard[open]{display:flex;flex-direction:column}
    #bookDashboard::backdrop{background:#080b10cc}
    #bookDashboard *{box-sizing:border-box}
    #bookDashboard button{background:#28313c;color:inherit;border:1px solid #414c59;border-radius:7px;padding:8px 12px;font:inherit;cursor:pointer}
    #bookDashboard button:hover,#bookDashboard button:focus-visible{border-color:#81cdff}
    #bookDashboard button:disabled{opacity:.45;cursor:default}
    #bookDashboard .bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:15px 20px;border-bottom:1px solid #343d48}
    #bookDashboard .grow{flex:1;min-width:140px;overflow-wrap:anywhere}
    #bookDashboard .title{font-size:21px;font-weight:650}
    #bookDashboard .sub{color:#a9bccf;font-size:13px}
    #bookDashboard .work{min-height:0;display:grid;grid-template-columns:minmax(150px,23%) 1fr;flex:1}
    #bookDashboard .chapters{padding:14px;overflow:auto;background:#1c222b}
    #bookDashboard .chapters button{text-align:left;width:100%;margin-bottom:6px;white-space:normal;overflow-wrap:anywhere;background:transparent;border-color:transparent}
    #bookDashboard button[aria-pressed=true],#bookDashboard .primary{background:#15557b;border-color:#3083b3;color:white}
    #bookDashboard .shelf{overflow:auto;padding:18px;display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:16px;align-content:start}
    #bookDashboard .card{padding:10px;min-width:0;background:#202732;border-radius:10px;border:1px solid #384353}
    #bookDashboard .card button{display:block;width:100%;padding:0;border:none;background:transparent;text-align:left;white-space:normal;overflow-wrap:anywhere}
    #bookDashboard .preview{height:215px;display:grid;place-items:center;background:#101419;border-radius:5px;margin-bottom:10px;color:#c1d1df}
    #bookDashboard .preview canvas{position:static;max-width:100%;max-height:210px;width:auto;height:auto;display:block;pointer-events:none}
    #bookDashboard .card label{display:flex;align-items:center;gap:7px;font-size:12px;margin-top:8px;color:#9ddab8}
    #bookDashboard .card label.warn{color:#f6c27d}
    #bookDashboard progress{width:100%;accent-color:#63c6a3;height:9px}
    #bookDashboard .base{border-top:1px solid #343d48;border-bottom:none}
    #bookDashboard [hidden]{display:none!important}
  </style>
  <div class="bar"><div class="grow"><div class="title"></div><div class="sub" id="summary"></div></div>
    <button id="render">Render empty shots</button><button id="pdf" class="primary">Export PDF</button>
    <button id="cbz">Export CBZ</button><button id="closeBook">Close</button></div>
  <div class="bar"><div class="grow"><div id="scope"></div><progress id="meter" value="0" max="1"></progress></div>
    <button id="all">Select all</button><button id="complete">Finished only</button><button id="none">Clear</button></div>
  <div class="work"><div class="chapters"></div><div class="shelf"></div></div>
  <div class="bar base"><div class="grow" role="status" id="message"></div><button id="halt" hidden>Stop after current item</button></div>`;
  document.body.append(d);
  const $=s=>d.querySelector(s), say=s=>$("#message").textContent=s;
  let project, visible, busy=false, stopped=false, generation=0;
  const chosen=new Set(), cards=new Map(), broken=new Set();
  const selected=()=>visible.filter(p=>chosen.has(p));
  const finished=p=>{
    const a=pages.pageStatus(p);
    return a.total>0 && a.ready===a.total && !broken.has(p);
  };
  const valid=()=>S.project===project && !S.loading;
  function summary(){
    const list=selected();
    const stats=list.map(p=>pages.pageStatus(p));
    const count=stats.reduce((n,a)=>n+a.total,0), ready=stats.reduce((n,a)=>n+a.ready,0);
    const pending=new Set(stats.flatMap(a=>a.pending));
    $("#summary").textContent=project.pages.length+" pages in project · "+visible.length+" in view";
    $("#scope").textContent=list.length+" selected · "+ready+" / "+count+" frames with art · "+pending.size+" shots to render";
    $("#meter").max=count||1; $("#meter").value=ready;
    $("#render").disabled=busy || !pending.size;
    for (const key of ["pdf","cbz"]) $("#"+key).disabled=busy || !list.length;
  }
  function status(p) {
    const a=pages.pageStatus(p), c=cards.get(p);
    c.tick.checked=chosen.has(p);
    c.caption.textContent=broken.has(p)?"Missing file":a.ready+" / "+a.total+" frames"+(a.stale?" · Refresh B&W":"");
    c.label.classList.toggle("warn",!finished(p)||!!a.stale);
  }
  async function preview(p,token) {
    const c=cards.get(p);
    try {
      const canvas=await pages.bookCanvas(p,true);
      if (generation!==token || c!==cards.get(p)) return;
      c.preview.replaceChildren(canvas); broken.delete(p);
    } catch(e) {
      if (generation!==token || c!==cards.get(p)) return;
      broken.add(p); c.preview.textContent="Artwork unavailable";
    }
    status(p);
  }
  function display(list){
    visible=list; chosen.clear(); cards.clear(); broken.clear();
    const token=++generation, shelf=$(".shelf");
    shelf.replaceChildren(); shelf.scrollTop=0;
    for(const p of list) {
      chosen.add(p);
      const card=document.createElement("div"); card.className="card";
      card.innerHTML='<button><div class="preview">Loading…</div><span></span></button><label><input type="checkbox"><span></span></label>';
      const button=card.querySelector("button"), tick=card.querySelector("input");
      button.querySelector("span").textContent=(project.pages.indexOf(p)+1)+" · "+p.name;
      button.title="Edit page"; tick.setAttribute("aria-label","Include "+p.name);
      button.onclick=()=>{
        if(busy || !valid()) return;
        d.close(); S.pageId=p.id; document.getElementById("modePage").click(); pages.selectPage(p.id);
      };
      tick.onchange=()=>{if(tick.checked)chosen.add(p);else chosen.delete(p);summary();};
      cards.set(p,{tick,preview:card.querySelector(".preview"),caption:card.querySelector("label span"),label:card.querySelector("label")});
      shelf.append(card); status(p);
    }
    summary();
    say(list.length?"Click a thumbnail to edit. Changing chapters selects all pages in that view.":"No pages yet. Use Story to page or Page mode to get started.");
    (async()=>{for(const p of list){if(generation!==token)return;await preview(p,token);}})();
  }
  function lock(flag){
    busy=flag; $("#halt").hidden=!flag;
    for(const control of d.querySelectorAll("input,button")) control.disabled=flag && control.id!=="halt";
    summary();
  }
  async function perform(kind){
    if (busy || !valid()) return;
    const list=selected();
    if(!list.length) return;
    stopped=false; lock(true);
    try{
      if(kind==="render"){
        for(const [i,p] of list.entries()){
          if(stopped) break;
          if(!valid()) throw Error("Project changed. Reopen the dashboard.");
          if(!pages.pageStatus(p).pending.length)continue;
          const update=msg=>{say("Page "+(i+1)+"/"+list.length+" · "+msg);status(p);summary();};
          await CS.renderStoryPage(p.id,update,()=>stopped);
          await preview(p,generation); summary();
        }
        say(stopped?"Stopped. Completed shots are preserved.":"Render queue finished. Check any remaining empty frames.");
        return;
      }
      const missing=list.filter(p=>!finished(p));
      if(missing.length) throw Error("Check page "+(project.pages.indexOf(missing[0])+1)+". "+missing.length+" selected page(s) have incomplete artwork. Choose Finished only to skip them.");
      const file=await window.CSBook.build(list,kind,async p=>{
        if(!valid())throw Error("Project changed. Export cancelled.");
        if(pages.pageStatus(p).stale){
          say("Updating black and white artwork for "+p.name);
          await pages.updatePageBw(p);
          if(pages.pageStatus(p).stale)throw Error("Black and white conversion failed on "+p.name);
          await preview(p,generation);
        }
        return pages.bookCanvas(p);
      },(i,n)=>say("Preparing "+kind.toUpperCase()+" · "+i+" / "+n),()=>stopped);
      if(!file) return say("Export stopped. No partial file was downloaded.");
      const a=document.createElement("a");
      a.href=URL.createObjectURL(file);
      a.download=(project.name||"Comic").replace(/[\\/:*?"<>|]/g,"_")+(list.length===project.pages.length?"":" - selection")+"."+kind;
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      say("Download requested · "+list.length+" pages · "+(file.size/1048576).toFixed(1)+" MB");
    }catch(e){say(e.message||"Operation interrupted.");}
    finally{for(const p of list)status(p);lock(false);}
  }
  for(const id of ["pdf","cbz","render"]) $("#"+id).onclick=()=>perform(id);
  for(const id of ["all","none","complete"]) $("#"+id).onclick=()=>{
    chosen.clear();
    for(const p of visible){if(id==="all" || (id==="complete" && finished(p)))chosen.add(p);status(p);}
    summary();
  };
  $("#halt").onclick=()=>{stopped=true;$("#halt").disabled=true;say("Stopping after the current item…");};
  $("#closeBook").onclick=()=>d.close();
  d.oncancel=e=>{if(busy)e.preventDefault();};
  d.onkeydown=e=>e.stopPropagation();
  d.onclose=()=>{generation++;cards.clear();chosen.clear();broken.clear();$(".shelf").replaceChildren();};
  document.getElementById("openBook").onclick=()=>{
    if(!S.project || S.loading)return CS.status("Open a project first.");
    CS.storePanel();project=S.project;
    $(".title").textContent=project.name;
    const groups=new Map(), nav=$(".chapters");
    nav.replaceChildren();
    for(const p of project.pages){
      const id=p.storyChapter?.id||"";
      if(!groups.has(id))groups.set(id,{name:p.storyChapter?.title||"Other pages",list:[]});
      groups.get(id).list.push(p);
    }
    for(const group of [{name:"Whole book",list:project.pages},...groups.values()]){
      const b=document.createElement("button");
      b.textContent=group.name+" ("+group.list.length+")";
      b.onclick=()=>{
        for(const t of nav.children)t.setAttribute("aria-pressed",String(t===b));
        display(group.list);
      };
      nav.append(b);
    }
    d.showModal();nav.firstElementChild.click();
  };
})();
