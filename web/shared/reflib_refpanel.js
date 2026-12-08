// reflib_refpanel.js — the "Library" block of the reference panels (node-wide, and per clip in
// Prompt Edit): shows which library assets / project this level uses and lets you change it.
//
// The value it edits is one small object, kept wherever the caller keeps it:
//   { project: id | null, ids: [asset ids], first: id | null, last: id | null }
//   Reference mode uses project OR ids; First/Last mode uses first / last.
// Empty = this level uses no library asset, and the file slots next to it work as before.
import { C } from "../minimax/core_minimax.js";
import { reflib } from "./reflib_api.js";
import { el, btn } from "./reflib_dom.js";
import { openAssetPicker, openProjectPicker } from "./reflib_picker.js";

export const emptyAssetRef = () => ({ project: null, ids: [], first: null, last: null });

/** Whether an assetRef actually points at something for this generation mode. */
export function assetRefActive(ref, mode) {
  if (!ref) return false;
  if (mode === "reference") return !!ref.project || (ref.ids || []).length > 0;
  if (mode === "firstlast") return !!ref.first || !!ref.last;
  return false;
}

// One shared list per second keeps several panels (node-wide + Prompt Edit) from each
// asking the server for the whole library.
let cache = { at: 0, promise: null };
function libraryIndex() {
  if (!cache.promise || Date.now() - cache.at > 3000) {
    cache = { at: Date.now(), promise: reflib.list().then(r => new Map((r.assets || []).map(a => [a.id, a]))) };
  }
  return cache.promise;
}

const small = { padding: "3px 8px", fontSize: "11px" };

/** The same text the TJ_H3Reference node's Load button shows: what is attached, limits, match check. */
export function formatReport(r) {
  if (!r || r.ok === undefined) return r?.detail ? `${r.code}: ${r.detail}` : "(no data)";
  const out = [r.project ? `Project #${r.project.id}  ${r.project.name}` : `Mode: ${r.mode}`, ""];
  for (const a of r.attached || []) {
    const label = a.audio_label ? `${a.audio_label} ${a.label}` : a.label;
    out.push(`${label.padEnd(24)} #${String(a.id).padEnd(4)} ${a.kind.padEnd(6)} ${a.alias ? "@" + a.alias : "-"}  ${a.name} [${a.category}]`);
  }
  if (!(r.attached || []).length) out.push("(nothing attached)");
  const l = r.limits || {};
  if (l.image) {
    out.push("", `image ${l.image.used}/${l.image.max}   video ${l.video.used}/${l.video.max}   `
      + `video-audio ${l.video_audio.used}/${l.video_audio.max}   audio ${l.audio.used}/${l.audio.max}`);
  }
  for (const e of r.errors || []) out.push(`ERROR   ${e.code}: ${e.message}`);
  for (const w of r.warnings || []) out.push(`warning ${w.code}: ${w.message}`);
  if (r.ok && !(r.warnings || []).length) out.push("OK - prompt and references match");
  out.push("", "Resolved prompt:", r.resolved_prompt);
  return out.join("\n");
}

/**
 * "Source: Files | Library" switch above a reference area. Exactly one of the two is shown, so
 * the file slots and the library block never sit on top of each other.
 * @param source   "files" | "library"
 * @param onChange (source) => void
 */
