/**
 * Prompt Edit — shared "🔍 Prompt (Full Screen Edit)" popup across all image
 * ONE STUDIO nodes (Krea2, Anima, Z-Image, Klein, Qwen2511, SDXL).
 *
 * Single merged screen (no tabs): image drop/URL on top, a one-line current
 * backend/model summary + a Settings shortcut, the big prompt textarea, two
 * action buttons (Image → Prompt Write / Prompt Enhance), and an APPLY button
 * that pushes the text into the main prompt field without closing the popup.
 * The popup's own header ✓ button (defined by the caller) applies AND closes.
 *
 * Backend/model configuration lives in the node's own ⚙ Settings → LLM
 * section (mountLLMSettingsSection) — the popup only shows a read-only
 * summary of what's currently selected.
 */
import { t } from "./i18n.js";
import "./llm_live.js";
import { mountNativeLLMOptions, loadNativeLLMOpts } from "./native_llm_opts.js";
// ComfyUI native backend: max tokens / temperature come from the Generate Text details block, not the GGUF row
const nativeNums = (backend) => { if (backend !== "comfy") return {}; const o = loadNativeLLMOpts(); return { max_tokens: o.max_length, temperature: o.temperature, seed: o.seed }; };
import { openImageGalleryPicker } from "./ui_image_gallery_picker.js";
import { customLLMControls } from "./custom_llm_controls.js";
import { attachBilingual } from "./bilingual_ui.js";
import { fieldSetBoth, fieldSetView, fieldFill, fieldText, translateText, hasHangul, koKey, newestKey } from "./bilingual.js";
import { translateLlm } from "./translate_config.js";
import { thinkingRow } from "./thinking_setting.js";
import { basaltRow } from "./basalt_setting.js";
import { useKoFor, nodeKeyOf } from "./ko_setting.js";
import { recordPrompt, markMachine, unmark, historyButton } from "./prompt_history.js";
import { orModelMessage, orModelPopup } from "./or_model_guard.js";
import { llmModels, nativeModels, isNativeModel, nativeModelMessage, watchLLMModels } from "./llm_models.js";

const LS_KEY = "tj_studio_one_llm_settings";

const CUSTOM_THEME = { bg: "#1a1a1a", text: "#ddd", border: "#444", muted: "#888", ok: "#7eff7e", warn: "#f0b429", err: "#ff6b6b", brand: "#7612DA" };
const backendName = (b) => b === "openrouter" ? "OpenRouter" : b === "comfy" ? "ComfyUI Native" : b === "custom" ? "Connect Custom" : "Local GGUF";

// The settings live on the server (/tj_shared/llm_settings), so a different browser — or the
// web twin on another origin — sees the same ones. localStorage is only a synchronous read
// cache of that copy: it is refreshed from the server before any panel is built (the await
// below), and every save is pushed back.
function loadLLMSettings() {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || "{}"); } catch { return {}; }
}
let _pushTimer = null;
let _pushPending = {};
// Only the keys that were just changed go to the server (it merges them). Sending this browser's whole cached copy let a page
// that had been open for a while put an old value (e.g. the mmproj file) back over what was saved from another page or tab.
function pushLLMSettings(patch) {
  Object.assign(_pushPending, patch);
  clearTimeout(_pushTimer);
  _pushTimer = setTimeout(() => {
    const body = _pushPending; _pushPending = {};
    fetch("/tj_shared/llm_settings", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings: body }),
    }).catch(() => {});
  }, 300);
}
function saveLLMSettings(patch) {
  const s = loadLLMSettings();
  Object.assign(s, patch);
  localStorage.setItem(LS_KEY, JSON.stringify(s));
  pushLLMSettings(patch);
}
// True once the server's copy has arrived. Until then nothing may be filled in and saved by itself: an empty local copy
// would put values nobody chose over the saved ones.
let _synced = false;
async function syncLLMSettingsFromServer(limit = 0) {
  try {
    const ctl = new AbortController();
    const timer = limit ? setTimeout(() => ctl.abort(), limit) : null;
    const d = await (await fetch("/tj_shared/llm_settings", { signal: ctl.signal, cache: "no-store" })).json();
    clearTimeout(timer);
    const server = d.settings || {};
    const local = loadLLMSettings();
    // a change made here that is still on its way to the server wins over the copy just read
    if (Object.keys(server).length) localStorage.setItem(LS_KEY, JSON.stringify({ ...local, ...server, ..._pushPending }));
    else if (Object.keys(local).length) pushLLMSettings(local);   // first run: adopt what this browser had
    _synced = true;
  } catch { /* server unreachable: keep the local copy */ }
  return _synced;
}
// The page waits 3 seconds at most. A server that is still busy (a slow page load) is asked again in the background.
const _whenSynced = await syncLLMSettingsFromServer(3000) ? Promise.resolve() : (async () => {
  while (!await syncLLMSettingsFromServer()) await new Promise(r => setTimeout(r, 2000));
})();

// Backend used when none was ever chosen (a saved choice always wins). Fixed - never switched automatically:
// Connect Custom needs no local model file, which a fresh PC does not have.
const DEFAULT_BACKEND = "custom";

const TJ_NODE_GITHUB = "https://github.com/designloves2/ComfyUI-TJ_NODE";

// Why the chosen backend cannot run yet (no model picked), or "" when it can. role: "text" | "vision"
function modelMissing(l, role) {
  const b = l["backend_" + role] || l.backend || DEFAULT_BACKEND;
  if (b === "openrouter") return l["or_model_" + role] || l.or_model ? "" : orModelMessage("LLM");
  if (b === "comfy") return isNativeModel(l.text_encoder_name) ? "" : nativeModelMessage("LLM");
  if (b === "custom") return "";
  return l.gguf_model ? "" : "Local GGUF 모델이 선택되지 않았습니다. 설정 > LLM 에서 모델을 선택하거나 백엔드를 OpenRouter / Connect Custom 으로 바꾸세요.";
}

// ── Fetch model lists from backend ──────────────────────────────────────────
async function fetchModels() {
  try {
    const d = await llmModels();
    if (d.ok) return d;
    if (!d.error) return { gguf: [], mmproj: [], vision_tasks: [] };   // no answer yet (server busy) - not the same as "not installed"
    // local backend unavailable — still hand back the OpenRouter fields so that path works
    return { gguf: [], mmproj: [], vision_tasks: [], text_encoders: d.text_encoders || [], _notInstalled: true,
             openrouter_key_hint: d.openrouter_key_hint || "",
             or_model_text: d.or_model_text || d.or_model || "",
             or_model_vision: d.or_model_vision || d.or_model || "" };
  } catch {}
  return { gguf: [], mmproj: [], vision_tasks: [], _notInstalled: true };
}

let _orModelsCache = null;
async function fetchOrModels() {
  if (_orModelsCache) return _orModelsCache;
  try {
    const r = await fetch("/music_one/openrouter_models");
    const d = await r.json();
    _orModelsCache = Array.isArray(d.models) ? d.models : [];
  } catch { _orModelsCache = []; }
  return _orModelsCache;
}

// ── Not-installed banner — points at the installer / Manager ─────────────────
function makeNotInstalledBanner() {
  const wrap = document.createElement("div");
  Object.assign(wrap.style, {
    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
    gap: "10px", padding: "16px", textAlign: "center",
  });
  const icon = document.createElement("div");
  icon.textContent = "🧩";
  icon.style.fontSize = "26px";
  const desc = document.createElement("div");
  desc.textContent = t("llm_not_installed_desc");
  Object.assign(desc.style, { color: "#888", fontSize: "11px", lineHeight: "1.6", whiteSpace: "pre-line" });
  const cmd = document.createElement("code");
  cmd.textContent = "git clone " + TJ_NODE_GITHUB;
  Object.assign(cmd.style, {
    display: "block", background: "#111", color: "#9fe0a0", border: "1px solid #333",
    borderRadius: "6px", padding: "6px 10px", fontSize: "11px", fontFamily: "monospace",
    userSelect: "all", cursor: "text", maxWidth: "100%", overflowX: "auto",
  });
  wrap.appendChild(icon); wrap.appendChild(desc); wrap.appendChild(cmd);
  return wrap;
}

// ── Small form helpers (settings section) ────────────────────────────────────
function makeSelect(options, value, onChange, style = {}) {
  const s = document.createElement("select");
  Object.assign(s.style, {
    background: "#1a1a1a", color: "#ddd", border: "1px solid #444",
    borderRadius: "4px", padding: "3px 5px", fontSize: "11px", width: "100%",
    ...style,
  });
  for (const o of options) {
    const opt = document.createElement("option");
    opt.value = o; opt.textContent = o;
    if (o === value) opt.selected = true;
    s.appendChild(opt);
  }
  s.addEventListener("change", () => onChange(s.value));
  return s;
}

function makeNumberInput(value, min, max, step, onChange) {
  const inp = document.createElement("input");
  inp.type = "number"; inp.value = value; inp.min = min; inp.max = max; inp.step = step;
  Object.assign(inp.style, {
    background: "#1a1a1a", color: "#ddd", border: "1px solid #444",
    borderRadius: "4px", padding: "3px 5px", fontSize: "11px", width: "100%",
    boxSizing: "border-box",
  });
  inp.addEventListener("change", () => onChange(Number(inp.value)));
  return inp;
}

