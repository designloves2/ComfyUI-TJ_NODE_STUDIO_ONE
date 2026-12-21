// ui_image_gallery_picker.js — cross-tool gallery picker for image-upload cards. Lets a card
// (e.g. MiniMax H3's reference/first-frame slots) pick an image from any of the 5 image
// tools' own galleries instead of only local file upload. Picking copies the file into
// ComfyUI's input folder (via that tool's own copy_to_input route, filename comes back
// unique) and hands the filename to the caller — same mechanism each tool's own gallery
// "Send to" already uses, just exposed as a standalone overlay any tool can open.
import { el, clear } from "../klein/core_klein.js";
import { setThumb, wireCacheButton } from "./gallery_thumb.js";
import { attachSensitiveToggle, mediaKey, isBlurred, wireRevealButton } from "./ui_sensitive_media.js";
import { mountGalleryLayout } from "./gallery_layout.js";
import { createGallerySidebar, DRAG_TYPE } from "./gallery_sidebar.js";
import { reflib } from "./reflib_api.js";

export const IMAGE_GALLERY_TOOLS = [
  // INPUT first and default: it is where a picture the user brought themselves already
  // lives, and where every previous pick was copied to — so it is the most likely place
  // to find the image being looked for, and it needs no copy step at all.
  { id: "input",    label: "INPUT folder",    api: "/tj_shared",     subfolder: "", input: true },
  // OUTPUT right next to it (user: "위치는 INPUT 옆에 추가") — the whole output/ tree
  // recursively, for a picture from a tool with no tab of its own here, or saved
  // somewhere none of the per-tool tabs below would find it.
  { id: "output",   label: "OUTPUT folder",   api: "/tj_shared",     subfolder: "", output: true },
  { id: "krea2",    label: "Krea2",           api: "/krea2_one",     subfolder: "one_krea2", nodeKey: "krea2" },
  { id: "zimage",   label: "Z-Image",         api: "/z_image_turbo", subfolder: "one_z-image", nodeKey: "zimage" },
  { id: "klein",    label: "Flux2 Klein",     api: "/flux_klein",    subfolder: "one_flux2-klein", nodeKey: "klein" },
  { id: "qwen2511", label: "Qwen Image 2511", api: "/qwen2511_one",  subfolder: "one_qwen2511", nodeKey: "qwen2511" },
  { id: "qwen21",   label: "Qwen Image 2.1",  api: "/qwenimage21_one", subfolder: "one_qwen21", nodeKey: "qwen21" },
  { id: "sdxl",     label: "SDXL",           api: "/sdxl_one",      subfolder: "one_sdxl", nodeKey: "sdxl_one" },
  { id: "anima",    label: "Anima",           api: "/anima_one",     subfolder: "one_anima", nodeKey: "anima" },
  { id: "ideogram46", label: "Ideogram 4.6",  api: "/ideogram46_one", subfolder: "one_ideogram46", nodeKey: "ideogram46" },
  { id: "moss",     label: "Moss Image",      api: "/moss_one",      subfolder: "one_moss", nodeKey: "moss" },
  // MiniMax H3's Image Generator (T2I/Reference to Image/Character Sheet) stills. Listed by H3's own /images route,
  // which leaves out the clips' extracted last frames (<folder>/frames) — those get their own tab right after it, so the
  // image tab only shows what the Image Generator made and the frames can still be picked as an attachment.
  { id: "minimaxh3", label: "H3 Image",       api: "/minimax_h3_one", subfolder: "one_minimax_h3", route: "images", nodeKey: "minimax_h3", hide: ["frames", "_latent_checkpoints", "_manifests"], countKind: "image" },
  { id: "minimaxh3f", label: "H3 Frames",     api: "/minimax_h3_one", subfolder: "one_minimax_h3", route: "images", scope: "frames" },
  // Vertex Image (Nano Banana) results; its own /images route also lists JPEG and leaves out its chat assets.
  { id: "upscale",  label: "Upscale",         api: "/upscale_one",   subfolder: "one_upscale", nodeKey: "upscale" },
  { id: "vertex",   label: "Vertex Image",    api: "/tj_vertex",     subfolder: "vertex-image-one-tj", route: "images" },
];

