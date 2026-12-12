// ui_layout_ideogram46.js — LAYOUT mode: bbox elements and colors. The left panel shows the boxes small (color only);
// "Edit layout" opens a full-screen editor: large canvas with each box's text, the box fields and the whole PROMPT.
// state.boxes: { x, y, width, height, metadata: { type: "obj" | "text", text, desc, palette: [] } } — canvas pixels.
import { C, el, clear, BRAND, snap32 } from "./core_ideogram46.js";
import { panel, label, button, select } from "../klein/ui_common.js";
import { isCaption, paletteList } from "./graph_builder_ideogram46.js";
import { attachKoView } from "./ko_view.js";

const MIN_BOX = 16;          // pixels of the working size
const HANDLE = 14;           // bottom-right resize corner, screen px
const TYPE_COLOR = { obj: "#4cc2ff", text: "#ffb347" };
const fieldStyle = { width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text, border: `1px solid ${C.border}`, borderRadius: "6px", padding: "7px", fontSize: "12px", fontFamily: "inherit", outline: "none" };

const workSize = state => ({ w: snap32(state.width || 1184), h: snap32(state.height || 1760) });
const boxColors = b => paletteList((b.metadata?.palette || []).join(" ")).slice(0, 5);

// Draws the boxes; `full` adds each box's text and the resize handle.
function drawBoxes(canvas, state, scale, selected, full) {
  const g = canvas.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, canvas.width, canvas.height);
  state.boxes.forEach((b, i) => {
    const colors = boxColors(b), line = colors[0] || TYPE_COLOR[b.metadata?.type === "text" ? "text" : "obj"];
    const x = b.x * scale, y = b.y * scale, w = b.width * scale, h = b.height * scale;
    g.fillStyle = line + (full && i === selected ? "38" : full ? "1a" : "30"); g.fillRect(x, y, w, h);
    g.lineWidth = full && i === selected ? 2 : 1; g.strokeStyle = line; g.strokeRect(x + 0.5, y + 0.5, w, h);
    const bar = full ? 7 : 4;
    colors.forEach((c, k) => { g.fillStyle = c; g.fillRect(x + k * w / colors.length, y, w / colors.length, bar); });
    g.font = "bold 11px sans-serif";
    const tag = String(i + 1), tw = g.measureText(tag).width + 8;
    g.fillStyle = line; g.fillRect(x, y, tw, 15);
    g.fillStyle = "#000"; g.fillText(tag, x + 4, y + 11);
    if (!full) return;
    const m = b.metadata || {}, words = m.type === "text" ? `"${m.text || ""}" ${m.desc || ""}` : (m.desc || "");
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.font = "13px sans-serif"; g.fillStyle = "#e8e8e8";
    let row = "", ly = y + 31;
    for (const word of words.split(/\s+/)) {
      const next = row ? `${row} ${word}` : word;
      if (row && g.measureText(next).width > w - 12) { g.fillText(row, x + 6, ly); row = word; ly += 16; } else row = next;
    }
    if (row) g.fillText(row, x + 6, ly);
    g.restore();
    if (i === selected) { g.fillStyle = line; g.fillRect(x + w - HANDLE / 2, y + h - HANDLE / 2, HANDLE / 2, HANDLE / 2); }
  });
}

function fit(canvas, state, maxW, maxH) {
  const { w, h } = workSize(state), scale = Math.min(maxW / w, maxH / h);
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
  canvas.style.width = `${canvas.width}px`; canvas.style.height = `${canvas.height}px`;
  return scale;
}

// A row of color chips with a picker; click a chip to remove it. get() / set(list) hold the colors.
function colorRow(get, set, max) {
  const wrap = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "4px", alignItems: "center" } });
  const paint = () => {
    clear(wrap);
    const list = get();
    list.forEach((c, i) => wrap.appendChild(el("button", { type: "button", title: `${c} — click to remove`, style: { width: "22px", height: "22px", borderRadius: "4px", background: c, border: "1px solid #555", cursor: "pointer", padding: "0" }, onclick: () => { set(list.filter((_, k) => k !== i)); paint(); } })));
    if (list.length < max) {
      const pick = el("input", { type: "color", title: "Add a color", style: { width: "34px", height: "26px", padding: "0", border: "none", background: "transparent", cursor: "pointer" } });
      pick.addEventListener("change", () => { set(paletteList([...get(), pick.value].join(" ")).slice(0, max)); paint(); });
      wrap.appendChild(pick);
    }
  };
  paint();
  return { el: wrap, paint };
}

