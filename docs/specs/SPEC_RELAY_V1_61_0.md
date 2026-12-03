# SPEC_RELAY_V1_61_0 — H3 Image Generator: its own Prompt Edit, Asset Library references, Write from the reference pictures

Node release: **v1.61.0**, commit `76459d7` (after v1.60.1 `3f0efda`, which web already has).
Source of truth (same PC, read these files directly and port them; do not guess):

| node file | what |
|---|---|
| `web/minimax/ui_image_prompt_edit_minimax.js` (NEW, ~620 lines) | the whole new Prompt Edit + helpers (`imageLibraryRef`, `imageRefCount`, `libraryTagMap`, `referencePictures`, `tokensToTags`, `tagsToTokens`, `r2iUserText`, `referenceContext`, `resolveLibraryRefs`, `createImagePromptEdit`) |
| `web/one_node_minimax_h3.js` | wiring: Prompt Edit creation, left-menu Source switch, Generate resolve, `@` list on the main box, gallery Reuse |
| `web/minimax/core_minimax.js` | 2 new state keys |
| `web/shared/llm_panel.js` | additive export `llmPanelParts` only (attachLLMPanel unchanged) |
| `web/shared/reflib_refpanel.js` | new optional `collapsibleReport` for `mountLibraryRefs` |
| `nodes.py` | new route `/tj_studio_one/llm/h3_image_write` + helper `_openrouter_parts` (same ComfyUI server — **no port needed**, already live after the restart) |

Scope: MiniMax H3 **Image Generator** mode, sub-modes **T2I** and **R2I** only. Character Sheet is unchanged (it never opens this Prompt Edit and keeps file slots only). Video modes unchanged.

---

## 1. State keys (core_minimax.js `defaultState`, right after `imgRefImageSize`)

```js
imgRefSource: saved.imgRefSource === "library" ? "library" : "files",
imgAssetRef: normalizeAssetRef(saved.imgAssetRef),
```
`imgAssetRef` has the same shape as the video `assetRef`: `{ project, ids, first, last }` (R2I uses `project` OR `ids`).

## 2. Prompt Edit replaced (T2I / R2I "🔍 Prompt Edit" / editBtn)

The old block in one_node_minimax_h3.js (the `imgPromptExpandEl` div + `imgPxHdr` + `imgPxTA` + `attachLLMPanel({...})`) is removed and replaced by:

```js
const imgLlmApi = createImagePromptEdit({
  state, persist, showPopup,
  openSettings: () => ctx.openImageLlmSettings?.() ?? settingsOv?.show(),
  getMainBil: () => imgInlineBil,
  onModeChange: () => { renderLeft(); renderPrompts(); restoreModeResult(); },
  onRefsChange: () => renderLeft(),
  protect: () => h3ProtectWords(state),
});
const imgPromptExpandEl = imgLlmApi.el;
const imgPromptExpandOv = { show: () => imgLlmApi.show(), hide: () => imgLlmApi.hide() };
```
Returned API: `el, show, hide, enhance` (Auto Enhance: enhances the English master `state.imgPrompt`), `refine` (main box Refine), `syncFormat`, `refreshRefs`, `setText`.
Auto Enhance in `runImageGen`: the two lines `imgLlmApi.syncFormat?.(); imgPxTA.value = state.imgPrompt;` are removed — only `await imgLlmApi.enhance();` stays.

### Layout, top to bottom (exact labels)
1. **Header**: `🔍 MiniMax H3 Image — Prompt Edit` · pills `T2I · Text to Image` / `R2I · Reference to Image` (switch sets `state.imageGenMode`, persists, calls onModeChange) · grey text `Model Format: MiniMax H3 Image (T2I)` or `(R2I)` · `✓ Apply` (apply + close) · `✕ Close`. Esc closes.
2. **Top row** — left: analysis image drop zone (click / drop / Ctrl+V paste / 🖼 gallery button opening the picker on tab `minimaxh3`, ✕ clear, resized to ≤1 MP JPEG). Right column: URL input + Download (`/tj_studio_one/llm/download_image`) · Vision Task select + LLM settings button · row of Aesthetic / Seed / Seed mode (Random, Fixed, +1, -1) · Extra Instructions textarea. Same i18n keys as the shared popup (`llm_img_drop`, `llm_url_placeholder`, `llm_btn_download`, `llm_lbl_vision_task`, `llm_settings_btn`, `llm_lbl_aesthetic`, `llm_lbl_seed`, `llm_lbl_seed_mode`, `llm_lbl_extra_instructions`). Values are the shared LLM settings (`vision_task`, `aesthetic`, `seed`, `seed_mode`, `extra_instructions`). **There is no Model Format select** — it is fixed by the sub-mode and sent per request; the shared `model_format` setting is never written.
   - In **R2I** the drop zone and the URL row are hidden (Write uses the reference pictures, §4).
