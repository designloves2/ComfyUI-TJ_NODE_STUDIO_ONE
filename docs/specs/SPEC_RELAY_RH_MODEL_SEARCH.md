# RunningHub model search (UNet / LoRA / text encoder / VAE) for apps with no ComfyUI

User order: apps that run with no local or remote ComfyUI need dropdown/search pickers for model files that exist on RunningHub.
Base spec (read it with `gh api "repos/designloves2/lookbook_app_rh/contents/docs/MODEL_SEARCH_SPEC.md?ref=design/web-mockup" -q .content | base64 -d`; private repo of the user, `gh` is logged in as designloves2).
Follow its sections 2 and 3 (server call, search modal, file-list modal, "변경됨" tag, LoRA rows). Do not copy its admin/user roles, NAS server or `/api/studio/*` routes: use this app's own server and settings.

## Verified here (real calls, 2026-12-09, no points used)
- `POST https://www.runninghub.ai/openapi/v2/resource/list`, header `Authorization: Bearer <key>` (this works), body `{resourceType, resourceName, current, size}`.
- `resourceType` UNET (2785 found), LORA (69276), CHECKPOINT (4705) return results. `CLIP`, `TEXT_ENCODER`, `VAE` return code 0 with total 0: NOT searchable. GGUF not tried.
- Put `data.records[].nodeModelName` into the workflow field (e.g. `Turbo-ANIMA-v4.safetensors`); show `resourceName` (can be null for LoRA, then show nodeModelName), `versions[0].baseModel`, `versions[0].triggerWords`.
- The key stays on the server. Rate limit about 20 per minute: search on button/Enter only, not per key press.
- Text encoder / VAE: no search. Use a list of known file names (the app's own defaults and what the user has used) with type-to-filter, plus free typing. To mark which names exist on RunningHub use the free check already in the node pack: `GET /tj_studio_one/runninghub/models` (validation probe, 0 points) or the same idea in the app's own server (loader node with the name wired into SaveImage so nothing runs). RunningHub only says how many exist (CLIP 407, VAE 170), never the names.

## Rules
- No hidden default models: an empty model field stays empty and the run says "설정에서 H3 모델을 선택하세요".
- Works with no ComfyUI at all (RunningHub only). Where a local list exists, keep it; the search is an extra.
- Real lookups while testing: a handful only.
