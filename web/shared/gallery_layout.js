// Grid / Masonry switch for the image galleries and the image gallery picker.
//
// Grid keeps the gallery's own CSS grid untouched. Masonry turns the same element into a 1px-row
// grid: every tile is measured at its real height (so original aspect ratios and any caption are
// kept) and given a row span of that height, which makes the grid's auto-placement drop each tile
// into the shortest column. The column count follows the width (auto-fill, minmax(colMin, 1fr)).
// Tiles added, removed or finished loading, and width changes, re-measure on the next frame.
const KEY = "tj_gallery_layout";
const EVENT = "tj-gallery-layout";
const SIZE_KEY = "tj_gallery_thumb";   // one thumbnail size (px, tile width) shared by every gallery, grid and masonry
export const THUMB_MIN = 80, THUMB_MAX = 480;

/** The thumbnail width the user chose (null = never chose: each gallery keeps its own default). */
export function getThumbSize() {
  try {
    const v = parseInt(localStorage.getItem(SIZE_KEY), 10);
    return Number.isFinite(v) ? Math.min(THUMB_MAX, Math.max(THUMB_MIN, v)) : null;
  } catch { return null; }
}
function setThumbSize(v) {
  try { localStorage.setItem(SIZE_KEY, String(v)); } catch { /* not remembered in a private window */ }
  window.dispatchEvent(new Event(EVENT));
}

export function getGalleryLayout(key = KEY, fallback = "grid") {
  try { const v = localStorage.getItem(key); return v === "masonry" || v === "grid" ? v : fallback; } catch { return fallback; }
}

function setGalleryLayout(mode, key = KEY) {
  try { localStorage.setItem(key, mode); } catch { /* private window: the choice just isn't remembered */ }
  window.dispatchEvent(new Event(EVENT));
}

/**
 * A tile's media box (sized by padding-top) that takes the media's own ratio in Masonry and keeps
 * `gridRatio` in Grid. Call with the <img> that loads into it.
 */
export function ratioBox(box, img, gridRatio = "150%") {
  if (!document.getElementById("tj-ratio-box-css")) {
    const st = document.createElement("style"); st.id = "tj-ratio-box-css";
    st.textContent = '[data-tj-layout="masonry"] [data-tj-ratio]{padding-top:var(--tj-r)!important}';
    document.head.appendChild(st);
  }
  box.style.paddingTop = gridRatio;
  box.style.setProperty("--tj-r", gridRatio);
  box.dataset.tjRatio = "1";
  img.addEventListener("load", () => { if (img.naturalWidth) box.style.setProperty("--tj-r", `${(img.naturalHeight / img.naturalWidth) * 100}%`); });
}

