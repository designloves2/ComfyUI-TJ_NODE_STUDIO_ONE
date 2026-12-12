// ui_left_ideogram46.js — T2I / EDIT left panels
import { C, el, clear, RESOLUTIONS, SAMPLERS, snap32 } from "./core_ideogram46.js";
import { panel, label, button, select, numberField, row, col, loraSelect } from "../klein/ui_common.js";
import { createImageUpload } from "../krea2/ui_image_upload.js";
import { uploadImage, getLoraTriggers } from "./api_ideogram46.js";
import { buildT2IGraph, buildEditGraph } from "./graph_builder_ideogram46.js";
import { mountLayoutSection } from "./ui_layout_ideogram46.js";

const MAX_REFS = 3;
const note = text => el("div", { text, style: { fontSize: "10px", color: C.muted, lineHeight: "1.4" } });
const check = (text, checked, onChange) => {
  const chk = el("input", { type: "checkbox" }); chk.checked = !!checked;
  chk.addEventListener("change", () => onChange(chk.checked));
  return el("label", { style: { display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: C.text, cursor: "pointer" } }, [chk, el("span", { text })]);
};
const samplerPanel = (state, ctx) => panel([label("Sampler"), select(SAMPLERS.map(s => ({ value: s, label: s })), state.sampler, v => { state.sampler = v; ctx.persist(); })]);

export function mountLoraSection(wrapEl, state, ctx) {
  const loraWrap = el("div");
  wrapEl.appendChild(loraWrap);
  if (!state.loras) state.loras = [];

  function rebuildLoras() {
    clear(loraWrap);
    const loras = state.loras;
    const items = loras.map((lora, i) => {
      const nameOpts = ["none", ...(ctx.availableLoras||[]).filter(n=>n!=="none")];
      const twIn = el("input", { type:"text", placeholder:"Trigger word…", style:{
        width:"100%", boxSizing:"border-box", background:C.bg2, color:C.text,
        border:`1px solid ${C.border}`, borderRadius:"4px", padding:"4px 6px",
        fontSize:"11px", fontFamily:"inherit", outline:"none",
      }});
      twIn.value = lora.triggerWord || "";
      twIn.addEventListener("input", ()=>{ lora.triggerWord=twIn.value; ctx.persist(); });
      const loraSel = loraSelect(nameOpts, lora.name||"none", async v => {
        const prev = lora.name;
        lora.name = v; ctx.persist();
        if (v && v !== "none") {
          if (v !== prev) { lora.triggerWord = ""; twIn.value = ""; }
          if (!lora.triggerWord) {
            twIn.placeholder = "Loading…";
            try { const d = await getLoraTriggers(v); if (d.ok && d.triggers?.length) { lora.triggerWord=d.triggers.join(", "); twIn.value=lora.triggerWord; ctx.persist(); } } catch {}
            twIn.placeholder = "Trigger word…";
          }
        } else { lora.triggerWord = ""; twIn.value = ""; }
      });
      const strInp = el("input", { type:"number", step:"0.05", min:"0", max:"2", style:{
        width:"50px", background:C.bg2, color:C.text, border:`1px solid ${C.border}`,
        borderRadius:"4px", padding:"4px", fontSize:"12px", fontFamily:"inherit", outline:"none", boxSizing:"border-box",
      }});
      strInp.value = lora.strength ?? 1;
      strInp.addEventListener("input", ()=>{ { const v=parseFloat(strInp.value); lora.strength=isNaN(v)?1:v; } ctx.persist(); });
      const tog = el("button", { type:"button", text:lora.enabled!==false?"ON":"OFF", style:{
        cursor:"pointer", fontFamily:"inherit", fontSize:"10px", padding:"3px 6px",
        borderRadius:"10px", border:"none", background:lora.enabled!==false?C.lime:"#444", color:"#fff", fontWeight:"700",
      }, onclick:()=>{ lora.enabled=lora.enabled===false; ctx.persist(); rebuildLoras(); }});
      const del = el("button", { type:"button", text:"✕", style:{
        cursor:"pointer", fontFamily:"inherit", fontSize:"11px",
        background:"transparent", color:C.err, border:"none", padding:"2px 4px",
      }, onclick:()=>{ state.loras.splice(i,1); ctx.persist(); rebuildLoras(); }});
      return el("div", { style:{ display:"flex", flexDirection:"column", gap:"3px", padding:"5px", background:C.bg2, borderRadius:"6px", border:`1px solid ${C.border}` } }, [
        row([el("div",{style:{flex:"1"}},[loraSel.el]), strInp, tog, del], "4px"), twIn,
      ]);
    });
    const addBtn = loras.length < 3
      ? button("+ Add LoRA", ()=>{ state.loras.push({name:"none",strength:1,triggerWord:"",enabled:true}); ctx.persist(); rebuildLoras(); })
      : null;
    const panelChildren = [label("LoRA (max 3)"), ...items];
    if (addBtn) panelChildren.push(addBtn);
    loraWrap.appendChild(panel(panelChildren));
  }

  ctx._rerenderLoras = rebuildLoras;
  rebuildLoras();
}

