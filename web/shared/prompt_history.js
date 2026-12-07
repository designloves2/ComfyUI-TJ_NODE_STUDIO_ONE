// prompt_history.js — the prompts the USER typed, per node (history/<node>.json on the server).
//
// Only user text is kept. Everything a model puts into a prompt box (Enhance / Refine / Write results) is registered
// with markMachine(); record() skips such text. So "the prompt before the LLM ran" stays reachable, and the LLM's own
// output never fills the list. The list length is a per-node setting (Settings → Model → Prompt history).
const URL = "/tj_shared/prompt_history";
const DEFAULT_MAX = 50;
const BRAND = "#7612DA";

// ── how many entries to keep (per node, this browser) ───────────────────────
export function getMax(node) {
  const n = parseInt(localStorage.getItem(`tj_history_max_${node}`) || "", 10);
  return n >= 1 ? Math.min(n, 1000) : DEFAULT_MAX;
}
export function setMax(node, n) {
  const v = Math.max(1, Math.min(1000, parseInt(n, 10) || DEFAULT_MAX));
  localStorage.setItem(`tj_history_max_${node}`, String(v));
  return v;
}

// ── "this text came from a model" marks (hashes, last 300, survive a reload) ─
const hash = (s) => { let h = 5381; const t = String(s).trim(); for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return String(h) + ":" + t.length; };
const mKey = (node) => `tj_history_machine_${node}`;
function machineList(node) { try { return JSON.parse(localStorage.getItem(mKey(node)) || "[]"); } catch { return []; } }
export function markMachine(node, ...texts) {
  if (!node) return;
  const list = machineList(node);
  for (const t of texts) if (String(t || "").trim()) { const h = hash(t); if (!list.includes(h)) list.push(h); }
  try { localStorage.setItem(mKey(node), JSON.stringify(list.slice(-300))); } catch { /* storage full: marks are best effort */ }
}
export function isMachine(node, text) { return machineList(node).includes(hash(text)); }
// the user changed a model result by hand or typed it again: it is theirs from now on
export function unmark(node, text) {
  const h = hash(text);
  const list = machineList(node);
  if (list.includes(h)) try { localStorage.setItem(mKey(node), JSON.stringify(list.filter(x => x !== h))); } catch { /* ignore */ }
}

// ── server calls ────────────────────────────────────────────────────────────
async function call(node, body) {
  const r = await fetch(URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ node, max: getMax(node), ...body }) });
  const d = await r.json();
  if (!d.ok) throw new Error(d.error || "history error");
  return d.items;
}
export async function listHistory(node) {
  const r = await fetch(`${URL}?node=${encodeURIComponent(node)}`);
  const d = await r.json();
  if (!d.ok) throw new Error(d.error || "history error");
  return d.items;
}
export const clearHistory = (node) => call(node, { action: "clear" });
export const trimHistory = (node) => call(node, { action: "trim" });

let lastSent = {};
/** Keep `text` (what the user typed). Skipped for empty text, model results and an immediate repeat. */
export async function recordPrompt(node, text, mode = "") {
  const t = String(text || "").trim();
  if (!node || !t || isMachine(node, t) || lastSent[node] === t) return;
  lastSent[node] = t;
  try { await call(node, { action: "add", text: t, mode }); } catch { lastSent[node] = ""; /* history must never block a run */ }
}

