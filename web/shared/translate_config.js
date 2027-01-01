// translate_config.js — the one Korean <-> English model setting every node shares.
//
// It lives on the server (config_translate.json), not in a node: any node can change it and the server pushes the
// new value to every open page ("tj_translate_config"), so all nodes see the same setting at the same moment.
// Pages that are closed pick it up when they next load. translateLlm() is the `llm(system, user) => text` function
// bilingual.js needs.
// `llama_thinking` / `thinking_effort` are the Thinking setting of ALL LLM calls, not only of translation (thinking_setting.js).
import { api } from "../../../scripts/api.js";
import { writeBriefNative } from "../minimax/api_minimax.js";
import { orModelMessage } from "./or_model_guard.js";
import { isNativeModel, nativeModelMessage } from "./llm_models.js";
import { setTranslationsFirst } from "./bilingual.js";
import { onBasalt } from "./basalt_setting.js";

const DEFAULTS = {
  backend: "native", native_clip: "", or_model: "", llama_model: "",
  llama_n_ctx: 16000, llama_max_tokens: 4096, llama_thinking: false, thinking_effort: "",
  custom_base: "", custom_model: "", custom_ctx: 0,
};

let cfg = { ...DEFAULTS };
let loaded = null;
const listeners = new Set();
const notify = () => listeners.forEach(fn => { try { fn(cfg); } catch (e) { console.warn("[translate] listener:", e); } });

// the server pushes this whenever any node saves the setting
api.addEventListener("tj_translate_config", (ev) => { cfg = { ...DEFAULTS, ...(ev.detail || {}) }; notify(); });

// Translating on Basalt: a generation is sent after the translations, or they would wait until it is over and Basalt has loaded again.
setTranslationsFirst(() => cfg.backend === "custom" && onBasalt(cfg.custom_base));

/** The current setting (what the last load or push said). */
export function getTranslateConfig() { return cfg; }

/** The translation model, for thinkingRow(). */
export const translateModels = () => [cfg.backend === "openrouter" ? { backend: "openrouter", model: cfg.or_model }
  : { backend: cfg.backend, role: "translate", base_url: cfg.custom_base, model: cfg.custom_model }];

/** Load it from the server once (later calls reuse the first answer). */
export function loadTranslateConfig() {
  if (!loaded) {
    loaded = api.fetchApi("/tj_shared/translate_config").then(r => r.json())
      .then(d => { cfg = { ...DEFAULTS, ...d }; notify(); return cfg; })
      .catch(() => cfg);
  }
  return loaded;
}

/** Call `fn(cfg)` whenever the setting changes (from this node or any other). Returns an unsubscribe function. */
export function onTranslateConfig(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** Save a change: shown here at once, stored on the server, pushed to every other node. */
export async function setTranslateConfig(patch) {
  cfg = { ...cfg, ...patch };
  notify();
  try {
    const r = await api.fetchApi("/tj_shared/translate_config", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch),
    });
    const d = await r.json();
    if (d?.config) { cfg = { ...DEFAULTS, ...d.config }; notify(); }
  } catch (e) { console.warn("[translate] save failed:", e); }
}

/** `(system, user) => text` for the shared translate backend. */
export function translateLlm() {
  return async (system, user) => {
    await loadTranslateConfig();
    const c = cfg;
    if (c.backend === "native") {
      if (!isNativeModel(c.native_clip)) throw new Error(nativeModelMessage("Translation LLM"));
      return writeBriefNative(c.native_clip, system, user);
    }
    if (c.backend === "openrouter" && !c.or_model) throw new Error(orModelMessage("Translation LLM"));
    const r = await api.fetchApi("/tj_shared/translate_llm", { timeoutMs: null,
      method: "POST", headers: { "Content-Type": "application/json", "X-TJ-Node": "1" }, body: JSON.stringify({ system, user }),
    });
    const d = await r.json();
    if (!d.ok) throw new Error(d.error || "Translate failed");
    return d.text;
  };
}
