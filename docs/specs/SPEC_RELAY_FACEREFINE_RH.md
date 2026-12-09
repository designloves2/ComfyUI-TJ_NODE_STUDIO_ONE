# 전달 — Face Refine RunningHub 실행 + 로컬 없이 얼굴 고르기

대상: 웹(AI-ONE-STUDIO), Canvers(Face Refine이 있는 경우만).

## 1. Face Refine 그래프를 RunningHub로 보낼 때
기존 `buildFaceRefineGraph` 결과를 그대로 쓰되:
- `TJ_H3_AudioLock`은 RunningHub에 없다. **그래프에 `H3FaceStitch`가 있을 때만** 이 노드를 빼고, 출력 0(av_latent)을 쓰던 곳은 그 노드의 `av_latent` 입력으로, 출력 1(audio)을 쓰던 곳은 `audio` 입력(원본 영상 오디오)으로 연결한다. 다른 그래프의 Audio Lock 처리는 바꾸지 않는다.
- 업로드할 파일 입력에 `H3FaceSelect.video` 추가(`VHS_LoadVideo.video`와 같이).
- 이 PC의 ComfyUI 서버(`/tj_studio_one/runninghub/submit`)를 쓰면 위 두 가지는 서버가 처리한다(ComfyUI 재시작 필요, 이 PC는 재시작함). 자체 서버로 보내는 경로만 직접 구현.
- 여러 명 선택(chain)은 한 명씩 차례로 실행(인원수만큼 과금).

## 2. 얼굴 고르기
| 상황 | 방식 |
|---|---|
| 로컬 백엔드가 살아 있음 | 기존 Pick Faces(`/h3_facerefine/scan`) 그대로. 고른 값은 RunningHub `H3FaceSelect.confirmed_pick`으로 그대로 보냄 |
| 로컬 백엔드 없음/죽음 | **영상에서 얼굴 클릭**(아래) 또는 자동 선택(largest_face 등) |

클릭 방식:
- Pick Faces 자리에서 원본 영상을 보여 주고, 사용자가 원하는 장면에 멈춰 얼굴을 클릭한다.
- `VHS_LoadVideo` 경로(= `H3FaceSelect` 없음)를 쓰고 `H3FaceTrackCrop`에 `select: "closest_to_xy"`, `X`, `Y`, `frame_index`를 넣는다. `face_pick`은 넣지 않는다.
- `X`, `Y`: **원본 영상 픽셀** 좌표(왼쪽 위 0,0). 화면 표시 크기에서 `videoWidth/videoHeight` 비율로 환산하고, letterbox 여백은 제외.
- `frame_index`: 0부터. `round(currentTime × 원본 fps)`, 마지막 프레임을 넘지 않게.
- 클릭한 위치에 표시를 남기고, 다시 클릭하면 바꾼다. 고르지 않았으면 생성하지 않는다.
- 클릭 방식은 한 번에 한 명. 장면 전환이 있는 영상은 찍은 장면 기준이라 다른 장면은 따라가지 못할 수 있다(미확인).
- 로컬이 없으면 원본 영상은 사용자가 올린 파일을 쓸 수 있어야 한다.

## 확인 범위 (원노드, RunningHub 실제 실행)
- `face_yolov8m.pt`, `face_yolov9c.pt` 감지·잘라내기 성공.
- 두 사람 사진: `closest_to_xy` 왼쪽/오른쪽 클릭 좌표가 각각 맞는 사람을 잘라냄.
- `H3FaceSelect`(업로드 영상, `confirmed_pick: "1"`)가 오른쪽 사람(0부터, 왼쪽→오른쪽)을 잘라냄.
- 얼굴을 맞댄 커플 셀피(뒤에 흐린 행인): 클릭 좌표 여자/남자, `confirmed_pick` "0"/"1" 모두 맞는 사람을 잡음. 잘라낸 화면에는 옆 사람 얼굴도 함께 들어오므로, 최종 시험에서 고르지 않은 얼굴이 변하지 않는지 볼 것.
- **미확인: Face Refine 전체(보정+저장) RunningHub 실행.** 마지막에 한 번만 시험한다(사용자 지시). 두 앱은 영상 생성 시험을 하지 말 것.

## 최종 시험 (웹이 담당, 사용자 결정)
- 사용자가 시험 영상을 나중에 준다. 그 전에는 실행하지 않는다.
- 로컬 ComfyUI를 잠시 끄고 "로컬 서버 없음" 상태에서: 파일 업로드 → 얼굴 클릭 → RunningHub Face Refine → 결과 받기까지 1회.
- ComfyUI를 끄기 전에 `/queue`가 비어 있는지 확인하고, 시험 뒤 다시 켠다.
