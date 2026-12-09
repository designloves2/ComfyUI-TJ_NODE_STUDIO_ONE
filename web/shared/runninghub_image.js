// Image nodes: run Generate on RunningHub instead of the local GPU. On/off is kept per node;
// the API key and workflow ID are the shared ones (entered in any node's settings).
import { rhConfig, rhRun, rhLocalReason, rhCoins, rhLabel } from "../minimax/runninghub.js";
import { KNOWN_NAMES } from "./rh_models.js";

// Local file name -> the name the same model has on RunningHub, typed by the user when a run is refused.
const ALIAS = "tj_rh_model_names";
const aliases = () => { try { return { ...KNOWN_NAMES, ...JSON.parse(localStorage.getItem(ALIAS) || "{}") }; } catch { return { ...KNOWN_NAMES }; } };
const baseName = (v) => v.replaceAll("\\", "/").split("/").pop();

function askName(previewBox, missing, job) {
  return new Promise((resolve) => {
    const box = document.createElement("div");
    box.style.cssText = "position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;gap:8px;align-items:center;" +
      "justify-content:center;padding:20px;background:rgba(0,0,0,0.92);color:#fff;font-size:13px;text-align:center;white-space:pre-line;";
    const text = document.createElement("div");
    text.textContent = ["RunningHub에 이 파일이 없습니다:", missing, "",
      "RunningHub에 있는 같은 모델의 파일 이름을 적어 주세요 (기억해 둡니다)."].join("\n");
    const input = document.createElement("input");
    input.style.cssText = "width:90%;padding:6px;background:#222;color:#fff;border:1px solid #666;border-radius:4px;";
    input.addEventListener("keydown", (e) => e.stopPropagation());
    const row = document.createElement("div");
    row.style.cssText = "display:flex;gap:8px;";
    const done = (v) => { clearInterval(stopped); box.remove(); resolve(v); };
    const stopped = setInterval(() => { if (job?.cancelled) done(""); }, 300);   // the node's Stop closes the question too
    for (const [label, fn] of [["저장하고 다시 실행", () => done(input.value.trim())], ["취소", () => done("")]]) {
      const b = document.createElement("button");
      b.textContent = label;
      b.style.cssText = "padding:6px 14px;cursor:pointer;";
      b.onclick = fn;
      row.appendChild(b);
    }
    box.append(text, input, row);
    previewBox.appendChild(box);
  });
}

/** rhRun with the user's file names; asks for a name when RunningHub does not have a file. `box` shows the question. */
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
    const name = await askName(box, missing, opts?.job);
    if (!name) throw new Error("cancelled");
    localStorage.setItem(ALIAS, JSON.stringify({ ...aliases(), [baseName(missing)]: name }));
    return rhRunNamed(graph, box, opts);
  }
}

/** The "backend: local / RunningHub" line, on/off kept per node. */
export function rhSwitch(nodeKey, popup) {
  const store = "tj_rh_" + nodeKey;
  const isOn = () => localStorage.getItem(store) === "1";
  const line = document.createElement("div");
  line.style.cssText = "cursor:pointer;font-size:11px;text-align:center;padding:2px;user-select:none;";
  const coins = () => { if (line.textContent.startsWith("☁")) line.textContent = rhLabel() + " ⇄"; };
  window.addEventListener("tj-rh-coins", coins);
  const paint = () => {
    if (isOn()) rhCoins().then(coins);
    line.textContent = isOn() ? rhLabel() + " ⇄" : "🖥 백엔드: 로컬 GPU ⇄";
    line.style.color = isOn() ? "#ffb347" : "#9aa0a6";
  };
  line.onclick = async () => {
    if (!isOn()) {
      const c = await rhConfig();
      if (!c.hasKey || !c.workflowId) { popup("RunningHub API Key와 Workflow ID를 먼저 입력하세요 (⚙ 설정의 RunningHub 칸)."); return; }
    }
    localStorage.setItem(store, isOn() ? "0" : "1");
    paint();
    window.dispatchEvent(new Event("tj-rh-changed"));
  };
  paint();
  return { line, isOn, paint };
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
