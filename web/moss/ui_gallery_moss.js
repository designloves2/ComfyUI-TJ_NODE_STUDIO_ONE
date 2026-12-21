// ui_gallery_moss.js — Gallery overlay for Moss Image ONE STUDIO (TJ)
import { openGrainDialog } from "../shared/film_grain.js";
import { C, el, clear, SUBFOLDER, BRAND } from "./core_moss.js";
import { setThumb, wireCacheButton } from "../shared/gallery_thumb.js";
import { wireGalleryTools } from "../shared/gallery_tools.js";
import { getGallery, updateImageMeta, deleteImage, openImageFolder, loadMeta, saveMeta as __saveMeta, copyOutputToInput } from "./api_moss.js";
import { attachSensitiveToggle, mediaKey, isBlurred, isSensitive, setSensitive, wireRevealButton } from "../shared/ui_sensitive_media.js";
import { mountGalleryLayout, scrollKeeper } from "../shared/gallery_layout.js";
import { createGallerySidebar, DRAG_TYPE } from "../shared/gallery_sidebar.js";
import { attachPanZoom } from "../shared/pan_zoom.js";

function btn(text, onClick, variant) {
  const b = el("button", { type: "button", text, style: {
    cursor: "pointer", fontFamily: "inherit", fontSize: "12px",
    padding: "5px 10px", borderRadius: "6px", border: "none",
    background: variant === "primary" ? BRAND : variant === "danger" ? "#c0392b" : "#2a2a3a",
    color: "#fff", fontWeight: variant === "primary" ? "700" : "400",
  }});
  b.addEventListener("click", onClick);
  return b;
}

const SEND_TARGETS = [
  { mode: "t2i",          label: "→ T2I (reuse)"   },
  { mode: "i2i",          label: "→ I2I",           field: "i2iImage"          },
  { mode: "edit",         label: "→ Edit",          field: "editImage"         },
  { mode: "inpaint",      label: "→ Inpaint",       field: "inpaintImage"      },
];