function openEditor(state, ctx, onClose) {
  if (!state.boxes) state.boxes = [];
  let selected = state.boxes.length - 1, scale = 1, drag = null, typedSize = null;
  const ov = el("div", { style: { position: "fixed", inset: "0", zIndex: "100003", background: "#0b0b0b", color: C.text, display: "flex", flexDirection: "column", fontFamily: "'Segoe UI',sans-serif" } });
  for (const type of ["pointerdown", "mousedown", "wheel", "keyup", "paste", "copy"]) ov.addEventListener(type, e => e.stopPropagation());

  const head = el("div", { style: { display: "flex", alignItems: "center", gap: "10px", padding: "8px 14px", borderBottom: `1px solid ${C.border}` } });
  head.appendChild(el("div", { text: "Layout editor — Ideogram 4.6", style: { fontSize: "14px", fontWeight: "700", color: "#fff", flex: "1" } }));
  const info = el("span", { style: { fontSize: "11px", color: C.muted } });
  head.append(info, button("✓ Done", () => close(), "primary"));
  const stage = el("div", { style: { flex: "1", minWidth: "0", display: "flex", alignItems: "center", justifyContent: "center", padding: "12px" } });
  const side = el("div", { style: { width: "420px", flexShrink: "0", display: "flex", flexDirection: "column", gap: "8px", padding: "12px", overflowY: "auto", borderLeft: `1px solid ${C.border}` } });
  const canvas = el("canvas", { style: { display: "block", outline: `1px solid ${C.borderH}`, cursor: "crosshair", touchAction: "none" } });
  stage.appendChild(canvas);
  ov.append(head, el("div", { style: { flex: "1", display: "flex", minHeight: "0" } }, [stage, side]));

  // ── side panel ──
  const promptTA = el("textarea", { placeholder: "Describe the whole picture (or press ✨ Prompt Enhance for the JSON)…", style: { ...fieldStyle, minHeight: "150px", resize: "vertical" } });
  promptTA.addEventListener("input", () => ctx.setPrompt(promptTA.value));
  const enhanceBtn = button("✨ Prompt Enhance", async () => {
    enhanceBtn.disabled = true; enhanceBtn.textContent = "⏳ Writing…"; promptTA.disabled = true;
    try { await ctx.magic.enhance(); } catch (e) { alert(`Prompt Enhance failed: ${e.message}`); }
    enhanceBtn.disabled = false; enhanceBtn.textContent = "✨ Prompt Enhance"; promptTA.disabled = false;
    promptTA.value = state.promptsByMode?.t2i || "";
  }, "primary");
  const fromPrompt = button("⤵ Boxes from PROMPT", () => {
    const text = (state.promptsByMode?.t2i || "").trim();
    const caption = isCaption(text) ? JSON.parse(text) : null;
    const elements = (caption?.compositional_deconstruction?.elements || []).filter(e => Array.isArray(e.bbox) && e.bbox.length === 4);
    if (!elements.length) { alert("The PROMPT has no JSON with boxes. Run ✨ Prompt Enhance first."); return; }
    if (state.boxes.length && !confirm("Replace the current boxes?")) return;
    const { w, h } = workSize(state);
    state.boxes = elements.map(e => {
      const [y0, x0, y1, x1] = e.bbox;
      return { x: Math.round(x0 / 1000 * w), y: Math.round(y0 / 1000 * h), width: Math.round((x1 - x0) / 1000 * w), height: Math.round((y1 - y0) / 1000 * h),
        metadata: { type: e.type === "text" ? "text" : "obj", text: e.text || "", desc: e.desc || "", palette: (e.color_palette || []).slice(0, 5) } };
    });
    const colors = caption.style_description?.color_palette;
    if (colors?.length) { state.palette = colors.join(" "); styleColors.paint(); }
    selected = state.boxes.length - 1; refresh();
  });
  const styleColors = colorRow(() => paletteList(state.palette), list => { state.palette = list.join(" "); ctx.persist(); }, 16);
  const medium = select(["photograph", "illustration", "graphic_design", "3d_render", "painting"].map(v => ({ value: v, label: v })), state.paletteMedium, v => { state.paletteMedium = v; ctx.persist(); });
  const boxPanel = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } });
  side.append(
    label("Prompt (whole picture)"), promptTA, el("div", { style: { display: "flex", gap: "6px" } }, [enhanceBtn, fromPrompt]),
    label("Style colors (up to 16)"), styleColors.el, label("Medium (when the prompt has no style)"), medium,
    label("Selected box"), boxPanel,
  );
  promptTA.value = state.promptsByMode?.t2i || "";
  attachKoView(promptTA);

  const draw = () => drawBoxes(canvas, state, scale, selected, true);
  function layout() {
    scale = fit(canvas, state, stage.clientWidth - 24, stage.clientHeight - 24);
    const { w, h } = workSize(state);
    info.textContent = `${w} × ${h} · drag empty space to draw · drag a box to move · corner to resize · Delete removes`;
    draw();
  }
  const save = () => { ctx.persist(); draw(); };
  function remove() {
    if (selected < 0) return;
    state.boxes.splice(selected, 1); selected = Math.min(selected, state.boxes.length - 1); refresh();
  }
  function move(step) {
    const j = selected + step;
    if (selected < 0 || j < 0 || j >= state.boxes.length) return;
    [state.boxes[selected], state.boxes[j]] = [state.boxes[j], state.boxes[selected]];
    selected = j; refresh();
  }
  function renderBox() {
    clear(boxPanel);
    const b = state.boxes[selected];
    if (!b) { boxPanel.appendChild(el("div", { text: "No box selected. Drag on the canvas to draw one (background first).", style: { fontSize: "11px", color: C.muted } })); return; }
    const m = b.metadata || (b.metadata = { type: "obj", text: "", desc: "", palette: [] });
    boxPanel.appendChild(select([{ value: "obj", label: `${selected + 1} · OBJECT` }, { value: "text", label: `${selected + 1} · TEXT` }], m.type === "text" ? "text" : "obj", v => { m.type = v; save(); renderBox(); }));
    if (m.type === "text") {
      const t = el("input", { type: "text", placeholder: "Exact text to render…", style: fieldStyle });
      t.value = m.text || "";
      t.addEventListener("input", () => { m.text = t.value; save(); });
      boxPanel.appendChild(t);
    }
    const d = el("textarea", { placeholder: m.type === "text" ? "Typeface, colour, placement…" : "What is inside this box…", style: { ...fieldStyle, minHeight: "90px", resize: "vertical" } });
    d.value = m.desc || "";
    d.addEventListener("input", () => { m.desc = d.value; save(); });
    boxPanel.append(d, label("Box colors (up to 5)"), colorRow(() => boxColors(b), list => { m.palette = list; save(); }, 5).el,
      el("div", { style: { display: "flex", gap: "6px" } }, [button("↑ Back", () => move(-1)), button("↓ Front", () => move(1)), button("✕ Delete box", remove, "danger")]),
      el("div", { text: `x ${Math.round(b.x)} · y ${Math.round(b.y)} · ${Math.round(b.width)} × ${Math.round(b.height)}`, style: { fontSize: "10px", color: C.muted } }));
  }
  function refresh() { ctx.persist(); draw(); renderBox(); }

  // ── mouse ──
  const pos = ev => { const r = canvas.getBoundingClientRect(); return { x: (ev.clientX - r.left) * (canvas.width / r.width) / scale, y: (ev.clientY - r.top) * (canvas.height / r.height) / scale }; };
  const hit = p => { for (let i = state.boxes.length - 1; i >= 0; i--) { const b = state.boxes[i]; if (p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height) return i; } return -1; };
  const clamp = b => {
    const { w: W, h: H } = workSize(state);
    b.width = Math.max(MIN_BOX, Math.min(W, Math.round(b.width))); b.height = Math.max(MIN_BOX, Math.min(H, Math.round(b.height)));
    b.x = Math.max(0, Math.min(W - b.width, Math.round(b.x))); b.y = Math.max(0, Math.min(H - b.height, Math.round(b.y)));
  };
  canvas.addEventListener("pointerdown", ev => {
    const p = pos(ev), sel = state.boxes[selected], grip = HANDLE / scale;
    const onHandle = sel && p.x >= sel.x + sel.width - grip && p.x <= sel.x + sel.width + 4 / scale && p.y >= sel.y + sel.height - grip && p.y <= sel.y + sel.height + 4 / scale;
    const i = onHandle ? selected : hit(p);
    canvas.setPointerCapture(ev.pointerId); ev.preventDefault(); document.activeElement?.blur?.();
    if (i >= 0) { selected = i; const b = state.boxes[i]; drag = { kind: onHandle ? "resize" : "move", ox: p.x - b.x, oy: p.y - b.y, i }; }
    else {
      state.boxes.push({ x: Math.round(p.x), y: Math.round(p.y), width: 0, height: 0, metadata: { type: "obj", text: "", desc: "", palette: [] } });
      selected = state.boxes.length - 1; drag = { kind: "new", sx: p.x, sy: p.y, i: selected };
    }
    draw(); renderBox();
  });
  canvas.addEventListener("pointermove", ev => {
    const b = drag && state.boxes[drag.i]; if (!b) return;
    const p = pos(ev);
    if (drag.kind === "move") { b.x = p.x - drag.ox; b.y = p.y - drag.oy; clamp(b); }
    else if (drag.kind === "resize") { b.width = p.x - b.x; b.height = p.y - b.y; clamp(b); }
    else { b.x = Math.max(0, Math.min(drag.sx, p.x)); b.y = Math.max(0, Math.min(drag.sy, p.y)); b.width = Math.abs(p.x - drag.sx); b.height = Math.abs(p.y - drag.sy); }
    draw();
  });
  const end = () => {
    if (!drag) return;
    const b = state.boxes[drag.i];
    if (drag.kind === "new" && b) {
      if (b.width < MIN_BOX || b.height < MIN_BOX) { state.boxes.splice(drag.i, 1); selected = state.boxes.length - 1; } else clamp(b);
    }
    drag = null; refresh();
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  const onKey = e => {
    e.stopPropagation();
    const typing = /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || "");
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "Delete" && !typing) remove();
  };
  function close() {
    window.removeEventListener("keydown", onKey, true); window.removeEventListener("resize", layout);
    ov.remove(); ctx.persist(); onClose();
  }
  window.addEventListener("keydown", onKey, true); window.addEventListener("resize", layout);
  document.body.appendChild(ov);
  renderBox(); layout();
}

