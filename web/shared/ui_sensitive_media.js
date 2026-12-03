// ui_sensitive_media.js — per-item "hide this" (눈가리기) for gallery thumbnails,
// shared by every node's gallery.
//
// Click the 👁 on a tile to blur it. The hidden set lives ONCE, server-side, behind
// /tj_shared/sensitive_media — the node galleries and the web twin read and write the
// same list, so hiding a picture in one place hides it everywhere. Keyed by
// "<subfolder>/<filename>".

const GET_URL = "/tj_shared/sensitive_media";

let cache = new Set();
let loaded = false;
let loadingPromise = null;
let revealAll = false;                       // session-only "peek", never persisted
// Privacy: ON = pictures marked hidden are left out of the gallery thumbnails entirely; OFF = every thumbnail is listed
// (marked ones blurred). One setting for all galleries, remembered (localStorage tj_gallery_privacy).
const PRIVACY_KEY = "tj_gallery_privacy";
let privacyOn = false;
try { privacyOn = localStorage.getItem(PRIVACY_KEY) === "1"; } catch { /* storage blocked */ }
export function isPrivacyOn() { return privacyOn; }
export function setPrivacy(on) {
  privacyOn = !!on;
  try { localStorage.setItem(PRIVACY_KEY, privacyOn ? "1" : "0"); } catch { /* storage blocked */ }
  repaintAll();
}
const painters = new Set();                  // render() of every live tile, for repaint-on-load

function repaintAll() {
  for (const p of painters) { try { p(); } catch {} }
}

export function ensureLoaded() {
  if (loaded) return Promise.resolve();
  if (loadingPromise) return loadingPromise;
  loadingPromise = fetch(GET_URL)
    .then((r) => r.json())
    .then((d) => { if (d && d.ok && Array.isArray(d.items)) cache = new Set(d.items); })
    .catch(() => {})
    .finally(() => { loaded = true; loadingPromise = null; repaintAll(); });
  return loadingPromise;
}

/** Force a re-fetch from the server (e.g. after the web twin changed the set). */
export function refreshSensitive() {
  loaded = false;
  return ensureLoaded();
}

export function mediaKey(filename, subfolder) {
  return `${subfolder || ""}/${filename}`;
}

export function isSensitive(key) {
  return cache.has(key);
}

/** Blurred right now = in the hidden set AND not peeking. */
export function isBlurred(key) {
  return !revealAll && cache.has(key);
}

export function isRevealAll() {
  return revealAll;
}
export function setRevealAll(on) {
  revealAll = !!on;
  repaintAll();
}

/** Header button that peeks at every hidden item at once; clicking again re-hides them. */
export function wireRevealButton(button) {
  // Privacy switch next to it (same look): ON removes the hidden pictures from the thumbnails, OFF lists them all.
  const priv = document.createElement("button");
  priv.type = "button";
  priv.style.cssText = button.style.cssText;
  priv.addEventListener("click", () => setPrivacy(!privacyOn));
  const syncPriv = () => {
    priv.textContent = privacyOn ? "🔒 Privacy ON" : "🔓 Privacy OFF";
    priv.title = privacyOn ? "Hidden pictures are left out of the thumbnails — click to list every thumbnail"
      : "Every thumbnail is listed (hidden ones blurred) — click to leave the hidden pictures out";
  };
  painters.add(syncPriv); syncPriv();
  if (button.parentNode) button.parentNode.insertBefore(priv, button);
  else queueMicrotask(() => { if (button.parentNode && !priv.parentNode) button.parentNode.insertBefore(priv, button); });
  const sync = () => {
    button.textContent = revealAll ? "🙈 Hide" : "👁 Show";
    button.title = revealAll ? "Hide the hidden items again" : "Temporarily show every hidden item";
  };
  button.addEventListener("click", () => setRevealAll(!revealAll));
  painters.add(sync);
  sync();
}

export function setSensitive(key, on) {
  // optimistic: flip locally + repaint now, then persist; revert on failure
  if (on) cache.add(key); else cache.delete(key);
  repaintAll();
  fetch(GET_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, on: !!on }),
  })
    .then((r) => r.json())
    .then((d) => { if (d && d.ok && Array.isArray(d.items)) { cache = new Set(d.items); repaintAll(); } })
    .catch(() => { if (on) cache.delete(key); else cache.add(key); repaintAll(); });
}

