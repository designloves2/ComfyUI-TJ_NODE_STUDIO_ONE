# SPEC_RELAY_CANVERS_ASSET_TAB — Asset tab (library + Mods) in Canvers' left menu

For: AI One Studio Canvers session. Follows `SPEC_RELAY_HISTORY_REFMOD.md` (Canvers v2.43.0 ported the RefMod *card* but marked the Asset > Mods tab "not applicable"; the user now wants an Asset tab in the left menu).

## Goal
A left-menu **Asset** entry that opens a full panel with the same function as the node pack's Asset screen:
1. **Assets** sub-tab: the shared reference library (`/tj_node/reflib/*`, categories incl. user-managed categories from v2.39.0): browse by category, search, thumbnails, add (upload), rename/move/delete, set video/audio in-out trim (`settings.start/end`), preview (video/audio player).
2. **Mods** sub-tab (RefMod): list/filter/details/Use/Register/Import/Delete exactly as in `web/minimax/refmod_browser.js` + `refmod_create.js` of ComfyUI-TJ_NODE_STUDIO_ONE (v1.71.0).
Reuse what Canvers already has (`src/backend/assetlib.ts`, the categories UI from v2.39.0); only add what is missing. Do not invent a second library store — the data lives on the ComfyUI server.

## Source files to read and port (node pack, `C:\AI\ComfyUI-Easy-Install\ComfyUI\custom_nodes\ComfyUI-TJ_NODE_STUDIO_ONE`)
- `web/shared/reflib_browser.js` (Assets/Projects/Mods tab layout, `mods` option), `reflib_api.js`, `reflib_categories.js`, `reflib_dom.js`.
- `web/minimax/refmod.js`, `refmod_browser.js`, `refmod_create.js` (copy logic and strings exactly).
- Server routes already live (same ComfyUI server, nothing to port): core `/tj_node/reflib/*` (assets, file/{id}, thumb/{id}, categories); pack `/refmods/library`; ours `POST /tj_studio_one/refmods/{delete,import,preview_file,preview_meta}`, `GET /tj_studio_one/refmods/{previews,preview_file}`. Add `/tj_studio_one/refmods` and `/refmods` (already done) and `/tj_node/reflib` to your dev/prod proxy if missing.

## Behaviour that must match
- Mods list: small square thumbnails (max 3 + "+N"; video ▶, audio 🔊); details: thumbnails keep their own aspect ratio (max 240px), `<audio controls preload="metadata">`; mods made elsewhere show "No preview saved" text.
- "Use in RefMod" fills the first empty slot of the `h3-refmod` card (or the card's selection) and turns it on; if no RefMod card exists on the canvas, offer to create one.
- Register dialog: pick assets (images ≤16, videos ≤8, audio ≤1, thumbnails in rows), Name, Mode (Full/Compressed, default Full), Type, Max tokens 5120, Description, "Images separate". Graph: VAELoader + LoadImage / VHS_LoadVideo(+trim) / LoadAudio(+TrimAudioDuration) → `MiniMaxH3RefModMasterExtract` with `save_layout:"bundle"`; then upload previews (library thumbnails for images/videos, the audio file). Needs the H3 video VAE (+ audio VAE for audio) from Canvers' H3 settings; clear error if missing.
- While registering: notice "등록 중입니다 / Registering…" with a 0–100 % bar (copy 0–20, encode 20–85 using ComfyUI progress events, previews 90, done 100) and finally "등록이 완료되었습니다 / Registration complete."; Close disabled while running.
- Import: file picker for `.safetensors` (multiple), raw POST to import route, ask before overwrite (`exists:true` response).
- Delete: 2-step confirm, moves to `user/tj_refmod_trash` (never a hard delete).
- The RefMod card's/left menu "?" text must say a mod must be registered in the Asset tab first.
- Show the "ComfyUI-MiniMaxH3Mod not installed" message when `/refmods/library` fails.

## Done when
Typecheck/build pass; verified against the live server (127.0.0.1:8188): list with thumbnails, details, register one image-only mod (or use the kept `zz_refmod_test_trio`), import validation (a non-safetensors file is rejected), delete to trash. Do not delete the user's `zz_refmod_test_trio` or asset #145. Real renders are tested by the user later.
Then: CHANGELOG, README, version bump (next minor), commit/push/release, and report the release URL + what was not done to the ComfyUI-TJ_NODE_STUDIO_ONE session.
