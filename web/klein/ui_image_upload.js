// ui_image_upload.js — shared 256x256 image upload box (long-edge fit, expand popup).
import { C, el } from "./core_klein.js";
import { button } from "./ui_common.js";
import { openImageGalleryPicker } from "../shared/ui_image_gallery_picker.js";

export function createImageUpload({ label = "Image", onUpload, initialFilename = null, maxPixels = null, onLoad = null } = {}) {
  const BOX = 192;
  const wrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "4px", alignItems: "center" } });

  const box = el("div", { style: {
    width: `${BOX}px`, height: `${BOX}px`,
    background: "#000", borderRadius: "10px",
    border: `1px solid ${C.border}`, position: "relative",
    cursor: "pointer", flexShrink: "0",
    display: "flex", alignItems: "center", justifyContent: "center",
    overflow: "hidden",
  }});

  const hint = el("div", { text: label + "\nClick or drag to upload", style: {
    color: C.muted, fontSize: "12px", textAlign: "center",
    whiteSpace: "pre", pointerEvents: "none",
    display: initialFilename ? "none" : "block",
  }});

  const img = el("img", { style: {
    maxWidth: "100%", maxHeight: "100%",
    objectFit: "contain", display: initialFilename ? "block" : "none",
    pointerEvents: "none",
  }});
  if (initialFilename) img.src = `/view?filename=${encodeURIComponent(initialFilename)}&type=input&t=${Date.now()}`;

  // Expand icon (top-right)
  const expandBtn = el("button", { type: "button", text: "⤢", style: {
    position: "absolute", top: "4px", right: "4px",
    background: "rgba(0,0,0,0.65)", color: "#fff", border: "none",
    borderRadius: "4px", width: "22px", height: "22px",
    fontSize: "13px", cursor: "pointer", lineHeight: "22px", padding: "0",
    display: initialFilename ? "block" : "none",
  }});

  expandBtn.addEventListener("click", e => {
    e.stopPropagation();
    if (!img.src) return;
    const ov = el("div", { style: {
      position: "fixed", inset: "0", background: "rgba(0,0,0,0.88)", zIndex: "10001",
      display: "flex", alignItems: "center", justifyContent: "center",
    }});
    const big = el("img", { src: img.src, style: { maxWidth: "90vw", maxHeight: "90vh", borderRadius: "8px", objectFit: "contain" }});
    ov.addEventListener("click", () => document.body.removeChild(ov));
    ov.appendChild(big);
    document.body.appendChild(ov);
  });

  // Resolution warning (shown below box when maxPixels is set and image exceeds limit)
  const warnEl = maxPixels ? el("div", { style: { fontSize: "10px", color: C.warn, textAlign: "center", display: "none" } }) : null;

  function checkResolution() {
    const w = img.naturalWidth, h = img.naturalHeight;
    if (onLoad && w > 0) onLoad(w, h);
    if (!maxPixels || !warnEl) return;
    const px = w * h;
    if (px > 0 && px > maxPixels) {
      const mp = (px / 1_000_000).toFixed(1);
      const maxMp = (maxPixels / 1_000_000).toFixed(0);
      warnEl.textContent = `⚠ ${w}×${h} (${mp}MP) exceeds model max ~${maxMp}MP — adjust size below.`;
      warnEl.style.display = "block";
    } else {
      warnEl.style.display = "none";
    }
  }
  img.addEventListener("load", checkResolution);

  // Bottom-left, same spot/style MiniMax H3's own image slots use for this — pick an
  // image from any tool's gallery (or the shared INPUT/OUTPUT folders) instead of only a
  // local file. uploadImage() (api_klein.js) passes a string straight through unchanged,
  // so onUpload's existing "upload then set state" call sites work for a gallery pick too.
  const galleryBtn = el("button", { type: "button", text: "🖼", title: "Load from gallery", style: {
    position: "absolute", bottom: "4px", left: "4px", zIndex: "2",
    background: "rgba(0,0,0,0.65)", color: "#fff", border: "none", borderRadius: "4px",
    width: "22px", height: "22px", fontSize: "12px", cursor: "pointer", padding: "0",
  }});
  galleryBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    openImageGalleryPicker(async (filename) => {
      const name = await onUpload(filename);
      show(name);
    }, undefined, { assets: true });
  });

  // Top-left ✕ (the ⤢ expand icon owns top-right): clears through the call site's own onUpload
  // with an empty filename, so each card's state handler resets exactly what it set.
  const clearBtn = el("button", { type: "button", text: "✕", title: "Clear", style: { position: "absolute", top: "4px", left: "4px", zIndex: "3",
    background: "rgba(0,0,0,0.65)", color: "#fff", border: "none", borderRadius: "4px",
    width: "22px", height: "22px", cursor: "pointer", fontSize: "11px", padding: "0", display: "none" } });
  clearBtn.addEventListener("click", async e => { e.stopPropagation(); await onUpload(""); show(null); });

  // A saved file that no longer exists would show a broken-image icon: show the empty card instead,
  // and forget the saved name when the server says the file is gone (404).
  img.addEventListener("error", async () => {
    if (!img.getAttribute("src")) return;
    const checked = img.src;
    const gone = await fetch(checked, { method: "HEAD" }).then(r => r.status === 404, () => false);
    if (img.src !== checked) return;       // the slot was replaced while the check was pending: leave the new image alone
    show(null);
    if (gone) await onUpload("");
  });
  box.appendChild(hint);
  box.appendChild(img);
  box.appendChild(expandBtn);
  box.appendChild(clearBtn);
  box.appendChild(galleryBtn);

  const fi = el("input", { type: "file", accept: "image/*", style: { display: "none" }});

  fi.addEventListener("change", async () => {
    const f = fi.files[0]; if (!f) return;
    const name = await onUpload(f);
    show(name);
  });

  box.addEventListener("click", () => fi.click());
  box.addEventListener("dragover", e => { e.preventDefault(); box.style.borderColor = C.lime; });
  box.addEventListener("dragleave", () => { box.style.borderColor = C.border; });
  box.addEventListener("drop", async e => {
    e.preventDefault(); box.style.borderColor = C.border;
    const f = e.dataTransfer.files[0]; if (!f) return;
    const name = await onUpload(f); show(name);
  });
  wrap.appendChild(box);
  wrap.appendChild(fi);

  function show(name) {
    if (name) {
      img.src = `/view?filename=${encodeURIComponent(name)}&type=input&t=${Date.now()}`;
      img.style.display = "block";
      hint.style.display = "none";
      expandBtn.style.display = "block";
      clearBtn.style.display = "block";
    } else {
      img.src = "";
      img.style.display = "none";
      hint.style.display = "block";
      expandBtn.style.display = "none";
      clearBtn.style.display = "none";
    }
  }

  if (warnEl) wrap.appendChild(warnEl);

  show(initialFilename);

  return {
    el: wrap,
    setFilename(name) { show(name); },
    clearSlot() { show(null); },
  };
}
