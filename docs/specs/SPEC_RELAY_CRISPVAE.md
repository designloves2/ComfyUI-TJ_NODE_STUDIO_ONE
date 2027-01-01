# CrispVAE - the default video decoder of MiniMax H3

User's order (2027-01-01): CrispVAE is the default, without it the official VAE decodes, and it is chosen in the model part of
the settings. The installers get the pack too. Order of work: studio (done) -> web -> Canvers, one at a time.

Studio source, copy from there: `nodes.py` `TJH3VideoDecode`, `web/minimax/graph_builder_minimax.js` `decodeVideo`,
`web/minimax/ui_app_settings_minimax.js` `decoderOptions` / `crispStatus` / `h3ModelTab`, `web/minimax/core_minimax.js`,
`web/minimax/api_minimax.js`, `runninghub_backend.py` `adapt_graph`, `install_requirements.bat` / `.sh`.

## 1. Server (nothing to port)
`TJH3VideoDecode` is already registered in the ComfyUI of this PC. Inputs `samples` (LATENT), `vae` (VAE, the official Video VAE),
`decoder` (STRING). Output IMAGE. It decides when it runs:
| `decoder` | Decoder |
|---|---|
| `""` | CrispVAE (INT8 file first) when the pack and a file are there, otherwise `vae` |
| `"official"` | `vae` |
| a file name from `models/vae` | that CrispVAE file; if it is gone, like `""` |

`vae` also decodes when the clip needs more VRAM than the card has, and when CrispVAE raises an error. Stop still stops.
The app must not repeat any of these checks.

`GET /minimax_h3_one/config` returns `video_decoder`, the same key is saved by POST.
`GET /minimax_h3_one/node_availability` has `TJH3VideoDecode` and `MiniMaxH3CrispVAELoader`.

## 2. Graph
```js
function decodeVideo(samples, vae, decoder, avail) {
  return has(avail, "TJH3VideoDecode")
    ? { class_type: "TJH3VideoDecode", inputs: { samples, vae, decoder: decoder || "" } }
    : { class_type: "VAEDecode", inputs: { samples, vae } };
}
```
It replaces `VAEDecode` in the five places that decode an H3 **video** (studio line = function):
1. `buildClipGraph` `g[N.decode]`
2. and 3. `addH3LastStep` `g[N.hrDecode]`, both (Postprocess > Latent Upscale (Use H3)); `ppH3State` has to pass `videoDecoder`
4. `buildFaceRefineGraph` `g[N.decode]`
5. `buildTaoMate` `add("decode", ...)`; `taomateParamsFromState` has to pass `videoDecoder`

Do not touch: the Image Generator (T2I, R2I), Character Sheet, LTX 2.5, every image model. Node ids stay the same. Encoding and
conditioning stay on the Video VAE. An old server without `TJH3VideoDecode` gets `VAEDecode`, as before.

RunningHub does not have the node. Before a graph goes there:
```python
if node.get("class_type") == "TJH3VideoDecode":
    node["class_type"] = "VAEDecode"; node["inputs"].pop("decoder", None)
```
In the studio this is in `adapt_graph`, right after the pass-through nodes. Apps with their own RunningHub code need it there as
well. It must not mark the job as "local only".

## 3. State and setting
- State key `videoDecoder`, default `""`. Config key `video_decoder`. Loaded like `vaeVideo`, saved with Save All.
- Settings > H3 Model > "Text Encoder & VAEs": two video VAE fields next to each other (the user asked for two), Audio VAE in its own
  row below them. All three have the search box.
  - Left, label `Video VAE 1 · Official — encode, and decode without CrispVAE`: the existing `vaeVideo` field. Files whose name
    contains `crispvae` are left out of this list (they cannot encode), unless one is the stored value.
  - Right, label `Video VAE 2 · CrispVAE — fast decode`: `videoDecoder`. Options in this order:
    1. `""`: `Automatic — CrispVAE`; when the pack or the file is missing `Automatic — CrispVAE not installed, Video VAE 1 decodes`
    2. every file of `vaes` whose name contains `crispvae` (any case), value and text = file name
    3. `"official"`: `Off — Video VAE 1 decodes`
    4. a stored file that is not in the list: `<name> (not found)`
- Line under the two: `CrispVAE decodes 2.3–2.5x faster with nearly the same picture. Clips too big for your VRAM and RunningHub use Video VAE 1.`
  When something is missing, added: ` Not installed: <list>.`, the list joined with ` and ` from
  `the ComfyUI-H3-CrispVAE pack (run install_requirements)` and `minimax_h3_crispvae_int8_convrot.safetensors in models/vae`.
  (In an app with its own installer, name that file instead of `install_requirements`.)

## 4. Installers
`https://github.com/dheeai/ComfyUI-H3-CrispVAE` (GPL-3.0, folder `ComfyUI-H3-CrispVAE`, the Manager's name is
`comfyui-h3-crispvae`), installed when missing and updated with `git pull --ff-only` like the other packs. No pip packages.
In `install_requirements.bat`: `REPOS[36]`, `COUNT=37`, `ALT[36]`. Raise the count in your own list too. `.bat` files: ASCII only.
The model is **not** downloaded, the installer names it in a comment and in its final text:
`minimax_h3_crispvae_int8_convrot.safetensors` (1.6 GB) -> `models\vae`, https://huggingface.co/indhic-ai/MiniMax-H3-CrispVAE
(MiniMax H3 Community license). Notices file: node pack GPL-3.0 and the model license. Do not copy code out of the pack.

## 5. Measured here (RTX 5060 Ti 16GB, INT8 file)
| Clip | Video VAE INT8 | CrispVAE |
|---|---|---|
| 1280x736, 124 frames | 19.4 s | 7.6 s |
| 1280x736, 243 frames | 37.9 s | 14.9 s |
| 1088x1920, 243 frames | 81.2 s | 35.0 s |

1312x2272, 243 frames also runs (50 s). The picture is close to the Video VAE's, fine patterns differ slightly.

## 6. Check
Graph with the node / without it / `official`, RunningHub conversion, saving and reading the setting, one short real video
(the ComfyUI log says `[TJ H3] decoded with CrispVAE (...)`). On this PC the pack and the file are already installed.
Before testing Save All, write down the stored values and put them back: a browser with other model choices sends those too.
