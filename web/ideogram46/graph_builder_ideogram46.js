// graph_builder_ideogram46.js — follows the Ideogram 4.6 dev T2I / EDIT workflows.
import { SUBFOLDER, snap32 } from "./core_ideogram46.js";

const isSet = v => !!v && v !== "none";
const promptFor = (state, mode) => state.promptsByMode?.[mode] ?? (state.prompt || "");

// A prompt that is already the model's JSON caption is not rewritten again.
export function isCaption(text) {
  const t = String(text || "").trim();
  if (!t.startsWith("{")) return false;
  try { const o = JSON.parse(t); return !!(o.high_level_description || o.compositional_deconstruction || o.instruction_caption || o.target_canvas); } catch { return false; }
}

function loaders(state) {
  if (!isSet(state.model))       throw new Error("No diffusion model selected. Please set one in ⚙ Settings.");
  if (!isSet(state.textEncoder)) throw new Error("No text encoder selected. Please set one in ⚙ Settings.");
  if (!isSet(state.vae))         throw new Error("No VAE selected. Please set one in ⚙ Settings.");
  return {
    "IG:unet": { class_type: "UNETLoader", inputs: { unet_name: state.model, weight_dtype: "default" } },
    "IG:clip": { class_type: "CLIPLoader", inputs: { clip_name: state.textEncoder, type: "ideogram4", device: "default" } },
    "IG:vae":  { class_type: "VAELoader", inputs: { vae_name: state.vae } },
  };
}

// The Magic Prompt node on the text encoder + its LoRA. `images` = links of the original pictures (EDIT only).
function magicNode(g, state, { prompt, seed, temperature, width, height, images }) {
  if (!isSet(state.magicLora)) throw new Error("Magic Prompt LoRA is not set: pick qwen3vl_8b_ideogram_4.6_magic_prompt_lora in ⚙ Settings.");
  g["IG:magicLora"] = { class_type: "LoraLoader", inputs: { model: ["IG:unet", 0], clip: ["IG:clip", 0], lora_name: state.magicLora, strength_model: 0, strength_clip: 1 } };
  const inputs = { clip: ["IG:magicLora", 1], prompt, seed, max_length: 8192, temperature, top_k: 20, top_p: 0.8, width, height };
  (images || []).forEach((link, i) => { inputs[`images.image${i + 1}`] = link; });
  g["IG:magic"] = { class_type: "Ideogram46MagicPrompt", inputs };
  return ["IG:magic", 0];
}

function sources(g, state) {
  if (!state.editImage) throw new Error("No source image uploaded for EDIT.");
  const files = [state.editImage, ...(state.editRefs || []).filter(Boolean).slice(0, 3)];
  return files.map((file, i) => {
    g[`IG:load${i}`] = { class_type: "LoadImage", inputs: { image: file } };
    g[`IG:fit${i}`]  = { class_type: "ResizeImageMaskNode", inputs: { input: [`IG:load${i}`, 0], resize_type: "stretch to multiple", "resize_type.multiple": 32, scale_method: "lanczos" } };
    return { raw: [`IG:load${i}`, 0], fit: [`IG:fit${i}`, 0] };
  });
}

function sample(g, state, { model, conditioning, latent, steps, width, height }) {
  g["IG:guider"]  = { class_type: "BasicGuider", inputs: { model, conditioning } };
  g["IG:ks"]      = { class_type: "KSamplerSelect", inputs: { sampler_name: state.sampler || "euler" } };
  g["IG:noise"]   = { class_type: "RandomNoise", inputs: { noise_seed: state.seed ?? 0 } };
  g["IG:sigmas"]  = { class_type: "Ideogram4Scheduler", inputs: { steps, width, height, mu: 1.25, std: 2.25, alpha: 0.25 } };
  g["IG:sampler"] = { class_type: "SamplerCustomAdvanced", inputs: { noise: ["IG:noise", 0], guider: ["IG:guider", 0], sampler: ["IG:ks", 0], sigmas: ["IG:sigmas", 0], latent_image: latent } };
  g["IG:decode"]  = { class_type: "VAEDecode", inputs: { samples: ["IG:sampler", 0], vae: ["IG:vae", 0] } };
  return ["IG:decode", 0];
}

