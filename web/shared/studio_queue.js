// studio_queue.js — Image Studio ONE's Next Gen: one queue for every image model. Each entry is a snapshot of one model's
// panel; when its turn comes that model's panel takes it on and presses its own Generate, so the preview, result and
// metadata stay with that model. The queue is kept on disk (gen_queue.js) and carries on by itself after an interruption.
import { queueStore, serverAlive, waitIdle, watchRestart, resumeChip, hoverLift } from "./gen_queue.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createStudioQueue({ node, models, C, BRAND, mount, paneOf, genOf, busy, syncGen, previewOf }) {
  const store = queueStore("tj_queue_image_studio.json");
  let items = [], current = null, ready = false, lost = false, pumping = false, dead = false, failed = "", paused = false, goBtn = null;
  const mk = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; };
  const BTN = `flex-shrink:0;padding:6px 10px;border-radius:7px;cursor:pointer;font-size:12px;border:1px solid ${C.border};color:${C.text};`;
  const controls = new Set();
  let ov = null, list = null;

  const stateOf = (key) => node.widgets?.find((w) => w.name === "tj_state_" + key)?.value || "";
  const label = (key) => models.find((m) => m.key === key)?.label || key;
  const summary = (it) => {
    const s = it.state || {};
    const text = (it.model === "upscale" ? `${s.upscaleMethod} · ${s.upscaleImage}` : s.prompts?.[s.mode]) ?? Object.entries(s).find(([k, v]) => /prompt/i.test(k) && !/negative|system|Ko$|View$|Newest$/i.test(k) && typeof v === "string" && v.trim())?.[1] ?? "";
    return `${label(it.model)} · ${s.mode || ""} · ${String(text).slice(0, 60)}`;
  };

  function paint() {
    if (!dead) ready ? store.save(current, items, paused) : store.saveEarly(current, items);
    for (const c of controls) {
      c.next.style.display = busy() ? "" : "none";
      c.next.textContent = `⏭ Next Gen\n(${items.length})`;
      c.next.style.background = items.length ? BRAND : C.bg2;
      c.line.textContent = `📋 대기열: 진행 ${current || busy() ? 1 : 0} · 대기 ${items.length}${paused && items.length ? " · ⏸ 멈춤" : ""}${failed ? " · ⚠ 오류" : ""}`;
      c.line.style.color = current || items.length ? "#ffffff" : "#9aa0a6";
      if (paused && items.length) c.line.append(resumeChip(resume));
    }
    if (ov?.isConnected) renderList();
  }

  function renderList() {
    list.replaceChildren();
    goBtn.style.display = paused && items.length ? "" : "none";
    if (failed) list.append(mk("div", "color:#ff8a8a;font-size:12px;", failed));
    if (current) list.append(mk("div", `font-size:12px;color:#fff;`, `▶ ${summary(current)}`));
    items.forEach((it, i) => {
      const row = mk("div", `display:flex;align-items:center;gap:8px;background:${C.bg1};border:1px solid ${C.border};border-radius:8px;padding:6px 10px;`);
      const x = mk("button", BTN + "background:#c0392b;color:#fff;", "✕");
      x.type = "button"; x.onclick = () => { items.splice(i, 1); paint(); };
      row.append(mk("b", `color:${BRAND};font-size:12px;`, "#" + (i + 1)), mk("div", "flex:1;font-size:12px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;", summary(it)), x);
      list.append(row);
    });
    if (!current && !items.length) list.append(mk("div", `font-size:12px;color:${C.muted};`, "Nothing queued."));
  }

  function resume() { paused = false; paint(); pump(); }

  // The list covers that model's preview area, inside the node (a floating window looked like another menu).
  function openList(key) {
    const box = previewOf?.(key);
    if (!box) return;
    if (ov?.parentElement === box) { ov.remove(); return; }
    ov?.remove();
    ov = mk("div", `position:absolute;inset:0;z-index:60;box-sizing:border-box;display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:8px;background:${C.bg0};color:${C.text};cursor:default;`);
    for (const t of ["click", "dblclick", "pointerdown", "mousedown", "wheel"]) ov.addEventListener(t, (e) => e.stopPropagation());
    const head = mk("div", "display:flex;gap:8px;align-items:center;");
    const clearBtn = mk("button", BTN + `background:${C.bg2};`, "Clear all");
    const close = mk("button", BTN + `background:${C.bg2};`, "Close");
    clearBtn.type = close.type = "button";
    clearBtn.onclick = () => { items = []; failed = ""; paused = false; paint(); };
    close.onclick = () => ov.remove();
    head.append(mk("b", "flex:1;font-size:13px;color:#fff;", "Next Gen queue"), clearBtn, close);
    list = mk("div", "display:flex;flex-direction:column;gap:6px;overflow-y:auto;flex:1;min-height:0;");
    goBtn = mk("button", BTN + `background:${BRAND};color:#fff;flex-shrink:0;`, "▶ 이어서 진행");
    goBtn.type = "button"; goBtn.onclick = resume; hoverLift(goBtn);
    ov.append(head, list, goBtn); box.append(ov);    // the button stays at the bottom; only the list scrolls
    renderList();
  }

  /** Put ⏭ Next Gen + 📋 beside a model's Generate button (once). */
  function attach(key) {
    const gen = genOf(key);
    if (!gen || gen._tjQueue) return;
    gen._tjQueue = true;
    const next = mk("button", BTN, "⏭ Next Gen"), line = mk("div", "cursor:pointer;font-size:11px;text-align:center;padding:5px 8px;user-select:none;border-radius:6px;border:1px solid #4a4a52;background:#26262b;");
    next.type = "button";
    next.title = "Add this panel, as it is now, to the queue.";
    next.onclick = async () => {
      // a mask that is only painted so far goes in too, as ▶ Generate does
      for (const el of paneOf(key).querySelectorAll("[data-tj-mask]")) if (el.offsetParent) await el._tjFlush?.().catch(() => false);
      const raw = stateOf(key);
      if (!raw) return;
      items.push({ model: key, state: JSON.parse(raw) });
      paused = false;
      paint(); pump();
    };
    line.onclick = () => openList(key);
    line.title = "대기열 목록 열기";
    line.onmouseenter = () => { line.style.borderColor = "#7612DA"; };
    line.onmouseleave = () => { line.style.borderColor = "#4a4a52"; };
    gen.parentElement.append(next);                    // right of Stop
    gen.parentElement.style.alignItems = "stretch";    // Generate, Stop and Next Gen share one height
    next.style.whiteSpace = "pre"; next.style.flexShrink = "0"; next.style.lineHeight = "1.25";
    gen.parentElement.before(line);                    // between the backend switch and Generate
    controls.add({ next, line });
    // the user's own Stop pauses the queue (the stopped entry is dropped, the rest wait for ▶ 이어서 하기)
    paneOf(key).addEventListener("click", (e) => {
      if (e.isTrusted && /^■ Stop/.test(e.target.closest("button")?.textContent.trim() || "")) { paused = true; current = null; paint(); }
    }, true);
    paint();
  }

  async function run(it) {
    mount(it.model);
    const sub = node._isSubs[it.model], pane = paneOf(it.model), gen = genOf(it.model);
    if (!sub?._tjApplyState || !gen) throw new Error(`${label(it.model)} is not available`);
    const before = stateOf(it.model);
    sub._tjApplyState(it.state);        // and generate at once: no gap for the panel to change in between
    let touched = false;
    const mark = (e) => { if (e.isTrusted) touched = true; };
    pane.addEventListener("input", mark, true); pane.addEventListener("change", mark, true);
    // a model reports failures with alert(), which would hold the queue until someone clicks
    const realAlert = window.alert;
    let error = "";
    window.alert = (m) => { error = String(m); };
    try {
      syncGen();
      gen._tjError = "";
      gen.click();
      await sleep(1500);
      while (busy()) await sleep(700);
      error ||= gen._tjError || "";      // the UPSCALE tab reports on its status line, not with alert()
    } finally {
      window.alert = realAlert;
      pane.removeEventListener("input", mark, true); pane.removeEventListener("change", mark, true);
    }
    // give the panel back what was on it, unless the user edited it meanwhile or the result would be hidden by the switch
    try { const prev = JSON.parse(before); if (!touched && prev.mode === it.state.mode && (it.model !== "upscale" || prev.upscaleImage === it.state.upscaleImage)) sub._tjApplyState(prev); } catch {}
    return error;
  }

  async function pump() {
    if (pumping || dead) return;
    pumping = true;
    try {
      while (!dead && !paused && items.length) {
        while (busy()) await sleep(700);
        if (dead || paused || !items.length) break;
        if (!(await serverAlive())) { await waitIdle(); continue; }
        current = items.shift();
        current._qTries = (current._qTries || 0) + 1;
        lost = false; paint();
        let error = "";
        try { error = await run(current); } catch (e) { error = e.message; }
        // node removed while this ran: mark the entry done on disk (the next node carries on from there) and leave
        if (dead) { if (!lost && await serverAlive()) await store.save(null, items, paused); return; }
        if (!current) continue;                                   // the user stopped the queue
        if (lost || !(await serverAlive())) { items.unshift(current); current = null; paint(); await waitIdle(); continue; }
        if (error) failed = `${label(current.model)}: ${error}`;
        current = null; paint();
      }
    } finally { pumping = false; paint(); }
  }

  watchRestart(() => !dead && !!current, () => { lost = true; });
  const onBeforeUnload = (e) => { if (current || items.length) { e.preventDefault(); e.returnValue = ""; } };
  window.addEventListener("beforeunload", onBeforeUnload);
  const timer = setInterval(() => {
    for (const m of models) if (paneOf(m.key)) attach(m.key);
    for (const c of controls) c.next.style.display = busy() ? "" : "none";
  }, 500);
  // read the file only once the server is idle: a removed node may still be finishing its last entry
  (async () => {
    await waitIdle(); await sleep(5000);
    if (dead) return;
    const saved = await store.load();
    paused = saved.paused && !items.length;
    items = store.merge(saved, items); ready = true; paint();
    if (items.length) pump();
  })();

  return { destroy() { dead = true; clearInterval(timer); ov?.remove(); window.removeEventListener("beforeunload", onBeforeUnload); } };
}
