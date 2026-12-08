# 전달 v1.78.0 — 이미지 화면의 Asset 탭, 갤러리 창 안의 에셋 라이브러리

대상: 웹(AI-ONE-STUDIO), Canvers. `SPEC_RELAY_ASSET_IO.md` 1절(갤러리 창 위쪽 `📦 Asset Library` 버튼 + 별도 선택창)을 **이 문서로 대체**한다. 서버 변경 없음.

## 1. 갤러리 창 안에 에셋 (버튼은 하나)
- 이미지 입력 칸의 버튼은 기존 갤러리 버튼 **하나만**. 에셋 전용 버튼과 별도 팝업은 두지 않는다. 기존 `📦 Asset Library` 상단 버튼과 `Pick an image asset` 선택창은 이미지 화면에서 없앤다.
- 갤러리 창 왼쪽 메뉴 **맨 위**(폴더 트리 위, 구분선): `📦 Asset Library`(이미지 에셋 전체 개수), 그 아래 들여쓰기 `📁 <카테고리>`(이미지가 있는 카테고리만, 이름순, 개수).
- 선택하면 같은 격자(썸네일 크기·Grid/Masonry 그대로)에 `/tj_node/reflib/assets?kind=image` 결과를 표시. 타일 아래 에셋 이름, 툴팁 `이름 (#id, 카테고리)`.
- 에셋 화면에서만 검색 칸 `Search name or tag…`. 폴더 버튼(＋Folder/✎/🗑), ☑ Select, ⚡ Cache는 에셋 화면에서 비활성·숨김.
- 하단 `N assets` / `No image assets here.` / 실패 `Asset Library is not reachable (ComfyUI-TJ_NODE).`
- 타일 클릭 → input에 `asset_{id}.{ext}` 업로드(overwrite) 후 칸에 넣고 창 닫기.
- 처음 열 때 선택은 기존과 같다(갤러리). 영상·음악 화면에는 넣지 않는다.
- 원본: `web/shared/ui_image_gallery_picker.js` (`ASSET_TOOL`, `showAssets`, `loadAssets`).

## 2. 이미지 화면의 Asset 탭
- 이미지 모델 8종과 Vertex의 모드 탭 **맨 앞**에 `Asset`. 누르면 작업 화면 대신 에셋 라이브러리 화면, 다른 모드를 누르면 복귀(모드 값은 바꾸지 않음).
- **이미지 관련만**: 목록은 `image`·`set` 에셋만, `+ Add`에서 Video/Audio 제외, 갤러리에서 가져오기도 이미지 탭만, 비어 있는 music/voice/video 카테고리 숨김.
- 원본: `web/shared/asset_tab.js`, `web/shared/reflib_browser.js`(`imageOnly`), `web/shared/reflib_gallery_import.js`(`imageOnly`).

## 확인 범위 (원노드)
- 크레아2에서 갤러리 창의 에셋 선택 → 입력 칸에 들어가는 것 확인. Asset 탭은 9개 노드에서 확인(이미지만 표시).
- 다른 노드의 갤러리 창 안 에셋 선택은 같은 코드라 따로 열어 보지 않음.
