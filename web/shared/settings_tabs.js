// Model / LLM / Translation / Node Skin tabs for the image nodes' settings overlay.
//
// The overlays were one long scroll: the model pickers and every other option first, then the LLM block
// (mountLLMSettingsSection). Call this once, after the overlay is fully built: everything except the header row goes
// into the "Model" tab, the LLM panel goes into the "LLM" tab, and the "Translation" tab is the shared Korean <-> English
// model setting (the same one every node uses). The first child of `ov` is the header row.
import { translationSettingsPanel } from "./translation_settings.js";
import { mountColorsPanel } from "./ui_theme_dialog.js";
import { historySettingsRow } from "./prompt_history.js";
import { rhSettingsRow } from "../minimax/runninghub.js";

const RH_NODES = ["krea2", "zimage", "klein", "qwen21", "qwen2511", "sdxl", "anima", "moss", "ideogram46"];

// extraBackend (optional, only Vertex Image passes it): an extra Translation backend entry for that node alone.
export function tabSettings(ov, llmPanel, { brand, bg, border, nodeKey = "", openLlm = false, extraBackend = null }) {
  const header = ov.firstElementChild;
  let llmTop = llmPanel;
  while (llmTop.parentElement && llmTop.parentElement !== ov) llmTop = llmTop.parentElement;

  const modelBox = document.createElement("div");
  const llmBox = document.createElement("div");
  const translationBox = document.createElement("div");
  const colorsBox = document.createElement("div");
  for (const box of [modelBox, llmBox, translationBox, colorsBox]) Object.assign(box.style, { display: "flex", flexDirection: "column", gap: "8px", flexShrink: "0" });
  [...ov.children].filter(c => c !== header && c !== llmTop).forEach(c => modelBox.appendChild(c));
  if (nodeKey) modelBox.appendChild(historySettingsRow(nodeKey, { bg, border }));
  if (RH_NODES.includes(nodeKey)) modelBox.appendChild(rhSettingsRow({ shared: true }));
  llmBox.appendChild(llmTop);
  translationBox.appendChild(translationSettingsPanel({ brand, bg, border }, nodeKey, extraBackend));

  const bar = document.createElement("div");
  Object.assign(bar.style, { display: "flex", gap: "6px", flexShrink: "0" });
  const tabs = { Model: modelBox, LLM: llmBox, Translation: translationBox, "Node Skin": colorsBox };
  let colorsMounted = false;
  const buttons = {};
  function show(name) {
    if (name === "Node Skin" && !colorsMounted && nodeKey) { colorsMounted = true; mountColorsPanel(colorsBox, nodeKey); }
    for (const [n, box] of Object.entries(tabs)) {
      const active = n === name;
      box.style.display = active ? "flex" : "none";
      Object.assign(buttons[n].style, { fontWeight: active ? "700" : "400", background: active ? brand : bg, borderColor: active ? brand : border });
    }
  }
  for (const name of Object.keys(tabs)) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = name;
    Object.assign(b.style, { cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "6px 14px", borderRadius: "6px", color: "#fff", border: "1px solid" });
    b.addEventListener("click", () => show(name));
    buttons[name] = b; bar.appendChild(b);
  }
  ov.append(bar, modelBox, llmBox, translationBox, colorsBox);
  show(openLlm ? "LLM" : "Model");
  return { show };
}
