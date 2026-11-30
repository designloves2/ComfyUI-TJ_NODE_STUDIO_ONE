# CLAUDE.md — ComfyUI-TJ_NODE_STUDIO_ONE 인수인계 가이드

다른 모델/에이전트가 이 저장소를 바로 이어받기 위한 문서. 코드와 문서에서 직접 확인한 것만 적었고, 불확실하면 "확인 필요"로 표시했다.
(`[Claude 전용]` 표시는 Claude Code 기능에 의존하는 항목. 핵심 규칙은 그 아래 일반 문장으로도 적었다.)

## 1. 이 저장소의 역할 (4개 저장소 관계)
ComfyUI 커스텀 노드 팩. 노드 하나에서 모드를 바꿔 쓰는 "원노드(ONE STUDIO)" 방식 UI 12종 (이미지 8: Z-Image, Klein, Qwen Image Edit 2511, Qwen Image 2.1, Krea2, SDXL, Anima, Moss / 영상 H3(MiniMax)·LTX 2.5 / MusicMaker / ITDA).
| 저장소 | 경로 | 관계 |
|---|---|---|
| ComfyUI-TJ_NODE | `C:\AI\ComfyUI-Easy-Install\ComfyUI\custom_nodes\ComfyUI-TJ_NODE` | 메인 코어. 이 팩이 호출하는 노드(`TJ_H3_LatentContinuation`, LLM 노드 등)가 여기 있음 |
| **ComfyUI-TJ_NODE_STUDIO_ONE (이 저장소)** | `C:\AI\ComfyUI-Easy-Install\ComfyUI\custom_nodes\ComfyUI-TJ_NODE_STUDIO_ONE` | 코어 기반 원노드 UI + 서버 라우트 |
| AI-ONE-STUDIO (웹 트윈) | `C:\AI\AI_One_Studio` | 같은 UI를 웹앱으로 이식 (같은 ComfyUI 서버 사용) |
| AI-One-Studio-Canvers | `C:\AI\AI-One-Studio-Canvers` | 지능형 캔버스형 웹앱 (카드/그래프 구조) |
ComfyUI 서버는 이 PC 하나를 공유한다(`127.0.0.1:8188`, GPU 16GB 공용).

## 2. 먼저 읽을 문서 (순서)
1. 이 파일 → 2. `CHANGELOG.md` 맨 위 (최신 변경) → 3. `MORNING_CHECKLIST_2026-10-27.md` (최근 작업 결과·남은 질문)
4. `SPEC_RELAY_V1_49_2.md`, `SPEC_RELAY_V1_49_0.md` (웹/Canvers에 전달하는 최신 명세, 코드 위치가 정확히 적혀 있음)
5. 작업 대상 노드의 `SPEC_*.md` (예: H3 `SPEC_MINIMAX_H3_*.md`, LTX `SPEC_LTX25_ONE_STUDIO_WEB.md`, `SPEC_MUSICMAKER.md`, `SPEC_ANIMA_ONE_STUDIO.md`)
6. `docs/handoff/HANDOFF_REGISTRY.md` (Comfy Registry 등록 인계, 내용 일부 낡음 — 10절), `README.md` (사용자용, 1800줄, 업데이트 히스토리 포함), `THIRD_PARTY_NOTICES.md`

## 3. 디렉터리 구조
- `nodes.py` (약 6400줄): 노드 클래스 + 서버 라우트(`/tj_studio_one/*`, `/tj_shared/*` 등 약 226개). LLM 호출(OpenRouter / 로컬 llama.cpp / 네이티브 TextGenerate / Custom), 설정 저장 라우트가 모두 여기에 있음.
- `__init__.py`: 노드 등록, `WEB_DIRECTORY = "./web"`, LTX Director 확장 진입점. `dependency_check.py`: 시작 시 의존 팩 누락 안내(읽기 전용).
- `web/` (프론트, ES 모듈): `one_node_<이름>.js` = 노드 본체. 노드별 폴더 `web/<노드>/`에 `core_*.js`(기본 상태·계산), `api_*.js`, `ui_*.js`, `graph_builder_*.js`. 공용 코드는 `web/shared/` (아래 5절).
- `ltx25_studio_backend/director/`, `web/ltx25/director/`: 복사해 온 GPL-3.0 코드 (6절 주의).
- `itda_studio_backend/`: ITDA 노드 서버 코드. `web/vendor/`: 외부 라이브러리.
- 루트 데이터 파일: `config_<노드>.json`, `config_translate.json`, `favorites_*.json`, `templates_prompt_*.json`, `studio_llm*.json`, `prompt_sets/`, `music_*_sets/` — **런타임/사용자 데이터**(6절).
- `SPEC_*.md`, 최신 `SPEC_RELAY_V*.md`: 명세·전달 문서. `docs/`: README용 이미지, `docs/handoff/`: 지난 인수인계·전달 문서(`HANDOFF_REGISTRY.md`, `ORDER_CANVERS_V1_47_0.md`, `SPEC_RELAY_V1_47_0.md`, `SPEC_RELAY_V1_48_0.md`), `workflows/`: 샘플 워크플로.
- `.claude/skills/`: 프롬프트 작성 가이드 4종(`hermes-job-json`, `ltx25prompt`, `minimax-h3-prompt`, `studio-image-prompt`). `SKILL.md`와 `references/`는 일반 마크다운이라 다른 모델도 읽어 쓸 수 있음.

