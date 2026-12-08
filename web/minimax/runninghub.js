// Run a clip on RunningHub instead of the local GPU (test feature). Server side: runninghub_backend.py
import { api } from "../../../scripts/api.js";
import { el, C } from "./core_minimax.js";

const base = "/tj_studio_one/runninghub/";
export const RH_NA = "RunningHub에서는 사용할 수 없습니다";
// node classes only this PC can run: selectable on RunningHub when installed here, and that job runs locally
export const RH_LOCAL = /^(TJ_H3_|TJLatentUpscaleTiledMP|TJ_SkinRetouch|ReCaVSR|MiniMaxH3RefMod|ApplyMiniMaxH3FirstBlockCache|H3SparseAttention)/;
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

/** H3's own GPU pick: "" = 24GB (default), "plus" = 48GB. No other node can ask for 48GB. */
export const rhGpu = () => localStorage.getItem("tj_rh_h3_gpu") || "";
export const rhSetGpu = (v) => localStorage.setItem("tj_rh_h3_gpu", v);

// ── tasks that may still be running (and charging): Stop, page reload, lost connection ───────────────────────
const PENDING = "tj_rh_pending";   // taskId -> { ids, prefixes, at, beat }; beat 0 or old = no page is watching it
const pending = () => { try { return JSON.parse(localStorage.getItem(PENDING) || "{}"); } catch { return {}; } };
const keep = (taskId, patch) => {
  const all = pending();
  if (patch === null) delete all[taskId];
  else if (patch.ids || all[taskId]) all[taskId] = { ...all[taskId], ...patch };
  localStorage.setItem(PENDING, JSON.stringify(all));
};
const mine = new Set();   // watched by this page
window.addEventListener("pagehide", () => mine.forEach((id) => keep(id, { beat: 0 })));

const corner = () => {
  let box = document.getElementById("tj-rh-corner");
  if (!box) {
    box = el("div", { id: "tj-rh-corner", style: { position: "fixed", right: "12px", bottom: "12px", zIndex: "99999",
      display: "flex", flexDirection: "column", gap: "6px", maxWidth: "380px", fontSize: "12px" } });
    document.body.appendChild(box);
  }
  return box;
};
const card = (text, buttons) => {
  const node = el("div", { style: { background: "#2a1c05", color: "#fff", border: "1px solid #c96a00", borderRadius: "8px", padding: "10px" } });
  const label = el("div", { text, style: { marginBottom: "6px", whiteSpace: "pre-line" } });
  const line = el("div", { style: { display: "flex", gap: "6px", justifyContent: "flex-end" } });
  for (const [name, fn] of buttons) {
    const b = el("button", { type: "button", text: name, style: { cursor: "pointer", fontSize: "11px", padding: "4px 10px" } });
    b.addEventListener("click", () => fn(node, label, line));
    line.appendChild(b);
  }
  node.append(label, line);
  corner().appendChild(node);
  return node;
};

const cancelling = new Map();
const refused = new Map();   // taskId -> its warning card, one per task
/** One cancel per task. A refusal is shown on screen and the task stays listed, so it can be cancelled again. */
export function cancelTask(taskId) {
  if (!cancelling.has(taskId)) cancelling.set(taskId, (async () => {
    const r = await call("cancel", { taskId }).catch((e) => ({ ok: false, error: e.message }));
    if (r.ok || /NOT_FOUND/.test(String(r.error))) { keep(taskId, null); return true; }
    mine.delete(taskId);
    keep(taskId, { beat: 0 });
    refused.get(taskId)?.remove();
    refused.set(taskId, card(`RunningHub 취소 실패: ${r.error || "응답 없음"}\n작업이 계속 돌면 과금됩니다. 작업 번호 ${taskId}`, [["닫기", (n) => n.remove()]]));
    cancelling.delete(taskId);
    return false;
  })());
  return cancelling.get(taskId);
}

/** Poll an unwatched task until it ends; the server saves its files into the normal output folders. */
async function collect(taskId, info, label) {
  mine.add(taskId);
  let errors = 0, gone = 0;
  while (mine.has(taskId) && pending()[taskId]) {
    keep(taskId, { beat: Date.now() });
    const r = await call("poll", { taskId, ids: info.ids, prefixes: info.prefixes }).catch((e) => ({ ok: false, error: e.message }));
    if (!r.ok) { if (++errors > 5) { label.textContent = `확인 실패: ${r.error}`; keep(taskId, { beat: 0 }); break; } }
    else if (r.state === "SUCCESS") { label.textContent = "받았습니다. 갤러리에서 확인하세요."; keep(taskId, null); break; }
    else if (r.state === "FAILED") { label.textContent = `실패한 작업입니다: ${r.error || ""}`; keep(taskId, null); break; }
    else if (r.code === 807 && ++gone > 2) { label.textContent = "취소됐거나 만료된 작업입니다."; keep(taskId, null); break; }
    else label.textContent = `기다리는 중… ${r.state || ""}`;
    await new Promise((res) => setTimeout(res, 5000));
  }
  mine.delete(taskId);
}

const offered = new Set();
function offerOrphans() {
  for (const [taskId, info] of Object.entries(pending())) {
    if (offered.has(taskId) || mine.has(taskId) || Date.now() - (info.beat || 0) < 90000) continue;
    offered.add(taskId);
    const done = (node) => setTimeout(() => node.remove(), 4000);
    card(`RunningHub에 남은 작업이 있습니다 (${new Date(info.at).toLocaleTimeString()})\n끝까지 돌면 과금됩니다.`, [
      ["받기", async (node, label, line) => { line.firstChild.disabled = true; await collect(taskId, info, label); done(node); }],
      ["취소", async (node, label) => { mine.delete(taskId); if (await cancelTask(taskId)) { label.textContent = "취소했습니다."; } done(node); }],
    ]);
  }
}
setTimeout(offerOrphans, 4000);
setInterval(offerOrphans, 30000);