function labelRow(labelText, control) {
  const row = document.createElement("div");
  Object.assign(row.style, { display: "flex", flexDirection: "column", gap: "2px" });
  const lbl = document.createElement("div");
  lbl.textContent = labelText;
  Object.assign(lbl.style, { color: "#888", fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.04em" });
  row.appendChild(lbl);
  row.appendChild(control);
  return row;
}

// ── Busy overlay (ring animation) ─────────────────────────────────────────────
let _llmStyleInjected = false;
function _injectLLMStyle() {
  if (_llmStyleInjected) return;
  _llmStyleInjected = true;
  const style = document.createElement("style");
  style.textContent = `
    @keyframes tj-llm-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
    .tj-llm-ring {
      width: 40px; height: 40px; border-radius: 50%;
      border: 4px solid rgba(255,255,255,0.15);
      border-top-color: #7eff7e;
      animation: tj-llm-spin 0.9s linear infinite;
    }
  `;
  document.head.appendChild(style);
}
function _makeBusyOverlay(label) {
  _injectLLMStyle();
  const ov = document.createElement("div");
  Object.assign(ov.style, {
    position: "absolute", inset: "0",
    background: "rgba(0,0,0,0.6)", display: "none",
    flexDirection: "column", alignItems: "center", justifyContent: "center",
    gap: "10px", zIndex: "10", pointerEvents: "all", backdropFilter: "blur(1px)",
  });
  const ring = document.createElement("div");
  ring.className = "tj-llm-ring";
  const lbl = document.createElement("div");
  lbl.textContent = label || "";
  Object.assign(lbl.style, { color: "#ccc", fontSize: "12px", letterSpacing: "0.03em" });
  ov.appendChild(ring); ov.appendChild(lbl);
  ov._setLabel = (s) => { lbl.textContent = s; };
  return ov;
}

function basename(p) { return String(p || "").split(/[\\/]/).pop(); }

// ══════════════════════════════════════════════════════════════════════════
// Settings section — backend + model configuration (mounted in ⚙ Settings)
// ══════════════════════════════════════════════════════════════════════════
// Every image model builds its own settings window once, but the LLM settings are one set for all of them. So a panel that
// comes back into view after the settings changed elsewhere is built again, instead of showing the old values.
const settingsSig = () => JSON.stringify([loadLLMSettings(), loadNativeLLMOpts()]);
export function mountLLMSettingsSection(ov, ctx) {
  let el = buildLLMSettingsSection(ctx), built = settingsSig(), shown = false;
  ov.appendChild(el);
  const seen = new IntersectionObserver((entries) => {
    const now = entries[entries.length - 1].isIntersecting;
    if (now && !shown && settingsSig() !== built) {
      const next = buildLLMSettingsSection(ctx);
      el.replaceWith(next);
      seen.unobserve(el); seen.observe(next);
      el = next; built = settingsSig(); shown = false;
      return;
    }
    shown = now;
  });
  seen.observe(el);
  // built before the server's settings arrived: build it again with the real ones
  if (!_synced) _whenSynced.then(() => {
    if (settingsSig() === built) return;
    const next = buildLLMSettingsSection(ctx);
    el.replaceWith(next); seen.unobserve(el); seen.observe(next);
    el = next; built = settingsSig(); shown = false;
  });
  return { el };
}

function buildLLMSettingsSection(ctx) {
  const cfg = loadLLMSettings();
  const dirty = new Set();
  const llm = new Proxy({
    backend_text:      cfg.backend_text        || cfg.backend || DEFAULT_BACKEND,
    backend_vision:     cfg.backend_vision      || cfg.backend || DEFAULT_BACKEND,
    or_model_text:      cfg.or_model_text       || cfg.or_model || "",
    or_model_vision:    cfg.or_model_vision     || cfg.or_model || "",
    // "Connect Custom" endpoints, one per role (the API key is never kept here — it lives in
    // the server's memory).
    custom_base_text:   cfg.custom_base_text    || "",
    custom_model_text:  cfg.custom_model_text   || "",
    custom_ctx_text:    cfg.custom_ctx_text     ?? 0,
    custom_base_vision: cfg.custom_base_vision  || "",
    custom_model_vision: cfg.custom_model_vision || "",
    custom_ctx_vision:  cfg.custom_ctx_vision   ?? 0,
    gguf_model:         cfg.gguf_model          || "",
    mmproj_file:        cfg.mmproj_file         || "none",
    text_encoder_name:  cfg.text_encoder_name   || "",
    clip_loader_type:   cfg.clip_loader_type    || "Auto",
    // "Caption + Format" is the only vision task that actually applies
    // Model Format/Aesthetic (TJ_ImageToPrompt ignores model_format for every
    // other task type) — default to it so the dropdown isn't a silent no-op.
    vision_task:        cfg.vision_task         || "Caption + Format (apply model_format below)",
    model_format:       cfg.model_format        || "Universal Natural Language",
    aesthetic:          cfg.aesthetic           || "None (no aesthetic injection)",
    extra_instructions: cfg.extra_instructions  || "",
    n_gpu_layers:       cfg.n_gpu_layers        ?? -1,
    n_ctx:              cfg.n_ctx               ?? 16000,
    max_tokens:         cfg.max_tokens          ?? 1000,
    temperature:        cfg.temperature         ?? 0.7,
    seed:               cfg.seed                ?? 0,
  }, { set(t, k, v) { t[k] = v; dirty.add(k); return true; } });
  // Only the keys this panel changed are saved: the panel's copy was taken when it was built, and writing all of it back
  // would put old values over what another node, page or tab saved since (a model or backend that was just changed).
  function saveLLM() {
    const patch = {};
    for (const k of dirty) patch[k] = llm[k];
    dirty.clear();
    if (Object.keys(patch).length) saveLLMSettings(patch);
  }

  const wrap = document.createElement("div");
  Object.assign(wrap.style, { display: "flex", flexDirection: "column", gap: "10px" });

  const title = document.createElement("div");
  title.textContent = "LLM — Prompt Write / Prompt Enhance";
  Object.assign(title.style, { color: "#fff", fontSize: "13px", fontWeight: "700" });
  wrap.appendChild(title);
  const noLocalHint = document.createElement("div");
  noLocalHint.textContent = "No local model file? Choose OpenRouter or Connect Custom as the backend - they need no model files, only an API key.";
  Object.assign(noLocalHint.style, { color: "#9a9a9a", fontSize: "11px", lineHeight: "1.5" });
  wrap.appendChild(noLocalHint);

  const body = document.createElement("div");
  Object.assign(body.style, { display: "flex", flexDirection: "column", gap: "10px" });
  wrap.appendChild(body);

  const _backendBlocks = [];
  function pushOrModel(role) {
    const key = role === "vision" ? "or_model_vision" : "or_model_text";
    fetch("/tj_studio_one/llm/config", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [key]: llm[key] }),
    }).catch(() => {});
  }
  let updateAdvVisibility = () => {};
  function syncBackendBlocks() { for (const b of _backendBlocks) b._syncFromState(); updateAdvVisibility(); syncVisionSame(); }

  function makeBackendBlock(role, roleLabel) {
    const mkey = role === "vision" ? "or_model_vision" : "or_model_text";
    const bkey = role === "vision" ? "backend_vision" : "backend_text";
    const box = document.createElement("div");
    Object.assign(box.style, {
      display: "flex", flexDirection: "column", gap: "6px",
      border: "1px solid #333", borderRadius: "6px", padding: "8px", background: "#141414",
    });
    const hdr = document.createElement("div");
    hdr.textContent = roleLabel;
    Object.assign(hdr.style, { color: "#ddd", fontSize: "11px", fontWeight: "700" });
    box.appendChild(hdr);

    // ctx.extraBackend (only the Vertex Image node passes it) adds one more entry to this list. Picking it is kept by that
    // node alone; the shared backend below stays what it was, so other nodes never see or use it.
    const xb = ctx?.extraBackend || null;
    const BACKEND_LABELS = ["Local GGUF", "ComfyUI Native", "OpenRouter", "Connect Custom", ...(xb ? [xb.label] : [])];
    function backendLabel() { return xb?.isOn(role) ? xb.label : backendName(llm[bkey]); }
    const beSel = makeSelect(BACKEND_LABELS, backendLabel(), (v) => {
      if (xb && v === xb.label) { xb.set(role, true); syncBackendBlocks(); return; }
      xb?.set(role, false);
      llm[bkey] = v === "OpenRouter" ? "openrouter" : v === "ComfyUI Native" ? "comfy" : v === "Connect Custom" ? "custom" : "local"; saveLLM(); syncBackendBlocks();
    });
    box.appendChild(labelRow("Backend", beSel));
    const xbGroup = xb ? xb.controls(role) : document.createElement("div");
    box.appendChild(xbGroup);

    const localGroup = document.createElement("div");
    Object.assign(localGroup.style, { display: "flex", flexDirection: "column", gap: "6px" });
    const ggufSel = makeSelect([llm.gguf_model || "Loading…"], llm.gguf_model, v => { llm.gguf_model = v; saveLLM(); syncBackendBlocks(); });
    localGroup.appendChild(labelRow(t("llm_lbl_gguf"), ggufSel));
    let mmprojSel = null;
    if (role === "vision") {
      mmprojSel = makeSelect([llm.mmproj_file || "none"], llm.mmproj_file, v => { llm.mmproj_file = v; saveLLM(); });
      localGroup.appendChild(labelRow(t("llm_lbl_mmproj"), mmprojSel));
    }
    box.appendChild(localGroup);

    // ComfyUI Native — reuses whatever CLIP-type text-encoder checkpoint is
    // already installed for image generation; no extra file to download.
    const comfyGroup = document.createElement("div");
    Object.assign(comfyGroup.style, { display: "flex", flexDirection: "column", gap: "6px" });
    const teSel = makeSelect([llm.text_encoder_name || "Loading…"], llm.text_encoder_name, v => { llm.text_encoder_name = v; saveLLM(); syncBackendBlocks(); });
    const clipTypeSel = makeSelect([llm.clip_loader_type || "Auto"], llm.clip_loader_type, v => { llm.clip_loader_type = v; saveLLM(); syncBackendBlocks(); });
    comfyGroup.appendChild(labelRow("Text Encoder (CLIP)", teSel));
    comfyGroup.appendChild(labelRow("CLIP Loader Type", clipTypeSel));
    box.appendChild(comfyGroup);

    const orGroup = document.createElement("div");
    Object.assign(orGroup.style, { display: "flex", flexDirection: "column", gap: "6px" });
    const orSel = makeSelect([llm[mkey] || "Loading…"], llm[mkey],
      (v) => { llm[mkey] = v; saveLLM(); pushOrModel(role); });
    const orFilter = document.createElement("input");
    orFilter.type = "text"; orFilter.placeholder = "filter models…";
    Object.assign(orFilter.style, {
      background: "#1a1a1a", color: "#ddd", border: "1px solid #444",
      borderRadius: "4px", padding: "3px 5px", fontSize: "11px", width: "100%", boxSizing: "border-box",
    });
    orFilter.addEventListener("input", () => {
      const q = orFilter.value.toLowerCase().trim();
      for (const o of orSel.options) o.hidden = !!q && !o.value.toLowerCase().includes(q);
    });
    orGroup.appendChild(labelRow("OpenRouter model", orFilter));
    orGroup.appendChild(orSel);

    const keyInp = document.createElement("input");
    keyInp.type = "password"; keyInp.placeholder = "sk-or-… (stored in .env)";
    Object.assign(keyInp.style, {
      background: "#1a1a1a", color: "#ddd", border: "1px solid #444",
      borderRadius: "4px", padding: "3px 5px", fontSize: "11px", width: "100%", boxSizing: "border-box",
    });
    keyInp.addEventListener("blur", () => {
      const v = keyInp.value.trim();
      if (!v || v.includes("*")) return;
      fetch("/tj_studio_one/llm/config", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ openrouter_key: v }),
      }).then(() => { keyInp.value = ""; keyInp.placeholder = "✓ key saved to .env"; });
    });
    orGroup.appendChild(labelRow("OpenRouter API key", keyInp));
    box.appendChild(orGroup);

    // Connect Custom — any OpenAI-style Chat Completions server, its own URL / model / key
    // for this role (Prompt Enhance and Image → Prompt Write do not share one).
    const ck = role === "vision"
      ? { base: "custom_base_vision", model: "custom_model_vision", ctx: "custom_ctx_vision" }
      : { base: "custom_base_text",   model: "custom_model_text",   ctx: "custom_ctx_text" };
    const customGroup = customLLMControls({
      role: role === "vision" ? "img_i2p" : "img_enhance",
      values: { base: llm[ck.base], model: llm[ck.model], ctx: llm[ck.ctx] },
      onChange: (p) => {
        if ("base" in p) llm[ck.base] = p.base;
        if ("model" in p) llm[ck.model] = p.model;
        if ("ctx" in p) llm[ck.ctx] = p.ctx;
        saveLLM();
      },
      theme: CUSTOM_THEME,
      noteKeyWhere: "the local ONE STUDIO backend",
    });
    box.appendChild(customGroup);

    box._syncFromState = () => {
      beSel.value = backendLabel();
      orSel.value = llm[mkey];
      // Prompt Enhance and Image → Prompt Write use the same local model: a pick in one block shows in the other
      for (const [sel, v] of [[ggufSel, llm.gguf_model], [teSel, llm.text_encoder_name]]) if ([...sel.options].some(o => o.value === v)) sel.value = v;
      clipTypeSel.value = llm.clip_loader_type;
      const b = xb?.isOn(role) ? "extra" : llm[bkey];
      xbGroup.style.display = b === "extra" ? "flex" : "none";
      orGroup.style.display = b === "openrouter" ? "flex" : "none";
      localGroup.style.display = (b === "comfy" || b === "openrouter" || b === "custom" || b === "extra") ? "none" : "flex";
      comfyGroup.style.display = b === "comfy" ? "flex" : "none";
      customGroup.style.display = b === "custom" ? "flex" : "none";
      updateAdvVisibility();
    };
    box._fill = (orModels, keyHint) => {
      if (orModels && orModels.length) {
        orSel.innerHTML = "";
        if (!llm[mkey]) {
          const none = document.createElement("option");
          none.value = ""; none.textContent = "— choose a model —"; none.selected = true;
          orSel.appendChild(none);
        }
        for (const m of orModels) {
          const o = document.createElement("option");
          o.value = m; o.textContent = m;
          if (m === llm[mkey]) o.selected = true;
          orSel.appendChild(o);
        }
      }
      if (keyHint) keyInp.placeholder = keyHint + "  — click to replace";
    };
    box._ggufSel = ggufSel;
    box._mmprojSel = mmprojSel;
    box._teSel = teSel;
    box._clipTypeSel = clipTypeSel;
    _backendBlocks.push(box);
    return box;
  }

  const enhBlock = makeBackendBlock("text", "Prompt Enhance");
  const i2pBlock = makeBackendBlock("vision", "Image → Prompt Write");
  body.appendChild(enhBlock);
  // ctx.visionSame (only MiniMax H3 passes it): one model for both, or a separate vision model that reads the picture first
  let syncVisionSame = () => {};
  if (ctx?.visionSame) {
    const row = document.createElement("label");
    Object.assign(row.style, { display: "flex", alignItems: "center", gap: "6px", color: "#ddd", fontSize: "11px", cursor: "pointer" });
    const chk = document.createElement("input");
    chk.type = "checkbox"; chk.checked = cfg.vision_same_as_prompt === true;
    const note = document.createElement("div");
    Object.assign(note.style, { color: "#9a9a9a", fontSize: "11px", lineHeight: "1.5" });
    row.append(chk, document.createTextNode("비전도 프롬프트와 같은 모델 사용 (MiniMax H3 이미지)"));
    syncVisionSame = () => {
      note.textContent = chk.checked ? "이미지가 있으면 위의 Prompt Enhance 모델이 이미지와 글을 함께 처리합니다. 이미지를 읽을 수 있는 모델이어야 합니다."
        : "아래 비전 모델이 이미지를 먼저 분석하고, 그 글로 위의 Prompt Enhance 모델이 프롬프트를 씁니다.";
      // a local backend still needs the vision block: the mmproj file is chosen there
      const api = llm.backend_text === "openrouter" || llm.backend_text === "custom";
      i2pBlock.style.display = chk.checked && api ? "none" : "flex";
    };
    chk.addEventListener("change", () => { llm.vision_same_as_prompt = chk.checked; saveLLM(); syncVisionSame(); });
    body.append(row, note);
  }
  body.appendChild(i2pBlock);

  body.appendChild(thinkingRow(() => ["text", "vision"].filter((r) => !ctx?.extraBackend?.isOn(r)).map((r) => (llm[`backend_${r}`] === "openrouter"
    ? { backend: "openrouter", model: llm[`or_model_${r}`] }
    : { backend: llm[`backend_${r}`], role: r === "vision" ? "img_i2p" : "img_enhance", base_url: llm[`custom_base_${r}`], model: llm[`custom_model_${r}`] }))));
  body.appendChild(basaltRow());

  const advRow = document.createElement("div");
  Object.assign(advRow.style, { display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr", gap: "6px" });
  advRow.appendChild(labelRow(t("llm_lbl_gpu_layers"), makeNumberInput(llm.n_gpu_layers, -1, 999, 1, v => { llm.n_gpu_layers = v; saveLLM(); })));
  advRow.appendChild(labelRow(t("llm_lbl_ctx"), makeNumberInput(llm.n_ctx, 512, 32768, 512, v => { llm.n_ctx = v; saveLLM(); })));
  advRow.appendChild(labelRow(t("llm_lbl_max_tokens"), makeNumberInput(llm.max_tokens, 50, 4096, 50, v => { llm.max_tokens = v; saveLLM(); })));
  advRow.appendChild(labelRow(t("llm_lbl_temperature"), makeNumberInput(llm.temperature, 0, 2, 0.05, v => { llm.temperature = v; saveLLM(); })));
  advRow.appendChild(labelRow(t("llm_lbl_seed"), makeNumberInput(llm.seed, 0, 999999999, 1, v => { llm.seed = v; saveLLM(); })));
  body.appendChild(advRow);
  const nativeBox = mountNativeLLMOptions(null);   // ComfyUI native Generate Text details
  body.appendChild(nativeBox);
  // GGUF row only when a role uses Local GGUF; the native block only when a role uses ComfyUI Native
  updateAdvVisibility = () => {
    const xbe = ctx?.extraBackend;
    const bs = [xbe?.isOn("text") ? "custom" : (llm.backend_text || llm.backend || DEFAULT_BACKEND),
                xbe?.isOn("vision") ? "custom" : (llm.backend_vision || llm.backend || DEFAULT_BACKEND)];
    advRow.style.display = bs.some(b => b !== "comfy" && b !== "openrouter" && b !== "custom") ? "grid" : "none";
    nativeBox.style.display = bs.includes("comfy") ? "flex" : "none";
  };

  syncBackendBlocks();

  // Fills the local model boxes. A choice that is not in the list (none yet, a removed file, or a GGUF under ComfyUI Native)
  // shows "choose a model": no model is ever picked for the user.
  function fillLocalModels(d) {
    const fill = (sel, list, value, ask) => {
      if (!sel) return;
      const names = list || [];
      sel.innerHTML = "";
      if (ask && !names.includes(value)) {
        const o = document.createElement("option");
        o.value = ""; o.textContent = names.length ? "— choose a model —" : "— no model file found —";
        sel.appendChild(o);
      }
      for (const m of names) {
        const o = document.createElement("option");
        o.value = m; o.textContent = m;
        sel.appendChild(o);
      }
      sel.value = names.includes(value) ? value : (ask ? "" : names[0] ?? "");
    };
    for (const b of _backendBlocks) {
      fill(b._ggufSel, (d.gguf || []).filter(m => /\.gguf$/i.test(m)), llm.gguf_model, true);
      if (d.mmproj?.length) fill(b._mmprojSel, d.mmproj, llm.mmproj_file, false);
      fill(b._teSel, nativeModels(d.text_encoders), llm.text_encoder_name, true);
    }
  }
  watchLLMModels(wrap, (d) => { if (d.ok) fillLocalModels(d); });

  Promise.all([fetchModels(), fetchOrModels()]).then(([d, orModels]) => {
    if (_synced) {
      if (!llm.or_model_text && (d.or_model_text || d.or_model)) llm.or_model_text = d.or_model_text || d.or_model;
      if (!llm.or_model_vision && (d.or_model_vision || d.or_model)) llm.or_model_vision = d.or_model_vision || d.or_model;
      if (d.or_model_text || d.or_model_vision) saveLLM();
    }
    if (d._notInstalled) {
      fillLocalModels(d);   // the chosen backend stays as it is; the banner says what is missing
      for (const b of _backendBlocks) { b._fill(orModels, d.openrouter_key_hint); b._syncFromState(); }
      body.insertBefore(makeNotInstalledBanner(), body.firstChild);
      return;
    }
    fillLocalModels(d);
    if (d.clip_loader_types?.length) {
      for (const b of _backendBlocks) {
        const sel = b._clipTypeSel;
        sel.innerHTML = "";
        for (const m of d.clip_loader_types) {
          const o = document.createElement("option");
          o.value = m; o.textContent = m;
          if (m === llm.clip_loader_type) o.selected = true;
          sel.appendChild(o);
        }
      }
    }
    for (const b of _backendBlocks) { b._fill(orModels, d.openrouter_key_hint); b._syncFromState(); }
  });

  return wrap;
}

// Read-only summary of the currently applied backend/model per role — used by
// the popup so it doesn't need to duplicate the Settings UI.
export function getLLMSummary() {
  const llm = loadLLMSettings();
  const line = (backend, orModel, customModel) => backend === "openrouter"
    ? `OpenRouter · ${orModel || "(model not set)"}`
    : backend === "comfy"
    ? `ComfyUI Native · ${isNativeModel(llm.text_encoder_name) ? basename(llm.text_encoder_name) : "(model not set)"}`
    : backend === "custom"
    ? `Connect Custom · ${customModel || "(model not set)"}`
    : `Local GGUF · ${basename(llm.gguf_model) || "(model not set)"}`;
  return {
    write: line(llm.backend_vision || llm.backend || DEFAULT_BACKEND, llm.or_model_vision || llm.or_model, llm.custom_model_vision),
    enhance: line(llm.backend_text || llm.backend || DEFAULT_BACKEND, llm.or_model_text || llm.or_model, llm.custom_model_text),
  };
}

// ══════════════════════════════════════════════════════════════════════════
// Refine — revise an already-written prompt from a typed instruction, then compare
// ══════════════════════════════════════════════════════════════════════════
// Same flow as the H3 node's Prompt Refine: instruction popup → LLM → original / refined side by
// side → Re:Refine / Apply / Close. Reached from the Prompt Edit popup's Refine button and from
// the main PROMPT header's own button, so both share this one function. Overlays are fixed to the
// window so they sit above the node's own full-screen popups.
let _lastRefineInstruction = "";

function _refineOverlay() {
  const ov = document.createElement("div");
  Object.assign(ov.style, {
    position: "fixed", inset: "0", zIndex: "100000", background: "rgba(0,0,0,0.72)",
    display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "inherit",
  });
  const box = document.createElement("div");
  Object.assign(box.style, {
    background: "#1b1b1b", border: "1px solid #7612DA", borderRadius: "10px", padding: "16px",
    display: "flex", flexDirection: "column", gap: "10px", boxSizing: "border-box", color: "#ddd",
    maxHeight: "90vh",
  });
  ov.appendChild(box);
  document.body.appendChild(ov);
  return { ov, box };
}

function _refineBtn(text, bg) {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = text;
  Object.assign(b.style, {
    background: bg, color: "#fff", border: "none", borderRadius: "6px",
    padding: "8px 16px", cursor: "pointer", fontSize: "13px", fontWeight: "700",
  });
  return b;
}

function _refineTitle(text) {
  const d = document.createElement("div");
  d.textContent = text;
  Object.assign(d.style, { color: "#fff", fontSize: "14px", fontWeight: "700" });
  return d;
}

function _askRefineInstruction() {
  return new Promise(resolve => {
    const { ov, box } = _refineOverlay();
    box.style.width = "min(560px, 92vw)";
    const ta = document.createElement("textarea");
    ta.value = _lastRefineInstruction; ta.rows = 5;
    ta.placeholder = "e.g. Make it nighttime, and change the red dress to a blue coat.";
    Object.assign(ta.style, {
      background: "#2a2a2a", color: "#ddd", border: "1px solid #444", borderRadius: "6px",
      padding: "8px 10px", fontSize: "13px", fontFamily: "inherit", resize: "vertical", outline: "none",
    });
    const btnRow = document.createElement("div");
    Object.assign(btnRow.style, { display: "flex", gap: "8px", justifyContent: "flex-end" });
    const ok = _refineBtn("Refine", "#7612DA");
    const cancel = _refineBtn("Cancel", "#444");
    const done = (v) => { ov.remove(); resolve(v); };
    ok.addEventListener("click", () => done(ta.value.trim() || null));
    cancel.addEventListener("click", () => done(null));
    ta.addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) ok.click(); if (e.key === "Escape") cancel.click(); });
    btnRow.append(cancel, ok);
    box.append(_refineTitle("🔧 Refine prompt"),
      Object.assign(document.createElement("div"), { textContent: "What should change in the current prompt?" }),
      ta, btnRow);
    ta.focus();
  });
}

