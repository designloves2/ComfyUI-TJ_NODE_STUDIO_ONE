// studio_upscale.js — the UPSCALE tab of Image Studio ONE: one place for every image upscale method, its own output
// folder (output/one_upscale), its own gallery, and the settings of each run saved with the picture.
import { api } from "../../../scripts/api.js";
import { C, el, clear, BRAND, SEEDVR2_ATTN_MODES, SEEDVR2_COLOR_MODES } from "../krea2/core_krea2.js";
import { panel, label, row, col } from "../klein/ui_common.js";
import { createImageUpload } from "../krea2/ui_image_upload.js";
import { queuePrompt, interrupt, uploadImage } from "../krea2/api_krea2.js";
import { createGalleryOverlay } from "../krea2/ui_gallery_krea2.js";
import { createGrainControl, applyGrain } from "../shared/film_grain.js";
import { switchStrip } from "../shared/switch_strip.js";
import { fullscreenOverlay } from "../shared/fullscreen_overlay.js";
import { createCompareView } from "../shared/pan_zoom.js";
import { createRhImage } from "../shared/runninghub_image.js";
import { mountVosrPanel, buildVosrUpscaleGraph, VOSR_DEFAULTS } from "../shared/vosr_upscale.js";

const API = "/upscale_one";
export const UPSCALE_SUBFOLDER = "one_upscale";
const PREFIX = `${UPSCALE_SUBFOLDER}/UP`;
const STORE = "tj_upscale_one_state_v1";

const METHODS = [
  { key: "kandinsky", label: "Kandinsky" },
  { key: "vosr",      label: "VOSR" },
  { key: "seedvr2",   label: "SeedVR2" },
];

const KD_CLOUD_MODELS = ["kandinsky_image_sr_2.0_int8_convrot.safetensors", "kandinsky_image_sr_2.0_bf16.safetensors"];
const KD_VAE = "ae.safetensors";

const DEFAULTS = {
  ...VOSR_DEFAULTS, upscaleMethod: "kandinsky", upscaleImage: null, seed: 42,
  kdModel: "", kdVae: "", kdScale: "x2", kdCreativity: 4,
  upscaleDitModel: "none", upscaleVaeModel: "none", upscaleResolution: 2048, upscaleMaxResolution: 4096, upscaleBatchSize: 1,
  upscaleBlocksToSwap: 0, upscaleAttentionMode: "sdpa", upscaleColorCorrection: "lab", upscaleOffloadDevice: "cpu",
  upscaleInputNoiseScale: 0, upscaleLatentNoiseScale: 0,
};
// what is written next to each result (only the fields of the method that made it)
const META_KEYS = {
  kandinsky: ["kdModel", "kdVae", "kdScale", "kdCreativity"],
  vosr: ["vosrModel", "vosrDtype", "vosrScale", "vosrColorAlignment", "vosrTileSize", "vosrTileOverlap", "vosrVaeTileSize", "vosrVaeTileOverlap", "seed"],
  seedvr2: ["upscaleDitModel", "upscaleVaeModel", "upscaleResolution", "upscaleMaxResolution", "upscaleBatchSize", "upscaleBlocksToSwap", "upscaleAttentionMode", "upscaleColorCorrection", "upscaleOffloadDevice", "upscaleInputNoiseScale", "upscaleLatentNoiseScale", "seed"],
};