function save(g, state, images) {
  g["IG:save"] = state.outputMode === "preview"
    ? { class_type: "PreviewImage", inputs: { images } }
    : { class_type: "SaveImage", inputs: { images, filename_prefix: `${state.saveSubfolder || SUBFOLDER}/Ideogram` } };
  return g;
}

// T2I / LAYOUT: the Turbo Mode switch puts the T2I turbo LoRA after the user's LoRAs and uses its step count
function t2iSampling(g, state) {
  let model = userLoras(g, state);
  if (!(state.turboT2I && isSet(state.turboLoraT2I))) return { model, steps: state.steps ?? 12 };
  g["IG:turbo"] = { class_type: "LoraLoaderModelOnly", inputs: { model, lora_name: state.turboLoraT2I, strength_model: 1 } };
  return { model: ["IG:turbo", 0], steps: state.turboStepsT2I || 4 };
}

function userLoras(g, state) {
  let out = ["IG:unet", 0];
  (state.loras || []).forEach((l, i) => {
    const s = parseFloat(l.strength ?? 1);
    if (!isSet(l.name) || l.enabled === false || !(s > 0)) return;
    g[`IG:lora${i}`] = { class_type: "LoraLoaderModelOnly", inputs: { model: out, lora_name: l.name, strength_model: s } };
    out = [`IG:lora${i}`, 0];
  });
  return out;
}

export function buildT2IGraph(state) {
  const g = loaders(state);
  const width = snap32(state.width || 1184), height = snap32(state.height || 1760);
  const text = promptFor(state, "t2i");
  const boxed = state.layoutOn && (state.boxes || []).length > 0;   // drawn boxes: the caption is built here, Magic Prompt would drop them
  if (!boxed && !text.trim()) throw new Error("Write a prompt first.");
  const cond = boxed ? layoutCaption(state, width, height)
    : state.autoT2I && !isCaption(text) ? magicNode(g, state, { prompt: text, seed: 42, temperature: state.enhanceTemperature ?? 0.7, width, height }) : text;
  g["IG:positive"] = { class_type: "CLIPTextEncode", inputs: { clip: ["IG:clip", 0], text: cond } };
  g["IG:latent"] = { class_type: "EmptyFlux2LatentImage", inputs: { width, height, batch_size: 1 } };
  return save(g, state, sample(g, state, { ...t2iSampling(g, state), conditioning: ["IG:positive", 0], latent: ["IG:latent", 0], width, height }));
}

