// ui_video_picker_minimax.js — pick a rendered clip as a reference video.
//
// A reference video is almost always something this node made a moment ago, so browsing
// the output folder beats hunting for the file on disk and re-uploading a copy of it.
// The chosen clip is copied into ComfyUI's input folder, because that is the only place
// the loader nodes can read from.
import { mountGalleryLayout, ratioBox } from "../shared/gallery_layout.js";
import { C, BRAND, el, API, loadState } from "./core_minimax.js";
import { api } from "../../../scripts/api.js";
import { getClipLastFrame } from "./api_minimax.js";
import { galleryPageSize, fetchFirst, mergeUnique, loadMoreButton } from "../shared/gallery_more.js";

/**
 * Open the picker. `onPick(inputFilename, clipItem)` receives the name of the copy in
 * input/ and the chosen clip's list entry.
 *
 * opts.mode: "video" (default) copies the whole clip as a reference video;
 *            "frame" copies only the clip's last frame, to seed a continuation.
 *
 * Hover plays the clip muted — with a wall of near-identical takes, a still first frame
 * is not enough to tell them apart.
 */
export function openVideoGalleryPicker(onPick, opts = {}) {
  const frameMode = opts.mode === "frame";
  const box = el("div", { style: {
    background: "#0e0e0e", border: `1px solid ${C.border}`, borderRadius: "10px",
    width: "860px", maxWidth: "94%", height: "80vh",
    display: "flex", flexDirection: "column", overflow: "hidden",
    boxShadow: "0 16px 50px rgba(0,0,0,0.65)",
  }});
  const head = el("div", { style: {
    display: "flex", alignItems: "center", gap: "8px", padding: "10px 12px",
    borderBottom: `1px solid ${C.border}`, flexShrink: "0",
  }}, [el("div", { text: frameMode ? "🖼 Pick a clip to continue from" : "🎞 Pick a reference video", style: {
    color: "#fff", fontSize: "13px", fontWeight: "700", flex: "1" } })]);
  const grid = el("div", { style: {
    padding: "12px", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))",
    gap: "10px", overflowY: "auto", flex: "1 1 auto", minHeight: "0",
  }});
  const status = el("div", { text: "loading…", style: {
    padding: "8px 12px", fontSize: "11px", color: C.muted, flexShrink: "0",
    borderTop: `1px solid ${C.border}` } });
  box.append(head, grid, status);

  const ov = el("div", { style: {
    position: "fixed", inset: "0", zIndex: "100050", display: "flex",
    alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.72)",
  }}, [box]);
  const close = () => ov.remove();
  ov.addEventListener("mousedown", (e) => { if (e.target === ov) close(); });
  head.appendChild(el("button", { type: "button", text: "Close", style: {
    cursor: "pointer", fontFamily: "inherit", fontSize: "11px", padding: "4px 10px",
    borderRadius: "6px", background: "transparent", color: C.err,
    border: `1px solid ${C.border}`,
  }, onclick: close }));
  document.body.appendChild(ov);
  mountGalleryLayout(grid, head, { colMin: 170, before: head.lastChild, key: "tj_gallery_layout_video_picker", fallback: "masonry" });

  (async () => {
    let items = [], total = 0;
    const sf = opts.subfolder != null ? `&subfolder=${encodeURIComponent(opts.subfolder)}` : "";
    const fetchPage = async (offset, limit) => {
      const r = await api.fetchApi(`${API}/videos?offset=${offset}&limit=${limit}${sf}`);
      return r.json();
    };
    const pageSize = galleryPageSize(loadState());
    try {
      ({ rows: items, total } = await fetchFirst(fetchPage, "videos", pageSize));
    } catch (e) {
      status.textContent = `Could not read the gallery: ${e?.message || e}`;
      return;
    }
    if (!items.length) { status.textContent = "No rendered clips yet."; return; }
    const setStatus = () => {
      status.textContent = `${items.length} clips${items.length < total ? ` · ${items.length} / ${total} loaded` : ""} · hover to preview`;
    };
    setStatus();

    const addCell = (it) => {
      const url = `/view?filename=${encodeURIComponent(it.filename)}` +
                  `&subfolder=${encodeURIComponent(it.subfolder || "")}&type=output`;
      const cell = el("div", { style: {
        border: `1px solid ${C.border}`, borderRadius: "8px", overflow: "hidden",
        cursor: "pointer", background: "#000",
      }});
      // Portrait box sized by padding (not the media's own size, which is unknown until it loads).
      // A still picture per card; the <video> exists only while the pointer is over the card, so
      // "Load All" does not open hundreds of decoders.
      const box = el("div", { style: { position: "relative", width: "100%", height: "0" } });
      const fill = { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", objectFit: "contain", display: "block" };
      const still = el("img", { src: `/minimax_h3_one/thumb?filename=${encodeURIComponent(it.filename)}&subfolder=${encodeURIComponent(it.subfolder || "")}`, loading: "lazy", style: fill });
      ratioBox(box, still);
      box.appendChild(still);
      let vid = null;
      cell.addEventListener("mouseenter", () => {
        cell.style.borderColor = BRAND;
        if (vid) return;
        vid = el("video", { src: url, muted: "", playsInline: "", loop: "", style: fill });
        vid.muted = true; box.appendChild(vid); vid.play().catch(() => {});
      });
      cell.addEventListener("mouseleave", () => {
        cell.style.borderColor = C.border;
        if (vid) { vid.pause(); vid.removeAttribute("src"); vid.load(); vid.remove(); vid = null; }
      });

      // ⓘ — resolution / frames / duration / seed / prompt, from the clip's saved sidecar.
      const m = it.meta || {};
      const dur = m.durationSeconds || (m.frames && (m.fps || 24) ? m.frames / (m.fps || 24) : m.seconds) || 0;
      const infoBits = [
        m.w && m.h ? `${m.w}×${m.h}` : null,
        m.frames ? `${m.frames}f` : null,
        dur ? `${Number(dur).toFixed(1)}s` : null,
        (m.fps ? `${Number(m.fps).toFixed(0)}fps` : null),
        m.seed != null ? `seed ${m.seed}` : null,
      ].filter(Boolean).join("  ·  ");
      const promptTxt = it.prompt || m.prompt || "";
      const infoBtn = el("div", { text: "ⓘ", title: "Details", style: {
        position: "absolute", top: "4px", right: "4px", zIndex: "4", width: "18px", height: "18px",
        borderRadius: "50%", background: "rgba(0,0,0,0.72)", color: "#fff", fontSize: "11px",
        display: "flex", alignItems: "center", justifyContent: "center", cursor: "help" } });
      const infoPanel = el("div", { style: {
        position: "absolute", inset: "0", zIndex: "5", background: "rgba(0,0,0,0.9)", color: "#e6e6e6",
        padding: "8px", fontSize: "10px", lineHeight: "1.5", overflow: "auto", display: "none" } });
      infoPanel.append(
        el("div", { text: it.filename, style: { fontWeight: "700", wordBreak: "break-all", marginBottom: "3px" } }),
        el("div", { text: infoBits || "no saved metadata", style: { color: "#9ac7ff", marginBottom: "4px" } }),
        el("div", { text: promptTxt ? (promptTxt.length > 320 ? promptTxt.slice(0, 320) + "…" : promptTxt) : "(no prompt saved)",
          style: { color: promptTxt ? "#cfcfcf" : "#888", whiteSpace: "pre-wrap" } }),
      );
      infoBtn.addEventListener("mouseenter", () => { infoPanel.style.display = "block"; });
      infoPanel.addEventListener("mouseleave", () => { infoPanel.style.display = "none"; });
      infoPanel.addEventListener("click", e => e.stopPropagation());

      cell.style.position = "relative";
      cell.append(box, infoBtn, infoPanel, el("div", { text: it.filename, title: it.filename, style: {
        fontSize: "9.5px", color: C.muted, padding: "4px 5px",
        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }));

      cell.addEventListener("click", async () => {
        status.textContent = frameMode ? "reading last frame…" : "copying to input…";
        try {
          let name;
          if (frameMode) {
            name = await getClipLastFrame(it.filename, it.subfolder || "");
          } else {
            const r = await api.fetchApi(`${API}/copy_to_input`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ filename: it.filename, subfolder: it.subfolder || "", type: "output" }),
            });
            const d = await r.json();
            if (!r.ok || !d.filename) throw new Error(d.error || "copy failed");
            name = d.filename;
          }
          close();
          onPick(name, it);
        } catch (e) {
          status.textContent = `Could not use that clip: ${e?.message || e}`;
        }
      });
      grid.appendChild(cell);
    };

    // The button sits after the last cell; it is removed and re-added after every page.
    let moreBtn = null;
    const updateMore = () => {
      moreBtn?.remove(); moreBtn = null;
      if (items.length >= total) return;
      const take = async (size) => {
        const d = await fetchPage(items.length, size);
        const fresh = mergeUnique(items, d.videos || []).slice(items.length);
        items = items.concat(fresh);
        total = (d.videos || []).length ? Number(d.total) || items.length : items.length;
        fresh.forEach(addCell);
        setStatus();
        return fresh.length;
      };
      moreBtn = loadMoreButton(
        async () => { await take(pageSize); updateMore(); },
        async () => { while (items.length < total && grid.isConnected) if (!await take(300)) break; updateMore(); });
      grid.appendChild(moreBtn);
    };
    items.forEach(addCell);
    updateMore();
  })();
}
