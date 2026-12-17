// camera_control.js — Camera Control for the image nodes: an on / off switch above SEED, a panel in the left menu that
// looks and works like the ANGLE panel (qwen2511/ui_angle_qe.js), and the camera sentence that travels with the prompt.
// The sentence is written only by ComfyUI-TJ_NODE (POST /tj/camera/preview); nothing here assembles it. Off (the
// default) changes nothing.
//
// State keys (whitelist them in the node's defaultState): cameraOn (false), camera (null = defaults),
// cameraApplied ({} — per mode: the LLM result that already carries the camera, so it is not added twice).
import { getLang } from "./i18n.js";
import { COL_H, DEFAULT_STATE, HEIGHTS, ANGLE_BUTTONS, ANGLES, DISTANCES, LATERALS, FRAMES, LENSES, FOCUSES, VIEW_NAMES,
  HEIGHT_V, ANGLE_V, COL_Y, DIST_Z, nearestKey, nearestAzimuth, normalizeState, createScene } from "./camera_scene.js";

const BRAND = "#7612DA";
const C = { bg1: "#111111", bg2: "#181818", border: "#2a2a2a", text: "#dedede", muted: "#8a8a8a", ok: "#7fd18b" };
const COL_V = "#00e5c8", COL_Z = "#ffd740";

const STR = {
  ko: {
    title: "Camera Prompt", on: "ON", off: "OFF", applied: "프롬프트에 반영됨",
    missing: "ComfyUI-TJ_NODE의 카메라 기능이 없습니다. TJ_NODE(v2.32.0 이상)를 업데이트하고 ComfyUI를 재시작하세요.",
    angle: "앵글", lateral: "좌우", frame: "배치", lens: "렌즈", focus: "초점", subject: "피사체",
    reset: "초기화", values: "문장에 수치 넣기", reappend: "생성 때 다시 붙이기", person: "* 인물용 표현", copy: "클릭하면 복사", copied: "프롬프트 복사됨",
    refMode: "모드: 참조 이미지", textMode: "모드: 텍스트",
    shoulder: "어깨 너머: 앞쪽에 인물이 하나 더 생길 수 있습니다.",
    appliedNote: "LLM이 카메라 내용을 이미 반영한 프롬프트라 생성 때 다시 붙이지 않습니다.",
    fail: "카메라 문구를 가져오지 못했습니다: ",
  },
  en: {
    title: "Camera Prompt", on: "ON", off: "OFF", applied: "in prompt",
    missing: "ComfyUI-TJ_NODE has no camera feature here. Update TJ_NODE (v2.32.0 or later) and restart ComfyUI.",
    angle: "Angle", lateral: "Side", frame: "Frame", lens: "Lens", focus: "Focus", subject: "Subject",
    reset: "Reset", values: "Numbers in sentence", reappend: "Add again on Generate", person: "* wording for people", copy: "Click to copy", copied: "Prompt copied",
    refMode: "Mode: reference image", textMode: "Mode: text",
    shoulder: "Over the shoulder: a second person may appear in front.",
    appliedNote: "The LLM already wrote the camera into this prompt, so it is not added again on Generate.",
    fail: "Could not get the camera sentence: ",
  },
};
const lang = () => (getLang() === "ko" ? "ko" : "en");
const s = k => STR[lang()][k];

