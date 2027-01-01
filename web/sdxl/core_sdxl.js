// core_sdxl.js — constants, colors, state persistence for SDXL ONE (TJ)
import { openImageGalleryPicker } from "../shared/ui_image_gallery_picker.js";
import { vosrState } from "../shared/vosr_upscale.js";
export const BRAND = "#7612DA";
export const C = {
  lime: BRAND, bg0: "#0b0b0b", bg1: "#111111", bg2: "#181818",
  bg3: "#222222", border: "#2a2a2a", borderH: "#3c3c3c",
  text: "#dedede", muted: "#565656", dim: "#2e2e2e",
  warn: "#ffb347", err: "#ff6767",
};

export const NODE_W       = 980;
export const PREVIEW_SIZE = 640;
export const LEFT_W       = 300;
export const PAD          = 12;
export const SUBFOLDER    = "one_sdxl";
export const API          = "/sdxl_one";
export const LS_KEY       = "sdxl_one_tj_state_v1";

export function loadState() {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || "{}"); }
  catch(e) { return {}; }
}

export function saveState(s) {
  try {
    const SKIP = new Set(["inpaintMaskOverlay", "inpaintMaskDataURL"]);
    const clean = {};
    for (const k in s) if (!SKIP.has(k)) clean[k] = s[k];
    localStorage.setItem(LS_KEY, JSON.stringify(clean));
  } catch(e) {}
}

export const DEFAULT_NEG = "low quality, deformed, blurry, watermark, ugly, bad anatomy, disfigured, mutated, extra limbs, poorly drawn face, bad proportions, jpeg artifacts, overexposed, underexposed, nsfw";
export function defaultState(saved) {
  saved = saved || {};
  return {
    mode: saved.mode || "t2i",

    // Model loader mode: "checkpoint" | "separate"
    modelLoaderMode: saved.modelLoaderMode || "checkpoint",

    // Runs Prompt Enhance on the current prompt right before Generate, updating the
    // PROMPT field in place. Ported from Qwen Image 2.1's pilot.
    autoEnhance: saved.autoEnhance ?? false,

    // Checkpoint mode
    checkpoint:        saved.checkpoint        || "",
    useRefiner:        saved.useRefiner        || false,
    refinerCheckpoint: saved.refinerCheckpoint || "",
    refinerStepFrac:   saved.refinerStepFrac   ?? 0.8,

    // Separate mode (UNet + DualCLIP + VAE)
    unet:  saved.unet  || "",
    clipL: saved.clipL || "",
    clipG: saved.clipG || "",
    vae:   saved.vae   || "",

    // Prompts
    prompt:         saved.prompt         || "",
    promptsByMode:  saved.promptsByMode  || {},
    promptSlots: saved.promptSlots || {},
    negativePrompt: saved.negativePrompt || DEFAULT_NEG,
    promptSuffix:   saved.promptSuffix   || "",

    // T2I size — SDXL native: 1024×1024
    width:  saved.width  || 1024,
    height: saved.height || 1024,

    // Sampling
    steps:     saved.steps     || 20,
    cfg:       saved.cfg       !== undefined ? saved.cfg : 7,
    sampler:   saved.sampler   || "euler_ancestral",
    scheduler: saved.scheduler || "karras",
    seed:      saved.seed      ?? 0,
    seedMode:  saved.seedMode  || "randomize",

    // LoRA
    // Turbo LoRA (picked in Settings) + the Turbo Mode switch above SEED; see shared/turbo_lora.js
    turboLora:     saved.turboLora     || "",
    turboStrength: saved.turboStrength ?? 1,
    turboSteps:    saved.turboSteps    ?? 0,
    stepsBeforeTurbo: saved.stepsBeforeTurbo ?? null,
    grain: saved.grain || null,   // optional film grain on the finished picture (shared/film_grain.js)
    turboMode:     saved.turboMode     ?? false,
    cameraOn: saved.cameraOn ?? false, camera: saved.camera || null, cameraApplied: saved.cameraApplied || {},
    loras: Array.isArray(saved.loras)
      ? saved.loras.map(l => ({
          name: l.name || "none", strength: l.strength ?? 1,
          triggerWord: l.triggerWord || "", enabled: l.enabled !== false,
        }))
      : [],

    // I2I
    i2iImage:   saved.i2iImage   || null,
    i2iDenoise: saved.i2iDenoise ?? 0.75,

    // Inpaint
    inpaintImage:     saved.inpaintImage     || null,
    inpaintMaskImage: saved.inpaintMaskImage || null,
    inpaintDenoise:   saved.inpaintDenoise   ?? 0.85,
    inpaintMaskBlur:  saved.inpaintMaskBlur  ?? 0,
    inpaintGrowMask:  saved.inpaintGrowMask  ?? 6,

    // Outpaint
    outpaintImage:   saved.outpaintImage   || null,
    outpaintUp:      saved.outpaintUp      ?? 256,
    outpaintDown:    saved.outpaintDown    ?? 256,
    outpaintLeft:    saved.outpaintLeft    ?? 0,
    outpaintRight:   saved.outpaintRight   ?? 0,
    outpaintFeather: saved.outpaintFeather ?? 32,

    // Upscale
    upscaleMode:  saved.upscaleMode  || "esrgan",
    upscaleImage: saved.upscaleImage || null,

    // ESRGAN upscale
    esrganModel: saved.esrganModel || "",
    esrganScale: saved.esrganScale ?? 4,

    // Refiner upscale (I2I with refiner checkpoint)
    upscaleRefinerDenoise: saved.upscaleRefinerDenoise ?? 0.35,
    upscaleRefinerSteps:   saved.upscaleRefinerSteps   ?? 20,
    upscaleRefinerCfg:     saved.upscaleRefinerCfg     ?? 7,

    // SEEDVR2 upscale
    ...vosrState(saved),
    upscaleDitModel:        saved.upscaleDitModel        || "none",
    upscaleVaeModel:        saved.upscaleVaeModel        || "none",
    upscaleResolution:      saved.upscaleResolution      ?? 2048,
    upscaleMaxResolution:   saved.upscaleMaxResolution   ?? 4096,
    upscaleBatchSize:       saved.upscaleBatchSize       ?? 1,
    upscaleBlocksToSwap:    saved.upscaleBlocksToSwap    ?? 0,
    upscaleColorCorrection: saved.upscaleColorCorrection || "lab",
    upscaleAttentionMode:   saved.upscaleAttentionMode   || "sdpa",
    upscaleOffloadDevice:   (saved.upscaleOffloadDevice && saved.upscaleOffloadDevice !== "none")
                              ? saved.upscaleOffloadDevice : "cpu",
    upscaleInputNoiseScale:  saved.upscaleInputNoiseScale  ?? 0,
    upscaleLatentNoiseScale: saved.upscaleLatentNoiseScale ?? 0,

    // Output
    outputMode:    saved.outputMode    || "save",
    saveSubfolder: saved.saveSubfolder || "",
  };
}

