// gallery_sidebar.js — folder tree for the galleries: a file-browser style list on the left, one entry per
// gallery (tool), each opening into its real sub-folders. Create / rename / delete a sub-folder, and move the
// picked pictures into one (drag them onto a folder, or "Move to…").
// Server side: /tj_shared/gallery_tools/{folders,dir_make,dir_rename,dir_delete,move} (gallery_tools.py).
//
//   const sb = createGallerySidebar({ tools, getSub, onSelect(tool, path), onChanged() , onToast(msg) });
//   sb.el           the sidebar element        sb.refresh()      re-read the folders
//   sb.select(tool, path)                     sb.moveFiles(tool, files, dest)   move + refresh
//   sb.pickDestination(tool) → Promise<path | null>      (the "Move to…" chooser)
//
// A tool is { id, label, nodeKey?, hide?: [folder names], countKind?: "image"|"video", children?: async () => [{name, path, children}] }:
//   • nodeKey set  → its folder tree comes from the output folders (root = getSub(tool)), and it can be managed;
//   • children set → a read-only tree supplied by the caller (INPUT / OUTPUT);
//   • neither      → a plain entry.

const BRAND = "#7612DA";
const C = { bg1: "#111111", bg2: "#181818", bg3: "#202020", border: "#2a2a2a", text: "#dedede", muted: "#7a7a7a", bad: "#c0392b" };
export const DRAG_TYPE = "application/x-tj-gallery-files";

function h(tag, props = {}, kids = []) {
  const e = document.createElement(tag);
  const { style, text, ...rest } = props;
  if (style) Object.assign(e.style, style);
  if (text != null) e.textContent = text;
  for (const [k, v] of Object.entries(rest)) e[k] = v;
  for (const c of [].concat(kids)) if (c) e.appendChild(c);
  return e;
}

async function post(path, body) {
  const r = await fetch(`/tj_shared/gallery_tools/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
  if (!d.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d;
}

async function fetchOutputFolders(nodeKey, folder, kind = "", exclude = []) {
  try {
    const r = await fetch(`/tj_shared/gallery_tools/folders?node_key=${encodeURIComponent(nodeKey)}&folder=${encodeURIComponent(folder)}${kind ? `&kind=${kind}` : ""}${exclude.length ? `&exclude=${encodeURIComponent(exclude.join(","))}` : ""}`);
    const d = await r.json();
    return d.ok ? d.folders : [];
  } catch { return []; }
}

// ── in-page dialogs (no confirm() / prompt(): some embedded browsers answer those with "cancel") ──
function modal(build) {
  return new Promise((resolve) => {
    const back = h("div", { style: { position: "fixed", inset: "0", zIndex: "100002", background: "rgba(0,0,0,.6)", display: "flex", alignItems: "center", justifyContent: "center" } });
    const box = h("div", { style: { width: "min(420px, 92vw)", maxHeight: "86vh", overflowY: "auto", background: C.bg1, color: C.text, border: `1px solid ${C.border}`, borderRadius: "10px", padding: "14px", display: "flex", flexDirection: "column", gap: "10px", fontSize: "12px", boxSizing: "border-box" } });
    const done = (v) => { document.removeEventListener("keydown", onKey, true); back.remove(); resolve(v); };
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); done(null); } };
    document.addEventListener("keydown", onKey, true);
    back.addEventListener("mousedown", (e) => { if (e.target === back) done(null); });
    build(box, done);
    back.appendChild(box);
    document.body.appendChild(back);
  });
}
const btn = (text, onclick, kind) => h("button", { type: "button", text, onclick, style: {
  cursor: "pointer", fontFamily: "inherit", fontSize: "11px", padding: "6px 12px", borderRadius: "6px",
  border: `1px solid ${kind === "primary" ? BRAND : kind === "danger" ? C.bad : C.border}`,
  background: kind === "primary" ? BRAND : kind === "danger" ? C.bad : C.bg3, color: kind ? "#fff" : C.text } });

export function askText(title, label, initial = "", okText = "OK") {
  return modal((box, done) => {
    const input = h("input", { type: "text", value: initial, style: { padding: "7px 8px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`, borderRadius: "6px", fontFamily: "inherit", fontSize: "12px" } });
    const err = h("div", { style: { color: "#ff7b6b", minHeight: "14px", fontSize: "11px" } });
    const ok = () => { const v = input.value.trim(); if (!v) { err.textContent = "Type a name."; return; } done(v); };
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") ok(); });
    box.append(h("div", { text: title, style: { fontWeight: "700", color: "#fff", fontSize: "13px" } }), h("div", { text: label, style: { color: C.muted } }), input, err,
      h("div", { style: { display: "flex", gap: "8px", justifyContent: "flex-end" } }, [btn("Cancel", () => done(null)), btn(okText, ok, "primary")]));
    setTimeout(() => { input.focus(); input.select(); });
  });
}