// English labels for the value lists (Korean ones come with camera_scene.js)
const EN = {
  azimuth: { 0: "front view", 45: "right front 3/4", 90: "right side", 135: "right rear 3/4", 180: "back view", 225: "left rear 3/4", 270: "left side", 315: "left front 3/4" },
  height: { ground: "ground", waist: "waist", seated: "seated eye", standing: "standing eye", above: "above head", overhead: "overhead" },
  angle: { low: "low angle", eye: "eye level", high: "high angle" },
  distance: { ecu: "extreme close-up", cu: "close-up", mcu: "chest up", waist: "waist up", knee: "knee up", full: "full body", wide: "wide shot" },
  lateral: { center: "center", left: "to the left", right: "to the right", shoulder: "over the shoulder" },
  frame_pos: { none: "not set", left: "left third", center: "center", right: "right third" },
  lens: { none: "not set", 24: "24mm", 35: "35mm", 50: "50mm", 85: "85mm", 135: "135mm" },
  focus: { none: "not set", eyes: "eyes", subject: "whole subject", deep: "all sharp" },
  subject_heading: { 0: "facing front", 45: "45° CW", 90: "90° CW", 135: "135° CW", 180: "turned away", 225: "135° CCW", 270: "90° CCW", 315: "45° CCW" },
};

// the subject's turn seen from above (camera fixed), 0–180° each way — same wording as TJ_NODE's camera panel
function turnText(azimuth) {
  const a = ((azimuth % 360) + 360) % 360;
  if (a === 0 || a === 180) return `${a}°`;
  return a < 180 ? `${a}° CCW` : `${360 - a}° CW`;
}

function h(tag, css, text) {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text !== undefined) e.textContent = text;
  return e;
}
async function preview(state, reference) {
  const st = normalizeState(state);
  const r = await fetch("/tj/camera/preview", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ state: st, reference: !!reference, base_prompt: "", values: st.values === true }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const d = await r.json();
  if (!d.ok || !d.camera_prompt) throw new Error(d.detail || d.error || "empty");
  return d.camera_prompt;
}

const words = text => new Set(String(text || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2));
// "still the same prompt": at least half of the words the LLM wrote are still there
function similar(marked, current) {
  const a = words(marked), b = words(current);
  if (!a.size) return false;
  let hit = 0;
  for (const w of a) if (b.has(w)) hit++;
  return hit / a.size >= 0.5;
}

