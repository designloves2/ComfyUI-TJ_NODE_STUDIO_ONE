# RunningHub에서 ComfyUI 그래프 실행하기 — 원리와 구현 메모

작성 2026-12-07. 이 저장소에서 실제로 구현·시험한 내용. 확인하지 못한 것은 **(미확인)** 으로 표시.

## 1. 핵심 원리
RunningHub의 작업 생성 API는 `workflowId`와 함께 `workflow`(API 형식 그래프 JSON **문자열**)를 받는다.
`workflow`를 보내면 저장된 워크플로 내용 대신 **보낸 그래프가 실행**된다.

- 앱이 그래프를 직접 만들면, RunningHub에 노드/모드별 워크플로를 올릴 필요가 없다.
- 보낸 그래프는 저장되지 않는다.
- `workflowId`는 접수용으로 필요하다. H3 영상 워크플로 ID 하나로 H3 영상과 이미지 노드 8종을 모두 실행했다.
- **확인(2026-12-07):** `h3_ref_basic.json`을 가져오기만 하고 **한 번도 실행하지 않은** 새 워크플로 ID로 Z-Image 1장 성공(7.65 포인트). 빈 워크플로 ID도 되는지는 (미확인).

필요 조건: RunningHub에 그래프의 커스텀 노드와 모델 파일이 있어야 한다.

## 1-1. 목적: ComfyUI 서버를 못 쓸 때의 백엔드
- **별도 앱/웹:** ComfyUI가 전혀 없어도 된다. 앱 서버가 API Key를 보관하고, 그래프(JSON)를 만들어 3절의 API를 호출하고, 결과 파일을 받아 저장한다. 입력 파일은 upload API로 올린다. 필요한 것: 7절의 그래프 파일 + 5절의 변환 규칙. 모델 목록은 PC에서 읽을 수 없으므로 앱이 RunningHub 파일 이름을 직접 가지고 있어야 한다.
- **이 저장소의 원노드:** 화면이 ComfyUI 안에서 열리므로 ComfyUI 프로세스는 필요하다(생성에 GPU는 안 씀). 모델 선택 목록이 PC의 파일로 채워지므로 **모델 파일이 없는 PC에서는 고를 수 없다(미해결)**. LLM은 OpenRouter/Connect Custom.

## 2. 준비
1. API Key: 이 시험은 Consumer-Member 키. 키는 **서버에만** 두고 브라우저/앱 클라이언트·저장소에 넣지 않는다.
2. Workflow ID: RunningHub에서 워크플로를 연 주소 `https://www.runninghub.ai/ko/workflow/<ID>` 끝의 숫자.

## 3. API (호스트 `https://www.runninghub.ai`, 헤더 `Authorization: Bearer <KEY>`)
| 경로 (POST) | 보내는 것 | 받는 것 |
|---|---|---|
| `/task/openapi/upload` | multipart: `apiKey`, `file`, `fileType=input` | `data.fileName` (그래프의 입력 파일 이름으로 교체) |
| `/task/openapi/create` | `apiKey`, `workflowId`, `workflow`(JSON 문자열), 선택 `instanceType:"plus"` | `data.taskId`, `data.promptTips` |
| `/task/openapi/status` | `apiKey`, `taskId` | `data`: QUEUED / RUNNING / FAILED / SUCCESS |
| `/task/openapi/outputs` | `apiKey`, `taskId` | `data[]`: `fileUrl`, `fileType`, `nodeId`, `taskCostTime`, `chargedPoint` |
| `/task/openapi/cancel` | `apiKey`, `taskId` | `code` |

- `code: 0`이 성공. `421 TASK_QUEUE_MAXED` = 동시 작업 한도 → 10초쯤 뒤 다시 create.
- `433` = 접수 단계 검증 실패(`node_errors`에 노드·입력·값). 포인트가 들지 않는 것으로 보였다 **(청구 내역으로 확인 안 함)**.
- outputs의 804 = 아직 실행 중, 805 = 실패(`data.failedReason.node_name`, `exception_message`).
- 결과 `fileUrl` 다운로드에는 API Key를 보내지 않는다.

순서: 그래프 변환 → 입력 파일 업로드 → create → 5초 간격 status → SUCCESS면 outputs → 다운로드.

## 4. 그래프 형식 (ComfyUI API format)
```json
{"1": {"class_type": "UNETLoader", "inputs": {"unet_name": "model.safetensors", "weight_dtype": "default"}},
 "2": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "seed": 1}}}
```
링크는 `[노드ID, 출력번호]`.

## 5. 보내기 전 변환 규칙 (`runninghub_backend.py`의 `adapt_graph`)
1. 노드 ID를 숫자 문자열로 다시 매기고 링크도 바꾼다(결과의 `nodeId`를 원래 ID로 되돌릴 표를 보관).
2. 모델 경로의 폴더를 떼고 파일 이름만 보낸다(`Qwen3\\x.safetensors` → `x.safetensors`).
   - 예외: `bbox/…`, `segm/…`(UltralyticsDetectorProvider)는 그대로.
3. PC 전용 도우미 노드는 제거하고 입력을 그대로 잇는다: `TJ_FreeTextEncoderVRAM`(trigger), `ModelPreviewOverrideKJ`(model).
4. 그 밖의 `TJ_*` 노드와 `MiniMaxH3RefMod*`는 RunningHub에 없다 → 거절.
5. `VHS_VideoCombine`의 NVENC 형식은 `video/h264-mp4`(CPU)로 바꾼다(클라우드에서 NVENC가 메모리 부족으로 실패).
6. `LoadImage.image`, `LoadAudio.audio`, `VHS_LoadVideo.video`는 업로드 후 받은 이름으로 교체. 업로드 한도 30MB(8MB 넘는 이미지는 2048px JPEG로 줄임).
7. 결과를 받으려면 저장 노드(`SaveImage`, `SaveVideo`, `VHS_VideoCombine`)가 있어야 한다. `PreviewImage`만 있으면 `SaveImage`로 바꾼다.

