// film_grain.js — optional film grain on the finished picture of every image node (and the upscale stage).
//
// The node (TJ) Film Grain (core ComfyUI-TJ_NODE v2.40.0+, class TJ_FilmGrain) takes an IMAGE, so it works on one picture
// as well as on video frames. A capsule switch "Film Grain" sits above SEED; the settings (Amount, Size, Color, Lum bias,
// Noise) only appear while it is on. Before a graph is queued, applyGrain() puts one TJ_FilmGrain node in front of every
// final SaveImage / PreviewImage, so the saved file (and the preview) carries the grain. Nothing is saved when it is off.
//
// State: one key per node, `grain` = { on, amount, size, color, lumBias, noiseMode } (add `grain: saved.grain || null`
// to the node's defaultState so it survives a reload). Local only: RunningHub has no such node and refuses the graph.
import { api } from "../../../scripts/api.js";
const BRAND = "#7612DA";
const T = { bg2: "#181818", border: "#2a2a2a", text: "#dedede", muted: "#8a8a8a" };

export const GRAIN_DEFAULTS = { on: false, amount: 0.25, size: 0.1, color: 0, lumBias: 0, noiseMode: "smooth" };

export const grainOf = (state) => ({ ...GRAIN_DEFAULTS, ...(state && state.grain && typeof state.grain === "object" ? state.grain : {}) });

