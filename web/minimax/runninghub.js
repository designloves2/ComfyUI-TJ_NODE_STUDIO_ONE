// Run a clip on RunningHub instead of the local GPU (test feature). Server side: runninghub_backend.py
import { api } from "../../../scripts/api.js";
import { el, C } from "./core_minimax.js";

const base = "/tj_studio_one/runninghub/";
export const RH_NA = "RunningHub에서는 사용할 수 없습니다";
// node classes only this PC can run: selectable on RunningHub when installed here, and that job runs locally
export const RH_LOCAL = /^(TJ_H3_|TJLatentUpscaleTiledMP|TJ_SkinRetouch|ReCaVSR|MiniMaxH3RefMod)/;
const call = async (path, body) => {
  const r = await api.fetchApi(base + path, body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  return r.json();
};
export const rhConfig = () => call("config").catch(() => ({ enabled: false }));
export const rhSetEnabled = async (enabled) => {
  const c = await call("config", { enabled });
  window.dispatchEvent(new Event("tj-rh-changed"));
  return c;
};

/** "" = RunningHub can run this graph; otherwise the reason, and the caller runs it on the local GPU. */
export const rhLocalReason = (graph) => call("check", { graph }).then((r) => r.local || "").catch(() => "");

const running = new Set();   // task ids of this page, for Stop
let cancelled = false;
export const rhReset = () => { cancelled = false; };
export async function rhCancel() {
  cancelled = true;
  for (const taskId of running) await call("cancel", { taskId }).catch(() => {});
}

/** Same result shape as queuePrompt(): { byNode }. */
export async function rhRun(graph, { onStatus, job: own } = {}) {
  // own = { cancelled }: a caller with its own Stop (image nodes), independent of the H3 video queue
  const stopped = () => (own ? own.cancelled : cancelled);
  const t0 = Date.now();
  const clock = () => { const s = Math.round((Date.now() - t0) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  onStatus?.("RunningHub · 업로드 중…");
  let job = await call("submit", { graph });
  while (!job.ok && String(job.error).includes("TASK_QUEUE_MAXED")) {   // the account's concurrent-task limit: wait for a slot
    if (stopped()) throw new Error("cancelled");
    onStatus?.(`RunningHub · 자리 기다리는 중 ${clock()}`);
    await new Promise((res) => setTimeout(res, 10000));
    job = await call("submit", { graph });
  }
  if (!job.ok) throw new Error(job.error || "RunningHub submit failed");
  if (!own) running.add(job.taskId);
  if (stopped()) await call("cancel", { taskId: job.taskId }).catch(() => {});
  try {
    let errors = 0;
    while (true) {
      if (stopped()) { await call("cancel", { taskId: job.taskId }).catch(() => {}); throw new Error("cancelled"); }
      const r = await call("poll", { taskId: job.taskId, ids: job.ids, prefixes: job.prefixes })
        .catch((e) => ({ ok: false, error: e.message }));
      if (!r.ok) { if (++errors > 5) throw new Error(r.error || "RunningHub poll failed"); }
      else if (r.state === "FAILED") throw new Error(`RunningHub: ${r.error || "task failed"}`);
      else if (r.state === "SUCCESS") {
        if (!Object.keys(r.byNode || {}).length) throw new Error("RunningHub finished but returned no files");
        console.info("[MMH3] RunningHub cost:", r.cost);
        onStatus?.(`RunningHub · 완료 ${clock()}${r.cost?.consumeCoins ? ` · ${r.cost.consumeCoins} coins` : ""}`);
        return { byNode: r.byNode };
      } else errors = 0;
      onStatus?.(`RunningHub · ${r.state === "RUNNING" ? "생성 중입니다" : "대기 중입니다"} ${clock()}`);
      await new Promise((res) => setTimeout(res, 5000));
    }
  } finally { running.delete(job.taskId); }
}

/** Settings block. The key is write-only: the server only says whether one is stored. The values are shared by every
 *  node; `shared` leaves out the H3-only switches (the other nodes have their own toggle above Generate). */
export function rhSettingsRow({ shared = false } = {}) {
  const box = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px", padding: "10px",
    border: `1px solid ${C.border}`, borderRadius: "6px", fontSize: "11px", color: C.text } });
  const input = (type, placeholder) => el("input", { type, placeholder, autocomplete: "off", style: {
    background: C.bg2, color: C.text, border: `1px solid ${C.border}`, borderRadius: "4px", padding: "6px", fontSize: "11px" } });
  const on = el("input", { type: "checkbox" });
  const stitch = el("input", { type: "checkbox" });
  const key = input("password", "API Key");
  const wf = input("text", "Workflow ID (RunningHub 워크플로 주소 끝의 숫자)");
  const type = el("select", { style: { background: C.bg2, color: C.text, border: `1px solid ${C.border}`, borderRadius: "4px", padding: "6px", fontSize: "11px" } },
    [["", "Standard (24GB)"], ["plus", "Plus (48GB)"]].map(([value, text]) => el("option", { value, text })));
  const note = el("div", { style: { opacity: "0.8" } });
  const show = (c) => {
    on.checked = !!c.enabled; stitch.checked = c.autoStitch !== false;wf.value = c.workflowId || ""; type.value = c.instanceType || "";
    key.value = ""; key.placeholder = c.hasKey ? "API Key 저장됨 (바꿀 때만 입력)" : "API Key";
    note.textContent = c.enabled ? "H3 영상 Generate가 RunningHub에서 실행됩니다 (포인트 차감, 미리보기 없음)." : "꺼짐: 이 PC에서 생성합니다.";
  };
  const save = async (patch) => { show(await call("config", patch)); window.dispatchEvent(new Event("tj-rh-changed")); };
  stitch.addEventListener("change", () => save({ autoStitch: stitch.checked }));
  on.addEventListener("change", () => save({ enabled: on.checked }));
  key.addEventListener("change", () => save({ apiKey: key.value }));
  wf.addEventListener("change", () => save({ workflowId: wf.value }));
  type.addEventListener("change", () => save({ instanceType: type.value }));
  if (shared) {
    box.append(el("div", { text: "RunningHub 설정 (모든 노드 공통)", style: { fontWeight: "700" } }), key, wf, type,
      el("div", { text: "로컬 ⇄ RunningHub 전환은 생성 버튼 위 줄을 누르세요.", style: { opacity: "0.8" } }));
  } else box.append(
    el("label", { style: { display: "flex", gap: "6px", alignItems: "center", fontWeight: "700" } }, [on, el("span", { text: "RunningHub API 사용 (테스트)" })]),
    key, wf, type,
    el("label", { style: { display: "flex", gap: "6px", alignItems: "center" } }, [stitch, el("span", { text: "여러 클립은 끝나면 프롬프트 순서대로 자동 스티치" })]),
    note);
  rhConfig().then(show);
  return box;
}