// getReference: () => true while the current mode works from an input image. getImageURL: () => that image (or "").
// getPrompt: () => the current mode's English prompt. visible: () => false hides it (modes without a prompt).
// getKey: () => the promptsByMode key the graph reads. usesSuffix: () => false if the graph ignores promptSuffix.
// emptyFallsBack: true if the graph uses state.prompt when the mode prompt is empty.
// Returns { el: the switch row (above SEED), panel: the ANGLE-style panel (top of the left menu, shown while on), ... }.
export function createCameraControl(state, { persist, getReference = () => false, getImageURL = () => "", getPrompt = () => "", visible = () => true,
  getKey = () => state.mode, usesSuffix = () => true, emptyFallsBack = false } = {}) {
  let available = true;
  const sig = () => JSON.stringify([normalizeState(state.camera), !!getReference()]);
  const isOn = () => !!state.cameraOn && available && visible();
  const isApplied = () => {
    const m = state.cameraApplied?.[getKey()];
    return !!m && m.sig === sig() && similar(m.text, getPrompt());
  };

  // ── switch row above SEED ─────────────────────────────────────────────────
  const row = h("div", "display:flex;align-items:center;gap:8px;padding:2px 2px;");
  const stat = h("div", `font-size:10px;color:${C.muted};flex:1;text-align:right;white-space:nowrap;overflow:hidden;`);
  const cap = h("button", "position:relative;width:46px;height:22px;border-radius:11px;border:none;padding:0;flex-shrink:0;cursor:pointer;");
  cap.type = "button";
  const knob = h("div", "position:absolute;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:left .15s;");
  cap.appendChild(knob);
  row.append(h("div", `font-size:11px;color:${C.text};font-weight:600;`, s("title")), stat, cap);
  cap.addEventListener("click", () => {
    if (!available) return;
    state.cameraOn = !state.cameraOn;
    persist?.(); refresh();
  });

  // ── panel: layout and styles of the ANGLE panel ───────────────────────────
  const panel = h("div", `display:none;flex-direction:column;flex-shrink:0;background:${C.bg1};border-radius:10px;padding:8px;border:1px solid ${C.border};color:${C.text};font:11px 'Segoe UI',sans-serif;`);
  const modeLine = h("div", "display:flex;justify-content:space-between;margin-bottom:4px;");
  const modeText = h("span", "font-weight:700;color:#b47cff;");
  const noteText = h("span", "color:#d9b45b;");
  modeLine.append(modeText, noteText);
  const sentence = h("div", "color:#e91e8c;font-size:11px;padding:7px 9px;background:rgba(233,30,140,0.07);border:1px solid rgba(233,30,140,0.25);border-radius:6px;word-break:break-word;white-space:pre-wrap;font-family:monospace;height:84px;box-sizing:border-box;flex-shrink:0;overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(233,30,140,0.55) transparent;cursor:copy;");
  sentence.title = s("copy");
  sentence.addEventListener("wheel", e => e.stopPropagation(), { passive: true });   // scroll the box, not the graph
  sentence.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(sentence.textContent); noteText.textContent = s("copied"); setTimeout(() => { noteText.textContent = ""; }, 1200); } catch {}
  });

  // what the 3D shows: continuous while dragging, like the ANGLE panel; the state keeps the nearest step
  const view = { angleHorizontal: 0, angleVertical: 0, cameraHeight: 0, angleZoom: 5, heading: 0, image: null };
  const scene = createScene(view, (axis, value) => {
    if (axis === "h") { view.angleHorizontal = Math.round(value); change({ azimuth: nearestAzimuth(value) }); }
    else if (axis === "v") { view.angleVertical = parseFloat(value.toFixed(1)); change({ angle: nearestAngle(value) }); }
    else if (axis === "y") { view.cameraHeight = parseFloat(value.toFixed(1)); change({ height: nearestKey(HEIGHT_V, value) }); }
    else { view.angleZoom = parseFloat(value.toFixed(1)); change({ distance: nearestKey(DIST_Z, value) }); }
  });
  const canvas = scene.el;
  // the angles the current height allows; the arc handle stops at the nearest one
  function nearestAngle(value, height = normalizeState(state.camera).height) {
    return nearestKey(Object.fromEntries(ANGLES[height].map(a => [a, ANGLE_V[a]])), value);
  }
  canvas.style.cssText = "display:block;margin:5px auto 0;width:100%;max-width:280px;height:auto;aspect-ratio:1;cursor:default;border-radius:8px;touch-action:none;";

  const ctrlBlock = h("div", "display:flex;flex-direction:column;gap:5px;padding:7px 0 2px;");
  const selects = [];
  function ctrlRow(label, color, width, key, options, disabledWhen) {
    const line = h("div", "display:flex;align-items:center;gap:6px;");
    line.appendChild(h("span", `color:${color};font-size:${width > 20 ? 11 : 12}px;font-weight:700;width:${width}px;flex-shrink:0;`, label));
    const select = h("select", `flex:1;min-width:0;background:${C.bg2};color:${C.text};border:1px solid ${C.border};border-radius:6px;padding:4px 5px;font-size:11px;font-family:inherit;outline:none;cursor:pointer;`);
    for (const [value, ko, people] of options) {
      const text = lang() === "ko" ? ko : (EN[key][value] ?? ko);
      const option = h("option", "", people ? `${text}*` : text);
      option.value = String(value);
      if (people) option.title = s("person");
      select.appendChild(option);
    }
    const numeric = typeof options[0][0] === "number";
    select.addEventListener("change", () => change({ [key]: numeric ? Number(select.value) : select.value }));
    line.appendChild(select);
    ctrlBlock.appendChild(line);
    selects.push({ key, select, disabledWhen });
    return line;
  }
  const valueLabel = color => h("span", `color:${color};font-size:12px;font-weight:700;font-family:monospace;min-width:36px;text-align:right;white-space:nowrap;`);
  const hVal = valueLabel(COL_H), vVal = valueLabel(COL_V), yVal = valueLabel(COL_Y), zVal = valueLabel(COL_Z);
  const azimuths = Object.keys(VIEW_NAMES).map(Number).sort((a, b) => a - b).map(v => [v, VIEW_NAMES[v]]);
  ctrlRow("H", COL_H, 14, "azimuth", azimuths).appendChild(hVal);
  ctrlRow("V", COL_V, 14, "angle", ANGLE_BUTTONS, (v, st) => !ANGLES[st.height].includes(v)).appendChild(vVal);
  ctrlRow("Y", COL_Y, 14, "height", HEIGHTS).appendChild(yVal);
  const zRow = ctrlRow("Z", COL_Z, 14, "distance", DISTANCES);
  const reset = h("button", "cursor:pointer;font-family:inherit;font-size:14px;padding:4px 8px;border-radius:50%;background:transparent;color:#e91e8c;border:1.5px solid #e91e8c;flex-shrink:0;line-height:1;", "↺");
  reset.type = "button";
  reset.title = s("reset");
  reset.addEventListener("click", () => change({ ...DEFAULT_STATE }));   // keeps the "numbers" choice
  zRow.append(zVal, reset);
  ctrlRow(s("lateral"), "#999", 44, "lateral", LATERALS);
  const shoulderNote = h("div", "color:#d9b45b;padding-left:50px;", s("shoulder"));
  ctrlBlock.appendChild(shoulderNote);
  ctrlRow(s("frame"), "#999", 44, "frame_pos", FRAMES);
  ctrlRow(s("lens"), "#999", 44, "lens", LENSES);
  ctrlRow(s("focus"), "#999", 44, "focus", FOCUSES, (v, st) => v === "eyes" && st.distance === "wide");
  ctrlRow(s("subject"), "#999", 44, "subject_heading", [[0, "정면"], [45, "45° CW"], [90, "90° CW"], [135, "135° CW"], [180, "뒤돌아섬"], [225, "135° CCW"], [270, "90° CCW"], [315, "45° CCW"]]);

  // numbers (distance, azimuth, elevation) in the sentence — ComfyUI-TJ_NODE writes them
  const valuesRow = h("label", "display:flex;align-items:center;gap:6px;color:#999;cursor:pointer;");
  const valuesChk = h("input", "margin:0;cursor:pointer;");
  valuesChk.type = "checkbox";
  valuesChk.addEventListener("change", () => change({ values: valuesChk.checked }));
  valuesRow.append(valuesChk, h("span", "", s("values")));
  ctrlBlock.appendChild(valuesRow);

  const appliedBox = h("div", `display:none;flex-direction:column;gap:4px;margin-top:4px;color:${C.ok};font-size:10px;`);
  const reappend = h("button", `cursor:pointer;font-family:inherit;font-size:11px;padding:4px 8px;border-radius:6px;background:${BRAND};border:none;color:#fff;font-weight:700;`, s("reappend"));
  reappend.type = "button";
  reappend.addEventListener("click", () => { if (state.cameraApplied) delete state.cameraApplied[getKey()]; persist?.(); refresh(); });
  appliedBox.append(h("div", "", s("appliedNote")), reappend);
  // accordion: the header folds the camera settings away so the node's own settings below are easy to reach
  const OPEN_KEY = "tj_camera_open";
  let open = true;
  try { open = localStorage.getItem(OPEN_KEY) !== "0"; } catch {}
  const header = h("button", `display:flex;align-items:center;gap:6px;width:100%;padding:0;background:none;border:none;color:${C.text};font:700 11px 'Segoe UI',sans-serif;cursor:pointer;text-align:left;`);
  header.type = "button";
  const arrow = h("span", "color:#b47cff;width:10px;flex-shrink:0;");
  header.append(arrow, h("span", "", s("title")));
  const body = h("div", "flex-direction:column;margin-top:6px;");
  body.append(modeLine, sentence, canvas, ctrlBlock, appliedBox);
  const fold = () => { arrow.textContent = open ? "▾" : "▸"; body.style.display = open ? "flex" : "none"; header.setAttribute("aria-expanded", String(open)); };
  header.addEventListener("click", () => { open = !open; try { localStorage.setItem(OPEN_KEY, open ? "1" : "0"); } catch {} fold(); });
  fold();
  panel.append(header, body);
  for (const type of ["pointerdown", "mousedown", "dblclick"]) panel.addEventListener(type, e => e.stopPropagation());
  canvas.addEventListener("wheel", e => {
    e.preventDefault(); e.stopPropagation();
    const at = DISTANCES.findIndex(d => d[0] === normalizeState(state.camera).distance);
    const next = Math.max(0, Math.min(DISTANCES.length - 1, at + (e.deltaY > 0 ? 1 : -1)));
    if (next !== at) change({ distance: DISTANCES[next][0] });
  }, { passive: false });

  function paint() {
    const st = normalizeState(state.camera), ref = !!getReference();
    modeText.textContent = ref ? s("refMode") : s("textMode");
    for (const { key, select, disabledWhen } of selects) {
      for (const option of select.options) option.disabled = !!disabledWhen?.(option.value, st);
      select.value = String(st[key]);
      if (key === "subject_heading") { select.disabled = ref; select.style.opacity = ref ? "0.45" : "1"; }
    }
    valuesChk.checked = st.values === true;
    shoulderNote.style.display = st.lateral === "shoulder" ? "" : "none";
    // a dropdown (or a restored workflow) moves the handle to its step
    if (nearestAzimuth(view.angleHorizontal) !== st.azimuth) view.angleHorizontal = st.azimuth;
    if (nearestKey(ANGLE_V, view.angleVertical) !== st.angle) view.angleVertical = ANGLE_V[st.angle];
    if (nearestKey(HEIGHT_V, view.cameraHeight) !== st.height) view.cameraHeight = HEIGHT_V[st.height];
    if (nearestKey(DIST_Z, view.angleZoom) !== st.distance) view.angleZoom = DIST_Z[st.distance];
    view.heading = ref ? 0 : st.subject_heading;
    scene.draw();
    hVal.textContent = turnText(Math.round(view.angleHorizontal));
    vVal.textContent = `${view.angleVertical}°`;
    yVal.textContent = String(Math.round(view.cameraHeight));
    zVal.textContent = String(view.angleZoom);
  }

  let timer = 0, request = 0, shownSig = "";
  function refreshSentence() {
    const now = sig();
    if (now === shownSig) return;
    shownSig = now;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const mine = ++request;
      preview(state.camera, getReference()).then(text => { if (mine === request) sentence.textContent = text; })
        .catch(err => { if (mine === request) { sentence.textContent = s("fail") + err.message; shownSig = ""; } });
    }, 150);
  }

  // the input / reference image, mapped on the board at its own aspect
  let imageURL = "";
  function watchImage() {
    const url = (getReference() && getImageURL()) || "";
    if (url === imageURL) return;
    imageURL = url;
    view.image = null;
    if (!url) { paint(); return; }
    const img = new Image();
    img.onload = () => { if (imageURL === url) { view.image = img; paint(); } };
    img.src = url;
    paint();
  }
  setInterval(() => { if (panel.isConnected && panel.style.display !== "none") watchImage(); }, 600);

  // The height never rewrites the angle the user chose: where that angle is impossible (high from the ground, low from
  // above the head) the nearest possible one stands in, and the chosen one comes back when the height allows it again.
  let anglePick = null, angleShown = null;
  function change(patch) {
    const cur = normalizeState(state.camera);
    if (cur.angle !== angleShown) anglePick = cur.angle;   // first change, or the state came from elsewhere
    if (patch.angle) anglePick = patch.angle;
    const next = { ...cur, ...patch };
    next.angle = ANGLES[next.height].includes(anglePick) ? anglePick : nearestAngle(ANGLE_V[anglePick], next.height);
    state.camera = normalizeState(next);
    angleShown = state.camera.angle;
    persist?.(); refresh();
  }

  function refresh() {
    row.style.display = visible() ? "flex" : "none";
    const on = !!state.cameraOn && available;
    cap.disabled = !available;
    cap.style.background = on ? BRAND : "#3a3a3a";
    cap.style.opacity = available ? "1" : "0.45";
    knob.style.left = on ? "27px" : "3px";
    const applied = on && isApplied();
    stat.textContent = applied ? "✓ " + s("applied") : (on ? s("on") : s("off"));
    stat.style.color = applied ? C.ok : on ? BRAND : C.muted;
    row.title = available ? "" : s("missing");
    panel.style.display = on && visible() ? "flex" : "none";
    appliedBox.style.display = applied ? "flex" : "none";
    if (on && visible()) { watchImage(); paint(); refreshSentence(); }
  }

  // is the core route there at all?
  preview(null, false).then(() => { available = true; refresh(); }).catch(() => { available = false; refresh(); });

  // ── sending ───────────────────────────────────────────────────────────────
  // the sentence for an LLM request ("" while off)
  async function llmText() {
    if (!isOn()) return "";
    try { return await preview(state.camera, getReference()); }
    catch (err) { throw new Error(s("fail") + err.message); }
  }
  // an LLM result that was written with the camera
  function markResult(text) {
    if (!isOn() || !text) return;
    (state.cameraApplied || (state.cameraApplied = {}))[getKey()] = { sig: sig(), text };
    persist?.();
    setTimeout(refresh, 0);
  }
  // Generate: add the sentence to the prompt for the time the graph is built. Returns null while off, else
  // { restore, meta } (meta goes into the gallery record). The prompt box and the saved prompt are never changed.
  async function applyTemp() {
    if (!isOn()) return null;
    const key = getKey();
    const map = state.promptsByMode || (state.promptsByMode = {});
    const had = key in map, prev = map[key];
    const base = String((emptyFallsBack ? prev || state.prompt : had ? prev : state.prompt) || "");
    const suffix = usesSuffix() ? String(state.promptSuffix || "") : "";
    const record = (camera, sent) => ({ camera: normalizeState(state.camera), cameraSentence: camera, sentPrompt: sent });
    const joined = (a, b) => [a, b].filter(Boolean).join(", ");
    // the LLM already wrote the camera into this prompt
    if (isApplied()) return { restore: null, meta: record("", joined(base, suffix)) };
    const camera = await llmText();
    // the sentence is already there (e.g. a reused prompt)
    if (base.includes(camera) || suffix.includes(camera)) return { restore: null, meta: record(camera, joined(base, suffix)) };
    const add = text => [text.trim(), camera].filter(Boolean).join("\n\n");
    // the graph joins the mode prompt and the suffix: add after whichever comes last
    if (suffix) {
      state.promptSuffix = add(suffix);
      return { restore: () => { state.promptSuffix = suffix; }, meta: record(camera, joined(base, add(suffix))) };
    }
    map[key] = add(base);
    return { restore: () => { if (had) map[key] = prev; else delete map[key]; }, meta: record(camera, map[key]) };
  }

  // Like applyTemp, for a node that holds the prompt itself (MiniMax H3 Image): null while off, else
  // { text: the prompt to send, meta }. Nothing in the state is changed.
  async function applyText(base) {
    if (!isOn()) return null;
    base = String(base || "");
    const record = (camera, sent) => ({ camera: normalizeState(state.camera), cameraSentence: camera, sentPrompt: sent });
    if (isApplied()) return { text: base, meta: record("", base) };
    const camera = await llmText();
    if (base.includes(camera)) return { text: base, meta: record(camera, base) };
    const text = [base.trim(), camera].filter(Boolean).join("\n\n");
    return { text, meta: record(camera, text) };
  }

  refresh();
  return { el: row, panel, refresh, isOn, llmText, markResult, applyTemp, applyText };
}
