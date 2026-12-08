# 다른 앱용 명세: RunningHub 생성 + LLM (원노드 v1.75.0 기준)

작성 2026-12-08. 이 문서만으로 다른 앱에서 같은 방식을 만들 수 있게 정리했다. 기준은 실제 코드이며, 확인 안 된 것은 **(미확인)**.
함께 볼 것: [SPEC_RUNNINGHUB.md](SPEC_RUNNINGHUB.md) (시험 결과·모델 이름 대응), `workflows/runninghub/` (바로 쓸 수 있는 그래프 파일).
라이선스(개발자 결정 2026-12-08): **개발자 본인 전용으로 쓰는 앱**은 코드를 그대로 가져다 써도 된다. **다른 사용자에게 주는 앱**은 라이선스를 지킨다(이 저장소는 GPL-3.0: GPL로 공개하거나, 코드를 복사하지 말고 이 명세대로 새로 작성). 외부에서 복사해 온 `director/` 폴더 코드는 남의 저작물이라 배포하는 앱에는 특히 옮기지 않는다.

---

## A. 공통 원칙
1. **API Key는 앱 서버(백엔드)에만** 둔다. 화면에는 "저장됨 여부"만 돌려준다. 저장소·로그·URL에 넣지 않는다.
2. **숨은 기본 모델 금지.** 모델이 비어 있으면 요청을 보내지 않고 "모델을 선택하세요"를 띄운다.
3. **무료 모델은 무료로만.** `:free` 모델이 막히면 유료로 바꾸지 않고 오류를 보여 준다.
4. 사용자가 고른 값을 코드가 바꾸거나 덮어쓰지 않는다. 안 되는 옵션은 비활성화만 하고 저장값은 유지한다.

---

## B. RunningHub

### B-1. 원리
`/task/openapi/create`에 `workflowId`와 함께 `workflow`(ComfyUI API 형식 그래프 **JSON 문자열**)를 보내면, 저장된 워크플로 대신 **보낸 그래프가 실행**된다. 앱이 그래프를 만들면 모드별 워크플로를 올릴 필요가 없다. `workflowId`는 접수용이며, 가져오기만 하고 실행한 적 없는 워크플로 ID도 된다.

필요한 설정: API Key, Workflow ID(`https://www.runninghub.ai/ko/workflow/<ID>`의 숫자), 선택 `instanceType`(빈 값 = Standard 24GB, `plus` = 48GB).

### B-2. API (`https://www.runninghub.ai`, 헤더 `Authorization: Bearer <KEY>`, 전부 POST)
| 경로 | 보냄 | 받음 |
|---|---|---|
| `/task/openapi/upload` | multipart `apiKey`, `fileType=input`, `file` | `data.fileName` |
| `/task/openapi/create` | `apiKey`, `workflowId`, `workflow`, 선택 `instanceType` | `data.taskId`, `data.promptTips` |
| `/task/openapi/status` | `apiKey`, `taskId` | `data` = QUEUED / RUNNING / SUCCESS / FAILED |
| `/task/openapi/outputs` | `apiKey`, `taskId` | `data[]`: `nodeId`, `fileUrl`, `fileType`, `consumeCoins`, `taskCostTime`, `chargedPoint` |
| `/task/openapi/cancel` | `apiKey`, `taskId` | `code` |

`code: 0` = 성공. `TASK_QUEUE_MAXED`(421) = 동시 작업 한도. `433` = 접수 검증 실패(`msg` 안 JSON의 `node_errors`). outputs 실패 시 `data.failedReason.node_name` / `exception_message`.

### B-3. 실행 순서
1. 그래프 변환(B-4) → 2. 입력 파일 업로드 → 3. create (`TASK_QUEUE_MAXED`면 10초 뒤 재시도) → 4. 5초 간격 status → 5. SUCCESS면 outputs → 6. `fileUrl` 다운로드(**API Key 없이**, https만, 확장자 허용 목록 `mp4 png jpg jpeg webp flac mp3 opus wav`) → 7. 덮어쓰지 않는 번호 이름으로 저장.
- 폴링 호출 실패는 연속 5번까지 참는다. 중지 버튼은 cancel 호출.
- 독립 클립은 동시에, 마지막 프레임을 이어 쓰는 클립은 순서대로.

