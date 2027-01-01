// Larry Comic Studio connection settings, 2027-01-01
(() => {
  "use strict";
  const dialog = document.createElement("dialog");
  dialog.id = "larryConnections";
  dialog.innerHTML = `
    <style>
      #larryConnections{color-scheme:dark;width:min(700px,92vw);max-height:88vh;overflow:auto;background:#171e27;color:#e8eff7;border:1px solid #536578;border-radius:16px;padding:22px;font:14px/1.45 system-ui}
      #larryConnections::backdrop{background:#070b12c9}
      #larryConnections *{box-sizing:border-box}
      #larryConnections .lcTop,#larryConnections .lcActions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      #larryConnections h2{font-size:21px;margin:0 auto 0 0}
      #larryConnections p{margin:7px 0;color:#b0c1d6;font-size:13px}
      #larryConnections button,#larryConnections input{font:inherit;color:inherit;background:#222e3c;border:1px solid #47596c;padding:7px 11px;border-radius:6px}
      #larryConnections button{cursor:pointer}
      #larryConnections button:hover{border-color:#8ad2ff}
      #larryConnections button:disabled{opacity:.5;cursor:default}
      #larryConnections [data-op=save]{background:#145e8b;border-color:#3485b3}
      #larryConnections fieldset{border:1px solid #394b60;border-radius:10px;margin:16px 0 0;padding:12px 16px;min-width:0}
      #larryConnections legend{font-weight:650;padding:0 6px;font-size:16px}
      #larryConnections .lcSource{float:right;color:#9ed7ef;font-size:12px}
      #larryConnections label{display:block;margin:9px 0}
      #larryConnections input:not([type=checkbox]){display:block;width:100%;margin-top:4px}
      #larryConnections output{display:block;margin-top:10px;color:#9fdac4;overflow-wrap:anywhere}
      #larryConnections output.error{color:#ffc495}
      #larryConnections [data-op=reset]{margin-left:auto}
    </style>
    <div class="lcTop"><h2>Connections</h2><button id="lcDone">Close</button></div>
    <p id="lcStorage">Settings stay outside your comic projects.</p>`;
  const labels = {larry:"Larry / StoryForge",ai:"AI writing model"};
  for (const [service,title] of Object.entries(labels)) {
    const box = document.createElement("fieldset");
    box.dataset.service=service;
    const ai=service==="ai";
    box.innerHTML=`
      <legend>${title}</legend><span class="lcSource"></span>
      <p>${ai?"OpenAI-compatible chat completions. Comic artwork still renders in ComfyUI.":"Create a read-only token in Larry under Settings → Plugins. Limit it to the books you want to import."}</p>
      <label>${ai?"Full chat completions URL":"Larry server URL"}<input type="url" name="url" autocomplete="off" spellcheck="false" placeholder="${ai?"http://127.0.0.1:11434/v1/chat/completions":"https://your-storyforge-server"}"></label>
      ${ai?'<label>Model name<input name="model" autocomplete="off" spellcheck="false" placeholder="Exact model identifier"></label>':""}
      <label>${ai?"API key (optional)":"Plugin token"}<input type="password" name="secret" autocomplete="new-password" spellcheck="false"></label>
      ${ai?'<label><input type="checkbox" name="clear"> Use without an API key</label>':""}
      <p>${ai?"Test sends one short prompt, which may incur a charge. No manuscript is sent.":"Test checks book access without loading manuscript text."} Testing does not save changes.</p>
      <div class="lcActions"><button data-op="test">Test connection</button><button data-op="save">Save</button><button data-op="reset">Reset</button></div>
      <output role="status"></output>`;
    dialog.append(box);
  }
  document.body.append(dialog);
  const boxes=Array.from(dialog.querySelectorAll("fieldset"));
  const field=(box,name)=>box.querySelector('[name="'+name+'"]');
  const dirty=new Set();
  let pending=0;
  function load(box, data) {
    box.querySelector(".lcSource").textContent=({environment:"Environment",saved:"Saved on this PC",session:"Current session",unset:"Not configured"})[data.source];
    field(box,"url").value=data.url;
    if (field(box,"model")) field(box,"model").value=data.model;
    field(box,"secret").value="";
    field(box,"secret").disabled=false;
    field(box,"secret").placeholder=data.hasSecret?"Leave blank to keep the current credential":"";
    if (field(box,"clear")) field(box,"clear").checked=false;
    dialog.querySelector("#lcStorage").textContent=data.persistent?
      "Saved for this Windows account. Changes take effect immediately. Reset restores environment defaults.":
      "Session only. Restarting ComfyUI restores environment defaults.";
    dirty.delete(box);
  }
  async function run(box,operation) {
    const service=box.dataset.service;
    const output=box.querySelector("output");
    if(operation==="reset" && !confirm("Remove local settings for "+labels[service]+" and restore environment defaults?"))return;
    const body={action:"settings",operation,service};
    if (operation==="save" || operation==="test") {
      for (const key of ["url","model","secret"]) body[key]=field(box,key)?.value.trim()||"";
      body.clear=!!field(box,"clear")?.checked;
    }
    box.disabled=true;
    pending++;
    output.className="";
    output.textContent=operation==="test"?"Testing…":"Working…";
    try {
      const response=await fetch("/comic/api/larry",{
        method:"POST",headers:{"Content-Type":"application/json","X-Comic-Studio":"storyboard"},
        body:JSON.stringify(body),cache:"no-store"
      });
      const data=await response.json();
      if(!response.ok || data.error)throw Error(data.error||"Request failed.");
      if(operation!=="test")load(box,data);
      output.textContent=data.message || ({save:"Saved. Changes are active.",reset:"Local settings removed.",read:""})[operation];
    } catch (err) {
      output.className="error";
      output.textContent=err.message;
    } finally {
      pending--;
      box.disabled=false;
    }
  }
  for(const box of boxes){
    box.oninput=()=>{
      dirty.add(box);
      box.querySelector("output").textContent="Unsaved changes";
    };
    for(const button of box.querySelectorAll("button")) button.onclick=()=>run(box,button.dataset.op);
    const clear=field(box,"clear");
    if(clear)clear.onchange=()=>{
      field(box,"secret").disabled=clear.checked;
      field(box,"secret").value="";
    };
  }
  function close(){
    if(pending || (dirty.size && !confirm("Discard unsaved connection changes?")))return;
    for(const box of boxes)field(box,"secret").value="";
    dirty.clear();
    dialog.close();
  }
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.oncancel=e=>{e.preventDefault();close();};
  dialog.querySelector("#lcDone").onclick=close;
  document.getElementById("openConnections").onclick=()=>{
    dialog.showModal();
    for(const box of boxes)run(box,"read");
  };
})();
