// Run a clip on RunningHub instead of the local GPU (test feature). Server side: runninghub_backend.py
import { api } from "../../../scripts/api.js";
import { el, C } from "./core_minimax.js";

const base = "/tj_studio_one/runninghub/";
export const RH_NA = "RunningHub에서는 사용할 수 없습니다";
// node classes only this PC can run: selectable on RunningHub when installed here, and that job runs locally
export const RH_LOCAL = /^(TJ_H3_|TJLatentUpscaleTiledMP|TJ_SkinRetouch|TJ_MotionSmooth|TJ_FilmGrain|ReCaVSR|TaoMate|CodecOPSD|Krea2EfficientEdit|MiniMaxH3RefMod|ApplyMiniMaxH3FirstBlockCache|H3SparseAttention)/;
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
// ── money notices: low or empty balance -> recharge page; no membership -> subscribe page ────────────────────────
const LOW_POINTS = 1000;
const RECHARGE_URL = "https://www.runninghub.ai/ko/vip-rights/9";
const SUBSCRIBE_URL = "https://www.runninghub.ai/ko/vip-rights/2?defaultPlan=year_top&trackSource=nav_pricing";
const PAGES = {
  low: ["RunningHub 포인트가 부족합니다", "포인트 충전하기", RECHARGE_URL],
  sub: ["RunningHub 구독이 필요합니다", "구독 페이지 열기", SUBSCRIBE_URL],
};
let notice = null;
const warned = new Set();   // each automatic warning once per page; a failed job always shows it
function payNotice(kind, text) {
  const [title, action, url] = PAGES[kind];
  notice?.remove();
  const btn = (label, bg, onclick) => el("button", { type: "button", text: label, onclick, style: {
    padding: "9px 16px", borderRadius: "8px", border: "none", cursor: "pointer", fontWeight: "700", fontSize: "13px", background: bg, color: "#fff" } });
  notice = el("div", { style: { position: "fixed", inset: "0", zIndex: "100000", background: "rgba(0,0,0,0.6)", display: "flex",
    alignItems: "center", justifyContent: "center" } }, [
    el("div", { style: { background: "#1e1f22", color: "#fff", border: "1px solid #c96a00", borderRadius: "12px", padding: "22px",
      width: "min(380px, 90vw)", display: "flex", flexDirection: "column", gap: "12px", textAlign: "center" } }, [
      el("div", { text: "⚠ " + title, style: { fontSize: "16px", fontWeight: "700" } }),
      el("div", { text, style: { fontSize: "13px", lineHeight: "1.6", whiteSpace: "pre-line" } }),
      el("div", { style: { display: "flex", gap: "8px", justifyContent: "center" } }, [
        btn(action, "#c96a00", () => { window.open(url, "_blank", "noopener"); notice.remove(); }),
        btn("Close", "#444", () => notice.remove())]),
    ])]);
  document.body.appendChild(notice);
}
const NEED_SUB = /\b(801|436)\b|APIKEY_UNSUPPORTED_FREE_USER|TASK_USER_EXCLAPI_REQUIRED/;
const NO_MONEY = /\b416\b|NOT_ENOUGH_WALLET/;
const SUB_TEXT = "API 사용은 유료 구독 계정에서만 됩니다.\n구독한 뒤 다시 생성하세요.";
/** a failed job: show the matching page and say it in words; other errors pass through */
function payError(error) {
  if (NEED_SUB.test(error)) { payNotice("sub", SUB_TEXT); return "RunningHub 구독이 필요합니다"; }
  if (NO_MONEY.test(error)) { payNotice("low", "잔액이 모자라 작업이 접수되지 않았습니다.\n충전한 뒤 다시 생성하세요."); return "RunningHub 포인트가 부족합니다"; }
  return error;
}
function checkAccount(r) {
  if (!r.ok) {
    if (NEED_SUB.test(r.error || "") && !warned.has("sub")) { warned.add("sub"); payNotice("sub", SUB_TEXT); }
    return lastCoins;
  }
  lastCoins = r.coins;
  lastType = r.type || "";
  if (r.coins != null && Number(r.coins) < LOW_POINTS && !warned.has("low")) {
    warned.add("low");
    payNotice("low", `남은 포인트가 ${r.coins}P입니다 (${LOW_POINTS}P 미만).`);
  }
  return lastCoins;
}

// remaining points: asked at most every 20 seconds, and again while a task runs and right after it ("tj-rh-coins")
let coinsAt = 0, coins = null, lastCoins = null, lastType = "";
export const rhCoins = () => {
  if (Date.now() - coinsAt > 20000) {
    coinsAt = Date.now(); rhCheckKey();
    coins = call("account").then(checkAccount).catch(() => lastCoins);
  }
  return coins;
};