### B-4. 보내기 전 변환
1. `H3MemoryOptimization`, `ModelPreviewOverrideKJ`(입력 `model`), `TJ_FreeTextEncoderVRAM`(입력 `trigger`)는 노드를 지우고 링크를 그 입력의 원천으로 잇는다.
2. `TJ_EnhancedKSampler`(`enhance_arch == "krea2"`) → `KSampler`(`enhance_*`, `adv_*` 입력 제거). `enhance_enabled`면 앞에 `Krea2T-Enhancer-Advanced`(`model`, `enabled: true`, `strength = enhance_strength`, `text_scale = adv_text_scale`)를 넣어 KSampler의 `model`에 연결.
3. 남은 `TJ_*`, `MiniMaxH3RefMod*`는 RunningHub에 없다 → 보내지 말고 오류.
4. 노드 ID를 `"1"`, `"2"`…로 다시 매기고 링크 갱신. 새 ID → 원래 ID 표를 보관(결과 `nodeId` 해석용).
5. 모델 값(`.safetensors .pth .pt .gguf .ckpt`)은 폴더를 떼고 파일 이름만. 예외: `bbox/…`, `segm/…`.
6. `VHS_VideoCombine`의 NVENC 형식 → `format: video/h264-mp4`, `pix_fmt: yuv420p`, `crf: 19`, `save_metadata: false`, `trim_to_audio: false`.
7. `LoadImage.image`, `LoadAudio.audio`, `VHS_LoadVideo.video` → 업로드 후 받은 이름. 한도 30MB, 8MB 넘는 이미지는 긴 변 2048 JPEG(품질 95).
8. 저장 노드가 없고 `PreviewImage`만 있으면 `SaveImage`로 바꾼다(결과를 받기 위해).

### B-5. 모델이 RunningHub에 있는지 확인 (0 포인트)
RunningHub는 모델 목록 API를 주지 않는다. **일부러 실행될 수 없는 그래프**(모델 로더 출력을 `SaveImage.images`에 연결)를 create로 보내면 검증 오류에 없는 파일만 `value_not_in_list`로 나온다.

| 종류 | 검사 노드 / 입력 |
|---|---|
| 확산 모델 | `WanVideoModelLoader` / `model` (`UNETLoader`는 이름을 검사하지 않음) |
| 텍스트 인코더 | `CLIPLoader` / `clip_name` |
| VAE | `VAELoader` / `vae_name` |
| LoRA | `LoraLoaderModelOnly` / `lora_name` |
| 업스케일 | `UpscaleModelLoader` / `model_name` |

- 파일 하나당 노드 2개, 250개씩 묶어 보낸다. 응답 `node_errors[*].errors[*]` 중 `type == value_not_in_list`이고 `extra_info.input_name`이 해당 입력인 것의 `received_value`가 "없는 파일".
- 혹시 `code: 0`이면 즉시 cancel하고 오류 처리.
- 캐시: 새 파일만 묻고, 하루가 지나면 전체 다시.
- 체크포인트·GGUF는 확인할 수 없다.
- 노드 존재 여부도 같은 방식(`missing_node_type`)으로 알 수 있다.

### B-6. 파일 이름이 다를 때
실행 오류에서 없는 파일 이름을 뽑아 사용자에게 RunningHub 쪽 이름을 물어 기억한 뒤 다시 실행한다. 자동 추측 금지. 오류 문구 3가지:
```
_name\d?: '([^']+\.(?:safetensors|ckpt|gguf|pt|pth))' not in
Model not found in [^:]+: ([^"\\]+?\.(?:safetensors|ckpt|gguf|pt|pth))
with filename '([^']+)' not found
```

### B-7. 제한 사항과 대체 (2026-12-08 실제 생성으로 확인)

**전송할 때 바꾸는 노드** (`runninghub_backend.py` `_post_nodes`)

| 로컬 노드 | RunningHub로 보내는 것 |
|---|---|
| `TJ_RTXDeblur`, `TJ_NODE_RTXDenoise` | `DenoRTXVFXVideoFinisher` (`first_pass` Deblur/Denoise, `first_quality` Low…Ultra, `upscale_pass` Off, `resize_type` Same Size) |
| `TJ_NODE_RTXVSR` | `DenoRTXVFXEasyUpscale` (`mode` "VSR Ultra" 등, `resize_type` Scale / Manual). 짧은·긴 변 지정은 2배 후 `ResizeImageMaskNode` |
| `TJ_VideoResize` | `ResizeImageMaskNode` (Long side / Short side / Mega Pixel / Width x Height. Ratio는 미지원) |
| `FlashVSRInitPipe` | 그대로, `device`만 `cuda` (`cuda:0`은 거절) |
| `TJ_FreeTextEncoderVRAM`, `ModelPreviewOverrideKJ`, `H3MemoryOptimization` | 제거 (로컬 16GB용. RunningHub 24GB는 없어도 됨) |
| `TJ_EnhancedKSampler`(krea2) | `Krea2T-Enhancer-Advanced` + `KSampler` |

