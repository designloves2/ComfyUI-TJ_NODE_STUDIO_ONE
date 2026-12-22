// What this PC cannot run is not selectable: mode tabs, buttons and dropdown entries whose node pack is missing
// are greyed out with "설치 필요". Nothing saved is changed. While the node runs on RunningHub only the local-only items
// (RH_LOCAL) are checked: installed here = marked with a green dot (that job runs on this GPU), missing = greyed out.
// (The H3 left panel has its own checks in one_node_minimax_h3.js.)

const SEEDVR2 = ["SeedVR2LoadDiTModel", "SeedVR2LoadVAEModel", "SeedVR2VideoUpscaler"];
// node key -> button label (exact text) -> node classes it needs
const BUTTONS = {
  krea2: { IDENTITY: ["Krea2EditModelPatch", "Krea2EditGroundedEncode"], EDIT: ["Krea2EfficientEdit", "Krea2EditModelPatch", "Krea2EditGroundedEncode"], UPSCALE: SEEDVR2, "Enhance OFF": ["TJ_EnhancedKSampler"] },
  zimage: { CONTROLNET: ["AIO_Preprocessor"], "FACE REDRAW": ["FaceDetailer", "UltralyticsDetectorProvider"], UPSCALE: SEEDVR2 },
  anima: { "DEPTH CONTROL": ["DepthAnythingV2Preprocessor"], UPSCALE: SEEDVR2 },
  qwen21: { UPSCALE: SEEDVR2, Outpaint: ["ImagePadKJ"] },
  qwen2511: { UPSCALE: SEEDVR2, Outpaint: ["ImagePadKJ"] },
  klein: { Outpaint: ["ImagePadKJ"] },
  sdxl: { SEEDVR2 },
};
// dropdown entries (any studio node)
const OPTIONS = [
  [/^RTX VSR/, ["RTXVideoSuperResolution"]],
  [/^FlashVSR VSR/, ["FlashVSRInitPipe", "FlashVSRNodeAdv"]],
  [/^ReCaVSR$/, ["ReCaVSRLoader", "ReCaVSRUpscale"]],
  [/^TaoMate-RefVSR$/, ["TaoMateUpsamplerLoader", "TaoMateVSRPrepare", "TaoMateVSRSampling"]],
  [/^SolAttn$/, ["SolAttnPatch"]],
];

const RH_LOCAL = /^(TJ_H3_|TJLatentUpscaleTiledMP|TJ_SkinRetouch|TJ_MotionSmooth|TJ_FilmGrain|ReCaVSR|TaoMate|CodecOPSD|Krea2EfficientEdit|TJ_NODE_Krea2UnetLoaderGGUF)/;
const missing = (names) => {
  const reg = window.LiteGraph?.registered_node_types;
  if (!reg || !Object.keys(reg).length) return [];
  return names.filter(n => !reg[n]);
};
const rootOf = (el) => el.closest("[data-tj-node], [data-tj-theme]");
const keyOf = (root) => root.dataset.tjNode || root.dataset.tjTheme;
const onRunningHub = (root) => keyOf(root) === "minimax_h3"
  ? root.dataset.tjRh === "1" : localStorage.getItem("tj_rh_" + keyOf(root)) === "1";

function lock(el, need) {
  if (!!need === !!el.dataset.needInstall) return;
  if (need) {
    el.dataset.needInstall = need; el.dataset.needTitle = el.title; el.title = need;
    el.style.opacity = "0.4"; el.style.cursor = "not-allowed";
  } else {
    el.title = el.dataset.needTitle || ""; delete el.dataset.needInstall;
    el.style.opacity = ""; el.style.cursor = "pointer";
  }
}

