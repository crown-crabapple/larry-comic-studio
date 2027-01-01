// Larry Comic Studio • 2026-12-31
(() => {
  "use strict";
  const CS = window.CS, S = CS.S, pages = window.CSPages;
  const dialog = document.createElement("dialog");
  dialog.id = "storyboard";
  dialog.innerHTML = `
    <style>
    #storyboard{color-scheme:dark;background:#1c2027;color:#eef2fa;border:1px solid #495362;border-radius:14px;width:min(860px,92vw);max-height:88vh;padding:22px;overflow:auto;font:14px/1.5 system-ui}
    #storyboard::backdrop{background:#080c14bb}
    #storyboard :is(input,textarea,select,button){font:inherit;color:inherit;background:#292f39;border:1px solid #495362;border-radius:6px;padding:6px 10px;max-width:100%;box-sizing:border-box}
    #storyboard textarea{width:100%;resize:vertical;display:block}
    #storyboard button{cursor:pointer} #storyboard button:hover{border-color:#73c7ff}
    #storyboard button.primary{background:#176996;color:white}
    #storyboard fieldset{border:0;min-width:0;padding:0;margin:0}
    #storyboard .line{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:10px 0}
    #storyboard .line>*{min-width:0} #storyboard .grow{flex:1}
    #storyboard small,#storyboard output{color:#a3d9fe}
    #storyboard article{display:grid;grid-template-columns:25px 2fr 1fr 108px;gap:8px;margin-bottom:8px}
    #storyboard summary{cursor:pointer;color:#aadcfb}
    #storyboard [hidden]{display:none!important}
    </style>
    <div class="line"><button id="renderShots" class="primary">Render empty shots on page</button>
    <button id="renderChapter">Render chapter</button>
    <button id="stopShots" hidden>Stop after this shot</button><output id="renderStatus" role="status"></output></div>
    <fieldset>
    <div class="line"><strong class="grow" style="font-size:20px">Story to page</strong>
      <button id="print">Print / PDF</button><button id="booklet">Two panels per sheet</button><button id="close">Close</button></div>
    <details><summary>Import from Larry / StoryForge</summary>
    <div class="line"><button id="connect">Load books</button><select class="grow" aria-label="Book" id="book"></select>
    <select class="grow" aria-label="Scene" id="scene"></select><button id="load">Use scene</button></div>
    <div class="line"><select class="grow" id="chapter" aria-label="Chapter"></select><button id="loadChapter">Plan Larry chapter</button></div>
    <div class="line"><button id="entries">Load codex</button><select class="grow" id="entry" aria-label="Codex entry"></select><button id="attach">Add to notes</button></div>
    </details>
    <div class="line"><label class="grow" for="source">Scene or idea</label><button id="random">Surprise me</button><button id="voice">Dictate</button></div>
    <textarea id="source" rows="5" placeholder="Write a premise or paste a scene. For manual layout use one paragraph per beat."></textarea>
    <div class="line"><label class="grow" for="cast">Cast and location notes</label><label>AI reference <input type="file" id="reference" accept="image/jpeg,image/png,image/webp"></label></div>
    <details><summary>Local cast references · Qwen</summary>
    <div class="line"><input class="grow" id="person" placeholder="Character name" aria-label="Character name">
    <button id="linkPerson">Use selected codex character</button></div>
    <div class="line"><select id="bankPerson" aria-label="Bank character"></select> or
    <input id="localPic" class="grow" aria-label="Local character reference" type="file" accept="image/png,image/jpeg,image/webp">
    <button id="addPerson">Add character</button></div>
    <small>A picture overrides the bank selection. Local pictures stay in ComfyUI input. Check up to two names per shot for slower, reference-guided rendering. Unchecked shots use the standard model.</small>
    </details><div class="line" id="roster"></div>
    <textarea id="cast" rows="2" placeholder="Recurring features, clothes, setting"></textarea>
    <div class="line"><label>Panels <select id="count"></select></label><select id="style" aria-label="Art style"></select>
    <select id="tone" aria-label="Tone"></select><select id="palette" aria-label="Palette"></select><select id="language" aria-label="Language"></select></div>
    <small>Manual layout stays local. AI sends the scene, notes, reference and draft to your configured model. Dictation may use your browser’s online service.</small>
    <div class="line"><button id="manual">Split locally</button><input class="grow" id="revision" placeholder="Optional direction or revision"><button id="direct">Generate / revise with AI</button></div>
    <div class="line"><input class="grow" id="chapterName" placeholder="Chapter title" aria-label="Chapter title">
    <label>Words per shot <select id="pace"><option>25</option><option selected>50</option><option>90</option></select></label>
    <button id="plan" title="Use *** on its own line to separate scenes">Plan pasted chapter</button></div>
    <div id="pageNav" hidden><div class="line"><button id="previous">Previous</button>
    <select class="grow" id="reviewPage" aria-label="Review page"></select><button id="next">Next</button>
    <button id="exitPlan">Return to text</button></div></div>
    <div id="draft"></div>
    <div class="line"><output class="grow" role="status"></output><button id="add" class="primary">Append editable page</button></div>
    </fieldset>`;
  document.body.append(dialog);
  const el = id => dialog.querySelector("#" + id);
  const val = id => el(id).value.trim();
  const report = msg => dialog.querySelector("fieldset output").textContent = msg;
  const options = (id, items) => el(id).replaceChildren(...items.map(x => new Option(x.title ?? x, x.id ?? x)));
  const languages = {English:"en-US", French:"fr-FR", Spanish:"es-ES", German:"de-DE", Japanese:"ja-JP", Arabic:"ar-SA", Urdu:"ur-PK"};
  const types = ["caption","speech","thought","shout","whisper","radio"];
  options("language", Object.keys(languages));
  options("count", [1,2,3,4,5,6]); el("count").value = 4;
  options("style", ["Manga","Western comic","Anime","Sketch","Watercolor","Graphic novel"]);
  options("tone", ["Dramatic","Playful","Suspenseful","Warm","Noir"]);
  options("palette", ["Monochrome","Vibrant","Muted","Pastel","Warm","Cool"]);
  let project, origin, recognition;
  const fields = dialog.querySelector("fieldset");
  function bind(id, fn, event="click") {
    el(id).addEventListener(event, async () => {
      fields.disabled = true;
      report("Working…");
      try { await fn(); }
      catch (err) { report(err.message); }
      finally { fields.disabled = false; }
    });
  }
  // References are local to ComfyUI. Only IDs and filenames travel with projects.
  let roster = [], linkedEntry = null;
  const norm = s => s.normalize("NFKC").trim().toLowerCase();
  function matchNames(shot, people) {
    const tokens = s => norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const words = " " + tokens(shot).join(" ") + " ";
    return people.filter(person => {
      const parts = tokens(person.name);
      if (!parts.length) return false;
      const unique = people.filter(p => tokens(p.name)[0] === parts[0]).length === 1;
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
  function suggestBank() {
    const found = S.bank.characters.filter(p => !p.error && norm(p.name) === norm(val("person")));
    el("bankPerson").value = found.length === 1 ? found[0].id : "";
  }
  el("person").oninput = () => { linkedEntry = null; suggestBank(); };
  bind("linkPerson", async () => {
    if (!val("entry")) throw Error("Load the codex and select a character first.");
    const e = await request("entry");
    linkedEntry = {book:val("book"), entry:val("entry")};
    el("person").value = e.name; suggestBank(); el("localPic").value = "";
    report("Check the name and choose a matching bank character or local picture.");
  });
  bind("addPerson", async () => {
    const name = val("person"), character = val("bankPerson"), file = el("localPic").files[0];
    if (!name) throw Error("Enter a cast name.");
    if (roster.some(r => norm(r.name) === norm(name))) throw Error("Remove the old reference before replacing it.");
    if (!file && !character) throw Error("Choose a bank character or picture.");
    const ref = {name, ...linkedEntry, ...(file ? {file:await uploadCast(file)} : {character})};
    roster.push(ref); refreshCast(ref); linkedEntry = null;
    for (const id of ["person","localPic","bankPerson"]) el(id).value = "";
    report("Check who appears in each shot before appending.");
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
        const shot = words.join(" "), quote = shot.match(/[“"]([^”"]+)[”"]/);
        shots.push({shot, text:quote?.[1] || "", type:quote ? "speech" : "caption"});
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

  async function preparePages(project, groups, style, rtl, batch, title, makePage, createLocation, progress) {
    const newPages = [], panels = [];
    const total = groups.reduce((n,g) => n + g.rows.length,0);
    for (const [i,group] of groups.entries()) {
      const rows = group.rows.map(r => {
        const id = "p"+batch+"_"+panels.length.toString(36);
        panels.push({id, name:"Shot "+(project.panels.length+panels.length+1), layers:[],
          storyCast:r.refs, storyPrompt:[style,r.shot,"No text or lettering"].filter(Boolean).join("\n")});
        return {...r,id};
      });
      const page = makePage(rows,rtl,title ? title+" · "+(i+1) : "Story "+(project.pages.length+1));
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
    for (const key of ["manual","count","pace","plan","voice"]) el(key).disabled = false;
    el("draft").replaceChildren();
  }
  function capture() {
    return read().map((r,i) => ({...r,refs:checked(el("draft").children[i].lastElementChild)}));
  }
  function review(i) {
    if (el("draft").children.length) chapter.pages[current].rows = capture();
    current = i;
    const page = chapter.pages[i];
    el("reviewPage").value = String(i);
    el("previous").disabled = i === 0;
    el("next").disabled = i === chapter.pages.length-1;
    el("source").value = page.excerpt;
    show(page.rows);
    report(chapter.title+" · "+chapter.pages.length+" pages · "+chapter.total+" shots. AI revisions apply to this page only.");
  }
  function beginChapter(scenes,title) {
    const plan = planChapter(scenes,+val("count"),+val("pace"));
    for (const p of plan) p.excerpt = p.rows.map(r => r.shot).join("\n");
    resetPlan();
    chapter = {title,pages:plan,total:plan.reduce((n,p)=>n+p.rows.length,0)};
    origin = null;
    el("source").readOnly = true;
    for (const key of ["manual","count","pace","plan","voice"]) el(key).disabled = true;
    options("reviewPage",plan.map((p,i)=>({id:String(i),title:"Page "+(i+1)+" / "+plan.length+" · "+p.rows.length+" shots"})));
    el("add").textContent = "Append "+plan.length+" pages";
    el("pageNav").hidden = false;
    review(0);
  }
  el("previous").onclick = () => review(current-1);
  el("next").onclick = () => review(current+1);
  el("reviewPage").onchange = () => review(+val("reviewPage"));
  el("exitPlan").onclick = () => {
    if (!confirm("Discard chapter edits and return to the original text?")) return;
    el("source").value = chapter.original;
    resetPlan(); report("Ready for a new layout.");
  };
  bind("plan", () => {
    if (el("draft").children.length && !confirm("Replace this draft with a chapter plan?")) return;
    const body = val("source");
    beginChapter(body.split(/^\s*\*\*\*\s*$/m).map(body=>({body,source:origin})),val("chapterName") || "Chapter");
    chapter.original = body;
  });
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
    beginChapter(scenes,choice.title);
    chapter.original = scenes.map(s=>s.body).join("\n\n***\n\n");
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
    const progress = msg => el("renderStatus").textContent = msg;
    if (S.mode !== "page" || !S.pageId) return progress("Select a page in Page mode first.");
    fields.disabled = true;
    stopRequested = false;
    el("renderShots").disabled = el("renderChapter").disabled = true;
    el("stopShots").hidden = false;
    el("stopShots").disabled = false;
    el("stopShots").textContent = "Stop after this shot";
    try {
      if (all) {
        const targets = chapterJobs(project,S.pageId);
        if (!confirm("Render remaining empty shots across "+targets.length+" pages of "+targets[0].storyChapter.title+"?")) return;
        CS.storePanel();
        const done = await renderBatch(project,targets,CS.renderStoryPage,progress,()=>stopRequested);
        return progress((stopRequested ? "Stopped. " : "")+"Rendered "+done+" shots. Existing layers preserved.");
      }
      const result = await CS.renderStoryPage(S.pageId, progress, () => stopRequested);
      progress("Rendered " + result.done + " of " + result.total + " empty shots. Close to review.");
    } catch (e) { progress(e.message || "Render failed. Retry to resume."); }
    finally {
      fields.disabled = false;
      el("renderShots").disabled = el("renderChapter").disabled = false;
      el("stopShots").hidden = true;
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
      roster = [];
      for (const panel of [...project.panels].reverse()) {
        for (const r of panel.storyCast || []) {
          if (typeof r?.name === "string" && !roster.some(p => norm(p.name) === norm(r.name))) roster.unshift(r);
        }
      }
      el("person").value = el("localPic").value = "";
      el("bankPerson").replaceChildren(new Option("Bank character…",""),...S.bank.characters.filter(p => !p.error).map(p=>new Option(p.name,p.id)));
      for (const id of ["source","cast","reference","revision"]) el(id).value = "";
      resetPlan(); refreshCast();
      report("Start with a scene or an idea.");
    }
    el("renderStatus").textContent = "";
    dialog.showModal();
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
    resetPlan(); el("source").value = body; origin = link;
    report("Choose a panel count and draft your page.");
  }
  bind("load", async () => {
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
    recognition.onresult = e => { el("source").value += " " + e.results[0][0].transcript; report("Added dictation."); };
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
      card.append(castPicker(r.shot,r.refs));
      return card;
    }));
    report("Review shots and lettering. Appending leaves existing pages intact.");
  }
  const read = () => Array.from(el("draft").children, ({children:c}) => ({shot:c[1].value.trim(), text:c[2].value.trim(), type:c[3].value}));
  bind("manual", () => {
    const beats = val("source").split(/\n+|(?<=[.!?。！？])\s+/u).filter(Boolean), n = +val("count");
    if (!beats.length) throw Error("Enter a scene first.");
    show(Array.from({length:n}, (_,i) => {
      const shot = beats.slice(Math.ceil(i*beats.length/n),Math.ceil((i+1)*beats.length/n)).join(" ");
      const quote = shot.match(/[“"]([^”"]+)[”"]/);
      return {shot, text:quote?.[1] || "", type:quote ? "speech" : "caption"};
    }));
  });
  async function reference() {
    const file = el("reference").files[0];
    if (!file) return;
    const img = await createImageBitmap(file), canvas = document.createElement("canvas");
    const scale = Math.min(1,768/Math.max(img.width,img.height));
    canvas.width = Math.max(1,img.width*scale); canvas.height = Math.max(1,img.height*scale);
    canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height); img.close();
    return canvas.toDataURL("image/jpeg",.82);
  }
  bind("direct", async () => {
    const spec = Object.fromEntries(["count","source","cast","revision","style","tone","palette","language"].map(k => [k,val(k)]));
    spec.draft = read();
    if (chapter) spec.count = spec.draft.length;
    if (!spec.source && !spec.draft.length) throw Error("Enter an idea or scene first.");
    const result = await request("direct",{spec, image:await reference()});
    show(result.panels);
    if (typeof result.cast === "string" && result.cast.trim()) el("cast").value = result.cast;
  });
  bind("add", async () => {
    if (project !== S.project || S.loading) throw Error("Reopen the storyboard in your project.");
    if (chapter) chapter.pages[current].rows = capture();
    const groups = chapter ? chapter.pages : [{rows:capture(),source:origin}];
    for (const [i,g] of groups.entries()) {
      for (const row of g.rows) if (!row.refs) row.refs = matchNames(row.shot,roster);
      let error;
      if (!g.rows.length || (!chapter && g.rows.length !== +val("count")) || g.rows.some(r => !r.shot.trim())) error = "Draft and fill every shot first.";
      else if (g.rows.some(r=>r.refs.length>2)) error = "Use at most two references in each shot.";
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
      batch,chapter?.title,pages.storyPage,data=>post("/comic/api/empty_location",data),report);
    await CS.reloadBank();
    if (project !== S.project || S.loading) throw Error("Project changed. Nothing appended.");
    project.panels.push(...panels); project.pages.push(...newPages); S.pageId = newPages[0].id;
    CS.save(); dialog.close(); pages.setMode("page");
    CS.status("Added "+newPages.length+" page(s). Reopen Story to page to render empty shots.");
  });
  for (const key of ["print","booklet"]) bind(key,async () => {await pages.printStory(key==="booklet"); report("Choose Save as PDF in the print dialog.");});
})();
