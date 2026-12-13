// reflib_categories.js — "⚙ Manage categories" dialog of the Asset tab. The list lives in ComfyUI-TJ_NODE
// (/tj_node/reflib/categories*); every change is sent at once and the shared CATEGORIES array is refreshed
// by reflib_api.js, so the category column, the edit form, the picker chips and the gallery import follow.
// "etc" is fixed (cannot be renamed or deleted); it can be moved. Own in-page prompts only (no confirm()).
import { C } from "../minimax/core_minimax.js";
import { reflib, reflibError, CATEGORIES, categoryCounts, loadCategories, FIXED_CATEGORY } from "./reflib_api.js";
import { el, btn, fieldStyle } from "./reflib_dom.js";

export function openCategoryManager({ onChange } = {}) {
  const ov = el("div", { style: { position: "fixed", inset: "0", background: "rgba(0,0,0,0.75)", zIndex: "100002",
    display: "flex", alignItems: "center", justifyContent: "center" } });
  const box = el("div", { style: { background: C.bg1, border: `1px solid ${C.border}`, borderRadius: "10px", padding: "12px",
    width: "min(460px, 96vw)", maxHeight: "86vh", display: "flex", flexDirection: "column", gap: "10px", color: C.text,
    fontSize: "12px", boxShadow: "0 10px 40px rgba(0,0,0,0.6)" } });
  const close = () => { document.removeEventListener("keydown", onKey, true); ov.remove(); };
  const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  document.addEventListener("keydown", onKey, true);
  ov.addEventListener("mousedown", (e) => { if (e.target === ov) close(); });

  const msg = el("div", { style: { minHeight: "16px", fontSize: "11px" } });
  const say = (t, err = false) => { msg.textContent = t || ""; msg.style.color = err ? C.err : C.ok; };
  const listEl = el("div", { style: { overflowY: "auto", display: "flex", flexDirection: "column", gap: "4px", minHeight: "0" } });
  const nameIn = el("input", { type: "text", placeholder: "new category (a-z, 0-9, _)", maxLength: 32, style: { ...fieldStyle, flex: "1" } });
  let editing = null, deleting = null, dragName = null;

  const run = async (p, ok) => {
    const r = await p;
    if (!r?.ok) { say(reflibError(r), true); return false; }
    say(ok || ""); editing = deleting = null; draw();
    if (onChange) await onChange();
    return true;
  };
  const small = (text, title, onClick, extra = {}) => Object.assign(btn(text, onClick, { padding: "2px 7px", ...extra }), { title });

  function row(name, i) {
    const fixed = name === FIXED_CATEGORY, n = categoryCounts[name] || 0;
    const r = el("div", { draggable: true, style: { display: "flex", alignItems: "center", gap: "6px", padding: "4px 6px",
      border: `1px solid ${C.border}`, borderRadius: "6px", background: C.bg2 } });
    r.addEventListener("dragstart", (e) => { dragName = name; e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", name); } catch { /* ignore */ } });
    r.addEventListener("dragover", (e) => { if (dragName) { e.preventDefault(); r.style.borderColor = C.lime; } });
    r.addEventListener("dragleave", () => { r.style.borderColor = C.border; });
    r.addEventListener("drop", (e) => {
      e.preventDefault(); r.style.borderColor = C.border;
      if (!dragName || dragName === name) return;
      const names = CATEGORIES.filter(c => c !== dragName); names.splice(names.indexOf(name), 0, dragName); dragName = null;
      run(reflib.orderCategories(names));
    });
    r.append(el("span", { text: "⠿", style: { cursor: "grab", color: C.muted } }));
    if (editing === name) {
      const inp = el("input", { type: "text", value: name, maxLength: 32, style: { ...fieldStyle, flex: "1" } });
      const go = () => run(reflib.renameCategory(name, inp.value.trim()), `Renamed to ${inp.value.trim()}`);
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
      r.append(inp, small("OK", "Rename", go), small("✕", "Cancel", () => { editing = null; draw(); }));
      setTimeout(() => inp.focus(), 0);
    } else if (deleting === name) {
      const sel = el("select", { style: { ...fieldStyle, flex: "1", width: "auto" } },
        CATEGORIES.filter(c => c !== name).map(c => el("option", { value: c, text: c, selected: c === FIXED_CATEGORY })));
      r.append(el("span", { text: n ? `Delete "${name}" — move ${n} to` : `Delete "${name}"?`, style: { flex: n ? "0 0 auto" : "1" } }),
        ...(n ? [sel] : []),
        small("Delete", "Delete", () => run(reflib.deleteCategory(name, n ? sel.value : FIXED_CATEGORY), `Deleted ${name}`), { color: C.err, borderColor: C.err }),
        small("✕", "Cancel", () => { deleting = null; draw(); }));
    } else {
      r.append(el("span", { text: name, style: { flex: "1", fontWeight: "600" } }),
        el("span", { text: fixed ? `🔒 ${n}` : String(n), style: { color: C.muted }, title: fixed ? "Fixed: cannot be renamed or deleted" : `${n} assets` }),
        small("▲", "Move up", () => move(i, -1), { opacity: i === 0 ? "0.35" : "1" }),
        small("▼", "Move down", () => move(i, 1), { opacity: i === CATEGORIES.length - 1 ? "0.35" : "1" }));
      if (!fixed) r.append(small("✎", "Rename", () => { editing = name; deleting = null; draw(); }),
        small("🗑", "Delete", () => { deleting = name; editing = null; draw(); }));
    }
    return r;
  }
  function move(i, d) {
    const j = i + d; if (j < 0 || j >= CATEGORIES.length) return;
    const names = [...CATEGORIES]; [names[i], names[j]] = [names[j], names[i]];
    run(reflib.orderCategories(names));
  }
  function draw() { listEl.replaceChildren(...CATEGORIES.map(row)); }
  const add = () => {
    const v = nameIn.value.trim().toLowerCase(); if (!v) return;
    run(reflib.addCategory(v), `Added ${v}`).then(ok => { if (ok) nameIn.value = ""; });
  };
  nameIn.addEventListener("keydown", (e) => { if (e.key === "Enter") add(); });

  box.append(
    el("div", { style: { display: "flex", alignItems: "center" } },
      el("div", { text: "Manage categories", style: { color: "#fff", fontSize: "14px", fontWeight: "700", flex: "1" } }),
      btn("Close", close, { background: "#c0392b", color: "#fff", border: "none", padding: "4px 10px" })),
    el("div", { text: "Drag ⠿ or use ▲▼ to reorder. \"etc\" is fixed. Deleting moves the assets to the category you pick.", style: { color: C.muted } }),
    listEl,
    el("div", { style: { display: "flex", gap: "6px" } }, nameIn, btn("＋ Add", add)),
    msg);
  ov.append(box); document.body.append(ov);
  draw();
  loadCategories().then(r => { if (!r?.ok) say(`Category list unavailable — ${reflibError(r)}`, true); else draw(); });
  return { close };
}
