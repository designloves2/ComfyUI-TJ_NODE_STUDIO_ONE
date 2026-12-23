// refmod_create.js — "＋ Register mod" of the Asset > Mods tab: turns library assets (images, videos, one audio) into a saved
// RefMod with the pack's "Create H3 RefMod Master" node. The asset files are copied into ComfyUI's input folder first,
// then one small graph (loaders -> Master, which saves the .safetensors itself) is queued. Nothing here generates video.
import { C, FPS } from "./core_minimax.js";
import { el, btn, fieldStyle } from "../shared/reflib_dom.js";
import { reflib } from "../shared/reflib_api.js";
import { openGalleryImport } from "../shared/reflib_gallery_import.js";
import { uploadMedia, queuePrompt } from "./api_minimax.js";
import { listRefMods, savePreviews } from "./refmod.js";

const MAX = { image: 16, video: 8, audio: 1 };
const CONCEPTS = ["generic", "identity", "pose_motion", "clothing", "background", "style"];

// A picked source is a library asset, or an item { id: "g:…" | "f:…", kind, name, url? | file?, ext, settings }
// from a gallery / the local disk - those go straight into the mod, they are never added to the library.
const extOf = (n) => (String(n || "").match(/\.[^.\\/]+$/) || [""])[0].toLowerCase();
const kindOfFile = (f) => f.type.startsWith("image/") ? "image" : f.type.startsWith("video/") ? "video" : f.type.startsWith("audio/") ? "audio" : "";

async function blobOf(item) {
  if (item.file) return item.file;
  const r = await fetch(item.url || `/tj_node/reflib/file/${item.id}`);
  if (!r.ok) throw new Error(`could not read ${item.name}`);
  return r.blob();
}

async function stage(item) {
  const ext = item.ext || extOf(item.rel_path);
  const safe = String(item.id).replace(/[^A-Za-z0-9_-]+/g, "_").slice(-60);
  return uploadMedia(new File([await blobOf(item)], `refmod_src_${safe}${ext}`));
}

/** A small jpg of an image, or of a video's first moment (gallery / local sources have no library thumbnail). */
function thumbBlob(src, kind) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(src);
    const done = (b) => { URL.revokeObjectURL(url); resolve(b); };
    const draw = (m, w, h) => {
      const k = Math.min(1, 512 / Math.max(w, h)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      c.getContext("2d").drawImage(m, 0, 0, c.width, c.height);
      c.toBlob(done, "image/jpeg", 0.85);
    };
    if (kind === "image") { const i = new Image(); i.onload = () => draw(i, i.naturalWidth, i.naturalHeight); i.onerror = () => done(null); i.src = url; }
    else {
      const v = document.createElement("video"); v.muted = true; v.preload = "auto";
      v.onloadeddata = () => { v.currentTime = Math.min(0.2, v.duration || 0); };
      v.onseeked = () => draw(v, v.videoWidth, v.videoHeight);
      v.onerror = () => done(null); setTimeout(() => done(null), 15000); v.src = url;
    }
  });
}

/** Thumbnails (image / video: the library's own thumbnail) and the audio clip, kept with the mod. */
async function collectPreviews(assets) {
  const out = [];
  for (const a of assets) {
    try {
      if (a.kind === "audio") {
        out.push({ kind: "audio", label: a.name, ext: (a.ext || extOf(a.rel_path)).slice(1) || "wav", blob: await blobOf(a) });
      } else if (a.url || a.file) {
        const blob = await thumbBlob(await blobOf(a), a.kind); if (!blob) continue;
        out.push({ kind: a.kind, label: a.name, ext: "jpg", blob });
      } else {
        const r = await fetch(`/tj_node/reflib/thumb/${a.id}`); if (!r.ok) continue;
        const blob = await r.blob();
        out.push({ kind: a.kind, label: a.name, ext: /png/.test(blob.type) ? "png" : /webp/.test(blob.type) ? "webp" : "jpg", blob });
      }
    } catch { /* skip this one */ }
  }
  return out;
}

