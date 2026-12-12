// ui_upscale_sdxl.js — Upscale left panel for SDXL ONE (TJ)
// SDXL-only methods: ESRGAN and Refiner (I2I with refiner ckpt). VOSR / SeedVR2 / Kandinsky are in Image Studio ONE's UPSCALE tab.
import { C, el, clear, BRAND, createInputImageSlot } from "./core_sdxl.js";
import { panel, label, button, select, numberField, slider, row, col } from "../klein/ui_common.js";
import { uploadImage, getESRGANModels } from "./api_sdxl.js";
import { buildESRGANGraph, buildRefinerUpscaleGraph } from "./graph_builder_sdxl.js";

const UPSCALE_MODES = [
  { key: "esrgan",  label: "ESRGAN"  },
  { key: "refiner", label: "Refiner" },
];

function searchableSelect(options, value, onChange) {
  const wrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "2px" } });
  const search = el("input", { type: "text", placeholder: "Search…", style: {
    width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
    border: `1px solid ${C.border}`, borderRadius: "6px 6px 0 0",
    padding: "4px 7px", fontSize: "11px", fontFamily: "inherit", outline: "none",
  }});
  const sel = el("select", { style: {
    width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
    border: `1px solid ${C.border}`, borderTopWidth: "0", borderRadius: "0 0 6px 6px",
    padding: "5px", fontSize: "11px", fontFamily: "inherit", outline: "none",
  }});
  let current = value;
  function build(filter) {
    const q = filter.toLowerCase();
    sel.replaceChildren(...options
      .filter(o => !q || o.toLowerCase().includes(q))
      .map(o => el("option", { value: o, text: o, ...(o === current ? { selected: "selected" } : {}) }))
    );
    if (options.includes(current)) sel.value = current;
    else if (options.length) sel.value = options[0];
  }
  build("");
  sel.addEventListener("change", e => { current = e.target.value; onChange(e.target.value); });
  search.addEventListener("input", () => {
    const prev = sel.value; build(search.value);
    if ([...sel.options].find(o => o.value === prev)) sel.value = prev;
  });
  wrap.appendChild(search); wrap.appendChild(sel);
  return { el: wrap, getValue() { return sel.value; }, setValue(v) { current = v; sel.value = v; } };
}

