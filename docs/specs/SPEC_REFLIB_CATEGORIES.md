# SPEC_REFLIB_CATEGORIES — user-managed Asset Library categories (add / rename / delete / reorder)

Request from the STUDIO_ONE session (2026-12-02, user request: "Asset 왼쪽 메뉴 하단에 카테고리 관리 버튼,
카테고리 추가/수정/삭제/정렬").

Today the categories are fixed in **ComfyUI-TJ_NODE** `nodes/reflib/library.py:25`
`CATEGORIES = ("character", "background", "prop", "music", "voice", "video", "etc")`, checked by `check_category()`
(library.py:112), used as the first folder of every asset file (`<category>/<sub>/<id>_<name><ext>`) and of its
thumbnail (`_thumbs/<category>/<id>.jpg`, library.py:539), returned by `/info` (routes.py:68 `"categories"`) and used
as a COMBO in the reflib node (nodes.py:81) and as a sort order (nodes.py:42).

## Part A — ComfyUI-TJ_NODE (owner: ComfyUI-TJ_NODE session)

1. **Storage**: an ordered category list kept by the library (e.g. table `categories(name TEXT PRIMARY KEY, pos INTEGER)`
   in the same DB, or `categories.json` in the library root). First run seeds it with the 7 current names in today's order.
   `CATEGORIES` stays as the seed/default only; every reader uses a function `categories()` instead of the constant.
2. **Name rule**: lower-case, `[a-z0-9_]`, 1–32 chars (folder-safe; reuse `safe_part` rules). Unique.
3. **`etc` is fixed**: cannot be renamed or deleted (fallback for deletes and for unknown categories). It can be moved.
4. **`check_category()`** validates against `categories()`.
5. **Routes** (all `{ ok, categories: [{ name, count }] }` on success, `{ ok:false, code, detail }` on error):
   - `GET  /tj_node/reflib/categories` → ordered list with asset counts.
   - `POST /tj_node/reflib/categories/add` `{ name }` → appended at the end. Codes: `BAD_NAME`, `EXISTS`.
   - `POST /tj_node/reflib/categories/rename` `{ name, new_name }` → every asset of it gets the new category; files
     and thumbnails move from `<name>/…` to `<new_name>/…` (same move logic as `update_asset`, rollback on error).
     Codes: `MISSING`, `EXISTS`, `BAD_NAME`, `FIXED` (etc).
   - `POST /tj_node/reflib/categories/delete` `{ name, move_to }` → when the category has assets they are moved to
     `move_to` (default `etc`) first, then it is removed. Codes: `MISSING`, `FIXED`, `BAD_TARGET`.
   - `POST /tj_node/reflib/categories/order` `{ names: [...] }` → must be exactly the current set; saves the order.
6. **`/info`** keeps returning `"categories"` (now the ordered dynamic list) so existing clients keep working.
7. **reflib node** (nodes.py:81 COMBO, nodes.py:42 order): use `categories()`; a node saved with a deleted category
   should fall back to `etc` rather than fail validation (or keep the old string accepted with a warning — your call,
   tell us which).
8. Bundles (bundle.py): importing an entry whose category does not exist → create it (or map to `etc`; say which).

Please reply with the final route names / codes and the commit, and whether a ComfyUI restart is needed.

## Part B — STUDIO_ONE (this repo, done after Part A lands)

- `web/shared/reflib_api.js`: `CATEGORIES` becomes a live list loaded from `/categories` (fallback to the old 7 on
  `UNREACHABLE`); helpers `reflib.categories/addCategory/renameCategory/deleteCategory/orderCategories`.
- `web/shared/reflib_browser.js` (Asset tab, left category column): a **⚙ Manage categories** button at the bottom.
  Dialog: list in order with asset count; ＋ Add (name field); per row ✎ Rename, 🗑 Delete (asks where to move its
  assets when count > 0), drag handle / ▲▼ to reorder; `etc` shows a lock and no rename/delete. Changes apply at once
  and redraw the category column, the edit form's Category select, the picker chips (`reflib_picker.js`) and the
  gallery import select (`reflib_gallery_import.js`).
- Web twin / Canvers: tell them after it is verified on the node (same server routes, their UI needs the same list).
