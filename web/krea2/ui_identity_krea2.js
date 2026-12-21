// ui_identity_krea2.js — Identity Edit left panel for Krea 2 ONE STUDIO (TJ)
// Instruction-based identity/appearance editing via comfyui-krea2edit
// (Krea2EditModelPatch + Krea2EditGroundedEncode) + the krea2 identity edit LoRA.
// The LoRA itself is configured ONCE in ⚙ Settings → Identity Edit.
import { C, el, SAMPLERS, SCHEDULERS } from "./core_krea2.js";
import { panel, label, slider, numberField, select, row, col } from "../klein/ui_common.js";
import { buildIdentityGraph, buildEditGraph } from "./graph_builder_krea2.js";
import { uploadImage } from "./api_krea2.js";
import { mountLoraSectionKrea2 } from "./ui_t2i_krea2.js";
import { createImageUpload as createImgUpload } from "./ui_image_upload.js";

function snap8(v) { return Math.max(8, Math.round(v / 8) * 8); }

function makeSizeFields(state, ctx, p) {
  const style = { width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text, border: `1px solid ${C.border}`, borderRadius: "6px", padding: "5px 7px", fontSize: "12px", fontFamily: "inherit", outline: "none" };
  const wIn = el("input", { type: "number", step: "8", min: "64", style: { ...style } });
  const hIn = el("input", { type: "number", step: "8", min: "64", style: { ...style } });
  if (state[p+"Width"])  wIn.value = state[p+"Width"];
  if (state[p+"Height"]) hIn.value = state[p+"Height"];
  let aspect = (state[p+"Width"] && state[p+"Height"]) ? state[p+"Width"] / state[p+"Height"] : 1;
  const lockChk = el("input", { type: "checkbox" }); lockChk.checked = state[p+"LockRatio"] ?? true;
  const lockLbl = el("label", { style: { display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: C.muted, cursor: "pointer", whiteSpace: "nowrap" } }, [lockChk, el("span", { text: "🔒 Lock ratio" })]);
  lockChk.addEventListener("change", () => { state[p+"LockRatio"] = lockChk.checked; if (lockChk.checked && state[p+"Width"] && state[p+"Height"]) aspect = state[p+"Width"] / state[p+"Height"]; ctx.persist(); });
  wIn.addEventListener("change", () => { state[p+"Width"] = snap8(+wIn.value || 512); wIn.value = state[p+"Width"]; if (state[p+"LockRatio"] && aspect > 0) { state[p+"Height"] = snap8(state[p+"Width"] / aspect); hIn.value = state[p+"Height"]; } else if (state[p+"Height"]) aspect = state[p+"Width"] / state[p+"Height"]; ctx.persist(); });
  hIn.addEventListener("change", () => { state[p+"Height"] = snap8(+hIn.value || 512); hIn.value = state[p+"Height"]; if (state[p+"LockRatio"] && aspect > 0) { state[p+"Width"] = snap8(state[p+"Height"] * aspect); wIn.value = state[p+"Width"]; } else if (state[p+"Width"]) aspect = state[p+"Width"] / state[p+"Height"]; ctx.persist(); });
  return { wIn, hIn, setAspect: a => { aspect = a; }, el: col([row([col([label("W"), wIn]), col([label("H"), hIn])]), lockLbl]) };
}

export function mountEditLeft(leftEl, state, ctx) { return mountIdentityLeft(leftEl, state, ctx, "edit"); }