let _avail = null;   // cached "is the core node installed" answer
export async function grainAvailable() {
  if (_avail != null) return _avail;
  try {
    const r = await fetch("/object_info/TJ_FilmGrain");
    const d = r.ok ? await r.json() : null;
    _avail = !!(d && d.TJ_FilmGrain);
  } catch { _avail = false; }
  return _avail;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Put a TJ_FilmGrain node in front of every final picture node of `prompt` (mutates it). Pose renders and the
// pre-processing previews ("PP:") are not final pictures and are left alone.
export function applyGrain(prompt, state) {
  const g = grainOf(state);
  if (!g.on || !prompt) return prompt;
  for (const [id, node] of Object.entries(prompt)) {
    if (!node || (node.class_type !== "SaveImage" && node.class_type !== "PreviewImage")) continue;
    if (/^PP:/.test(id) || /(^|:)(samSave|poseRender)/i.test(id)) continue;
    if (/\/pose\//i.test(String(node.inputs?.filename_prefix || ""))) continue;
    const src = node.inputs?.images;
    if (!Array.isArray(src)) continue;
    const gid = `${id}:grain`;
    prompt[gid] = { class_type: "TJ_FilmGrain", inputs: {
      images: src, amount: clamp(Number(g.amount) || 0, 0, 1), size: clamp(Number(g.size) || 0.1, 0.01, 3),
      color: clamp(Number(g.color) || 0, 0, 1), lum_bias: clamp(Number(g.lumBias) || 0, 0, 1),
      noise_mode: g.noiseMode === "grainy" ? "grainy" : "smooth", seed: 0, animated: false,
    } };
    node.inputs.images = [gid, 0];
  }
  return prompt;
}

function h(tag, props = {}, kids = []) {
  const e = document.createElement(tag);
  const { style, text, ...rest } = props;
  if (style) Object.assign(e.style, style);
  if (text != null) e.textContent = text;
  for (const [k, v] of Object.entries(rest)) e[k] = v;
  for (const c of kids) if (c) e.appendChild(c);
  return e;
}

// Capsule switch + the options that only show while it is on. `persist` saves the node state.
export function createGrainControl(state, ctx = {}) {
  const wrap = h("div", { style: { display: "flex", flexDirection: "column", gap: "4px", padding: "2px 2px" } });
  const head = h("div", { style: { display: "flex", alignItems: "center", gap: "8px" } });
  const lab = h("div", { text: "Film Grain", style: { fontSize: "11px", color: T.text, fontWeight: "600", flex: "1" } });
  const stat = h("div", { style: { fontSize: "10px", color: T.muted } });
  const cap = h("button", { type: "button", style: {
    position: "relative", width: "46px", height: "22px", borderRadius: "11px", border: "none", padding: "0",
    flexShrink: "0", transition: "background .15s", fontFamily: "inherit", cursor: "pointer",
  } });
  const knob = h("div", { style: { position: "absolute", top: "3px", width: "16px", height: "16px", borderRadius: "50%", background: "#fff", transition: "left .15s" } });
  cap.appendChild(knob);
  head.append(lab, stat, cap);
  const opts = h("div", { style: { display: "none", flexDirection: "column", gap: "4px", padding: "6px", background: T.bg2, border: `1px solid ${T.border}`, borderRadius: "6px" } });
  wrap.append(head, opts);

  const get = () => grainOf(state);
  const set = (patch) => { state.grain = { ...get(), ...patch }; ctx.persist?.(); };
  const field = (title, key, lo, hi, step) => {
    const i = h("input", { type: "number", min: String(lo), max: String(hi), step: String(step), value: String(get()[key]),
      style: { width: "100%", boxSizing: "border-box", background: "#111", color: T.text, border: `1px solid ${T.border}`, borderRadius: "4px", padding: "3px 5px", fontSize: "11px", fontFamily: "inherit" } });
    i.addEventListener("change", () => { const v = parseFloat(i.value); const c = Number.isFinite(v) ? clamp(v, lo, hi) : GRAIN_DEFAULTS[key]; i.value = String(c); set({ [key]: c }); });
    return h("div", { style: { flex: "1", minWidth: "0" } }, [h("div", { text: title, style: { fontSize: "10px", color: T.muted, marginBottom: "2px" } }), i]);
  };
  const mode = h("select", { style: { width: "100%", boxSizing: "border-box", background: "#111", color: T.text, border: `1px solid ${T.border}`, borderRadius: "4px", padding: "3px 5px", fontSize: "11px", fontFamily: "inherit" } },
    ["smooth", "grainy"].map(v => h("option", { value: v, text: v })));
  mode.value = get().noiseMode;
  mode.addEventListener("change", () => set({ noiseMode: mode.value }));
  opts.append(
    h("div", { style: { display: "flex", gap: "6px" } }, [field("Amount", "amount", 0, 1, 0.05), field("Size", "size", 0.01, 3, 0.05)]),
    h("div", { style: { display: "flex", gap: "6px" } }, [field("Color", "color", 0, 1, 0.1), field("Lum bias", "lumBias", 0, 1, 0.1)]),
    h("div", {}, [h("div", { text: "Noise", style: { fontSize: "10px", color: T.muted, marginBottom: "2px" } }), mode]),
  );

  let usable = true;
  function refresh() {
    const on = !!get().on && usable;
    cap.disabled = !usable;
    cap.style.background = on ? BRAND : "#3a3a3a";
    cap.style.opacity = usable ? "1" : "0.45";
    cap.style.cursor = usable ? "pointer" : "not-allowed";
    knob.style.left = on ? "27px" : "3px";
    stat.textContent = usable ? (on ? "ON" : "OFF") : "needs ComfyUI-TJ_NODE v2.40.0+";
    stat.style.color = on ? BRAND : T.muted;
    opts.style.display = on ? "flex" : "none";
    wrap.title = "Adds film grain to the finished picture (and to the upscaled one). Local only — not available on RunningHub.";
  }
  cap.addEventListener("click", () => { if (!usable) return; set({ on: !get().on }); refresh(); });
  refresh();
  grainAvailable().then((ok) => { usable = ok; refresh(); });
  return { el: wrap, refresh };
}

// ── Gallery: add grain to one finished picture, on its own (no generation) ──────────────────────────────
// openGrainDialog({filename, subfolder}, onDone): a small window with the grain settings; "Add grain" copies the picture to
// input/, runs LoadImage -> TJ_FilmGrain -> SaveImage and saves "<name>_grain_NNNNN.png" next to the original (the original
// is kept). Pictures only. Settings are remembered in localStorage `tj_grain_gallery`.
const GKEY = "tj_grain_gallery";
function loadGalleryGrain() { try { return { ...GRAIN_DEFAULTS, ...JSON.parse(localStorage.getItem(GKEY) || "{}") }; } catch { return { ...GRAIN_DEFAULTS }; } }

export async function addGrainToImage(img, g) {
  const sub = img.subfolder || "";
  const r = await fetch(`/view?filename=${encodeURIComponent(img.filename)}&subfolder=${encodeURIComponent(sub)}&type=output`);
  if (!r.ok) throw new Error("could not read the picture");
  const blob = await r.blob();
  const srcName = "tj_grain_src.png";
  const fd = new FormData();
  fd.append("image", new File([blob], srcName, { type: blob.type || "image/png" }));
  fd.append("overwrite", "true"); fd.append("type", "input");
  const up = await api.fetchApi("/upload/image", { method: "POST", body: fd });
  if (!up.ok) throw new Error("upload failed");
  const upName = (await up.json()).name || srcName;
  const stem = img.filename.replace(/\.[^.]+$/, "").replace(/_grain(_\d+_?)?$/, "").replace(/_+$/, "");
  const prompt = {
    L: { class_type: "LoadImage", inputs: { image: upName } },
    G: { class_type: "TJ_FilmGrain", inputs: {
      images: ["L", 0], amount: clamp(Number(g.amount) || 0, 0, 1), size: clamp(Number(g.size) || 0.1, 0.01, 3),
      color: clamp(Number(g.color) || 0, 0, 1), lum_bias: clamp(Number(g.lumBias) || 0, 0, 1),
      noise_mode: g.noiseMode === "grainy" ? "grainy" : "smooth", seed: 0, animated: false } },
    S: { class_type: "SaveImage", inputs: { images: ["G", 0], filename_prefix: (sub ? sub + "/" : "") + stem + "_grain" } },
  };
  return await new Promise(async (resolve, reject) => {
    const seen = {}; let pid = null;
    const cleanup = () => { api.removeEventListener("executed", onEx); api.removeEventListener("execution_error", onErr); };
    const check = () => { if (pid && seen[pid]) { cleanup(); resolve(seen[pid]); } };
    const onEx = (ev) => { const d = ev.detail; if (d?.output?.images?.length) { seen[d.prompt_id] = d.output.images[0]; check(); } };
    const onErr = (ev) => { if (!pid || ev.detail?.prompt_id === pid) { cleanup(); reject(new Error(ev.detail?.exception_message || "failed")); } };
    api.addEventListener("executed", onEx); api.addEventListener("execution_error", onErr);
    try {
      const resp = await api.fetchApi("/prompt", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, client_id: api.clientId }) });
      const d = await resp.json();
      if (d.error) { cleanup(); reject(new Error(d.error.message || "queue failed")); return; }
      pid = d.prompt_id; check();
      // the page may not get websocket events (hidden tab): also look at the history
      const poll = setInterval(async () => {
        if (!pid || seen[pid]) { clearInterval(poll); return; }
        try {
          const hr = await api.fetchApi(`/history/${pid}`); const hj = await hr.json();
          const o = hj?.[pid]?.outputs?.S?.images?.[0];
          if (o) { seen[pid] = o; clearInterval(poll); check(); }
          else if (hj?.[pid]?.status?.status_str === "error") { clearInterval(poll); cleanup(); reject(new Error("failed")); }
        } catch {}
      }, 1500);
    } catch (e) { cleanup(); reject(e); }
  });
}

