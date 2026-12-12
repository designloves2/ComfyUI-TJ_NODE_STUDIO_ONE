// RunningHub mode: model files RunningHub does not have cannot be picked. Which ones is asked once per page
// (the server only checks files it has not checked before). A file with a typed RunningHub name stays usable.
import { api } from "../../../scripts/api.js";

// same files under another name on RunningHub (the user's own renames); a name typed in the node wins
export const KNOWN_NAMES = { "z-Image-Vae.safetensors": "ae.safetensors" };

const MARK = " — RunningHub에 없음";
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
      const off = on && !!missing?.has(base(o.value)) && !aliases[base(o.value)];
      if (off === !!o.dataset.rhMissing) continue;
      if (off) { o.dataset.rhMissing = "1"; o.disabled = true; o.text += MARK; }
      else { delete o.dataset.rhMissing; o.disabled = false; o.text = o.text.replace(MARK, ""); }
    }
  }
}


// ── RunningHub's own library: a search button beside each model dropdown while RunningHub is on ───────────────────
// UNet / LoRA / checkpoint: RunningHub's search. Text encoder / VAE: RunningHub cannot search them, so the names this
// app already knows are listed (type to filter), marked when RunningHub has no such file. Picking puts the name in the
// same setting the dropdown holds, so a model that only exists on RunningHub works with no local file.
const KIND = [["UNET", "UNet"], ["LORA", "LoRA"], ["CHECKPOINT", "Checkpoint"], ["GGUF", "GGUF"], ["LIST", "VAE / 텍스트 인코더"], ["SEEDVR2", "SeedVR2"]];
const seedLabel = (select) => select.parentElement?.parentElement?.innerText || "";
// the SeedVR2 DiT / VAE settings: their label says so (other model lists may also contain SeedVR2 files)
const isSeedvr2 = (select) => /^\s*(dit|vae) model/i.test(seedLabel(select)) && [...select.options].some((o) => /seedvr2|ema_vae/i.test(o.value));
const guessKind = (select) => {
  if (isSeedvr2(select)) return "SEEDVR2";
  const t = (select.closest("label, div")?.parentElement?.innerText || select.title || "").slice(0, 200);
  return /lora/i.test(t) ? "LORA" : /vae|clip|text encoder|텍스트/i.test(t) ? "LIST" : /checkpoint|ckpt/i.test(t) ? "CHECKPOINT" : "UNET";
};
// text encoder / VAE names RunningHub is known to have (SPEC_RUNNINGHUB.md section 6, tested)
const RH_KNOWN = ["ae.safetensors", "qwen3vl_4b_bf16.safetensors", "qwen3.5_9b_bf16.safetensors"];
const knownNames = () => {
  const out = new Map(RH_KNOWN.map((n) => [n, n]));
  const add = (v) => { if (FILE.test(String(v))) out.set(base(v), base(v)); };
  document.querySelectorAll("[data-tj-node] select, [data-tj-theme] select").forEach((s) => [...s.options].forEach((o) => add(o.value)));
  Object.values(KNOWN_NAMES).forEach(add);
  try { Object.values(JSON.parse(localStorage.getItem("tj_rh_model_names") || "{}")).forEach(add); } catch {}
  return [...out.values()].sort((a, b) => a.localeCompare(b));
};
// Local and RunningHub keep their own model per setting: switching the backend swaps the remembered value back.
// A node rebuilds its dropdowns from its saved state; a RunningHub-only name is not one of the local options, so without
// this the box would show "none" while the saved setting still holds the name. Names picked here are re-added on assignment.
const PICKED = "tj_rh_picked";  // { "<file name>": "<list key in the node's /models answer>" }
const pickedMap = () => { try { const v = JSON.parse(localStorage.getItem(PICKED) || "{}"); return Array.isArray(v) ? {} : v; } catch { return {}; } };
const picked = () => new Set(Object.keys(pickedMap()));
export const isRhPicked = (v) => !!v && picked().has(v);
const addPicked = (name, list) => { const m = pickedMap(); m[name] = list || m[name] || "loras"; try { localStorage.setItem(PICKED, JSON.stringify(m)); } catch {} };
// Each node reads its model lists from <its api>/models and resets any saved name that is not in them. While a node runs
// on RunningHub, the names picked here are added to those lists so a saved RunningHub model survives reloads and refreshes.
const NODE_URL = { anima: "/anima_one", klein: "/flux_klein", krea2: "/krea2_one", moss: "/moss_one", ideogram46: "/ideogram46_one", qwen21: "/qwenimage21_one", qwen2511: "/qwen2511_one", sdxl: "/sdxl_one", zimage: "/z_image_turbo" };
const rhActiveForUrl = (url) => (String(url).includes("/minimax_h3_one/") && document.querySelector('[data-tj-node="minimax_h3"]')?.dataset.tjRh === "1") || Object.entries(NODE_URL).some(([k, p]) => String(url).includes(p + "/") && localStorage.getItem("tj_rh_" + k) === "1");
const origFetch = api.fetchApi.bind(api);
api.fetchApi = async (url, opts) => {
  const r = await origFetch(url, opts);
  try {
    if (/\/models(\?|$)/.test(String(url)) && r.ok && rhActiveForUrl(url)) {
      const d = await r.clone().json(), m = pickedMap();
      for (const [name, list] of Object.entries(m)) if (Array.isArray(d[list]) && !d[list].includes(name)) d[list] = [...d[list], name];
      return new Response(JSON.stringify(d), { status: r.status, statusText: r.statusText, headers: r.headers });
    }
  } catch {}
  return r;
};
(() => {
  const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  if (!d || !d.set || HTMLSelectElement.prototype.__tjRhValue) return;
  Object.defineProperty(HTMLSelectElement.prototype, "value", { ...d, set(v) {
    if (v && typeof v === "string" && ![...this.options].some((o) => o.value === v) && picked().has(v)) {
      const o = document.createElement("option"); o.value = v; o.text = v + " (RunningHub)"; this.add(o);
    }
    d.set.call(this, v);
  } });
  HTMLSelectElement.prototype.__tjRhValue = true;
})();
const MEM = "tj_rh_model_mem";
const memKey = (select) => {
  const root = select.closest("[data-tj-node], [data-tj-theme]");
  const all = [...root.querySelectorAll("select")].filter((x) => [...x.options].some((o) => FILE.test(o.value)));
  return (root.dataset.tjNode || root.dataset.tjTheme) + ":" + all.indexOf(select);
};
const memGet = () => { try { return JSON.parse(localStorage.getItem(MEM) || "{}"); } catch { return {}; } };
const memSet = (m) => { try { localStorage.setItem(MEM, JSON.stringify(m)); } catch {} };
const remember = (select, mode, value) => { const m = memGet(), k = memKey(select); (m[k] = m[k] || {})[mode] = value; memSet(m); };
const swapMode = (select, on) => {
  const cur = on ? "rh" : "local", prev = select.dataset.tjMode;
  select.dataset.tjMode = cur;
  if (!prev) {
    select.addEventListener("change", () => remember(select, select.dataset.tjMode, select.value));
    return;
  }
  if (prev === cur) return;
  const m = memGet()[memKey(select)] || {};
  const stale = m[prev] !== undefined && m[prev] !== select.value;  // the key no longer points at this setting (rows moved)
  remember(select, prev, select.value);
  const want = (memGet()[memKey(select)] || {})[cur];
  if ((!stale || cur === "local") && want && want !== select.value) put(select, want, true);
};
const put = (select, name, restoring, list) => {
  if (!restoring) addPicked(name, list);
  if (!restoring) { const m = memGet()[memKey(select)] || {}; if (!m.local) remember(select, "local", select.value); }
  if (![...select.options].some((o) => o.value === name)) {
    const o = document.createElement("option"); o.value = name; o.text = name + " (RunningHub)"; select.add(o);
  }
  select.value = name;
  select.dispatchEvent(new Event("input", { bubbles: true }));
  select.dispatchEvent(new Event("change", { bubbles: true }));
};
const mk = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; };