const post = (path, body) => api.fetchApi(`${API}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());
const q = (filename, subfolder) => `filename=${encodeURIComponent(filename)}&subfolder=${encodeURIComponent(subfolder || "")}`;
const viewURL = (filename, subfolder, type) => `/view?${q(filename, subfolder)}&type=${type}`;

const galleryApi = {
  getGallery: ({ offset = 0, limit = 48, subfolder = UPSCALE_SUBFOLDER, favonly = false } = {}) =>
    api.fetchApi(`${API}/gallery?offset=${offset}&limit=${limit}&subfolder=${encodeURIComponent(subfolder)}&favonly=${favonly ? 1 : 0}`).then((r) => r.json()),
  updateImageMeta: (filename, subfolder, patch) => post("/update_meta", { filename, subfolder, patch }),
  deleteImage: (filename, subfolder) => post("/delete", { filename, subfolder }),
  openImageFolder: (filename, subfolder) => post("/open_folder", { filename, subfolder }),
  loadMeta: (filename, subfolder) => api.fetchApi(`${API}/meta?${q(filename, subfolder)}`).then((r) => r.json()).then((d) => (d.ok ? d.meta : null)).catch(() => null),
  copyOutputToInput: async (filename, subfolder, type) => {
    const d = await post("/copy_to_input", { filename, subfolder: subfolder || "", type: type || "output" });
    if (!d.ok) throw new Error(d.error || "copy failed");
    return d.filename;
  },
};

const metaLine = (m) => {
  if (!m?.method) return "";
  const how = {
    kandinsky: () => `${m.kdScale} · creativity ${m.kdCreativity}`,
    vosr: () => `x${m.vosrScale}`,
    seedvr2: () => `${m.upscaleResolution}px · ${m.upscaleDitModel}`,
  }[m.method]?.() || "";
  return `${METHODS.find((x) => x.key === m.method)?.label || m.method} · ${how} · ${m.sourceWidth}×${m.sourceHeight} → ${m.width}×${m.height} · ${m.seconds}s`;
};

const info = {};
function nodeInfo(cls) {
  info[cls] ??= fetch(`/object_info/${cls}`).then((r) => r.json()).then((d) => d[cls]?.input?.required || null).catch(() => null);
  return info[cls];
}
const choices = (spec) => (spec ? (Array.isArray(spec[0]) ? spec[0] : spec[1]?.options || []) : []);

export function buildUpscaleTabGraph(s, cloud = false) {
  if (!s.upscaleImage) throw new Error("원본 이미지를 넣어 주세요.");
  const load = { class_type: "LoadImage", inputs: { image: s.upscaleImage } };
  const save = (from) => ({ class_type: "SaveImage", inputs: { images: [from, 0], filename_prefix: PREFIX } });
  if (s.upscaleMethod === "vosr") return buildVosrUpscaleGraph(s, PREFIX);
  if (s.upscaleMethod === "kandinsky") {
    // on RunningHub nothing has to be installed here: the same file names exist there
    const model = s.kdModel || (cloud ? KD_CLOUD_MODELS[0] : ""), vae = s.kdVae || (cloud ? KD_VAE : "");
    if (!model) throw new Error("Kandinsky 모델 파일을 선택하세요 (models/diffusion_models/kandinsky-sr).");
    if (!vae) throw new Error("Kandinsky VAE(ae.safetensors)를 선택하세요.");
    return {
      "UP:load": load,
      "UP:model": { class_type: "KandinskyImageSRLoader", inputs: { model } },
      "UP:vae": { class_type: "VAELoader", inputs: { vae_name: vae } },
      "UP:run": { class_type: "KandinskyImageSRUpscale", inputs: { model: ["UP:model", 0], vae: ["UP:vae", 0], image: ["UP:load", 0], scale: s.kdScale === "x4" ? "4x" : "2x", creativity: s.kdCreativity, tile_batch_size: 1, kernels: "fast" } },
      "UP:save": save("UP:run"),
    };
  }
  if (s.upscaleMethod === "seedvr2") {
    if (!s.upscaleDitModel || s.upscaleDitModel === "none") throw new Error("SeedVR2 DiT 모델을 선택하세요.");
    if (!s.upscaleVaeModel || s.upscaleVaeModel === "none") throw new Error("SeedVR2 VAE 모델을 선택하세요.");
    const off = s.upscaleOffloadDevice || "cpu";
    return {
      "UP:dit": { class_type: "SeedVR2LoadDiTModel", inputs: { model: s.upscaleDitModel, device: "cuda:0", blocks_to_swap: s.upscaleBlocksToSwap, swap_io_components: false, offload_device: off, cache_model: true, attention_mode: s.upscaleAttentionMode } },
      "UP:vae": { class_type: "SeedVR2LoadVAEModel", inputs: { model: s.upscaleVaeModel, device: "cuda:0", encode_tiled: true, encode_tile_size: 1024, encode_tile_overlap: 128, decode_tiled: true, decode_tile_size: 1024, decode_tile_overlap: 128, tile_debug: "false", offload_device: off, cache_model: false } },
      "UP:load": load,
      "UP:run": { class_type: "SeedVR2VideoUpscaler", inputs: { image: ["UP:load", 0], dit: ["UP:dit", 0], vae: ["UP:vae", 0], seed: s.seed % 4294967295, resolution: s.upscaleResolution, max_resolution: s.upscaleMaxResolution, batch_size: s.upscaleBatchSize, uniform_batch_size: false, color_correction: s.upscaleColorCorrection, temporal_overlap: 0, prepend_frames: 0, input_noise_scale: s.upscaleInputNoiseScale, latent_noise_scale: s.upscaleLatentNoiseScale, offload_device: off, enable_debug: false } },
      "UP:save": save("UP:run"),
    };
  }
  throw new Error("업스케일 방식을 선택하세요.");
}

/** node: the Image Studio node. stateWidget: its hidden tj_state_upscale widget. */
export function createUpscaleTab({ node, stateWidget, height }) {
  let saved = {};
  try { saved = JSON.parse(stateWidget?.value || "") || {}; } catch {}
  if (!Object.keys(saved).length) { try { saved = JSON.parse(localStorage.getItem(STORE) || "{}"); } catch {} }
  const state = { ...DEFAULTS, ...saved };
  const persist = () => {
    const json = JSON.stringify(state);
    if (stateWidget) stateWidget.value = json;
    try { localStorage.setItem(STORE, json); } catch {}
  };
  persist();

  const root = el("div", { style: { position: "relative", width: "100%", height: "100%", display: "flex", gap: "10px", padding: "10px", boxSizing: "border-box", background: C.bg0 } });
  const left = el("div", { style: { width: "330px", flexShrink: "0", display: "flex", flexDirection: "column", gap: "6px", minHeight: "0" } });
  // the settings scroll; the run buttons stay at the bottom of the left column, as on the generate screens
  const settings = el("div", { style: { flex: "1", minHeight: "0", display: "flex", flexDirection: "column", gap: "6px", overflowY: "auto", scrollbarWidth: "thin" } });
  left.append(settings);
  const right = el("div", { style: { flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "8px" } });
  root.append(left, right);

  const inputCss = { background: C.bg2, color: C.text, border: `1px solid ${C.border}`, borderRadius: "6px", padding: "5px 7px", fontSize: "12px", fontFamily: "inherit", outline: "none", boxSizing: "border-box" };
  const line = (text, control, tip) => {
    const t = el("div", { text, style: { flex: "1", fontSize: "12px", color: C.text } });
    if (tip) { t.title = tip; t.style.cursor = "help"; }
    return row([t, control], "8px");
  };
  const numRow = (text, key, min, max, step, tip) => {
    const i = el("input", { type: "number", min, max, step, style: { ...inputCss, width: "80px" } });
    i.value = state[key];
    i.addEventListener("input", () => { const v = parseFloat(i.value); if (Number.isFinite(v)) { state[key] = v; persist(); } });
    return line(text, i, tip);
  };
  // a saved value that is no longer in the list stays visible (and the run then says what is missing)
  const combo = (key, options, placeholder) => {
    const s = el("select", { style: { ...inputCss, width: "100%" } });
    const opts = [...options];
    if (placeholder) opts.unshift("");
    if (state[key] && !opts.includes(state[key])) opts.push(state[key]);
    for (const o of opts) s.appendChild(el("option", { value: o, text: o || placeholder }));
    s.value = state[key] ?? "";
    s.addEventListener("change", () => { state[key] = s.value; persist(); });
    return s;
  };
  const warn = (text) => el("div", { text, style: { fontSize: "11px", color: "#ffb347" } });
  const box = (title, ...kids) => panel([label(title), ...kids]);

  // ── source ───────────────────────────────────────────────────────────────
  const src = createImageUpload("Source Image", state.upscaleImage, async (f) => {
    const n = f ? await uploadImage(f) : null; state.upscaleImage = n; persist(); newSource(); return n;
  }, { box: 200 });

  // ── method tabs ──────────────────────────────────────────────────────────
  const tabs = el("div", { style: { display: "flex", gap: "4px", flexShrink: "0" } });
  const tabBtn = {};
  const body = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } });
  for (const m of METHODS) {
    const b = el("button", { type: "button", text: m.label });
    b.addEventListener("click", () => { state.upscaleMethod = m.key; persist(); paintMethod(); showResult(); });
    tabBtn[m.key] = b; tabs.appendChild(b);
  }
  settings.append(box("Source Image", el("div", { style: { display: "flex", justifyContent: "center" } }, [src.el])), tabs, body);

  const builders = {
    async kandinsky(into) {
      const [load, vaeLoad] = await Promise.all([nodeInfo("KandinskyImageSRLoader"), nodeInfo("VAELoader")]);
      const cloud = rh?.isOn();
      if (!load && !cloud) { into.appendChild(box("Kandinsky ImageSR 2.0", warn("⚠ ComfyUI-KandinskySR 노드가 없습니다. install_requirements를 실행하고 ComfyUI를 재시작하세요."))); return; }
      let models = choices(load?.model);
      const vaes = choices(vaeLoad?.vae_name);
      if (cloud) models = [...new Set([...models, ...KD_CLOUD_MODELS])];
      // a value saved by the earlier node (a bundle folder) is not a model file
      if (state.kdModel && !state.kdModel.endsWith(".safetensors")) state.kdModel = "";
      if (!state.kdModel && models.length === 1) state.kdModel = models[0];
      if (!state.kdVae && vaes.includes(KD_VAE)) state.kdVae = KD_VAE;
      if (state.kdScale !== "x4") state.kdScale = "x2";
      persist();
      const scale = combo("kdScale", ["x2", "x4"]);
      scale.style.width = "80px";
      into.appendChild(box("Kandinsky ImageSR 2.0",
        col([label("Model"), combo("kdModel", models, "— select —")]),
        col([label("VAE"), combo("kdVae", vaes, cloud && !vaes.length ? KD_VAE : "— select —")]),
        line("Scale", scale),
        numRow("Creativity (0–8)", "kdCreativity", 0, 8, 1, "낮을수록 원본 그대로, 높을수록 디테일을 새로 만듭니다. 기본 4."),
        el("div", { text: "Models → models/diffusion_models/kandinsky-sr/", style: { fontSize: "10px", color: C.muted } })));
    },
    vosr(into) {
      into.appendChild(mountVosrPanel(state, persist, { C, el, panel, label, row, col }));
    },
    async seedvr2(into) {
      const d = await api.fetchApi("/krea2_one/seedvr2_models").then((r) => r.json()).catch(() => ({}));
      const models = (d.models || []).filter((x) => x !== "none");
      const off = combo("upscaleOffloadDevice", ["cpu", "cuda:0"]);
      into.append(
        box("SeedVR2 Models", col([label("DiT Model"), combo("upscaleDitModel", ["none", ...models])]), col([label("VAE Model"), combo("upscaleVaeModel", ["none", ...models])]),
          el("div", { text: "Models → models/SEEDVR2/", style: { fontSize: "10px", color: C.muted } })),
        box("Settings",
          numRow("Resolution (short edge)", "upscaleResolution", 16, 16384, 2),
          numRow("Max Resolution", "upscaleMaxResolution", 0, 16384, 2),
          numRow("Batch Size (4n+1)", "upscaleBatchSize", 1, 64, 4),
          numRow("Blocks to Swap", "upscaleBlocksToSwap", 0, 36, 1),
          col([label("Attention Mode"), combo("upscaleAttentionMode", SEEDVR2_ATTN_MODES)]),
          col([label("Color Correction"), combo("upscaleColorCorrection", SEEDVR2_COLOR_MODES)]),
          col([label("Offload Device"), off]),
          numRow("Input Noise Scale", "upscaleInputNoiseScale", 0, 1, 0.01),
          numRow("Latent Noise Scale", "upscaleLatentNoiseScale", 0, 1, 0.01),
          numRow("Seed", "seed", 0, 4294967295, 1)));
    },
  };
  let paintSeq = 0;
  async function paintMethod() {
    const key = builders[state.upscaleMethod] ? state.upscaleMethod : "kandinsky";
    state.upscaleMethod = key;
    for (const [k, b] of Object.entries(tabBtn)) {
      const on = k === key;
      b.style.cssText = `flex:1;cursor:pointer;font-family:inherit;font-size:11px;padding:7px 2px;border-radius:6px;font-weight:${on ? 700 : 400};border:1px solid ${on ? BRAND : C.border};background:${on ? BRAND : C.bg2};color:${on ? "#fff" : C.text};`;
    }
    const seq = ++paintSeq, into = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } });
    await builders[key](into);
    if (seq === paintSeq) { clear(body); body.appendChild(into); }
  }

  // ── result side ──────────────────────────────────────────────────────────
  const view = el("div", { style: { flex: "1", minHeight: "0", position: "relative", background: "#000", border: `1px solid ${C.border}`, borderRadius: "10px", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" } });
  const status = el("div", { style: { fontSize: "12px", color: C.muted, minHeight: "16px", flexShrink: "0" } });
  const runBtn = el("button", { type: "button", text: "▶ Upscale", style: { flex: "1", cursor: "pointer", fontFamily: "inherit", fontSize: "14px", fontWeight: "700", padding: "10px", borderRadius: "8px", border: "none", background: BRAND, color: "#fff" } });
  const stopBtn = el("button", { type: "button", text: "■ Stop", style: { cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "10px 16px", borderRadius: "8px", border: "none", background: "#7a1f1f", color: "#fff", display: "none" } });
  right.append(view, status);
  left.append(switchStrip(createGrainControl(state, { persist })));   // optional film grain on the upscaled picture
  left.append(el("div", { style: { display: "flex", gap: "8px", flexShrink: "0" } }, [runBtn, stopBtn]));

  // the same local / RunningHub switch as the image models (its Stop cancels the RunningHub task)
  const rh = createRhImage("upscale", { previewBox: view, genBtn: runBtn, stopBtn });
  window.addEventListener("tj-rh-changed", () => paintMethod());

  // Each method keeps its own result: switching the method tab shows that one against the source, at the same
  // zoom and bar position, so the three can be compared on the same spot.
  const zoom = { split: 50 };
  function showSource() {
    clear(view);
    if (state.upscaleImage) view.appendChild(el("img", { src: viewURL(state.upscaleImage, "", "input"), style: { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "contain" } }));
    else view.appendChild(el("div", { text: "Upscale 할 이미지를 왼쪽에 넣으세요", style: { color: C.muted, fontSize: "12px" } }));
  }
  function showResult() {
    for (const m of METHODS) tabBtn[m.key].textContent = state.results?.[m.key]?.source === state.upscaleImage && state.upscaleImage ? `${m.label} ●` : m.label;
    const r = state.results?.[state.upscaleMethod];
    if (!r || !state.upscaleImage || r.source !== state.upscaleImage) { showSource(); if (!running) status.textContent = ""; return; }
    clear(view);
    const compare = createCompareView(viewURL(r.source, "", "input"), viewURL(r.filename, r.subfolder, "output"), BRAND, zoom);
    const tag = (text, side) => el("div", { text, style: { position: "absolute", top: "8px", [side]: "8px", zIndex: "11", padding: "2px 8px", borderRadius: "4px", background: "rgba(0,0,0,.65)", color: "#fff", fontSize: "11px", pointerEvents: "none" } });
    // the labels sit beside the viewer, not inside it: adding a child to the viewer would reset its zoom
    view.append(compare, tag("Before", "left"), tag(`After · ${METHODS.find((m) => m.key === state.upscaleMethod).label}`, "right"));
    if (!running) status.textContent = `✓ ${metaLine(r.meta)} — output/${r.subfolder}/${r.filename}`;
  }
  function newSource() { Object.assign(zoom, { z: 1, px: 0, py: 0 }); showResult(); }

  let running = false;
  const sizeOf = (url) => new Promise((res) => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = () => res([0, 0]); i.src = url; });
  runBtn.addEventListener("click", async () => {
    if (running) return;
    let graph;
    try { graph = applyGrain(buildUpscaleTabGraph(state, rh.isOn()), state); } catch (e) { status.textContent = runBtn._tjError = e.message; return; }
    const snap = { ...state }, t0 = Date.now();
    runBtn._tjError = ""; running = true; runBtn.textContent = "Upscaling…"; runBtn.disabled = true; stopBtn.style.display = "";
    let pct = "";
    const tick = setInterval(() => { status.textContent = `Running… ${Math.round((Date.now() - t0) / 1000)}s ${pct}`; }, 500);
    try {
      const done = (await rh.use(graph)) ? await rh.run(graph) : await queuePrompt(graph, { onProgress: (p) => { pct = `· ${p}%`; } });
      const im = done.output.images[0];
      const seconds = Math.round((Date.now() - t0) / 1000);
      const url = viewURL(im.filename, im.subfolder, "output"), before = viewURL(snap.upscaleImage, "", "input");
      const [[w, h], [sw, sh]] = await Promise.all([sizeOf(url), sizeOf(before)]);
      const meta = { mode: "upscale", method: snap.upscaleMethod, upscaleImage: snap.upscaleImage, sourceWidth: sw, sourceHeight: sh, width: w, height: h, seconds, date: new Date().toISOString() };
      for (const k of META_KEYS[snap.upscaleMethod]) meta[k] = snap[k];
      await post("/save_meta", { filename: im.filename, subfolder: im.subfolder || "", meta });
      await post("/set_last_image", { unique_id: String(node.id), image: im, run: meta });
      (state.results ||= {})[snap.upscaleMethod] = { source: snap.upscaleImage, filename: im.filename, subfolder: im.subfolder || "", meta };
      persist();
      clearInterval(tick);
      running = false;
      showResult();
    } catch (e) {
      clearInterval(tick);
      status.textContent = e.message === "cancelled" ? "Stopped." : `Error: ${e.message}`;
      if (e.message !== "cancelled") runBtn._tjError = e.message;
    } finally {
      clearInterval(tick);
      running = false; runBtn.textContent = "▶ Upscale"; runBtn.disabled = false; stopBtn.style.display = "none";
    }
  });
  stopBtn.addEventListener("click", () => interrupt());

  // ── gallery (only upscaled pictures) ─────────────────────────────────────
  const setImage = (name) => { state.upscaleImage = name; persist(); src.setFilename(name); newSource(); };
  const gallery = createGalleryOverlay(
    { saveSubfolder: UPSCALE_SUBFOLDER }, {},
    (meta) => {        // Reuse: the source and the settings of that run
      for (const k of ["upscaleImage", ...(META_KEYS[meta.method] || [])]) if (meta[k] !== undefined) state[k] = meta[k];
      if (meta.method) state.upscaleMethod = meta.method;
      persist(); src.setFilename(state.upscaleImage); paintMethod(); newSource();
    },
    (_mode, _field, name) => setImage(name),
    { id: "upscale", label: "Upscale", folder: UPSCALE_SUBFOLDER, api: galleryApi, info: metaLine,
      sendTargets: [{ mode: "upscale", field: "upscaleImage", label: "→ Upscale" }] },
  );
  root.appendChild(gallery.el);
  fullscreenOverlay(gallery.el, root);   // same as the model galleries: it fills the whole window

  paintMethod();
  showResult();
  // the Next Gen queue drives this tab like a model: put a queued panel on it, then press ▶ Upscale
  const apply = (snap) => {
    const { results, ...settings } = snap;      // the finished pictures are not part of a queued panel
    Object.assign(state, settings); persist(); src.setFilename(state.upscaleImage); paintMethod(); showResult();
  };
  return { el: root, gallery, setImage, refresh: paintMethod, apply, genBtn: runBtn, previewBox: view };
}
