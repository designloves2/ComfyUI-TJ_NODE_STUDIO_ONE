# RunningHub workflows / RunningHub 워크플로

ComfyUI TJ NODE STUDIO ONE에서 생성을 RunningHub로 보내는 방법입니다. (RunningHub 포인트가 차감됩니다.)

## 설정 (한 번만)
1. [RunningHub](https://www.runninghub.ai)에 가입하고 API Key를 확인합니다. (이 기능은 Consumer-Member 키로 시험했습니다.)
2. 워크플로를 하나 올립니다.
   - RunningHub의 **내 워크플로우** (`https://www.runninghub.ai/ko/workspace`)에서 **가져오기**를 눌러 이 폴더의 `h3_ref_basic.json`을 고릅니다.
   - 목록에 `h3_ref_basic`이 생기면 클릭해서 엽니다. **실행할 필요는 없습니다.**
3. Workflow ID를 복사합니다. 워크플로를 연 상태의 주소 끝 숫자입니다.
   `https://www.runninghub.ai/ko/workflow/1234567890123456789` → `1234567890123456789`
4. ComfyUI에서 **MiniMax H3 ONE STUDIO → ⚙ Settings → Output 탭**에 API Key와 Workflow ID를 입력합니다.
   키는 이 PC의 `config_runninghub.json`에만 저장되며 화면으로 다시 보이지 않습니다.
5. 각 노드의 Generate 위 **`🖥 백엔드: 로컬 GPU ⇄`**를 눌러 `☁ RunningHub`로 바꿉니다. (H3 영상, Image Studio ONE의 8개 모델, MusicMaker)

ID는 하나면 됩니다. 노드가 생성할 때마다 그래프 전체를 함께 보내기 때문에, 노드나 모드마다 따로 올릴 필요가 없습니다.

## 알아둘 점
- 모델은 이름을 적지 않고, RunningHub 모드에서 모델 칸마다 있는 **🔎 RunningHub** 버튼으로 RunningHub 라이브러리에서 고릅니다. RunningHub에 없는 모델이면 보내기 전에 멈춥니다.
- RunningHub 대상이 아님: LTX 2.5, ITDA, Vertex. RunningHub에서 안 되는 옵션은 비활성화되고, 이 PC에서 통째로 할 수 있는 작업은 "로컬" 점이 표시되며 그 작업만 로컬로 실행됩니다. 에셋 라이브러리 참조는 지원합니다. ACE-Step은 샘플러를 `euler` 등으로 바꿔야 합니다.
- 설치된 PC에도 ComfyUI는 켜져 있어야 합니다(GPU는 생성에 쓰지 않음). 모델 선택 목록은 PC의 파일을 읽습니다.

## 이 폴더의 파일

- `post/` — 영상 후처리 그래프 8개 (RTX VSR·Deblur·Denoise, FlashVSR, RelayVSR x2/x4, RIFE, Resize)
- `h3_*_7plus1_api.json` — H3 Split Sigma(7+1) 영상
| 파일 | 용도 |
|---|---|
| `h3_ref_basic.json`, `h3_ref_current.json` | RunningHub 화면에 올리는 워크플로 (H3 Reference) |
| `*_api.json`, `image/`, `music/` | API로 직접 보낼 때 쓰는 API 형식 그래프. 프롬프트·입력 파일 이름·모델 이름을 바꿔 사용 |

API 형식 파일 중 `zimage_controlnet`, `zimage_outpaint`, `qwen21_i2i`, `qwen21_inpaint`, `klein_inpaint`는 시험 결과 그림이 비정상이었으므로 그대로 쓰지 마세요.

---

## English (short)
1. Get a RunningHub API key. 2. On runninghub.ai open My Workflows (`/workspace`), press Import and choose `h3_ref_basic.json`; open it (no need to run it). 3. The workflow ID is the number at the end of its URL. 4. Enter both in **MiniMax H3 ONE STUDIO → ⚙ Settings → Output**. 5. Click **`backend: local GPU ⇄`** above Generate in a node. One ID is enough: the node sends the whole graph with every run. Points are charged by RunningHub.