const listKeyFor = (type, select) => {
  if (type === "LORA") return "loras";
  if (type === "SEEDVR2") return "seedvr2";
  if (type === "UNET" || type === "GGUF") return "diffusion_models";
  if (type === "CHECKPOINT") return "checkpoints";
  const ctx = (select.closest("label, div")?.parentElement?.innerText || select.title || "").slice(0, 200);
  return /vae/i.test(ctx) ? "vaes" : "text_encoders";
};

function openPicker(select) {
  document.getElementById("tj-rh-picker")?.remove();
  const ov = mk("div", "position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;");
  ov.id = "tj-rh-picker";
  const box = mk("div", "background:#1e1f22;color:#fff;border:1px solid #444;border-radius:12px;padding:16px;width:min(560px,92vw);max-height:84vh;display:flex;flex-direction:column;gap:10px;font-size:13px;");
  const close = () => ov.remove();
  ov.addEventListener("pointerdown", (e) => { if (e.target === ov) close(); });
  const onKey = (e) => { if (e.key === "Escape") { close(); document.removeEventListener("keydown", onKey, true); } };
  document.addEventListener("keydown", onKey, true);
  const typeSel = mk("select", "background:#2b2d31;color:#fff;border:1px solid #444;border-radius:6px;padding:6px;");
  KIND.forEach(([v, t]) => typeSel.add(new Option(t, v)));
  typeSel.value = guessKind(select);
  const q = mk("input", "flex:1;background:#2b2d31;color:#fff;border:1px solid #444;border-radius:6px;padding:6px;");
  q.placeholder = "이름 (예: turbo, qwen)";
  const go = mk("button", "padding:6px 12px;border:none;border-radius:6px;background:#c96a00;color:#fff;cursor:pointer;font-weight:700;", "검색");
  const info = mk("div", "font-size:11px;color:#9aa0a6;");
  const list = mk("div", "overflow:auto;display:flex;flex-direction:column;gap:6px;min-height:120px;");
  const more = mk("button", "padding:6px;border:1px solid #444;border-radius:6px;background:#2b2d31;color:#fff;cursor:pointer;display:none;", "더 보기");
  box.append(mk("div", "font-weight:700;font-size:15px;", "RunningHub 모델 고르기"),
    mk("div", "font-size:11px;color:#9aa0a6;", "RunningHub에 공개된 모델입니다. 고르면 이 설정에 이름이 들어갑니다 (로컬에 파일이 없어도 됩니다)."),
    Object.assign(mk("div", "display:flex;gap:6px;"), {}), info, list, more);
  box.children[2].append(typeSel, q, go);
  ov.append(box); document.body.appendChild(ov);
  let page = 1, busy = false, again = false;
  const card = (title, sub, file, thumb, off) => {
    const b = mk("button", "display:flex;gap:10px;align-items:center;text-align:left;padding:8px;border:1px solid #444;border-radius:8px;background:#2b2d31;color:#fff;cursor:pointer;" + (off ? "opacity:.45;" : ""));
    b.disabled = !!off;
    if (thumb !== undefined) { const i = mk("img", "width:48px;height:48px;border-radius:8px;object-fit:cover;background:#444;flex:none;"); if (thumb) { i.src = thumb; i.loading = "lazy"; i.referrerPolicy = "no-referrer"; } b.append(i); }
    const t = mk("div", "overflow-wrap:anywhere;"); t.append(mk("div", "font-weight:700;", title), mk("div", "font-size:11px;", file), mk("div", "font-size:11px;color:#9aa0a6;", sub));
    b.append(t); b.onclick = () => { put(select, file, false, listKeyFor(typeSel.value, select)); close(); };
    return b;
  };
  async function run(reset) {
    if (busy) { again = true; return; } busy = true; go.disabled = true; go.textContent = "찾는 중…";
    try {
      if (typeSel.value === "SEEDVR2") {
        // RunningHub's SeedVR2 loaders accept fewer names than its library search shows, so list only the ones they accept
        const r = await api.fetchApi("/tj_studio_one/runninghub/seedvr2").then((x) => x.json());
        if (!r.ok) info.textContent = r.error || "확인하지 못했습니다.";
        else {
          const f = q.value.trim().toLowerCase(), isVae = /^\s*vae/i.test(seedLabel(select));
          const names = (isVae ? r.vae : r.dit).filter((n) => n.toLowerCase().includes(f));
          list.replaceChildren(...(names.length ? names.map((n) => card(n, "RunningHub SeedVR2에서 쓸 수 있음", n, undefined))
            : [mk("div", "color:#9aa0a6;", "RunningHub SeedVR2에서 쓸 수 있는 파일이 없습니다.")]));
          info.textContent = `RunningHub SeedVR2가 받는 ${isVae ? "VAE" : "DiT"} ${names.length}개`;
        }
        more.style.display = "none";
      } else if (typeSel.value === "LIST") {
        const f = q.value.trim().toLowerCase();
        const names = knownNames().filter((n) => n.toLowerCase().includes(f));
        list.replaceChildren(...(names.length ? names.map((n) => card(n, missing?.has(n) ? "RunningHub에 없음" : "", n, undefined, missing?.has(n)))
          : [mk("div", "color:#9aa0a6;", "찾은 파일이 없습니다. 칸에 직접 입력하세요.")]));
        const typed = q.value.trim();
        if (FILE.test(typed) && !names.some((n) => n.toLowerCase() === base(typed).toLowerCase())) {
          const b = card("직접 입력: " + base(typed), "RunningHub에 있는지 확인한 뒤 사용합니다", base(typed), undefined);
          b.onclick = async () => {
            info.textContent = "RunningHub에서 확인하는 중…";
            const r = await api.fetchApi("/tj_studio_one/runninghub/exists?name=" + encodeURIComponent(typed)).then((x) => x.json()).catch(() => ({}));
            if (r.ok && r.exists) { put(select, base(typed), false, listKeyFor(typeSel.value, select)); close(); }
            else info.textContent = r.ok ? "RunningHub에 없는 이름입니다." : (r.error || "확인하지 못했습니다.");
          };
          list.prepend(b);
        }
        info.textContent = "RunningHub는 이 종류를 검색할 수 없어 앱이 아는 파일 목록에서 찾습니다. 다른 이름은 직접 입력하세요."; more.style.display = "none";
      } else {
        if (reset) { page = 1; list.replaceChildren(); }
        const r = await api.fetchApi(`/tj_studio_one/runninghub/search?type=${typeSel.value}&q=${encodeURIComponent(q.value)}&page=${page}`).then((x) => x.json());
        if (!r.ok) { info.textContent = r.error || "검색 실패"; }
        else {
          info.textContent = `${r.total ?? 0}개`;
          if (reset && !r.items.length) list.append(mk("div", "color:#9aa0a6;", "찾은 항목이 없습니다."));
          r.items.forEach((x) => list.append(card(x.name || x.file, [x.base, x.words && "트리거: " + x.words].filter(Boolean).join(" · "), x.file, x.thumb, !x.file)));
          more.style.display = r.hasNext ? "" : "none"; page++;
        }
      }
    } catch (e) { info.textContent = String(e.message || e); }
    busy = false; if (again) { again = false; return run(true); } go.disabled = false; go.textContent = "검색";
  }
  go.onclick = () => run(true); more.onclick = () => run(false);
  q.addEventListener("keydown", (e) => { if (e.key === "Enter") run(true); });
  typeSel.addEventListener("change", () => run(true));
  run(true); q.focus();
}

function decorate() {
  for (const select of document.querySelectorAll("[data-tj-node] select, [data-tj-theme] select")) {
    const hasFiles = [...select.options].some((o) => FILE.test(o.value));
    const btn = select.nextElementSibling?.dataset?.tjRhSearch ? select.nextElementSibling : null;
    if (hasFiles) swapMode(select, rhOnFor(select));
    const on = hasFiles && rhOnFor(select);
    if (on && !btn) {
      const b = mk("button", "margin-left:4px;padding:2px 6px;border:1px solid #c96a00;border-radius:6px;background:transparent;color:#ffb347;cursor:pointer;font-size:11px;", "🔎 RunningHub");
      b.type = "button"; b.dataset.tjRhSearch = "1"; b.title = "RunningHub 모델 목록에서 고르기";
      b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openPicker(select); };
      select.after(b);
    } else if (!on && btn) btn.remove();
  }
}

let timer = 0;
const later = () => { clearTimeout(timer); timer = setTimeout(() => { mark(); decorate(); }, 150); };
// dropdowns are rebuilt on every render and opened by clicks, so these two moments are enough
window.addEventListener("tj-rh-changed", later);
document.addEventListener("pointerdown", later, true);
document.addEventListener("click", later, true);