**RunningHub에서 이름이 다른 파일** (`RH_NAMES`)

| 로컬 | RunningHub |
|---|---|
| `moss_image_edit_lora_rank_64_bf16` | `Moss_image_edit_adapter` |
| `moss-8step-lora` | `MOSS-Image-SFT-8steps-lora-v2` |
| `moge_3_vitg_fp16` | `moge_2_vitl_normal_fp16` (MoGe 3은 `LoadMoGeModel` 목록에 없음. 사용자 결정) |

- RelayVSR: 모델과 디코더 배율이 같아야 한다 (`relayvsr_x2_lightx2v_int8_convrot` + `relayvsr_flash_vae_x2_fp32`, `relayvsr_x4_int8_convrot` + `relayvsr_flash_vae_x4_fp32`).
- **쓰면 안 되는 것**: `GLSLShader`(Film Grain)는 실행되지만 색 점이 박힌다 → 보내기 전에 거절. `MiniMax-H3-{FL2VA,Ref2VA}-Acc-8Step_pruned_comfy` LoRA는 텐서 오류(포인트 차감) → 거절. 대신 `minimax_h3_{fl2v,ref2v}_turbo_8step_v1.0_768p_comfyui_bf16` 또는 `pika_h3_flex_{fl2va,ref2va}_v1_bf16`.
- **없는 것**: `TJ_SkinRetouch`, `TJLatentUpscaleTiledMP`, `TJ_H3Reference`, `MiniMaxH3RefMod*`, ReCaVSR 모델 파일, ACE `jkass` 샘플러(→ `euler`), `Krea2EnhancerPixaroma`.
- **있다고 확인만 했고 아직 연결·시험 안 함** (사용자 화면 확인): `H3FaceTrackCrop/FaceSelect/FaceStitch/InjectVideoLatent/PerFrameDenoise`, `MiniMaxH3TurboSampler`, `SolAttnPatch`, `LTXVLatentUpsampler`, `LTXVDualCFGGuider`, `ModelAttentionBackend`. 입력이 다른 대체 노드: "Easy MiniMax H3 Audio Lock", "MiniMax H3 Latent Continuation Guide" (클래스 이름 미확인).
- 로컬 전용으로 남음: Asset Library 참조, RefMod, Audio Lock, One-Take, H3 Character Sheet, Post의 LTX·H3 latent 업스케일.
- Moss I2I Depth: `MoGeRender` 출력 `mask`(공식 기본값)는 배경이 있는 사진에서 구도를 못 잡는다. `depth`는 자세·구도 유지 확인.
- H3 Image T2I/R2I: 6스텝, CFG 1, LoRA 없음, 기본 16MP(1024×1024 단위, 32의 배수).
- 결과 파일은 노드의 갤러리 폴더(`one_minimax_h3`, `one_moss` 등)에 저장한다.
- 실시간 미리보기 없음. 새로고침 뒤 작업 이어받기 미구현. 접수 주의: 출력 하나라도 유효하면 작업이 접수되어 실행된다.

### B-8. 앱 서버 인터페이스 (원노드 예시, 그대로 따라 해도 됨)
- `GET/POST …/config` → `{enabled, hasKey, workflowId, instanceType, autoStitch}` (저장 시 `apiKey`는 값이 있을 때만, 지우기는 `clearKey`)
- `POST …/submit {graph}` → `{ok, taskId, ids, prefixes, tips}`
- `POST …/poll {taskId, ids, prefixes}` → `{ok, state, byNode, cost, error}`
- `POST …/cancel {taskId}` / `GET …/models[?refresh=1]` → `{ok, checked, missing}`

