// comfy_run.js — sending a graph to ComfyUI, stopping it and noticing that it is gone. Shared by every ONE STUDIO node.
// The ComfyUI server is shared with other apps, so Stop only ever touches our own prompt: a bare /interrupt ends
// whatever is running, whoever queued it.
import { api } from "../../../scripts/api.js";
import { translationsFirst } from "./bilingual.js";

export const LOST_MESSAGE = "ComfyUI restarted or dropped this job, so it will not finish. Press Generate again.";
const post = (url, body) => api.fetchApi(url, { method: "POST", headers: { "Content-Type": "application/json", "X-TJ-Node": "1" }, body: JSON.stringify(body) });
const historyOf = async (id) => (await (await api.fetchApi(`/history/${id}`)).json())[id] || null;
async function isQueued(id) {
  const r = await api.fetchApi("/queue");
  if (!r.ok) throw new Error("no answer");
  const q = await r.json();
  return [...q.queue_running, ...q.queue_pending].some((it) => it[1] === id);
}

/** Stop one prompt: taken out of the queue while it waits, interrupted while it runs. */
export async function stopPrompt(id) {
  if (!id) return;
  try { await post("/queue", { delete: [id] }); await post("/interrupt", { prompt_id: id }); } catch {}
}

/** True when the server answers and knows nothing about this prompt: not waiting, not running, not finished. */
export async function promptGone(id) {
  try { return !(await isQueued(id)) && !(await historyOf(id)); } catch { return false; }   // no answer yet: keep waiting
}

/** The error of a failed history entry: "cancelled" after a Stop, else ComfyUI's own message. */
export function historyError(entry) {
  const m = entry?.status?.messages || [];
  if (m.some((x) => x?.[0] === "execution_interrupted")) return new Error("cancelled");
  return new Error(m.find((x) => x?.[0] === "execution_error")?.[1]?.exception_message || "generation failed");
}

/** The error for a prompt that is gone; the Next Gen queue hears about it first and runs the entry again. */
export function lostError() {
  api.dispatchEvent(new CustomEvent("tj-run-lost"));
  return new Error(LOST_MESSAGE);
}

/** Waits for a prompt this page has queued → its history entry. Throws "cancelled", ComfyUI's error, or that it is gone. */
export async function waitPrompt(id, { cancelled, pollMs = 2000 } = {}) {
  for (let n = 1; ; n++) {
    await new Promise((r) => setTimeout(r, pollMs));
    if (cancelled?.()) throw new Error("cancelled");
    let e = null;
    try { e = await historyOf(id); } catch { continue; }      // no answer: ask again
    if (e?.status?.status_str === "error") throw historyError(e);
    if (e?.status?.completed || e?.status?.status_str === "success") return e;
    if (!e && n % 5 === 0 && await promptGone(id)) throw cancelled?.() ? new Error("cancelled") : lostError();
  }
}

/** The prompts one module has in flight, so that its Stop reaches exactly those. */
export function createTracker() {
  const runs = new Set();
  return {
    /** → { id, stopped, end() }. Set `id` once ComfyUI has answered, then call `queued()`. */
    start(onStopped) {
      const run = {
        id: null, stopped: false,
        async stop() {
          run.stopped = true;
          if (!run.id) return;                      // still being sent: queued() finishes the job
          await stopPrompt(run.id);
          // one that was only waiting leaves no event behind
          try { if (!(await isQueued(run.id)) && !(await historyOf(run.id))) onStopped?.(); } catch {}
        },
        async queued(id) { run.id = id; if (run.stopped) await run.stop(); },
        end() { runs.delete(run); },
      };
      runs.add(run);
      return run;
    },
    async interrupt() { await Promise.all([...runs].map((r) => r.stop())); },
  };
}

/** { queuePrompt, interrupt } for an image node. queuePrompt resolves with { prompt_id, output: { images: [...] } }. */
export function createRunner({ outputNode: defaultNode = null } = {}) {
  const tracker = createTracker();
  function queuePrompt(promptGraph, { onProgress, outputKey = "images", outputNode = defaultNode } = {}) {
    return new Promise(async (resolve, reject) => {
      let settled = false, timer = null, ticks = 0;
      const finish = (fn, arg) => {
        if (settled) return;
        settled = true; clearInterval(timer); run.end();
        for (const [name, fnc] of events) api.removeEventListener(name, fnc);
        fn(arg);
      };
      const run = tracker.start(() => finish(reject, new Error("cancelled")));
      const mine = (ev) => !ev.detail?.prompt_id || ev.detail.prompt_id === run.id;
      const wanted = (node, out) => out?.[outputKey]?.length && (outputNode == null || node == null || String(node) === outputNode);
      const events = [
        ["progress", (ev) => { const { value, max } = ev.detail || {}; if (max && mine(ev)) onProgress?.(Math.round((value / max) * 100)); }],
        ["executed", (ev) => { if (mine(ev) && wanted(ev.detail?.node, ev.detail?.output)) finish(resolve, ev.detail); }],
        ["execution_error", (ev) => { if (mine(ev)) finish(reject, new Error(ev.detail?.exception_message || "generation failed")); }],
        ["execution_interrupted", (ev) => { if (mine(ev)) finish(reject, new Error("cancelled")); }],
      ];
      for (const [name, fnc] of events) api.addEventListener(name, fnc);
      try {
        await translationsFirst(() => run.stopped);
        if (run.stopped) throw new Error("cancelled");
        const data = await (await post("/prompt", { prompt: promptGraph, client_id: api.clientId })).json();
        if (data.error) throw new Error(data.error.message || "queue failed");
        await run.queued(data.prompt_id);
      } catch (e) { finish(reject, e); return; }
      if (settled) return;
      // The websocket events can be missed (reload, reconnect, restart); the history and the queue say the same thing.
      timer = setInterval(async () => {
        try {
          const e = await historyOf(run.id);
          if (settled) return;
          if (e) {
            if (e.status?.status_str === "error") return finish(reject, historyError(e));
            const found = Object.entries(e.outputs || {}).filter(([node, out]) => wanted(node, out)).map(([, out]) => out);
            const out = found.find((o) => o[outputKey][0]?.type === "output") || found[0] || {};
            finish(resolve, { prompt_id: run.id, output: out });
          } else if (++ticks % 4 === 0 && await promptGone(run.id) && !settled) {
            finish(reject, run.stopped ? new Error("cancelled") : lostError());
          }
        } catch { /* no answer: try again on the next tick */ }
      }, 2500);
    });
  }
  return { queuePrompt, interrupt: tracker.interrupt };
}
