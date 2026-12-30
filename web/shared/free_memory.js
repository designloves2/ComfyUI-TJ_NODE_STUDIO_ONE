// free_memory.js — "Free memory": unload every model from VRAM and RAM and drop ComfyUI's cached results.
// ComfyUI's /free needs a JSON body; a bare POST is answered with an error and frees nothing.
import { api } from "../../../scripts/api.js";

export const FREE_TITLE = "Free memory — unload all models from VRAM and RAM and clear ComfyUI's cache";
const json = async (path) => { const r = await api.fetchApi(path); if (!r.ok) throw new Error("ComfyUI does not answer"); return r.json(); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const gb = (n) => (n / 1024 ** 3).toFixed(1);

async function used() {
  const s = await json("/system_stats"), d = s.devices?.[0];
  return { vram: d ? d.vram_total - d.vram_free : 0, ram: s.system.ram_total - s.system.ram_free };
}

let note = null, noteTimer = 0;
export function say(text, ms = 0) {
  if (!note) {
    note = document.createElement("div");
    note.style.cssText = "position:fixed;left:50%;bottom:70px;transform:translateX(-50%);z-index:100002;padding:10px 18px;border-radius:9px;background:#1b1b1f;color:#fff;border:1px solid #555;font:13px 'Segoe UI',sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.5);pointer-events:none;";
  }
  clearTimeout(noteTimer);
  note.textContent = text;
  document.body.append(note);
  if (ms) noteTimer = setTimeout(() => note.remove(), ms);
}

let busy = false;
/** Click handler of every Free memory button. */
export async function freeAllMemory() {
  if (busy) return;
  busy = true;
  try {
    say("Freeing memory…");
    const [before, q] = await Promise.all([used(), json("/queue")]);
    const r = await api.fetchApi("/free", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unload_models: true, free_memory: true }),
    });
    if (!r.ok) throw new Error(`ComfyUI answered ${r.status}`);
    // ComfyUI only unloads between jobs
    if (q.queue_running.length) { say("A job is running. The memory is freed when it ends.", 6000); return; }
    let now = before;
    for (let i = 0, same = 0; i < 20 && same < 2; i++) {      // large models take a few seconds to leave the RAM
      await wait(1000);
      const next = await used();
      same = i > 1 && Math.abs(next.vram - now.vram) + Math.abs(next.ram - now.ram) < 2e8 ? same + 1 : 0;
      now = next;
    }
    say(`Memory freed.  VRAM ${gb(before.vram)} → ${gb(now.vram)} GB   ·   RAM ${gb(before.ram)} → ${gb(now.ram)} GB in use`, 8000);
  } catch (e) {
    say(`Could not free the memory: ${e?.message || e}`, 8000);
  } finally { busy = false; }
}
