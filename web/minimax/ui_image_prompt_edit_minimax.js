// ui_image_prompt_edit_minimax.js — MiniMax H3 Image Generator's own "🔍 Prompt Edit" (T2I / R2I).
//
// Replaces the shared image-node popup (attachLLMPanel) for this mode only. Keeps what that popup had
// (image / URL analysis → Prompt Write, Vision Task, ⚙ LLM settings, Aesthetic, Extra Instructions,
// LLM seed, Prompt Enhance, Refine, APPLY, KO / EN, backend footer, request log) and makes it H3 Image
// specific:
//   • T2I / R2I switch in the header; the Model Format is fixed by it ("MiniMax H3 Image (T2I)/(R2I)",
//     h3_image_formats.json) and sent with each request — the shared Model Format setting is not touched.
//   • R2I references in the popup: Files / Gallery (the left menu's <Picture N> slots) or Asset Library
//     (assets / a project). Clicking a reference inserts its <Picture N> / @token at the cursor; typing "@"
//     lists the library references.
//   • Enhance / Write / Refine are told which references exist and how to name them.
// Library references are resolved at Generate (resolveLibraryRefs): @tokens become <Picture N> and the
// asset files are copied into input/ for the LoadImage slots, so the graph is the same as with files.
import { api } from "../../../scripts/api.js";
import { C, BRAND, el, clear, normalizeAssetRef } from "./core_minimax.js";
import { t } from "../shared/i18n.js";
import { llmPanelParts, getLLMSummary } from "../shared/llm_panel.js";
import { openImageGalleryPicker } from "../shared/ui_image_gallery_picker.js";
import { attachBilingual } from "../shared/bilingual_ui.js";
import { fieldSetBoth, fieldSetView, fieldFill, fieldText, hasHangul, koKey, newestKey } from "../shared/bilingual.js";
import { recordPrompt, markMachine, unmark, historyButton } from "../shared/prompt_history.js";
import { translateLlm } from "../shared/translate_config.js";
import { useKoFor } from "../shared/ko_setting.js";
import { orModelPopup } from "../shared/or_model_guard.js";
import { mountLibraryRefs, emptyAssetRef, sourceToggle, assetRefActive } from "../shared/reflib_refpanel.js";
import { libraryContextCached } from "../shared/reflib_llm.js";
import { attachAtComplete } from "../shared/reflib_at.js";
import { reflib } from "../shared/reflib_api.js";

const { loadLLMSettings, saveLLMSettings, fetchModels, makeSelect, makeBusyOverlay, runRefine, nativeNums, backendName, DEFAULT_BACKEND, modelMissing } = llmPanelParts;

export const H3_IMAGE_FORMATS = { t2i: "MiniMax H3 Image (T2I)", ref2i: "MiniMax H3 Image (R2I)" };
const MAX_REFS = 9;
const subModeOf = (state) => state.imageGenMode === "ref2i" ? "ref2i" : "t2i";

/** The library references R2I uses, or null when it uses the file slots. */
export function imageLibraryRef(state) {
  return state.imgRefSource === "library" && assetRefActive(state.imgAssetRef, "reference") ? state.imgAssetRef : null;
}

/** How many references R2I will send (files, or the library's image count once resolved; -1 = library, unknown yet). */
export function imageRefCount(state) {
  if (state.imgRefSource === "library") return imageLibraryRef(state) ? -1 : 0;
  return (state.imgRefImages || []).filter(Boolean).length;
}

// The R2I system prompt (Model Format "MiniMax H3 Image (R2I)") writes <Picture N>, so the LLM always works
// with tags: library @tokens are turned into their <Picture N> before the request and back afterwards
// (the box keeps the asset names; Generate resolves them again in whatever order the assets are then).
const TOKEN_END = "(?![\\w\\uAC00-\\uD7A3])";
const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** [{ token: "@name", label: "<Picture 1>" | "<Picture 2> <Picture 3>", name, category }] for R2I library refs, or null. */
export async function libraryTagMap(state) {
  const ref = subModeOf(state) === "ref2i" ? imageLibraryRef(state) : null;
  if (!ref) return null;
  const rep = await reflib.resolve(ref.project ? { mode: "project", project: ref.project, prompt: "" } : { mode: "assets", assets: ref.ids || [], prompt: "" });
  if (!rep?.attached) throw new Error(`${rep?.code || "ERROR"}: ${rep?.detail || "could not resolve the library references"}`);
  const bad = rep.attached.find(a => a.kind !== "image" && !(Array.isArray(a.members) && a.members.length));
  if (bad) throw new Error(`asset #${bad.id} (${bad.name}) is a ${bad.kind} — Reference to Image takes images only.`);
  return rep.attached.map(a => ({ token: `@${a.mention || a.alias || a.id}`, label: a.label, name: a.name, category: a.category, id: a.id, members: a.members || null }));
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
/** One picture as a ≤1 MP JPEG data URI plus its exact W:H ratio. */
function loadPicture(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const W = img.naturalWidth, H = img.naturalHeight, g = gcd(W, H) || 1;
      let w = W, h = H;
      if (w * h > 1_000_000) { const s = Math.sqrt(1_000_000 / (w * h)); w = Math.round(w * s); h = Math.round(h * s); }
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      cv.getContext("2d").drawImage(img, 0, 0, w, h);
      resolve({ b64: cv.toDataURL("image/jpeg", 0.92), aspect: `${W / g}:${H / g}` });
    };
    img.onerror = () => reject(new Error("a reference picture could not be loaded"));
    img.src = url;
  });
}
/** R2I reference pictures in <Picture N> order: [{ label, b64, aspect }]. */
export async function referencePictures(state, map) {
  const out = [];
  if (map?.length) {
    for (const m of map) {
      const labels = m.label.match(/<[^>]+>/g) || [];
      const ids = m.members?.length ? m.members.map(x => (typeof x === "object" ? x.id : x)) : [m.id];
      for (let i = 0; i < ids.length; i++) out.push({ label: labels[i] || `<Picture ${out.length + 1}>`, ...(await loadPicture(reflib.fileUrl({ id: ids[i] }))) });
    }
    return out;
  }
  const files = (state.imgRefImages || []).filter(Boolean).slice(0, MAX_REFS);
  for (let i = 0; i < files.length; i++) {
    out.push({ label: `<Picture ${i + 1}>`, ...(await loadPicture(api.apiURL(`/view?filename=${encodeURIComponent(files[i])}&type=input`))) });
  }
  return out;
}

