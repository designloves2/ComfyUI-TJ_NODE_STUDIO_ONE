// preview_bg.js — preview background switch, to check whether a result really has a transparent background.
// A small colour box sits in the preview's top-right row; clicking it opens a palette: a few fixed colours,
// a checkerboard (the square "transparent" pattern of Photoshop & co.), and the system colour picker.
// Only the preview's background changes — the image itself is untouched.
//
//   mountPreviewBg(previewBox, state, { persist, right = "32px", key = "previewBg", fallback = "#000" }) → button
//     The node appends the returned button to the preview box again whenever it rebuilds the box's children.
// State key (per node, default ""): previewBg — "" = the node's normal background, "checker", or "#rrggbb".

const CHECKER = {
  backgroundColor: "#ffffff",
  backgroundImage: "linear-gradient(45deg,#c8c8c8 25%,transparent 25%),linear-gradient(-45deg,#c8c8c8 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#c8c8c8 75%),linear-gradient(-45deg,transparent 75%,#c8c8c8 75%)",
  backgroundSize: "16px 16px",
  backgroundPosition: "0 0,0 8px,8px -8px,-8px 0",
};
const SWATCHES = ["#000000", "#ffffff", "#808080", "#ff0000", "#00ff00", "#0000ff", "#ff00ff", "#00ffff", "#ffff00", "#7612da"];

function paint(target, value, fallback) {
  const s = target.style;
  s.backgroundImage = ""; s.backgroundSize = ""; s.backgroundPosition = "";
  if (value === "checker") Object.assign(s, CHECKER);
  else s.background = value || fallback;
}
function paintSwatch(sw, value, fallback) {
  paint(sw, value, fallback);
  if (value === "checker") { sw.style.backgroundSize = "8px 8px"; sw.style.backgroundPosition = "0 0,0 4px,4px -4px,-4px 0"; }
}

export function mountPreviewBg(previewBox, state, { persist, right = "32px", key = "previewBg", fallback = "#000" } = {}) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.title = "Preview background (check transparency)";
  Object.assign(btn.style, {
    position: "absolute", top: "6px", right, zIndex: "6", width: "22px", height: "22px", padding: "0",
    border: "2px solid rgba(255,255,255,0.85)", borderRadius: "4px", cursor: "pointer", boxShadow: "0 0 0 1px rgba(0,0,0,0.6)",
  });
  const apply = () => { paint(previewBox, state[key], fallback); paintSwatch(btn, state[key], fallback); };
  const set = (v) => { state[key] = v; persist?.(); apply(); };

  let pop = null;
  const close = () => { pop?.remove(); pop = null; document.removeEventListener("pointerdown", outside, true); };
  const outside = (e) => { if (pop && !pop.contains(e.target) && e.target !== btn) close(); };

  btn.addEventListener("pointerdown", (e) => e.stopPropagation());   // no pan / drag on the preview
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (pop) { close(); return; }
    pop = document.createElement("div");
    Object.assign(pop.style, {
      position: "absolute", top: "32px", right, zIndex: "20", background: "#181818", border: "1px solid #2a2a2a",
      borderRadius: "8px", padding: "8px", display: "flex", flexDirection: "column", gap: "6px", width: "150px",
      boxShadow: "0 6px 18px rgba(0,0,0,0.5)",
    });
    pop.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    pop.addEventListener("wheel", (ev) => ev.stopPropagation());
    const grid = document.createElement("div");
    Object.assign(grid.style, { display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "4px" });
    const cell = (value, title) => {
      const c = document.createElement("button");
      c.type = "button"; c.title = title;
      Object.assign(c.style, { width: "24px", height: "24px", padding: "0", borderRadius: "4px", cursor: "pointer",
        border: (state[key] || "") === value ? "2px solid #7612da" : "1px solid #444" });
      paintSwatch(c, value, fallback);
      c.addEventListener("click", () => { set(value); close(); });
      return c;
    };
    SWATCHES.forEach(v => grid.appendChild(cell(v, v)));
    const row = document.createElement("div");
    Object.assign(row.style, { display: "flex", gap: "4px", alignItems: "center" });
    const chk = cell("checker", "Checkerboard (transparency)");
    const lbl = document.createElement("span");
    lbl.textContent = "Checkerboard"; Object.assign(lbl.style, { fontSize: "11px", color: "#dedede" });
    row.append(chk, lbl);
    const custom = document.createElement("input");
    custom.type = "color";
    custom.value = /^#[0-9a-f]{6}$/i.test(state[key] || "") ? state[key] : "#000000";
    custom.title = "Pick any colour";
    Object.assign(custom.style, { width: "100%", height: "24px", padding: "0", border: "1px solid #444", borderRadius: "4px", background: "none", cursor: "pointer" });
    custom.addEventListener("input", () => set(custom.value));
    const reset = document.createElement("button");
    reset.type = "button"; reset.textContent = "Default";
    Object.assign(reset.style, { fontSize: "11px", background: "#222", color: "#dedede", border: "1px solid #444", borderRadius: "4px", padding: "3px", cursor: "pointer" });
    reset.addEventListener("click", () => { set(""); close(); });
    pop.append(grid, row, custom, reset);
    previewBox.appendChild(pop);
    setTimeout(() => document.addEventListener("pointerdown", outside, true));
  });

  apply();
  btn._apply = apply;   // the node re-applies after switching modes
  return btn;
}
