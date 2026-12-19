# SPEC_RELAY_ANYFLOW2_2D_UPSCALER — 웹(AI_One_Studio)·Canvers 전달

원노드(ComfyUI-TJ_NODE_STUDIO_ONE, 2026-12-20 커밋)에서 바뀐 H3 영상 Turbo 메뉴와 Split Sigma 확대를 웹에도 똑같이 옮겨 달라는 명세. 원노드를 그대로 따를 것(자체 설계 금지). 서버(`nodes.py`) 변경은 같은 ComfyUI 서버라 포팅이 필요 없고, 이 PC의 서버는 이미 재시작함.

기준 파일(원노드): `web/minimax/core_minimax.js`, `web/minimax/graph_builder_minimax.js`, `web/one_node_minimax_h3.js`, `web/minimax/presets_minimax.js`, `web/minimax/api_minimax.js`, `web/minimax/ui_app_settings_minimax.js`.

## 0. 전제 (이 PC에는 이미 있음)
- 커스텀 노드 팩 `custom_nodes/AnyFlow2` (github.com/NVlabs/AnyFlow, 브랜치 `anyflow2-comfyui`, Apache-2.0). 노드 `AnyFlow2LoraLoader`, `AnyFlow2Sigmas`.
- AnyFlow2 LoRA는 **원본 `.pt`** 를 쓴다(`AnyFlow2-H3-T2VA-33B-4step.pt`, `AnyFlow2-H3-Ref2VA-33B-4step.pt`, 위치 `models/loras/MinimaxH3/Turbo_LoRA/`). `anyflow2_*_bf16.safetensors` 변환본은 tela 전용이라 목록에 보이지 않게 한다.
- 2D 확대 모델: `models/latent_upscale_models/minimax_h3_latent_upscaler_2d_conv_v1_bf16.safetensors` (노드 `MinimaxH3LatentUpscalerNode2D`는 `Comfyui_Minimax_h3_latent_Upscaler` 팩에 이미 있음).
- 가용 노드 목록(`avail`)에 세 노드를 추가: `AnyFlow2LoraLoader`, `AnyFlow2Sigmas`, `MinimaxH3LatentUpscalerNode2D` (`api_minimax.js` 와 `nodes.py` `MMH3_OPTIONAL_NODES` 두 곳 — 목록이 둘로 나뉘어 있음).

## 1. Turbo 메뉴 (core_minimax.js)
`TURBO_MODES` 는 이제 셋: `none` "None" / `pdd` "Turbo LoRA (Basic)" / `anyflow2` "AnyFlow2"(node `AnyFlow2LoraLoader`). `larryvrh`, `lightx2v`(SLA Turbo) 항목 삭제.
- `defaultState`: `turboMode`가 `larryvrh` 또는 `lightx2v`면 `"none"`으로. 새 키: `anyflowFile`("none"), `anyflowFileReference`("none"), `anyflowStrength`(1.0), `anyflowSteps`(4).
- `anyflowFileForMode(state)`: Reference 모드면 `anyflowFileReference`, 아니면 `anyflowFile`(둘 다 "none"이면 빈 문자열). `pddFileForMode`와 같은 모양.
- `effectiveTurbo`: `larryvrh`/`lightx2v` → `{mode:"none", fellBack:true, reason:"This Turbo method was removed — pick Turbo LoRA (Basic) or AnyFlow2."}`. `anyflow2`는 파일 없으면 fellBack("No AnyFlow2 LoRA (.pt) set for this mode — turbo skipped."), 노드 둘 중 하나가 없으면 fellBack("The AnyFlow2 nodes are not installed (custom_nodes/AnyFlow2) — turbo skipped."), 아니면 `{mode:"anyflow2"}`.
- `effectiveSteps`: anyflow2 → `max(1, round(anyflowSteps || 4))`.
- `hiresActive`: 모드가 `pdd`, `anyflow2`, 또는 Turbo None일 때 Split Sigma 허용.
- `hiresTotalSteps`: anyflow2 → `max(2, round(anyflowSteps || 4))`(그래서 3+1 = LOW 3 + HIGH 1, `hiresHighSteps` 기본 1).
- 내장 프리셋: `allPresets`가 `turbo === "larryvrh" | "lightx2v"` 인 것을 제외(`presets_minimax.js`). `hiresUpscaleDim`을 RECIPE_KEYS(레시피에 같이 저장되는 키)에 추가.
- 서버 설정 저장 키(원노드 `nodes.py`): `anyflow_file`, `anyflow_file_reference`, `anyflow_strength`, `anyflow_steps`. 웹이 자체 저장소를 쓰면 같은 이름으로 저장.

