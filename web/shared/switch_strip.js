// switch_strip.js — the on / off options above SEED as one row of icon buttons (Film Grain, Camera Prompt, Turbo Mode,
// CodecOPSD) instead of a stack of text + capsule rows. A lit button is on; the tooltip says what it does.
// Every screen shows them in the same order; one that does nothing there is greyed out (show: false, or no part given).
// CodecOPSD is for H3 video only, so image screens have three.
//   const b = iconSwitch("grain", "Grain", onClick);  b.set({ on, usable, show, note, title });
//   seedWrap.appendChild(switchStrip(grainCtl, cameraCtl, turboToggle));   // each has .el (the button) and maybe .opts
const BRAND = "#7612DA";
const T = { bg2: "#181818", border: "#2a2a2a", muted: "#8a8a8a", ok: "#7fd18b" };

const PATHS = {
  grain: '<g fill="currentColor" stroke="none"><circle cx="5" cy="6" r="1.5"/><circle cx="12" cy="4" r="1"/><circle cx="19" cy="7" r="1.6"/><circle cx="8" cy="12" r="1"/><circle cx="14.5" cy="11" r="1.7"/><circle cx="4" cy="18" r="1.2"/><circle cx="11" cy="18.5" r="1.6"/><circle cx="19" cy="17" r="1.1"/></g>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  turbo: '<path d="M13 2 5 13.5h6L10 22l9-12h-6.5z"/>',
  codec: '<path d="M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3"/><rect x="8" y="8" width="8" height="8" rx="1"/>',
};

const ORDER = ["grain", "camera", "turbo", "codec"];
const LABELS = { grain: "Grain", camera: "Camera", turbo: "Turbo", codec: "CodecOPSD" };
const NAMES = { grain: "Film Grain", camera: "Camera Prompt", turbo: "Turbo Mode", codec: "CodecOPSD" };
const NOT_HERE = {
  grain: "for images only (videos: Postprocess → Add Grain)",
  camera: "for image generation only",
  turbo: "not used on this screen",
  codec: "MiniMax H3 Reference to Video only",
};

export function iconSwitch(kind, label, onClick) {
  const el = document.createElement("button");
  el.type = "button";
  el.dataset.tjSwitch = kind;
  el.style.cssText = "flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;"
    + "padding:5px 2px;border-radius:7px;font-family:inherit;transition:background .15s;box-sizing:border-box;";
  const svg = document.createElement("span");
  svg.style.cssText = "display:flex;height:18px;";
  svg.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${PATHS[kind] || ""}</svg>`;
  const cap = document.createElement("span");
  cap.style.cssText = "font-size:9px;line-height:1.2;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
  cap.textContent = label;
  el.append(svg, cap);
  el.addEventListener("click", () => { if (!el.disabled) onClick(); });
  return { el, set({ on = false, usable = true, show = true, note = "", title = "" }) {
    if (!show) { on = false; usable = false; note = ""; title = `${NAMES[kind] || label}: ${NOT_HERE[kind] || "not used on this screen"}`; }
    el.disabled = !usable;
    el.setAttribute("aria-pressed", String(!!on));
    el.setAttribute("aria-label", label);
    el.style.background = on ? BRAND : T.bg2;
    el.style.border = `1px solid ${on ? BRAND : T.border}`;
    el.style.color = on ? "#fff" : T.muted;
    el.style.opacity = usable ? "1" : "0.4";
    el.style.cursor = usable ? "pointer" : "not-allowed";
    cap.textContent = note || label;
    el.title = title;
  } };
}

export function switchStrip(...parts) {
  const wrap = document.createElement("div");
  wrap.style.cssText = "display:flex;flex-direction:column;gap:4px;flex-shrink:0;";
  const row = document.createElement("div");
  row.style.cssText = "display:flex;gap:4px;";
  const list = parts.filter(Boolean);
  for (const kind of ORDER) {
    let p = list.find(x => x.el.dataset.tjSwitch === kind);
    if (!p && kind === "codec") continue;
    if (!p) { p = iconSwitch(kind, LABELS[kind], () => {}); p.set({ show: false }); }
    row.appendChild(p.el);
  }
  // settings that show only while that switch is on: above the icons, so the icons stay where they are when one opens
  for (const p of list) if (p.opts) wrap.appendChild(p.opts);
  wrap.appendChild(row);
  return wrap;
}