/** The nearest ancestor (or the element itself) that actually scrolls vertically. */
function scrollerOf(node) {
  for (let n = node; n && n.nodeType === 1; n = n.parentElement) {
    const o = getComputedStyle(n).overflowY;
    if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}

/**
 * Runs `fn` (which rebuilds the grid, e.g. after "Load more") and keeps the reader where they were: the scroll
 * position is put back as soon as the rebuilt content is tall enough again (thumbnails load over a moment).
 * Gives up as soon as the user scrolls, or after 3 seconds.
 */
export function keepScroll(node, fn) {
  const restore = scrollKeeper(node);
  fn();
  restore();
}

/** Remembers where the reader is now; the returned function puts them back (for rebuilds that are async). */
export function scrollKeeper(node) {
  const sc = scrollerOf(node);
  const top = sc ? sc.scrollTop : 0;
  return () => {
  if (!sc || !top) return;
  let done = false;
  const stop = () => { done = true; for (const e of ["wheel", "pointerdown", "touchstart", "keydown"]) sc.removeEventListener(e, stop); };
  for (const e of ["wheel", "pointerdown", "touchstart", "keydown"]) sc.addEventListener(e, stop, { passive: true });
  const until = performance.now() + 3000;
  const step = () => {
    if (done) return;
    sc.scrollTop = top;
    if (performance.now() < until && Math.abs(sc.scrollTop - top) > 1) setTimeout(step, 50); else if (performance.now() < until) setTimeout(step, 200); else stop();
  };
  step();
  };
}

/**
 * grid: the gallery's tile container. topRow: where the toggle button goes (before `before`, else last).
 * colMin: minimum tile width in masonry. like: a sibling button whose look the toggle copies.
 */
export function mountGalleryLayout(grid, topRow, { colMin = 120, before = null, like = null, key = KEY, fallback = "grid" } = {}) {
  const original = {
    cols: grid.style.gridTemplateColumns, rows: grid.style.gridAutoRows,
    colGap: grid.style.columnGap, rowGap: grid.style.rowGap, gap: grid.style.gap,
  };
  const gap = parseFloat(grid.style.gap) || 6;
  let mode = getGalleryLayout(key, fallback);
  let frame = 0;

  const btn = document.createElement("button");
  btn.type = "button";
  if (like) btn.style.cssText = like.style.cssText;
  else btn.style.cssText = "cursor:pointer;font-family:inherit;font-size:12px;padding:5px 10px;border-radius:6px;border:none;background:#2a2a3a;color:#fff;";
  btn.addEventListener("click", () => setGalleryLayout(mode === "grid" ? "masonry" : "grid", key));
  if (before && before.parentNode === topRow) topRow.insertBefore(btn, before); else topRow.appendChild(btn);

  // Thumbnail size slider — the same value in every gallery, saved at once.
  const sizeWrap = document.createElement("label");
  sizeWrap.title = "Thumbnail size (same in every gallery, remembered)";
  sizeWrap.style.cssText = "display:flex;align-items:center;gap:4px;font-size:11px;color:#aaa;flex-shrink:0";
  const sizeIcon = document.createElement("span"); sizeIcon.textContent = "🔍";
  const size = document.createElement("input");
  size.type = "range"; size.min = String(THUMB_MIN); size.max = String(THUMB_MAX); size.step = "10";
  size.style.cssText = "width:110px;accent-color:#7612DA;cursor:pointer";
  size.addEventListener("input", () => setThumbSize(parseInt(size.value, 10)));
  sizeWrap.append(sizeIcon, size);
  topRow.insertBefore(sizeWrap, btn);

  function relayout() {
    frame = 0;
    if (mode !== "masonry" || !grid.clientWidth) return;
    // Measuring shrinks every tile for a moment, which would clamp the scroll position to the top: keep it.
    const sc = scrollerOf(grid), top = sc ? sc.scrollTop : 0;
    const tiles = [...grid.children];
    tiles.forEach(t => { t.style.alignSelf = "start"; t.style.gridRowEnd = "span 1"; });
    const heights = tiles.map(t => t.offsetHeight);
    tiles.forEach((t, i) => { t.style.gridRowEnd = `span ${Math.max(1, Math.ceil(heights[i])) + gap}`; });
    if (sc && sc.scrollTop !== top) sc.scrollTop = top;
  }
  const schedule = () => { if (mode === "masonry" && !frame) frame = requestAnimationFrame(relayout); };

  function apply() {
    mode = getGalleryLayout(key, fallback);
    grid.dataset.tjLayout = mode;
    const px = getThumbSize();
    if (document.activeElement !== size) size.value = String(px ?? colMin);
    btn.textContent = mode === "masonry" ? "▦ Grid" : "▤ Masonry";
    btn.title = mode === "masonry" ? "Switch to the regular grid" : "Switch to masonry (original ratios, no gaps)";
    if (mode === "masonry") {
      grid.style.gridTemplateColumns = `repeat(auto-fill, minmax(${px ?? colMin}px, 1fr))`;
      grid.style.gridAutoRows = "1px";
      grid.style.columnGap = `${gap}px`;
      grid.style.rowGap = "0";
      schedule();
    } else {
      grid.style.gridTemplateColumns = px ? `repeat(auto-fill, minmax(${px}px, 1fr))` : original.cols;
      grid.style.gridAutoRows = original.rows;
      grid.style.columnGap = original.colGap;
      grid.style.rowGap = original.rowGap;
      grid.style.gap = original.gap;
      [...grid.children].forEach(t => { t.style.alignSelf = ""; t.style.gridRowEnd = ""; });
    }
  }

  new ResizeObserver(schedule).observe(grid);
  new MutationObserver(schedule).observe(grid, { childList: true });
  grid.addEventListener("load", schedule, true);
  window.addEventListener(EVENT, apply);
  apply();
}
