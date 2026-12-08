# 전달 — 이미지 화면의 에셋 불러오기 / 결과 에셋 등록

대상: 웹(AI-ONE-STUDIO), Canvers. 원노드 기준 파일은 이 저장소(GPL-3.0)에 있으며, 아래 동작·문구를 그대로 옮긴다.
에셋 API는 기존 `/tj_node/reflib`(같은 ComfyUI 서버)이고 서버 변경은 없다.

## 1. 이미지 입력에서 에셋 불러오기
- 이미지 노드의 입력 이미지를 갤러리에서 고르는 창 위쪽에 **`📦 Asset Library`** 버튼.
- 에셋 선택창: 제목 `Pick an image asset`, **`kind === "image"`만**, 1개 선택, 카테고리 칩 + 검색.
- 고르면 `/tj_node/reflib/file/{id}`를 받아 ComfyUI input에 `asset_{id}.{png|jpg|webp|gif|bmp}`로 `overwrite=true` 업로드하고, 갤러리에서 고른 것과 똑같이 그 칸에 넣는다.
- 범위: 이미지를 불러와 쓰는 모드(이미지 모델 8종, Vertex, 이미지 LLM 패널). 영상·음악 화면은 대상 아님.
- 원본: `web/shared/ui_image_gallery_picker.js` (`assetToInput`, `{assets:true}`).

## 2. 결과를 에셋에 등록
- 생성 결과의 Send to 줄에 **`📦 To Asset`** (title `Register this result in the Asset Library`). 이미지 모델 8종, Vertex, H3 Image Generator(최종 결과).
- 팝업 제목 `📦 Register in the Asset Library`. 두 칸: 왼쪽 큰 미리보기 + `{파일명} · {W} × {H}`, 오른쪽 입력.
  - `Name` (기본값: 파일명에서 확장자 제거), 아래 `In a prompt: @{이름}`
  - `Category` (서버 카테고리 목록. 마지막 선택 기억, 없으면 `etc`)
  - `Sub-category` (`sub-category (folder, optional)`, 같은 카테고리에서 쓰는 값을 추천)
  - `Tags` (`tag1, tag2`), `Note` (`memo (optional)`)
  - `Cancel` / `Register`. 결과가 없으면 `No result image yet — generate first.`
- **이름 중복**(대소문자 무시, 전체 에셋 대상): 입력 중과 Register 직전에 목록을 확인해 `⚠ The name "{기존 이름}" is already used (#{id}, {category}). Try "{제안}".`을 빨간색으로 표시하고 **등록하지 않는다**.
  - 제안: `Face19`처럼 번호로 끝나는 이름은 같은 앞글자 중 가장 큰 번호 + 1(`Face20`). 그 외에는 `_2`, `_3` …
- 저장: 업로드(name/category/subcategory) 후 태그나 메모가 있으면 `update`로 저장. 성공 문구 `Registered as #{id} in "{category}".` 후 약 1초 뒤 닫힘.
- **같은 그림**: 업로드 응답이 `duplicate: true`면 `update`를 하지 않고 `⚠ This picture is already registered as "{이름}" (#{id}, {category}). Nothing was changed.`를 표시한다.
- 원본: `web/shared/asset_register.js`.

## 확인 범위 (원노드)
- 크레아2에서 실제: 에셋 불러오기 → 생성 → 등록, 이름 중복 경고(`Face19`) → `Face20` 등록, 태그·메모·하위 카테고리 저장.
- 다른 이미지 노드는 버튼이 보이는 것만 확인. Vertex·H3 Image의 실제 등록은 안 함.