## 2. Turbo 패널 UI (one_node_minimax_h3.js, Turbo 아코디언의 `turboMode === "anyflow2"` 블록)
Turbo (Basic) 블록과 같은 구성:
1. `AnyFlow2 LoRA (Text / First-Last)` — 현재 모드가 Reference가 아니면 라벨 끝에 " ●" + 도움말("NVIDIA AnyFlow2: a 4-step distilled turbo LoRA. It needs its own loader and sigma node (custom_nodes/AnyFlow2), not a plain LoRA load. Pair the T2VA file with Text / First-Last and the Ref2VA file with Reference. Sampler is euler, CFG 1, shift 12/3."), 목록은 `none` + **loras 중 `.pt` 로 끝나는 것만**(`/\.pt$/i`).
2. `AnyFlow2 LoRA (Reference)` — Reference 모드면 라벨 끝에 " ●".
3. 한 줄: `steps`(기본 4, 최소 1) / `lora strength`(기본 1.0, 간격 0.05).
4. Basic과 같은 Split Sigma 행(`hiresRows()`).
5. Face Refine의 자체 Turbo 선택에는 AnyFlow2를 넣지 않는다(`TURBO_MODES`에서 `anyflow2` 제외).
6. 클립 메타에 `anyflowFile`, `anyflowFileReference`, `anyflowSteps`를 기록하고 Reuse 때 복원.

## 3. 그래프 (graph_builder_minimax.js)
헬퍼 세 개를 `buildHiresStage` 앞에 둔다.
```js
const isDistilled = (state, avail) => { const m = effectiveTurbo(state, avail).mode; return m === "pdd" || m === "anyflow2"; };
function distilledLoraNode(state, avail, model) {
  if (effectiveTurbo(state, avail).mode === "anyflow2")
    return { class_type: "AnyFlow2LoraLoader", inputs: { model, lora_name: anyflowFileForMode(state), strength: state.anyflowStrength ?? 1.0 } };
  return { class_type: "LoraLoaderModelOnly", inputs: { model, lora_name: pddFileForMode(state), strength_model: state.pddLoraStrength ?? 1.0 } };
}
function sigmasNode(state, avail, model, scheduler, steps, denoise) {
  if (effectiveTurbo(state, avail).mode === "anyflow2")
    return { class_type: "AnyFlow2Sigmas", inputs: { steps, mode: state.generationMode === "reference" ? "ref2va" : "t2va" } };
  return { class_type: "BasicScheduler", inputs: { model, scheduler: scheduler || "simple", steps, denoise } };
}
```
적용 위치(Basic과 같은 자리를 그대로 대체/확장):
- 메인 클립: 사용자 LoRA 체인 뒤 turbo 자리에서 `turbo === "pdd"`와 `"anyflow2"` 둘 다 `g[N.pdd] = distilledLoraNode(...)`; 시프트 고정(`pddShift = isDistilled(...)` → 비디오 12, 오디오 3); 샘플러 euler 고정(`turboMode === "pdd" || "anyflow2"`); 스케줄러 `g[N.sched] = sigmasNode(state, avail, modelLink, state.scheduler, steps, state.denoise ?? 1.0)`.
- Split Sigma 마지막 단계(`addH3LastStep`, Postprocess Latent Upscale(Use H3)): LoRA를 `distilledLoraNode`로, 시프트·euler 고정은 `isDistilled`, 스케줄은 `sigmasNode(..., hiresTotalSteps(state), 1)`.
- 메타(`turboUsed`, `turboFile`): anyflow2일 때 `turboFile = anyflowFileForMode(state)`.
- 확인한 그래프(AnyFlow2, 3+1): `AnyFlow2LoraLoader` → `MiniMaxH3SigmaShift`(12/3 위치는 기존과 같음), `KSamplerSelect euler`, `AnyFlow2Sigmas{steps:4, mode:"t2va"}`, `SplitSigmas{step:3}`, 확대 노드, 마지막 스텝 모델에도 `AnyFlow2LoraLoader`.