// p is the state key prefix: "identity" (IDENTITY tab) or "edit" (EDIT tab, same inputs, crop-region sampler)
export function mountIdentityLeft(leftEl, state, ctx, p = "identity") {
  const isEdit = p === "edit";
  const wrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } });
  leftEl.appendChild(wrap);

  const { wIn, hIn, setAspect, el: sizeEl } = makeSizeFields(state, ctx, p);

  // ① Source / Scene (frame 1). EDIT changes part of one picture, so its source card is the big one.
  const { el: srcEl, setFilename } = createImgUpload(isEdit ? "Source image" : "① Scene / Source", state[p+"Image"] || null, async f => {
    const name = await uploadImage(f);
    state[p+"Image"] = name; ctx.persist();
    return name;
  }, {
    box: isEdit ? 260 : 168,
    maxPixels: 2 * 1024 * 1024, // identity edit trained ≤2MP
    onLoad: (w, h) => { state[p+"Width"] = snap8(w); state[p+"Height"] = snap8(h); wIn.value = state[p+"Width"]; hIn.value = state[p+"Height"]; setAspect(w / h); ctx.persist(); },
  });

  // ② 2nd reference = subject / face (frame 2). Training order: scene first, subject second.
  const { el: refEl, setFilename: refSetFilename } = createImgUpload(isEdit ? "Reference (optional)" : "② Subject / Face\n(optional)", state[p+"ImageB"] || null, async f => {
    const name = await uploadImage(f);
    state[p+"ImageB"] = name; ctx.persist();
    return name;
  }, { box: isEdit ? 150 : 168, onClear: () => { state[p+"ImageB"] = null; ctx.persist(); } });

  // ⇄ Swap the two images (scene ↔ subject)
  const swapBtn = el("button", { type: "button", text: "⇄ Swap ①↔②", style: {
    cursor: "pointer", fontFamily: "inherit", fontSize: "11px", padding: "5px 12px",
    borderRadius: "6px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`, fontWeight: "600",
  }});
  swapBtn.addEventListener("click", () => {
    const a = state[p+"Image"], b = state[p+"ImageB"];
    state[p+"Image"] = b || null; state[p+"ImageB"] = a || null;
    ctx.persist();
    setFilename(state[p+"Image"]);        // triggers source onLoad → recompute size
    refSetFilename(state[p+"ImageB"]);
  });

  wrap.appendChild(panel(isEdit ? [
    srcEl,
    sizeEl,
    el("div", { html: "Write PROMPT as an <b>instruction</b>: only that part changes, the rest stays as the source.<br>e.g. \"recolor the coat to deep red\", \"add glasses\".", style: { fontSize: "10px", color: C.muted, lineHeight: "1.55" } }),
    label("Reference image (optional)"),
    refEl,
    el("div", { text: "Only needed to place a person or object from another image into the source.", style: { fontSize: "10px", color: C.muted } }),
  ] : [
    el("div", { style: { display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" } }, [srcEl, refEl]),
    el("div", { style: { display: "flex", justifyContent: "center" } }, [swapBtn]),
    sizeEl,
    el("div", { html: "Write PROMPT as an <b>instruction</b> → e.g. \"recolor the car to matte black\", \"make him wear a suit\".<br>With 2 images, order: <b>① scene</b>, <b>② person/face (subject)</b>. The person is composited into the scene.", style: { fontSize: "10px", color: C.muted, lineHeight: "1.55" } }),
  ]));

  // Identity / grounding controls
  wrap.appendChild(panel([
    label("Reference fidelity (ref_boost)"),
    slider(0.5, isEdit ? 8 : 3, 0.05, state[p+"RefBoost"] ?? (isEdit ? 4 : 1.0), v => { state[p+"RefBoost"] = v; ctx.persist(); }, v => v.toFixed(2)),
    el("div", { text: "1.0 = off · >1 pulls harder toward the reference's appearance (identity), <1 loosens.", style: { fontSize: "10px", color: C.muted } }),
    label("Grounding resolution (grounding_px)"),
    slider(0, 1536, 64, state[p+"GroundingPx"] ?? 768, v => { state[p+"GroundingPx"] = v; ctx.persist(); }, v => v === 0 ? "native" : `${v}px`),
    el("div", { text: "Higher = stronger identity/likeness (try 1024+ for people) · lower = stronger edit adherence (512 for stubborn scene changes) · 0 = native.", style: { fontSize: "10px", color: C.muted } }),
    ...(isEdit ? [] : [
    row([col([
      label("Fit mode"),
      select(
        [{ value: "fit", label: "fit (v1.2, recommended)" }, { value: "crop (legacy)", label: "crop (legacy)" }],
        state.identityFitMode || "fit",
        v => { state.identityFitMode = v; ctx.persist(); }
      ),
    ])]),
    ]),
  ]));

  // Region (EDIT): the first steps find what the edit changes, the rest run on that box only
  if (isEdit) wrap.appendChild(panel([
    label("Edit region"),
    select([{ value: "crop", label: "crop (changed area only)" }, { value: "whole frame", label: "whole frame" }],
      state.editRegionMode || "crop", v => { state.editRegionMode = v; ctx.persist(); }),
    label("Read region after (share of steps)"),
    slider(0.05, 0.9, 0.05, state.editCropAfter ?? 0.25, v => { state.editCropAfter = v; ctx.persist(); }, v => v.toFixed(2)),
    label("Largest crop (share of frame)"),
    slider(0.1, 1, 0.05, state.editMaxCrop ?? 0.7, v => { state.editMaxCrop = v; ctx.persist(); }, v => v.toFixed(2)),
    el("div", { text: "Pixels outside the edited box stay the original. A bigger change (relight, new background) runs on the whole frame.", style: { fontSize: "10px", color: C.muted } }),
  ]));

  // Sampling
  wrap.appendChild(panel([
    row([
      col([label("Steps"), numberField(state.steps ?? 8, v => { state.steps = v; ctx.persist(); }, 1)]),
      col([label("CFG"),   numberField(state.cfg   ?? 1, v => { state.cfg   = v; ctx.persist(); }, 0.1)]),
    ]),
    row([
      col([label("Sampler"),   select(SAMPLERS.map(s => ({ value: s, label: s })),   state.sampler   || "euler",  v => { state.sampler   = v; ctx.persist(); })]),
      col([label("Scheduler"), select(SCHEDULERS.map(s => ({ value: s, label: s })), state.scheduler || "simple", v => { state.scheduler = v; ctx.persist(); })]),
    ]),
    el("div", { text: "Turbo: 8 steps, CFG 1 (~1 min). Removals need the Raw model at CFG ~3, ~20 steps.", style: { fontSize: "10px", color: C.muted } }),
  ]));

  mountLoraSectionKrea2(wrap, state, ctx);

  return {
    getSourceURL: () => state[p+"Image"] ? `/view?filename=${encodeURIComponent(state[p+"Image"])}&type=input` : null,
    async getGraph() { return isEdit ? buildEditGraph(state) : buildIdentityGraph(state); },
    setImage(name) { state[p+"Image"] = name; setFilename(name); ctx.persist(); },
  };
}