const running = new Set();   // task ids of this page, for Stop
let cancelled = false;
let busy = 0;
/** a RunningHub run of the H3 queue is in progress: Stop must not interrupt the local GPU */
export const rhBusy = () => busy > 0;
export const rhReset = () => { cancelled = false; };
export async function rhCancel() {
  cancelled = true;
  await Promise.all([...running].map(cancelTask));
}

/** Same result shape as queuePrompt(): { byNode }. */
export async function rhRun(graph, opts = {}) {
  if (!opts.job) busy++;
  try { return await runTask(graph, opts); }
  finally { if (!opts.job) busy--; }
}

async function runTask(graph, { onStatus, job: own, gpu }) {
  // own = { cancelled }: a caller with its own Stop (image nodes), independent of the H3 video queue
  const stopped = () => (own ? own.cancelled : cancelled);
  const t0 = Date.now();
  const clock = () => { const s = Math.round((Date.now() - t0) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  onStatus?.("RunningHub · 업로드 중…");
  const body = { graph, instanceType: gpu ?? (own ? "" : rhGpu()) };   // image and music callers pass their own job: always 24GB
  let job = await call("submit", body);
  while (!job.ok && String(job.error).includes("TASK_QUEUE_MAXED")) {   // the account's concurrent-task limit: wait for a slot
    if (stopped()) throw new Error("cancelled");
    onStatus?.(`RunningHub · 자리 기다리는 중 ${clock()}`);
    await new Promise((res) => setTimeout(res, 10000));
    job = await call("submit", body);
  }
  if (!job.ok) throw new Error(job.error || "RunningHub submit failed");
  const id = job.taskId;
  keep(id, { ids: job.ids, prefixes: job.prefixes, at: Date.now(), beat: Date.now() });
  mine.add(id);
  if (!own) running.add(id);
  else own.send = () => cancelTask(id);   // its Stop button cancels at once
  if (stopped()) await cancelTask(id);
  try {
    let errors = 0, gone = 0;
    while (true) {
      if (stopped()) { await cancelTask(id); throw new Error("cancelled"); }
      keep(id, { beat: Date.now() });
      const r = await call("poll", { taskId: job.taskId, ids: job.ids, prefixes: job.prefixes })
        .catch((e) => ({ ok: false, error: e.message }));
      if (!r.ok) { if (++errors > 5) { await cancelTask(id); throw new Error(r.error || "RunningHub poll failed"); } }
      else if (r.state === "FAILED") { keep(id, null); throw new Error(`RunningHub: ${r.error || "task failed"}`); }
      else if (r.code === 807 && ++gone > 2) { keep(id, null); throw new Error("RunningHub에서 취소됐거나 만료된 작업입니다"); }
      else if (r.state === "SUCCESS") {
        keep(id, null);
        if (!Object.keys(r.byNode || {}).length) throw new Error("RunningHub finished but returned no files");
        console.info("[MMH3] RunningHub cost:", r.cost);
        onStatus?.(`RunningHub · 완료 ${clock()}${r.cost?.consumeCoins ? ` · ${r.cost.consumeCoins} coins` : ""}`);
        return { byNode: r.byNode };
      } else errors = 0;
      onStatus?.(`RunningHub · ${r.state === "RUNNING" ? "생성 중입니다" : "대기 중입니다"} ${clock()}`);
      await new Promise((res) => setTimeout(res, 5000));
    }
  } finally { running.delete(id); mine.delete(id); }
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
  const note = el("div", { style: { opacity: "0.8" } });
  const show = (c) => {
    on.checked = !!c.enabled; stitch.checked = c.autoStitch !== false;wf.value = c.workflowId || "";
    key.value = ""; key.placeholder = c.hasKey ? "API Key 저장됨 (바꿀 때만 입력)" : "API Key";
    note.textContent = c.enabled ? "H3 영상 Generate가 RunningHub에서 실행됩니다 (포인트 차감, 미리보기 없음)." : "꺼짐: 이 PC에서 생성합니다.";
  };
  const save = async (patch) => { show(await call("config", patch)); window.dispatchEvent(new Event("tj-rh-changed")); };
  stitch.addEventListener("change", () => save({ autoStitch: stitch.checked }));
  on.addEventListener("change", () => save({ enabled: on.checked }));
  key.addEventListener("change", () => save({ apiKey: key.value }));
  wf.addEventListener("change", () => save({ workflowId: wf.value }));
  if (shared) {
    box.append(el("div", { text: "RunningHub 설정 (모든 노드 공통)", style: { fontWeight: "700" } }), key, wf,
      el("div", { text: "로컬 ⇄ RunningHub 전환은 생성 버튼 위 줄을 누르세요.", style: { opacity: "0.8" } }));
  } else box.append(
    el("label", { style: { display: "flex", gap: "6px", alignItems: "center", fontWeight: "700" } }, [on, el("span", { text: "RunningHub API 사용 (테스트)" })]),
    key, wf,
    el("label", { style: { display: "flex", gap: "6px", alignItems: "center" } }, [stitch, el("span", { text: "여러 클립은 끝나면 프롬프트 순서대로 자동 스티치" })]),
    note);
  rhConfig().then(show);
  return box;
}
