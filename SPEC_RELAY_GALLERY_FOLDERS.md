# SPEC_RELAY_GALLERY_FOLDERS — gallery sub-folders, left folder tree, move, full-window gallery, thumbnail slider, eye icon

For the web twin (`C:\AI\AI_One_Studio`). Server routes live in `nodes.py` / `gallery_tools.py` of this pack (same ComfyUI server → **no porting, only a ComfyUI restart**). Everything below is the node's behaviour (tested in the built-in browser, 2026-12-03). Canvers: not applicable (its gallery works differently; user decision 2026-12-03). Web ported it in web v0.27.0 (PORT_LEDGER rows 121-122).

## 1. Server (already on the shared ComfyUI; restart needed once)
All under `/tj_shared/gallery_tools/` (JSON, `{ok:true,...}` / `{ok:false,error}`):
| route | body / query | does |
|---|---|---|
| `GET folders` | `node_key`, `folder`, optional `kind=image\|video`, `exclude=a,b` | every folder of `output/` (depth ≤ 6, `metadata` / `_thumbs` / `thumbs` / `assets` / `pose` / `covers` … skipped) with a recursive media count. `kind` counts only that kind; `exclude` leaves those folder names (and what is inside) out of the count |
| `POST dir_make` | `{parent, name}` | creates a folder (name rule: no `\/:*?"<>\|`, not `.`/`..`, ≤ 100) → `{folder}` |
| `POST dir_rename` | `{node_key, folder, new_name, refs_root}` | renames; if the target exists the folder is merged into it; sidecar metadata, thumbnails, favorites, hidden-image keys and stitched-video clip lists follow |
| `POST dir_delete` | `{node_key, folder, mode:"merge"\|"trash", refs_root}` | `merge` = pictures move to the parent folder, folder removed; `trash` = folder goes to the 🧹 Tools → Trash (restorable) |
| `POST move` | `{node_key, files:[{filename,subfolder}], dest, refs_root}` | moves files (+ `metadata/<stem>.json`, thumbnails, favorites, hidden keys) into `dest`; a taken name becomes `<stem>_2` … → `{moved, skipped, dest, map}` |
`node_key` ∈ `klein, zimage, krea2, qwen2511, qwen21, sdxl_one, anima, moss, minimax_h3, ltx25, music`. The metadata folders stay hidden in the tree; they follow their picture, so moving folders in the file explorer keeps working.

## 2. Folder tree (new `web/shared/gallery_sidebar.js`)
`createGallerySidebar({tools, getSub, onSelect(tool,path), onChanged(), onToast(msg)})` → `{el, refresh, select, moveFiles, pickDestination, state, rerender}`.
- Left column, file-browser style: one entry per gallery, its real sub-folders under it (▸/▾), a count per folder, selected row highlighted.
- Top bar: `＋ Folder` (inside the selected folder), `✎` rename, `🗑` delete, `↻` refresh (reloads folder list + counts + gallery). Rename / delete are disabled on the gallery's own root folder.
- Delete asks: **Merge into "<parent>"** (keep pictures) / **Delete the folder and all N files** (→ Trash) / Cancel. Own in-page dialogs (no `confirm()` / `prompt()`: embedded browsers answer cancel).
- **Move to…** dialog: folder tree to choose the destination + `＋ New folder & move` (creates inside the chosen folder and moves at once) + `Move here`.
- Drag: tiles are `draggable`; drop on a tree row moves them (MIME `application/x-tj-gallery-files`). Dragging a ticked tile drags all ticked tiles.
- **Width**: drag the right edge (purple line on hover), 150–640 px, one width for every gallery, localStorage `tj_gallery_tree_w`, event `tj-gallery-tree-width`.
- Tool shape: `{id, label, nodeKey?, hide?:[folder names], countKind?:"image"|"video", children?:async()=>[{name,path,children}]}`. `nodeKey` = manageable output tree; `children` = read-only tree (INPUT / OUTPUT); neither = plain entry (H3 Frames, Vertex).
- H3 trees hide `frames`, `_latent_checkpoints`, `_manifests`; H3 image gallery / picker count `image`, H3 and LTX video galleries count `video` (the folder also holds the other kinds and the extracted frames, so the plain total was misleading).

