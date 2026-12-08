// RunningHub mode: model files RunningHub does not have cannot be picked. Which ones is asked once per page
// (the server only checks files it has not checked before). A file with a typed RunningHub name stays usable.
import { api } from "../../../scripts/api.js";

// same files under another name on RunningHub (the user's own renames); a name typed in the node wins
export const KNOWN_NAMES = { "z-Image-Vae.safetensors": "ae.safetensors" };

const MARK = " — RunningHub에 없음";
const FAILS = " — RunningHub에서 실패";
// plain LoRA files that crash RunningHub's sampler and are still charged
const CRASHES = /MiniMax-H3-(FL2VA|Ref2VA)-Acc-8Step/;
const FILE = /\.(safetensors|pth|pt|ckpt)$/i;
const base = (v) => String(v).replaceAll("\\", "/").split("/").pop();
let missing = null, asking = null;

const rhOnFor = (select) => {
  const root = select.closest("[data-tj-node], [data-tj-theme]");
  if (!root) return false;
  const key = root.dataset.tjNode || root.dataset.tjTheme;
  return key === "minimax_h3" ? root.dataset.tjRh === "1" : localStorage.getItem("tj_rh_" + key) === "1";
};

async function load() {
  asking ||= api.fetchApi("/tj_studio_one/runninghub/models").then(r => r.json())
    .then(d => { missing = new Set(d.missing || []); if (!d.ok) asking = null; mark(); })
    .catch(() => { asking = null; });
}

function mark() {
  let aliases = { ...KNOWN_NAMES };
  try { Object.assign(aliases, JSON.parse(localStorage.getItem("tj_rh_model_names") || "{}")); } catch {}
  for (const select of document.querySelectorAll("[data-tj-node] select, [data-tj-theme] select")) {
    const on = rhOnFor(select);
    if (on && !missing) load();
    for (const o of select.options) {
      if (!FILE.test(o.value)) continue;
      const crash = on && CRASHES.test(o.value);
      const off = crash || (on && !!missing?.has(base(o.value)) && !aliases[base(o.value)]);
      if (off === !!o.dataset.rhMissing) continue;
      if (off) { o.dataset.rhMissing = "1"; o.disabled = true; o.text += crash ? FAILS : MARK; }
      else { delete o.dataset.rhMissing; o.disabled = false; o.text = o.text.replace(MARK, "").replace(FAILS, ""); }
    }
  }
}

let timer = 0;
const later = () => { clearTimeout(timer); timer = setTimeout(mark, 150); };
// dropdowns are rebuilt on every render and opened by clicks, so these two moments are enough
window.addEventListener("tj-rh-changed", later);
document.addEventListener("pointerdown", later, true);
document.addEventListener("click", later, true);
