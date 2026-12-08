# 전달: 원노드 v1.75.0 (웹 / Canvers)

전체 근거와 표는 `docs/specs/SPEC_PORTABLE_RUNNINGHUB_LLM.md` B-7, B-9. 코드는 아래 파일 그대로 따라 한다.

1. **영상 후처리를 RunningHub에서 실행**: `runninghub_backend.py`의 `_post_nodes`(노드 변환)와 `RH_NAMES`(파일 이름 변환). 웹·Canvers가 원노드의 `/tj_studio_one/runninghub/submit`을 쓰면 서버 변환은 그대로 적용된다(코드 이식 불필요, 화면에서 후처리를 RunningHub로 보내는 연결만 필요). 자체 서버를 쓰면 두 함수를 같은 동작으로 옮긴다.
   - 화면 연결: `web/one_node_minimax_h3.js` `runPostprocess`(LTX·H3 latent 업스케일은 로컬 유지), `web/minimax/ui_gallery_minimax.js` `runPostGraph`. Stop은 `rhCancel()`.
2. **RelayVSR 배율 자동 짝**: `web/minimax/graph_builder_minimax.js` `buildRelayVSR` — 모델 이름의 `relayvsr_x2_/x4_`를 보고 디코더 이름의 `x2/x4`를 맞춘다.
3. **H3 Image T2I/R2I 기본 16MP**: 새 상태 키 `imgOfficialMp`(기본 16), 해상도 계산은 `mp * 1.048576`, 32의 배수. Character Sheet의 `imgFinalMp`(1.0)는 건드리지 않는다. 6스텝, CFG 1.
4. **Qwen Image 2.1 I2I·Inpaint 버그** (v1.74.0 이후 수정): `web/qwen21/graph_builder_qwen21.js` — I2I는 원본을 `VAEEncode`한 잠재로 시작(16의 배수), Inpaint는 denoise 1.0 고정(슬라이더 삭제).
5. **Acc 8Step LoRA는 RunningHub 전송 전에 거절**, Film Grain·Skin Retouch는 RunningHub에서 사용 불가 안내.
6. **LLM GGUF 목록 잠금 해제**: GGUF 로더 잠금은 `.safetensors`가 섞인 모델 목록에만.