// ── no API key / workflow ID: say so on the backend line and open a box with the two fields (same as the web app) ──
let missing = "", keyBox = null;
async function rhCheckKey() {
  const c = await call("config").catch(() => null);
  if (!c || c.hasKey === undefined) return;   // settings could not be read: not the same as "no key"
  const now = [!c.hasKey && "API 키", !c.workflowId && "Workflow ID"].filter(Boolean).join("와 ");
  if (now === missing) return;
  const first = !missing;
  missing = now;
  window.dispatchEvent(new Event("tj-rh-coins"));
  if (now && first) rhOpenKeyBox();
}
export function rhOpenKeyBox() {
  if (keyBox?.isConnected) return;
  const close = el("button", { type: "button", text: "Close", style: { cursor: "pointer", alignSelf: "flex-end",
    borderRadius: "6px", padding: "7px 14px", fontSize: "12px", background: "#7612DA", color: "#fff", border: "none" } });
  const title = el("div", { style: { fontWeight: "700", fontSize: "14px" } });
  keyBox = el("div", { style: { position: "fixed", inset: "0", zIndex: "100100", background: "rgba(0,0,0,0.6)", display: "flex",
    alignItems: "center", justifyContent: "center", padding: "16px" } }, [
    el("div", { style: { background: "#1a1a1a", border: "1px solid #ffb347", borderRadius: "10px", padding: "18px",
      width: "min(380px, 100%)", display: "flex", flexDirection: "column", gap: "12px", color: "#ddd", fontSize: "12px" } }, [
      title,
      el("div", { text: "입력하기 전에는 RunningHub로 생성할 수 없습니다. 아래에 입력하고 닫기를 누르세요." }),
      rhSettingsRow({ shared: true }), close])]);
  const name = () => { title.textContent = `⚠ RunningHub ${missing || "API 키와 Workflow ID"}가 입력되지 않았습니다`; };
  name();
  // keys typed here must not reach the canvas shortcuts
  keyBox.addEventListener("keydown", (e) => e.stopPropagation());
  // the field saves itself on blur, so look again a moment later
  close.addEventListener("click", () => setTimeout(() => { keyBox.remove(); window.dispatchEvent(new Event("tj-rh-changed")); }, 600));
  document.body.appendChild(keyBox);
}
/** true = both are entered; otherwise the box opens */
export async function rhHasKey() {
  const c = await call("config").catch(() => null);
  if (c?.hasKey && c.workflowId) return true;
  await rhCheckKey();
  rhOpenKeyBox();
  return false;
}
window.addEventListener("tj-rh-changed", () => { if (missing) rhCheckKey(); });

export const rhLabel = () => missing ? `⚠ RunningHub ${missing} 미입력 — 눌러서 입력` : "☁ 백엔드: RunningHub" + (lastType ? ` · 계정 ${lastType}` : "")
  + (lastCoins == null ? " (포인트 차감)" : ` · 남은 ${lastCoins}P${Number(lastCoins) < LOW_POINTS ? " ⚠ 충전 필요" : ""}`);
const freshCoins = () => { coinsAt = 0; rhCoins().then(() => window.dispatchEvent(new Event("tj-rh-coins"))); };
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
    refused.set(taskId, card(`RunningHub 취소 실패: ${r.error || "응답 없음"}\n작업이 계속 돌면 과금됩니다. 작업 번호 ${taskId}`, [["Close", (n) => n.remove()]]));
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
  if (!job.ok) throw new Error(payError(job.error || "RunningHub submit failed"));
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
      freshCoins();
      const r = await call("poll", { taskId: job.taskId, ids: job.ids, prefixes: job.prefixes })
        .catch((e) => ({ ok: false, error: e.message }));
      if (!r.ok) { if (++errors > 5) { await cancelTask(id); throw new Error(r.error || "RunningHub poll failed"); } }
      else if (r.state === "FAILED") { keep(id, null); throw new Error(`RunningHub: ${payError(r.error || "task failed")}`); }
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
  } finally {
    running.delete(id); mine.delete(id);
    freshCoins(); setTimeout(freshCoins, 8000);   // the charge can land a few seconds after the result
  }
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
  const link = (label, url) => el("a", { href: url, target: "_blank", rel: "noopener", text: label, style: { color: "#ffb347" } });
  box.append(el("div", { style: { display: "flex", gap: "12px" } }, [link("포인트 충전", RECHARGE_URL), link("구독", SUBSCRIBE_URL)]));
  rhConfig().then(show);
  return box;
}