// Each per-tool tab reads the folder set in that tool's ⚙ Settings (save_subfolder; H3 images: img_save_subfolder,
// then save_subfolder), and the default above only when nothing is set — so a folder the user typed in Settings is
// the one listed here. Vertex has no folder setting and keeps its fixed folder.
const DEFAULT_SUB = Object.fromEntries(IMAGE_GALLERY_TOOLS.map(t => [t.id, t.subfolder]));
const NO_CONFIG = new Set(["input", "output", "vertex", "upscale"]);
let foldersAt = 0, foldersPending = null;
export function resolveToolSubfolders() {
  if (Date.now() - foldersAt < 3000) return Promise.resolve();
  if (foldersPending) return foldersPending;
  const cfgCache = {};
  foldersPending = Promise.all(IMAGE_GALLERY_TOOLS.filter(t => !NO_CONFIG.has(t.id)).map(async (t) => {
    try {
      cfgCache[t.api] ??= fetch(`${t.api}/config`).then(r => r.ok ? r.json() : {}).catch(() => ({}));
      const cfg = await cfgCache[t.api];
      const clean = (v) => String(v || "").trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
      const set = t.api === "/minimax_h3_one" ? (clean(cfg.img_save_subfolder) || clean(cfg.save_subfolder)) : clean(cfg.save_subfolder);
      t.subfolder = set || DEFAULT_SUB[t.id];
    } catch { t.subfolder = DEFAULT_SUB[t.id]; }
  })).then(() => { foldersAt = Date.now(); foldersPending = null; });
  return foldersPending;
}
const liveSub = (tool) => IMAGE_GALLERY_TOOLS.find(t => t.id === tool.id)?.subfolder ?? tool.subfolder;

// One page of a per-tool gallery (not INPUT / OUTPUT): the tool's own list route (default the generic /gallery),
// optionally limited to a scope (H3 Frames).
export function toolGalleryUrl(tool, offset, limit, sub) {
  return `${tool.api}/${tool.route || "gallery"}?offset=${offset}&limit=${limit}&subfolder=${encodeURIComponent(sub || liveSub(tool))}${tool.scope ? `&scope=${tool.scope}` : ""}`;
}

const BRAND = "#7612DA";
const C = { bg1: "#111111", bg2: "#181818", border: "#2a2a2a", text: "#dedede", muted: "#565656" };

async function fetchGallery(tool, offset, limit, folderSubfolder = "") {
  try {
    if (!tool.input && !tool.output) await resolveToolSubfolders();
    const url = tool.input
      ? `${tool.api}/input_gallery?offset=${offset}&limit=${limit}&subfolder=${encodeURIComponent(folderSubfolder)}`
      : tool.output
      ? `${tool.api}/output_gallery?offset=${offset}&limit=${limit}&subfolder=${encodeURIComponent(folderSubfolder)}`
      : toolGalleryUrl(tool, offset, limit, folderSubfolder);
    const r = await fetch(url);
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } catch { return { images: [], total: 0 }; }
}

// Folder tree (2 levels) for the INPUT/OUTPUT tabs' own navigation dropdown — these two
// can otherwise be a huge flat pile of every image anywhere in that tree, pushing the
// actual thumbnails off screen (user: "폴더가 너무 많으면 이미지가 다 밀려 보이니 불편").
async function fetchFolders(root) {
  try {
    const r = await fetch(`/tj_shared/gallery_folders?root=${root}`);
    if (!r.ok) throw new Error(String(r.status));
    const d = await r.json();
    return d.folders || [];
  } catch { return []; }
}

async function copyToInput(tool, img) {
  // Already in input/ — copying it onto itself would only make a duplicate under a new
  // unique name, so the existing filename is handed straight back.
  if (tool.input) return img.filename;
  // The generic OUTPUT tab isn't one specific tool's own copy_to_input route (it browses
  // every tool's output at once) — /tj_shared has its own for exactly this.
  const api = tool.output ? "/tj_shared" : tool.api;
  const r = await fetch(`${api}/copy_to_input`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: img.filename, subfolder: img.subfolder || "", type: "output" }),
  });
  const d = await r.json();
  if (!d.ok) throw new Error(d.error || "copy failed");
  return d.filename;
}