## 4. Split Sigma 확대 2D | 3D 스위치
- 상태 `hiresUpscaleDim`: `"3d"`(기본) | `"2d"`. `defaultState`는 `saved.hiresUpscaleDim === "2d" ? "2d" : "3d"`.
- UI: Split Sigma 안 `Upscaler` 캡슐에서 "H3 Latent Upscaler"(Tiled가 아닐 때)일 때만 바로 아래에 `3D | 2D` 캡슐(선택색 `#7612DA`). 필요한 노드가 없으면 경고, 2D일 때 힌트 "2D model: minimax_h3_latent_upscaler_2d_conv_v1_bf16.safetensors in models/latent_upscale_models.". Split Sigma 체크박스의 필요 노드 확인도 선택한 쪽 노드로.
- 그래프: `h3LatentUpNode(state, latent, width, height)`
```js
2d: { class_type: "MinimaxH3LatentUpscalerNode2D", inputs: { latent, model_name: "minimax_h3_latent_upscaler_2d_conv_v1_bf16.safetensors",
      mode: "target dimensions", "mode.width": width, "mode.height": height, sharpness: 1, align: 32,
      temporal_chunking: "chunked", "temporal_chunking.chunk_frames": 32, force_unload: true, device: "cuda", precision: "fp16" } }
3d: { class_type: "MinimaxH3LatentUpscaler3D", inputs: { latent, model_name: "minimax_h3_latent_upscaler_3d_bf16.safetensors",
      mode: "target dimensions", "mode.width": width, "mode.height": height, align: 32,
      enable_temporal_chunking: true, force_unload: true, device: "cuda", precision: "fp16" } }
```
  `buildHiresStage`의 `needed` 목록과 Postprocess Latent Upscale(Use H3)의 가용성 검사는 `h3LatentUpClass(state)`(2d면 `MinimaxH3LatentUpscalerNode2D`, 아니면 `MinimaxH3LatentUpscaler3D`)로.
- 이미지 생성(T2I/R2I)과 캐릭터 시트의 확대는 3D 고정(바꾸지 않음).

## 5. Tiled(TJ) 확대 진행 표시 "tile n/N" (one_node_minimax_h3.js 메인 Generate의 `onClipProgress`)
- Tiled 노드(`TJLatentUpscaleTiledMP`, 노드 id `MM:hr_tiled_upscale`)는 확대한 잠재공간을 44x56 창으로 나눠 **조각마다 1스텝 샘플러**를 돌린다. 조각이 끝날 때마다 진행 이벤트 `value=1, max=1` 이 온다.
- 조각 수 N: `tiledTileCount(startW, startH, finalMp)`(`core_minimax.js`, Postprocess가 이미 사용). 1.0MP→2.0MP 9:16 은 8조각.
- `progressNodes`에 `NODE_IDS.hrTiled`(Tiled일 때) 추가. 해당 노드의 `m === 1 && v >= 1` 마다 완료 수 +1, 조각 걸린 시간 평균으로 ETA. 배너(기존 "Upscaling in progress..." 자리, `white-space: pre-line`)와 상태 줄에 `Upscaling — tile n/N` + 줄바꿈 `ETA ~m:ss`, 상태 줄은 `Clip i/n · Upscaling — tile n/N · ETA ~m:ss`. 1단계 샘플러가 끝나는 순간 `tile 1/N`을 먼저 보여 준다. Tiled가 아니면 기존 문구 그대로.

## 6. 측정(참고, ComfyUI, 같은 시드, 런웨이 프롬프트 10초 243프레임, INT8 pruned 베이스)
- AnyFlow2 4스텝 확대 없음 672x1184: 319.5초(모델 로딩 포함).
- 3+1 → 960x1696: 3D 303.8초, 2D 285.6초(앞 3스텝은 캐시, 확대+마지막 스텝만). 둘 다 정지 프레임 화질 양호.
- 노드 직접: 3+1 Tiled 1.0→2.0MP, 807초, 1056x1920 243프레임.

## 7. 웹에 시험 요청(웹 규칙: 가짜 데이터 금지, 패션 관련 내용으로, RunningHub 금지)
1. Turbo가 `None / Turbo LoRA (Basic) / AnyFlow2` 셋뿐인지, 옛 larryvrh·SLA 저장값이 None으로 열리는지.
2. AnyFlow2 LoRA 목록에 `.pt`만 보이는지, T2VA 파일로 3+1(Split Sigma, 3D)과 3+1(2D) 각각 1회 생성(패션쇼 런웨이 장면).
3. Tiled 선택 시 확대 단계에 `tile n/N`이 올라가는지.
결과를 웹 PORT_LEDGER.md 에 행으로 남기고, 이 명세와 다르게 한 곳이 있으면 알려 줄 것.
