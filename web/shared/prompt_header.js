// prompt_header.js — two buttons of the main PROMPT header of the image nodes:
// "✨ Prompt Enhance" (left of Refine) and "⌨️ Save Prompt" (right of Prompt Edit, saves into Prompt Preset).
import { getTemplates, saveTemplates } from "./api_templates.js";
import { historyButton } from "./prompt_history.js";
import { nodeKeyOf } from "./ko_setting.js";

const BRAND = "#7612DA";

function h(tag, css, text) {
  const e = document.createElement(tag);
  if (css) e.style.cssText = css;
  if (text !== undefined) e.textContent = text;
  return e;
}

// Name popup → the current (English) prompt is added to the node's own preset list.
function openSaveDialog(pool, prompt) {
  const ov = h("div", "position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;font-family:'Segoe UI',sans-serif;");
  const box = h("div", "width:420px;max-width:92vw;background:#161616;border:1px solid #333;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;color:#dedede;");
  const name = h("input", "background:#0f0f0f;color:#dedede;border:1px solid #333;border-radius:6px;padding:7px 8px;font-size:13px;font-family:inherit;outline:none;");
  name.type = "text";
  name.placeholder = "Preset name";
  const preview = h("div", "max-height:140px;overflow-y:auto;scrollbar-width:thin;font-size:11px;color:#8a8a8a;white-space:pre-wrap;word-break:break-word;border:1px solid #2a2a2a;border-radius:6px;padding:7px;", prompt);
  const note = h("div", "font-size:11px;color:#d9b45b;min-height:14px;");
  const row = h("div", "display:flex;justify-content:flex-end;gap:8px;");
  const button = (text, bg) => { const b = h("button", `cursor:pointer;border:none;border-radius:6px;padding:6px 14px;font-size:12px;font-weight:700;font-family:inherit;color:#fff;background:${bg};`, text); b.type = "button"; return b; };
  const cancel = button("Cancel", "#333"), save = button("Save", BRAND);
  const close = () => ov.remove();
  let replace = null;   // name that already exists and was confirmed to be replaced
  async function submit() {
    const n = name.value.trim();
    if (!n) { note.textContent = "Enter a name."; name.focus(); return; }
    save.disabled = true;
    try {
      const d = await getTemplates(pool);
      // never write back a list that was not really read
      if (!Array.isArray(d?.templates)) throw new Error(d?.error || "could not read the preset list");
      const list = d.templates;
      const at = list.findIndex(t => t.name === n);
      if (at >= 0 && replace !== n) { replace = n; note.textContent = "A preset with this name exists. Press again to replace it."; save.textContent = "Replace"; return; }
      if (at >= 0) list[at] = { name: n, prompt }; else list.push({ name: n, prompt });
      const r = await saveTemplates(pool, list);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      note.style.color = "#7fd18b";
      note.textContent = "Saved to Prompt Preset.";
      setTimeout(close, 800);
    } catch (e) { note.textContent = "Save failed: " + e.message; }
    finally { save.disabled = false; }
  }
  save.addEventListener("click", submit);
  cancel.addEventListener("click", close);
  name.addEventListener("input", () => { replace = null; save.textContent = "Save"; note.textContent = ""; });
  // keys typed here must not reach the graph's shortcuts
  ov.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") close(); else if (e.key === "Enter" && e.target === name) submit(); });
  for (const type of ["pointerdown", "mousedown", "wheel"]) ov.addEventListener(type, e => e.stopPropagation());
  row.append(cancel, save);
  box.append(h("div", "font-size:13px;font-weight:700;", "⌨️ Save Prompt"), name, preview, note, row);
  ov.appendChild(box);
  document.body.appendChild(ov);
  name.focus();
}

// Call after the header has its Refine and Prompt Edit buttons. llm() returns the attachLLMPanel result (it may be
// created later than the header).
export function mountPromptButtons(header, { llm, pool, bilingual, getPrompt }) {
  const find = text => [...header.querySelectorAll("button")].find(b => b.textContent.includes(text));
  const refine = find("Refine"), edit = find("Prompt Edit");
  if (!refine || !edit) return;
  const like = (src, text, title) => {
    const b = h("button", src.style.cssText, text);
    b.type = "button";
    b.title = title;
    return b;
  };
  const enhance = like(refine, "✨ Prompt Enhance", "Enhance the current prompt (no need to open Prompt Edit)");
  enhance.addEventListener("click", async () => {
    enhance.disabled = true;
    try { await llm().enhanceMain(); } catch (e) { alert(e.message); } finally { enhance.disabled = false; }
  });
  const save = like(edit, "⌨️ Save Prompt", "Save the current prompt into Prompt Preset");
  save.addEventListener("click", async () => {
    if (!getPrompt().trim()) { alert("Nothing to save yet — write a prompt first."); return; }
    try { await bilingual?.()?.ensure?.(); } catch (e) { alert(e.message); return; }   // presets hold the English prompt
    openSaveDialog(pool, getPrompt().trim());
  });
  refine.before(enhance);
  edit.after(save);
  // 🕘 History: the prompts the user typed before (the node key is read when the button is pressed: the root is marked later)
  const history = historyButton(save, () => nodeKeyOf(header), (text) => llm().loadPrompt(text));
  enhance.before(history);   // leftmost: right before ✨ Prompt Enhance
  header.style.whiteSpace = "nowrap";
  return { enhance, save, history };
}