// ── popup ───────────────────────────────────────────────────────────────────
const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e; };
const when = (s) => { const d = new Date(s * 1000), p = (n) => String(n).padStart(2, "0"); return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`; };

/** Opens the list. Click a row to load it (onPick(text, item)); tick rows → Delete selected; Clear all empties it. */
export async function openHistory(node, { onPick, title = "🕘 Prompt History" }) {
  const ov = el("div", "position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;font-family:'Segoe UI',sans-serif;");
  const box = el("div", "width:640px;max-width:94vw;max-height:80vh;background:#161616;border:1px solid #333;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;color:#dedede;");
  const head = el("div", "display:flex;align-items:center;gap:8px;");
  const ttl = el("div", "font-size:13px;font-weight:700;flex:1;", title);
  const count = el("div", "font-size:11px;color:#8a8a8a;");
  const list = el("div", "flex:1;min-height:120px;overflow-y:auto;scrollbar-width:thin;display:flex;flex-direction:column;gap:4px;border:1px solid #2a2a2a;border-radius:6px;padding:6px;");
  const note = el("div", "font-size:11px;color:#d9b45b;min-height:14px;");
  const row = el("div", "display:flex;gap:8px;align-items:center;");
  const btn = (text, bg) => { const b = el("button", `cursor:pointer;border:none;border-radius:6px;padding:6px 12px;font-size:12px;font-weight:700;font-family:inherit;color:#fff;background:${bg};`, text); b.type = "button"; return b; };
  const bDel = btn("Delete selected", "#5a2a2a"), bAll = btn("Clear all", "#7a2323"), bClose = btn("Close", "#333");
  const bSel = btn("Select all", "#333");
  let items = [], confirming = false;
  const picked = new Set();
  const close = () => ov.remove();

  function paint() {
    list.textContent = "";
    count.textContent = `${items.length} / ${getMax(node)}`;
    if (!items.length) list.appendChild(el("div", "color:#8a8a8a;font-size:12px;padding:10px;", "No prompts yet. Prompts you type are kept here before an LLM changes them or you press Generate."));
    for (const it of items) {
      const r = el("div", "display:flex;gap:8px;align-items:flex-start;padding:6px;border-radius:6px;background:#1d1d1d;cursor:pointer;");
      const cb = el("input"); cb.type = "checkbox"; cb.checked = picked.has(it.id); cb.style.cssText = "margin-top:3px;cursor:pointer;";
      cb.addEventListener("click", e => e.stopPropagation());
      cb.addEventListener("change", () => { cb.checked ? picked.add(it.id) : picked.delete(it.id); bDel.disabled = !picked.size; });
      const body = el("div", "flex:1;min-width:0;");
      const meta = el("div", "font-size:10px;color:#8a8a8a;", `${when(it.t)}${it.mode ? "  ·  " + it.mode : ""}`);
      const txt = el("div", "font-size:12px;color:#dedede;white-space:pre-wrap;word-break:break-word;max-height:4.6em;overflow:hidden;", it.text);
      body.append(meta, txt);
      r.append(cb, body);
      r.title = "Click to load this prompt";
      r.addEventListener("mouseenter", () => { r.style.background = "#262626"; });
      r.addEventListener("mouseleave", () => { r.style.background = "#1d1d1d"; });
      r.addEventListener("click", () => { onPick?.(it.text, it); close(); });
      list.appendChild(r);
    }
    bDel.disabled = !picked.size; bDel.style.opacity = picked.size ? "1" : "0.45";
    bAll.disabled = !items.length; bAll.style.opacity = items.length ? "1" : "0.45";
  }
  async function run(fn) {
    try { items = await fn(); picked.forEach(id => { if (!items.some(i => i.id === id)) picked.delete(id); }); note.textContent = ""; }
    catch (e) { note.textContent = "Failed: " + e.message; }
    paint();
  }
  bDel.addEventListener("click", () => run(() => call(node, { action: "delete", ids: [...picked] })));
  bSel.addEventListener("click", () => { const all = picked.size < items.length; picked.clear(); if (all) items.forEach(i => picked.add(i.id)); paint(); });
  bAll.addEventListener("click", () => {
    // own confirm: the built-in browser ignores window.confirm
    if (!confirming) { confirming = true; bAll.textContent = "Really clear all?"; note.textContent = "This removes every kept prompt of this node. Press again to confirm."; setTimeout(() => { confirming = false; bAll.textContent = "Clear all"; }, 4000); return; }
    confirming = false; bAll.textContent = "Clear all"; picked.clear();
    run(() => clearHistory(node));
  });
  bClose.addEventListener("click", close);
  ov.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") close(); });
  ov.addEventListener("click", e => { if (e.target === ov) close(); });
  for (const type of ["pointerdown", "mousedown", "wheel"]) ov.addEventListener(type, e => e.stopPropagation());
  head.append(ttl, count, bSel);
  row.append(bDel, bAll, el("div", "flex:1"), bClose);
  box.append(head, list, note, row);
  ov.appendChild(box);
  document.body.appendChild(ov);
  await run(() => listHistory(node).then(l => l.slice(0, getMax(node))));
}

/** A "🕘 History" button styled like `like` (an existing header button). */
export function historyButton(like, node, onPick) {
  const b = el("button", like?.style?.cssText || "", "🕘 History");
  b.type = "button";
  if (like?.className) b.className = like.className;
  b.title = "Prompts you typed before (not the LLM results)";
  b.addEventListener("click", () => openHistory(typeof node === "function" ? node() : node, { onPick }));
  return b;
}

/** Settings row: how many prompts to keep + clear everything. */
export function historySettingsRow(node, { text = "#dedede", muted = "#8a8a8a", bg = "#0f0f0f", border = "#333", name = "" } = {}) {
  const wrap = el("div", `display:flex;align-items:center;gap:8px;flex-wrap:wrap;color:${text};font-size:12px;`);
  const label = el("span", "", name ? `Prompt history (${name}) — keep the last` : "Prompt history — keep the last");
  const num = el("input", `width:64px;background:${bg};color:${text};border:1px solid ${border};border-radius:6px;padding:4px 6px;font-size:12px;font-family:inherit;`);
  num.type = "number"; num.min = "1"; num.max = "1000"; num.value = String(getMax(node));
  num.addEventListener("change", () => { num.value = String(setMax(node, num.value)); trimHistory(node).catch(() => {}); });
  const unit = el("span", `color:${muted};font-size:10px;`, "prompts you typed (not LLM results) · files: history/");
  const open = el("button", `cursor:pointer;border:1px solid ${border};background:${bg};color:${text};border-radius:6px;padding:4px 10px;font-size:12px;font-family:inherit;`, "Open list");
  open.type = "button";
  open.addEventListener("click", () => openHistory(node, { title: "🕘 Prompt History" }));
  wrap.append(label, num, unit, open);
  return wrap;
}