## 4. 실행·설치·확인 명령 (실제 확인된 것)
- ComfyUI 실행: `C:\AI\ComfyUI-Easy-Install\ComfyUI.bat` (바탕화면 `ComfyUI.lnk`가 가리킴, 포트 8188).
- 의존 팩 설치: `install_requirements.bat` / `.sh`, 팩 일괄 갱신: `update_all_nodes.bat`, 수동 설치 참조: `requirements.txt`.
- **자동 테스트는 없음** (tests 폴더 없음). 확인 방법:
  - JS 문법: `node --check <파일.js>` (ES 모듈이라 임시로 `.mjs`로 복사해서 검사).
  - Python 문법: `python -c "import ast;ast.parse(open('nodes.py',encoding='utf-8').read())"`.
  - 동작: ComfyUI 프런트엔드(브라우저)에서 실제 노드를 만들어 확인. `web/` 변경은 새로고침, `nodes.py` 변경은 서버 재시작 필요.
- ComfyUI 재시작(기본): `POST /api/manager/reboot` (브라우저 fetch는 "Failed to fetch"가 정상 신호). 재시작 전 `GET /queue`가 비어 있는지 확인(렌더 중 금지).
- 서버가 죽었다고 의심되면(8188 무응답): 8188 프로세스를 종료하고 `ComfyUI.bat`으로 다시 실행. (옛 "로컬 LLM 5분 넘으면 멈춤" 규칙은 폐기 — 시간이 아니라 왼쪽 아래 LLM 실시간 줄의 토큰 수 증가로 판단.)

## 5. 코딩 규칙 (이 저장소에서 지켜 온 것)
- 작게, 필요한 곳만 고친다. 기존 노드 이름·상태 키·워크플로 호환을 유지한다.
- **한/영 이중 언어 필드**: 영어가 모델에 가는 마스터 `obj[key]`, 한국어 보기 `obj[key+"Ko"]`, 마지막 수정 표시 `…Newest`("en"|"ko"|""), 보기 `…View`. 코드는 `web/shared/bilingual.js`(로직), `bilingual_ui.js`(EN/한 버튼), `bilingual_image.js`(이미지 노드). Generate 직전 `ensureEnglish`로 한국어만 고친 칸을 영어로 번역한다. 번역 모델 설정은 서버에 하나(`config_translate.json`, `shared/translate_config.js`)이고 모든 노드가 공유한다.
- **노드별 "한글 번역 사용"**(`shared/ko_setting.js`, `localStorage tj_use_ko_<노드>`, 루트 `data-tj-node`): 끄면 *자동* 번역만 꺼지고 EN/한 버튼은 남는다.
- 공용 UI는 `web/shared/` (`llm_panel.js`, `settings_tabs.js`, `translation_settings.js`, `or_model_guard.js`, `gallery_layout.js`). 이미지 노드 설정은 Model / LLM / Translation 탭.
- **숨은 기본 모델 금지**: OpenRouter 모델이 비어 있으면 비워 둔 채 "모델을 선택하세요" 안내 팝업을 띄우고 요청을 보내지 않는다. 사용자가 고르지 않은 값을 코드가 임의로 넣지 않는다.
- 노드 상태는 노드별 `localStorage`(예: `minimax_h3_one_state_v1`, `ltx25_one_state_v1`)에 저장하고, 새 상태 키는 각 `core_*.js`의 `defaultState`에 허용 목록으로 추가해야 보존된다.
- 파일 줄바꿈은 파일마다 다름(`one_node_ltx25.js` 등은 CRLF). 수정 전에 확인하고, 한국어 윈도우에서 PowerShell로 소스를 읽고 다시 쓰지 말 것(cp949로 글자가 깨짐). 배치 파일(`.bat`)은 ASCII 영어만.
- 버전·변경 이력: `pyproject.toml`의 `version`과 `CHANGELOG.md`를 같이 올린다. 릴리즈 전 변경은 `## Unreleased`에 쓰고, 릴리즈 때 `## vX.Y.Z`로 바꾼다. 항목은 영어, `- **굵은 제목.** 설명` 형식, 서버 재시작이 필요하면 그렇게 적는다.
- 커밋 메시지: 짧은 영어 명령형(`Add…`, `Fix…`, `Make…`, `Remove…`, `Keep…`), 릴리즈는 `release: vX.Y.Z - 요약`. 직접 만든 파일만 `git add <파일>`로 올리고 `git add -A`는 쓰지 않는다.
- 릴리즈 절차: `pyproject.toml` 버전 올림 → 커밋 → 주석 태그 `vX.Y.Z` → 푸시(태그 포함) → `gh release create vX.Y.Z --notes-file …`(제목 `vX.Y.Z — 요약`). `pyproject.toml`이 바뀌면 `.github/workflows/publish.yml`이 Comfy Registry 퍼블리시를 시도한다.

