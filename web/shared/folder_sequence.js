// folder_sequence.js — "Folder Sequence": run every image of a folder through a node's panel, one at a time,
// at its own size (no batch resize, only one image in memory/VRAM at a time). Not a ComfyUI node: the page
// uploads image N to input/, puts it in the node's input slot, runs the node's normal Generate, waits for it,
// then goes on with N+1.
//
// Shared by every node that wants it. The node gives:
//   mountFolderSequence(parent, state, { persist, runOne, isBusy, title })
//     runOne(image, info) → Promise  puts `image` (LoadImage name, already uploaded to input/tj_folder_seq/) in the
//                                     input slot and runs one Generate; throws on failure.
//                                     info = { index, total, baseName, width, height, target: { w, h } }
//                                     width/height = the original size; target = the size to produce: the original,
//                                     or scaled down so the long edge = Limit when it is larger (never scaled up).
//     The uploaded copy is deleted again after each image (/tj_shared/folder_seq/discard).
//     isBusy() → bool                 true while the node is generating on its own (Start is refused then)
// State keys: folderSeqOn (bool) — section open; folderSeqLimit (px, long edge safety limit, default 2048).

const EXT = /\.(png|jpe?g|webp|bmp|tiff?)$/i;
const C = { brand: "#7612DA", bg1: "#141414", bg2: "#181818", border: "#2a2a2a", text: "#dedede", muted: "#8a8a8a", err: "#ff6b6b", ok: "#7bd88f" };
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function h(tag, props = {}, kids = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "style") Object.assign(e.style, v);
    else if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e[k] = v;
  }
  for (const c of [].concat(kids)) if (c) e.appendChild(c);
  return e;
}
const btn = (text, onclick, bg = C.bg2) => h("button", { type: "button", text, onclick, style: {
  cursor: "pointer", background: bg, color: bg === C.bg2 ? C.text : "#fff", border: `1px solid ${C.border}`,
  borderRadius: "6px", padding: "6px 10px", fontSize: "11px", fontFamily: "inherit" } });

export const folderImageFiles = (files) =>
  [...files].filter(f => EXT.test(f.name)).sort((a, b) => collator.compare(a.webkitRelativePath || a.name, b.webkitRelativePath || b.name));

export function limitSize(w, h, limit) {
  const L = Math.max(w, h);
  if (!(limit > 0) || L <= limit) return { w, h };
  const k = limit / L;
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

async function imageSize(file) {
  const bmp = await createImageBitmap(file);          // decodes this one image only
  const out = { width: bmp.width, height: bmp.height };
  bmp.close?.();
  return out;
}

async function uploadSeq(file) {
  const fd = new FormData();
  fd.append("image", file);
  fd.append("subfolder", "tj_folder_seq");
  fd.append("type", "input");
  fd.append("overwrite", "true");
  const r = await fetch("/upload/image", { method: "POST", body: fd });
  if (!r.ok) throw new Error(`upload failed (${r.status})`);
  const d = await r.json();
  return { name: d.name, image: d.subfolder ? `${d.subfolder}/${d.name}` : d.name };
}

async function discardSeq(name) {
  try {
    await fetch("/tj_shared/folder_seq/discard", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ filename: name }) });
  } catch {}
}

