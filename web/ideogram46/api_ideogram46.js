// api_moss.js — Backend communication for Ideogram 4.6 ONE STUDIO (TJ)
import { api } from "../../../scripts/api.js";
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
export function queuePrompt(promptGraph, { onProgress, outputNode = "IG:save" } = {}) {
  return new Promise(async (resolve, reject) => {
    let promptId = null;

    const onProgressEvt = (ev) => {
      if (!onProgress) return;
      try {
        const { value, max } = ev.detail || {};
        if (max) onProgress(Math.round((value / max) * 100));
      } catch {}
    };
    const onExecuted = (ev) => {
      try {
        if (ev.detail?.prompt_id && ev.detail.prompt_id !== promptId) return;
        if (!ev.detail?.output?.images?.length) return;
        if (ev.detail.node != null && String(ev.detail.node) !== outputNode) return;
        cleanup(); resolve(ev.detail);
      } catch(e) { cleanup(); reject(e); }
    };
    const onExecError = (ev) => {
      if (ev.detail?.prompt_id && ev.detail.prompt_id !== promptId) return;
      cleanup(); reject(new Error(ev.detail?.exception_message || "generation failed"));
    };
    const onCancelled = (ev) => {
      if (ev.detail?.prompt_id && ev.detail.prompt_id !== promptId) return;
      cleanup(); reject(new Error("cancelled"));
    };
    function cleanup() {
      api.removeEventListener("progress",           onProgressEvt);
      api.removeEventListener("executed",           onExecuted);
      api.removeEventListener("execution_error",    onExecError);
      api.removeEventListener("execution_cancelled",onCancelled);
    }
    api.addEventListener("progress",           onProgressEvt);
    api.addEventListener("executed",           onExecuted);
    api.addEventListener("execution_error",    onExecError);
    api.addEventListener("execution_cancelled",onCancelled);

    try {
      const resp = await api.fetchApi("/prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: promptGraph, client_id: api.clientId }),
      });
      const data = await resp.json();
      if (data.error) { cleanup(); reject(new Error(data.error.message || "queue failed")); return; }
      promptId = data.prompt_id;
    } catch(e) { cleanup(); reject(e); }
  });
}

export async function interrupt() {
  try { await api.fetchApi("/interrupt", { method: "POST" }); } catch {}
}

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
  const r = await api.fetchApi("/prompt", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: promptGraph, client_id: api.clientId }) });
  const d = await r.json();
  if (!r.ok || d.error) throw new Error(d.error?.message || d.error || "queue failed");
  for (;;) {
    await new Promise(res => setTimeout(res, 1000));
    const h = (await (await api.fetchApi(`/history/${d.prompt_id}`)).json())[d.prompt_id];
    if (!h) continue;
    const text = h.outputs?.["IG:text"]?.text?.[0];
    if (text) return text;
    const messages = h.status?.messages || [];
    if (messages.some(m => m[0] === "execution_interrupted")) throw new Error("cancelled");
    throw new Error(messages.find(m => m[0] === "execution_error")?.[1]?.exception_message || "Magic Prompt returned no text");
  }
}