export function createGalleryOverlay(state, ctx, onReuse, onSendTo) {
  const ov = el("div", { style: {
    position: "absolute", inset: "0", zIndex: "9997",
    background: "rgba(11,11,11,0.97)", borderRadius: "inherit",
    display: "none", flexDirection: "column",
    padding: "12px", gap: "8px", boxSizing: "border-box",
  }});

  const topRow = el("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexShrink: "0" } });
  topRow.appendChild(el("div", { text: "Gallery — Moss Image ONE STUDIO", style: { color: "#fff", fontSize: "14px", fontWeight: "700", flex: "1" } }));

  let favOnly = false, offset = 0, total = 0, loading = false;
  let loadedImages = [];
  const LIMIT = 48;

  // ── Multi-select ─────────────────────────────────────────────────────────
  let selectMode = false;
  const selected = new Set();   // keys from mediaKey(filename, subfolder)
  let cellRefs = [];            // { key, img, del, checkbox }

  const bulkDeleteBtn = btn("", async () => {
    if (!selected.size) return;
    if (!confirm(`Delete ${selected.size} image(s)? This cannot be undone.`)) return;
    const toDelete = cellRefs.filter(r => selected.has(r.key)).map(r => r.img);
    for (const img of toDelete) {
      await deleteImage(img.filename, img.subfolder || "");
    }
    setSelectMode(false);
    reload();
  }, "danger");
  bulkDeleteBtn.style.display = "none";

  function updateSelectionUI() {
    try { syncGrain(); } catch {}
    selectBtn.textContent = selected.size > 0 ? `${selected.size} Select` : "Select";
    if (selected.size > 0) {
      bulkDeleteBtn.textContent = `Delete ${selected.size} Image${selected.size > 1 ? "s" : ""}`;
      bulkDeleteBtn.style.display = grainOn ? "none" : "";
      moveBtn.style.display = grainOn ? "none" : "";
    } else {
      bulkDeleteBtn.style.display = "none";
      moveBtn.style.display = "none";
    }
  }

  function setSelectMode(on) {
    selectMode = on;
    if (!on) selected.clear();
    cellRefs.forEach(ref => {
      ref.del.style.display = selectMode ? "none" : "";
      ref.checkbox.style.display = selectMode ? "block" : "none";
      ref.checkbox.checked = selected.has(ref.key);
    });
    updateSelectionUI();
  }

  let activeSub = "";   // sub-folder picked in the tree ("" = the gallery's own folder)

  const rootSub = () => state.saveSubfolder || SUBFOLDER;

  const moveBtn = btn("📂 Move to…", async () => {

    const files = cellRefs.filter(r => selected.has(r.key)).map(r => ({ filename: r.img.filename, subfolder: r.img.subfolder || "" }));

    if (!files.length) return;

    const dest = await sb.pickDestination(galleryTool);

    if (!dest) return;

    await sb.moveFiles(galleryTool, files, dest);

    setSelectMode(false);

  });

  moveBtn.style.display = "none";

  const selectBtn  = btn("Select", () => setSelectMode(!selectMode));
  const favBtn     = btn("☆ Favs", () => { favOnly = !favOnly; favBtn.textContent = favOnly ? "★ Favs (ON)" : "☆ Favs"; reset(); });
  const refreshBtn = btn("↻ Reload", () => reset());
  const closeBtn   = btn("Close", () => { ov.style.display = "none"; }, "danger");
  topRow.appendChild(bulkDeleteBtn);
  topRow.appendChild(moveBtn);
  topRow.appendChild(selectBtn);
  topRow.appendChild(favBtn);
  const cacheBtn = btn("⚡ Cache", () => {});
  wireCacheButton(cacheBtn, () => ({ root: "output", subfolder: SUBFOLDER, recursive: true }));
  topRow.appendChild(cacheBtn);
  const toolsBtn = btn("🧹 Tools", () => {});
  wireGalleryTools(toolsBtn, () => ({ nodeKey: "moss", folder: SUBFOLDER, onChanged: () => reload() }));
  topRow.appendChild(toolsBtn);
  const revealBtn = btn("👁 Show", () => {});
  wireRevealButton(revealBtn);
  topRow.appendChild(revealBtn);
  topRow.appendChild(refreshBtn);
  topRow.appendChild(closeBtn);
  ov.appendChild(topRow);

  // NOTE: no overflow:hidden on this grid — CSS Grid auto-min-size can collapse a
  // grid item with overflow:hidden to zero. Cells stay auto-sized instead.
  const grid = el("div", { style: {
    display: "grid", gridTemplateColumns: "repeat(8,1fr)", gridAutoRows: "min-content",
    gap: "6px", overflowY: "auto", flex: "1", alignContent: "start",
  }});
  const statusEl = el("div", { style: { color: C.muted, fontSize: "11px", flexShrink: "0" } });
  const moreBtn  = btn("Load more", () => loadMore());
  moreBtn.style.display = "none";
  // Load All: every remaining picture, page by page. Stops if the folder or filter changes, or the gallery closes.
  const allBtn = btn("Load All", () => loadAll());
  allBtn.style.display = "none";
  async function loadAll() {
    const view = () => `${activeSub}|${favOnly}`, start = view();
    allBtn.disabled = true; allBtn.textContent = "Loading…";
    try {
      do { const before = loadedImages.length; await loadMore(); if (loadedImages.length <= before) break; }
      while (view() === start && ov.style.display !== "none" && loadedImages.length < total);
    } finally { allBtn.disabled = false; allBtn.textContent = "Load All"; }
  }

  // ── Full-size viewer ────────────────────────────────────────────────────────
  let viewerEl = null, keyHandler = null;

  function closeViewer() {
    if (keyHandler) { document.removeEventListener("keydown", keyHandler); keyHandler = null; }
    if (viewerEl)   { document.body.removeChild(viewerEl); viewerEl = null; }
  }

  function openViewer(img, imgIdx) {
    closeViewer();
    const url = `/view?filename=${encodeURIComponent(img.filename)}&subfolder=${encodeURIComponent(img.subfolder || "")}&type=output&t=${img.mtime || ""}`;

    const ov2 = el("div", { style: {
      position: "fixed", inset: "0", background: "rgba(0,0,0,0.92)", zIndex: "10000",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "10px",
    }});
    ov2.addEventListener("click", e => { if (e.target === ov2) closeViewer(); });

    function nav(d) { closeViewer(); const ni = Math.max(0, Math.min(loadedImages.length - 1, imgIdx + d)); openViewer(loadedImages[ni], ni); }

    const prevBtn = el("button", { text: "‹", type: "button", style: {
      position: "fixed", left: "24px", top: "50%", transform: "translateY(-50%)",
      background: "rgba(40,40,40,0.9)", color: "#fff", border: "none",
      borderRadius: "50%", width: "48px", height: "48px", fontSize: "24px", cursor: "pointer",
      display: imgIdx > 0 ? "block" : "none",
    }});
    const nextBtn = el("button", { text: "›", type: "button", style: {
      position: "fixed", right: "24px", top: "50%", transform: "translateY(-50%)",
      background: "rgba(40,40,40,0.9)", color: "#fff", border: "none",
      borderRadius: "50%", width: "48px", height: "48px", fontSize: "24px", cursor: "pointer",
      display: imgIdx < loadedImages.length - 1 ? "block" : "none",
    }});
    prevBtn.onclick = e => { e.stopPropagation(); nav(-1); };
    nextBtn.onclick = e => { e.stopPropagation(); nav(+1); };

    const sensKey = mediaKey(img.filename, img.subfolder || "");
    const bigBox = el("div", { style: {
      position: "relative", maxWidth: "90vw", maxHeight: "68vh",
      display: "flex", alignItems: "center", justifyContent: "center",
    }});
    function renderBig() {
      clear(bigBox);
      if (isBlurred(sensKey)) {
        const shade = el("div", { text: "🔒 Hidden — click to reveal", style: {
          width: "360px", height: "360px", maxWidth: "80vw", maxHeight: "60vh", borderRadius: "8px",
          background: "rgba(20,20,24,0.92)", display: "flex", alignItems: "center", justifyContent: "center",
          color: "#cfcfcf", fontSize: "13px", fontFamily: "inherit", cursor: "pointer", textAlign: "center", padding: "20px",
        }});
        shade.addEventListener("click", () => { setSensitive(sensKey, false); renderBig(); });
        bigBox.appendChild(shade);
      } else {
        bigBox.appendChild(el("img", { src: url, style: { maxWidth: "90vw", maxHeight: "68vh", borderRadius: "8px", objectFit: "contain" } }));
      }
    }
    renderBig();
    const eyeBtn = el("button", { type: "button", text: isSensitive(sensKey) ? "◯" : "◍", title: "Hide / reveal this image", style: {
      position: "absolute", top: "-2px", right: "-2px", zIndex: "3", width: "32px", height: "32px",
      borderRadius: "8px", background: "rgba(0,0,0,0.6)", color: "#fff", border: "none", fontSize: "15px", cursor: "pointer",
    }});
    eyeBtn.addEventListener("click", e => {
      e.stopPropagation();
      setSensitive(sensKey, !isSensitive(sensKey));
      eyeBtn.textContent = isSensitive(sensKey) ? "◯" : "◍";
      renderBig();
    });
    bigBox.appendChild(eyeBtn);
    bigBox.style.overflow = "hidden";   // zoomed picture stays inside the box
    attachPanZoom(bigBox, () => bigBox.querySelectorAll("img"));
    const counter = el("div", { text: `${imgIdx + 1} / ${loadedImages.length}`, style: { color: C.muted, fontSize: "11px" } });

    const closeB  = btn("Close", () => closeViewer());
    const folderB = btn("📂 Open Folder", () => openImageFolder(img.filename, img.subfolder || ""));
    const deleteB = btn("🗑 Delete", async () => {
      if (!confirm("Delete this image?")) return;
      await deleteImage(img.filename, img.subfolder || "");
      closeViewer(); reload();
    }, "danger");
    const reuseB = btn("♻ Reuse", async () => {
      reuseB.textContent = "Loading…"; reuseB.disabled = true;
      const meta = await loadMeta(img.filename, img.subfolder || "");
      if (!meta || !meta.mode) { reuseB.textContent = "No meta"; reuseB.disabled = false; return; }
      closeViewer(); ov.style.display = "none";
      if (typeof onReuse === "function") onReuse(meta);
    }, "primary");

    const actionRow = el("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "center" } });
    [closeB, reuseB, folderB, deleteB].forEach(b => actionRow.appendChild(b));

    const sendRow = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "6px", justifyContent: "center" } });
    sendRow.appendChild(el("div", { text: "Send to:", style: { color: C.muted, fontSize: "12px", alignSelf: "center" } }));
    SEND_TARGETS.forEach(t => {
      const b = btn(t.label, async () => {
        b.disabled = true; b.textContent = "Copying…";
        try {
          if (t.field) {
            const n = await copyOutputToInput(img.filename, img.subfolder || "", "output");
            closeViewer(); ov.style.display = "none";
            if (typeof onSendTo === "function") onSendTo(t.mode, t.field, n);
          } else {
            // T2I has no image input — "send" there means reuse this image's saved settings.
            const meta = await loadMeta(img.filename, img.subfolder || "");
            closeViewer(); ov.style.display = "none";
            if (meta && typeof onReuse === "function") onReuse({ ...meta, mode: "t2i" });
          }
        } catch { b.textContent = "Error"; setTimeout(() => { b.disabled = false; b.textContent = t.label; }, 2000); }
      });
      b.style.fontSize = "11px";
      sendRow.appendChild(b);
    });

    ov2.appendChild(prevBtn); ov2.appendChild(nextBtn);
    ov2.appendChild(bigBox); ov2.appendChild(counter);
    ov2.appendChild(actionRow); ov2.appendChild(sendRow);
    document.body.appendChild(ov2);
    viewerEl = ov2;

    keyHandler = e => {
      if (e.key === "ArrowLeft")  nav(-1);
      if (e.key === "ArrowRight") nav(+1);
      if (e.key === "Escape")     closeViewer();
    };
    document.addEventListener("keydown", keyHandler);
  }

  // ── Thumbnail ──────────────────────────────────────────────────────────────
  function thumb(img, idx) {
    const url = `/view?filename=${encodeURIComponent(img.filename)}&subfolder=${encodeURIComponent(img.subfolder || "")}&type=output&t=${img.mtime || ""}`;
    const cell = el("div", { style: {
      position: "relative", borderRadius: "4px", overflow: "hidden",
      border: `1px solid ${C.border}`, background: C.bg2, cursor: "pointer",
    }});
    const im = el("img", { style: { width: "100%", height: "auto", display: "block" } }); setThumb(im, img);
    const key = mediaKey(img.filename, img.subfolder || "");
    im.addEventListener("click", () => {
      if (selectMode) { checkbox.checked = !checkbox.checked; checkbox.dispatchEvent(new Event("change")); return; }
      openViewer(img, idx);
    });

    const star = el("button", { text: img.favorite ? "★" : "☆", type: "button", style: {
      position: "absolute", top: "2px", right: "2px",
      background: "rgba(0,0,0,0.65)", color: img.favorite ? BRAND : "#fff",
      border: "none", borderRadius: "8px", width: "18px", height: "18px",
      fontSize: "10px", cursor: "pointer", lineHeight: "18px", padding: "0",
    }});
    star.addEventListener("click", async e => {
      e.stopPropagation();
      const nv = !img.favorite; img.favorite = nv;
      star.textContent = nv ? "★" : "☆"; star.style.color = nv ? BRAND : "#fff";
      await updateImageMeta(img.filename, img.subfolder || "", { favorite: nv });
    });

    const del = el("button", { text: "✕", type: "button", style: {
      position: "absolute", top: "2px", left: "2px",
      background: "rgba(180,0,0,0.7)", color: "#fff",
      border: "none", borderRadius: "8px", width: "18px", height: "18px",
      fontSize: "10px", cursor: "pointer", lineHeight: "18px", padding: "0",
    }});
    del.addEventListener("click", async e => {
      e.stopPropagation();
      if (!confirm("Delete?")) return;
      await deleteImage(img.filename, img.subfolder || ""); reload();
    });
    del.style.display = selectMode ? "none" : "";

    const checkbox = el("input", { type: "checkbox", style: {
      position: "absolute", top: "2px", left: "2px", zIndex: "2",
      width: "18px", height: "18px", margin: "0", cursor: "pointer",
      display: selectMode ? "block" : "none", accentColor: BRAND,
    }});
    checkbox.checked = selected.has(key);
    checkbox.addEventListener("click", e => e.stopPropagation());
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) selected.add(key); else selected.delete(key);
      updateSelectionUI();
    });

    cell.draggable = true;

    cell.addEventListener("dragstart", (e) => {

      const files = selected.has(key) ? cellRefs.filter(r => selected.has(r.key)).map(r => r.img) : [img];

      e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(files.map(i => ({ filename: i.filename, subfolder: i.subfolder || "" }))));

      e.dataTransfer.effectAllowed = "move";

    });

    cell.appendChild(im); cell.appendChild(star); cell.appendChild(del); cell.appendChild(checkbox);
    attachSensitiveToggle(cell, im, key);
    cellRefs.push({ key, img, del, checkbox });
    return cell;
  }

  // ── Load ───────────────────────────────────────────────────────────────────
  async function loadMore() {
    if (loading) return;
    loading = true; moreBtn.textContent = "Loading…";
    try {
      const data = await getGallery({ offset, limit: LIMIT, subfolder: activeSub || rootSub(), favonly: favOnly });
      const imgs = data.images || []; total = data.total || 0;
      imgs.forEach((img, i) => grid.appendChild(thumb(img, offset + i)));
      loadedImages = loadedImages.concat(imgs); offset += imgs.length;
      statusEl.textContent = `${loadedImages.length} / ${total}`;
      moreBtn.style.display = allBtn.style.display = offset < total ? "block" : "none";
      if (!loadedImages.length) statusEl.textContent = "No images found.";
    } catch(e) { statusEl.textContent = `Error: ${e.message || e}`; }
    finally { loading = false; moreBtn.textContent = "Load more"; }
  }

  // After a delete or move: load back as many pictures as were shown, and stay at the same place.
  async function reload() {
    const want = loadedImages.length, restore = scrollKeeper(grid);
    clear(grid); offset = 0; total = 0; loadedImages = []; cellRefs = [];
    do { const before = loadedImages.length; await loadMore(); if (loadedImages.length === before) break; }
    while (loadedImages.length < want && loadedImages.length < total);
    restore();
  }

  function reset() { clear(grid); offset = 0; loadedImages = []; cellRefs = []; loadMore(); }

  mountGalleryLayout(grid, topRow, { colMin: 110, before: refreshBtn, like: refreshBtn });
  // Left: file-browser style folder tree (create / rename / delete sub-folders, move pictures into them)
  const galleryTool = { id: "moss", label: "Moss Image", nodeKey: "moss" };
  const sb = createGallerySidebar({
    tools: [galleryTool],
    getSub: rootSub,
    onSelect: (t, path) => { activeSub = path && path !== rootSub() ? path : ""; reset(); },
    onChanged: () => reload(),
    onToast: (m) => { statusEl.textContent = m; },
  });
  const main = el("div", { style: { flex: "1", minWidth: "0", minHeight: "0", display: "flex", flexDirection: "column", gap: "8px" } });
  const bodyRow = el("div", { style: { flex: "1", minHeight: "0", display: "flex", gap: "10px" } });
  bodyRow.append(sb.el, main);
  // ✨ Grain: switches the gallery to select mode; Apply (to its right) opens the settings window for the picked pictures.
  const grainBtn = btn("✨ Grain", () => { grainOn = !grainOn; setSelectMode(grainOn); syncGrain(); });
  grainBtn.title = "Select pictures, then Apply to add film grain";
  const grainApply = btn("Apply", () => {
    const sel = cellRefs.filter(r => selected.has(r.key)).map(r => r.img);
    if (!sel.length) return;
    openGrainDialog(sel, () => { grainOn = false; setSelectMode(false); syncGrain(); try { reload(); } catch {} }, { load: (i) => loadMeta(i.filename, i.subfolder || ""), save: (o, m) => __saveMeta(o.filename, o.subfolder || "", m) });
  });
  var grainOn = false;
  function syncGrain() {
    grainBtn.style.outline = grainOn ? "2px solid #7612DA" : "";
    grainApply.style.display = grainOn ? "" : "none";
    grainApply.textContent = selected.size ? `Apply (${selected.size})` : "Apply";
    grainApply.style.opacity = selected.size ? "1" : "0.5";
  }
  const grainRow = el("div", { style: { display: "flex", gap: "8px", alignItems: "center", justifyContent: "flex-start", flex: "1", minWidth: "0", boxSizing: "border-box" } }, [grainBtn, grainApply]);
  // sits in the top bar, its left edge lined up with the first picture of the grid
  topRow.children[0].style.flex = "0 0 auto";
  topRow.insertBefore(grainRow, topRow.children[1] || null);
  const alignGrain = () => {
    if (!grid.offsetParent) return;
    grainRow.style.paddingLeft = "0px";
    const pad = Math.round(grid.getBoundingClientRect().left - grainRow.getBoundingClientRect().left);
    grainRow.style.paddingLeft = Math.max(0, Math.min(pad, 600)) + "px";
  };
  try { new ResizeObserver(alignGrain).observe(grid); } catch {}
  window.addEventListener("resize", alignGrain); setTimeout(alignGrain, 300);
  syncGrain();
  main.appendChild(grid);
  ov.appendChild(bodyRow);
  main.appendChild(el("div", { style: { display: "flex", gap: "8px", alignItems: "center", flexShrink: "0" } }, [statusEl, moreBtn, allBtn]));

  return {
    el: ov,
    show() {
      ov.style.display = "flex"; setSelectMode(false);
      activeSub = ""; sb.state.tool = galleryTool; sb.state.path = rootSub(); sb.state.open.add("moss:" + rootSub());
      sb.refresh(); if (loadedImages.length) reload(); else reset();
    },
    hide() { ov.style.display = "none"; },
  };
}
