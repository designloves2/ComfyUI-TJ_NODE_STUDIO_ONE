# SPEC_RELAY v1.102.0 - Basalt가 VRAM을 잠시 비켜 주는 규칙 (웹 · Canvers)

사용자 지시(2026-12-30): 원노드에서 확인되면 웹과 Canvers에도 같은 규칙을 넣는다.

## 규칙
Basalt는 이 PC의 로컬 LLM 서버다(`127.0.0.1:8080`, 모델 약 15GB). ComfyUI와 GPU를 같이 쓴다.
1. 앱이 **VRAM을 쓰기 직전에만** Basalt를 내린다: 로컬 ComfyUI 생성, 로컬 GGUF, ComfyUI Native, Basalt가 아닌 이 PC의 Connect Custom 서버.
2. 마지막 작업이 끝나고 1분 뒤 다시 올린다.
3. Auto Enhance 순서: 강화 -> 번역 -> Basalt 내림 -> 생성. 두 모델이 동시에 올라가면 안 된다.
4. RunningHub, OpenRouter, 다른 PC의 서버를 쓰는 작업으로는 내리지 않는다.
5. 기본 꺼짐. Basalt가 실행 중인 PC에서만 설정이 보인다.

## 서버가 이미 하는 일 (앱에 옮기지 말 것)
내리기, 답변이 끝날 때까지 기다리기(최대 90초), 다시 올리기, 올리기 전에 ComfyUI 모델 내리기, API 키 파일 읽기는 모두 ComfyUI 안의 이 팩이 한다: `basalt_gate.py`, `llm_gpu_gate.py`.
앱에서 Basalt(8080)를 직접 부르지 않는다. 키를 앱에 저장하거나 화면에 보여 주지 않는다.
이 팩이 v1.102.0보다 낮으면 `/tj_shared/basalt`가 404다. 그때는 설정을 숨기고 나머지는 예전처럼 동작한다.

v1.102.7부터 서버는 Basalt를 멈추지 않고 모델만 내린다(`/pause`, `/wake` 대신 `/v1/unload`, `/v1/load`). 그래서 내려가 있는 동안에도 다른 프로그램의 요청은 Basalt가 받고 모델이 다시 올라온다. 앱이 바꿀 것은 설정 항목의 설명 글(`basalt_setting.js` `TIP`)뿐이다.

## 앱이 할 일
### 1. 요청에 표시 붙이기
표시가 있는 요청만 Basalt를 내린다. 둘 중 하나를 쓴다.
- 헤더 `X-TJ-Node: 1` (같은 주소, 프록시, 앱의 서버가 보낼 때)
- 주소 뒤 `?tj_node=1` (다른 주소의 ComfyUI로 브라우저가 직접 보낼 때. ComfyUI의 CORS 응답은 새 헤더를 허용하지 않아 헤더를 붙이면 요청이 막힌다)

붙일 곳: 로컬로 보내는 모든 `POST /prompt`와 아래 LLM 라우트.
`/tj_studio_one/llm/enhance`, `/tj_studio_one/llm/image_to_prompt`, `/tj_studio_one/llm/h3_image_write`, `…/llm/custom_write_brief`, `…/llm/custom_analyze`, `/music_one/llm/run`, `/tj_shared/translate_llm`

원노드에서 붙인 곳: `web/shared/comfy_run.js`, `film_grain.js`, `llm_panel.js`, `translate_config.js`, `web/minimax/api_minimax.js`, `ui_image_prompt_edit_minimax.js`, `web/ltx25/api_ltx25.js`, `web/one_node_music.js`.
앱 자체 서버가 ComfyUI로 다시 보내는 경로가 있으면 헤더나 주소 뒤 표시가 끝까지 전달되는지 확인한다.

