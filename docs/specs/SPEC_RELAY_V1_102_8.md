# v1.102.8 - Server security: what the web app and Canvers should know

Released as v1.102.8 (c87c9b9), needs a ComfyUI restart; ComfyUI on this PC is already restarted with it.
**Nothing has to be changed in the two apps.** Checked through both `serve.mjs` (config, ITDA gallery, thumbnails,
thinking levels): every call is answered as before.

Studio source: `request_guard.py` (new), `nodes.py`, `vertex_studio_backend.py`, `itda_studio_backend/`,
`ltx25_studio_backend/director/` (GPL-3.0: do not copy it into the apps).

## 1. Who may call the pack's routes
Every route of this pack (also with the `/api` prefix) answers 403 `{"ok": false, "error": "Requests from … are not allowed. …"}`
to a page of another web site. `/prompt`, `/queue`, `/view` and the other ComfyUI routes are not touched. Allowed are
- requests without `Origin` (programs; on GET also pictures and videos in a page),
- a page on this PC or the local network (`localhost`, `*.localhost`, private addresses, names without a dot),
- a page whose `Origin` name equals `Host` or `X-Forwarded-Host` (a public name needs https),
- the addresses in `allowed_origins` of `C:\AI\user\tj_reflib.json` (the same list as ComfyUI-TJ_NODE) and the one given to
  `--enable-cors-header`.

So keep doing what both `serve.mjs` do today: rewrite `Host` and `Origin` to ComfyUI's own. An app server that passes the
browser's `Origin` on, or a page that calls ComfyUI directly from a new public address, needs that address in the list.

## 2. Connect Custom keys
`/tj_shared/custom_llm/connect` keeps the key together with the server (scheme, host, port) of its `base_url`. Every later call
with another server goes out without a key. `localhost` and `127.0.0.1` count as two servers: send the same address in
`connect` and in `chat`. Basalt's key file works as before. A redirect to another server ends the request.

## 3. ITDA
- `POST /itda_studio_one/api/send_to_comfy`: `comfy_url` and `comfy_type` are ignored, the clip always goes into this ComfyUI's
  input folder (`relative` in the answer). The web app's `src/tools/itda/api.ts` still has the two fields; they can be removed
  the next time that file is edited.
- `POST /itda_studio_one/api/app_settings`: `gallery_dir` must be a folder inside ComfyUI's output folder ("" = default,
  `output/name` and `name` work too). Otherwise 400 `{"ok": false, "error": "The gallery must be a folder inside …"}`: show `error`.

## 4. LTX Director
`/ltx25_one/director/open_folder` is POST now (was GET). `analyze_character` checks its `base_url`: this PC, the local network
or https. Timelines read files from ComfyUI's input folder only.

## Result in the apps (2027-01-01)
Web v0.68.1 and Canvers v2.70.0 work with it unchanged. Not seen: real phone, RunPod and tunnel access (stand-in requests only).
