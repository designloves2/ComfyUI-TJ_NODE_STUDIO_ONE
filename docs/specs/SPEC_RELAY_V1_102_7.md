# v1.102.7 - Settings: the image tools too, and stored values that were never shown

Follows `SPEC_RELAY_V1_102_6.md` (same rule, same `config_sync.js`). Server change: `nodes.py` (two values added to two
GET answers), ComfyUI on this PC is already restarted with it.

Studio source: `web/shared/config_sync.js` `saveAllButton`, the settings windows of the 9 image tools, their `api_*.js`,
`web/one_node_image_studio.js`, `web/minimax/ui_app_settings_minimax.js`, `web/ltx25/ui_app_settings_ltx25.js`.

## 1. Save All of the 9 image tools
Krea 2, Moss, Z-Image, Anima, SDXL, Qwen 2.1, Ideogram 4.6, Qwen 2511, Flux 2 Klein. `getConfig`/`saveConfig` come from
`makeConfigSync`, the button from `saveAllButton(btn, load, save)`:
- `load` = `getConfig(state)` + filling the fields + the model lists. It runs once right away.
- A click while that first read is under way: `⏳ Reading settings…`, wait for it, then save. (Before, a click before the
  model lists arrived stored empty model names.)
- The first read failed: read again now, save nothing. `↻ Settings read — check, then save again`, or
  `⚠ Not saved — ComfyUI is not answering` (4 s each).
- Saved: `✓ Saved!` (1.5 s). Error answer: `⚠ Not saved — ComfyUI is not answering`, the next click sends it again.
- `btn._tjSaved`: promise, true when everything was stored. `btn._tjRead`: promise, done when the stored values are shown.
- SDXL closes its window only after an OK answer.
- Qwen 2.1's own delayed save (`changed()`): `saveConfig(p, state, { all: true })`.

## 2. Stored values that a new screen replaced with the built-in ones
The state starts with a built-in value, so "fill it only when empty" never took the stored one, and Save All then wrote the
built-in one over it. The stored value is now taken when the field is empty **or still equals the built-in value**:
| Tool | Setting |
|---|---|
| H3, LTX | `ltx_llm_prompt` (`LTX_UPSCALE_LLM_PROMPT`), `ltx_convert_prompt` (`LTX_CONVERT_LLM_PROMPT`), `turbo_lora_strength` (1) |
| LTX | `distilled_lora_on` (off), `distilled_lora_strength` (0.5) |
| Klein, SDXL | `negative_prompt` (`DEFAULT_NEG`, exported from `core_*.js` now) |
| Moss | `negative_prompt` (`DEFAULT_NEGATIVE`) |
| Qwen 2.1 | `pose_sam_model` (`POSE_SAM3D_MODEL_DEFAULT`) |
| SDXL | `negative_prompt`, `prompt_suffix`, `model_loader_mode` were not read at all. `model_loader_mode` only when the screen has no checkpoint and no UNet yet |

Server, missing in the GET answer until now: `h3_llama_image_mode` (H3, LTX; "each"/"batch"), `output_mode_visible` (Krea 2).
Nothing to do in the apps when they already read these keys.

## 3. Save & continue (the "Unsaved changes" question)
It waited 0.7 s and went on, saved or not. Now it waits for `btn._tjSaved`: stored = go on; not stored = the question closes,
the window stays, and the save button says why. The model stays marked as changed until it is really stored.
OUTPUT tab: only the folders that were stored are taken off the list; `⚠ Not saved — try again` (4 s) when one is left.
OUTPUT tab: a model that was not opened yet showed an empty folder field. It is filled when its settings are read (`_tjRead`).

## Checks (catch every POST; do not write to the real server)
1. **Every stored value different from the built-in one** (flip booleans, change numbers and texts; add the fake model names to
   the `/models` lists) → new screen with empty browser storage → Save All without touching anything: the request is empty.
   This is the check that found section 2. Do it for all 11 tools.
2. Change one value → only that key. Answer 500 → "Not saved", next click sends it again. Click once more → nothing.
3. Page opened while `GET …/config` fails → first click "Not saved", after it answers "Settings read", then "Saved!".
4. Change a value, switch the tab, Save & continue: with 500 it stays, with 200 it moves on.
5. OUTPUT tab right after opening Settings: all folders are filled in.

## Result (2027-01-01)
- Web v0.68.0 (d84000f): all 11 tools, compared with the node code, stand-in checks 1-5 passed.
- Canvers v2.70.0 (262f81c) has no such settings windows. Its translation settings took the server's values over only once and could write old ones back:
  they now follow the server, and only changed values are saved.
- Found by the web: the server stored `output_mode_visible` (SDXL) and `fbc_max_consecutive_hits` (MiniMax H3) without returning them. Both are in the GET answer
  since v1.102.7; `fbc_max_consecutive_hits` is null when it was never saved.
