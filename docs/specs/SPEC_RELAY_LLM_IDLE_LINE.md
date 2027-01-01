# SPEC_RELAY - 로컬 LLM이 VRAM에서 내려간 상태를 보여 주는 줄 (웹 · Canvers)

사용자 지시(2027-01-01): 코어가 ComfyUI 화면 아래에 보여 주는 basalt 상태 표시를 웹과 Canvers 화면에도 넣는다("넣어줘").
원본: `ComfyUI-TJ_NODE/web/local_llm_idle_tj.js`의 `LINE`, `show`, `render`, `current`, `setup`. 모양과 문구를 그대로 옮긴다. 새로 디자인하지 않는다.

## 신호
웹소켓 이벤트 `tj_local_llm_idle`. 코어 팩의 "Local LLM idle mode"와, 이 팩의 Basalt 스위치(v1.102.5부터)가 같은 모양으로 보낸다. 둘이 같은 서버를 내려 두면 코어만 보낸다. 앱은 누가 보냈는지 구분하지 않는다.
`{state, label, server, elapsed, seconds?, queue?}` - `label`은 `Basalt` / `LM Studio` / `Ollama`, `elapsed`는 이 상태가 된 뒤 지난 초.

| state | 문구 (`s` = 이 상태가 된 뒤 지난 초, 화면에서 1초마다 다시 계산) |
|---|---|
| `unloading` | `unloading · {s} s` |
| `waiting` | `finishing its answer, the queue waits · {s} s` |
| `held` | `unloaded while ComfyUI works` |
| `countdown` | `queue finished, loading again in {max(0, seconds - s)} s` |
| `loading` | `loading · {s} s`, `queue`가 참이면 `loading, the queue waits · {s} s` |
| `in_use` | `answering an LLM node · {s} s` |
| `loaded` | `loaded` (5초 뒤 사라짐) |
| `retry` | `could not be loaded, trying again` |
| `off`, 그 밖 | 줄을 숨긴다 |
| `trouble` | 줄이 아니라 안내로 `text`를 12초 보여 준다. 지금 줄은 그대로 둔다 |

줄 전체: `💤 {label} · {문구}`

## 처음 상태
페이지를 열 때와 웹소켓이 다시 연결될 때 `GET /tj_shared/basalt`의 `line`을 읽어 이벤트와 똑같이 처리한다(코어가 일하는 중이면 코어의 줄, 아니면 이 팩의 줄). `line`이 없거나 404이면 아무것도 하지 않는다. 코어의 `/tj_node/local_llm_idle/line`은 따로 부르지 않는다.
시작 시각 = `지금 - elapsed`.

## 모양
화면 아래 가운데, `pointer-events: none`, 11px 고정폭 글꼴(`ui-monospace, Menlo, Consolas, monospace`), 배경 `rgba(20,20,28,0.92)`, 둥글기 6px, 여백 `4px 9px`, 한 줄, 최대 너비 `min(720px, 90vw)`.
글자색과 테두리: 기본 `#e6e6f0` / `1px solid #3a3a55`, `loaded` 글자 `#9be8a6`, `retry` `#ff9a9a` / `#8a3a3a`.
LLM 실시간 줄(🧠)이 같이 보일 때는 그 **위**에 둔다.

## 앱별 자리
- 웹: `src/shared/llmLive.ts`의 상자가 이미 같은 자리와 모양이다. 그 상자의 맨 위 줄로 넣으면 겹치지 않는다. 지금은 `calls`가 비면 상자를 숨기므로 이 줄만 있을 때도 보이게 한다. 이벤트는 `onComfyMessage`, 안내는 `freeMemory.ts`의 `say`.
- Canvers: LLM 실시간 줄이 디렉터 안(`DirectorView.tsx` `LiveLlm`)에만 있으므로 화면 전체에 고정된 줄을 새로 만든다. 이벤트는 `onSocket`, 안내는 `FreeMemory.tsx`의 `say`. 캔버스와 디렉터 아래쪽 버튼이나 입력칸을 가리지 않는지 보고, 가리면 그 위로 올린다.
- 두 앱 모두 문구는 위 영어 그대로(코어와 LLM 실시간 줄이 영어로만 나온다).
- ComfyUI에 연결되지 않았거나 RunningHub만 쓰면 이벤트가 없으니 줄도 없다.
- 이미 있는 `tj_basalt`의 `waiting` 안내는 그대로 둔다.

## 확인할 것
1. 로컬 생성 한 번: `unloading` -> `held` -> 끝난 뒤 `countdown`이 1초씩 줄고 -> `loading` -> `loaded`가 5초 뒤 사라짐.
2. `held`나 `countdown` 중에 새로고침해도 줄이 다시 나온다.
3. LLM 실시간 줄과 겹치지 않는다.
4. 이벤트가 없는 예전 팩에서는 아무것도 달라지지 않는다.
모델이 필요 없는 작은 작업으로도 볼 수 있다. 두 앱이 동시에 시험하지 않는다.

## 적용 결과 (2027-01-01)
- 웹 v0.67.0(fd96fa5): `src/shared/llmLive.ts`. 실제 Basalt 시험 통과.
- Canvers v2.69.0(2e7162f): `src/ui/IdleLine.tsx`. 실제 Basalt 시험 통과. 디렉터에서는 입력칸을 가리지 않게 오른쪽 결과 화면의 아래 가운데에 둔다. ComfyUI가 다시 켜지면 5초 안에 다시 연결한다(`src/backend/comfy.ts`).
- 두 앱의 `server-lib/cloud/local.mjs` relay는 이 이벤트를 넘기지 않는다(RunningHub 모드에서 작업과 함께 소켓이 닫혀 줄이 남기 때문).
- 처음 상태는 페이지를 열 때 직접 한 번 읽어야 한다. 웹소켓의 첫 `status` 메시지만 기다리면 놓칠 수 있다.
