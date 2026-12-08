# v1.76.0 전달 — RunningHub: 에셋 참조, 로컬 전용 기능, 연두색 점

대상: 웹(AI-ONE-STUDIO), Canvers. 기준 코드: 이 저장소 v1.76.0.

## 1. 에셋 라이브러리 참조를 RunningHub에서 사용 (`runninghub_backend.py` `expand_assets`)
RunningHub에는 `TJ_H3Reference`가 없다. 전송 직전에 파일 + 기본 노드로 바꾼다.
- TJ_NODE의 로더를 그대로 쓴다: `NODE_CLASS_MAPPINGS["TJ_H3Reference"]` 의 모듈에서 `resolve(...)`(프롬프트 `@토큰` → `<Picture N>` 등, 치명 오류는 `ALWAYS_FATAL`), `_load_references(entries, length)`, `_audio_bytes`.
- 이미지 → PNG + `LoadImage` → `ref_images.ref_image_{0..}`
- 영상 → 24fps mp4(crf 12, 짝수 크기) + `VHS_LoadVideo`(force_rate 24) → `ref_videos.ref_video_{n}`, 영상 소리 → FLAC + `LoadAudio` → `ref_video_audios.ref_video_audio_{n}`
- 음성 → FLAC + `LoadAudio` → `ref_audios.ref_audio_{n}`
- 노드는 `MiniMaxH3ReferenceToVideo`(clip, vae, audio_vae, width, height, length, ref_image_size, prompt=resolved_prompt).
- 실제 생성 확인: 이미지 + 음성 + 영상(소리 포함), 544x928 76프레임, 30.77P.

- 자체 서버로 전송하는 앱: `POST /tj_studio_one/runninghub/expand {graph}` → `{ok, graph}`. `LoadImage`/`LoadAudio`/`VHS_LoadVideo`의 `rh_asset_*` 파일을 `/view?type=input`으로 읽어 올린다. 전송·과금 없음.

## 2. 로컬 전용 기능 (병행 환경)
**사용자 결정:** 백엔드는 생성 버튼 위 토글 하나(로컬 ⇄ RunningHub). 병행 모드를 따로 만들지 않는다. 설정값(API Key, Workflow ID, 인스턴스)은 모든 화면이 공통으로 쓴다.
- RunningHub 선택 중에도, 로컬 ComfyUI에 설치돼 있으면 선택 가능 + 표시, 그 작업 전체를 로컬에서 실행. 로컬에 없으면(또는 로컬 ComfyUI가 없으면) 비활성.
- 로컬 전용 노드: `TJ_H3_*`(Audio Lock, One-Take), `TJLatentUpscaleTiledMP`, `TJ_SkinRetouch`, `ReCaVSR*`, `MiniMaxH3RefMod*`, 변환 대상이 아닌 다른 `TJ_*`, `LTXDirector*`, `LTXChunk*`. 그 밖에 Film Grain(`GLSLShader`), Acc 8Step LoRA, Resize의 Ratio 방식.
- 판단은 전송 변환과 같은 규칙으로 한다: `POST /tj_studio_one/runninghub/check {graph}` → `{local: ""|이유}`. 이유가 있으면 로컬 큐로 보낸다.
- RunningHub에서 되므로 막으면 안 되는 것: Deblur(전송 때 변환), Krea2 Enhance(전송 때 변환), 에셋 참조.

## 3. 표시 모양 (사용자가 정한 것 — 그대로)
- **글자는 원래 색, 납작한 연두색 점만** `#9be15d`. 글자 "로컬", 이모지, 글자 전체 색칠은 모두 거절됨.
- 툴팁 문구: `Local Backend`
- 접힌 섹션(RefMod, Audio lock): 헤더 오른쪽 끝 8px 원.
- 드롭다운 항목(ReCaVSR, One-Take): 이름 뒤 원(0.6em, 간격 8px). 원노드는 기본 `<select>`에 색을 못 넣어 목록을 직접 그림(`web/shared/install_detect.js` `openDotList`).
- 로컬 모드에서는 점이 없다.