function mark() {
  for (const root of document.querySelectorAll("[data-tj-node], [data-tj-theme]")) {
    const key = keyOf(root), cloud = onRunningHub(root);
    const rules = BUTTONS[key];
    if (rules) for (const b of root.querySelectorAll("button")) {
      const names = rules[b.textContent.trim()];
      if (!names) continue;
      const miss = missing(cloud ? names.filter(n => RH_LOCAL.test(n)) : names);
      lock(b, miss.length ? "설치 필요: " + miss.join(", ") : "");
    }
    for (const o of root.querySelectorAll("option")) {
      const text = o.dataset.needText || o.textContent;
      let names = OPTIONS.find(([re]) => re.test(text))?.[1];
      // GGUF files need their loader pack. Only in lists that mix them with .safetensors (model pickers):
      // a GGUF-only list is the LLM one, which runs on llama.cpp and needs no loader node.
      if (/\.gguf$/i.test(o.value) && [...(o.closest("select")?.options || [])].some(x => /\.safetensors$/i.test(x.value)))
        names = [key === "krea2" ? "TJ_NODE_Krea2UnetLoaderGGUF" : "UnetLoaderGGUF"];
      if (!names) continue;
      const miss = missing(cloud ? names.filter(n => RH_LOCAL.test(n)) : names);
      const tag = cloud && !miss.length && names.some(n => RH_LOCAL.test(n));
      if (tag) { o.title = LOCAL; o.dataset.localTag = "1"; }
      else if (o.dataset.localTag) { o.title = ""; delete o.dataset.localTag; }
      if (!!miss.length === !!o.dataset.needText) continue;
      if (miss.length) { o.dataset.needText = o.textContent; o.disabled = true; o.textContent += " — 설치 필요: " + miss.join(", "); }
      else { o.textContent = o.dataset.needText; delete o.dataset.needText; o.disabled = false; }
    }
  }
}

// A native <select> cannot colour one character of an entry, so a list that has "Local Backend" entries is drawn
// here when opened: same entries, plus a flat green dot. The closed box and the change event stay the select's own.
const LOCAL = "Local Backend";
function openDotList(select) {
  const rect = select.getBoundingClientRect(), css = getComputedStyle(select);
  const scale = rect.height / (select.offsetHeight || rect.height);
  const shade = document.createElement("div");
  shade.style.cssText = "position:fixed;inset:0;z-index:100000;";
  const list = document.createElement("div");
  list.style.cssText = `position:fixed;left:${rect.left}px;min-width:${rect.width}px;max-height:45vh;overflow:auto;` +
    `background:${css.backgroundColor};color:${css.color};border:1px solid #555;border-radius:6px;padding:3px 0;` +
    `font:${parseFloat(css.fontSize) * scale}px ${css.fontFamily};box-shadow:0 6px 20px rgba(0,0,0,0.6);`;
  if (rect.bottom > window.innerHeight * 0.55) list.style.bottom = `${window.innerHeight - rect.top}px`;
  else list.style.top = `${rect.bottom}px`;
  for (const o of select.options) {
    const row = document.createElement("div");
    row.textContent = o.textContent;
    row.title = o.title;
    row.style.cssText = "display:flex;align-items:center;gap:8px;padding:4px 10px;white-space:nowrap;" +
      (o.disabled ? "opacity:0.4;cursor:not-allowed;" : "cursor:pointer;") + (o.selected ? "background:rgba(255,255,255,0.12);" : "");
    if (o.title === LOCAL) {
      const dot = document.createElement("span");
      dot.style.cssText = "flex-shrink:0;width:0.6em;height:0.6em;border-radius:50%;background:#9be15d;";
      row.appendChild(dot);
    }
    if (!o.disabled) {
      row.onmouseenter = () => { row.style.filter = "brightness(1.5)"; };
      row.onmouseleave = () => { row.style.filter = ""; };
      row.onclick = () => { shade.remove(); if (select.value !== o.value) { select.value = o.value; select.dispatchEvent(new Event("change", { bubbles: true })); } };
    }
    list.appendChild(row);
  }
  shade.onpointerdown = (e) => { if (e.target === shade) shade.remove(); };
  shade.appendChild(list);
  document.body.appendChild(shade);
}
document.addEventListener("mousedown", (e) => {
  const select = e.target.closest?.("select");
  if (!select || select.disabled || ![...select.options].some((o) => o.title === LOCAL)) return;
  e.preventDefault();
  openDotList(select);
}, true);

let timer = 0;
const later = () => { clearTimeout(timer); timer = setTimeout(mark, 150); };
window.addEventListener("tj-rh-changed", later);
document.addEventListener("pointerover", later, true);   // before the first click on a freshly drawn node
document.addEventListener("click", (e) => {
  const locked = e.target.closest?.("[data-need-install]");
  if (locked) { e.preventDefault(); e.stopImmediatePropagation(); alert(locked.dataset.needInstall); return; }
  later();
}, true);
