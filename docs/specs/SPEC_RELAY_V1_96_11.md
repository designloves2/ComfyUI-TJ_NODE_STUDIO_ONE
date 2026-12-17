# SPEC_RELAY_V1_96_11 — Film Grain (TJ) + big clips in pieces (web port)

Source of truth: this repo, releases v1.96.11 and v1.96.12. Port exactly; do not redesign.
Web only needs the H3 Postprocess part. Canvers only if it has a Postprocess card.

## 1. Add Grain uses core `TJ_FilmGrain` (v1.96.11)

Why: the old `GLSLShader` path loads every frame as float32 RGBA x 4 outputs (~36 GB for 10 s 2 MP) and took >10 min.
Core: ComfyUI-TJ_NODE v2.40.0+ (class `TJ_FilmGrain`).

Where in studio: `web/minimax/graph_builder_minimax.js`, Grain block in `buildPostprocessGraph`.
- If `grain.enabled && availability.TJ_FilmGrain`: one node `TJ_FilmGrain` with inputs
  `images` (previous step), `amount`=grain.amount, `size`=grain.size, `color`=grain.color, `lum_bias`=grain.lumBias,
  `noise_mode`=grain.noiseMode ("smooth"/"grainy"), `seed`=0, `animated`=(grain.animated !== false).
  No SplitImageWithAlpha. Output is one IMAGE.
- Else keep the old GLSLShader path unchanged (fallback).
- New state key `ppGrainAnimated` (default true) in `core_minimax.js`; checkbox
  "Animated (different grain every frame)" under Add Grain in `web/one_node_minimax_h3.js`, shown only when `availability.TJ_FilmGrain`.
  Build option: `grain.animated: state.ppGrainAnimated`.
- Add `TJ_FilmGrain` to the availability lists (same places as `TJ_MotionSmooth`).
- RunningHub: no such node. Add to the local-only list (`RH_LOCAL` regexes) and make the RunningHub path refuse with:
  "RunningHub에는 Film Grain (TJ) 노드가 없습니다…" (see `runninghub_backend.py`; GLSLShader keeps its old message).

Measured: 8 MP 54 frames, Preview 26 s server.

## 2. Big clips run in pieces (v1.96.12)

Where: `web/one_node_minimax_h3.js` `runPostprocess` + `ppRunSegments` (new kind "chunk").
- Condition: no LTX / H3 latent segment plan, not RunningHub, source frames/size known
  (read `getMediaInfo` if the card did not load it).
- Piece size: `perFrame = w*h*12*(1 + up*up)` (up = RTX/FlashVSR scale if upscale is on, else 1);
  `cf = clamp(floor(8 GiB / perFrame), 8, 240)`.
- If frames > cf * 1.2:
  - Generate: `n = ceil(frames/cf)`, `size = ceil(frames/n)`, passes `{window:{skip,cap}, suffix:"_c000"…}`;
    popup "This clip is large (WxH, N frames), so it is processed in n pieces and joined at the end (piece 1/n, 2/n, …)."
  - Preview: only the first `cf` frames, with a popup saying so.
- Each piece = the normal postprocess graph with `skipFirstFrames`/`frameLoadCap`; status line "Postprocess: piece i/n — x%".
- Join: `stitchClips(parts, prefix, 0, 0, null)` — trim 0, overlap 0, NO override audio (pieces keep their own audio, stream copy).
  Do not use the source-audio override here: it goes through `-shortest` and drops the last 1-2 frames.
- Delete the piece files afterwards (same as the LTX/H3 segment code).

Measured: 243 frames, 2304x3456, Add Grain: 6 pieces, 128 s, lowest free RAM 36 GB, output 243 frames + audio.
Single run of the same clip dropped free RAM to 2.2 GB (stopped).

Not checked: steps that look across frames (Motion Smooth, Interpolate, VSR) at piece joins; upscale inside pieces.
