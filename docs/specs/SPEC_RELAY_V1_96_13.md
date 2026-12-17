# SPEC_RELAY_V1_96_13 — Film Grain on image nodes + gallery "Grain" (web port)

Source of truth: this repo, release v1.96.13 (refresh only, no server change). Port exactly; do not redesign.
Core: ComfyUI-TJ_NODE v2.40.0+ (class `TJ_FilmGrain`). Local only: RunningHub has no such node.
Images only (no video galleries). Canvers: not needed.

## 1. Shared module `web/shared/film_grain.js` (new, copy as is)
- `GRAIN_DEFAULTS = { on:false, amount:0.25, size:0.1, color:0, lumBias:0, noiseMode:"smooth" }`, `grainOf(state)`, `grainAvailable()` (GET /object_info/TJ_FilmGrain).
- `applyGrain(prompt, state)`: if `state.grain.on`, puts one `TJ_FilmGrain` node (id `<saveId>:grain`, inputs images/amount/size/color/lum_bias/noise_mode, `seed:0`, `animated:false`) in front of every final `SaveImage`/`PreviewImage`. Skips ids `^PP:`, ids containing samSave/poseRender, and prefixes containing "/pose/".
- `createGrainControl(state, {persist})`: capsule switch "Film Grain" (ON/OFF), options (Amount, Size, Color, Lum bias, Noise) shown only while ON.
- `openGrainDialog(imgs, onDone, metaApi, pool)` + `addGrainToImage(img, g)` for the gallery (section 3).

## 2. Switch in each image model (generation)
- State: add `grain: saved.grain || null` to every model `defaultState` (krea2, zimage, klein, sdxl, qwen21, qwen2511, anima, moss, ideogram46, H3 `core_minimax.js`).
- Left panel order, top to bottom: **Film Grain, Camera Prompt, Turbo Mode, SEED** (`createGrainControl(state, ctx).el` first, then camera, then turbo, then seed).
- Right before `queuePrompt(prompt)` in each `one_node_*.js`: `applyGrain(prompt, state)` (RunningHub path unchanged).
- UPSCALE tab (`web/upscale/studio_upscale.js`): switch above the run button, `applyGrain(buildUpscaleTabGraph(...), state)`.
- H3 Image Generator (`web/one_node_minimax_h3.js` `runImageGen`): `applyGrain(built.graph, state)` right after `buildOfficialImageGraph`; switch above the camera switch, visible only for T2I / R2I (hidden for Character Sheet and the video modes).
- Camera control title (`web/shared/camera_control.js`) is now "Camera Prompt" in both languages.

## 3. Gallery: add grain to existing pictures (images only)
- Top bar (same row as Select / Favs / Cache / Tools): a **✨ Grain** button, its left edge lined up with the first picture of the grid (`alignGrain`, padding computed from `grid.getBoundingClientRect().left`; title gets `flex:0 0 auto`, the Grain row `flex:1`).
- Click Grain = switches the gallery to select mode (checkboxes) and shows **Apply (N)** to its right (dimmed at 0). Click Grain again = leave select mode.
- While Grain mode is on, Delete and Move to… are hidden (they belong to plain Select mode only).
- Apply opens the settings window (`openGrainDialog`): thumbnails of the selected pictures only, Amount / Size / Color / Lum bias / Noise, **Add grain**. Runs one picture after another ("Adding grain… 2/5"), a failure does not stop the rest.
- Per picture: GET /view -> upload to input as `tj_grain_src.png` (overwrite) -> `LoadImage -> TJ_FilmGrain -> SaveImage` with prefix `<subfolder>/<name>_grain`; original kept. The source's meta is copied to the new file (`metaApi.load/save`, adds `grain` = settings) so Reuse works. Options remembered in localStorage `tj_grain_gallery`.
- Files: the nine `ui_gallery_*.js` (krea2, anima, moss, qwen21, qwen2511 `ui_gallery_qe2511.js`, ideogram46, klein, sdxl, zimage `ui_gallery.js`) and H3 `web/minimax/ui_gallery_minimax_images.js` (there `H3META` reads `v.meta`).
- Fix in the H3 image gallery: leaving select mode now also unchecks the cards and resets their border colour (borders stayed before).
- Web equivalent of `/view`, `/upload/image`, `/prompt`, `/history/<id>` is the same ComfyUI server; use the web app's own ComfyUI client.

Checked here: Krea 2 and H3 T2I real generations with grain; gallery grain on 1-2 pictures with meta copy; button placement, Apply, Delete hidden in Grain mode on screen (Krea 2 and H3 image gallery). Not checked on screen: the other 8 model galleries (same code).
Test renders: fashion content (editorial / lookbook), no RunningHub.
