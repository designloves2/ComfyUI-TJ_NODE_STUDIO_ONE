// ComfyUI-native "Generate Text" (TextGenerateV2 / TextGenerate) detail options, one set shared by every node.
// Stored in the browser (localStorage) so the H3 / LTX / Music / image nodes all send the same values.
//
//   nativeGenNode(clipRef, prompt, { images, maxLength })  → { class_type, inputs } for a queue graph
//   mountNativeLLMOptions(parent)                          → the settings block (put it in any LLM settings tab)

const KEY = "tj_native_llm_opts_v1";

export const NATIVE_LLM_DEFAULTS = {
  max_length: 2048,
  sampling: true,           // Sampling Mode: on / off
  temperature: 0.7,
  top_k: 64,
  top_p: 0.95,
  min_p: 0.05,
  repetition_penalty: 1.05,
  presence_penalty: 0,
  seed: 0,
  thinking: false,
  use_default_template: true,
  mtp: "auto",              // auto | on | off  (multi-token prediction)
  pad_color: "#000000",     // fill around reference pictures of another shape (H3 / LTX image analysis)
};

export function loadNativeLLMOpts() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { ...NATIVE_LLM_DEFAULTS, ...(o && typeof o === "object" ? o : {}) };
  } catch { return { ...NATIVE_LLM_DEFAULTS }; }
}
export function saveNativeLLMOpts(o) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...NATIVE_LLM_DEFAULTS, ...o })); } catch {}
}

// Is the new "Generate Text" node (TextGenerateV2) installed? Looked up once.
let _v2 = null;
function hasV2() {
  if (!_v2) _v2 = fetch("/object_info/TextGenerateV2").then(r => r.ok ? r.json() : {}).then(j => !!j?.TextGenerateV2).catch(() => false);
  return _v2;
}

/**
 * Build the text-generation node for a queue graph with the user's options.
 * @param clipRef  ["clipNodeId", 0]
 * @param opts.images  a node link (e.g. ["batch", 0]) for the image input, or null
 * @param opts.maxLength  overrides the saved max_length when given a number (> 0)
 * @param opts.system  system prompt (V2 only; otherwise the caller has already merged it into `prompt`)
 */
export async function nativeGenNode(clipRef, prompt, { images = null, maxLength = 0, system = "" } = {}) {
  const o = loadNativeLLMOpts();
  const v2 = await hasV2();
  const inputs = {
    clip: clipRef, prompt,
    max_length: maxLength > 0 ? Math.max(Number(maxLength), o.max_length) : o.max_length,
    thinking: !!o.thinking, use_default_template: !!o.use_default_template, mtp: o.mtp || "auto",
  };
  if (o.sampling) {
    inputs.sampling_mode = "on";
    inputs["sampling_mode.temperature"] = o.temperature;
    inputs["sampling_mode.top_k"] = o.top_k;
    inputs["sampling_mode.top_p"] = o.top_p;
    inputs["sampling_mode.min_p"] = o.min_p;
    inputs["sampling_mode.repetition_penalty"] = o.repetition_penalty;
    if (v2) inputs["sampling_mode.presence_penalty"] = o.presence_penalty;
    inputs["sampling_mode.seed"] = o.seed;
  } else {
    inputs.sampling_mode = "off";
  }
  if (v2) {
    if (images) inputs["images.image1"] = images;
    if (system) inputs.system_prompt = system;
    return { class_type: "TextGenerateV2", inputs };
  }
  if (images) inputs.image = images;
  if (system) inputs.system_prompt = system;
  return { class_type: "TextGenerate", inputs };
}

const ROWS = [
  ["max_length", "max_length", "int", "Maximum tokens to generate"],
  ["temperature", "temperature", "float", "Sampling temperature"],
  ["top_k", "top_k", "int", "Keep only the k most likely tokens"],
  ["top_p", "top_p", "float", "Nucleus sampling threshold"],
  ["min_p", "min_p", "float", "Drop tokens below this share of the top token"],
  ["repetition_penalty", "repetition_penalty", "float", "Penalty for repeated tokens (1 = off)"],
  ["presence_penalty", "presence_penalty", "float", "Penalty for tokens already present (needs the Generate Text V2 node)"],
  ["seed", "seed", "int", "Sampling seed"],
];

