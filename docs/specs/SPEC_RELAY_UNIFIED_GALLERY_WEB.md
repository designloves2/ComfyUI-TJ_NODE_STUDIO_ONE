# 웹 전달: 통합 갤러리 (Image Studio ONE과 같게)

사용자 요청(2026-12-11): 웹은 지금 갤러리가 현재 모델 그림만 보여 줘서 불편함. 원노드의 통합 갤러리를 웹에도 적용.
**원노드와 같은 방식으로 이식 (새로 설계하지 말 것).**

원본: `ComfyUI-TJ_NODE_STUDIO_ONE/web/one_node_image_studio.js` (v1.89.5)

## 1. 갤러리 열기
- 화면 맨 위에 탭 줄(높이 40px): `🖼 Gallery` · `All` · `Krea 2` · `Moss` · `Z-Image` · `Anima` · `SDXL` · `Qwen 2.1` · `Qwen 2511` · `Flux 2 Klein` · 오른쪽 끝 `✕`
- 모델 탭 = 그 모델의 기존 갤러리(폴더 트리·이동·도구·Reuse·Send to 그대로)가 탭 줄 아래를 채움.
- 열면 현재 모델 탭이 선택됨 (`gal.onclick`, `showGal`).

## 2. All 탭 (`showAll`)
- 8개 모델 목록을 `GET <prefix>/gallery?subfolder=<기본 폴더>&limit=120` 으로 병렬 조회, `mtime` 최신순으로 합침. prefix·기본 폴더는 `GAL` 표:
  krea2 `/krea2_one` `one_krea2` · moss `/moss_one` `one_moss` · zimage `/z_image_turbo` `one_z-image` · anima `/anima_one` `one_anima` · sdxl `/sdxl_one` `one_sdxl` · qwen21 `/qwenimage21_one` `one_qwen21` · qwen2511 `/qwen2511_one` `one_qwen2511` · klein `/flux_klein` `one_flux2-klein`
- 웹이 모델별 저장 폴더 설정을 이미 읽고 있으면 그 값을 쓸 것.
- 위 줄: `All pictures` · 모델 필터 드롭다운(`All models` + 8개) · `표시 수 / 전체 수`
- 격자: `minmax(150px,1fr)`, 타일 비율 2:3, `object-fit:cover`, 왼쪽 위 모델 이름 배지. 120장씩, 아래 `Load more`.
- 타일 클릭 → 그 모델 탭으로 이동해 모델 갤러리의 큰 그림 뷰어로 열림 (Reuse / Send to / Delete 사용).
- 갤러리의 가리기(Privacy) 설정은 All 탭에도 적용되게 해 줄 것 (원노드 All 탭에는 아직 처리 코드가 없음).

## 3. 뷰어의 Send to (`SEND_TARGETS`, `sendControls`)
- 모델 드롭다운(Image Generation / Image Editing 묶음) + 기능 드롭다운 + `Send`. 대상 표는 `SEND_TARGETS` 그대로.
- 보내면 뷰어·갤러리를 닫고 대상 모델의 해당 모드로 이동.
- Klein은 inpaint/outpaint 소스를 둘 다 채움. Qwen 2.1/2511의 Outpaint는 `inpaintImage` + `paintSubMode:"outpaint"`.

## 4. 미리보기 아래의 Send to (`placeSend`, `shownResult`, `sendTo`)
- 모든 모델 화면에서 미리보기 아래의 기존 `Send to: →I2I …` 버튼 줄을 숨기고, 그 자리에 `Send to:` + 모델 드롭다운 + 기능 드롭다운 + `Send` (뷰어와 같은 컨트롤).
- 보내는 그림 = 지금 미리보기에 크게 보이는 결과 그림. 없으면 버튼에 `No picture to send`.
- 처리: 그림을 input으로 복사 → 대상 모델 상태에 `mode`, 대상 필드(+`paintSubMode`) 설정 → 대상 모델로 이동. 복사 중 버튼 `Copying…`, 실패 `Error`.
- 모델 드롭다운 기본값: 현재가 Krea 2면 Moss, 아니면 Krea 2.
- 대상 (`SEND_TARGETS`, 모델 8개 / 39개):
  - Krea 2: I2I, Identity, Upscale
  - Moss: I2I, Edit, Inpaint
  - Z-Image: I2I, Inpaint, RE-BG, ControlNet, Face Redraw, Upscale
  - Anima: Inpainting, Any Control, Depth Control, Upscale
  - SDXL: I2I, Inpaint, Outpaint, Upscale
  - Qwen 2.1: I2I, Edit, Inpaint, Outpaint, Upscale, Pose
  - Qwen 2511: I2I, Edit, Inpaint, Outpaint, Face, Angle, Upscale
  - Flux 2 Klein: I2I, Edit, Inpaint, Outpaint, Faceswap, Upscale

## 확인
All 탭 목록·필터·Load more, 다른 모델 그림 클릭 → 해당 탭 뷰어, Send to(미리보기 아래·뷰어 각각, 다른 모델로) 확인. 끝나면 결과를 알려 주세요.
