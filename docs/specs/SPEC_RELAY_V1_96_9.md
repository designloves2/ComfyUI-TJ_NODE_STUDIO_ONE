# SPEC_RELAY_V1_96_9 — H3 Postprocess: "G. Motion Smooth" (local only)

Core node: `TJ_MotionSmooth` (ComfyUI-TJ_NODE v2.39.0+, needs `rife49.pth`). Inputs: `images`, `fix_timing` (bool, true), `motion_blur` (bool, true), `blur_strength` (float 0-3, 1.0). Outputs: `images` (same count/size/fps), `report` (string, unused).
Server: only the node-availability list (`nodes.py`) changed; same ComfyUI, restart already done on this PC. **Local only**: RunningHub has no such node.

## Port (node file -> function)
1. `web/minimax/graph_builder_minimax.js` `buildPostprocessGraph`: new `PPX.motion = "PPX:motion_smooth"`, option `motionSmooth { enabled, fixTiming, motionBlur, blurStrength }`. Block placed right after Skin Retouch, BEFORE Grain and Interpolate (grain must not be blurred; interpolate changes the fps the timing check relies on). Missing node -> error "Motion Smooth (TJ_MotionSmooth) is not installed — update ComfyUI-TJ_NODE to v2.39.0 or newer."; both toggles off -> error. `usedSteps.push("motion smooth")`.
2. `web/minimax/core_minimax.js` defaultState: `ppMotionOn` false, `ppMotionFixTiming` true, `ppMotionBlur` true, `ppMotionBlurStrength` 1.0.
3. `web/one_node_minimax_h3.js`: accordion `ppMotion` titled **G. Motion Smooth**, placed BEFORE Resize; **Resize becomes the LAST item and is relabelled "H. Resize"** (user request; label/list order only, run order is unchanged: Resize already runs last). Rows: checkbox "Enable Motion Smooth (TJ)", "Fix timing (re-time frames that are off)", "Motion blur (only where things move)", number "Blur strength (0–3)" (only when blur on), hint "Same size, frame count and fps (audio stays in sync). Uses RIFE 4.9 (rife49.pth). 0.5 keeps more detail; 3.0 is too strong.". Include `ppMotionOn` in the "at least one effect" check (message "(A-H)") and pass `motionSmooth` in the build opts.
4. Availability: add `TJ_MotionSmooth` to the node lists (`api_minimax.js` list, `nodes.py` two lists). RunningHub: add `TJ_MotionSmooth` to the `RH_LOCAL` regex (`web/minimax/runninghub.js`, `web/shared/install_detect.js`) so it shows "Local Backend"; `runninghub_backend.py` raises "RunningHub에는 Motion Smooth 노드가 없습니다. 끄거나 로컬 GPU로 실행하세요." (server side, already there).

## Verified on the node
Panel shows and saves; Preview on a 3 s 832x1216 clip with audio: 18 s, output 832x1216, 24 fps, 73 frames = source. Not verified: playback quality, a clip with real timing problems, Generate (save) path. Known, unrelated: a clip with no audio fails at VHS audio extraction in Postprocess.
