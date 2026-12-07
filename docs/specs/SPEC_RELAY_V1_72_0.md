# SPEC_RELAY_V1_72_0 — Register a RefMod from a gallery, from disk or from the asset library

For web (AI_One_Studio) and Canvers. Browser-side only; no new server routes, no restart. Source: ComfyUI-TJ_NODE_STUDIO_ONE v1.72.0.

## Why
Registering a mod only from library assets forced the user to register twice. Gallery and disk files now go straight into the mod and are **not** added to the library.

## Files
- `web/minimax/refmod_create.js` (port exactly, strings included): `extOf`, `kindOfFile`, `blobOf`, `stage`, `thumbBlob`, `collectPreviews`, and in `openRegisterDialog`: `paintChosen`, `addSources`, the `sources` row, the `chosen` strip.
- `web/shared/reflib_gallery_import.js`: option `pick(rows)` — title "🖼 Pick from a gallery", button "Use selected", no category/sub-category inputs, nothing is registered; each row gets `url` (the /view URL). Use your own gallery picker with the same tabs (image galleries incl. INPUT/OUTPUT, INPUT/OUTPUT Video, H3 Video, MusicMaker playlist), multi-select, in a pick-only mode.

## Behaviour
1. Row above the library list: `🖼 From gallery / playlist`, `📁 Upload from disk` (accept image/*,video/*,audio/*, multiple), text "or tick library assets below".
2. Selected strip (all sources mixed): icon + name, ✕ to remove; video/audio have "in s" / "out s" number inputs (empty = whole file). Must not collapse on small screens (flexShrink 0, max height ~96px, scroll).
3. Limits unchanged: 16 images, 8 videos, 1 audio; over-limit or unsupported files are skipped with a note.
4. Item ids: library = asset id, gallery = `g:<type>/<subfolder>/<filename>`, disk = `f:<name>:<size>`. Upload to ComfyUI input as `refmod_src_<sanitized id><ext>`.
5. Previews for gallery/disk items are made in the browser: image → ≤512px jpg, video → jpg of the frame at 0.2s, audio → the file itself. Library items keep using the library thumbnail.
6. Dialog description: "Take images / videos / one audio from a gallery, from disk or from the asset library and save them as a reusable reference (gallery and disk files are not added to the library). In / out seconds trim videos and audio; empty = the whole file."

## Verified in the node
Registered one mod from a gallery video + a playlist track + a disk image + a library image; previews saved; library asset count unchanged (87). Not verified: the OS file chooser itself (files were injected by script), a real render with the mod.
