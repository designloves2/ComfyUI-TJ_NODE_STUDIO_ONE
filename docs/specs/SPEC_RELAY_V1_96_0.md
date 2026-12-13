# v1.96.0 — Next Gen 대기열 (웹 전달)

원노드와 같은 동작·화면으로 적용한다. **웹은 통합 앱이므로 영상(H3·LTX)과 이미지 모델 전부를 하나의 대기열**로 운영한다(원노드는 노드별).

## 원본 파일 (읽기: `custom_nodes/ComfyUI-TJ_NODE_STUDIO_ONE/web`)
- `shared/studio_queue.js` — 이미지 통합 대기열: 항목 `{model, state}`, 버튼·대기열 줄·목록·실행 순서
- `shared/gen_queue.js` — 디스크 저장(`queueStore`), `waitIdle`, `watchRestart`, `resumeChip`, `hoverLift`
- `one_node_minimax_h3.js`, `one_node_ltx25.js` — 영상 쪽: `takeQueued`, `resumeQueue`, `renderNextQueue`, `queueListOv`

## 동작
1. 큐 항목 = 누른 순간의 화면 상태 전체. 결과와 프리뷰는 그 모델·그 모드 화면에만 남는다(생성 중 탭을 옮겨도 시작한 탭에 저장).
2. 큐는 파일에 저장 `{current, items, paused}` (`/userdata/<파일>`; 웹은 ComfyUI 유무에 맞는 저장소). 항목당 최대 3회 시도.
3. 새로고침·오류·서버 재시작·화면 삭제 뒤에도 서버가 유휴가 된 다음 자동으로 이어서 실행. 영상의 기존 "새로고침 후 이어 생성"과 같은 항목이 겹치면 한 번만 실행(`hadCurrent`).
4. Stop = 일시정지(돌던 한 건은 빠지고 나머지는 남음). `▶ 이어서 진행`, `Clear all`, 항목별 ✕.
5. 새 항목을 Next Gen으로 넣으면 일시정지 해제.

## 화면
- `⏭ Next Gen\n(n)` 두 줄 버튼: 생성 중에만 Stop 오른쪽. Generate·Stop·Next Gen 높이 같음.
- 순서: 백엔드 스위치 → 대기열 줄(버튼 모양) → Generate 줄.
- 대기열 줄: `📋 대기열: 진행 X · 대기 N` (+ ` · ⏸ 멈춤`, ` · ⚠ 오류`), 멈추면 줄 안에 `▶ 이어서 진행`.
- 목록: 팝업이 아니라 **프리뷰 영역 위**. 위에 `Next Gen queue` + `Clear all` + `Close`, 리스트만 스크롤, `▶ 이어서 진행`은 하단 고정. 버튼 hover는 Generate와 같음(brightness 1.15), 색은 스킨/테마를 따름.
- 백엔드 스위치 왼쪽 🔒/🔓 잠금(잠기면 전환 안 됨).
- 창·메뉴의 닫기 ✕는 전부 `Close`. 삭제·제거·취소용 ✕는 그대로.
