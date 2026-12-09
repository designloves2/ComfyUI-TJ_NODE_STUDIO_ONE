# SPEC_RELAY_V1_86_0 — two small fixes for the web and Canvers

Source: ComfyUI-TJ_NODE_STUDIO_ONE v1.86.0. Image Studio ONE itself (Node Skin, gallery Send to, All pictures) is node-only and is NOT relayed.
Check each item against your own code first (grep the names below). If your code already behaves as described, reply "not affected".

## 1. Qwen 2.1: Stop must not show "generation failed"

Node file: `web/qwen21/api_qwen21.js`, function `queuePrompt`, the history poll (every 2500 ms).

Problem: when the user presses Stop, ComfyUI writes the run to `/history/<prompt_id>` with `status.status_str === "error"` and the messages `execution_start, execution_cached, execution_interrupted`. The poll treated every "error" as a failure and rejected with `"generation failed"`, so the UI showed `Generation error: generation failed` after Stop.

Fix (exact): in the poll, replace
```js
if (e.status?.status_str === "error") { cleanup(); reject(new Error("generation failed")); return; }
```
with
```js
if (e.status?.status_str === "error") {
  // Stop (interrupt) also lands in the history as an "error": that one is a cancel, not a failure
  const stopped = (e.status.messages || []).some(m => m?.[0] === "execution_interrupted");
  cleanup(); reject(new Error(stopped ? "cancelled" : "generation failed")); return;
}
```
The caller already treats the message `"cancelled"` as a silent cancel.
Only needed where a history poll like this exists (the websocket path already sends `execution_cancelled`).
Checked on the node: Stop in Qwen 2.1 shows no alert, queue empty, Generate button restored.

## 2. Klein: keep the Inpaint/Outpaint switch and outpaint settings

Node file: `web/klein/core_klein.js`, `defaultState` (the allow-list of state keys).

Problem: `paintSubMode`, `outpaintImage` and the outpaint numbers were not in the list, so restoring saved settings (reload, workflow open, `_tjApplyState`) dropped them: the Outpaint tab fell back to Inpaint and the outpaint source image was lost.

Fix (exact): after the line `inpaintDenoise: saved.inpaintDenoise ?? 0.85,` add
```js
paintSubMode:  saved.paintSubMode  || "inpaint",
outpaintImage: saved.outpaintImage || null,
outpaintUp:    saved.outpaintUp    ?? 0,
outpaintDown:  saved.outpaintDown  ?? 0,
outpaintLeft:  saved.outpaintLeft  ?? 0,
outpaintRight: saved.outpaintRight ?? 0,
outpaintPadR:  saved.outpaintPadR  ?? 0,
outpaintPadG:  saved.outpaintPadG  ?? 0,
outpaintPadB:  saved.outpaintPadB  ?? 0,
```
Klein keeps ONE source image for both tabs: whenever `inpaintImage` or `outpaintImage` is set, set both (as `ui_inpaint_klein.js` already does).
Qwen 2511 / Qwen 2.1 already list `paintSubMode` and the outpaint numbers; their outpaint source is `inpaintImage`.
For Canvers: only relevant if its Klein card keeps an Inpaint/Outpaint switch in a saved-state allow-list.

Verified on the node by sending a picture to Klein Outpaint: the Outpaint tab turns on and shows the picture.