export function tokensToTags(text, map) {
  if (!map) return text;
  let out = String(text || "");
  for (const m of [...map].sort((a, b) => b.token.length - a.token.length)) out = out.replace(new RegExp(escRe(m.token) + TOKEN_END, "g"), m.label);
  return out;
}
export function tagsToTokens(text, map) {
  if (!map) return text;
  let out = String(text || "");
  for (const m of map) if ((m.label.match(/</g) || []).length === 1) out = out.split(m.label).join(m.token);   // an image set keeps its tags
  return out;
}

/**
 * R2I Enhance input in the shape the official "MiniMax H3 Image (R2I)" system prompt reads: one Reference
 * Media part per <Picture N> (the text route sends no pixels, so each part says what the picture is), then
 * the User Editing Instruction (JSON string) and the User Aspect Ratio Selection. On this route the server
 * swaps in that system prompt whole, so Extra Instructions only reach the model through this text.
 */
export function r2iUserText(instruction, state, map, extra = "", seen = null) {
  const parts = [];
  if (seen?.length) {   // local vision: each picture was read first, its description goes in place of the pixels
    for (const p of seen) parts.push(`Reference Media: ${p.label}, aspect_ratio ${p.aspect || "unavailable"}. (What the picture shows: ${p.text})`);
  } else if (map?.length) {
    for (const m of map) for (const label of m.label.match(/<[^>]+>/g) || []) {
      parts.push(`Reference Media: ${label}, aspect_ratio unavailable. (Image pixels are not attached on this route; `
        + `it shows: ${m.name}${m.category ? `, ${m.category}` : ""}.)`);
    }
  } else {
    const n = (state.imgRefImages || []).filter(Boolean).length;
    for (let i = 1; i <= n; i++) parts.push(`Reference Media: <Picture ${i}>, aspect_ratio unavailable. (Image pixels are not attached on this route.)`);
  }
  if (String(extra || "").trim()) parts.push(`Additional user notes: ${extra.trim()}`);
  parts.push(`User Editing Instruction: ${JSON.stringify(instruction)}`);
  const ar = String(state.imgAspect || "").match(/\d+\s*:\s*\d+/)?.[0]?.replace(/\s/g, "");
  parts.push(`User Aspect Ratio Selection: ${ar || "adaptive"}`);
  return parts.join("\n");
}

/** The text block that tells the LLM which references the prompt may name. "" for T2I / no references. */
export async function referenceContext(state, map = undefined) {
  if (subModeOf(state) !== "ref2i") return "";
  if (state.imgRefSource === "library") {
    if (map === undefined) map = await libraryTagMap(state);
    if (!map?.length) return "";
    return "Reference images attached, in this order (refer to each one ONLY with its tag, written exactly like that):\n"
      + map.map(m => `${m.label} = ${m.name}${m.category ? ` (${m.category})` : ""}`).join("\n");
  }
  const n = (state.imgRefImages || []).filter(Boolean).length;
  if (!n) return "";
  const tags = Array.from({ length: n }, (_, i) => `<Picture ${i + 1}>`).join(", ");
  return `Reference images attached, in this order: ${tags}. Refer to each one ONLY with its tag, written exactly like that. `
    + `Do not invent tags beyond <Picture ${n}>.`;
}

async function uploadAssetFile(id, updated) {
  const r = await fetch(reflib.fileUrl({ id, updated }));
  if (!r.ok) throw new Error(`asset #${id}: file could not be read (${r.status})`);
  const blob = await r.blob();
  const ext = (blob.type.split("/")[1] || "png").replace("jpeg", "jpg").replace(/[^a-z0-9]/g, "") || "png";
  const fd = new FormData();
  fd.append("image", new File([blob], `h3img_asset_${id}.${ext}`, { type: blob.type || "image/png" }));
  fd.append("subfolder", ""); fd.append("type", "input"); fd.append("overwrite", "true");
  const up = await api.fetchApi("/upload/image", { method: "POST", body: fd });
  const d = await up.json();
  if (!d?.name) throw new Error(`asset #${id}: upload to input failed`);
  return d.subfolder ? `${d.subfolder}/${d.name}` : d.name;
}

/**
 * Generate-time resolve for R2I with Asset Library references: @tokens → <Picture N> (the library's own
 * rule: images in attach order, an image set takes one number per member) and every picture copied into
 * input/. Returns null when R2I uses the file slots.
 * @returns {Promise<null | { prompt, refImages, refImageMps, ids }>}
 */
export async function resolveLibraryRefs(state, prompt) {
  const ref = imageLibraryRef(state);
  if (!ref) return null;
  const body = ref.project ? { mode: "project", project: ref.project, prompt }
    : { mode: "assets", assets: ref.ids || [], prompt };
  const rep = await reflib.resolve(body);
  if (!rep?.ok && !rep?.attached) throw new Error(`${rep?.code || "ERROR"}: ${rep?.detail || "could not resolve the library references"}`);
  const blocking = (rep.errors || []).find(e => e.code !== "NOT_ATTACHED");
  if (blocking) throw new Error(`${blocking.code}: ${blocking.message}`);
  const files = [];
  for (const a of rep.attached || []) {
    if (a.kind === "image") files.push(await uploadAssetFile(a.id));
    else if (Array.isArray(a.members) && a.members.length) {
      for (const m of a.members) files.push(await uploadAssetFile(typeof m === "object" ? m.id : m));
    } else throw new Error(`asset #${a.id} (${a.name}) is a ${a.kind} — Reference to Image takes images only.`);
  }
  if (!files.length) throw new Error("The Asset Library references are empty.");
  if (files.length > MAX_REFS) throw new Error(`${files.length} pictures from the library — Reference to Image takes ${MAX_REFS} at most.`);
  return { prompt: rep.resolved_prompt ?? prompt, refImages: files, refImageMps: files.map(() => 1.0),
    ids: (rep.attached || []).map(a => a.id) };
}