export function mountUpscaleLeft(leftEl, state, ctx) {
  if (state.upscaleMode !== "refiner") state.upscaleMode = "esrgan";   // a saved VOSR / SeedVR2 choice lives in the UPSCALE tab now
  const wrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } });
  leftEl.appendChild(wrap);

  // Reactive image slot (shared across all sub-modes)
  const imgSlot = createInputImageSlot(state, "upscaleImage", uploadImage, ctx, { label: "Source Image" });
  wrap.appendChild(panel([label("Source Image"), imgSlot.el]));

  // Sub-mode tabs
  const subModeBar = el("div", { style: { display: "flex", gap: "4px" } });
  UPSCALE_MODES.forEach(m => {
    const isActive = () => (state.upscaleMode || "esrgan") === m.key;
    const btn = el("button", { type: "button", text: m.label, style: {
      flex: "1", cursor: "pointer", fontFamily: "inherit", fontSize: "11px",
      padding: "5px", borderRadius: "6px",
      background: isActive() ? BRAND : C.bg2,
      color: isActive() ? "#fff" : C.text,
      border: `1px solid ${isActive() ? BRAND : C.border}`,
      fontWeight: isActive() ? "700" : "400",
    }, onclick: () => {
      state.upscaleMode = m.key; ctx.persist();
      refreshSubMode();
      [...subModeBar.children].forEach(b => {
        const me = b.textContent === m.label;
        b.style.background  = me ? BRAND : C.bg2;
        b.style.color       = me ? "#fff" : C.text;
        b.style.border      = `1px solid ${me ? BRAND : C.border}`;
        b.style.fontWeight  = me ? "700" : "400";
      });
    }});
    subModeBar.appendChild(btn);
  });
  wrap.insertBefore(subModeBar, wrap.firstChild);   // method tabs at the very top of the left menu

  const modeSection = el("div");
  wrap.appendChild(modeSection);

  // ── ESRGAN ──────────────────────────────────────────────────────────────────
  function buildESRGANSection() {
    const modelWrap = el("div");
    let esrganSel;
    function buildSel(models) {
      clear(modelWrap);
      const opts = ["none", ...models.filter(m => m !== "none")];
      esrganSel = searchableSelect(opts, state.esrganModel || "none", v => { state.esrganModel = v; ctx.persist(); });
      modelWrap.appendChild(col([label("ESRGAN Model"), esrganSel.el]));
    }
    buildSel(["none"]);
    const refreshBtn = button("↻ Refresh", async () => {
      refreshBtn.textContent = "Loading…"; refreshBtn.disabled = true;
      try { const d = await getESRGANModels(); buildSel(d.models || ["none"]); }
      finally { refreshBtn.textContent = "↻ Refresh"; refreshBtn.disabled = false; }
    });
    modeSection.appendChild(panel([
      modelWrap, refreshBtn,
      el("div", { style: { fontSize: "10px", color: C.muted } }, [
        el("span", { html: "Models → <code>models/upscale_models/</code>" }),
      ]),
    ]));
    getESRGANModels().then(d => buildSel(d.models || ["none"])).catch(() => {});
  }

  // ── Refiner ─────────────────────────────────────────────────────────────────
  function buildRefinerSection() {
    const infoEl = el("div", { style: { fontSize: "11px", color: C.muted, lineHeight: "1.5" } });
    infoEl.innerHTML = "Refiner Checkpoint는 <b>Settings ⚙</b>에서 설정하세요.<br>소스 이미지에 Refiner 모델로 I2I를 적용합니다.";
    modeSection.appendChild(panel([
      infoEl,
      label("Denoise Strength"),
      slider(0.05, 1, 0.01, state.upscaleRefinerDenoise ?? 0.35,
        v => { state.upscaleRefinerDenoise = v; ctx.persist(); }, v => v.toFixed(2)),
      row([
        col([label("Steps"), numberField(state.upscaleRefinerSteps ?? 20, v => { state.upscaleRefinerSteps = Math.max(1, Math.round(v)); ctx.persist(); }, 1)]),
        col([label("CFG"),   numberField(state.upscaleRefinerCfg ?? 7,   v => { state.upscaleRefinerCfg   = v; ctx.persist(); }, 0.5)]),
      ]),
    ]));
  }

  function refreshSubMode() {
    clear(modeSection);
    const mode = state.upscaleMode || "esrgan";
    if (mode === "esrgan")  buildESRGANSection();
    if (mode === "refiner") buildRefinerSection();
  }
  refreshSubMode();

  return {
    getSourceURL: () => state.upscaleImage
      ? `/view?filename=${encodeURIComponent(state.upscaleImage)}&type=input`
      : null,

    setImageField(field, filename) {
      if (field === "upscaleImage") imgSlot.setFilename(filename);
    },

    beforeGenerate: async () => {
      if (!state.upscaleImage) throw new Error("소스 이미지를 업로드하세요.");
      const mode = state.upscaleMode || "esrgan";
      if (mode === "esrgan" && (!state.esrganModel || state.esrganModel === "none"))
        throw new Error("ESRGAN 모델을 선택하세요.");
      if (mode === "refiner" && !state.refinerCheckpoint)
        throw new Error("Settings ⚙에서 Refiner Checkpoint를 설정하세요.");
    },

    getGraph() {
      const mode = state.upscaleMode || "esrgan";
      if (mode === "esrgan")  return buildESRGANGraph(state);
      return buildRefinerUpscaleGraph(state);
    },
  };
}
