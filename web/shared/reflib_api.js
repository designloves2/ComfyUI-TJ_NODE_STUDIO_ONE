// reflib_api.js — client for ComfyUI-TJ_NODE's Reference Asset Library REST (/tj_node/reflib).
// The library itself lives in TJ_NODE; this pack only reads and edits it through these routes.
// Every call returns the route's JSON ({ ok, ... } or { ok:false, code, detail }).
import { api } from "../../../scripts/api.js";

const BASE = "/tj_node/reflib";

async function call(path, options) {
  try {
    const r = await api.fetchApi(BASE + path, options);
    return await r.json();
  } catch (e) {
    return { ok: false, code: "UNREACHABLE", detail: String(e?.message || e) };
  }
}

const post = (path, body) => call(path, {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}),
});

/** @mentions only match word characters, so spaces and hyphens in an asset name become "_". */
export const mentionName = (s) => String(s ?? "").trim().replace(/[\s-]+/g, "_");

// Live, user-editable list (ComfyUI-TJ_NODE keeps it). Mutated in place so every importer sees changes;
// the 7 built-in names are the fallback when the server cannot be reached.
export const FALLBACK_CATEGORIES = ["character", "background", "prop", "music", "voice", "video", "etc"];
export const FIXED_CATEGORY = "etc";
export const CATEGORIES = [...FALLBACK_CATEGORIES];
export const categoryCounts = {};
const catListeners = new Set();
export const onCategoriesChanged = (fn) => { catListeners.add(fn); return () => catListeners.delete(fn); };
function applyCategories(rows) {
  const names = rows.map(r => r.name);
  CATEGORIES.splice(0, CATEGORIES.length, ...names);
  for (const k of Object.keys(categoryCounts)) delete categoryCounts[k];
  for (const r of rows) categoryCounts[r.name] = r.count || 0;
  for (const fn of catListeners) { try { fn(); } catch { /* listener failed */ } }
}

/** Reads the category list from the server into CATEGORIES (keeps the fallback when unreachable / too old). */
export async function loadCategories() {
  const r = await call("/categories");
  if (r?.ok && Array.isArray(r.categories) && r.categories.length) applyCategories(r.categories);
  return r;
}
async function catCall(path, body) {
  const r = await post(path, body);
  if (r?.ok && Array.isArray(r.categories)) applyCategories(r.categories);
  return r;
}

export const reflib = {
  addCategory: (name) => catCall("/categories/add", { name }),
  renameCategory: (name, new_name) => catCall("/categories/rename", { name, new_name }),
  deleteCategory: (name, move_to) => catCall("/categories/delete", { name, move_to }),
  orderCategories: (names) => catCall("/categories/order", { names }),
  info: () => call("/info"),
  list: (kind) => call(`/assets?limit=5000${kind ? `&kind=${encodeURIComponent(kind)}` : ""}`),
  detail: (id) => call(`/assets/${id}`),
  projects: () => call("/projects"),
  project: (id) => call(`/projects/${id}`),
  saveProject: (body) => post("/projects", body),
  deleteProject: (id) => post(`/projects/${id}/delete`),
  resolve: (body) => post("/resolve", body),
  waveform: (id, bins = 600) => call(`/waveform/${id}?bins=${bins}`),
  update: (id, body) => post(`/assets/${id}/update`, body?.name != null ? { ...body, name: mentionName(body.name) } : body),
  remove: (id, force) => post(`/assets/${id}/delete`, { force: !!force }),
  upload(file, { category, subcategory = "", name = "" }) {
    const form = new FormData();
    form.append("file", file);
    form.append("category", category);
    if (subcategory) form.append("subcategory", subcategory);
    form.append("name", mentionName(name || file.name.replace(/\.[^.]+$/, "")));
    return call("/assets", { method: "POST", body: form });
  },
  createSet: (body) => post("/sets", body?.name != null ? { ...body, name: mentionName(body.name) } : body),
  replace(id, file) {
    const form = new FormData();
    form.append("file", file);
    return call(`/assets/${id}/replace`, { method: "POST", body: form });
  },
  thumbUrl: (a) => api.apiURL(`${BASE}/thumb/${a.id}?v=${Math.round(a.updated || 0)}`),
  memberThumbUrl: (id) => api.apiURL(`${BASE}/thumb/${id}`),
  fileUrl: (a) => api.apiURL(`${BASE}/file/${a.id}?v=${Math.round(a.updated || 0)}`),
};

/** "CODE: detail" for a failed reply. */
export function reflibError(r) {
  return `${r?.code || "ERROR"}: ${r?.detail || "request failed"}`;
}
