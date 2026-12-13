// Image nodes: run Generate on RunningHub instead of the local GPU. On/off is kept per node;
// the API key and workflow ID are the shared ones (entered in any node's settings).
import { rhRun, rhLocalReason, rhCoins, rhLabel, rhHasKey } from "../minimax/runninghub.js";
import { KNOWN_NAMES } from "./rh_models.js";

// Local file name -> the name the same model has on RunningHub (known names + older saved ones).
const ALIAS = "tj_rh_model_names";
const aliases = () => { try { return { ...KNOWN_NAMES, ...JSON.parse(localStorage.getItem(ALIAS) || "{}") }; } catch { return { ...KNOWN_NAMES }; } };
const baseName = (v) => v.replaceAll("\\", "/").split("/").pop();

/** rhRun with the names the app knows (picked from RunningHub); a file RunningHub lacks stops with a message to pick it. */
export async function rhRunNamed(graph, box, opts) {
  const g = JSON.parse(JSON.stringify(graph));
  const named = aliases();
  for (const n of Object.values(g))
    for (const [k, v] of Object.entries(n.inputs))
      if (typeof v === "string" && named[baseName(v)]) n.inputs[k] = named[baseName(v)];
  try {
    return await rhRun(g, opts);
  } catch (e) {
    // three wordings: refused at submit (list / checkpoint) or failed while loading
    const missing = String(e.message).match(
      /_name\d?: '([^']+\.(?:safetensors|ckpt|gguf|pt|pth))' not in|Model not found in [^:]+: ([^"\\]+?\.(?:safetensors|ckpt|gguf|pt|pth))|with filename '([^']+)' not found/
    )?.slice(1).find(Boolean);
    if (!missing || opts?.job?.cancelled) throw e;
    // the user never types a model name: pick it with the 🔎 RunningHub button in the model setting
    throw new Error("RunningHub에 없는 모델입니다: " + missing + ". 모델 설정에서 🔎 RunningHub로 골라 주세요.");
  }
}

/** The "backend: local / RunningHub" line, on/off kept per node. */
export function rhLock(key) {
  const store = "tj_rh_lock_" + key;
  const btn = document.createElement("span");
  btn.style.cssText = "cursor:pointer;font-size:12px;padding:0 4px;user-select:none;flex-shrink:0;";
  const locked = () => localStorage.getItem(store) === "1";
  const paint = () => { btn.textContent = locked() ? "🔒" : "🔓"; btn.title = locked() ? "백엔드 잠김 — 눌러서 풀기" : "백엔드 잠그기 (실수로 바뀌지 않게)"; btn.style.opacity = locked() ? "1" : "0.5"; };
  btn.onclick = (e) => { e.stopPropagation(); localStorage.setItem(store, locked() ? "0" : "1"); paint(); window.dispatchEvent(new Event("tj-rh-lock")); };
  paint();
  return { btn, locked };
}

export function rhSwitch(nodeKey, popup) {
  const store = "tj_rh_" + nodeKey;
  const isOn = () => localStorage.getItem(store) === "1";
  const line = document.createElement("div");
  line.style.cssText = "cursor:pointer;font-size:11px;text-align:center;padding:2px;user-select:none;";
  const coins = () => { if (/^[☁⚠]/.test(line.textContent)) line.textContent = rhLabel() + " ⇄"; };
  window.addEventListener("tj-rh-coins", coins);
  const paint = () => {
    if (isOn()) rhCoins().then(coins);
    line.textContent = isOn() ? rhLabel() + " ⇄" : "🖥 백엔드: 로컬 GPU ⇄";
    line.style.color = isOn() ? "#ffb347" : "#9aa0a6";
  };
  const lock = rhLock(nodeKey);
  const box = document.createElement("div");
  box.style.cssText = "display:flex;align-items:center;justify-content:center;gap:2px;flex-shrink:0;";
  box.append(lock.btn, line);
  line.onclick = async () => {
    if (lock.locked()) return;
    if (line.textContent.startsWith("⚠")) { await rhHasKey(); return; }   // on, but no key: the box, not a switch
    if (!isOn() && !(await rhHasKey())) return;
    localStorage.setItem(store, isOn() ? "0" : "1");
    paint();
    window.dispatchEvent(new Event("tj-rh-changed"));
  };
  paint();
  return { line: box, isOn, paint };
}

export function createRhImage(nodeKey, { previewBox, genBtn, stopBtn, popup }) {
  const { line, isOn, paint } = rhSwitch(nodeKey, popup);
  let job = null;
  queueMicrotask(() => genBtn.parentElement?.before(line));   // after the node has placed its buttons
  // capture: while the job is on RunningHub, the node's own Stop (which interrupts the local GPU) must not run
  stopBtn?.addEventListener("click", (e) => { if (job) { job.cancel(); e.stopImmediatePropagation(); } }, true);
  // the "this job runs locally" note ends with the job
  new MutationObserver(() => { if (!genBtn.disabled) { paint(); line.title = ""; } }).observe(genBtn, { attributes: true, attributeFilter: ["disabled"] });

  const banner = document.createElement("div");
  banner.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;" +
    "padding:16px;background:rgba(0,0,0,0.82);color:#fff;font-size:26px;font-weight:700;z-index:20;white-space:pre-line;";

  /** Same result shape as the node's queuePrompt(): { output: { images } }. */
  async function run(graph) {
    const g = JSON.parse(JSON.stringify(graph));
    // "preview only" output has no file prefix, so it is saved to its own folder to be able to fetch it
    const saves = Object.values(g).some((n) => n.class_type === "SaveImage");
    for (const n of Object.values(g))
      if (!saves && n.class_type === "PreviewImage") { n.class_type = "SaveImage"; n.inputs.filename_prefix = "runninghub_preview/RH"; }
    job = { cancelled: false, taskId: null, cancel: null };
    const mine = job;
    mine.cancel = () => { mine.cancelled = true; mine.send?.(); };
    try {
      const { byNode } = await rhRunNamed(g, previewBox, { job: mine, onStatus: (text) => {
        banner.textContent = text.replace(" · ", "\n");
        if (banner.parentNode !== previewBox) previewBox.appendChild(banner);
      } });
      return { output: { images: Object.values(byNode).flatMap((o) => o.images || []) } };
    } finally { banner.remove(); if (job === mine) job = null; }
  }
  /** RunningHub switch is on AND it can run this graph; otherwise this one job runs locally and says so. */
  async function use(graph) {
    if (!isOn()) return false;
    const why = await rhLocalReason(graph);
    line.textContent = why ? "🖥 이번 생성은 로컬 GPU (RunningHub 불가 항목 포함) ⇄" : rhLabel() + " ⇄";
    line.title = why;
    return !why;
  }
  return { isOn, use, run };
}
