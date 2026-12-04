# 요청 명세: ComfyUI-TJ_NODE — 카메라 방향 문구에 좌/우 명시

대상: `nodes/utility/data/camera_phrases.json`의 `view`, 그리고 `nodes/utility/camera_panel.py`의 같은 내장 `view` 사전(21~29행 부근). 둘 다 바꾼다.

## 문제
45/315, 135/225가 "front/rear three-quarter view"로만 시작해 어느 쪽인지 모델이 자주 뒤집는다. 사용자: 왼쪽 45도로 돌려 생성해도 오른쪽 45도 그림이 나온다.

## 새 문구
좌/우는 **피사체 자신의 좌/우**(보이는 쪽)이고, 화면에서 향하는 방향도 함께 적는다. 기존 `facing toward screen-…` 방향과 같다.

| 값 | 문구 |
|---|---|
| 0 | `a front-facing view` |
| 45 | `a left front three-quarter view, facing toward screen-left` |
| 90 | `a left side profile view, facing toward screen-left` |
| 135 | `a left rear three-quarter view, facing toward screen-left` |
| 180 | `a back-facing view` |
| 225 | `a right rear three-quarter view, facing toward screen-right` |
| 270 | `a right side profile view, facing toward screen-right` |
| 315 | `a right front three-quarter view, facing toward screen-right` |

- 템플릿은 `showing {view} of the subject`라서 "showing … of the subject"와 겹친다. 문장이 어색하면 템플릿 또는 표현을 다듬되, **left/right front/rear와 screen-left/right는 유지**한다.
- 노드 UI 라벨도 "왼쪽 앞/왼쪽 뒤/오른쪽 뒤/오른쪽 앞 3/4"로 맞춘다(STUDIO_ONE은 이미 반영).
- 문구만 바꾸므로 ComfyUI 재시작 필요. 라우트·state 형식은 그대로.
- 이미지 모델이 지시를 항상 따르는지는 실제 렌더로 확인이 필요하다.