## 6. 절대 하지 말 것
- 런타임/사용자 데이터를 커밋하지 말 것: `config_*.json`, `favorites_*.json`, `templates_prompt_*.json`, `studio_llm*.json`, `prompt_sets/`, `*.bak-*`, `onetake_llm_test/`, `skydive_test/`, `test_brief_*.txt`, `node.zip`(무시 대상). 사용자가 직접 정한 설정값은 되돌리거나 덮어쓰지 말 것(`config_translate.json` 포함, 시험으로 바꿨으면 원복).
- 라이선스: 패키지 전체는 GPL-3.0(`LICENSE`), 이전 MIT 코드는 `LICENSE-MIT`. `ltx25_studio_backend/director/`, `web/ltx25/director/`는 GPL-3.0 전용 복사 코드 — **웹 프로젝트 등 비 GPL 프로젝트로 옮기거나 열어 복사하지 말 것**(`SPEC_LTX25_ONE_STUDIO_WEB.md`의 W1 규칙).
- 다른 저장소(ComfyUI-TJ_NODE, 웹, Canvers) 파일을 직접 고치지 말 것. 필요한 변경은 정확한 명세(파일, 함수, 문구, 순서)를 써서 그 저장소 담당에게 요청한다.
- 렌더 중(`/queue`가 비어 있지 않음)에는 ComfyUI를 재시작하지 말 것. 로컬 백엔드 시험을 OpenRouter로 대체하지 말 것.
- 상위 폴더 `C:\AI\ComfyUI-Easy-Install\ComfyUI\AGENTS.md`는 ComfyUI 코어용 규칙이다. 이 팩에 그대로 적용되는지는 확인 필요(이 팩은 OpenRouter 등 외부 호출을 포함함).

## 7. 다른 저장소와의 연동 지점
- **웹 트윈과는 항상 한 세트**: 이 저장소의 UI/동작을 바꾸면 웹(`C:\AI\AI_One_Studio`)과 Canvers에 같은 변경이 필요한지 확인하고 전달한다. 서버 라우트(`nodes.py`)는 같은 ComfyUI 서버라 포팅이 필요 없고 재시작만 필요하다.
- 전달 방식: `SPEC_RELAY_V<버전>.md`를 만들어 코드 위치와 문구를 그대로 적는다(`SPEC_RELAY_V1_49_2.md`가 최신 예). 웹 쪽 이식 현황은 `C:\AI\AI_One_Studio\PORT_LEDGER.md`(웹 세션이 행 추가).
- 검증 안 된 변경, 다른 세션이 "완료"라고만 한 변경은 웹에 넘기기 전에 사용자에게 확인한다. 코어(`ComfyUI-TJ_NODE`)에서 고쳐야 하는 문제는 그 저장소 담당에게 명세로 요청(예: One-Take 이음새 `TJ_H3_LatentContinuation` 미해결).
- `[Claude 전용]` 이 PC에서는 Claude 세션끼리 `SendMessage`로 지시한다: `ComfyUI-TJ_NODE-10월`, `AI One Studio 웹사이트-10월`, `AI One Studio Canvers`. 사용자가 승인한 커밋/푸시/릴리즈/버전업을 전달할 때만 메시지에 "사용자가 승인했습니다."를 넣는다(지어내지 말 것).