### B-9. 그래프 파일 (`workflows/runninghub/`, 전부 API 형식이며 B-4 변환이 적용된 상태)
| 파일 | 내용 | RunningHub 확인 |
|---|---|---|
| `image/*_api.json` (48개) | 이미지 8종 모드별. 목록·모델은 `image/INDEX.md` | 실행함. 이상했던 것은 아래처럼 해결 |
| `music/*_api.json` (3개) | MiniMax Music3, ACE-Step 1.5, YuE2 | 실행함 |
| `h3_ref_basic_api.json`, `h3_ref_current_api.json` | H3 Reference 영상 | 2026-12-08 생성·화면 확인 |
| `h3_t2v_api.json`, `h3_firstlast_api.json` | H3 영상 (Turbo 8step) | 2026-12-08 생성·화면 확인 |
| `h3_image_t2i_api.json`, `h3_image_ref2i_api.json` | H3 Image (6스텝, CFG 1, 16MP = 3360×5024) | 2026-12-08 생성·화면 확인 |
| `h3_t2v_7plus1_api.json`, `h3_firstlast_7plus1_api.json`, `h3_ref_7plus1_api.json` | H3 영상 7+1 (0.7MP 7스텝 → 잠재 업스케일 → 1.6MP 1스텝, Turbo 8step) | 2026-12-08 생성·화면 확인 |
| `post/*_api.json` (8개) | 영상 후처리: RTX Deblur+Denoise, RTX VSR 2배·긴 변, FlashVSR, RelayVSR x2·x4, RIFE, Resize. 입력 `input_video.mp4` | 2026-12-08 생성·화면 확인 |
| `image/moss_edit_api.json` | Moss EDIT (`Moss_image_edit_adapter`) | 2026-12-08 생성·화면 확인 |

2026-12-08에 고친 그래프:
- `qwen21_i2i`: 인코더의 잠재 출력은 **빈 값**이라 denoise < 1이면 깨진다 → 원본을 16의 배수로 맞춰 `VAEEncode`해 시작 잠재로 쓴다.
- `qwen21_inpaint`: 위와 같은 이유로 denoise는 반드시 1.0.
- `zimage_controlnet`, `zimage_outpaint`: 머지 모델에서는 깨지거나 경계가 생긴다 → `z_image_turbo_bf16`. **ControlNet은 공식 Turbo 모델에서만 확인됨.**
- `klein_inpaint`는 올바른 마스크·지시문이면 정상(수정 없음).

바꿔 넣을 값: `PROMPT`(프롬프트), 시드, 크기·길이, `LoadImage.image`(`input_image.png`, `last_frame.png` 등 자리표시자 → upload로 받은 이름), `filename_prefix`.
H3 영상 길이는 `length`(프레임, 24fps. 124 = 약 5초). 모드·옵션을 바꾼 그래프가 필요하면 만드는 코드: `web/minimax/graph_builder_minimax.js`(`buildClipGraph`, `buildOfficialImageGraph`), 이미지 노드는 각 `graph_builder_*.js`.

---

## C. LLM

### C-1. 백엔드
| 값 | 이름 | 로컬 GPU | 비고 |
|---|---|---|---|
| `custom` | Connect Custom (**기본값**) | 주소에 따름 | OpenAI 호환 서버 아무거나 |
| `openrouter` | Open Router | 아니오 | |
| `local` | GGUF / llama.cpp | 예 | ComfyUI-TJ_NODE 필요 |
| `comfy` | ComfyUI TextGenerate | 예 | ComfyUI 필요 |

ComfyUI가 없는 앱은 `custom`, `openrouter` 두 개만 만들면 된다. 저장된 선택이 항상 우선이고 자동 전환은 없다.

### C-2. OpenRouter
- `POST https://openrouter.ai/api/v1/chat/completions`, `Authorization: Bearer <KEY>`. 모델 목록 `GET /api/v1/models`.
- 모델은 `model` 하나. 사용자가 `a|b|c`로 직접 적었을 때만 `models: [...]`.
- 본문: `messages`, `temperature`, `max_tokens`, `reasoning: {"exclude": true}`(+선택 `effort`; H3 브리프는 `low`).
- 텍스트: `max_tokens` 최소 3000, 대기 `min(90, max(45, max_tokens // 80))`초. 답이 비고 `finish_reason == length`면 한 번 더(`max(mt*3, 10000)`, reasoning 제외 안 함) 후 생각 부분 제거. 그래도 길이 초과면 생각 글을 답으로 쓰지 않고 오류.
- 이미지: 사용자 메시지를 `[{type:"text"}, {type:"image_url", image_url:{url:"data:<mime>;base64,…"}}]`. 여러 장은 최대 12장. 대기 90~150초.
- `content`가 배열이면 `text`를 이어 붙인다.
- 텍스트용 모델과 비전용 모델을 따로 저장한다.