export function el(tag, props, children) {
  const node = document.createElement(tag);
  if (props) {
    for (const k in props) {
      if (k === "style") Object.assign(node.style, props.style);
      else if (k === "text") node.textContent = props.text;
      else if (k === "html") node.innerHTML = props.html;
      else if (k.startsWith("on") && typeof props[k] === "function") node.addEventListener(k.slice(2), props[k]);
      else node.setAttribute(k, props[k]);
    }
  }
  (children || []).forEach(c => { if (c) node.appendChild(c); });
  return node;
}

export function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
export function randomSeed() { return Math.floor(Math.random() * 1e15); }

/**
 * Reactive image slot that stays in sync with state[fieldName].
 * - setFilename(name): updates both state AND display (used by gallery send-to)
 * - clearSlot():       sets state[fieldName] = null and clears display
 * The state field is always the source of truth for generation.
 */
export function createInputImageSlot(state, fieldName, uploadFn, ctx, { label = "Image" } = {}) {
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

  const hint = el("div", { text: `${label}\nClick to upload`, style: {
    color: C.muted, fontSize: "12px", textAlign: "center",
    whiteSpace: "pre", pointerEvents: "none",
  }});

  const img = el("img", { style: {
    maxWidth: "100%", maxHeight: "100%",
    objectFit: "contain", display: "none", pointerEvents: "none",
  }});

  const expandBtn = el("button", { type: "button", text: "⤢", style: {
    position: "absolute", top: "4px", right: "4px",
    background: "rgba(0,0,0,0.65)", color: "#fff", border: "none",
    borderRadius: "4px", width: "22px", height: "22px",
    fontSize: "13px", cursor: "pointer", lineHeight: "22px", padding: "0",
    display: "none",
  }});
  expandBtn.addEventListener("click", e => {
    e.stopPropagation();
    if (!img.src) return;
    const ov = el("div", { style: {
      position: "fixed", inset: "0", background: "rgba(0,0,0,0.88)", zIndex: "10001",
      display: "flex", alignItems: "center", justifyContent: "center",
    }});
    ov.appendChild(el("img", { src: img.src, style: { maxWidth: "90vw", maxHeight: "90vh", borderRadius: "8px", objectFit: "contain" } }));
    ov.addEventListener("click", () => document.body.removeChild(ov));
    document.body.appendChild(ov);
  });

  // Bottom-left, same spot/style MiniMax H3's own image slots use for this — pick an
  // image from any tool's gallery (or the shared INPUT/OUTPUT folders) instead of only a
  // local file. uploadFn (uploadImage, api_sdxl.js) passes a string straight through
  // unchanged, so the same state-set path below works for a gallery pick too.
  const galleryBtn = el("button", { type: "button", text: "🖼", title: "Load from gallery", style: {
    position: "absolute", bottom: "4px", left: "4px", zIndex: "2",
    background: "rgba(0,0,0,0.65)", color: "#fff", border: "none", borderRadius: "4px",
    width: "22px", height: "22px", fontSize: "12px", cursor: "pointer", padding: "0",
  }});
  galleryBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openImageGalleryPicker(async (filename) => {
      try {
        const name = await uploadFn(filename);
        state[fieldName] = name;
        showImage(name);
        ctx.persist();
      } catch (err) { console.error("[SDXL slot] gallery pick error:", err); }
    }, undefined, { assets: true });
  });

  // ✕ (top-left; ⤢ expand owns top-right) empties the slot's state field.
  const clearBtn = el("button", { type: "button", text: "✕", title: "Clear", style: { position: "absolute", top: "4px", left: "4px", zIndex: "3",
    background: "rgba(0,0,0,0.65)", color: "#fff", border: "none", borderRadius: "4px",
    width: "22px", height: "22px", cursor: "pointer", fontSize: "11px", padding: "0", display: "none" } });
  clearBtn.addEventListener("click", (e) => { e.stopPropagation(); state[fieldName] = null; showImage(null); ctx.persist(); });

  // A saved file that no longer exists would show a broken-image icon: show the empty card instead,
  // and forget the saved name when the server says the file is gone (404).
  img.addEventListener("error", async () => {
    if (!img.getAttribute("src")) return;
    const checked = img.src;
    const gone = await fetch(checked, { method: "HEAD" }).then(r => r.status === 404, () => false);
    if (img.src !== checked) return;       // the slot was replaced while the check was pending: leave the new image alone
    showImage(null);
    if (gone) { state[fieldName] = null; ctx.persist(); }
  });
  box.appendChild(hint); box.appendChild(img); box.appendChild(expandBtn); box.appendChild(clearBtn); box.appendChild(galleryBtn);

  function showImage(name) {
    if (name) {
      // Add cache-busting timestamp so browser doesn't serve stale preview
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

  // Initialize from current state
  showImage(state[fieldName] || null);

  const fi = el("input", { type: "file", accept: "image/*", style: { display: "none" } });
  fi.addEventListener("change", async () => {
    const f = fi.files[0]; if (!f) return;
    try {
      const name = await uploadFn(f);
      state[fieldName] = name;
      showImage(name);
      ctx.persist();
    } catch(e) { console.error("[SDXL slot] upload error:", e); }
  });
  box.addEventListener("click", () => fi.click());
  wrap.appendChild(box); wrap.appendChild(fi);

  return {
    el: wrap,
    /** Call this from gallery send-to or any external state change */
    setFilename(name) {
      state[fieldName] = name || null;
      showImage(state[fieldName]);
      ctx.persist();
    },
    clearSlot() {
      state[fieldName] = null;
      showImage(null);
    },
    get value() { return state[fieldName]; },
  };
}

export const MANUAL_TEXT = `SDXL ONE STUDIO runs any SDXL checkpoint (and its LoRAs) in five modes. Prompt style: tags with weights, e.g. (masterpiece:1.2), 1girl, ...

MODELS (⚙ Settings → Model)
• Checkpoint — one SDXL checkpoint file (models/checkpoints). Optional Refiner: a second checkpoint takes over at the chosen step fraction (default 0.8).
• UNet + DualCLIP + VAE — load the three parts separately instead of a checkpoint.

MODES
• T2I — prompt to image. Default 1024 x 1024, 20 steps, CFG 7, euler_ancestral / karras.
• I2I — source image + prompt. DENOISE sets how far the result may leave the source (default 0.75).
• INPAINT — paint the mask on the source (purple = regenerate, black = keep). Denoise default 0.85, Grow Mask 6 px.
• OUTPAINT — expand the canvas by Top / Bottom / Left / Right pixels (default 256 up and down); Feathering blends the seam (default 32 px).
• UPSCALE — pick a method: ESRGAN (model upscale), Refiner (I2I pass with the refiner checkpoint, default denoise 0.35), VOSR, or SEEDVR2 (DiT + VAE model).

LORA
Up to 5 LoRAs, each with its own strength and an optional trigger word. Turbo Mode (above SEED) adds the Turbo LoRA picked in Settings in front of the list while it is on.

PROMPTS
The negative prompt and a prompt suffix are set in ⚙ Settings. Prompt Enhance / Refine / Write use the LLM set in Settings → LLM; Auto Enhance runs Enhance right before Generate.

OUTPUT
Save writes to ComfyUI/output/<save folder> (set in the settings strip → OUTPUT); Preview shows the result without saving.`;
