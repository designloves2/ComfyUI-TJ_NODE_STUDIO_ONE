// thinking_setting.js - the one "Thinking" choice for every LLM call of every node (prompt writing, picture analysis, translation,
// MusicMaker). Off by default. It lives in the shared server setting: `llama_thinking` is off / on (it began as the translation
// switch) and `thinking_effort` the level, "" = the model's own default. The server reads both for the calls it makes, thinkingOn()
// is for graphs built in the page (ComfyUI Native and GGUF models know only off / on).
// The levels differ per model, so they are never a fixed list: the server asks the model's own server (/tj_shared/thinking_levels).
import { api } from "../../../scripts/api.js";
import { getTranslateConfig, loadTranslateConfig, onTranslateConfig, setTranslateConfig } from "./translate_config.js";

export async function thinkingOn() { await loadTranslateConfig(); return !!getTranslateConfig().llama_thinking; }

const TIP = "Off: the model answers at once. On: it reasons first - slower, and it needs more output tokens. "
  + "The levels are the ones the chosen model offers; a model without the chosen level uses its own default. "
  + "Used by every LLM call in every node. Some models cannot turn thinking off.";
const ORDER = ["minimal", "low", "medium", "high", "xhigh", "max"];

const asked = new Map();      // model -> { at, answer }: one question per model and minute, shared by all rows
function levelsOf(m) {
  const key = JSON.stringify([m.backend, m.base_url || "", m.model]);
  const hit = asked.get(key);
  if (hit && Date.now() - hit.at < 60000) return hit.answer;
  const answer = api.fetchApi("/tj_shared/thinking_levels", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(m) })
    .then((r) => r.json()).then((d) => { if (!d.ok || !Array.isArray(d.levels)) throw new Error(d.error || "no levels"); if (!d.known) asked.delete(key); return d; })
    .catch(() => { asked.delete(key); return { levels: [], default: "" }; });
  asked.set(key, { at: Date.now(), answer });
  return answer;
}

// a model or backend picked anywhere on the page: the rows on screen look at their models again
document.addEventListener("change", () => setTimeout(() => document.querySelectorAll("[data-tj-thinking]").forEach((r) => r._tjRefresh?.()), 250), true);

/** "Thinking" label + select. Saves at once and follows a change made in any other node.
 *  models: () => [{ backend, model, role, base_url }], the LLMs this panel uses right now (openrouter / custom count, others have no levels). */
export function thinkingRow(models = () => []) {
  const row = document.createElement("label");
  row.dataset.tjThinking = "1";
  row.title = TIP;
  row.style.cssText = "display:flex;flex-direction:column;gap:4px;font-size:11px;color:#ddd";
  const name = document.createElement("span");
  name.textContent = "Thinking (all LLM calls, every node)";
  const sel = document.createElement("select");
  sel.style.cssText = "width:100%;box-sizing:border-box;padding:6px;font-size:12px;border-radius:6px;border:1px solid #444;background:#1a1a1a;color:#ddd;font-family:inherit";
  let options = [["off", "Off (answer at once)"], ["on", "On (model default)"]], ready = false;
  const show = () => {
    const c = getTranslateConfig();
    const want = !c.llama_thinking ? "off" : c.thinking_effort || "on";
    const list = options.some(([v]) => v === want) ? options : [...options, [want, ready ? `${want} (not in this model: model default)` : want]];
    const sig = JSON.stringify(list);
    if (sel._sig !== sig) { sel._sig = sig; sel.replaceChildren(...list.map(([v, text]) => { const o = document.createElement("option"); o.value = v; o.textContent = text; return o; })); }
    sel.value = want;
  };
  let turn = 0;
  row._tjRefresh = async () => {
    const my = ++turn, seen = new Map();
    for (const m of models()) if (m?.model && (m.backend === "openrouter" || (m.backend === "custom" && m.base_url))) seen.set(`${m.backend}|${m.base_url || ""}|${m.model}`, m);
    const list = [...seen.values()];
    const got = await Promise.all(list.map(levelsOf));
    if (my !== turn) return;
    ready = true;
    const with_ = got.map((d, i) => ({ ...d, model: list[i].model })).filter((d) => d.levels.length);
    const defaults = [...new Set(with_.map((d) => d.default).filter(Boolean))];
    options = [["off", "Off (answer at once)"], ["on", defaults.length === 1 ? `On (model default: ${defaults[0]})` : "On (model default)"]];
    for (const level of ORDER) {
      const has = with_.filter((d) => d.levels.includes(level));
      if (has.length) options.push([level, has.length === list.length ? level : `${level} (only ${has.map((d) => d.model).join(", ")})`]);
    }
    show();
  };
  show();
  loadTranslateConfig().then(show);
  onTranslateConfig(show);
  row._tjRefresh();
  row.addEventListener("pointerenter", () => row._tjRefresh());
  sel.addEventListener("change", () => setTranslateConfig(
    sel.value === "off" ? { llama_thinking: false } : { llama_thinking: true, thinking_effort: sel.value === "on" ? "" : sel.value }));
  row.append(name, sel);
  return row;
}
