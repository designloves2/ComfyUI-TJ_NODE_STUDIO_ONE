# v1.76.3 전달 — RunningHub: 취소(과금 방지), H3 GPU 24/48GB, Z-Image VAE 이름

대상: 웹(AI-ONE-STUDIO), Canvers. 기준 코드: 이 저장소의 작업 트리(커밋 전).
각 앱에 이미 있는 것은 건너뛰고, 구조가 다르면 동작만 같게 만든다.

## 1. 취소 — 끝까지 돌면 과금된다 (`web/minimax/runninghub.js`)
실제 확인한 사실: `/task/openapi/cancel`은 실행 중인 작업도 `success`. 취소된 작업의 `/task/openapi/status`는
`code 807`, `msg APIKEY_TASK_NOT_FOUND` (FAILED가 아니라서 그대로 두면 영원히 대기).

- 서버 poll은 status code가 0이 아니면 `{"state":"WAIT","code":..., "msg":...}`를 돌려준다 (`runninghub_backend.py` `rh_poll`).
- Stop을 누르면 **즉시** 취소를 보낸다(다음 poll까지 기다리지 않는다). 작업당 한 번만(`cancelTask`).
- 취소가 거절되면(`NOT_FOUND`는 성공으로 본다) 화면에 알린다: `RunningHub 취소 실패: {이유}` / `작업이 계속 돌면 과금됩니다. 작업 번호 {taskId}`
- poll이 6번 연속 실패해 포기할 때도 취소를 보낸다.
- `code 807`이 3번 나오면 종료: `RunningHub에서 취소됐거나 만료된 작업입니다`
- 진행 중 작업(taskId, ids, prefixes, 시각, 마지막 확인 시각)을 저장해 두고(`localStorage tj_rh_pending`), 새로고침·창 닫기 뒤에는
  오른쪽 아래에 알림: `RunningHub에 남은 작업이 있습니다 (시각)` / `끝까지 돌면 과금됩니다.` 버튼 **받기 · 취소**.
  이미 이어받기를 하는 앱(Canvers)은 취소 쪽만 확인.
- 갤러리 후처리에도 정지 버튼(`■ RunningHub 정지`, `ui_gallery_minimax.js` `runPostGraph`). 이 정지는 본 생성 작업을 취소하지 않는다.
- "RunningHub에 이 파일이 없습니다" 이름 입력 칸이 떠 있을 때 Stop을 누르면 칸도 닫고 끝낸다.

## 2. GPU 선택 — 사용자 결정
- H3 화면에만, RunningHub가 켜져 있고 그 작업이 로컬로 가지 않을 때, 백엔드 줄 옆에 목록 `GPU 24GB` / `GPU 48GB`. 기본 24GB.
  툴팁: `RunningHub GPU (H3 전용). 15초 2.0MP는 48GB가 필요합니다. 48GB는 포인트가 더 듭니다.`
- **H3가 아닌 곳은 무조건 24GB.** 서버는 요청에 `instanceType:"plus"`가 명시된 경우만 Plus로 보낸다(저장된 설정값은 쓰지 않는다).
- 설정창의 Standard/Plus 항목은 삭제.
- 원노드 submit 라우트를 그대로 쓰는 앱은 H3에서 48GB를 쓸 때 body에 `instanceType:"plus"`를 넣어야 한다.
- 실측: 15초 9:16, pika 6+1, 2.0MP — 24GB는 VRAM 부족 실패, 48GB는 581초 / 131.1P.

## 3. Z-Image VAE 이름
- `z-Image-Vae.safetensors`는 `ae.safetensors`의 이름만 바꾼 파일(사용자 확인). 전송할 때 자동으로 바꾼다. 사용자가 입력한 이름이 있으면 그것이 우선.
- 모델 목록의 "RunningHub에 없음" 판정에서도 이 이름은 있는 것으로 본다 (`web/shared/rh_models.js` `KNOWN_NAMES`).

## 확인 범위 (원노드)
Z-Image 실제 버튼: Stop 즉시 취소, 외부 취소 감지, 새로고침 뒤 알림→취소, 이름 입력 없이 생성 성공.
눌러 보지 않은 것: H3 영상 Stop, 갤러리 정지, 알림의 받기, 취소 거절 알림, 이름 입력 칸에서의 Stop.