const EYE_CSS =
  "width:18px;height:18px;padding:0;border:none;line-height:1;" +
  "display:flex;align-items:center;justify-content:center;flex:none;" +
  "background:transparent;color:#fff;font-size:11px;cursor:pointer;" +
  "text-shadow:0 0 3px rgba(0,0,0,0.95)";

const CORNER_CSS = {
  tl: "top:2px;left:2px",
  tr: "top:2px;right:2px",
  bl: "bottom:2px;left:2px",
  br: "bottom:2px;right:2px",
};

/**
 * Build the 👁 toggle + blur scrim for one gallery tile, without positioning them.
 * Returns { eye, shade, render } — the caller places them.
 * `afterRender` runs on every render (e.g. an H3 tile re-blurring its hover <video>).
 */
export function makeSensitiveControl(media, key, afterRender) {
  ensureLoaded();

  const shade = document.createElement("div");
  // Plain dark scrim, NO backdrop-filter — over an animating backdrop (a hover-preview
  // <video>) it forces the GPU to re-tile every frame. The blur is a normal `filter` on
  // the media element instead.
  shade.style.cssText =
    "position:absolute;inset:0;z-index:2;background:rgba(12,14,20,0.55);" +
    "border-radius:inherit;transition:opacity .15s;cursor:pointer";

  const eye = document.createElement("button");
  eye.type = "button";
  eye.style.cssText = EYE_CSS;

  function render() {
    const marked = isSensitive(key);
    const blurred = isBlurred(key);
    shade.style.opacity = blurred ? "1" : "0";
    shade.style.pointerEvents = blurred ? "auto" : "none";
    media.style.filter = blurred ? "blur(14px)" : "";
    // ◯ (hidden) is drawn wider than ◍ (visible) in the same font size; 0.832 makes it the same ~17px width as ◍ at 20.6px.
    eye.style.fontSize = marked ? "calc(var(--tj-eye-fs, 11px) * 0.832)" : "var(--tj-eye-fs, 11px)";
    eye.textContent = marked ? "◯" : "◍";   // ◯ hidden / ◍ visible
    eye.title = marked ? "Reveal this item" : "Hide this item";
    if (afterRender) { try { afterRender(); } catch {} }
  }

  eye.addEventListener("click", (e) => {
    e.stopPropagation();
    e.preventDefault();
    setSensitive(key, !isSensitive(key));
    render();
    void (media.offsetWidth, shade.offsetWidth);   // force a synchronous repaint
  });
  shade.addEventListener("click", (e) => e.stopPropagation());   // swallow, don't reveal

  painters.add(render);
  render();
  return { eye, shade, render };
}

/**
 * Attach the 👁 toggle to a gallery tile at a corner, keeping `media` blurred while its
 * key is in the hidden set. `cell` must be position:relative. Call once per tile.
 */
export function attachSensitiveToggle(cell, media, key, corner = "br", afterRender, opts = {}) {
  const { eye, shade } = makeSensitiveControl(media, key, afterRender);
  if (opts.filter !== false) {
    // Privacy ON: the whole tile disappears while its picture is marked hidden (and not being peeked at). The H3 / LTX /
    // ITDA / H3-image cards pass an inner full-width wrapper as `cell`, so their whole card (its parent) is the tile.
    let saved = null;
    const apply = () => {
      const tile = (cell.style.width === "100%" && cell.parentElement) ? cell.parentElement : cell;
      if (!tile.isConnected) return;
      if (saved === null) saved = tile.style.display || "";
      tile.style.display = (privacyOn && !revealAll && cache.has(key)) ? "none" : saved;
    };
    painters.add(apply);
    setTimeout(apply, 0);
  }
  eye.style.cssText += `;position:absolute;${CORNER_CSS[corner] || CORNER_CSS.br};z-index:3`;
  // The tile grows with the gallery thumbnail size (Masonry / column count), so the eye grows with it: a container-query
  // size relative to the tile instead of a fixed 18px that gets tiny on big thumbnails and is hard to hit.
  cell.style.containerType = "inline-size";
  eye.style.width = "clamp(18px, 13cqw, 52px)"; eye.style.height = "clamp(18px, 13cqw, 52px)";
  eye.style.setProperty("--tj-eye-fs", "clamp(11px, 7cqw, 30px)");
  cell.appendChild(shade);
  cell.appendChild(eye);
  return eye;
}