3. **REFERENCES box** (R2I only): title `REFERENCES`, `sourceToggle` (`Files / Gallery` | `Asset Library`), hint text:
   - files: `Click a card to insert its <Picture N> · drag to reorder in the left menu.` — one 70px card per `state.imgRefImages` entry labelled `<Picture N>` + file name; clicking inserts `<Picture N>` at the cursor; a `+ add` card opens the gallery picker (tab `minimaxh3`) and appends (max 9, MP 1.0).
   - library: `Click a card to insert its @token · type @ in the prompt to list them · @tokens become <Picture N> at Generate.` — `mountLibraryRefs({ mode: "reference", sideReport: true, note: "Images only (up to 9 pictures). The left menu's file slots are not used while this is on.", getRef, getPrompt, onChange })`, then a row of cards (thumb, `@token`, `<Picture N> name`); clicking inserts the token.
4. **Action row**: `🖼 <llm_btn_analyze_write>` (T2I) / `🖼 참조 이미지로 프롬프트 쓰기` (R2I) with the `llm_chk_use_existing` checkbox under it · `llm_btn_enhance` · `llm_btn_refine` · `llm_btn_apply`.
   Write is enabled when: T2I → an analysis image is loaded; R2I → at least one reference (files count > 0, or library picked).
5. **Prompt box** (KO / EN via `attachBilingual` on `state.imgPrompt`), `@` autocomplete (`attachAtComplete`, R2I library items only), busy overlay.
6. Footer (applied backends + models, same text as the shared popup) and the `llm_btn_show_log` request log.

## 3. Enhance (both sub-modes) — IMPORTANT server behaviour

`/tj_studio_one/llm/enhance` with `model_format` = `MiniMax H3 Image (T2I)` / `(R2I)` swaps the system prompt for the official H3 Image prompt (`h3_image_formats.json`) **and drops `extra_instructions`**. So for R2I the client builds the user text in the official R2I input shape (`r2iUserText`):

```
Reference Media: <Picture 1>, aspect_ratio unavailable. (Image pixels are not attached on this route; it shows: 민수, character.)
Reference Media: <Picture 2>, aspect_ratio unavailable. (...; it shows: 민수의_아파트_침실, background.)
Additional user notes: <Extra Instructions, if any>
User Editing Instruction: "<the box text, @tokens already turned into <Picture N>>"
User Aspect Ratio Selection: 2:3        (from state.imgAspect "2:3 Portrait"; "adaptive" if none)
```
Files source: one `Reference Media: <Picture N>, aspect_ratio unavailable. (Image pixels are not attached on this route.)` line per file.
Before the request library `@tokens` → their `<Picture N>` (`tokensToTags`, longest token first, token must not be followed by a letter/digit/Hangul); after it `<Picture N>` → `@token` again (`tagsToTokens`; an image set with several labels keeps its tags). The label list comes from `reflib.resolve({mode:"assets"|"project", ..., prompt:""}).attached[].label` (`libraryTagMap`).
Request body = the shared enhance body with `model_format: "MiniMax H3 Image (R2I)"` (or T2I) and `extra_instructions` set to the reference block.

## 4. Write

