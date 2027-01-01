# CHANGELOG — ComfyUI-TJ_NODE_STUDIO_ONE

---

## v1.103.1

Restart ComfyUI.

- **CrispVAE is removed.** It leaves faint horizontal lines every 128 pixels, a limit of the decoder itself. In all 19 test clips they measured stronger than with the normal Video VAE, and with Split Sigma they are easy to see on coats and sleeves. MiniMax H3 decodes with the normal Video VAE again, as in v1.102.8.
- **Settings > H3 Model has one Video VAE field again**, and `install_requirements` no longer installs ComfyUI-H3-CrispVAE. If you installed it with v1.103.0 you can delete `custom_nodes/ComfyUI-H3-CrispVAE` and `models/vae/minimax_h3_crispvae_int8_convrot.safetensors`.

## v1.103.0

Run `install_requirements` again, then restart ComfyUI.

- **MiniMax H3 decodes 2.3-2.5x faster.** The step that turns the finished latent into frames uses CrispVAE ([ComfyUI-H3-CrispVAE](https://github.com/dheeai/ComfyUI-H3-CrispVAE)) by default: 10 seconds at 1088x1920 take 35 s instead of 81 s on an RTX 5060 Ti 16GB, with nearly the same picture. Put `minimax_h3_crispvae_int8_convrot.safetensors` (1.6 GB) from [indhic-ai/MiniMax-H3-CrispVAE](https://huggingface.co/indhic-ai/MiniMax-H3-CrispVAE) in `models/vae`. It applies to every H3 video: generation, Split Sigma, Face Refine, and the H3 and TaoMate upscales. The image modes stay as they are.
- **Without CrispVAE nothing changes.** If the pack or the file is missing, if a clip needs more VRAM than the card has, if CrispVAE fails, or on RunningHub, the normal Video VAE decodes.
- **Two video VAEs in the settings.** Settings > H3 Model: "Video VAE 1 · Official" encodes, and decodes without CrispVAE; "Video VAE 2 · CrispVAE" is the fast decoder: Automatic (default), one CrispVAE file, or Off.
- **The installers know the new pack.** `install_requirements` installs and updates ComfyUI-H3-CrispVAE. The model file is not downloaded.

## v1.102.8

Restart ComfyUI. Security: a review of every server route of this pack.

- **Other web sites cannot use this pack's server routes.** A page open in the same browser could send requests to ComfyUI on this PC when ComfyUI runs with `--enable-cors-header`. They are refused now, and so is a site whose name was pointed at this PC. The ComfyUI page itself, another PC or a phone on the network, RunPod or a tunnel over https, and the web apps work as before. To use the pack from a page at another address, add it to `allowed_origins` in `tj_reflib.json` in ComfyUI's user folder, for example `{"allowed_origins": ["https://studio.example.com"]}`.
- **An API key goes only to the server it was entered for.** The key of Connect Custom was sent to whatever address the next request named, and along with a redirect to another server.
- **LLM addresses are checked everywhere.** LTX Director's image analysis and the Vertex proxy address follow the rule Connect Custom had: this PC and the local network, or https. The metadata address of cloud machines is refused.
- **The gallery folder of ITDA stays inside the output folder.** The setting accepted any folder, and the gallery then served the files in it. A folder outside that was set earlier keeps working.
- **ITDA no longer sends clips to another address.** "Send To ComfyUI" had an unused option for a separate ComfyUI server; it writes into this ComfyUI's input folder, as it always did in the node.
- **Timelines and node outputs read only ComfyUI's own folders.** LTX Director and the output slots of the nodes opened whatever file path a workflow or a request named. Motion guide videos with a full path outside the input folder have to be added to the timeline again.
- **Opening a folder takes a click.** LTX Director's "Open" worked on a plain link, and the Vertex folder button starts the file manager directly.

## v1.102.7

Restart ComfyUI.

- **Choose how much the model thinks.** The Thinking setting (all LLM calls, every node; still off by default) now also lists the levels of the chosen model, for example low / high / xhigh for qwen4 on Basalt. They are read from the model's own server (OpenRouter, Connect Custom), since every model has other ones; a model that does not have the chosen level uses its default. Local GGUF and ComfyUI Native models stay at off / on.
- **Thinking gets room.** With Thinking on, OpenRouter and Connect Custom calls get more output tokens and more time, and an answer that was used up by thinking says so instead of "returned no text".
- **The two LTX instructions in the MiniMax H3 settings are visible.** Their boxes looked empty, and typing into one replaced the text that was there.
- **Other programs can use Basalt while it has left the GPU.** The Basalt switch paused the whole server, so a coding agent or any other program got error 503 until it was woken. Now only the model is unloaded: a request from another program loads it again at once, and the next generation unloads it again. If that happens in the middle of a generation, both share the VRAM for a while. A Basalt paused by someone else is left paused.
- **The image models save only what changed on that screen, too.** Save All in the settings of all nine image models sent every value the screen was holding, so a tab opened earlier could put old settings back. It now works like MiniMax H3 and LTX 2.5 since v1.102.6, and says so when ComfyUI did not answer.
- **Saved settings that a new node did not show.** The node started with its built-in value, and Save All then wrote that over the saved one: the LLM instructions of LTX Upscale and the Turbo LoRA strength (MiniMax H3, LTX 2.5), the distilled LoRA switch and strength (LTX 2.5), the negative prompt (Flux 2 Klein, SDXL, Moss), prompt suffix and loading mode (SDXL), the SAM3D model file (Qwen 2.1), "Analyze images: all at once" (MiniMax H3, LTX 2.5), and the output switch (Krea 2).
- **Two settings of the web app come back after saving.** The server stored the output switch of SDXL and "max consecutive hits" of MiniMax H3, but never returned them, so a new page showed the built-in value.
- **Save & continue stays when saving failed.** Image Studio ONE moved on to the next tab even if nothing was saved.
- **The OUTPUT tab shows every saved folder.** Models that had not been opened yet had an empty field.

## v1.102.6

Refresh the browser. No restart.

- **A tab left open no longer puts old settings back.** Save All in the MiniMax H3 and LTX 2.5 settings, and every pick in the LLM window of Prompt Edit, sent all the values that screen was holding. If the LLM address, a model or anything else had been changed somewhere else since (another tab, the web app, another node), the old one came back. Only what was changed on that screen is saved now.
- **Save All says when nothing was saved.** It showed "✓ Saved!" even when ComfyUI did not answer. If the settings could not be read when the node was made, the first click reads them, and saving needs a second one.

## v1.102.5

Restart ComfyUI.

- **The Basalt switch tells what it is doing.** Unloading, unloaded while ComfyUI works, loading again in N seconds, loading, loaded: sent as the websocket event `tj_local_llm_idle`, in the same form as the main pack's Local LLM idle mode. ComfyUI-TJ_NODE shows it as a line at the bottom of the ComfyUI page, and the web apps can show the same line. `GET /tj_shared/basalt` has the current one in `line`.

## v1.102.4

Restart ComfyUI.

- **Works together with "Local LLM idle mode" of ComfyUI-TJ_NODE.** That mode unloads Basalt, LM Studio and Ollama before every job of ComfyUI and loads them again 60 seconds after the last one. Prompt Enhance and translation on Basalt within those 60 seconds answered "HTTP 503: the server is paused". The model is now loaded again right away for them.
- **No second model beside a local LLM that writes for long.** The same mode looks at ComfyUI's queue only, so it loaded Basalt again in the middle of a GGUF, native or other local LLM call of these nodes. It waits until the call is over now. Nothing changes without that mode.

## v1.102.3

Restart ComfyUI.

- **Freeing memory while a local LLM writes no longer closes ComfyUI.** With a ComfyUI Native model, models being unloaded in the middle of Prompt Enhance, Image to Prompt or the MusicMaker LLM (the Free memory button, another app on the same server) ended the whole server. ComfyUI's clean-up now waits until the LLM is done, and an LLM waits for a clean-up that is under way. The same goes for GGUF models.
- **"Basalt does not answer" just after a start of ComfyUI.** ComfyUI can stand still for several seconds then, which used up the 5 seconds Basalt was given. It is asked once more now.

## v1.102.2

Restart ComfyUI.

- **A translation nobody waits for any more is dropped.** A translation waits while a picture or video is being made. When its page was closed or reloaded in the meantime it still ran afterwards and loaded the LLM for nothing.
- **Turning the Basalt switch off no longer breaks Prompt Enhance and translation on Basalt.** The API key file was used only while the switch was on, so they answered "HTTP 401: missing or wrong API key" until a key was typed.

## v1.102.1

Restart ComfyUI.

- **Local LLM calls of the web apps in cloud mode follow the Basalt rule too.** New route `POST /tj_shared/custom_llm/chat`: an app server that keeps its own LLM settings sends its Connect Custom call (text or pictures, model, temperature, Thinking) through this pack, so it waits its turn on the GPU, Basalt leaves or comes back as needed, and Basalt's key file is used. The nodes themselves work as before.

## v1.102.0

Restart ComfyUI.

- **A local Basalt LLM server leaves the GPU when these nodes need it.** New Basalt row in the LLM settings of every node (off by default, one shared setting): address and path of its API key file. Before a generation of one of these nodes, and before their local GGUF or native LLM calls (Enhance, picture analysis, translation, MusicMaker), Basalt finishes the answer it is writing, unloads its model and refuses new requests; one minute after the last job ComfyUI unloads its own models and Basalt takes requests again. With Auto Enhance on Basalt the order is: write the prompt, translate it (when the Translation LLM is Basalt too), unload, generate. Nothing else unloads it: other workflows and apps that do not mark their requests (header `X-TJ-Node` or `?tj_node=1`) leave it alone, and Open Router and RunningHub jobs do not need the GPU. If Basalt is still writing after 90 seconds the job does not start and says why. Connect Custom calls to the same address use the key file too, so no key has to be typed there. The row is shown only on a PC where Basalt answers at `http://127.0.0.1:8080` (or once it is switched on; for another port set `url` in `config_basalt.json`). Only the path of the key file is stored, never the key, and only an address on this PC is accepted.
- **H3, LTX 2.5 and Translation settings no longer pick the first GGUF file.** With no Local GGUF model chosen, the first file of the list was shown, and in the H3 and LTX settings also saved. The box now says "choose a model", also when the chosen file is gone.
- **Translation settings show the result of Connect & test.** The panel was drawn again at once and the result was gone.
- **No "Unsaved changes" question after the Thinking or Basalt switch.** Both save by themselves.

## v1.101.4

Refresh the page.

- **ComfyUI Native lists safetensors models only.** The LLM and Translation settings of every image model, the H3 Image LLM tab, LTX 2.5 and MusicMaker mixed GGUF files into the Native list. GGUF files stay under Local GGUF.
- **Model lists are always current.** They were read once per page, so a file added later stayed invisible until a reload. An open settings window now picks up added and removed files by itself.
- **No model is chosen for you.** The first file of the list used to be selected and saved. The box now says "choose a model", and Write / Enhance / Refine ask for one instead of starting.
- **Saved LLM settings are no longer overwritten on a slow page load.** When the server needed more than 3 seconds to answer, opening the settings could replace the saved model with the first one of the list.
- **Documentation.** README and the manual now match v1.101.3: UPSCALE tab, Next Gen, Free memory, Film Grain, Motion Smooth, AnyFlow2 and Split Sigma are described, removed options are gone, and the manual has new pages for Image Studio ONE, Ideogram 4.6 and Vertex Image. No code change.

## v1.101.3

Refresh the page.

- **Videos that left the screen no longer hold up file transfers.** The source clip in Postprocess, Face Refine and LTX Upscale, the reference clips and the Asset Library video were rebuilt on every redraw without closing the old request. A few half-read large videos stop ComfyUI on Windows from sending any file, so uploads and previews could hang.

## v1.101.2

Refresh the page.

- **Free memory works in every node.** The 🗑 button of Krea 2, Moss, Anima, Ideogram 4.6, Qwen 2.1 and Qwen 2511 sent an empty request that ComfyUI refuses, so it freed nothing and said nothing. One shared button now unloads all models from VRAM and RAM, clears ComfyUI's cached results and shows the memory in use before and after. While a job runs, the memory is freed when the job ends.
- **New places for it.** Image Studio ONE has it left of Settings for every model and UPSCALE, and SDXL, MusicMaker and ITDA have it too.
- **The Image Studio ONE tab row stays on one line.**

## v1.101.1

Refresh the page.

- **Face Refine: the seed on screen is the seed that ran.** With Mode on randomize the graph drew a second number, so the shown seed could not repeat the result. Refresh the page.
- **Seed Mode +1 / -1 works in the H3 Image Generator and Character Sheet.** Both drew a random seed for every mode except Fixed.
- **FlashVSR Seed control works.** Random, +1 and -1 did nothing in the H3 and LTX 2.5 upscale panels and in the gallery's Upscale; the seed always stayed the same.
- **Klein Faceswap keeps its LoRA.** The BFS LoRA was forgotten after a page refresh, when opening a workflow, and in Next Gen entries, so those faceswaps ran without it.
- **Krea 2 keeps its negative prompt** in Next Gen entries, after Send to and when opening a workflow.
- **Stop only stops your own job.** Stop used to interrupt whatever ComfyUI was running, so a job of another app or tab on the same server could die, and a job of yours that was still waiting ran anyway. It now removes exactly the job you started, in every node (images, H3, LTX 2.5, Postprocess, MusicMaker).
- **Stop works before the job is sent.** Pressed during Prompt Enhance or translation, it was ignored and the generation started anyway. MusicMaker also sent the song after a cancel during lyrics or cover art.
- **No more endless "Generating…".** When ComfyUI restarts or drops a job, the node says so and the button comes back. Next Gen puts that entry back in the queue and carries on by itself.
- **Reuse and restored workflows update the SEED and MODE fields.** The old numbers stayed on screen while the restored ones were used.
- **Stopping shows "Cancelled."** instead of an error window in Postprocess, LTX Upscale and Face Refine.
- **Qwen 2.1 and 2511 EDIT: "Output Size Source" removed.** The menu had no effect; the result always follows Image 1.

## v1.101.0

Restart ComfyUI.

- **One Thinking switch for every LLM call, off by default.** Until now only the translation could keep a model from reasoning first. The switch now sits in every LLM settings tab (image models, MiniMax H3, LTX 2.5, MusicMaker, Translation) and covers Prompt Enhance, Refine, Write, Image to Prompt with one or several pictures, translation and the MusicMaker texts, on every backend: local GGUF (picture analysis too), ComfyUI Native, OpenRouter and Connect Custom. It is one setting for all nodes: change it in one place and the others follow. The separate `thinking` box in the Generate Text details is gone.
- **What cannot be turned off.** Some OpenRouter models always think (the model is then asked for as little as possible), some GGUF files have no switch in their chat template, and a Connect Custom server may ignore the request. With the switch on, picture analysis with a local Qwen3.5 GGUF still answers at once.

## v1.100.0

Run `install_requirements` again (new pack: ComfyUI-H3-FaceRefine-Plus), then restart ComfyUI.

- **Face Refine puts the face back with ComfyUI-H3-FaceRefine-Plus.** It replaces the old paste-back completely: the wobble of the pasted face drops to about a fifth, the color shift is gone, and the face stays sharp. The best settings of our tests are fixed inside, so the panel is shorter: Small-face, Large-face, Feather and Colour match are gone and one **Denoise strength** (0.30) is left. A saved 0.40, the old default, moves to 0.30. The base pack ComfyUI-H3-FaceRefine is still needed. On RunningHub the old paste-back is used, because the new pack is not there.
- **ANGLE for Qwen Image 2.1.** A new mode after POSE with the same 3D panel as Qwen 2511: turn, raise or move the camera around one picture. It needs the LoRA `qwen-image-2.1-qma-camera-angles.safetensors` (link in the ? help and README), picked in Settings. "→ Angle" is in the gallery and in Send to.
- **Face Refine: no more broken frames at the end.** H3 renders 5, 22, 39 … 90, 107, 124 frames. With any other length (a 4 second range, for example) the last frames came out as scribbles. The end is now filled with the last picture, which is cut off again afterwards.
- **Face Refine no longer loads the CodecOPSD LoRA.** v1.99.0 added it there by mistake while the icon showed it as off.
- **CodecOPSD icon only on H3 video screens.** Image models, UPSCALE, Vertex Image and the H3 Image Generator never use it, so they show three icons: Grain, Camera, Turbo.
- **Switch settings open above the icons.** Turning on Grain (or Camera, Turbo, CodecOPSD) no longer moves the icon row.
- **Qwen 2511 ANGLE: high and low angle were swapped.** Choosing "high-angle shot" sent "low-angle shot" to the model, and the other way round.
- **A picture keeps the settings it was made with.** Changing the panel during a render saved the new values with the old picture, so Reuse brought back the wrong settings. All nine image models and H3 Image.
- **Next Gen gives the panel back as you left it.** After the queue finished, the panel could show an earlier entry. Image Studio ONE.
- **TaoMate-RefVSR in Postprocess.** It now uses the reference images of every Reference clip, and reads the clip's size first when it is not known yet.
- **README: how to install CodecOPSD.** It has a non-commercial license and is not installed automatically; the README now lists the downloads, the exact folders and the pip step.

## v1.99.0

Restart ComfyUI (server list changed). Run `install_requirements` again for TaoMate-RefVSR.

- **TaoMate-RefVSR upscale (H3).** New method in the Upscale panel and in Postprocess -> C. Upscale. It redraws the clip with H3 at 2x and can use up to 3 of the clip's reference images. Pick the model, LoRA and latent upsampler in Settings -> UpScale Model. A run that is too big for the card is refused before it starts (Max load). 7-14 minutes for a 10 second clip to 2.0 MP on a 16GB card; colors get deeper and small logos can change. Local only.
- **CodecOPSD switch (H3 Reference).** An on/off icon above SEED. It skips repeated reference data, 10-15% faster with 3 reference images. On by default wherever it can run, once its LoRA is picked. With AnyFlow2 it is available only with Split Sigma + Tiled, the only setup where it saves time there. Non-commercial license, so it is not in the install script. Local only.
- **Film Grain, Camera Prompt, Turbo and CodecOPSD are one row of icon buttons.** They were stacked rows. A switch's settings open under the row while it is on. All four are always shown; the ones that do nothing on a screen are greyed out. All image models, UPSCALE, Vertex Image and H3.
- **Split Sigma reuses the LOW steps (H3).** Generate no longer clears ComfyUI's node cache after a finished Split Sigma run (models are still unloaded). With a Fixed seed and the same Start MP, changing only the upscaler or the Final MP now skips the LOW steps and runs just the HIGH part. Text To Video and First/Last without images also needed a graph change: the LOW steps no longer hang off the text encoder unload node, which re-runs every time. Holding the results costs about 5 GB of RAM for a 10 second clip; an error, a Stop or a run without Split Sigma clears it as before. Refresh only.

## v1.98.7

- **Load All.** Every gallery, the All tab, and the image, video, reference video and import windows now have **Load All** next to **Load more**. Refresh only.
- **Video pickers show the whole frame.** Reference video and video gallery windows use portrait-safe Masonry cards (Grid/Masonry button and size slider) instead of cropped landscape tiles. A video is opened only while the pointer is over its card, so loading hundreds of clips stays light.

## v1.98.6

- **Galleries no longer download every thumbnail again.** Thumbnails are kept in the browser (they came over a POST route the browser never cached), and reopening an image gallery brings back as many pictures as were loaded. Refresh only.

## v1.98.5

- **Galleries keep your place after a delete or move.** They went back to the first page, so Load more had to be pressed again. The image galleries now load back the same number of pictures and stay at the same scroll position; the H3, LTX and Vertex galleries also keep the scroll position. Refresh only.

## v1.98.4

- **Krea2 EDIT and IDENTITY panel notes are in English.** Refresh only.

## v1.98.3

- **Krea2 EDIT has its own input layout.** It reused the Identity Edit panel, labels included. The source image is now one large card, the second image is a smaller "Reference image (optional)" below it, and the compositing note and Swap button are gone. Refresh only.

## v1.98.2

- **Krea2 tab order:** T2I · I2I · EDIT · IDENTITY. Manual and README now describe the EDIT tab and credit its authors. Refresh the page.

## v1.98.1

- **Fix (Krea2 EDIT): the preview turned into one flat colour after the second step.** The empty first frame of each pass is no longer painted. Refresh the page.

## v1.98.0

- **Krea2: new EDIT tab.** Instruction edits that redraw only the changed region (pixels outside it stay the original), using the Identity Edit LoRA already set in Settings. Built on [comfyui-krea2-efficient-edit](https://github.com/BenDLH/comfyui-krea2-efficient-edit) (Apache-2.0). Send to and the galleries can target it; local only. The step counter runs 1–8 across both passes. Run `install_requirements` again (or clone that repo) and restart ComfyUI.

## v1.97.7

- **Fix: the top of a node (the tab bar) could stay cut off.** The box around the node had been scrolled by a few pixels and, with no scrollbar, stayed that way. It now snaps back (Image Studio, H3, LTX, ITDA). Refresh the page.

## v1.97.6

- **Pad color picker is a square popup** next to the color chip (it no longer pushes the settings down); it closes after picking or on a click elsewhere. Refresh the page.

## v1.97.5

- **Image models share the LLM and Korean-translation settings on screen.** A settings window opened earlier kept showing its old values after a change made on another model; it is now rebuilt when it comes back into view. "한글 번역 사용" was saved per model; all image models now share one choice (if it was off for any of them, it starts off). Refresh the page.
- **Pad color.** Removed from the Translation tab (it is for image analysis, it stays under LLM with ComfyUI Native). It is now a color chip that opens the spectrum when clicked and closes after picking.

## v1.97.4

- **Fix: galleries still opened behind a fullscreen node when the node was selected.** `ComfyUI_Eclipse` writes a z-index (10000 for a selected node) onto the node view's parent, which in fullscreen was our backdrop. A holder element now sits between them. v1.97.2 did not fix this. Refresh the page.

## v1.97.3

- **Fix: local GGUF translation no longer loops in its reasoning.** Thinking is now turned off through the model's chat template (`enable_thinking`), which also stops the automatic reasoning text. Restart ComfyUI.
- **Translation "Thinking" switch.** Settings → Translation, Llama GGUF backend; Off by default.

## v1.97.2

- **Fix.** Galleries (and picture viewers) opened behind a node in fullscreen mode; the fullscreen node now sits below them.
- **Image Studio ONE fullscreen button.** ⛶ is now where H3 has it, in the icon row left of "?" (the tab-bar button stays for Asset and UPSCALE).

## v1.97.1

- **AnyFlow2 is local only.** With RunningHub on, the Turbo menu greys out AnyFlow2 and Generate stops with a message instead of sending a full-step render.

## v1.97.0

- **The installer fetches AnyFlow2.** `install_requirements.bat` / `.sh` clone the `anyflow2-comfyui` branch of NVlabs/AnyFlow into `custom_nodes/AnyFlow2`; the startup dependency check and README list it. LoRA files are still added by hand.
- **AnyFlow2 in the H3 Turbo menu (server restart needed).** New Turbo choice "AnyFlow2" (NVIDIA AnyFlow 2.0, 4-step distilled LoRA; needs the `AnyFlow2` custom node pack: `AnyFlow2LoraLoader` + `AnyFlow2Sigmas`). Same layout as Turbo LoRA (Basic): two LoRA slots (Text / First-Last, Reference) that list only `.pt` files, steps (4), lora strength, and the Split Sigma options (3+1 = LOW 3 + HIGH 1). The loader replaces the plain LoRA load, `AnyFlow2Sigmas` (t2va / ref2va) replaces `BasicScheduler` (also in the Split Sigma stage), euler and shift 12/3 are fixed. State keys `anyflowFile`, `anyflowFileReference`, `anyflowStrength`, `anyflowSteps`; config keys `anyflow_*`.
- **Turbo LoRA (larryvrh) and SLA Turbo (lightx2v) removed from the Turbo menu.** A saved choice of either becomes None; built-in presets that used them are hidden. Face Refine's own Turbo list does not offer AnyFlow2.
- **2D / 3D latent upscaler for Split Sigma.** Under Upscaler = H3 Latent Upscaler, a 3D | 2D switch (`hiresUpscaleDim`, default 3D). 2D uses `MinimaxH3LatentUpscalerNode2D` with `minimax_h3_latent_upscaler_2d_conv_v1_bf16.safetensors` (models/latent_upscale_models). Image Generator and Character Sheet upscales stay 3D.
- **Tiled upscale progress "tile n/N".** With Split Sigma + Tiled (TJ), the upscaling banner and status line show `Upscaling — tile n/N` with an ETA, counting the Tiled node's one-step-per-tile progress ticks (N from `tiledTileCount`, 8 tiles at 1.0 MP → 2.0 MP, 9:16).


## v1.96.13

- **Optional Film Grain on image nodes.** A "Film Grain" switch (Amount / Size / Color / Lum bias / Noise, shown only while ON) above Camera Prompt, Turbo Mode and SEED in all nine Image Studio models, the UPSCALE tab and the H3 Image Generator (T2I / R2I). Uses core `TJ_FilmGrain` (ComfyUI-TJ_NODE v2.40.0+); local only. Refresh only.
- **Gallery "Grain".** A ✨ Grain button in the gallery top bar (aligned with the first picture) switches to select mode; Apply opens a window with the picked pictures and the settings and saves `<name>_grain_NNNNN.png` next to each original (original kept, meta copied so Reuse works). Images only. Delete / Move are hidden in Grain mode.
- **Camera control renamed.** "Camera Control" is now "Camera Prompt".
- **Fix.** H3 image gallery: leaving select mode left the selected cards' borders.

## v1.96.12

- **Big clips run in pieces in Postprocess.** Generate on a clip too big to hold in RAM (a 10 s 2304x3456 clip is ~46 GB as float32) now splits it into pieces (status "piece 1/6 … 6/6"), runs the same steps on each, and joins them with ffmpeg (stream copy, pieces keep their own audio, no frames lost). Measured: 243 frames at 8 MP with Add Grain, 128 s, lowest free RAM 36 GB (the single run dropped to 2.2 GB and was stopped). Preview of a big clip shows only the first piece. Not used for the LTX / H3 latent upscalers (they already split) or RunningHub. Steps that look across frames (Motion Smooth, Interpolate, VSR) are not checked at piece joins. Refresh only.

## v1.96.11

- **Add Grain is fast now (Film Grain (TJ)).** Postprocess "E. Add Grain" uses the core `TJ_FilmGrain` node (ComfyUI-TJ_NODE v2.40.0+): the same grain computed on the GPU in chunks. The old ComfyUI `GLSLShader` path kept every frame as float32 RGBA x 4 outputs in RAM, so a 10 s 2 MP clip (about 36 GB) swapped and ran for 10+ minutes. Measured here: 54 frames at 2304x3456 (8 MP), 26 s. New option "Animated (different grain every frame)", on by default (the old shader used one fixed pattern for all frames). Older cores without the node still use the old path. Local-only (not on RunningHub). **Restart ComfyUI** (node list in `nodes.py`) and refresh the page.

## v1.96.10

- **Postprocess list order.** "Resize" is now the last item (H) and "Motion Smooth" is G. Only the list order and labels changed; the run order was already Resize last. Refresh the page.

## v1.96.9

- **Motion Smooth in H3 Postprocess (local only).** New "H. Motion Smooth" step uses the core `TJ_MotionSmooth` node (ComfyUI-TJ_NODE v2.39.0+): re-times frames whose timing is off (RIFE 4.9, needs `rife49.pth`) and adds motion blur only where things move. Same size, frame count and fps, so audio stays in sync. Options: Fix timing, Motion blur, Blur strength 0-3 (default 1.0). It runs right after Skin Retouch, before Grain and Interpolate. RunningHub does not have this node, so it is local-only (marked Local Backend; RunningHub submit stops with a message). **Restart ComfyUI** (node availability list in `nodes.py`) and refresh the page.

## v1.96.8

- **Analyze images: one at a time or all at once (local GGUF).** H3 and LTX 2.5 ⚙ Settings → LLM → Vision (Llama GGUF) has a new "Analyze images" choice. "One image at a time" (default, as before) reads each reference image in its own request and joins the text. "All images at once" sends every image in ONE request to the model (core `LLMSession`), so it is faster and the model sees them together, but only for models that accept several pictures (checked with Qwen3.5-9B: 3 images, 20 s instead of 74 s, each described correctly). Needs ComfyUI-TJ_NODE v2.38.0 or newer. **Restart ComfyUI** (new `images_b64` path in `/tj_studio_one/llm/image_to_prompt`) and refresh the page.

## v1.96.7

- **LLM settings no longer jump back to an old value.** Saving any LLM setting sent this browser's whole cached copy to the server, so a page or tab that had been open for a while put an old value (for example the mmproj file) back over what you saved elsewhere. Now only the keys you changed are sent. Reproduced (server kept Gemma mmproj, an unrelated save from a stale page reverted it to Qwen) and confirmed fixed. Refresh the page; no server restart.

## v1.96.6

- **Full color palette for the pad color.** The preset swatches are replaced by a palette with every color (click or drag), plus the hex code box. Refresh the page.

## v1.96.5

- **Choose the pad color.** The "ComfyUI native — Generate Text details" block in the LLM settings now has a pad color for H3 / LTX reference images: preset swatches, a color picker, or a hex code. Default black. Refresh the page.

## v1.96.4

- **Reference images are no longer cut.** ComfyUI-native image analysis (MiniMax H3 and LTX 2.5) now pads pictures of different shapes instead of center-cropping them. Padding needs a ComfyUI-TJ_NODE with the "Pad" option in Multi Image Loader; an older one stretches them instead. Refresh the page.

## v1.96.3

- **No second render after a reload.** If a MiniMax H3 or LTX 2.5 clip finished while the page was reloading, that result is now used instead of rendering the clip again. Refresh the page.

## v1.96.2

- **Next Gen keeps a painted mask.** A mask you have only painted is saved when you press Next Gen, as Generate does. Refresh the page.

## v1.96.1

- **Upscale buttons.** They sit at the bottom of the left menu, like on the generate screens. Refresh the page.
- **Upscale joins the Next Gen queue.** Queue line, Next Gen and pause/resume work there too.
- **Queued entries are no longer lost.** Entries added while the server was still busy after a page load were not written to disk and vanished on reload.

## v1.96.0

- **Next Gen in Image Studio ONE.** One queue for all image models; each result and preview stays with its model. Refresh the page.
- **Queues carry on after an interruption.** Image Studio ONE, MiniMax H3 and LTX 2.5 keep the queue on disk and resume by themselves after a reload, crash or server restart. A clip or picture that finished while the page was away may be made again.
- **Queue button, pause and resume.** The queue line below the backend switch opens the list over the preview. Stop pauses the queue; "▶ 이어서 진행" continues it; Clear all empties it.
- **Results stay on their own tab.** A result now lands on the mode tab it was started from, even if you switch tabs while it renders.
- **Backend lock.** A lock beside the Local / RunningHub switch keeps it from being changed by accident.
- **Close buttons.** Windows and menus now say "Close" instead of ✕; ✕ is kept for removing things.

## v1.95.4

- **Live preview after another studio run.** ComfyUI could reuse the preview step of an identical graph from another node or the web app, so no frames arrived. Refresh the page.

## v1.95.3

- **Ideogram 4.6 live preview.** The sampler preview did not show because the model reaches the sampler through a guider. Refresh the page.

## v1.95.2

- **Turbo Mode sets CFG to 1.** It changed only the step count; CFG now goes to 1 as well and comes back when Turbo goes off. Refresh the page.

## v1.95.1

- **Anima Turbo switch.** The switch stayed on "no Turbo LoRA" when the LoRA came from the saved settings after the panel was drawn. Refresh the page.

## v1.95.0

- **Turbo step setting on every image model.** Settings → Turbo LoRA has "Steps with this LoRA"; with Turbo Mode on the step fields show that count, and the earlier count comes back when it goes off. Refresh the page.

- **Ideogram 4.6 step counts.** EDIT shows the step field like T2I does (12; the Turbo step count while Turbo Mode is on), and each Turbo LoRA has its own step setting in Settings (EDIT default 2, T2I default 4). Restart ComfyUI.

## v1.94.0

Restart ComfyUI (new server routes). Ideogram 4.6 uses ComfyUI core nodes (`Ideogram46MagicPrompt`, `Ideogram46Snapback`, `ReferenceMultiLatent`, `Ideogram4Scheduler`), so ComfyUI must be recent enough to have them.

- **Ideogram 4.6 in Image Studio ONE.** New image-editing tab after Qwen 2.1: T2I and EDIT (source + up to 3 references, turbo 2 steps, Snapback), gallery, Send to, settings, Camera Control, RunningHub.
- **Magic Prompt instead of the LLM panel.** Prompt Enhance / Prompt Edit run the model's own magic-prompt LoRA. With Auto Prompt on, the JSON is written into the prompt box before the picture is made and your own words stay in History (RunningHub rewrites inside the run).
- **Layout (bbox).** A switch in T2I: draw OBJECT / TEXT boxes in a full-screen editor, with box and style color palettes and "Boxes from PROMPT".
- **EN / 한 read-only Korean view** on the Ideogram prompt boxes, translated in pieces and checked for missing text.
- **Turbo Mode switch and two Turbo LoRA slots** (EDIT turbotime; T2I is for a LoRA that is not published yet).
- **Send button no longer stays on "Copying…"** when the picture goes to another mode of the same model.
- Ideogram 4.6 dev weights are under the **Ideogram 4.6 Non-Commercial** license; check it before commercial use.

## v1.93.0

- **UPSCALE tab runs on RunningHub.** The same local / RunningHub switch as the image models (Kandinsky, VOSR, SeedVR2).
- **Kandinsky moved to the node RunningHub uses** ([ComfyUI-KandinskySR](https://github.com/PedroMarinhoDev/ComfyUI-KandinskySR)): one model file plus `ae.safetensors`, x2 / x4 (x1 removed). The installer clones it, downloads the INT8 (5.1 GB) and BF16 (9.1 GB) models if missing, and moves the earlier `kandinsky-imagesr` pack to `custom_nodes/.disabled`. The dropdown patch is gone. Run `install_requirements` again and restart.

## v1.92.1

- **Upscale gallery folder tree and Tools.** The Upscale gallery's folder list and 🧹 Tools answered "unknown gallery"; `upscale` is now a known gallery. Needs a server restart.

## v1.92.0

- **UPSCALE tab in Image Studio ONE.** Kandinsky ImageSR 2.0 (new), VOSR and SeedVR2 in one tab, with before/after compare. Each method keeps its own result, and zoom and compare bar stay put when you switch, so the three can be compared on the same spot. Results go to `output/one_upscale` with the settings of each run, have their own gallery category (also in All), and any model picture can be sent there. The UPSCALE mode is gone from the models; SDXL keeps its own ESRGAN and Refiner. Restart ComfyUI.
- **Installer sets up Kandinsky ImageSR.** `install_requirements` installs the node, patches it to pick model files from dropdowns and downloads the model files (about 4 GB) if they are missing.

## v1.91.0

- **Prompt History shows every model.** Tabs at the top: this model, All (newest first, the same prompt once) and each other model, including MiniMax H3 Image and the image models both ways. Click a prompt to load it into the current model. Reload the page.

- **Image Studio ONE: Settings closes again right after saving.** Pressing ✕ while the button read "✓ Saved!" closed only the tab strip and left the settings window open with no way out; the button label also flickered between "Save All" and "Save Current Setting". Reload the page.

## v1.90.0

- **Image Studio ONE has a ⛶ Fullscreen button** next to ⚙ Settings, like MiniMax H3. The same button leaves it; opening the 🖼 Gallery leaves it too. Reload the page.

- **H3 Image Prompt Edit: one "Prompt Enhance Write" button that really looks at the pictures.** The old R2I Enhance sent text only. With "이미지 보고 쓰기" checked, the pictures are sent, together with the box text when there is any; unchecked sends the text alone; nothing to send shows a message. Reload the page.
- **H3 Image: same or separate vision model.** ⚙ Settings → Image LLM has "비전도 프롬프트와 같은 모델 사용". Checked: the Prompt Enhance model handles pictures and text. Unchecked (default): the vision model reads the pictures first, then the Prompt Enhance model writes the prompt. Local GGUF can now use reference pictures too.

## v1.89.8

- **Image Studio ONE generates one picture at a time.** While one model is generating, the Generate button of every other model is locked and shows which model is busy. Reload the page.

## v1.89.7

- **H3 Write now aims for natural, not AI-looking video.** Every Write request carries extra direction in H3's own structure: ordinary believable moments, understated expressions and acting, small imperfections, plain wording without selling words, real light and skin, camera and microphone behaviour like real footage, and a closing line of restrictions. Reload only.

## v1.89.6

- **Image Studio ONE: each model keeps its own last result.** While one model was generating, its live preview frames were also painted into the other models' previews (all of them share the node), replacing or wiping their results. Now only the generating model paints. Reload only.

## v1.89.5

- **RunningHub without an API key or Workflow ID now says so.** The backend line above Generate shows "⚠ RunningHub API 키와 Workflow ID 미입력 — 눌러서 입력", and a box with the two fields opens (same as web v0.44.9). Clicking the line opens it again; switching to RunningHub without them opens it instead of switching. All image models, MusicMaker and H3. Reload only.

## v1.89.4

- **SDXL gets the ? Manual button** (it was the only model without one): a manual page covering the checkpoint / UNet+DualCLIP+VAE loaders, the five modes, LoRA, Turbo Mode and output.
- **Opening a model panel no longer rewrites `studio_llm_settings.json`.** A node's own default Model Format was saved to the shared LLM settings whenever its panel was built, so whichever model loaded last overwrote the file and Save in any model changed it again. The default is now only shown, not stored; Enhance, Refine and Image-to-Prompt send the format shown in that model's own panel. Only a Model Format the user picks by hand is saved. No server restart needed.

## v1.89.3

- **Image Studio ONE: new Common tab** (after Translation) holds what every model repeated in its own Model tab: **Language**, **Model Override** (pushed to every model that has it in its settings), and the shared **RunningHub** settings. The same rows are hidden inside each model's Model tab.
- **OUTPUT tab now has a Save button.** The save folders only reached each model's settings when that model pressed its own Save, so edits made in OUTPUT were lost; **Save OUTPUT folders** saves the models you changed, and leaving OUTPUT with unsaved folders asks first. The per-model Save Folder row is hidden.
- **Asset button removed from the single image nodes** (Krea 2, Moss, Z-Image, Anima, SDXL, Qwen 2.1, Qwen 2511, Klein). It flickered and showed in some modes only; Image Studio ONE has the one Asset tab at the front. Vertex Image keeps its own.
- **Manual block removed from Anima / Moss settings** (every model has the ? Manual button).
- **Unsaved-changes popup** ignores edits made in a hidden window. Reload only.

## v1.89.2

- **Image Studio ONE: settings strip stays until its ✕.** Saving no longer closes the settings window or the strip; the model's window opens again after a save. The model's own ✕ next to Save is hidden (the strip's ✕ is the only close), and **Save All** is now **Save Current Setting** (it saves the model you are on).
- **Unsaved-changes popup.** Closing the settings, switching to another model tab, or opening OUTPUT / NODE SKIN after an unsaved edit asks: *Save & continue* / *Continue without saving* / *Cancel*. Reload only.

## v1.89.1

- **Image Studio ONE: NODE SKIN tab edits the node itself.** The tab in the ⚙ Settings strip used to open the Node Skin of the model you were on, so the node frame / title colour of Image Studio ONE never changed. It now edits the Image Studio ONE skin (frame, title, tabs); press Apply. Reload only.

## v1.89.0

- **Image Studio ONE: Asset is the first tab.** The per-model "Asset" pills are hidden; one **Asset** tab at the very front of the model tab strip shows the image Asset Library. Picking a model tab brings that model back exactly as it was (mode and settings kept). Reload only.
- **Image Studio ONE: settings are cleaner.** Each model's own ⚙ button is hidden (the top ⚙ Settings opens that model's settings), and **Output: Preview / Save** is right-aligned again instead of sitting next to To Asset.
- **README rewritten.** One "Image Studio ONE — Feature Details" chapter (all 8 models, Qwen 2.1 / Anima / Moss added), new LTX 2.5 and Vertex Image chapters, a final RunningHub backend guide, and a complete credits list for every model, LoRA, node pack and bundled library. New capture of the integrated node.

## v1.88.0

- **Image Studio ONE: ⚙ Settings opens directly.** One tab strip `[8 models] LLM · Translation · OUTPUT · NODE SKIN`; no middle menu any more. Model / LLM / Translation / Node Skin tabs drive that model's own settings window (Save All, ✕ close it), OUTPUT lists the save folder of all 8 models. Reload only.
- **Each model's own ⚙ button is hidden inside Image Studio ONE**; the top ⚙ Settings opens that model's settings directly.
- **Old single image nodes are hidden from the node list** (Krea 2, Moss, Z-Image, Anima, SDXL, Qwen 2.1, Qwen 2511, Flux 2 Klein; `DEPRECATED = True`). Existing workflows still open; only Image Studio ONE (TJ) shows up. **Restart ComfyUI.**
- **README:** update note for the merged node and a new 6-node overview picture (`docs/six-nodes.png`) replaces the old 11-node one.

## v1.87.0

- **Image Studio ONE: All pictures gallery.** 🖼 Gallery now starts with an "All" tab that lists every model's pictures together, newest first, with a model badge and a model filter. Clicking a picture jumps to that model's tab and opens it in the model's own gallery viewer (Reuse, Send to, Delete work there). Reload only.
- **Image Studio ONE: node height matches MiniMax H3** (1310 x 1034). The model tab strip no longer adds extra height; it is 30 px and the model UI uses the node's free bottom margin.
- **Image Studio ONE: preview resize handle.** A grip under the preview (like MiniMax H3) shrinks the preview and gives the height to the prompt box; one value for all models, remembered.
- **Image Studio ONE: Send to moved under the preview.** The model / function / Send controls replace each model's own "Send to: ->I2I ..." row; the top-bar button is gone.

## v1.86.0

- **Image Studio ONE: its own Node Skin.** The node has a skin of its own (frame, tab strip, panels) next to each model's skin; ⚙ Settings has a "Node Skin — Image Studio ONE" button. Server restart needed (the skin list on the server gets the new `image_studio` key).
- **Fix: Send to from a gallery with few buttons.** The Model / Function dropdowns were missing in the picture viewer of galleries whose own Send to row has only two buttons (Krea 2).
- **Fix: Outpaint targets of Send to.** Qwen 2.1, Qwen 2511 and Klein now get the picture in their outpaint source (the Outpaint tab shows it); before, Qwen 2.1 / Qwen 2511 got it in a field they do not read and Klein lost the Inpaint/Outpaint switch after a restore.
- **Fix: Klein keeps its Inpaint/Outpaint switch and outpaint settings** (Up/Down/Left/Right, pad colour) when settings are restored; they were missing from its saved-state list.
- **Fix: Stop in Qwen 2.1 no longer shows "Generation error: generation failed".** A stopped run is recognised as a cancel.

## v1.85.0

- **Image Studio ONE: Send to from the gallery.** In the gallery's picture viewer, the model's own Send to buttons are replaced by the same Model / Function dropdowns and a Send button. The picture goes to any mode of any model, the gallery closes, and that model's tab opens in the mode. Reload only.

## v1.84.1

- **Image Studio ONE: Send to is two dropdowns.** ➡ Send to now has a Model dropdown and a Function dropdown (that model's picture modes) and one Send button, instead of listing every button. The picture goes into that mode's image slot and the model's tab opens there. Reload only.

## v1.84.0

- **Image Studio ONE: Gallery with model tabs.** 🖼 Gallery opens a strip of model tabs; the chosen model's own gallery (folders, move, tools, Reuse, Send to) fills the rest of the window. This replaces the v1.83.1 picker-style gallery.
- **Image Studio ONE: Send to between all models.** ➡ Send to takes the picture on screen and sends it to any mode of any model (e.g. Moss result → Qwen 2511 Edit, Krea 2 → Klein Upscale); the target model's tab opens in that mode with the picture loaded. Reload only.

## v1.83.1

- **Image Studio ONE: 🖼 Gallery is now the shared gallery.** It opens the one folder-tree gallery (every image model, INPUT / OUTPUT, H3, Vertex) at the active model, instead of that model's own gallery. Clicking a picture opens it full size. Reload only.

## v1.83.0

- **Image Studio ONE: Gallery button in the tab bar.** 🖼 Gallery opens the active model's full-screen gallery (folder tree, move, tools, Reuse / Send to). Each model still lists its own folder; the INPUT/OUTPUT trees of the picture picker cover browsing across models. Reload only.

## v1.82.0

- **Image Studio ONE: one Settings window.** The ⚙ Settings button in the tab bar opens a window with the active model's settings, one shared LLM / Translation / Node Skin setup, and an Output section that lists every model's save folder in one place (editing it changes that model's own setting). Reload only.

## v1.81.0

- **New node: Image Studio ONE (TJ).** One node for the image models, with a tab per model: Image Generation (Krea 2, Moss, Z-Image, Anima, SDXL) and Image Editing (Qwen 2.1, Qwen 2511, Flux 2 Klein). Each tab is that model's own ONE STUDIO UI with its own settings and result; the output slots are the same as the single nodes (`image`, `prompt`, `settings`) and return the model that generated last. The single nodes stay. Settings and gallery are still per model for now (one settings window and one gallery come next). Server restart needed. See `docs/specs/SPEC_IMAGE_STUDIO_ONE.md`.

## v1.80.6

- **One wording for a missing RunningHub model.** The submit check now says "RunningHub에 없는 모델입니다: <file>. 모델 설정에서 🔎 RunningHub로 골라 주세요." like the image/music nodes, the web app and Canvers. Server restart needed.

## v1.80.5

- **No more typing a model name on RunningHub.** When a run was refused because RunningHub lacked a model file, the image and music nodes opened a box asking the user to type the RunningHub file name. It is gone: the run stops with "RunningHub에 없는 모델입니다: <file>. 모델 설정에서 🔎 RunningHub로 골라 주세요." Names come from the 🔎 RunningHub picker (and its checked direct-entry card for text encoders and VAEs). Reload only.

## v1.80.4

- **SeedVR2 only offers names RunningHub accepts.** RunningHub's library search lists SeedVR2 files (for example `seedvr2_3b_fp16.safetensors`) that its SeedVR2 loaders refuse (433 `value_not_in_list`), so the SeedVR2 DiT / VAE settings now open a SeedVR2 list instead of the library search: new `GET /tj_studio_one/runninghub/seedvr2` probes candidate names with the free validation trick (nothing runs, no points) and returns only the accepted DiT and VAE names (cached for a day). Submit also checks SeedVR2 model names the same way and stops with "RunningHub에 없는 모델입니다" before sending. Server restart needed.

## v1.80.3

- **A RunningHub model stays picked.** Models picked from RunningHub now survive reloads, Refresh Models, and deleting or adding LoRA rows (the node's model lists include the picked names while that node is on RunningHub, and the LoRA box shows them). Switching back to local restores each setting's local value. Typing a search while the first search is still loading no longer gets ignored. Reload only.

## v1.80.2

- **Local and RunningHub keep their own models.** A model picked from RunningHub no longer overwrites the local setting: switching the backend swaps each model setting back to what it was for that backend (remembered in `tj_rh_model_mem`). Reload only.

## v1.80.1

- **Text encoder / VAE names RunningHub has.** In the RunningHub picker, type any file name and it is checked on RunningHub for free (`/tj_studio_one/runninghub/exists`) before it is used; known RunningHub names (`qwen3vl_4b_bf16`, `qwen3.5_9b_bf16`, `ae`) are listed. Restart ComfyUI.

## v1.80.0

- **Pick models from RunningHub's own library.** With RunningHub on, every model dropdown gets a 🔎 RunningHub button: UNet / LoRA / checkpoint / GGUF are searched in RunningHub's library (names, thumbnails, base model, trigger words), VAE and text encoders are picked from the known file names. The pick goes into the same setting, so a model that only exists on RunningHub works with no local file. Restart ComfyUI.
- **Missing model warning.** If a model in the run is not on RunningHub, nothing is sent and the message says to pick one from the RunningHub list in the model settings. Restart ComfyUI.

## v1.79.0

- **Face Refine on RunningHub.** With the backend switched to RunningHub, Face Refine runs there with no local ComfyUI needed: the video is uploaded, a face is picked, and the audio lock step is left out so the source audio is saved as is. Tested with a real render (3 people, middle face only). Restart ComfyUI.
- **Face Refine range.** Start and Length (seconds) refine only that part; the result is joined back into the whole clip with the original audio, and both files stay in the gallery (`/minimax_h3_one/splice`). Restart ComfyUI.
- **RunningHub points and account.** The backend line shows the remaining points and the account type, updated while a job runs and after it ends (`/tj_studio_one/runninghub/account`). Restart ComfyUI.
- **RunningHub money notices.** Below 1000 points, or when a job is refused for balance (416) or membership (801, 436), a popup links to the recharge or subscription page. Other error codes are shown as they are. Restart ComfyUI.

## v1.78.0

- **Asset tab in the image nodes.** All image nodes have an Asset tab that shows image assets only. Refresh the page.
- **Asset Library inside the gallery window.** The window opened by a card's 🖼 button lists the Asset Library (all / by category, name and tag search) on the left, replacing the separate asset popup. Refresh the page.

## v1.77.0

- **Image nodes can load an image asset.** The gallery picker opened from an image node's input card has a new 📦 Asset Library button (image assets only). Refresh the page.
- **Register a result as an asset.** A 📦 To Asset button next to Send to (Vertex: inside the preview; H3 Image Generator: bottom left of the result) opens a name / category / sub-category popup. A name already in the library is warned about (with a free name suggested) and not registered; a picture that is already in the library is reported and nothing is changed. Refresh the page.

## v1.76.5

- **The Acc 8Step LoRA files are ordinary LoRAs again.** RunningHub mode no longer greys them out, refuses to send them or runs the job locally because of them. (Server restart needed.)

## v1.76.4

- **RunningHub mode: generation options it cannot do are disabled** instead of moving the job to the local GPU (RefMod, One-Take, the Tiled upscaler, ReCaVSR during generation, FirstBlockCache, H3 Sparse). A run leaves them out and says so; saved values stay. Post-processing that runs entirely on this PC keeps the green dot.
- **RunningHub mode: the two Acc 8Step LoRA files are greyed out** (they fail there and are still charged); choosing one no longer runs the job locally. (Server restart needed.)

- **H3 Audio lock is disabled while RunningHub is selected** (it no longer shows as a local feature or moves the job to the local GPU). The saved setting returns with the local backend.

- **Fix: a refused RunningHub cancel showed its warning twice.**

## v1.76.3

- **Fix: Generate failed with "useRh is not defined" in Krea2, Klein, Qwen 2.1, Qwen 2511, SDXL, Anima and Moss** (v1.76.0 to v1.76.2, local and RunningHub).
- **RunningHub GPU choice in H3.** A 24GB / 48GB list appears beside the backend line in H3 while RunningHub is on. Every other node always runs on 24GB, and the GPU item in the settings is gone. A 15 s 2.0MP clip ran out of memory on 24GB and finished on 48GB. (Server restart needed.)
- **RunningHub: a stopped job is really cancelled.** Stop sends the cancel at once, gallery post-processing has its own Stop, a refused cancel is shown on screen, giving up after failed status checks also cancels, a job cancelled on the RunningHub site no longer waits forever, and after a reload the page offers to fetch or cancel the job that was left running.
- **RunningHub: Z-Image no longer asks for the VAE name.** `z-Image-Vae.safetensors` is sent as `ae.safetensors`, the same file there.
- **Fix: the MusicMaker ACE sampler list was broken on ComfyUI versions that report lists in the new COMBO format.**
- **Fix: Deblur showed "None" while RunningHub was selected** although the saved strength was still applied.
- **Fix: Stop on a RunningHub job no longer interrupts the local GPU** (H3 and the eight image nodes).
- **Fix: H3 multi-clip runs with local-only parts run one at a time**, so progress shows and Stop works (they were all queued locally at once).
- **FirstBlockCache and H3 Sparse Attention run locally with RunningHub selected** (RunningHub does not have these two nodes). Server restart needed.
- **H3 says when a job runs locally**, and the green dot is on every local-only choice (Tiled upscaler, Acc 8Step LoRA, Skin Retouch, Add Grain, Resize Ratio, FirstBlockCache, Sparse).

## v1.76.2 — Backend toggle in H3 Postprocess

- **Add the missing backend toggle to H3 Postprocess.** The local / RunningHub line now sits above Generate there too. Browser refresh only.

## v1.76.1 — Asset expansion route

- **Asset expansion route.** `POST /tj_studio_one/runninghub/expand` returns a graph with asset references turned into input files, without sending anything (used by the web app). Server restart needed.

## v1.76.0 — Asset references on RunningHub, local-only features alongside it

- **Asset Library references work on RunningHub.** At submit time the assets are turned into plain files and the core reference node (same order, @tokens, trims and sizes as a local run). Server restart needed.
- **Local-only features stay usable while RunningHub is selected.** If installed on this PC they are marked with a green dot and that job runs on the local GPU; if missing they are greyed out. Covers RefMod, Audio Lock, One-Take, Tiled upscale, ReCaVSR, Skin Retouch, Film Grain and other TJ nodes.
- **Fix RunningHub blocking Deblur in H3 and Krea 2 Enhance in the image node.** Both are converted at submit time and are no longer refused by the page.
- **RunningHub settings in every node.** API key, workflow ID and instance type can be entered in any image node or MusicMaker settings; the values are shared. The toggle above Generate is unchanged.

## v1.75.0 — Postprocess on RunningHub, 7+1 graphs, H3 Image 16 MP

- **Moss EDIT runs on RunningHub:** the edit LoRA is sent under its RunningHub name (`Moss_image_edit_adapter`), and `moss-8step-lora` as `MOSS-Image-SFT-8steps-lora-v2`. Moss I2I Depth uses MoGe 2 there when MoGe 3 is picked (RunningHub's loader does not list MoGe 3; checked there with the `depth` output). Server restart needed.
- **Postprocess runs on RunningHub** (node Postprocess and gallery post-process, when the backend switch is on): RTX VSR / Deblur / Denoise are sent as Deno RTX nodes, Video Resize as core resize, FlashVSR with `device=cuda`. LTX and H3 latent upscale stay local; Skin Retouch is not available there, and Film Grain is refused (RunningHub's GLSL speckles the picture). Server restart needed.
- **RelayVSR x4 only needs the x4 model:** the matching Flash decoder is picked automatically.
- **H3 Image T2I/R2I now default to 16 MP.** Own setting for these two modes (counted as 1024x1024, so 1:1 is 4096x4096); Character Sheet keeps its own 1 MP value.
- **Split Sigma (7+1) RunningHub graphs added** for Text, First/Last and Reference video; the RunningHub graphs now save into `one_minimax_h3`.

- **Fix: Qwen Image 2.1 I2I and Inpaint gave noise pictures.** The encoder's latent is empty, so I2I now starts from the encoded source picture and Inpaint always runs at denoise 1.0 (its Denoise slider is gone). Local and RunningHub.

- **RunningHub: the H3 Acc 8Step LoRAs are refused before sending** (they crash there and are still charged). Restart the server once.

- **RunningHub graph files tested and fixed** (H3 reference / T2V / first-last / image, Z-Image ControlNet and outpaint, Qwen 2.1).

- **Fix: the missing-GGUF-loader lock no longer greys out the LLM model list.** Only model pickers that mix `.gguf` and `.safetensors` are locked.

## v1.74.0 — RunningHub model check, H3 Image on RunningHub, install detection

- **RunningHub: what cannot run there is greyed out.** H3 video: One-Take, Audio lock, RefMod, Deblur and the Asset Library source (saved settings are kept and come back on the local GPU). Krea2: GGUF models. Music: the `jkass` samplers.

- **A free OpenRouter model stays free.** A `:free` model no longer falls back to its paid version when the free tier is busy; the error is shown instead. Restart the server once.

- **RunningHub for H3 Image Generator and Krea2 Enhance.** T2I / R2I (official H3 image nodes) can run on RunningHub; Character Sheet stays local. Krea2 Enhance is no longer greyed out: it is sent as the original Krea2T enhancer plus a KSampler. `H3MemoryOptimization` is left out of RunningHub runs. Restart the server once.

- **H3: options this PC cannot run are not selectable.** Turbo, attention, block cache, optimizer, upscalers, Deblur, One-Take and Split Sigma are greyed out with "설치 필요: …" when the node pack (or a picked RelayVSR / upscale model file) is missing. Not applied on RunningHub; saved settings are kept.

- **RunningHub: model lists show what exists there.** In RunningHub mode, model, text encoder, VAE, LoRA and upscaler files that RunningHub does not have are greyed out ("RunningHub에 없음"). The server checks by name without running anything (no points) and re-checks daily. Restart the server once.

- **Image nodes: what is not installed is greyed out.** Mode tabs (Identity, ControlNet, Face Redraw, Depth Control, SeedVR2 upscale, …), Krea2 Enhance, upscaler entries and GGUF files show "설치 필요: …" when their node pack is missing.

- **H3 Image Generator no longer borrows the video models.** T2I / R2I need their own image MODEL and VAE (⚙ Settings → H3 Model); only the CLIP may be left empty. If you relied on the old fallback, pick the two files once.

## v1.73.0 — RunningHub backend for H3 video, the image nodes and MusicMaker

- **Setup guide and graphs.** `workflows/runninghub/` has the setup steps (import a workflow, copy its ID) and API-format graphs. The two Prompt history rows in the H3 settings are labelled.
- **RunningHub for MusicMaker (test).** The same switch for the three engines; the cover art is made on RunningHub too. Restart the server once.
- **RunningHub for the image nodes (test).** Z-Image, Klein, Qwen 2.1, Qwen 2511, Krea2, SDXL, Anima and Moss get the same backend switch above Generate (kept per node, off by default). A model file RunningHub does not have is asked for by name and remembered. When the account's concurrent-task limit is reached the run waits for a free slot. Restart the server once.

- **H3 video on RunningHub (test).** Settings > Output can send a clip to RunningHub instead of the local GPU (API key stored server-side, results saved to the local gallery, no live preview; independent clips run up to 5 at once, chained clips one at a time; multi-clip runs are stitched in prompt order; the node shows which backend Generate uses). Needs a server restart.

## v1.72.0 — Register a RefMod from a gallery or from disk

- **Register a RefMod from a gallery or from disk.** "＋ Register mod" now takes sources from the galleries / music playlist, from local files and from the asset library (mixable), without adding the first two to the library; in / out seconds can be set per video / audio. Browser reload only.

## v1.71.0 — Prompt history and H3 RefMod

- **RefMod for H3 (ComfyUI-MiniMaxH3Mod).** Reference to Video gets a RefMod ON/OFF section (up to 8 saved mods, Strength/Copies, Retention, token estimate); the graph adds Load H3 RefMods -> Apply H3 RefMod before the guider only when on (also stage 2 of 7+1). The Asset screen gets a Mods tab: list/filter/details, Use in RefMod, ＋ Register mod (library images/videos/audio -> bundle .safetensors), Delete (moves to user/tj_refmod_trash). The pack is added to install_requirements and the dependency check. Image Generator is not affected. Server restart required (new route `/tj_studio_one/refmods/delete`). Registered mods keep previews (thumbnails for images/videos, an audio player) shown in the list and details; "⇪ Import mod file" adds a mod file made elsewhere to models/refmods. Not tested: a real render with a mod applied, mods made from video/audio.
- **Prompt history.** Every node keeps the prompts the user typed (never the LLM results), so the text from before Enhance / Refine / Write can be brought back. 🕘 History button: leftmost in the main prompt header (just left of ✨ Prompt Enhance) and in every Prompt Edit window (image nodes, H3 image + video, LTX, Music lyrics + style). The popup lists the kept prompts: click one to load it, tick rows for Delete selected, Clear all (with a confirm step). How many to keep is set per node in Settings (Model tab; H3/LTX Output tab; Music settings), default 50. Prompts are stored in `history/<node>.json` (`minimax_h3`, `minimax_h3_video`, `ltx25`, `music_lyrics`, `music_style`, ...); the folder and files are recreated when missing. A prompt is recorded just before an LLM action and when Generate is pressed (image nodes); text a model wrote is marked and skipped. New module `web/shared/prompt_history.js` + `prompt_history_backend.py`; `history/` is git-ignored. Server restart needed (new routes).

## v1.70.0 — A local LLM and a generation never share the GPU

- **A local LLM and a generation no longer run at the same time (16 GB cards could hang on both).** The server refuses a local LLM request while another LLM or a generation runs, makes translation wait its turn, and refuses Generate while an LLM runs (generations still queue behind each other). Only Open Router and the Vertex proxy are not limited; every other backend, any Connect Custom address included, is. Covers the nodes, the web app and Canvers. **Restart ComfyUI.**

## v1.69.0 — H3 Image camera control, camera numbers, CW/CCW angles

- **Camera Control: turn angles read 0–180° each way.** The H value and the Subject list show the subject's turn with the camera fixed (`45° CCW`, `135° CW`), matching ComfyUI-TJ_NODE. Saved values are unchanged. Reload only.

- **Camera Control: numbers in the sentence (off by default).** A new checkbox in the camera panel asks ComfyUI-TJ_NODE to add distance, azimuth and elevation to the camera sentence. Needs a TJ_NODE with the `values` option; an older one ignores it. Reload only.

- **MiniMax H3 Image Generator: Camera Control, Prompt Enhance and Save Prompt.** T2I and R2I now have the Camera Control panel and switch, ✨ Prompt Enhance and ⌨️ Save Prompt (saved into the node's 📋 Templates). The camera sentence also goes with Write / Enhance / Refine in Prompt Edit. Character Sheet and the video modes are unchanged. Reload only.

## v1.68.1 — Camera direction, angle and preset fixes

- **Fix: changing the camera height no longer rewrites the angle.** The chosen angle is kept; where it is impossible (high from the ground, low from above the head) it is disabled and the nearest possible one stands in until the height allows it again. Reload only.
- **Fix: camera direction names were mirrored.** The H dropdown now matches ComfyUI-TJ_NODE v2.34.0, which swapped left and right in the camera sentence (45° is right front). Reload only.
- **Fix: Save Prompt entries could be lost.** The Prompt Preset window read its list only once, so after ⌨️ Save Prompt it did not show the new entry and its next save erased it. It now reads the list on every open. Reload only.

## v1.68.0 — Prompt buttons and a clearer camera panel

- **Prompt Enhance and Save Prompt on the main prompt box.** Every image node gets **✨ Prompt Enhance** left of Refine, and **⌨️ Save Prompt** right of Prompt Edit, which names the current prompt and adds it to that node's Prompt Preset. Reload only.
- **Camera direction labels say left or right.** The H dropdown reads left front / left rear / right rear / right front (the English sentence itself comes from ComfyUI-TJ_NODE).
- **Camera Control: angle and height have their own handles.** The teal arc now sets the angle (low / eye / high); a new orange vertical bar at the left edge sets the camera height. The dropdowns are H, V (angle), Y (height), Z. The camera sentence box has a fixed height and scrolls, so the panel below no longer moves. Its scrollbar is pink, and the camera panel folds like an accordion from its header (remembered). Reload only.

## v1.67.0 — Camera Control for the image nodes

- **Camera Control on every image node.** Krea2, Z-Image, Flux2 Klein, SDXL, Qwen Image 2.1, Qwen Edit 2511, Anima, Moss and Vertex Image get a switch that opens an ANGLE-style camera panel in the left menu. While on, the camera sentence from ComfyUI-TJ_NODE (v2.32.0 or later) goes with Generate and with Write / Enhance / Refine, and is not added twice to a prompt the LLM already wrote with it. Hidden in upscale, background removal, face redraw, face swap, ANGLE and pose modes. Off by default. Reload only.

## v1.66.2 — Local GGUF context grows on its own

- **Local GGUF context grows on its own.** Enhance, Image-to-Prompt, the llama.cpp translation and the MusicMaker LLM treat the n_ctx setting as a minimum: it grows (up to 131072) when the input and the answer need more, and retries once if llama.cpp still reports a full context. MusicMaker's fixed 8192 is now a 16000 default with the same check. Needs a server restart.

## v1.66.1 — Keep the scroll position on Load more, ROCm installer fix

- **Load more keeps your place.** In the H3 Image, H3 video and LTX galleries "Load more" rebuilt the grid and jumped back to the top; in the Masonry layout (all galleries) re-measuring the tiles did the same. New thumbnails now appear below where you are (`gallery_layout.js` `keepScroll`). Reload only.
- **Installer: ROCm Python and numpy guard.** `install_requirements.bat` now finds `ComfyUI\python_env\python.exe` (AMD ROCm builds such as comfyui-rocm-master) and only restores numpy when its version could be read. Thanks to dog0311 (PR 8).

## v1.66.0 — Gallery Privacy switch

- **Privacy switch in every gallery.** Next to 👁 Show there is now **🔒 Privacy ON / 🔓 Privacy OFF** (one setting for all galleries, remembered, default OFF). ON leaves the pictures marked hidden (◍/◯ eye) out of the thumbnails completely; OFF lists every thumbnail (hidden ones blurred, as before). 👁 Show still peeks at them. Shared code in `ui_sensitive_media.js` (`isPrivacyOn` / `setPrivacy`, `attachSensitiveToggle` hides the whole tile). Reload only.

## v1.65.0 — H3 Image Generator Next Gen

- **Next Gen for the H3 Image Generator.** While a T2I / R2I image is generating, **⏭ Next Gen** appears next to Generate: each click snapshots the whole panel into the queue (📋 lists and cancels entries, the button shows the count). When the running image finishes cleanly entry #1 takes over the panel and runs, then #2 and so on; Stop drops the whole queue. Same behaviour as the video modes; Preview runs and Character Sheet are not queued. Reload only.

## v1.64.0 — Asset Library category management

- **Manage Asset categories.** The Asset tab has a **⚙ Manage categories** button at the bottom of its category column: add, rename, delete (pick where the assets go), reorder (drag or ▲▼); `etc` is fixed. The category column, edit form, picker chips and gallery-import select follow the live list (needs ComfyUI-TJ_NODE with the category routes; falls back to the old 7 names otherwise). Reload only (restart ComfyUI-TJ_NODE's server once for its new routes).

## v1.63.0 — Gallery sub-folders with a folder tree, move, full-window galleries, thumbnail slider, new eye icon

Restart ComfyUI once (new server routes in `nodes.py` / `gallery_tools.py`), then reload the page.

- **Gallery sub-folders: left folder tree, create / rename / delete, move pictures.** Every gallery (image nodes 8, H3 Image, H3 video, LTX 2.5) and the "Image from gallery" picker now has a file-browser style folder tree on the left: ＋ Folder, ✎ rename, 🗑 delete (asks: merge the pictures into the parent folder, or delete folder + files to the 🧹 Tools → Trash), ↻ refresh, drag the right edge to set the width (one width for all galleries). Select pictures (☑ Select / the gallery's Select) → 📂 Move to… (a folder chooser with ＋ New folder & move) or drag tiles onto a folder. Metadata, thumbnails, favorites, hidden-image marks and stitched-video clip lists follow the moved pictures; the `metadata` folders stay hidden in the tree. Counts show only what the gallery lists (H3 Image = pictures, H3 / LTX video = clips; the extracted `frames` and H3's `_latent_checkpoints` / `_manifests` are left out). The picker's top tool tabs and folder dropdown became the tree. New `web/shared/gallery_sidebar.js`; new server routes `/tj_shared/gallery_tools/{dir_make,dir_rename,dir_delete,move}` and `kind` / `exclude` on `/folders` (`gallery_tools.py`, `nodes.py`). **Server restart needed.** See `docs/specs/SPEC_RELAY_GALLERY_FOLDERS.md`.
- **Galleries fill the browser window.** The node galleries moved out of the node (new `web/shared/fullscreen_overlay.js`) and cover the whole window; the picker is 100 % × 100 % and no longer closes when you click outside it. **P** over a node opens its gallery, **Esc** closes it (typing, Ctrl/Alt/Cmd and an open gallery are ignored; ComfyUI's own P = pin still works elsewhere).
- **Thumbnail size slider.** A 🔍 slider (80–480 px) in every gallery sets one thumbnail size for all galleries, Grid and Masonry, saved at once. H3 video and LTX galleries got the Grid / Masonry switch with it.
- **New eye icon.** Visible `◍` (click to hide) / hidden `◯` (click to reveal) replace 👁 / ⊘, same width, and the tile's eye grows with the thumbnail size (clamp 18–52 px). Reload only.

## v1.62.0 — Auto-refreshing model lists, Qwen 2.1 Folder Sequence, preview background, per-tool gallery folders

- **Model / LoRA lists refresh on their own.** A model or LoRA copied into the folders while the page is open now shows up without ComfyUI's Refresh (R): when the window gets focus back, the page becomes visible, or the mouse moves over / focus enters a node, the node's `/models` is read again (at most once per 3 s) and the node's existing Refresh Models work runs only when the list really changed (image nodes 8, H3, LTX 2.5, MusicMaker). The Turbo LoRA box re-reads `/object_info/LoraLoaderModelOnly` on hover / focus with one shared 3 s cache and keeps a picked name whose file is gone. Same behaviour as the web twin. New `web/shared/model_refresh.js`. Reload only.
- **Qwen Image 2.1 EDIT: 📁 Folder Sequence (on trial).** Runs every image of a folder (png, jpg, jpeg, webp, bmp, tiff, natural sort) through Image 1 one at a time with the panel's prompt and settings: Start at, Limit (long edge, px, default 2048), Start / Stop, progress `12 / 100`, failed files skipped and listed, results saved under the image's own file name. The result keeps the image's own size; only an image over the Limit is scaled down to it. Each image is uploaded to `input/tj_folder_seq/` and deleted again after its run (new route `/tj_shared/folder_seq/discard`). Qwen 2.1 only for now — see `docs/specs/SPEC_FOLDER_SEQUENCE.md`. New `web/shared/folder_sequence.js`. State keys `folderSeqOn`, `folderSeqLimit`. **Server restart needed.**
- **Qwen Image 2.1 EDIT: preview background.** A colour box left of the preview ✕ opens a palette (10 colours, Checkerboard, system colour picker, Default) to check whether a result really has a transparent background; only the preview background changes. New `web/shared/preview_bg.js`, state key `previewBg`. Reload only.
- **Image from gallery reads each tool's own output folder.** Every per-tool tab of the gallery picker (and the Asset Library's gallery import) lists the folder set in that tool's ⚙ Settings (`save_subfolder`; H3 images: `img_save_subfolder`, then `save_subfolder`) and the default only when nothing is set. The node-side defaults now match the server's unified folders: `one_anima`, `one_flux2-klein`, `one_krea2`, `one_moss`, `one_qwen21`, `one_qwen2511`, `one_sdxl`, `one_z-image` (were `*-one-tj`; Qwen 2.1's tab read `qwen21-one-tj`). Vertex keeps its fixed folder. Reload only.

## v1.61.0 — H3 Image Generator: its own Prompt Edit, Asset Library references, Write from the reference pictures

- **H3 Image Generator: its own Prompt Edit, Asset Library references.** T2I / R2I's 🔍 Prompt Edit is now a MiniMax H3 Image editor (`minimax/ui_image_prompt_edit_minimax.js`) instead of the shared image-node popup. It keeps that popup's items (analysis image / URL → Prompt Write, Vision Task, LLM settings, Aesthetic, Extra Instructions, LLM seed, Prompt Enhance, Refine, APPLY, KO / EN, backend line, request log) and adds a T2I / R2I switch with the Model Format fixed to "MiniMax H3 Image (T2I)/(R2I)" (sent per request; the shared Model Format setting is left alone) and an R2I reference strip: click a reference to insert its `<Picture N>`. **R2I can take its references from the Asset Library** (Source: Files / Gallery or Asset Library, in the left menu and in Prompt Edit; assets or a project, images only, up to 9 pictures): name them with `@tokens` (type `@` for the list, in the prompt box and in Prompt Edit); for Enhance / Write the `@tokens` are sent as their `<Picture N>` in the input shape the official R2I system prompt reads (one Reference Media line per picture with the asset's name and category, the User Editing Instruction, the User Aspect Ratio Selection from the node's aspect) and turned back into `@tokens` in the result; at Generate the library's own rule turns `@tokens` into `<Picture N>` and the asset files are copied into input/ for the same LoadImage slots. The gallery's Reuse brings the same assets back. In the left menu the library's Load result box starts folded: Load unfolds it and ▸ / ▾ Result folds it by hand (new optional `collapsibleReport` in `reflib_refpanel.js`; the video panels are unchanged). In R2I, **Prompt Write looks at the reference pictures themselves** (files or library, every picture in `<Picture N>` order, ≤1 MP each with its exact aspect ratio) through a new route `/tj_studio_one/llm/h3_image_write` that sends them in the official R2I input shape with the box text as the editing instruction; it needs the Image → Prompt Write backend set to Open Router or Connect Custom (several images in one message). T2I Write still uses the single analysis image / URL. New state keys `imgRefSource`, `imgAssetRef`. **Server restart needed.**

## v1.60.1 — H3 / LTX 2.5 preview resize handle no longer sticks

- **H3 / LTX 2.5: preview resize handle no longer sticks.** If the pointer capture was lost mid-drag (e.g. the progress banner re-rendering under the cursor), the handle kept following the mouse after the button was released. The drag now also ends on lostpointercapture, on a move with no button held, and on a window-level pointerup. Reload only.

## v1.60.0 — Vertex Image: reference images in the left menu, proxy status, Nano Banana names, layout fixes

- **Vertex Image: reference images in the left menu, like H3.** 📎 Attach / 🖼 From gallery moved out of the prompt area into a **Reference Images** accordion in the left menu, built from H3 Image Generator's own slots: click a slot to upload, 🖼 on a slot opens the full gallery picker (INPUT, OUTPUT, all image nodes, H3 Image / Frames, Vertex), ✕ removes, drag reorders, **🖼 Add from gallery** opens the same picker on its Vertex Image tab. Paste (Ctrl+V) or drop on the prompt fills the same slots. Up to 14 (the Gemini image models' limit), sent with the next message and then cleared. State key `refImages`.
- **Vertex Image: proxy connection status.** A line between the left menu and Generate shows whether the Vertex OpenAI Proxy is reachable (green: address + number of image models; red: not connected). Checked at load, every 20 s, when the address changes and on click — with the proxy's model list, which is free. While it is not connected the line shows **Install proxy app ↗** (github.com/designloves2/vertex-openai-proxy); the same link is in the MODEL warning, ⚙ Settings → Model and the manual.
- **Vertex Image: Nano Banana model names.** The image model list, the MODEL summary, the result caption and the gallery info show Nano Banana 1 / Pro / 2 / 2 Preview / 2 Lite / 2.1 instead of the Gemini ids (`MODEL_NAMES` in `core_vertex.js`; the id is still what is saved and sent, hover shows it; unknown ids show as they are). The ↺ button also stays white on hover now.
- **Vertex Image: layout like the other nodes.** Nothing sits on the picture any more except ⛶ full screen and the zoom lock (top right). The image picked in the strip below is the node's IMAGE output (✓ mark; no separate "node output" button). **↪ Continue from this** is in a "Send to:" row under the preview, where the other nodes have theirs. **↻ New variation** is in the prompt header next to Prompt Preset (disabled until a generated image is shown). The chat's prompt history moved out of the picture into its own field above the prompt: one line per turn, the shown image's turn highlighted with its model text and details, a click on a turn shows and selects its image.
- **Vertex Image: chat Delete / Rename work.** They used the browser's own confirm() / prompt(), which some embedded browsers answer with "cancel" without showing anything, so nothing happened. They (and Reset, ↻ New variation and the gallery's multi-delete) now use an in-node dialog (Enter = OK, Esc = cancel); a failed delete / rename says so.
- **Vertex Image: Celebrities dropdown.** Generation → Celebrities is a Deny / Allow dropdown like Person generation instead of a checkbox (same saved true / false). Reference-image help moved into a ? tooltip on the section title.
- **Image picker: Vertex Image tab.** The shared "pick from gallery" picker lists Vertex Image results after H3 Frames (new route `/tj_vertex/copy_to_input`). **Server restart needed.**

## v1.59.0 — New node: Vertex Image ONE STUDIO (chat-style Nano Banana image studio)

- **New node: Vertex Image ONE STUDIO (TJ).** A port of the Vertex AI Studio (Image) app (github.com/designloves2/Vertex-AI-Studio): chat-style image generation and step-by-step editing with Google's Gemini image models (Nano Banana family) through the local Vertex OpenAI Proxy (default `http://127.0.0.1:3000`, called from the ComfyUI server, no GPU work). Built like the other ONE STUDIO nodes and structured after H3: a mode bar (IMAGE now; VIDEO and MUSIC are reserved, greyed-out slots for later), a left menu of accordions (Chats · Model · Image · Generation · Grounding · History), a big preview with zoom/pan/full screen, a strip of the chat's images, the shared prompt tools (Auto Enhance, Refine, Prompt Edit, Prompt Preset, EN/한), ⚙ Settings with Model / LLM / Translation / Node Skin tabs, and a 🖼 gallery built from H3's image gallery (ⓘ info, blur/reveal, Select + delete, ←/→/Esc viewer, wheel zoom, Reuse Setting opens the image's chat and continues from it, Prompt View/Copy, Cache, Tools, Open folder, pick mode). From the app: history with the most recent N images inlined, "Continue from this", attachments (📎 / paste / drop / from gallery), Compact + auto compact, all Vertex options (aspect 10 + auto, 1K/2K/4K, PNG/JPEG, image+text or image only, thinking level, person generation, media resolution, Google Search / partner grounding, region, max tokens, system prompt). No hidden default model: nothing is selected until you pick one. Images: `output/vertex-image-one-tj/` (original bytes, never re-encoded, metadata in a sidecar json so the proxy's thought-signature cache still matches); chats and attached references: `output/vertex-image-one-tj/assets/chats/<id>/`; settings: `config_vertex.json` (user data, not committed). Outputs: IMAGE (picked result) and prompt. Code: `vertex_studio_backend.py`, `web/vertex/`. Node Skin key `vertex`, prompt preset pool `vertex`. **Vertex as an LLM / translation backend, this node only:** ⚙ Settings → LLM (Prompt Enhance, Image → Prompt Write) and → Translation list one more Backend entry, "Vertex", with a model picker from the proxy's chat models. The choice is kept in `config_vertex.json`, so the shared settings (e.g. Connect Custom pointed at Ollama / LM Studio) stay as they are, and no other node lists Vertex (shared code takes an optional `extraBackend` / `route` that only this node passes). **Paid calls only when needed:** an identical request (same model, history, images, options) reuses the earlier result instead of calling Vertex again (the app's cache; `assets/request_cache.json`, last 300), marked "♻ reused earlier result (no new call)"; **↻ New variation** on an image asks for a fresh one after a confirm. One Generate = one image call (Enhance only if Auto Enhance is on). Token usage per turn is shown when the proxy reports it, and Stop says the sent request is still billed. Node only — no web / Canvers port (user decision). **Server restart needed.**

---

## v1.58.0 — Moss I2I Depth tab and EDIT mode, Turbo LoRA switch for every image node, H3 Frames picker tab

- **Moss Image: I2I Depth tab and EDIT mode.** Mode order is now T2I · R2I (bboxes) · I2I · EDIT · INPAINT. I2I has two tabs at the top of its left menu: *Basic* (the existing latent re-noise) and *Depth* (MoGe 3 estimates the source's geometry, silhouette or depth, and MOSSImageControl + the color/depth control LoRA keep that pose; official control preset: temporal score rescaling 0.95, shift 5, skip layer guidance layer 24). *EDIT* is a new mode: instruction + source (+ up to 3 references) through TextEncodeMOSSImageEdit and the edit LoRA, official values 30 steps / CFG 4 / euler / normal, skip layer guidance layer 22, 1.0 MP. Send to buttons connect every mode (T2I/R2I → I2I, Edit, Inpaint; I2I → Edit, Inpaint; Edit → Edit, I2I, Inpaint; Inpaint → I2I, Edit; gallery gets → Edit); a sent image now sets the target's working size, and Inpaint drops its old mask. Prompt Enhance has its own system prompt for EDIT. Needs ComfyUI 0.43+, `moss_image_color_depth_control` and `moss_image_edit_lora_rank_64_bf16` in models/loras, a MoGe model in models/geometry_estimation. Reload only.

- **Turbo LoRA for every image node.** Pick one Turbo LoRA (+ strength, default 1) in ⚙ Settings → Model tab, then switch it on with the **Turbo Mode** capsule above SEED in the left menu: while it is on the LoRA is added in front of your LoRA slots for the run (the slots themselves are not changed). The switch is disabled ("no Turbo LoRA") while no LoRA is set. Z-Image, Klein, Qwen Image Edit 2511, Qwen Image 2.1, Krea2, SDXL, Moss; Anima keeps its own 8 steps / CFG 1 behaviour and shares the same switch. Code in `web/shared/turbo_lora.js`; state keys `turboLora`, `turboStrength`, `turboMode`. Reload only.
- **Image picker: H3 Frames tab.** In the "pick from gallery" picker (and Reference Library import) the H3 Image tab now lists H3's own stills only (`/minimax_h3_one/images`, no clip last frames) and a new **H3 Frames** tab right after it lists the extracted frames (`?scope=frames`) so they can still be attached.
- **Compare view no longer sticks to the next run's preview.** After a source-vs-result compare, the next generation's live frames used to appear squeezed beside the old comparison; the old compare view is now removed when the first live frame arrives (Moss and the other image nodes).

## v1.57.1 — Node_Update.bat: one-click updater

- **`Node_Update.bat` — one-click updater.** Double-click it in the node folder to update this pack and ComfyUI-TJ_NODE with `git pull` when ComfyUI-Manager blocks the update; it lists the latest changes and offers to run `install_requirements.bat` afterwards (default N). If the plain pull is refused because of files changed on this PC, it copies your settings (`config_*.json`, favorites, templates, `studio_llm*.json`, `sensitive_media.json`) to `custom_nodes\_node_update_backup\`, puts the other local edits aside with `git stash`, pulls, and puts your settings back. Tested against throwaway repositories (plain update, update with a changed settings file, blocked pull, folder paths with spaces and parentheses); ASCII only, no restart needed to ship it.

## v1.57.0 — LLM works without local model files: default backend Connect Custom, guidance on missing models

- **LLM works on a PC without local model files.** (1) Default backend: when no backend was ever chosen, the LLM panel and the music LLM default to Connect Custom instead of Local GGUF (fixed, never switched automatically; a saved choice is never changed; `/tj_studio_one/llm/models` also returns `gguf_available` / `text_encoder_available` for information). (2) Error text: a local backend (GGUF / ComfyUI Native) asked for without a real model now answers "No .gguf model found in models/text_encoders. This backend needs a local model: put one there, or switch the backend to Open Router / Connect Custom (no local model needed)." (text-encoder variant for ComfyUI Native) from Enhance, Image-to-Prompt and the music LLM, and the `NO_GGUF_FILES_IN_MODELS_TEXT_ENCODERS` / `NO_TEXT_ENCODER_FILES_FOUND` placeholders no longer show as the model name in the live LLM line. (3) The LLM settings now say that OpenRouter / Connect Custom need no model file. Restart ComfyUI.

## v1.56.1 — Installer adds soundfile (fresh-PC TJ_NODE load failure), LLM live line at the bottom center

- **Installer adds `soundfile`.** ComfyUI-TJ_NODE imports `soundfile` unguarded (`nodes/reflib/nodes.py`), but ComfyUI and that pack's own `requirements.txt` do not list it, so on a fresh PC the whole TJ_NODE pack failed to load. `install_requirements.bat` / `.sh` now `pip install soundfile` up front (and it is in this pack's `requirements.txt` for manual installs). Run the installer again, or `python_embeded\python.exe -m pip install soundfile`, then restart ComfyUI.

- **LLM live line moved to the bottom center.** The running-LLM line (tokens, speed, time) sits at the bottom center of the page instead of the bottom left, so it no longer overlaps the left menu / Generate buttons. Reload only; the web twin already matches (v0.22.3).

## v1.56.0 — Gallery tools: cleanup, folder merge and trash in every gallery

- **Gallery tools (🧹 Tools) in every gallery.** One popup with three tabs, in the 8 image-node galleries, the H3 image and video galleries, LTX 2.5 and Music. *Cleanup* scans the folder (media files, metadata, image and video thumbnails, favorites) and lists what is left over: metadata and thumbnails whose file is gone, temp files, missing or outdated thumbnails (rebuilt, images and videos), empty folders, favorites pointing at deleted files; each item is a checkbox, plus an optional "rebuild all thumbnails". *Merge folder* imports a chosen folder into the current one (media, metadata, music covers), renames a clashing file to `<name>_<folder name>`, rewrites every path stored in the metadata (sidecar, the copy inside PNGs, other clips' metadata that listed the moved files, favorites, the blurred-media list), rebuilds the thumbnails and removes the emptied folder; a preview shows the renames first. *Trash* keeps everything cleanup/merge removes (in `user/tj_gallery_trash`, outside output/) until you restore or empty it. Logic is in the new `gallery_tools.py` (no ComfyUI imports), UI in `web/shared/gallery_tools.js`. Restart ComfyUI.

## v1.55.0 — H3 image live preview, whole-set gallery delete, video frames out of the image gallery, 4th image LoRA

- **Image Generator uses all 4 LoRAs.** The LoRA panel allowed 4 but the T2I/R2I graph silently dropped the 4th; it now chains all four (Character Sheet keeps its 3).
- **H3 Image Generator live preview.** T2I/R2I now wire `ModelPreviewOverrideKJ` before the KSampler (one frame per step) so the preview box shows sampling live like the video modes. Needs Live Preview on in Settings and comfyui-kjnodes.
- **Gallery delete removes the whole set.** Delete now removes the media, metadata json, image thumbnail and the video thumbnail (`_thumbs/<name>.jpg`, which was left behind before and could be reused by a later file of the same name); renaming drops the old video thumbnail. Applies to every node gallery and Music. Restart ComfyUI.
- **H3 image gallery no longer lists video last frames.** `<folder>/frames/*` is hidden from the Image Gallery (`/minimax_h3_one/images?scope=frames` lists them); the image picker gets an Images / Video frames tab. Restart ComfyUI.

## v1.54.0 — Split Sigma follows the Turbo step, Postprocess Latent Upscale reuses the clip record, full sampler lists for H3 video

- **H3 video Sampling shows every sampler and scheduler.** Text To Video, Image to Video (F/L) and Reference to Video (one shared Sampling panel) now list all 66 samplers and 11 schedulers of ComfyUI's KSampler, read from `/object_info/KSampler` (short built-in list as the fallback; a saved value outside the list stays selectable). PDD still pins the sampler to euler. Reload the page.

- **Postprocess → Latent Upscale (Use H3) reuses the clip's own record instead of always running the LLM.** A clip that has an H3 prompt in its record is upscaled with the generation mode, prompt and (for Reference clips) reference images saved there: T2VA runs text only, FL2VA uses the clip's first and last frame, REF2VA loads its saved reference images with their MP and size — no LLM, so it starts at once. Only when the record is lost, the prompt is not an H3 brief, or a reference image it used is no longer in the input folder, does it switch to FL2VA and use the LLM. That fallback now analyses only two images — the clip's first and last frame (it used to sample up to eight) — and if the clip still has a prompt (a Reference brief or an LTX prompt) the LLM revises that prompt into an FL2VA prompt from the two frames; with no prompt at all it writes a new FL2VA prompt from them. Reference videos/audios are not carried over, and a clip that used only library assets (no reference image files) takes the FL2VA path. Reload the page.

- **Split Sigma works with any Turbo step count (4, 6, 8 …).** The Turbo steps field is no longer locked while Split Sigma is on, and the total is now the Turbo step: **Turbo step = LOW Sigma + HIGH Sigma** (e.g. 7 = 6 + 1, 8 = 7 + 1, 8 = 6 + 2); typing in either field sets the other. It applies to both **H3 Latent Upscaler** and **H3 Latent Upscale Tiled (TJ)**; HIGH defaults to 1 for both, and the Tiled HIGH field has a tooltip recommending 1 because the tile method is slow. The stored value is now HIGH (`hiresHighSteps`); older saves and clip records are converted (HIGH = 8 − old LOW). Turbo None keeps its fixed 8. Postprocess → Latent Upscale (Use H3) gets the same two fields in its own settings (`Turbo step` default 8 and `HIGH Sigma step` default 1, saved as `ppH3Steps` / `ppH3HighSteps`): the clip is encoded and upscaled, then only the HIGH Sigma steps of the Turbo step schedule are sampled, so 4- and 6-step LoRAs work and the refine can use more than one step. Defaults keep the old 7 + 1 behaviour. Reload the page.

## v1.53.1 — Image Generator: full sampler / scheduler lists

- **The Image Generator's Sampler and Scheduler lists are now complete.** Both dropdowns (Text to Image / Reference to Image) show every sampler and scheduler of ComfyUI's own KSampler node (66 samplers and 11 schedulers on this PC), read from `/object_info/KSampler`, so new ones appear automatically; the short built-in list is only the fallback. A value saved earlier that is not in the list stays selectable. The video Sampling section is unchanged. Reload the page; no server restart needed.

## v1.53.0 — H3 Image Generator: Sampling panel, H3 prompt weight, Send to R2I, result mouse controls; online manual

- **Sampler / Scheduler / CFG / Shift for the Image Generator (T2I and R2I).** A new Sampling panel: Sampler (euler), Scheduler (simple), Steps (6), CFG (1) and **Use Shift** (off by default; on shows a Shift value, default 3, and patches the model with `MiniMaxH3SigmaShift`, or `ModelSamplingAuraFlow` if that node is missing). Saved in the image record and restored by Reuse Setting. Character Sheet is unchanged.
- **H3 prompt weight (Text to Image).** A toggle, on by default: adds a 1024x1024 pure-black `EmptyImage` as reference image 0 of the conditioning node, because Text to Image gives better results with it. Tooltip explains it.
- **Warn if no reference image (Reference to Image).** Option, on by default: with no reference loaded, Generate shows a clearer notice popup instead of running; turn it off to run without a reference.
- **Send to R2I.** A Text to Image result gets a ➡ Send to R2I button that adds the picture as a reference image (1.0 MP) in Reference to Image and switches the mode.
- **Result images respond to the mouse.** On Image Generator results (and the live preview): wheel zoom around the cursor, drag to pan, double-click to fit; the ⛶ fullscreen button now works for images. Videos are unchanged.
- **Manual online.** The README now opens with the manual, and the `manual/` pages are published with GitHub Pages so the English / Korean viewer can be read in the browser before installing: https://designloves2.github.io/ComfyUI-TJ_NODE_STUDIO_ONE/manual/
- Reload the page; no server restart needed.

## v1.52.1 — fixed RelayVSR seed, n_ctx 16000, Image Generator prompt bar

- **RelayVSR gets a fixed, editable Seed (default 42).** It used a new random seed on every run; now the Seed field in the RelayVSR options (left Upscale and Postprocess C. Upscale) defaults to 42 and can be changed, like ReCaVSR's. The same clip with the same seed gives a byte-identical result (checked twice at 1024x1536). The seed is saved in the upscale record. Reload the page.
- **Default n_ctx is now 16000 everywhere.** The image nodes' LLM panel (was 4096), the server's LLM routes (was 4096) and the llama.cpp defaults of H3 / LTX / Translation (were 16384) all use 16000; values you already saved are not touched. The official MiniMax H3 Image R2I prompt is about 11,000 tokens, so a local GGUF needs at least that. Server restart required.
- **Image Generator prompt bar.** Auto Enhance now sits just left of 🔧 Refine, and the Generate button shows "Running…" again after an Auto Enhance.

## v1.52.0 — ReCaVSR / RelayVSR upscalers, official H3 Image nodes, native Generate Text options

- **H3 Image Generator uses the official MiniMax H3 Image nodes (Text to Image / Reference to Image only).** The graph is now UNETLoader → KSampler (cfg 1, euler/simple, default 6 steps) with `MiniMaxH3ImageConditioning`, `ConditioningZeroOut` and `ResizeImageMaskNode` (up to 9 references, each with its own MP); the old Latent / Turbo / 2nd-pass choices are hidden for these two modes. **Character Sheet is unchanged** (still the video-pipeline route). New ⚙ Settings → H3 Model panel **Image Generator models**: MODEL (T2I and R2I separately), CLIP and VAE for images only; empty = fall back to the video models. The T2I and R2I prompts from the ComfyUI templates are new Model Formats, **MiniMax H3 Image (T2I)** and **(R2I)**, picked automatically from the current mode in Prompt Write / Enhance (the JSON answer is reduced to `expanded_caption`). Server restart required (new config keys, `h3_image_formats.json`, availability list).
- **ComfyUI-native Generate Text details in every LLM setting.** One shared block (max_length, Sampling Mode, temperature, top_k, top_p, min_p, repetition_penalty, presence_penalty, seed, thinking, use_default_template, mtp) in the image nodes' LLM tab, H3 / LTX LLM Setting, MusicMaker's ComfyUI backend and Translation (native). Image→Brief, Write, Translate and MusicMaker now build their `TextGenerateV2` (or `TextGenerate`) node from these values. Reload the page.
- **Two more video upscalers for MiniMax H3: ReCaVSR and RelayVSR.** Both are new choices in the left-panel **Upscale** section and in **Postprocess → C. Upscale** (they also work as the first pass of the 2-pass upscale). **RelayVSR** uses ComfyUI core nodes (`RelayVSRConditioning`, `VSRDecode`; one sampling step) and has no options: the x2 file doubles and the x4 file quadruples the size, and on a 16GB card only the x2 model is practical. **ReCaVSR** (needs the `ComfyUI-ReCaVSR` pack) exposes every option of its node: Scale, Color fix, Decoder, Kernels, KV offload, Encoder and Seed. The model files are chosen in ⚙ Settings → **UpScale Model** (RelayVSR UNET + VAE, ReCaVSR transformer, and the Wan 2.2 VAE for decoder `vae`) with the download paths shown there; they are saved in the settings file and offered from the new `recavsr_models` list of `/minimax_h3_one/models`. `install_requirements.bat` / `.sh` and the startup dependency banner now include ComfyUI-ReCaVSR (its weights go in `models/recavsr`, they are not downloaded by the script). The README and the manual list the download paths. The gallery's own ⬆ Upscale bar is not changed. Server restart required (new settings keys and the availability list); then a page reload.
- **Added a Korean / English user manual (`manual/`).** Open `manual/index.html` in a browser (no server needed): a language button switches Korean / English, with search, a light / dark theme and previous / next links. 15 pages: Getting started, Common features, the 8 image nodes, MiniMax H3, LTX 2.5, MusicMaker and ITDA, each with screenshots of the real node. H3 covers the Asset tab, every left-panel section, Prompt Edit / Prompt Write, Face Refine, Postprocess, Image Generator and both galleries; LTX covers the Director timeline and Prompt Edit; ITDA covers the timeline tools, transitions, Auto Stitch, AI Detect and the shortcuts. Content is written from the code and the README tables; behaviour that could not be confirmed from the code is not stated. No code of the nodes changed. Page reload not needed.
---

## v1.51.1

- **Node Skin now reaches the secondary purples and the stray grays.** The lighter / darker / bluer purples the nodes use next to the key color (H3 and LTX titles and borders, link colors, the piano roll selection, the ITDA accents) now follow HighLight with the same hue shift, saturation and brightness they have against the default key color. Every gray that was not one of the standard steps is folded into the nearest step (Panel / Text field / Raised / Border / Border hover for dark grays, the text steps for light grays, also as backgrounds), so changing a step changes all of its neighbours. Pure black and white are left alone. With the default colors nothing is rewritten. Going back to the defaults without a reload leaves the folded grays on their step (a reload restores the exact originals). Page reload only.
- **Node Skin reaches the last hard-coded purple switches.** The H3 "Same as generation / Fixed model" and "H3 Latent Upscaler / H3 Latent Upscale Tiled (TJ)" switches (and the override toggle) used a different purple than the brand color, so a skin never changed them; they now use the brand color. Page reload only.
- **H3 Split Sigma: LOW and HIGH steps are two linked fields.** LOW Sigma step and HIGH Sigma step now sit side by side; typing in either one sets the other so they always add up to 8 (LOW 1~7). Page reload only.
---

## v1.51.0

- **Node Skin: every ONE STUDIO node can have its own colors, saved per node.** Each node's own ⚙ Settings has a new "Node Skin" tab (MiniMax H3, LTX 2.5, the eight image nodes, MusicMaker; ITDA through a button in its App Settings; the node's right-click menu has "🎨 ONE STUDIO Node Skin…" too). Every color is a small box: click it for a spectrum popup (HEX / RGB, eyedropper, before / after, the colors you saved). The main three are Title Color, Node Color and HighLight Color; fine tuning sets each part on its own: the real (canvas) node's frame, title text and title dot, every text color (text, white, light gray, gray, mid gray, dim, brand), panels, text fields, raised / hover surfaces, borders and the status colors. A sample node stays in view. Apply puts the colors on every node of that kind at once, live, with no reload. A part you did not set follows the main colors (↺ gives it back). Skins are named sets of colors shared by every node: save one from any node, then Use it on another or on All nodes. Colors are kept in the browser and in the new `config_theme.json` (`/tj_studio_one/theme`), so another browser shows the same look. Text colors are rewritten by CSS property, so the same purple can be a different color as text than as a background. With the default colors nothing is observed or rewritten. New: `web/studio_theme.js`, `web/shared/studio_theme.js`, `web/shared/ui_theme_dialog.js`; `nodes.py` route. Server restart required for the saving; the rest is a page reload.
---

## v1.50.1

- **Fix: LTX 2.5 could not use gallery upscale, frame interpolation, resize or the Postprocess mode even with the nodes installed.** `/ltx25_one/node_availability` listed only 29 nodes, so the nine that `graph_builder_ltx25.js` and `ui_gallery_ltx25.js` check by name (`RTXVideoSuperResolution`, `FlashVSRInitPipe`, `FlashVSRNodeAdv`, `RIFEInterpolation`, `TJ_VideoResize`, `TJ_NODE_RTXVSR`, `TJ_NODE_RTXDenoise`, `TJ_SkinRetouch`, `GLSLShader`, `SplitImageWithAlpha`) always counted as missing and each step threw "... is not installed". They are listed now. Server restart required.
- **Split Sigma: a Final MP below Start MP is raised to Start MP.** The latent "upscale" used to shrink the picture when Final MP was typed lower than Start MP. `hiresMp()` now returns `final = max(final, start)` for both upscalers, the size line says "Final MP is below Start MP, so it is raised to Start MP", and the input field keeps the value you typed (`hiresMpTyped`). Postprocess Latent Upscale (Use H3) is not affected. Mirrors the web twin. Page reload only.
- **FlashVSR seed 0 means random (H3 and LTX 2.5).** `buildFlashVSR` replaces a seed of 0 with a fresh random seed and writes it back to the params, so the clip's recorded `upscale.seed` is the seed that really ran. The gallery no longer turns a typed 0 into 42 (an empty or non-numeric seed is still 42), and the seed box says "0 = random seed". Page reload only.
- **`discard_input` only deletes names the app itself made.** It accepted any file starting with `<prefix>_`; it now needs `<prefix>_<8 hex>_...` (from `copy_to_input`) or `<prefix>_seed_<8 hex>.png` (from `clip_last_frame`), so one of your own input files can never match. Server restart required.
- **Fix: settings files are written atomically and an unreadable one is never silently erased.** `config_*.json`, favorites, prompt sets, studio LLM settings and the sensitive-media list were opened with `"w"` and dumped in place, so a crash or kill mid-write left a truncated file; `_load_config` then read it as `{}` and the next save wrote defaults plus the one changed value over every other setting. Writes now go to a temp file and are swapped in (`_atomic_write_json`, with a retry for Windows file locks), and a file that exists but is not valid JSON is copied to `<name>.unreadable-<time>` before anything saves over it. Server restart required.
- **Fix: short ffmpeg / ffprobe calls no longer run on the event loop.** Gallery thumbnails, `media_info`, `video_info`, `clip_last_frame` and the One-Take stitch's size probe called `subprocess.run` straight inside async handlers, so a probe that hung (broken file, slow drive) froze every ComfyUI request for up to 30-60 s. They now run in the executor (`_subprocess_run`). Server restart required.
- **Fix: Postprocess resize settings, "save the un-processed clip too" and the H3 Image Generator sub-mode survive a reload.** H3 and LTX 2.5 wrote `resizeMode`, `resizeUpscaleMethod`, `resizeTargetPx`, `resizeRatioW/H`, `resizeMegapixels`, `resizeTargetWidth/Height`, `resizeCropMode` and `saveUnprocessed` (H3 also `imageGenMode`) and called `persist()`, but they were missing from `defaultState`, so the next load dropped them. Defaults equal the values the panels already fell back to. Page reload only.
- **Fix: a prompt with an @token inside quoted speech can be translated again.** `maskProtected` masks the `@token` first and the quote around it afterwards, so the quote's stored text held another `⟦n⟧` marker; `unmaskProtected` restored markers in one pass, counted one fewer than the tokens and rejected the translation every time (`She waves at @maya and says "Hello @maya, come here".`). Markers inside a restored part are now expanded too (depth limit 8) and counted as used; a lost or doubled marker is still rejected. Same for `[Shot N]`, `At MM:SS` and `<Picture N>` tags inside quotes. Found by the web twin's audit. Page reload only.

---

## v1.50.0

- **LLM live monitor on the page.** A small line at the bottom-left shows every running LLM call from the `tj_llm_progress` events: backend, model, phase (reading input / thinking / writing / done / error), token count, tok/s and seconds, `~` for estimated counts, a note when the answer was cut off (max tokens) and when a streaming call is quiet for 30 s. Loaded by the shared LLM panel and the H3 and LTX nodes (`web/shared/llm_live.js`). Page refresh only; the local GGUF numbers need the server restart above.
- **Fix: replacing an image while its missing-file check was pending no longer clears the new image.** The 404 check on a saved source image (Z-Image, Klein, Qwen Image Edit 2511, Krea2, SDXL, Anima) now ignores its result if the slot was replaced meanwhile, so I2I no longer fails with 'No source image uploaded.' Reload the page.
- **Fix: Native (ComfyUI TextGenerate) studio route no longer errors with `'PromptServer' object has no attribute 'last_prompt_id'`.** The progress hook called ComfyUI's own hook for the route's own thread, which needs a running queued prompt; now it is skipped there. Needs a ComfyUI restart.
- **Studio LLM routes report like the core LLM (TJ) node.** `/tj_studio_one/llm/enhance` and `/image_to_prompt` take an optional `call_id`, send `tj_llm_progress` websocket events (local GGUF enhance and Image→Prompt (text and vision) stream live with real token counts and `finish_reason`, and ComfyUI TextGenerate reports its token count live (both through the studio routes and for graphs the page queues itself, such as the native translate); the other routes send start and end only) and return `usage` and `call_id` in the JSON. Token counts are estimates (`estimated: true`). A reply with only a closing `</think>` now keeps just the text after it. Needs a ComfyUI restart. Spec: `docs/specs/SPEC_RELAY_LLM_LIVE_LOG.md`.
- **Kimchy upscaler replaced by our own fork, "H3 Latent Upscale Tiled (TJ)".** The Upscaler B node is now `TJLatentUpscaleTiledMP` from [H3-Latent-Upscale-Tiled-TJ-](https://github.com/designloves2/H3-Latent-Upscale-Tiled-TJ-) (a modified copy of ComfyUI-Kimchy-Minimax-H3-Suite, Apache-2.0, credit kept). The fork fixes `Expected all tensors to be on the same device, but got mat1 is on cpu` above about 2.5 MP (the input stayed on the CPU while the model was on the GPU). Labels, error text, availability lists and installer scripts point to the new pack; internal names are renamed too (`"kimchy"` -> `"tiled"`, `hiresKim*` -> `hiresTiled*`); old saved states, presets and clip metadata are migrated on load. Install the new pack and restart ComfyUI.
- **H3 "7+1 hi-res finish" is now called "Split Sigma"** (checkbox, Settings label, error messages; the saved key `hiresFinish` is unchanged). With the **H3 Latent Upscaler** the split step is editable: new field **LOW Sigma step (1~7, 7 recommended)** (saved as `hiresSplitStep`, default 7, also in presets and clip metadata, restored by Reuse Setting) and a calculated line **HIGH Sigma: 8 − LOW steps — the latent upscale runs here, then these steps at Final MP**. The first LOW steps of the 8 turbo steps run at Start MP, the HIGH steps at Final MP. The Kimchy upscaler stays at 7. The explanation is a `?` tooltip next to the Split Sigma checkbox instead of a text block. Postprocess -> Latent Upscale (Use H3) keeps its fixed split of 7.
- **"Upscaling in progress..." banner for the latent upscale.** It showed only once the last-step sampler reported progress, so the whole upscale looked frozen with no message. It now appears as soon as the first stage finishes its last step, in yellow, 24 px, over a semi-transparent dark layer centred on the preview.
- **H3 main prompt list scrolls again with many clips.** The list sat in a block box, so it grew to the height of all its clips and the extra clips were cut off with no scrollbar (6 clips showed only the first). The box is now a column flex box, so the list is as tall as the space and scrolls.

---

## v1.49.3

- **OpenRouter selected but no model set: a popup tells you to pick one, and nothing is sent.** "OpenRouter 모델이 선택되지 않았습니다. 설정 > LLM 에서 모델을 선택하세요." (Translation: "설정 > Translation LLM"). Image nodes: Image -> Prompt Write (vision model), Prompt Enhance and Refine (text model); the translation function; H3 Prompt Write and Refine; LTX 2.5 Brief and image-vision steps. There is no default model.

---

## v1.49.2

- **Local GGUF (image nodes): too long an input is refused up front.** Prompt Enhance / Refine / Image -> Prompt Write now estimate the input size before the model is loaded: if it cannot fit the context (n_ctx) it fails at once with "The input is too long for the local model: about N tokens, context is M" instead of failing minutes later with "decode: failed to find a memory slot"; otherwise Max tokens is cut to what still fits, so the answer cannot fill the context. Needs a ComfyUI restart.
- **Translation LLM setting in every node's Settings.** The image nodes (new "Translation" tab next to Model / LLM) and LTX 2.5 ("Translation LLM" tab) now have the same Korean <-> English backend / model choice as the H3 Settings. It is the one server-side setting, so a change in any node shows in all nodes and pages at once. The H3 and the new panels no longer pre-select `google/gemini-2.5-flash` for an empty OpenRouter model.
- **Gemma 4 answers no longer show their thinking and the answer twice.** The local model writes its thinking, then `<channel|>`, then the answer; only the part after the last `<channel|>` is kept. Needs a ComfyUI restart.
- **Image -> Prompt Write works from the image alone; a new checkbox "기존 글 반영" merges the prompt box's text in.** Before, the text already in the box (an old Refine / Enhance result, for example) was always sent along and could bring things the image does not show (a person) into the new prompt. The checkbox is off by default and remembered.
- **"한글 번역 사용" checkbox in each node's Settings (Translation tab / H3 Translation LLM tab / LTX 2.5 Translation LLM tab).** Off = no automatic translation: nothing is translated before Generate, the Korean view is not written after Write / Refine, and the Korean side of the Refine result waits for its "EN → KO" button. The EN / 한 button stays and translates once each time it is pressed. Remembered per node type (Krea2, Z-Image, Klein, SDXL, Qwen 2511, Qwen 2.1, Anima, Moss, H3, LTX 2.5), on by default.
- **A model's thinking text no longer lands in the prompt box.** When a local / native model writes its reasoning instead of the prompt (it ignored "do not include thinking" and /no_think), Prompt Enhance and Image -> Prompt Write fail with "The model wrote its thinking instead of the prompt..." and the box is left as it was. Needs a ComfyUI restart.
- **A long text that fails translation no longer floods the queue.** When the whole-text translation lost a protected part twice, the text was translated one line at a time, one queue job per line (a 50-line text = 50 jobs). That fallback now runs only for texts of up to 12 lines; longer ones fail with "Translate failed".
- **Image nodes, Prompt Refine result: English on the left, Korean on the right.** The "original vs refined" comparison with red highlighted words is gone (it compared the Korean text with the English result, and the changed words were not reliable). The Korean side is translated while the window is open ("⏳ 번역중 (한국어로)…"); Apply puts both into the field, so no second translation runs unless the English was edited.
- Spec for the web twin and Canvers: `docs/specs/SPEC_RELAY_V1_49_2.md`.

---

## v1.49.1

- **Image nodes: Settings now has Model / LLM tabs** (Krea2, Z-Image, Klein, SDXL, Qwen Image Edit 2511 / 2.1, Anima, Moss), like the video nodes. The model pickers and every other option are in "Model", the Prompt Write / Enhance backend block is in "LLM". The Settings button inside the Prompt Edit popup opens the LLM tab.
- **A field being translated is covered by a dark layer with "⏳ 번역중 (영어로)…" / "(한국어로)…"**, on every field that has the KO / EN button (main boxes and the Prompt Edit popups), for every kind of translation: the EN / 한 button, the ↻ button, the Generate step, and the Korean view that Write / Refine fill in the background. The layer blocks typing until the translation is done.
- **No hidden OpenRouter model.** An empty OpenRouter model used to be replaced by `google/gemini-2.5-flash` (server defaults, the Settings list that picked it and saved it, music node). Now an empty model stays empty: the Settings list shows "— choose a model —" and a request without a model fails with "No OpenRouter model is set - choose one in Settings." Server part needs a ComfyUI restart.
- **LLM settings no longer put old values back.** Each image node's LLM settings block saved a whole copy taken when the node was built, so saving one field could overwrite a model or backend that was changed meanwhile in another node, page or tab. It now saves only the fields that were changed.
- **OpenRouter "returned no text" errors name the model that was used and the finish reason**, and no longer suggest another model. Takes effect after a ComfyUI restart.
- **Qwen Image 2.1: Settings opened from the Prompt Edit popup no longer appears behind it.** Its settings screen sat one layer below the popup (the other image nodes were already above it).

---

## v1.49.0

- **Korean ↔ English button on every H3 prompt field** (clip prompts, Prompt Edit, the common header / tail, the image prompt, the character sheet prompt, the Face Refine prompt). The English text is what the model gets; the Korean text is its view. Typing in either view is kept; before a run, a field that was last edited in Korean (or has Korean typed into the English box) is translated to English first. Dialogue in `<d>…</d>`, `<Picture N>`, `[Shot N] At MM:SS`, `@tokens`, quoted text and LoRA trigger words are never translated. Prompt Write / Refine / Split / Merge write the English and fill the Korean view right after.
- **Settings → new tab "Translation LLM"**: the translation model (Native CLIP / OpenRouter / Llama GGUF / Connect Custom) is one setting for every node, stored on the server and pushed to every open page at once.
- **Merge clips** (Prompt Edit and next to "Split into clips"): tick / clear the "clip break" between clips to make groups (1-2, 3-4, 5-6-7 at once), drag to reorder; shots are renumbered and moved by the length of the clips before them. A clip set longer than 15 s is flagged red in the clip list (not blocked) until its time is 15 s or less.
- **Prompt Write asks which kind**: Single Shot (as before), Long Shot (one prompt over a total length, cut into clips in the result window) or One-Take (total length, One-Take rules, cut into clips).
- **Refine now reads the Common header / tail** too (as read-only context).
- Prompt sets keep the Korean view of the common header / tail (takes effect after a ComfyUI restart).
- **Korean ↔ English button on the eight image nodes** (Krea2, Z-Image, Klein, SDXL, Qwen Image Edit 2511 / 2.1, Anima, Moss) and on the **LTX 2.5 clip prompts**, with the same "Translating…" guard before Generate.
- **Long Shot Write keeps the action moving**: the request now says the piece is one event moving forward in time, every window picks up exactly where the previous one ended (pose, position, direction, speed) and never restarts from the opening pose; only the camera angle / framing / lens may change.
- **Long Shot Write switches to Reference mode by itself** (a long shot is separate clips rendered from the references, never chained). The reference pictures count as the original image only in the first window; later windows only keep the people, outfits, style and place consistent. The request also tells the model that times stay below the total length ("00:11.500, never 01:11.500").
- **One-Take Write switches One-Take on by itself**: choosing One-Take in the Write menu sets Continuity to One-Take (latent) and ticks the One-Take prompt rules, no keyword needed in the prompt.
- The KO / EN button no longer sits on top of a prompt field's scrollbar: it moves left of the scrollbar while the text overflows and back to the corner when it does not.
- Translation no longer inserts made-up `⟦n⟧` markers when nothing is protected.
- LLM requests (Prompt Write, Refine, translation) no longer time out after 60 s in the frontend.
- Spec for the web twin and Canvers: `docs/specs/SPEC_RELAY_V1_49_0.md`.

---

## v1.48.0

- **Postprocess -> Latent Upscale (Use H3): Split mode (long clips).** Tick it, then give the seconds per piece (or a piece count): the clip is cut into pieces, each piece is upscaled on its own queue turn (VRAM is freed between turns), and the pieces are joined into one clip. Works with both upscalers. The pieces overlap by a few frames (an H3 piece is 17k+5 frames) and the join trims the overlap, so no frame is lost; the joined clip carries the source's own sound unchanged. Recoverable after a reload like the other split runs.
- **Joined clips play on an iPhone.** The re-encoding joins (One-Take overlap, sound replacement, Split mode) wrote H.264 level 6.2 at an odd 24.08 fps, which iOS refuses to play. They now write constant frame rate, yuv420p, High profile, level 5.1.
- **Postprocess -> Latent Upscale (Use H3):** typing a Final MP no longer puts the panel's scroll back to the top.
- Spec for the web twin and Canvers: `docs/handoff/SPEC_RELAY_V1_48_0.md`.

---

## v1.47.0

- **MiniMax H3 7+1: Upscaler switch.** Under Turbo -> 7+1 (Turbo LoRA or Turbo None) a slot switch picks the last-step upscaler: **H3 Latent Upscaler** (the existing one, default) or **H3 Kimchy Up Scaler** (new; tiles the picture, so 2.0 MP is fine where the Latent Upscaler's sweet spot on a 16 GB card is 1.6 MP). Each upscaler keeps its own Start / Final MP (0.7 / 1.6 and 0.5 / 2.0 by default). Kimchy needs the external `ComfyUI-Kimchy-Minimax-H3-Suite` pack (Apache-2.0, added to `install_requirements`); without it the Latent Upscaler path is untouched and Kimchy says what to install. In a First/Last clip the Kimchy stage-2 gets the prompt only (a keyframe block cannot be cut into tiles).
- **Postprocess -> C. Upscale: new order and names** - Latent Upscale (Use H3), FlashVSR, LTX 2.5 Upscale, RTX VSR(TJ), Model. The top-level "Upscale by LTX 2.5" tab is gone: it is now a method of Postprocess with its UPSCALE SETTING, **Split mode** (long clips in pieces, each continuing from the last frame of the one before, joined with ffmpeg) and LTX LoRA; 2nd pass RTX VSR (TJ) is the post finish. A saved "Upscale by LTX 2.5" mode opens Postprocess.
- **Postprocess -> Latent Upscale (Use H3):** re-runs the last step of a finished 8-step H3 clip. Its own Turbo LoRA slots (FL2VA / Reference), "Same as generation / Fixed model" model switch (models come from Settings), upscaler A / B, Final MP, chunk rows, Memory Optimization bypass and, for Kimchy, the latent upscale (neural / bicubic / trilinear). A ONE STUDIO clip's own prompt is used; otherwise frames -> LLM -> H3 brief. The result carries `hires` so its gallery card has the 7+1 border colour, plus `postUpscale` and `postPrompt`. A warning appears when the ratio is too small for the neural upscaler (about x1.1 leaves a diagonal grid) and above 1.6 MP for the Latent Upscaler.
- **Postprocess progress**: a stage bar for the prompt steps, the Kimchy tile counter with s/it, the source's first frame behind the busy banner.
- **Postprocess run recovery after a reload** (also split runs): the page reattaches to the run that was in flight, shows its progress again and writes its metadata. The recovery records of clip generation and LTX Upscale (`_relay`, `_ltxRelay`) were being dropped on every reload by the state whitelist; they are kept now.
- **Prompt Write no longer crashes ComfyUI** when the vision and brief models use different runtimes (native Gemma, then llama.cpp): the llama.cpp load now waits for the previous model to be released.

---

## v1.46.0

- **MiniMax H3 / LTX 2.5: Auto Prompt.** A checkbox in the prompt header: on Generate, every enabled clip's whole prompt is sent to the LLM as one request (Prompt Write settings) and replaced by the answer before the run starts - no review, no split. H3 uses the Ref2VA guide in Reference mode and the T2VA/I2VA/FL2VA/L2VA guide otherwise (`web/minimax/system_prompt_h3.js`); LTX applies the written plan to the clip. A failure stops the run.
- The H3 / LTX prompt header is now two rows: title and clip count on top, the buttons below in one non-wrapping line (H3: Picture / Subject / Shot left, the rest right; LTX: all right).

---

## v1.45.0

- **MiniMax H3: 7+1 hi-res finish also works with Turbo None** (an 8-step checkpoint with the turbo baked in): steps are fixed at 8, no turbo LoRA is added in the last step and your own shift is used. Start / Final MP now keep their values when 7+1 is switched off and on, and default to 0.7 / 1.6.
- **7+1 last step model**: Settings -> Models gets "UNET - 7+1 last step"; under Turbo -> 7+1 a slot switch (Same as generation / Fixed model) runs the last step on that checkpoint instead. Use it to finish a model that does not work with the optimizers on one that does.
- **7+1: Bypass H3 Memory Optimization on the last step** checkbox (Sol-Attn stays on), and a clear message for the shape error ("doesn't match the broadcast shape") some FastH3 checkpoints raise there.
- **Presets now store every setting of the Turbo, Attention, H3 optimizer, Block cache, Spectrum and Model patches sections** (not only which one is on). **H3 optimizer (VRAM / sparse)** and its Memory / Sparse values were also dropped on every reload; they are kept now. Presets saved earlier keep working and leave the missing values as they are.
- **Inpaint masks: the current painting is always the mask.** A mask saved earlier was reused on Generate, so strokes painted afterwards were lost. Anima, Z-Image and Moss (shared mask editor) now drop the saved mask after every stroke; Klein, Qwen Edit 2511 and SDXL re-save the canvas on every Generate (an uploaded mask is kept when nothing is painted).
- **Moss Image: the MOSS-Image prompt-enhancer system prompt** (verbatim from ComfyUI's MOSS-Image templates) is now what Prompt Enhance / Auto Enhance send on on Moss instead of the generic Model Format prompt: T2I / I2I / INPAINT send the T2I template's text, R2I (bboxes) sends the bboxes template's own (`web/moss/system_prompt_moss.js`). `attachLLMPanel` takes an optional `systemPrompt` for this; Refine keeps its own instruction.

---

## v1.44.0

- **Moss Image ONE STUDIO (TJ)** - new image node for ComfyUI's MOSS-Image (~5B, Qwen3.5 text encoder, FLUX.2 small VAE). Modes: **T2I**, **I2I** (source scaled to the working size, VAE-encoded and re-noised by Denoise) **INPAINT** (painted mask, latent noise mask + DifferentialDiffusion like Z-Image's; the painted area follows the prompt, the rest is kept) and **R2I (bboxes)** (boxes drawn on a canvas, each an OBJECT or a TEXT block, built into the layout prompt by MOSSImageLayoutPrompt; "Characters" picks object boxes by number). Same UI as the other image nodes: Settings, Gallery, LoRAs (max 3), Prompt Edit / Refine / Auto Enhance / Prompt Preset, live preview with the `Preview [n/step]` strip, Prompt/pipe Override switch, `prompt_override` / `pipe` inputs and `prompt` / `settings` outputs, 1310 x 1034. Resolution presets are Krea2's; the size actually rendered is snapped to multiples of 16 (1080 -> 1088). Needs a ComfyUI with the MOSS-Image nodes. Models: `moss_image_sft_*` / `moss_image_base_*` (diffusion_models), `qwen3.5_9b_*` (text_encoders, CLIP type `moss_image`), `flux2-vae` (vae); Hugging Face `Comfy-Org/MOSS-Image`.
- Anima: the "Send to" buttons were always disabled (`disabled: false` still disables an element set through setAttribute); they work now.

---

## v1.43.0

- **Image nodes: live sampling preview.** Krea2, Z-Image, Anima, SDXL, Qwen 2.1, Klein and Qwen Edit 2511 put a Model Preview Override (KJNodes) in front of each
  sampler and paint the frames in the preview box, fitted like the final image, with a `Preview [n/step]` progress strip along the bottom. Skipped when KJNodes is missing.
- **Prompt/pipe Override switch** in the top bar of the 7 image nodes (left of the icon buttons). Off = a connected `prompt_override` / `pipe` is ignored, so one PromptDBLoader can stay wired to all nodes. A muted or bypassed source node now counts as not connected.
- **Install scripts / dependency check**: `ComfyUI-H3-FaceRefine` and `Comfyui_Minimax_h3_latent_Upscaler` added (install_requirements .bat / .sh, startup check). README dependency tables list VFI, H3-Optimizations, VOSR2, H3-FaceRefine and the latent upscaler, and Acknowledgements credit every node pack used.
- **Workflow**: `workflows/[TJ] One Studio Set.json` loads every ONE STUDIO node plus the TJ_NODE helpers.
- SDXL settings: the UNet list was always empty (the page read `diffusion_models`, the server sends `unets`).

---

## v1.42.0

### LTX 2.5 ONE STUDIO: three modes
- **Text To Video / Image to Video (F/L) / LTX Director.** The segment timeline now exists only in LTX Director. Text To Video and Image to Video write one prompt
  per clip in Prompt Edit (the graph gets just that prompt); Write and Refine work per mode (clip prompts outside Director, segments inside it).
  Director's Prompt Edit has no clip prompt field - the segments are the prompts.
- **Image to Video images**: one image is the first frame (or the last, if only ② is set), two are first + last. Prompt Edit has a foldable FIRST / LAST FRAMES band
  (source switch, both slots, synced with the main screen; "override for this clip" makes it that clip's own). Last Frame Chain and per-clip overrides unchanged.
- **Shape rules**: the canvas takes the first image's shape at the megapixels you set, and putting an image in sets the Aspect to the closest preset. The last image
  is scaled to cover and centre-cropped to the first image's shape (never stretched); a yellow notice appears when the two images differ.
- Refine also works on the global prompt (🔧 Refine in Prompt Edit and in the 🌐 Global popup). Refine's BEFORE/AFTER, the Global popup and H3's Common popup
  are centred popups. Reuse restores the global prompt (stitched files too).
- Fixes: prompt sets are really separate from H3 (the server matched `/ltx25_one/` only at the start of the path, but the page calls `/api/ltx25_one/...`);
  the bottom clip prompt fields resize again and the list scrolls with the mouse wheel; timeline label overlap, one-row transport controls, jitter when
  resizing the segment prompt box.
- Settings: tabs are LTX Model / LLM Setting / Preview / Output (the Image LLM tab, the LTX Upscale LLM block and the image / character-sheet save folders are gone).

### Image ONE STUDIO nodes (Krea 2, Z-Image, Anima, SDXL, Qwen 2.1, Klein, Qwen Edit 2511)
- **`prompt_override` now replaces the node's prompt** instead of being pasted in front of every text encoder. It reads a PromptDBLoader (TJ) through its selected row,
  or any text node (also through a Reroute). Before, the connected node's first widget was read, so a PromptDBLoader never delivered its prompt.
- Qwen 2.1 and Anima now apply the PromptDB `pipe` (the socket existed but was ignored). The `pipe` slot is labelled "PDBLoader pipe" (internal name unchanged).
- New outputs **`prompt`** and **`settings`** (JSON: model, seed, steps, cfg, sampler, scheduler, positive_prompt, negative_prompt) taken from the graph that was
  really submitted; PromptDBSave (TJ) can take `settings` as its JSON input.
- Node size is 1310 x 1034 like ITDA, and the UI fills it: the left menu keeps its width, the preview and the prompt take the extra width, the prompt field takes the extra height.

### Layout
- MiniMax H3, LTX 2.5 and MusicMaker are 1310 x 1034 too.

## v1.41.0

### New: LTX 2.5 ONE STUDIO (TJ) — GPL-3.0
- A ONE STUDIO node for LTX 2.5, built on **copied code** of CGlide's LTX-2.5-Director (itself a fork of WhatDreamsCost's LTX Director, both GPL-3.0), not a dependency.
  **The package is now licensed GPL-3.0** (the earlier MIT terms are in `LICENSE-MIT`; see `THIRD_PARTY_NOTICES.md`).
- The H3 studio's UI, reused for LTX: settings (one LTX model, latent upscaler, distilled-LoRA switch for non-distilled models, LLM / Image LLM,
  Preview, Output), left panel (Canvas, Clip length, Images, LoRA, Upscale, Continuity, Sampling), gallery with Extend / Reuse, Postprocess, Asset tab.
- Generation is the reference two-stage chain (half-size stage 1, 2x latent upscale, stage 2), live preview, audio, per-clip files.
- **Segment timeline**: Prompt Edit hosts the Director's timeline editor per clip (image / text / audio / IC-video segments, prompt relay). Images can be
  added from files, any gallery or the Asset Library. The bottom prompt area shows each clip's global prompt and a thin timeline bar.
- **Prompt Write** plans every clip (global prompt, clip prompt, timed segment prompts) from your brief with the LTX-2.5 prompt guide and applies it to the
  timelines after a review; **Prompt Refine** rewrites the selected segment. Own prompt-set folder (`prompt_sets_ltx25`) and settings file (`config_ltx25.json`,
  seeded from the H3 LLM settings the first time).
- **Continue**: Last Frame Chain starts each clip from the previous clip's last frame and joins a finished run with the repeated frame trimmed.
- Node keys `*TJ25` (`ltx25_studio_backend/director/`, GPL-3.0 only) — never copy these files into a non-GPL project.

### Changes
- `/tj_studio_one/llm/enhance` accepts `system_override`; the H3 helper routes are also served under `/ltx25_one/*`; the video list handler is shared.

## v1.40.2

### Fixes (found with a real 4-clip One-Take run: skydiver, OpenRouter, 7+1)
- **A stitch can no longer freeze ComfyUI.** `/minimax_h3_one/stitch` ran `subprocess.run(ffmpeg, timeout=3600)` inside an `async` handler, so every
  request waited until ffmpeg returned; when the bundled ffmpeg hung during the One-Take stitch the whole server stood still. The encodes now run
  off the event loop (`_run_ffmpeg`), with `-nostdin` and no stdin. (Applies after the next ComfyUI restart.)
- **Brief split when the model writes the marker on the same line** ("... with no cuts. [Shot 1] A wide shot ...", what the One-Take rules ask for):
  `parseBrief` now starts a new line before a `[Shot N]` that follows the end of a sentence, so the header / shot / sound-music split of every clip works.
- **One-Take: the "single uninterrupted shot" sentence** is added right after `[Shot 1]` when a clip came back without it (clip text and header are checked).

## v1.40.1 (2026-10-13)

### Fixes
- **MiniMax H3 brief writing through OpenRouter with a reasoning model** (found with a real run on `deepseek/deepseek-v4-flash-0731`):
  the answer room was 3,000 tokens, a reasoning model spent all of it thinking, and the retry handed back the cut-off thinking
  (41,000 characters) as if it were the brief. Now the room grows with the number of clips (2,200 tokens per clip + 1,500, up to 16,000),
  the brief request asks the model to think little (`reasoning.effort = low`; other OpenRouter users of the helper are unchanged), the wait
  grows with the room (45 to 90 s), and a reply that was cut off while still thinking is reported as an error instead of being used.
- Checked with real OpenRouter runs (brief `deepseek/deepseek-v4-flash-0731`, vision `qwen/qwen3.8-flash`): 5 One-Take clips - one
  `[Shot 1]` each, the `At 00:02.000` inside the paragraph, every clip after the first opening with the previous clip's end state, no rule
  warnings in the review; and one clip from an Asset Library first frame (vision + brief).

## v1.40.0 (2026-10-13)

### MiniMax H3 Prompt Edit: clip time, override colours, cleaner split
- **Clip time override**: a checkbox + seconds box above the clip editor gives a clip its own length (1 s up to the
  longest clip; the model only takes 17k+5 frames, so it snaps to the nearest — 1 s is 22 frames, 10 s is 243). Without
  it a clip uses the global clip length. Rendering, the plan total and the stitched total use each clip's own length.
- Clip times are handled in **half-second steps**. A typed length is turned into the frame count the model can really render
  (nearest 17k+5, rounded down or up whichever is closer) and the real length, in half seconds, is what the box keeps:
  12 s -> 294 frames (12.25 s) -> 12.5; 11.75 s -> 277 frames (11.54 s) -> 11.5. The note under the box shows the exact frames.
  The CLIPS list, its running clock and the shot ranges use the same half-second values.
- The **shot times written in a clip's text** (`At 00:04.250`) are also kept in half-second steps: after a split / Auto Split /
  Use selected, and whenever the clip's time is set, each `At MM:SS.mmm` is rounded to the nearest half second, and a time exactly
  halfway (x.25 / x.75) goes the way the clip's real render length rounds - a clip that renders longer than its half-second value
  (11.54 s -> 11.5) sends the tie down, a shorter one (12.25 s -> 12.5) or an exact one (8.0 s) sends it up. Each shot starts at least
  0.5 s after the one before.
- In the CLIPS list a shot that starts after its clip has ended is shown in red (the clip is shorter than its shots).
- The **CLIPS** list shows each clip's running clock (`0~10 sec`, `10~15 sec`, ...) and, beside it, each shot's range
  inside the clip (`[shot 1] 0~5`, `[shot 2] 5~10`). A clip with an override is orange-yellow, one whose override is the
  Asset Library is pink. The list is wider for it.
- **"override for this clip"** moved to the clip time row (right end). Ticking it unfolds LOCAL ENHANCE if it is folded.
- **Shot times restart in every clip.** Split into clips (the ✂ dialog, Auto Split, Use selected) renumbers the shots of
  each clip from `[Shot 1]` with no timestamp and counts `At MM:SS.mmm` from the clip's own start; time only carries on
  between shots of the same clip. The LLM request says the same, and lists each clip's own length.
- **Prompt Write, "split into all clips"**: the request asks for one full brief per clip (`subject_definitions`, `summary`,
  `retention_analysis`, `SCENARIO`, `technical_settings`, `detailed_description` + the `[Shot N]` blocks, then
  `overall_soundscape`, `non_diegetic_music`). Auto Split puts each clip's header sections into its THIS CLIP — HEADER,
  the shots into the clip prompt and the sound/music into THIS CLIP — SOUND / MUSIC (override on, references carried over).
  A single brief still goes to the common header / sound / music as before.
- A clip that already has its own header and sound/music is written from **THIS CLIP — HEADER + clip prompt + THIS
  CLIP — SOUND / MUSIC** together, and the result goes back into those three fields. "→ this clip" asks for one clip
  of that clip's length.
- Brief splitting is stricter: `[Shot N]` also matches `[shot 1]`, `[[Shot 2] …]` and bold/markdown lines, and the tail starts
  at `overall_soundscape:` / `non_diegetic_music:` first, so a shot's own "Audio:" or "Music:" line no longer cuts it short.
- ✨ **Prompt Write** and 🔧 **Prompt Refine** sit beside ✓ Done, always visible (also when LOCAL ENHANCE is folded).
- **First / Last** in LOCAL ENHANCE has the same **Source** switch as Reference (Files / Gallery or Asset Library), in step with
  the main screen; the Asset Library block takes the full width with the Load result on its right instead of underneath.
- **First / Last Asset Library picker** is two cards side by side: a large picture (✕ in its corner), the asset name under it and its own
  From Asset… button; clicking the picture opens the picker too. Same block on the main screen and in Prompt Edit.
- **One-Take prompt rules** (ONE_TAKE_Guide_Korean): Continuity ▸ One-Take (latent) has a new box, "Write prompts with the One-Take
  rules (Prompt Write / Refine)". While it is on, the brief request carries the guide's rules with each clip's length and its
  fast-action cut-off (length - 1.7 s): one `[Shot 1]` per clip, the 2-second development written as `At 00:02.000, ...` in the same
  paragraph, each clip ending on its exact end state and the next one opening by copying it ("is already ..." / "still"), the
  "single uninterrupted shot" sentence. When writing one clip, the end of the clip before it is passed along. A result's extra
  `[Shot N]` are folded into `[Shot 1]` (the paragraph's own `At ...` times are left alone) and the review lists broken seams.
  The box turns on by itself, together with Continuity = One-Take (latent), when the prompt says 원테이크 / 원 테이크 / onetake /
  one take / one-take.
- With One-Take the **CLIPS** list shows two times per clip: the plain running clock and `stitched a~b sec` - its place in the
  finished video, where each clip after the first loses the 1.625 s it shares with the one before (8 s x 9 clips = 59.0 s).
- The explanations in the Continuity section are tooltips: a "?" next to *Continuity between clips* (it follows the chosen mode -
  None / One-Take / Reference / Last Frame Chain) and hover text on each checkbox and its label, instead of paragraphs.
- **Canvas, Clip length, Preset and Steps are accordions** too (Text To Video, Image to Video (F/L), Reference to Video), like the rest of
  the left menu. The closed line shows the current value (`9:16 Portrait · 1 MP`, `8.00s × 3 · 24.00s total`, the preset name, the
  steps) and keeps up when the prompts or the length change; their explanations are "?" tooltips on the title.
- **Postprocess**: the bottom bar no longer shows Picture / Subject / Shot, 🔧 Refine, ✨ Prompt Write and 📝 Prompt Edit (it has no prompt).
- **COMMON — HEADER / SOUND** boxes keep the height you drag them to (remembered) and are no longer resized to their text.

## v1.39.0 (2026-10-13)

### MiniMax H3 — Image to Video (F/L): Files / Gallery or Asset Library
- The **First / Last Keyframes** panel now has the same **Source** switch as Reference: *Files / Gallery* or
  *Asset Library*. Only the chosen source is shown, used for the render and sent to the LLM; switching back to
  Files drops the library frames.
- **Prompt Edit** (Image → Brief, First/Last) shows the library frames (with the heading "(Asset Library)") and
  **Prompt Write / Prompt Refine send them to the vision model** — before, library frames were neither shown nor sent.
  A library frame is copied to `input/h3lib_<asset id>.jpg` (scaled to 1 MP, overwritten each time) for the vision pass.
- With the library as the source, leftover file frames are not rendered (they were used as a fallback for an empty slot).

## v1.38.1 (2026-10-12)

### ITDA ONE STUDIO (TJ)
- App Settings: the empty Gallery Path box now hints `output/[Enter folder name]`.

## v1.38.0 (2026-10-12)

### ITDA ONE STUDIO (TJ)
- App settings are saved on the server (`/itda_studio_one/api/app_settings`).
- **Render to gallery**: a finished render is saved into the ITDA video gallery; the gallery lists, deletes and
  imports items (own card design, ported from the H3 video gallery) and the video gallery picker can import from it.
- Settings / Project / Save / Gallery are in one **☰ Menu**; Export and Send-to-ComfyUI are gone from it; the node
  height matches MiniMax H3.

## v1.37.0 (2026-10-12)

### Galleries and Qwen 2.1 POSE files
- The image galleries no longer list the `pose` folder (3D pose preview pictures); the POSE auto render is now
  saved there too (`<save folder>/pose/Q21_pose_render`). Drawing / mask pictures only go to `input/`, never to a gallery.

### Image nodes: Refine, Sampler lists, gallery layout
- **Refine** for image prompts: the four Prompt Edit buttons and a Refine button in the main prompt header, with a
  Compare window (word diff) and a busy overlay. Ctrl+V pastes into Prompt Edit.
- Every image node loads the **full Sampler (66) and Scheduler (11) lists**.
- Image galleries and the picker can switch between **Grid and Masonry** (not ITDA / video).
- Every image card has a ✕ to clear it; a missing saved image shows an empty card. Qwen 2.1 Settings save
  automatically (Reset keeps the POSE settings). Custom LLM requests send a User-Agent; URL downloads follow redirects.

### Image viewers: one zoom / pan / fit
- Result previews, Compare views and the gallery's enlarged picture of every image node (and the H3 image gallery viewer)
  share one gesture set: **wheel = zoom, left-drag = pan, double-click = fit**. In Compare both pictures zoom and pan
  together and the compare bar stays put and keeps working. Native image dragging (the picture "following" the
  cursor) is blocked. Shared code: `web/shared/pan_zoom.js`.

### UPSCALE: VOSR next to SeedVR2 (all image nodes)
- Every image node's **UPSCALE** mode now has two methods, chosen with tabs at the top of the left
  menu: **VOSR** (ComfyUI-VOSR2, one-step 1.4B super-resolution) and **SEEDVR2** (unchanged). VOSR
  settings: model, precision, upscale ×, color alignment, tile / VAE tile size and overlap (defaults
  512 / 1024, as the pack recommends above 512 px). SDXL keeps its ESRGAN / Refiner tabs and gets
  VOSR next to SEEDVR2. H3 Image Generator is not part of this.
- **Anima gets an UPSCALE mode** (it had none), with the same two methods and Send-to / gallery
  targets.
- `install_requirements.bat/.sh` and the dependency check now include ComfyUI-VOSR2; its model bundle
  (~7 GB) downloads itself into `models/vosr2/` on the first run.

### Qwen 2.1 POSE: Preview & Angle, crop removed
- New **🧊 Preview & Angle** button under the Image 1 pose image: builds the SAM3D-Body pose as a 3D
  model (SAM3DBody Predict → Smooth → BuildPoseFile → SaveGLB) and shows it live in the Image 1 area
  (drag = rotate, wheel = zoom, right-drag = pan; ↺ Reset view; ✕ Use auto render). On Generate the
  view as shown becomes the pose image (Image 1). Without Preview & Angle the pose is rendered
  automatically from the image, as before.
- The viewer is three.js, vendored in `web/vendor/three` (MIT) and loaded only when first used.
- The 3D files are saved in `<save folder>/pose/` (e.g. `output/qwen21-one-tj/pose/Q21_pose3d_#####.glb`). New
  **📂 Load 3D Pose** button next to Preview & Angle (half width each): a list of that pose folder opens
  right away (newest first), or *Open file…* takes a GLB / GLTF / FBX / OBJ / STL from disk. A loaded 3D pose
  needs no Image 1.
  Every pose gets a small preview picture saved next to it (same name, `.png`) and the list shows it, so you
  can see what each pose is; older poses get theirs the first time they are loaded.
  Each list row has a 🗑 button that deletes the 3D file and its preview picture (after a confirmation).
- The temporary pose picture a run puts in `input/` (the 3D capture, or a copy of the auto render) is removed when
  the queue is done. The Compare view's "before" no longer breaks (the auto render's link lacked its folder).
- UPSCALE settings: the dotted underline under setting labels is gone (VOSR and SEEDVR2).
- The view is captured square (1024 px) on a black background. The result size is chosen in a new
  **Image Size** panel — *Same as Image 2 (character)* or *Custom* W×H (any size, snapped to 16) — for both
  the 3D and the automatic pose image; POSE also gets the **LoRA** list like the other modes (applied after
  the PoseStudio LoRA), next to the full Sampler / Scheduler lists.
- The **✂ Crop Pose Image** step and the Image Output Size fields are gone; the uploaded image goes to
  SAM3D as it is.

## v1.36.0 (2026-10-07)

### Reference videos: MP and range settings
A reference video went to the model at its own size (every frame becomes tokens), so a large clip
— say 10 s of 1080p — could sit for 10+ minutes before the first step, and spill out of VRAM.

- **File-slot reference videos** have an **mp** field on the tile (under in / out): the video is
  downscaled to that many megapixels **when the clip is queued** (0 = as it is). A video that is
  already smaller is never upscaled (the tile probes the source size and shows it). The file is not
  changed. The same field is on a clip's own override tiles in Prompt Edit.
- **Asset tab, video assets** get the audio asset's treatment: **in / out range** (number fields,
  *Whole*, *▶ Range* on the player), **mp (downscale)** and **Video sound**; trimmed cards show the
  range bar and `✂ in–out`. Saved as the asset's settings; the original file is untouched and
  TJ_NODE's reference node applies them when the clip is queued.
- A saved common reference video keeps its `mp` after a reload (it was dropped).

### Face Refine Turbo = the main Turbo section
- The Face Refine **Turbo** checkbox + saved-preset dropdown is replaced by the main Turbo section's
  own choices: **None / Turbo LoRA (Basic) / Turbo LoRA (larryvrh) / SLA Turbo (lightx2v)**, each with
  its LoRA, strength and steps (Basic lets you pick the turbo LoRA). These are stored apart, so the main
  render's Turbo is never touched. The Steps field is read-only while a mode is on. A workflow saved
  with the old Face Refine Turbo on opens with Turbo = None.

### 7+1
- New **Activation chunk rows** field under Start MP / Final MP: the stage-2 H3 Memory Optimization
  chunk size (default 2048, was fixed). Saved in presets, clip metadata and Reuse Setting.

---

## v1.35.0 (2026-10-07)

### Asset Library: "+ Add" menu and a fuller gallery import
- The Asset tab's register button is now **+ Add ▾** with the same five entries as ComfyUI-TJ_NODE's Asset Browser:
  **Single Image**, **Images as a set (2-10)** (each image is registered, then one set is made in the order you picked;
  fewer than 2 or more than 10 registers nothing), **Video**, **Audio** and **From Gallery**. A file with the wrong
  extension is refused (`x.png: not a video file`).
- **From Gallery** (`openGalleryImport`) now has what the image, video and audio gallery pickers have: a per-tile **hide**
  toggle and **Show** button, **Cache**, **INPUT Video / OUTPUT Video** tabs, **▶ preview** for MusicMaker tracks and a
  folder list that refreshes while the dialog is open. Tabs renamed **H3 Image** and **H3 Video**.
- It takes options for callers with their own limits: `maxImages`, `singleVideoAudio` and a **Register as set** button.
  TJ_NODE's Asset Browser opens this same dialog (needs this pack installed).
- Wrong-extension message grammar fixed (`not an image file`, `not an audio file`).

---

## v1.34.0 (2026-10-07)

### MiniMax H3: 7+1 hi-res finish
A speed/size mode for **Turbo LoRA (Basic)**: 7 of the 8 steps run at a small size, the video latent is
scaled up, and the last step runs at the final size.

- **Turbo section → 7+1 hi-res finish** checkbox (only with Turbo LoRA (Basic)). Steps are fixed at 8 (7 + 1),
  **Canvas MP is locked**, and two fields appear: **Start MP** (default 0.5) and **Final MP** (the canvas size when
  switched on); the panel shows the resulting sizes. Both snap to multiples of 32.
- Stage 1 is the normal pipeline at Start MP for steps 1-7. The video latent goes through the latent upscaler
  (`MinimaxH3LatentUpscaler3D`, target dimensions = Final MP, audio untouched). Stage 2 runs the last step on a
  rebuilt model chain: same UNET, LoRAs and turbo LoRA, SigmaShift 12/3, then **H3 Memory Optimization** and
  **Sol-Attn block-sparse attention** with fixed values. It needs `BlockSparseAttention` (now in the availability list).
- Works with Text, First/Last and Reference (files and library): the keyframe / reference tokens are encoded at the
  canvas size, so stage 2 gets its own conditioning at the final size. Audio Lock is locked again after the upscale;
  One-Take continues from the stage-1 result; Last Frame Chain, FlashVSR / RTX / model upscale and Deblur work on the
  final-size frames. With 7+1 off the graph is unchanged.
- Saved presets and **Reuse Setting** carry the checkbox and both sizes (not a matching axis). Clip metadata records
  the real final size and `hires`; **gallery cards of 7+1 clips have a light-pink border**; during the last step the
  live preview shows "Upscaling & refining detail…".
- Tested with real renders (text, First/Last with both frames, Reference with two characters, a two-clip One-Take).

### Asset Library follow-ups
- The **@ token list now also opens in the main clip prompt boxes**, not only in Prompt Edit (same list; nothing opens
  for a clip without library references). Both share one lookup with a 4 s memo.
- **Fix:** a clip with its own library assets recorded the node-wide set in its metadata, so Reuse Setting restored the
  wrong set; it now records the set the clip rendered with.

---

## v1.33.0 (2026-10-07)

### MiniMax H3: Asset Library
Uses the **Reference Asset Library** that ships with ComfyUI-TJ_NODE (update it too): register
images, videos, audio and image sets once, give them names / categories / tags, group them into
**projects** with @aliases, and use them in any clip instead of picking files each time.

- **New "Asset" tab**, first in the mode row. Categories | cards (4 / 3 / 2 per row slider) |
  viewer, with Replace / Save / Delete, search, and an in-out **trim with waveform** for audio.
  **+ Register** either uploads files or imports from a gallery (INPUT / OUTPUT folders, every
  image tool, H3 videos, the MusicMaker playlist, with cover art and length). A **Projects** sub-tab
  edits projects: assets in order, @alias per asset, add from the library.
- **Files / Gallery  |  Asset Library** switch for the references of the whole node (Images
  panel) and for a clip's override (Prompt Edit). Asset Library offers *From Asset…* (several
  assets in click order = `<Picture i>` / `<Video k>` / `<Audio j>` order) and *Project…*; First/Last
  takes a library asset per frame. A clip uses one source at a time.
- **@tokens in the prompt box**: typing `@` lists the clip's references with thumbnails (same list
  as the TJ_H3Reference node); a **Load** check shows what is attached, the limits, unknown
  @tokens and unused assets, and the resolved prompt.
- **Prompt Write / Refine understand the library**: they get the @token list with each asset's
  name / category / tags / note and write only those tokens. (No vision pass for library assets.)
- The graph builder emits `TJ_H3Reference` (Reference) or `TJ_H3ImageToVideo` (First/Last) for
  such a clip; clips without library references are built exactly as before.
- **Reuse Setting restores the library choice** saved with a clip.
- Requires ComfyUI-TJ_NODE with the Reference Asset Library (`TJ_H3Reference`,
  `TJ_H3ImageToVideo`, REST `/tj_node/reflib`). The Asset tab says so when it is missing.

---

## v1.32.0 (2026-10-06)

### Connect Custom LLM backend everywhere
- **Connect Custom** — any OpenAI-style Chat Completions server (LM Studio, Ollama,
  llama.cpp, your own gateway) — is now a backend choice in every LLM picker: MiniMax H3
  Brief, Vision and **LTX Upscale**, the image nodes' **Prompt Enhance** and **Image →
  Prompt Write** (also H3's Image LLM tab), and **MusicMaker**. Each place keeps its own
  URL / model ID / context size. Public endpoints need HTTPS; loopback and private-LAN
  addresses may use plain HTTP. The optional API key is sent once on *Connect & test* and
  held only in the server's memory (per role) — it is never written to disk or
  localStorage, so after a ComfyUI restart press *Connect & test* again if your endpoint
  needs a key.
- **The image nodes' LLM settings are stored on the server**, not in each browser, so
  every browser — and the web app on another address — shows the same backend, models and
  Connect Custom fields (`studio_llm_settings.json`, not tracked by git).

### MiniMax H3
- **Prompt Refine → Include Images.** Tick it in the Refine dialog (First/Last and
  Reference modes) and the images attached right now are analysed again by the vision LLM
  and sent with your instruction, so a prompt can be rewritten to match pictures you
  swapped after writing it. Off = text only, as before.
- **Image Generator: Use Basic Latent / Use Fizgig Latent** (Fizgig H3 Still nodes), and
  Fizgig H3 Still is now installed by the installer scripts.
- **Postprocess: 2-pass upscale** (FlashVSR or Model first, then RTX VSR) and full RTX VSR
  sizing — scale, long edge, short edge or exact width × height — for both the single and
  the second pass, each with its own settings.
- **Prompt Edit LLM popup** (click the Brief / Vision line to jump to the backend
  settings), full-width Brief / Vision lines, and **Turbo LoRA (Basic)** wording with a
  plain steps field.
- Gallery cards show the **aspect you chose** (16:9, 9:16, 2:3 …) instead of a reduced
  pixel ratio such as 42:23.

### Galleries
- **Thumbnails are cached on the server** (384 px webp, made when the image is saved,
  removed or renamed with it) and loaded through one batch request — the image galleries
  and pickers open fast over a tunnel. A **Cache** button builds thumbnails for older
  images.
- **Show / Hide all** for hidden items in every gallery and picker; the Qwen 2.1 tab in the
  image picker; the Qwen 2.1 gallery now scrolls with *Load more* and no longer squashes
  its cards.
- **H3 galleries and the reference-video picker load in pages** with a *Load more*
  button. The page size is yours: Settings → Output → *Gallery — items per load*
  (default 50, 10–300). Refresh and delete keep what was already loaded, and a filter that
  matches none of the loaded clips still offers *Load more*. MusicMaker playlists load
  everything.

### Prompt presets
- Per-tool prompt presets (each image node keeps its own), and the category tag presets
  above the editor can be added, edited, deleted and **re-ordered** (▲▼ for categories,
  drag and drop for tags) per tool and per mode.

### Fixes
- **Qwen Image 2511 / 2.1 metadata was never saved** — Reuse and the gallery info now work.
- **SDXL** forgot its saved checkpoint / UNET / CLIP / VAE in a fresh node or another
  browser, so ▶ Generate silently did nothing.
- Updating the metadata of a file that does not exist no longer creates stray folders.
- **MusicMaker:** deleting a track you had just played failed on Windows (the player kept
  the file open); the playlist's hide-cover eye icon no longer disappears with the cover.
- Prompt Edit window: after a main-screen Refine / Prompt Write the window now closes
  again, and a stale flag no longer closes it while you are working inside it.
- The `ComfyUI-sol-attn` entry points at the maintained fork; old checkouts are repointed
  by the installer.

---

## v1.31.0 (2026-10-03)

### MusicMaker — YuE2 engine, Melody Editor, album-cover tools

- **YuE2 is the third engine** (next to Ace-Step 1.5 and MiniMax Music 3), with two
  left-menu modes: Text to Music (optionally auto-sketching a melody plan with
  `YuE2GenerateABC` first) and Cover Music (SheetSage2 transcribes an uploaded
  recording's melody and YuE2 renders a new song that follows it). The ✨ Style button
  uses YuE2's own prompt-writing guidance. Needs the YuE2 checkpoint in
  `models/checkpoints/`, plus the SheetSage2 audio encoder in `models/audio_encoders/`
  for Cover Music.
- **Melody Editor** (YuE2 → Text to Music → Melody → Open Melody Editor): a piano roll
  you can draw in with a pen, or record into with ● from a real MIDI keyboard (Web MIDI:
  device search/connect menu, hot-plug, remembered device, activity LED) or from the
  computer keyboard (Z–M / Q–P, `[` `]` for octave) — with count-in, metronome, loop,
  notes that grow while the key is held, optional input quantize and output-latency
  compensation. Keyboard sound is a built-in synth or any audio file you load as a
  sample instrument (pitch-shifted from its root note, auto-detected, stored in the
  browser). Standard MIDI file import and export, undo/redo, copy/paste, ABC preview.
  The melody becomes a single-line ABC score (same shape `YuE2GenerateABC` writes, ending
  at the last note's bar) fed to `YuE2GenerateMusic` in melody mode instead of the
  auto-sketched plan, so the song length follows the melody rather than the Duration
  cap. Checked end to end: a 12-bar melody produced a 34.5 s song and 28 of its 42 notes
  matched by pitch analysis (chance is about 8%).
- **Album cover tools** in the track ⋯ menu — Cover Image Copy / Paste / Upload / From
  Gallery (the same gallery picker the image nodes use, then a square-crop dialog).
  With several tracks selected the action applies to all of them, so a series can share
  one cover. Compose can also use your own cover image instead of generating one with
  Krea2 ("Use my own cover image").
- **Tags are embedded in the saved file itself** (title, artist, album, style comment,
  encoder, lyrics, seed, cover art — ffmpeg stream copy, no re-encode) right after
  generation and again whenever the title, lyrics or cover change. Download now serves
  that file as it is instead of transcoding a tagged MP3 copy. Tracks made before this
  can be back-filled by re-saving their metadata. Cover art is not embedded in Opus.
- **Playlist ↻ Refresh** button — picks up tracks added or deleted elsewhere (another
  session, the web app) without reloading the node.
- Fixes: LLM-written lyrics/style no longer snap back to the pre-LLM text; a typed title
  is no longer overwritten by the auto title; YuE2 tracks are recognised in every
  playlist/reuse spot; a track with no metadata file can now take a cover or title (the
  file used to be rejected as invalid); cover art is found beside the track whatever
  save folder is set.

### MiniMax H3 — Postprocess, Image Generator, Character Sheet

- **Postprocess mode**: Deblur → Denoise → Upscale (FlashVSR / RTX VSR / model) → Skin
  Retouch → Add Grain (GLSL film grain) → Interpolate → Resize, always in that order,
  each step optional. Preview range and Preview button, its own Generate / Stop, and the
  shared Compare viewer. Each mode keeps its own preview result, and Preview no longer
  saves into the gallery.
- **Image Generator**: still images with T2I and Reference to Image (multiple reference
  images, dynamic LoRA slots), a Turbo switch, a 3/4/5-step second-pass sigma choice and
  a Preview-save toggle. Settings are remembered across reloads.
- **Character Sheet** mode with its own prompt box.
- **H3 image gallery**: card layout, multi-select, Reuse Setting, Prompt View and a
  full-screen viewer with pan / zoom / fit. The video gallery gained a Resize action.
- Fixes: Add Grain's shader input keys; a chain that broke when Grain fed a later step;
  the Compare viewer playing the full original against a trimmed preview; a stale first
  result showing in Preview; settings resetting on every reload.

### ITDA ONE STUDIO (TJ) — new node

- A 3-lane video/audio stitch timeline (split, group, stitch, snap, box-select,
  copy/paste, waveforms, Auto Stitch, scene/beat detect, versions, pre-render, real ffmpeg
  export) absorbed from the standalone ITDA node as copied code, so it no longer depends
  on that pack. The media bin takes local video/audio and imports from the H3 video
  gallery and the MusicMaker playlist.

### Prompt Edit and LLM (image nodes)

- Prompt Edit is one merged screen on Krea2, Z-Image, Flux.2 Klein, Qwen 2511, SDXL and
  Anima, with three LLM backends — Local GGUF (TJ_NODE), ComfyUI native TextGenerate and
  OpenRouter — a footer showing the applied backend/model, and a Seed + seed control.
  The default vision task now applies the chosen Model Format.
- The prompt header carries 🔍 Prompt Edit / 📋 Prompt Preset on every tool; the job.json
  download moved into it (Krea2, Z-Image). Gallery multi-select with bulk delete on all
  six. Krea2 gained an Enhance toggle (Enhanced KSampler), Anima a LoRA section.
- LLM output cleanup: leaked rubric preambles, runaway token repetition and near-duplicate
  paragraphs are stripped.

### Dependencies

- `ComfyUI-sol-attn`'s original repository was deleted, which broke fresh installs. The
  install scripts and docs now point to a mirror at
  `github.com/designloves2/ComfyUI-sol-attn`.

---

## v1.30.0 (2026-09-27)

### QWEN IMAGE 2.1 ONE STUDIO (TJ) — new node

- Built from scratch on the Qwen Image 2.1 model family, mirroring Qwen Image Edit
  2511 ONE STUDIO's own UI/interaction pattern (topbar, mode pills, preview, send-to
  strip, prompt box, seed/generate, Gallery, Settings, Help) with Faceswap and Angle
  Change intentionally left out. Modes: T2I, I2I (plain + up to 10-image Ref to
  Image), Edit (Image 1 + up to 9 extra references), Inpaint/Outpaint, Upscale
  (SeedVR2), and POSE (see below).
- Mask-free Inpaint/Edit annotation: drawing directly on an image (pen/line/circle/
  rect, Shift for perfect circle/square, brush-size cursor ring, right-click eraser,
  keyboard shortcuts — P/I/O/U for tools, `[`/`]` brush size, `\` undo, Backspace
  clear, Esc cancel, Enter commit) replaces uploading a separate mask file; the
  annotated frame REPLACES the source image at its own `<imageN>` slot instead of
  being inserted as an extra reference (a real bug: annotating Image 1 used to shift
  every later reference's index by one, so a prompt naming `<image2>` could end up
  pointing at the wrong picture).
- Own full-featured gallery (pagination via scroll instead of a Load-more button,
  lightbox viewer with ‹›-navigation, ♻ Reuse from saved metadata, 📂 Open Folder,
  🗑 Delete, Send-to, ★ favorites, multi-select delete) — the first pass had shipped
  with a 20-image cap and no viewer at all.
- Settings gained a "Reference Image Max Megapixels" cap (Ref to Image + Edit) with
  a live "≈ WxH px" hint next to the input — a 4K reference times up to 10 images
  was slow to vision-encode and heavy on VRAM for no quality benefit; 0 keeps the
  old "send as uploaded" behavior.
- Fixed a copy-paste bug from 2511's own `/lora_triggers` route (present in both
  2511 and this new node): it called a function that was never defined
  (`_get_lora_triggers`), so opening any LoRA's trigger-word lookup 500'd. Both
  routes now use the same working `_make_lora_triggers_handler()` every other
  ONE STUDIO tool already had.

### POSE mode — VNCCS PoseStudio LoRA

- New mode: copies the pose from Image 1 onto the character in Image 2 using the
  VNCCS PoseStudio LoRA. Image 1 must be cropped to the pose subject first (✂ Crop
  Pose Image) — a yellow box with 8 drag handles, aspect-ratio presets
  (1:1/2:3/3:4/4:5/9:16/Free) that lock the box to an exact ratio while resizing,
  and a landscape/portrait switch (⇔/⇕) for the four "paired" presets. Output Size
  (W/H, 🔒 locked to the crop's own ratio) lives in the left panel below the crop
  button and re-crops from the original on change; the crop button shows
  `✂ Edit Crop` with a separate size line below it (`Ratio 4:5    833×955 →
  2048×2352`), and the pose thumbnail itself is overlaid with the current crop box.
- Generation is two phases, queued back-to-back: (1) the cropped pose image goes
  through `SAM3DBody_Loader → _Predict → _Smooth → _Render` (ComfyUI's own core
  `comfy_extras.nodes_sam3d_body` — not the separate third-party
  `ComfyUI-SAM3DBody` pack, which needs 4 different model files and isn't used
  here) to produce a 3D-rendered pose image; (2) that render becomes `<image1>`,
  the character becomes `<image2>`, and the VNCCS LoRA is loaded on its own — this
  path has no `ModelSamplingFlux` node, matching the reference workflow exactly.
  A real bug from the first pass: the Stage-1 render lands in `output/`, but
  `LoadImage` only validates files under `input/`, so every generation failed
  prompt validation until the render was copied over first.
- Settings gained a LoRA + strength picker, a SAM3D Body model-file field, and an
  editable/resettable system prompt (default: `"replace the pose of <image 2> with
  the pose of <image 1>. keep the character of <image 2>."`) that's prepended to
  whatever's typed in the PROMPT field, never shown mixed into it. Help gained the
  LoRA and SAM3D model download links.
- Compare view (the same before/after slider Edit mode uses) shows the Stage-1
  pose render against the final result.

### Auto Enhance + per-node Model Format defaults — rolled out to 6 more tools

- The Qwen 2.1 pilot ("Auto Enhance" checkbox that runs Prompt Enhance on the
  current prompt right before Generate) shipped to Flux.2 Klein, Anima, SDXL,
  Z-Image, Krea 2, and Qwen Image Edit 2511. All six also got their own fixed
  Model Format default for the shared 🔍 Prompt Edit panel (e.g. SDXL → "SDXL
  (tags + weights)", Z-Image → "Z-Image & Lumina-2 (LLM text encoder)") and a
  unified `"🔍 Prompt — Full Screen Edit"` overlay title, replacing four different
  titles across the tools (including one still in Korean).
- Found and fixed a real bug in the shared prompt panel (`shared/llm_panel.js`,
  used by all 7 image tools): Model Format is saved to one GLOBAL localStorage key
  shared by every tool, so a value picked in, say, SDXL became the current value
  the next time ANY tool's Prompt Edit opened. The per-tool default only applied
  when that global value still equaled the generic "Universal Natural Language"
  fallback — which silently failed whenever the global value happened to be some
  other tool's format instead. Each panel now tracks whether the user touched
  Model Format in THAT panel instance directly, instead of comparing against the
  shared value, so a fresh node always gets its own default regardless of what an
  earlier session left behind.
- The OpenRouter Enhance backend only ever passed the target format's bare NAME
  to the model ("Target phrasing style: X"), never the actual instruction text
  from `model_formats.json` that the Local GGUF/ComfyUI Native backends already
  used — OpenRouter users were getting a materially weaker prompt-enhance result
  for the exact same setting. Both backends now read the same instruction text.
- Enhance output is now forced to English regardless of input language (a
  `language_instruction` added to the shared system-prompt base used by every
  backend) — Korean input previously could come back as a Korean "enhanced"
  prompt, which the model itself can't reliably consume as an English generation
  prompt.

### Refresh Models coverage

- MiniMax H3's Settings had a working `refreshModels()` but no button to trigger
  it outside the main H3 Model tab — added to the UpScale and FaceRefine Model
  tabs too, matching every other ONE STUDIO tool's Settings screen.

### MiniMax H3 — Llama GGUF (local llama.cpp) backend for Image → Brief

- Brief/Vision each gained a third backend option — Llama GGUF — alongside Native
  (ComfyUI CLIP) and OpenRouter, reusing the same `/tj_studio_one/llm/*` routes the
  image nodes' shared Enhance/Image→Prompt panel already has. Settings → LLM Setting
  gained a GGUF model picker (+ an mmproj picker for Vision), a Context length (n_ctx,
  default 16384) field and a Max output tokens field (default 4096) — a truncated or
  empty brief is as unusable as a missing one, so both needed real headroom rather
  than the route's own 4096/1000 defaults.
- Found and fixed a chain of real bugs surfaced while wiring this up (all upstream,
  in the paired ComfyUI-TJ_NODE pack, verified end-to-end against the live server
  rather than trusted from source alone): a GGUF path-resolution bug that dropped a
  model's own subfolder before trying to load it; a listing bug where the "text_encoders"
  folder scan never recognized `.gguf` as a valid extension in the first place, so only
  one hardcoded fallback model name ever appeared; a `stop=["</think>"]` list that cut
  generation off the instant a thinking model closed its reasoning block, before the
  real answer; and a paragraph-extraction step that always kept only the LAST paragraph
  of any output, silently discarding the H3 brief's required multi-paragraph structure
  (opening style + `[Shot N]` + Ambient sound + Music) regardless of what the model
  actually wrote.
- The Prompt Edit panel's Enhance header and model-name line only ever checked
  Native-vs-OpenRouter — picking Llama GGUF and saving still displayed the old native
  CLIP model. Both now branch on the real backend value.
- Per-image vision analysis (native and Llama GGUF paths) could mislabel which
  `<Picture N>` a reference actually was — the vision model's own "Image N:" line
  numbers aren't reliable (observed: 4 images numbered 1/4/5/6), and the brief model
  trusted them over the caller's own "these are in order" framing. Every line is now
  renumbered by its actual array position before it ever reaches the brief model.
- Added a late "final contract" reinforcement to the end of the brief-writing user
  prompt (the same recency-effect technique a third-party MiniMax H3 prompt tool uses):
  a plain restatement of the rules a long system prompt is most likely to drift from,
  placed as the last thing the model reads before writing.

### MiniMax Music3 / Ace-Step captions

- Caption prompts (caption_minimax.md, caption_acestep.md) could leak lyric-specific
  imagery, locations, or story beats that the Music Brief itself never asked for —
  added an explicit ban on transferring such detail from lyrics into the caption, and
  broadened the existing anti-quoting rule to also cover paraphrasing/rewriting/
  continuing lyric lines.

### User presets

- A saved pipeline preset now also captures/restores the general LoRA panel (up to 4),
  not just the turbo-specific slots it already saved. Found and fixed a real
  pre-existing bug in the process: the preset dropdown rebuilt each saved preset's
  entry without its recipe fields (steps, sampler, turbo/PDD LoRA files, and now the
  general LoRA list), so those were captured on Save but silently dropped before Apply
  ever saw them.
- Preset ⚙ Setting dialog gained Export (downloads the user-preset list as one JSON
  file) and Import (merges a file back in, name collision = overwrite).

### H3 left panel

- The per-clip prompt textareas' remembered height could only ever grow, never shrink
  back — a ResizeObserver was trusting any layout-driven size change as a deliberate
  user resize, not just an actual drag. Gated behind a real mousedown-drag, added a
  hard 80-600px clamp, and added a ↕ button to reset every clip's box back to the
  (now 1.5x bigger, 180px) default.
- The FlashVSR/Face Refine "no live preview" banners were plain flex children of the
  preview box, so a video becoming visible next to them shoved the banner text to one
  side instead of the two stacking. Now a real full-cover dim overlay, matching what a
  "busy" state should look like.

## v1.28.0 (2026-09-15)

### FlashVSR VSR — 4th Upscale option

- Added FlashVSR VSR (`FlashVSRInitPipe`/`FlashVSRNodeAdv`, lihaoyun6/
  ComfyUI-FlashVSR_Ultra_Fast) alongside Upscale Model and RTX VSR — not a separate
  generation mode, just another `Upscale` choice in both the MiniMax H3 left panel's
  Upscale accordion and the gallery's own Upscale bar. 8 fields are exposed in both
  places: model, mode, scale, color fix, tile size, tile overlap, seed, and seed
  control; everything else FlashVSRInitPipe/FlashVSRNodeAdv takes is fixed at the
  shipped API workflow's own values (`[TJ]FlashVSR-Upscale.json`) and not surfaced.
  Defaults match that workflow: a 16GB card at 2x with 384px tiles (measured ~7m30s
  per clip); dropping the tile to 256px enables 3x (measured ~18min per clip) — both
  numbers, and the "no live preview for this pass" note, sit next to Tile size as a
  hover tooltip.
- No live sampling preview exists for a tiled post-process pass, so the preview box
  shows a waiting banner (◮ FlashVSR upscaling… please wait) and the status bar tracks
  tile-by-tile progress instead of going silent — the same problem Face Refine's own
  detection stretch already solved, reused here. Progress for a node running after the
  sampler in the same graph submission required extending `queuePrompt`/
  `waitForHistory`'s `samplerNode` option to accept more than one node id, so a second
  node's ticks aren't dropped by the existing sampler-only filter.
- The gallery's own Upscale bar (post-processing an already-finished clip) can run for
  minutes with the tab otherwise idle, so it now opens a small progress popup — a bar,
  a Hide button (keeps the job running), and a Confirm button that only enables once
  the job finishes or fails. Whether that popup or the whole gallery is closed, the
  main panel's own status strip picks up the same progress via a new
  `ctx.reportGalleryJob`/`clearGalleryJob` hook, so closing either one never reads as
  "did it stop?"
- Gallery filter dropdown gained a FlashVSR entry, and a stitched/upscaled clip's own
  badge glyph is ◮ (distinct from ⇪, the existing Upscale Model / RTX VSR mark) so the
  method is identifiable from the grid without opening the info popup.
- `FlashVSRInitPipe`/`FlashVSRNodeAdv` availability registered in both `nodes.py` and
  `api_minimax.js`'s optional-node lists, and added to `install_requirements.bat`'s
  auto-installed dependency packs.
- All of the above was checked against the real, already-installed pack's
  `/object_info` on this machine (not guessed): `model` is `FlashVSR`/`FlashVSR-v1.1`,
  `mode` is `tiny`/`tiny-long`/`full`, `scale` is an integer 2-4 only (no 1x, no
  fractional), `tile_size` 32-1024 (step 32), `tile_overlap` 8-512 (step 8) — the UI's
  number fields and clamps match those ranges exactly.

## v1.27.0 (2026-09-14)

### MiniMax H3 gallery — filters, resolution overlay, Prompt View popup

- Gallery filtering grew from a single "stitched only" toggle into a dropdown: All /
  Original / Stitched / LTX Upscale / Face Refine / RTX Deblur / RTX VSR.
- Each card's filename now sits under a `[0000x0000px / 0.0MP    16:9]` resolution line.
- The button row is now a 2x2 grid — Reuse Setting / Extend Clip / Prompt View / Prompt
  Copy — and Prompt View opens a popup with the clip, its full info, the complete
  prompt text, and its own Reuse Setting / Extend Clip / Prompt Copy buttons (blur
  state and its toggle carry over from the card).
- The "stitched" indicator (card border, ★ badge, filter, Stitch mode button) moved off
  the selection-purple onto its own amber so a stitched result and a selected card no
  longer read as the same thing.
- Fixed a real mislabel: LTX Upscale's segmented (VRAM-limited) concat output was
  flagged "★ stitched" because its filename still carried `_full`, the same marker a
  real multi-clip stitch uses — dropped `_full` from that name so only genuine stitches
  (manual, or auto-stitched multi-clip runs) show the badge. Face Refine's own chain now
  deletes each intermediate pass's scratch output after copying it forward, instead of
  leaving it for the stitch flag to (wrongly) pick up.
- LTX Upscale's and Face Refine's source-card video now share one aspect rule: a
  landscape-through-square clip's card shrinks to the clip's own ratio; a portrait clip
  stays capped at a 1:1 square — previously each mode had its own, mismatched box.

### Cross-tool image gallery picker — OUTPUT tab + real folder navigation

- The "Load from gallery" popup (until now MiniMax H3 only) gained an OUTPUT tab next to
  INPUT, and is now wired into every other image tool's own upload cards (Krea2,
  Z-Image, Klein, Qwen2511, SDXL) — one shared `openImageGalleryPicker()` for the whole
  family. Existing `uploadImage(file)` functions needed no call-site changes: each one
  now short-circuits `if (typeof file === "string") return file;`, since a gallery pick
  already resolves to a real `input/` filename.
- Krea2 / Qwen2511 / Anima had their own duplicated inline upload-box code instead of
  the shared factory Klein/Z-Image/SDXL already used — consolidated into real
  `createImageUpload()` factories (`ui_angle_qe.js`'s 3D camera-angle loader kept its
  own mechanism deliberately, since it isn't a boxed upload card).
- INPUT/OUTPUT are now real folder trees, not one flat recursive scan: a dropdown lists
  each root's actual subfolders two levels deep, live-refreshed every 5s in the
  background (a synchronous mousedown-triggered refresh was tried first but reopened
  the dropdown at the top instead of the current selection — removed in favor of the
  background poll, itself paused while the dropdown has focus). Every level, root
  included, lists only that one folder's own images — no accidental "everything under
  OUTPUT at once."

### MiniMax H3 left panel

- Images and LoRA moved up to sit right after Preset, instead of near the bottom after
  Audio lock — picking a preset and then supplying its images is now one contiguous
  step.
- Long inline explanations (Clip length, Turbo → PDD Acc, Upscale → Deblur) that were
  pushing the panel's height up are now a small circled "?" next to the field's label,
  with the full text as a hover tooltip — the preset dropdown's own per-entry tooltip
  was already like this; the panel-height culprits are the paragraphs that used to sit
  below a field, which are gone now.
- Fixed: the "Model patches" accordion's collapsed summary only ever joined Fused Mod +
  Torch — fp16 accumulation was tracked in state but never read into that string, so
  checking it showed no visible change next to the accordion title.
- Fixed: LTX Upscale's segment chain fed every segment's anchor image from the
  original clip's own first frame instead of the previous segment's last frame —
  segment 2+ now anchors off `getClipLastFrame()` on the prior segment's own finished
  output, segment 1 keeps the original-clip first frame.
- The per-clip prompt textareas (H3 shot list) now remember a user's own resize height
  across reloads, and resizing any one clip's box syncs the same height onto every other
  currently-rendered clip's box.

## v1.26.1 (2026-09-11)

### Fixed

- **Krea 2 GGUF models failed to load** — `Unexpected architecture type in GGUF file:
  'krea2'`. The GGUF loader's architecture allowlist didn't recognize "krea2", even
  though the actual model/text detection underneath doesn't rely on that tag at all —
  a pure gate bug, not a real unsupported-model case. Krea2's diffusion-model and
  text-encoder loaders now route `.gguf` files through ComfyUI-TJ_NODE's small wrapper
  nodes (`TJ_NODE_Krea2UnetLoaderGGUF` / `TJ_NODE_Krea2ClipLoaderGGUF`), which patch the
  allowlist at load time and delegate to the normal GGUF loaders. No change for regular
  (safetensors) Krea2 models.

## v1.26.0 (2026-09-11)

### LTX 2.5 Upscale — segmented rendering, working live preview

- **Split a long/large source clip into pieces** before upscaling — Settings-free, right
  on the panel: "By seconds per piece" or "By piece count". Each piece renders on its own
  queue turn (VRAM freed between turns), then ffmpeg stream-copies them back together —
  no trim/overlap needed, since every piece is anchored to its own first frame and
  refined at low denoise. Piece length snaps to LTX 2.5's actual frame requirement
  (`8n+1`, not a plain multiple of 8 and not H3's own `17k+5` — a different model, a
  different rule) so a piece boundary never silently drops a frame.
- **Survives a page reload.** A tab-switch reload used to kill the segmenting loop
  mid-run, leaving orphan pieces and no result. The plan, finished pieces, and the
  in-flight segment's prompt id now persist in node state; reloading reconnects to
  whatever ComfyUI is still doing and finishes the concat.
- **Live preview actually works now.** The preview node was keyed with a colon in its id,
  which ComfyUI truncates for dynamic-expansion paths — it never matched what the UI
  listens for, so frames were decoded but never shown. Fixed, and given its own
  Settings → Preview panel (enable, frames, fps, resolution, quality, preview VAE) —
  separate from H3's, since it's a different model at a different resolution.
- Gallery cards now show a Ⓛ badge for a clip that went through LTX Upscale.

### Every "pick from gallery" popup is the real gallery now

Reference-video slots, the LTX Upscale source picker, and the last-frame continuation
picker each used to open a separate, stripped-down grid with no badges, no info, and —
the actual problem — no sensitive-content blur. They all now open the one real gallery
in a "pick" mode instead, so whichever clip you're choosing shows the same
upscale/deblur badges, info popup, and 눈가리기 blur it shows everywhere else.

### 눈가리기 (sensitive-content blur) — closed real exposure gaps

A hidden/blurred item's actual file reached the screen in several places that only ever
blurred the *thumbnail*:

- The clip gallery's fullscreen player loaded the real video unconditionally — opening a
  hidden clip, or stepping `[`/`]` to one, played it in full. It no longer gets a real
  `src` while hidden; a locked shade with its own 👁 toggle sits over the video instead,
  so revealing it doesn't require leaving fullscreen either.
- Picking a hidden clip (as a source, or for last-frame extraction) is refused outright
  instead of silently handing the file over.
- The cross-tool reference-image picker (shared by every image tool's "🖼 from gallery"
  card) had no blur logic at all — added.
- Every image tool's own gallery — Klein, Krea2, Anima, SDXL, Qwen Image 2511, Z-Image —
  has its own fullscreen viewer, and all six had the identical bug: unconditional
  `<img src>`, exposing a hidden picture on open and on every ←/→ navigation. Same fix
  applied to all six.

### Fixed

- **Saved output subfolder never came back.** Every tool's Settings → Output path wrote
  to the config file fine, but on the next session it silently reset to the hardcoded
  default: MiniMax H3 never read the saved value back at all; Klein / Krea2 / Anima /
  Qwen 2511 / Z-Image applied it to the input's placeholder text only (looked right,
  `state` stayed empty); SDXL had no read-back code at all. Fixed in all seven.
- Turbo mode (not just the Turbo LoRA beside it) is now remembered as soon as you change
  it, not only after pressing Settings → Save All.
- `mmh3_media_info` raised `NameError: re is not defined` — `re` was only imported
  inside two unrelated functions, never at module scope.

---

## v1.25.1 (2026-09-11)

### MiniMax H3 — PDD Acc is core-native now; two accel packs dropped

- **PDD Acc (8-step) runs as a plain LoRA.** ComfyUI v0.35.0 (PR #15908 "Support PDD
  LoRA") absorbed the progressive-distillation head bank into core `FinalLayer`, so the
  Acc checkpoint now loads through `LoraLoaderModelOnly` on a normal `BasicScheduler` —
  no apply node, no emitted sigmas, no on-grid contract. The graph builder emits the
  LoRA loader instead of `MiniMaxH3PDDAccApply`; the Settings → Turbo picker draws from
  the regular LoRA list. **Use the ComfyUI-converted file** (`…_pruned_comfy.safetensors`);
  the raw alibaba-pai release is in DiffSynth key naming and applies 0 patches. Needs
  core ≥ v0.35.0. The `head strength` field is gone (native reads one strength).
- **`ComfyUI-MiniMax-H3-PDD-Acc` removed from the installer / dependency check / node
  probe list** — obsolete, and its `inspect.getsource(forward)` patch breaks on any core
  change to that function.
- **`ComfyUI-MiniMaxH3-Cache` (H3 Cache) removed everywhere.** It global-patches
  `MiniMaxH3Model._forward` at import with a fork of an older core forward that calls
  `final_layer()` with the pre-#15908 signature, so it breaks **every** H3 render on
  ComfyUI 0.35+ whether or not a cache node is in the graph. The "H3 Cache" block-cache
  option is gone; **H3 FirstBlockCache** (maintained, node-gated) is the step-reuse cache.
  Legacy state / presets carrying `h3cache` fall back to `none`.

### LLM — text and vision are separate models now

- **Every OpenRouter LLM surface splits into a text model and a vision model.** The image
  nodes' Enhance / Image-to-Prompt panel and MiniMax H3's Brief / Vision each pick their
  own model (cheap text model for briefs & prompt-enhance, a multimodal one for reading
  images). For MiniMax H3 the **backend** is independent per role too — Brief on OpenRouter
  with Vision on a local CLIP, or the reverse. No hard-coded vision model: the picker is
  the full searchable OpenRouter list with only a soft (empty-only) pre-select, plus a
  filter box. Legacy single-key configs migrate automatically.
- **`:free` OpenRouter models auto-fall through to the paid variant on 429.** Set a model
  id ending `:free` and the request sends `[free, paid]` so OpenRouter switches server-side
  only when the free tier rate-limits.
- **Reasoning models fail fast instead of hanging.** A slow `deepseek-v4-flash` /
  `minimax-m3` no longer stalls past the proxy timeout and surfaces as a browser
  "Failed to fetch" — the call now times out cleanly with a message telling you to switch
  to a non-reasoning model.

### Hermes agent — "⬇ job.json" export on the node panels

- The web twin's Agent JSON export is now on the ComfyUI panels: krea2 / zimage / music get
  one button under Generate, MiniMax H3 gets a per-clip download on each prompt row. Files
  are `<Tool>_<mode>_<YYYYMMDDHHmm>_<seed>[_<clip#>].json`, wrapped in the
  `{tool, job, target}` envelope, with image paths rewritten to the Hermes input folder.
- **`.claude/skills/`** bundles `hermes-job-json` + `studio-image-prompt` + `minimax-h3-prompt`
  so a batch or story render request turns into ready-to-run job files.

### MusicMaker

- **Ace-Step: all three sampling stages default to `cfg 1`** (stage 1 was `cfg 0`).

---

## v1.25.0 (2026-09-06)

### 🆕 MusicMaker ONE STUDIO (TJ) — new node (8th) 🧪

- **Song / instrumental generation, one node, two engines.** **Ace-Step 1.5** (48 kHz,
  DualCLIP + AuraFlow + a 3-stage progressive `SamplerCustom` chain — the default) and
  **MiniMax Music 3** (`MiniMaxMusic3TextEncode` + `KSampler`). SUNO-style two-pane
  layout: a compose panel (style caption, lyrics, vocal gender / delivery / tone,
  BPM / key / time-sig, per-engine advanced params, LoRA slots) and a playlist with an
  inline player, favorites, per-track Info / Reuse, tagged-MP3 download, and Krea2 album
  covers.
- **Generation queue** — every ▶ Generate snapshots the whole panel and appends a job
  card to the playlist; one worker drains the queue FIFO (ComfyUI serialises the real
  runs). Per-card cancel (queued → drop, running → `/interrupt` + move to next), Stop
  clears everything. Editing the panel after clicking never leaks into an in-flight job.
- **Caption + lyrics LLM — three backends**: Local GGUF (`ComfyUI-TJ_NODE`), **OpenRouter**
  (cloud), and ComfyUI `TextGenerate`. Roles: `lyrics_from_theme` / `_from_title` /
  `_enhance`, `caption_*`, `title`, `cover_prompt`. The lyric writer now receives the real
  target length (a `3:00` / `3분` in the brief wins over the slider) and the prompts carry
  a mandatory structure-by-length table, so a 3-minute song no longer comes back as a
  20-second lyric.
- **Explicit Song / Instrumental toggle** (replaces the old "empty lyrics box = instrumental"
  guess), **Auto-generate album cover default ON**, and a **configurable save folder**
  (drives both the save location and the playlist scan).
- **Ace-Step sampling stages are sequential opt-in** — stage 1 always runs; stages 2 & 3
  are checkboxes (stage 3's is disabled until stage 2 is on; turning a stage off cascades
  to every later stage). The graph builds the `SamplerCustom` chain from the enabled
  prefix only.
- **MiniMax `cfg_scale`** (`MiniMaxMusic3TextEncode` prompt-adherence) is now its own field,
  separate from the `KSampler` `cfg`. Note: MiniMax's "windy / breathy vocals" are a
  model + codec characteristic (VAE brick-walls at ~16.5 kHz, renders 5–12 kHz as
  broadband noise haze), not a cfg artifact — Ace-Step is clean 48 kHz.
- **iOS Safari playback** — the playlist tap plays synchronously inside the user-gesture
  callstack (no `setTimeout` debounce, which iOS silently blocks), and FLAC falls back to
  the `/music_one/download` MP3 transcode when `canPlayType('audio/flac') !== "probably"`.
- Node classes registered as core vs. optional in `MUSIC_CORE_NODES` / `MUSIC_OPTIONAL_NODES`;
  `GET /music_one/node_availability` reports what's missing.

### OpenRouter LLM backend for the image nodes + MiniMax H3

- The shared **Enhance / Image → Prompt** panel (Krea2 · Z-Image · Flux.2 Klein · Qwen 2511
  · SDXL) gains a **Backend** selector — *Local GGUF* or *OpenRouter* — with an OR model
  picker and a masked key field. New `_openrouter_vision` handles Image → Prompt.
  `/tj_studio_one/llm/{enhance,image_to_prompt}` branch on `backend`; a new
  `POST /tj_studio_one/llm/config` stores the model. When `ComfyUI-TJ_NODE`'s local LLM
  isn't installed the panel now falls back to OpenRouter instead of a dead "not installed"
  banner.
- **MiniMax H3 → Settings → LLM** gains the same *Native (ComfyUI CLIP)* / *OpenRouter*
  toggle. Under OpenRouter, Image → Brief routes the reference images and the brief writer
  through `POST /minimax_h3_one/llm/{analyze,write_brief}` (multi-image vision in one
  message), and the CLIP pickers hide.
- **One shared key.** `OPENROUTER_API_KEY` lives in the node's gitignored `.env`, is entered
  once in any Settings panel, and is shown masked (`sk**……4340`, first 2 + last 4). All
  OpenRouter calls floor `max_tokens` at 8000 and, on an empty `finish_reason=length`
  reply from a reasoning model, retry once at 2× tokens with the reasoning stream included
  and salvage the answer.

### 눈가리기 — per-thumbnail blur, one shared server-side list

- Every gallery — Krea2, SDXL, Flux.2 Klein, Z-Image, Qwen 2511, Anima, the MiniMax H3
  clip gallery (its hover-preview video too), and the MusicMaker playlist — gets a 👁
  toggle that blurs a thumbnail. The hidden set lives once at
  `GET/POST /tj_shared/sensitive_media` → `NODE_DIR/sensitive_media.json` (gitignored):
  `{items:[…]}` replaces, `{add:[…]}` unions, `{key,on}` toggles one. The node galleries
  and the AI ONE STUDIO web app read and write the same list, so hiding an item anywhere
  hides it everywhere. `web/shared/ui_sensitive_media.js` is the node-side helper
  (route-backed, optimistic, repaints every live tile on change).

### MiniMax H3

- **Reference audio / Audio Lock source from the MusicMaker playlist** — the three
  reference-audio slots (left panel + per-clip override) and the Audio Lock file picker
  gain a 🎵 button that opens the MusicMaker playlist (cover · title · engine · length ·
  inline preview). The chosen track is copied into `input/` via the existing
  `/minimax_h3_one/copy_to_input` route.

### Installer

- `ComfyUI-Openrouter_node` (`REPOS[24]`) — the shared cloud LLM backend above.
- `JK-AceStep-Nodes` (`REPOS[25]`, Manager folder `comfyui-ace-step-ksampler`) — the JKASS
  quality sampler that MusicMaker's Ace-Step engine defaults to. Both added to
  `install_requirements.bat` / `.sh` and `dependency_check.py`.

### Headless (AI-ONE-STUDIO repo)

- `music-headless/` — a zero-dependency Node package that reproduces `buildMusicGraph`
  (both engines) for server-side automation (Hermes). Finished caption + lyrics in, raw
  `SaveAudioAdvanced` file out.

---

## v1.24.1 (2026-09-03)

- **Removed the `POST /tj_studio_one/llm/install_tj_node` route.** It ran `git clone`
  + `pip install` on the server in response to an HTTP call — a self-installing pattern
  that a security scanner (correctly) treats as high-risk, and the prime suspect for the
  Comfy Registry auto-flag (the sibling `ComfyUI-TJ_NODE`, which has no such route, is
  `Active`). The LLM panel's "not installed" state now just shows the `git clone` command
  + a link + a pointer to `install_requirements.bat` / ComfyUI-Manager. TJ_NODE has been a
  normal `install_requirements` dependency (REPOS[21]) for several releases, so nothing is
  lost. Frontend: `web/shared/llm_panel.js`, `web/shared/i18n.js` (dropped the
  install-button strings).
- **`POST /tj_studio_one/llm/download_image` — SSRF guard.** The URL is now pre-flighted:
  http(s) only, and the host must not resolve to a loopback / private / link-local /
  reserved address (blocks `169.254.169.254` and friends); redirects are refused so a 30x
  can't smuggle the request to an internal address; 64 MB read ceiling. Public image URLs
  are unaffected. (Defence-in-depth — kept in parity with `ComfyUI-TJ_NODE`'s
  `/tj_node/download_url`, which gets the same guard.)

---

## v1.24.0 (2026-09-03)

- **MiniMax H3: new "H3 optimizer" axis (H3-Optimizations / Zironic).** Attention accordion
  gains a third control below the H3 forward patch:
  - **H3 Memory Opt** — `H3MemoryOptimization`. Unlike the KJ MemEff Sage forward patch
    (which hard-swaps the blocks' attention to a sage-fixed kernel), this *preserves* the
    selected dense backend — Sage, **Comfy Kitchen (CK)**, or stock — and wraps it with
    chunked QKV/MLP/FinalLayer and early embedding release. It is the way to run a
    memory-efficient CK. **Never blocked** — H3-Optimizations detects a foreign
    `attn.forward` patch and steps aside for that block (no overwrite, no error), so it
    composes with every backend, every turbo mode, and every H3 forward patch, keeping its
    MLP / FinalLayer / embedding savings. With a forward patch on it shows a note saying so.
    Sub-controls: precision (Auto / BF16 / Preserve native / Force quant), QKV streaming
    (Auto / Off / Forced), Lower VRAM toggle.
  - **H3 Memory Opt + Sparse** — adds `H3SparseAttention` after it (video attention budget,
    denser early/late steps). The Sparse stage *is* the attention, so it is refused wherever
    it can't own `attn.forward`: under any turbo schedule, when the backend is already sparse
    (SolAttn kijai / SLA), and **when an H3 forward patch is set** (that patch keeps
    `attn.forward` and the sparse routing goes inert). Falls back to plain Memory Opt with
    the reason inline.
- `H3MemoryOptimization` / `H3SparseAttention` added to `MMH3_OPTIONAL_NODES`,
  `install_requirements.bat` / `.sh` (`https://github.com/Zironic/H3-Optimizations`, alt
  folder `h3-optimizations`, no pip deps), and `dependency_check.py`.
- Clip metadata records `h3Optimizer` (+ `h3SparseBudget` when sparse); Reuse restores it.

---

## v1.23.6 (2026-09-03)

- **`ComfyUI-VFI` (GACLove) added to the installer + dependency check.** The gallery's
  "Interpolate a finished clip" post-process uses `RIFEInterpolation`, which comes from
  `ComfyUI-VFI` — that pack was in neither `install_requirements.*` nor
  `dependency_check.py`, so a fresh install always showed frame interpolation as missing.
  (`MMH3_OPTIONAL_NODES` already checked for `RIFEInterpolation` — only the how-to-get-it
  was absent.)
- Note: the `ComfyUI-sol-attn` Sol Attention patches need the Triton runtime, which comes
  with SageAttention — install SageAttention (portable EZi Add-On or a Sage/Triton
  one-shot) and those node classes appear.

---

## v1.23.5 (2026-09-03)

- **`install_requirements.bat` / `.sh` set `PYTHONUTF8=1`.** On a non-UTF-8 OS
  (cp949 Korean Windows) `groundingdino-py`'s `setup.py` — pulled in by
  `ComfyUI-RMBG` — reads a file with the system code page and dies with
  `UnicodeDecodeError`, so RMBG's requirements never finish. Forcing Python's text
  I/O to UTF-8 for the whole run fixes it. Verified end to end against a ComfyUI
  Desktop `.venv`.

---

## v1.23.4 (2026-09-03)

- **`install_requirements.bat` — numpy version read no longer errors on ComfyUI Desktop.**
  `for /f %%v in ('"%PYTHON%" -m pip show numpy ^| findstr ...')` mangles under `cmd /c`
  when the first token is a quoted path (a `.venv\Scripts\python.exe`), printing
  "The filename, directory name, or volume label syntax is incorrect" and leaving the
  numpy guard disabled. Now goes through a temp file + a `:GET_NUMPY_VER` subroutine
  whose first token is unquoted `findstr`.

---

## v1.23.3 (2026-09-03)

- **`install_requirements.bat` / `.sh` now find the right Python on ComfyUI Desktop.**
  - Accepts the ComfyUI folder as the first argument
    (`install_requirements.bat "D:\ComfyUI-Desktop\ComfyUI"`); without one it derives the
    folder from where the script sits, as before. A `main.py` check rejects a wrong path.
  - Python discovery order: `<ComfyUI>\venv` / `.venv` (ComfyUI Desktop runs from a uv
    `.venv` whose base is `standalone-env` — packages must land in the `.venv`, not the
    bare `standalone-env`), then `<base>\venv` / `.venv` / `standalone-env`, then
    `python_embeded` in or beside ComfyUI (portable). `<base>` = the folder above ComfyUI.
  - The system-Python fallback is **no longer automatic** — if none of the above is
    found it names the system Python and asks Y/N; anything but Yes skips every pip step
    (node repos are still cloned). Silently using the system Python was the actual
    Desktop bug: deps went to the wrong interpreter and ComfyUI never saw them.
- Both scripts are ASCII-only now (no code-page-dependent characters).

---

## v1.23.2 (2026-09-02)

- **"Also save the clip before deblur / upscale" (왼쪽 패널 Upscale 아코디언).** 인라인
  deblur/upscale를 걸었을 때, 후처리 전 원본 클립을 `_raw` 파일로 하나 더 저장할지 선택.
  체크 시 그래프에 두 번째 SaveVideo를 붙여 디코드 직후 프레임을 그대로 저장하고, 그
  사이드카는 `unprocessed: true` + `processedSibling`(최종본 파일명) + 자기 해상도만
  기록합니다(`sourceW/H` 없음, 뱃지 없음). 스티치·라스트프레임 체인에는 절대 안 들어가고
  최종본이 계속 "진짜 클립"입니다. deblur/upscale 둘 다 None이면 옵션 자체가 안 보임.
- **갤러리 썸네일에 인터폴레이션 뱃지 `⇄` 추가.** 좌하단 뱃지가 이제 `⇪`(업스케일) /
  `✧`(디블러) / `⇄`(인터폴레이션) 세 종류. ⓘ 툴팁의 `⚙` 줄도 인터폴레이션을 포함합니다.
- **버그 수정 — 갤러리 `⬆ Upscale` 버튼이 계속 비활성.** `refreshUpBar`에서 `ready`가
  `noUpscale` / `deblurOn` / `deblurOk`를 선언보다 먼저 참조(TDZ) → 매 호출마다
  `ReferenceError`로 던져 버튼 `disabled`가 영영 안 풀렸습니다(v1.20.0부터). 선언 순서
  교정. (Deblur 전용 `✦ Deblur` 버튼도 같은 함수라 함께 정상화.)
- 인라인 `_raw` 저장 시 `reconcileGeometry`에 `noSource` 옵션 추가 — 원본 클립은 그 자체가
  원본이므로 재프로브한 크기 차이를 `sourceW/H`로 기록하지 않습니다.

---

## v1.23.1 (2026-09-02)

- **생성 시점에 인라인 deblur / upscale를 건 클립의 메타가 실제 결과를 반영합니다.**
  - `buildClipGraph`가 그래프에 실제로 배선한 프레임 후처리를 메타에 기록: `deblur`
    (강도 문자열 | null), `upscale` (`{method:"model",model}` | `{method:"rtx",scale,quality}`
    | null).
  - 생성 저장 경로: upscale가 걸렸을 때 출력 파일을 재프로브(`getVideoInfo`)해서
    `w/h/frames/fps`를 실제 값으로 덮어쓰고, upscale 전 크기를 `sourceW/sourceH`로 보존.
    deblur는 크기를 안 바꾸므로 프로브 생략. One-Take·Extend 스티치 출력에도 동일 적용
    (One-Take는 오버랩 계산된 durationSeconds 유지).
  - `reuseAll`: 인라인 pass로 만든 클립을 Reuse하면 `deblurStrength` / `upscaleMode` /
    `upscaleModel` / `rtxScale` / `rtxQuality`까지 복원. 갤러리 후처리 파일(`postProcess`
    있음)은 §5대로 원본을 복원.
- **갤러리 후처리 메타가 어떤 단계가 돌았는지 명시적으로 기록.** deblur→upscale 결합
  실행이 이제 `postProcess: "deblur + upscale"`로 남고, `deblur` / `upscale` /
  `interpolate` 구조화 필드도 함께 기록됩니다(전엔 `"upscale"` 하나로 뭉개져 deblur 정보
  유실). `sourceW/sourceH`는 실제로 크기가 바뀐 경우에만 기록.
- **갤러리 썸네일 좌하단 뱃지.** `⇪` = 업스케일됨, `✧` = 디블러됨(둘 다 표시 가능).
  생성 시 인라인이든 갤러리 후처리든 동일한 메타 키를 읽으므로 두 경로가 똑같이 보입니다.
  ⓘ 툴팁도 인라인 pass를 인식하도록 보강.

---

## v1.23.0 (2026-09-02)

- **Prompt Edit — 클립 순서를 드래그로 바꿀 수 있습니다.** CLIPS 목록의 각 행을 드래그해서
  놓으면 그 위치로 순서가 바뀝니다. 선택 중인 클립은 이동해도 계속 선택 상태로 따라갑니다.
- **CLIPS 행 표시를 `N - Clip Prompt #N` 형식으로 단순화.** 각 클립 프롬프트의 앞부분을
  잘라 보여주던 미리보기 텍스트 대신, 번호만 보고 바로 알아볼 수 있는 고정 라벨입니다.
- **이미지 / 비디오 / 오디오 첨부 순서도 드래그로 변경.** 왼쪽 패널의 Reference 이미지
  그리드, Prompt Edit의 이미지 그리드(공용 · 클립별 오버라이드 모두), 비디오/오디오 3슬롯
  (왼쪽 패널과 Prompt Edit이 공유하는 컴포넌트)에서 채워진 슬롯을 드래그해 자리를 바꿀 수
  있습니다. 이미지의 번호는 `<Picture N>` 프롬프트 토큰과 그대로 연결되어 있어, 순서를
  바꾸면 프롬프트가 가리키는 대상도 실제로 바뀝니다.
- **메인 화면 미리보기 영역 높이를 드래그로 조절.** 현재 높이가 최대값이고, 미리보기 박스
  하단 가장자리를 위로 끌면 줄어들며 그만큼 아래 PROMPTS 목록이 넓어집니다(전체 노드
  높이는 그대로). 다음에 열 때도 마지막으로 맞춘 높이를 기억합니다.

---

## v1.22.4 (2026-09-01)

- **`Sampling · step N/M` 총 스텝 수가 이제 정확합니다.** ComfyUI의 `progress` 이벤트는
  `{value, max, node, prompt_id}`인데, 여기서 `node`를 안 보고 `max`만 읽어 진행률 콜백에
  넘기고 있었습니다. 그래서 스텝 프리뷰 오버라이드·비디오 VAEDecode(라틴트 프레임 수만큼
  틱)·업스케일/디블러 노드가 같은 판독값에 끼어들어 `38/60`, `7/8` 같은 엉뚱한 숫자가
  떴습니다. `queuePrompt` / `waitForHistory`에 `samplerNode` 옵션을 추가해
  `SamplerCustomAdvanced`(`MM:sampler`)의 틱만 통과시킵니다. 샘플러 id를 모르는 경우
  (그래프 없는 재접속)엔 종전대로 전부 통과.

---

## v1.22.3 (2026-09-01)

- **설정 → Models의 PDD Acc file 저장이 실제로 유지됩니다.** `mmh3_save_config`는 값을
  `config_minimax_h3.json`에 쓰고 있었지만 `mmh3_get_config` 응답 딕셔너리에 `pdd_file` /
  `pdd_file_reference` / `pdd_nfe` / `pdd_lora_strength` / `pdd_head_strength` 키가 빠져
  있어, 새로고침하면 항상 `none`으로 되돌아갔습니다(localStorage 덕에 같은 세션에서만
  유지되던 것). 다섯 키를 GET 응답에 추가.

---

## v1.22.2 (2026-09-01)

- 필드별 `Undo` / `Clear` 버튼 글씨 색이 상태를 따라갑니다: 지울 내용이 있으면 `Clear`가
  흰색(없으면 회색), 되돌릴 값이 있으면 `Undo`가 흰색(없으면 회색). 입력·포커스·클립 전환
  때마다 갱신.

---

## v1.22.1 (2026-09-01)

- **Prompt Edit — 필드별 Undo / Clear.** 헤더 · 사운드/뮤직 · 샷(클립 에디터) 세 필드
  각각의 라벨 우측 상단에 `Undo` / `Clear` 버튼. Clear는 그 필드만 비우고, Undo는 그
  필드에 포커스했던 시점 값 / Clear 직전 값으로 되돌립니다(필드별 최대 15단계). 샷 필드의
  undo 스택은 클립을 전환하면 초기화돼 다른 클립 값으로 되돌아가지 않습니다.

---

## v1.22.0 (2026-09-01)

### Prompt Edit — Enhance 결과를 어떻게 넣을지 마지막에 선택

Enhance 결과 리뷰 화면 하단(Discard / Apply 바로 위)에 **적용 방식 3모드**를 넣었습니다.
카드(HEADER / CLIP N / SOUND·MUSIC)는 모드와 무관하게 항상 미리보기로 보이고, 적용
방식만 마지막에 고릅니다.

- **1. One Prompt** — 결과 전체(헤더+샷+풋)를 한 덩어리로 현재 클립의 샷 필드에만.
  헤더/풋은 건드리지 않습니다.
- **2. Auto Split** (기본) — 지금처럼 헤더 / 샷들 / 사운드·뮤직으로 자동 분리 배치.
- **3. Use selected** — 결과 카드를 클릭해서 고른 것만 적용. 체크박스가 아니라 카드
  클릭 = 토글이고, 선택된 카드는 굵은 보라 테두리, 선택 해제된 카드는 회색 테두리 +
  검은 스크림으로 비활성 표시. 3모드 진입 시 전부 선택 상태로 시작합니다.

`split into all clips`로 목표 길이를 넣었을 때 모델이 그만큼의 샷을 안 쓰는 경우
("2개 요청했는데 1개 씀")를 리뷰 상단에 경고로 표시합니다.

### 브리핑 파싱 — 구조형 오디오 섹션 인식

`parseBrief`가 간단형(`Ambient sound:` / `Music:`)만 알던 것을 고쳐, 구조형
(`overall_soundscape:` / `non_diegetic_music:`, 마크다운/언더스코어 변형 포함)도
공통 사운드·뮤직 꼬리로 분리합니다. 모델이 끝에 되풀이하는 지시문
(`Target duration:` · `Write exactly N shots` · `Image N:` 등)은 잘라냅니다.

---

## v1.21.7 (2026-09-01)

- **후처리(단일 실행) 작업이 페이지 리로드를 견딥니다.** 업스케일·디블러의 메타 저장은
  렌더가 끝난 뒤 브라우저가 씁니다 — 그 전에 탭을 새로고침하거나 ComfyUI Manager 재부팅
  (프론트엔드 리로드)이 끼면 결과 mp4는 만들어지는데 메타가 `{}`로 남았습니다. 이제 큐에
  넣을 때 `{promptId, saveNode, 소스, 소스메타}`를 localStorage에 저장하고, 갤러리가 다음에
  열릴 때 `resumePostJob()`이 `/history`로 재접속해 마무리(크기 재측정 → 메타 기록 → input
  복사본 정리)합니다. 일반 렌더의 재개 경로와 동일. 진행 표시에 "keep this tab open" 추가.
  청크 작업은 재개 불가(슬라이싱 루프를 다시 재생해야 함) — 경고 문구로 커버.

---

## v1.21.6 (2026-09-01)

- **후처리 결과물의 ⓘ 정보가 출력 크기를 보여줍니다.** `runPost`의 메타 저장이 소스 메타를
  그대로 복사해서(§5, Reuse가 원본을 복원하도록) 업스케일·보간 결과물의 w/h/frames/fps가
  소스 값 그대로였습니다. 이제 완료 파일을 `video_info`로 재측정해 그 값들을 덮어쓰고,
  `sourceW`/`sourceH`와 `postProcess`를 추가합니다. ⓘ 팝업에 "⚙ upscale (from 1440×960)"
  / "N frames @ Mfps" 표시. 프롬프트·시드·파이프라인은 여전히 소스 것(Reuse용). 기존
  파일은 그대로, 새 실행부터 정정.

---

## v1.21.5 (2026-09-01)

- **후처리 청킹 규칙을 소스 길이 기준으로 확정** (v1.21.4의 RAM 예산 방식 대체):
  - RTX VSR / RTX 디블러: `< 15s` 통짜, `>= 15s` 15초 청크
  - 업스케일 모델: `< 10s` 통짜, `>= 10s` 5초 청크 (디블러+모델은 모델 규칙 우선)
  - 보간: 규칙 없음 — 기존 바이트 예산 방식 유지
  웹 트윈과 동일 규칙. v1.21.4의 `/history` 폴링 안전망은 그대로.

---

## v1.21.4 (2026-09-01)

### 갤러리 후처리 — 짧은 클립이 불필요하게 청크로 쪼개지지 않습니다

- §16 청크 크기가 고정 1.25 GB 예산 + 입력 프레임 크기만 봤습니다. 8초 / 1.3 MP 클립도
  3-4 청크로 쪼개져 진행 표시 없이 6-8분씩 걸렸습니다.
- 이제 예산은 **비어 있는 시스템 RAM의 일부**(`/vram_stats` 기준, 3-32 GB 범위)이고,
  프레임당 크기는 **입력 + 후처리 출력**을 함께 셉니다(업스케일 배율²·보간 배수). 64 GB
  기기의 일반 8초 2x 업스케일은 단일 실행, 스티치 풀런·4K·4x는 여전히 청크.
- iOS Safari에서 긴 청크 도중 웹소켓이 끊기면 `execution_success` 이벤트가 안 와서
  후처리 루프가 "chunk 1/N 준비 중"에서 영구히 멈추던 문제 — `queuePrompt`에 5초
  `/history` 폴링 안전망 추가(웹소켓이 오면 그대로 즉시 반환).

---

## v1.21.3 (2026-09-01)

- **Stitched videos now play on iOS Safari.** `mmh3_stitch` wrote the mp4 `moov` atom
  after `mdat` in every branch — desktop browsers seek back for it, iOS Safari refuses to
  play the file over HTTP (broken-play triangle in the fullscreen player). Added
  `-movflags +faststart` to all three ffmpeg paths (stream-copy concat, trim/overlap
  re-encode, audio-override). Affects One-Take auto-stitch, gallery Extend, manual Combine
  and the chunked upscale/deblur/interpolate joins. Individual clips were already fine
  (ComfyUI's SaveVideo faststarts them).

---

## v1.21.2 (2026-09-01)

- **Reuse now reproduces a clip's turbo config.** `metaForVideo` recorded `turboMode`
  but not the fields turbo needs to actually engage — the turbo/PDD model files, the
  turbo step counts, `pddNfe` — nor `scheduler` / `denoise` / `shift`. So reusing a PDD
  clip restored `turboMode="pdd"` with no file, `effectiveTurbo()` fell back to none, and
  it re-rendered at the normal step count. All of these are saved and restored now.
  (`reuseAll` already had the restore code for the turbo LoRA fields — it was dead because
  nothing wrote them.)

---

## v1.21.1 (2026-09-01)

- **Extend keeps the source's accelerator.** Extend always renders First/Last, but a
  source clip made in Reference mode keeps its turbo LoRA / PDD file in the *reference*
  slots, which First/Last never reads — so the continuation quietly dropped to no
  accelerator. `runExtend` now copies `pddFileReference` → `pddFile` and
  `turboLoraReference` → `turboLora` when the First/Last slot is empty.

---

## v1.21.0 (2026-09-01)

### MiniMax H3 — 이어서 생성 (Continue) + 갤러리 Extend

- **Prompt Edit: "▶ Continue generating the clip"** — 첫 프레임 슬롯의 `⬆ Upload override`가
  `Select from the gallery` 로 바뀌었습니다. 완료된 클립을 고르면 그 클립의 마지막 프레임이
  현재 클립의 시작으로 들어가고, **앞 클립은 자동으로 꺼지며**(오버라이드 체크박스도 회색),
  이 클립부터 켜집니다. `✕` 로 되돌리면 껐던 클립이 복원됩니다. 멈춘 멀티클립 런을 프리셋
  다시 불러서 4번부터 이어 돌릴 때, `MMH3_clipNNN_last_*.png` 를 손으로 찾을 필요가 없습니다.
- **갤러리 카드: `↩ Reuse` / `⧉ Copy` / `⏭ Extend` 3칸.** Extend 는 프롬프트 한 줄만 받는
  작은 팝업(시드 프레임 썸네일 + `LLM: Review` / `LLM: Auto`)을 띄우고, 확정하면 소스 설정을
  그대로 물려받아 연장 클립 1개를 렌더한 뒤 **[소스 + 연장]을 자동으로 스티치**합니다 —
  5초 + 5초 = 10초짜리 한 파일. 메타에는 두 프롬프트가 `[Clip N]` 으로 저장됩니다(§5).
- 새 라우트 `POST /minimax_h3_one/clip_last_frame` — 클립의 저장된 마지막 프레임을 찾아
  `input/` 으로 복사(없으면 ffmpeg 추출).
- 스티치가 클립마다 크기가 달라도 첫 클립 기준으로 scale+pad 하도록 보강 — 갤러리 수동
  Combine 도 함께 견고해집니다.

### 사용자 파이프라인 프리셋이 왼쪽 패널 설정을 전부 담습니다

- 지금까지 사용자 프리셋은 가속 축(터보/어텐션/캐시/Spectrum 등)만 저장했습니다. 이제
  **샘플러 · 스케줄러 · denoise · steps · shift(video/audio) · 터보 스텝 수 · 터보/PDD 모델
  파일**까지 저장·복원합니다.
  - 이전에는 `turboMode="pdd"` 만 복원되고 PDD 파일은 복원 안 돼서, 프리셋을 적용해도
    `effectiveTurbo` 가 조용히 `none` 으로 떨어져 **8스텝 대신 20스텝**으로 돌던 문제가
    있었습니다.
- **내장 6개 프리셋은 그대로** 가속 축만 씁니다(벤치마크 비교용이라 steps/샘플러를 건드리면
  안 됨). `matchPreset` 도 축 기준 그대로입니다.

### 수정

- `set_last_image` 라우트가 정의되지 않은 `_mmh3_last` 를 참조해 mmh3 렌더가 끝날 때마다
  `NameError` 를 던지고 노드의 last-frame 출력이 깨지던 문제 수정.

---

## v1.20.4 (2026-08-31)

### 의존성 배너의 안내 팝업 제거 (ClickFix 오탐)

- v1.20.3이 Copy 후 띄우던 단계별 팝업("실행 창 열고 붙여넣고 실행")은 ClickFix
  소셜 엔지니어링 수법과 문구 패턴이 같아서 Windows Defender가 해당 파일을
  격리했습니다(Behavior:Win32/ClickFix). 스캐너가 노드 팩을 플래그하는 원인일
  가능성도 있습니다.
- 팝업을 없앴습니다. 배너는 이제 스크립트 **경로**와 Copy 버튼, 그리고
  "터미널에서 실행 후 ComfyUI 재시작" 한 줄만 보여줍니다. Copy를 누르면 짧은
  토스트로 같은 안내만 뜹니다.

---

## v1.20.3 (2026-08-31)

### 의존성 경고에 복사 버튼

- 노드의 빨간/주황 경고 배너에서 스크립트 경로 두 줄(Windows / Mac·Linux) 각각 옆에
  **⧉ Copy** 버튼.
- (v1.20.4에서 Copy 후 팝업은 제거 — 아래 참고.)

### install_requirements가 numpy를 되돌립니다

- insightface·onnx·구형 RTX 의존성이 numpy를 올리거나 내리는 경우가 있습니다. ComfyUI와
  다수 노드는 여전히 numpy 1.x를 요구합니다. 스크립트가 시작 시 numpy 버전을 기록하고,
  설치 뒤 바뀌었으면 **원래 버전으로 재설치**합니다. 실패하면 실행할 명령을 알려줍니다.

---

## v1.20.2 (2026-08-31)

### 의존성 노드 누락 경고를 노드 화면에 직접 표시합니다

- v1.20.1의 시작 로그 배너는 놓치기 쉽습니다. MiniMax H3 노드 상단에 **의존성 팩이
  빠졌을 때 사라지지 않는 경고 스트립**을 추가했습니다. 필수 노드가 없으면 빨간색
  (렌더 불가), 선택 노드만 없으면 주황색입니다.
- 경고에 **실행할 파일의 전체 경로**를 함께 보여줍니다:
  `<패키지 폴더>\install_requirements.bat` / `bash "<패키지 폴더>/install_requirements.sh"`.
  세션 동안 `✕`로 닫을 수 있습니다.
- Settings ⚙ → Third-party pack status 패널도 같은 경로·명령을 표시하고, 이제 누락된
  **필수** 노드도 함께 알립니다.
- `/minimax_h3_one/node_availability` 응답에 `install_dir` · 스크립트 이름 추가.

### install_requirements가 ComfyUI-TJ_NODE도 설치합니다

- `TJ_FreeTextEncoderVRAM` · `TJ_RTXDeblur` · H3 Audio Lock · One-Take · `TJ_MultiImageLoader`
  등은 형제 팩 **ComfyUI-TJ_NODE**에 있는데, 설치 스크립트 목록에 빠져 있어서 스크립트를
  돌려도 이 노드들이 계속 "not installed"로 남았습니다. 목록에 추가했습니다.
- `MMH3_OPTIONAL_NODES`의 중복 항목(`TJ_FreeTextEncoderVRAM` 2회) 제거.

---

## v1.20.1 (2026-08-31)

### 의존성 노드 누락을 시작 시 알립니다

- ComfyUI-Manager는 이 패키지를 설치할 때 Python 패키지는 자동으로 깔지만, 이 노드가
  의존하는 **다른 커스텀 노드 팩은 자동으로 설치하지 않습니다** (nightly/git 설치 경로에
  해당 기능이 없음). 지금까지는 노드는 뜨는데 Face Redraw · Faceswap · ControlNet ·
  RE-BG · Upscale · MiniMax H3 Reference 등이 조용히 로드에 실패했습니다.
- ComfyUI 시작 시 콘솔에 **어떤 팩이 빠졌는지 배너로 표시**합니다 (`dependency_check.py`).
  필수 팩과 선택 팩을 구분하고, `install_requirements.bat` / `.sh` 실행을 안내합니다.
- 이 점검은 `custom_nodes/` 폴더의 **이름만** 읽습니다 — 파일 내용 · 쓰기 · 네트워크 ·
  subprocess 없음. 실패해도 노드 로딩을 막지 않습니다.
- README 상단에 같은 내용의 경고 섹션을 추가했습니다.

---

## v1.20.0 (2026-08-31)

### MiniMax H3 — 클립별 레퍼런스 오버라이드

- **클립마다 자기 전용 레퍼런스를 쓸 수 있습니다.** Prompt Edit 첨부 영역에 `override for
  this clip` 체크박스 추가. 체크하면 그 클립은 왼쪽 패널의 공통 세트 대신 자기 이미지 ·
  first/last frame · 비디오 · 오디오를 씁니다. 처음 체크할 때 공통 세트를 복사해 채웁니다.
  - **all-or-nothing** — 자산별로 공통에 폴백하지 않습니다. 눈에 보이지 않는 혼합이
    잘못된 렌더를 늦게 발견하게 만드는 원인입니다.
  - 머리말이 상태를 말합니다: `Common (shared by all clips)` ↔ `This clip only`.
  - 렌더 루프 · 에디터 · 메타데이터가 모두 `clipAssets()` 하나를 통과합니다.
- **헤더와 사운드/뮤직 테일도 오버라이드를 따라갑니다.** 둘 다 레퍼런스 이미지가 세우는
  장면을 서술하므로, 이미지만 바꾸고 공통 헤더를 그대로 쓰면 이전 샷의 설정과 음악이 새
  장면 위에 덮어써집니다. 라벨도 `COMMON —` ↔ `THIS CLIP —`으로 바뀝니다.

### Reuse가 이미지를 복원합니다

- 메타데이터에 `refImages` / `refImagesMp` / `firstFrameImage` / `lastFrameImage` /
  `refVideos` / `refAudios` 추가. 지금까지 Reference 모드의 "이 클립 그대로 다시"는 실제로
  아무것도 재현하지 못했습니다.
- **업스케일 · 디블러** 결과는 원본 클립의 메타를 그대로 복사합니다.
- **스티치** 결과는 원본 메타를 복사하고, 프롬포트는 각 원본의 합성 프롬포트를 `[Clip N]`
  구분자로 이어 붙입니다. 그 파일을 Reuse하면 **프롬포트 1 / 프롬포트 2로 분리 복원**되고
  마커는 제거됩니다.

### 프롬포트 세트가 첨부 파일까지 저장/로딩합니다

- Prompt Edit 상단의 Load / Save / Delete가 글자만 저장하던 것을 고쳤습니다. 이제
  이미지 · 비디오 · 오디오 · first/last frame · 모드 · 레퍼런스 타입까지 함께 오갑니다.
- **없어진 파일은 고스트 썸네일로 알립니다.** 빈 칸으로 두면 사진 3장을 쓰던 세트인지
  0장이던 세트인지 구분할 수 없습니다. 주황 점선 타일에 ⚠와 파일명을 남기고, 호버하면 전체
  이름이 뜹니다. 번호와 ✕는 그대로라 바로 지우거나 다시 채울 수 있습니다.
- 자산 필드가 없는 **구버전 세트를 열 때는 화면의 이미지를 건드리지 않습니다.**

### 레퍼런스 비디오 / 오디오 입력 전면 교체

- 세로로 길던 폼을 **이미지 칸과 같은 썸네일 타일**로 바꿨습니다. Prompt Edit(클립 전용)과
  왼쪽 패널(공통) 양쪽에 같은 슬롯을 씁니다.
- 비디오는 프레임을 보여주고 **마우스 오버 시 무음 재생**, 🖼 버튼으로 미니맥스 갤러리에서
  바로 고를 수 있습니다. 오디오는 썸네일 대신 파일명을 표시합니다.
- 타일 아래로 재생/정지 토글 · 처음부터 · 재생시간 · (오디오)스크럽 바 · in · out ·
  소스 정보가 한 줄씩 놓입니다.
- **in/out은 이 타일이 재생하는 구간입니다.** 재생 · 스크럽 · 시계가 모두 `[in, out]`
  안에서만 움직이고, 값을 고치면 즉시 반영됩니다. 시계는 구간 내 경과 / 구간 길이입니다.
- 파일을 처음 넣으면 **in = 0, out = 전체 길이**로 채워집니다. out은 파일 길이를 넘을 수
  없습니다(입력 클램프 + `max` 속성 + 로드 시 교정).

### Ollama 제거

- Image → Brief의 외부 Ollama 백엔드를 제거하고 ComfyUI 내부 경로만 남겼습니다. 별도 서버가
  필요했고, LLM이 둘이면 클립별 오버라이드가 불필요하게 복잡해집니다.
- `vision_source` 기본값을 `native`로 고정. UI 표기는 `LOCAL ENHANCE (native CLIP)`.

### UI

- **노드 폭 +25%** (1000 → 1250px). 늘어난 폭은 프리뷰가 흡수하고 왼쪽 패널은 그대로입니다.
- **노드 전체화면** — 브라우저 전체화면이 아니라 노드를 화면에 꽉 차게 확대합니다. 종료는
  토글 버튼으로만 (Esc나 여백 클릭은 작업 중 실수로 터집니다).
- **파이프라인 프리셋 저장/관리** — 직접 만든 프리셋을 저장 · 이름변경 · 순서변경 · 삭제할
  수 있습니다. `── User Preset ──` / `── System Preset ──` 구분자는 선택되지 않습니다.
- **Prompt Edit 레이아웃** — 이미지 · 비디오 · 오디오가 한 줄에 놓이고, 이미지 열은 9칸 고정
  폭이라 사진을 넣고 빼도 오른쪽이 흔들리지 않습니다. 헤더/테일 상자는 내용에 맞춰 늘어나고,
  `LOCAL ENHANCE` 블록은 접을 수 있습니다(접으면 그 높이가 전부 에디터로 갑니다).
- Prompt Edit은 노드 모드에 맞는 인핸스 모드로 열립니다 — Text only는 `Text → Brief`,
  Reference / First-Last는 `Image → Brief`.
- 갤러리 이미지 피커에 **INPUT 폴더 탭** 추가(기본 선택). Prompt Edit 첨부 칸에도 갤러리
  선택 버튼이 붙습니다.
- **디블러가 업스케일과 독립된 단계**가 되었습니다. 각각 자기 `None`을 갖고, 업스케일 없이
  단독으로 실행됩니다. 해상도는 바뀌지 않습니다.

### 수정

- **프롬포트 세트의 Save / Delete 버튼이 눌리지 않던 문제** — ComfyUI 프론트엔드가
  `window.prompt` / `confirm`을 억제해 핸들러가 거기서 멈췄습니다. 인앱 다이얼로그
  (`web/shared/ui_ask.js`)로 교체했습니다. 파이프라인 프리셋의 Rename / Delete도 같은
  원인이었습니다.
- **프롬포트 세트 저장 시 서버가 첨부 파일 필드를 버리던 문제** — 저장 라우트가
  `promptHeader` / `promptFooter` / `prompts`만 통과시켰습니다. payload를 `v: 2`로 올렸습니다.
- Prompt Edit에서 클립을 전환할 때 헤더/테일 상자가 그 클립 기준으로 다시 읽히지 않던 문제.

### 새 라우트

- `POST /tj_shared/input_exists` — 이름 배열을 받아 input 폴더에 없는 것만 돌려줍니다.
  파일마다 요청을 던지면 로드 한 번에 수십 왕복이 됩니다.
- `GET /tj_shared/input_gallery` — input 폴더의 이미지 목록.

---

## v1.19.0 (2026-08-27)

### 갤러리: Upscale + Frame Interpolation

- **갤러리에서 바로 업스케일/프레임 보정** — 🔗 Stitch 오른쪽에 ⬆ Upscale / 🎞 Interpolate
  버튼 추가. 스티치와 같은 방식(모드 선택 → 그리드에서 클립 선택 → 바에서 실행)이며, 대상은
  단일 영상입니다.
  - Upscale은 좌측 패널과 동일한 두 방식(Upscale Model / RTX VSR) 제공, 기본값도 패널
    설정을 따릅니다.
  - Interpolation은 **RIFE Frame Interpolation**(`RIFEInterpolation`) 노드 사용 — source/
    target fps 쌍으로 지정하며 소스는 24fps 고정, 타겟만 조절합니다. 인코딩은 target fps
    기준이라 재생 길이는 그대로 유지되고 움직임만 부드러워집니다 (192f/24fps → 480f/60fps,
    오디오 유지 확인).
  - Upscale Model / RIFE는 실시간 진행률 표시. RTX는 배치 전체를 한 번에 처리하는 노드라
    진행률 이벤트가 없어 "처리 중" 표시만 나옵니다.

### 입력 폴더 임시 파일 누적 수정

- **Last Frame Chain이 아닌 모드에서도 매 클립마다 input 폴더에 체인 프레임이 복사되던
  문제 수정** — 복사 결과는 Last Frame Chain일 때만 쓰이는데 항상 복사가 실행되어, 다른
  모드에서는 아무도 읽지 않는 파일이 클립마다 하나씩 쌓였습니다(89개 확인). 이제 continuity
  모드가 Last Frame Chain일 때만 복사합니다. 그 복사에만 쓰이던 클립당 8장의 임시 프리뷰도
  같은 조건으로 껐습니다.
- **last_frame 출력 슬롯이 남기는 PNG가 무한히 누적되던 문제 수정** — 새 프레임이 기록될
  때 직전 파일을 삭제해 항상 최신 1개만 남도록 변경(400개 → 1개로 확인). 삭제 대상은 이
  노드가 쓴 `.png`, `frames` 서브폴더, output 루트 내부로 좁게 제한.
- **갤러리 업스케일/보정이 남기는 input 폴더 복사본 자동 정리** — 처리 후(성공/실패 무관)
  복사본을 삭제하는 `discard_input` 라우트 추가. 프리픽스가 일치하지 않는 파일(사용자
  자산)은 거부.

### Gallery: Upscale + Frame Interpolation

- **Upscale and frame-interpolate a clip straight from the gallery** — `⬆ Upscale` /
  `🎞 Interpolate` buttons next to `🔗 Stitch`, working the same way (arm a mode, pick a
  clip from the grid, run from a bar), targeting a single video.
  - Upscale offers the same two methods as the left panel (Upscale Model / RTX VSR),
    defaulting to the panel's own settings.
  - Interpolation uses the **RIFE Frame Interpolation** (`RIFEInterpolation`) node — an
    explicit source/target fps pair, source fixed at 24, target adjustable. Encoding uses
    the target rate, so the clip keeps its running time and just moves more smoothly
    (verified 192 frames/24fps in → 480/60fps out, audio intact).
  - Upscale Model and RIFE report real per-frame progress; RTX processes the whole batch
    in one node call, so it has no progress events and just shows "working."

### Input-folder accumulation fixes

- **Chain frames were copied into the input folder every clip, in every continuity
  mode** — only Last Frame Chain ever reads the result, so the rest just accumulated
  (89 files found). Now gated on the run's continuity mode; the eight temp tail previews
  that fed it are gated the same way.
- **The last-frame PNG output slot accumulated one file per clip forever** — now the
  previous file is deleted when a new one replaces it, keeping exactly one (400 → 1
  verified). Deletion is narrowly scoped to this node's own files under the output root.
- **Gallery upscale/interpolate's own input-folder copies are now cleaned up** after the
  job finishes (success or failure) via a new `discard_input` route, which refuses any
  filename that doesn't match the pack's copy prefix.

## v1.18.1 (2026-08-27)

- **좌측 패널: 설정을 바꿀 때마다 스크롤이 맨 위로 튀던 문제 수정** — 컨트롤 하나를
  건드리면 패널 전체를 다시 그리는데, 새로 그려진 스크롤 컨테이너는 맨 위에서 시작합니다.
  그래서 중간쯤에 있는 체크박스 하나를 켤 때마다 Canvas로 되돌아가 다시 스크롤해 내려와야
  했습니다. 다시 그리기 전후로 스크롤 위치를 보존하도록 수정
- **fixed the left panel jumping back to the top on every change** — each control
  re-renders the whole column, and a rebuilt scroll container starts at the top, so
  ticking one checkbox halfway down threw you back to Canvas. The scroll position is
  now carried across the rebuild

---

## v1.18.0 (2026-08-27)

### One-Take 이음매 아티팩트 완화 + 좌측 패널 정리

**측정 결과 먼저** — One-Take로 이어붙인 클립은 2번째부터 **프레임 39~42에서 색이 깨집니다.**
9클립 런에서 8개 전부 같은 자리, 같은 규모로 발생했습니다. 오버랩 39프레임이 끝나고 새로
생성된 구간이 시작되는 바로 그 지점입니다.

동일 조건(같은 시드·프롬프트, 0.2MP) A/B 대조로 원인을 좁혔습니다:

| | 프레임간 색 점프 피크 | baseline 대비 | 소요 |
|---|---|---|---|
| Spectrum + FirstBlockCache | 183.9 | 191× | 3.8분 |
| 가속기 전부 OFF | 59.4 | **50×** | 7.8분 |

**가속기를 다 꺼도 이음매는 남습니다.** 근본 원인은 `TJ_H3_LatentContinuation`이 이전 클립의
latent를 페더링 없이 하드 스플라이스하는 것이고, VAE가 그 경계를 디코드하며 몇 프레임을
망칩니다. 가속기는 이를 약 3배 증폭하는 악화 요인이지 원인이 아닙니다. (가속기가 시간을
절반으로 줄여주는 것도 함께 확인됐으니, 이 문제 때문에 끌 이유는 없습니다.)

- **갤러리 스티치에 트림 프레임 입력 필드 추가** — 기본값 43(오버랩 39 + 가드 4). 기존에는
  39프레임만 잘라내서 **깨진 39~42가 최종본에 그대로 남았습니다.** 소재에 따라 아티팩트
  길이가 조금씩 달라서 조절 가능하게 했습니다. 자동 스티치는 요청대로 39 유지 — 결과가
  이상하면 갤러리에서 다시 합치면 됩니다
- **좌측 패널 Output 제거** — 유일한 항목이던 "Free VRAM between clips"가 Settings →
  Output → Relay에 이미 있고, 그쪽은 서버 config를 왕복해 새 노드에도 승계됩니다. 한 값에
  체크박스 둘이면 어느 쪽이 이겼는지 헷갈릴 뿐이라 정리
- **Steps 위치 이동** — 스크롤 영역 맨 아래, 고정된 Seed/Generate 바로 위로

- **measured the One-Take seam artefact and shipped a mitigation**
- every continued clip breaks up in colour at frames 39-42 — exactly where the 39-frame
  carried latent ends. A matched A/B at 0.2MP (same seed and prompt, only the
  accelerators differing) peaked at 191x baseline with Spectrum + FirstBlockCache and
  still 50x with everything off, so the hard latent splice is the cause and the
  accelerators roughly treble it rather than creating it
- the Gallery stitch gained an editable trim-frames field, defaulting to 43 (the overlap
  plus four frames of guard); trimming the bare overlap left the broken frames in. Auto
  stitch keeps using 39 as requested — re-stitch by hand when it looks wrong
- removed the left panel's Output section, whose one control duplicated Settings
- Steps moved to the bottom of the scrolling column, just above Seed/Generate

---

## v1.17.1 (2026-08-26)

### 설치 스크립트 수정 + 전체 노드 업데이트 배치 + Reuse 복구

- **리눅스에서 설치가 안 되던 원인** — `install_requirements.sh`가 실행 권한 없이(100644)
  커밋되어 있어 `./install_requirements.sh` 시 Permission denied. 100755로 고치고,
  `.gitattributes`로 `*.sh`를 LF에 고정해 윈도우에서 커밋해도 CRLF가 섞이지 않게 함
  (CRLF면 리눅스에서 "bad interpreter"로 죽는데, 원인 파악이 어려운 형태의 같은 문제)
- **`.bat`이 뒤쪽 저장소를 아예 설치하지 않던 문제** — 루프 상한이 `16`으로 박혀 있었는데
  목록은 20개로 늘어나 있었음. 목록 개수에서 계산하도록 수정
- **RTX 노드 설치 실패** — `nvidia-vfx`가 NVIDIA의 `wheel-stub`을 빌드 백엔드로 선언하는데
  pip이 이를 항상 받아오지는 않고, pip의 격리 빌드 환경은 전역 빌드 도구를 물려받지도
  않음. `wheel-stub` 선설치 + 실패 시 `--no-build-isolation` 재시도로 해결
- **중복 설치** — Manager는 저장소 이름이 아니라 pyproject의 `name`으로 폴더를 만들어서,
  이미 설치된 3개 팩을 저장소 이름으로 또 clone하고 있었음(노드 이중 등록). 두 이름 모두
  대소문자 무시하고 확인(리눅스는 대소문자 구분)
- **pip 선갱신** + 기존 팩은 건너뛰지 않고 `git pull`하도록 변경 — 설치 스크립트가
  업데이트도 겸함
- **`update_all_nodes.bat` 신규** — `custom_nodes` 아래 모든 git 체크아웃을 pull.
  `--ff-only`에 사전 dirty 검사까지 해서 로컬 변경이 있는 폴더는 손대지 않고 보고만 함
  (머지·리셋·폐기 없음). 실제로 갱신된 팩만 의존성 재설치
- **Reuse / 실측 ETA 복구** — 파이프라인 축 분리 이후 `accelMode`를 계속 읽던 3곳을 수정.
  클립 메타가 죽은 값을 저장하고, Reuse가 `attnBackend`에 `"turbo"` 같은 유효하지 않은
  값을 넣고, 실측 평균은 매칭이 영영 실패해 조용히 수동값으로 폴백하고 있었음

- **installer fixes, an update-everything batch, and Reuse repair**
- the Linux installer was committed without its exec bit (Permission denied); fixed and
  pinned `*.sh` to LF via .gitattributes so a Windows commit can't reintroduce CRLF
- the .bat loop bound was hardcoded below the list length, silently skipping the last
  repos entirely
- RTX nodes now install: wheel-stub up front plus a `--no-build-isolation` retry
- three packs were being cloned a second time next to a Manager install because Manager
  names folders after the pyproject name; matched on both names, case-insensitively
- existing packs are pulled rather than skipped, so the installer doubles as an updater
- new `update_all_nodes.bat` pulls every git checkout under custom_nodes, refusing to
  touch anything with local changes and refreshing requirements only where something
  actually moved
- fixed clip Reuse and the measured ETA, which both still read the retired accelMode

---

## v1.17.0 (2026-08-26)

### MiniMax H3 — 파이프라인 축 분리 + 아코디언 UI + 신규 가속 노드

가속 옵션들이 서로 어떻게 간섭하는지 코드로 전수 감사한 뒤, **패치 계층별로 축을 나눠**
재구성했습니다. 조용히 서로를 덮어쓰던 조합이 사라지고, 못 쓰는 조합은 회색 + 사유로
표시됩니다.

- **조용한 덮어쓰기 2건 수정 (실제 낭비였음)**
  - `H3 SLA Attention`이 `optimized_attention_override`를 기존 값 확인 없이 대입해서,
    SageAttention·SolAttn과 같이 켜면 **경고 없이 하나만 동작**하던 문제
  - `MemEff Sage`가 `blocks[i].attn.forward`를 교체해 stock forward를 없애는데, override
    방식 백엔드(CK/SolAttn/SLA)는 그 stock forward를 통해서만 호출되므로 **켜둔 백엔드가
    전혀 실행되지 않던** 문제 — 이제 해당 조합은 선택 자체가 막힙니다
- **Turbo 2종 분리** — larryvrh(전용 노드, 4스텝)와 lightx2v(일반 LoRA)는 요구 어텐션이
  정반대입니다. larryvrh는 dense 전용(4스텝이라 sparse 오차를 흡수 못 함), lightx2v는
  SLA 커널에 맞춰 distill된 것이라 SLA가 없으면 속도 이득이 아예 없음 — 각각에 맞는
  어텐션만 선택 가능하도록 게이팅. Turbo LoRA 선택은 Settings가 아닌 노드 패널에서,
  변경 즉시 자동 저장
- **신규 노드 2종 배선** (Saganaki22/ComfyUI-sol-attn)
  - `MiniMaxH3FusedModulation` — AdaLN scale/shift + gated residual을 Triton으로 fuse.
    `blocks[i].forward`를 패치하지만 `adaln_proj`는 그대로 호출하므로 Turbo의 LoRA 주입도
    살아남습니다. **다른 모든 옵션과 자유 조합 가능**
  - `MiniMaxH3ScheduledSolAttentionPatch` — fused qkv의 strided view로 동작해 q/k/v 복사가
    없고, tau를 샘플링 구간에 걸쳐 램프. MemEff Sage가 앞에 있으면 fallback으로 자동 채택
- **블록 캐시 상호배제 명시** — H3 Cache(`block_loop`)와 FirstBlockCache(`double_block`)는
  기전이 달라 서로의 충돌 검사에 안 걸리지만 같은 근사를 이중으로 적용하므로 배타 처리.
  **Spectrum은 latent 축이라 캐시와 상보적** — 독립 토글로 분리해 함께 사용 가능
- **좌측 패널 아코디언화** — Turbo / 어텐션 / 블록 캐시 / Spectrum / 모델 패치 / 업스케일 /
  연속성 / 오디오 락 / Images / LoRA. 접힌 상태로도 헤더에 현재 설정 요약이 보이고, 펼침
  상태는 워크플로우에 저장됩니다. 비활성 옵션은 숨기지 않고 회색 + 사유 툴팁
- **Steps** — Turbo가 켜지면 일반 스텝 필드는 비활성화되고, Turbo 쪽 스텝이 실제로 사용됨을
  명시
- **기존 워크플로우 자동 마이그레이션** — 예전 `accelMode` 단일 값을 새 축들로 변환하므로
  저장된 워크플로우가 초기화되지 않습니다
- **버그 수정: 생성 완료 후 프리뷰가 결과 영상으로 안 바뀌던 문제** — KJ 프리뷰 인코더가
  백그라운드 스레드라 `execution_success` 이후에도 프레임이 도착하는데, 그게 이미 표시된
  결과 영상을 덮고 loop로 무한 재생되고 있었습니다(스티치 결과 포함). 최종 결과 표시 후
  프리뷰 박스를 잠그도록 수정

- **split the pipeline into one control per patch layer, with accordions**
- fixed two silent overwrites found by auditing what each node actually patches: SLA
  clobbered any other `optimized_attention_override` without a word, and MemEff Sage
  replaced the stock `attn.forward` that override-based backends rely on — so an
  enabled backend never ran. Both combinations are now blocked in the UI with a reason
- the two turbo packs pull opposite ways (larryvrh needs dense attention at 4 steps;
  lightx2v is distilled against the SLA kernel and is pointless without it), so each
  gates the attention list to what it can actually use
- wired `MiniMaxH3FusedModulation` (stacks with everything — verified it still calls
  `adaln_proj`, so turbo's LoRA injection survives) and
  `MiniMaxH3ScheduledSolAttentionPatch` (strided fused-qkv views, ramped tau)
- H3 Cache and FirstBlockCache are now mutually exclusive; Spectrum works on the latent
  axis instead and stays an independent toggle that combines with either
- left panel is now collapsible sections that summarise their settings while closed and
  remember what was open; blocked options stay visible, greyed, with the reason
- old workflows migrate automatically from the previous single `accelMode`
- fixed the preview box keeping a looping live frame instead of the finished video: KJ
  encodes previews on a background thread, so late frames landed after the result was
  already shown

---

## v1.16.2 (2026-08-26)

- **버전만 갱신(코드 변경 없음)** — Comfy Registry 자동 리뷰가 지난 버전들을 Flagged로
  걸러서 ComfyUI Manager의 "Select Version" 목록이 비어 보이던 문제 때문에, 새로
  발행되어 아직 리뷰 전인 버전을 하나 만들기 위한 갱신
- **version bump only (no code changes)** — published to get a fresh, not-yet-reviewed
  version into Comfy Registry after older ones got auto-flagged, which was emptying
  ComfyUI Manager's "Select Version" list

---

## v1.16.1 (2026-08-25)

### MiniMax H3 — Free Text Encoder VRAM 이식

- **텍스트 인코더 명시적 VRAM 언로드** — conditioning 계산이 끝난 직후, 샘플링(디퓨즈
  모델 로드) 시작 직전에 TJ_NODE의 `TJ_FreeTextEncoderVRAM`을 그래프에 끼워 넣어
  텍스트 인코더를 명시적으로 내림. ComfyUI의 스마트 메모리 관리가 항상 100% 깔끔하게
  내려주지는 않아서 샘플링 중 여유 VRAM을 갉아먹던 문제를 완화. 노드가 설치돼 있을
  때만 자동 적용(없으면 기존과 동일하게 동작)

- **ported Free Text Encoder VRAM**
- inserts TJ_NODE's `TJ_FreeTextEncoderVRAM` right after conditioning is built and
  before sampling starts, explicitly freeing the text encoder instead of relying on
  ComfyUI's own smart unload (which doesn't always fully clean up) — applies
  automatically when the node is installed, no-op otherwise

---

## v1.16.0 (2026-08-25)

### MiniMax H3 — 클립 메타데이터/완전 Reuse/실측 평균 + 새치기 큐 대응 + 버그 수정

- **클립 메타데이터 확장 + 완전 Reuse** — 클립 저장 시 소요시간(`elapsedSec`), 터보
  LoRA(이름/강도/저VRAM), 일반 LoRA 슬롯 스냅샷을 함께 기록. 갤러리 썸네일에 ⓘ
  호버 팝업(해상도/스텝/샘플러/가속모드/소요시간/LoRA/시드)추가. "↩ Reuse"가
  프롬프트뿐 아니라 해상도·프레임·스텝·샘플러·가속모드·터보/일반 LoRA·시드까지
  전부 복원(같은 시드 고정)하도록 확장
- **실측 평균 소요시간** — Settings → Output에서 저장 폴더의 과거 클립 중 현재
  설정(해상도·megapixels·frames·가속모드·LoRA 사용여부)과 일치하는 것만 걸러서
  실제 소요시간 평균을 "Avg minutes per clip"에 자동 반영, 표본 수 표시
- **다른 큐 새치기 경고** — 이 화면의 클립 외에 ComfyUI 서버 큐에 다른 작업이 있으면
  진행률 바 아래에 경고 배너 표시(4초 간격 폴링, 실행 중~Next Gen 연쇄 끝까지 유지)
- **Stop 버튼 안전장치** — `/interrupt`는 전역이라 "지금 실행 중인 것"을 무조건
  끊는데, 그게 이 노드 자신의 클립이 아닌 것 같으면(다른 세션이 새치기했을 때) 먼저
  confirm으로 물어보고 진행하도록 변경 — 실수로 남의 생성 끊는 것 방지
- **버그 수정**: 새로고침 복구 로직이 예전 형식의 leftover `_relay`를 만나면
  `.map()` 크래시가 나던 문제 수정(방어적으로 정리 후 진행). `genBtn.onclick =
  runGeneration` 직접 할당 시 클릭 Event가 `resume` 인자로 새어 들어가 정상 클릭도
  "No prompts are switched on" 에러를 내던 버그 수정(래퍼 함수로 격리)

- **added clip metadata / full Reuse / measured average + other-queue awareness + fixes**
- clip meta now also records elapsed render time, turbo LoRA config, and a snapshot of
  the regular LoRA slots; Gallery thumbnails gained an ⓘ hover popup; "↩ Reuse" now
  restores the full render config (resolution/steps/sampler/accel/both LoRA slots/seed),
  not just the prompt
- Settings → Output now auto-computes "Avg minutes per clip" from past clips matching
  the current config, showing the sample count
- a warning banner appears when something besides this screen's own clip is sitting in
  ComfyUI's server queue (polled every 4s, persists across Next Gen chaining)
- Stop now checks whether the clip actually running server-side is this node's own
  before interrupting, confirming first if it looks like someone else's job cut in line
- fixed a crash where an older-shaped leftover `_relay` (from before this version) threw
  on resume, and a bug where assigning `genBtn.onclick = runGeneration` directly let the
  click Event leak into the `resume` parameter, breaking every normal Generate click

---

## v1.15.1 (2026-08-25)

### MiniMax H3 — 절전/탭 종료 방지 + README 안내

- **백그라운드 웨이크 오디오** — 실행 중(Next Gen 연쇄 포함)에는 거의 무음에 가까운 낮은
  볼륨의 오디오를 계속 재생해 브라우저/OS가 탭을 절전 상태로 넘기지 않도록 유도(웹 버전과
  동일한 우회책). 완전히 유휴 상태가 될 때만 정지
- **탭 종료 경고** — 이 노드 자신의 릴레이(`running`) 또는 Next Gen 대기열이 돌고 있을
  때만 브라우저 네이티브 "이 페이지를 나가시겠습니까?" 경고 표시. 노드 선택 여부와
  무관하며, 다른 노드/큐에는 영향 없음
- **README** — 이미지 노드의 RUN 큐(서버가 통째로 소유, 브라우저 닫아도 계속 처리)와
  MiniMax H3의 클립 릴레이(브라우저가 매 클립마다 판단해서 재제출하는 구조라 탭이 계속
  열려 있어야 함) 구조 차이, 절전모드 영향, 새로고침 복구를 한/영으로 명시

- **added sleep/tab-close mitigations for MiniMax H3, documented in README**
- a near-silent background tone now plays for the whole run (persists across Next Gen
  chaining), nudging the browser/OS away from suspending the tab — same trick the web
  version uses; stops only once truly idle
- a native "leave site?" warning now fires only while this node's own relay or Next Gen
  queue is actually active — scoped per node instance, unaffected by selection state or
  any other node/queue
- README now explains why this differs from image nodes' RUN queue (server-owned,
  survives closing the browser) — MiniMax H3's clip relay decides and resubmits per clip
  from the browser, so the tab must stay open — plus the sleep-mode caveat and that a
  plain refresh is safe

---

## v1.15.0 (2026-08-24)

### MiniMax H3 — Next Gen 대기 큐 + 새로고침 후 릴레이 자동 복구

- **Next Gen 대기 큐** — 활성 프롬프트가 1개일 때만 "⏭ Next Gen" 버튼이 나타나며, 누를
  때마다 지금 화면 전체를 스냅샷해 큐에 추가(ComfyUI 자체 큐처럼 FIFO). 📋 버튼으로 대기
  목록 팝업을 열어 각 항목을 확인하고 개별 취소 가능. 현재 실행이 정상 종료되면 큐 맨
  앞 항목이 패널을 이어받아 자동 시작, Stop 시 큐 전체 비움
- **새로고침 후 멀티클립 릴레이 자동 복구** — 클립이 끝날 때마다 진행 상황(위치, 활성
  프롬프트 인덱스, One-Take 체크포인트 체인, 완료된 클립 목록)을 노드 state에 저장.
  정상종료/Stop/에러 시에는 삭제되지만 순수 새로고침에는 그대로 남아, 노드 로드 시 이를
  감지해 서버에서 실행 중인 클립이 있으면 `waitForHistory`로 재연결(새 제출 없이 결과만
  기다림), 없으면 그 위치부터 새로 빌드해 나머지 클립과 One-Take 스티치까지 자동 완주

- **added a Next Gen queue and automatic relay resume after a refresh**
- "⏭ Next Gen" (shown only with exactly one active prompt) snapshots the whole panel and
  appends it to a FIFO queue, same idea as ComfyUI's own queue; a 📋 button opens a popup
  listing every queued entry with per-item cancel. The queue's front entry takes over and
  auto-starts once the current run finishes cleanly; Stop clears the whole queue
- a reload no longer loses a multi-clip relay run — progress (position, active-prompt
  indices, One-Take checkpoint chain, finished clips) is saved to node state after every
  clip and cleared only on a clean finish/Stop/error. On load, if it's still there, the
  node reconnects to whatever clip is still executing server-side (via the new
  `waitForHistory`, polling `/history` instead of resubmitting) or rebuilds that one clip
  fresh, then continues the rest of the run — including the eventual One-Take stitch —
  automatically

---

## v1.14.0 (2026-08-24)

### MiniMax H3 — 웹 버전 기능 이식 + 가속/캐시/어텐션 옵션 확장

- **갤러리에서 이미지 업로드** — 이미지 업로드 카드(첫/마지막 프레임, Reference)에 5개 이미지
  툴의 갤러리에서 바로 고를 수 있는 🖼 버튼 추가
- **Audio Lock 재생/트림 컨트롤** — 파일 업로드 시 재생 컨트롤러, start/end 트림 필드, 트림
  구간만 재생 + 재생 시간 자동 갱신 추가 (웹 버전과 동일)
- **One-Take: "Replace with Audio Lock source"** — 원테이크 자동 스티치, 갤러리 스티치 양쪽에
  생성된 오디오 대신 Audio Lock 소스 파일을 트림해서 쓰는 옵션 추가
- **클립 길이 커스텀(초 단위)** 옵션 추가
- **Turbo LoRA를 Reference 모드에서도 사용 가능**하게 복원, 표기를 "Turbo LoRA(larryvrh)"로 변경
- **H3 FirstBlockCache (step reuse) 추가** — 기존 H3 Cache와 상호배타적으로 선택(Spectrum과는
  호환)
- **CK-Attention / SageAttention 그룹 선택** — `ModelAttentionBackend`(comfy kitchen attention)
  를 SageAttention(KJ) 그룹과 양자택일로 추가, Mem-eff SageAttention 패치는 독립 체크박스로 복원
- **H3 SLA Attention 추가** — Settings → Models에서 활성화 + 세부 옵션(sparsity, block size 등)
  조절, 노드 좌측 패널에 노드 자체 bypass 토글과 연결된 빠른 온/오프 체크박스 추가
- **첫/마지막 프레임, Reference 이미지 카드별 MP(메가픽셀) 지정** — 지정한 크기로 리사이즈해서
  큐로 전송 (`ImageScaleToTotalPixels`)
- **LOCAL ENHANCE(Image → Brief)의 Ollama 비전 경로도 1MP로 고정** — native 경로는 이미 1MP
  고정이었으나 Ollama 경로는 리사이즈 없이 원본을 보내고 있던 것을 통일
- 새 의존 노드 3종 설치 스크립트/문서 추가: `ComfyUI-MiniMaxH3-FirstBlockCache`,
  `ComfyUI-PlagueKind-Nodes`(H3 SLA Attention). `ModelAttentionBackend`는 ComfyUI 코어 노드

- **ported 5 web-version features + expanded accel/cache/attention options**
- gallery image picker on upload cards; Audio Lock playback/trim controls with live scrubbing;
  One-Take & gallery-stitch "Replace with Audio Lock source"; custom clip length in seconds
- Turbo LoRA restored for Reference mode, relabeled "Turbo LoRA(larryvrh)"
- added H3 FirstBlockCache (step reuse), mutually exclusive with H3 Cache, compatible with
  Spectrum
- added CK-Attention (`ModelAttentionBackend`) as an alternative to the SageAttention group;
  H3 mem-efficient SageAttention patch is an independent checkbox again
- added H3 SLA Attention: Settings → Models toggle + tuning, left-panel checkbox wired to the
  node's own bypass
- per-card megapixel override for first/last/reference images, resized via
  `ImageScaleToTotalPixels` before being queued
- LOCAL ENHANCE (Image → Brief)'s Ollama vision path is now capped at 1MP too, matching the
  native path
- added install entries for `ComfyUI-MiniMaxH3-FirstBlockCache` and `ComfyUI-PlagueKind-Nodes`
  (H3 SLA Attention); `ModelAttentionBackend` is a ComfyUI core node, no install needed

---

## v1.13.3 (2026-08-20)

- **MiniMax H3 — Spectrum과 H3 Cache 상호배제** — Turbo LoRA와 동일하게, Accel을 Spectrum으로
  선택하면 H3 Cache(step reuse) 체크박스가 강제로 꺼지고 비활성화됨(둘 다 자체 스텝 스케줄
  가속기라 같이 쓰면 충돌)
- **MiniMax H3 — Spectrum/H3 Cache mutual exclusion** — same treatment as Turbo LoRA: selecting
  Spectrum as the accelerator now forces H3 Cache (step reuse) off and disables the checkbox
  (both are their own step-schedule accelerators and conflict when stacked)

---

## v1.13.2 (2026-08-20)

### MiniMax H3 — Settings 전 항목 Save All 반영

- **라이브 프리뷰에 tiny/approx VAE 선택 추가** — `ModelPreviewOverrideKJ`의 `tiny_vae` 배선은
  이미 있었지만 고를 UI가 없어서 항상 비어 있었음. Settings → Preview에 `models/vae_approx/`
  스캔한 드롭다운 추가
- **Save All이 실제로 "전 항목"을 저장하게 수정** — Preview 5개 필드는 물론, Sampling/
  SageAttention/H3 Cache/Ollama/Output 탭의 값 26개가 지금까지 Save All 대상에서 빠져
  있었음(모델 선택 몇 개만 저장되고 나머지는 새 노드에 안 물려받아짐). 41개 필드 전부
  `/minimax_h3_one/config` GET/POST 왕복에 포함되도록 수정
- **fully wired Save All across all Settings fields** — added a Preview VAE (tiny/approx)
  picker for the live preview (the graph-side wiring already existed, just had no UI), and
  fixed Save All to actually persist every Settings field — 26 fields across
  Sampling/SageAttention/H3 Cache/Ollama/Output were silently excluded before, so new nodes
  never inherited them. All 41 fields now round-trip through `/minimax_h3_one/config`

---

## v1.13.1 (2026-08-20)

### MiniMax H3 — 버그 수정 3건

- **One-Take 생성 실패 수정** — TJ_NODE의 `TJ_H3_LoadLatentCheckpoint`에 나중에 필수(required)
  로 추가된 `strict` 입력을 이 저장소의 그래프 빌더가 채우지 않아, One-Take 두 번째 클립부터
  프롬프트 검증에서 튕기던 문제. `strict: true`를 명시해서 수정
- **fixed One-Take generation failure** — TJ_NODE's `TJ_H3_LoadLatentCheckpoint` later gained a
  required `strict` input that this repo's graph builder never supplied, failing prompt
  validation from the second One-Take clip onward. Fixed by explicitly sending `strict: true`
- **One-Take + Auto-stitch 예상 총 길이 표시 수정** — 원테이크로 스티치하면 클립마다 겹침
  구간(39프레임/1.625초)이 트림되는데, 좌측 패널의 "총 길이" 표시는 이걸 반영 안 하고 단순
  합산만 보여주고 있었음. 이제 One-Take + Auto-stitch가 켜져 있으면 "single: Xs / onetake: Ys
  total"로 (실제 스티치와 동일한 공식으로 계산한) 트림된 총 길이를 같이 보여줌
- **fixed the estimated total-length display for One-Take + Auto-stitch** — the left-panel total
  was a naive sum that ignored the per-clip overlap trim the actual stitch applies. Now shows
  "single: Xs / onetake: Ys total" using the exact same trim formula as the real stitch, when
  One-Take + Auto-stitch is active
- **프리뷰의 ⛶ 전체화면 버튼 수정** — 이미지 전용 오버레이 헬퍼(`<img>` 태그)를 영상 URL에
  그대로 써서 아무것도 안 보이던 버그. 영상용 오버레이(`openVideoFullscreen`, 재생 위치 유지,
  ✕/ESC/바깥클릭으로 닫힘)를 새로 만들어 교체 — 더블클릭의 브라우저 네이티브 전체화면과는
  다른 동작(주소창 유지)이 되도록 설계
- **fixed the preview's ⛶ fullscreen button** — it rendered the video URL inside an image-only
  overlay helper (`<img>` tag), showing nothing. Replaced with a new video-specific overlay
  (`openVideoFullscreen`, resumes at current playback position, closes via ✕/ESC/outside-click)
  — deliberately different from double-click's native browser fullscreen (keeps tab chrome
  visible)

---

## v1.13.0 (2026-08-18)

### 프롬프트 템플릿 저장소 독립화 / prompt-template storage decoupled

사용자 지정("MY TEMPLATES") 프롬프트 템플릿을 더 이상 Klein의 `config_klein.json`에
얹혀사는 방식이 아니라, 독립된 공용 저장소 두 개로 분리했다. 프롬프트가 자연어냐
태그/가중치 방식이냐로 나눔:

- **nl 풀** (자연어) — Klein · Krea2 · Z-Image · Qwen2511 · Anima 5개 도구가 공유
- **tag 풀** (태그/가중치) — SDXL 전용, nl 풀과 완전히 분리

신규 백엔드 라우트 `/shared/prompt_templates?pool=nl|tag` (`templates_prompt_nl.json` /
`templates_prompt_tag.json`), 신규 프론트엔드 `web/shared/api_templates.js`. 최초 기동 시
nl 풀은 기존에 흩어져 있던 Klein·Z-Image의 저장 템플릿을 이름+내용 기준 중복 제거해
자동 병합 — 기존 사용자 템플릿 유실 없음. Z-Image 전용 사본이던
`web/zimage/ui_prompt_templates.js`는 삭제, 이제 Klein과 같은 파일을 pool="nl"로 공유.

The custom "MY TEMPLATES" pool no longer piggybacks on Klein's own config file — it's
now two independent shared stores split by prompt style: an **nl** pool (natural
language: Klein, Krea2, Z-Image, Qwen2511, Anima) and a **tag** pool (tag/weight
syntax: SDXL only). New backend route `/shared/prompt_templates?pool=nl|tag`, new
frontend `web/shared/api_templates.js`. On first boot the nl pool auto-seeds from the
union of Klein's and Z-Image's previously-separate saved templates (deduped by
name+prompt) so nothing is lost. Z-Image's old standalone copy of the template-editor
module is removed — it now shares Klein's file with pool="nl".

---

## v1.12.1 (2026-08-18)

- 패키지 설명(`pyproject.toml`)에 Anima 반영 / package description now includes Anima
- GitHub 저장소 About 설명 업데이트 / updated GitHub repo About description

---

## v1.12.0 (2026-08-18)

### Anima ONE STUDIO (신규 노드 / new node)

ComfyUI 네이티브 애니메이션풍 이미지 모델 **Anima**를 위한 7번째 ONE STUDIO 노드.

- 모드 4종: T2I · Inpainting · Any Control to Image · Depth Control to Image
- Turbo LoRA 토글 — Base 1.0 체크포인트에 터보 LoRA를 얹고 30→8 steps / CFG 4→1로 자동 전환
  (공식 ComfyUI Anima 템플릿의 `ComfySwitchNode` 동작을 그대로 재현)
- T2I는 Preview3-base 체크포인트로도 전환 가능
- Inpainting / Any Control은 별도 마스크 파일 업로드 대신 **인라인 마스크 페인터**(브러시·
  지우개·줌/팬·반전) 사용 — Z-Image의 INPAINT 모드와 동일한 컴포넌트
- Depth Control은 소스 이미지에서 DepthAnythingV2로 뎁스맵 자동 추출
- Settings / Gallery(Send to 포함) / 프롬프트 템플릿 / LLM 프롬프트 강화 패널 전부 다른
  ONE STUDIO 노드와 동일한 구조로 제공
- LLM 강화 패널의 Model Format에 **"Anima (anime illustration prose)"** 프리셋 추가
  (ComfyUI-TJ_NODE 쪽 `model_formats.json`)
- 모델/LoRA 요구사항 상세는 `docs/specs/SPEC_ANIMA_ONE_STUDIO.md` 참고

### 마스크 에디터 — 공용 모듈로 통합 + 버그 수정

Z-Image INPAINT 모드의 인라인 마스크 에디터(브러시/지우개/줌/팬 + "크게 편집" 팝업)를
`web/shared/mask_paint.js`로 추출해 Anima를 포함한 모든 노드가 같은 구현을 공유하도록 변경.

- **버그 수정**: 저장된 마스크를 다시 불러올 때 B&W PNG → 알파 변환 루프가
  `imgData.data[3] = imgData.data[i]`로 되어 있어 항상 0번 픽셀의 알파만 갱신하고 있었음
  (`data[i + 3]`이어야 함). 저장된 마스크는 전체가 불투명이라, 이 버그로 인해 이미지를
  다시 불러오면 화면 전체가 마스크로 덮여 보이는 문제가 있었음 — Klein / Qwen2511 / SDXL /
  공용 모듈(Z-Image·Anima) 총 4곳에서 동일하게 수정
- **브러시 커서**: OS 십자 커서 대신 실제 브러시 반경 크기의 원을 캔버스에 직접 그려서
  칠해질 영역이 정확히 보이게 함(줌 배율에 맞춰 크기도 같이 변함), 지우개는 점선으로 구분
- **Invert 버튼** 추가 — 칠한 영역과 비워둔 영역을 반전(신규 요청 기능)

---

## v1.11.0 (2026-08-17)

### MiniMax H3 — One-Take (latent continuation)

새 Continuity 옵션이자 기본값. 클립의 샘플링된 latent 꼬리를 다음 클립의 머리에 그대로 이어붙여
VAE 왕복 없이, 원래 모드(Reference 포함)를 유지한 채 연속성을 만듭니다.

- ComfyUI-TJ_NODE에 신규 노드 3개: `TJ_H3_LatentContinuation`(latent 이어붙이기 + mask 생성),
  `TJ_H3_SaveLatentCheckpoint` / `TJ_H3_LoadLatentCheckpoint`(릴레이가 클립마다 큐를 새로
  제출하는 구조라, latent를 디스크 체크포인트로 이어붙임)
- Continuity 메뉴 순서: None → **One-Take (latent)**(기본값) → Reference → Last Frame Chain
- 겹침은 39프레임(1.625초)으로 고정 — latent에 실제로 구운 값과 어긋나면 잘못 스티치되므로
  사용자가 조절할 수 없게 함
- 실행 완료 시 자동으로 겹침을 잘라내고 하나로 합쳐 갤러리에 등록(끌 수 있음). 개별 클립·
  체크포인트는 재개용으로 그대로 남음
- 갤러리 🔗 스티치에도 겹침 트림 옵션 추가(One-Take 클립이면 자동 체크)
- 실기기 GPU 검증: 2·3·4클립 체인을 FL2VA·REF2VA 양쪽에서 실행, 저장된 latent 체크포인트를
  직접 대조해 겹침 구간이 float32 오차 수준(≤4.77e-7)으로 보존됨을 확인. 생성 구간(겹침 밖)은
  실제로 다름을 확인해 마스크가 보존/생성 구간을 정확히 구분함을 검증
- 상세 알고리즘·소스 근거: `docs/specs/SPEC_MINIMAX_H3_ONE_TAKE_NODE.md`

### MiniMax H3 — 프롬프트 워크벤치

- 프롬프트별 켜기/끄기 체크박스 — 끈 프롬프트는 건너뛰되 시드·파일명·오디오락 구간은 원래
  번호를 그대로 유지(1~10 끄고 11~ 켜서 중단한 지점부터 재개)
- 클립별 첫 프레임 오버라이드(업로드 시 그 클립만 FL2VA로 전환)
- 초기화 버튼(화면 중앙 팝업 확인)
- 이름 붙여 서버에 저장하는 프롬프트 세트(불러오기/저장/삭제)

### MiniMax H3 — 갤러리

- 실제 첫 프레임 썸네일로 교체 — 카드마다 `<video>`를 띄우던 이전 방식은 클립이 100개 넘어가면
  탭이 크래시했음. 서버에서 ffmpeg로 첫 프레임을 추출해 캐시하는 `<img>`로 교체, 몇 개든 안정적
- 카드마다 클립 길이 표시(스티치 결과는 실제 합산 길이)
- 카드마다 ✕ 삭제 버튼 — 화면 중앙 팝업 확인(Enter=삭제, Esc=취소)
- 정사각형 롱엣지핏 카드로 통일, 마우스 오버 미리보기가 Reuse/Copy 버튼을 가리던 문제 수정

### MiniMax H3 — 기타

- Image → Brief에 네이티브 비전 경로 추가 — Ollama 외에 ComfyUI 자체 CLIP(`TextGenerate`)으로
  이미지 전체를 한 번에 배치 분석 가능(실측: 진짜 멀티이미지 인식, Ollama는 한 장만 봄)
- Turbo 켜면 H3 Cache 자동으로 꺼짐(체크박스 비활성화) — 4스텝 스케줄에서는 캐시가 무의미하면서
  결과만 왜곡시킴
- Canvas Aspect에 5:4 · 2:3 · 3:2 추가, Portrait → Square → Landscape 순으로 비율 정렬
- 프리뷰 영상이 숨겨진 뒤에도 백그라운드에서 계속 재생되던 버그 3곳 수정

## v1.10.0 (2026-08-14)

### 전체 노드 — 워크플로우에 설정 저장

지금까지 6개 원노드 모두 UI가 `serialize:false` DOM 위젯이고 설정은 노드 종류별 localStorage 키 하나에만
있었습니다. 그래서 **워크플로우를 저장해도 설정이 하나도 담기지 않았습니다.** 같은 브라우저에서 열면
유지되는 것처럼 보였을 뿐입니다.

- 숨은 직렬화 위젯에 상태를 담아 **워크플로우와 함께 저장**. 다른 PC에서 열거나 파일을 남에게 넘겨도 그대로 재현됩니다
- 한 그래프에 같은 노드를 여러 개 둬도 **각자 값을 유지**합니다 (이전엔 나중에 저장한 노드가 앞 노드를 덮어썼습니다)
- 새로 꺼낸 노드는 **마지막에 쓰던 설정을 그대로 상속**합니다 (기존 편의 유지)
- 워크플로우를 여는 것만으로는 브라우저 기본값이 바뀌지 않습니다 — 남의 워크플로우를 열었다고 내 설정이 덮이면 안 되니까요
- 공통 모듈: `web/shared/node_state.js`

### MiniMax H3 — 연속성이 실제로 이어지도록

- **Last Frame Chain이 Reference 모드에서 아무 일도 하지 않았습니다.** 이어붙이기는 t2v로 시작한 실행에서만
  적용됐고, Reference는 first frame 입력이 없는 Ref2VA로 계속 렌더돼 넘겨받은 프레임이 버려졌습니다.
  실측: 클립 경계 차이 **76.12** vs 무관한 프레임 대조군 75.54 — 연속성이 전혀 없었습니다
- 이제 **이어지는 클립은 어떤 모드로 시작했든 FL2VA로 렌더**되고 이전 클립의 마지막 프레임이 진짜 first frame이
  됩니다. 같은 조건 실측: 경계 **3.48** vs 대조군 45.43
- **샷 분리가 일관성을 깨뜨리던 문제**: 분할이 스타일 머리말을 1번 클립에, 사운드 꼬리말을 마지막 클립에만
  붙여서 중간 클립들이 공통 정보 없이 생성됐습니다. 이제 공통 영역으로 올려 **모든 클립이 함께 받습니다**
- Continuity 의미 정리 — **Reference**(Reference 모드 전용): 모든 클립이 같은 레퍼런스 사용 · **None**: 클립 간
  전달 없음, 단 해당 모드의 모델은 유지
- 클립 끝이 검게 페이드아웃해도 다음 클립이 검은 화면에서 시작하지 않도록, 끝 8프레임 중 **그림이 남은 최신
  프레임**을 골라 넘깁니다

### MiniMax H3 — 설정 누락 차단 · VRAM · 갤러리

- **UNET이 지정되지 않은 모드는 진입 불가.** 상단에 무엇이 빠졌는지 경고가 뜨고(클릭 시 Settings 열림),
  해당 모델이 필요한 연속성 옵션도 비활성화됩니다. 실행 도중 검증 오류로 죽는 대신 미리 막습니다
- **실행이 끝나면 VRAM을 해제**합니다. 이전엔 클립 사이에서만, 그것도 옵션이 켜졌을 때만 해제해서 마지막 클립
  이후 카드를 계속 물고 있었습니다 (실측 15.5GB → 1.8GB)
- **갤러리에 프롬프트 저장**: 클립마다 렌더에 쓰인 프롬프트가 함께 저장되고, 카드에서 `↩ Reuse`(에디터로 복원)
  `⧉ Copy` 가능. 이전엔 첫 클립 파일명으로 노드 상태를 통째로 덤프해서 갤러리가 읽지 못했습니다
- 갤러리 영상이 **꺼진 뒤에도 계속 재생되던 문제** 수정 (DOM에서 분리된 `<video>`는 계속 재생됩니다)
- 생성된 영상 **자동 재생 제거** — 사용자가 재생 버튼을 누릅니다
- 스티치 On/Off를 왼쪽 패널에서 선택

### MiniMax H3 — LoRA 패널 (이미지 노드들과 동등하게)

- LoRA **검색**, **ON/OFF 토글**, **트리거 워드** 입력(파일 선택 시 safetensors 헤더에서 자동 입력),
  **목록 갱신**(⟳) 추가 — 전부 빠져 있었습니다
- 끈 LoRA는 가중치와 트리거 워드가 **둘 다** 실행에서 빠집니다

### MiniMax H3 — 프롬프트당 클립 반복(×N) 제거

같은 텍스트로 N개 클립을 큐에 넣을 뿐이라 같은 장면을 시드만 바꿔 반복 연기하게 만들었고, 긴 설명을 클립에
나눠 담지도 못했습니다. **프롬프트 1개 = 클립 1개**로 단순화했습니다. 길이를 늘리려면 프롬프트를 추가하거나
브리프를 샷으로 분리하면 됩니다.

### 전체 — 모델 경로 툴팁

긴 폴더 경로가 필드에서 잘려 어떤 파일인지 구분이 안 되던 문제. 마우스를 올리면 **전체 경로**가 뜹니다
(닫힌 상태와 펼친 목록의 각 항목 모두). 공유 `loraSelect`와 MiniMax Settings에 적용.

### 의존성

- `install_requirements.bat` / `.sh` 에 **ComfyUI-VideoHelperSuite**(Reference 모드 레퍼런스 비디오)와
  **ComfyUI-Spectrum-MiniMax-H3**(Spectrum 가속) 추가 — 코드가 쓰고 있었는데 설치 목록에 빠져 있었습니다
- `requirements.txt` 에 `imageio-ffmpeg` 추가 — 클립 합본에 ffmpeg가 필요하며, PATH에 없을 때를 대비합니다

---

## v1.9.4 (2026-08-13)

### 기본값 변경 · Reference 모드 정정

- **가속 기본값을 SolAttn**으로 변경 (3개 모드 모두). Turbo는 fl2v 전용이라 Reference에서 선택 불가이므로,
  어느 모드에서도 안전한 값을 기본으로 둡니다
- **샘플러 기본값을 `res_multistep`** 으로 변경
- 모드를 바꿔서 현재 가속이 그 모드에 없으면 **SolAttn으로 대체**(이전엔 None)
- 저장된 상태가 그 모드에 없는 가속을 갖고 있으면 **렌더 시점에 정규화** — 예전에는 Reference로 열었을 때
  드롭다운은 다른 값을 보여주는데 내부 상태는 turbo로 남아 있었습니다

> **정정**: v1.9.3에서 "Reference 모드가 현재 빌드에서 동작하지 않는다"고 적은 것은 **제 테스트 오류**였습니다.
> Reference에 fl2v turbo LoRA를 걸고 4스텝으로 돌린 것이 원인이었습니다. 실사용 설정
> (SolAttn / Spectrum / 없음 + 기본 20스텝)에서는 정상 동작하며, 관련 경고 배너와 문구는 제거했습니다.

---

## v1.9.3 (2026-08-13)

### MiniMax H3 — 실사용 검증에서 발견된 버그 수정

0.2MP로 전 구간을 실제 생성해 검증하며 실제 크래시 2건을 잡았습니다.

**Turbo LoRA는 베이스 모델 전용 — Reference에서 크래시**
- `fl2v` turbo LoRA를 **Ref2VA** 모델에 적용하면 turbo 팩 내부에서 예외가 납니다(adaln 세그먼트 3 vs 2)
- 존재하는 turbo LoRA가 전부 `fl2v`용이므로 **Reference 모드에서는 Turbo 옵션 자체를 노출하지 않습니다**
  (가속 드롭다운에 SolAttn / Spectrum / None만 표시). Turbo가 선택된 상태로 Reference로 바꾸면 자동으로 None
- Turbo LoRA 설정은 슬롯 하나(Text only / First-Last)로 정리

**무음 비디오 + 사운드트랙 요청 = 크래시**
- 오디오 트랙이 없는 영상에서 `VHS_LoadVideo`의 AUDIO를 요구하면 프롬프트 전체가 실패
- `media_info` 백엔드 라우트 추가 (길이 · 오디오 유무 · fps) → UI가 **무음 파일이면 사운드트랙 체크박스를 자동 해제·비활성화**하고, in/out을 **실제 길이로 클램프**

**오류 메시지 개선**
- 알려진 실패(코어 레퍼런스 경로, turbo LoRA 불일치, 무음 비디오)를 원시 텐서 오류 대신 **원인과 해결책 문장**으로 표시

> **Reference 모드 관련 정정**: 앞선 커밋에서 "Reference 모드가 동작하지 않는다"고 적었으나 이는
> **잘못된 판단**이었습니다. 초기 테스트에서 Reference에 fl2v turbo LoRA를 걸고 4스텝으로 돌린 것이
> 원인이었고, 실사용에서는 SolAttn / Spectrum / 없음 + 기본 20스텝으로 정상 동작합니다.
> 해당 경고 문구와 UI 배너는 제거했습니다.

### 라이브 검증
- **릴레이 전 구간**: 1프롬프트 ×2 → 2클립(각 5.17s) → 합본 10.37s, h264+AAC
- **마지막 프레임 체이닝**: 클립1 끝 프레임 vs 클립2 첫 프레임 픽셀 차 **4.22** (무관한 프레임끼리는 17.17) — 실제로 이어짐
- **Spectrum 가속** 생성 성공, **갤러리** 9개 영상 목록·합본 ★ 표시 확인
- **Ollama 인핸스** 텍스트/비전 모드 실제 호출 성공, 검토 팝업이 헤더/샷/사운드로 정확히 분리

---

## v1.9.2 (2026-08-13)

### MiniMax H3 — 길이 모델 재설계 · 갤러리 · 프롬프트 워크플로우

**"총 길이"는 입력이 아니라 결과입니다**
- `TOTAL SECONDS` 입력 필드 제거. 클립은 **프롬프트가 결정**합니다 — 프롬프트 1개 = 클립 1개
- 각 프롬프트에 **×N (클립 수)** 를 둬서, 한 설명이 여러 클립에 걸쳐 이어지게 할 수 있습니다.
  프롬프트1 ×2 + 프롬프트2 ×2 = **4클립 = 32초** (요청하신 케이스)
- 총 길이는 클립 길이·프롬프트 구성이 바뀌면 **즉시 갱신되는 큰 숫자 표시**로 바뀜
- 프롬프트 목록에 각 프롬프트가 담당하는 클립 범위(`C1-C2`)를 표시

> 왜 ×N인가: 하나의 프롬프트로 시간만 늘리면 모델은 같은 내용을 한 번 더 만들 뿐입니다.
> ×N은 **마지막 프레임 체이닝으로 이어지는** 클립을 만들어, 같은 설명이 계속 진행되도록 합니다.

**갤러리 + 전체화면 플레이어**
- 상단 📂 버튼이 400 에러를 내던 문제 수정 → **🖼 갤러리**로 교체
- 출력 폴더의 클립·합본 영상을 카드로 표시(호버 시 미리보기 재생, 합본은 ★ 표시)
- **더블클릭 → 전체화면 재생**: `space` 재생/일시정지 · `← →` ±5초(Shift ±1초) ·
  `[` `]` 이전/다음 영상 · `f` 브라우저 전체화면 · `Esc` 닫기
- 폴더 열기는 전용 백엔드 라우트로 처리

**프롬프트 워크플로우**
- **🧩 Common** 버튼 추가 (Prompt Edit 왼쪽) — 공통 헤더 / 사운드·음악 꼬리를 넓은 화면에서 편집.
  Prompt Edit와 같은 상태를 공유해 서로 자동 반영
- **LLM 결과를 바로 넣지 않고 검토 팝업**으로 보여줍니다 — 공통 헤더 / 클립별 샷 / 사운드 꼬리로
  **미리 분리된 상태**로 확인하고 `✓ Apply` / `↻ Enhance again` / `✕ Discard` 선택
- 메인 노드 프롬프트 영역 높이 2배

**기타**
- 노드 색상을 팩 공통 보라색(`#7612DA`)으로 통일 (민트색 오용 수정)

---

## v1.9.1 (2026-08-13)

### MiniMax H3 ONE STUDIO — UI 개선

- **라이브 프리뷰 크기 수정** — 프레임이 원본 latent 크기 그대로 작게 표시되던 문제. `width/height:100%` + `object-fit:contain`으로 바꿔 **롱엣지 기준으로 프리뷰 박스를 채우도록** 수정
- **📝 Prompt Edit 팝업 추가** (Split into clips 왼쪽 버튼) — 클립 목록 + 전체 높이 편집기.
  **Ollama 프롬프트 인핸스** 내장: TJ_NODE의 "Minimax H3 (Video)" 시스템 프롬프트를 자동 로드하고,
  **Text → Brief** / **Image → Brief**(비전 모델) 두 모드 지원. 결과를 현재 클립에만 넣거나 전체 클립으로 자동 분할 가능.
  실행 중인 클립 수·길이를 프롬프트에 함께 넘겨 브리프가 실제 렌더 구성에 맞게 나옴
- **Spectrum Apply MiniMax H3** 가속 옵션 추가 (Turbo LoRA / SolAttn / **Spectrum** / None)
- **가속 설정을 사이드 패널로 이동** — 가속 방식을 고르면 해당 파라미터가 드롭다운 바로 아래 표시되어,
  방식을 바꿀 때마다 설정 창을 오갈 필요가 없음
- **샘플링 스텝 / 터보 스텝도 사이드 패널로 이동** (현재 사용 중인 쪽을 ● 로 표시)
- **프롬프트 구조 분리 — 공통부 / 클립별 샷** (큐 제출 시점에 조립)
  - 브리프의 **상단 스타일 서문**과 **하단 `Ambient sound:` / `Music:`** 은 모든 클립에 공통이라
    별도 필드로 분리해 보관하고, 생성할 때 `헤더 + 해당 클립 샷 + 꼬리 + 접미사`로 조립합니다.
    이전에는 샷 단위로 자르면서 공통부가 유실됐습니다
  - **분리 지점을 사용자가 선택** — `✂ Split into clips…` 가 대화상자를 열어 파싱된 샷을 나열하고,
    샷 사이의 `✂ 클립 경계 / · · · join · · ·` 토글로 원하는 곳에서만 자릅니다.
    (8초에 샷 1~3개가 들어가므로 "무조건 1샷=1클립"은 대부분 틀립니다.
    6샷을 2클립으로 → 3/4 지점만 자르면 됨). `↔ Even` / `1 shot / clip` / `All in one` 프리셋 제공
  - **↶ Undo 추가** (최대 20단계) — 분리·인핸스처럼 전체 프롬프트를 덮어쓰는 동작을 되돌릴 수 있습니다
  - Ollama 인핸스(전체 클립 대상)도 같은 방식으로 공통부를 보존하고 계획된 클립 수에 맞춰 묶습니다
  - `👁 Preview sent text` 로 해당 클립이 실제로 보낼 전체 텍스트 길이를 확인 가능
- **레퍼런스 비디오 3개 · 오디오 3개 추가** (REF2VA는 이미지 9 + 비디오 3 + 오디오 3을 받습니다)
  - 비디오는 `VHS_LoadVideo`로 **24fps 고정 + 인/아웃 클리핑**(`skip_first_frames`/`frame_load_cap`)을 한 번에 처리하고,
    같은 클립의 **사운드트랙도 함께** 넘길지 체크박스로 선택 (`ref_video_audio_N`은 같은 번호의 비디오와 짝)
  - 오디오는 `LoadAudio` → `TrimAudioDuration(start_index/duration)`으로 구간 지정
  - 사이드 패널이 길어지지 않도록 **레퍼런스 타입 체크박스 드롭다운** 추가 — Images/Videos/Audios 중 체크한 것만 표시
  - 파일 목록은 로더 노드의 COMBO 옵션에서 직접 읽어와 검증과 항상 일치하며, 업로드 버튼도 제공
  - `VHS_LoadVideo` 미설치 시 비디오 레퍼런스만 건너뛰고, `TrimAudioDuration` 미설치 시 오디오를 통째로 사용

### 안정성
- 노드 가용성 판별을 **프론트엔드 LiteGraph 레지스트리 우선**으로 변경 — 팩 업데이트 후 ComfyUI를 아직
  재시작하지 않았어도 새 노드(Spectrum 등)를 올바르게 인식
- Ollama 비전 요청 시 이미지를 **백엔드에서 RGB JPEG로 정규화**(롱엣지 1280 제한) — 일부 PNG에서
  Ollama가 `Failed to load image` 로 거부하던 문제 해결
- 새 백엔드 라우트가 아직 로드되지 않았으면(재시작 전) UI가 "restart ComfyUI" 로 정확히 안내

> ⚠️ Ollama 인핸스 기능은 **ComfyUI 재시작 후** 사용 가능합니다(백엔드 라우트 신규 추가). 나머지 UI 변경은 브라우저 새로고침이면 적용됩니다.

---

## v1.9.0 (2026-08-13)

### 🧪 MiniMax H3 ONE STUDIO (TJ) — 신규 노드 (영상 + 오디오)

> ⚠️ **실험적 기능입니다.** 외부 커스텀 노드·모델에 의존하고, 긴 영상은 클립을 이어 붙이는 방식이라 이음새가 완벽하지 않을 수 있습니다.

기존 5개 ONE STUDIO 노드가 "이미지 1장"이라면, 이 노드는 **영상 + 릴레이 루프 + 합본**이 축입니다.
설계 근거는 `docs/specs/SPEC_MINIMAX_H3_RELAY.md`(TJ_NODE 세션에서 인계)이며, 실제 워크플로우 37노드 서브그래프를 분석해 재구성했습니다.

**클립 릴레이**
- MiniMax H3의 프레임 격자(`17k+5`)와 VRAM 한계 때문에 한 번에 만들 수 있는 길이가 제한적 → 긴 프롬프트를 **클립 단위로 순차 생성**, 개별 저장 후 **ffmpeg로 자동 합본**
- 클립마다 큐를 새로 제출하므로 **ComfyUI의 프롬프트 간 모델 언로드가 그대로 VRAM 정리**가 됨 (별도 메모리 관리 코드 불필요)
- 클립 수 · 실제 총 길이 · 예상 소요시간을 설정 즉시 표시하고, **실측 시간으로 예상치 자동 보정**
- 클립 경계에서 중단(Stop) 가능, 클립 간 VRAM 해제 옵션, 합본 시 요청 길이로 트림 옵션

**라이브 프리뷰**
- 샘플링 중 `ModelPreviewOverrideKJ`가 디코딩한 프레임을 노드에 **실시간 표시** (스피너가 아니라 실제 영상이 만들어지는 과정을 봄)
- 프리뷰 노드 키를 노드 인스턴스별로 발급해 캔버스에 노드가 여러 개여도 프레임이 섞이지 않음
  (ComfyUI가 `parent:child` 노드 id를 확장 경로로 해석하므로 키에 콜론을 쓰지 않음)

**생성 모드 3종**
- **Text only**(T2VA) / **First·Last Frame**(FL2VA) / **Reference**(REF2VA, 이미지 최대 9장)
- Reference 모드는 전용 UNET을 별도 지정 (참조 워크플로우가 의도적으로 분리해 둔 구조를 유지)
- 연속성: Last Frame Chain / Reference / None

**그래프 구성**
- 원본 서브그래프의 헬퍼 노드(`ResolutionSelector`·`ComfyMathExpression`·`TJ_MultiSwitch`×5)를 제거하고 값을 JS에서 계산 → **37노드 → 18~28노드**, 분기가 런타임 스위치가 아니라 명시적 코드
- 선택 커스텀 노드는 `/minimax_h3_one/node_availability`로 조회해 **없으면 해당 기능만 비활성**(파이썬 최상위 import 없음 → 팩 전체 로드 실패 위험 0)

**기타**
- 프롬프트 자동 분할(`[Shot N]` 타임코드 · `---` · 빈 줄), 클립별 프롬프트 리스트
- PromptDB 파이프(`TJ_PROMPT_PIPE`) 수신 지원
- 설치 스크립트에 선택 팩 4종 추가 + 모델 다운로드 위치 안내, README에 노드 상세 문서 추가

**검증**: 6종 그래프 변형 스키마 검증 · 실제 단일 클립 생성(5.17s / 448×800 / h264+AAC) · 프리뷰 이벤트 수신 · 3클립 합본(15.53s)과 트림(7.02s)까지 라이브 확인

---

## v1.8.0 (2026-07-28)

### PromptDB 파이프 수신 — ONE STUDIO 전체 노드 (TJ_NODE 연동)

`ComfyUI-TJ_NODE`의 **`PromptDBLoader(TJ)`** 에서 고른 기록 한 줄(프롬프트 + 생성 설정)을
**`TJ_PROMPT_PIPE` 소켓 하나**로 받아, 생성 시 적용합니다. (스펙: `docs/specs/SPEC_PROMPTDB_PIPE.md`, TJ_NODE v2.10.1+)

- 5개 노드(Krea2 · Klein · Z-Image · Qwen2511 · SDXL)에 **`pipe` 입력** 추가 (`optional`, 타입 문자열만 — TJ_NODE 하드 의존성 없음, 미설치/미연결이면 기존과 동일 동작)
- **노드 UI는 변경하지 않음.** 실행(▶ Generate) 시점에만 파이프에 **존재하는 필드**를 임시 오버라이드하고, 그래프 빌드 후 즉시 원복. 파이프에 없는 값은 노드 설정 사용.
- 적용 필드: `positive_prompt`(현재 모드 프롬프트 교체) · `negative_prompt` · `seed` · `steps` · `cfg` · `sampler_name` · `scheduler`. `extra_settings`/`note`는 표시만.
- **모델(`model_name`)은 파이프에서 적용하지 않음** — ONE STUDIO 노드마다 필요한 모델 계열·텍스트 인코더가 다르고(Krea2 ≠ Z-Image ≠ SDXL …) 파일만으로 계열을 신뢰성 있게 판별할 방법이 없어, **각 노드는 항상 자기 설정 모델을 사용**합니다.
- **가드**: `sampler`/`scheduler`는 표준 ComfyUI 목록에 있을 때만 적용(없으면 노드값 유지), `seed=0` 유효값, `cfg` float 캐스팅.
- 각 노드 기본 사이즈를 **가로 +30 / 세로 +40** 확대 (pipe 입력으로 DOM이 노드 경계를 넘지 않도록).
- 공용 모듈 `web/shared/promptdb_pipe.js` (`readPipeRow` · `computePipeOverrides` · `applyOverridesTemp`)로 전 노드 공유.

> 적용 방식은 프론트에서 pipe 링크를 역추적해 TJ_NODE의 `/tj_node/promptdb/list_rows` API로 선택 행을 읽는 방식(스펙 방식 A). 반영하려면 ComfyUI 재시작(pipe 소켓 등록) + 브라우저 새로고침 필요.

---

## v1.7.0 (2026-07-19)

### 🧪 Krea 2 ONE STUDIO — 실험적 기능 추가 (Experimental features)

> ⚠️ **아래 기능은 실험적이며 오류가 발생할 수 있습니다. 외부 커스텀 노드 + 별도 LoRA가 필요합니다.**  
> **These features are experimental and may produce errors. They require external custom nodes + separate LoRAs.**

**IDENTITY 탭 추가 (instruction-based identity edit)**
- `comfyui-krea2edit`(`Krea2EditModelPatch` · `Krea2EditGroundedEncode`) + `krea2_identity_edit_v1_2` LoRA 사용
- 소스 이미지 + 선택적 2번째 레퍼런스(인물→장면), `ref_boost`(정체성 강도) · `grounding_px` · `fit_mode` 조절
- IDENTITY LoRA는 ⚙ Settings에서 **한 번만 등록**

**ControlNet — Depth / Canny 추가**
- **Depth**: `comfyui-krea2-controlnet`(Krea2 Control LoRA) + `DepthAnythingV2Preprocessor`. 구도·프레이밍·스케일 위주(세밀한 포즈는 느슨)
- **Canny**: `ComfyUI-NK2E`(in-context) + `CannyEdgePreprocessor`. 윤곽선 정밀 — 포즈·얼굴 방향·실루엣 재현
- 사이드 메뉴에서 **Depth/Canny 선택**, 업로드 사진을 자동 전처리, **생성 전 depth/canny 맵 미리보기** 버튼
- 컨트롤 이미지 비율에 맞춰 **롱엣지 기준 출력 크기 자동 정렬**(center-crop 왜곡 방지)
- ⚙ Settings에는 **LoRA 파일만 등록**, strength·임계값·depth 모델·해상도·channel/normalize/invert 등 **모든 조절값은 사이드 메뉴에서** 직접 제어
- depth 전처리 모델은 첫 사용 시 `depth_anything_v2_vitl.pth` 자동 다운로드 (vitg/Giant는 저장소 비공개로 미지원)

> ⚠️ depth·canny는 **LoRA 기반**이라 픽셀 단위로 정확하지 않습니다. 정확한 포즈엔 Canny, 대략적 구도엔 Depth를 권장합니다.

### 설치 / Install
- `install_requirements` 스크립트에 `comfyui-krea2edit`, `ComfyUI-NK2E` 추가 및 LoRA 다운로드 안내 출력
- README에 실험적 기능·필수 노드·모델 다운로드 위치 문서화

---

## v1.6.0 (2026-07-14)

### Bug Fixes & Improvements

**Drag-and-drop image upload — 전체 노드 적용**
- Klein, Z-Image의 `createImageUpload` 컴포넌트에 드래그앤드롭 지원 추가
- I2I, Inpaint, Upscale, Edit, Faceswap, ControlNet, Face Redraw, Outpaint, RE-BG 등 모든 이미지 업로드 영역에 동시 적용
- 드롭 시 보더 하이라이트(브랜드 컬러) 시각 피드백 포함
- (QE2511, Krea2 I2I는 기존에 지원 중이었음)

**I2I 출력 사이즈 입력 + 비율 잠금 (전체 노드)**
- I2I 소스 이미지 아래 W / H 출력 사이즈 입력 필드 추가 (8px 스냅)
- 이미지 업로드/드롭 시 원본 해상도가 W / H에 자동 입력
- 🔒 Lock ratio 체크박스 (기본 ON): 한쪽 값 변경 시 비율 유지하며 다른 쪽 자동 조정
- 사용자가 사이즈 지정 시 그래프에 `ImageScale (lanczos)` 노드를 삽입해 리사이즈 처리
- Klein / Z-Image / QE2511 / Krea2 모두 적용

**I2I 해상도 경고**
- I2I 소스 이미지 업로드 후 모델 권장 최대 해상도 초과 시 경고 표시
  - Klein (Flux.2 Klein): ~2MP 초과 시 경고
  - Z-Image Turbo: ~1MP 초과 시 경고
  - QE2511 (Qwen2.5): ~1.6MP 초과 시 경고
  - Krea2: ~4MP 초과 시 경고
- 프리셋 방식 아님 — 경고만 표시, 생성 차단 없음

**Inpaint → I2I 프롬프트 캐리오버 수정**
- Inpaint 모드에서 작성한 프롬프트가 I2I / 다른 모드로 전환 시 그대로 사용되는 버그 수정
- `getModePrompt`가 처음 방문하는 모드의 키를 `""` 로 초기화하도록 수정
- 모든 노드(Klein, Z-Image, QE2511, Krea2) 적용

**Krea2 ControlNet — T2I 추가 + 전용 LoRA를 Settings에서 사전 설정**
- 기존 I2I에만 있던 ControlNet을 T2I에도 추가 (동일 파이프라인)
- ControlNet 전용 Control LoRA + 처리 파라미터(strength / channel_mode / normalize / invert)를 ⚙ Settings에서 미리 설정·저장 → T2I·I2I가 공유
  - LoRA 종류에 따라 파라미터가 정해지므로 전역 설정이 편리 (Depth: Grayscale+MinMax / Canny·Pose: RGB+None)
  - `config_krea2.json`에 영속 저장되어 재시작 후에도 유지
- T2I/I2I 패널에는 ON/OFF 토글 + 컨트롤 이미지 업로드만 표시 (LoRA는 Settings 값 사용)
- T2I는 `EmptyLatentImage` 크기에 맞춰 컨트롤 이미지를 인코딩

**Krea2 ControlNet 감사의 말 추가**
- README.md · PROMO.md Acknowledgements 섹션에 아래 크레딧 추가:
  - Krea-2-controlnet (Tanmaypatil123) — 파이프라인 문서화
  - Patil/Krea-2-depth-controlnet — 공개 Depth Control LoRA 가중치
  - facok/comfyui-krea2-controlnet — ComfyUI 구현

---

## v1.5 (2026-06-29) 🧪

### New Features

**SDXL ONE STUDIO — 신규 노드 추가 (테스트 버전)**

SDXL 전용 올인원 노드가 패키지에 추가되었습니다. 현재 테스트 단계이며 핵심 기능은 동작합니다.

**모델 로딩 방식 선택 (CKPT / Separate)**
- Settings에서 CKPT(단일 Checkpoint 파일) 또는 Separate(UNET + CLIP-L + CLIP-G + VAE) 방식 선택 가능
- Separate 방식은 GGUF · FP8 경량 UNET 파일 지원
- 상단 뱃지가 현재 방식(CKPT / UNET)을 표시하며 전환 즉시 업데이트

**Refiner 항상 표시**
- Settings → Separate(UNET) 선택 시에도 Refiner Checkpoint 선택 항목이 사라지지 않음
- CKPT ↔ Separate 전환과 무관하게 항상 Refiner를 설정 가능
- Refiner는 `CheckpointLoaderSimple`로 독립 로딩

**Inpaint — 풀스크린 마스크 에디터**
- Z-Image와 동일한 팝업 풀스크린 마스크 에디터 내장
  - 줌 1x–32x (마우스 휠), 팬 (중클릭·우클릭 드래그)
  - 브러시 / 지우개 / 전체 지우기, 크기 슬라이더
  - Fit / 줌인 / 줌아웃 버튼
- `VAEEncodeForInpaint` 방식으로 마스크 영역 latent를 완전히 0으로 처리 → denoise=1에서도 원본 픽셀 블리드 없음
  - 기존 `VAEEncode + SetLatentNoiseMask` 방식 대비 개선

**Outpaint — 패딩 원본 비교**
- 비교 슬라이더(⇌ Compare)의 "A" 면에 회색 패딩이 포함된 원본 미리보기를 렌더링
- 캔버스 확장 방향과 크기를 시각적으로 확인 가능
- 패딩값 변경 시 미리보기 자동 업데이트

**프롬프트 템플릿 버튼 (📋)**
- 프롬프트 입력 헤더 우측에 `📋` 버튼 추가
- Klein의 템플릿 오버레이(`ui_prompt_templates.js`)를 공유 사용

**Send to Inpaint / Outpaint (Klein · QE2511)**
- 갤러리(🖼 Gallery)와 결과 스트립의 Send to에 `→ Inpaint` · `→ Outpaint` 항목 각각 추가
- 클릭 시 Paint 모드로 전환 후 Inpaint / Outpaint 서브모드로 자동 스위칭 + 이미지 자동 로드
- `switchSubMode()` 함수를 Klein / QE2511의 inpaint 핸들에 노출하여 외부에서 서브모드 전환 가능

### Bug Fixes

**[SDXL Inpaint] VAEEncode → VAEEncodeForInpaint 교체**
- 기존 `VAEEncode + GrowMask + SetLatentNoiseMask` 그래프에서 `VAEEncodeForInpaint`로 전환
- denoise=1일 때 마스크 영역에 원본 이미지가 refine되어 나오는 현상(블리드) 수정
- 영향 파일: `web/sdxl/graph_builder_sdxl.js`

**[SDXL] setTool 변수 섀도잉 버그**
- `createDrawingEngine` 반환 객체에서 `setTool: tool => { tool = tool; }` — 파라미터명이 외부 변수를 섀도잉하여 setter가 no-op으로 동작하는 버그
- `setTool: v => { tool = v; }` 로 수정
- 영향 파일: `web/sdxl/ui_inpaint_sdxl.js`

**[QE2511 Gallery] onSendTo 시그니처 불일치**
- 기존: `onSendTo(mode, field, filename)` 3인자
- 수정: `onSendTo(mode, field, subMode, filename)` 4인자로 변경 — Outpaint 서브모드 정보 전달 가능
- 영향 파일: `web/qwen2511/ui_gallery_qe2511.js` · `web/one_node_qwen2511.js`

---

## v1.5.0 (2026-07-14)

### New Features

**Krea2 I2I — ControlNet 지원 추가**

[comfyui-krea2-controlnet](https://github.com/facok/comfyui-krea2-controlnet) 패키지를 통해 Krea2 노드의 I2I 모드에 ControlNet 기능을 내장.

**ControlNet 패널 (I2I 탭 하단):**
- **ON/OFF 토글** — 비활성 시 기존 I2I 그래프와 완전히 동일하게 동작
- **Control LoRA 선택** — `models/loras/`의 Krea2 Control LoRA 파일 선택 (검색 필터 포함)
- **Strength** — Control LoRA 강도 (0~2)
- **Channel Mode** — RGB / Grayscale (Depth LoRA는 Grayscale 권장)
- **Normalize** — None / Per-image MinMax (Depth LoRA는 Per-image MinMax 권장)
- **Invert** — 컨트롤 이미지 반전
- **Control Image** 업로드 — 소스 이미지와 별개의 컨트롤 이미지 (Depth맵, Canny맵 등)

**그래프 연결 순서 (비하인드):**
```
VAEEncode(소스이미지) → Krea2ControlImageEncode(컨트롤이미지, latent) → control_latent
Model → Krea2ControlLoRALoader → Krea2ControlApply(control_latent) → KSampler
```

**설치 스크립트 업데이트:**
- `install_requirements.bat` / `install_requirements.sh`에 `comfyui-krea2-controlnet` 추가 (9번째 항목)

**공개 Depth Control LoRA:**
- [Patil/Krea-2-depth-controlnet](https://huggingface.co/Patil/Krea-2-depth-controlnet) — `models/loras/`에 배치

---

## v1.4.1 (2026-06-28)

### Bug Fixes

**[Critical] LoRA 트리거 워드가 자꾸 지워지는 버그 수정 — 전체 4개 노드**

- **`loraSelect` 검색 필터 입력 시 currentValue 오염 버그** (Klein · Z-Image `ui_common.js`)
  - 기존: `filterIn` "input" 이벤트에서 `const cur = s.value`로 표시값을 저장 → `availableLoras`가 아직 빈 배열일 때 `s.value`는 "none"으로 표시됨 → 검색 타이핑 후 `"none"` 기준으로 select 복원 → 실제 선택한 LoRA가 "none"으로 시각적으로 재표시됨
  - 수정: `s.value`(표시값) 대신 `currentValue` 변수(JS에서 관리하는 실제 선택값)를 기준으로 필터링 후 복원 — JS로 `s.value`를 변경해도 `change` 이벤트가 발생하지 않으므로 `currentValue`는 항상 사용자가 실제 선택한 값으로 유지됨

- **LoRA 변경 시 트리거 워드 처리 개선** (Klein · Z-Image · Krea2 · QE2511 전체)
  - 기존: `!lora.triggerWord` 조건만 체크 → 이미 트리거 워드가 있으면 다른 LoRA로 교체해도 fetch 안 함 → 교체 후 이전 LoRA의 트리거 워드가 그대로 남아 잘못된 값 유지
  - 수정: `v !== prev` (다른 LoRA로 교체)이면 트리거 워드를 초기화 후 새로 fetch; 같은 LoRA를 다시 선택하면 기존 트리거 워드 유지; "none" 선택 시 트리거 워드 초기화

- **strength `||1` 연산자 버그** (전체 6개 파일)
  - 기존: `parseFloat(strIn.value) || 1` — strength를 `0`으로 설정하면 `0 || 1 = 1`로 리셋되는 버그
  - 수정: `isNaN(v) ? 1 : v` — 입력이 유효하지 않을 때만 1로 대체, `0` 값은 정상 저장
  - 영향 파일: `web/klein/ui_lora_section.js` · `web/zimage/ui_lora_section.js` · `web/krea2/ui_t2i_krea2.js` (×2) · `web/qwen2511/ui_common_qe.js` · `web/qwen2511/ui_app_settings_qe.js` (×2) · `web/qwen2511/ui_faceswap_qe.js`

---

## v1.4 (2026-06-28)

### New Features

**Prompt Studio (LLM) 통합 — 프롬프트 확대창에 AI 강화 기능 추가**

TJ_NODE의 Prompt Studio를 4개 노드(Klein · QE2511 · Z-Image · Krea2) 프롬프트 확대창(`🔍`)에 직접 내장.
TJ_NODE가 설치된 경우에만 활성화되며, 미설치 시 기존 편집 기능은 그대로 동작.

**새 탭 구조:**
- `✏️ Edit` — 기존 전체화면 텍스트 편집 (변경 없음)
- `✨ Enhance` — 현재 프롬프트를 GGUF LLM으로 강화 → 결과 팝업에서 [교체하기] / [닫기] 선택
- `🖼 Image→Prompt` — 이미지 업로드 또는 URL 다운로드 → 비전 LLM으로 프롬프트 생성 → 현재 모드 프롬프트로 전송

**설정 자동 기억 (localStorage):**
- 마지막 선택한 GGUF 모델, mmproj 파일, Vision Task, Model Format, Aesthetic, GPU Layers, n_ctx, Max Tokens, Temperature, Seed를 브라우저에 저장
- 4개 노드가 동일한 설정을 공유 — 한 번 설정하면 모든 노드에서 재사용

**Enhance 탭 추가 필드:**
- `Model Format` 선택 (TJ_NODE model_formats 목록에서 자동 로드)
- `Aesthetic` 선택 (TJ_NODE aesthetics 목록에서 자동 로드)
- `Extra Instructions` 텍스트 입력

**Image→Prompt 탭 추가 필드:**
- `Model Format` / `Aesthetic` 선택 (Enhance 탭과 공유·동기화)
- `Custom Instruction` 텍스트 입력
- **URL 다운로드**: 이미지 URL 입력 + ⬇ 다운로드 버튼 → `ComfyUI/input/download/` 저장 후 자동 미리보기
- 이미지 전송 전 **1MP 이하 자동 리사이즈** (JPEG 100% 품질) — Context Overflow 방지

**AI 처리 중 로딩 오버레이:**
- Enhance / Image→Prompt 분석 중 오른쪽 결과 영역에 반투명(50%) 오버레이 + 초록 링 스피너 표시
- 분석 완료 또는 오류 시 자동 해제

**한/영 i18n 완전 지원:**
- LLM 패널 UI 전체 텍스트(탭명, 버튼, 레이블, 오류 메시지, 설치 배너 등)를 `i18n.js`로 처리
- `web/shared/i18n.js`에 `llm_*` 키군 KO/EN 추가

**TJ_NODE 미설치 시 설치 배너:**
- 미설치 상태에서 Enhance / Image→Prompt 탭 진입 시 설치 안내 UI 표시
- GitHub 링크(`designloves2/ComfyUI-TJ_NODE`) 클릭 가능
- `⬇ 지금 설치하기` 버튼 → 서버에서 `git clone` + `pip install -r requirements.txt` 자동 실행
- 설치 완료 후 ComfyUI 재시작 안내

**TJ_NODE 폴더명 자동 탐색:**
- `ComfyUI-TJ_NODE` (공식) → `ComfyUI-TJ_NODE2` (개발용) → `TJ_NODE` 순서로 자동 탐색
- 폴더명과 무관하게 동작

**신규 파일:**
- `web/shared/llm_panel.js` — 4개 노드 공용 LLM 패널 컴포넌트
- `nodes.py` 엔드포인트 5개 추가:
  - `GET /tj_studio_one/llm/models` — 설치된 GGUF/mmproj 모델 목록 + model_formats/aesthetics 반환
  - `POST /tj_studio_one/llm/enhance` — 프롬프트 텍스트 강화 (model_format · aesthetic · extra_instructions 포함)
  - `POST /tj_studio_one/llm/image_to_prompt` — 이미지 → 프롬프트 변환 (model_format · aesthetic · custom_instruction 포함)
  - `POST /tj_studio_one/llm/download_image` — URL 이미지 다운로드 → `input/download/` 저장 + base64 반환
  - `POST /tj_studio_one/llm/install_tj_node` — TJ_NODE 자동 설치 (git clone + pip)

---

## v1.3 (2026-06-28)

### Bug Fixes

**[Critical] Send to — Preview 모드에서 동작 불가**
- `nodes.py` `_make_copy_to_input_handler` 및 `qe_copy_to_input`: `type="temp"` (PreviewImage 출력) 처리 누락으로 파일을 찾지 못하는 버그 수정
- `outputMode = "preview"` 설정 시 생성된 이미지에 Send to 버튼이 동작하지 않던 문제 해결
- 영향 노드: Klein · QE2511 · Z-Image · Krea2 전체

**[Critical] Krea2 커스텀 사이즈 / Steps / CFG 입력 시 TypeError 충돌**
- `web/krea2/ui_t2i_krea2.js`: `numberField(value, min, max, step, callback)` 잘못된 인자 순서로 호출 → `callback` 위치에 숫자가 전달되어 "is not a function" 오류 발생
- 올바른 signature `numberField(value, callback, step)`으로 수정
- W · H · Steps · CFG 입력 모두 수정, 범위 검증(clamp) 추가

**Z-Image Upscale → Send to 목적지 누락**
- `web/zimage/one_node_z_image_turbo.js`: Upscale 결과의 Send to에 RE-BG · ControlNet · Face Redraw 버튼 누락
- 3개 목적지 추가 (다른 모드들과 동일하게 맞춤)

**Klein Paint → Send to 시 Outpaint 이미지 미설정**
- `web/klein/one_node_flux_2_klein.js`: Send to Paint 클릭 시 `inpaintImage`만 설정되고 `outpaintImage`는 설정되지 않아 Outpaint 서브모드에서 이미지가 없는 상태로 전환되는 버그 수정
- `inpaintImage` 설정 시 `outpaintImage`도 동시 설정

**커스텀 사이즈 입력 — 0 저장 및 8 배수 미준수**
- Klein · QE2511 · Z-Image T2I 커스텀 사이즈 입력: 필드를 지울 경우 `state.width = 0` 저장 → graph_builder가 silently 1024로 대체하는 혼란 동작 수정
- 입력값이 0이면 64로 대체, 8 배수로 자동 반올림 처리

**Textarea 클릭 시 노드 내부 패널 찌그러짐**
- 전체 4개 노드(Klein · QE2511 · Z-Image · Krea2) 동일하게 수정:
  - `root.width`: `"100%"` → `"980px"` 고정 (컨테이너 reflow 차단)
  - `rightPanel.minWidth`: `"0"` → `"640px"` (flex 레이아웃이 preview 패널을 압축 불가)
  - `computeSize`: `[NODE_W, NODE_H]` → `[NODE_W, NODE_H + _extraH]` (Override Slots 활성 시 높이 정확도)

### New Features

**Outpaint 자동 시스템 프롬프트 주입 (Klein · QE2511)**
- Outpaint 서브모드 진입 시 프롬프트 textarea placeholder가 "Scene description only — system prompt is auto-added"로 변경
- 사용자는 장면 설명만 입력, 시스템 프롬프트는 생성 시 자동으로 앞에 붙어 전송:
  ```
  Extend the composition of this image. Replace all black or rgb(R,G,B) areas
  with a logical continuation of the background and foreground. Ensure the
  transition is invisible and the new elements perfectly match the perspective
  and color palette of the original image. Scene description: [사용자 입력]
  ```
- PAD 색상(RGB)은 사용자가 설정한 값에서 자동으로 치환
- Inpaint 프롬프트와 Outpaint 프롬프트 키 분리 (`promptsByMode["inpaint"]` / `promptsByMode["outpaint"]`) — 서브모드 전환 시 각각의 프롬프트 유지

**i18n — 마스크 편집 버튼 영어 번역 누락**
- Klein · Z-Image Inpaint 모드의 "💾 마스크 저장", "⤢ 크게 편집" 버튼 텍스트가 영어 모드에서도 한글로 출력되던 문제 수정
- 저장 중 / 저장 완료 / 저장 실패 / 마스크 미칠 에러 메시지도 함께 i18n 처리
- `web/shared/i18n.js`에 `inpaint_save_btn` · `inpaint_large_edit` · `inpaint_no_mask` KO/EN 키 추가
- 영향 파일: `web/klein/ui_inpaint_klein.js` · `web/zimage/ui_inpaint.js`

### Documentation

**패키지 명칭 통일**
- README.md · PROMO.md · SETUP_GUIDE.md: `ComfyUI-TJ_NODE_ONE` / `TJ NODE ONE` 잔여 표기를 `ComfyUI-TJ_NODE_STUDIO_ONE` / `TJ NODE STUDIO ONE`으로 전부 교체

**감사의 말 추가**
- README.md (한국어) · PROMO.md (영어): 핵심 아이디어 원작자 [yanokusnir-ai](https://github.com/yanokusnir-ai) / [one-node-flux-2-klein](https://github.com/yanokusnir-ai/one-node-flux-2-klein) 크레딧 추가

**깨진 링크 수정**
- README.md: `https://huggingface.co/Comfy-Org/Qwen2.5-VL-7B-Image-Edit` (404) → `https://huggingface.co/Comfy-Org/Qwen-Image-Edit_ComfyUI/tree/main/split_files` 로 교체

---

## v1.2

- **Outpaint color param crash** — `ImagePadKJ` color가 `[R,G,B]` 배열로 전송되어 ComfyUI가 node link로 해석 → "Bad linked input" 오류. `"R, G, B"` 문자열 포맷으로 수정
- **Klein Outpaint 새 이미지 생성 버그** — `GetImageSize`가 스케일 전 패딩 이미지를 읽어 `EmptyFlux2LatentImage`와 `VAEEncode` 크기 불일치 → 참조 컨디셔닝 무시 후 완전히 새 이미지 생성. `ImageScaleToTotalPixels` 출력에서 읽도록 수정
- **Help overlay 링크** — 모든 Help 문서 URL을 클릭 가능한 하이퍼링크로 변경
- **Language selector 위치** — Refresh Models 바로 다음에 일관되게 배치

---

## v1.1

- 패밀리 노드 확장: Z-Image Turbo · Flux.2 Klein · QE2511 · Krea2 4개 노드 체계 확립
- SeedVR2 AI Upscale 전 노드 통합
- LoRA 스택 (최대 3개) · Lightning LoRA · Camera Angle LoRA 지원
- 갤러리 · 비교 슬라이더 · 스크롤 줌 · 프롬프트 템플릿 기능 추가
- 한국어 / 영어 UI 언어 전환 지원

---

## v1.0

- 최초 릴리스
- Flux.2 Klein 9B 기반 All-in-One 단일 노드 (T2I · I2I · Edit · Paint · Faceswap · Upscale)
- [yanokusnir-ai/one-node-flux-2-klein](https://github.com/yanokusnir-ai/one-node-flux-2-klein) 아이디어에서 출발하여 다중 모델·다중 모드로 확장
