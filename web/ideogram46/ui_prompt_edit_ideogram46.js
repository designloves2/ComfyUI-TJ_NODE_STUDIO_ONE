// ui_prompt_edit_ideogram46.js — Prompt Enhance with the model's own Magic Prompt (not the LLM panel backends):
// the box's text (and in EDIT the source images) goes through Ideogram46MagicPrompt, its JSON comes back into the box.
import { C, BRAND, el, randomSeed } from "./core_ideogram46.js";
import { queueText, interrupt } from "./api_ideogram46.js";
import { attachKoView } from "./ko_view.js";
import { buildEnhanceGraph } from "./graph_builder_ideogram46.js";
import { recordPrompt, markMachine, unmark, historyButton } from "../shared/prompt_history.js";

const NODE_KEY = "ideogram46";

export function createMagicPrompt({ state, persist, getModePrompt, setModePrompt, promptTA, updateCount }) {
  const btn = (text, bg = BRAND) => el("button", { type: "button", text, style: { cursor: "pointer", background: bg, border: "none", borderRadius: "6px", color: "#fff", fontSize: "12px", fontWeight: "700", padding: "8px 12px", fontFamily: "inherit" } });
  const ov = el("div", { style: { position: "absolute", inset: "0", zIndex: "9997", background: "rgba(11,11,11,0.97)", borderRadius: "inherit", display: "none", flexDirection: "column", padding: "14px", gap: "8px", boxSizing: "border-box" } });
  const head = el("div", { style: { display: "flex", alignItems: "center", gap: "8px" } });
  head.appendChild(el("div", { text: "🔍 Prompt Edit — Ideogram Magic Prompt", style: { color: "#fff", fontSize: "13px", fontWeight: "700", flex: "1" } }));
  const applyBtn = btn("✓ Apply"), closeBtn = btn("✕ Close", "#7a1f1f");
  head.append(applyBtn, closeBtn);
  const hint = el("div", { style: { fontSize: "11px", color: C.muted } });
  const ta = el("textarea", { style: { flex: "1", background: C.bg2, color: C.text, border: `1px solid ${BRAND}`, borderRadius: "6px", padding: "10px", fontSize: "13px", fontFamily: "inherit", resize: "none", outline: "none" } });
  const foot = el("div", { style: { display: "flex", gap: "8px", alignItems: "center" } });
  const goBtn = btn("✨ Prompt Enhance"), stopBtn = btn("■ Stop", "#444"), undoBtn = btn("↶ Undo", "#444");
  const temp = el("input", { type: "number", step: "0.05", min: "0", max: "2", style: { width: "64px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px", fontSize: "12px" } });
  temp.addEventListener("input", () => { const v = parseFloat(temp.value); state.enhanceTemperature = Number.isFinite(v) ? v : 0.7; persist(); });
  const history = historyButton(goBtn, () => NODE_KEY, text => load(text));
  foot.append(goBtn, stopBtn, undoBtn, el("span", { text: "Temperature", style: { fontSize: "11px", color: C.muted, marginLeft: "auto" } }), temp, history);
  ov.append(head, hint, ta, foot);
  attachKoView(ta);

  let busy = false, previous = null, undoMode = null;
  const show = text => { setModePrompt(state.mode, text); promptTA.value = text; ta.value = text; persist(); updateCount(); };
  const load = text => { unmark(NODE_KEY, text); show(text); };
  const paint = () => {
    goBtn.disabled = busy; goBtn.textContent = busy ? "⏳ Writing…" : "✨ Prompt Enhance";
    stopBtn.style.display = busy ? "" : "none";
    undoBtn.style.display = previous !== null && undoMode === state.mode && !busy ? "" : "none";
  };

  // Enhances the current mode's prompt; used by the header button and the one in this window.
  // `send` = what the model reads when it differs from the box (camera sentence added). True = the box now holds its result.
  async function enhance(send) {
    if (busy) return false;
    const mode = state.mode, text = (getModePrompt(mode) || "").trim();
    if (!text) { alert("Nothing to enhance yet — write a prompt first."); return; }
    recordPrompt(NODE_KEY, text, mode);
    const graph = buildEnhanceGraph(state, (typeof send === "string" && send) || text, randomSeed());
    let done = false;
    busy = true; paint(); promptTA.disabled = true; ta.disabled = true;
    const label = promptTA.value; promptTA.value = "⏳ Magic Prompt is writing…";
    try {
      const out = await queueText(graph);
      markMachine(NODE_KEY, out);
      previous = text; undoMode = mode;
      setModePrompt(mode, out); persist(); done = true;
    } catch (e) { if (e.message !== "cancelled") throw e; }
    finally {
      busy = false; promptTA.disabled = false; ta.disabled = false;
      promptTA.value = getModePrompt(state.mode) || ""; ta.value = promptTA.value; updateCount(); paint();
    }
    return done;
  }

  ta.addEventListener("input", () => { setModePrompt(state.mode, ta.value); promptTA.value = ta.value; persist(); updateCount(); });
  goBtn.addEventListener("click", () => enhance().catch(e => alert(`Prompt Enhance failed: ${e.message}`)));
  stopBtn.addEventListener("click", () => interrupt());
  undoBtn.addEventListener("click", () => { show(previous); previous = null; paint(); });
  applyBtn.addEventListener("click", () => { ov.style.display = "none"; });
  closeBtn.addEventListener("click", () => { ov.style.display = "none"; });

  function open() {
    ta.value = getModePrompt(state.mode) || ""; temp.value = state.enhanceTemperature ?? 0.7;
    hint.textContent = state.mode === "edit" ? "Write what to change; the source images are read too. The result is the model's JSON prompt."
      : "Describe the picture in your own words. The result is the model's JSON prompt.";
    paint(); ov.style.display = "flex";
  }
  return { el: ov, open, enhance, enhanceMain: () => enhance(), loadPrompt: load };
}