async function _callRefine(prompt, instruction, route = null, modelFormat = null) {
  const l = loadLLMSettings();
  const routed = route?.text?.() || null;   // a node's own LLM route (only Vertex passes one); null = the shared setting
  const mode = l.seed_mode || "randomize";
  if (mode === "randomize") l.seed = Math.floor(Math.random() * 1e15);
  else if (mode === "increment") l.seed = (l.seed || 0) + 1;
  else if (mode === "decrement") l.seed = Math.max(0, (l.seed || 0) - 1);
  saveLLMSettings({ seed: l.seed });
  const r = await fetch("/tj_studio_one/llm/enhance", {
    method: "POST", headers: { "Content-Type": "application/json", "X-TJ-Node": "1" },
    body: JSON.stringify({
      prompt, refine_instruction: instruction,
      backend: l.backend_text || l.backend || DEFAULT_BACKEND,
      or_model: l.or_model_text || l.or_model,
      custom_base: l.custom_base_text, custom_model: l.custom_model_text, custom_ctx: l.custom_ctx_text,
      gguf_model: l.gguf_model, text_encoder_name: l.text_encoder_name, clip_loader_type: l.clip_loader_type,
      n_gpu_layers: l.n_gpu_layers, n_ctx: l.n_ctx, max_tokens: l.max_tokens,
      temperature: l.temperature, seed: l.seed,
      model_format: modelFormat || l.model_format, aesthetic: l.aesthetic, extra_instructions: l.extra_instructions,
      ...nativeNums(l.backend_text || l.backend || DEFAULT_BACKEND),
      ...(routed || {}),
    }),
  });
  const d = await r.json();
  if (!d.ok) throw new Error(d.error || "error");
  return d.result;
}

