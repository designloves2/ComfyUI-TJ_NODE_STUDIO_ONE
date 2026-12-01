# SPEC_FOLDER_SEQUENCE — EDIT mode folder batch (Folder Sequence) + preview background

Status (2026-12-02): **Qwen Image 2.1 EDIT only, on trial.** The user will test it longer and then decide
whether it goes into the other nodes. **Do not add it to other nodes or relay it to web/Canvers until the user says so.**
Not committed / not released yet at the time of writing.

## What it does
Runs every image of a folder through the EDIT panel one at a time, at its own size, with the prompt and settings
already in the panel. Not a ComfyUI node (a batch loader resizes everything to the first image; a list node loads
all images at once; a one-image node needs one queue entry per image).

1. ⚙ EDIT left menu → **📁 Folder Sequence** checkbox (state `folderSeqOn`).
2. **📂 Pick folder** (browser folder picker, `webkitdirectory`). Only png, jpg, jpeg, webp, bmp, tiff; natural sort (1, 2, 10).
3. **Start at** (optional, 1-based), **Limit (long edge) [px]** (state `folderSeqLimit`, default 2048).
4. **▶ Start** / **■ Stop** (stops after the current image; ComfyUI's own cancel stops at once). Progress `12 / 100 · file`, bar.
5. A failed image is skipped and listed under "Skipped (n)". Result file = original name (`img2.png` → `img2_00001_.png`).

Per image: size read in the browser (`createImageBitmap`, one image) → upload to `input/tj_folder_seq/` →
put in Image 1 → normal Generate (Auto Enhance skipped, prompt fixed; seed follows the seed mode) → wait →
delete the uploaded copy (`POST /tj_shared/folder_seq/discard`, only files directly in that folder) → Image 1 and
its annotation are put back as they were.

### Size
Output = the image's own size. Only an image whose long edge is over Limit is scaled down to it (ratio kept, never
scaled up). Graph (Qwen 2.1 `buildEditGraph`, only while `state._seqSize` is set): `ImageScale` to the target before
the encoder when limited, `TextEncodeQwenImage21.resolution = 0` (= own size rounded to 32), and a final `ImageScale`
to the exact target when it is not a multiple of 32. Normal EDIT runs are unchanged.

## Preview background (EDIT)
Colour box left of the preview ✕: 10 colours, **Checkerboard** (transparency pattern), system colour picker,
Default (black). Changes only the preview background, to check a transparent result. State `previewBg`.

## Files
| file | what |
|---|---|
| `web/shared/folder_sequence.js` (new) | `mountFolderSequence(parent, state, { persist, runOne, isBusy })`, `limitSize`, upload / discard |
| `web/shared/preview_bg.js` (new) | `mountPreviewBg(previewBox, state, { persist, right })` |
| `web/one_node_qwen21.js` | EDIT mount, `generate()` (was `genBtn.onclick`; `seqRun` / `report()` hand errors back), preview box |
| `web/qwen21/graph_builder_qwen21.js` | `_seqName` save prefix, `_seqSize` sizing |
| `web/qwen21/core_qwen21.js` | `folderSeqOn`, `folderSeqLimit`, `previewBg` |
| `nodes.py` | route `/tj_shared/folder_seq/discard` (server restart needed) |

## Tested (2026-12-01/02, node)
640x960 + 768x512 + broken file → 2 ok, 1 skipped. Limit 512: 700x400 → 512x293, 330x250 → 330x250.
After the restart `input/tj_folder_seq/` is empty after the run. Checkerboard / colour shown in the preview.
Not tested: a real 100-image folder, very large images, Stop in the middle, Start at > 1, real transparent results.

## Adding it to another node later
The node gives `runOne(image, { baseName, width, height, target })`: put `image` in its input slot, set its save
prefix from `baseName`, make the graph produce `target` size, run its normal Generate and throw on failure; and
`isBusy()`. The Generate must hand errors back instead of `alert` while the sequence runs (see Qwen 2.1 `report()`).
