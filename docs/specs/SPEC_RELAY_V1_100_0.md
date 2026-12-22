# SPEC_RELAY v1.100.0 (from v1.99.0)

Copy the node, do not redesign. Every string, default and order below is final. `nodes.py` / `runninghub_backend.py` run on the shared ComfyUI: nothing to port there.

## 1. H3 Face Refine: the paste-back is ComfyUI-H3-FaceRefine-Plus only
Source: `web/minimax/graph_builder_minimax.js` `buildFaceRefineGraph` (search `FR.stitch`), `core_minimax.js` (search `frDefaults`), `one_node_minimax_h3.js` (`renderFaceRefineLeft`).
- Pack: https://github.com/AnniCodex/ComfyUI-H3-FaceRefine-Plus (MIT). The base pack ComfyUI-H3-FaceRefine is still needed (tracking, crop, denoise). There is no fallback to the old stitch. Missing node → error `Face Refine needs ComfyUI-H3-FaceRefine-Plus. Run install_requirements, then restart ComfyUI.`
- Chain after VAE decode: `H3FaceStitchPlus` → `H3FaceFlowLock` → `H3FaceToneMatch` → save. ToneMatch reads the source again through `VHS_LoadVideoFFmpeg` (same start and frame cap as the first loader).
- `H3FaceStitchPlus`: `mask_dilation 24, feather 24, tone_mode "freq_sep", lowpass_face_frac 0.15, detail_gain 1.4`; `paste_region`, `blend`, `undetected_frames` from the panel.
- `H3FaceFlowLock`: `sigma_frac 1/150, threshold 4, base_offset 0`.
- `H3FaceToneMatch`: `sigma_luma_frac 0.01, sigma_chroma_frac 1/300, source_offset 0, lip_fix true, face_detector` = file name of the Face Refine detector.
- Denoise is one number for every frame: per-frame multipliers fixed at 1.0 / 1.0, default **0.30**. A saved 0.40 (the old default) becomes 0.30 once (`frDefaults: 2`).
- Panel: DENOISE = Turbo, Steps, **Denoise strength**. STITCH = Paste region, Blend. Removed: Small-face ×, Large-face ×, Feather, Colour match.
- Broken last frames (old bug, in every port): H3 renders 17k+5 frames, and `H3InjectVideoLatent` fills a shorter clip with reference content that bleeds into the last frames (a 4 s range = 96 frames: frames 91–95 were scribbles). Between the tracker's crops and `H3InjectVideoLatent.images` put: `ImageFromBatch {batch_index -1, length 1}` → `RepeatImageBatch {amount 16}` → `ImageBatch {image1: crops, image2: repeated}` (ids `FR:tail_frame`, `FR:tail`, `FR:padded`). The surplus is cut off by the inject node and the stitch. Width / height / length of the conditioning stay linked to the tracker.
- CodecOPSD must stay out of Face Refine (`refState.codecOpsd.on = false`): v1.99.0 added its LoRA there by mistake, because Face Refine borrows Reference mode. Check your port for the same bug.
- RunningHub: the server swaps the three Plus nodes for the old `H3FaceStitch` by itself, send the same graph.

## 2. Qwen Image 2.1: ANGLE mode after POSE
Source: `web/one_node_qwen21.js` (`mountAngle`, Settings "ANGLE — Camera Angle Settings", Help), `web/qwen21/graph_builder_qwen21.js` `buildAnglePrompt` / `buildAngleGraph`, `web/qwen21/core_qwen21.js`, panel `web/qwen2511/ui_angle_qe.js` `mountAngleLeft(leftEl, st, ctx, opt)`.
- Mode order: T2I · I2I · EDIT · PAINT · POSE · ANGLE. The panel is the Qwen 2511 ANGLE panel, unchanged; only the sentence, the graph and the LoRA differ.
- State: `angleCameraImage ""`, `angleHorizontal 0`, `angleVertical 0`, `angleZoom 5`, `angleLoraModel "none"`, `angleLoraStrength 1`. Server config keys `angle_lora_model`, `angle_lora_strength`. No default LoRA.
- Sentence: `{azimuth} {elevation} {distance}`, **no `<sks>`**. Elevation: below -15 low-angle shot, below 15 eye-level shot, below 45 elevated shot, else high-angle shot. The PROMPT text goes after it, joined with `, `.
- Graph: EDIT conditioning with one image; the angle LoRA is the first LoRA.
- Errors: `No source image uploaded for ANGLE.` / `Select the Camera Angle LoRA in ⚙ Settings.`
- LoRA (user download, Apache-2.0): `qwen-image-2.1-qma-camera-angles.safetensors`, https://huggingface.co/gribbliest/qwen-image-2.1-qma-camera-angles → `models/loras/`.
- Camera Prompt is greyed out in ANGLE. "→ Angle" in the gallery viewer and in every Send to list.

## 3. A picture keeps the settings it was made with
Source: `runState` in the nine image model files, `run` in `runImageGen` (H3 Image).
- The settings saved with a picture are a copy taken when the graph is built. Before, they were read from the panel when the picture arrived, so changing the panel during a render saved the new values with the old picture (wrong Reuse).
- `web/shared/node_state.js` `_tjApplyState` writes the hidden state widget too: after Next Gen the panel came back with an earlier queue entry instead of the last settings. Check your queue: change the panel while two entries wait; the panel must end with what you left on it.

## 3b. CodecOPSD icon only on H3 video screens (replaces "always four" of v1.99.0)
Source: `web/shared/switch_strip.js`, `one_node_minimax_h3.js` (`codecCtl`).
- Image models, UPSCALE, Vertex Image and the H3 Image Generator show **three** icons: Grain, Camera, Turbo. H3 video screens keep four; there an icon that does nothing is still greyed out, not hidden.

## 3c. Switch settings open ABOVE the icon row
Source: `web/shared/switch_strip.js` `switchStrip`: append every `opts` block first, the icon row last. The row stays in place when Grain / Camera / Turbo / CodecOPSD opens its settings.
- The rule is "the icons do not move". "Above" is right where the panel is fixed at its bottom (node, Web, Canvers Simple mode). A Canvers canvas card is fixed at its top and grows down: there the settings open BELOW the row.

## 3d. Qwen 2511 ANGLE: high / low angle were swapped
Source: `web/qwen2511/core_qwen2511.js` `buildAnglePrompt`: `v < -15 ? "low-angle shot" : v < 15 ? "eye-level shot" : v < 45 ? "elevated shot" : "high-angle shot"`. Check your copy.

## 4. TaoMate in Postprocess (reported by Web, fixed in the node)
Source: `one_node_minimax_h3.js` (search `_ppSrcInfo`, `fm.generationMode`).
- References of the source clip are used when the clip's metadata says Reference under `mode` **or** `generationMode`.
- If the clip's size and length are not known yet they are read first; failing that: `Could not read the clip's size and length. Pick the source again.`