### C-3. Connect Custom (OpenAI 호환)
- Base URL은 `…/v1`까지(예: `http://localhost:3000/v1`). 뒤의 `/chat/completions`, `/chat`은 잘라 낸다.
- **공인 주소는 HTTPS만.** HTTP는 루프백·사설망·링크로컬만 허용.
- 키는 선택이며 원노드는 **서버 메모리에만** 둔다(재시작하면 다시 입력). 용도별 키: `brief vision ltx img_enhance img_i2p music translate`.
- 연결 확인: `GET /models`(15초) → 없으면 `max_tokens: 8` "ping" 채팅(30초).
- 요청: `model, messages, temperature, max_tokens`, 대기 180초. 컨텍스트 값 C를 적었으면 `max_tokens = max(256, min(mt, C//2))`.

### C-4. 로컬 llama.cpp (필요한 경우만)
- n_ctx는 사용자 값이 **최소값**(기본 16000). 입력+출력이 넘으면 4096 단위로 키움(최대 131072). 토큰 추정: 영문 3.5자/토큰, 한글·CJK 1.2자/토큰. 컨텍스트 초과 오류면 2배로 1회 재시도.
- 출력 정리: `</think>` 뒤만 사용, `<channel|>` 뒤만 사용, 반복·라벨 제거. 생각 문장이 2곳 이상 남으면 입력칸에 넣지 않고 오류.
- 모델 파일이 없으면 "Open Router / Connect Custom으로 바꾸세요" 안내.

### C-5. GPU 겹침 방지 (`llm_gpu_gate.py` 규칙, 로컬 GPU를 쓰는 앱만)
| 상황 | 처리 |
|---|---|
| LLM 실행 중 또 LLM | 거절 |
| 생성 중 LLM | 15초 기다린 뒤 거절 |
| 번역 | 거절하지 않고 차례를 기다림(최대 30분) |
| LLM 실행 중 생성 | 거절(번역만 돌고 있으면 기다림) |
| 생성 중 생성 | 평소대로 큐 |

제한 없는 것: OpenRouter, Vertex 프록시 주소. 그 밖의 Custom 주소(인터넷 주소 포함)는 GPU로 친다. RunningHub 생성은 로컬 GPU를 안 쓰므로, 새 앱에서는 막을 필요가 없다(원노드 게이트는 `/prompt`만 막음).

### C-6. 기능별 프롬프트
**Enhance** (system):
```
You rewrite a short text-to-image prompt into a richer, more vivid one.      (영상이면 text-to-video)
- Output ONLY the rewritten prompt — no preamble, no quotes, no markdown, no explanation.
- Keep the user's subject and intent; add concrete detail: composition, lighting, materials, mood, lens and style cues.
- Do not invent a different scene; deepen the one given.
- Always write the rewritten prompt in English, even if the user's input is in another language.
- Target phrasing style (<형식 이름>) — follow this exactly:
<형식 지시문>                                    (지시문이 없으면 "- Target phrasing style: <이름>.")
- Aesthetic direction: <값>.                      (None이면 생략)
- Extra instructions: <값>                        (있을 때만)
```
**Refine** (system): `You revise an existing text-to-image prompt according to a revision instruction.` + "수정된 전체 프롬프트만 출력 / 요청한 것만 바꿈 / 항상 영어" + 위의 형식 3줄.
user:
```
Rewrite the current prompt according to the revision instruction. Return only the complete revised prompt. Do not discuss the changes.

Current prompt:
<프롬프트>

Revision instruction:
<지시>
```
**Image → Prompt** (system): `You look at an image and produce a text-to-image prompt describing it.` / `- Output ONLY the description — no preamble, no quotes, no markdown.` / `- Style of description: <vision task>.` / `- <추가 지시>`. user: `Describe this image.` + 이미지.

