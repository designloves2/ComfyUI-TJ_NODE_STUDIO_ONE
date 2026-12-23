// ui_gallery_minimax_images.js — dedicated H3 image gallery for MiniMax H3 ONE STUDIO (TJ)
//
// A separate module from ui_gallery_minimax.js (the video/clip gallery), built BY COPYING
// that file's shape (header/filter/grid/post-process-bar pattern) and trimming it down for
// stills — per explicit instruction, the video gallery itself is never touched or modified
// to "also handle images"; this is its own file for Image Generator's own PNG outputs
// (T2I / Reference to Image / Character Sheet), read from its own backend route
// (/minimax_h3_one/images, separate from /videos).
//
// Kept from the video gallery: the filter dropdown, refresh/open-folder/close, delete with
// confirm, a single-pick post-process bar. Deblur + RTX VSR are the only two post-process
// steps carried over (per instruction) — Interpolate/Resize/Stitch are video-only concepts
// and dropped entirely, including their filter options.
import { C, BRAND, el, clear, SUBFOLDER } from "./core_minimax.js";
import { setThumb, wireCacheButton } from "../shared/gallery_thumb.js";
import { button } from "../klein/ui_common.js";
import { galleryPageSize, fetchFirst, mergeUnique, loadMoreButton } from "../shared/gallery_more.js";
import { wireGalleryTools } from "../shared/gallery_tools.js";
import { listImages, revealOutputFolder, deleteImage, copyOutputToInput, discardInputCopy,
         saveMeta, queuePrompt } from "./api_minimax.js";
import { buildImageUpscaleGraph } from "./graph_builder_minimax.js";
import { mediaKey, isBlurred, attachSensitiveToggle, makeSensitiveControl, wireRevealButton } from "../shared/ui_sensitive_media.js";
import { mountGalleryLayout, keepScroll, scrollKeeper } from "../shared/gallery_layout.js";
import { createGallerySidebar, DRAG_TYPE } from "../shared/gallery_sidebar.js";
import { attachPanZoom } from "../shared/pan_zoom.js";
import { openGrainDialog } from "../shared/film_grain.js";

// Named aspect ratios a real render is actually likely to land on — same table the video
// gallery's own card badge uses.
const NAMED_RATIOS = [
  ["1:1", 1], ["16:9", 16 / 9], ["9:16", 9 / 16], ["4:3", 4 / 3], ["3:4", 3 / 4],
  ["21:9", 21 / 9], ["3:2", 3 / 2], ["2:3", 2 / 3], ["5:4", 5 / 4], ["4:5", 4 / 5],
];
function aspectRatioLabel(w, h, chosen) {
  if (!w || !h) return "";
  const r = w / h;
  // The aspect picked when it was rendered wins. Sizes are snapped to multiples of 32, so the
  // pixel ratio only approximates it (736x1344 is 23:42, not the 9:16 that was asked for).
  const m = /^(\d+):(\d+)/.exec(chosen || "");
  if (m) {
    const v = m[1] / m[2];
    if (Math.abs(r - v) / v <= 0.1) return `${m[1]}:${m[2]}`;
  }
  let best = null, bestErr = Infinity;
  for (const [label, val] of NAMED_RATIOS) {
    const err = Math.abs(r - val) / val;
    if (err < bestErr) { bestErr = err; best = label; }
  }
  // Snapping to 32 moves a small render's ratio by up to ~7% (the named ones are at least
  // 6.7% apart, so the nearest still wins), hence the loose bound.
  if (best && bestErr <= 0.08) return best;
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const g = gcd(w, h) || 1;
  return `${w / g}:${h / g}`;
}

function imageURL(v) {
  return `/view?filename=${encodeURIComponent(v.filename)}`
    + `&subfolder=${encodeURIComponent(v.subfolder || "")}&type=output&t=${v.mtime || ""}`;
}
// Read-only look at everything Reuse Setting would restore — same idea as the video
// gallery's own buildInfoLines, scoped to what Image Generator actually saves.
function buildInfoLines(v) {
  const m = v.meta || {};
  const lines = [];
  if (m.subMode) lines.push(`mode: ${m.subMode}`);
  if (m.imgAspect) lines.push(`aspect: ${m.imgAspect}`);
  if (m.imgFinalMp != null) lines.push(`final MP: ${m.imgFinalMp}`);
  if (m.seed != null) lines.push(`seed: ${m.seed}`);
  const loraOn = (m.imgLoras || []).filter(l => l && l.enabled !== false && l.name && l.name !== "none");
  if (loraOn.length) lines.push(`LoRA: ${loraOn.map(l => `${String(l.name).split(/[\\/]/).pop()} (${l.strength ?? 1.0})`).join(", ")}`);
  if (m.refImages?.length) lines.push(`reference images: ${m.refImages.length}`);
  return lines;
}
function fmtSize(bytes) {
  if (!bytes) return "";
  const mb = bytes / 1048576;
  return mb >= 1 ? `${mb.toFixed(1)}MB` : `${Math.round(bytes / 1024)}KB`;
}
function fmtWhen(mtime) {
  try { return new Date(mtime * 1000).toLocaleString(); } catch { return ""; }
}

// Image Generator writes to its own path (Settings -> Output -> "Image Generator Save
// Folder"), separate from the video path — falls back to the shared video path, then the
// hardcoded default, so this gallery still finds something before that field is ever set.
function imgFolder(state) { return state.imgSaveSubfolder || state.saveSubfolder || SUBFOLDER; }

