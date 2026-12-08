# v1.76.4 전달 — RunningHub 모드: 로컬 점 / 비활성화 기준

대상: 웹(AI-ONE-STUDIO), Canvers.

## 기준 (사용자 결정)
- RunningHub 모드에서 **그 작업만 통째로 로컬에서 할 수 있는 것**만 연두색 점 + 로컬 실행.
- **RunningHub 생성에 끼워 넣어야 하는데 거기서 안 되는 옵션은 비활성화.** 켜 두었다고 생성 전체를 로컬로 넘기지 않는다.
- 저장해 둔 설정값은 지우지 않는다(로컬로 바꾸면 그대로).

## H3 생성 옵션 → 비활성화 (표시 문구 `RunningHub에서는 사용할 수 없습니다`, 점 없음)
| 옵션 | RunningHub 실행 때 (`web/one_node_minimax_h3.js` `rhStrip`) |
|---|---|
| Audio lock (섹션 전체) | 끔 |
| RefMod (섹션 전체) | 끔 |
| One-Take (연결 방식) | Reference 모드는 `none`, 그 외는 `lastframe` |
| H3 Latent Upscale Tiled (TJ) | H3 Latent Upscaler |
| 생성 중 ReCaVSR | 업스케일 없음 |
| H3 FirstBlockCache | none |
| H3 Memory Opt + Sparse | H3 Memory Opt |

- 빼고 생성할 때 안내: `RunningHub에서 사용할 수 없어 빼고 생성합니다: {항목}` (One-Take는 클립이 2개 이상일 때만 이름을 넣는다).
- `BlockSparseAttention`(Model Sparse Attention, Split Sigma 마지막 스텝)은 RunningHub에서 된다. 막지 않는다.

## Acc 8Step LoRA
- 전용 기능이 아니라 일반 LoRA 파일. `MiniMax-H3-(FL2VA|Ref2VA)-Acc-8Step` 파일은 RunningHub에서 실패하고 과금된다.
- 점·로컬 전환 없음. LoRA 목록에서 흐리게 + ` — RunningHub에서 실패` (`web/shared/rh_models.js`).
- 선택된 채 생성하면 서버가 전송 전에 거절한다(`check`는 `local: ""`, `submit`이 이유를 돌려줌).

## 점 + 로컬 실행 유지 (영상 후처리)
Skin Retouch, Film Grain, 후처리 ReCaVSR, Latent Upscale (Use H3)와 그 Tiled, Resize의 Ratio 방식.

## 그 밖
- 취소가 거절될 때 경고는 작업당 1개.

## 확인 범위 (원노드)
전송을 막은 시험: 위 옵션을 켠 상태의 Generate → RunningHub 전송 1건, 로컬 0건, 로컬 전용 노드 없음. 실제 RunningHub 생성은 안 함.
