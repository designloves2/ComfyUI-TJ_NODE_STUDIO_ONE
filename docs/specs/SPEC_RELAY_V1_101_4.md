# SPEC RELAY v1.101.4 — ComfyUI Native 모델 목록 (웹 · Canvers)

원노드와 같은 방법으로 옮긴다. 서버 변경 없음(같은 ComfyUI 서버, 재시작 불필요).

## 증상
1. LLM / Translation 설정에서 백엔드를 Native로 바꾸면 GGUF가 섞여 보임. 원인: `GET /tj_studio_one/llm/models`의 `text_encoders`에는 `.gguf`가 들어 있음(이 PC 71개 중 29개).
2. 모델 목록을 페이지당 한 번만 읽고 계속 재사용해서 새로 넣은 파일이 안 보임.
3. 고른 적 없는 첫 번째 모델이 자동으로 선택되고 **서버 설정에 저장됨**. 페이지가 느리게 떠서 서버 설정(`/tj_shared/llm_settings`)을 3초 안에 못 받으면, 설정 창을 만들기만 해도 저장된 값을 덮어씀.

## 원노드 코드
- `web/shared/llm_models.js` (새 파일): `llmModels()` 3초 캐시 · `nativeModels(list)` / `isNativeModel(name)` = `.safetensors`만 · `watchLLMModels(el, apply)` = 화면에 보일 때, 창 포커스, 마우스가 패널에 들어올 때 다시 읽고 바뀌었을 때만 `apply` · `nativeModelMessage(where)`.
- `web/shared/llm_panel.js`
  - `fillLocalModels(d)`: GGUF 칸은 `.gguf`만, Native 칸은 safetensors만. 저장값이 목록에 없으면 `— choose a model —`(파일이 하나도 없으면 `— no model file found —`). **자동으로 고르거나 저장하지 않는다.**
  - `syncLLMSettingsFromServer(limit)` · `_synced` · `_whenSynced`: 3초 뒤에도 못 받으면 뒤에서 계속 다시 받고, 받은 뒤 패널을 다시 만든다. 받기 전에는 아무 값도 채워 저장하지 않는다.
  - `modelMissing(l, role)`: 고른 모델이 없으면 요청을 보내지 않고 팝업.
  - 저장은 바뀐 키만: `_callRefine`, seed, seed mode, extra instructions가 설정 전체를 보내던 것 수정.
  - TJ_NODE가 없을 때 백엔드를 OpenRouter로 바꿔 저장하던 것 제거(안내 배너만).
- `web/shared/translation_settings.js` (`localModels`, `watchLLMModels`), `web/shared/translate_config.js` (`translateLlm`의 Native 확인).
- `web/minimax/ui_app_settings_minimax.js`, `web/ltx25/ui_app_settings_ltx25.js`: `llamaModels()`가 공용 `llmModels()` 사용, `clipList`는 `nativeModels(...)`.
- `web/minimax/ui_image_prompt_edit_minimax.js` `roleMissing`, `web/one_node_music.js` ComfyUI TextGenerate 목록(예전에 고른 GGUF만 계속 보임).

## 팝업 문구
- `ComfyUI Native 모델이 선택되지 않았습니다. 설정 > LLM 에서 safetensors 모델을 선택하세요.` (번역은 `설정 > Translation LLM`)
- `Local GGUF 모델이 선택되지 않았습니다. 설정 > LLM 에서 모델을 선택하거나 백엔드를 OpenRouter / Connect Custom 으로 바꾸세요.`

## 확인 방법
- Native 목록에 GGUF 0개(이 PC는 safetensors 42개). 설정 창을 연 채로 `models/text_encoders`에 파일을 넣고 빼면 목록에 바로 반영.
- `/tj_shared/llm_settings` GET을 6초 늦춘 상태로 설정 창을 열어도 POST가 0건.
- 시험 전 `studio_llm_settings.json`·`config_translate.json`을 백업하고 끝나면 되돌린다(사용자 설정).