export function sourceToggle(source, onChange, noLibrary = "") {
  const pill = (key, text) => {
    const on = source === key;
    return btn(text, () => { if (!on) onChange(key); }, { ...small, borderRadius: "14px",
      background: on ? C.lime : C.bg2, color: on ? "#fff" : C.text, border: `1px solid ${on ? C.lime : C.border}`,
      fontWeight: on ? "700" : "400" });
  };
  const lock = (b) => { if (noLibrary) { b.disabled = true; b.title = noLibrary; b.style.opacity = "0.4"; b.style.cursor = "not-allowed"; } return b; };
  return el("div", { style: { display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" } },
    el("span", { text: "Source", style: { fontSize: "10.5px", color: C.muted } }),
    pill("files", "Files / Gallery"), lock(pill("library", "Asset Library")));
}

/**
 * @param mode     "reference" | "firstlast"
 * @param getRef   () => assetRef object (the caller's own, created if missing)
 * @param onChange (ref) => void   persist + refresh whatever depends on it
 */
export function mountLibraryRefs({ mode, getRef, onChange, note = "", getPrompt = null, sideReport = false, collapsibleReport = false }) {
  let lastReport = "(press Load to check the prompt against these references)";
  let reportOpen = false;   // collapsibleReport only; kept across re-renders of this block
  const root = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px", padding: "6px",
    border: `1px solid ${C.border}`, borderRadius: "8px", background: C.bg2 } });

  const thumb = (a, size) => el("img", { src: a ? reflib.thumbUrl(a) : "", style: { width: `${size}px`, height: `${size}px`,
    objectFit: "contain", background: "#000", borderRadius: "4px", flexShrink: "0" } });

  async function render() {
    const ref = getRef();
    const index = await libraryIndex();
    root.replaceChildren();
    root.append(el("div", { text: "Asset Library (assets / project)", style: { fontWeight: "700", fontSize: "11px", color: C.text } }));
    if (note) root.append(el("div", { text: note, style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }));

    const apply = (patch) => { Object.assign(ref, patch); onChange(ref); render(); };

    if (mode === "firstlast") {
      // Two cards side by side: a large picture (✕ in its corner), the asset's name under it, and the
      // picker button under that. Clicking the picture opens the picker too.
      const card = (label, key) => {
        const id = ref[key];
        const a = id ? index.get(id) : null;
        const pick = () => openAssetPicker({ title: `Pick the ${label.toLowerCase()} frame`, kinds: ["image"], multi: false,
          onPick: ids => apply({ [key]: ids[0] }) });
        const box = el("div", { style: { position: "relative", width: "58px", height: "58px", alignSelf: "center",
          background: "#000", border: `1px solid ${id && !a ? C.err : C.border}`, borderRadius: "6px", overflow: "hidden",
          cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" } });
        box.addEventListener("click", pick);
        if (a) box.append(el("img", { src: reflib.thumbUrl(a), style: { width: "100%", height: "100%", objectFit: "contain" } }));
        else box.append(el("div", { text: id ? "missing" : "+", style: { color: C.muted, fontSize: id ? "9px" : "18px" } }));
        if (id) {
          const x = el("div", { text: "✕", title: "Remove", style: { position: "absolute", top: "1px", right: "1px", background: "rgba(0,0,0,0.75)",
            color: "#fff", borderRadius: "3px", width: "14px", height: "14px", lineHeight: "14px", textAlign: "center", fontSize: "10px", cursor: "pointer" } });
          x.addEventListener("click", (e) => { e.stopPropagation(); apply({ [key]: null }); });
          box.append(x);
        }
        return el("div", { style: { width: "96px", flexShrink: "0", display: "flex", flexDirection: "column", gap: "4px", alignItems: "stretch" } },
          el("div", { text: label, style: { textAlign: "center", fontSize: "11px", fontWeight: "700", color: C.text } }),
          box,
          el("div", { text: id ? (a ? `#${a.id} ${a.name}` : `#${id}`) : "none", style: { textAlign: "center", fontSize: "11px", overflow: "hidden",
            textOverflow: "ellipsis", whiteSpace: "nowrap", color: id && !a ? C.err : (id ? C.text : C.muted) } }),
          btn("From Asset…", pick, { ...small, width: "100%" }));
      };
      root.append(el("div", { style: { display: "flex", gap: "14px", justifyContent: "flex-start" } }, card("First", "first"), card("Last", "last")));
      return;
    }

    // Reference mode: a project, or an ordered list of assets. With `sideReport` the picking controls
    // sit on the left and the Load result on the right, instead of the result going underneath.
    const left = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px", minWidth: "0", flex: sideReport ? "0 0 46%" : "1" } });
    const right = el("div", { style: { flex: "1", minWidth: "0", display: "flex" } });
    root.append(sideReport ? el("div", { style: { display: "flex", gap: "10px", alignItems: "stretch" } }, left, right) : left);
    let shown = [];
    let summary = "No library assets — the file slots below are used.";
    if (ref.project) {
      const pr = await reflib.project(ref.project);
      if (pr.ok) {
        shown = pr.project.items.map(i => ({ id: i.asset_id, alias: i.alias }));
        summary = `Project: ${pr.project.name} — ${shown.length} asset${shown.length === 1 ? "" : "s"}`;
      } else summary = `Project #${ref.project} not found`;
    } else if ((ref.ids || []).length) {
      shown = ref.ids.map(id => ({ id }));
      summary = `${shown.length} asset${shown.length === 1 ? "" : "s"} picked — the file slots below are ignored`;
    }
    left.append(el("div", { text: summary, style: { fontSize: "11px", color: shown.length ? C.ok : C.muted } }));
    if (shown.length) {
      left.append(el("div", { style: { display: "flex", flexWrap: "wrap", gap: "5px" } }, ...shown.map((it, i) => {
        const a = index.get(it.id);
        const cell = el("div", { title: a ? `#${a.id} ${a.name}${it.alias ? `  @${it.alias}` : ""}` : `#${it.id} (missing asset)`, style: {
          position: "relative", width: "58px", borderRadius: "6px", overflow: "hidden", border: `1px solid ${a ? C.border : C.err}`, background: "#000" } },
          thumb(a, 58),
          el("div", { text: it.alias ? `@${it.alias}` : `${i + 1}`, style: { position: "absolute", left: "2px", bottom: "2px", background: "rgba(0,0,0,0.7)",
            color: "#fff", borderRadius: "3px", padding: "0 4px", fontSize: "10px", maxWidth: "52px", overflow: "hidden", textOverflow: "ellipsis" } }));
        if (!ref.project) {
          const x = el("div", { text: "✕", style: { position: "absolute", top: "1px", right: "1px", background: "rgba(0,0,0,0.75)", color: "#fff",
            borderRadius: "3px", width: "14px", textAlign: "center", fontSize: "10px", cursor: "pointer" } });
          x.addEventListener("click", () => apply({ ids: ref.ids.filter(id => id !== it.id) }));
          cell.append(x);
        }
        return cell;
      })));
    }
    left.append(el("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } },
      btn("From Asset…", () => openAssetPicker({ title: "Pick reference assets", kinds: ["image", "video", "audio", "set"],
        multi: true, initial: ref.project ? [] : ref.ids || [], onPick: ids => apply({ ids, project: null }) }), small),
      btn("Project…", () => openProjectPicker({ onPick: (id) => apply({ project: id, ids: [] }) }), small),
      shown.length ? btn("Clear", () => apply({ project: null, ids: [] }), small) : null));

    // Prompt check, as on the TJ_H3Reference node: Load resolves the clip's prompt against these
    // references and lists what is attached, the limits, unknown @tokens and unused assets.
    if (getPrompt && shown.length) {
      const info = el("textarea", { readOnly: true, spellcheck: false, style: { width: "100%", height: sideReport ? "auto" : "130px", minHeight: "130px", boxSizing: "border-box",
        resize: "vertical", font: "11px/1.45 Consolas,monospace", background: "#1b1b1b", color: "#ddd", border: "1px solid #333",
        borderRadius: "4px", padding: "6px", whiteSpace: "pre", overflow: "auto" } });
      info.value = lastReport;
      // collapsibleReport: the result box starts folded, Load unfolds it, ▸ / ▾ folds and unfolds it by hand
      const fold = collapsibleReport ? btn("", () => { reportOpen = !reportOpen; syncFold(); }, { ...small, minWidth: "64px" }) : null;
      const syncFold = () => {
        if (!fold) return;
        info.style.display = reportOpen ? "" : "none";
        fold.textContent = reportOpen ? "▾ Result" : "▸ Result";
      };
      syncFold();
      left.append(el("div", { style: { display: "flex", alignItems: "center", gap: "6px" } },
        btn("Load", async () => {
          if (fold) { reportOpen = true; syncFold(); }
          info.value = "…";
          const body = ref.project ? { mode: "project", project: ref.project, prompt: getPrompt() }
            : { mode: "assets", assets: ref.ids, prompt: getPrompt() };
          lastReport = formatReport(await reflib.resolve(body));
          info.value = lastReport;
        }, small),
        fold,
        el("span", { text: "match check: prompt @tokens vs these references", style: { fontSize: "10px", color: C.muted } })));
      (sideReport ? right : left).append(info);
    }
  }

  render();
  return { el: root, render };
}