### 2. 번역이 끝난 뒤에 생성 보내기
원노드 `web/shared/bilingual.js`의 `setTranslationsFirst` / `translationsFirst`, `translate_config.js`의 등록 한 줄.
- 조건: 번역 백엔드가 `custom`이고 그 주소가 Basalt(스위치가 켜져 있고 이 PC의 같은 포트, `basalt_setting.js` `onBasalt`)일 때만.
- 그때 `/prompt`를 보내기 직전에 진행 중인 번역이 모두 끝나기를 기다린다. Stop을 누르면 바로 멈추고 보내지 않는다.
- 다른 번역 백엔드는 지금처럼 기다리지 않는다(Native 번역은 `/prompt`로 돌기 때문에 기다리면 서로 막힌다).

### 3. 설정 항목
원노드 `web/shared/basalt_setting.js` `basaltRow()`를 그대로 옮긴다. 위치: 모든 LLM 설정에서 Thinking 스위치 바로 아래.
- `GET /tj_shared/basalt` -> `{enabled, url, key_file, paused, running}`; `POST` 같은 주소에 바뀐 값만 -> `{ok, config}` 또는 `{ok:false, error}`(문구를 그대로 보여 준다).
- `enabled`나 `running`이 참일 때만 보인다. 한 번 보이면 그 창을 닫을 때까지 유지한다.
- 문구: `Basalt LLM server - free the GPU for these nodes (one setting)`, `Off`, `On (unload Basalt while these nodes need the VRAM)`, `Basalt address (this PC)`, `Basalt API key file (only its path is stored)`, `Basalt is not running at this address. Generations start as usual.` 앱에서는 "these nodes"를 "this app"으로 바꾼다.
- 저장값은 서버에 하나이고 원노드와 공유한다. 사용자가 이 PC에서 이미 켜 두었다.
- 바꾸는 즉시 저장되므로 "저장 안 한 변경" 표시 대상에서 뺀다.

### 4. 안내
웹소켓 이벤트 `tj_basalt`: `state` = `waiting`이면 `Basalt is finishing its answer. Your job starts right after it.`를 보여 주고 `done`이면 지운다. `config`면 설정 값을 새로 그린다.
거절되면 `/prompt`는 400 `{error:{type:"basalt_busy", message}}`, LLM 라우트는 `{ok:false, error}`를 준다. `message`를 그대로 보여 준다.

### 5. 번역 설정의 Connect & test
원노드는 결과 문구가 바로 사라졌다(설정이 저장되면서 창을 다시 그림). 앱에서도 같은지 보고 같으면 고친다: `custom_llm_controls.js`의 `_shows`, `translation_settings.js`의 `upToDate`.

## 확인할 것 (실제로)
1. Basalt가 올라온 상태에서 생성: Basalt가 내려간 뒤 생성이 시작되고, 1분 뒤 다시 올라온다. `GET http://127.0.0.1:8080/health`의 `loaded`로 볼 수 있다(키 필요 없음).
2. 강화와 번역이 모두 Basalt일 때 Auto Enhance로 생성: 강화 -> 번역 -> 내림 -> 생성.
3. RunningHub나 OpenRouter 작업에서는 내려가지 않는다.
4. 스위치를 끄면 예전과 똑같다.
시험 생성은 패션 관련 내용으로, 웹과 Canvers가 동시에 하지 않는다. 바꾼 설정은 시험 뒤 되돌린다.

## 추가 (2026-12-30, 사용자: "llm 관련 부분에 전부 적용되야해")
LLM을 부르는 곳 전부가 대상이다: Prompt Enhance, Refine, Write, 이미지 분석(한 장, 여러 장), H3와 LTX의 Brief와 Vision, H3 Image Write, Music 가사와 스타일, 번역, ComfyUI Native로 `/prompt`를 통해 도는 LLM. 앱에만 있는 LLM 호출(예: Canvers 디렉터)도 포함한다.
원노드는 모든 호출을 다시 훑어 빠진 곳이 없음을 확인했다. 표시가 필요 없는 것은 두 종류뿐이다: `…/llm/analyze`와 `…/llm/write_brief`(OpenRouter 전용), Vertex 프록시(클라우드).
앱이 이 팩의 라우트를 거치지 않고 로컬 LLM 서버를 직접 부르면 서버가 알 수 없어 규칙이 적용되지 않는다. 그런 곳이 있으면 위의 라우트를 쓰도록 바꾸거나 이 저장소에 알려 준다.