function askDeleteMode(name, count, hasParent, parentName) {
  return modal((box, done) => {
    box.append(h("div", { text: `Delete folder "${name}"`, style: { fontWeight: "700", color: "#fff", fontSize: "13px" } }),
      h("div", { text: count ? `It holds ${count} file${count === 1 ? "" : "s"} (sub-folders included). What should happen to them?` : "The folder is empty.", style: { color: C.muted, lineHeight: "1.5" } }));
    if (count && hasParent) box.append(btn(`Merge into "${parentName}" — keep the pictures, remove only the folder`, () => done("merge"), "primary"));
    box.append(btn(count ? `Delete the folder and all ${count} file${count === 1 ? "" : "s"} (goes to the 🧹 Tools → Trash, can be restored)` : "Delete the empty folder", () => done("trash"), "danger"),
      btn("Cancel", () => done(null)));
  });
}

export function createGallerySidebar({ tools, getSub, onSelect, onChanged, onToast }) {
  const state = { tool: tools[0], path: "", open: new Set(), folders: new Map(), extra: new Map() };   // folders: tool id -> its folder list
  const toast = (m) => onToast?.(m);

  const el = h("div", { style: { width: "230px", flexShrink: "0", display: "flex", flexDirection: "column", gap: "6px", minHeight: "0", background: C.bg2, border: `1px solid ${C.border}`, borderRadius: "8px", padding: "6px", boxSizing: "border-box" } });
  const bar = h("div", { style: { display: "flex", gap: "4px", flexShrink: "0" } });
  const list = h("div", { style: { flex: "1", overflowY: "auto", minHeight: "0", fontSize: "12px" } });
  el.append(bar, list);

  // Width: drag the right edge. One width for every gallery, remembered.
  const W_KEY = "tj_gallery_tree_w", W_MIN = 150, W_MAX = 640;
  const clampW = (v) => Math.min(W_MAX, Math.max(W_MIN, v));
  try { const w = parseInt(localStorage.getItem(W_KEY), 10); if (w) el.style.width = clampW(w) + "px"; } catch { /* default width */ }
  el.style.position = "relative";
  const grip = h("div", { title: "Drag to resize", style: { position: "absolute", top: "0", bottom: "0", right: "-8px", width: "10px", cursor: "col-resize", zIndex: "2", touchAction: "none" } });
  const gripLine = h("div", { style: { position: "absolute", top: "0", bottom: "0", left: "4px", width: "2px", borderRadius: "1px", background: "transparent", transition: "background .12s" } });
  grip.appendChild(gripLine);
  grip.addEventListener("pointerenter", () => { gripLine.style.background = BRAND; });
  grip.addEventListener("pointerleave", () => { if (!grip._drag) gripLine.style.background = "transparent"; });
  grip.addEventListener("pointerdown", (e) => {
    e.preventDefault(); grip.setPointerCapture(e.pointerId);
    grip._drag = { x: e.clientX, w: el.getBoundingClientRect().width };
    gripLine.style.background = BRAND;
  });
  grip.addEventListener("pointermove", (e) => { if (grip._drag) el.style.width = clampW(grip._drag.w + e.clientX - grip._drag.x) + "px"; });
  const endDrag = () => {
    if (!grip._drag) return;
    grip._drag = null; gripLine.style.background = "transparent";
    try { localStorage.setItem(W_KEY, String(Math.round(el.getBoundingClientRect().width))); } catch { /* not remembered */ }
    window.dispatchEvent(new Event("tj-gallery-tree-width"));
  };
  grip.addEventListener("pointerup", endDrag);
  grip.addEventListener("pointercancel", endDrag);
  grip.addEventListener("lostpointercapture", endDrag);
  window.addEventListener("tj-gallery-tree-width", () => {
    try { const w = parseInt(localStorage.getItem(W_KEY), 10); if (w && !grip._drag) el.style.width = clampW(w) + "px"; } catch { /* keep */ }
  });
  el.appendChild(grip);

  const small = (text, title, onclick) => h("button", { type: "button", text, title, onclick, style: { cursor: "pointer", fontFamily: "inherit", fontSize: "11px", padding: "4px 8px", borderRadius: "5px", border: `1px solid ${C.border}`, background: C.bg3, color: C.text } });
  const newBtn = small("＋ Folder", "New sub-folder inside the selected folder", () => act("new"));
  const renBtn = small("✎", "Rename the selected folder", () => act("rename"));
  const delBtn = small("🗑", "Delete the selected folder", () => act("delete"));
  const refBtn = small("↻", "Refresh the folder list and file counts", async () => { refBtn.disabled = true; refBtn.style.opacity = "0.4"; await refresh(); refBtn.disabled = false; refBtn.style.opacity = "1"; toast?.("Folder list refreshed"); onChanged?.(); });
  refBtn.style.marginLeft = "auto";
  bar.append(newBtn, renBtn, delBtn, refBtn);

  // ── data ──
  const root = (tool) => getSub(tool) || "";
  const hidden = (tool, name) => (tool.hide || []).includes(name);

  function outputTree(tool) {
    const r = root(tool);
    const nodes = new Map([[r, { path: r, name: tool.label, files: 0, children: [], root: true }]]);
    for (const f of state.folders.get(tool.id) || []) {
      if (f.path === r) nodes.get(r).files = f.files;
      if (!f.path.startsWith(r + "/")) continue;
      const rel = f.path.slice(r.length + 1).split("/");
      if (rel.some(n => hidden(tool, n))) continue;
      const parentPath = f.path.slice(0, f.path.lastIndexOf("/"));
      const node = { path: f.path, name: rel[rel.length - 1], files: f.files, children: [] };
      nodes.set(f.path, node);
      nodes.get(parentPath)?.children.push(node);
    }
    for (const n of nodes.values()) n.children.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    return nodes.get(r);
  }

  async function refresh() {
    // one request per distinct (count kind, excluded folders): most tools share the same answer
    const sigs = new Map();
    for (const t of tools.filter(x => x.nodeKey)) {
      const sig = (t.countKind || "") + "|" + (t.hide || []).join(",");
      if (!sigs.has(sig)) sigs.set(sig, fetchOutputFolders(t.nodeKey, root(t), t.countKind || "", t.hide || []));
      state.folders.set(t.id, await sigs.get(sig));
    }
    for (const t of tools) if (t.children) { try { state.extra.set(t.id, await t.children()); } catch { state.extra.set(t.id, []); } }
    render();
  }

  // ── render ──
  const dragOver = (row, ok) => { row.style.outline = ok ? `1px solid ${BRAND}` : ""; row.style.background = ok ? "#2a1d44" : ""; };
  function row(tool, node, depth, extraKids) {
    const isTool = !!node.root || !node.path;
    const key = tool.id + ":" + (node.path || "");
    const selected = state.tool.id === tool.id && state.path === (node.path || "");
    const hasKids = (node.children || []).length > 0;
    const open = state.open.has(key);
    const r = h("div", { title: node.path || tool.label, style: { display: "flex", alignItems: "center", gap: "4px", padding: "4px 6px", paddingLeft: `${6 + depth * 14}px`, borderRadius: "5px", cursor: "pointer", background: selected ? BRAND : "", color: selected ? "#fff" : C.text, whiteSpace: "nowrap" } });
    const caret = h("span", { text: hasKids ? (open ? "▾" : "▸") : "", style: { width: "10px", flexShrink: "0", color: selected ? "#fff" : C.muted } });
    caret.addEventListener("click", (e) => { e.stopPropagation(); if (!hasKids) return; open ? state.open.delete(key) : state.open.add(key); render(); });
    r.append(caret, h("span", { text: isTool ? "🖼" : "📁", style: { flexShrink: "0" } }), h("span", { text: node.name || tool.label, style: { flex: "1", overflow: "hidden", textOverflow: "ellipsis" } }));
    if (!tool.noCounts && node.files != null && (node.files || !isTool)) r.appendChild(h("span", { text: String(node.files), style: { fontSize: "10px", color: selected ? "#ddd" : C.muted, flexShrink: "0" } }));
    r.addEventListener("click", () => select(tool, node.path || ""));
    if (tool.nodeKey && node.path) {                      // drop target: move the dragged pictures here
      r.addEventListener("dragover", (e) => { if (e.dataTransfer.types.includes(DRAG_TYPE)) { e.preventDefault(); dragOver(r, true); } });
      r.addEventListener("dragleave", () => dragOver(r, false));
      r.addEventListener("drop", async (e) => {
        dragOver(r, false);
        const raw = e.dataTransfer.getData(DRAG_TYPE);
        if (!raw) return;
        e.preventDefault();
        await moveFiles(tool, JSON.parse(raw), node.path);
      });
    }
    return r;
  }
  function addTree(tool, node, depth) {
    list.appendChild(row(tool, node, depth));
    if (state.open.has(tool.id + ":" + (node.path || ""))) for (const c of node.children || []) addTree(tool, c, depth + 1);
  }
  function render() {
    list.replaceChildren();
    for (const tool of tools) {
      let node;
      if (tool.nodeKey) node = outputTree(tool);
      else if (tool.children) node = { path: "", name: tool.label, children: state.extra.get(tool.id) || [], root: true };
      else node = { path: "", name: tool.label, children: [], root: true };
      // a tool's top entry selects the tool's own root folder
      const top = { ...node, path: tool.nodeKey ? node.path : "", root: true };
      list.appendChild(row(tool, top, 0));
      if (state.open.has(tool.id + ":" + (top.path || ""))) for (const c of node.children || []) addTree(tool, c, 1);
    }
    const t = state.tool;
    const can = !!t.nodeKey;
    const atRoot = can && state.path === root(t);
    newBtn.disabled = !can; renBtn.disabled = !can || atRoot; delBtn.disabled = !can || atRoot;
    for (const b of [newBtn, renBtn, delBtn]) b.style.opacity = b.disabled ? "0.4" : "1";
  }

  function select(tool, path) {
    state.tool = tool; state.path = path || (tool.nodeKey ? root(tool) : "");
    const key = tool.id + ":" + (tool.nodeKey ? root(tool) : "");
    if (!tool.nodeKey || !path) state.open.add(key);
    render();
    onSelect?.(tool, state.path);
  }

  // ── actions ──
  async function act(kind) {
    const tool = state.tool;
    if (!tool.nodeKey) return;
    const cur = state.path || root(tool);
    const r = root(tool);
    try {
      if (kind === "new") {
        const name = await askText("New sub-folder", `Created inside "${cur.split("/").pop()}".`, "", "Create");
        if (!name) return;
        const d = await post("dir_make", { node_key: tool.nodeKey, parent: cur, name });
        state.open.add(tool.id + ":" + r); state.open.add(tool.id + ":" + cur);
        await refresh(); select(tool, d.folder); toast?.(`Created "${name}"`);
      } else if (kind === "rename") {
        if (cur === r) return;
        const old = cur.split("/").pop();
        const name = await askText("Rename folder", `"${old}" → new name. Every picture's saved settings follow.`, old, "Rename");
        if (!name || name === old) return;
        const d = await post("dir_rename", { node_key: tool.nodeKey, folder: cur, new_name: name, refs_root: r });
        await refresh(); select(tool, d.folder); onChanged?.(); toast?.(`Renamed to "${name}"`);
      } else if (kind === "delete") {
        if (cur === r) return;
        const node = findNode(tool, cur);
        const parent = cur.slice(0, cur.lastIndexOf("/"));
        const mode = await askDeleteMode(cur.split("/").pop(), node?.files || 0, parent.length >= r.length, parent.split("/").pop());
        if (!mode) return;
        await post("dir_delete", { node_key: tool.nodeKey, folder: cur, mode, refs_root: r });
        await refresh(); select(tool, parent); onChanged?.(); toast?.(mode === "merge" ? "Merged into the parent folder" : "Folder deleted (Tools → Trash)");
      }
    } catch (e) { toast?.("⚠ " + e.message); await modal((box, done) => { box.append(h("div", { text: e.message, style: { color: "#ff7b6b", lineHeight: "1.5" } }), btn("OK", () => done(true), "primary")); }); }
  }
  function findNode(tool, path) {
    const stack = [outputTree(tool)];
    while (stack.length) { const n = stack.pop(); if (n.path === path) return n; stack.push(...(n.children || [])); }
    return null;
  }

  async function moveFiles(tool, files, dest) {
    if (!tool.nodeKey || !files?.length || !dest) return null;
    try {
      const d = await post("move", { node_key: tool.nodeKey, files, dest, refs_root: root(tool) });
      toast?.(`Moved ${d.moved} → ${dest.split("/").pop()}${d.skipped?.length ? ` (${d.skipped.length} skipped)` : ""}`);
      await refresh(); onChanged?.();
      return d;
    } catch (e) { toast?.("⚠ " + e.message); return null; }
  }

  // "Move to…": a tree to choose the destination
  function pickDestination(tool) {
    if (!tool.nodeKey) return Promise.resolve(null);
    return modal((box, done) => {
      let chosen = state.tool.id === tool.id ? state.path : root(tool);
      const holder = h("div", { style: { border: `1px solid ${C.border}`, borderRadius: "6px", background: C.bg2, padding: "4px", maxHeight: "46vh", overflowY: "auto" } });
      const open = new Set([root(tool)]);
      const draw = () => {
        holder.replaceChildren();
        const walk = (n, depth) => {
          const sel = chosen === n.path;
          const r = h("div", { style: { display: "flex", gap: "5px", padding: "4px 6px", paddingLeft: `${6 + depth * 14}px`, cursor: "pointer", borderRadius: "5px", background: sel ? BRAND : "", color: sel ? "#fff" : C.text } });
          const kids = n.children || [];
          const caret = h("span", { text: kids.length ? (open.has(n.path) ? "▾" : "▸") : "", style: { width: "10px" } });
          caret.addEventListener("click", (e) => { e.stopPropagation(); if (kids.length) { open.has(n.path) ? open.delete(n.path) : open.add(n.path); draw(); } });
          r.append(caret, h("span", { text: n.root ? "🖼" : "📁" }), h("span", { text: n.name, style: { flex: "1" } }), ...(tool.noCounts ? [] : [h("span", { text: String(n.files || 0), style: { fontSize: "10px", opacity: ".7" } })]));
          r.addEventListener("click", () => { chosen = n.path; draw(); });
          holder.appendChild(r);
          if (open.has(n.path)) kids.forEach(c => walk(c, depth + 1));
        };
        walk(outputTree(tool), 0);
      };
      draw();
      box.append(h("div", { text: "Move to…", style: { fontWeight: "700", color: "#fff", fontSize: "13px" } }), holder,
        h("div", { style: { display: "flex", gap: "8px", justifyContent: "space-between" } }, [
          btn("＋ New folder & move", async () => {
            const name = await askText("New sub-folder", `Created inside "${chosen.split("/").pop()}"; the selected pictures are moved into it.`, "", "Create & move");
            if (!name) return;
            try { const d = await post("dir_make", { node_key: tool.nodeKey, parent: chosen, name }); done(d.folder); }
            catch (e) { toast?.("⚠ " + e.message); }
          }),
          h("div", { style: { display: "flex", gap: "8px" } }, [btn("Cancel", () => done(null)), btn("Move here", () => done(chosen), "primary")]),
        ]));
    });
  }

  return { el, refresh, select, moveFiles, pickDestination, state, rerender: render };
}
