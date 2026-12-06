# SPEC_RELAY_HISTORY_REFMOD — Prompt history + H3 RefMod (for web AI_One_Studio and Canvers)

Source repo: `C:\AI\ComfyUI-Easy-Install\ComfyUI\custom_nodes\ComfyUI-TJ_NODE_STUDIO_ONE` (working tree, not yet committed/released; the user approved relaying this). Read the named files there; port them exactly, adapting only imports/paths to your project's structure. Both parts need a ComfyUI **server restart** on the shared server (new Python routes) — already restarted on this PC. Report back with a PORT_LEDGER row.

Part A (prompt history) applies to web and Canvers wherever a prompt box / LLM prompt tools exist. Part B (RefMod) applies to the H3 video reference mode only (web: H3 node; Canvers: the H3 reference card if one exists — otherwise say "not applicable" and why).

## Part A — Prompt history
Rule: remember only what the USER typed, never LLM output. Per node key, max count set by the user (default 50, max 1000).

Server (already live, same ComfyUI server — no porting): `prompt_history_backend.py` — `GET /tj_studio_one/../tj_shared/prompt_history?node=<key>`, `POST /tj_shared/prompt_history` body `{node, action: add|delete|clear|trim, ...}`. Files `history/<node>.json` in the node pack (recreated if deleted).

Frontend to port: `web/shared/prompt_history.js` (copy whole file): `recordPrompt(node,text,mode)`, `markMachine/isMachine/unmark` (hash of LLM output kept in localStorage `tj_history_machine_<node>`, last 300; text that is a known machine result is NOT recorded), `openHistory(node,{onPick})` popup (click row loads; checkboxes; Delete selected; Clear all with 2-step confirm; Select all), `historyButton(like,node,onPick)`, `historySettingsRow(node)` (max count, localStorage `tj_history_max_<node>`).

Wiring (see the node pack for exact places):
1. Record the user's text right BEFORE Enhance / Refine / Write (`recordUser()` in `web/shared/llm_panel.js`), and before Generate when the prompt box has user text (`ensure()` in `web/shared/bilingual_image.js`).
2. After any LLM result is written into a box call `markMachine(key, text)`; when the user loads a history row call `unmark`.
3. Main prompt header: a `🕘 History` button placed leftmost, directly LEFT of `✨ Prompt Enhance` (`web/shared/prompt_header.js`: `enhance.before(history)`). Prompt Edit windows get the same button (`llm_panel.js` action row; H3 `ui_prompt_edit_minimax.js`, `ui_image_prompt_edit_minimax.js`; LTX `ui_prompt_edit_ltx25.js`; Music `one_node_music.js` with keys `music_lyrics` / `music_style`).
4. Settings: a "Prompt history" row (max count) in the Model/Output tab (`settings_tabs.js`, H3 / LTX / Music settings).
Keys: image nodes = their node key (krea2, zimage, klein, sdxl, anima, moss, qwen21, qwen2511, vertex), `minimax_h3` (H3 image), `minimax_h3_video`, `ltx25`, `music_lyrics`, `music_style`. ITDA not applied.

## Part B — H3 RefMod (requires custom node pack ComfyUI-MiniMaxH3Mod)
Pack: https://github.com/Luisacaotica/ComfyUI-MiniMaxH3Mod (add it to your installer / dependency list as an OPTIONAL pack; node classes `MiniMaxH3RefModsLoader`, `MiniMaxH3RefModApply` must be in your "available nodes" list — there are TWO such lists in this pack: `web/minimax/api_minimax.js` and `nodes.py`; do the same).

What it is: saved reference latents (`.safetensors` in `models/refmods`) that ride the model's reference path. Reference mode only.

Server routes (already live, no porting): `refmod_backend.py` — `POST /tj_studio_one/refmods/delete {path}` (moves to `user/tj_refmod_trash`), `POST /tj_studio_one/refmods/import?name=<file>[&overwrite=1]` (raw body = .safetensors, validated), `POST .../preview_file?name&file[&reset=1]`, `POST .../preview_meta`, `GET .../previews`, `GET .../preview_file?name&file`. Pack route used: `GET /refmods/library`.

Frontend to port (copy files from `web/minimax/`): `refmod.js` (state `refMod = {on, retention, slots:[{name,strength,copies}]}` max 8 slots, `refModActive`, `addRefModToGraph`, list/preview/import helpers), `refmod_browser.js` (Asset > Mods tab: type filter, list with square thumbnails (max 3 + "+N"), detail with aspect-ratio-preserving thumbnails and an `<audio controls>` player, "Use in RefMod", Delete with 2-step confirm, "⇪ Import mod file", "＋ Register mod"), `refmod_create.js` (register dialog; copies assets to input, builds VAELoader + LoadImage / VHS_LoadVideo (+trim) / LoadAudio(+TrimAudioDuration) → `MiniMaxH3RefModMasterExtract` with `save_layout:"bundle"`, then uploads previews; shows the notice "등록 중입니다 / Registering…" with a 0–100 % bar and "등록이 완료되었습니다 / Registration complete."; Close is disabled while running).
Hooks:
- `core_minimax.js` defaultState: `refMod: normalizeRefMod(saved.refMod)` (new state key must be in the allow-list).
- `graph_builder_minimax.js`: ids `MM:refmod_loader`, `MM:refmod_apply`, `MM:refmod_apply_hr`; after the reference conditioning link is known and BEFORE `TJ_FreeTextEncoderVRAM`/BasicGuider, if `refModActive(state, avail)` insert Loader → Apply and use the Apply output as the conditioning (also for the 7+1 high-res conditioning). Off / non-reference mode / pack missing → nothing is added.
- `one_node_minimax_h3.js`: left-menu accordion "RefMod" (after Images, Reference mode only): checkbox "Use RefMod", slots (mod select, Strength 0–1, Copies 1–10, ✕), "+ Add RefMod", "↻ Refresh", Retention, token estimate (warn > 6000), not-installed warning. Its "?" help text MUST start with: a RefMod must be registered in the Asset tab first (Asset > Mods > ＋ Register mod, or ⇪ Import mod file); only registered mods appear in the list.
- `web/shared/reflib_browser.js`: optional `mods` param adds the third "Mods" tab.
- Requires H3 video VAE (+ audio VAE for audio refs) set in settings; the register dialog throws a clear error if missing.
Not supported by design: Image Generator (T2I/R2I). Known untested: a real render with a mod applied; user will test generation later.

## Verified here (2026-12-07)
History flows (Krea2 fake LLM), 11 nodes create without errors; RefMod: availability, accordion + persistence, graph insertion (on/off/t2v), register from image+video+audio (bundle, previews saved), list + detail thumbnails, audio player, delete to trash, import validation (bad file rejected, duplicate guarded), progress bar. Registered test assets/mods are kept for the user's own tests.
