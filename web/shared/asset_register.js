// asset_register.js — "📦 To Asset": register the result on screen straight into the Asset Library
// (name / category / sub-category popup). Every image node uses this one button.
import { C } from "../minimax/core_minimax.js";
import { reflib, reflibError, CATEGORIES, loadCategories, mentionName } from "./reflib_api.js";
import { el, btn, fieldStyle } from "./reflib_dom.js";

const LAST_KEY = "tj_asset_register_category";

/** getResult() => { url, filename? , im? } of the picture on screen, or null. */
export function assetRegisterButton(getResult, style = {}) {
  const b = btn("📦 To Asset", (e) => {
    e?.stopPropagation?.();
    openAssetRegister(getResult());
  }, { fontSize: "11px", padding: "3px 10px", borderRadius: "12px", flexShrink: "0", ...style });
  b.title = "Register this result in the Asset Library";
  return b;
}

export function openAssetRegister(result) {
  const ov = el("div", { style: { position: "fixed", inset: "0", background: "rgba(0,0,0,0.75)", zIndex: "100060",
    display: "flex", alignItems: "center", justifyContent: "center" } });
  const box = el("div", { style: { background: C.bg1, border: `1px solid ${C.border}`, borderRadius: "10px", padding: "14px",
    width: "min(820px, 96vw)", maxHeight: "92vh", overflowY: "auto", display: "flex", flexDirection: "column", gap: "10px", color: C.text, fontSize: "12px" } });
  const close = () => { document.removeEventListener("keydown", onKey, true); ov.remove(); };
  const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  document.addEventListener("keydown", onKey, true);
  ov.addEventListener("mousedown", (e) => { if (e.target === ov) close(); });
  ov.append(box);
  document.body.append(ov);

  box.append(el("div", { text: "📦 Register in the Asset Library", style: { color: "#fff", fontSize: "14px", fontWeight: "700" } }));
  if (!result?.url) {
    box.append(el("div", { text: "No result image yet — generate first." }), btn("Close", close));
    return;
  }

  const filename = result.filename || result.im?.filename || "result.png";
  const preview = el("img", { src: result.url, style: { width: "100%", height: "min(520px, 66vh)", objectFit: "contain", background: "#000", borderRadius: "6px" } });
  const info = el("div", { style: { color: C.muted, fontSize: "11px" } });
  preview.addEventListener("load", () => { info.textContent = `${filename} · ${preview.naturalWidth} × ${preview.naturalHeight}`; });
  const name = el("input", { type: "text", style: { ...fieldStyle } });
  name.value = mentionName(filename.replace(/\.[^.]+$/, ""));
  const mention = el("div", { style: { color: C.muted, fontSize: "11px" } });
  const category = el("select", { style: { ...fieldStyle } });
  const sub = el("input", { type: "text", placeholder: "sub-category (folder, optional)", style: { ...fieldStyle } });
  sub.setAttribute("list", "tj-asset-subs");
  const subList = el("datalist", { id: "tj-asset-subs" });
  const tags = el("input", { type: "text", placeholder: "tag1, tag2", style: { ...fieldStyle } });
  const note = el("textarea", { placeholder: "memo (optional)", rows: 4, style: { ...fieldStyle, resize: "vertical" } });
  // sub-categories already used in the chosen category are offered while typing
  const fillSubs = () => subList.replaceChildren(...[...new Set(taken.filter(a => a.category === category.value && a.subcategory).map(a => a.subcategory))].sort().map(v => el("option", { value: v })));
  category.addEventListener("change", () => fillSubs());
  const status = el("div", { style: { color: C.muted, fontSize: "11px", minHeight: "14px" } });

  const fill = () => {
    const last = localStorage.getItem(LAST_KEY);
    category.replaceChildren(...CATEGORIES.map(c => el("option", { value: c, text: c })));
    category.value = CATEGORIES.includes(last) ? last : "etc";
  };
  fill();
  loadCategories().then(fill);

  // A name already in the library is warned about and not registered: @name must point at one asset.
  let taken = [];
  const refreshTaken = () => reflib.list().then(r => { if (r.ok) taken = r.assets || []; });
  const clash = () => {
    const n = mentionName(name.value).toLowerCase();
    return n && taken.find(a => String(a.name).toLowerCase() === n);
  };
  // Numbered names (Face19) get the number after the highest one in use; other names get _2, _3, …
  const freeName = () => {
    const typed = mentionName(name.value);
    const num = typed.match(/^(.*?\D)(\d+)$/);
    if (num && !/_$/.test(num[1])) {
      const low = num[1].toLowerCase();
      let max = 0, base = num[1];
      for (const a of taken) {
        const m = String(a.name).match(/^(.*?\D)(\d+)$/);
        if (m && m[1].toLowerCase() === low) { base = m[1]; max = Math.max(max, Number(m[2])); }
      }
      return `${base}${max + 1}`;
    }
    const base = typed.replace(/_\d+$/, "");
    const used = new Set(taken.map(a => String(a.name).toLowerCase()));
    let i = 2; while (used.has(`${base}_${i}`.toLowerCase())) i++;
    return `${base}_${i}`;
  };
  const warn = () => {
    mention.textContent = name.value.trim() ? `In a prompt: @${mentionName(name.value)}` : "";
    const a = clash();
    status.style.color = a ? C.err : C.muted;
    status.textContent = a ? `⚠ The name "${a.name}" is already used (#${a.id}, ${a.category}). Try "${freeName()}".` : "";
    name.style.borderColor = a ? C.err : C.border;
    return !!a;
  };
  name.addEventListener("input", warn);
  refreshTaken().then(() => { warn(); fillSubs(); });

  const save = btn("Register", async () => {
    if (!name.value.trim()) { status.textContent = "Type a name."; return; }
    save.disabled = true;
    await refreshTaken();                       // the library may have changed since the popup opened
    if (warn()) { save.disabled = false; return; }
    status.textContent = "Registering…";
    try {
      const res = await fetch(result.url);
      if (!res.ok) throw new Error(`could not read the image (${res.status})`);
      const blob = await res.blob();
      const r = await reflib.upload(new File([blob], filename, { type: blob.type || "image/png" }),
        { category: category.value, subcategory: sub.value.trim(), name: name.value.trim() });
      if (!r.ok) throw new Error(reflibError(r));
      // The server returns the existing asset for a picture it already holds: say so and leave it untouched.
      if (r.duplicate) {
        save.disabled = false; status.style.color = C.err;
        status.textContent = `⚠ This picture is already registered as "${r.asset?.name}" (#${r.asset?.id}, ${r.asset?.category}). Nothing was changed.`;
        return;
      }
      const list = tags.value.split(",").map(t => t.trim()).filter(Boolean);
      if (r.asset?.id && (list.length || note.value.trim())) {
        const u = await reflib.update(r.asset.id, { name: name.value.trim(), category: category.value, subcategory: sub.value.trim(), tags: list, note: note.value.trim() });
        if (!u.ok) throw new Error(`Registered as #${r.asset.id}, but tags/note were not saved — ${reflibError(u)}`);
      }
      localStorage.setItem(LAST_KEY, category.value);
      status.textContent = `Registered${r.asset?.id ? ` as #${r.asset.id}` : ""} in "${category.value}".`;
      setTimeout(close, 1100);
    } catch (e) {
      save.disabled = false; status.style.color = C.err; status.textContent = e.message || String(e);
    }
  }, { background: C.lime, color: "#fff", border: "none", fontWeight: "700" });

  const lab = (t) => el("div", { text: t, style: { fontWeight: "700", marginTop: "4px" } });
  const column = (extra, ...kids) => el("div", { style: { display: "flex", flexDirection: "column", gap: "6px", minWidth: "0", ...extra } }, ...kids);
  box.append(el("div", { style: { display: "flex", gap: "14px", flexWrap: "wrap" } },
      column({ flex: "1 1 340px" }, preview, info),
      column({ flex: "1 1 300px" }, lab("Name"), name, mention, lab("Category"), category, lab("Sub-category"), sub, subList, lab("Tags"), tags, lab("Note"), note, status)),
    el("div", { style: { display: "flex", justifyContent: "flex-end", gap: "8px" } }, btn("Cancel", close), save));
}
