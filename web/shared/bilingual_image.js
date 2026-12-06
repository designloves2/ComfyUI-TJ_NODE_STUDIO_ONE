// bilingual_image.js — the KO / EN button for the single prompt box of an image node (one prompt per mode).
// The English text stays where the node keeps it (getModePrompt / setModePrompt); the Korean text, the newest mark
// and the view are kept per mode in state.promptSlots[mode], so a node only has to whitelist `promptSlots`.
import { attachBilingual } from "./bilingual_ui.js";
import { ensureEnglish, fieldSetBoth, fieldSetView, fieldText } from "./bilingual.js";
import { translateLlm } from "./translate_config.js";
import { useKoFor, nodeKeyOf } from "./ko_setting.js";
import { recordPrompt } from "./prompt_history.js";

const KEY = "prompt";

// llm (optional, only Vertex Image passes it): () => a node-own translate llm(system, user), or null for the shared one.
export function createImagePromptBilingual({ state, getModePrompt, setModePrompt, persist, onError, llm = null }) {
  const tllm = () => llm?.() || translateLlm();
  // one Proxy per mode's slots, so the same field is always the same object (the "being translated" mark is looked up by it)
  const proxies = new WeakMap();
  const target = () => {
    const mode = state.mode;
    if (!state.promptSlots) state.promptSlots = {};
    const slots = state.promptSlots[mode] || (state.promptSlots[mode] = {});
    if (!proxies.has(slots)) proxies.set(slots, new Proxy(slots, {
      get: (t, k) => (k === KEY ? getModePrompt(mode) : t[k]),
      set: (t, k, v) => { if (k === KEY) setModePrompt(mode, v); else t[k] = v; return true; },
    }));
    return proxies.get(slots);
  };
  const protect = () => [];
  let main = null;
  return {
    // handed to attachLLMPanel({ bilingual }) — the panel is built before the main box exists
    panel: { target, key: KEY, protect, onError, getMainBil: () => main },
    // wraps the main prompt box; use the returned element where the textarea was
    attach(promptTA) {
      main = attachBilingual(promptTA, { target, key: KEY, persist, protect, onError, ...(llm ? { llm } : {}) });
      return main;
    },
    refresh: () => main?.refresh(),
    // a template / loaded preset replaces the prompt: English text, no Korean yet
    setEnglish(text) {
      const o = target();
      fieldSetBoth(o, KEY, text, "");
      fieldSetView(o, KEY, "en");
      persist(); main?.refresh();
    },
    // Generate guard: a Korean-only edit becomes English before the graph is built
    async ensure() {
      if (main) recordPrompt(nodeKeyOf(main.el), fieldText(target(), KEY), state.mode);   // what the user typed, before any translation
      if (main && !useKoFor(main.el)) return;
      if (await ensureEnglish(target(), KEY, tllm(), { protect: protect() })) { persist(); main?.refresh(); }
    },
  };
}