// The Layout switch of T2I and, when on, the small view of the boxes. Returns onSize() for the resolution fields.
export function mountLayoutSection(wrap, state, ctx) {
  if (!Array.isArray(state.boxes)) state.boxes = [];
  const chk = el("input", { type: "checkbox" }); chk.checked = !!state.layoutOn;
  const head = el("label", { style: { display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: C.text, cursor: "pointer" } }, [chk, el("span", { text: "Layout (bbox)" })]);
  const body = el("div", { style: { display: "flex", flexDirection: "column", gap: "4px" } });
  const small = el("canvas", { title: "Edit layout", style: { display: "block", margin: "0 auto", outline: `1px solid ${C.border}`, cursor: "pointer" } });
  const count = el("div", { style: { fontSize: "10px", color: C.muted, textAlign: "center" } });
  const styleChips = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "3px", justifyContent: "center" } });

  let last = workSize(state);
  function paint() {
    body.style.display = state.layoutOn ? "flex" : "none";
    const scale = fit(small, state, 236, 190);
    drawBoxes(small, state, scale, -1, false);
    count.textContent = state.boxes.length ? `${state.boxes.length} boxes` : "No boxes yet: Generate uses the prompt only.";
    clear(styleChips);
    paletteList(state.palette).forEach(c => styleChips.appendChild(el("span", { title: c, style: { width: "16px", height: "16px", borderRadius: "3px", background: c, border: `1px solid ${C.border}` } })));
  }
  const edit = () => openEditor(state, ctx, paint);
  small.addEventListener("click", edit);
  chk.addEventListener("change", () => { state.layoutOn = chk.checked; ctx.persist(); paint(); ctx.syncLayout?.(); });
  const editBtn = button("✎ Edit layout", edit, "primary");
  editBtn.style.alignSelf = "center";
  body.append(small, count, styleChips, editBtn);
  wrap.appendChild(panel([head, body]));
  paint();

  // a new working size keeps the layout: boxes scale with the canvas
  return function onSize() {
    const now = workSize(state), fx = now.w / last.w, fy = now.h / last.h;
    state.boxes.forEach(b => { b.x = Math.round(b.x * fx); b.width = Math.round(b.width * fx); b.y = Math.round(b.y * fy); b.height = Math.round(b.height * fy); });
    last = now; ctx.persist(); paint();
  };
}