// The step count in use: the Turbo one while Turbo Mode is on, the normal one (12) otherwise
function stepsPanel(state, ctx, turbo, turboKey, turboDefault, plainKey) {
  const key = turbo ? turboKey : plainKey;
  return panel([label(turbo ? "Steps (Turbo)" : "Steps"), numberField(state[key] || (turbo ? turboDefault : 12), v => { state[key] = Math.max(1, Math.min(100, Math.round(v) || 1)); ctx.persist(); }, 1)]);
}

// Resolution / steps / sampler, shared by T2I and LAYOUT
export function mountT2IControls(wrap, state, ctx, onSize = () => {}) {

  const matched = RESOLUTIONS.find(r => r.w === state.width && r.h === state.height);
  const customRow = row([]);
  const wInp = numberField(state.width,  v => { state.width  = snap32(v || 1184); ctx.persist(); onSize(); }, 32);
  const hInp = numberField(state.height, v => { state.height = snap32(v || 1760); ctx.persist(); onSize(); }, 32);
  customRow.append(col([label("W"), wInp]), col([label("H"), hInp]));
  customRow.style.display = matched ? "none" : "flex";
  wrap.appendChild(panel([label("Resolution"), select(RESOLUTIONS.map(r => ({ value: r.label, label: r.label })), matched ? matched.label : "Custom", v => {
    const p = RESOLUTIONS.find(r => r.label === v);
    if (p && p.w) { state.width = p.w; state.height = p.h; wInp.value = p.w; hInp.value = p.h; ctx.persist(); customRow.style.display = "none"; onSize(); }
    else customRow.style.display = "flex";
  }), customRow]));
  wrap.appendChild(stepsPanel(state, ctx, state.turboT2I && state.turboLoraT2I, "turboStepsT2I", 4, "steps"));
  wrap.appendChild(samplerPanel(state, ctx));
}

export function mountT2ILeft(leftEl, state, ctx) {
  const wrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } });
  leftEl.appendChild(wrap);
  const onSize = mountLayoutSection(wrap, state, ctx);   // first, so its button is in view
  mountT2IControls(wrap, state, ctx, onSize);
  mountLoraSection(wrap, state, ctx);
  return { getSourceURL: () => null, async getGraph() { return buildT2IGraph(state); } };
}

export function mountEditLeft(leftEl, state, ctx) {
  const wrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } });
  leftEl.appendChild(wrap);

  const { el: uploadEl, setFilename } = createImageUpload("Source Image", state.editImage || null, async f => {
    const name = await uploadImage(f);
    state.editImage = name; ctx.persist();
    return name;
  }, { maxPixels: 4 * 1024 * 1024 });
  wrap.appendChild(panel([uploadEl, note("Write only the change in the PROMPT box (any language).")]));

  const refsHolder = el("div");
  wrap.appendChild(refsHolder);
  function renderRefs() {
    clear(refsHolder);
    const items = state.editRefs.map((file, i) => {
      const { el: up } = createImageUpload(`Image ${i + 2}`, file || null, async f => {
        const name = await uploadImage(f);
        state.editRefs[i] = name; ctx.persist();
        return name;
      }, { maxPixels: 4 * 1024 * 1024 });
      const del = button("✕", () => { state.editRefs.splice(i, 1); ctx.persist(); renderRefs(); }, "danger");
      return el("div", { style: { display: "flex", gap: "4px", alignItems: "flex-start" } }, [el("div", { style: { flex: "1", minWidth: "0" } }, [up]), del]);
    });
    const kids = [label(`More references (up to ${MAX_REFS}) — "image 2" … in the prompt`), ...items];
    if (state.editRefs.length < MAX_REFS) kids.push(button("+ Add reference", () => { state.editRefs.push(null); ctx.persist(); renderRefs(); }));
    refsHolder.appendChild(panel(kids));
  }
  renderRefs();

  wrap.appendChild(stepsPanel(state, ctx, state.turbo && state.turboLora, "turboSteps", 2, "editSteps"));

  const num = (title, key, max) => col([label(title), numberField(state[key], v => { state[key] = Math.max(0, Math.min(max, v || 0)); ctx.persist(); }, 1)]);
  wrap.appendChild(panel([
    check("Snapback (keep unchanged areas)", state.snapback, v => { state.snapback = v; ctx.persist(); }),
    row([num("Threshold", "snapThreshold", 255), num("Blur", "snapBlur", 100), num("Feather", "snapFeather", 500)]),
    check("Shade match", state.snapShade, v => { state.snapShade = v; ctx.persist(); }),
  ]));
  wrap.appendChild(samplerPanel(state, ctx));
  mountLoraSection(wrap, state, ctx);

  return {
    getSourceURL: () => state.editImage ? `/view?filename=${encodeURIComponent(state.editImage)}&type=input` : null,
    async getGraph() { return buildEditGraph(state); },
    setImage(name) { state.editImage = name; setFilename(name); ctx.persist(); },
  };
}
