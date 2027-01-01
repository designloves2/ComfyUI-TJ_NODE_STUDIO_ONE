// basalt_setting.js - "Basalt" row of the LLM settings: before a generation or a local GGUF / native LLM of these nodes the Basalt server on this PC leaves the GPU,
// afterwards it loads its model again. The server does the work (basalt_gate.py); one setting for every node. Off by default.
import { api } from "../../../scripts/api.js";
import { say } from "./free_memory.js";

const ROUTE = "/tj_shared/basalt";
let cfg = null;
const subs = new Set();
const put = (c) => { cfg = { ...cfg, ...c }; for (const f of [...subs]) f(); };

api.addEventListener("tj_basalt", (e) => {
  const d = e.detail || {};
  if (d.state === "config") put(d.config);
  else if (d.state === "waiting") say("Basalt is finishing its answer. Your job starts right after it.", 95000);
  else if (d.state === "done") say("", 1);
});

/** Is `base` (a Connect Custom address) the Basalt server that the switch covers? */
export function onBasalt(base) {
  if (!cfg?.enabled) return false;
  const place = (u) => { try { const x = new URL(String(u || "").trim()); return ["127.0.0.1", "localhost", "[::1]"].includes(x.hostname) ? x.port || "80" : ""; } catch { return ""; } };
  return !!place(base) && place(base) === place(cfg.url);
}

async function load() {
  const r = await api.fetchApi(ROUTE, { cache: "no-store" });
  if (!r.ok) throw new Error("restart ComfyUI to use this setting");
  put(await r.json());
}
async function save(patch) {
  const r = await api.fetchApi(ROUTE, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
  const d = await r.json().catch(() => ({}));
  if (!d.ok) throw new Error(d.error || `HTTP ${r.status}`);
  put(d.config);
}

load().catch(() => { /* server busy: read again when a settings panel opens */ });

const FIELD = "width:100%;box-sizing:border-box;padding:6px;font-size:12px;border-radius:6px;border:1px solid #444;background:#1a1a1a;color:#ddd;font-family:inherit";
const TIP = "Before a generation or a local LLM call of these nodes Basalt unloads its model; an answer it is writing is finished first. "
  + "One minute after the last job it loads the model again. Other programs can still use Basalt meanwhile: their request loads the model at once, which then shares the VRAM with your job. "
  + "Connect Custom with this address uses the same key file, so no key has to be typed there.";

/** "Basalt" label + switch, with the address and the API key file while it is on. Not shown on a PC where no Basalt answers, unless it was switched on. */
export function basaltRow() {
  const row = document.createElement("div");
  row.dataset.tjBasalt = "1";
  row.style.cssText = "display:none;flex-direction:column;gap:4px;font-size:11px;color:#ddd";
  const line = (text, control) => { const l = document.createElement("label"); l.style.cssText = "display:flex;flex-direction:column;gap:4px"; const s = document.createElement("span"); s.textContent = text; l.append(s, control); return l; };
  const sel = document.createElement("select"); sel.style.cssText = FIELD; sel.title = TIP;
  for (const [v, text] of [["off", "Off"], ["on", "On (unload Basalt while these nodes need the VRAM)"]]) { const o = document.createElement("option"); o.value = v; o.textContent = text; sel.appendChild(o); }
  const input = (placeholder) => { const i = document.createElement("input"); i.type = "text"; i.spellcheck = false; i.placeholder = placeholder; i.style.cssText = FIELD; i.addEventListener("keydown", (e) => e.stopPropagation()); return i; };
  const url = input("http://127.0.0.1:8080"), key = input("C:\\path\\api-key.txt (empty = no key)");
  const more = document.createElement("div"); more.style.cssText = "display:none;flex-direction:column;gap:6px;margin-top:2px";
  more.append(line("Basalt address (this PC)", url), line("Basalt API key file (only its path is stored)", key));
  const msg = document.createElement("div"); msg.style.cssText = "font-size:10px;color:#ff6767;display:none";
  const tell = (text) => { msg.textContent = text; msg.style.display = text ? "" : "none"; };
  const idle = document.createElement("div"); idle.style.cssText = "font-size:10px;color:#999;display:none"; idle.textContent = "Basalt is not running at this address. Generations start as usual.";
  row.append(line("Basalt LLM server - free the GPU for these nodes (one setting)", sel), more, idle, msg);
  const show = () => {
    if (!cfg) return;
    if (cfg.enabled || cfg.running) row.style.display = "flex";   // stays while the panel is open, also after switching off
    idle.style.display = cfg.enabled && cfg.running === false ? "" : "none";
    sel.value = cfg.enabled ? "on" : "off";
    more.style.display = cfg.enabled ? "flex" : "none";
    if (document.activeElement !== url) url.value = cfg.url;
    if (document.activeElement !== key) key.value = cfg.key_file;
  };
  const send = (patch) => { tell(""); save(patch).catch((e) => { tell(e.message); if ("enabled" in patch) show(); }); };
  sel.addEventListener("change", () => send({ enabled: sel.value === "on" }));
  url.addEventListener("change", () => { tell(""); save({ url: url.value }).then(load).catch((e) => tell(e.message)); });
  key.addEventListener("change", () => send({ key_file: key.value.trim() }));
  const sync = () => { if (row.isConnected) show(); else subs.delete(sync); };
  show();
  load().catch(() => { /* server not restarted yet or busy: the row stays away */ }).finally(() => { show(); if (row.isConnected) subs.add(sync); });
  return row;
}