## v1.102.1: 앱 서버가 로컬 LLM을 직접 부르는 곳 (클라우드 모드)
`server-lib/cloud/llm.mjs`의 `custom()`은 `POST /tj_shared/custom_llm/chat`으로 보낸다. 조건: LLM 주소가 이 PC, 앱이 연결한 ComfyUI도 이 PC, `GET /tj_shared/basalt`의 `enabled`가 참. 하나라도 아니거나 404/405면 지금처럼 직접 부른다.
- 요청: `{role, base_url, model, context, system, user, max_tokens, temperature, thinking}`. `user`는 글 또는 OpenAI 형식 content 배열. `thinking`이 없으면 팩의 저장값. 헤더 `X-TJ-Node: 1`.
- 답: `{ok:true, text}` 또는 `{ok:false, error}`.
- role `translate`는 거절되지 않고 차례를 기다린다. 다른 role은 LLM이나 생성이 도는 중이면 거절된다.
- Connect & test는 같은 조건에서 `/tj_shared/custom_llm/connect`로 보낸다.
- 화면이 답을 기다리는 시간은 앱 서버(290초)보다 길게 300초로 둔다. Basalt가 다시 올라오는 시간이 더해지기 때문이다.

## v1.102.2, v1.102.3: 서버에서만 바뀐 것 (앱에서 바꿀 것 없음)
필요한 팩 버전은 v1.102.3으로 적는다.
- 스위치를 꺼도 Basalt의 키 파일을 쓴다. 전에는 끄면 Basalt로 하는 강화와 번역이 `HTTP 401`이었다(`basalt_gate.py` `key_for`).
- 차례를 기다리던 번역은 연결이 끊기면 실행하지 않는다(`llm_gpu_gate.py` `gone`).
- 로컬 LLM(GGUF, ComfyUI Native)이 도는 동안 들어온 `/free`는 LLM이 끝난 뒤에 처리된다. 전에는 Native LLM 중에 모델을 내리면 ComfyUI가 꺼졌다(`llm_gpu_gate.py` `WorkerHold`).
- ComfyUI가 막 켜져 멈춰 있을 때 나던 "basalt가 응답하지 않습니다"를 줄이려고 `/health`를 한 번 더 묻는다.

## v1.102.4: 코어 팩의 "Local LLM idle mode"와 함께 쓰기 (앱에서 바꿀 것 없음)
코어가 내려 둔 LLM을 강화나 번역이 부르면 서버가 먼저 다시 올리고, 로컬 LLM이 도는 동안에는 코어가 다른 모델을 올리지 않는다(`basalt_gate.py` `core_gives_back`, `join_core`).

## 적용 결과 (2026-12-30)
- 웹: 81fa560, 1ec3baa, aec9899(명령줄 생성 도구 9개), e0efff1. 실제 Basalt 시험 통과(생성, Auto Enhance, 클라우드 모드 강화와 번역, 스위치 끔). v0.66.0으로 릴리즈.
- Canvers: 733bc3b. 실제 Basalt 시험 통과(생성, Auto Enhance, OpenRouter, 스위치 끔; 팩 v1.102.2). v2.68.0으로 릴리즈.
- 실제 Basalt로 시험하지 않은 것: 두 앱의 영상과 음악, RunningHub 생성, Canvers 클라우드 모드의 LLM, 웹의 명령줄 도구.
- v1.102.7(모델만 내림)의 설명 글: 웹 v0.68.0(d84000f), Canvers v2.70.0(262f81c). 두 앱 모두 실제 Basalt로 생성 1장과 그 직후의 강화·번역을 시험했다.
