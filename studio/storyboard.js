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
    </style>
    <div class="line"><button id="renderShots" class="primary">Render empty shots on page</button>
    <button id="stopShots" hidden>Stop after this shot</button><output id="renderStatus" role="status"></output></div>
    <fieldset>
    <div class="line"><strong class="grow" style="font-size:20px">Story to page</strong>
      <button id="print">Print / PDF</button><button id="booklet">Two panels per sheet</button><button id="close">Close</button></div>
    <details><summary>Import from Larry / StoryForge</summary>
    <div class="line"><button id="connect">Load books</button><select class="grow" aria-label="Book" id="book"></select>
    <select class="grow" aria-label="Scene" id="scene"></select><button id="load">Use scene</button></div>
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
      remove.onclick = () => { roster = roster.filter(r => r !== ref); refreshCast(); };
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
  let stopRequested = false;
  el("stopShots").onclick = () => {
    stopRequested = true;
    el("stopShots").disabled = true;
    el("stopShots").textContent = "Stopping after this shot…";
  };
  el("renderShots").onclick = async () => {
    if (fields.disabled) return;
    const progress = msg => el("renderStatus").textContent = msg;
    if (S.mode !== "page" || !S.pageId) return progress("Select a page in Page mode first.");
    fields.disabled = true;
    stopRequested = false;
    el("renderShots").disabled = true;
    el("stopShots").hidden = false;
    el("stopShots").disabled = false;
    el("stopShots").textContent = "Stop after this shot";
    try {
      const result = await CS.renderStoryPage(S.pageId, progress, () => stopRequested);
      progress("Rendered " + result.done + " of " + result.total + " empty shots. Close to review.");
    } catch (e) { progress(e.message || "Render failed. Retry to resume."); }
    finally {
      fields.disabled = false;
      el("renderShots").disabled = false;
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
      el("draft").replaceChildren(); refreshCast();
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
    options("scene", []); options("entry", []);
    if (val("book")) options("scene", await request("scenes"));
    report(val("scene") ? "Choose a scene." : "No scenes available.");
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
    el("source").value = body; origin = link; el("draft").replaceChildren();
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
    if (!Array.isArray(rows) || rows.length !== +val("count") || rows.some(r => typeof r?.shot !== "string" || typeof r.text !== "string"))
      throw Error("Expected one shot and lettering field per panel. Previous draft kept.");
    el("draft").replaceChildren(...rows.map((r,i) => {
      const card = document.createElement("article");
      card.innerHTML = '<b></b><textarea aria-label="Shot" rows="3"></textarea><textarea aria-label="Lettering" dir="auto" rows="3" placeholder="Lettering"></textarea><select aria-label="Bubble"></select>';
      card.children[0].textContent = i+1;
      card.children[1].value = r.shot; card.children[2].value = r.text;
      card.children[3].append(...types.map(t => new Option(t,t,false,t===r.type)));
      card.append(castPicker(r.shot));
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
    if (!spec.source && !spec.draft.length) throw Error("Enter an idea or scene first.");
    const result = await request("direct",{spec, image:await reference()});
    show(result.panels);
    if (typeof result.cast === "string" && result.cast.trim()) el("cast").value = result.cast;
  });
  bind("add", async () => {
    const rows = read(), id = Date.now().toString(36);
    if (!rows.length || rows.length !== +val("count") || rows.some(r => !r.shot)) throw Error("Draft and fill every shot first.");
    if (project !== S.project || S.loading) throw Error("Reopen the storyboard in your project.");
    const refs = Array.from(el("draft").children, card => checked(card.lastElementChild));
    if (refs.some(list => list.length > 2)) throw Error("Use at most two references in each shot.");
    if (origin && refs.flat().some(r => r.book && r.book !== origin.book)) throw Error("Uncheck references linked to a different Larry book.");
    const style = ["style","tone","palette"].map(val).join(", ");
    const panels = rows.map((r,i) => ({id:"p"+id+i, name:"Shot "+(project.panels.length+i+1), layers:[],
      storyCast:refs[i], storyPrompt:[style, val("cast"), r.shot, "No text or lettering"].filter(Boolean).join("\n")}));
    const page = pages.storyPage(rows.map((r,i) => ({...r,id:panels[i].id})), ["Arabic","Urdu"].includes(val("language")), "Story "+(project.pages.length+1));
    page.storySource = origin;
    for (const [i,p] of panels.entries()) {
      report("Preparing panel "+(i+1)+" of "+rows.length);
      const f = page.frames[i], k = 1344/Math.max(f.w,f.h);
      const loc = await post("/comic/api/empty_location",{project:project.id,panel:p.id,name:p.name,size:[f.w,f.h].map(x => Math.max(256,Math.round(x*k/8)*8))});
      p.loc = {id:loc.id,view:loc.view,lighting:loc.lighting};
    }
    await CS.reloadBank();
    if (project !== S.project || S.loading) throw Error("Project changed. Nothing appended.");
    project.panels.push(...panels); project.pages.push(page); S.pageId = page.id;
    CS.save(); dialog.close(); pages.setMode("page");
    CS.status("Page added. Reopen Story to page to render empty shots.");
  });
  for (const key of ["print","booklet"]) bind(key,async () => {await pages.printStory(key==="booklet"); report("Choose Save as PDF in the print dialog.");});
})();
