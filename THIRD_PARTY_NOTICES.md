# Third-party notices / 서드파티 고지

## License of this package / 이 패키지의 라이선스

From the release that adds the LTX 2.5 Director code, **TJ NODE STUDIO ONE is distributed under the GNU General Public License v3.0**
(see [LICENSE](LICENSE)). The parts written by designloves2 were MIT-licensed before this change
([LICENSE-MIT](LICENSE-MIT)) and remain available under those terms to anyone who takes **only that code**
(the `ltx25_studio_backend/director/` and `web/ltx25/director/` folders excluded). The package as a whole is conveyed under GPL-3.0.

LTX 2.5 Director 코드가 들어간 릴리즈부터 이 패키지 전체는 **GPL-3.0** 으로 배포됩니다. 그 이전에 designloves2가 작성한 코드의 MIT 조건은
[LICENSE-MIT](LICENSE-MIT) 에 보존되어 있습니다(단, `ltx25_studio_backend/director/`, `web/ltx25/director/` 는 GPL-3.0 전용).

## LTX 2.5 Director (copied code, GPL-3.0)

- Location: `ltx25_studio_backend/director/*.py`, `web/ltx25/director/*.js`
- Source: LTX-2.5-Director by **CGlide** — https://github.com/CGlide/LTX-2.5-Director (GPL-3.0), commit `17aa8bc` (2026-08-12)
- Which is a fork of **WhatDreamsCost's LTX Director** — https://github.com/WhatDreamsCost/WhatDreamsCost-ComfyUI (GPL-3.0)
- LTX models by Lightricks — https://github.com/Lightricks
- Changes made here (each copied file carries a header): node keys `*CS25` -> `*TJ25`; HTTP routes `/ltx_director*` -> `/ltx25_one/director/*`;
  upload folder `cglide` -> `ltx25_one`; output folders `ltx_director_handoff` / `ltx_director_runs` -> `ltx25_one_handoff` / `ltx25_one_runs`;
  display names; the guide script reads `app` from `window.comfyAPI`. Unused files of the original (`ltx_keyframer.py`, `ltx_sequencer.py`,
  `load_audio_ui.*`, the example workflow) were not copied.
- Do not copy the Director-derived folders into any non-GPL project (the web project AI-ONE-STUDIO included).

## Kandinsky ImageSR 2.0 (separate pack, not bundled)
- Node pack: https://github.com/PedroMarinhoDev/ComfyUI-KandinskySR (GPL-3.0; parts MIT from kandinskylab). Cloned unmodified by the installer.
- Models: https://huggingface.co/PedroMarinhoDev/Kandinsky-SR-ComfyUI, repackaged from https://huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0 (MIT).
- VAE: FLUX.1 `ae.safetensors`, fetched from https://huggingface.co/Comfy-Org/Lumina_Image_2.0_Repackaged if missing.

## H3 Latent Upscale Tiled (TJ) (separate pack, not bundled)
- Repository: https://github.com/designloves2/H3-Latent-Upscale-Tiled-TJ- , a modified copy of ComfyUI-Kimchy-Minimax-H3-Suite (Copyright 2026 Kimchy, Apache License 2.0).
- This pack only calls its node `TJLatentUpscaleTiledMP`; no code of it is copied here. Its modifications (renames, large-target device fix) are listed in its NOTICE file.

## H3 Face Refine and Face Refine Plus (separate packs, not bundled)
- https://github.com/Carasibana/ComfyUI-H3-FaceRefine (MIT) and https://github.com/AnniCodex/ComfyUI-H3-FaceRefine-Plus (MIT). Cloned unmodified by the installer; no code is copied here.

## Qwen Image 2.1 camera-angle LoRA (not bundled, downloaded by the user)
- https://huggingface.co/gribbliest/qwen-image-2.1-qma-camera-angles by gribbliest (Apache-2.0). Used by the ANGLE mode of Qwen Image 2.1.

## Krea 2 Efficient Edit (separate pack, not bundled)
- https://github.com/BenDLH/comfyui-krea2-efficient-edit (Apache-2.0, by BenDLH), built on https://github.com/lbouaraba/comfyui-krea2edit. Cloned unmodified by the installer; no code is copied here.

## Ideogram 4.6 (model and prompting docs, not bundled)
- https://github.com/ideogram-oss/ideogram4.6 — weights and magic prompt LoRA under the **Ideogram 4.6 Non-Commercial** license.
- The caption format (bbox order, key order, palettes) follows its `docs/prompting.md`. The nodes used are ComfyUI core; no code is copied here.

## AnyFlow2 (separate pack, not bundled)
- https://github.com/NVlabs/AnyFlow (branch `anyflow2-comfyui`, NVIDIA, Apache-2.0). Cloned unmodified by the installer; no code is copied here. Its LoRA files are downloaded by the user.

## H3 CrispVAE (separate pack, not bundled)
- Node pack: https://github.com/dheeai/ComfyUI-H3-CrispVAE (GPL-3.0). Cloned unmodified by the installer; no code is copied here.
- Models: https://huggingface.co/indhic-ai/MiniMax-H3-CrispVAE (MiniMax H3 Community license, read its terms and territory), downloaded by the user.

## TaoMate-RefVSR (separate pack, not bundled)
- Node pack: https://github.com/1Kynx/ComfyUI-TaoMate-RefVSR (Apache-2.0), an adaptation of https://github.com/TaoLiveAIGC/TaoMate-RefVSR. Cloned unmodified by the installer; no code is copied here.
- Models: https://huggingface.co/Denoche/ComfyUI-TaoMate-RefVSR (MiniMax H3 Community license), downloaded by the user.

## CodecOPSD (not bundled, not installed by the installer)
- https://github.com/Kiteretsu77/CodecOPSD and https://huggingface.co/HikariDawn/CodecOPSD-H3-Ref2VA — the code is free for research use; commercial use needs a license from the authors (LICENSE in that repository). The LoRA follows the MiniMax Community License.
- This pack only calls its nodes `CodecOPSDRef2VAEncode` and `CodecOPSDLoRA` when the user has installed them.
