# 전달 명세: STUDIO_ONE v1.69.0 (웹 / Canvers)

v1.68.1 이후 변경. 서버 변경 없음. 코드를 그대로 이식한다(새 디자인·문구 만들지 말 것).
요구: ComfyUI-TJ_NODE v2.36.0 이상(수치 옵션). 낮은 버전은 `values`를 무시한다.

## 1. 카메라 공용 (`web/shared/camera_control.js`, `camera_scene.js`)
- 새 체크 상자 "문장에 수치 넣기" / "Numbers in sentence" (초점·피사체 드롭다운 아래, 기본 꺼짐).
  상태는 `camera.values` — 켰을 때만 키가 있다(`normalizeState`). preview 요청 body에 `values: true|false`.
  ↺ 초기화는 이 선택을 유지한다. 숫자는 코어가 만든다(직접 조립 금지).
- 회전 표시: H 값 라벨은 `turnText()` — `0°`, `45° CCW`, `135° CW`, `180°`.
  피사체 목록: 정면 / 45° CW / 90° CW / 135° CW / 뒤돌아섬 / 135° CCW / 90° CCW / 45° CCW
  (EN: facing front … turned away). 저장값(0~315)은 그대로. H 드롭다운 이름은 그대로.

## 2. MiniMax H3 Image Generator (T2I / R2I만)
Character Sheet·영상 모드는 변경 없음. 코드: `one_node_minimax_h3.js`, `minimax/ui_image_prompt_edit_minimax.js`,
`minimax/core_minimax.js`.
- 상태 허용 목록: `cameraOn`(false), `camera`(null), `cameraApplied`({}).
- 카메라: 스위치는 SEED 위, 패널은 T2I/R2I 하위 모드 버튼 아래. `getKey` = `h3img_t2i` / `h3img_ref2i`.
  reference = R2I이면서 참조가 있을 때. 장면 보드에는 첫 참조 이미지(Asset Library면 첫 에셋).
- 전송: 새 `applyText(base)` — R2I 라이브러리면 `<Picture N>`으로 바꾼 프롬프트에 붙인다. 입력창·저장값은 안 바뀜.
  갤러리 메타에 `camera`, `cameraSentence`, `sentPrompt`.
- Prompt Edit의 Enhance: 서버가 H3 이미지 형식의 시스템 프롬프트를 통째로 바꾸므로 카메라 문장을 **사용자 입력**에 싣는다
  (R2I는 `User Editing Instruction` 안). Write는 지시문에, Refine은 `runRefine`의 `camera`. 결과에 `markResult`.
- 메인 프롬프트 줄: Auto Enhance · ✨ Prompt Enhance · 🔧 Refine · 🔍 Prompt Edit · ⌨️ Save Prompt · 📋 Templates.
  T2I/R2I에서만 보인다. Save Prompt의 풀은 `minimax_h3`.

## 3. 확인 상태
노드에서 확인(가짜 LLM, 렌더 요청 차단): T2I·R2I(파일 참조) 전송, Auto Enhance 중복 없음, 끄기, 저장, 영상 모드 숨김,
수치 on/off(실제 라우트), 8방향 CW/CCW 문장(실제 라우트).
미확인: Prompt Edit 창의 Write/Enhance/Refine, Asset Library 참조, 실제 LLM·렌더, 체크 상자·각도 표시의 화면 배치.

Canvers는 H3 이미지 생성에 해당하는 카드가 있을 때만 2절을 적용하고, 1절은 카메라 카드에 적용한다.