/** Defaults of every required input of the Master node (read from the live node, so a pack update cannot break this). */
async function masterDefaults() {
  const r = await fetch("/object_info/MiniMaxH3RefModMasterExtract");
  const d = (await r.json()).MiniMaxH3RefModMasterExtract;
  const out = {};
  for (const [k, v] of Object.entries(d?.input?.required || {})) {
    const spec = v[1] || {};
    out[k] = spec.default !== undefined ? spec.default : (Array.isArray(v[0]) ? v[0][0] : undefined);
  }
  return out;
}

/** Builds the create graph. picks = [{asset, file}] */
export async function buildCreateGraph(state, picks, o) {
  const g = {};
  const images = picks.filter(p => p.asset.kind === "image"), videos = picks.filter(p => p.asset.kind === "video"), audios = picks.filter(p => p.asset.kind === "audio");
  if (!state.vaeVideo) throw new Error("No video VAE set — pick it in Settings > H3 Model first.");
  if (audios.length && !state.vaeAudio) throw new Error("No audio VAE set — pick it in Settings > H3 Model first (needed for an audio reference).");
  const inputs = { ...(await masterDefaults()), name: o.name, mode: o.mode, concept_type: o.concept, description: o.description,
    max_tokens: o.maxTokens, save: true, image_refs: o.separate ? "separate" : "stack",
    save_layout: "bundle" };   // one file named exactly <name> (separate_files would add _visual / _audio)
  g.vae = { class_type: "VAELoader", inputs: { vae_name: state.vaeVideo } };
  inputs.vae = ["vae", 0];
  images.forEach((p, i) => {
    g[`img${i}`] = { class_type: "LoadImage", inputs: { image: p.file } };
    inputs[`refs_image.ref_image_${i}`] = [`img${i}`, 0];
  });
  videos.forEach((p, i) => {
    const s = p.asset.settings || {};
    const start = Math.max(0, Number(s.start) || 0), end = Math.max(start, Number(s.end) || 0);
    g[`vid${i}`] = { class_type: "VHS_LoadVideo", inputs: { video: p.file, force_rate: FPS, custom_width: 0, custom_height: 0,
      frame_load_cap: Math.max(0, Math.round((end - start) * FPS)), skip_first_frames: Math.round(start * FPS), select_every_nth: 1 } };
    inputs[`refs_video.ref_video_${i}`] = [`vid${i}`, 0];
  });
  if (audios.length) {
    const p = audios[0], s = p.asset.settings || {};
    const start = Math.max(0, Number(s.start) || 0), end = Math.max(start, Number(s.end) || 0);
    g.aud = { class_type: "LoadAudio", inputs: { audio: p.file } };
    let link = ["aud", 0];
    if ((start > 0 || end > 0) && LiteGraph.registered_node_types?.TrimAudioDuration) {
      g.audTrim = { class_type: "TrimAudioDuration", inputs: { audio: link, start_index: start, duration: end > start ? end - start : 600 } };
      link = ["audTrim", 0];
    }
    g.avae = { class_type: "VAELoader", inputs: { vae_name: state.vaeAudio } };
    inputs.audio = link; inputs.audio_vae = ["avae", 0];
  }
  g.master = { class_type: "MiniMaxH3RefModMasterExtract", inputs };
  return g;
}

