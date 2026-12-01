// Auto-refresh of model / LoRA lists (same behaviour as the web twin's modelRefresh.ts + loraList.ts).
// Lists used to be read once when a node opened, so a model or LoRA copied into the folders while the
// page was open stayed invisible until ComfyUI's Refresh (R) or a reload. The server routes already
// rescan the folders on every request, so only the page side changes:
//  • every node settings overlay registers its existing "Refresh Models" work here;
//  • when the window gets focus back, the page becomes visible again, or the mouse moves over / focus
//    enters a node, the node's /models is fetched again (at most once per 3 s per node) and compared
//    with the previous answer — the refresh work runs ONLY when the list really changed, so open
//    dropdowns and half-typed fields are left alone when nothing changed.
//  • loraNamesFresh(): the LoRA names from /object_info/LoraLoaderModelOnly with one 3 s cache shared by
//    every LoRA box; refreshSelectOnHover() re-fills a plain <select> on hover/focus only when changed.

const GAP = 3000;
const entries = new Set();

// el: an element inside the node (the settings overlay); fetchList: () => Promise<data>;
// apply: (data) => void — the existing Refresh Models work. Returns an unregister function.
export function registerModelRefresh({ el, fetchList, apply }) {
  const e = { el, fetchList, apply, last: null, at: 0, busy: false, seen: false };
  entries.add(e);
  // first answer is the baseline (the node has just loaded its lists itself)
  setTimeout(() => check(e, true), 1500);
  return () => entries.delete(e);
}

async function check(e, force = false) {
  if (e.el?.isConnected) e.seen = true;
  else if (e.seen) { entries.delete(e); return; }      // node removed from the graph
  const now = Date.now();
  if (e.busy || (!force && now - e.at < GAP)) return;
  e.busy = true; e.at = now;
  try {
    const data = await e.fetchList();
    const sig = JSON.stringify(data ?? null);
    if (e.last !== null && sig !== e.last) {
      e.last = sig;
      try { await e.apply(data); } catch (err) { console.warn("[TJ] model list refresh failed", err); }
    } else e.last = sig;
  } catch { /* server busy / offline — try again next time */ }
  finally { e.busy = false; }
}

const checkAll = () => { for (const e of [...entries]) check(e); };

function nodeRootOf(t) { return t?.closest?.("[data-tj-node], [data-tj-theme]") || null; }

function onHover(ev) {
  const root = nodeRootOf(ev.target);
  if (!root) return;
  for (const e of [...entries]) if (e.el && (root.contains(e.el) || e.el.contains(ev.target))) check(e);
}

if (!window.__tjModelRefreshHooked) {
  window.__tjModelRefreshHooked = true;
  window.addEventListener("focus", checkAll);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkAll(); });
  document.addEventListener("pointerover", onHover, true);
  document.addEventListener("focusin", onHover, true);
}

// ── LoRA names, one shared 3 s cache ─────────────────────────────────────────
let loraCache = null, loraAt = 0, loraPending = null;
export async function loraNamesFresh() {
  if (loraCache && Date.now() - loraAt < GAP) return loraCache;
  if (loraPending) return loraPending;
  loraPending = (async () => {
    try {
      const d = await (await fetch("/object_info/LoraLoaderModelOnly", { cache: "no-store" })).json();
      const spec = d?.LoraLoaderModelOnly?.input?.required?.lora_name;
      const list = Array.isArray(spec?.[0]) ? spec[0] : Array.isArray(spec?.[1]?.options) ? spec[1].options : null;
      if (list) { loraCache = list; loraAt = Date.now(); }
    } catch {}
    loraPending = null;
    return loraCache || [];
  })();
  return loraPending;
}

// Re-fill `sel` on hover / focus when the list changed. getNames: () => Promise<string[]>;
// fill: (names) => void (must keep the current choice even if its file is gone).
export function refreshSelectOnHover(sel, getNames, fill) {
  let last = "";
  const run = async () => {
    const names = await getNames();
    const sig = JSON.stringify(names);
    if (sig === last) return;
    last = sig;
    fill(names);
  };
  sel.addEventListener("pointerenter", run);
  sel.addEventListener("focus", run);
  return run;
}
