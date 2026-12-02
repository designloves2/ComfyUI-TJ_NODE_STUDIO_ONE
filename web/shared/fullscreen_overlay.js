// fullscreen_overlay.js — makes a node's gallery overlay fill the whole browser window.
// The overlays are created as children of the node's root (position:absolute; inset:0), so they are only as big as
// the node. When one is shown it is moved to <body> and pinned to the viewport (position:fixed); it keeps the node's
// data-tj-node / data-tj-theme so Node Skin colours and per-node settings still apply. Nothing in it closes when
// the user clicks outside of it (there is no "outside" any more).
//
//   root.appendChild(galleryOv.el); fullscreenOverlay(galleryOv.el, root);
// Keyboard: P / p opens the gallery of the node the mouse is over (its 🖼 Gallery button, so the node does whatever
// its own button does); Esc closes it (each node already handles Esc). Ignored while typing in a field, with
// Ctrl / Alt / Cmd held, or while a gallery is already open. The key is swallowed only when it opened a gallery —
// ComfyUI's own "P" (pin nodes) still works everywhere else.
let hoverRoot = null, keysInstalled = false;
function installKeys() {
  if (keysInstalled) return;
  keysInstalled = true;
  window.addEventListener("keydown", (e) => {
    if (e.key !== "p" && e.key !== "P") return;
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (!hoverRoot || !hoverRoot.isConnected) return;
    if (document.querySelector("[data-tj-gallery-open]")) return;
    const btn = [...hoverRoot.querySelectorAll("button")].find(b => (b.title || "").startsWith("Gallery"));
    if (!btn) return;
    e.preventDefault(); e.stopPropagation();
    btn.click();
  }, true);
}

export function fullscreenOverlay(ov, root) {
  if (!ov || ov.__tjFull) return;
  ov.__tjFull = true;
  if (root) { installKeys(); root.addEventListener("pointerenter", () => { hoverRoot = root; }); root.addEventListener("pointerleave", () => { if (hoverRoot === root) hoverRoot = null; }); }
  const apply = () => {
    if (ov.style.display === "none") { ov.removeAttribute("data-tj-gallery-open"); return; }
    ov.setAttribute("data-tj-gallery-open", "1");
    if (ov.parentNode !== document.body) {
      for (const a of ["data-tj-node", "data-tj-theme"]) {
        const v = root?.getAttribute?.(a) || root?.closest?.(`[${a}]`)?.getAttribute(a);
        if (v) ov.setAttribute(a, v);
      }
      document.body.appendChild(ov);
    }
    // keep the overlay's own z-index (9997 / 9998): the big-picture viewers and dialogs the galleries open are
    // fixed elements with higher values (10000 and up) and must stay above it.
    Object.assign(ov.style, { position: "fixed", inset: "0", borderRadius: "0", width: "100vw", height: "100vh" });
  };
  new MutationObserver(apply).observe(ov, { attributes: true, attributeFilter: ["style"] });
}