## 3. Where it is wired
- Unified picker `web/shared/ui_image_gallery_picker.js`: the top tool tabs and the INPUT/OUTPUT folder `<select>` are gone — the tree is the left column; INPUT / OUTPUT are read-only trees (`/tj_shared/gallery_folders`); tool entries got `nodeKey`; **☑ Select** in the top row ticks pictures → `📂 Move to…`; box is the whole browser window (100vw × 100vh); clicking outside no longer closes it (✕ / Esc only). `toolGalleryUrl(tool, offset, limit, sub)` takes the folder picked in the tree.
- Image galleries (Krea2 `krea2/ui_gallery_krea2.js`, `zimage/ui_gallery.js`, `klein/ui_gallery_klein.js`, `qwen2511/ui_gallery_qe2511.js`, `qwen21/ui_gallery_qwen21.js`, `sdxl/ui_gallery_sdxl.js`, `anima/ui_gallery_anima.js`, `moss/ui_gallery_moss.js`): `activeSub` + `rootSub()`; `getGallery({subfolder: activeSub || rootSub()})`; `📂 Move to…` button next to the bulk-delete button (shown when pictures are ticked in the existing Select mode); tile `draggable` + `dragstart`; body = row [tree | right column]; `show()` resets `activeSub` and refreshes the tree.
- H3 Image gallery `minimax/ui_gallery_minimax_images.js` (the Video-frames picker tab ignores the tree folder), H3 video gallery `minimax/ui_gallery_minimax.js`, LTX `ltx25/ui_gallery_ltx25.js`: same; the video galleries got their own **Select** (ticks clips, separate from the stitch / post picks; `✓` badge) + `📂 Move to…`, `listVideos(activeSub || saveSubfolder || SUBFOLDER)`, and `mountGalleryLayout` (Grid/Masonry + slider). Stitched / post results still go to the gallery's own root folder. Not moved with a clip: its extracted last frame in `frames/`.
- Not done: Vertex gallery, MusicMaker playlist (different structures).

## 4. Full-window gallery (new `web/shared/fullscreen_overlay.js`)
`fullscreenOverlay(ov, root)` — called right after `root.appendChild(galleryOv.el)` in every node: when the overlay's `style.display` leaves `none` (MutationObserver) it is moved to `<body>`, `position:fixed; inset:0; width/height 100vw/100vh; border-radius:0`; the overlay keeps its own z-index (9997 / 9998) — the big-picture viewers and dialogs (10000+) must stay above it; `data-tj-node` / `data-tj-theme` are copied from the node root; the overlay carries `data-tj-gallery-open` while shown.
**Keys**: `P` / `p` over a node opens that node's gallery (clicks its button whose title starts with `Gallery`); ignored while typing, with Ctrl/Alt/Cmd, or when a gallery is open; the key is swallowed only when it opened one (ComfyUI's own P = pin still works elsewhere). `Esc` closes (each node's existing handler).

## 5. Thumbnail size slider (in `web/shared/gallery_layout.js`)
`🔍` range slider (80–480 px, step 10) before the Grid/Masonry button in every gallery that calls `mountGalleryLayout`. One value for all galleries, saved at once (localStorage `tj_gallery_thumb`, event `tj-gallery-layout`), applied to Grid and Masonry as `repeat(auto-fill, minmax(<px>px, 1fr))`. Never set → each gallery keeps its own default. Exports `getThumbSize()`, `THUMB_MIN/MAX`.

## 6. Eye icon (`web/shared/ui_sensitive_media.js` + each node gallery's big-picture eye)
Glyphs: **visible = `◍`** (click hides), **hidden = `◯`** (click reveals) — replaces `👁` / `⊘`; `◯` is drawn at ×0.832 of the font size so both are ~17 px wide at 20.6 px. Tile eye grows with the tile: `attachSensitiveToggle` sets `cell.containerType="inline-size"`, button `clamp(18px, 13cqw, 52px)`, font via CSS var `--tj-eye-fs: clamp(11px, 7cqw, 30px)`. Same glyphs in the 10 per-node big-picture eye buttons and H3/LTX player eye.

## 7. Tested / not tested
Tested (node, built-in browser): picker tree + create folder + Select + Move + new-folder-and-move + merge back; Krea2 gallery tree + move; all 7 other image galleries open with tree + tiles; H3 image gallery (tree, counts 98); H3 video + LTX galleries open (tree, Select, slider); video clip move + metadata + thumbnail follow (server) and merge back; thumbnail slider (both layouts, persisted); P / Esc; eye glyph sizes; tree width drag. Not tested: dragging tiles onto a folder with a real mouse, moving in the H3/LTX video gallery through the UI, rename with many files, delete → Trash restore, Vertex.
