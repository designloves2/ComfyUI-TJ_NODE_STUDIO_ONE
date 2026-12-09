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

## Decided with the user + what ONE STUDIO did (copy this exactly; web and Canvers apply it too)
Principle (user): with RunningHub on, the model setting is the RunningHub model. RunningHub's whole library can be picked, so more models than the local list. If the saved model is not on RunningHub, warn and send the user to the model settings to pick from the RunningHub list.
1. Server route `GET /tj_studio_one/runninghub/search?type=UNET|LORA|CHECKPOINT|GGUF&q=&page=` -> `{ok, total, hasNext, items:[{name, file, base, words, thumb}]}` (calls `/openapi/v2/resource/list`, size 30, key server side, 429 -> "검색이 너무 잦습니다. 1분 뒤에 다시 해 주세요."). `file` = `nodeModelName`.
2. Pick button: beside every model-file dropdown, only while RunningHub is on: small orange `🔎 RunningHub` button. Opens a modal "RunningHub 모델 고르기": type select (UNet / LoRA / Checkpoint / GGUF / "VAE / 텍스트 인코더"; the default follows the field label: lora -> LoRA, vae/clip/text encoder -> list, checkpoint -> Checkpoint, else UNet), search box (search on button/Enter and on type change only), result cards (thumbnail, name, file name, base model, `· 트리거: …`), "N개", "더 보기", "찾은 항목이 없습니다.", Esc / outside click closes. The list type filters names the app knows (its dropdown values + alias names) as you type and marks "RunningHub에 없음" (disabled).
3. Picking writes the file name into the SAME setting the dropdown holds (add an option "<name> (RunningHub)" if the dropdown lacks it, set it, fire input + change so the setting is saved). A model that exists only on RunningHub works with no local file.
4. Generate guard: before submit, every model field in the graph (`unet_name, model, vae_name, clip_name, clip_name1, clip_name2, lora_name, ckpt_name, model_name`, file name only) is checked against the known-missing list of the free check; if one is missing the run is stopped with: `RunningHub에 없는 모델입니다: <names>. 모델 설정에서 RunningHub 목록으로 골라 주세요.` Nothing is sent.
5. In an app with no ComfyUI the "known-missing" list does not exist: skip the guard for names that came from the picker, and keep the validation-error text from RunningHub for others.
Verified in ONE STUDIO (real): search 'turbo' LoRA 1748 found, 30 cards, pick wrote `Turbo-ANIMA-v4-29B.safetensors` into the Turbo LoRA setting and it was saved; the VAE list filter; RunningHub's validation accepts a found name and rejects a fake one (free probe); guard stopped a missing text encoder before sending. Not verified: a real render with a RunningHub-only model.

## Addendum (v1.80.1): text encoder / VAE typed names
RunningHub cannot search these, so in the list type, a typed file name that is not in the list shows a card "직접 입력: <name>" ("RunningHub에 있는지 확인한 뒤 사용합니다"). Clicking calls `GET /tj_studio_one/runninghub/exists?name=` (free probe: the name is placed in a CLIPLoader and a VAELoader of an unrunnable graph; `value_not_in_list` means missing) -> `{ok, exists}`. Exists -> fill the setting; not -> "RunningHub에 없는 이름입니다." Known RunningHub names to list by default: `ae.safetensors`, `qwen3vl_4b_bf16.safetensors`, `qwen3.5_9b_bf16.safetensors`.
Verified for real: a RunningHub-only Krea2 LoRA picked with the button and rendered (6.8 P, clean image).

## Addendum (v1.80.2): local and RunningHub keep their own model (user requirement)
Picking a RunningHub model must NOT overwrite the local setting. Keep two remembered values per model setting (`{local, rh}`); before the first pick store the current value as `local`; when the backend switches, save the current value under the old mode and restore the other mode's value into the same setting (fire input + change). Code: `web/shared/rh_models.js` `memKey`/`remember`/`swapMode`/`put(select,name,restoring)`. Verified: pick -> switch to local shows the original local value -> back to RunningHub restores the picked name.

## Addendum (v1.80.3): a picked RunningHub name must survive rebuilds
Bug found with real use: any rebuild of a model box (reload, Refresh Models, adding/deleting a LoRA row) showed "none" or reset the saved setting, because a RunningHub-only name is not in the local file list. Fix in ONE STUDIO: (1) remember every picked name with the list it belongs to (`{name: "diffusion_models"|"loras"|"text_encoders"|"vaes"|"checkpoints"}`); (2) while the backend is RunningHub, append the remembered names to the node's own model-list answer before the node sees it (central hook, not per node); (3) a LoRA/model box shows a remembered name even if it is not in the list; (4) on a backend switch restore the other backend's value, but if the box moved (a LoRA row was deleted) do not copy a stale RunningHub value into another row; going to local always restores a local value; (5) a search typed while an earlier search is still loading must run afterwards, not be dropped. Verified: reload, row delete, local<->RunningHub both ways, settings boxes (text encoder/VAE), H3.