export function paletteList(text) {
  return (String(text || "").match(/#?[0-9a-fA-F]{6}\b/g) || []).map(c => "#" + c.replace("#", "").toUpperCase()).slice(0, 16);
}

// The model's JSON caption from the PROMPT + the drawn boxes (key order matters: docs/prompting.md of ideogram4.6).
export function layoutCaption(state, width, height) {
  const text = promptFor(state, "t2i").trim();
  let base = null;
  if (isCaption(text)) base = JSON.parse(text);
  const norm = (v, size) => Math.max(0, Math.min(1000, Math.round(v / size * 1000)));
  const elements = (state.boxes || []).filter(b => b && b.width > 0 && b.height > 0).map(b => {
    const m = b.metadata || {}, type = m.type === "text" ? "text" : "obj";
    const e = { type, bbox: [norm(b.y, height), norm(b.x, width), norm(b.y + b.height, height), norm(b.x + b.width, width)] };
    if (type === "text") e.text = m.text || "";
    e.desc = m.desc || (type === "text" ? "Clear, legible lettering." : "An object.");
    const own = paletteList((m.palette || []).join(" ")).slice(0, 5);
    if (own.length) e.color_palette = own;
    return e;
  });
  const old = base?.compositional_deconstruction || {};
  const out = {};
  const summary = base ? base.high_level_description : text;
  if (summary) out.high_level_description = summary;
  const colors = paletteList(state.palette);
  let style = base?.style_description;
  if (colors.length) {
    const photo = state.paletteMedium === "photograph";
    const s = style || { aesthetics: "cohesive, well composed", lighting: "soft even light", ...(photo ? { photo: "sharp focus, eye-level", medium: "photograph" } : { medium: state.paletteMedium, art_style: "clean, consistent style" }) };
    const { color_palette, ...rest } = s;
    style = { ...rest, color_palette: colors };
  }
  if (style) out.style_description = style;
  out.compositional_deconstruction = { background: old.background || summary || "A plain background.", elements: elements.length ? elements : (old.elements || []) };
  return JSON.stringify(out);
}

export function buildEditGraph(state) {
  const g = loaders(state);
  const src = sources(g, state);
  const text = promptFor(state, "edit");
  if (!text.trim()) throw new Error("Write what to change first.");
  g["IG:size"] = { class_type: "GetImageSize", inputs: { image: src[0].fit } };
  const width = ["IG:size", 0], height = ["IG:size", 1];
  const cond = state.autoEdit && !isCaption(text)
    ? magicNode(g, state, { prompt: text, seed: 42, temperature: state.enhanceTemperature ?? 0.7, width, height, images: src.map(s => s.raw) }) : text;
  g["IG:positive"] = { class_type: "CLIPTextEncode", inputs: { clip: ["IG:clip", 0], text: cond } };
  const ref = { positive: ["IG:positive", 0], vae: ["IG:vae", 0], resolution: "keep resolution" };
  src.forEach((s, i) => { ref[`images.image${i}`] = s.fit; });
  g["IG:ref"] = { class_type: "ReferenceMultiLatent", inputs: ref };

  let model = userLoras(g, state);
  if (state.turbo) {
    if (!isSet(state.turboLora)) throw new Error("Turbo LoRA is not set: pick ideogram_4_turbotime in ⚙ Settings, or turn Turbo off.");
    g["IG:turbo"] = { class_type: "LoraLoaderModelOnly", inputs: { model, lora_name: state.turboLora, strength_model: 1 } };
    model = ["IG:turbo", 0];
  }
  let out = sample(g, state, { model, conditioning: ["IG:ref", 0], latent: ["IG:ref", 2], steps: state.turbo ? (state.turboSteps || 2) : (state.editSteps || 12), width, height });
  if (state.snapback) {
    g["IG:snap"] = { class_type: "Ideogram46Snapback", inputs: {
      image: out, reference: src[0].raw, change_threshold: state.snapThreshold ?? 15, blur: state.snapBlur ?? 8,
      feather: state.snapFeather ?? 60, shade_match: state.snapShade !== false,
    } };
    out = ["IG:snap", 0];
  }
  return save(g, state, out);
}

// Prompt Enhance: only the Magic Prompt, its text comes back through PreviewAny.
export function buildEnhanceGraph(state, text, seed) {
  const g = loaders(state);
  delete g["IG:vae"];
  let width, height, images;
  if (state.mode === "edit") {
    const src = sources(g, state);
    g["IG:size"] = { class_type: "GetImageSize", inputs: { image: src[0].fit } };
    width = ["IG:size", 0]; height = ["IG:size", 1]; images = src.map(s => s.raw);
  } else { width = snap32(state.width || 1184); height = snap32(state.height || 1760); }
  g["IG:text"] = { class_type: "PreviewAny", inputs: { source: magicNode(g, state, { prompt: text, seed, temperature: state.enhanceTemperature ?? 0.7, width, height, images }) } };
  return g;
}