export function mountFolderSequence(parent, state, { persist, runOne, isBusy = () => false, title = "📁 Folder Sequence" }) {
  let files = [], running = false, stopReq = false, failed = [];

  const box = h("div", { style: { display: "flex", flexDirection: "column", gap: "6px", padding: "8px",
    background: C.bg1, border: `1px solid ${state.folderSeqOn ? C.brand : C.border}`, borderRadius: "8px" } });
  const onChk = h("input", { type: "checkbox", checked: !!state.folderSeqOn, style: { accentColor: C.brand, margin: "0" } });
  const body = h("div", { style: { display: state.folderSeqOn ? "flex" : "none", flexDirection: "column", gap: "6px" } });
  onChk.addEventListener("change", () => {
    state.folderSeqOn = onChk.checked; persist?.();
    body.style.display = onChk.checked ? "flex" : "none";
    box.style.borderColor = onChk.checked ? C.brand : C.border;
  });
  box.appendChild(h("label", { style: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "700", color: "#fff" } },
    [onChk, h("span", { text: title })]));

  const picker = h("input", { type: "file", multiple: true, style: { display: "none" } });
  picker.setAttribute("webkitdirectory", "");
  const info = h("div", { text: "No folder picked.", style: { fontSize: "10px", color: C.muted, lineHeight: "1.5", wordBreak: "break-all" } });
  const startIn = h("input", { type: "number", min: "1", value: "1", title: "Start from image number", style: {
    width: "56px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`, borderRadius: "6px", padding: "5px", fontSize: "11px" } });
  if (!(state.folderSeqLimit > 0)) state.folderSeqLimit = 2048;
  const limitIn = h("input", { type: "number", min: "256", max: "16384", step: "64", value: String(state.folderSeqLimit), title: "Long edge limit in pixels", style: {
    width: "72px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`, borderRadius: "6px", padding: "5px", fontSize: "11px" } });
  limitIn.addEventListener("change", () => {
    const v = Math.round(parseFloat(limitIn.value));
    state.folderSeqLimit = v >= 256 ? Math.min(v, 16384) : 2048;
    limitIn.value = String(state.folderSeqLimit); persist?.();
  });
  const prog = h("div", { text: "", style: { fontSize: "13px", fontWeight: "700", color: "#fff", minHeight: "16px" } });
  const bar = h("div", { style: { height: "4px", background: C.brand, width: "0%", borderRadius: "2px", transition: "width .2s" } });
  const log = h("div", { style: { fontSize: "10px", color: C.err, lineHeight: "1.5", maxHeight: "80px", overflowY: "auto", whiteSpace: "pre-wrap" } });

  picker.addEventListener("change", () => {
    files = folderImageFiles(picker.files || []);
    const dir = (picker.files?.[0]?.webkitRelativePath || "").split("/")[0];
    info.textContent = files.length ? `${dir ? dir + " — " : ""}${files.length} images (${files[0].name} … ${files[files.length - 1].name})` : "No images (png, jpg, jpeg, webp, bmp, tiff) in that folder.";
    startIn.max = String(Math.max(1, files.length));
    prog.textContent = files.length ? `0 / ${files.length}` : ""; bar.style.width = "0%"; log.textContent = ""; failed = [];
    picker.value = "";
  });

  const pickBtn = btn("📂 Pick folder", () => picker.click());
  const startBtn = btn("▶ Start", () => start(), C.brand);
  const stopBtn = btn("■ Stop", () => { stopReq = true; stopBtn.disabled = true; stopBtn.textContent = "Stopping after this image…"; });
  stopBtn.disabled = true;

  body.append(
    h("div", { text: "Runs the images of a folder one at a time with the prompt and settings above. Each image goes into Image 1 and the result keeps the image's own size (an image whose long edge is over the Limit is scaled down to it). Results are saved under the image's file name.", style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
    h("div", { style: { display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" } }, [pickBtn, h("span", { text: "Start at", style: { fontSize: "10px", color: C.muted } }), startIn]),
    h("div", { style: { display: "flex", gap: "6px", alignItems: "center" } }, [h("span", { text: "Limit (long edge)", style: { fontSize: "10px", color: C.muted } }), limitIn, h("span", { text: "px", style: { fontSize: "10px", color: C.muted } })]),
    info, h("div", { style: { display: "flex", gap: "6px" } }, [startBtn, stopBtn]), prog,
    h("div", { style: { height: "4px", background: C.bg2, borderRadius: "2px", overflow: "hidden" } }, [bar]), log, picker,
  );
  box.appendChild(body);
  parent.appendChild(box);

  async function start() {
    if (running) return;
    if (!files.length) { info.textContent = "Pick a folder first."; info.style.color = C.err; return; }
    info.style.color = C.muted;
    if (isBusy()) { prog.textContent = "The node is busy — wait for the current run to finish."; return; }
    const total = files.length;
    let i = Math.min(Math.max(1, parseInt(startIn.value, 10) || 1), total) - 1;
    running = true; stopReq = false; failed = []; log.textContent = "";
    startBtn.disabled = true; pickBtn.disabled = true; stopBtn.disabled = false; stopBtn.textContent = "■ Stop";
    let done = 0;
    try {
      for (; i < total; i++) {
        if (stopReq) break;
        const f = files[i];
        prog.textContent = `${i + 1} / ${total}  ·  ${f.name}`;
        bar.style.width = `${(i / total) * 100}%`;
        try {
          const { width, height } = await imageSize(f);
          const target = limitSize(width, height, state.folderSeqLimit);
          const up = await uploadSeq(f);
          try {
            await runOne(up.image, { index: i, total, baseName: f.name.replace(/\.[^.]+$/, ""), width, height, target });
          } finally { await discardSeq(up.name); }
          done++;
        } catch (err) {
          if (err?.message === "cancelled") { stopReq = true; break; }
          failed.push(`${f.name}: ${err?.message || err}`);
          log.textContent = `Skipped (${failed.length}):\n` + failed.join("\n");
        }
        startIn.value = String(Math.min(i + 2, total));
      }
    } finally {
      running = false; startBtn.disabled = false; pickBtn.disabled = false; stopBtn.disabled = true; stopBtn.textContent = "■ Stop";
      const stopped = stopReq && i < total;
      bar.style.width = `${(Math.min(i, total) / total) * 100}%`;
      prog.textContent = `${stopped ? "Stopped" : "Done"} — ${Math.min(i, total)} / ${total}  ·  ${done} ok${failed.length ? `, ${failed.length} skipped` : ""}`;
    }
  }
  return { el: box, isRunning: () => running, stop: () => { stopReq = true; } };
}
