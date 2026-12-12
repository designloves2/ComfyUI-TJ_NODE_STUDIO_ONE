# SPEC_RELAY_V1_93_0 — Kandinsky node switch, UPSCALE on RunningHub (web / Canvers)

Port the studio exactly; do not redesign. Source: `web/upscale/studio_upscale.js` at tag v1.93.0 (commit 2926908). Read `git diff v1.92.1 v1.93.0 -- web/upscale/studio_upscale.js`.

- Kandinsky now uses `ComfyUI-KandinskySR` (https://github.com/PedroMarinhoDev/ComfyUI-KandinskySR, GPL-3.0): `KandinskyImageSRLoader` + `KandinskyImageSRUpscale` + `VAELoader ae.safetensors`. x2 and x4 only (x1 removed). The old `LoadKandinskyImageSR` graph no longer works on the shared ComfyUI.
- The UPSCALE tab has the same local / RunningHub switch as the image models (Kandinsky, VOSR, SeedVR2). Kandinsky is no longer local-only.
- Models (this PC): `diffusion_models/Kandinsky-sr/` INT8 and BF16. Credit the pack in your notices.
- Verified in the studio: local INT8 x2, BF16 x4, RunningHub x2 (Kandinsky). Not verified: VOSR / SeedVR2 on RunningHub.
