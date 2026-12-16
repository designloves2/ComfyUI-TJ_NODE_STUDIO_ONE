# SPEC_RELAY_V1_96_8 — Local GGUF: analyze reference images one at a time OR all at once

Node release v1.96.8. The server route is the same ComfyUI server the web uses, so **no server work for the web** except the ComfyUI restart (already done on this PC). Needs ComfyUI-TJ_NODE v2.38.0+.

## Server (already in nodes.py, nothing to port)
`POST /tj_studio_one/llm/image_to_prompt` now also accepts `images_b64` (list of base64 images, max 16) with `backend: "local"`:
body `{ images_b64: [...], backend: "local", gguf_model, mmproj_file, custom_instruction, n_ctx, max_tokens }` -> `{ ok, result, usage, images }`.
`mmproj_file` is required ("none" returns an error). One request, the model runs once; each picture keeps its own size (no padding).

## Page (port this, same labels)
1. New function next to `analyzeImageLlama` (node: `web/minimax/api_minimax.js` and `web/ltx25/api_ltx25.js`, `analyzeImagesLlamaBatch(imagesB64, ggufModel, mmprojFile, customInstruction, nCtx, maxTokens)`): POST the body above, return `d.result`, throw `d.error`.
2. New setting `h3LlamaImageMode`: `"each"` (default) or `"batch"`. Node: `core_minimax.js` / `core_ltx25.js` defaultState (`saved.h3LlamaImageMode === "batch" ? "batch" : "each"`), saved/loaded in the config as `h3_llama_image_mode` (`ui_app_settings_minimax.js` / `ui_app_settings_ltx25.js`, three places next to `h3_llama_n_ctx`).
3. Settings UI: in the Llama GGUF block, right after "Context length (n_ctx)": label **Analyze images**, options **One image at a time** / **All images at once**.
4. Behavior in the reference-image description step (node: `describeImages` in `ui_prompt_edit_minimax.js` and `ui_prompt_edit_ltx25.js`): if the vision backend is Llama GGUF AND mode is `batch` AND more than one image -> build the prompt `"<vision system prompt> There are N images, in order. Describe each one separately, each on its own line starting with \"Image N: \"."`, base64 every image, one `analyzeImagesLlamaBatch` call, then the existing renumbering of the "Image N:" lines. Otherwise the existing per-image loop, unchanged.

## Verified on the node
Qwen3.5-9B + its BF16 mmproj, 3 different pictures: one at a time 74 s, all at once 19.9 s, each described correctly. H3 settings screen shows the choice and stores `each`/`batch`.
Not verified: other models taking several pictures (Qwen4, Gemma4, Qwen3-VL), LTX settings screen. Default stays "one at a time".