- **T2I**: as before (`/tj_studio_one/llm/image_to_prompt` with the analysis image), `model_format` fixed to the T2I name.
- **R2I**: new route `POST /tj_studio_one/llm/h3_image_write` (already on the shared server):
  ```json
  { "model_format": "MiniMax H3 Image (R2I)",
    "images": [{ "label": "<Picture 1>", "b64": "data:image/jpeg;base64,...", "aspect": "3:4" }, ...],   // ≤9, ≤1 MP JPEG, exact W:H reduced by gcd
    "instruction": "<box text with <Picture N>>  (empty box → \"Combine the reference pictures into one coherent target image.\")",
    "aspect": "2:3", "notes": "<Extra Instructions>",
    "backend": "openrouter"|"custom", "or_model", "custom_base", "custom_model", "custom_ctx", "max_tokens", "temperature" }
  ```
  Reply `{ ok, result, debug_thought }` (result = expanded_caption). Only Open Router / Connect Custom (vision fields `backend_vision`, `or_model_vision`, `custom_*_vision`); for any other backend the page shows: `Writing from the reference pictures sends several images at once — set ⚙ Settings → LLM → Image → Prompt Write to Open Router or Connect Custom.`
  Pictures: files from `/view?filename=…&type=input`; library from `reflib.fileUrl({id})` (image sets: one picture per member id), in `<Picture N>` order. Result goes through `tagsToTokens`.

## 5. Left menu (renderImageGenLeft), R2I

Before the reference slot grid a panel: label `Reference Images` + `sourceToggle`. Switching to library creates `emptyAssetRef()` if none; persist, `renderLeft()`, `imgLlmApi.refreshRefs()`.
- library: `mountLibraryRefs({ mode: "reference", collapsibleReport: true, note: "Images only, up to 9 pictures. Name them in the prompt with their @token (type @); they become <Picture N> at Generate. The file slots are not used.", getRef, getPrompt: () => state.imgPrompt, onChange })` + the existing `Reference size` select (match / max). The file slot grid and `🎨 Add from H3 Images` are **not shown**.
- files: unchanged grid. Condition for the grid is now `(subMode === "ref2i" && state.imgRefSource !== "library") || subMode === "charsheet"`.
- `collapsibleReport` (reflib_refpanel.js): the Load result textarea starts hidden; a `▸ Result` / `▾ Result` button sits next to `Load`; Load unfolds it. Default false → other panels unchanged.
- Main prompt box (`renderImageGenPrompt`, not Character Sheet): `attachAtComplete` with the R2I library items.

## 6. Generate (runImageGen)

- No-reference warning uses `imageRefCount(state)`; with library source and nothing picked the text is: `Reference to Image is set to the Asset Library but no asset / project is picked — pick one in the Reference Images box (or turn off "Warn if no reference image" to run without one).`
- After `ensureEnglishPrompts("image")`: `const libRun = subMode === "ref2i" ? await resolveLibraryRefs(state, state.imgPrompt || "") : null;` — `reflib.resolve` → `resolved_prompt` (`@tokens` → `<Picture N>`), every image (set members too) uploaded to input as `h3img_asset_<id>.<ext>` (`/upload/image`, overwrite true); errors for non-image assets or more than 9 pictures.
- Graph options: `refImages: libRun ? libRun.refImages : state.imgRefImages`, `refImageMps: libRun ? libRun.refImageMps (all 1.0) : state.imgRefImagesMp`, `prompt: libRun ? libRun.prompt : state.imgPrompt`. The graph itself is unchanged.
- Meta: `refImages` = the uploaded files when library, plus `refSource: "library", assetRef: state.imgAssetRef, resolvedPrompt`.
- Gallery Reuse: `meta.refSource === "library" && meta.assetRef` → `imgRefSource = "library"`, `imgAssetRef = normalizeAssetRef(meta.assetRef)`; otherwise (ref2i) `imgRefSource = "files"` and `imgRefImages` from meta.

## 7. Verified on the node

Enhance with 2 library assets (OpenRouter) → official R2I structure with `@민수` / `@민수의_아파트_침실` kept; Write from the pictures via OpenRouter and via Connect Custom; Write with file references; real R2I render from 2 assets (prompt sent `<Picture 1> … <Picture 2>`, LoadImage `h3img_asset_118.png`, `h3img_asset_123.png`, 832x1216, no errors); Load result fold.