/**
 * Refine result: English on the left (editable, what is applied), its Korean translation on the right (read-only,
 * written while the window is open). Resolves { action: "apply" | "again" | "close", text, ko }; `ko` is "" when the
 * English was edited after the translation (the caller then translates it again).
 */
function _showRefineResult(refined, protect, withKo = true, route = null) {
  return new Promise(resolve => {
    const { ov, box } = _refineOverlay();
    box.style.width = "min(1100px, 96vw)"; box.style.height = "min(680px, 90vh)";
    const cols = document.createElement("div");
    Object.assign(cols.style, { display: "flex", gap: "12px", flex: "1", minHeight: "0" });
    const mk = (title, text, editable) => {
      const c = document.createElement("div");
      Object.assign(c.style, { flex: "1", display: "flex", flexDirection: "column", gap: "4px", minWidth: "0", position: "relative" });
      const h = document.createElement("div");
      h.textContent = title; Object.assign(h.style, { color: "#aaa", fontSize: "12px" });
      const ta = document.createElement("textarea");
      ta.value = text; ta.readOnly = !editable;
      Object.assign(ta.style, {
        flex: "1", background: editable ? "#2a2a2a" : "#161616", color: editable ? "#fff" : "#bbb",
        border: `1px solid ${editable ? "#7612DA" : "#333"}`, borderRadius: "6px", padding: "10px",
        fontSize: "13px", fontFamily: "inherit", resize: "none", outline: "none",
      });
      c.append(h, ta); cols.appendChild(c);
      return { ta, col: c };
    };
    const en = mk("English (you can edit it before applying)", refined, true);
    const ko = mk("한국어 (번역)", "", false);
    const veil = document.createElement("div");
    Object.assign(veil.style, {
      position: "absolute", left: "0", right: "0", bottom: "0", top: "18px", display: "flex", alignItems: "center", justifyContent: "center",
      background: "rgba(0,0,0,0.6)", color: "#fff", fontSize: "12px", fontWeight: "600", borderRadius: "6px", cursor: "progress",
    });
    veil.textContent = "⏳ 번역중 (한국어로)…";
    ko.col.appendChild(veil);

    let translated = "", koOk = false;
    function translateKo() {
      veil.style.display = "flex";
      return translateText(en.ta.value, "ko", route?.translate?.() || translateLlm(), { protect })
        .then(out => { translated = out; koOk = true; editedAfter = false; ko.ta.value = out; })
        .catch(e => { ko.ta.value = "Translation failed: " + (e?.message || e); })
        .finally(() => { veil.style.display = "none"; });
    }
    let editedAfter = false;
    if (withKo) translateKo();
    else {
      // automatic translation is off for this node: a one-time translation on request
      veil.style.display = "none";
      const once = _refineBtn("EN → KO", "#7612DA");
      Object.assign(once.style, { position: "absolute", top: "40px", right: "8px", padding: "4px 10px", fontSize: "11px" });
      once.addEventListener("click", () => { once.remove(); translateKo(); });
      ko.col.appendChild(once);
    }
    en.ta.addEventListener("input", () => { editedAfter = true; });

    const btnRow = document.createElement("div");
    Object.assign(btnRow.style, { display: "flex", gap: "8px", justifyContent: "flex-end" });
    const again = _refineBtn("Re:Refine", "#7612DA");
    const apply = _refineBtn("Apply", "#2e8b57");
    const close = _refineBtn("Close", "#444");
    const done = (v) => { ov.remove(); resolve({ action: v, text: en.ta.value, ko: koOk && !editedAfter ? translated : "" }); };
    again.addEventListener("click", () => done("again"));
    apply.addEventListener("click", () => done("apply"));
    close.addEventListener("click", () => done("close"));
    btnRow.append(again, apply, close);
    box.append(_refineTitle("🔧 Prompt Refine result"), cols, btnRow);
  });
}

