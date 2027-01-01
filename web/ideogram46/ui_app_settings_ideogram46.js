// ui_app_settings_moss.js — Settings overlay for Ideogram 4.6 ONE STUDIO (TJ)
import { C, el, SUBFOLDER } from "./core_ideogram46.js";
import { panel, label, button, col } from "../klein/ui_common.js";
import { getModels, getConfig, saveConfig } from "./api_ideogram46.js";
import { saveAllButton } from "../shared/config_sync.js";
import { mountLLMSettingsSection } from "../shared/llm_panel.js";
import { tabSettings } from "../shared/settings_tabs.js";
import { registerModelRefresh } from "../shared/model_refresh.js";

function searchableSelect(options, value, onChange) {
  const wrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "2px" } });
  const search = el("input", { type: "text", placeholder: "Search…", style: {
    width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
    border: `1px solid ${C.border}`, borderRadius: "6px", padding: "5px 7px",
    fontSize: "11px", fontFamily: "inherit", outline: "none",
  }});
  const sel = el("select", { style: {
    width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
    border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px",
    fontSize: "12px", fontFamily: "inherit", outline: "none",
  }, onchange: e => onChange(e.target.value) }, options.map(opt => {
    const v = typeof opt === "string" ? opt : opt.value;
    const t = typeof opt === "string" ? opt : opt.label;
    return el("option", { value: v, text: t, ...(v === value ? { selected: "selected" } : {}) });
  }));
  search.addEventListener("input", () => {
    const q = search.value.toLowerCase().trim();
    Array.from(sel.options).forEach(o => { o.hidden = q && !o.text.toLowerCase().includes(q); });
    const cur = Array.from(sel.options).find(o => o.value === sel.value);
    if (cur) cur.hidden = false;
  });
  wrap.appendChild(search); wrap.appendChild(sel);
  return { el: wrap, getValue() { return sel.value; }, setValue(v) { sel.value = v; } };
}

