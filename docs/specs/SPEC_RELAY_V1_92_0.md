# Relay v1.92.0 — unified UPSCALE tab (Image Studio ONE)

Copy the node; do not redesign. Source of truth: the files named below in ComfyUI-TJ_NODE_STUDIO_ONE at tag v1.92.0.
The ComfyUI server is shared: routes need no port (the server on this PC is already restarted).

## 1. New UPSCALE tab — `web/upscale/studio_upscale.js`
- Tab order: ... Flux 2 Klein | UPSCALE (after the model groups).
- Source image (upload / drag / gallery), method tabs: Kandinsky, VOSR, SeedVR2. ESRGAN and Refiner are SDXL-only and stay in SDXL.
- Graphs, defaults, metadata keys: `buildUpscaleTabGraph`, `DEFAULTS`, `META_KEYS` (copy the node ids and inputs as they are). Save prefix `one_upscale/UP`.
- Kandinsky: nodes `LoadKandinskyImageSR` (model, transformer_weights from object_info; compile_* false, attention "native"; hide them) and `KandinskyImageSRUpscale` (scale x1|x2|x4, creativity 0-8 default 4). A field is filled automatically only when exactly one file exists.
- Each method keeps its own result (`state.results[method] = {source, filename, subfolder, meta}`); it is shown only while its source equals the current source. Tabs with a result show " ●". Zoom / pan / compare bar are shared across the three (`shared/pan_zoom.js`, `view` argument of `createCompareView`), reset when the source changes.
- After a run: `POST /upscale_one/save_meta {filename,subfolder,meta}` and `/upscale_one/set_last_image`.

## 2. Gallery
- Category "Upscale" (folder `one_upscale`, routes `/upscale_one/{gallery,save_meta,update_meta,meta,open_folder,delete,copy_to_input}`), included in "All" and in the image picker. Reuse restores source + method + settings. The viewer shows the line made by `metaLine`.

## 3. Models
- UPSCALE mode removed from Krea 2, Z-Image, Anima, Qwen 2.1, Qwen 2511, Klein (mode bar and "Send to" entries; a saved mode "upscale" falls back to the model's default mode).
- SDXL keeps UPSCALE with only ESRGAN and Refiner (`web/sdxl/ui_upscale_sdxl.js`).
- Send to: every model picture can be sent to "Upscale" (the UPSCALE tab's source); SDXL also lists "ESRGAN / Refiner".

## 4. Install (only if the web installer installs custom nodes)
`tools/setup_kandinsky.py` + `tools/kandinsky_imagesr.patch`: clone kandinskylab/kandinsky-image-sr, pip install, patch (file dropdowns), download the model files. Credit it (MIT) in thanks / third-party notices.
