MANUAL.add({
 "id": "ideogram46",
 "title": {
  "ko": "Ideogram 4.6",
  "en": "Ideogram 4.6"
 },
 "lead": {
  "ko": "글자와 배치에 강한 이미지 생성 · 편집 모델입니다. Image Studio ONE의 이미지 편집 탭에 있습니다.",
  "en": "An image model for generating and editing with text and layout control, under Image Editing in Image Studio ONE."
 },
 "sections": [
  {
   "h": {
    "ko": "⚠ 라이선스",
    "en": "⚠ License"
   },
   "body": {
    "ko": "모델은 **Ideogram 4.6 Non-Commercial** 라이선스입니다. 상업적으로 쓰기 전에 [ideogram-oss/ideogram4.6](https://github.com/ideogram-oss/ideogram4.6)에서 조건을 확인하세요.",
    "en": "The model is under the **Ideogram 4.6 Non-Commercial** license. Check the terms at [ideogram-oss/ideogram4.6](https://github.com/ideogram-oss/ideogram4.6) before any commercial use."
   }
  },
  {
   "h": {
    "ko": "모드",
    "en": "Modes"
   },
   "body": {
    "ko": "• **T2I** — 기본 12스텝. **Layout (bbox)**를 켜면 전체 화면 편집기에서 OBJECT / TEXT 상자와 색을 지정합니다.\n• **EDIT** — 원본 1장과 참조 최대 3장. Turbo는 2스텝이고, **Snapback**은 바꾸지 않은 부분을 원본대로 유지합니다.",
    "en": "• **T2I** — 12 steps by default. **Layout (bbox)** opens a full-screen editor for OBJECT / TEXT boxes and colors.\n• **EDIT** — one source and up to 3 references. Turbo uses 2 steps, and **Snapback** keeps untouched areas as they were."
   }
  },
  {
   "h": {
    "ko": "프롬프트 (Magic Prompt)",
    "en": "Prompt (Magic Prompt)"
   },
   "body": {
    "ko": "✨ Prompt Enhance와 Auto Prompt는 LLM 설정 대신 모델 전용 LoRA로 JSON 프롬프트를 씁니다. **EN / 한**은 한글 번역 보기이며 읽기 전용입니다.",
    "en": "✨ Prompt Enhance and Auto Prompt write a JSON prompt with the model's own LoRA instead of the LLM from Settings. **EN / 한** shows a read-only Korean view."
   }
  },
  {
   "h": {
    "ko": "필요한 파일",
    "en": "Required files"
   },
   "body": {
    "ko": "| 폴더 | 파일 |\n|---|---|\n| `models/diffusion_models/` | `ideogram_4.6_int8_convrot` |\n| `models/text_encoders/` | `qwen3vl_8b_*` |\n| `models/vae/` | `flux2-vae` |\n| `models/loras/` | magic prompt LoRA, `ideogram_4_turbotime_v1`(EDIT Turbo) |\n\nComfyUI 코어의 Ideogram 노드를 쓰므로 최신 ComfyUI가 필요합니다.",
    "en": "| Folder | File |\n|---|---|\n| `models/diffusion_models/` | `ideogram_4.6_int8_convrot` |\n| `models/text_encoders/` | `qwen3vl_8b_*` |\n| `models/vae/` | `flux2-vae` |\n| `models/loras/` | magic prompt LoRA, `ideogram_4_turbotime_v1` (EDIT turbo) |\n\nIt uses ComfyUI core Ideogram nodes, so a recent ComfyUI is required."
   }
  }
 ]
});