## 6. 모델 파일 이름이 다를 때
이 PC와 RunningHub의 파일 이름이 다르면 `433`(`… not in …`) 또는 실행 중 `Model in folder … not found`가 난다.
이 저장소는 사용자에게 RunningHub 쪽 이름을 물어 기억한다(`web/shared/runninghub_image.js`). 코드가 임의로 바꾸지 않는다.

시험에서 대신 쓴 이름:
| PC | RunningHub |
|---|---|
| z-Image-Vae | ae.safetensors |
| qwen_3vl_4b_bf16 | qwen3vl_4b_bf16.safetensors |
| qwen3.5_9b_int8_convrot | qwen3.5_9b_bf16.safetensors |
| moodyDesireMix_v30 (Klein) | flux-2-klein-9b-fp8.safetensors |
| realityBoundxl_ultimaV19 (SDXL) | sd_xl_base_1.0.safetensors |
| moodyMossMix…Turbo_int8 | moss_image_sft_int8_convrot.safetensors |
| moge_3_vitg_fp16 | moge_2_vitl_normal_fp16.safetensors |

이름이 달랐던 것(전송 때 `RH_NAMES`로 바꿈, 2026-12-08 생성 확인): `moss_image_edit_lora_rank_64_bf16` → `Moss_image_edit_adapter`, `moss-8step-lora` → `MOSS-Image-SFT-8steps-lora-v2`.

## 7. 넘길 수 있는 그래프 파일
| 위치 | 내용 |
|---|---|
| `workflows/runninghub/image/*_api.json` | 이미지 8종의 모드별 그래프 48개(변환 적용, RunningHub 파일 이름). 목록은 `INDEX.md` |
| `workflows/runninghub/h3_ref_basic_api.json`, `h3_ref_current_api.json` | H3 영상 Reference 그래프 |

| `workflows/runninghub/music/*_api.json` | 음악 3종(MiniMax Music3, ACE-Step 1.5, YuE2). ACE 샘플러는 `euler`(기본값 `jkass_quality`는 RunningHub에 없음) |

- 바꿔 넣을 값: 프롬프트, 시드, 크기, `LoadImage.image`(업로드 이름), `filename_prefix`.
- 파일의 입력 이미지 이름(`input_image.png`, `mask.png` 등)은 자리표시자다.
- 모델·LoRA·샘플러 값은 시험 PC 설정 그대로다.
- H3의 T2VA·First/Last 그래프는 파일로 뽑지 않았다. 만드는 코드: `web/minimax/graph_builder_minimax.js`의 `buildClipGraph`.
- 이미지 그래프를 만드는 코드: 각 노드의 `graph_builder_*.js`.
- LoRA: `LoraLoaderModelOnly`를 모델 로더 뒤에 이어 붙인다.
- 폴더 `workflows/runninghub/`는 아직 `.gitignore` 대상(커밋 때 공개 예정).

## 8. 시험 결과 (2026-12-07)
- 파일 생성 성공: Z-Image 7모드, Krea2 4, Anima 5, Klein 6, SDXL 6, Qwen 2.1 7, Qwen 2511 8, Moss 5. LoRA는 Moss 제외 7종 성공.
- **그림이 이상했던 6건을 같은 설정·시드로 로컬 비교함:** Z-Image controlnet·outpaint, Qwen 2.1 i2i·inpaint, Klein inpaint는 **로컬에서도 같은 증상** → RunningHub 문제가 아니라 시험 설정 또는 그래프 문제(원인 미확인). Krea2 LoRA는 로컬은 깨끗하고 RunningHub만 상의에 회색 얼룩(원인 미확인). 이 6개 그래프 파일은 검증된 것으로 쓰지 말 것.
- H3 영상: 5초 1개, 10초 3개 동시, 10초 3개 마지막 프레임 연결 성공.
- 걸린 시간(이미지): 대략 11~120초. H3 영상 클립: 약 1분.
- 이 계정의 동시 작업 한도는 정확히 재지 않았다(3~4개를 넘기면 421).

- 음악: MiniMax Music3(커버 이미지 포함)·ACE-Step(euler)·YuE2 text2music 30초 성공. YuE2 cover 모드는 시험 안 함.

## 9. 구현 파일
`runninghub_backend.py`(서버: 설정·submit·poll·cancel), `web/minimax/runninghub.js`(실행·대기·설정 UI), `web/shared/runninghub_image.js`(이미지 노드 스위치·이름 대응).

## 10. H3 가속 LoRA (2026-12-08)
- 이후 재시험: FL2VA·Ref2VA Acc 8Step 모두 실패 → 서버가 보내기 전에 거절. Turbo 8step v1.0 정상. 8절의 Z-Image·Qwen 2.1·Klein 이상은 해결(`SPEC_PORTABLE_RUNNINGHUB_LLM.md` B-9).
- `MiniMax-H3-Ref2VA-Acc-8Step_pruned_comfy`: 12-07 저녁에는 성공, 12-08 새벽에는 `SamplerCustomAdvanced` 텐서 크기 오류(원인 미확인).
- 정상: `pika_h3_flex_ref2va_v1_bf16`(7스텝), `minimax_h3_ref2v_turbo_4step_v0.1_comfyui_bf16`(4스텝). Reference만 시험.
