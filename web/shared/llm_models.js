// The one place every LLM / Translation settings panel reads its local model lists from (/tj_studio_one/llm/models).
// The server scans the folders on every request, so the answer is kept for 3 seconds only: a file added while the page
// is open shows up the next time a panel is looked at.
const GAP = 3000;
let last = null, at = 0, pending = null;

export async function llmModels() {
  if (last && Date.now() - at < GAP) return last;
  if (!pending) pending = (async () => {
    try {
      const d = await (await fetch("/tj_studio_one/llm/models", { cache: "no-store" })).json();
      last = d; at = Date.now();
    } catch { /* server busy: keep the previous lists */ }
    pending = null;
    return last || { ok: false, gguf: [], mmproj: [], text_encoders: [] };
  })();
  return pending;
}

// ComfyUI Native loads its model with CLIPLoader: safetensors only. GGUF files belong to the Local GGUF backend.
export const isNativeModel = (name) => /\.safetensors$/i.test(String(name || ""));
export const nativeModels = (list) => (list || []).filter(isNativeModel);
export const nativeModelMessage = (where = "LLM") => `ComfyUI Native 모델이 선택되지 않았습니다. 설정 > ${where} 에서 safetensors 모델을 선택하세요.`;

// Select options for a model box: nothing chosen, or a chosen file that is gone, shows as such instead of as the first file.
export function modelChoices(list, value) {
  return list.includes(value) ? list : [{ value: "", label: list.length ? "— choose a model —" : "— no model file found —" }, ...list];
}
export const chosen = (list, value) => (list.includes(value) ? value : "");

const signature = (d) => JSON.stringify([d.gguf, d.mmproj, d.text_encoders]);

// Calls apply(lists) when the model folders changed: checked when `el` comes into view, when the window gets focus back
// and when the mouse enters `el`. Nothing happens while the lists are the same, so an open dropdown is left alone.
export function watchLLMModels(el, apply) {
  let sig = null, shown = false, seen = false;
  llmModels().then((d) => { if (sig === null) sig = signature(d); });
  const look = async () => {
    if (el.isConnected) seen = true;
    else { if (seen) stop(); return; }
    if (!shown) return;
    const d = await llmModels(), now = signature(d);
    if (sig !== null && now !== sig) { sig = now; apply(d); } else sig = now;
  };
  const io = new IntersectionObserver((entries) => {
    const now = entries[entries.length - 1].isIntersecting;
    if (now && !shown) { shown = true; look(); }
    shown = now;
  });
  const stop = () => { io.disconnect(); window.removeEventListener("focus", look); };
  io.observe(el);
  window.addEventListener("focus", look);
  el.addEventListener("pointerenter", look);
}