// An image asset from the Asset Library, copied into input/ under a stable name (re-picking overwrites it).
async function assetToInput(id) {
  const r = await fetch(reflib.fileUrl({ id, updated: Date.now() / 1000 }));
  if (!r.ok) throw new Error(`asset ${id}: ${r.status}`);
  const blob = await r.blob();
  const ext = ({ "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/bmp": "bmp" })[blob.type] || "png";
  const form = new FormData();
  form.append("image", blob, `asset_${id}.${ext}`);
  form.append("overwrite", "true");
  const up = await fetch("/upload/image", { method: "POST", body: form });
  if (!up.ok) throw new Error(`upload: ${up.status}`);
  return (await up.json()).name;
}

function viewUrl(img, tool) {
  const type = tool && tool.input ? "input" : "output";
  return `/view?filename=${encodeURIComponent(img.filename)}&subfolder=${encodeURIComponent(img.subfolder || "")}&type=${type}&t=${img.mtime || ""}`;
}

// The Asset Library entry on the left of the window (not a folder gallery).
const ASSET_TOOL = { id: "__assets__", label: "Asset Library" };

// assets: also offer the Asset Library's images (the image nodes pass it).
export function openImageGalleryPicker(onPick, initialToolId, { assets = false } = {}) {
  let assetRows = null;    // image assets, loaded when the Asset Library entry is first opened
  let activeTool = IMAGE_GALLERY_TOOLS.find(t => t.id === initialToolId) || IMAGE_GALLERY_TOOLS[0];
  let offset = 0, total = 0, loading = false, picking = false;
  let activeFolder = "";   // INPUT/OUTPUT only — "" = every image under the whole tree

  const ov = el("div", { style: { position: "fixed", inset: "0", background: "rgba(0,0,0,0.75)", zIndex: "100000", display: "flex", alignItems: "center", justifyContent: "center" } });
  const box = el("div", { style: { background: C.bg1, border: `1px solid ${C.border}`, borderRadius: "0", padding: "12px", width: "100vw", height: "100vh", boxSizing: "border-box", minHeight: "0", boxShadow: "0 10px 40px rgba(0,0,0,0.6)", display: "flex", flexDirection: "column", gap: "10px" } });

  const topRow = el("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexShrink: "0" } });
  topRow.appendChild(el("div", { text: "🖼 Pick an image from a gallery", style: { color: "#fff", fontSize: "14px", fontWeight: "700", flex: "1" } }));
  const closeBtn = el("button", { type: "button", text: "Close", style: { cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "5px 10px", borderRadius: "6px", border: "none", background: "#c0392b", color: "#fff" } });
  closeBtn.addEventListener("click", () => close());
  const cacheBtn = el("button", { type: "button", text: "⚡ Cache", style: { cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "5px 10px", borderRadius: "6px", border: `1px solid ${C.border}`, background: C.bg2, color: C.text } });
  wireCacheButton(cacheBtn, () => ({
    root: activeTool.input ? "input" : "output",
    subfolder: activeTool.input || activeTool.output ? activeFolder : (activeFolder || liveSub(activeTool)),
    recursive: !activeTool.input && !activeTool.output,
  }));
  const revealBtn = el("button", { type: "button", style: { cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "5px 10px", borderRadius: "6px", border: `1px solid ${C.border}`, background: C.bg2, color: C.text } });
  wireRevealButton(revealBtn);
  topRow.append(cacheBtn, revealBtn, closeBtn);

  // Left: file-browser style tree (one entry per gallery, real sub-folders under it). INPUT / OUTPUT are read-only trees.
  const sidebar = createGallerySidebar({
    tools: IMAGE_GALLERY_TOOLS.map(t => (t.input || t.output) ? Object.assign(t, { children: () => fetchFolders(t.input ? "input" : "output") }) : t),
    getSub: (t) => liveSub(t),
    onSelect: (t, path) => {
      const next = IMAGE_GALLERY_TOOLS.find(x => x.id === t.id);
      search.style.display = "none"; cacheBtn.style.display = "";
      // per-tool entries: a path equal to the tool's own folder = its whole gallery
      activeTool = next;
      activeFolder = (next.input || next.output) ? (path || "") : (path && path !== liveSub(next) ? path : "");
      if (assets) renderAssetList();
      reset();
    },
    onChanged: () => reset(),
    onToast: (m) => { statusEl.textContent = m; },
  });
  sidebar.state.tool = activeTool;

  const grid = el("div", { style: { display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gridAutoRows: "min-content", gap: "6px", overflowY: "auto", flex: "1", minHeight: "0", alignContent: "start" } });
  const selected = new Map();   // key -> img (select mode)
  let selectMode = false;
  const selBar = el("div", { style: { display: "none", alignItems: "center", gap: "8px", flexShrink: "0", fontSize: "11px", color: C.text } });
  const selInfo = el("span", { style: { flex: "1" } });
  const moveBtn = el("button", { type: "button", text: "📂 Move to…", style: { cursor: "pointer", fontFamily: "inherit", fontSize: "11px", padding: "5px 10px", borderRadius: "6px", border: `1px solid ${BRAND}`, background: BRAND, color: "#fff" } });
  selBar.append(selInfo, moveBtn);
  const selectBtn = el("button", { type: "button", text: "☑ Select", title: "Select pictures to move them into another folder", style: { cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "5px 10px", borderRadius: "6px", border: `1px solid ${C.border}`, background: C.bg2, color: C.text } });
  const selKey = (img) => (img.subfolder || "") + "/" + img.filename;
  function updateSel() {
    selInfo.textContent = `${selected.size} selected — click pictures, then Move to… (or drag them onto a folder on the left)`;
    selBar.style.display = selectMode && activeTool.nodeKey ? "flex" : "none";
    selectBtn.style.background = selectMode ? BRAND : C.bg2; selectBtn.style.color = selectMode ? "#fff" : C.text;
    selectBtn.style.display = activeTool.nodeKey ? "" : "none";
  }
  selectBtn.addEventListener("click", () => { selectMode = !selectMode; selected.clear(); reset(); });
  moveBtn.addEventListener("click", async () => {
    if (!selected.size) return;
    const dest = await sidebar.pickDestination(activeTool);
    if (!dest) return;
    await sidebar.moveFiles(activeTool, [...selected.values()].map(i => ({ filename: i.filename, subfolder: i.subfolder || "" })), dest);
    selected.clear();
  });
  const statusEl = el("div", { style: { color: C.muted, fontSize: "11px", flexShrink: "0" } });
  const moreBtn = el("button", { type: "button", text: "Load more", style: { cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "6px 10px", borderRadius: "6px", border: `1px solid ${C.border}`, background: C.bg2, color: C.text, flexShrink: "0" } });
  moreBtn.style.display = "none";
  moreBtn.addEventListener("click", () => loadMore());

  mountGalleryLayout(grid, topRow, { colMin: 120, before: closeBtn, like: revealBtn });
  topRow.insertBefore(selectBtn, cacheBtn);
  const main = el("div", { style: { flex: "1", minWidth: "0", minHeight: "0", display: "flex", flexDirection: "column", gap: "8px" } });
  const search = el("input", { type: "text", placeholder: "Search name or tag…", style: { display: "none", flexShrink: "0", fontFamily: "inherit", fontSize: "12px", padding: "6px 8px", borderRadius: "6px", border: `1px solid ${C.border}`, background: C.bg2, color: C.text } });
  search.addEventListener("input", () => reset());
  // Load All: every remaining page; stops if the tab or folder changes, or the window closes.
  const allBtn = moreBtn.cloneNode(false);
  allBtn.textContent = "Load All"; allBtn.style.display = "none";
  allBtn.addEventListener("click", async () => {
    const view = () => `${activeTool.id}|${activeFolder}`, start = view();
    allBtn.disabled = true; allBtn.textContent = "Loading…";
    try {
      while (offset < total && view() === start && moreBtn.isConnected) { const before = offset; await loadMore(); if (offset <= before) break; }
    } finally { allBtn.disabled = false; allBtn.textContent = "Load All"; }
  });
  const moreRow = el("div", { style: { display: "flex", gap: "8px", justifyContent: "center", flexShrink: "0" } });
  moreRow.append(moreBtn, allBtn);
  main.append(search, selBar, grid, statusEl, moreRow);
  const body = el("div", { style: { flex: "1", minHeight: "0", display: "flex", gap: "10px" } });
  body.append(sidebar.el, main);
  box.append(topRow, body);

  // Asset Library entries on top of the folder tree: "All" plus one row per category that holds images.
  const assetList = el("div", { style: { flexShrink: "0", maxHeight: "45%", overflowY: "auto", fontSize: "12px", borderBottom: `1px solid ${C.border}`, paddingBottom: "6px" } });
  function renderAssetList() {
    clear(assetList);
    const counts = new Map();
    for (const a of assetRows || []) counts.set(a.category, (counts.get(a.category) || 0) + 1);
    const entry = (cat, label, count, depth) => {
      const on = activeTool === ASSET_TOOL && activeFolder === cat;
      const r = el("div", { style: { display: "flex", gap: "4px", padding: "4px 6px", paddingLeft: `${6 + depth * 14}px`, borderRadius: "5px", cursor: "pointer", background: on ? BRAND : "", color: on ? "#fff" : C.text, whiteSpace: "nowrap" } });
      r.append(el("span", { text: depth ? "📁" : "📦" }), el("span", { text: label, style: { flex: "1", overflow: "hidden", textOverflow: "ellipsis" } }), el("span", { text: count == null ? "" : String(count), style: { fontSize: "10px", opacity: ".7" } }));
      r.addEventListener("click", () => showAssets(cat));
      assetList.appendChild(r);
    };
    entry("", "Asset Library", assetRows?.length, 0);
    for (const c of [...counts.keys()].sort()) entry(c, c, counts.get(c), 1);
  }
  async function showAssets(category) {
    activeTool = ASSET_TOOL; activeFolder = category; selectMode = false; selected.clear();
    sidebar.state.tool = ASSET_TOOL; sidebar.refresh();     // clears the folder highlight, disables folder buttons
    search.style.display = ""; cacheBtn.style.display = "none";
    renderAssetList(); reset();
    if (!assetRows) {
      const r = await reflib.list("image");
      assetRows = r.ok ? r.assets || [] : [];
      renderAssetList();
      if (activeTool === ASSET_TOOL) reset();
      if (!r.ok) statusEl.textContent = "Asset Library is not reachable (ComfyUI-TJ_NODE).";
    }
  }
  function loadAssets() {
    clear(grid);
    moreBtn.style.display = allBtn.style.display = "none";
    if (!assetRows) { statusEl.textContent = "Loading…"; return; }
    const q = search.value.trim().toLowerCase();
    const rows = assetRows.filter(a => (!activeFolder || a.category === activeFolder)
      && (!q || [a.name, ...(a.tags || [])].join(" ").toLowerCase().includes(q)));
    for (const a of rows) {
      const cell = el("div", { title: `${a.name} (#${a.id}, ${a.category})`, style: { position: "relative", borderRadius: "4px", overflow: "hidden", border: `1px solid ${C.border}`, background: C.bg2, cursor: "pointer" } });
      const im = el("img", { src: reflib.thumbUrl(a), loading: "lazy", style: { width: "100%", height: "auto", display: "block" } });
      cell.append(im, el("div", { text: a.name, style: { fontSize: "10px", color: C.text, padding: "2px 4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }));
      cell.addEventListener("click", async () => {
        if (picking) return;
        picking = true; cell.style.opacity = "0.5";
        try { onPick(await assetToInput(a.id)); close(); }
        catch (e) { picking = false; cell.style.opacity = ""; statusEl.textContent = `Could not load the asset — ${e.message}`; }
      });
      grid.appendChild(cell);
    }
    statusEl.textContent = rows.length ? `${rows.length} assets` : "No image assets here.";
  }
  if (assets) { sidebar.el.prepend(assetList); renderAssetList(); }
  ov.appendChild(box);

  // Background refresh of the folder list while the picker sits open, on top of the
  // refresh-on-click above — real folders can appear mid-session (another tool saving
  // into a brand new subfolder), and "실시간 갱신" means the list should catch up on its
  // own, not only when something happens to touch the dropdown.
  // Skipped while the dropdown itself is focused/open — same reason mousedown no longer
  // triggers a refresh: rebuilding its options while the native popup is showing can
  // disrupt or close it. It just waits for the next tick once the user's done with it.
  const folderPollTimer = setInterval(() => { sidebar.refresh(); }, 5000);

  function close() {
    document.removeEventListener("keydown", onKey);
    clearInterval(folderPollTimer);
    document.body.removeChild(ov);
  }
  const onKey = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);

  function reset() {
    offset = 0; total = 0;
    clear(grid);
    updateSel();
    statusEl.textContent = "Loading…";
    loadMore();
  }

  async function loadMore() {
    if (activeTool === ASSET_TOOL) { loadAssets(); return; }
    if (loading) return;
    loading = true;
    const tool = activeTool;
    const folder = activeFolder;
    const data = await fetchGallery(tool, offset, 60, folder);
    if (tool.id !== activeTool.id || folder !== activeFolder) { loading = false; return; }
    total = data.total || 0;
    const imgs = data.images || [];
    imgs.forEach(img => {
      const cell = el("div", { style: { position: "relative", borderRadius: "4px", overflow: "hidden", border: `1px solid ${C.border}`, background: C.bg2, cursor: "pointer" } });
      const im = el("img", { style: { width: "100%", height: "auto", display: "block" } });
      setThumb(im, img, activeTool.input ? "input" : "output");
      cell.appendChild(im);
      // 눈가리기 — same hidden-image set every gallery in the app reads/writes, keyed by
      // subfolder+filename regardless of which tool's gallery this came from.
      const sensKey = mediaKey(img.filename, img.subfolder || "");
      attachSensitiveToggle(cell, im, sensKey, "br");
      if (tool.nodeKey) {
        cell.draggable = true;
        cell.addEventListener("dragstart", (e) => {
          const files = selectMode && selected.has(selKey(img)) ? [...selected.values()] : [img];
          e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(files.map(i => ({ filename: i.filename, subfolder: i.subfolder || "" }))));
          e.dataTransfer.effectAllowed = "move";
        });
      }
      const mark = () => { const on = selected.has(selKey(img)); cell.style.outline = on ? `3px solid ${BRAND}` : ""; cell.style.opacity = on ? "0.8" : ""; };
      mark();
      cell.addEventListener("click", async () => {
        if (picking) return;
        if (selectMode && tool.nodeKey) {
          const k = selKey(img);
          selected.has(k) ? selected.delete(k) : selected.set(k, img);
          mark(); updateSel();
          return;
        }
        // Hidden stays hidden even here — reveal it (👁 on the tile) before it can be
        // handed to whatever asked for a picture, never silently.
        if (isBlurred(sensKey)) {
          statusEl.textContent = "Hidden — click 👁 on the tile to reveal it first.";
          setTimeout(() => { statusEl.textContent = imgs.length || total ? `${offset} / ${total}` : ""; }, 2200);
          return;
        }
        picking = true;
        const prevOpacity = cell.style.opacity;
        cell.style.opacity = "0.5";
        try {
          const filename = await copyToInput(tool, img);
          onPick(filename);
          close();
        } catch {
          cell.style.opacity = prevOpacity;
          picking = false;
        }
      });
      grid.appendChild(cell);
    });
    offset += imgs.length;
    statusEl.textContent = imgs.length || total ? `${offset} / ${total}` : "No images saved in this tool's gallery yet.";
    moreBtn.style.display = allBtn.style.display = offset < total ? "block" : "none";
    loading = false;
  }

  resolveToolSubfolders().then(() => {
    const t = activeTool;
    if (t === ASSET_TOOL) return sidebar.refresh();
    sidebar.state.path = t.nodeKey ? liveSub(t) : "";
    sidebar.state.open.add(t.id + ":" + (t.nodeKey ? liveSub(t) : ""));
    return sidebar.refresh();
  });
  reset();
  document.body.appendChild(ov);
}