/**
 * Whole Refine flow on `getText()`'s prompt. `setBusy(on)` lets the caller show its own busy state;
 * `onApply(text)` receives the accepted prompt. Returns once the user applies or closes.
 */
async function runRefine({ getText, onApply, setBusy, protect, withKo, route = null, camera = null, modelFormat = null }) {
  const current = (getText() || "").trim();
  if (!current) { alert("Nothing to refine yet — write a prompt first."); return; }
  const refineCfg = loadLLMSettings();
  const missing = route?.text?.() ? "" : modelMissing(refineCfg, "text");
  if (missing) { orModelPopup(missing); return; }
  let instruction = await _askRefineInstruction();
  while (instruction) {
    _lastRefineInstruction = instruction;
    let refined;
    setBusy?.(true);
    try {
      const cam = (await camera?.llmText()) || "";
      refined = await _callRefine(cam ? `${current}\n\n${cam}` : current, instruction, route, modelFormat);
    }
    catch (e) { alert(t("llm_err_prefix") + e.message); return; }
    finally { setBusy?.(false); }
    const res = await _showRefineResult(refined, protect?.() || [], withKo ? withKo() : true, route);
    if (res.action === "apply") { onApply(res.text, res.ko); camera?.markResult(res.text); return; }
    if (res.action === "close") return;
    instruction = await _askRefineInstruction();
  }
}

