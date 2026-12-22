# Relay: one Thinking switch for every LLM call (default OFF)

User's order: the LLM thinking on/off goes into the settings, default off, for every feature that uses an LLM, not only translation.

## Server (nothing to port, same ComfyUI server; restart needed)
- The switch is `llama_thinking` in `/tj_shared/translate_config` (GET / POST `{llama_thinking: bool}`, pushed to open pages as `tj_translate_config`). The key is old, the meaning is now "every LLM call".
- `nodes.py` reads it by itself for: `/tj_studio_one/llm/enhance`, `/llm/image_to_prompt` (one or several pictures), `/llm/h3_image_write`, `/tj_shared/translate_llm`, `/music_one/llm/run`, `/minimax_h3_one/llm/analyze`, `/write_brief`, `/custom_analyze`, `/custom_write_brief` and the LTX twins. Every backend: GGUF, ComfyUI Native, OpenRouter, Connect Custom.
- A request to `/llm/enhance`, `/llm/image_to_prompt` or `/music_one/llm/run` may still carry its own `no_think: true|false`; for local backends it wins over the switch. Do not send it unless the app has its own switch.

## Page
1. `web/shared/thinking_setting.js`: `thinkingRow()` (label `Thinking (all LLM calls, every node)`, options `Off (answer at once)` / `On (model default)`, tooltip in the file) and `thinkingOn()`. Saves at once through `setTranslateConfig`, follows changes made elsewhere.
2. Where the row is, always visible whatever the backend:
   - image LLM settings: `web/shared/llm_panel.js`, after the two backend blocks, before the number row
   - MiniMax H3 and LTX 2.5 LLM tab: `renderModelPickers`, after the last role, before the OpenRouter key
   - MusicMaker LLM tab: under Backend
   - Translation: under the backend controls (it used to be inside the GGUF block only)
3. `web/shared/native_llm_opts.js`: the `thinking` checkbox and its stored value are removed; `nativeGenNode` sets `thinking: await thinkingOn()`.

## Apps that call an LLM without this server (own OpenRouter / custom calls)
Same order as `nodes.py` `_openrouter_post` / `_h3_custom_chat`:
- OpenRouter, switch off: `reasoning: {exclude: true, enabled: false}` without `effort`; on HTTP 400 that mentions reasoning/effort send `{exclude: true, effort: "low"}`, then `{exclude: true}`.
- Connect Custom, switch off: add `reasoning_effort: "none"` and `chat_template_kwargs: {enable_thinking: false}`; on HTTP 400/422 only `reasoning_effort`, then neither.
- Switch on: the request as before.
