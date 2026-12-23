// api_moss.js — Backend communication for Ideogram 4.6 ONE STUDIO (TJ)
import { api } from "../../../scripts/api.js";
import { createRunner } from "../shared/comfy_run.js";
import { API, SUBFOLDER } from "./core_ideogram46.js";

export async function getModels() {
  const r = await api.fetchApi(`${API}/models`);
  return r.json();
}

// The choices of one COMBO input of a ComfyUI node (e.g. LoadMoGeModel.model_name), [] when the node is not installed.
// object_info gives either [[...choices]] or ["COMBO", {options: [...]}] depending on the ComfyUI version.
export async function getObjectOptions(nodeClass, input) {
  try {
    const r = await api.fetchApi(`/object_info/${encodeURIComponent(nodeClass)}`);
    const d = await r.json();
    const inputs = d?.[nodeClass]?.input || {};
    const spec = inputs.required?.[input] || inputs.optional?.[input];
    if (Array.isArray(spec?.[0])) return spec[0];
    if (Array.isArray(spec?.[1]?.options)) return spec[1].options;
  } catch {}
  return [];
}

export async function getLoraTriggers(loraName) {
  const r = await api.fetchApi(`${API}/lora_triggers?name=${encodeURIComponent(loraName)}`);
  return r.json();
}

export async function getConfig() {
  const r = await api.fetchApi(`${API}/config`);
  return r.json();
}

export async function saveConfig(patch) {
  return api.fetchApi(`${API}/config`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
}

export async function uploadImage(file) {
  // Lets a gallery-picked filename (already in input/, no upload needed) flow through the
  // same onUpload/state-set call sites every image-upload card already has.
  if (typeof file === "string") return file;
  const fd = new FormData();
  fd.append("image", file);
  fd.append("subfolder", "");
  fd.append("type", "input");
  const r = await api.fetchApi("/upload/image", { method: "POST", body: fd });
  const d = await r.json();
  return d.name;
}

export async function uploadDataURL(dataURL, filename = "canvas.png") {
  const res = await fetch(dataURL);
  const blob = await res.blob();
  const file = new File([blob], filename, { type: blob.type || "image/png" });
  return uploadImage(file);
}

export async function getGallery({ offset = 0, limit = 48, subfolder = SUBFOLDER, favonly = false } = {}) {
  const r = await api.fetchApi(`${API}/gallery?offset=${offset}&limit=${limit}&subfolder=${encodeURIComponent(subfolder)}&favonly=${favonly ? 1 : 0}`);
  return r.json();
}

export async function updateImageMeta(filename, subfolder, patch) {
  const r = await api.fetchApi(`${API}/update_meta`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename, subfolder, patch }),
  });
  return r.json();
}

export async function deleteImage(filename, subfolder) {
  const r = await api.fetchApi(`${API}/delete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename, subfolder }),
  });
  return r.json();
}

export async function openImageFolder(filename, subfolder) {
  const r = await api.fetchApi(`${API}/open_folder`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename, subfolder }),
  });
  return r.json();
}

export async function copyOutputToInput(filename, subfolder, type) {
  const r = await api.fetchApi(`${API}/copy_to_input`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename, subfolder: subfolder || "", type: type || "output" }),
  });
  const d = await r.json();
  if (!d.ok) throw new Error(d.error || "copy failed");
  return d.filename;
}

export async function setLastImage(nodeId, im, run) {
  await api.fetchApi(`${API}/set_last_image`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ unique_id: String(nodeId), image: im, run }),
  }).catch(() => {});
}

// Only the save/preview node's result counts: R2I also has CreateBoundingBoxes, an output node with its own preview image.
export const { queuePrompt, interrupt } = createRunner({ outputNode: "IG:save" });

export async function loadMeta(filename, subfolder) {
  try {
    const r = await api.fetchApi(`${API}/meta?filename=${encodeURIComponent(filename)}&subfolder=${encodeURIComponent(subfolder || "")}`);
    const d = await r.json();
    return d.ok ? d.meta : null;
  } catch { return null; }
}
export async function saveMeta(filename, subfolder, stateObj) {
  try {
    await api.fetchApi(`${API}/save_meta`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename, subfolder: subfolder || "", meta: stateObj }),
    });
  } catch(e) { console.warn("[Ideogram46] saveMeta:", e); }
}

// Runs an enhance graph (one PreviewAny output) and returns its text.
export async function queueText(promptGraph) {
  const text = (await queuePrompt(promptGraph, { outputNode: "IG:text", outputKey: "text" })).output.text?.[0];
  if (!text) throw new Error("Magic Prompt returned no text");
  return text;
}