/** Settings block: all ComfyUI-native Generate Text options. Changes save at once. */
export function mountNativeLLMOptions(parent, { skip = [], padColor = true } = {}) {
  const o = loadNativeLLMOpts();
  const box = document.createElement("div");
  box.style.cssText = "display:flex;flex-direction:column;gap:6px;padding:8px;border:1px solid rgba(128,128,128,.35);border-radius:8px;margin-top:8px";
  const title = document.createElement("div");
  title.textContent = "ComfyUI native — Generate Text details";
  title.style.cssText = "font-weight:700;font-size:12px";
  const note = document.createElement("div");
  note.textContent = "Used whenever a node runs its LLM through ComfyUI's own Generate Text node (Image → Brief, Write, Translate, MusicMaker). Shared by every node.";
  note.style.cssText = "font-size:10px;opacity:.7;line-height:1.5";
  box.append(title, note);

  const save = () => saveNativeLLMOpts(o);
  const mk = (tag, css) => { const e = document.createElement(tag); if (css) e.style.cssText = css; return e; };
  const field = (labelText, tip, control) => {
    const w = mk("label", "display:flex;flex-direction:column;gap:2px;font-size:10.5px;flex:1;min-width:110px");
    w.title = tip || "";
    const t = mk("span"); t.textContent = labelText; w.append(t, control); return w;
  };
  const inputCss = "width:100%;box-sizing:border-box;padding:4px 6px;font-size:12px;border-radius:5px;border:1px solid rgba(128,128,128,.4);background:inherit;color:inherit";

  const grid = mk("div", "display:flex;flex-wrap:wrap;gap:6px");
  const numInputs = {};
  ROWS.forEach(([k, name, kind, tip]) => {
    if (skip.includes(k)) return;
    const i = mk("input", inputCss);
    i.type = "number"; i.step = kind === "int" ? "1" : "0.01"; i.value = String(o[k]);
    i.addEventListener("change", () => {
      const v = Number(i.value);
      if (!Number.isFinite(v)) { i.value = String(o[k]); return; }
      o[k] = kind === "int" ? Math.round(v) : v; if (k === "max_length") o[k] = Math.max(1, o[k]); save();
    });
    numInputs[k] = i;
    grid.appendChild(field(name, tip, i));
  });
  box.appendChild(grid);

  const sel = (opts, cur, cb) => {
    const s = mk("select", inputCss);
    opts.forEach(([v, l]) => { const e = document.createElement("option"); e.value = v; e.textContent = l; s.appendChild(e); });
    s.value = cur; s.addEventListener("change", () => cb(s.value)); return s;
  };
  const chk = (text, cur, tip, cb) => {
    const w = mk("label", "display:flex;align-items:center;gap:6px;font-size:11px;flex:1;min-width:150px");
    w.title = tip || "";
    const c = mk("input"); c.type = "checkbox"; c.checked = !!cur; c.addEventListener("change", () => cb(c.checked));
    const t = mk("span"); t.textContent = text; w.append(c, t); return w;
  };
  const dim = () => { ["temperature", "top_k", "top_p", "min_p", "repetition_penalty", "presence_penalty", "seed"].filter(k => numInputs[k]).forEach(k => { numInputs[k].disabled = !o.sampling; numInputs[k].style.opacity = o.sampling ? "1" : ".45"; }); };
  const row = mk("div", "display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end");
  row.append(
    field("Sampling Mode", "on = sample with the values below, off = greedy", sel([["on", "on"], ["off", "off"]], o.sampling ? "on" : "off", v => { o.sampling = v === "on"; save(); dim(); })),
    field("mtp", "Multi-token prediction", sel([["auto", "auto"], ["on", "on"], ["off", "off"]], o.mtp, v => { o.mtp = v; save(); })),
    chk("thinking", o.thinking, "Let the model think before answering", v => { o.thinking = v; save(); }),
    chk("use_default_template", o.use_default_template, "Wrap the prompt in the model's chat template", v => { o.use_default_template = v; save(); }),
  );
  box.appendChild(row);
  // Pad color: a color chip; clicking it opens a full palette (hue left to right, white → pure color → black top to bottom, gray strip
  // at the bottom) to click or drag on, plus a typed hex code (#rgb / #rrggbb).
  const W = 240, H = 224, GRAY = 16;   // square popup next to the chip
  const pal = mk("canvas", "position:absolute;left:0;bottom:32px;z-index:20;width:240px;height:240px;border-radius:6px;border:1px solid #666;box-shadow:0 6px 24px rgba(0,0,0,.6);cursor:crosshair;touch-action:none;display:none");
  pal.width = W; pal.height = H + GRAY;
  const g = pal.getContext("2d", { willReadFrequently: true });
  const grad = (x0, y0, x1, y1, stops) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((col, i) => gr.addColorStop(i / (stops.length - 1), col));
    return gr;
  };
  g.fillStyle = grad(0, 0, W, 0, ["#f00", "#ff0", "#0f0", "#0ff", "#00f", "#f0f", "#f00"]); g.fillRect(0, 0, W, H);
  g.fillStyle = grad(0, 0, 0, H, ["#fff", "rgba(255,255,255,0)", "rgba(0,0,0,0)", "#000"]); g.fillRect(0, 0, W, H);
  g.fillStyle = grad(0, 0, W, 0, ["#000", "#fff"]); g.fillRect(0, H, W, GRAY);

  const now = mk("button", "width:26px;height:26px;flex:none;padding:0;border-radius:5px;cursor:pointer;border:1px solid rgba(128,128,128,.7)");
  now.type = "button"; now.title = "Choose a color";
  const away = (e) => { if (e.target !== pal && e.target !== now) openPal(false); };   // a click elsewhere closes it
  const openPal = (on) => {
    pal.style.display = on ? "block" : "none";
    if (on) document.addEventListener("pointerdown", away, true); else document.removeEventListener("pointerdown", away, true);
  };
  now.addEventListener("click", (e) => { e.preventDefault(); openPal(pal.style.display === "none"); });
  const hex = mk("input", inputCss + ";width:100px;font-family:monospace");
  hex.type = "text"; hex.maxLength = 7; hex.placeholder = "#000000";
  const show = () => { now.style.background = o.pad_color; hex.value = o.pad_color; };
  const setPad = (v) => { o.pad_color = v; show(); save(); };
  const pick = (e) => {
    const r = pal.getBoundingClientRect();
    const x = Math.max(0, Math.min(W - 1, Math.floor((e.clientX - r.left) / r.width * W)));
    const y = Math.max(0, Math.min(H + GRAY - 1, Math.floor((e.clientY - r.top) / r.height * (H + GRAY))));
    // the very edges give pure black / white
    if (y >= H && (x === 0 || x === W - 1)) return setPad(x ? "#ffffff" : "#000000");
    setPad("#" + [...g.getImageData(x, y, 1, 1).data.slice(0, 3)].map(n => n.toString(16).padStart(2, "0")).join(""));
  };
  pal.addEventListener("pointerdown", (e) => { e.preventDefault(); pal.setPointerCapture?.(e.pointerId); pick(e); });
  pal.addEventListener("pointermove", (e) => { if (e.buttons & 1) pick(e); });
  pal.addEventListener("pointerup", () => openPal(false));   // picked: close again
  hex.addEventListener("change", () => {
    let v = hex.value.trim().replace(/^#?/, "#").toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(v)) v = "#" + [...v.slice(1)].map(ch => ch + ch).join("");
    if (/^#[0-9a-f]{6}$/.test(v)) setPad(v); else show();
  });
  show();
  const hexRow = mk("div", "position:relative;display:flex;align-items:center;gap:6px");
  hexRow.append(now, hex, pal);
  const padBox = mk("div", "display:flex;flex-direction:column;gap:4px;font-size:10.5px");
  padBox.title = "Fills the space around pictures of a different shape, so none is cut";
  const padLabel = mk("span"); padLabel.textContent = "Pad color (H3 · LTX reference images)";
  padBox.append(padLabel, hexRow);
  if (padColor) box.appendChild(padBox);   // only image analysis pads pictures: not shown under Translation
  const reset = mk("button", "align-self:flex-start;font-size:11px;padding:3px 10px;border-radius:5px;cursor:pointer");
  reset.type = "button"; reset.textContent = "Reset to defaults";
  reset.addEventListener("click", () => { saveNativeLLMOpts(NATIVE_LLM_DEFAULTS); box.replaceWith(mountNativeLLMOptions(null, { skip, padColor })); });
  box.appendChild(reset);
  dim();
  if (parent) parent.appendChild(box);
  return box;
}
