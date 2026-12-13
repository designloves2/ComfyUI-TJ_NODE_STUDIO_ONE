// gen_queue.js — the Next Gen queue on disk, so a queue cut off by a reload, crash or server restart carries on by itself.
// The file lives in ComfyUI's user data (user/<user>/<name>): { current: <item running now> | null, items: [<waiting>] }.
import { api } from "../../../scripts/api.js";

export const QUEUE_MAX_TRIES = 3;          // an item that was cut off this many times is dropped (it may be what crashes the server)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function queueStore(name) {
  let chain = Promise.resolve();
  return {
    /** Everything not finished yet, in run order (the interrupted item first). */
    async load() {
      try {
        const r = await api.getUserData(name);
        if (!r.ok) return [];
        const d = await r.json();
        const list = [d.current, ...(d.items || [])].filter((x) => x && (x._qTries || 0) < QUEUE_MAX_TRIES);
        list.hadCurrent = !!d.current && list[0] === d.current;
        list.paused = !!d.paused;               // the user stopped it: wait for ▶ 이어서 하기
        return list;
      } catch { return []; }
    },
    save(current, items, paused) {
      const body = JSON.stringify({ current: current || null, items, paused: !!paused });
      chain = chain.then(() => api.storeUserData(name, body, { overwrite: true, stringify: false, throwOnError: false })).catch(() => {});
      return chain;
    },
  };
}

export async function serverAlive() {
  try { return (await api.fetchApi("/queue")).ok; } catch { return false; }
}

/** Resolves when the server answers and nothing is running or waiting on it. */
export async function waitIdle() {
  for (;;) {
    try {
      const d = await (await api.fetchApi("/queue")).json();
      if (!d.queue_running.length && !d.queue_pending.length) return;
    } catch {}
    await sleep(3000);
  }
}

/** A restarted server forgets the running prompt and the node waits for it forever: end that wait. */
export function watchRestart(isRunning, onLost) {
  api.addEventListener("reconnected", async () => {
    if (!isRunning()) return;
    await waitIdle();
    await sleep(5000);
    if (!isRunning()) return;
    onLost();
    api.dispatchEvent(new CustomEvent("execution_cancelled", { detail: {} }));
  });
}

/** The same hover lift as the Generate button. */
export function hoverLift(b) {
  b.style.transition = "filter 0.1s";
  b.addEventListener("mouseenter", () => { b.style.filter = "brightness(1.15)"; });
  b.addEventListener("mouseleave", () => { b.style.filter = "none"; });
  return b;
}

/** "▶ 이어서 진행" at the end of a paused queue's status line. */
export function resumeChip(onClick) {
  const b = document.createElement("span");
  b.textContent = "▶ 이어서 진행";
  b.style.cssText = "display:inline-block;margin-left:8px;padding:1px 8px;border-radius:5px;background:#7612DA;color:#fff;font-weight:700;cursor:pointer;";
  b.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
  return hoverLift(b);
}
