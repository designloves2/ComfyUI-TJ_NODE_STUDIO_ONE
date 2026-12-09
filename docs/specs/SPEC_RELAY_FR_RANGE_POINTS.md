# Face Refine range + join back, RunningHub points (after v1.78.0)

User order: add these to web and Canvers too. Do not commit or release yet.

## 1. Range
- Face Refine source card: "Start (sec)" (default 0) and "Length (sec, 0 = all)", step 0.5. State `frStart`, `frLength`; reset to 0 when a new source is chosen; changing them clears picked faces.
- Graph (`graph_builder_minimax.js` buildFaceRefineGraph): skip = round(frStart*24), cap = round(frLength*24).
  `H3FaceSelect` and `VHS_LoadVideo`: skip_first_frames = skip, frame_load_cap = cap. `VHS_LoadVideo.force_rate` = 24 when skip or cap, else 0.
- Face scan (`/h3_facerefine/scan`): same skip; frame_load_cap = the smaller non-zero of the memory cap and cap.
- Click picking without local: the click time must be inside the range, and `frame_index` counts from the range start.
- Multi-face chain: pass 2+ uses frStart = frLength = 0 (its source is already cut).

## 2. Join back (so the screen shows the whole clip)
- When a range is set, join: source[0:skip] + refined + source[skip+cap:] at 24 fps, audio = the source's own.
- The screen shows the joined clip. The gallery keeps both: the refined range and `<name>_full.mp4`.
- ONE STUDIO route: `POST /minimax_h3_one/splice` {source (input file), clip {filename, subfolder}, start_frame, frames, fps}
  -> {ok, filename, subfolder} or {ok, skipped} when the range is the whole clip.
- Without a local ComfyUI, join with the app's own ffmpeg. If the app cannot, show the range result and say so.

## 3. RunningHub points
- `POST /uc/openapi/accountStatus` {apikey} -> data.remainPoint (data.remainCoins is 0 on this account).
- ONE STUDIO route: `GET /tj_studio_one/runninghub/account` -> {ok, coins}. Key stays server side.
- Backend line when RunningHub is on: `☁ 백엔드: RunningHub · 남은 <n>P  ⇄`; idle refresh at most every 20 s; keep the last value if the call fails.
- LIVE (user): while a RunningHub task runs, re-read on every poll (5 s); read again when it ends (success, fail or cancel) and once more 8 s later. Update every visible backend line.

## Tested here
Range 0-10 s of a 30 s clip on RunningHub (240 frames, 83 s, 14.11 P). Join route: 725 frames with audio.
Not tested: a start above 0, the join triggered by the Generate button, multi-face chain with a range, face scan with a range.

## 4. Money notices
- Points < 1000: popup once per page "RunningHub 포인트가 부족합니다" / "남은 포인트가 <n>P입니다 (1000P 미만)." buttons "포인트 충전하기", "닫기"; backend line adds " ⚠ 충전 필요".
- Submit/poll error 416 / NOT_ENOUGH_WALLET: same popup every time, text "잔액이 모자라 작업이 접수되지 않았습니다.\n충전한 뒤 다시 생성하세요."
- Error 801 / 436: popup "RunningHub 구독이 필요합니다" / "API 사용은 유료 구독 계정에서만 됩니다.\n구독한 뒤 다시 생성하세요." button "구독 페이지 열기".
- Recharge: https://www.runninghub.ai/ko/vip-rights/9
- Subscribe: https://www.runninghub.ai/ko/vip-rights/2?defaultPlan=year_top&trackSource=nav_pricing
- Open in the system browser (desktop apps: the shell's external open, not an in-app window). RunningHub settings also show both links.
- The account route's `error` now reads "<code> <msg>".
- Do NOT add a 구독/미구독 label or select: the API does not report membership, and a manual pick was rejected by the user.

## 5. Account type (user)
- Show the account status `data.apiType` as is: account route adds `type`; backend line `☁ 백엔드: RunningHub · 계정 <type> · 남은 <n>P ⇄`. It is the key type, not the subscription state.
