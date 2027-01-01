# Thinking levels: how much a model thinks (studio v1.102.7)

Follows `SPEC_RELAY_THINKING_SWITCH.md`. User's order: "그리고 basalt는 추론 강도가 있는데 none low high xhigh이렇게 단계가 있거든. 그런데 우리는 생각 켜고
끄는거만 했지 추론 단계 조절은 안되는데." / "이 추론 단계들은 모델이 따라 달라서." / "추론 단계도 자동으로 불러와지나?"
So: **never a fixed list**, the levels are read from the server that runs the model. Default stays Off.

Studio source: `web/shared/thinking_setting.js` (whole file), `web/shared/translate_config.js` (`thinking_effort`, `translateModels`),
`nodes.py` `_EFFORT_*`, `_effort_catalog`, `_effort_levels`, `_effort_for`, `thinking_levels`, `_openrouter_post`, `_h3_custom_chat`.

## Stored
`/tj_shared/translate_config` (same ComfyUI server for all apps, this PC already runs it):
- `llama_thinking` (bool): off / on, unchanged.
- `thinking_effort` (string, new): "" = the model's own default, else `minimal|low|medium|high|xhigh|max`. Only used while thinking is on.

## New route: `POST /tj_shared/thinking_levels`
Body `{backend: "openrouter"|"custom", model, role?, base_url?}` (role + base_url for custom).
Answer `{ok, levels, default, known, can_off}`; levels weakest first, without "none". Real answers:
- Basalt qwen4: `["low","high","xhigh"]`, default `high`, known true
- OpenRouter z-ai/glm-5.4: `["low","high","max"]`, default `max`, can_off false
- OpenRouter nvidia/nemotron-3.5-super-vl:free (says nothing about levels): `["low","medium","high"]`, known false
- a model that does not think, and every other backend (GGUF, ComfyUI Native): `[]`

## The list (one select, the existing Thinking row; no second menu)
Label unchanged: `Thinking (all LLM calls, every node)`.
1. `Off (answer at once)`
2. `On (model default: high)`; `On (model default)` when the default is unknown or the models of this panel differ
3. one entry per level, raw name (`low`, `high`, `xhigh`), in the order minimal, low, medium, high, xhigh, max
   - the panel uses several models and only some have the level: `xhigh (only qwen4)`
   - the stored level is not in the list: one more entry `xhigh (not in this model: model default)`, selected. Do not change the stored value.
Saving: Off `{llama_thinking:false}`; On `{llama_thinking:true, thinking_effort:""}`; a level `{llama_thinking:true, thinking_effort:"low"}`.
The row gets the models of its panel (`thinkingRow(() => [...])`): image LLM = enhance + vision, H3 = brief + vision + LTX, LTX = brief + vision,
Music = one, Translation = one. It asks again when a model or backend changes and when the pointer enters it. Answers are kept 60 s.
Tooltip: in the file.

## What is sent (calls through the ComfyUI server: nothing to do, it reads the setting by itself)
For code that calls an LLM itself (`server-lib/cloud/llm.mjs`), same order as `nodes.py`:
- The level goes out only if the model has it; if not, nothing is added (model default). Basalt does not refuse an unknown level, so it must be checked.
- Connect Custom, on: `reasoning_effort: "<level>"`. Output tokens: + 2000 (minimal), + 6000 (low), + 16000 (others), at most half of a known context.
  HTTP 400/422: again with the old token number, then without the level. Wait 600 s instead of 180.
- OpenRouter, on: `reasoning: {…, effort: "<level>"}`, same extra tokens, wait at least 300 s. HTTP 400/402 whose text names reasoning / effort / token / context:
  again with the old token number, then without the level.
- Off: unchanged.
- Empty answer with `finish_reason: "length"` (custom): `The model used up all its output tokens before it answered. Choose a lower Thinking level, or turn Thinking off.`
- `/tj_shared/custom_llm/chat` takes `effort` beside `thinking`; without them the shared setting decides. The server checks the level and adds the tokens by itself.

## Where
- Web: `src/shared/thinkingSetting.ts`, `translateConfig.ts`, and the callers `llmSettingsSection.ts`, `translationSettings.ts`, `tools/ltx25/settings.ts`,
  `tools/minimax_h3/settings.ts` (2), `tools/music/view.ts`; `server-lib/cloud/llm.mjs` (`thinkingOn`, the OpenRouter and custom calls, the setting defaults) and a
  cloud-mode answer for `/tj_shared/thinking_levels` next to the other routes it stands in for.
- Canvers: `src/backend/translateConfig.ts`, `src/panels/SettingsPanel.tsx` `ThinkingRow` (each tab passes its own model), `mcp/server.mjs` is built from the source;
  `server-lib/cloud/llm.mjs` comes from the web unchanged, after the web has finished it.

## Found on the way (H3 settings, LLM tab)
The two LTX instruction boxes were empty on screen although the text was there: `el("textarea", {value})` sets an attribute, which a textarea ignores. Typing into the
empty box replaced the instruction. Now `t.value = …`. Check the same place in the apps.

## Checks
1. Stand-in server with `supported_efforts` xhigh/high/low/none: off, on, low, xhigh, medium (not offered: no level sent), a 400 on the level, a 400 on the tokens, an empty answer.
2. The list: one model, two models with different levels, no server, GGUF.
3. Choose a level in one panel: every other open panel shows it.
4. Real Basalt once: Prompt Enhance and a translation with a level. Put `llama_thinking` / `thinking_effort` back afterwards (now: false, "").
   Measured here, same prompt: none 0, low 111, high 238, xhigh 303 characters of thinking.

## Result (2027-01-01)
- Node v1.102.7. Web v0.68.0 (d84000f), Canvers v2.70.0 (262f81c). Compared with the node code; each app tested a level on the real Basalt.
- Found by Canvers: in cloud mode an OpenRouter answer with `<think>…</think>` inside its text stayed in the enhanced prompt. `openrouter()` in
  `server-lib/cloud/llm.mjs` now returns `afterClosingThink(…)`, like the node's `_clean_llm_output` (web v0.68.1 a2252e0, Canvers v2.70.0).
- Canvers waited only 300 s for an answer in cloud mode: now 700 s, longer than the 650 s of its server.
- Not tested: real OpenRouter levels in the two apps, picture analysis and the video / music calls with a level.