**형식 지시문 파일**
- 일반 모델 형식: `ComfyUI-TJ_NODE/nodes/llm/data/model_formats.json` (`[{name, instruction}]`)
- H3 이미지 공식 T2I/R2I: 이 저장소 `h3_image_formats.json` (`{이름: system}`). 이 형식은 system 전체를 대체하고, 답은 JSON `{expanded_caption, aspect_ratio}` → `expanded_caption`만 사용.
- H3 R2I Write 입력 모양: 이미지마다 `Reference Media: <Picture N>, aspect_ratio W:H` 텍스트 + 이미지, 마지막에 (`Additional user notes: …`), `User Editing Instruction: "<JSON 문자열>"`, `User Aspect Ratio Selection: <비율|adaptive>`. 최대 9장.

### C-7. 한/영 번역 (원본 `web/shared/bilingual.js`)
- 필드 구조: `key`(영어, 모델에 감) / `keyKo` / `keyNewest`("en"|"ko"|"") / `keyView`. 생성 직전, 한국어만 고쳤거나 영어 칸에 한글이 있으면 영어로 번역.
- 번역하지 않을 부분은 `⟦n⟧`로 가렸다가 되돌림: `<d>…</d>`, `<Picture N>` 류 태그, `[Shot N]`/`At MM:SS`, `@토큰`, 따옴표 안 글, `(tag:1.2)`, URL, LoRA 트리거. 표식이 빠지거나 두 번 나오면 결과를 버림.
- 줄 첫머리 표식은 모델에 보내지 않고 나중에 붙임. 줄 수가 달라지면 1회 재시도 → 12줄 이하면 한 줄씩.
- system:
```
You translate text between Korean and English for AI image and video prompts. Translate the user's text into <English|Korean>.
Rules:
- Output only the translation: no preamble, no notes, no quotes around it, no markdown.
- The text contains markers like ⟦0⟧ ⟦1⟧. Copy every marker exactly as written, once each, in a sensible place. Never translate, remove, renumber or merge them.   (표식이 있을 때만)
- A marker at the start of a line stays at the start of that line.                                                                                              (표식이 있을 때만)
- Keep the structure: line breaks, blank lines, headings, labels such as Opening / Tail / Ambient sound / Music, and the order of the sentences.
- Translate faithfully: do not add, drop or change any action, object, person or sound.
- Keep proper names, numbers, units and technical words (camera, lens, grade, fps) as they are or in their usual form.
- Write natural <English|Korean>, concrete and visual, in the same register as the original.
```
- temperature 0.2, max_tokens 4096. 번역 모델 설정은 앱 전체에 하나만 둔다.

### C-8. 설정 저장과 인터페이스 (원노드)
- OpenRouter 키: 서버의 `.env`(`OPENROUTER_API_KEY`). 화면에는 `ab****wxyz` 형태 힌트만.
- LLM 화면 설정은 서버 파일(브라우저 아님), 키는 저장하지 않음: `GET/POST /tj_shared/llm_settings`, `/tj_shared/translate_config`.
- 라우트: `/tj_studio_one/llm/{models,config,enhance,image_to_prompt,h3_image_write}`, `/minimax_h3_one/llm/{analyze,write_brief,custom_analyze,custom_write_brief}`, `/tj_shared/custom_llm/connect`, `/tj_shared/translate_llm`, `/music_one/llm/run`.
- 응답 모양: `{ok, result|text, error}`. 같은 ComfyUI 서버를 쓰는 앱이면 새로 만들지 말고 이 라우트를 그대로 호출한다.

---

## D. 원본 코드 위치
| 내용 | 파일 |
|---|---|
| RunningHub 서버 | `runninghub_backend.py` |
| 실행·대기·설정 화면 | `web/minimax/runninghub.js` |
| 이미지 노드 연결·이름 대응 | `web/shared/runninghub_image.js` |
| 없는 모델 비활성화 | `web/shared/rh_models.js` |
| 설치 감지(로컬) | `web/shared/install_detect.js` |
| LLM 라우트 | `nodes.py` (`_openrouter_*`, `_h3_custom_*`, `_studio_*`, `translate_llm`) |
| GPU 겹침 방지 | `llm_gpu_gate.py` |
| 번역 | `web/shared/bilingual.js`, `translate_config.js` |
| LLM 화면 | `web/shared/llm_panel.js` |

H3 영상 브리프 작성 프롬프트와 MusicMaker LLM 프롬프트는 이 문서에 옮기지 않았다(필요하면 요청).

## v1.76.0 추가
에셋 참조 변환, 로컬 전용 기능의 로컬 실행(`runninghub/check`), 표시 모양: `SPEC_RELAY_V1_76_0.md`.
