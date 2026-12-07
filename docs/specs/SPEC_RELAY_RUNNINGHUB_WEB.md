# 웹앱 전달 명세: ComfyUI가 꺼져 있을 때 RunningHub를 백엔드로 쓰기

작성 2026-12-07 (node 저장소, v1.73.0). 2026-12-07 웹 세션에 전달.

## 목표 (사용자 요구)
웹앱은 ComfyUI 백엔드(로컬·원격)가 **꺼져 있거나 없을 때도** RunningHub API만으로 이미지·영상·음악을 생성할 수 있어야 한다. GPU·모델 파일이 없는 PC에서도.

주의: node 쪽 구현은 "ComfyUI는 켜져 있고 생성만 RunningHub"다. **그대로 옮기면 목표를 못 이룬다.** 웹은 ComfyUI에 의존하는 부분을 자체 서버로 대신해야 한다.

## 먼저 읽을 것
- `docs/specs/SPEC_RUNNINGHUB.md` — 원리, API, 그래프 변환 규칙, 모델 이름, 시험 결과.
- `workflows/runninghub/{image,music}/*_api.json`, `h3_ref_*_api.json` — 실행한 그래프.
- 참고 구현(파이썬/JS): `runninghub_backend.py`, `web/minimax/runninghub.js`, `web/shared/runninghub_image.js`.

## ComfyUI가 없으면 같이 없어지는 것
현재 `serve.mjs`는 요청을 ComfyUI로 넘기는 프록시다. 아래는 웹 서버(및 Vite 개발 프록시)에 있어야 한다.

| 필요 | 지금 어디 있나 | 해야 할 것 |
|---|---|---|
| API Key 보관, submit / poll / cancel | `runninghub_backend.py` | Node로 이식. 키는 서버 파일에만, 브라우저에는 "저장됨" 여부만. git 제외 |
| 그래프 변환 | `adapt_graph` | `SPEC_RUNNINGHUB.md` 5절 그대로 |
| 입력 파일 | ComfyUI input 폴더 | 브라우저에서 받은 파일을 웹 서버가 RunningHub upload API로 전달 |
| 결과 저장·갤러리·보기 | ComfyUI output + `/tj_studio_one/*` 등 | 웹 서버의 저장 폴더와 목록/보기/삭제 |
| 설정·즐겨찾기·프리셋 | ComfyUI 서버 라우트 | 웹 서버 저장 (범위는 사용자 확인) |
| 모델·LoRA 목록 | `/object_info` | 쓸 수 없다. RunningHub 파일 이름 기본 목록 + 직접 입력 |
| 노드 설치 여부 검사 | `/object_info` | RunningHub 모드에서는 건너뛴다 |
| LLM Enhance·번역 | `nodes.py` 라우트 | 웹 서버에서 OpenRouter / Connect Custom 호출 (로컬 LLM 없음) |
| 클립 스티치 | 서버 ffmpeg | 웹 서버의 ffmpeg |

## 동작 규칙 (node와 같게)
- Generate 근처에 백엔드 표시와 전환: `🖥 백엔드: 로컬 GPU ⇄` / `☁ 백엔드: RunningHub (포인트 차감) ⇄`. 기본은 꺼짐. ComfyUI가 꺼진 것을 감지해도 **자동으로 바꾸지 말고** 안내만 한다(포인트 차감).
- 진행 표시: "생성 중입니다 m:ss", "대기 중입니다", "자리 기다리는 중"(421).
- 파일이 RunningHub에 없으면 이름을 사용자에게 묻고 기억한다. 코드가 임의로 대체하지 않는다.
- H3 영상 여러 클립: 서로 안 이어지면 동시 제출, Last Frame이면 순차. 끝나면 프롬프트 순서대로 스티치.
- Stop은 해당 작업만 cancel.

## ComfyUI가 꺼져 있을 때의 오류 표시 (사용자 요구)
백엔드가 RunningHub일 때는 **로컬 ComfyUI가 꺼져서 생기는 오류를 보여 주지 않는다.**
- 연결 실패 배너/팝업, 웹소켓 재접속 안내, 모델·노드 목록 로드 실패, "노드 미설치" 경고, `/queue`·`/history`·`/system_stats` 폴링을 RunningHub 모드에서는 하지 않거나 조용히 건너뛴다.
- 상태 표시는 "☁ RunningHub 사용 중"처럼 지금 쓰는 백엔드만 보여 준다.
- RunningHub 자체의 오류(키 없음, 파일 없음, 포인트 부족, 작업 실패)는 그대로 보여 준다.
- 로컬 모드로 돌아가면 기존 오류 표시는 지금처럼 동작한다.
- ComfyUI에만 있는 기능(갤러리 도구, Asset Library 등)은 오류 대신 "로컬 서버가 필요합니다"로 비활성 표시.

## LLM (Enhance·Refine·Write·번역·Image-to-Prompt)
RunningHub는 LLM을 대신하지 않는다(이 구현 기준). 지금 LLM 라우트는 ComfyUI 서버(`nodes.py`)에 있으므로, ComfyUI가 없으면 **웹 서버가 직접 호출**해야 한다.
- 가능: **OpenRouter**, **Connect Custom**(OpenAI 호환 주소; Vertex 프록시, 다른 PC의 Ollama/LM Studio 등). 키는 서버에만.
- 불가: Local GGUF, ComfyUI Native — 목록에서 비활성 표시. 자동으로 다른 백엔드로 바꾸지 않는다. 모델이 비어 있으면 "모델을 선택하세요" 안내.
- 시스템 프롬프트·형식 파일(`h3_image_formats.json` 등)과 요청 조립은 `nodes.py`의 해당 라우트를 따라 옮긴다.
- LLM이 하나도 설정되지 않아도 직접 쓴 영어 프롬프트로 생성은 되어야 한다.
- RunningHub에서 ComfyUI 텍스트 생성 노드를 돌리는 방법, RunningHub의 LLM 서비스는 **확인하지 않았다.**

## RunningHub에서 안 되는 것
H3의 Asset Library 참조·RefMod·Audio Lock·One-Take·Deblur(`TJ_*`/RefMod 노드), Krea2의 Enhance 샘플러와 GGUF 로더, ACE의 `jkass_quality` 샘플러(`euler`로 성공).

## 검증 안 된 것
- ComfyUI를 끈 상태의 동작(node는 켠 상태에서만 시험).
- 이미지 6건의 그림 이상(`SPEC_RUNNINGHUB.md` 8절; 5건은 로컬에서도 같음).
- 빈 워크플로 ID도 되는지(H3 워크플로 2개로만 확인; 하나는 실행한 적 없는 것).

## 범위 밖
`ltx25_studio_backend/director/`, `web/ltx25/director/`는 GPL-3.0 복사 코드 — 보지도 옮기지도 말 것. LTX 2.5, ITDA, Vertex는 RunningHub 대상이 아니다.
