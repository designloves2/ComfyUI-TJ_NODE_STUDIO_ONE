# SPEC RELAY v1.99.0 — icon switches, CodecOPSD, TaoMate-RefVSR, Split Sigma cache

Port exactly: same labels, order, defaults and state keys. Source of truth is the node code named in each section.
Server side (`nodes.py`) is the same ComfyUI, nothing to port there.

## 1. One row of four icon switches (all image models, UPSCALE, Vertex, H3)
Source: `web/shared/switch_strip.js`; uses: `film_grain.js`, `camera_control.js`, `turbo_lora.js`, `one_node_minimax_h3.js` (search `switchStrip(`).
- Replaces the stacked text + toggle rows above SEED. Order is always **Grain, Camera, Turbo, CodecOPSD**, equal widths, icon over a 9px caption (SVG paths in `PATHS`).
- All four are always visible. One that does nothing on the screen is greyed out (opacity .4, not clickable) with a tooltip (`NOT_HERE`). Never hide an icon.
- On = brand color fill, white icon. The settings of a switch open under the row while it is on.
- H3 only: Turbo toggles `state.turboMode` between `"none"` and `state.turboLast` (the last of `pdd` / `anyflow2` picked in the Turbo panel). Works in Text, First/Last and Reference; greyed out if nothing was picked yet.

| Screen | Works |
|---|---|
| Image models | Grain, Camera, Turbo |
| UPSCALE | Grain |
| Vertex Image | Camera |
| H3 Text, First/Last | Turbo |
| H3 Reference | Turbo, CodecOPSD |
| H3 Image Generator T2I / R2I | Grain, Camera |

## 2. CodecOPSD (H3 Reference only, local only, **on by default**)
Source: `web/minimax/codecopsd.js`, `graph_builder_minimax.js` (search `codecActive`), `one_node_minimax_h3.js` (`codecCtl`, `built.codecExpand`).
- State `codecOpsd: { on, lora, strength }`, default `null` = **on** wherever it can run. The LoRA is remembered in server config `codec_lora` / state `codecLora`. No default LoRA: until one is picked it is left out of the graph and the panel warns "⚠ Not used yet: pick the CodecOPSD LoRA (codecopsd_minimax_h3_ref2va)."
- Graph: `CodecOPSDLoRA` right after the turbo LoRA, in both the LOW and the HIGH model chain. Every `MiniMaxH3ReferenceToVideo` becomes `CodecOPSDRef2VAEncode`: drop `ref_image_size`, add `codec_pruning "default", drop_rate 66, vlm_drop true, picture_size / video_size "Adjusted (CodecOPSD)", vlm_precision "bf16"`.
- Asset Library references are expanded to files first (`POST /tj_studio_one/runninghub/expand`), then swapped.
- Works with pika 5+1 and DMD 7+1, normal and Tiled upscaler. With AnyFlow2 only Split Sigma + Tiled: otherwise the icon is greyed out and the graph leaves CodecOPSD out (`codecBlocked`); the normal upscaler gained nothing (607 vs 602 s), Tiled saved 15 s per tile.
- Off on RunningHub. Saved in the clip's metadata as `codecOpsd`; Reuse restores it (off for a Reference clip made without it).
- Non-commercial license: do not bundle it, do not install it automatically, say so in the tooltip.

## 3. TaoMate-RefVSR (H3 Upscale + Postprocess C. Upscale, local only)
Source: `graph_builder_minimax.js` `buildTaoMate`, `taomateLoad`, `taomateParamsFromState`; panel `vsrOptionRows("taomate")`; pickers `ui_app_settings_minimax.js` (UpScale Model tab).
- State: `taoUnet, taoLora, taoUpsampler` ("" = not picked), `taoScale 2, taoSteps 2, taoSeed 42, taoShortEdge 768, taoUseRefs true, taoMaxMp` (`TAOMATE_MAX_MP` in `core_minimax.js`).
- The run is refused before it starts when the load (output MP with sides padded to 128 px, times frames / 243) is above `taoMaxMp`. A 16GB card falls back to the CPU above it and never finishes.
- References: the first 3 reference images of the clip (Reference mode with files; not Asset Library).
- Measured on 16GB: 544×960 → 1088×1920, 243 frames (load 2.62) finished in 14 min. The panel note says what it changes: "Slow: 7–14 minutes for a 10 s clip to 2.0 MP on a 16GB card. Colors and contrast get deeper, a white background can turn yellowish, and small logos or makeup can change."
- In Postprocess it runs in one piece (never split into chunks).

## 4. Split Sigma reuses the LOW steps
Source: `one_node_minimax_h3.js` end of `runGeneration` (`cleanFinish`), `graph_builder_minimax.js` (search `freeClipVram`).
- After a finished Split Sigma run, unload the models but keep the node cache (`emptyCache: false`). An error, Stop or a run without Split Sigma clears it as before.
- `TJ_FreeTextEncoderVRAM` re-runs every time, so with Split Sigma only the HIGH conditioning goes through it.
- Result: same seed + same Start MP, only the upscaler or Final MP changed = LOW steps skipped.