// ══════════════════════════════════════════════════════════════════════════
// Popup — single merged screen
// ══════════════════════════════════════════════════════════════════════════
// systemPrompt (optional): a node's own system prompt for Prompt Enhance (a string, or a function of the current mode), sent as system_override in place of the generic
// Model Format one. Refine keeps its own instruction.
// bilingual (optional): { target: () => object holding the prompt, key: slot name (or a function), protect: () => words to keep,
// onError: (msg) => void, getMainBil: () => the KO / EN handle of the main prompt box }. With it the popup text box gets the
// KO / EN button, edits live in the field's slots, and Write / Enhance / Refine results are English with the Korean view
// written after. Nodes that do not pass it behave as before.
// route (optional, only Vertex Image passes it): { text: () => body patch | null, vision: () => body patch | null,
// translate: () => llm(system, user) | null }. A non-null patch sends that call through the node's own LLM (merged over
// the shared backend fields); null keeps the shared LLM / Translation setting. Nodes that do not pass it behave as before.
// camera (optional, see camera_control.js): its sentence goes with every Write / Enhance / Refine request.
export function attachLLMPanel({ promptExpandEl, pxTA, getModePrompt, setModePrompt, state, persist, updateCount, getPromptTA, openSettings, defaultModelFormat, systemPrompt, bilingual = null, route = null, camera = null }) {
  // Grab existing children (header row + textarea) — restructure the interior.
  const [, existingTA] = Array.from(promptExpandEl.children);
  promptExpandEl.removeChild(existingTA);

  const contentWrap = document.createElement("div");
  Object.assign(contentWrap.style, { flex: "1", display: "flex", flexDirection: "column", gap: "8px", minHeight: "0" });

  const PURPLE = "#7612DA";

  // ── Top row: image drop zone (left) + URL/model options (right) ─────────
  const topRow = document.createElement("div");
  Object.assign(topRow.style, { display: "flex", gap: "12px", flexShrink: "0", alignItems: "stretch" });

  const imgCol = document.createElement("div");
  Object.assign(imgCol.style, { display: "flex", flexDirection: "column", width: "220px", flexShrink: "0" });

  const imgDropZone = document.createElement("div");
  Object.assign(imgDropZone.style, {
    border: "none", borderRadius: "8px", padding: "6px",
    textAlign: "center", cursor: "pointer", color: "#888", fontSize: "13px",
    background: "#232323", flex: "1", display: "flex",
    alignItems: "center", justifyContent: "center", flexDirection: "column", position: "relative",
  });
  imgDropZone.textContent = t("llm_img_drop");
  const fileInput = document.createElement("input");
  fileInput.type = "file"; fileInput.accept = "image/*"; fileInput.style.display = "none";
  let _imageB64 = null;
  const imgPreview = document.createElement("img");
  Object.assign(imgPreview.style, {
    position: "absolute", inset: "0", width: "100%", height: "100%",
    objectFit: "contain", display: "none", borderRadius: "4px",
  });
  const imgClearBtn = document.createElement("button");
  imgClearBtn.type = "button"; imgClearBtn.textContent = "✕";
  Object.assign(imgClearBtn.style, {
    position: "absolute", top: "2px", right: "2px", zIndex: "2", display: "none",
    background: "rgba(0,0,0,0.7)", color: "#fff", border: "none", borderRadius: "3px",
    width: "16px", height: "16px", fontSize: "10px", cursor: "pointer", lineHeight: "1",
  });
  imgClearBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    _imageB64 = null; imgPreview.style.display = "none"; imgClearBtn.style.display = "none";
    syncButtons();
  });
  const imgGalleryBtn = document.createElement("button");
  imgGalleryBtn.type = "button"; imgGalleryBtn.textContent = "🖼"; imgGalleryBtn.title = "Load from gallery";
  Object.assign(imgGalleryBtn.style, {
    position: "absolute", bottom: "4px", left: "4px", zIndex: "2",
    background: "rgba(0,0,0,0.65)", color: "#fff", border: "none", borderRadius: "4px",
    width: "22px", height: "22px", fontSize: "12px", cursor: "pointer", padding: "0",
  });
  imgGalleryBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openImageGalleryPicker((filename) => {
      resizeAndSetImage(`/view?filename=${encodeURIComponent(filename)}&type=input`);
    }, undefined, { assets: true });
  });
  imgDropZone.appendChild(fileInput);
  imgDropZone.appendChild(imgPreview);
  imgDropZone.appendChild(imgClearBtn);
  imgDropZone.appendChild(imgGalleryBtn);
  imgDropZone.addEventListener("click", (e) => { if (e.target !== imgClearBtn && e.target !== imgGalleryBtn) fileInput.click(); });
  imgDropZone.addEventListener("dragover", e => { e.preventDefault(); imgDropZone.style.outline = `2px dashed ${PURPLE}`; });
  imgDropZone.addEventListener("dragleave", () => { imgDropZone.style.outline = "none"; });
  imgDropZone.addEventListener("drop", e => {
    e.preventDefault(); imgDropZone.style.outline = "none";
    const file = e.dataTransfer?.files?.[0];
    if (file) loadImageFile(file);
  });
  fileInput.addEventListener("change", () => { if (fileInput.files[0]) loadImageFile(fileInput.files[0]); });
  // Ctrl+V anywhere in the open popup: an image on the clipboard goes into the drop zone.
  // Plain text pastes (into the prompt box etc.) are left alone.
  promptExpandEl.addEventListener("paste", e => {
    const item = [...(e.clipboardData?.items || [])].find(i => i.kind === "file" && i.type.startsWith("image/"));
    if (!item) return;
    e.preventDefault();
    loadImageFile(item.getAsFile());
  });

  const MAX_IMG_MP = 1_000_000; // 1 MP
  function resizeAndSetImage(src) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        let w = img.naturalWidth, h = img.naturalHeight;
        const mp = w * h;
        if (mp > MAX_IMG_MP) { const scale = Math.sqrt(MAX_IMG_MP / mp); w = Math.round(w * scale); h = Math.round(h * scale); }
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        const resized = canvas.toDataURL("image/jpeg", 1.0);
        _imageB64 = resized;
        imgPreview.src = resized; imgPreview.style.display = "block";
        imgClearBtn.style.display = "block";
        syncButtons();
        resolve(resized);
      };
      img.src = src;
    });
  }
  function loadImageFile(file) {
    const reader = new FileReader();
    reader.onload = ev => resizeAndSetImage(ev.target.result);
    reader.readAsDataURL(file);
  }

  imgCol.appendChild(imgDropZone);

  // ── Right column: URL/Download, Vision Task + Back Setting, Model Format +
  //    Aesthetic, Extra Instructions — matches the reference layout. ────────
  const rightCol = document.createElement("div");
  Object.assign(rightCol.style, { flex: "1", display: "flex", flexDirection: "column", gap: "8px", minWidth: "0" });

  function selectStyle(sel) {
    Object.assign(sel.style, { background: "#2a2a2a", color: "#ddd", border: "none",
      borderRadius: "6px", padding: "8px", fontSize: "13px", width: "100%" });
    return sel;
  }
  function fieldLabel(text) {
    const l = document.createElement("div");
    l.textContent = text;
    Object.assign(l.style, { color: "#aaa", fontSize: "12px", marginBottom: "3px" });
    return l;
  }
  function fieldCol(label, control) {
    const col = document.createElement("div");
    Object.assign(col.style, { flex: "1", display: "flex", flexDirection: "column", minWidth: "0" });
    col.appendChild(fieldLabel(label));
    col.appendChild(control);
    return col;
  }
  function purpleBtn(text) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = text;
    Object.assign(b.style, {
      background: PURPLE, color: "#fff", border: "none", borderRadius: "6px",
      padding: "8px 14px", cursor: "pointer", fontSize: "13px", fontWeight: "700", whiteSpace: "nowrap",
    });
    return b;
  }

  const urlRow = document.createElement("div");
  Object.assign(urlRow.style, { display: "flex", gap: "8px" });
  const urlInput = document.createElement("input");
  urlInput.type = "text"; urlInput.placeholder = t("llm_url_placeholder");
  Object.assign(urlInput.style, {
    flex: "1", background: "#2a2a2a", color: "#ddd", border: "none",
    borderRadius: "6px", padding: "8px 10px", fontSize: "13px", minWidth: 0,
  });
  const btnDl = purpleBtn(t("llm_btn_download"));
  btnDl.addEventListener("click", async () => {
    const url = urlInput.value.trim();
    if (!url) { alert(t("llm_err_no_url")); return; }
    btnDl.textContent = t("llm_btn_downloading"); btnDl.disabled = true;
    try {
      const resp = await fetch("/tj_studio_one/llm/download_image", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }),
      });
      const d = await resp.json();
      if (!d.ok) throw new Error(d.error || "unknown error");
      await resizeAndSetImage(d.b64);
    } catch (e) { alert(t("llm_err_download") + e.message); }
    finally { btnDl.textContent = t("llm_btn_download"); btnDl.disabled = false; }
  });
  urlRow.appendChild(urlInput); urlRow.appendChild(btnDl);

  // ── Per-prompt options: Vision Task / Model Format / Aesthetic + Extra
  //    Instructions — these describe THIS prompt, not the LLM backend, so
  //    they live here rather than in ⚙ Settings. ───────────────────────────
  const llmForOptions = loadLLMSettings();
  // A node's own default Model Format is applied to its select when the panel is built; that is not a choice, so it is
  // never written to the shared settings (it used to be: whichever model panel was built last overwrote the file, and
  // every other model then asked the LLM with that model's format). Each call below sends the select's own value.
  let applyingDefault = false;
  function optSelect(key, current, placeholder) {
    const sel = selectStyle(makeSelect([current || placeholder], current,
      v => { if (applyingDefault) return; saveLLMSettings({ [key]: v }); }));
    return sel;
  }
  const vtSel = optSelect("vision_task", llmForOptions.vision_task, "Caption + Format (apply model_format below)");
  const modelFmtSel = optSelect("model_format", llmForOptions.model_format, "Universal Natural Language");
  // Model Format is saved to a GLOBAL localStorage key shared by every ONE STUDIO tool, so
  // a value picked in, say, SDXL becomes the "current" value the next time ANY node's
  // Prompt Edit opens — comparing against the generic "Universal Natural Language" fallback
  // to decide whether to apply a node's own fixed default silently failed whenever the
  // global value happened to be some OTHER tool's format instead. Track "did the user touch
  // it in THIS panel instance" directly so each fresh node always gets its own default,
  // regardless of what an earlier session/tool left in the shared setting.
  let modelFormatTouched = false, suppressModelFormatTouch = false;
  modelFmtSel.addEventListener("change", () => { if (!suppressModelFormatTouch) modelFormatTouched = true; });
  const aestheticSel = optSelect("aesthetic", llmForOptions.aesthetic, "None (no aesthetic injection)");

  const settingsBtn = purpleBtn(t("llm_settings_btn"));
  settingsBtn.addEventListener("click", () => openSettings?.());

  const row2 = document.createElement("div");
  Object.assign(row2.style, { display: "flex", gap: "8px", alignItems: "flex-end" });
  row2.appendChild(fieldCol(t("llm_lbl_vision_task"), vtSel));
  row2.appendChild(settingsBtn);

  const row3 = document.createElement("div");
  Object.assign(row3.style, { display: "flex", gap: "8px" });
  row3.appendChild(fieldCol(t("llm_lbl_model_format"), modelFmtSel));
  row3.appendChild(fieldCol(t("llm_lbl_aesthetic"), aestheticSel));

  const extraInstrTA = document.createElement("textarea");
  extraInstrTA.value = llmForOptions.extra_instructions || "";
  extraInstrTA.rows = 2;
  Object.assign(extraInstrTA.style, {
    background: "#2a2a2a", color: "#ddd", border: "none",
    borderRadius: "6px", padding: "8px 10px", fontSize: "13px", width: "100%",
    boxSizing: "border-box", resize: "none", fontFamily: "inherit", flex: "1",
  });
  extraInstrTA.addEventListener("input", () => saveLLMSettings({ extra_instructions: extraInstrTA.value }));
  const extraCol = document.createElement("div");
  Object.assign(extraCol.style, { display: "flex", flexDirection: "column", flex: "1", minHeight: "0" });
  extraCol.appendChild(fieldLabel(t("llm_lbl_extra_instructions")));
  extraCol.appendChild(extraInstrTA);

  // ── Seed + seed control — per-run, so it lives here (not in ⚙ Settings) ──
  const seedInput = document.createElement("input");
  seedInput.type = "number"; seedInput.min = "0"; seedInput.step = "1";
  seedInput.value = llmForOptions.seed ?? 0;
  Object.assign(seedInput.style, {
    background: "#2a2a2a", color: "#ddd", border: "none",
    borderRadius: "6px", padding: "8px 10px", fontSize: "13px", width: "100%", boxSizing: "border-box",
  });
  seedInput.addEventListener("input", () => {
    saveLLMSettings({ seed: parseInt(seedInput.value, 10) || 0 });
  });
  const seedModeSel = selectStyle(makeSelect(
    ["Random", "Fixed", "+1", "-1"],
    { randomize: "Random", fixed: "Fixed", increment: "+1", decrement: "-1" }[llmForOptions.seed_mode || "randomize"],
    (label) => {
      const mode = { Random: "randomize", Fixed: "fixed", "+1": "increment", "-1": "decrement" }[label];
      saveLLMSettings({ seed_mode: mode });
    }
  ));
  function applySeedControl() {
    const l = loadLLMSettings();
    const mode = l.seed_mode || "randomize";
    if (mode === "randomize") l.seed = Math.floor(Math.random() * 1e15);
    else if (mode === "increment") l.seed = (l.seed || 0) + 1;
    else if (mode === "decrement") l.seed = Math.max(0, (l.seed || 0) - 1);
    saveLLMSettings({ seed: l.seed });
    seedInput.value = l.seed;
    return l.seed;
  }
  const seedRow = document.createElement("div");
  Object.assign(seedRow.style, { display: "flex", gap: "8px", flexShrink: "0" });
  seedRow.appendChild(fieldCol(t("llm_lbl_seed"), seedInput));
  seedRow.appendChild(fieldCol(t("llm_lbl_seed_mode"), seedModeSel));

  rightCol.appendChild(urlRow);
  rightCol.appendChild(row2);
  rightCol.appendChild(row3);
  rightCol.appendChild(extraCol);
  rightCol.appendChild(seedRow);

  topRow.appendChild(imgCol);
  topRow.appendChild(rightCol);

  function fillOptionSelects(d) {
    const l = loadLLMSettings();
    const fill = (sel, list, key) => {
      if (!list?.length) return;
      sel.innerHTML = "";
      for (const v of list) {
        const o = document.createElement("option");
        o.value = v; o.textContent = v;
        if (v === l[key]) o.selected = true;
        sel.appendChild(o);
      }
    };
    fill(vtSel, d.vision_tasks, "vision_task");
    fill(modelFmtSel, d.model_formats, "model_format");
    fill(aestheticSel, d.aesthetics, "aesthetic");
    // Per-node fixed Model Format default (e.g. "Qwen Image 2.1 (T2I)") — applied here,
    // right after the real option list lands, instead of the caller guessing when the
    // async fetch above has resolved. Never overwrites a value the user touched in THIS
    // panel instance (see modelFormatTouched above for why that's not the same as
    // comparing against the shared/global current value).
    applyDefaultFormat(false);
  }
  // defaultModelFormat may be a function of the node's current mode (H3 Image Generator: T2I / R2I).
  // `force` (a mode switch) sets it even after the user picked another format by hand.
  function applyDefaultFormat(force) {
    const want = typeof defaultModelFormat === "function" ? defaultModelFormat() : defaultModelFormat;
    if (want && (force || !modelFormatTouched)
        && [...modelFmtSel.options].some(o => o.value === want)) {
      suppressModelFormatTouch = true; applyingDefault = true;
      modelFmtSel.value = want;
      modelFmtSel.dispatchEvent(new Event("change", { bubbles: true }));
      suppressModelFormatTouch = false; applyingDefault = false;
    }
  }
  fetchModels().then(fillOptionSelects);

  // ── Prompt textarea (reused) + busy overlay ──────────────────────────────
  const taWrap = document.createElement("div");
  Object.assign(taWrap.style, { flex: "1", display: "flex", position: "relative", minHeight: "0" });
  existingTA.style.borderRadius = "6px";
  existingTA.style.flex = "1";
  const busyOv = _makeBusyOverlay("");
  // KO / EN button on the popup's text box (the box then edits the field's slots directly)
  const bilKey = () => (typeof bilingual?.key === "function" ? bilingual.key() : bilingual?.key);
  const bil = bilingual ? attachBilingual(existingTA, { ...bilingual, persist: () => persist?.(), onInput: () => syncButtons() }) : null;
  taWrap.appendChild(bil ? bil.el : existingTA);
  taWrap.appendChild(busyOv);

  // What the main prompt box shows after the popup changed the prompt.
  function syncMain(text) {
    if (bil) { bilingual.getMainBil?.()?.refresh(); return; }
    const pta = getPromptTA?.(); if (pta) pta.value = text;
  }
  // A Write / Enhance / Refine result is English; its Korean view is written right after (not waited for).
  // ── Prompt history: keep what the USER typed before a model replaces it; model results are marked so they never get kept ──
  const hNode = () => nodeKeyOf(promptExpandEl);
  const shownText = () => (bil ? fieldText(bilingual.target(), bilKey()) : getModePrompt(state.mode)) || "";
  function recordUser() { return recordPrompt(hNode(), bil ? (existingTA.value || shownText()) : shownText(), state.mode); }
  // a history entry goes into the prompt (English slot, or the Korean slot when it is Korean)
  function loadPrompt(text) {
    unmark(hNode(), text);
    if (!bil) { setModePrompt(state.mode, text); const pta = getPromptTA?.(); if (pta) pta.value = text; existingTA.value = text; pxTA.value = text; persist?.(); updateCount?.(); syncButtons(); return; }
    const o = bilingual.target(), k = bilKey();
    if (hasHangul(text)) { o[k] = ""; o[koKey(k)] = text; o[newestKey(k)] = "ko"; fieldSetView(o, k, "ko"); }
    else { fieldSetBoth(o, k, text, ""); fieldSetView(o, k, "en"); }
    bil.refresh(); syncMain(text); persist?.(); updateCount?.(); syncButtons();
  }
  function setResult(text, ko = "") {
    markMachine(hNode(), text, ko);
    if (!bil) { existingTA.value = text; return; }
    const o = bilingual.target(), k = bilKey();
    fieldSetBoth(o, k, text, ko);
    fieldSetView(o, k, "en");
    bil.refresh(); syncMain(text); persist?.();
    if (!String(text || "").trim() || String(ko || "").trim() || !useKoFor(promptExpandEl)) return;
    fieldFill(o, k, "ko", route?.translate?.() || translateLlm(), { protect: bilingual.protect?.() || [] })
      .then(() => { persist?.(); bil.refresh(); syncMain(text); })
      .catch(() => { /* the KO / EN button writes it later */ });
  }
  function setBusy(on, label) {
    if (label) busyOv._setLabel(label);
    busyOv.style.display = on ? "flex" : "none";
    existingTA.disabled = on;
  }

  // ── Action buttons — one row: Image Write / Prompt Enhance / APPLY ────────
  const actionRow = document.createElement("div");
  Object.assign(actionRow.style, { display: "flex", gap: "10px", flexShrink: "0" });

  const btnWrite = purpleBtn("🖼 " + t("llm_btn_analyze_write"));
  btnWrite.style.flex = "1";
  const btnEnhance = purpleBtn(t("llm_btn_enhance"));
  btnEnhance.style.flex = "1";
  const btnRefine = purpleBtn(t("llm_btn_refine"));
  btnRefine.style.flex = "1";
  const applyBtn = purpleBtn(t("llm_btn_apply"));
  applyBtn.style.flex = "1";

  // Four equal buttons: Image → Prompt Write / Prompt Enhance / Refine / APPLY.
  // Image -> Prompt Write works from the image alone, unless this box is ticked: then the text already in the prompt box is merged in.
  const writeCol = document.createElement("div");
  Object.assign(writeCol.style, { flex: "1", display: "flex", flexDirection: "column", gap: "4px", minWidth: "0" });
  btnWrite.style.flex = "1";
  const useExistingLabel = document.createElement("label");
  Object.assign(useExistingLabel.style, { display: "flex", alignItems: "center", gap: "5px", color: "#aaa", fontSize: "11px", cursor: "pointer" });
  const useExistingChk = document.createElement("input");
  useExistingChk.type = "checkbox";
  useExistingChk.checked = loadLLMSettings().write_use_existing === true;
  useExistingChk.addEventListener("change", () => saveLLMSettings({ write_use_existing: useExistingChk.checked }));
  useExistingLabel.append(useExistingChk, document.createTextNode(t("llm_chk_use_existing")));
  writeCol.append(btnWrite, useExistingLabel);
  actionRow.appendChild(writeCol); actionRow.appendChild(btnEnhance); actionRow.appendChild(btnRefine); actionRow.appendChild(applyBtn);
  const btnHistory = historyButton(btnRefine, hNode, (text) => loadPrompt(text));
  btnHistory.style.flex = "0 0 auto";
  actionRow.appendChild(btnHistory);

  function syncButtons() {
    btnWrite.disabled = !_imageB64;
    btnWrite.style.opacity = _imageB64 ? "1" : "0.45";
    const hasText = existingTA.value.trim().length > 0;
    btnEnhance.disabled = !hasText;
    btnEnhance.style.opacity = hasText ? "1" : "0.45";
    btnRefine.disabled = !hasText;
    btnRefine.style.opacity = hasText ? "1" : "0.45";
  }
  existingTA.addEventListener("input", syncButtons);

  // APPLY pushes text into the main prompt WITHOUT closing — the popup
  // header's own ✓ (defined by the caller) applies AND closes together.
  function applyNow() {
    const text = existingTA.value;
    if (bil) { persist?.(); syncMain(text); updateCount?.(); return; }   // the popup box already edits the field's slots
    setModePrompt(state.mode, text);
    const pta = getPromptTA?.(); if (pta) pta.value = text;
    pxTA.value = text;
    if (persist) persist();
    if (updateCount) updateCount();
  }
  applyBtn.addEventListener("click", applyNow);

  // ── Footer: currently applied backend + Enhance/Vision model ─────────────
  const footerBar = document.createElement("div");
  Object.assign(footerBar.style, {
    display: "flex", gap: "16px", flexShrink: "0", flexWrap: "wrap",
    fontSize: "11px", color: "#888", padding: "2px 2px 0",
  });
  const footerBackend = document.createElement("span");
  const footerEnhance = document.createElement("span");
  const footerVision = document.createElement("span");
  footerBar.appendChild(footerBackend);
  footerBar.appendChild(footerEnhance);
  footerBar.appendChild(footerVision);

  function refreshFooter() {
    const l = loadLLMSettings();
    const backendLabel = backendName;
    const s = getLLMSummary();
    footerBackend.textContent = "적용 방식 — " + t("llm_tab_i2p") + ": " + backendLabel(l.backend_vision || l.backend || DEFAULT_BACKEND)
      + " · " + t("llm_lbl_enhance_backend") + ": " + backendLabel(l.backend_text || l.backend || DEFAULT_BACKEND);
    footerEnhance.textContent = t("llm_tab_enhance") + " " + t("llm_lbl_model") + ": " + s.enhance;
    footerVision.textContent = t("llm_tab_i2p") + " " + t("llm_lbl_model") + ": " + s.write;
  }

  // ── Debug log — shows exactly what was sent to the LLM (system/instruction
  //    text + raw output) so Model Format/Aesthetic/Vision Task can actually
  //    be confirmed, not just assumed. ───────────────────────────────────────
  const debugToggleBtn = document.createElement("button");
  debugToggleBtn.type = "button"; debugToggleBtn.textContent = t("llm_btn_show_log");
  Object.assign(debugToggleBtn.style, {
    alignSelf: "flex-start", background: "transparent", color: "#888", border: "none",
    fontSize: "11px", cursor: "pointer", textDecoration: "underline", padding: "0", flexShrink: "0",
  });
  const debugPre = document.createElement("pre");
  Object.assign(debugPre.style, {
    display: "none", background: "#111", color: "#9c9", border: "1px solid #333",
    borderRadius: "6px", padding: "8px", fontSize: "10px", lineHeight: "1.4",
    maxHeight: "160px", overflow: "auto", whiteSpace: "pre-wrap", flexShrink: "0", margin: "0",
  });
  let _lastDebug = "";
  debugToggleBtn.addEventListener("click", () => {
    const show = debugPre.style.display === "none";
    debugPre.style.display = show ? "block" : "none";
    debugPre.textContent = _lastDebug || t("llm_no_log_yet");
  });
  function setLastDebug(text) {
    _lastDebug = text || "";
    if (debugPre.style.display !== "none") debugPre.textContent = _lastDebug || t("llm_no_log_yet");
  }

  contentWrap.appendChild(topRow);
  contentWrap.appendChild(actionRow);
  contentWrap.appendChild(taWrap);
  contentWrap.appendChild(footerBar);
  contentWrap.appendChild(debugToggleBtn);
  contentWrap.appendChild(debugPre);
  promptExpandEl.appendChild(contentWrap);

  // ── Image → Prompt Write: sends the image + (if any) the text already in
  //    the box as context, and asks for ONE integrated rewrite — never a
  //    plain append. ──────────────────────────────────────────────────────
  async function doWrite() {
    if (!_imageB64) return;
    recordUser();
    applySeedControl();
    const llm = loadLLMSettings();
    const routed = route?.vision?.() || null;
    const missing = routed ? "" : modelMissing(llm, "vision");
    if (missing) { orModelPopup(missing); return; }
    const existingText = useExistingChk.checked ? existingTA.value.trim() : "";
    let contextInstruction = existingText
      ? `The user has already written this description — use it as context and produce ONE integrated, polished prompt that incorporates it with what you see in the image. Rewrite it as a single cohesive prompt; do not simply append your description after it.\n\nExisting text:\n${existingText}`
      : "";
    if (llm.extra_instructions) contextInstruction += (contextInstruction ? "\n\n" : "") + llm.extra_instructions;
    btnWrite.disabled = true; setBusy(true, t("llm_busy_write"));
    try {
      const cam = (await camera?.llmText()) || "";
      if (cam) contextInstruction += (contextInstruction ? "\n\n" : "") + cam;
      const r = await fetch("/tj_studio_one/llm/image_to_prompt", {
        method: "POST", headers: { "Content-Type": "application/json", "X-TJ-Node": "1" },
        body: JSON.stringify({
          image_b64: _imageB64,
          backend: llm.backend_vision || llm.backend || DEFAULT_BACKEND,
          or_model: llm.or_model_vision || llm.or_model,
          custom_base: llm.custom_base_vision,
          custom_model: llm.custom_model_vision,
          custom_ctx: llm.custom_ctx_vision,
          gguf_model: llm.gguf_model,
          mmproj_file: llm.mmproj_file,
          text_encoder_name: llm.text_encoder_name,
          clip_loader_type: llm.clip_loader_type,
          vision_task: llm.vision_task,
          model_format: modelFmtSel.value || llm.model_format,
          aesthetic: llm.aesthetic,
          custom_instruction: contextInstruction,
          n_gpu_layers: llm.n_gpu_layers,
          n_ctx: llm.n_ctx,
          max_tokens: llm.max_tokens,
          temperature: llm.temperature,
          seed: llm.seed,
          ...nativeNums(llm.backend_vision || llm.backend || DEFAULT_BACKEND),
          ...(routed || {}),
        }),
      });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "error");
      setResult(d.result);
      camera?.markResult(d.result);
      setLastDebug(d.debug_thought);
      syncButtons();
    } catch (e) { alert(t("llm_err_prefix") + e.message); }
    finally { setBusy(false); syncButtons(); }
  }
  btnWrite.addEventListener("click", doWrite);

  // ── Prompt Enhance: dumbs the current text into a better prompt, in place ──
  async function doEnhance() {
    const sysPrompt = typeof systemPrompt === "function" ? systemPrompt() : systemPrompt;   // may depend on the current mode
    const prompt = existingTA.value.trim();
    if (!prompt) return;
    recordUser();
    applySeedControl();
    const llm = loadLLMSettings();
    const routed = route?.text?.() || null;
    const missing = routed ? "" : modelMissing(llm, "text");
    if (missing) { orModelPopup(missing); return; }
    btnEnhance.disabled = true; setBusy(true, t("llm_busy_enhance"));
    try {
      const cam = (await camera?.llmText()) || "";
      const r = await fetch("/tj_studio_one/llm/enhance", {
        method: "POST", headers: { "Content-Type": "application/json", "X-TJ-Node": "1" },
        body: JSON.stringify({
          prompt: cam ? `${prompt}\n\n${cam}` : prompt,
          backend: llm.backend_text || llm.backend || DEFAULT_BACKEND,
          or_model: llm.or_model_text || llm.or_model,
          custom_base: llm.custom_base_text,
          custom_model: llm.custom_model_text,
          custom_ctx: llm.custom_ctx_text,
          gguf_model: llm.gguf_model,
          text_encoder_name: llm.text_encoder_name,
          clip_loader_type: llm.clip_loader_type,
          n_gpu_layers: llm.n_gpu_layers,
          n_ctx: llm.n_ctx,
          max_tokens: llm.max_tokens,
          temperature: llm.temperature,
          seed: llm.seed,
          model_format: modelFmtSel.value || llm.model_format,
          aesthetic: llm.aesthetic,
          extra_instructions: llm.extra_instructions,
          ...nativeNums(llm.backend_text || llm.backend || DEFAULT_BACKEND),
          ...(sysPrompt ? { system_override: sysPrompt } : {}),
          ...(routed || {}),
        }),
      });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "error");
      setResult(d.result);
      camera?.markResult(d.result);
      setLastDebug(d.debug_thought);
      syncButtons();
    } catch (e) { alert(t("llm_err_prefix") + e.message); }
    finally { setBusy(false); syncButtons(); }
  }
  btnEnhance.addEventListener("click", doEnhance);

  // Refine inside Prompt Edit works on the popup's own text; the accepted result lands back in it.
  btnRefine.addEventListener("click", () => { recordUser(); runRefine({
    modelFormat: modelFmtSel.value,
    getText: () => existingTA.value,
    onApply: (text, ko) => { setResult(text, ko); syncButtons(); },
    protect: () => bilingual?.protect?.() || [],
    withKo: () => useKoFor(promptExpandEl),
    route, camera,
    setBusy: (on) => { btnRefine.disabled = on; setBusy(on, t("llm_busy_refine")); if (!on) syncButtons(); },
  }); });

  // Same Refine for the main PROMPT box (no Prompt Edit needed): reads/writes the current mode's prompt.
  let mainBusyOv = null;
  function setMainBusy(on, label = "Prompt: Refine. The results window will appear shortly.") {
    const pta = getPromptTA?.(); if (!pta?.parentElement) return;
    if (!mainBusyOv) {
      mainBusyOv = _makeBusyOverlay(label);
      pta.parentElement.style.position = "relative";
      pta.parentElement.appendChild(mainBusyOv);
    }
    if (on) mainBusyOv._setLabel(label);
    Object.assign(mainBusyOv.style, { inset: "auto", top: pta.offsetTop + "px", left: pta.offsetLeft + "px",
      width: pta.offsetWidth + "px", height: pta.offsetHeight + "px", borderRadius: "6px", display: on ? "flex" : "none" });
    pta.disabled = on;
  }
  function refineMain() {
    recordUser();
    return runRefine({
      route, camera, modelFormat: modelFmtSel.value,
      setBusy: setMainBusy,
      protect: () => bilingual?.protect?.() || [],
      withKo: () => useKoFor(promptExpandEl),
      getText: () => (bil ? fieldText(bilingual.target(), bilKey()) : getModePrompt(state.mode)),   // what the box shows: Korean or English
      onApply: (text, ko) => {
        if (bil) { setResult(text, ko); syncButtons(); if (updateCount) updateCount(); return; }
        markMachine(hNode(), text, ko);
        setModePrompt(state.mode, text);
        const pta = getPromptTA?.(); if (pta) pta.value = text;
        pxTA.value = text; existingTA.value = text;
        if (persist) persist();
        if (updateCount) updateCount();
        syncButtons();
      },
    });
  }

  // Prompt Enhance for the main PROMPT box: what the box shows goes in, the result comes back into it.
  async function enhanceMain() {
    const text = (bil ? fieldText(bilingual.target(), bilKey()) : getModePrompt(state.mode)) || "";
    if (!text.trim()) { alert("Nothing to enhance yet — write a prompt first."); return; }
    existingTA.value = text;
    recordPrompt(hNode(), text, state.mode);
    setMainBusy(true, "Prompt: Enhance…");
    try {
      await doEnhance();
      if (!bil) { setModePrompt(state.mode, existingTA.value); const pta = getPromptTA?.(); if (pta) pta.value = existingTA.value; }
      persist?.(); updateCount?.();
    } finally { setMainBusy(false); }
  }

  // ── Show hook ─────────────────────────────────────────────────────────────
  promptExpandEl._tj_llm_onshow = () => {
    if (bil) bil.refresh(); else existingTA.value = getModePrompt(state.mode);
    refreshFooter();
    syncButtons();
    const l = loadLLMSettings();
    extraInstrTA.value = l.extra_instructions || "";
    seedInput.value = l.seed ?? 0;
    debugPre.style.display = "none";
    setLastDebug("");
  };
  refreshFooter();

  // Exposes the same Prompt Enhance call `btnEnhance` triggers, for callers that want to
  // run it programmatically (e.g. an "Auto Enhance before Generate" checkbox) instead of
  // only from inside the expand overlay's own UI. Piloted on Qwen Image 2.1 first, meant
  // to be reused by every other ONE STUDIO image tool afterwards — additive return value,
  // existing callers that ignore it are unaffected.
  return { enhance: doEnhance, enhanceMain, refine: refineMain, loadPrompt, recordUser, syncFormat: () => applyDefaultFormat(true) };
}

// Building blocks for a node's own Prompt Edit (H3 Image Generator: minimax/ui_image_prompt_edit_minimax.js).
// Same functions this panel uses; nothing about attachLLMPanel changes.
export const llmPanelParts = {
  loadLLMSettings, saveLLMSettings, fetchModels, makeSelect, makeBusyOverlay: _makeBusyOverlay,
  runRefine, nativeNums, backendName, DEFAULT_BACKEND, modelMissing,
};
