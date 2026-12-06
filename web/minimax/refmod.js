// refmod.js — RefMod support (ComfyUI-MiniMaxH3Mod): saved reference latents (.safetensors in models/refmods) that
// ride the model's own reference path. In this node they are an ON / OFF layer of the Reference (REF2VA) mode:
//   state.refMod = { on, retention, slots: [{ name, strength, copies }] }
// and the graph gets  Load H3 RefMods -> Apply H3 RefMod  between the reference conditioning and the guider.
// The list of mods comes from that pack's GET /refmods/library (metadata only, no tensors).

export const REFMOD_NODES = ["MiniMaxH3RefModsLoader", "MiniMaxH3RefModApply"];
export const REFMOD_MAX_SLOTS = 8;
export const REFMOD_REPO = "https://github.com/Luisacaotica/ComfyUI-MiniMaxH3Mod";
const clamp = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

export function normalizeRefMod(saved) {
  const slots = (Array.isArray(saved?.slots) ? saved.slots : []).slice(0, REFMOD_MAX_SLOTS).map(s => ({
    name: String(s?.name || ""),
    strength: clamp(s?.strength, 0, 1, 1),
    copies: Math.round(clamp(s?.copies, 1, 10, 1)),
  }));
  if (!slots.length) slots.push({ name: "", strength: 1, copies: 1 });
  return { on: !!saved?.on, retention: clamp(saved?.retention, 0, 1, 1), slots };
}

export const refModAvailable = (avail) => !!(avail?.MiniMaxH3RefModsLoader && avail?.MiniMaxH3RefModApply);
export const refModNames = (rm) => (rm?.slots || []).map(s => s.name).filter(Boolean);

/** Is the layer going to run for this state? (Reference mode only, pack present, at least one mod chosen.) */
export function refModActive(state, avail) {
  return state.generationMode === "reference" && !!state.refMod?.on && refModAvailable(avail) && refModNames(state.refMod).length > 0;
}

/** Adds Loader + Apply after the given conditioning link(s); returns the new links (same shape as the input). */
export function addRefModToGraph(g, state, links, ids) {
  const rm = normalizeRefMod(state.refMod);
  const loader = { show_info: false };
  for (let i = 1; i <= REFMOD_MAX_SLOTS; i++) {
    const s = rm.slots[i - 1];
    loader[`mod_${i}`] = s?.name || "(none)";
    loader[`strength_${i}`] = s?.name ? s.strength : 1;
    loader[`copies_${i}`] = s?.name ? s.copies : 1;
  }
  g[ids.loader] = { class_type: "MiniMaxH3RefModsLoader", inputs: loader };
  const apply = (id, cond) => {
    g[id] = { class_type: "MiniMaxH3RefModApply", inputs: {
      conditioning: cond, mods: [ids.loader, 0], override: false, retention: rm.retention,
      curve_direction: "constant", scramble_seed: -1, curve_shape: "linear", curve_value: 1.0,
    }};
    return [id, 0];
  };
  return { cond: apply(ids.apply, links.cond), hrCond: links.hrCond ? apply(ids.hrApply, links.hrCond) : null };
}

// ── mod list (pack route), cached for a few seconds ──────────────────────────────────────────────
let cache = { at: 0, data: null };
/** { installed, mods: [{name, kind, tokens, shape, concept, description, path}] } */
export async function listRefMods(force = false) {
  if (!force && cache.data && Date.now() - cache.at < 3000) return cache.data;
  let data = { installed: false, mods: [] };
  try {
    const r = await fetch("/refmods/library");
    if (r.ok) { const mods = await r.json(); if (Array.isArray(mods)) data = { installed: true, mods }; }
  } catch { /* server down: shown as not installed */ }
  cache = { at: Date.now(), data };
  return data;
}

export async function deleteRefMod(path) {
  const r = await fetch("/tj_studio_one/refmods/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path }) });
  return r.json();
}

export const tokensOf = (mods, rm) => (rm?.slots || []).reduce((sum, s) => {
  const m = mods.find(x => x.name === s.name);
  return sum + (m && s.strength > 0 ? (m.tokens || 0) * s.copies : 0);
}, 0);

// ── previews saved at registration (thumbnails for images / videos, a playable clip for audio) ──
const baseName = (n) => String(n || "").replace(/_(visual|audio)$/, "");
let pvCache = { at: 0, data: {} };
export async function listPreviews(force = false) {
  if (!force && Date.now() - pvCache.at < 3000) return pvCache.data;
  let data = {};
  try { const r = await fetch("/tj_studio_one/refmods/previews"); if (r.ok) data = await r.json(); } catch { /* none */ }
  pvCache = { at: Date.now(), data };
  return data;
}
/** [{kind, label, file, url}] for a mod ([] when it was made elsewhere and has no saved preview) */
export function previewsOf(all, mod) {
  const key = all[mod.name] ? mod.name : all[baseName(mod.name)] ? baseName(mod.name) : null;
  if (!key) return [];
  return all[key].map(i => ({ ...i, url: `/tj_studio_one/refmods/preview_file?name=${encodeURIComponent(key)}&file=${encodeURIComponent(i.file)}` }));
}
/** items: [{kind, label, ext, blob}] — saved next to the mod so the Mods tab can show what it is made of */
export async function savePreviews(name, items) {
  const meta = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i], file = `${i}_${it.kind}.${it.ext}`;
    const r = await fetch(`/tj_studio_one/refmods/preview_file?name=${encodeURIComponent(name)}&file=${encodeURIComponent(file)}${i === 0 ? "&reset=1" : ""}`, { method: "POST", body: it.blob });
    if (!r.ok) continue;
    meta.push({ kind: it.kind, label: it.label, file });
  }
  await fetch("/tj_studio_one/refmods/preview_meta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, items: meta }) });
  pvCache.at = 0;
}

/** Copies a RefMod file made elsewhere into models/refmods. Returns {ok, exists?, error?} */
export async function importRefMod(file, overwrite = false) {
  const r = await fetch(`/tj_studio_one/refmods/import?name=${encodeURIComponent(file.name)}${overwrite ? "&overwrite=1" : ""}`, { method: "POST", body: file });
  return r.json();
}
