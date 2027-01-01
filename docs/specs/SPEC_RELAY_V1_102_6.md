# v1.102.6 - Settings: save only what changed on this screen

Studio source: `web/shared/config_sync.js` (whole file), `web/minimax/ui_app_settings_minimax.js` and
`web/ltx25/ui_app_settings_ltx25.js` (`readFirst`, `saveNote`, `saveAll`, `saveLlmConfig`, `loadConfig`),
`web/minimax/api_minimax.js`, `web/ltx25/api_ltx25.js` (`getConfig`, `saveConfig`). No server change, no restart.

## The bug
H3 and LTX 2.5 posted every value the screen was holding to `/minimax_h3_one/config` and `/ltx25_one/config`.
A tab opened before the settings were changed somewhere else put the old values back.

## The rule
1. Remember what the server answered to `GET …/config`, per open tool (the studio keeps it per node `state`).
2. On save, send only the keys whose value differs from what is remembered (compared as JSON). Nothing differs: send nothing, and it counts as saved.
3. Update the remembered values at the moment of sending, not after the answer (two quick saves). If the answer is an error, forget those keys, so the next save sends them again.
4. A single value the user just picked (OpenRouter model, remembered LoRA) is always sent: `{ all: true }`.
5. Settings not read yet: do not save. Read them, redraw, and let the user save again.

## Button texts (Save All)
- `✓ Saved!` (1.5 s) only after an OK answer
- `⚠ Not saved — ComfyUI is not answering` (4 s)
- `↻ Settings read — check, then save again` (4 s)

## Where
- Web: `src/tools/minimax_h3/settings.ts` `saveAll`, `saveLlmConfig`; `src/tools/ltx25/settings.ts` `saveAll`, `saveLlmConfig`.
- Canvers: only if a screen posts a whole settings object to one of the two routes.

## Checks (catch the POST, do not write to the real server)
Load with the old LLM address → Save All: no LLM key in the request. Change one address → only that key.
Answer 500 → "Not saved", and the next save sends it again. Change it back → only that key.
