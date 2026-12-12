# SPEC_RELAY_V1_94_0 — Ideogram 4.6 (web / Canvers)

Port the studio's implementation exactly; do not redesign. Source repo: `C:\AI\ComfyUI-Easy-Install\ComfyUI\custom_nodes\ComfyUI-TJ_NODE_STUDIO_ONE` (tag v1.94.0). The ComfyUI server is shared: restart it once, the routes `/ideogram46_one/*` already exist.

## Where it goes
Image editing group, right after Qwen 2.1, label `Ideogram 4.6`. Output folder `one_ideogram46`, history/template key `ideogram46`, Send to target `edit` (field `editImage`), gallery picker tab, prompt history source.

## Files to read and copy (all under web/ideogram46/)
- `core_ideogram46.js` — state keys, defaults, resolutions (multiples of 32), manual text.
- `graph_builder_ideogram46.js` — the four graphs: T2I, Layout (`layoutCaption`: key order and bbox `[ymin,xmin,ymax,xmax]` 0-1000), EDIT (ResizeImageMaskNode stretch-to-multiple 32, ReferenceMultiLatent keep resolution, turbo LoRA 2 steps, Ideogram46Snapback 15/8/60), Magic Prompt only (PreviewAny `IG:text`). Magic Prompt LoRA: LoraLoader strength_model 0, strength_clip 1; CLIPTextEncode uses the CLIP without it.
- `ui_left_ideogram46.js`, `ui_layout_ideogram46.js` — Layout (bbox) switch in T2I, small color-only canvas (top of the left panel, centered button), full-screen editor.
- `ui_prompt_edit_ideogram46.js` — Prompt Enhance uses the Magic Prompt graph, never the LLM backends.
- `one_node_ideogram46.js` — Auto Prompt: run Enhance first, keep the user's words in History, leave the JSON in the box, then generate (RunningHub: rewrite inside the graph). Boxes present = Auto Prompt hidden. Turbo Mode switch for both modes; separate T2I turbo LoRA slot (default none, 4 steps).
- `ko_view.js` — EN/한 read-only view (translate on press, pieces under 500 chars, completeness check, JSON shown as an outline).
- `ui_app_settings_ideogram46.js` — 6 model slots, preselect by official file name.

## Model files
ideogram_4.6_int8_convrot, qwen3vl_8b (CLIPLoader type `ideogram4`), flux2-vae, qwen3vl_8b_ideogram_4.6_magic_prompt_lora_bf16, ideogram_4_turbotime_v1. Weights are Ideogram 4.6 Non-Commercial: credit and state it in your README / notices.

## Also
`Send` button must restore its label after sending to the same model (`one_node_image_studio.js`, `label0`).
Verified in the studio: local T2I, Layout, Enhance, EDIT turbo+Snapback. Not verified: RunningHub run, multiple references.
