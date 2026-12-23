// media_release.js — let go of a <video> that is no longer shown.
// Without load() the browser keeps the half-read request open, and a few of those stop ComfyUI (Windows) from sending any file at all.

export function releaseVideo(v) {
  try { v.pause(); v.removeAttribute("src"); v.load(); } catch { /* already gone */ }
}

const watched = new Map();   // video -> false until the first check, so a new one has time to be put on the page
let timer = 0;
function sweep() {
  for (const [v, checked] of watched) {
    if (v.isConnected || !checked) watched.set(v, true);
    else { watched.delete(v); releaseVideo(v); }
  }
  if (!watched.size) { clearInterval(timer); timer = 0; }
}

/** For a video that is built again on every redraw: released once it is not on the page (any more). */
export function releaseWhenRemoved(v) {
  watched.set(v, false);
  if (!timer) timer = setInterval(sweep, 1000);
}