/**
 * @param o.state, o.persist, o.showPopup
 * @param o.openSettings   () => void   (⚙ LLM settings)
 * @param o.getMainBil     () => KO/EN handle of the node's prompt box (refreshed after a change)
 * @param o.onModeChange   () => void   (T2I / R2I switched in the popup: re-render the node)
 * @param o.onRefsChange   () => void   (references changed in the popup: re-render the left menu)
 * @param o.protect        () => words never translated
 * @param o.camera         () => Camera Control (shared/camera_control.js) or null; its sentence goes with Write / Enhance / Refine
 */
export function createImagePromptEdit({ state, persist, showPopup, openSettings, getMainBil, onModeChange, onRefsChange, protect, camera = () => null }) {
  const root = el("div", { style: {
    position: "absolute", inset: "0", zIndex: "9997", background: "rgba(11,11,11,0.97)",
    borderRadius: "inherit", display: "none", flexDirection: "column", padding: "14px", gap: "8px", boxSizing: "border-box",
  }});
  const say = (m, err = true) => (showPopup ? showPopup(m, err) : alert(m));

  // ── header: title · T2I / R2I · ✓ Apply · ✕ Close ────────────────────────
  const hdr = el("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexShrink: "0" } });
  const title = el("div", { text: "🔍 MiniMax H3 Image — Prompt Edit", style: { color: "#fff", fontSize: "13px", fontWeight: "700" } });
  const modeBox = el("div", { style: { display: "flex", gap: "4px", flex: "1" } });
  const fmtTag = el("div", { style: { color: C.muted, fontSize: "11px" } });
  const pill = (text, on, onClick) => el("button", { type: "button", text, onclick: onClick, style: {
    padding: "3px 10px", borderRadius: "12px", cursor: "pointer", fontSize: "11px", fontWeight: on ? "700" : "400",
    background: on ? BRAND : C.bg2, color: on ? "#fff" : C.text, border: `1px solid ${on ? BRAND : C.border}` } });
  const btn = (text, onClick, bg = BRAND) => el("button", { type: "button", text, onclick: onClick, style: {
    background: bg, color: "#fff", border: "none", borderRadius: "6px", padding: "8px 14px", cursor: "pointer",
    fontSize: "13px", fontWeight: "700", whiteSpace: "nowrap" } });
  const applyClose = btn("✓ Apply", () => { applyNow(); hide(); });
  const closeBtn = btn("Close", () => hide(), "#5a1f1f");
  hdr.append(title, modeBox, fmtTag, applyClose, closeBtn);

  function renderModes() {
    clear(modeBox);
    const cur = subModeOf(state);
    for (const [key, label] of [["t2i", "T2I · Text to Image"], ["ref2i", "R2I · Reference to Image"]]) {
      modeBox.append(pill(label, cur === key, () => {
        if (subModeOf(state) === key) return;
        state.imageGenMode = key; persist();
        renderModes(); renderRefs(); onModeChange?.();
      }));
    }
    fmtTag.textContent = "Model Format: " + H3_IMAGE_FORMATS[cur];
    // R2I writes from the reference pictures; the single analysis image / URL is T2I's
    const r2i = cur === "ref2i";
    drop.style.display = r2i ? "none" : "flex"; urlRowEl.style.display = r2i ? "none" : "flex";
    syncButtons();
  }

  // ── top row: analysis image (left) + options (right) ─────────────────────
  const top = el("div", { style: { display: "flex", gap: "12px", flexShrink: "0", alignItems: "stretch" } });
  let imageB64 = null;
  const drop = el("div", { style: { width: "200px", flexShrink: "0", minHeight: "150px", borderRadius: "8px", background: "#232323",
    color: "#888", fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center",
    position: "relative", cursor: "pointer", padding: "6px", boxSizing: "border-box" }, text: t("llm_img_drop") });
  const dropImg = el("img", { style: { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "contain", display: "none", borderRadius: "4px" } });
  const dropClear = el("button", { type: "button", text: "✕", style: { position: "absolute", top: "2px", right: "2px", zIndex: "2", display: "none",
    background: "rgba(0,0,0,0.7)", color: "#fff", border: "none", borderRadius: "3px", width: "16px", height: "16px", fontSize: "10px", cursor: "pointer" } });
  const dropGal = el("button", { type: "button", text: "🖼", title: "Load from gallery", style: { position: "absolute", bottom: "4px", left: "4px", zIndex: "2",
    background: "rgba(0,0,0,0.65)", color: "#fff", border: "none", borderRadius: "4px", width: "22px", height: "22px", fontSize: "12px", cursor: "pointer", padding: "0" } });
  const fileIn = el("input", { type: "file", accept: "image/*", style: { display: "none" } });
  drop.append(fileIn, dropImg, dropClear, dropGal);
  const setImage = (src) => new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      let w = img.naturalWidth, h = img.naturalHeight;
      if (w * h > 1_000_000) { const s = Math.sqrt(1_000_000 / (w * h)); w = Math.round(w * s); h = Math.round(h * s); }
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      cv.getContext("2d").drawImage(img, 0, 0, w, h);
      imageB64 = cv.toDataURL("image/jpeg", 1.0);
      dropImg.src = imageB64; dropImg.style.display = "block"; dropClear.style.display = "block";
      syncButtons(); resolve();
    };
    img.onerror = () => { say("The image could not be loaded."); resolve(); };
    img.src = src;
  });
  const readFile = (f) => { const r = new FileReader(); r.onload = ev => setImage(ev.target.result); r.readAsDataURL(f); };
  dropClear.addEventListener("click", e => { e.stopPropagation(); imageB64 = null; dropImg.style.display = "none"; dropClear.style.display = "none"; syncButtons(); });
  dropGal.addEventListener("click", e => { e.stopPropagation(); openImageGalleryPicker(fn => setImage(api.apiURL(`/view?filename=${encodeURIComponent(fn)}&type=input`)), "minimaxh3"); });
  drop.addEventListener("click", e => { if (e.target === drop || e.target === dropImg) fileIn.click(); });
  drop.addEventListener("dragover", e => { e.preventDefault(); drop.style.outline = `2px dashed ${BRAND}`; });
  drop.addEventListener("dragleave", () => { drop.style.outline = "none"; });
  drop.addEventListener("drop", e => { e.preventDefault(); drop.style.outline = "none"; const f = e.dataTransfer?.files?.[0]; if (f) readFile(f); });
  fileIn.addEventListener("change", () => { if (fileIn.files[0]) readFile(fileIn.files[0]); });
  root.addEventListener("paste", e => {
    const item = [...(e.clipboardData?.items || [])].find(i => i.kind === "file" && i.type.startsWith("image/"));
    if (!item) return;
    e.preventDefault(); readFile(item.getAsFile());
  });

  const inputCss = { background: "#2a2a2a", color: "#ddd", border: "none", borderRadius: "6px", padding: "8px 10px", fontSize: "13px",
    width: "100%", boxSizing: "border-box", minWidth: "0", fontFamily: "inherit" };
  const sel = (s) => { Object.assign(s.style, { ...inputCss, padding: "8px" }); return s; };
  const fieldCol = (label, control) => el("div", { style: { flex: "1", display: "flex", flexDirection: "column", minWidth: "0" } },
    [el("div", { text: label, style: { color: "#aaa", fontSize: "12px", marginBottom: "3px" } }), control]);
  const rowEl = (...kids) => el("div", { style: { display: "flex", gap: "8px", alignItems: "flex-end" } }, kids);

  const urlIn = el("input", { type: "text", placeholder: t("llm_url_placeholder"), style: { ...inputCss, flex: "1" } });
  urlIn.addEventListener("keydown", e => e.stopPropagation());
  const dlBtn = btn(t("llm_btn_download"), async () => {
    const url = urlIn.value.trim();
    if (!url) { say(t("llm_err_no_url")); return; }
    dlBtn.disabled = true; dlBtn.textContent = t("llm_btn_downloading");
    try {
      const r = await fetch("/tj_studio_one/llm/download_image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "unknown error");
      await setImage(d.b64);
    } catch (e) { say(t("llm_err_download") + e.message); }
    finally { dlBtn.disabled = false; dlBtn.textContent = t("llm_btn_download"); }
  });

  const opt = loadLLMSettings();
  const optSelect = (key, current, placeholder) => sel(makeSelect([current || placeholder], current, v => saveLLMSettings({ [key]: v })));
  const vtSel = optSelect("vision_task", opt.vision_task, "Caption + Format (apply model_format below)");
  const aesSel = optSelect("aesthetic", opt.aesthetic, "None (no aesthetic injection)");
  fetchModels().then(d => {
    const l = loadLLMSettings();
    const fill = (s, list, key) => { if (!list?.length) return; clear(s); for (const v of list) s.append(el("option", { value: v, text: v })); if (l[key]) s.value = l[key]; };
    fill(vtSel, d?.vision_tasks, "vision_task"); fill(aesSel, d?.aesthetics, "aesthetic");
  }).catch(() => {});
  const settingsBtn = btn(t("llm_settings_btn"), () => openSettings?.());
  const extraTA = el("textarea", { rows: "2", style: { ...inputCss, resize: "none", flex: "1" } });
  extraTA.addEventListener("input", () => saveLLMSettings({ extra_instructions: extraTA.value }));
  extraTA.addEventListener("keydown", e => e.stopPropagation());
  const seedIn = el("input", { type: "number", min: "0", step: "1", style: inputCss });
  seedIn.addEventListener("input", () => saveLLMSettings({ seed: parseInt(seedIn.value, 10) || 0 }));
  seedIn.addEventListener("keydown", e => e.stopPropagation());
  const SEED_LABEL = { randomize: "Random", fixed: "Fixed", increment: "+1", decrement: "-1" };
  const seedModeSel = sel(makeSelect(Object.values(SEED_LABEL), SEED_LABEL[opt.seed_mode || "randomize"], label => {
    saveLLMSettings({ seed_mode: Object.keys(SEED_LABEL).find(k => SEED_LABEL[k] === label) });
  }));
  function nextSeed() {
    const l = loadLLMSettings(); const mode = l.seed_mode || "randomize";
    let s = l.seed || 0;
    if (mode === "randomize") s = Math.floor(Math.random() * 1e15);
    else if (mode === "increment") s += 1;
    else if (mode === "decrement") s = Math.max(0, s - 1);
    saveLLMSettings({ seed: s }); seedIn.value = s;
  }

  const urlRowEl = rowEl(urlIn, dlBtn);
  const right = el("div", { style: { flex: "1", display: "flex", flexDirection: "column", gap: "8px", minWidth: "0" } }, [
    urlRowEl,
    rowEl(fieldCol(t("llm_lbl_vision_task"), vtSel), settingsBtn),
    rowEl(fieldCol(t("llm_lbl_aesthetic"), aesSel), fieldCol(t("llm_lbl_seed"), seedIn), fieldCol(t("llm_lbl_seed_mode"), seedModeSel)),
    el("div", { style: { display: "flex", flexDirection: "column", flex: "1", minHeight: "0" } },
      [el("div", { text: t("llm_lbl_extra_instructions"), style: { color: "#aaa", fontSize: "12px", marginBottom: "3px" } }), extraTA]),
  ]);
  top.append(drop, right);

  // ── R2I references ───────────────────────────────────────────────────────
  const refsBox = el("div", { style: { display: "none", flexDirection: "column", gap: "6px", flexShrink: "0", padding: "8px",
    border: `1px solid ${C.border}`, borderRadius: "8px", background: C.bg1, maxHeight: "260px", overflowY: "auto" } });
  let lastTA = null;   // where a clicked reference token goes
  function insertToken(tok) {
    const ta = lastTA || promptTA;
    const s = ta.selectionStart ?? ta.value.length, e = ta.selectionEnd ?? s;
    const before = ta.value.slice(0, s), after = ta.value.slice(e);
    const pad = before && !/\s$/.test(before) ? " " : "";
    ta.value = before + pad + tok + " " + after;
    const pos = (before + pad + tok + " ").length;
    ta.focus(); ta.setSelectionRange(pos, pos);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }
  const thumbCard = (src, tag, sub, onClick) => {
    const card = el("div", { title: `Click to insert ${tag}`, style: { width: "74px", display: "flex", flexDirection: "column", gap: "2px",
      alignItems: "center", cursor: "pointer" } }, [
      el("img", { src, style: { width: "70px", height: "70px", objectFit: "contain", background: "#000", borderRadius: "4px", border: `1px solid ${C.border}` } }),
      el("div", { text: tag, style: { fontSize: "10px", color: BRAND, fontWeight: "700", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "74px" } }),
      sub ? el("div", { text: sub, style: { fontSize: "9px", color: C.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "74px" } }) : null,
    ]);
    card.addEventListener("click", onClick);
    return card;
  };
  let libSeq = 0;
  async function renderRefs() {
    const r2i = subModeOf(state) === "ref2i";
    refsBox.style.display = r2i ? "flex" : "none";
    if (!r2i) return;
    clear(refsBox);
    const useLib = state.imgRefSource === "library";
    refsBox.append(el("div", { style: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" } }, [
      el("div", { text: "REFERENCES", style: { fontSize: "11px", fontWeight: "700", color: C.text } }),
      sourceToggle(useLib ? "library" : "files", (src) => {
        state.imgRefSource = src;
        if (src === "library" && !state.imgAssetRef) state.imgAssetRef = emptyAssetRef();
        persist(); renderRefs(); onRefsChange?.();
      }),
      el("div", { text: useLib ? "Click a card to insert its @token · type @ in the prompt to list them · @tokens become <Picture N> at Generate."
        : "Click a card to insert its <Picture N> · drag to reorder in the left menu.", style: { fontSize: "10px", color: C.muted } }),
    ]));
    if (!useLib) {
      const refs = (state.imgRefImages || []).filter(Boolean).slice(0, MAX_REFS);
      const grid = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "6px" } });
      refs.forEach((name, i) => grid.append(thumbCard(api.apiURL(`/view?filename=${encodeURIComponent(name)}&type=input`),
        `<Picture ${i + 1}>`, name.split("/").pop(), () => insertToken(`<Picture ${i + 1}>`))));
      if (refs.length < MAX_REFS) {
        const add = el("div", { text: "+ add", title: "Add a reference image from any gallery", style: { width: "70px", height: "70px",
          display: "flex", alignItems: "center", justifyContent: "center", border: `1px dashed ${C.border}`, borderRadius: "4px",
          color: C.muted, fontSize: "11px", cursor: "pointer" } });
        add.addEventListener("click", () => openImageGalleryPicker(fn => {
          const list = (state.imgRefImages || []).filter(Boolean);
          if (list.length >= MAX_REFS) return;
          list.push(fn); state.imgRefImages = list;
          state.imgRefImagesMp = (state.imgRefImagesMp || []).slice(0, list.length - 1).concat([1.0]);
          persist(); renderRefs(); onRefsChange?.();
        }, "minimaxh3"));
        grid.append(add);
      }
      refsBox.append(grid);
      return;
    }
    const lib = mountLibraryRefs({
      mode: "reference", sideReport: true,
      note: "Images only (up to 9 pictures). The left menu's file slots are not used while this is on.",
      getRef: () => state.imgAssetRef || (state.imgAssetRef = emptyAssetRef()),
      getPrompt: () => promptTA.value,
      onChange: (ref) => { state.imgAssetRef = normalizeAssetRef(ref) || emptyAssetRef(); persist(); onRefsChange?.(); drawTokens(); },
    });
    const tokenRow = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "6px" } });
    refsBox.append(lib.el, tokenRow);
    async function drawTokens() {
      const seq = ++libSeq;
      clear(tokenRow);
      const ref = imageLibraryRef(state);
      if (!ref) return;
      const c = await libraryContextCached(ref).catch(e => ({ error: e.message }));
      if (seq !== libSeq) return;
      if (!c || c.error) { tokenRow.append(el("div", { text: c?.error || "", style: { color: C.err, fontSize: "11px" } })); return; }
      for (const it of c.items) tokenRow.append(thumbCard(it.thumb, it.token, `${it.label || ""} ${it.name}`.trim(), () => insertToken(it.token)));
    }
    drawTokens();
  }

  const HNODE = "minimax_h3";   // prompt history key
  const NOTHING_MSG = "프롬프트를 입력하거나, 이미지를 넣고 체크를 켜 주세요.";
  // ── action row ───────────────────────────────────────────────────────────
  const writeBtn = btn("✨ Prompt Enhance Write", () => doEnhance());   // Write and Enhance are one button
  const refineBtn = btn(t("llm_btn_refine"), () => doRefine());
  const applyBtn = btn(t("llm_btn_apply"), () => applyNow());
  const useExisting = el("input", { type: "checkbox" });
  useExisting.checked = loadLLMSettings().write_use_existing !== false;
  useExisting.addEventListener("change", () => saveLLMSettings({ write_use_existing: useExisting.checked }));
  // one row of equal buttons; the picture checkbox sits on its own line under them
  const imgChkRow = el("label", { style: { display: "flex", alignItems: "center", gap: "5px", color: "#aaa", fontSize: "11px", cursor: "pointer", alignSelf: "flex-start" } },
    [useExisting, document.createTextNode("이미지 보고 쓰기 (칸에 글이 있으면 함께)")]);
  for (const b of [writeBtn, refineBtn, applyBtn]) b.style.flex = "1";
  const historyBtn = historyButton(refineBtn, HNODE, (text) => loadPrompt(text));
  historyBtn.style.flex = "0 0 auto";
  const btnRow = el("div", { style: { display: "flex", gap: "10px" } }, [writeBtn, refineBtn, applyBtn, historyBtn]);
  const actions = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px", flexShrink: "0" } }, [btnRow, imgChkRow]);

  // ── prompt box (KO / EN, @ list) ─────────────────────────────────────────
  const promptTA = el("textarea", { placeholder: "Describe the image…", style: { flex: "1", background: C.bg2, color: C.text,
    border: `1px solid ${BRAND}`, borderRadius: "6px", padding: "10px", fontSize: "13px", fontFamily: "inherit", resize: "none", outline: "none" } });
  promptTA.addEventListener("focus", () => { lastTA = promptTA; });
  promptTA.addEventListener("input", () => syncButtons());
  attachAtComplete(promptTA, async () => {
    const ref = subModeOf(state) === "ref2i" ? imageLibraryRef(state) : null;
    return ref ? ((await libraryContextCached(ref))?.items || []) : [];
  });
  const bil = attachBilingual(promptTA, { target: () => state, key: "imgPrompt", persist, protect: () => protect?.() || [],
    onError: (m) => say(m), onInput: () => syncButtons() });
  const busy = makeBusyOverlay("");
  const taWrap = el("div", { style: { flex: "1", display: "flex", position: "relative", minHeight: "0" } }, [bil.el, busy]);

  function setBusy(on, label) {
    if (label) busy._setLabel(label);
    busy.style.display = on ? "flex" : "none";
    promptTA.disabled = on;
    for (const b of [writeBtn, refineBtn]) b.disabled = on;
    if (!on) syncButtons();
  }
  function syncButtons() {
    const has = promptTA.value.trim().length > 0;
    const set = (b, on) => { b.disabled = !on; b.style.opacity = on ? "1" : "0.45"; };
    set(writeBtn, true); set(refineBtn, has);
  }
  function usesImage() { return useExisting.checked && (subModeOf(state) === "ref2i" ? imageRefCount(state) !== 0 : !!imageB64); }
  const syncMain = () => { try { getMainBil?.()?.refresh(); } catch {} };
  // Prompt history: what the user typed is kept before a model replaces it; model results are marked and never kept
  const recordUser = () => recordPrompt(HNODE, fieldText(state, "imgPrompt") || promptTA.value, state.imageGenMode || "t2i");
  function loadPrompt(text) {
    unmark(HNODE, text);
    if (hasHangul(text)) { state.imgPrompt = ""; state[koKey("imgPrompt")] = text; state[newestKey("imgPrompt")] = "ko"; fieldSetView(state, "imgPrompt", "ko"); }
    else { fieldSetBoth(state, "imgPrompt", text, ""); fieldSetView(state, "imgPrompt", "en"); }
    bil.refresh(); syncMain(); persist(); syncButtons();
  }
  function setResult(text, ko = "") {
    markMachine(HNODE, text, ko);
    fieldSetBoth(state, "imgPrompt", text, ko);
    fieldSetView(state, "imgPrompt", "en");
    bil.refresh(); syncMain(); persist();
    if (!String(text || "").trim() || String(ko || "").trim() || !useKoFor(root)) return;
    fieldFill(state, "imgPrompt", "ko", translateLlm(), { protect: protect?.() || [] })
      .then(() => { persist(); bil.refresh(); syncMain(); }).catch(() => {});
  }
  function applyNow() { persist(); syncMain(); }

  // ── footer + request log ─────────────────────────────────────────────────
  const footer = el("div", { style: { display: "flex", gap: "16px", flexShrink: "0", flexWrap: "wrap", fontSize: "11px", color: "#888", padding: "2px 2px 0" } });
  function refreshFooter() {
    const l = loadLLMSettings(); const s = getLLMSummary();
    clear(footer);
    footer.append(
      el("span", { text: "적용 방식 — " + t("llm_tab_i2p") + ": " + backendName(l.backend_vision || l.backend || DEFAULT_BACKEND)
        + " · " + t("llm_lbl_enhance_backend") + ": " + backendName(l.backend_text || l.backend || DEFAULT_BACKEND) }),
      el("span", { text: t("llm_tab_enhance") + " " + t("llm_lbl_model") + ": " + s.enhance }),
      el("span", { text: t("llm_tab_i2p") + " " + t("llm_lbl_model") + ": " + s.write }));
  }
  const logBtn = el("button", { type: "button", text: t("llm_btn_show_log"), style: { alignSelf: "flex-start", background: "transparent",
    color: "#888", border: "none", fontSize: "11px", cursor: "pointer", textDecoration: "underline", padding: "0", flexShrink: "0" } });
  const logPre = el("pre", { style: { display: "none", background: "#111", color: "#9c9", border: "1px solid #333", borderRadius: "6px",
    padding: "8px", fontSize: "10px", lineHeight: "1.4", maxHeight: "160px", overflow: "auto", whiteSpace: "pre-wrap", flexShrink: "0", margin: "0" } });
  let lastLog = "";
  logBtn.addEventListener("click", () => { const on = logPre.style.display === "none"; logPre.style.display = on ? "block" : "none"; logPre.textContent = lastLog || t("llm_no_log_yet"); });
  const setLog = (s) => { lastLog = s || ""; if (logPre.style.display !== "none") logPre.textContent = lastLog || t("llm_no_log_yet"); };

  root.append(hdr, top, refsBox, actions, taWrap, footer, logBtn, logPre);
  root.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); hide(); } });

  // ── LLM calls ────────────────────────────────────────────────────────────
  // Extra Instructions + the reference block (what the prompt may name). Throws on a bad library set.
  async function instructions(extra, map) {
    const ctxText = await referenceContext(state, map);
    return [extra, ctxText].filter(s => String(s || "").trim()).join("\n\n");
  }
  // R2I: Write looks at the reference pictures themselves (files or library), in <Picture N> order.
  async function doWriteR2I(text) {
    nextSeed();
    const llm = loadLLMSettings();
    const v = visionRole(llm), backend = v.backend;
    if (roleMissing(llm, v)) return;
    let map, pics;
    setBusy(true, "Reading the reference pictures…");
    try {
      map = await libraryTagMap(state);
      pics = await referencePictures(state, map);
      if (!pics.length) throw new Error("No reference pictures — add some in REFERENCES first.");
    } catch (e) { setBusy(false); say(e.message); return; }
    const typed = tokensToTags(String(text ?? promptTA.value).trim(), map);
    const instruction = typed || "Combine the reference pictures into one coherent target image.";
    // one model for both + an API backend: a single request with the pictures. Anything else: read the pictures first, then write.
    if (!v.same || (backend !== "openrouter" && backend !== "custom")) return writeTwoStep(llm, v, map, pics, instruction);
    setBusy(true, t("llm_busy_write"));
    try {
      const cam = (await camera()?.llmText()) || "";
      const ar = String(state.imgAspect || "").match(/\d+\s*:\s*\d+/)?.[0]?.replace(/\s/g, "");
      const r = await fetch("/tj_studio_one/llm/h3_image_write", { method: "POST", headers: { "Content-Type": "application/json", "X-TJ-Node": "1" }, body: JSON.stringify({
        model_format: H3_IMAGE_FORMATS.ref2i, images: pics, instruction: [instruction, cam].filter(Boolean).join("\n\n"), aspect: ar || "adaptive", notes: llm.extra_instructions || "",
        backend, or_model: v.or_model, custom_base: v.custom_base, custom_model: v.custom_model, custom_ctx: v.custom_ctx,
        max_tokens: llm.max_tokens, temperature: llm.temperature,
      }) });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "error");
      const out = tagsToTokens(d.result, map);
      setResult(out); camera()?.markResult(out); setLog(d.debug_thought);
    } catch (e) { say(t("llm_err_prefix") + e.message); }
    finally { setBusy(false); }
  }
  // Which model reads pictures: the Prompt Enhance one when "same model" is checked, otherwise the Image → Prompt Write one.
  // No model picked for a backend this run needs: say so and stop. Two steps need both the vision and the prompt model.
  function roleMissing(llm, v) {
    const missing = (v.same ? "" : modelMissing(llm, "vision")) || modelMissing(llm, "text");
    if (missing) orModelPopup(missing);
    return !!missing;
  }
  function visionRole(llm) {
    const same = llm.vision_same_as_prompt === true;
    const r = same ? "text" : "vision";
    return { same, backend: llm["backend_" + r] || llm.backend || DEFAULT_BACKEND, or_model: llm["or_model_" + r] || llm.or_model,
      custom_base: llm["custom_base_" + r], custom_model: llm["custom_model_" + r], custom_ctx: llm["custom_ctx_" + r] };
  }
  // ① the vision model reads each picture into text  ② the prompt model writes from that text plus what the user typed
  async function writeTwoStep(llm, v, map, pics, instruction) {
    const r2i = subModeOf(state) === "ref2i";
    try {
      const seen = [];
      for (let i = 0; i < pics.length; i++) {
        setBusy(true, `Reading picture ${i + 1} / ${pics.length}…`);
        const r = await fetch("/tj_studio_one/llm/image_to_prompt", { method: "POST", headers: { "Content-Type": "application/json", "X-TJ-Node": "1" }, body: JSON.stringify({
          image_b64: pics[i].b64, backend: v.backend, or_model: v.or_model, custom_base: v.custom_base, custom_model: v.custom_model, custom_ctx: v.custom_ctx,
          gguf_model: llm.gguf_model, mmproj_file: llm.mmproj_file, text_encoder_name: llm.text_encoder_name, clip_loader_type: llm.clip_loader_type,
          vision_task: "Custom Instruction",
          custom_instruction: `Describe this picture in concrete visual detail${instruction ? `, as needed for this request: ${instruction}` : ""}\nOutput only the description.`,
          n_gpu_layers: llm.n_gpu_layers, n_ctx: llm.n_ctx, max_tokens: llm.max_tokens, temperature: llm.temperature, seed: llm.seed,
          ...nativeNums(v.backend),
        }) });
        const d = await r.json();
        if (!d.ok) throw new Error("Vision model: " + (d.error || "error"));
        const text = String(d.result || "").trim();
        if (!text) throw new Error("Vision model returned an empty result.");
        seen.push({ label: pics[i].label, aspect: pics[i].aspect, text });
      }
      setBusy(true, t("llm_busy_write"));
      const cam = (await camera()?.llmText()) || "";
      const textBackend = llm.backend_text || llm.backend || DEFAULT_BACKEND;
      const asked = [instruction, cam].filter(Boolean).join("\n\n");
      const prompt = r2i ? r2iUserText(asked, state, map, llm.extra_instructions, seen)
        : [asked, `What the attached picture shows: ${seen[0].text}`].filter(Boolean).join("\n\n");
      const r = await fetch("/tj_studio_one/llm/enhance", { method: "POST", headers: { "Content-Type": "application/json", "X-TJ-Node": "1" }, body: JSON.stringify({
        prompt, backend: textBackend, or_model: llm.or_model_text || llm.or_model,
        custom_base: llm.custom_base_text, custom_model: llm.custom_model_text, custom_ctx: llm.custom_ctx_text,
        gguf_model: llm.gguf_model, text_encoder_name: llm.text_encoder_name, clip_loader_type: llm.clip_loader_type,
        n_gpu_layers: llm.n_gpu_layers, n_ctx: llm.n_ctx, max_tokens: llm.max_tokens, temperature: llm.temperature, seed: llm.seed,
        model_format: H3_IMAGE_FORMATS[subModeOf(state)], aesthetic: llm.aesthetic, extra_instructions: llm.extra_instructions || "",
        ...nativeNums(textBackend),
      }) });
      const d = await r.json();
      if (!d.ok) throw new Error("Prompt model: " + (d.error || "error"));
      const out = tagsToTokens(d.result, map);
      setResult(out); camera()?.markResult(out); setLog(d.debug_thought || `PROMPT SENT:\n${prompt}\n\nRAW RESULT:\n${d.result}`);
    } catch (e) { say(t("llm_err_prefix") + e.message); }
    finally { setBusy(false); }
  }
  // The picture path: the picture(s) plus the box text (an empty box means the pictures alone)
  async function doWrite(boxText) {
    if (subModeOf(state) === "ref2i") { recordUser(); return doWriteR2I(boxText); }
    if (!imageB64) return;
    recordUser();
    nextSeed();
    const llm = loadLLMSettings();
    const v = visionRole(llm), backend = v.backend;
    if (roleMissing(llm, v)) return;
    if (!v.same) return writeTwoStep(llm, v, null, [{ label: "", b64: imageB64 }], boxText);
    let ci, map;
    try {
      map = await libraryTagMap(state);
      const existing = tokensToTags(boxText, map);
      ci = await instructions([existing ? "The user has already written this description — use it as context and produce ONE integrated, polished prompt that "
        + "incorporates it with what you see in the image. Rewrite it as a single cohesive prompt; do not simply append your description after it.\n\nExisting text:\n"
        + existing : "", llm.extra_instructions, (await camera()?.llmText()) || ""].filter(Boolean).join("\n\n"), map);
    } catch (e) { say(e.message); return; }
    setBusy(true, t("llm_busy_write"));
    try {
      const r = await fetch("/tj_studio_one/llm/image_to_prompt", { method: "POST", headers: { "Content-Type": "application/json", "X-TJ-Node": "1" }, body: JSON.stringify({
        image_b64: imageB64, backend, or_model: v.or_model,
        custom_base: v.custom_base, custom_model: v.custom_model, custom_ctx: v.custom_ctx,
        gguf_model: llm.gguf_model, mmproj_file: llm.mmproj_file, text_encoder_name: llm.text_encoder_name, clip_loader_type: llm.clip_loader_type,
        vision_task: llm.vision_task, model_format: H3_IMAGE_FORMATS[subModeOf(state)], aesthetic: llm.aesthetic, custom_instruction: ci,
        n_gpu_layers: llm.n_gpu_layers, n_ctx: llm.n_ctx, max_tokens: llm.max_tokens, temperature: llm.temperature, seed: llm.seed,
        ...nativeNums(backend),
      }) });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "error");
      const out = tagsToTokens(d.result, map);
      setResult(out); camera()?.markResult(out); setLog(d.debug_thought || `INSTRUCTION:\n${ci}\n\nRAW RESULT:\n${d.result}`);
    } catch (e) { say(t("llm_err_prefix") + e.message); }
    finally { setBusy(false); }
  }
  // The write / enhance button. Checkbox on + a picture: picture + box text. Otherwise the box text alone.
  async function doEnhance(text) {
    let prompt = String(text ?? promptTA.value).trim();
    if (usesImage()) return doWrite(prompt);
    if (!prompt) { say(NOTHING_MSG); return; }
    recordPrompt(HNODE, prompt, state.imageGenMode || "t2i");
    nextSeed();
    const llm = loadLLMSettings();
    const backend = llm.backend_text || llm.backend || DEFAULT_BACKEND;
    const missing = modelMissing(llm, "text");
    if (missing) { orModelPopup(missing); return; }
    let extra, map;
    try {
      map = await libraryTagMap(state);
      extra = await instructions(llm.extra_instructions, map);
      prompt = tokensToTags(prompt, map);
      // the server replaces the system prompt for this format, so the camera sentence travels in the user text
      const cam = (await camera()?.llmText()) || "";
      if (cam) prompt = `${prompt}\n\n${cam}`;
      if (subModeOf(state) === "ref2i") prompt = r2iUserText(prompt, state, map, llm.extra_instructions);
    } catch (e) { say(e.message); return; }
    setBusy(true, t("llm_busy_enhance"));
    try {
      const r = await fetch("/tj_studio_one/llm/enhance", { method: "POST", headers: { "Content-Type": "application/json", "X-TJ-Node": "1" }, body: JSON.stringify({
        prompt, backend, or_model: llm.or_model_text || llm.or_model,
        custom_base: llm.custom_base_text, custom_model: llm.custom_model_text, custom_ctx: llm.custom_ctx_text,
        gguf_model: llm.gguf_model, text_encoder_name: llm.text_encoder_name, clip_loader_type: llm.clip_loader_type,
        n_gpu_layers: llm.n_gpu_layers, n_ctx: llm.n_ctx, max_tokens: llm.max_tokens, temperature: llm.temperature, seed: llm.seed,
        model_format: H3_IMAGE_FORMATS[subModeOf(state)], aesthetic: llm.aesthetic, extra_instructions: extra,
        ...nativeNums(backend),
      }) });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "error");
      const out = tagsToTokens(d.result, map);
      setResult(out); camera()?.markResult(out);
      setLog(d.debug_thought || `EXTRA INSTRUCTIONS (after the "${H3_IMAGE_FORMATS[subModeOf(state)]}" system prompt):\n${extra}\n\nPROMPT SENT:\n${prompt}\n\nRAW RESULT:\n${d.result}`);
    } catch (e) { say(t("llm_err_prefix") + e.message); }
    finally { setBusy(false); }
  }
  // Refine keeps the reference names: the protect list carries <Picture N> / @tokens through translation,
  // and the instruction box gets the reference block as a hint.
  function doRefine({ main = false } = {}) {
    recordUser();
    return runRefine({
      getText: () => main ? fieldText(state, "imgPrompt") : promptTA.value,
      onApply: (text, ko) => setResult(text, ko),
      protect: () => protect?.() || [],
      withKo: () => useKoFor(root),
      setBusy: (on) => setBusy(on, t("llm_busy_refine")),
      camera: camera(),
    });
  }

  function show() {
    const l = loadLLMSettings();
    extraTA.value = l.extra_instructions || ""; seedIn.value = l.seed ?? 0;
    useExisting.checked = l.write_use_existing !== false;
    renderModes(); renderRefs(); bil.refresh(); refreshFooter(); syncButtons();
    logPre.style.display = "none"; setLog("");
    root.style.display = "flex";
    setTimeout(() => promptTA.focus(), 50);
  }
  function hide() { root.style.display = "none"; }

  return {
    el: root, show, hide,
    enhance: () => doEnhance(state.imgPrompt || ""),   // Auto Enhance before Generate: the English master
    usesImage,
    refine: () => doRefine({ main: true }),
    syncFormat: () => { if (root.style.display !== "none") { renderModes(); renderRefs(); } },
    refreshRefs: () => { if (root.style.display !== "none") renderRefs(); },
    setText: () => bil.refresh(),
    loadPrompt,
    recordUser,
  };
}