// `imgs` = one picture or a list of {filename, subfolder}; `metaApi` = { load(img) -> meta, save(out, meta) } copies the settings
// record to the new file so Reuse works. Several pictures run one after another.
export function openGrainDialog(imgs, onDone, metaApi, pool) {
  const start = (Array.isArray(imgs) ? imgs : [imgs]).filter(Boolean);
  const all = (Array.isArray(pool) && pool.length ? pool : start);
  if (!all.length) return;
  const keyOf = (x) => `${x.subfolder || ""}|${x.filename}`;
  const chosen = new Set(start.map(keyOf));
  if (!chosen.size) chosen.add(keyOf(all[0]));
  const pick = () => all.filter(x => chosen.has(keyOf(x)));
  const g = loadGalleryGrain();
  const ov = h("div", { style: { position: "fixed", inset: "0", background: "rgba(0,0,0,.6)", zIndex: "2147483000", display: "flex", alignItems: "center", justifyContent: "center" } });
  const box = h("div", { style: { background: "#1c1c1c", border: `1px solid ${T.border}`, borderRadius: "8px", padding: "14px", width: "420px", maxHeight: "92vh", overflow: "auto", display: "flex", flexDirection: "column", gap: "8px", color: T.text, fontFamily: "inherit" } });
  const inp = (key, lo, hi, step) => {
    const i = h("input", { type: "number", min: String(lo), max: String(hi), step: String(step), value: String(g[key]),
      style: { width: "100%", boxSizing: "border-box", background: "#111", color: T.text, border: `1px solid ${T.border}`, borderRadius: "4px", padding: "3px 5px", fontSize: "12px" } });
    i.addEventListener("change", () => { const v = parseFloat(i.value); g[key] = Number.isFinite(v) ? clamp(v, lo, hi) : GRAIN_DEFAULTS[key]; i.value = String(g[key]); });
    return i;
  };
  const row = (a, ia, b, ib) => h("div", { style: { display: "flex", gap: "8px" } }, [a, b].map((t, n) =>
    h("div", { style: { flex: "1" } }, [h("div", { text: t, style: { fontSize: "10px", color: T.muted, marginBottom: "2px" } }), [ia, ib][n]])));
  const mode = h("select", { style: { width: "100%", background: "#111", color: T.text, border: `1px solid ${T.border}`, borderRadius: "4px", padding: "3px 5px", fontSize: "12px" } },
    ["smooth", "grainy"].map(v => h("option", { value: v, text: v })));
  mode.value = g.noiseMode; mode.addEventListener("change", () => { g.noiseMode = mode.value; });
  const countEl = h("div", { style: { fontSize: "11px", color: T.muted } });
  const picker = h("div", { style: { display: all.length > 1 ? "grid" : "none", gridTemplateColumns: "repeat(auto-fill,minmax(64px,1fr))", gap: "4px", maxHeight: "190px", overflow: "auto", padding: "4px", background: "#111", borderRadius: "6px" } });
  const upd = () => { countEl.textContent = `${chosen.size} of ${all.length} picture${all.length === 1 ? "" : "s"} selected — click pictures to add or remove`; for (const [k, c] of cells) { c.style.outline = chosen.has(k) ? `2px solid ${BRAND}` : "2px solid transparent"; c.style.opacity = chosen.has(k) ? "1" : "0.5"; } };
  const cells = new Map();
  for (const x of all) {
    const im = h("img", { loading: "lazy", src: `/view?filename=${encodeURIComponent(x.filename)}&subfolder=${encodeURIComponent(x.subfolder || "")}&type=output&preview=webp;80`, title: x.filename,
      style: { width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: "4px", cursor: "pointer", outlineOffset: "-2px" } });
    im.addEventListener("click", () => { if (busy) return; const k = keyOf(x); if (chosen.has(k)) { if (chosen.size > 1) chosen.delete(k); } else chosen.add(k); upd(); });
    cells.set(keyOf(x), im); picker.appendChild(im);
  }
  const status = h("div", { style: { fontSize: "11px", color: T.muted, minHeight: "14px" } });
  const mkBtn = (text, bg) => h("button", { type: "button", text, style: { background: bg, color: "#fff", border: "none", borderRadius: "5px", padding: "6px 12px", fontSize: "12px", cursor: "pointer", fontFamily: "inherit" } });
  let busy = false;
  const go = mkBtn("Add grain", BRAND), cancel = mkBtn("Close", "#3a3a3a");
  cancel.onclick = () => { if (!busy) ov.remove(); };
  go.onclick = async () => {
    if (busy) return;
    if (!(await grainAvailable())) { status.textContent = "needs ComfyUI-TJ_NODE v2.40.0+ (Film Grain node)"; return; }
    busy = true; go.disabled = true; status.textContent = "Adding grain…";
    const list = pick(); const outs = []; let failed = 0, last = "";
    try {
      localStorage.setItem(GKEY, JSON.stringify({ amount: g.amount, size: g.size, color: g.color, lumBias: g.lumBias, noiseMode: g.noiseMode }));
      for (let i = 0; i < list.length; i++) {
        status.textContent = list.length > 1 ? `Adding grain… ${i + 1}/${list.length}` : "Adding grain…";
        try {
          const out = await addGrainToImage(list[i], g);
          if (metaApi) { try { const m = await metaApi.load(list[i]); if (m && typeof m === "object") await metaApi.save(out, { ...m, grain: { ...g } }); } catch {} }
          outs.push(out);
        } catch (e) { failed++; last = e?.message || String(e); }
      }
      status.textContent = failed ? `✓ ${outs.length} saved, ✕ ${failed} failed (${last})` : (outs.length > 1 ? `✓ Saved ${outs.length} pictures` : `✓ Saved ${outs[0].filename}`);
      busy = false; go.disabled = false;
      if (outs.length) { try { onDone?.(outs); } catch {} }
    } catch (e) { status.textContent = `✕ ${e?.message || e}`; busy = false; go.disabled = false; }
  };
  box.append(
    h("div", { text: "✨ Add film grain", style: { fontSize: "13px", fontWeight: "700" } }),
    countEl, picker,
    row("Amount", inp("amount", 0, 1, 0.05), "Size", inp("size", 0.01, 3, 0.05)),
    row("Color", inp("color", 0, 1, 0.1), "Lum bias", inp("lumBias", 0, 1, 0.1)),
    h("div", {}, [h("div", { text: "Noise", style: { fontSize: "10px", color: T.muted, marginBottom: "2px" } }), mode]),
    h("div", { text: "Saves a new picture next to the original (name ends with _grain). Local only.", style: { fontSize: "10px", color: T.muted } }),
    status,
    h("div", { style: { display: "flex", gap: "8px", justifyContent: "flex-end" } }, [cancel, go]),
  );
  upd();
  ov.appendChild(box);
  ov.addEventListener("click", (e) => { if (e.target === ov && !busy) ov.remove(); });
  document.body.appendChild(ov);
}
