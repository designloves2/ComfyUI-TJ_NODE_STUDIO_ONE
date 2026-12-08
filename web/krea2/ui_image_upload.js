// ui_image_upload.js — shared image upload box for Krea 2 ONE STUDIO (TJ).
//
// Before this file existed, ui_i2i_krea2.js, ui_identity_krea2.js, ui_controlnet_krea2.js
// and ui_upscale_krea2.js each hand-rolled their own near-identical copy of this box (one
// even inline, no factory function at all) — which is why this tool's image-loading cards
// didn't get the "🖼 Load from gallery" button when Klein/Z-Image/SDXL did: there was no
// single place to add it. One real factory now, matching Klein's/Z-Image's own
// ui_image_upload.js shape, used by all four.
import { C, el } from "./core_krea2.js";
import { openImageGalleryPicker } from "../shared/ui_image_gallery_picker.js";

export function createImageUpload(labelText, initialFile, onUpload,
  { box: BOX = 192, maxPixels = null, onLoad = null, onClear = null } = {}) {
  const wrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "4px", alignItems: "center" } });
  const box = el("div", { style: {
    width: `${BOX}px`, height: `${BOX}px`, background: "#000", borderRadius: "10px",
    border: `1px solid ${C.border}`, position: "relative", cursor: "pointer",
    flexShrink: "0", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden",
  }});
  const hint = el("div", { text: `${labelText}\nClick or drag to upload`, style: {
    color: C.muted, fontSize: "12px", textAlign: "center", whiteSpace: "pre", pointerEvents: "none" } });
  const img = el("img", { style: {
    position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "contain",
    pointerEvents: "none", display: "none" } });
  const warnEl = maxPixels ? el("div", { style: {
    fontSize: "10px", color: C.warn || "#ffb347", textAlign: "center", display: "none", marginTop: "2px" } }) : null;
  img.addEventListener("load", () => {
    const w = img.naturalWidth, h = img.naturalHeight;
    if (onLoad && w > 0) onLoad(w, h);
    if (!maxPixels || !warnEl) return;
    const px = w * h;
    if (px > maxPixels) {
      const mp = (px / 1e6).toFixed(1), maxMp = (maxPixels / 1e6).toFixed(0);
      warnEl.textContent = `⚠ ${w}×${h} (${mp}MP) exceeds model max ~${maxMp}MP — adjust size below.`;
      warnEl.style.display = "block";
    } else warnEl.style.display = "none";
  });

  const clearBtn = el("button", { type: "button", text: "✕", title: "Clear", style: {
    position: "absolute", top: "4px", right: "4px", zIndex: "3",
    background: "rgba(0,0,0,0.65)", color: "#fff", border: "none", borderRadius: "4px",
    width: "20px", height: "20px", cursor: "pointer", fontSize: "11px", padding: "0", display: "none",
  }});

  let currentFile = null;
  function setFilename(name) {
    currentFile = name;
    if (name) {
      img.src = `/view?filename=${encodeURIComponent(name)}&type=input&t=${Date.now()}`;
      img.style.display = "block"; hint.style.display = "none";
      clearBtn.style.display = "block";
    } else {
      img.style.display = "none"; hint.style.display = "";
      if (warnEl) warnEl.style.display = "none";
      clearBtn.style.display = "none";
    }
  }

  // Bottom-left, same spot/style every other ONE STUDIO tool's image slots use for this —
  // pick an image from any tool's gallery (or the shared INPUT/OUTPUT folders) instead of
  // only a local file. uploadImage() (api_krea2.js) passes a string straight through
  // unchanged, so each call site's own onUpload (upload then set state) works for a
  // gallery pick too, with no call-site changes needed.
  const galleryBtn = el("button", { type: "button", text: "🖼", title: "Load from gallery", style: {
    position: "absolute", bottom: "4px", left: "4px", zIndex: "2",
    background: "rgba(0,0,0,0.65)", color: "#fff", border: "none", borderRadius: "4px",
    width: "22px", height: "22px", fontSize: "12px", cursor: "pointer", padding: "0",
  }});
  galleryBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openImageGalleryPicker(async (filename) => {
      const n = await onUpload(filename);
      setFilename(n);
    }, undefined, { assets: true });
  });

  // A saved file that no longer exists would show a broken-image icon: show the empty card instead,
  // and forget the saved name when the server says the file is gone (404).
  img.addEventListener("error", async () => {
    if (!img.getAttribute("src")) return;
    const checked = img.src;
    const gone = await fetch(checked, { method: "HEAD" }).then(r => r.status === 404, () => false);
    if (img.src !== checked) return;       // the slot was replaced while the check was pending: leave the new image alone
    setFilename(null);
    if (gone) { if (onClear) onClear(); else await onUpload(""); }
  });
  box.append(hint, img);
  box.appendChild(clearBtn);
  box.appendChild(galleryBtn);
  wrap.appendChild(box);
  if (warnEl) wrap.appendChild(warnEl);

  const inp = el("input", { type: "file", accept: "image/*", style: { display: "none" } });
  wrap.appendChild(inp);
  inp.addEventListener("change", async () => {
    if (inp.files[0]) { const n = await onUpload(inp.files[0]); setFilename(n); inp.value = ""; }
  });
  box.addEventListener("click", (e) => {
    if (e.target === clearBtn || e.target === galleryBtn) return;
    inp.click();
  });
  // Without an onClear the card clears through its own onUpload handler (an empty filename).
  clearBtn.addEventListener("click", async (e) => { e.stopPropagation(); setFilename(null); if (onClear) onClear(); else await onUpload(""); });
  box.addEventListener("dragover", e => { e.preventDefault(); box.style.borderColor = C.lime; });
  box.addEventListener("dragleave", () => { box.style.borderColor = C.border; });
  box.addEventListener("drop", async e => {
    e.preventDefault(); box.style.borderColor = C.border;
    const f = e.dataTransfer.files[0]; if (f) { const n = await onUpload(f); setFilename(n); }
  });
  setFilename(initialFile);

  return { el: wrap, setFilename, getFilename: () => currentFile };
}
