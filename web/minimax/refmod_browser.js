// refmod_browser.js — the "Mods" tab of the Asset screen: the saved RefMods (ComfyUI-MiniMaxH3Mod) in a list with a filter,
// details, and Use / Delete. The list comes from that pack's /refmods/library; Delete moves the file to
// user/tj_refmod_trash (only inside models/refmods). New mods are made with the pack's own Create nodes.
import { C } from "./core_minimax.js";
import { el, btn } from "../shared/reflib_dom.js";
import { listRefMods, deleteRefMod, listPreviews, previewsOf, importRefMod, REFMOD_REPO } from "./refmod.js";
import { openRegisterDialog } from "./refmod_create.js";

const KINDS = ["all", "image", "video", "audio", "bundle"];

/** @param o.onUse (mod) => void — "Use in RefMod" (the node adds it to its RefMod slots) */
export function mountRefModBrowser({ onUse, getState } = {}) {
  const S = { previews: {}, mods: [], installed: true, kind: "all", query: "", name: null, armed: false, loaded: false };
  let armTimer = null;

  const head = (text) => el("div", { text, style: { padding: "6px 9px", fontWeight: "700", color: C.muted, borderBottom: `1px solid ${C.border}`, flexShrink: "0" } });
  const box = (title) => {
    const body = el("div", { style: { flex: "1", minHeight: "0", overflowY: "auto", padding: "6px" } });
    const e = el("div", { style: { display: "flex", flexDirection: "column", minHeight: "0", background: C.bg1, border: `1px solid ${C.border}`, borderRadius: "8px", overflow: "hidden" } }, head(title), body);
    return { box: e, body };
  };
  const kinds = box("Type"), list = box("RefMods"), view = box("Details");
  const msg = el("div", { style: { minHeight: "16px", fontSize: "11px", color: C.muted, padding: "0 4px" } });
  const say = (t, err = false) => { msg.textContent = t || ""; msg.style.color = err ? C.err : C.ok; };

  const root = el("div", { style: { display: "none", flexDirection: "column", gap: "6px", flex: "1", minHeight: "0" } },
    el("div", { style: { display: "grid", gridTemplateColumns: "190px 1fr 1.2fr", gap: "8px", flex: "1", minHeight: "0" } }, kinds.box, list.box, view.box), msg);

  const shown = () => S.mods.filter(m => (S.kind === "all" || m.kind === S.kind)
    && (!S.query || `${m.name} ${m.concept || ""} ${m.description || ""}`.toLowerCase().includes(S.query)));
  const current = () => S.mods.find(m => m.name === S.name) || null;

  const ICON = { image: "🖼", video: "🎞", audio: "🔊" };
  const tile = (size, kind, url, label) => {
    const box = el("div", { title: label || kind, style: { width: size + "px", height: size + "px", flexShrink: "0", borderRadius: "5px", overflow: "hidden", position: "relative",
      background: C.bg1, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: Math.round(size / 2.6) + "px" } });
    if (kind === "audio" || !url) box.textContent = ICON[kind] || "◻";
    else box.append(el("img", { src: url, style: { width: "100%", height: "100%", objectFit: "cover" } }));
    if (kind === "video") box.append(el("div", { text: "▶", style: { position: "absolute", right: "2px", bottom: "1px", fontSize: "10px", color: "#fff", textShadow: "0 0 3px #000" } }));
    return box;
  };
  function thumbStrip(pv) {
    const wrap = el("div", { style: { display: "flex", gap: "3px", flexShrink: "0" } });
    if (!pv.length) { wrap.append(tile(44, "", null, "no preview")); return wrap; }
    pv.slice(0, 3).forEach(p => wrap.append(tile(44, p.kind, p.url, p.label)));
    if (pv.length > 3) wrap.append(el("div", { text: `+${pv.length - 3}`, style: { alignSelf: "center", fontSize: "10px", opacity: "0.8" } }));
    return wrap;
  }

  function drawKinds() {
    kinds.body.replaceChildren();
    for (const k of KINDS) {
      const n = k === "all" ? S.mods.length : S.mods.filter(m => m.kind === k).length;
      const on = S.kind === k;
      const r = el("div", { style: { padding: "6px 9px", borderRadius: "6px", cursor: "pointer", display: "flex", justifyContent: "space-between",
        background: on ? C.lime : "transparent", color: on ? "#fff" : C.text } }, el("span", { text: k === "all" ? "All" : k }), el("span", { text: String(n) }));
      r.addEventListener("click", () => { S.kind = k; drawKinds(); drawList(); });
      kinds.body.appendChild(r);
    }
    if (getState) kinds.body.appendChild(el("div", { style: { marginTop: "10px" } },
      btn("＋ Register mod", () => openRegisterDialog({ getState, onDone: reload }), { width: "100%", background: C.lime, color: "#fff", border: `1px solid ${C.lime}`, fontWeight: "700" })));
    const fileIn = el("input", { type: "file", accept: ".safetensors", multiple: true, style: { display: "none" } });
    fileIn.addEventListener("change", async () => {
      for (const f of [...fileIn.files]) {
        say(`Importing ${f.name}…`);
        let r = await importRefMod(f).catch(e => ({ ok: false, error: e.message }));
        if (r.exists && confirm(`"${f.name}" already exists. Replace it?`)) r = await importRefMod(f, true).catch(e => ({ ok: false, error: e.message }));
        if (!r.ok) { say(r.exists ? `${f.name}: kept the existing file` : `${f.name}: ${r.error}`, true); continue; }
      }
      fileIn.value = ""; await reload();
    });
    kinds.body.appendChild(el("div", { style: { marginTop: "6px" } }, fileIn,
      btn("⇪ Import mod file", () => fileIn.click(), { width: "100%" })));
    kinds.body.appendChild(el("div", { text: "Register: pick library assets (images / videos / audio) and save them as a mod. Delete moves a mod to the trash. Advanced options: the pack's own Create H3 RefMod nodes.",
      style: { marginTop: "10px", padding: "6px 9px", fontSize: "10px", lineHeight: "1.5", color: C.muted } }));
  }

  function drawList() {
    list.body.replaceChildren();
    if (!S.installed) {
      list.body.appendChild(el("div", { style: { padding: "14px", color: C.muted, lineHeight: "1.6" },
        html: `ComfyUI-MiniMaxH3Mod is not installed (or ComfyUI was not restarted after installing it).<br>Run <b>install_requirements.bat</b>, or clone <a href="${REFMOD_REPO}" target="_blank" style="color:${C.lime}">the repo</a> into custom_nodes and restart ComfyUI.` }));
      return;
    }
    const rows = shown();
    if (!rows.length) list.body.appendChild(el("div", { text: S.mods.length ? "No mod matches." : "No RefMods yet.", style: { padding: "14px", color: C.muted } }));
    for (const m of rows) {
      const on = m.name === S.name;
      const pv = previewsOf(S.previews, m);
      const r = el("div", { style: { padding: "7px 9px", borderRadius: "6px", cursor: "pointer", marginBottom: "4px", display: "flex", gap: "8px", alignItems: "center",
        background: on ? C.lime : C.bg2, color: on ? "#fff" : C.text, border: `1px solid ${on ? C.lime : C.border}` } },
        thumbStrip(pv),
        el("div", { style: { minWidth: "0", flex: "1" } },
          el("div", { text: m.name, style: { fontWeight: "700", wordBreak: "break-all" } }),
          el("div", { text: `${m.kind}${m.tokens ? " · " + m.tokens + " tokens" : ""}${m.concept && m.concept !== "generic" && m.concept !== "bundle" ? " · " + m.concept : ""}`,
            style: { fontSize: "10px", opacity: "0.8" } })));
      r.addEventListener("click", () => { S.name = m.name; resetArm(); drawList(); drawView(); });
      list.body.appendChild(r);
    }
  }

  function resetArm() { S.armed = false; clearTimeout(armTimer); }

  function drawView() {
    view.body.replaceChildren();
    const m = current();
    if (!m) { view.body.appendChild(el("div", { text: "Pick a mod.", style: { padding: "14px", color: C.muted } })); return; }
    const line = (k, v) => v === undefined || v === null || v === "" ? null : el("div", { style: { display: "flex", gap: "8px", padding: "2px 0", fontSize: "11px" } },
      el("div", { text: k, style: { width: "80px", flexShrink: "0", color: C.muted } }), el("div", { text: String(v), style: { wordBreak: "break-all" } }));
    view.body.append(
      el("div", { text: m.name, style: { fontSize: "14px", fontWeight: "700", marginBottom: "6px", wordBreak: "break-all" } }),
      ...[line("Type", m.kind), line("Tokens", m.tokens), line("Latent", m.shape ? m.shape.join(" x ") : ""), line("Concept", m.concept),
      line("Description", m.description), line("Config", m.config ? "saved config inside" : ""), line("File", m.path)].filter(Boolean));
    const pv = previewsOf(S.previews, m);
    if (pv.length) {
      const grid = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "8px", margin: "4px 0 8px" } });
      for (const p of pv) {
        if (p.kind === "audio") {
          grid.append(el("div", { style: { display: "flex", flexDirection: "column", gap: "3px", width: "100%" } },
            el("div", { text: `🔊 ${p.label}`, style: { fontSize: "10px", color: C.muted, wordBreak: "break-all" } }),
            el("audio", { src: p.url, controls: true, preload: "metadata", style: { width: "100%", height: "32px" } })));
        } else {
          // detail view keeps the picture's own proportions (the list shows small squares)
          const t = el("div", { title: p.label, style: { position: "relative", display: "inline-block", cursor: "zoom-in", lineHeight: "0" } },
            el("img", { src: p.url, style: { display: "block", maxWidth: "240px", maxHeight: "240px", width: "auto", height: "auto", borderRadius: "6px", border: `1px solid ${C.border}` } }));
          if (p.kind === "video") t.append(el("div", { text: "▶", style: { position: "absolute", right: "6px", bottom: "6px", fontSize: "14px", color: "#fff", textShadow: "0 0 4px #000", lineHeight: "1" } }));
          t.addEventListener("click", () => window.open(p.url, "_blank"));
          grid.append(el("div", { style: { display: "flex", flexDirection: "column", gap: "2px", maxWidth: "240px" } }, t,
            el("div", { text: p.label, style: { fontSize: "9px", color: C.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } })));
        }
      }
      view.body.append(grid);
    } else view.body.append(el("div", { text: "No preview saved (made outside this node). New mods registered here keep thumbnails and an audio player.", style: { fontSize: "10px", color: C.muted, margin: "2px 0 8px" } }));
    const useBtn = btn("Use in RefMod", () => { onUse?.(m); say(`${m.name} added to the RefMod slots.`); }, { background: C.lime, color: "#fff", border: `1px solid ${C.lime}`, fontWeight: "700" });
    const del = btn("Delete", async () => {
      if (!S.armed) {
        S.armed = true; del.style.background = C.err; del.style.color = "#fff"; del.textContent = "Move to trash? Click again";
        armTimer = setTimeout(() => { resetArm(); drawView(); }, 5000);
        return;
      }
      resetArm();
      const r = await deleteRefMod(m.path).catch(e => ({ ok: false, error: e.message }));
      say(r.ok ? `${m.name} moved to user/tj_refmod_trash` : `Delete failed: ${r.error}`, !r.ok);
      if (r.ok) { S.name = null; await reload(); }
      else drawView();
    }, { color: C.err, borderColor: C.err });
    view.body.appendChild(el("div", { style: { display: "flex", gap: "8px", marginTop: "12px" } }, ...(onUse ? [useBtn] : []), del));
  }

  async function reload() {
    const [d, pv] = await Promise.all([listRefMods(true), listPreviews(true)]);
    S.previews = pv;
    S.mods = d.mods; S.installed = d.installed; S.loaded = true;
    if (S.name && !current()) S.name = null;
    drawKinds(); drawList(); drawView();
    say(d.installed ? `${d.mods.length} RefMod${d.mods.length === 1 ? "" : "s"}` : "");
  }

  drawKinds(); drawList(); drawView();
  return {
    el: root, reload,
    setQuery: (q) => { S.query = String(q || "").toLowerCase(); drawList(); },
    show: (on) => { root.style.display = on ? "flex" : "none"; },
  };
}
