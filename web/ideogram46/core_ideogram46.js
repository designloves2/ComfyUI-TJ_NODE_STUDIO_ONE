// core_ideogram46.js — Ideogram 4.6 ONE STUDIO constants, state, helpers
import { SAMPLERS as SHARED_SAMPLERS } from "../shared/sampler_lists.js";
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
export const SUBFOLDER    = "one_ideogram46";
export const API          = "/ideogram46_one";
export const LS_KEY       = "ideogram46_one_state_v1";
export const SAMPLERS     = SHARED_SAMPLERS;

export const RESOLUTIONS = [
  { label: "1184 × 1760 (2:3)", w: 1184, h: 1760 },
  { label: "1760 × 1184 (3:2)", w: 1760, h: 1184 },
  { label: "1440 × 1440 (1:1)", w: 1440, h: 1440 },
  { label: "1248 × 1664 (3:4)", w: 1248, h: 1664 },
  { label: "1664 × 1248 (4:3)", w: 1664, h: 1248 },
  { label: "1088 × 1920 (9:16)", w: 1088, h: 1920 },
  { label: "1920 × 1088 (16:9)", w: 1920, h: 1088 },
  { label: "1024 × 1024 (1:1)", w: 1024, h: 1024 },
  { label: "2048 × 2048 (1:1)", w: 2048, h: 2048 },
  { label: "2048 × 768 (21:9)", w: 2048, h: 768 },
  { label: "Custom", w: 0, h: 0 },
];
export const snap32 = v => Math.max(256, Math.round(v / 32) * 32);

export function loadState() {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || "{}"); } catch { return {}; }
}
export function saveState(s) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch {}
}

export function defaultState(saved) {
  saved = saved || {};
  return {
    mode: saved.mode === "edit" ? "edit" : "t2i",

    // Models (Settings)
    model:       saved.model       || "",   // ideogram_4.6_*
    textEncoder: saved.textEncoder || "",   // qwen3vl_8b_* (CLIPLoader type ideogram4)
    vae:         saved.vae         || "",   // flux2-vae
    magicLora:   saved.magicLora   || "",   // qwen3vl_8b_ideogram_4.6_magic_prompt_lora (text encoder only)
    grain: saved.grain || null,   // optional film grain on the finished picture (shared/film_grain.js)
    turboLora:   saved.turboLora   || "",   // ideogram_4_turbotime_v1 (EDIT, 2 steps)
    turboLoraT2I: saved.turboLoraT2I || "",  // a text-to-image turbo LoRA (T2I / LAYOUT); none published yet
    turboT2I:      saved.turboT2I      ?? false,
    turboStepsT2I: saved.turboStepsT2I ?? 0,   // 0 = not chosen yet: the saved setting, else 4
    turboSteps:    saved.turboSteps    ?? 0,   // EDIT turbo; 0 = the saved setting, else 2 (turbotime)

    // Auto Prompt: the Magic Prompt node rewrites the prompt inside the generation graph (workflow defaults: T2I off, EDIT on)
    autoT2I:  saved.autoT2I  ?? false,
    autoEdit: saved.autoEdit ?? true,
    enhanceTemperature: saved.enhanceTemperature ?? 0.7,

    prompt:        saved.prompt        || "",
    promptsByMode: saved.promptsByMode || {},

    width:  saved.width  || 1184,
    height: saved.height || 1760,
    cameraOn: saved.cameraOn ?? false, camera: saved.camera || null, cameraApplied: saved.cameraApplied || {},

    loras: Array.isArray(saved.loras) ? saved.loras.map(l => ({
      name: l.name || "none",
      strength: l.strength ?? 1,
      triggerWord: l.triggerWord || "",
      enabled: l.enabled !== false,
    })) : [],

    // LAYOUT — boxes drawn on the canvas (canvas pixels) become the caption's bbox elements; palette = hex colors
    layoutOn:      saved.layoutOn      ?? false,
    boxes:         Array.isArray(saved.boxes) ? saved.boxes : [],
    palette:       saved.palette || "",
    paletteMedium: saved.paletteMedium || "photograph",

    steps:    saved.steps    ?? 12,
    sampler:  saved.sampler  || "euler",
    seed:     saved.seed     ?? 0,
    seedMode: saved.seedMode || "randomize",

    // EDIT
    editImage:   saved.editImage || null,
    editRefs:    Array.isArray(saved.editRefs) ? saved.editRefs.filter(Boolean).slice(0, 3) : [],
    turbo:       saved.turbo     ?? true,      // Turbo LoRA (turboSteps)
    editSteps:   saved.editSteps ?? 12,        // used when Turbo is off
    snapback:    saved.snapback  ?? true,      // Ideogram46Snapback: unchanged areas come back from the source
    snapThreshold: saved.snapThreshold ?? 15,
    snapBlur:      saved.snapBlur      ?? 8,
    snapFeather:   saved.snapFeather   ?? 60,
    snapShade:     saved.snapShade     ?? true,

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

export const MANUAL_TEXT = `Ideogram 4.6 (dev) — text-to-image and instruction editing, strong at text and design.

PROMPT — the model is trained on a JSON description. The Magic Prompt LoRA on the text encoder writes it:
• ✨ Prompt Enhance (main box or Prompt Edit): plain words in any language → the JSON appears in the PROMPT box. Uses this node's own Magic Prompt, not the LLM settings. In EDIT it looks at the source image.
• Auto Prompt (checkbox): the same rewrite runs inside Generate, the box keeps your words. A box that already holds JSON is sent as it is.

MODES
• T2I — 12 steps, euler. Width / height in steps of 32.
• T2I + Layout switch — draw boxes (OBJECT or TEXT) in the full-screen editor; they are sent as the caption's bbox elements. The PROMPT describes the whole picture: plain words, or the JSON from ✨ Prompt Enhance (its background and style are kept, the boxes replace its elements). "Boxes from PROMPT" turns an enhanced JSON into boxes you can move. Box descriptions work best in English. Palette: up to 16 hex colors.
• Auto Prompt — your words are saved to History, the Magic Prompt JSON is written into the PROMPT box, then the picture is made (RunningHub: the rewrite happens inside the run, the box is not changed).
• EN / 한 (on the prompt box) — Korean translation to read, not to edit. Press 한 again to go back.
• EDIT — source image + what to change. Turbo (turbotime LoRA, 2 steps) is on by default; off = 12 steps without it. Both step counts can be changed; the Turbo LoRAs and their steps are set in Settings. Snapback puts the unchanged areas of the source back. Extra references (up to 3) are Image 2, 3, 4 in the prompt.

REQUIRED FILES
• ideogram_4.6_int8_convrot.safetensors → models/diffusion_models/  (ideogram-ai/Ideogram-4.6-dev-Comfy)
• qwen3vl_8b_int8_convrot.safetensors → models/text_encoders/  (Comfy-Org/Qwen3-VL)
• qwen3vl_8b_ideogram_4.6_magic_prompt_lora_bf16.safetensors → models/loras/
• ideogram_4_turbotime_v1.safetensors → models/loras/
• flux2-vae.safetensors → models/vae/  (Comfy-Org/flux2-dev)`;