export function createImageGalleryOverlay(state, ctx) {
  const ov = el("div", { style: {
    position: "absolute", inset: "0", zIndex: "9998",
    background: "rgba(11,11,11,0.985)", borderRadius: "inherit",
    display: "none", flexDirection: "column", padding: "12px", gap: "8px", boxSizing: "border-box",
  }});

  let images = [];
  let imageTotal = 0;      // what the folder holds; `images` is only the part loaded so far
  let galleryFilter = "all";
  const GALLERY_FILTERS = [
    { value: "all", label: "All" },
    { value: "original", label: "Original" },
    { value: "deblur", label: "RTX Deblur" },
    { value: "rtxvsr", label: "RTX VSR" },
  ];
  function matchesFilter(v) {
    const m = v.meta || {};
    switch (galleryFilter) {
      case "original": return !(m.deblur && m.deblur !== "none") && !m.upscale;
      case "deblur":   return !!(m.deblur && m.deblur !== "none");
      case "rtxvsr":   return !!(m.upscale && m.upscale.method === "rtx");
      default:         return true;
    }
  }

  // ── delete confirm ──────────────────────────────────────────────────────────────
  const deleteConfirmOv = el("div", { style: {
    display: "none", position: "fixed", inset: "0", zIndex: "99999",
    background: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center",
  }});
  const deleteConfirmBox = el("div", { style: {
    background: C.bg1, border: `1px solid ${C.border}`, borderRadius: "10px",
    padding: "18px 20px", width: "320px", boxSizing: "border-box",
    display: "flex", flexDirection: "column", gap: "10px", boxShadow: "0 8px 30px rgba(0,0,0,0.5)",
  }});
  const deleteConfirmTitle = el("div", { text: "Delete this image?", style: { color: "#fff", fontSize: "13px", fontWeight: "700" } });
  const deleteConfirmName = el("div", { style: { color: C.muted, fontSize: "11px", lineHeight: "1.5", wordBreak: "break-all" } });
  const deleteConfirmWarn = el("div", { text: "This can't be undone.", style: { color: C.muted, fontSize: "11.5px", lineHeight: "1.5" } });
  deleteConfirmBox.append(deleteConfirmTitle, deleteConfirmName, deleteConfirmWarn);
  const deleteBtnRow = el("div", { style: { display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "4px" } });
  const deleteCancelBtn = el("button", { type: "button", text: "Cancel", style: {
    cursor: "pointer", fontFamily: "inherit", fontSize: "11.5px", padding: "6px 14px",
    borderRadius: "6px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
  }});
  const deleteConfirmBtn = button("Delete", () => runDelete(), "danger");
  function cancelDelete() { deleteConfirmOv.style.display = "none"; pendingDelete = null; }
  deleteCancelBtn.addEventListener("click", cancelDelete);
  deleteBtnRow.append(deleteCancelBtn, deleteConfirmBtn);
  deleteConfirmBox.appendChild(deleteBtnRow);
  deleteConfirmOv.appendChild(deleteConfirmBox);
  deleteConfirmOv.addEventListener("click", e => { if (e.target === deleteConfirmOv) cancelDelete(); });
  document.body.appendChild(deleteConfirmOv);

  let pendingDelete = null;
  function askDelete(v) {
    pendingDelete = { filename: v.filename, subfolder: v.subfolder || "" };
    deleteConfirmName.textContent = v.filename;
    deleteConfirmOv.style.display = "flex";
  }
  async function runDelete() {
    if (!pendingDelete) return;
    const { filename, subfolder } = pendingDelete;
    deleteConfirmBtn.disabled = true;
    try {
      const d = await deleteImage(filename, subfolder);
      if (!d.ok) throw new Error(d.error || "delete failed");
      deleteConfirmOv.style.display = "none";
      pendingDelete = null;
      await reload();
    } catch (e) {
      ctx.showPopup?.(`Delete failed: ${e.message || e}`, true);
    } finally {
      deleteConfirmBtn.disabled = false;
    }
  }

  // ── header ───────────────────────────────────────────────────────────────────────
  const hdr = el("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexShrink: "0" } });
  hdr.appendChild(el("div", { text: "🖼 Image Gallery", style: { color: "#fff", fontSize: "14px", fontWeight: "700" } }));
  const countTag = el("div", { style: { fontSize: "10.5px", color: C.muted, flex: "0 0 auto" } });
  hdr.appendChild(countTag);

  // ── multi-select (same pattern as the image-node galleries' own Select/bulk-delete) ─
  let selectMode = false;
  const selected = new Set();   // mediaKey() strings
  let cellRefs = [];            // { key, checkbox } — toggled visible/hidden together
  const bulkDeleteBtn = el("button", { type: "button", text: "Delete", style: {
    display: "none", cursor: "pointer", fontFamily: "inherit", fontSize: "10.5px", padding: "5px 11px",
    borderRadius: "6px", background: "#c0392b", color: "#fff", border: "none", fontWeight: "700",
  }});
  const selectBtn = el("button", { type: "button", text: "Select", style: {
    cursor: "pointer", fontFamily: "inherit", fontSize: "10.5px", padding: "5px 11px",
    borderRadius: "6px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
  }});
  function updateSelectionUI() {
    try { syncGrain(); } catch {}
    selectBtn.textContent = selected.size ? `${selected.size} Select` : "Select";
    bulkDeleteBtn.textContent = `Delete ${selected.size} Image${selected.size === 1 ? "" : "s"}`;
    bulkDeleteBtn.style.display = selected.size && !grainOn ? "" : "none";
    moveBtn.style.display = selected.size && !grainOn ? "" : "none";
  }
  function setSelectMode(on) {
    selectMode = on; if (!on) selected.clear();
    selectBtn.style.background  = on ? BRAND : C.bg2;
    selectBtn.style.borderColor = on ? BRAND : C.border;
    cellRefs.forEach(ref => { ref.checkbox.style.display = on ? "" : "none"; ref.info.style.display = on ? "none" : ""; if (!on) { ref.checkbox.checked = false; if (ref.card) ref.card.style.borderColor = C.border; } });
    updateSelectionUI();
  }
  selectBtn.addEventListener("click", () => setSelectMode(!selectMode));
  bulkDeleteBtn.addEventListener("click", async () => {
    if (!selected.size) return;
    if (!window.confirm(`Delete ${selected.size} image(s)? This can't be undone.`)) return;
    const targets = filtered.filter(v => selected.has(mediaKey(v.filename, v.subfolder || "")));
    for (const v of targets) await deleteImage(v.filename, v.subfolder || "").catch(() => {});
    setSelectMode(false);
    await reload();
  });

  const filterSel = el("select", { style: {
    cursor: "pointer", fontFamily: "inherit", fontSize: "10.5px", padding: "5px 8px",
    borderRadius: "6px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
  }}, GALLERY_FILTERS.map(f => el("option", { value: f.value, text: f.label })));
  filterSel.addEventListener("change", () => { galleryFilter = filterSel.value; renderGrid(); });

  const refreshBtn = el("button", { type: "button", text: "↻", title: "Refresh", style: {
    cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "5px 11px",
    borderRadius: "6px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
  }});
  refreshBtn.addEventListener("click", () => refresh());
  const folderBtn = el("button", { type: "button", text: "📂 Open folder", style: {
    cursor: "pointer", fontFamily: "inherit", fontSize: "10.5px", padding: "5px 11px",
    borderRadius: "6px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
  }});
  folderBtn.addEventListener("click", async () => {
    const r = await revealOutputFolder(imgFolder(state));
    if (!r.ok) ctx.showPopup?.(`Could not open the folder: ${r.error || "unknown"}`, true);
  });

  // ── pick mode — Image Generator's "🖼 From gallery" opens this exact gallery to pick
  // a previously-generated image as a new reference, same shape as the video gallery's
  // showPicker() for clips ───────────────────────────────────────────────────────────
  let pickCallback = null;
  async function pickImage(v) {
    if (!pickCallback) return;
    const key = mediaKey(v.filename, v.subfolder || "");
    if (isBlurred(key)) { ctx.showPopup?.("Hidden — click 👁 on the card to reveal it first.", true); return; }
    const cb = pickCallback;
    try {
      const name = await copyOutputToInput(v.filename, v.subfolder || "", "output");
      cb(name, v);
    } catch (e) { ctx.showPopup?.(e.message || "Could not use that image.", true); return; }
    pickCallback = null;
    hide();
  }

  // ── post-process bar (Deblur + RTX VSR only) ──────────────────────────────────────
  let postMode = false;
  let postPick = null;   // image key
  const postBtn = el("button", { type: "button", text: "✦ Deblur / RTX VSR", title: "Pick one image, then deblur/upscale it", style: {
    cursor: "pointer", fontFamily: "inherit", fontSize: "10.5px", padding: "5px 11px",
    borderRadius: "6px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
  }});
  function setPostMode(on) {
    postMode = on; postPick = null;
    postBtn.style.background  = on ? BRAND : C.bg2;
    postBtn.style.borderColor = on ? BRAND : C.border;
    postBar.style.display = on ? "flex" : "none";
    renderGrid();
  }
  postBtn.addEventListener("click", () => setPostMode(!postMode));

  // Move the picked pictures into a sub-folder (the left tree manages the folders themselves)
  let activeSub = "";   // sub-folder picked in the tree ("" = the gallery's own folder)
  const galleryTool = { id: "minimaxh3", label: "H3 Image", nodeKey: "minimax_h3", hide: ["frames", "_latent_checkpoints", "_manifests"], countKind: "image" };
  const moveBtn = button("📂 Move to…", async () => {
    const files = filtered.filter(v => selected.has(mediaKey(v.filename, v.subfolder || ""))).map(v => ({ filename: v.filename, subfolder: v.subfolder || "" }));
    if (!files.length) return;
    const dest = await sb.pickDestination(galleryTool);
    if (!dest) return;
    await sb.moveFiles(galleryTool, files, dest);
    setSelectMode(false);
  });
  moveBtn.style.display = "none";
  const cacheBtn = button("⚡ Cache", () => {});
  wireCacheButton(cacheBtn, () => ({ root: "output", subfolder: imgFolder(state), recursive: true }));
  const revealBtn = button("👁 Show", () => {});
  wireRevealButton(revealBtn);
  const toolsBtn = button("🧹 Tools", () => {});
  wireGalleryTools(toolsBtn, () => ({ nodeKey: "minimax_h3", folder: imgFolder(state), onChanged: () => reload() }));
  hdr.append(bulkDeleteBtn, moveBtn, selectBtn, filterSel, postBtn, cacheBtn, toolsBtn, revealBtn, refreshBtn, folderBtn, button("Close", () => hide(), "danger"));

  const barStyle = {
    display: "none", flexShrink: "0", alignItems: "center", gap: "8px", flexWrap: "wrap",
    background: C.bg1, border: `1px solid ${BRAND}`, borderRadius: "8px", padding: "7px 10px",
  };
  const smallInput = (w) => ({
    width: w, boxSizing: "border-box", background: C.bg2, color: C.text,
    border: `1px solid ${C.border}`, borderRadius: "5px", padding: "3px 4px",
    fontSize: "10.5px", fontFamily: "inherit", outline: "none",
  });
  const smallSelect = (w) => Object.assign(smallInput(w), { cursor: "pointer" });

  const postBar = el("div", { style: Object.assign({}, barStyle) });
  const postProgText = el("div", { style: { flex: "1", minWidth: "150px", fontSize: "10.5px", color: C.text } });
  const deblurSel = el("select", { style: smallSelect("96px") },
    [{ v: "none", t: "off" }, { v: "LOW", t: "Low" }, { v: "MEDIUM", t: "Medium" },
     { v: "HIGH", t: "High" }, { v: "ULTRA", t: "Ultra" }].map(o => el("option", { value: o.v, text: o.t })));
  deblurSel.value = "none";
  const deblurWrap = el("label", { style: { display: "flex", alignItems: "center", gap: "4px", fontSize: "10.5px", color: C.text } },
    [el("span", { text: "deblur" }), deblurSel]);
  const rtxCb = el("input", { type: "checkbox" }); rtxCb.style.cursor = "pointer";
  const rtxLabel = el("label", { style: { display: "flex", alignItems: "center", gap: "4px", fontSize: "10.5px", color: C.text, cursor: "pointer" } },
    [rtxCb, el("span", { text: "RTX VSR" })]);
  const rtxScaleIn = el("input", { type: "number", min: "1", max: "4", step: "0.25", style: smallInput("52px") });
  rtxScaleIn.value = "2.0";
  const rtxQualSel = el("select", { style: smallSelect("88px") },
    ["LOW", "MEDIUM", "HIGH", "ULTRA"].map(q => el("option", { value: q, text: q })));
  rtxQualSel.value = "ULTRA";
  function refreshPostBar() {
    const deblurOn = deblurSel.value !== "none";
    const ready = !!postPick && !postRunning && (deblurOn || rtxCb.checked);
    postGoBtn.disabled = !ready;
    postGoBtn.style.opacity = ready ? "1" : "0.5";
    if (postRunning) return;
    if (!postPick) postProgText.textContent = "Pick one image.";
    else postProgText.textContent = pickedImage()?.filename || "";
  }
  deblurSel.addEventListener("change", refreshPostBar);
  rtxCb.addEventListener("change", refreshPostBar);
  const postGoBtn = button("▶ Run", () => runImagePost(), "primary");
  const H3META = { load: async (i) => i.meta, save: (o, m) => saveMeta(o.filename, o.subfolder || imgFolder(state), m) };
  postBar.append(postProgText, deblurWrap, rtxLabel, rtxScaleIn, rtxQualSel, postGoBtn);

  function pickedImage() { return postPick ? images.find(v => vKey(v) === postPick) : null; }
  const vKey = v => `${v.subfolder || ""}|${v.filename}`;

  let postRunning = false;
  async function runImagePost() {
    const v = pickedImage();
    if (!v || postRunning) return;
    postRunning = true; refreshPostBar();
    postProgText.textContent = "Running…";
    let copied = null;
    try {
      const inputFile = await copyOutputToInput(v.filename, v.subfolder || "", "output");
      copied = inputFile;
      const stem = v.filename.replace(/\.[^.]+$/, "");
      const built = buildImageUpscaleGraph({
        inputFile, stem, folder: imgFolder(state),
        deblur: deblurSel.value,
        rtx: rtxCb.checked ? {
          rtxSizeMode: "scale", rtxScale: parseFloat(rtxScaleIn.value) || 2.0,
          rtxQuality: rtxQualSel.value, srcW: v.meta?.w, srcH: v.meta?.h,
        } : null,
      }, ctx.availability || {});
      const res = await queuePrompt(built.graph, { side: true });
      const o = res.byNode[built.saveNode]?.images?.[0];
      if (!o) throw new Error("no output produced");
      const patched = { ...(v.meta || {}), created: Date.now() };
      if (deblurSel.value !== "none") patched.deblur = deblurSel.value;
      if (rtxCb.checked) patched.upscale = { method: "rtx", scale: parseFloat(rtxScaleIn.value) || 2.0, quality: rtxQualSel.value };
      await saveMeta(o.filename, o.subfolder || imgFolder(state), patched).catch(() => {});
      postProgText.textContent = "✓ Done.";
      ctx.showPopup?.("Finished — the new file is at the top of the gallery.", false);
      postPick = null;
      await reload();
    } catch (e) {
      postProgText.textContent = `✕ ${e?.message || e}`;
      ctx.showPopup?.(`Failed: ${e?.message || e}`, true);
    } finally {
      await discardInputCopy(copied).catch(() => {});
      postRunning = false;
      refreshPostBar();
    }
  }

  // ── grid ─────────────────────────────────────────────────────────────────────────
  // No `overflow` other than visible on `card` (the grid item) — same fix the video
  // gallery's own grid already documents: a grid item's automatic minimum size collapses
  // to 0 instead of its content's natural height whenever its own overflow isn't
  // "visible", which is what squashed every row into a sliver and stacked all 146 cards
  // on top of each other. Clipping happens on `thumbWrap` (an inner child) instead, and
  // the thumbnail image stays in NORMAL FLOW sized by aspect-ratio (not absolutely
  // positioned) so it contributes real height the same way the video gallery's own
  // thumbnail does.
  const grid = el("div", { style: {
    flex: "1", overflowY: "auto", display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(168px, 1fr))", gap: "10px", alignContent: "start",
    paddingRight: "4px",
  }});
  const hint = el("div", { text: "No images yet.", style: { color: C.muted, fontSize: "12px", textAlign: "center", padding: "30px 0", display: "none" } });
  let filtered = [];   // current filtered order — Prompt View's prev/next navigate this

  function thumb(v, idx) {
    const key = mediaKey(v.filename, v.subfolder || "");
    const picked = postMode && postPick === vKey(v);
    const isSel = selected.has(key);
    const card = el("div", { style: {
      position: "relative", background: C.bg1,
      border: `1px solid ${picked || isSel ? BRAND : C.border}`,
      borderRadius: "8px", cursor: "pointer", display: "flex", flexDirection: "column",
    }});

    const thumbWrap = el("div", { style: { position: "relative", width: "100%", overflow: "hidden", borderRadius: "7px 7px 0 0" } });
    const img = el("img", {
      style: { width: "100%", aspectRatio: "1 / 1", objectFit: "contain", background: "#000", display: "block" } });
    setThumb(img, v);
    thumbWrap.appendChild(img);
    attachSensitiveToggle?.(thumbWrap, img, key);   // ⊘ eye toggle — bottom-right by default

    // ⓘ info hover (top-left) — read-only look at everything Reuse Setting would
    // restore. Swaps for a checkbox in the same spot while Select mode is on.
    const infoBtn = el("button", { type: "button", text: "ⓘ", style: {
      position: "absolute", top: "4px", left: "4px", zIndex: "2", width: "18px", height: "18px",
      lineHeight: "16px", padding: "0", cursor: "default", fontSize: "11px", fontFamily: "inherit",
      background: "rgba(0,0,0,0.6)", color: "#fff", border: "none", borderRadius: "4px",
    }});
    infoBtn.addEventListener("click", e => e.stopPropagation());
    let infoPopup = null;
    infoBtn.addEventListener("mouseenter", () => {
      const lines = buildInfoLines(v);
      infoPopup = el("div", { style: {
        position: "fixed", zIndex: "10001", background: "rgba(10,10,10,0.97)",
        border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px 8px",
        fontSize: "10px", color: C.text, lineHeight: "1.6", whiteSpace: "pre-wrap", wordBreak: "break-all",
        pointerEvents: "none", maxWidth: "220px", boxShadow: "0 4px 16px rgba(0,0,0,0.5)",
      }});
      infoPopup.textContent = lines.length ? lines.join("\n") : "No settings saved for this image.";
      document.body.appendChild(infoPopup);
      const r = infoBtn.getBoundingClientRect();
      infoPopup.style.left = `${r.right + 6}px`; infoPopup.style.top = `${r.top}px`;
    });
    infoBtn.addEventListener("mouseleave", () => { infoPopup?.remove(); infoPopup = null; });
    thumbWrap.appendChild(infoBtn);

    const checkbox = el("input", { type: "checkbox" });
    checkbox.checked = isSel;
    checkbox.style.cssText = "position:absolute;top:4px;left:4px;z-index:2;width:16px;height:16px;cursor:pointer;display:none;";
    checkbox.addEventListener("click", e => e.stopPropagation());
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) selected.add(key); else selected.delete(key);
      card.style.borderColor = checkbox.checked ? BRAND : C.border;
      updateSelectionUI();
    });
    thumbWrap.appendChild(checkbox);
    cellRefs.push({ key, checkbox, info: infoBtn, card });
    if (selectMode) { infoBtn.style.display = "none"; checkbox.style.display = ""; }

    const del = el("button", { type: "button", text: "✕", title: "Delete", style: {
      position: "absolute", top: "4px", right: "4px", zIndex: "2", width: "20px", height: "20px",
      border: "none", borderRadius: "5px", background: "rgba(0,0,0,0.7)", color: "#fff",
      cursor: "pointer", fontSize: "11px", lineHeight: "20px", padding: "0",
    }});
    del.addEventListener("click", (e) => { e.stopPropagation(); askDelete(v); });
    thumbWrap.appendChild(del);

    // ⇪✧ marks — bottom-left, same glyphs/meaning as the video gallery's own
    // post-process marks (⇪ = upscaled, ✧ = deblurred).
    {
      const m = v.meta || {};
      const marks = [];
      if (m.upscale) marks.push(["⇪", m.upscale.method === "rtx"
        ? `Upscaled — RTX VSR ×${m.upscale.scale ?? "?"} (${m.upscale.quality})`
        : `Upscaled — ${String(m.upscale.model || "model").split(/[\\/]/).pop()}`]);
      if (m.deblur && m.deblur !== "none") marks.push(["✧", `Deblurred — strength ${m.deblur}`]);
      if (marks.length) {
        const bar = el("div", { style: { position: "absolute", bottom: "4px", left: "4px", zIndex: "2", display: "flex", gap: "3px" } });
        marks.forEach(([glyph, tip]) => bar.appendChild(el("div", { text: glyph, title: tip, style: {
          width: "18px", height: "18px", lineHeight: "18px", textAlign: "center",
          fontSize: "11px", borderRadius: "4px", color: "#fff", background: "rgba(0,0,0,0.6)",
        }})));
        thumbWrap.appendChild(bar);
      }
    }

    thumbWrap.addEventListener("click", () => {
      if (selectMode) { checkbox.checked = !checkbox.checked; checkbox.dispatchEvent(new Event("change")); return; }
      if (pickCallback) { pickImage(v); return; }
      if (postMode) { postPick = vKey(v); refreshPostBar(); renderGrid(); return; }
      openPromptViewPopup(idx);
    });

    const meta = el("div", { style: { padding: "5px 7px", display: "flex", flexDirection: "column", gap: "1px" } });
    if (v.meta?.w && v.meta?.h) {
      const mp = ((v.meta.w * v.meta.h) / 1_000_000).toFixed(1);
      const ratio = aspectRatioLabel(v.meta.w, v.meta.h, v.meta.imgAspect);
      meta.appendChild(el("div", { text: `[${v.meta.w}x${v.meta.h}px / ${mp}MP${ratio ? `    ${ratio}` : ""}]`,
        style: { fontSize: "9px", color: "#fff", fontWeight: "600" } }));
    }
    meta.append(
      el("div", { text: v.filename, title: v.filename, style: {
        fontSize: "10px", color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }),
      el("div", { text: `${fmtSize(v.size)} · ${fmtWhen(v.mtime)}`, style: { fontSize: "9px", color: C.muted } }),
    );

    const promptText = String(v.prompt || v.meta?.prompt || "").trim();
    if (promptText) {
      const p = el("div", { text: promptText, style: {
        fontSize: "9px", color: C.muted, lineHeight: "1.35", marginTop: "2px",
        display: "-webkit-box", WebkitLineClamp: "3", WebkitBoxOrient: "vertical",
        overflow: "hidden", cursor: "text",
      }});
      p.title = promptText;
      meta.appendChild(p);
    }

    // Always shown, prompt or not — Reuse Setting still restores whatever settings ARE
    // saved, and View/Copy are harmless on an empty prompt too. Matches the enlarged
    // popup, which already shows this footer unconditionally (user: "버튼은 크게
    // 보기에서도 있는데 밖에서도 보이게").
    const mini = (txt, tip, fn, full) => {
      const b = el("button", { text: txt, style: {
        flex: full ? "1 1 100%" : "1", fontSize: "9px", padding: "3px 0", cursor: "pointer",
        background: C.bg2, color: C.text, border: `1px solid ${C.border}`, borderRadius: "4px",
      }});
      b.title = tip;
      b.addEventListener("click", e => { e.stopPropagation(); fn(); });
      return b;
    };
    // Row 1: Reuse Setting alone (full width); Row 2: Prompt View + Prompt Copy split
    // 1:1 — the user's own requested layout.
    const row1 = el("div", { style: { display: "flex", gap: "4px", marginTop: "4px" } },
      [mini("↩ Reuse Setting", "Restore this image's prompt and settings into the Image Generator panel", () => doReuse(v), true)]);
    const row2 = el("div", { style: { display: "flex", gap: "4px", marginTop: "4px" } }, [
      mini("📄 Prompt View", "View the full prompt, image and info in one popup", () => openPromptViewPopup(idx)),
      mini("⧉ Prompt Copy", "Copy the prompt to the clipboard", () => doCopyPrompt(promptText || "")),
    ]);
    meta.append(row1, row2);

    card.draggable = true;
    card.addEventListener("dragstart", (e) => {
      const files = selected.has(key) ? filtered.filter(x => selected.has(mediaKey(x.filename, x.subfolder || ""))) : [v];
      e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(files.map(i => ({ filename: i.filename, subfolder: i.subfolder || "" }))));
      e.dataTransfer.effectAllowed = "move";
    });
    card.append(thumbWrap, meta);
    return card;
  }

  function renderGrid() {
    clear(grid);
    cellRefs = [];
    filtered = images.filter(matchesFilter);
    countTag.textContent = `${filtered.length} image${filtered.length === 1 ? "" : "s"}`
      + (images.length < imageTotal ? ` · ${images.length} / ${imageTotal} loaded` : "");
    hint.style.display = filtered.length ? "none" : "block";
    filtered.forEach((v, idx) => grid.appendChild(thumb(v, idx)));
    if (images.length < imageTotal) grid.appendChild(loadMoreButton(loadMore, loadAll));
    refreshPostBar();
  }

  function doReuse(v) {
    const m = v.meta || { prompt: v.prompt || "" };
    const ok = ctx.reuseImageSettings?.(m);
    ctx.showPopup?.(ok ? "Image settings loaded into the panel." : "No prompt stored for this image.", !ok);
    if (ok) hide();
  }
  function doCopyPrompt(promptText) {
    if (!promptText) { ctx.showPopup?.("No prompt saved for this image.", true); return; }
    navigator.clipboard?.writeText(promptText)
      .then(() => ctx.showPopup?.("Prompt copied.", false))
      .catch(() => ctx.showPopup?.("Copy failed.", true));
  }

  // ── Prompt View — full-viewport (position:fixed inset:0), same weight as the video
  // gallery's own fullscreen player, not a small centered box: a large image area, then
  // prev/next + the pan/zoom/fit shortcut hint, then the prompt, then Reuse/Copy — the
  // user's own requested stacking. ←/→ still step through the current filtered list,
  // Esc still closes, and the blur/reveal toggle still re-applies on every navigation.
  function openPromptViewPopup(idx) {
    let i = idx;
    const pop = el("div", { style: {
      display: "flex", position: "fixed", inset: "0", zIndex: "100060",
      background: "rgba(0,0,0,0.97)", flexDirection: "column",
    }});
    const topBar = el("div", { style: {
      flexShrink: "0", display: "flex", alignItems: "center", gap: "10px", padding: "10px 14px", color: "#fff",
    }});
    const titleEl = el("div", { style: { fontSize: "13px", fontWeight: "600", flex: "1", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } });
    const posEl = el("div", { style: { fontSize: "11px", color: "#9a9a9a" } });
    const closeBtn = el("button", { type: "button", text: "Close", title: "Close (Esc)", style: {
      cursor: "pointer", background: "rgba(255,255,255,0.1)", color: "#fff", border: "none",
      borderRadius: "6px", height: "30px", padding: "0 12px", fontSize: "14px",
    }});
    topBar.append(titleEl, posEl, closeBtn);

    // ── image area — fills most of the screen ──────────────────────────────────────
    const imgWrap = el("div", { style: {
      position: "relative", flex: "1", minHeight: "0", overflow: "hidden",
      display: "flex", alignItems: "center", justifyContent: "center", background: "#000",
    }});
    const im = el("img", { style: {
      maxWidth: "100%", maxHeight: "100%", objectFit: "contain", display: "block",
      transformOrigin: "center center", cursor: "default", userSelect: "none",
      WebkitUserDrag: "none", pointerEvents: "none",
    }});
    im.draggable = false;
    im.addEventListener("dragstart", (e) => e.preventDefault());
    imgWrap.appendChild(im);

    // wheel = zoom · left-drag = pan · double-click = fit (shared/pan_zoom.js)
    attachPanZoom(imgWrap, [im]);

    // ── nav row — "‹ Previous  Next ›" centered, shortcut hint underneath ───────────
    const prevBtn = el("button", { type: "button", text: "‹ Previous Image", title: "Previous image (←)", style: {
      cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "6px 14px",
      borderRadius: "6px", background: "rgba(255,255,255,0.08)", color: "#fff", border: "none",
    }});
    const nextBtn = el("button", { type: "button", text: "Next Image ›", title: "Next image (→)", style: {
      cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "6px 14px",
      borderRadius: "6px", background: "rgba(255,255,255,0.08)", color: "#fff", border: "none",
    }});
    prevBtn.addEventListener("click", () => step(-1));
    nextBtn.addEventListener("click", () => step(1));
    const navRow = el("div", { style: { flexShrink: "0", display: "flex", justifyContent: "center", gap: "20px", padding: "10px 14px 4px" } },
      [prevBtn, nextBtn]);
    const hintRow = el("div", { style: { flexShrink: "0", textAlign: "center", padding: "0 14px 10px", color: "#7a7a7a", fontSize: "11px" } });
    hintRow.innerHTML = "<b>Pan</b>: click drag &nbsp;/&nbsp; <b>Zoom</b>: Mouse wheel &nbsp;/&nbsp; <b>Fit-screen</b>: Double Click";

    // ── prompt ───────────────────────────────────────────────────────────────────
    const infoBox = el("div", { style: {
      flexShrink: "0", fontSize: "10px", color: C.text, lineHeight: "1.6", whiteSpace: "pre-wrap", wordBreak: "break-all",
      background: C.bg2, border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px 8px", margin: "0 14px",
    }});
    // ── footer — Reuse Setting / Prompt View ──────────────────────────────────────
    const footBtn = (txt, tip, fn, primary) => {
      const b = el("button", { type: "button", text: txt, style: {
        flex: "1", cursor: "pointer", fontFamily: "inherit", fontSize: "13px", fontWeight: primary ? "700" : "400",
        padding: "10px 0", borderRadius: "6px", border: `1px solid ${primary ? "transparent" : C.border}`,
        background: primary ? BRAND : C.bg2, color: primary ? "#fff" : C.text,
      }});
      b.title = tip; b.addEventListener("click", fn);
      return b;
    };
    const currentPromptText = () => String(filtered[i]?.prompt || filtered[i]?.meta?.prompt || "").trim();
    const footRow = el("div", { style: { flexShrink: "0", display: "flex", gap: "8px", padding: "10px 14px 14px" } }, [
      footBtn("↩ Reuse Setting", "Restore this image's prompt and settings into the panel",
        () => { closePop(); doReuse(filtered[i]); }, true),
      footBtn("📄 Prompt View", "Show the full prompt in its own window", () => openPromptTextPopup(currentPromptText())),
    ]);

    pop.append(topBar, imgWrap, navRow, hintRow, infoBox, footRow);

    // ── Prompt View — a small centered modal on top of the full-screen popup, with the
    // prompt text and Prompt Copy / Close underneath. Kept separate from the main prompt
    // field per the user's request (no inline prompt field in the full-screen view).
    function openPromptTextPopup(text) {
      const overlay = el("div", { style: {
        position: "fixed", inset: "0", zIndex: "100070", display: "flex",
        alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.6)",
      }});
      const box = el("div", { style: {
        width: "560px", maxWidth: "90%", maxHeight: "70vh", display: "flex", flexDirection: "column",
        gap: "10px", background: "#141414", border: `1px solid ${C.border}`, borderRadius: "10px",
        padding: "16px", boxShadow: "0 16px 50px rgba(0,0,0,0.65)",
      }});
      const title = el("div", { text: "Prompt", style: { color: "#fff", fontSize: "13px", fontWeight: "700" } });
      const textBox = el("div", { text: text || "(no prompt saved)", style: {
        flex: "1", minHeight: "0", overflowY: "auto", background: C.bg2, border: `1px solid ${C.border}`,
        borderRadius: "6px", padding: "10px", fontSize: "12px", color: C.text, lineHeight: "1.5",
        whiteSpace: "pre-wrap",
      }});
      const btnRow = el("div", { style: { display: "flex", gap: "8px" } }, [
        footBtn("⧉ Prompt Copy", "Copy the prompt to the clipboard", () => doCopyPrompt(text)),
        footBtn("Close", "Close", () => { document.removeEventListener("keydown", onOvKey, true); overlay.remove(); }),
      ]);
      box.append(title, textBox, btnRow);
      overlay.appendChild(box);
      const onOvKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); document.removeEventListener("keydown", onOvKey, true); overlay.remove(); } };
      overlay.addEventListener("mousedown", e => { if (e.target === overlay) { document.removeEventListener("keydown", onOvKey, true); overlay.remove(); } });
      document.addEventListener("keydown", onOvKey, true);
      document.body.appendChild(overlay);
    }

    function render() {
      const v = filtered[i];
      if (!v) return;
      const key = mediaKey(v.filename, v.subfolder || "");
      titleEl.textContent = v.filename; titleEl.title = v.filename;
      posEl.textContent = `${i + 1} / ${filtered.length}`;
      const lines = buildInfoLines(v);
      infoBox.textContent = lines.length ? lines.join("\n") : "No settings saved for this image.";
      // Blur/reveal toggle stays live across nav — re-applies to whichever image is
      // current, same rule the thumbnail grid follows.
      clear(imgWrap); imgWrap.appendChild(im);   // a new picture starts fitted (shared/pan_zoom.js resets on this)
      const { eye, shade } = makeSensitiveControl(im, key, () => {
        if (isBlurred(key)) { im.removeAttribute("src"); }
        else if (!im.getAttribute("src")) { im.src = imageURL(v); }
      });
      if (!isBlurred(key)) im.src = imageURL(v); else im.removeAttribute("src");
      eye.style.cssText += ";position:absolute;bottom:6px;right:6px;z-index:3;"
        + "width:26px;height:26px;font-size:14px;background:rgba(0,0,0,0.7);border-radius:6px;";
      imgWrap.append(shade, eye);
      prevBtn.style.visibility = i > 0 ? "visible" : "hidden";
      nextBtn.style.visibility = i < filtered.length - 1 ? "visible" : "hidden";
    }
    function step(d) {
      const n = i + d;
      if (n < 0 || n >= filtered.length) return;
      i = n; render();
    }
    const onKey = (e) => {
      if (e.key === "Escape") { closePop(); return; }
      if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
    };
    function closePop() {
      document.removeEventListener("keydown", onKey, true);
      pop.remove();
    }
    closeBtn.addEventListener("click", closePop);
    document.addEventListener("keydown", onKey, true);
    render();
    document.body.appendChild(pop);
  }

  // Picker-only tab: the clips' extracted last frames live in <folder>/frames and are NOT shown in the image gallery
  let galleryScope = "";
  const mkTab = (label, value) => {
    const b = el("button", { type: "button", text: label, style: {
      cursor: "pointer", fontFamily: "inherit", fontSize: "10.5px", padding: "5px 11px", borderRadius: "6px",
      border: `1px solid ${C.border}`, background: C.bg2, color: C.text,
    }});
    b.addEventListener("click", () => { galleryScope = value; syncTabs(); refresh(); });
    b._v = value; return b;
  };
  const tabImgs = mkTab("Images", ""), tabFrames = mkTab("Video frames", "frames");
  const tabsBox = el("div", { style: { display: "none", gap: "6px" } }, [tabImgs, tabFrames]);
  function syncTabs() {
    tabsBox.style.display = pickCallback ? "flex" : "none";
    for (const b of [tabImgs, tabFrames]) {
      const on = b._v === galleryScope;
      b.style.background = on ? BRAND : C.bg2; b.style.borderColor = on ? BRAND : C.border;
    }
  }
  hdr.insertBefore(tabsBox, countTag);
  const fetchImagePage = (offset, limit) => listImages((!galleryScope && activeSub) || imgFolder(state), { offset, limit, scope: galleryScope });

  // A refresh (or a delete) re-fetches at least as many images as were showing, so the
  // grid does not snap back to the first page.
  // After a delete or move: same number of items (refresh keeps it) and the same scroll position.
  async function reload() {
    const restore = scrollKeeper(grid);
    await refresh();
    restore();
  }

  async function refresh() {
    try {
      const d = await fetchFirst(fetchImagePage, "images", Math.max(galleryPageSize(state), images.length));
      images = d.rows; imageTotal = d.total;
    } catch (e) {
      images = []; imageTotal = 0;
      ctx.showPopup?.(`Could not load images: ${e.message || e}`, true);
    }
    renderGrid();
  }

  async function loadAll() {
    const d = await fetchFirst(fetchImagePage, "images", imageTotal);
    images = mergeUnique(images, d.rows); imageTotal = d.rows.length ? d.total : images.length;
    keepScroll(grid, renderGrid);
  }

  async function loadMore() {
    const d = await fetchImagePage(images.length, galleryPageSize(state));
    images = mergeUnique(images, d.images || []);
    imageTotal = (d.images || []).length ? Number(d.total) || images.length : images.length;
    keepScroll(grid, renderGrid);
  }

  function show() {
    ov.style.display = "flex"; if (!pickCallback) galleryScope = ""; syncTabs();
    activeSub = ""; sb.state.tool = galleryTool; sb.state.path = imgFolder(state); sb.state.open.add("minimaxh3:" + imgFolder(state));
    sb.refresh(); refresh();
  }
  function hide() {
    ov.style.display = "none";
    pickCallback = null; galleryScope = ""; syncTabs();
    setPostMode(false);
    setSelectMode(false);
  }
  function showPicker(onPick) {
    pickCallback = onPick;
    show();
  }

  mountGalleryLayout(grid, hdr, { colMin: 168, before: refreshBtn, like: refreshBtn });
  // Left: file-browser style folder tree (create / rename / delete sub-folders, move pictures into them)
  const sb = createGallerySidebar({
    tools: [galleryTool],
    getSub: () => imgFolder(state),
    onSelect: (t, path) => { activeSub = path && path !== imgFolder(state) ? path : ""; galleryScope = ""; syncTabs(); refresh(); },
    onChanged: () => reload(),
    onToast: (m) => { countTag.textContent = m; },
  });
  const main = el("div", { style: { flex: "1", minWidth: "0", minHeight: "0", display: "flex", flexDirection: "column", gap: "8px" } });
  // ✨ Grain: switches to select mode; Apply (to its right) opens the settings window for the picked pictures.
  var grainOn = false;
  const grainBtn = button("✨ Grain", () => { grainOn = !grainOn; setSelectMode(grainOn); syncGrain(); });
  grainBtn.title = "Select pictures, then Apply to add film grain";
  const grainApply = button("Apply", () => {
    const sel = filtered.filter(x => selected.has(mediaKey(x.filename, x.subfolder || "")));
    if (!sel.length) return;
    openGrainDialog(sel, () => { grainOn = false; setSelectMode(false); syncGrain(); refresh(); }, H3META);
  });
  function syncGrain() {
    grainBtn.style.outline = grainOn ? `2px solid ${BRAND}` : "";
    grainApply.style.display = grainOn ? "" : "none";
    grainApply.textContent = selected.size ? `Apply (${selected.size})` : "Apply";
    grainApply.style.opacity = selected.size ? "1" : "0.5";
  }
  const grainRow = el("div", { style: { display: "flex", gap: "8px", alignItems: "center", justifyContent: "flex-start", flex: "1", minWidth: "0", boxSizing: "border-box" } }, [grainBtn, grainApply]);
  // sits in the top bar, its left edge lined up with the first picture of the grid
  hdr.children[0].style.flex = "0 0 auto";
  hdr.insertBefore(grainRow, hdr.children[1] || null);
  const alignGrain = () => {
    if (!grid.offsetParent) return;
    grainRow.style.paddingLeft = "0px";
    const pad = Math.round(grid.getBoundingClientRect().left - grainRow.getBoundingClientRect().left);
    grainRow.style.paddingLeft = Math.max(0, Math.min(pad, 600)) + "px";
  };
  try { new ResizeObserver(alignGrain).observe(grid); } catch {}
  window.addEventListener("resize", alignGrain); setTimeout(alignGrain, 300);
  syncGrain();
  main.append(postBar, grid, hint);
  const bodyRow = el("div", { style: { flex: "1", minHeight: "0", display: "flex", gap: "10px" } });
  bodyRow.append(sb.el, main);
  ov.append(hdr, bodyRow);
  return { el: ov, show, hide, showPicker, refresh, isOpen: () => ov.style.display !== "none" };
}
