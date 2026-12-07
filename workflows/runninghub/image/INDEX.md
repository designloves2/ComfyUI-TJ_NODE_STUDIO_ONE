# Image graphs sent to RunningHub (API format)

| file | nodes | input images | model files |
|---|---|---|---|
| anima_anycontrol_api.json | 14 | input_image.png, mask.png | anima-lllite-any-test-like-v2.safetensors, oneObsession_anima29BV1.safetensors, qwen_3_06b_base.safetensors, qwen_image_vae.safetensors |
| anima_depth_api.json | 14 | input_image.png | anima-lllite-depth-1.safetensors, depth_anything_v2_vitl.pth, oneObsession_anima29BV1.safetensors, qwen_3_06b_base.safetensors, qwen_image_vae.safetensors |
| anima_inpaint_api.json | 14 | input_image.png, mask.png | anima-lllite-inpainting-v2.safetensors, oneObsession_anima29BV1.safetensors, qwen_3_06b_base.safetensors, qwen_image_vae.safetensors |
| anima_t2i_api.json | 9 | - | oneObsession_anima29BV1.safetensors, qwen_3_06b_base.safetensors, qwen_image_vae.safetensors |
| anima_upscale_api.json | 4 | input_image.png |  |
| klein_edit_api.json | 21 | input_image.png, outfit.png | flux-2-klein-9b-fp8.safetensors, flux2-vae.safetensors, qwen_3_8b_fp8mixed.safetensors |
| klein_faceswap_api.json | 20 | input_image.png, face.png | flux-2-klein-9b-fp8.safetensors, flux2-vae.safetensors, qwen_3_8b_fp8mixed.safetensors |
| klein_i2i_api.json | 11 | input_image.png | flux-2-klein-9b-fp8.safetensors, flux2-vae.safetensors, qwen_3_8b_fp8mixed.safetensors |
| klein_inpaint_api.json | 17 | input_image.png, mask.png | flux-2-klein-9b-fp8.safetensors, flux2-vae.safetensors, qwen_3_8b_fp8mixed.safetensors |
| klein_outpaint_api.json | 17 | input_image.png | flux-2-klein-9b-fp8.safetensors, flux2-vae.safetensors, qwen_3_8b_fp8mixed.safetensors |
| klein_t2i_api.json | 10 | - | flux-2-klein-9b-fp8.safetensors, flux2-vae.safetensors, qwen_3_8b_fp8mixed.safetensors |
| krea2_i2i_api.json | 10 | input_image.png | krea2_turbo_int8_convrot.safetensors, qwen3vl_4b_bf16.safetensors, qwen_image_vae.safetensors |
| krea2_identity_api.json | 13 | face.png | krea2_identity_edit_v1_2.safetensors, krea2_turbo_int8_convrot.safetensors, qwen3vl_4b_bf16.safetensors, qwen_image_vae.safetensors |
| krea2_t2i_api.json | 9 | - | krea2_turbo_int8_convrot.safetensors, qwen3vl_4b_bf16.safetensors, qwen_image_vae.safetensors |
| krea2_upscale_api.json | 4 | input_image.png |  |
| moss_depth_api.json | 19 | input_image.png | flux2-vae.safetensors, moge_2_vitl_normal_fp16.safetensors, moss_image_color_depth_control.safetensors, moss_image_sft_int8_convrot.safetensors, qwen3.5_9b_bf16.safetensors |
| moss_i2i_api.json | 11 | input_image.png | flux2-vae.safetensors, moss_image_sft_int8_convrot.safetensors, qwen3.5_9b_bf16.safetensors |
| moss_inpaint_api.json | 16 | input_image.png, mask.png | flux2-vae.safetensors, moss_image_sft_int8_convrot.safetensors, qwen3.5_9b_bf16.safetensors |
| moss_r2i_api.json | 11 | - | flux2-vae.safetensors, moss_image_sft_int8_convrot.safetensors, qwen3.5_9b_bf16.safetensors |
| moss_t2i_api.json | 9 | - | flux2-vae.safetensors, moss_image_sft_int8_convrot.safetensors, qwen3.5_9b_bf16.safetensors |
| qwen21_edit_api.json | 12 | input_image.png, outfit.png | qwen3vl_8b_int8_convrot.safetensors, qwen_image_2.1_turbo_int8_convrot.safetensors, texture_fix_vae_for_qwen_image_2.1_bf16.safetensors |
| qwen21_i2i_api.json | 11 | input_image.png | qwen3vl_8b_int8_convrot.safetensors, qwen_image_2.1_turbo_int8_convrot.safetensors, texture_fix_vae_for_qwen_image_2.1_bf16.safetensors |
| qwen21_inpaint_api.json | 11 | annotated.png | qwen3vl_8b_int8_convrot.safetensors, qwen_image_2.1_turbo_int8_convrot.safetensors, texture_fix_vae_for_qwen_image_2.1_bf16.safetensors |
| qwen21_outpaint_api.json | 12 | input_image.png | qwen3vl_8b_int8_convrot.safetensors, qwen_image_2.1_turbo_int8_convrot.safetensors, texture_fix_vae_for_qwen_image_2.1_bf16.safetensors |
| qwen21_ref2i_api.json | 13 | face.png, outfit.png | qwen3vl_8b_int8_convrot.safetensors, qwen_image_2.1_turbo_int8_convrot.safetensors, texture_fix_vae_for_qwen_image_2.1_bf16.safetensors |
| qwen21_t2i_api.json | 11 | - | qwen3vl_8b_int8_convrot.safetensors, qwen_image_2.1_turbo_int8_convrot.safetensors, texture_fix_vae_for_qwen_image_2.1_bf16.safetensors |
| qwen21_upscale_api.json | 4 | input_image.png |  |
| qwen2511_angle_api.json | 15 | input_image.png | qwen_2.5_vl_7b_fp8_scaled.safetensors, qwen_image_edit_2511_int8_convrot.safetensors, qwen_image_vae.safetensors |
| qwen2511_edit_api.json | 17 | input_image.png, outfit.png | qwen_2.5_vl_7b_fp8_scaled.safetensors, qwen_image_edit_2511_int8_convrot.safetensors, qwen_image_vae.safetensors |
| qwen2511_faceswap_api.json | 17 | input_image.png, face.png | qwen_2.5_vl_7b_fp8_scaled.safetensors, qwen_image_edit_2511_int8_convrot.safetensors, qwen_image_vae.safetensors |
| qwen2511_i2i_api.json | 15 | input_image.png | qwen_2.5_vl_7b_fp8_scaled.safetensors, qwen_image_edit_2511_int8_convrot.safetensors, qwen_image_vae.safetensors |
| qwen2511_inpaint_api.json | 18 | input_image.png, mask.png | qwen_2.5_vl_7b_fp8_scaled.safetensors, qwen_image_edit_2511_int8_convrot.safetensors, qwen_image_vae.safetensors |
| qwen2511_outpaint_api.json | 16 | input_image.png | qwen_2.5_vl_7b_fp8_scaled.safetensors, qwen_image_edit_2511_int8_convrot.safetensors, qwen_image_vae.safetensors |
| qwen2511_t2i_api.json | 11 | - | qwen_2.5_vl_7b_fp8_scaled.safetensors, qwen_image_edit_2511_int8_convrot.safetensors, qwen_image_vae.safetensors |
| qwen2511_upscale_api.json | 4 | input_image.png |  |
| sdxl_esrgan_api.json | 4 | input_image.png | 4x-AnimeSharp.pth |
| sdxl_i2i_api.json | 8 | input_image.png | sd_xl_base_1.0.safetensors |
| sdxl_inpaint_api.json | 11 | input_image.png, mask.png | sd_xl_base_1.0.safetensors |
| sdxl_outpaint_api.json | 11 | input_image.png | sd_xl_base_1.0.safetensors |
| sdxl_seedvr2_api.json | 5 | input_image.png | ema_vae_fp16.safetensors, seedvr2_ema_3b_fp8_e4m3fn.safetensors |
| sdxl_t2i_api.json | 7 | - | sd_xl_base_1.0.safetensors |
| zimage_controlnet_api.json | 15 | input_image.png | Z-Image-Turbo-Fun-Controlnet-Union-2.1.safetensors, ae.safetensors, moodyWildMix_v3xeasonDISTILLED.safetensors, qwen_3_4b.safetensors |
| zimage_face_redraw_api.json | 10 | input_image.png | ae.safetensors, bbox/face_yolov8m.pt, moodyWildMix_v3xeasonDISTILLED.safetensors, qwen_3_4b.safetensors |
| zimage_i2i_api.json | 11 | input_image.png | ae.safetensors, moodyWildMix_v3xeasonDISTILLED.safetensors, qwen_3_4b.safetensors |
| zimage_inpaint_api.json | 15 | input_image.png, mask.png | ae.safetensors, moodyWildMix_v3xeasonDISTILLED.safetensors, qwen_3_4b.safetensors |
| zimage_outpaint_api.json | 14 | input_image.png | ae.safetensors, moodyWildMix_v3xeasonDISTILLED.safetensors, qwen_3_4b.safetensors |
| zimage_rebg_api.json | 18 | input_image.png | ae.safetensors, birefnet.safetensors, moodyWildMix_v3xeasonDISTILLED.safetensors, qwen_3_4b.safetensors |
| zimage_t2i_api.json | 10 | - | ae.safetensors, moodyWildMix_v3xeasonDISTILLED.safetensors, qwen_3_4b.safetensors |
