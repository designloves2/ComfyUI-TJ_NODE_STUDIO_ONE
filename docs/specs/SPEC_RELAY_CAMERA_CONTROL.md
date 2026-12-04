# 전달 명세: 이미지 노드 Camera Control (STUDIO_ONE v1.67.0)

대상: 웹(AI_One_Studio)의 이미지 생성 화면. 코드를 그대로 이식한다(새 디자인·문구 만들지 말 것).
요구: ComfyUI-TJ_NODE v2.32.0 이상(`POST /tj/camera/preview`). STUDIO_ONE 서버 변경 없음.

## 1. 가져갈 파일
| 파일 | 내용 |
|---|---|
| `web/shared/camera_control.js` | 스위치(SEED 위), 패널(왼쪽 메뉴 맨 위, 켜졌을 때만, ANGLE 패널과 같은 모양), 한/영 문구, 전송·중복 방지 |
| `web/shared/camera_scene.js` | 상태 값 목록·정규화, 3D 장면 |
| `web/shared/llm_panel.js` | 선택 인자 `camera` (`attachLLMPanel`, `runRefine`) |

## 2. 호출 규칙
`createCameraControl(state, { persist, getReference, getImageURL, getPrompt, visible, getKey, usesSuffix, emptyFallsBack })`
→ `{ el, panel, refresh, isOn, llmText, markResult, applyTemp }`

- 상태 키(허용 목록에 추가): `cameraOn`(false), `camera`(null), `cameraApplied`({}).
- 문장은 `POST /tj/camera/preview {state, reference, base_prompt:""}`의 `camera_prompt`만 사용. 직접 조립 금지. 라우트가 없으면 스위치 비활성 + 툴팁.
- 생성: `const cam = await applyTemp()` → 그래프를 만든 뒤 `cam?.restore?.()`. 갤러리 메타에 `cam.meta`(`camera`, `cameraSentence`, `sentPrompt`)를 합친다. 다른 임시 덮어쓰기(pipe, turbo)와는 역순으로 복원.
- LLM: Enhance는 `프롬프트 + "\n\n" + 문장`, Write(image→prompt)는 추가 지시에, Refine은 현재 프롬프트 뒤에. 결과에 `markResult(text)` → 같은 카메라·reference이고 단어 절반 이상이 남아 있으면 생성 때 다시 붙이지 않음. 문장이 이미 프롬프트에 있으면 붙이지 않음.
- 입력창 내용은 바꾸지 않는다. negative에는 넣지 않는다.
- 프롬프트 입력, 모드 변경 때 `refresh()`.

## 3. 노드별 설정
| 노드 | reference=true 모드 (보드에 얹는 이미지) | 숨김 모드 | 기타 |
|---|---|---|---|
| Krea2 | i2i(`i2iImage`), identity(`identityImage`) | upscale | `usesSuffix: mode !== "identity"` |
| Z-Image | i2i(`i2iImage`), inpaint(`inpaintImage`\|\|`outpaintImage`), controlnet(`controlnetImage`) | rebg, face_redraw, upscale | |
| Flux2 Klein | i2i, edit(`editImage1`), inpaint | faceswap, upscale | `getKey`: inpaint+outpaint 서브모드면 `"outpaint"` |
| SDXL | i2i, inpaint, outpaint(`outpaintImage`) | upscale | `emptyFallsBack: true` |
| Qwen Image 2.1 | i2i, edit(`editImage1`), inpaint | pose, upscale | |
| Qwen Edit 2511 | i2i, edit(`editImage1`), inpaint | angle(ANGLE과 상호 배타), faceswap, upscale | `getKey` Klein과 같음 |
| Anima | inpaint, anycontrol(`anyControlImage`), depthcontrol(`depthControlImage`) | upscale | `usesSuffix: false` |
| Moss | i2i, edit(`editImage`), inpaint | upscale | `usesSuffix: false` |
| Vertex Image (웹에 있으면) | 첨부 이미지 또는 이전 결과 있음 | chat 외 | `usesSuffix: false`; 보내는 메시지 본문에 붙임(↻ New variation은 이미 붙은 본문 그대로) |

ITDA·영상·음악은 대상 아님.

## 4. 확인 상태
STUDIO_ONE에서 LLM·생성 요청을 가로채 시험(실제 렌더 없음): 9개 노드의 첫 모드(2511은 t2i)에서 off 0회 / on 1회 / Auto Enhance 뒤 중복 없음 / 입력창 유지.
미확인: i2i·edit·inpaint 등의 실제 전송, Refine·Write, 3D 마우스 드래그, 새로고침 후 유지, 화면 배치, 폴더 순차 실행.