/** @param o.getState () => the H3 node state (VAE names)  @param o.onDone () => void */
export async function openRegisterDialog({ getState, onDone }) {
  const state = getState();
  const ov = el("div", { style: { position: "fixed", inset: "0", zIndex: "100000", background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Segoe UI',sans-serif" } });
  const box = el("div", { style: { width: "820px", maxWidth: "95vw", maxHeight: "92vh", overflowY: "auto", background: C.bg1, border: `1px solid ${C.border}`, borderRadius: "10px", padding: "14px", display: "flex", flexDirection: "column", gap: "8px", color: C.text } });
  let working = false;
  const close = () => { if (!working) ov.remove(); };   // not while a mod is being made
  const input = (props = {}) => el("input", { type: "text", style: { ...fieldStyle }, ...props });
  const sel = (opts, value) => { const s = el("select", { style: { ...fieldStyle } }); opts.forEach(o => s.append(el("option", { value: o.value ?? o, text: o.label ?? o }))); s.value = value; return s; };
  const field = (label, node) => el("div", { style: { display: "flex", flexDirection: "column", gap: "3px", flex: "1", minWidth: "0" } }, el("div", { text: label, style: { fontSize: "10px", color: C.muted } }), node);

  const nameIn = input({ placeholder: "my_character" });
  const modeSel = sel(["Compressed Reference", "Full Reference"], "Full Reference");
  const conceptSel = sel(CONCEPTS, "generic");
  const descIn = input({ placeholder: "optional note (used as prompt hint)" });
  const sepChk = el("input", { type: "checkbox" });
  const maxIn = input({ type: "number", value: "5120" });
  const search = input({ placeholder: "Search the library" });
  const kindSel = sel([{ value: "", label: "All types" }, { value: "image", label: "Images" }, { value: "video", label: "Videos" }, { value: "audio", label: "Audio" }], "");
  const list = el("div", { style: { flex: "1", minHeight: "110px", overflowY: "auto", border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px", display: "flex", flexDirection: "column", gap: "3px" } });
  const note = el("div", { style: { minHeight: "16px", fontSize: "11px", color: C.warn } });
  const busy = el("div", { style: { display: "none", padding: "8px 10px", borderRadius: "6px", background: "rgba(124,58,237,0.18)", border: `1px solid ${C.lime}`, fontSize: "12px", lineHeight: "1.5" } });
  const busyText = el("div"), busyStage = el("div", { style: { marginTop: "6px", fontWeight: "700" } });
  const barFill = el("div", { style: { height: "100%", width: "0%", background: C.lime, transition: "width .3s" } });
  const bar = el("div", { style: { marginTop: "6px", height: "8px", borderRadius: "4px", background: C.bg2, overflow: "hidden" } }, barFill);
  busy.append(busyText, busyStage, bar);
  if (!document.getElementById("tj-refmod-kf")) document.head.append(el("style", { id: "tj-refmod-kf", text: "@keyframes tjrm{0%{margin-left:-35%}100%{margin-left:100%}}" }));
  /** text = the notice (empty hides it); stage = what is happening now; pct 0-100, or null for "working, no number" */
  const setBusy = (text, stage = "", pct = null) => {
    busy.style.display = text ? "block" : "none";
    busyText.textContent = text ? `⏳ ${text}` : "";
    busyStage.textContent = stage + (pct != null ? `  ${Math.round(pct)}%` : "");
    if (pct != null) { barFill.style.animation = ""; barFill.style.width = pct + "%"; barFill.style.marginLeft = "0"; }
    else { barFill.style.width = "35%"; barFill.style.animation = "tjrm 1.2s linear infinite"; }
  };
  const sum = el("div", { style: { fontSize: "11px", color: C.muted } });
  const picked = new Map();
  let assets = [];

  const counts = () => ({ image: [...picked.values()].filter(a => a.kind === "image").length, video: [...picked.values()].filter(a => a.kind === "video").length, audio: [...picked.values()].filter(a => a.kind === "audio").length });
  function paintSum() { paintChosen(); const c = counts(); sum.textContent = `Selected: ${c.image} image(s) · ${c.video} video(s) · ${c.audio} audio  (max ${MAX.image} / ${MAX.video} / ${MAX.audio})`; }
  // everything picked so far (any source), with in / out seconds for video and audio
  const chosen = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "6px", maxHeight: "96px", overflowY: "auto", flexShrink: "0" } });
  function paintChosen() {
    chosen.replaceChildren(...[...picked.values()].map(a => {
      const num = (key) => {
        const i = el("input", { type: "number", min: "0", step: "0.1", value: String(a.settings?.[key] || ""), placeholder: key === "start" ? "in s" : "out s", style: { ...fieldStyle, width: "58px", padding: "1px 4px" } });
        i.addEventListener("change", () => { a.settings = { ...(a.settings || {}), [key]: Number(i.value) || 0 }; });
        return i;
      };
      const x = el("span", { text: "✕", style: { cursor: "pointer", padding: "0 3px" } });
      x.addEventListener("click", () => { if (working) return; picked.delete(a.id); paintSum(); paint(); });
      return el("div", { style: { display: "flex", gap: "4px", alignItems: "center", padding: "3px 6px", borderRadius: "5px", background: C.bg2, border: `1px solid ${C.border}`, fontSize: "11px" } },
        el("span", { text: `${a.kind === "image" ? "🖼" : a.kind === "video" ? "🎞" : "🔊"} ${a.name}`, title: a.name, style: { maxWidth: "170px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }),
        ...(a.kind === "image" ? [] : [num("start"), num("end")]), x);
    }));
  }
  function addSources(items) {
    let skipped = 0;
    for (const it of items) {
      if (!MAX[it.kind] || (!picked.has(it.id) && counts()[it.kind] >= MAX[it.kind])) { skipped++; continue; }
      picked.set(it.id, it);
    }
    note.textContent = skipped ? `${skipped} file(s) skipped (unsupported type, or over ${MAX.image} images / ${MAX.video} videos / ${MAX.audio} audio).` : "";
    paintSum();
  }
  const fileIn = el("input", { type: "file", accept: "image/*,video/*,audio/*", multiple: true, style: { display: "none" } });
  fileIn.addEventListener("change", () => {
    addSources([...fileIn.files].map(f => ({ id: `f:${f.name}:${f.size}`, kind: kindOfFile(f), name: f.name.replace(/\.[^.]+$/, ""), ext: extOf(f.name), file: f })));
    fileIn.value = "";
  });
  const sources = el("div", { style: { display: "flex", gap: "8px", alignItems: "center" } }, fileIn,
    btn("🖼 From gallery / playlist", () => openGalleryImport(null, { pick: (rows) => addSources(rows.map(r => ({
      id: `g:${r.type}/${r.subfolder || ""}/${r.filename}`, kind: r.kind, name: (r.title || r.filename).replace(/\.[^.]+$/, ""), ext: extOf(r.filename), url: r.url }))) })),
    btn("📁 Upload from disk", () => fileIn.click()),
    el("span", { text: "or tick library assets below", style: { fontSize: "11px", color: C.muted } }));

  function paint() {
    list.replaceChildren();
    const q = search.value.toLowerCase(), k = kindSel.value;
    for (const a of assets) {
      if ((k && a.kind !== k) || (q && !`${a.name} ${a.category} ${a.id}`.toLowerCase().includes(q))) continue;
      const cb = el("input", { type: "checkbox" }); cb.checked = picked.has(a.id);
      cb.addEventListener("change", () => {
        if (cb.checked) {
          if (counts()[a.kind] >= MAX[a.kind]) { cb.checked = false; note.textContent = `At most ${MAX[a.kind]} ${a.kind} per mod.`; return; }
          picked.set(a.id, a);
        } else picked.delete(a.id);
        note.textContent = ""; paintSum();
      });
      const detail = a.kind === "image" ? `${a.width}x${a.height}` : a.duration ? `${Number(a.duration).toFixed(1)}s` : "";
      list.append(el("label", { style: { display: "flex", gap: "8px", alignItems: "center", padding: "4px 6px", borderRadius: "5px", background: C.bg2, cursor: "pointer", fontSize: "12px" } },
        cb, a.kind === "audio" ? el("span", { text: "🔊", style: { width: "34px", textAlign: "center", fontSize: "18px" } }) : el("img", { src: `/tj_node/reflib/thumb/${a.id}`, loading: "lazy", style: { width: "34px", height: "34px", objectFit: "cover", borderRadius: "4px" } }), el("span", { text: `#${a.id}`, style: { width: "42px", color: C.muted } }), el("span", { text: a.name, style: { flex: "1", wordBreak: "break-all" } }),
        el("span", { text: `${a.kind}${detail ? " · " + detail : ""} · ${a.category}`, style: { color: C.muted, fontSize: "10px" } })));
    }
    if (!list.children.length) list.append(el("div", { text: "No library assets match. Use the gallery or upload buttons above.", style: { padding: "12px", color: C.muted } }));
  }
  search.addEventListener("input", paint); kindSel.addEventListener("change", paint);

  const run = btn("Create mod", async () => {
    const name = nameIn.value.trim().replace(/[\\/:*?"<>|]/g, "_");
    if (!name) { note.textContent = "Enter a name."; return; }
    if (!picked.size) { note.textContent = "Pick at least one image, video or audio."; return; }
    const exists = (await listRefMods(true)).mods.some(m => [name, `${name}_visual`, `${name}_audio`].includes(m.name));
    if (exists && run.dataset.confirm !== name) { run.dataset.confirm = name; note.textContent = "A mod with this name exists and will be replaced. Press again to confirm."; run.textContent = "Replace"; return; }
    run.disabled = true; working = true; cancel.disabled = true; note.style.color = C.muted; note.textContent = "";
    const NOTICE = "등록 중입니다 / Registering the RefMod. It runs in ComfyUI's queue (waits for other jobs) and encoding can take a while. Keep this window open until it says complete.";
    let pct = 0, ticker = null;
    setBusy(NOTICE, "Preparing files", 0);
    try {
      const files = [], list = [...picked.values()];
      for (let k = 0; k < list.length; k++) {
        setBusy(NOTICE, `Copying ${list[k].name} (${k + 1}/${list.length})`, (k / list.length) * 20);
        files.push({ asset: list[k], file: await stage(list[k]) });
      }
      const g = await buildCreateGraph(state, files, { name, mode: modeSel.value, concept: conceptSel.value, description: descIn.value.trim(), separate: sepChk.checked, maxTokens: Number(maxIn.value) || 0 });
      pct = 20; setBusy(NOTICE, "Encoding references in ComfyUI (waiting in the queue if busy)", pct);
      // the encode has no step count of its own: creep toward 85 %, and follow ComfyUI's own progress when it reports one
      ticker = setInterval(() => { pct = Math.min(85, pct + (85 - pct) * 0.04); setBusy(NOTICE, "Encoding references in ComfyUI", pct); }, 700);
      await queuePrompt(g, { side: true, onProgress: (v, m) => { pct = Math.max(pct, 20 + (v / m) * 65); setBusy(NOTICE, "Encoding references in ComfyUI", pct); } });
      clearInterval(ticker); ticker = null;
      setBusy(NOTICE, "Saving previews", 90);
      await savePreviews(name, await collectPreviews(list)).catch(() => {});
      setBusy("등록이 완료되었습니다 / Registration complete.", "Done", 100);
      note.style.color = C.ok; note.textContent = `Saved "${name}".`;
      await onDone?.();
      working = false; cancel.disabled = false;
      setTimeout(close, 2500);
    } catch (e) { clearInterval(ticker); working = false; cancel.disabled = false; setBusy(""); note.style.color = C.err; note.textContent = "Failed: " + e.message; }
    finally { run.disabled = false; run.textContent = "Create mod"; delete run.dataset.confirm; }
  }, { background: C.lime, color: "#fff", border: `1px solid ${C.lime}`, fontWeight: "700" });
  const cancel = btn("Close", close);
  ov.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") close(); });
  for (const t of ["pointerdown", "mousedown", "wheel"]) ov.addEventListener(t, e => e.stopPropagation());

  box.append(
    el("div", { text: "＋ Register RefMod", style: { fontSize: "14px", fontWeight: "700" } }),
    el("div", { text: "Take images / videos / one audio from a gallery, from disk or from the asset library and save them as a reusable reference (gallery and disk files are not added to the library). In / out seconds trim videos and audio; empty = the whole file.", style: { fontSize: "11px", color: C.muted } }),
    el("div", { style: { display: "flex", gap: "8px" } }, field("Name", nameIn), field("Mode", modeSel), field("Type", conceptSel), field("Max tokens", maxIn)),
    el("div", { style: { display: "flex", gap: "8px", alignItems: "flex-end" } }, field("Description", descIn),
      el("label", { style: { display: "flex", gap: "5px", alignItems: "center", fontSize: "11px", paddingBottom: "6px", whiteSpace: "nowrap" }, title: "Keep every image as its own reference instead of one stacked reference" }, sepChk, "Images separate")),
    sources, chosen, el("div", { style: { display: "flex", gap: "8px" } }, search, kindSel), list, sum, busy, note,
    el("div", { style: { display: "flex", justifyContent: "flex-end", gap: "8px" } }, cancel, run));
  ov.append(box); document.body.append(ov);
  paintSum();
  paintSum();
  const r = await reflib.list();
  assets = (r?.assets || []).filter(a => MAX[a.kind]);
  paint();
}
