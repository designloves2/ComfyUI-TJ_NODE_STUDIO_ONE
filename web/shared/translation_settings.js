// The "Translation LLM" settings panel for the nodes whose Settings are not built by the H3 node: the same backend / model
// choices as the H3 Settings tab, read from and saved to the one server-side setting (translate_config.js), so a change here
// shows in every node and page at once (the panel re-draws when the server pushes it).
import { getTranslateConfig, loadTranslateConfig, onTranslateConfig, setTranslateConfig, translateModels } from "./translate_config.js";
import { customLLMControls } from "./custom_llm_controls.js";
import { mountNativeLLMOptions } from "./native_llm_opts.js";
import { thinkingRow } from "./thinking_setting.js";
import { useKoCheckbox } from "./ko_setting.js";
import { llmModels, nativeModels, watchLLMModels, modelChoices, chosen } from "./llm_models.js";

async function localModels() {
  const d = await llmModels();
  return { gguf: d.gguf || [], available: !!d.local_available, textEncoders: nativeModels(d.text_encoders) };
}
let _orModels = null;
async function orModels() {
  if (_orModels) return _orModels;
  try { _orModels = (await (await fetch("/music_one/openrouter_models")).json()).models || []; }
  catch { _orModels = []; }
  return _orModels;
}

// extra (optional, only the Vertex Image node passes it): one more backend entry for that node alone — the shared
// translation setting is left as it is, and other nodes never list it.
export function translationSettingsPanel(theme = {}, nodeKey = "", extra = null) {
  const T = { bg: "#181818", text: "#dedede", border: "#2a2a2a", muted: "#8a8a8a", warn: "#ffb347", ok: "#7eff7e", err: "#ff6767", brand: "#c8ff3d", ...theme };
  const css = (el, s) => Object.assign(el.style, s);
  const div = (text, s = {}) => { const d = document.createElement("div"); if (text) d.textContent = text; css(d, s); return d; };
  const label = (text) => div(text, { fontSize: "10px", color: T.muted, textTransform: "uppercase", letterSpacing: "0.04em" });
  const col = (kids) => { const d = div("", { display: "flex", flexDirection: "column", gap: "4px" }); kids.forEach(k => d.appendChild(k)); return d; };
  const fieldStyle = { width: "100%", boxSizing: "border-box", background: T.bg, color: T.text, border: `1px solid ${T.border}`, borderRadius: "6px", padding: "6px", fontSize: "12px", fontFamily: "inherit", outline: "none" };
  function select(options, value, onChange) {
    const wrap = div("", { display: "flex", flexDirection: "column", gap: "2px" });
    const search = document.createElement("input");
    search.type = "text"; search.placeholder = "Search…"; css(search, fieldStyle);
    const sel = document.createElement("select"); css(sel, fieldStyle);
    for (const o of options) {
      const opt = document.createElement("option");
      opt.value = typeof o === "string" ? o : o.value; opt.textContent = typeof o === "string" ? o : o.label;
      if (opt.value === value) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener("change", () => onChange(sel.value));
    search.addEventListener("input", () => {
      const q = search.value.toLowerCase().trim();
      [...sel.options].forEach(o => { o.hidden = !!q && !o.text.toLowerCase().includes(q); });
      const cur = [...sel.options].find(o => o.value === sel.value);
      if (cur) cur.hidden = false;
    });
    wrap.append(search, sel);
    return wrap;
  }
  function number(value, onChange, min) {
    const i = document.createElement("input");
    i.type = "number"; i.value = value; i.min = String(min); css(i, fieldStyle);
    i.addEventListener("change", () => { const v = parseFloat(i.value); if (!isNaN(v)) onChange(v); });
    return i;
  }

  const save = (patch) => setTranslateConfig(patch);
  const holder = div("", { display: "flex", flexDirection: "column", gap: "8px" });
  const box = div("", { background: "rgba(255,255,255,0.03)", border: `1px solid ${T.border}`, borderRadius: "8px", padding: "10px" });
  if (nodeKey) box.appendChild(useKoCheckbox(nodeKey, { text: T.text, muted: T.muted }));
  box.appendChild(holder);

  let custom = null;
  function render() {
    custom = null;
    holder.replaceChildren();
    const t = getTranslateConfig();
    const shown = extra?.isOn("translate") ? "__extra" : t.backend;
    const be = document.createElement("select"); css(be, fieldStyle);
    for (const [v, txt] of [["native", "Native (ComfyUI CLIP)"], ["openrouter", "OpenRouter (cloud)"], ["llamagguf", "Llama GGUF (local llama.cpp)"], ["custom", "Connect Custom"], ...(extra ? [["__extra", extra.label]] : [])]) {
      const o = document.createElement("option"); o.value = v; o.textContent = txt; if (shown === v) o.selected = true; be.appendChild(o);
    }
    be.addEventListener("change", () => {
      if (be.value === "__extra") { extra.set("translate", true); render(); return; }
      if (extra?.isOn("translate")) { extra.set("translate", false); if (be.value === t.backend) { render(); return; } }
      save({ backend: be.value });
    });
    const control = div("");
    holder.append(
      div("Translate — Korean ↔ English (the same for every node)", { fontSize: "11px", fontWeight: "700", color: T.brand }),
      col([label("Backend"), be]),
      control,
      thinkingRow(() => (extra?.isOn("translate") ? [] : translateModels())),
      div("Used by the KO / EN button on every prompt field. Changing it here changes it in all nodes at once.", { fontSize: "10px", color: T.muted, lineHeight: "1.5" }),
    );
    if (shown === "__extra") {
      control.appendChild(extra.controls("translate"));
    } else if (t.backend === "llamagguf") {
      control.appendChild(div("loading gguf models…", { fontSize: "11px", color: T.muted }));
      localModels().then(d => {
        control.replaceChildren();
        if (!d.available) { control.appendChild(div("⚠ Local GGUF LLM not available — TJ_NODE not installed, or its llm files failed to load.", { fontSize: "10px", color: T.warn, lineHeight: "1.5" })); return; }
        const list = d.gguf.filter(n => !/mmproj/i.test(String(n || "")));
        control.append(
          col([label("GGUF model"), select(modelChoices(list, t.llama_model), chosen(list, t.llama_model), v => save({ llama_model: v }))]),
          col([label("Context length (n_ctx)"), number(t.llama_n_ctx ?? 16000, v => save({ llama_n_ctx: Math.max(512, Math.round(v)) }), 512)]),
          col([label("Max output tokens"), number(t.llama_max_tokens ?? 4096, v => save({ llama_max_tokens: Math.max(256, Math.round(v)) }), 256)]),
        );
        control.style.display = "flex"; control.style.flexDirection = "column"; control.style.gap = "8px";
      });
    } else if (t.backend === "custom") {
      control.appendChild(custom = customLLMControls({
        role: "translate",
        values: { base: t.custom_base, model: t.custom_model, ctx: t.custom_ctx },
        onChange: (p) => save({
          ...("base" in p ? { custom_base: p.base } : {}),
          ...("model" in p ? { custom_model: p.model } : {}),
          ...("ctx" in p ? { custom_ctx: p.ctx } : {}),
        }),
        theme: { bg: T.bg, text: T.text, border: T.border, muted: T.muted, ok: T.ok, warn: T.warn, err: T.err, brand: T.brand },
        noteKeyWhere: "the translate backend",
      }));
    } else if (t.backend === "openrouter") {
      const slot = div("");
      slot.appendChild(div(t.or_model || "loading models…", { fontSize: "12px", color: T.text }));
      orModels().then(ms => {
        if (!ms.length) return;
        slot.replaceChildren(select(["", ...ms].map(m => ({ value: m, label: m || "— choose a model —" })), t.or_model || "", v => save({ or_model: v })));
      });
      control.appendChild(col([label("OpenRouter model (translate)"), slot]));
    } else {
      control.appendChild(div("loading…", { fontSize: "11px", color: T.muted }));
      localModels().then(d => {
        control.replaceChildren(col([label("CLIP checkpoint"), select(["none", ...d.textEncoders], t.native_clip || "none", v => save({ native_clip: v === "none" ? "" : v }))]), mountNativeLLMOptions(null, { padColor: false }));
      });
    }
  }
  render();
  watchLLMModels(box, () => { if (["native", "llamagguf"].includes(getTranslateConfig().backend)) render(); });   // new files appear by themselves
  loadTranslateConfig();
  const upToDate = () => { const t = getTranslateConfig(); return !!custom && !extra?.isOn("translate") && t.backend === "custom" && custom._shows({ base: t.custom_base, model: t.custom_model, ctx: t.custom_ctx }); };
  onTranslateConfig(() => { if (box.isConnected && !upToDate()) render(); });
  // a window that was detached or hidden while another model changed the setting is drawn again when it comes back
  let drawn = "", shown = false;
  new IntersectionObserver((entries) => {
    const now = entries[entries.length - 1].isIntersecting;
    const sig = JSON.stringify(getTranslateConfig());
    if (now && !shown) { if (drawn && drawn !== sig) render(); drawn = sig; }
    else if (!now && shown) drawn = sig;
    shown = now;
  }).observe(box);
  return box;
}