## 8. 현재 진행 상황 (2026-11-03 기준, 상세는 `CHANGELOG.md`, `MORNING_CHECKLIST_2026-10-27.md`)
- **매뉴얼 (`manual/`, 2026-11-09, 미릴리즈·커밋됨)**: `manual/index.html`을 브라우저로 열면 한/영 전환·검색이 되는 사용 설명서(15페이지: 시작하기·공통 기능·이미지 8·H3·LTX·Music·ITDA, 노드 실제 스크린샷 포함). 구조: `manifest.js`(목차 순서), `manual.js`(뷰어), `content/<id>.js`(페이지별 한/영 내용, 생성물), `img/`(스크린샷). 내용은 코드·README 표에서 확인한 사실만 썼고, 한국어 번역(Qwen 2.1·Anima·Moss·MusicMaker 일부)은 직접 번역한 것이라 검토 필요. 스크린샷은 헤드리스 Chrome(CDP)으로 ComfyUI의 실제 노드를 찍은 것이며 TJ 플로팅 버튼은 촬영 때만 숨겼음. 일부 화면에 이 PC의 개인 데이터(곡 제목, H3 갤러리 이미지, 모델 파일명)가 보임 — 공개 배포 전 확인. 알려진 문제: LTX 노드 안 `?` 도움말이 H3 설명을 복사한 것이라 LTX와 안 맞음(노드 코드는 아직 안 고침). 소스 생성 스크립트는 저장소에 없음(content/*.js를 직접 고치거나 새 스크립트로 재생성).
- **v1.60.1 (2026-12-01 릴리즈)**: H3·LTX 2.5 미리보기 크기 조절 손잡이가 드래그 중 포인터 캡처를 잃으면(진행 배너 재렌더 등) 놓아도 계속 잡히던 문제 수정 — lostpointercapture, buttons===0, window pointerup/pointermove(capture) 보조, ended 플래그. 웹 v0.24.2(PORT_LEDGER 행 112)와 같은 수정, 웹 세션이 사용자 승인을 전달해 릴리즈. 문법 검사만, 화면 확인 안 함. 새로고침만 필요.
- **v1.60.0 (2026-11-28 릴리즈): Vertex Image 개선** — 참조 이미지를 H3처럼 왼쪽 메뉴 슬롯으로(최대 14장, "Add from gallery"는 picker의 Vertex 탭, 상태 키 `refImages`), 프록시 연결 상태 줄(Generate 위, 미연결 시 설치 링크), 모델 표시 이름 Nano Banana(`MODEL_NAMES`), 프롬프트 기록 칸(프롬프트 위), Send to(↪ Continue from this)는 미리보기 왼쪽 아래, ↻ New variation은 프롬프트 헤더, strip에서 고른 이미지가 노드 출력, 채팅 Delete/Rename을 노드 안 `dialog()`로(내장 브라우저 confirm/prompt 무반응), 참조 안내 ? 툴팁, Celebrities Deny/Allow 드롭다운, 공용 picker에 Vertex Image 탭(`/tj_vertex/copy_to_input`). 서버 재시작 필요. 유료 생성(참조 이미지 전송·New variation)은 시험 안 함.
- **v1.59.0 (2026-11-26 릴리즈): 새 노드 Vertex Image ONE STUDIO (TJ)** (`VertexImageOneTJNode`). Vertex AI Studio 앱(github.com/designloves2/Vertex-AI-Studio, C#)을 원스튜디오 노드로 이식. 로컬 Vertex OpenAI Proxy(3000)로 채팅식 이미지 생성·수정. 서버 `vertex_studio_backend.py`(라우트 `/tj_vertex/*`, `__init__.py`에서 매핑 합침, 갤러리 라우트는 nodes.py 헬퍼 재사용), 프론트 `web/vertex/`(core/api/settings/gallery/one_node). **사용자 지시: 우리 노드 디자인·기능 그대로 유지, H3를 기준으로**(H3식 모드 바 IMAGE + 나중 VIDEO/MUSIC 자리, 아코디언 왼쪽 메뉴, Node Skin 키 `vertex`, ⚙ 탭 Model/LLM/Translation/Node Skin, 갤러리는 H3 이미지 갤러리에서 생성(`ui_gallery_vertex.js`, 후처리 바만 제외), 프롬프트 프리셋 풀 `vertex`). 앞으로 음악·영상 생성도 추가 예정. LLM/번역: 기존 백엔드 목록에 "Vertex" 항목을 넣되 Vertex 노드에서만 보임(사용자 지시: 따로 블록 만들지 말 것, 다른 노드 목록에는 안 나오게, Connect Custom 설정은 Ollama/LM Studio용으로 그대로). 선택은 `config_vertex.json`(llmVertex/llmVisionVertex/trVertex + 모델), 공용 코드는 선택 인자 `ctx.extraBackend`(llm_panel·translation_settings·settings_tabs)와 `route`(attachLLMPanel·bilingual_image·bilingual_ui)만 추가 — 안 넘기는 노드는 동작 동일. Node Skin 서버 키 목록 `THEME_NODE_KEYS`에도 `vertex` 추가. 웹/Canvers 이식 안 함(사용자: 전용 앱 개발 중). 이미지 원본 바이트 그대로 저장(PNG 메타 삽입 금지 — 프록시 thought signature가 base64 sha1 기준), 메타는 sidecar json. 실제 시험: 생성·후속 수정(한국어 자동 번역)·큐 실행 출력·갤러리(카드/←→Esc/Reuse)·설정 탭·Node Skin 적용·Vertex로 Enhance/Refine/Write/번역·같은 요청 재사용(무료) 통과, 시험 데이터 삭제·설정 원복(`config_vertex.json` 모델 빈 값). **사용자: Vertex는 유료 — 시험 호출 최소화, 비용 낭비 없게**(같은 요청 캐시 `assets/request_cache.json`, ↻ New variation만 새 호출, Generate당 이미지 호출 1회). 못 본 것: Compact/자동 압축, 첨부 이미지 전송, Grounding, JPEG 출력, Stop, ↻ New variation. 프록시가 usage를 0으로 줘서 토큰 표시는 안 나옴. 서버 재시작 필요.
- **v1.58.0 (2026-11-26 릴리즈)**: ① **Moss Image**: 모드 순서 T2I·R2I(bboxes)·I2I·EDIT·INPAINT, I2I 왼쪽 메뉴 맨 위 Basic/Depth 탭(Depth = MoGe 3 → MOSSImageControl + color/depth control LoRA, 공식 제어 프리셋), 새 EDIT 모드(TextEncodeMOSSImageEdit + edit LoRA, 참조 최대 3장, 30/4/euler/normal), Send to 전 모드 연결(`applySentImage`: 작업 크기 갱신, Inpaint 마스크 삭제), 갤러리 → Edit, EDIT용 Enhance 시스템 프롬프트. 명세 `SPEC_RELAY_MOSS_I2I_DEPTH_EDIT.md`(웹 이식 완료·미커밋, Canvers 응답 없음). 그래프 구조 검증 + I2I Depth/EDIT 실제 렌더 성공(512px 단축 설정). ② **Turbo LoRA 스위치**(이미지 노드 8종): 설정 Model 탭에서 Turbo LoRA+강도 지정, Seed 위 "Turbo Mode" 캡슐 토글, 켜진 동안 빌드 시에만 LoRA 목록 맨 앞에 삽입(`web/shared/turbo_lora.js`, `applyTurboTemp`/`chainRestore`; 상태 키 `turboLora/turboStrength/turboMode`), LoRA 없으면 비활성. Anima는 기존 8스텝/CFG1 동작 유지. 웹에 전달·이식 완료(미커밋). ③ 이미지 picker(+Reference Library 가져오기)에 **H3 Frames** 탭, H3 Image 탭은 `/minimax_h3_one/images`(frames 제외). ④ **비교 화면 버그**: 다음 생성의 실시간 프레임이 이전 비교 화면 옆에 붙어 밀리던 것을 이미지 노드 8종 모두 수정(`data-tj-compare`로 지움). 웹은 구조가 달라 해당 없음. 실제 눌러 본 것: 토글 표시·비활성, 터보 그래프 체인, 비교 화면 제거(Moss/Klein/SDXL); 못 본 것: 터보 켠 실제 렌더, Settings 화면, Send to 클릭, H3 Frames 탭 화면, Canvers 이식. `nodes.py` 변경 없음(재시작 불필요).
- **v1.57.1 (2026-11-25 릴리즈)**: **`Node_Update.bat`**(저장소 맨 위, ASCII·CRLF, `.gitattributes`가 `*.bat`을 crlf로 보관) — ComfyUI-Manager 업데이트가 막힐 때 더블클릭으로 이 팩과 옆의 `ComfyUI-TJ_NODE`를 `git pull --ff-only`로 업데이트. 바뀐 커밋 10개 표시, 끝에 `install_requirements.bat` 실행 여부 질문(기본 N: 이 저장소 설치기는 의존 팩 약 31개를 받는 무거운 것). 일반 pull이 막히면(추적되는 `config_*.json` 등이 수정돼 있고 업스트림이 같은 파일을 바꾼 경우) 설정 파일(`config_*.json`, `favorites_*.json`, `templates_prompt_*.json`, `studio_llm*.json`, `sensitive_media.json`)을 `custom_nodes\_node_update_backup\`에 복사 → `git stash` → pull → 설정 복원. **코어(`ComfyUI-TJ_NODE`)의 `Node_Update.bat`처럼 `git reset --hard`를 쓰지 않음**: 이 저장소는 사용자 설정 파일이 git에 추적되어 있어 덮어써질 수 있기 때문. 임시 git 저장소 시험 통과(공백·괄호 경로 포함), 인터넷 끊김/git 없음은 시험 못 함. README에 안내 추가. 업데이트가 이미 막힌 사용자는 이 파일을 한 번은 직접 받아야 함.
- **v1.57.0 (2026-11-25 릴리즈)**: **모델 파일 없는 PC에서도 LLM 동작** (TJ_NODE 세션이 준 명세 중 이 저장소 몫). ① 저장된 백엔드가 없을 때 기본값 = **Connect Custom**(`llm_panel.js`의 `DEFAULT_BACKEND = "custom"`, 서버 `_default_llm_backend()` = `"custom"`, 음악 LLM 기본도 동일). 저장된 설정은 절대 안 건드림. 모델 유무로 OpenRouter 등으로 **자동 전환하는 기능은 두지 않음**(사용자 지시) ② 로컬 백엔드(GGUF/ComfyUI Native)인데 실제 모델이 없으면 Enhance·Image-to-Prompt·음악 LLM이 안내문("No .gguf model found in models/text_encoders. … switch the backend to Open Router / Connect Custom")을 돌려주고 `NO_GGUF_FILES_IN_MODELS_TEXT_ENCODERS`/`NO_TEXT_ENCODER_FILES_FOUND` 자리표시자는 LLM 실시간 줄에 모델 이름으로 안 나옴(`_llm_no_model_error`, `_llm_model_name`) ③ `/tj_studio_one/llm/models`가 `gguf_available`/`text_encoder_available` 반환(정보용) ④ LLM 설정에 "모델 파일 없으면 OpenRouter/Connect Custom" 안내 한 줄. `nodes.py` 변경이라 재시작 필요. 웹/Canvers는 명세상 각자 담당이라 이 세션에서 전달 안 함. 남은 `"local"` 기본값(미변경): `web/music/core_music.js`, `web/minimax/api_minimax.js`·`web/ltx25/api_ltx25.js`의 프롬프트 작성 호출, 번역 설정 기본 `native`.
- **v1.56.1 (2026-11-24 릴리즈, 아래 soundfile 항목 + 그 아래 LLM 줄 이동 포함)**: 
- **설치 스크립트 soundfile 추가(2026-11-24)**: 신규 PC에서 `ComfyUI-TJ_NODE`가 로딩 실패한 원인 — `ComfyUI-TJ_NODE/nodes/reflib/nodes.py:14`가 `import soundfile`을 가드 없이 최상단에서 하는데 ComfyUI 본체와 TJ_NODE `requirements.txt` 어디에도 없음. 이 저장소 `install_requirements.bat/.sh`가 pip 업그레이드 직후 `soundfile`을 설치하도록 추가(`requirements.txt`에도). TJ_NODE 저장소 자체 수정(requirements.txt에 soundfile 추가 + import를 try로 감싸기)은 그 담당 세션(`ComfyUI-TJ_NODE-10월`)에 요청해야 함(이 저장소에서 직접 고치지 않음). TJ_NODE의 다른 최상단 서드파티 import는 ComfyUI 본체 의존(torch, numpy, PIL, av, aiohttp, safetensors)뿐이라 soundfile만 문제.
- **v1.56.0 이후 미릴리즈(2026-11-22, 커밋·푸시됨)**: LLM 실시간 줄(`web/shared/llm_live.js`)을 왼쪽 아래 → 아래 가운데로 이동(ComfyUI-TJ_NODE-10월 세션이 사용자 요청으로 수정, 이 세션이 커밋). 웹은 v0.22.3에서 이미 같은 위치. 새로고침만 필요. (그래서 위 8절 아래쪽의 "왼쪽 아래 LLM 실시간 줄" 표현은 이제 "아래 가운데".)
- **v1.56.0 (2026-11-22 릴리즈)**: (아래 항목에서 llm_live.js는 이 릴리즈에 포함되지 않았고 위 항목에서 따로 커밋됨) **갤러리 도구 🧹 Tools** — 이미지 노드 8종·H3 이미지/영상·LTX·Music 갤러리 모두. Cleanup(고아 메타·썸네일, temp, 썸네일 재생성, 빈 폴더, 죽은 즐겨찾기), Merge folder(output 전체 폴더 트리 팝업에서 골라 현재 폴더에 병합, 겹치면 `<이름>_<원래 폴더명>`, 메타 경로 전부 갱신, 원본 폴더 제거), Trash(`user/tj_gallery_trash`, 복원/비우기). 로직 `gallery_tools.py`(ComfyUI 임포트 없음, 임시 폴더로 시험 가능), 라우트 `/tj_shared/gallery_tools/*`(nodes.py), UI `web/shared/gallery_tools.js`. `nodes.py` 변경이라 재시작 필요. 웹에만 `SPEC_RELAY_GALLERY_TOOLS.md`로 전달(Canvers 해당 없음, 사용자 결정). 임시 폴더로만 시험, 실제 갤러리에서 눌러 보지 않음. TJ_NODE 세션이 바꾼 `web/shared/llm_live.js`(LLM 줄 아래 가운데)는 사용자 지시가 없어 이 릴리즈에 포함하지 않고 작업 트리에 남김.
- **v1.55.0 (2026-11-18 릴리즈)**: T2I/R2I 이미지 LoRA 4개 모두 적용(`buildImageLoraChain(…, max=4)`, Character Sheet는 3 유지) + 아래 항목. H3 Image Generator KSampler 라이브 프리뷰(`buildOfficialImageGraph`에 `applyPreview`, `nodeId` 전달) / 갤러리 삭제를 세트 삭제로(`_delete_gallery_set`: 미디어+메타+이미지 썸네일+영상 `_thumbs/*.jpg`; 영상 썸네일이 남던 버그) / H3 이미지 갤러리에서 `frames/` 폴더(영상 마지막 프레임) 제외, 불러오기 때만 "Video frames" 탭(`/minimax_h3_one/images?scope=frames`). 웹에 전달함. `nodes.py` 변경이라 재시작 필요.
- **v1.54.0 (2026-11-15 릴리즈, v1.53.1 이후 변경 전체)**: ⓪ H3 영상(T2VA/FL2VA/REF2VA 공용 Sampling 패널)도 Sampler 66개·Scheduler 11개 전체 목록(`ksList`, `/object_info/KSampler`). 웹/Canvers에 전달할 v1.53.1 이후 변경 전체는 `SPEC_RELAY_AFTER_V1_53_1.md`에 정리(두 세션이 메시지를 보내오면 그 파일로 전달). ① **Split Sigma**가 Turbo step 4/6/8 어느 값에도 동작: Turbo step = LOW + HIGH(`hiresTotalSteps`/`hiresHighSteps`, 저장 키 `hiresHighSteps` 기본 1, 옛 `hiresSplitStep`은 8-LOW로 변환), Turbo steps 칸 잠금 해제, H3 Latent Upscaler·Tiled 둘 다(Tiled HIGH 툴팁 1 권장), Postprocess → Latent Upscale (Use H3)는 자체 `ppH3Steps`(8)/`ppH3HighSteps`(1) 칸. ② Postprocess → Latent Upscale (Use H3)가 영상 메타를 먼저 사용(`ppH3Plan`): H3 프롬프트가 있으면 기록된 방식(T2VA 텍스트만 / FL2VA 첫·끝 프레임 / REF2VA 저장된 레퍼런스 이미지)으로 LLM 없이 진행, 메타 유실·비H3 프롬프트·레퍼런스 이미지 소실이면 시작/끝 프레임 2장만 분석해 FL2VA 프롬프트로 수정·작성. 사용자가 직접 검증하기로 함(테스트 안 함). 웹·Canvers에는 아직 전달 안 함(사용자가 직접 지시). 또한 Git Bash가 fontconfig 캐시 `Exec format error`로 fork 실패하는 환경 문제가 있었음(PowerShell로 우회).
- **v1.53.1 (2026-11-13 릴리즈)**: Image Generator(T2I/R2I)의 Sampler·Scheduler 드롭다운이 ComfyUI KSampler의 전체 목록(`/object_info/KSampler`, 66개/11개)을 보여 줌(실패 시 짧은 내장 목록). 영상 Sampling은 그대로. 웹(`7cdd885` EmptyImage 검사 삭제)·Canvers(`99b8b57` ModelSamplingAuraFlow 검사 삭제)는 사용자가 직접 지시하기로 해서 이 릴리즈 범위에 포함하지 않음(두 저장소 이미지 카드의 Sampler/Scheduler 전체 목록은 아직 미이식).
- **직전 릴리즈 v1.53.0 (2026-11-13)**: Image Generator T2I/R2I에 Sampling 패널(Sampler·Scheduler·Steps·CFG·Use Shift, Shift 켜면 `MiniMaxH3SigmaShift`), T2I 전용 **H3 prompt weight**(기본 켜짐, 1024x1024 검정 `EmptyImage`를 `images.image_0`로), R2I 전용 **Warn if no reference image**(기본 켜짐, 참조 0장이면 팝업), 결과 이미지 휠 확대/드래그/더블클릭 맞춤 + ⛶ 전체화면, **➡ Send to R2I**. 명세 `SPEC_RELAY_H3_IMAGE_OPTIONS.md`로 웹·Canvers에 전달(사용자 승인, 각 세션이 오프라인일 수 있어 대기열). **매뉴얼은 GitHub Pages로 공개**(https://designloves2.github.io/ComfyUI-TJ_NODE_STUDIO_ONE/manual/ , 사용자 승인, 저장소 main 루트 공개; 스크린샷의 개인 데이터는 사용자가 "자랑하려고 보이게 한 것"이라 무시해도 된다고 함) 이고 README 맨 위에 매뉴얼 링크.
- **직전 릴리즈 v1.52.1 (2026-11-13)**: RelayVSR Seed 기본 42 고정 + 옵션 패널 입력칸(`relayvsrSeed`, 같은 입력·시드면 결과가 바이트까지 같음 확인; ReCaVSR은 원래 42 고정·수동 변경 가능), 기본 n_ctx 16000으로 통일(이미지 LLM 패널·서버 라우트·H3/LTX/번역 llama, 사용자가 저장한 값은 그대로), Image Generator 프롬프트 줄에서 Auto Enhance를 Refine 왼쪽으로, Auto Enhance 뒤 Generate 버튼 글자 복원. 웹(b1d5555까지 로컬 커밋)·Canvers(24d8f31)는 같은 영상(`MMH3-4_clip001_00183.mp4`, 512x768 124프레임)으로 ReCaVSR 2.25배(PSNR inf)·RelayVSR x2(기준선 43.35dB) 검증 통과, 같은 변경을 반영·푸시하도록 지시함(사용자 승인). R2I 시스템 프롬프트가 약 11,100토큰이라 로컬 GGUF는 n_ctx 12000 이상 필요.
- 직전 릴리즈 **v1.52.0** (2026-11-13): ① H3 Upscale에 **ReCaVSR / RelayVSR**(좌측 Upscale + Postprocess C. Upscale, 설정 UpScale Model 탭, 설치 배치에 ComfyUI-ReCaVSR) ② H3 **Image Generator의 T2I/R2I를 공식 MiniMax H3 Image 노드로 교체**(`buildOfficialImageGraph`; Character Sheet은 옛 `buildImageGenGraph` 그대로 — 절대 수정 금지; 단일 MP + 계산된 해상도 표시, Steps 6, Auto Enhance·Refine, 이미지 전용 MODEL/CLIP/VAE는 ⚙ H3 Model, T2I/R2I 시스템 프롬프트는 Model Format "MiniMax H3 Image (T2I)/(R2I)" = `h3_image_formats.json`, 모드 전환 시 자동 선택) ③ **네이티브 Generate Text 상세 옵션**(`web/shared/native_llm_opts.js`, 모든 LLM 설정, GGUF=기존 한 줄 / Comfy native=블록 / 그 외 숨김; 이미지 노드 Enhance는 TJ_NODE 경유라 max_length·temperature·seed만 적용 — top_k 등은 TJ_NODE 요청 필요). Preview 버튼 배경 `#e4d4fb`를 Node Skin 연동 목록에 추가. 웹(로컬 커밋 b83dd08, c4e7378, 06bb625)·Canvers(e46d4ddaa)에 `SPEC_RELAY_VSR_UPSCALERS.md`, `SPEC_RELAY_H3_IMAGE_OFFICIAL.md`로 전달해 이식 완료(각자 푸시·릴리즈는 그쪽 세션). 알려진 문제: `nodes.py` MusicMaker 서버 native 경로(약 6270행) `sampling_mode` 문자열 전달 미수정. 직전 **v1.51.1** (2026-11-09; Node Skin 보강: 보조 보라색이 하이라이트를 따라가고 어긋난 회색을 6단계로 통일, H3 스위치 보라색 통일, H3 Split Sigma의 LOW/HIGH 연동 입력칸). 직전 v1.51.0은 **Node Skin** 최초 릴리즈(노드별 ⚙ Settings 탭에서 제목·노드·하이라이트 색과 세부 역할을 저장하고, 이름 붙인 스킨을 전체 노드가 공유). 직전 v1.50.1은 전체 점검 수정 모음(설정 파일 원자적 쓰기, ffmpeg 호출 executor화, 리사이즈·원본저장 설정 유지, 따옴표 안 @토큰 번역, LTX25 가용성 목록 누락 9개, Split Sigma Final<Start 보정, FlashVSR 시드 0=무작위, `discard_input` 강화). 웹 v0.18.5 이후, Canvers는 서버 쪽 변경(LTX25 가용성 등)만 공유됨. Node Skin은 스튜디오 원 전용이라 웹/Canvers에 알리지 않음. `## Unreleased`는 비어 있음.
- 최종 시험 통과: H3 Tiled 업스케일 2.5MP(1216x2080)·3.0MP(1312x2272), 10초 9:16, 시작 0.5MP, 243프레임, 오류 없음. 시험으로 바꿨던 H3 상태(`pddFile`, Final MP)는 원복함(시작 MP 0.5는 사용자 지정값 그대로).
- 옛 Kimchy 팩(`ComfyUI-Kimchy-Minimax-H3-Suite`)은 `custom_nodes\.disabled\`로 옮겼고 ComfyUI를 재시작해 반영함(Kimchy 노드 없음, Tiled 노드 등록 확인).
- 렌더 기록의 `…-audio.mp4` 404는 버그 아님: VHS_VideoCombine이 `-audio`를 붙여 저장하고 페이지/서버가 렌더 후 `-audio`를 뗀 이름으로 바꿈. 웹도 같은 이름 변경, Canvers는 이름 변경 없이 `-audio` 파일을 그대로 써서 문제 없음(확인 완료).
- 미확인: 페이지 쪽 LLM 실시간 줄의 화면 표시(브라우저 창이 숨겨져 못 봄), OpenRouter/Custom의 추정치 표시.
- 전체 점검(2026-11-08): 문법·가져오기·서버 경로·GET 120개·그래프 구조(H3 144조합, 후처리 129, 이미지 8노드 전 모드, LTX25, Music)·12노드 렌더 점검 후 v1.50.1로 수정 완료. 남은 것: `sla_turbo_lora` 설정 파일명이 이 PC에 없음(데이터), 추적 중인 `config_*.json` 7개가 사용자 데이터로 수정된 채 `git status`에 보임(커밋 금지, `git add <파일>`만).
- 미해결/확인 필요: ① 네이티브 텍스트 인코더 + 로컬 GGUF를 섞어 쓸 때 서버가 멈춘 적이 있음(원인 추정만, 미수정, `nodes.py` 네이티브 경로가 큐와 별개로 모델을 로드함) ② H3 클립 높이 끌어서 맞추기 동기화는 브라우저 창이 숨겨진 상태라 확인 못 함 ③ 번역/H3/LTX의 OpenRouter 모델 없음 팝업 경로는 문법 확인만 ④ `config_minimax_h3.json`, `config_ltx25.json`의 `LLM\Gamma\…` 모델 경로 점검 ⑤ Canvers에 예전에 저장된 gemini 기본값이 남아 있을 수 있음.


- **Node Skin (v1.51.0, 2026-11-09 릴리즈)**: 노드별 ⚙ Settings의 "Node Skin" 탭. 노드 종류(12종)마다 제목·노드·하이라이트 색 + 세부 역할(실제 노드 프레임/제목 글자/점, 글자색 7종, 패널·입력칸·테두리, 상태색)을 저장하고, 이름 붙인 스킨은 전체 노드가 공유(`config_theme.json`, `/tj_studio_one/theme`). 구조: `web/studio_theme.js`(확장: 노드 색 칠하기, 서버 동기화), `web/shared/studio_theme.js`(순수 로직: 색 계산·저장·속성별 치환 엔진), `web/shared/ui_theme_dialog.js`(편집기·색 팝업). 기존 노드 코드는 건드리지 않고 화면의 기본색(`#7612DA`와 회색/흰색 글자색)을 노드 영역(`data-tj-theme=<종류>`) 단위로 바꿔 입힘. 기본 테마에서는 관찰기 없음·치환 없음. **이 기능은 스튜디오 원 노드 전용이라 웹/Canvers 세션에 알리지 않음(사용자 지시 2026-11-08) — 전달 명세 만들지 말 것.** 서버 저장 경로는 재시작 필요, 나머지는 새로고침.

## 9. 작업 시작·종료 규칙
- **시작할 때**: 코드를 바꾸기 전에 이 `CLAUDE.md` → `CHANGELOG.md` 맨 위 → 최신 `SPEC_RELAY_V*.md` → `git log -20`을 먼저 읽는다.
- **버그를 고치자고 하면**: "내가 한 게 아니다"라고 하지 않는다. 이 저장소의 지난 작업은 이전 세션(같은 사용자의 다른 모델/세션)이 한 것이다. `git log`/`git blame`으로 찾아서 그대로 이어서 고친다(사용자 지시 2026-10-28).
- **끝낼 때**: 인수인계를 쓰고 끝낸다 — 아래 0~4번.
0. **사용자가 커밋/푸시/릴리즈/버전업을 지시할 때마다 이 `CLAUDE.md`를 항상 갱신해서 같은 커밋에 넣는다**(사용량 한도로 작업이 끊겨도 다른 모델이 이어받게 하기 위함, 사용자 지시 2026-10-28).
1. `CHANGELOG.md`를 갱신한다(릴리즈 전이면 `## Unreleased`). 서버 재시작이 필요한지 적는다.
2. 웹/Canvers에 영향이 있으면 `SPEC_RELAY_V*.md`(또는 기존 명세)를 갱신하고 담당에게 전달한다.
3. 직접 고친 파일만 커밋하고 푸시한다. 릴리즈를 요청받으면 5절 절차대로 한다.
4. 이 파일의 8절(현재 진행 상황)을 최신으로 고친다.

## 10. 알려진 낡은/주의 문서
- `docs/handoff/HANDOFF_REGISTRY.md`(2026-07-14): 버전 1.5.0, `config_krea2.json` 미커밋 등 당시 상태 — 현재와 다름. 레지스트리 등록 방식 참고용.
- `SPEC_MINIMAX_H3_NEXT_ROUND.md`("한도 리셋 후 이 문서 하나로 시작"): 과거 라운드 계획서, 현재 상태와 맞는지 확인 필요. `docs/handoff/ORDER_CANVERS_V1_47_0.md`, `MORNING_CHECKLIST_2026-10-27.md`는 특정 시점 기록.
- `README.md`의 노드 개수·이미지 노드 수 표기(예: "7종", "11 nodes")는 현재 이미지 노드 8종·노드 12종과 다를 수 있음(확인 필요).