export function createSettingsOverlay(state, ctx) {
  const ov = el("div", { style: {
    position: "absolute", inset: "0", zIndex: "9998",
    background: "rgba(11,11,11,0.97)", borderRadius: "inherit",
    display: "none", flexDirection: "column", padding: "12px", gap: "8px",
    boxSizing: "border-box", overflowY: "auto",
  }});

  const topRow = el("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexShrink: "0" } });
  topRow.appendChild(el("div", { text: "Settings — Ideogram 4.6 ONE STUDIO (TJ)", style: { color: "#ffffff", fontSize: "14px", fontWeight: "700", flex: "1" } }));
  const saveAllBtn = button("Save All", () => saveAll(), "primary");
  const closeBtn   = button("Close", () => { ov.style.display = "none"; }, "danger");
  topRow.appendChild(saveAllBtn); topRow.appendChild(closeBtn);
  ov.appendChild(topRow);

  // ── Model dropdowns ────────────────────────────────────────────────────────
  // [state key, list, config key, label, official file name (preselected when present)]
  const FIELDS = [
    ["model",       "diffusion_models", "selected_model",        "Diffusion Model (ideogram_4.6_*)",            /ideogram_4\.6_int8_convrot\.safetensors$/i],
    ["textEncoder", "text_encoders",    "selected_text_encoder", "Text Encoder (qwen3vl_8b_*, CLIP type ideogram4)", /qwen3vl_8b_int8_convrot\.safetensors$/i],
    ["vae",         "vaes",             "selected_vae",          "VAE (flux2-vae.safetensors)",                 /flux2-vae\.safetensors$/i],
    ["magicLora",   "loras",            "selected_magic_lora",   "Magic Prompt LoRA (text encoder only)",       /ideogram_4\.6_magic_prompt_lora[^\\/]*\.safetensors$/i],
    ["turboLora",   "loras",            "selected_turbo_lora",   "Turbo LoRA — EDIT",                           /ideogram_4_turbotime[^\\/]*\.safetensors$/i],
    ["turboLoraT2I", "loras",           "selected_turbo_lora_t2i", "Turbo LoRA — T2I / LAYOUT (none published yet)", null],
  ];
  const wraps = FIELDS.map(() => el("div"));
  // the step count that goes with each Turbo LoRA: [LoRA state key, steps state key, config key, default]
  const STEPS = [["turboLora", "turboSteps", "turbo_steps", 2], ["turboLoraT2I", "turboStepsT2I", "turbo_steps_t2i", 4]];
  const stepInputs = Object.fromEntries(STEPS.map(([lora, key, , def]) => {
    const inp = el("input", { type: "number", min: "1", max: "100", step: "1", style: { width: "90px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px", fontSize: "12px", fontFamily: "inherit" } });
    inp.addEventListener("change", () => { state[key] = Math.max(1, Math.min(100, Math.round(+inp.value) || def)); inp.value = state[key]; ctx.persist(); ctx.onSteps?.(); });
    return [lora, inp];
  }));
  const paintSteps = () => { for (const [lora, key, , def] of STEPS) stepInputs[lora].value = state[key] || def; };
  let sels = [], config = {};

  function rebuildModels(data) {
    ctx.availableLoras = data.loras || [];
    ctx._rerenderLoras?.();
    sels = FIELDS.map(([key, listKey, cfgKey, title, official], i) => {
      const list = data[listKey] || [];
      if (list.length && !list.includes(state[key])) {
        state[key] = [config[cfgKey], official && list.find(n => official.test(n))].find(n => n && list.includes(n)) || "";
      }
      const sel = searchableSelect(["none", ...list], state[key] || "none", v => { state[key] = v === "none" ? "" : v; ctx.persist(); ctx.onModels?.(); });
      wraps[i].replaceChildren(col([label(title), sel.el, ...(stepInputs[key] ? [label("Steps with this LoRA"), stepInputs[key]] : [])]));
      return sel;
    });
    ctx.persist();
    ctx.onModels?.();
  }

  rebuildModels({});

  const refreshBtn = button("↻ Refresh Models", async () => {
    refreshBtn.textContent = "Loading…";
    try { const d = await getModels(); rebuildModels(d); } finally { refreshBtn.textContent = "↻ Refresh Models"; }
  });
  registerModelRefresh({ el: ov, fetchList: getModels, apply: () => refreshBtn.click() });   // new files appear without Refresh (R)

  ov.appendChild(panel([el("div", { style: { display: "flex", flexDirection: "column", gap: "8px" } }, [...wraps, refreshBtn])]));

  // ── Save folder ────────────────────────────────────────────────────────────
  const pathIn = el("input", { type: "text", placeholder: SUBFOLDER, style: {
    width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
    border: `1px solid ${C.border}`, borderRadius: "6px", padding: "7px",
    fontSize: "12px", fontFamily: "inherit",
  }});
  pathIn.value = state.saveSubfolder || "";
  pathIn.addEventListener("input", () => { state.saveSubfolder = pathIn.value.trim(); ctx.persist(); });

  const visChk = el("input", { type: "checkbox" });
  visChk.checked = ctx.appConfig?.output_mode_visible !== false;
  const visLbl = el("label", { style: { display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: C.text } },
    [visChk, el("span", { text: "Show Save / Preview toggle in main view" })]);
  visChk.addEventListener("change", () => {
    if (ctx.appConfig) ctx.appConfig.output_mode_visible = visChk.checked;
    ctx._refreshToggle?.(); ctx.renderToggle?.();
  });
  ov.appendChild(panel([label("Save Folder (inside ComfyUI output/)"), pathIn, visLbl]));

  // ── LLM — Prompt Write / Prompt Enhance backend + model config ─────────────
  const llmPanel = panel([]);
  ov.appendChild(llmPanel);
  mountLLMSettingsSection(llmPanel, ctx);


  const sendAll = () => {
    ctx.persist();
    return saveConfig({
      save_subfolder:      state.saveSubfolder || "",
      output_mode_visible: visChk.checked,
      ...Object.fromEntries(STEPS.map(([, key, cfgKey, def]) => [cfgKey, state[key] || def])),
      ...Object.fromEntries(FIELDS.map(([key, , cfgKey]) => [cfgKey, state[key] || ""])),
    }, state);
  };

  const saveAll = saveAllButton(saveAllBtn, () => getConfig(state).then(cfg => {
    config = cfg;
    if (cfg.save_subfolder && !state.saveSubfolder) { state.saveSubfolder = cfg.save_subfolder; pathIn.value = cfg.save_subfolder; }
    for (const [, key, cfgKey, def] of STEPS) if (!state[key]) state[key] = cfg[cfgKey] || def;
    paintSteps(); ctx.onSteps?.();
    visChk.checked = cfg.output_mode_visible !== false;
    if (ctx.appConfig) ctx.appConfig.output_mode_visible = visChk.checked;
    ctx._refreshToggle?.(); ctx.renderToggle?.();
    return getModels().then(rebuildModels);
  }), sendAll);

  const tabs = tabSettings(ov, llmPanel, { brand: C.lime, bg: C.bg2, border: C.border, nodeKey: "ideogram46" });
  return {
    el: ov,
    show() { paintSteps(); ov.style.display = "flex"; },
    showTab(name) { paintSteps(); tabs.show(name); ov.style.display = "flex"; },
    hide() { ov.style.display = "none"; },
  };
}
