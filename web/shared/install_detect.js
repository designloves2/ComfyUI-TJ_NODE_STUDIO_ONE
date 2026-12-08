// What this PC cannot run is not selectable: mode tabs, buttons and dropdown entries whose node pack is missing
// are greyed out with "설치 필요". Nothing saved is changed, and nothing is locked while the node runs on RunningHub.
// (The H3 left panel has its own checks in one_node_minimax_h3.js.)

const SEEDVR2 = ["SeedVR2LoadDiTModel", "SeedVR2LoadVAEModel", "SeedVR2VideoUpscaler"];
// node key -> button label (exact text) -> node classes it needs
const BUTTONS = {
  krea2: { IDENTITY: ["Krea2EditModelPatch", "Krea2EditGroundedEncode"], UPSCALE: SEEDVR2, "Enhance OFF": ["TJ_EnhancedKSampler"] },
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
  [/^SolAttn$/, ["SolAttnPatch"]],
];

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
      const miss = cloud ? [] : missing(names);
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
      const miss = cloud ? [] : missing(names);
      if (!!miss.length === !!o.dataset.needText) continue;
      if (miss.length) { o.dataset.needText = o.textContent; o.disabled = true; o.textContent += " — 설치 필요: " + miss.join(", "); }
      else { o.textContent = o.dataset.needText; delete o.dataset.needText; o.disabled = false; }
    }
  }
}

let timer = 0;
const later = () => { clearTimeout(timer); timer = setTimeout(mark, 150); };
window.addEventListener("tj-rh-changed", later);
document.addEventListener("pointerover", later, true);   // before the first click on a freshly drawn node
document.addEventListener("click", (e) => {
  const locked = e.target.closest?.("[data-need-install]");
  if (locked) { e.preventDefault(); e.stopImmediatePropagation(); alert(locked.dataset.needInstall); return; }
  later();
}, true);
