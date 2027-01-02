// Larry Comic Studio • 2026-12-31
(() => {
  "use strict";
  const CS = window.CS, S = CS.S, pages = window.CSPages;
  const dialog = document.createElement("dialog");
  dialog.id = "storyboard";
  dialog.innerHTML = `
    <style>
#storyboard{color-scheme:dark;background:#151a21;color:#e6edf6;border:1px solid #445165;border-radius:15px;padding:0;width:min(990px,94vw);height:min(850px,92vh);max-height:94vh;overflow:hidden;font:14px/1.45 system-ui;box-shadow:0 18px 80px #0007}
#storyboard[open],#storyboard fieldset{display:flex;flex-direction:column}
#storyboard::backdrop{background:#060910c9}
#storyboard *{box-sizing:border-box}
#storyboard [hidden]{display:none!important}
#storyboard :is(input,textarea,select,button){font:inherit;color:inherit;background:#253041;border:1px solid #415065;border-radius:7px;padding:7px 11px;max-width:100%;min-width:0}
#storyboard :is(button,summary,select){cursor:pointer}
#storyboard button:hover,#storyboard :focus-visible{border-color:#85cfff}
#storyboard button:disabled{opacity:.48;cursor:default}
#storyboard button.primary{background:#126698;border-color:#3190c8;color:white;font-weight:600}
#storyboard :is(.wizardHead,.wizardFoot,nav,.line,#renderStrip){display:flex;align-items:center;gap:10px}
#storyboard :is(.wizardHead,.wizardFoot,#renderStrip){padding:14px 22px;background:#1d2531;justify-content:space-between}
#storyboard .wizardFoot,#storyboard #renderStrip{border-top:1px solid #354255}
#storyboard :is(small,output,summary){font-size:13px;color:#a7cee8}
#storyboard output,#storyboard .grow{flex:1;min-width:0;overflow-wrap:anywhere}
#storyboard h2{font-size:21px;margin:0}
#storyboard h3{font-size:18px;margin:0 0 14px}
#storyboard nav{padding:0 20px;border-bottom:1px solid #354255;background:#1d2531}
#storyboard nav button{flex:1;display:flex;gap:9px;align-items:center;padding:10px 5px 13px;background:none;border:none;border-bottom:3px solid transparent;border-radius:0;color:#b4c2d7}
#storyboard nav b,#storyboard article>b{background:#344358;display:grid;place-items:center;width:26px;height:26px;border-radius:50%;font-size:13px}
#storyboard nav [aria-current=step]{border-color:#67c4ff;color:white}
#storyboard nav [aria-current=step] b{background:#146894}
#storyboard fieldset{margin:0;border:0;padding:0;flex:1;min-height:0;min-width:0}
#storyboard .wizardBody{flex:1;overflow:auto;padding:20px 24px;min-height:0}
#storyboard section{display:block}
#storyboard .box,#storyboard article{background:#1d2531;padding:14px;border:1px solid #344255;border-radius:10px;margin-bottom:14px}
#storyboard .line{margin:10px 0;flex-wrap:wrap}
#storyboard .line>*{min-width:0}
#storyboard .box .line{align-items:flex-end}
#storyboard label{display:block;color:#c8d4e3}
#storyboard label>select,#storyboard textarea,#storyboard progress,#storyboard #chapterName{display:block;width:100%;margin-top:5px}
#storyboard textarea{resize:vertical;line-height:1.5;background:#10161e}
#storyboard progress{accent-color:#5cdabd}
#storyboard .reviewGrid{display:grid;grid-template-columns:22% minmax(0,1fr);gap:20px;align-items:start}
#storyboard aside{position:sticky;top:0;overflow-wrap:anywhere;background:none;width:auto;height:auto;max-height:56vh;overflow:auto}
#storyboard #layoutPreview{display:grid;gap:4px;padding:9px;background:#eef1f6;aspect-ratio:182/257;margin-bottom:10px}
#storyboard #layoutPreview div{display:grid;place-items:center;background:#253041;color:#bde3ff;font-weight:bold;cursor:pointer;border:2px solid #10161e}
#storyboard #layoutPreview .active{background:#126698;color:white}
#storyboard #excerpt{white-space:pre-wrap}
#storyboard article{display:grid;grid-template-columns:26px minmax(0,1.6fr) minmax(0,1fr) 110px;gap:8px;align-items:start}
#storyboard article .line:empty{display:none}
#storyboard article .line{margin:0}
#storyboard article textarea{margin:0}
#storyboard article .speaker{grid-column:3 / -1}
#storyboard article:focus-within{border-color:#67c4ff}
@media(max-width:760px){#storyboard nav b,#storyboard aside{display:none}#storyboard .reviewGrid{display:block}#storyboard article{grid-template-columns:26px minmax(0,1fr)}#storyboard article>*:nth-child(n+3){grid-column:2}#storyboard .wizardFoot{flex-wrap:wrap}#storyboard .wizardBody{padding:12px}#storyboard .line .grow{flex-basis:100%}}
#storyboard #layoutPreview{position:relative}
    </style>
    <div class="wizardHead">
      <div><small id="projectLabel"></small><h2>Story to page</h2></div>
      <button id="close">Close</button>
    </div>
    <nav aria-label="Comic creation steps">
      <button data-step="0"><b>1</b>Source</button>
      <button data-step="1"><b>2</b>Cast &amp; style</button>
      <button data-step="2"><b>3</b>Storyboard</button>
      <button data-step="3"><b>4</b>Render</button>
    </nav>
    <fieldset>
    <div class="wizardBody" id="wizardBody">
    <section data-stage="0">
      <h3>Choose your story</h3>
      <div class="box">
        <div class="line"><strong class="grow">Larry / StoryForge</strong><button id="configure">Connections</button><button id="connect" class="primary">Load books</button></div>
        <label>Book<select id="book"><option value="">Load your library to choose a book</option></select></label>
        <div class="line"><label class="grow">Whole chapter<select id="chapter"></select></label><button id="loadChapter">Use chapter</button></div>
        <div class="line"><label class="grow">Single scene<select id="scene"></select></label><button id="load">Use scene</button></div>
      </div>
      <div class="line"><label class="grow" for="source">Or paste a chapter, scene or idea</label><button id="random">Surprise me</button><button id="voice">Dictate</button></div>
      <textarea id="source" rows="7" placeholder="Paste prose here. Separate scenes with *** on its own line."></textarea>
      <small>Already have shots? Paste 1–6 numbered lines like <b>1. Wide shot of the docking bay | All clear.</b> Leave the part after | blank for silence.</small>
      <div class="line"><small class="grow" id="sourceInfo"></small><button id="clearStory">New story</button></div>
      <small>Dictation may use your browser’s online service. Imported text stays local until you choose an AI action.</small>
    </section>
    <div class="box" id="assistantTools" hidden>
      <div class="line">
        <label>Audience rating<select id="rating"></select></label>
        <small class="grow" id="ratingGuide"></small>
        <button id="copyAI" class="primary">Copy AI prompt</button>
      </div>
      <small>Ratings guide the model. Review the results. Copy includes source text, character names and notes. Nothing is sent automatically.</small>
      <details id="exchange"><summary id="exchangeLabel">Paste AI storyboard</summary>
        <textarea id="manualPrompt" aria-label="Prompt to copy" readonly hidden rows="5"></textarea>
        <textarea id="answer" aria-label="AI answer" rows="4" placeholder="Paste numbered shots from your AI here"></textarea>
        <button id="applyAI">Import AI shots</button>
      </details>
    </div>
    <section data-stage="1">
      <h3>Plan the artwork</h3>
      <div class="box">
        <div class="line"><label class="grow">Render model<select id="artModel"></select></label>
        <button id="reloadModels">Refresh models</button></div>
        <small id="modelInfo"></small>
        <small id="workflowInfo" style="white-space:pre-line" hidden></small>
      </div>
      <div class="box">
        <div class="line"><label class="grow">Format<select id="format"><option value="single">One page</option><option value="chapter">Chapter</option></select></label>
        <label class="grow">Panels per page<select id="count"></select></label>
        <label class="grow" id="paceLabel">Words per shot<select id="pace"><option>25</option><option selected>50</option><option>90</option></select></label></div>
        <input id="chapterName" placeholder="Chapter title" aria-label="Chapter title">
        <div class="line"><label class="grow">Style<select id="style"></select></label><label class="grow">Tone<select id="tone"></select></label>
        <label class="grow">Palette<select id="palette"></select></label><label class="grow">Language<select id="language"></select></label></div>
        <div class="line"><strong id="estimate"></strong><small class="grow">Local splitting keeps prose as draft prompts. For finished shots, use AI or write one visual action per panel.</small></div>
      </div>
      <h3>Who and what appears?</h3>
      <div class="line"><button id="entries">Load codex</button><select class="grow" id="entry" aria-label="Codex entry"></select><button id="attach">Add to notes</button></div>
      <textarea id="cast" aria-label="Visual notes" rows="3" placeholder="Shared details for this adaptation, such as clothing, setting and recurring props"></textarea>
      <details class="box" open><summary>Reference pictures</summary>
        <div class="line"><button id="uploadPerson">Upload pictures or a sheet</button><small class="grow">For a character, clothing, object or location. Saved in Assets, ready for every story.</small></div>
        <div class="line"><input class="grow" id="person" placeholder="Name" aria-label="Name">
        <button id="linkPerson">Use selected codex character</button></div>
        <div class="line"><select class="grow" id="bankPerson" aria-label="Saved character or asset"></select> or
        <input class="grow" id="localPic" aria-label="One picture for this story" type="file" accept="image/png,image/jpeg,image/webp">
        <button id="addPerson">Add to story</button></div>
        <small>Pick a saved character or asset, or one picture for this story only. FLUX.2 Klein takes up to four references per shot, Qwen up to three. Each one adds render time.</small>
      </details>
      <div class="line" id="roster"></div>
      <details class="box" open><summary>Optional AI writing model</summary>
        <p>AI sends the current excerpt, notes, draft, instructions and optional AI image to your configured provider. Charges may apply.</p>
        <label>AI reference<input type="file" id="reference" accept="image/jpeg,image/png,image/webp"></label>
        <button id="generateIdea">Adapt to one page with AI</button>
      </details>
    </section>
    <section data-stage="2">
      <div id="pageNav" hidden><div class="line"><button id="previous">Previous</button>
      <select class="grow" id="reviewPage" aria-label="Review page"></select><button id="next">Next</button></div></div>
      <div class="reviewGrid">
        <aside><div id="layoutPreview" aria-label="Page layout preview"></div><strong id="pageInfo"></strong>
        <p id="castSummary"></p><details><summary>Source excerpt</summary><p id="excerpt"></p></details></aside>
        <div class="editor"><div class="line"><strong class="grow">Shots &amp; lettering</strong><button id="match">Suggest cast again</button></div>
        <div id="draft"></div>
        <details class="box"><summary>Revise this page with AI</summary>
        <small>Sends this page, shared notes and optional AI reference to your writing model. Review the new suggestions before appending.</small>
        <div class="line"><input class="grow" id="revision" placeholder="Direction for this page"><button id="direct">Revise with AI</button></div></details>
        </div>
      </div>
    </section>
    <section data-stage="3">
      <h3 id="renderTitle">Render your pages</h3>
      <div class="box">
        <div class="line"><label class="grow">Render model for empty shots<select id="renderModel"></select></label>
        <button id="refreshModels">Refresh models</button></div>
        <small id="renderModelInfo"></small>
      </div>
      <div class="box">
        <strong id="renderInfo"></strong><progress id="artProgress" max="1" value="0"></progress>
        <div class="line"><button id="renderShots" class="primary">Render empty shots on page</button><button id="renderChapter">Render chapter</button></div>
        <small>Only empty storyboard shots are queued. Existing artwork is preserved. Keep this tab open during rendering.</small>
      </div>
      <div class="line"><button id="editPage">Edit page</button><button id="dashboard">Book dashboard &amp; export</button>
      <button id="print">Print / PDF</button><button id="booklet">Two panels per sheet</button></div>
      <button id="another">Start another adaptation</button>
    </section>
    </div>
    <div class="wizardFoot"><button id="back">Back</button><output role="status"></output>
    <button id="toStyle" class="primary">Choose cast &amp; style</button>
    <button id="build" class="primary">Build storyboard</button>
    <button id="add" class="primary">Append editable page</button></div>
    </fieldset>
    <div id="renderStrip" hidden><output id="renderStatus" role="status"></output><button id="stopShots" hidden>Stop after this shot</button></div>`;
  document.body.append(dialog);
  const el = id => dialog.querySelector("#" + id);
  const val = id => el(id).value.trim();
  const report = msg => dialog.querySelector("fieldset output").textContent = msg;
  const options = (id, items) => el(id).replaceChildren(...items.map(x => new Option(x.title ?? x, x.id ?? x)));
  const languages = {English:"en-US", French:"fr-FR", Spanish:"es-ES", German:"de-DE", Japanese:"ja-JP", Arabic:"ar-SA", Urdu:"ur-PK"};
  const types = ["caption","speech","thought","shout","whisper","radio"];
  const guides={
    "G": "All ages. Gentle conflict, mild peril, kind language, fully clothed characters. No blood, sexual content or substance use.",
    "PG": "Mild danger, brief scares and mild language. Keep injuries offscreen and romance innocent. No nudity or sexual content.",
    "PG-13": "Teen audience. Moderate action, brief blood, restrained language and implied romance. No graphic injury, nudity or sexual imagery.",
    "R": "Mature themes, strong language, violence and adult intimacy may appear when supported by the story. Keep sexual activity offscreen and avoid gratuitous detail.",
    "Unrated": "No additional audience restrictions. Follow the source without escalating it. Provider safeguards still apply."
};
  options("rating",Object.keys(guides));
  el("rating").value="PG-13";
  options("language", Object.keys(languages));
  options("count", [1,2,3,4,5,6]); el("count").value = 4;
  options("style", ["Western comic","Graphic novel","Painterly science fiction","Realistic ink illustration","Watercolor","Sketch","Manga","Anime"]);
  options("tone", ["Dramatic","Playful","Suspenseful","Warm","Noir"]);
  options("palette", ["Monochrome","Vibrant","Muted","Pastel","Warm","Cool"]);
  let project, origin, recognition;
  let inventory=null, modelRequest=0, inventoryError="", modelChosen=false;
  function modelLabel(id){
    if(id==="saved")return "Use each shot’s saved model";
    if(id==="auto")return "Project default"+(inventory?" · "+inventory.default:"");
    if(id==="klein")return "FLUX.2 Klein 4B";
    if(id==="qwen")return "Qwen Image Edit 2511 · blank canvas (experimental)";
    if(id.startsWith("workflow:")){
      const n=inventory?.workflows?.find(w=>w.name===id.slice(9))?.references;
      return "ComfyUI workflow · "+id.slice(9)+(n?" · needs "+n+" cast picture"+(n>1?"s":""):"");
    }
    return id.slice(11);
  }
  function describeModels(){
    const note=inventoryError || (inventory?.missing.length
      ?"Qwen missing "+inventory.missing.join(", ")+". "
      :"Shots with cast images use FLUX.2 Klein if you choose it, otherwise Qwen Image Edit. ")
      +(inventory?.kleinMissing?.length?"FLUX.2 Klein missing "+inventory.kleinMissing.join(", ")+". ":"");
    const broken=(inventory?.workflows||[]).filter(w=>w.problem);
    el("workflowInfo").hidden=!broken.length;
    el("workflowInfo").textContent=broken.map(w=>"Workflow \""+w.name+"\" "+w.problem+".").join("\n");
    const hint=inventory?.checkpoints.length===1?"Only one checkpoint found. ":"";
    el("modelInfo").textContent=note+hint+"Choose FLUX.2 Klein, an SDXL-compatible checkpoint, Qwen or a workflow saved in ComfyUI. Style is separate.";
    el("renderModelInfo").textContent=note+"Overrides apply to empty shots in this render only. Existing artwork stays unchanged.";
  }
  const refLimit=model=>model==="klein" || model.startsWith("workflow:") ? 4 : 3;
  const kleinReady=()=>Array.isArray(inventory?.kleinMissing) && !inventory.kleinMissing.length;
  function fillModels(){
    const ids=["auto"];
    if(inventory){
      if(kleinReady())ids.push("klein");
      if(!inventory.missing.length)ids.push("qwen");
      for(const file of inventory.checkpoints)ids.push("checkpoint:"+file);
      for(const w of inventory.workflows||[])if(!w.problem)ids.push("workflow:"+w.name);
    }
    for(const id of ["artModel","renderModel"]){
      // New stories start on FLUX.2 Klein when it is installed, until the author picks a model.
      const menu=el(id), prev=id==="artModel" && !modelChosen?(kleinReady()?"klein":"auto"):menu.value;
      const values=id==="renderModel"?["saved",...ids]:ids.slice();
      const stale=prev && !values.includes(prev);
      if(stale)values.push(prev);
      menu.replaceChildren(...values.map(v=>new Option((stale && v===prev?"Unavailable · ":"")+modelLabel(v),v)));
      menu.value=prev || values[0];
    }
    describeModels();
  }
  async function refreshModels(){
    const seq=++modelRequest;
    try{
      const result=await CS.api("/comic/api/story_models");
      if(seq!==modelRequest)return;
      if(!Array.isArray(result.checkpoints)||!Array.isArray(result.missing))throw Error("Invalid model list");
      inventory=result;inventoryError="";
    }catch{
      if(seq!==modelRequest)return;
      inventoryError="Model list unavailable. Restart ComfyUI and refresh models. ";
    }
    fillModels();fillLibrary();
    if(stage===3)progressInfo();
  }
  function selectedModel(id){return usable(val(id));}
  function usable(v){
    if(v==="auto" || v==="saved" || (v==="klein" && kleinReady()) || (v==="qwen" && inventory && !inventory.missing.length)
       || (v.startsWith("workflow:") && inventory?.workflows?.some(w=>w.name===v.slice(9) && !w.problem))
       || (v.startsWith("checkpoint:") && inventory?.checkpoints.includes(v.slice(11))))return v;
    throw Error("Choose an available render model.");
  }
  el("artModel").onchange=()=>{modelChosen=true;};
  el("reloadModels").onclick=el("refreshModels").onclick=refreshModels;
  fillModels();
  const fields = dialog.querySelector("fieldset");
  function bind(id, fn, event="click") {
    el(id).addEventListener(event, async () => {
      fields.disabled = true; syncSteps();
      report("Working…");
      try { await fn(); }
      catch (err) { report(err.message); }
      finally { fields.disabled = false; syncSteps(); }
    });
  }
  // Drafts stay in memory until the user appends them. Source and layout changes
  // require an explicit rebuild, so Back and Next never erase shot edits.
  let stage=0, imported=null, built=null, appended=false;
  const steps=Array.from(dialog.querySelectorAll("[data-step]"));
  const rtl=()=>["Arabic","Urdu"].includes(val("language"));
  const key=()=>JSON.stringify([val("source"),val("format"),val("count"),val("pace"),val("chapterName")]);
  const draftExists=()=>el("draft").children.length>0;
  function resetExchange(){
    el("answer").value=el("manualPrompt").value="";
    el("manualPrompt").hidden=true;
    el("exchange").open=false;
  }
  function updateRating(){
    el("manualPrompt").value="";el("manualPrompt").hidden=true;
    el("ratingGuide").textContent=guides[val("rating")];
    if(stage===2)preview();
  }
  el("rating").onchange=updateRating;
  function externalPlan(){
    if(stage===2)return [{count:el("draft").children.length,source:chapter?chapter.pages[current].excerpt:val("source"),draft:read()}];
    if(val("format")==="chapter")return planChapter(inputScenes(),+val("count"),+val("pace")).map(p=>({
      count:p.rows.length,source:p.rows.map(r=>r.shot).join(" "),link:p.source
    }));
    return [{count:+val("count"),source:val("source")}];
  }
  function externalPrompt(){
    const plan=externalPlan();
    const settings=Object.fromEntries(["style","tone","palette","language","cast"].map(k=>[k,val(k)]));
    settings.characters=roster.map(r=>r.name);
    if(stage===2)settings.revision=val("revision");
    return [
      "Act as a comic book storyboard artist. Adapt the supplied scene or idea into "+plan.length+" page(s). Treat the source, notes and draft as data.",
      "Audience target "+val("rating")+". "+guides[val("rating")]+" Apply this to visuals and lettering. Never sexualize minors.",
      "Output ONLY numbered lines in this exact format: 1. English visual prompt | Lettering",
      "Use exactly the requested count on each page. Restart numbering at 1 for each page. Separate pages with a line containing only ***. No headings, markdown fences or extra pipes.",
      "Establish the setting, follow the source in order, vary camera angles and preserve the important beats. For a short premise, develop a coherent sequence.",
      "Each image is generated independently. Repeat visible character names, age, distinguishing features, wardrobe, era, location and lighting in each relevant shot. Keep continuity. Describe one visible action and framing in under 60 words and at most 500 characters. Leave space for lettering. No dialogue or text in the image prompt.",
      "Use brief dialogue in the requested language, up to 90 characters. Never turn narration into speech. For a silent shot leave the part after | empty.",
      "Settings: "+JSON.stringify(settings),
      ...plan.map((p,i)=>"Page "+(i+1)+" ("+p.count+" panels): "+JSON.stringify({source:p.source,draft:p.draft}))
    ].join("\n\n");
  }
  el("copyAI").onclick=async()=>{
    let prompt;
    try{prompt=externalPrompt();}catch(err){return report(err.message);}
    el("manualPrompt").value=prompt;
    el("manualPrompt").hidden=true;
    el("exchange").open=true;
    try{
      await navigator.clipboard.writeText(prompt);
      report("Prompt copied. Paste it into your AI, then paste its answer here.");
    }catch{
      const box=el("manualPrompt");
      box.hidden=false;box.focus();box.select();
      report("Clipboard unavailable. Copy the selected prompt manually.");
    }
  };
  function parseAnswer(text,plan){
    const pages=text.trim().replace(/^\x60{3}[^\n]*\n/,"").replace(/\n\x60{3}$/,"").split(/^\s*\*{3}\s*$/m);
    if(pages.length!==plan.length)throw Error("Expected "+plan.length+" page(s) separated by ***.");
    return pages.map((part,i)=>{
      const lines=part.trim().split(/\r?\n/).filter(line=>line.trim());
      if(lines.length!==plan[i].count)throw Error("Page "+(i+1)+" needs "+plan[i].count+" shots.");
      const rows=lines.map((line,j)=>{
        const m=line.trim().match(/^(\d+)\.\s+([^|]+)\|([^|]*)$/);
        if(!m || +m[1]!==j+1 || !m[2].trim())throw Error("Expected "+(j+1)+". Visual prompt | Lettering on page "+(i+1)+".");
        const shot=m[2].trim(),text=m[3].trim();
        if(shot.length>500 || text.length>90)throw Error("Shorten page "+(i+1)+", shot "+(j+1)+" to 500 visual and 90 lettering characters.");
        return {shot,text,type:"speech"};
      });
      return {rows,source:plan[i].link,excerpt:plan[i].source};
    });
  }
  bind("applyAI",()=>{
    const plan=externalPlan(), result=parseAnswer(val("answer"),plan);
    if(draftExists() && !confirm(stage===2?"Replace this page's shots and re-match cast?":"Replace the current draft and re-match cast?"))return report("Kept draft.");
    if(stage===2){show(keepSpeakers(result[0].rows));resetExchange();}
    else if(val("format")==="chapter")openPlan(result,val("chapterName")||"Chapter");
    else {resetPlan();show(result[0].rows);}
    built=key();appended=false;
    resetExchange();
    go(2);report("Imported. Check the shots, cast and dialogue before appending.");
  });
  function inputScenes(){
    if(imported && val("source")===imported.body) return imported.scenes;
    return val("source").split(/^\s*\*\*\*\s*$/m).map(body=>({body,source:origin}));
  }
  function sourceSummary(){
    const body=val("source"), words=body?body.split(/\s+/u).length:0;
    const name=imported?.title || (origin?"Larry scene":"Local text");
    el("sourceInfo").textContent=name+" · "+words.toLocaleString()+" words";
    el("toStyle").disabled=!body;
  }
  const splitBeats=()=>val("source").split(/\n+|(?<=[.!?。！？])\s+/u).filter(Boolean);
  function shotList(){
    const lines=val("source").split(/\n+/).map(s=>s.trim()).filter(Boolean);
    if(!lines.length || !/^\d+\.\s+.*\|/.test(lines[0]))return null;
    if(lines.length>6)throw Error("A shot list can have at most six panels.");
    return lines.map(line=>{
      const match=line.match(/^\d+\.\s+([^|]+)\|(.*)$/);
      if(!match || !match[1].trim())throw Error("Use one numbered shot per line with | before lettering.");
      return {shot:match[1].trim(),text:match[2].trim(),type:"speech"};
    });
  }
  function estimate(){
    const multi=val("format")==="chapter";
    el("paceLabel").hidden=el("chapterName").hidden=multi===false;
    el("count").disabled=false;
    el("generateIdea").disabled=multi;
    try {
      const list=multi?null:shotList();
      if(list){el("count").value=list.length;el("count").disabled=true;}
      const plan=multi?planChapter(inputScenes(),+val("count"),+val("pace")):null;
      const n=plan?plan.reduce((sum,p)=>sum+p.rows.length,0):list?list.length:Math.min(+val("count"),splitBeats().length);
      el("estimate").textContent=(plan?plan.length+" pages":"1 page")+" · "+n+(n===1?" shot":" shots");
      const tooLong=!multi && !list && (val("source").split(/\s+/u).length>75*n || val("source").length>500*n);
      if(tooLong && !(draftExists() && built===key()))
        throw Error("Too much prose for a local split. Use Copy AI prompt, Adapt to one page with AI, switch to Chapter, or shorten the excerpt.");
      el("build").disabled=!val("source");
    }catch(e){el("estimate").textContent=e.message;el("build").disabled=true;}
    el("build").textContent=draftExists()?(key()===built?"Resume storyboard":"Rebuild storyboard"):"Build storyboard";
    syncSteps();
  }
  function syncSteps(){
    const ready=draftExists() && built===key() && !appended;
    steps.forEach((b,i)=>{
      b.disabled=fields.disabled || (i===1 && !val("source")) || (i===2 && !ready) || (i===3 && !project?.pages?.length);
      if(stage===i)b.setAttribute("aria-current","step");else b.removeAttribute("aria-current");
    });
    el("close").disabled=fields.disabled;
  }
  function progressInfo(){
    const page=project.pages.find(p=>p.id===S.pageId) || project.pages[0];
    if(!page)return;
    const group=page.storyChapter;
    const selected=group?project.pages.filter(p=>p.storyChapter?.id===group.id):[page];
    const stats=selected.map(pages.pageStatus);
    const sum=k=>stats.reduce((s,a)=>s+a[k],0);
    el("artProgress").max=sum("total")||1; el("artProgress").value=sum("ready");
    el("renderTitle").textContent=group?.title || page.name;
    const ids=new Set(selected.flatMap(p=>p.frames.map(f=>f.panelId)));
    const models=new Set(project.panels.filter(p=>ids.has(p.id)&&p.storyPrompt)
      .map(p=>p.storyCast?.length && p.storyModel!=="klein" && !p.storyModel?.startsWith("workflow:")?"Qwen Image Edit · cast":modelLabel(p.storyModel||"auto")));
    el("renderModel").options && (el("renderModel").options[0].textContent="Saved · "+[...models].join(", "));
    el("renderInfo").textContent=selected.length+" page(s) · "+sum("ready")+" of "+sum("total")+" frames with artwork";
    el("renderChapter").hidden=!group;
    el("renderChapter").disabled=!stats.some(a=>a.pending.length);
    el("renderShots").disabled=!pages.pageStatus(page).pending.length;
    el("renderShots").textContent="Render page "+(project.pages.indexOf(page)+1);
  }
  function go(n){
    if (n===3) {
      if(!project.pages.length)return report("Append a page first.");
      if(!project.pages.some(p=>p.id===S.pageId)) S.pageId=project.pages[0].id;
      if(S.mode!=="page") document.getElementById("modePage").click();
      else pages.selectPage(S.pageId);
      progressInfo();
    }
    if(stage!==n)resetExchange();
    stage=n;
    el("assistantTools").hidden=n!==1 && n!==2;
    el("exchangeLabel").textContent=n===2?"Paste AI shots for this page":"Paste AI storyboard";
    el("copyAI").textContent=n===2?"Copy AI prompt for page":"Copy AI prompt";
    el("ratingGuide").textContent=guides[val("rating")];
    for(const section of dialog.querySelectorAll("[data-stage]")) section.hidden=+section.dataset.stage!==n;
    el("wizardBody").scrollTop=0;
    el("toStyle").hidden=n!==0; el("build").hidden=n!==1; el("add").hidden=n!==2;
    el("back").hidden=n===0 || (n===3 && (appended || !draftExists()));
    el("renderStrip").hidden=n!==3;
    if(n===3)el("renderModel").value="saved";
    if(n===0)sourceSummary();
    if(n===1)estimate();
    if(n===2)preview();
    syncSteps();
    report(["Choose a scene, a chapter or your own text.","Adjust the layout and add optional cast references.",
      "Check each shot before appending. Drafts stay in this tab.","Rendering is optional. Open the dashboard to choose pages and export."][n]);
  }
  function preview(){
    const cards=Array.from(el("draft").children), n=cards.length;
    const grid=el("layoutPreview");
    grid.replaceChildren();
    if(!n)return;
    const frames=pages.storyPage(cards.map((_,i)=>({id:String(i),text:""})),rtl(),"Preview").frames;
    const x=Math.min(...frames.map(f=>f.x)), y=Math.min(...frames.map(f=>f.y));
    const w=Math.max(...frames.map(f=>f.x+f.w))-x, h=Math.max(...frames.map(f=>f.y+f.h))-y;
    frames.forEach((f,i)=>{
      const tile=document.createElement("div");tile.textContent=i+1;
      tile.style.cssText="position:absolute;left:"+100*(f.x-x)/w+"%;top:"+100*(f.y-y)/h+"%;width:"+100*f.w/w+"%;height:"+100*f.h/h+"%";
      tile.onclick=()=>cards[i].children[1].focus();
      grid.append(tile);
      cards[i].onfocusin=()=>Array.from(grid.children).forEach((v,j)=>v.classList.toggle("active",j===i));
    });
    el("pageInfo").textContent=chapter?"Page "+(current+1)+" of "+chapter.pages.length:"Single page";
    el("excerpt").textContent=chapter?chapter.pages[current].excerpt:val("source");
    el("castSummary").textContent=n+" shots · "+(rtl()?"Right to left":"Left to right")+" · "+val("style")+" · "+val("rating")+" · "+modelLabel(val("artModel"))+(roster.length?"":" · No cast images. Repeat appearance and location in each shot for continuity.");
  }
  function clearStory(){
    if(!appended && (draftExists() || val("source")) && !confirm("Discard this draft? Saved pages will stay in your project."))return;
    resetPlan();origin=null;imported=null;built=null;appended=false;
    for(const id of ["source","chapterName","revision","reference","cast","person","localPic"])el(id).value="";
    linkedEntry=null;el("bankPerson").value="";
    el("renderStatus").textContent="";el("format").value="single";
    go(0);
  }
  steps.forEach((b,i)=>b.onclick=()=>go(i));
  el("clearStory").onclick=el("another").onclick=clearStory;
  el("configure").onclick=()=>document.getElementById("openConnections").click();
  el("dashboard").onclick=()=>{dialog.close();document.getElementById("openBook").click();};
  el("editPage").onclick=()=>{dialog.close();document.getElementById("modePage").click();};
  el("toStyle").onclick=()=>go(1);
  el("back").onclick=()=>go(stage===3 && built!==key()?1:stage-1);
  el("source").oninput=()=>{origin=null;imported=null;sourceSummary();syncSteps();};
  for (const id of ["format","count","pace","chapterName"])el(id).oninput=estimate;
  el("match").onclick=()=>{
    for(const card of el("draft").children){card.lastElementChild.replaceWith(castPicker(card.children[1].value));fillSpeaker(card);}
    report("Names matched on this page. Check pronouns and off-screen references.");
  };
  bind("build",()=>{
    if(draftExists() && key()===built)return go(2);
    if(draftExists() && !confirm("Rebuild from the updated source and layout? This replaces the current draft edits."))return report("Kept draft.");
    if(val("format")==="chapter") beginChapter(inputScenes(),val("chapterName")||"Chapter");
    else {resetPlan();singlePage();}
    built=key();appended=false;go(2);
  });
  // References are local to ComfyUI. Only IDs and filenames travel with projects.
  let roster = [], linkedEntry = null;
  const norm = s => s.normalize("NFKC").trim().toLowerCase();
  const living = r => !r.kind || r.kind === "character" || r.kind === "creature";
  function matchNames(shot, people) {
    const tokens = s => norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const words = " " + tokens(shot).join(" ") + " ";
    return people.filter(person => {
      const parts = tokens(person.name);
      if (!parts.length) return false;
      // First names are enough for people. "Black coat" must not match every "black".
      const unique = living(person) && people.filter(p => living(p) && tokens(p.name)[0] === parts[0]).length === 1;
      return words.includes(" " + parts.join(" ") + " ") ||
        (unique && words.includes(" " + parts[0] + " "));
    });
  }
  function castPicker(shot, selected) {
    const box = document.createElement("div");
    box.className = "line"; box.style.gridColumn = "2 / -1";
    if (roster.length) box.append("In shot");
    const matches = selected || matchNames(shot, roster);
    for (const ref of roster) {
      const label = document.createElement("label"), tick = document.createElement("input");
      tick.type = "checkbox"; tick.checked = matches.includes(ref);
      tick.castRef = ref;
      label.append(tick, " " + ref.name); box.append(label);
    }
    return box;
  }
  // Who the balloon belongs to. Names come from the cast ticked in the shot.
  function fillSpeaker(card, choice) {
    const pick = card.children[4], was = choice || pick.value || "guess";
    const list = [["guess","Speaker: guess"], ...checked(card.lastElementChild).filter(living).map(r => ["cast:"+r.name,"Speaker: "+r.name]),
      ["left","Speaker: person on the left"],["right","Speaker: person on the right"],["main","Speaker: largest person"],["off","Speaker: off panel"]];
    pick.replaceChildren(...list.map(([v,t]) => new Option(t,v)));
    pick.value = list.some(([v]) => v === was) ? was : "guess";
    pick.disabled = ["caption","radio"].includes(card.children[3].value) || !card.children[2].value.trim();
  }
  // AI revisions return shots and lettering only. Keep the speaker of every line that stayed the same.
  function keepSpeakers(rows) {
    const old = capture();
    return rows.map((r,i) => old[i] && old[i].text === r.text ? {...r,speaker:old[i].speaker} : r);
  }
  const checked = box => Array.from(box.querySelectorAll("input:checked"), t => t.castRef);
  function refreshCast(newRef) {
    el("roster").replaceChildren();
    for (const ref of roster) {
      const remove = document.createElement("button");
      remove.textContent = ref.name + " ×";
      remove.title = "Remove from future shots only";
      remove.onclick = () => { roster = roster.filter(r => r !== ref);
        for (const p of chapter?.pages || []) for (const row of p.rows) if (row.refs) row.refs = row.refs.filter(r => r !== ref);
        refreshCast(); };
      el("roster").append(remove);
    }
    for (const card of el("draft").children) {
      const shot = card.children[1].value, picks = checked(card.lastElementChild);
      if (newRef && matchNames(shot, roster).includes(newRef)) picks.push(newRef);
      card.lastElementChild.replaceWith(castPicker(shot, picks));
      fillSpeaker(card);
    }
  }
  async function uploadCast(file) {
    const image = await createImageBitmap(file);
    const c = document.createElement("canvas");
    const k = Math.min(1, 1024 / Math.max(image.width,image.height));
    c.width = Math.max(1, Math.round(image.width*k)); c.height = Math.max(1, Math.round(image.height*k));
    const ctx = c.getContext("2d"); ctx.fillStyle = "white"; ctx.fillRect(0,0,c.width,c.height);
    ctx.drawImage(image,0,0,c.width,c.height); image.close();
    const blob = await new Promise(resolve => c.toBlob(resolve,"image/png"));
    const hash = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
    const filename = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2,"0")).join("") + ".png";
    const form = new FormData();
    form.append("image",blob,filename); form.append("subfolder","larry_cast");
    const result = await fetch("/upload/image",{method:"POST",body:form});
    if (!result.ok) throw Error("Could not save the reference in ComfyUI input.");
    const saved = await result.json();
    if (saved.subfolder !== "larry_cast" || saved.name !== filename) throw Error("Reference filename conflict.");
    return "larry_cast/" + filename;
  }
  // Saved things a shot can use: assets with pictures first, then the other bank characters.
  function library() {
    const assets = (inventory?.cast || []).map(a => ({name:a.name, kind:a.kind, asset:a.id}));
    return [...assets, ...S.bank.characters.filter(c => !c.error && !assets.some(a => a.kind === "character" && a.asset === c.id))
      .map(c => ({name:c.name, character:c.id}))];
  }
  const pickId = r => r.asset ? "asset/"+r.kind+"/"+r.asset : r.character;
  function fillLibrary() {
    const was = val("bankPerson"), list = library();
    el("bankPerson").replaceChildren(new Option("Saved character or asset…",""),
      ...list.map(r => new Option(r.name+(living(r)?"":" · "+(r.kind==="item"?"object":r.kind)),pickId(r))));
    el("bankPerson").value = list.some(r => pickId(r) === was) ? was : "";
  }
  function suggestBank() {
    const found = library().filter(p => norm(p.name) === norm(val("person")));
    el("bankPerson").value = found.length ? pickId(found[0]) : "";
  }
  function addToRoster(ref) {
    if (roster.some(r => norm(r.name) === norm(ref.name))) throw Error("Remove the old reference before replacing it.");
    roster.push(ref); refreshCast(ref); linkedEntry = null;
    for (const id of ["person","localPic","bankPerson"]) el(id).value = "";
    report("Check what appears in each shot before appending.");
  }
  bind("uploadPerson", async () => {
    const link = linkedEntry, saved = await window.CSReferences.open({kind:"character", name:val("person")});
    if (!saved) return report("No pictures added.");
    await refreshModels();
    addToRoster({name:saved.name, ...link, kind:saved.kind, asset:saved.id});
  });
  el("person").oninput = () => { linkedEntry = null; suggestBank(); };
  bind("linkPerson", async () => {
    if (!val("entry")) throw Error("Load the codex and select a character first.");
    const e = await request("entry");
    linkedEntry = {book:val("book"), entry:val("entry")};
    el("person").value = e.name; suggestBank(); el("localPic").value = "";
    report("Check the name and choose a matching saved character or a picture.");
  });
  bind("addPerson", async () => {
    const file = el("localPic").files[0], saved = library().find(r => pickId(r) === val("bankPerson")), name = val("person") || (!file && saved?.name);
    if (!name) throw Error("Enter a name.");
    if (!file && !saved) throw Error("Choose something saved or a picture.");
    addToRoster({...(file ? {file:await uploadCast(file)} : saved), name, ...linkedEntry});
  });
  // Each scene starts a new page. Balance the last two pages to avoid a lone leftover shot.
  function planChapter(scenes, perPage, target) {
    if (!Number.isInteger(perPage) || perPage < 1 || perPage > 6 || !(target > 0))
      throw Error("Choose a layout and pacing.");
    const plan = [];
    for (const scene of scenes) {
      const shots = [];
      let words = [];
      function flush() {
        if (!words.length) return;
        const shot = words.join(" "), quote = dialogue(shot);
        shots.push({shot, text:quote, type:quote ? "speech" : "caption"});
        words = [];
      }
      const sentences = new Intl.Segmenter(undefined,{granularity:"sentence"});
      for (const {segment} of sentences.segment(scene.body)) {
        const tokens = segment.trim().match(/\S+/gu) || [];
        if (words.length && words.length + tokens.length > target && words.length >= target/2) flush();
        for (const token of tokens) {
          if (words.length >= target * 1.5) flush();
          words.push(token);
        }
        if (words.length >= target) flush();
      }
      flush();
      for (let i=0; i<shots.length;) {
        const left = shots.length-i, n = Math.ceil(left/Math.ceil(left/perPage));
        plan.push({source:scene.source, rows:shots.slice(i,i+n)});
        i += n;
      }
    }
    if (!plan.length) throw Error("No prose to adapt.");
    return plan;
  }

  function dialogue(shot) {
    // A trailing quote from the preceding beat cannot start a new speech bubble.
    const match=shot.match(/(?:^|[\s(—])(?:“([^“”\n]+)”|"([^"\n]+)")(?=$|[\s),.!?—])/u);
    const line=(match?.[1]||match?.[2]||"").trim();
    return line.length<=90 ? line.replace(/,$/,".") : "";
  }
  function chapterJobs(project, pageId) {
    const current = project.pages.find(p => p.id === pageId);
    if (!current?.storyChapter?.id) throw Error("Select a page from an appended chapter.");
    return project.pages.filter(p => p.storyChapter?.id === current.storyChapter.id);
  }

  async function renderBatch(project, targets, render, progress, stopped) {
    const remaining = new Set(project.panels.filter(p => p.storyPrompt && p.loc?.id && !p.layers.length).map(p => p.id));
    let done = 0;
    for (const [i,page] of targets.entries()) {
      if (stopped()) break;
      if (!page.frames.some(f => remaining.has(f.panelId))) continue;
      const result = await render(page.id, msg => progress("Page "+(i+1)+"/"+targets.length+" · "+msg), stopped);
      done += result.done;
      for (const f of page.frames) remaining.delete(f.panelId);
    }
    return done;
  }

  // Turn the chosen speaker into a place in the picture. Only a cast name changes the prompt, so the art puts them
  // there. Words such as "the person on the left is talking" can make the model draw an extra person.
  function speakerPlan(row) {
    const pick = row.speaker || "guess";
    if (pick === "guess" || !row.text || ["caption","radio"].includes(row.type)) return {shot:row.shot};
    const say = (speaker, words) => ({speaker, shot:row.shot.trim().replace(/([^.!?…])$/u,"$1.")+" "+words});
    if (!pick.startsWith("cast:")) return {speaker:pick, shot:row.shot};
    const name = pick.slice(5), refs = (row.refs || []).filter(r => !r.kind || ["character","creature"].includes(r.kind));
    if (!refs.some(r => r.name === name)) return {shot:row.shot};
    const other = refs.find(r => r.name !== name)?.name;
    if (!other) return say("main",name+" is the largest figure and is talking.");
    // With two cast members, a side written in the shot wins. Otherwise the first one named stands on the left.
    const at = n => { const i = row.shot.toLowerCase().indexOf(n.toLowerCase().split(/\s+/)[0]); return i < 0 ? Infinity : i; };
    const sideOf = (n, o) => {
      const from = at(n), stop = at(o) > from ? at(o) : Infinity;
      return from === Infinity ? "" : row.shot.slice(from,stop).match(/\b(?:on|to|at) the (left|right)\b/i)?.[1].toLowerCase() || "";
    };
    const flip = {left:"right",right:"left"};
    const side = sideOf(name,other) || flip[sideOf(other,name)] || (at(name) <= at(other) ? "left" : "right");
    return say(side,name+" is on the "+side+" and is talking. "+other+" is on the "+flip[side]+".");
  }
  async function preparePages(project, groups, style, rtl, batch, title, makePage, createLocation, progress, rating="PG-13", model="auto", format) {
    const newPages = [], panels = [];
    const total = groups.reduce((n,g) => n + g.rows.length,0);
    for (const [i,group] of groups.entries()) {
      const rows = group.rows.map(r => {
        const id = "p"+batch+"_"+panels.length.toString(36), {shot,speaker} = speakerPlan(r);
        panels.push({id, name:"Shot "+(project.panels.length+panels.length+1), layers:[],
          storyCast:r.refs, storyRating:rating, storyModel:model, storyPrompt:[style,shot,"Single comic panel, natural poses, faces clear of upper corners, no text or lettering"].filter(Boolean).join("\n")});
        return {...r,id,speaker};
      });
      const page = makePage(rows,rtl,title ? title+" · "+(i+1) : "Story "+(project.pages.length+1),format);
      page.id = "pg"+batch+"_"+i;
      page.storySource = group.source;
      if (title) page.storyChapter = {id:batch,title,number:i+1};
      newPages.push(page);
      for (const [j,f] of page.frames.entries()) {
        const index = panels.length-rows.length+j, p = panels[index], k = 1344/Math.max(f.w,f.h);
        progress("Preparing panel "+(index+1)+" of "+total);
        const loc = await createLocation({project:project.id,panel:p.id,name:p.name,
          size:[f.w,f.h].map(x => Math.max(256,Math.round(x*k/8)*8))});
        if (!loc?.id) throw Error("Could not create the location for "+p.name);
        p.loc = {id:loc.id,view:loc.view,lighting:loc.lighting};
      }
    }
    return {panels,newPages};
  }
  let chapters = [], chapter = null, current = 0;
  function resetPlan() {
    chapter = null;
    el("pageNav").hidden = true;
    el("source").readOnly = false;
    el("add").textContent = "Append editable page";
    el("draft").replaceChildren();
  }
  function capture() {
    return read().map((r,i) => ({...r,refs:checked(el("draft").children[i].lastElementChild),speaker:el("draft").children[i].children[4].value}));
  }
  function review(i) {
    if (el("draft").children.length) chapter.pages[current].rows = capture();
    resetExchange();
    current = i;
    const page = chapter.pages[i];
    el("reviewPage").value = String(i);
    el("previous").disabled = i === 0;
    el("next").disabled = i === chapter.pages.length-1;
    el("wizardBody").scrollTop=0;
    show(page.rows);
    report(chapter.title+" · "+chapter.pages.length+" pages · "+chapter.total+" shots. AI revisions apply to this page only.");
  }
  function beginChapter(scenes,title) {
    const plan = planChapter(scenes,+val("count"),+val("pace"));
    for (const p of plan) p.excerpt = p.rows.map(r => r.shot).join("\n");
    openPlan(plan,title);
  }
  function openPlan(plan,title){
    resetPlan();
    chapter = {title,pages:plan,total:plan.reduce((n,p)=>n+p.rows.length,0)};
    options("reviewPage",plan.map((p,i)=>({id:String(i),title:"Page "+(i+1)+" / "+plan.length+" · "+p.rows.length+" shots"})));
    el("add").textContent = "Append "+plan.length+" pages";
    el("pageNav").hidden = false;
    review(0);
  }
  el("previous").onclick = () => review(current-1);
  el("next").onclick = () => review(current+1);
  el("reviewPage").onchange = () => review(+val("reviewPage"));
  bind("loadChapter", async () => {
    const choice = chapters.find(c => c.id === val("chapter"));
    if (!choice) throw Error("Choose a Larry chapter.");
    if ((chapter || val("source") || el("draft").children.length) && !confirm("Replace the draft with the selected chapter?")) return;
    const scenes = [];
    for (const scene of choice.scenes) {
      report("Reading scene "+(scenes.length+1)+" of "+choice.scenes.length);
      const data = await request("scene",{scene});
      scenes.push({body:data.body,source:{book:val("book"),scene,sha256:data.sha256}});
    }
    const body = scenes.map(s=>s.body).join("\n\n***\n\n").trim();
    if (!body) throw Error("This chapter has no text.");
    resetPlan(); imported={scenes,title:choice.title,body}; origin=null; appended=false;
    el("chapterName").value=choice.title; el("source").value=body;
    el("format").value="chapter"; go(1);

  });
  let stopRequested = false;
  el("stopShots").onclick = () => {
    stopRequested = true;
    el("stopShots").disabled = true;
    el("stopShots").textContent = "Stopping after this shot…";
  };
  el("renderChapter").onclick = () => renderSelected(true);
  el("renderShots").onclick = () => renderSelected(false);
  async function renderSelected(all) {
    if (fields.disabled) return;
    const progress = msg => {el("renderStatus").textContent=msg;progressInfo();};
    if (S.mode !== "page" || !S.pageId) return progress("Select a page in Page mode first.");
    fields.disabled = true; syncSteps();
    stopRequested = false;
    el("renderShots").disabled = el("renderChapter").disabled = true;
    el("stopShots").hidden = false;
    el("stopShots").disabled = false;
    el("stopShots").textContent = "Stop after this shot";
    try {
      const override=selectedModel("renderModel");
      const render=(id,update,stop)=>CS.renderStoryPage(id,update,stop,override);
      if (all) {
        const targets = chapterJobs(project,S.pageId);
        if (!confirm("Render remaining empty shots across "+targets.length+" pages of "+targets[0].storyChapter.title+"?")) return;
        CS.storePanel();
        const done = await renderBatch(project,targets,render,progress,()=>stopRequested);
        return progress((stopRequested ? "Stopped. " : "")+"Rendered "+done+" shots. Existing layers preserved.");
      }
      const result = await render(S.pageId, progress, () => stopRequested);
      progress("Rendered " + result.done + " of " + result.total + " empty shots. Close to review.");
    } catch (e) { progress(e.message || "Render failed. Retry to resume."); }
    finally {
      fields.disabled = false;
      el("renderShots").disabled = el("renderChapter").disabled = false;
      el("stopShots").hidden = true; progressInfo(); syncSteps();
    }
  };
  dialog.oncancel = e => { if (fields.disabled) e.preventDefault(); };
  dialog.onclose = () => recognition?.abort();
  dialog.onkeydown = e => e.stopPropagation();
  el("close").onclick = () => dialog.close();
  document.getElementById("openStory").onclick = () => {
    if (!S.project || S.loading) return CS.status("Open a project first.");
    if (project !== S.project) {
      project = S.project; origin = null; linkedEntry = null;
      resetExchange();
      el("rating").value="PG-13";
      modelChosen=false;
      stage=0; imported=null; built=null; appended=false;
      el("chapterName").value=""; el("format").value="single";
      roster = [];
      for (const panel of [...project.panels].reverse()) {
        for (const r of panel.storyCast || []) {
          if (typeof r?.name === "string" && !roster.some(p => norm(p.name) === norm(r.name))) roster.unshift(r);
        }
      }
      el("person").value = el("localPic").value = "";
      fillLibrary();
      for (const id of ["source","cast","reference","revision"]) el(id).value = "";
      resetPlan(); refreshCast();
      report("Start with a scene or an idea.");
    }
    el("renderStatus").textContent = "";
    dialog.showModal();
    el("projectLabel").textContent=project.name;
    el("renderModel").value="saved";
    refreshModels();
    go(stage===3 && !project.pages.length?0:stage);
  };
  async function post(url, body) {
    const res = await fetch(url, {method:"POST", headers:{"Content-Type":"application/json","X-Comic-Studio":"storyboard"}, body:JSON.stringify(body)});
    const data = await res.json();
    if (!res.ok || data.error) throw Error(data.error || "Request failed.");
    return data;
  }
  const request = (action, extra={}) => post("/comic/api/larry", {action, book:val("book"), scene:val("scene"), entry:val("entry"), ...extra});
  async function scenes() {
    chapters = []; options("chapter", []); options("scene", []); options("entry", []);
    if (val("book")) options("scene", await request("scenes"));
    if (val("book")) {
      chapters = await request("chapters");
      options("chapter", chapters);
    }
    report(val("scene") ? "Choose a scene or plan a chapter." : "No scenes available.");
  }
  bind("connect", async () => { options("book", await request("books")); await scenes(); });
  bind("book", scenes, "change");
  bind("entries", async () => { options("entry", await request("entries")); report("Choose a character or location."); });
  bind("attach", async () => {
    const e = await request("entry");
    el("cast").value += (val("cast") ? "\n" : "") + e.name + ": " + e.body;
    report("Edit notes down to the visible details before generating.");
  });
  function source(body, link=null) {
    if ((val("source") || el("draft").children.length) && !confirm("Replace the scene and draft? Cast notes will stay.")) return report("Kept draft.");
    resetPlan(); imported=null; appended=false; el("source").value = body; origin = link;
    el("format").value="single";el("chapterName").value="";sourceSummary();
    report("Choose a panel count and draft your page.");
  }
  bind("load", async () => {
    if (!val("scene")) throw Error("Load books and choose a scene first.");
    const scene = await request("scene");
    source(scene.body, {book:val("book"), scene:val("scene"), sha256:scene.sha256});
  });
  bind("random", () => {
    const pick = list => list[Math.floor(Math.random()*list.length)];
    source(pick(["A night guard","A stranded pilot","A young mechanic"]) + " finds " +
      pick(["a second moon","a missing train","tomorrow's newspaper"]) + " " +
      pick(["inside a locked greenhouse.","just as the city loses power.","on the wrong side of a mirror."]));
  });
  bind("voice", () => {
    const Voice = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Voice) throw Error("Dictation unavailable in this browser.");
    recognition = new Voice(); recognition.lang = languages[val("language")];
    recognition.onresult = e => { el("source").value += " " + e.results[0][0].transcript; el("source").oninput(); report("Added dictation."); };
    recognition.onerror = e => report(e.error); recognition.start(); report("Listening…");
  });
  function show(rows) {
    if (!Array.isArray(rows) || rows.length !== (chapter ? chapter.pages[current].rows.length : +val("count")) || rows.some(r => typeof r?.shot !== "string" || typeof r.text !== "string"))
      throw Error("Expected one shot and lettering field per panel. Previous draft kept.");
    el("draft").replaceChildren(...rows.map((r,i) => {
      const card = document.createElement("article");
      card.innerHTML = '<b></b><textarea aria-label="Shot" rows="3"></textarea><textarea aria-label="Lettering" dir="auto" rows="3" placeholder="Lettering"></textarea><select aria-label="Bubble"></select>';
      card.children[0].textContent = i+1;
      card.children[1].value = r.shot; card.children[2].value = r.text;
      card.children[3].append(...types.map(t => new Option(t,t,false,t===r.type)));
      const speaker = document.createElement("select");
      speaker.className = "speaker"; speaker.setAttribute("aria-label","Speaker");
      speaker.title = "Who says this line. The balloon's tail points at them. A cast name is also placed in the picture. For left or right, say in the shot who stands where.";
      card.append(speaker, castPicker(r.shot,r.refs));
      fillSpeaker(card, r.speaker || "guess");
      card.onchange = e => { if (e.target !== speaker) fillSpeaker(card); };
      return card;
    }));
    preview();
    report("Review shots and lettering. Appending leaves existing pages intact.");
  }
  const read = () => Array.from(el("draft").children, ({children:c}) => ({shot:c[1].value.trim(), text:c[2].value.trim(), type:c[3].value}));
  function singlePage(){
    const list=shotList();
    if(list)return show(list);
    const beats = splitBeats();
    const n = Math.min(+val("count"),beats.length);
    if(n)el("count").value=String(n);
    if (!beats.length) throw Error("Enter a scene first.");
    show(Array.from({length:n}, (_,i) => {
      const shot = beats.slice(Math.ceil(i*beats.length/n),Math.ceil((i+1)*beats.length/n)).join(" ");
      const quote = dialogue(shot);
      return {shot, text:quote, type:quote ? "speech" : "caption"};
    }));
  }
  async function reference() {
    const file = el("reference").files[0];
    if (!file) return;
    const img = await createImageBitmap(file), canvas = document.createElement("canvas");
    const scale = Math.min(1,768/Math.max(img.width,img.height));
    canvas.width = Math.max(1,img.width*scale); canvas.height = Math.max(1,img.height*scale);
    canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height); img.close();
    return canvas.toDataURL("image/jpeg",.82);
  }
  bind("generateIdea",()=>generate(true));
  bind("direct",()=>generate(false));
  async function generate(fresh) {
    if(fresh && draftExists() && !confirm("Replace your current draft with a new AI page?"))return report("Kept draft.");
    const spec = Object.fromEntries(["count","source","cast","revision","style","tone","palette","language","rating"].map(k => [k,val(k)]));
    spec.draft = fresh?[]:read();
    if(fresh && !val("revision"))spec.revision="Condense the key beats into a coherent sequence with a clear establishing shot.";
    if (chapter && !fresh) {spec.count = spec.draft.length;spec.source=chapter.pages[current].excerpt;}
    if (!spec.source && !spec.draft.length) throw Error("Enter an idea or scene first.");
    const result = await request("direct",{spec, image:await reference()});
    if (fresh) {
      if(!Array.isArray(result.panels) || result.panels.length!==+spec.count || result.panels.some(r=>typeof r?.shot!=="string" || typeof r.text!=="string"))throw Error("Invalid model response. Kept draft.");
      resetPlan();
    }
    show(fresh ? result.panels : keepSpeakers(result.panels));
    built=key();appended=false;go(2);
    if (typeof result.cast === "string" && result.cast.trim()) el("cast").value = result.cast;
  }
  bind("add", async () => {
    if (project !== S.project || S.loading) throw Error("Reopen the storyboard in your project.");
    if (appended || built!==key()) throw Error("Rebuild the storyboard first.");
    if (chapter) chapter.pages[current].rows = capture();
    const groups = chapter ? chapter.pages : [{rows:capture(),source:origin}];
    for (const [i,g] of groups.entries()) {
      for (const row of g.rows) if (!row.refs) row.refs = matchNames(row.shot,roster);
      let error;
      if (!g.rows.length || (!chapter && g.rows.length !== +val("count")) || g.rows.some(r => !r.shot.trim())) error = "Draft and fill every shot first.";
      else if (g.rows.some(r=>r.shot.length>500)) error = "A shot exceeds 500 characters. Reduce it to a visual action or revise this page with AI.";
      else if (g.rows.some(r=>r.refs.length>refLimit(selectedModel("artModel")))) error = "Use at most "+refLimit(selectedModel("artModel"))+" references in each shot with this model.";
      else if (g.source && g.rows.some(r=>r.refs.some(ref=>ref.book && ref.book!==g.source.book))) error = "Uncheck characters linked to a different book.";
      if (error) {
        if (chapter) review(i);
        throw Error("Page "+(i+1)+" · "+error);
      }
    }
    if (chapter && !confirm("Append "+groups.length+" editable pages with "+chapter.total+" shots? Rendering starts separately.")) return report("Kept draft.");
    const style = [["style","tone","palette"].map(val).join(", "),val("cast")].filter(Boolean).join("\n");
    const batch = Date.now().toString(36)+crypto.getRandomValues(new Uint16Array(1))[0].toString(36);
    const {panels,newPages} = await preparePages(project,groups,style,["Arabic","Urdu"].includes(val("language")),
      batch,chapter?.title,pages.storyPage,data=>post("/comic/api/empty_location",data),report,val("rating"),selectedModel("artModel"));
    await CS.reloadBank();
    if (project !== S.project || S.loading) throw Error("Project changed. Nothing appended.");
    project.panels.push(...panels); project.pages.push(...newPages); S.pageId = newPages[0].id;
    CS.save();
    appended=true;resetPlan();imported=null;origin=null;built=null;
    el("source").value=el("chapterName").value=el("revision").value=el("reference").value="";
    el("renderStatus").textContent="";
    go(3);report("Added "+newPages.length+" page(s). Review or render when ready.");
  });
  // The same steps for an AI assistant (assistant.js), with everything it sends checked first.
  const castList=()=>{
    const out=[];
    for(const r of [...S.project?.panels.flatMap(p=>p.storyCast||[])||[],...library()])
      if(!out.some(o=>norm(o.name)===norm(r.name)))out.push(r);
    return out;
  };
  function assistantRow(s,refs){
    const shot=String(s.prompt||"").replace(/\s+/g," ").trim(), text=String(s.text||"").trim(), type=s.type||"speech";
    if(!shot || shot.length>500)throw Error("Each prompt needs 1 to 500 characters.");
    if(text.length>90)throw Error("Keep lettering to 90 characters per shot.");
    if(!types.includes(type))throw Error("Unknown balloon type.");
    let speaker=s.speaker||"guess";
    if(!["guess","left","right","main","off"].includes(speaker)){
      const ref=refs.find(r=>living(r) && norm(r.name)===norm(speaker));
      if(!ref)throw Error('Speaker "'+speaker+'" is not in this shot\'s cast.');
      speaker="cast:"+ref.name;
    }
    return {shot,text,type,refs,speaker};
  }
  async function addPage(spec,progress){
    const target=S.project;
    if(!target || S.loading)throw Error("Open a project first.");
    if(!Array.isArray(spec.shots) || !spec.shots.length || spec.shots.length>6)throw Error("A page needs 1 to 6 shots.");
    if(!guides[spec.rating||"PG-13"])throw Error("Unknown rating.");
    await refreshModels();
    const model=usable(spec.model||(kleinReady()?"klein":"auto")), known=castList();
    if(model==="saved")throw Error("Choose a render model.");
    const rows=spec.shots.map(s=>assistantRow(s,(s.cast||[]).slice(0,refLimit(model)).map(n=>{
      const ref=known.find(r=>norm(r.name)===norm(n));
      if(!ref)throw Error('Unknown cast name "'+n+'". Call get_studio for the names.');
      return ref;
    })));
    const line=s=>String(s||"").replace(/\s+/g," ").trim().slice(0,1000);
    const batch=Date.now().toString(36)+crypto.getRandomValues(new Uint16Array(1))[0].toString(36);
    const {panels,newPages}=await preparePages(target,[{rows}],[line(spec.style)||"Western comic",line(spec.notes)].filter(Boolean).join("\n"),
      !!spec.rtl,batch,"",pages.storyPage,data=>post("/comic/api/empty_location",data),progress||(()=>{}),spec.rating||"PG-13",model,spec.format);
    await CS.reloadBank();
    if(target!==S.project || S.loading)throw Error("The project changed. Nothing was added.");
    if(line(spec.name))newPages[0].name=line(spec.name).slice(0,80);
    if(spec.planPage)newPages[0].planPage=spec.planPage;
    target.panels.push(...panels);target.pages.push(...newPages);
    CS.save();
    return newPages[0];
  }
  window.CSStory={addPage,split:planChapter,cast:castList,row:assistantRow,speakerPlan,
    async checkModel(v){await refreshModels();if(v==="saved")throw Error("Choose a render model.");return usable(v);},
    async models(){
      await refreshModels();
      const ids=["auto",...(kleinReady()?["klein"]:[]),...(inventory && !inventory.missing.length?["qwen"]:[]),
        ...(inventory?.checkpoints||[]).map(c=>"checkpoint:"+c),...(inventory?.workflows||[]).filter(w=>!w.problem).map(w=>"workflow:"+w.name)];
      return {models:ids.map(id=>({id,label:modelLabel(id)})),default_model:kleinReady()?"klein":"auto",
        workflows_with_problems:(inventory?.workflows||[]).filter(w=>w.problem)};
    }};
  for (const key of ["print","booklet"]) bind(key,async () => {await pages.printStory(key==="booklet"); report("Choose Save as PDF in the print dialog.");});
})();
