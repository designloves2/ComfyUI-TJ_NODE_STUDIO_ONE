# 전달 명세: STUDIO_ONE v1.68.0 (웹 / Canvers)

v1.67.0 이후 화면 변경. 서버 변경 없음. 코드를 그대로 이식한다(새 디자인·문구 만들지 말 것).

## 1. 카메라 패널 (`web/shared/camera_scene.js`, `camera_control.js` 전체를 다시 가져가면 됨)
- 하늘색 호(V) = **앵글**(low / eye / high, `ANGLE_V = {low:-30, eye:0, high:45}`). 현재 높이가 허용하지 않는 앵글에는 멈추지 않는다.
- 새 **주황색 수직 바**(`COL_Y #ff8c1a`), 캔버스 **왼쪽 가장자리 고정**(x=14) = 카메라 **높이**(`HEIGHT_V`).
- 드롭다운 순서 H(방향), V(앵글), Y(높이), Z(거리). 따로 있던 "앵글" 줄은 삭제.
- 카메라 문장 칸: 높이 84px 고정, 안에서 스크롤, 얇은 핑크 스크롤바(`scrollbar-color:rgba(233,30,140,0.55) transparent`), 휠이 바깥(그래프/페이지)으로 전달되지 않음.
- 패널 전체가 헤더 `▾/▸ 카메라 컨트롤`로 접히는 아코디언. 접어도 카메라는 켜진 상태. 접힘 상태는 `localStorage tj_camera_open`("0" = 접힘), 모든 노드 공통.
- H 라벨: 왼쪽 앞 3/4 / 왼쪽 옆모습 / 왼쪽 뒤 3/4 / 오른쪽 뒤 3/4 / 오른쪽 옆모습 / 오른쪽 앞 3/4 (EN: left front 3/4, left side, left rear 3/4, right rear 3/4, right side, right front 3/4).
- 영어 카메라 문장의 left/right 명시는 ComfyUI-TJ_NODE 서버가 만들므로 이식할 것 없음.

## 2. 메인 프롬프트 버튼 (`web/shared/prompt_header.js`, `llm_panel.js`의 `enhanceMain`)
대상: 이미지 도구 전부(Krea2, Z-Image, Klein, SDXL, Anima, Moss, Qwen 2.1, Qwen 2511, Vertex).
- 순서: Auto Enhance · **✨ Prompt Enhance** · 🔧 Refine · 🔍 Prompt Edit · **⌨️ Save Prompt** · 📋 Prompt Preset.
- ✨ Prompt Enhance: 편집 창 없이 메인 입력칸에 보이는 글(한/영)을 향상해 같은 칸에 넣는다. 진행 표시 "Prompt: Enhance…", 빈 칸이면 "Nothing to enhance yet — write a prompt first.". Prompt Edit의 Enhance와 같은 호출(카메라 문장 포함).
- ⌨️ Save Prompt: 이름 입력 팝업(제목 "⌨️ Save Prompt", 칸 "Preset name", 저장할 프롬프트 미리보기, Cancel / Save). 영어 프롬프트를 저장(한글만 있으면 먼저 번역). 그 도구의 프리셋 풀(`/shared/prompt_templates?pool=<krea2|zimage|klein|sdxl|anima|moss|qwen21|qwen2511|vertex>`)에 `{name, prompt}` 추가. 같은 이름이면 "A preset with this name exists. Press again to replace it." 후 버튼 "Replace". 목록을 못 읽으면 저장하지 않는다. 성공 "Saved to Prompt Preset.".
- Canvers는 카드 구조에 맞춰 프롬프트 카드(또는 해당 위치)에 같은 두 기능을 넣는다.

## 3. 확인 상태
노드에서 확인: 두 버튼(LLM·저장 요청 가로챔, 9종), 높이 바·앵글 드래그, 문장 칸 고정·스크롤, 아코디언, 8방향 문장(실제 서버).
미확인: 실제 LLM, 실제 렌더에서의 방향.
