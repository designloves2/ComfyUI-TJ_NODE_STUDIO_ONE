> 📖 **사용 설명서 / User Manual — [https://designloves2.github.io/ComfyUI-TJ_NODE_STUDIO_ONE/manual/](https://designloves2.github.io/ComfyUI-TJ_NODE_STUDIO_ONE/manual/)**  
> 노드 전체의 사용법을 한/영 전환·검색으로 설치 전에 먼저 볼 수 있습니다(스크린샷 포함). Browse the full manual for all the nodes with English / Korean switching and search — before you install (screenshots included). 이 저장소의 [`manual/`](manual/) 폴더를 받아 `index.html`을 열어도 됩니다 / or download the [`manual/`](manual/) folder and open `index.html`.

# TJ NODE STUDIO ONE (통합 패키지)
# TJ NODE STUDIO ONE (Integrated Package)

![TJ NODE STUDIO ONE - 6 nodes: Image Studio ONE · MiniMax H3 · LTX 2.5 · MusicMaker · ITDA · Vertex Image](docs/six-nodes.png)

> **ComfyUI 올인원 생성 UI 패키지** — 노드 6종: **Image Studio ONE (TJ)**(이미지 9개 모델: Krea 2 · Moss · Z-Image · Anima · SDXL · Qwen 2.1 · Ideogram 4.6 · Qwen 2511 · Flux 2 Klein), **MiniMax H3 ONE STUDIO**, **LTX 2.5 ONE STUDIO**, **MusicMaker ONE STUDIO**, **ITDA ONE STUDIO**, **Vertex Image ONE STUDIO**를 단일 패키지로 제공합니다.  
> **ComfyUI all-in-one generation UI package** — six nodes: **Image Studio ONE (TJ)** (9 image models: Krea 2 · Moss · Z-Image · Anima · SDXL · Qwen 2.1 · Ideogram 4.6 · Qwen 2511 · Flux 2 Klein), **MiniMax H3 ONE STUDIO**, **LTX 2.5 ONE STUDIO**, **MusicMaker ONE STUDIO**, **ITDA ONE STUDIO** and **Vertex Image ONE STUDIO** in a single package.
>
> 워크플로우 배선 없이 노드 하나에서 T2I · I2I · Inpaint · Outpaint · ControlNet · Edit · Faceswap · ANGLE · Upscale(SeedVR2) 등 다양한 모드를 전환합니다.
> switch between modes in a single node without workflow wiring T2I · I2I · Inpaint · Outpaint · ControlNet · Edit · Faceswap · ANGLE · Upscale(SeedVR2) etc. switch between various modes.

### 📝 업데이트 히스토리 (Update & New)

> ⚡ **MiniMax H3 영상 디코딩이 2.3~2.5배 빨라졌습니다(CrispVAE, 기본값).** `install_requirements`를 다시 실행하고 [모델 파일](https://huggingface.co/indhic-ai/MiniMax-H3-CrispVAE) `minimax_h3_crispvae_int8_convrot.safetensors`(1.6GB)을 `models/vae`에 넣으세요. 없으면 지금처럼 Video VAE로 디코딩합니다. 설정은 **Settings → H3 Model → Video VAE 2**.
>
> ⚡ **MiniMax H3 decodes 2.3–2.5x faster (CrispVAE, on by default).** Run `install_requirements` again and put the [model file](https://huggingface.co/indhic-ai/MiniMax-H3-CrispVAE) `minimax_h3_crispvae_int8_convrot.safetensors` (1.6 GB) in `models/vae`. Without it the Video VAE decodes as before. Setting: **Settings → H3 Model → Video VAE 2**.

> 🛡 **보안을 강화했습니다.** 다른 웹사이트가 내 PC의 ComfyUI를 몰래 부르지 못하게 막고, API 키는 입력한 서버에만 보내며, 파일은 ComfyUI 폴더 안의 것만 읽습니다. 쓰는 방법은 그대로입니다. 다른 주소의 웹페이지에서 쓰려면 ComfyUI user 폴더의 `tj_reflib.json`에 그 주소를 `allowed_origins`로 적어 주세요.
>
> 🛡 **Security hardening.** Other web sites can no longer call ComfyUI on your PC behind your back, an API key goes only to the server it was entered for, and only files in ComfyUI's own folders are read. Nothing changes in how you use it. To use the pack from a page at another address, list it under `allowed_origins` in `tj_reflib.json` in ComfyUI's user folder.
>
> 🆕 **LLM이 얼마나 생각할지 단계로 고릅니다.** Thinking 설정에 선택한 모델이 지원하는 단계(예: low / high / xhigh)가 자동으로 나옵니다(OpenRouter, Connect Custom; 기본은 그대로 꺼짐). 저장한 설정이 새 노드에서 기본값으로 보이거나 덮이던 문제도 고쳤습니다. (v1.102.7, ComfyUI 재시작)
>
> 🆕 **Choose how much the LLM thinks.** The Thinking setting lists the levels of the chosen model, for example low / high / xhigh (OpenRouter, Connect Custom; still off by default). Saved settings are no longer hidden or overwritten by built-in values on a new node. (v1.102.7, restart ComfyUI)
>
> 🛠 **Basalt가 내려가 있는 동안에도 다른 프로그램이 Basalt를 쓸 수 있습니다.** 전에는 서버 전체를 멈춰서 코딩 도구 같은 다른 프로그램이 오류를 받았습니다. 이제 모델만 내리고, 다른 프로그램이 요청하면 바로 다시 올라옵니다. 생성 중에 그러면 VRAM을 잠시 함께 씁니다. (v1.102.7, ComfyUI 재시작)
>
> 🛠 **Other programs can use Basalt while it has left the GPU.** The whole server used to be paused, so a coding tool or any other program got an error. Now only the model is unloaded, and a request from another program loads it again at once. During a generation both then share the VRAM for a while. (v1.102.7, restart ComfyUI)
>
> 🆕 **Basalt가 지금 무엇을 하는지 화면 아래에 나옵니다.** 내리는 중, 내려가 있음, 몇 초 뒤 다시 올림, 올리는 중, 올라옴을 한 줄로 보여 줍니다. ComfyUI 화면에서는 ComfyUI-TJ_NODE v2.43.0 이상이 필요하고, 웹 앱은 AI One Studio v0.67.0, Canvers v2.69.0부터 나옵니다. (v1.102.5, ComfyUI 재시작)
>
> 🆕 **A line at the bottom of the page tells what Basalt is doing.** Unloading, unloaded, loading again in N seconds, loading, loaded. The ComfyUI page needs ComfyUI-TJ_NODE v2.43.0 or newer; the web apps show it from AI One Studio v0.67.0 and Canvers v2.69.0 on. (v1.102.5, restart ComfyUI)
>
> 🛠 **ComfyUI-TJ_NODE의 "Local LLM idle mode"와 함께 쓸 수 있습니다.** 그 기능이 Basalt를 내려 둔 동안 강화나 번역을 하면 503 오류가 나던 것과, 로컬 LLM이 1분 넘게 글을 쓰는 중에 Basalt가 다시 올라와 GPU가 겹치던 것을 고쳤습니다. (v1.102.4, ComfyUI 재시작)
>
> 🛠 **Works together with "Local LLM idle mode" of ComfyUI-TJ_NODE.** Prompt Enhance and translation no longer answer with error 503 while that mode keeps Basalt unloaded, and Basalt no longer comes back in the middle of a local LLM call that takes over a minute. (v1.102.4, restart ComfyUI)
>
> 🛠 **로컬 LLM이 글을 쓰는 중에 메모리를 비워도 ComfyUI가 꺼지지 않습니다.** 메모리 비우기(🗑)나 같은 서버의 다른 앱이 모델을 내리면 ComfyUI가 통째로 꺼질 수 있었습니다. 이제 LLM이 끝난 뒤에 비웁니다. 페이지를 닫은 뒤에도 기다리던 번역이 실행되던 것도 고쳤습니다. (v1.102.2~v1.102.3, ComfyUI 재시작)
>
> 🛠 **Freeing memory while a local LLM writes no longer closes ComfyUI.** Free memory (🗑), or another app on the same server unloading models, could end the whole server. The memory is now freed after the LLM is done. A waiting translation also no longer runs after its page was closed. (v1.102.2–v1.102.3, restart ComfyUI)
>
> 🛠 **ComfyUI Native 모델 목록에는 safetensors만, 항상 최신으로 나옵니다.** GGUF는 Local GGUF 목록에만 나오고, 설정 창을 연 채로 넣거나 지운 파일도 바로 반영됩니다. 첫 번째 모델을 자동으로 골라 저장하던 것도 없앴습니다. (v1.101.4, 새로고침 · H3·LTX·번역의 GGUF 칸은 v1.102.0)
>
> 🛠 **The ComfyUI Native list shows safetensors models only and is always current.** GGUF files are listed under Local GGUF, and files added or removed while the settings are open show up at once. No model is chosen and saved for you any more. (v1.101.4, refresh the page · GGUF boxes of H3, LTX and Translation: v1.102.0)
>
> 🆕 **이 PC의 로컬 LLM 서버 Basalt를 생성할 때만 VRAM에서 내립니다(기본 꺼짐).** 설정 → LLM의 Basalt 항목을 켜면 이 팩의 노드가 생성하거나 로컬 LLM을 쓰기 직전에 Basalt가 모델을 내리고, 마지막 작업 1분 뒤 다시 올립니다. 강화와 번역을 Basalt로 쓰면 Auto Enhance는 강화 → 번역 → 내림 → 생성 순서로 이어집니다. Basalt가 실행 중인 PC에서만 항목이 보입니다. (v1.102.0, ComfyUI 재시작)
>
> 🆕 **Basalt, a local LLM server on this PC, leaves the VRAM only while these nodes need it (off by default).** With the Basalt row under Settings → LLM switched on, Basalt unloads its model right before these nodes generate or run a local LLM, and loads it again one minute after the last job. With enhance and translation on Basalt, Auto Enhance runs in order: enhance, translate, unload, generate. The row is shown only on a PC where Basalt is running. (v1.102.0, restart ComfyUI)
>
> 🛠 **메모리 비우기 버튼(🗑)과 Stop을 바로잡았습니다.** 🗑는 모든 모델을 VRAM·RAM에서 내리고 ComfyUI 캐시까지 비우며, 비우기 전후 사용량을 보여 줍니다(모든 노드 공통, Vertex Image 제외). Stop은 내가 시작한 작업만 멈추고, 강화·번역 중에도 듣습니다. 큰 영상이 여러 개 쌓이면 업로드와 미리보기가 멈출 수 있던 문제도 고쳤습니다. (v1.101.1~v1.101.3, 새로고침)
>
> 🛠 **Free memory (🗑) and Stop now do what they say.** 🗑 unloads every model from VRAM and RAM, clears ComfyUI's cache and shows the memory in use before and after (every node except Vertex Image). Stop ends only the job you started, also during Prompt Enhance and translation. Several large videos no longer stall uploads and previews. (v1.101.1–v1.101.3, refresh the page)
>
> 🆕 **Thinking 스위치 하나로 모든 LLM 호출을 제어합니다(기본 꺼짐).** 강화·수정·작성·이미지 분석·번역·MusicMaker에 모두 적용되고, 모든 노드가 같은 설정을 씁니다. (v1.101.0, ComfyUI 재시작)
>
> 🆕 **One Thinking switch for every LLM call (off by default).** Enhance, Refine, Write, picture analysis, translation and MusicMaker, shared by all nodes. (v1.101.0, restart ComfyUI)
>
> 🆕 **H3 Face Refine 개선과 Qwen Image 2.1 ANGLE 탭.** Face Refine이 보정한 얼굴을 `ComfyUI-H3-FaceRefine-Plus`로 붙여 떨림과 색 차이가 크게 줄었고, 길이에 따라 마지막 프레임이 깨지던 문제를 고쳤습니다. Qwen 2.1은 한 이미지를 다른 카메라 위치에서 본 모습으로 바꿀 수 있습니다(LoRA 별도 다운로드). Qwen 2511 ANGLE의 높은/낮은 각도가 반대로 나오던 것도 고쳤습니다. `install_requirements`를 다시 실행하고 ComfyUI를 재시작하세요. (v1.100.0)
>
> 🆕 **Better H3 Face Refine, and an ANGLE tab for Qwen Image 2.1.** Face Refine now puts the face back with `ComfyUI-H3-FaceRefine-Plus`: much less wobble and color difference, and no more broken last frames. Qwen 2.1 can show one picture from another camera position (separate LoRA download). High and low angle are no longer swapped in Qwen 2511 ANGLE. Run `install_requirements` again and restart ComfyUI. (v1.100.0)
>
> 🆕 **MiniMax H3에 TaoMate-RefVSR 업스케일과 CodecOPSD(참조 이미지가 많을 때 10~15% 단축, 로컬 전용), 켜기/끄기 버튼 4개(Grain·Camera·Turbo·CodecOPSD)를 아이콘 한 줄로.** Split Sigma는 시드와 Start MP가 같으면 앞 단계를 다시 계산하지 않습니다. `install_requirements`를 다시 실행하고 ComfyUI를 재시작하세요. CodecOPSD는 비상업 라이선스라 자동으로 설치되지 않습니다 → [설치 방법](#codecopsd-install). (v1.99.0)
>
> 🆕 **TaoMate-RefVSR upscale and CodecOPSD for MiniMax H3 (10–15% faster with several reference images, local only), and the four switches (Grain, Camera, Turbo, CodecOPSD) as one icon row.** Split Sigma no longer recomputes its first steps when the seed and Start MP stay the same. Run `install_requirements` again and restart ComfyUI. CodecOPSD has a non-commercial license and is not installed automatically → [how to install](#codecopsd-install). (v1.99.0)
>
> 🆕 **Krea2에 EDIT 탭.** 지시문으로 고치면 바뀌는 영역만 다시 그리고 나머지 화소는 원본 그대로입니다. `install_requirements`를 다시 실행하고 ComfyUI를 재시작하세요. (v1.98.0)
>
> 🆕 **EDIT tab for Krea2.** An instruction edit redraws only the changed region; every other pixel stays the original. Run `install_requirements` again and restart ComfyUI. (v1.98.0)
>
> 🆕 **MiniMax H3 Turbo에 AnyFlow2(NVIDIA 4스텝, 로컬 전용), 잠재 업스케일러 3D/2D 선택, Tiled 업스케일의 `tile n/N` 진행 표시.** AnyFlow2는 `install_requirements`를 다시 실행하고 ComfyUI를 재시작하세요. (v1.97.0~v1.97.1)
>
> 🆕 **AnyFlow2 in MiniMax H3 Turbo (NVIDIA 4-step, local only), a 3D/2D latent upscaler choice and `tile n/N` progress for the Tiled upscaler.** For AnyFlow2, run `install_requirements` again and restart ComfyUI. (v1.97.0–v1.97.1)
>
> 🛠 **전체화면에서 갤러리가 노드 뒤에 열리던 문제 수정**, 이미지 스튜디오의 ⛶ 버튼을 H3와 같은 자리로. (v1.97.2·v1.97.4, 새로고침)
>
> 🛠 **Galleries no longer open behind a fullscreen node**; Image Studio's ⛶ button now sits where H3 has it. (v1.97.2, v1.97.4, refresh the page)
>
> 🛠 **로컬 GGUF 번역이 생각 과정만 쓰다 실패하던 문제 수정.** 설정 → Translation에 **Thinking** 스위치(기본 꺼짐). (v1.97.3, ComfyUI 재시작)
>
> 🛠 **Local GGUF translation no longer fails by writing only its reasoning.** A **Thinking** switch under Settings → Translation (off by default). (v1.97.3, restart ComfyUI)
>
> 🆕 **Image Studio ONE: UPSCALE 탭(Kandinsky · VOSR · SeedVR2), Ideogram 4.6, ⏭ Next Gen 대기열, 이미지 Film Grain.** 대기열은 이미지·H3·LTX 모두 디스크에 저장되어 새로고침이나 재시작 뒤에도 이어집니다. H3 Postprocess에는 Motion Smooth가 추가되고 Add Grain이 GPU 처리로 빨라졌으며, 큰 영상은 자동으로 나눠 처리합니다. (v1.92.0~v1.96.13, ComfyUI-TJ_NODE v2.40.0 이상)
>
> 🆕 **Image Studio ONE: UPSCALE tab (Kandinsky · VOSR · SeedVR2), Ideogram 4.6, the ⏭ Next Gen queue and Film Grain for images.** Queues (images, H3, LTX) are kept on disk and carry on after a reload or restart. H3 Postprocess gains Motion Smooth, a much faster GPU Add Grain, and splits big clips by itself. (v1.92.0–v1.96.13, ComfyUI-TJ_NODE v2.40.0+)
>
> 🆕 **이미지 노드 8개가 "Image Studio ONE (TJ)" 하나로 통합되었습니다.** 위쪽 탭으로 Krea 2 · Moss · Z-Image · Anima · SDXL · Qwen 2.1 · Qwen 2511 · Flux 2 Klein을 바꿔 쓰며, 모델별 설정·LLM·번역·갤러리·Reuse는 그대로입니다. 새로 생긴 것: **🖼 Gallery의 "All" 탭**(8개 모델 그림을 시간순으로 한곳에, 클릭하면 해당 모델 탭에서 열림), **➡ Send to**(모델 드롭다운 + 기능 드롭다운 + Send로 모든 모델의 모든 모드로 전송), 미리보기 아래 **크기 조절 핸들**, 노드 전용 **Node Skin**. 기존 단일 이미지 노드는 노드 목록에서 숨겨졌고(기존 워크플로는 그대로 열립니다), 목록에는 Image Studio ONE만 나옵니다. H3·LTX·MusicMaker·ITDA는 그대로입니다. (v1.87.0~v1.88.0, ComfyUI 재시작). ⚙ Settings는 `[모델 8개] LLM · Translation · OUTPUT · NODE SKIN` 탭 한 줄로 바로 열립니다.
>
> ![Image Studio ONE (TJ)](docs/image-studio-one.png)
>
> 🆕 **The 8 image nodes are now one: "Image Studio ONE (TJ)".** Switch between Krea 2 · Moss · Z-Image · Anima · SDXL · Qwen 2.1 · Qwen 2511 · Flux 2 Klein with the tabs on top; each model keeps its own settings, LLM, translation, gallery and Reuse. New: the **"All" tab in 🖼 Gallery** (every model's pictures in one list, a click opens it on the right model tab), **➡ Send to** (model dropdown + function dropdown + Send, to any mode of any model), a **preview resize handle**, and a node-specific **Node Skin**. The old single image nodes are hidden from the node list (existing workflows still open); only Image Studio ONE shows up. H3, LTX, MusicMaker and ITDA are unchanged. (v1.87.0–v1.88.0, restart ComfyUI). ⚙ Settings opens directly as one tab strip: `[8 models] LLM · Translation · OUTPUT · NODE SKIN`.
>
> 🆕 **RefMod를 갤러리·플레이리스트나 내 PC 파일에서 바로 등록.** 에셋에 먼저 넣지 않아도 됩니다.
>
> 🆕 **Register a RefMod straight from a gallery / playlist or from disk.** No need to add the files to the asset library first.
>
> 🆕 **H3 RefMod(ComfyUI-MiniMaxH3Mod) 지원.** Reference to Video에 RefMod 켜기/끄기, Asset 탭에 Mods(등록·삭제·사용). 설치 스크립트가 팩을 받습니다. 꺼 두면 아무 영향 없음.
>
> 🆕 **H3 RefMod (ComfyUI-MiniMaxH3Mod) support.** RefMod ON/OFF in Reference to Video, Asset tab Mods (register / delete / use). The installer fetches the pack. Off = no effect.
>
> 🛠 **LLM과 생성이 겹쳐 멈추는 문제 방지.** 로컬 LLM이 도는 동안 Generate와 다른 LLM을, 생성 중에는 LLM을 거절합니다(번역은 대기). OpenRouter와 Vertex 프록시는 제한 없음. 웹·Canvers에도 함께 적용됩니다. (v1.70.0, ComfyUI 재시작)
>
> 🛠 **No more hangs from an LLM and a generation sharing the GPU.** While a local LLM runs, Generate and other LLM calls are refused; during a generation LLM calls are refused (translation waits). Open Router and the Vertex proxy are not limited. Covers the web app and Canvers too. (v1.70.0, restart ComfyUI)
>
> 🆕 **H3 Image Generator에 카메라 컨트롤, 카메라 문장 수치 옵션.** T2I/R2I에 Camera Control · ✨ Prompt Enhance · ⌨️ Save Prompt 추가. "문장에 수치 넣기"(기본 꺼짐, ComfyUI-TJ_NODE v2.36.0 이상)와 회전 각도 CW/CCW 표시. (v1.69.0, 새로고침)
>
> 🆕 **Camera Control in the H3 Image Generator, numbers in the camera sentence.** T2I/R2I get Camera Control, ✨ Prompt Enhance and ⌨️ Save Prompt. New "Numbers in sentence" option (off by default, needs ComfyUI-TJ_NODE v2.36.0+) and CW/CCW turn angles. (v1.69.0, reload)
>
> 🛠 **카메라 방향 이름·앵글 유지·프리셋 저장 수정.** 좌우 이름을 ComfyUI-TJ_NODE v2.34.0에 맞추고(업데이트 필요), 높이를 바꿔도 앵글이 유지되며, Save Prompt 항목이 지워지던 문제를 고쳤습니다. (v1.68.1, 새로고침)
>
> 🛠 **Camera direction, angle and preset fixes.** Left/right names match ComfyUI-TJ_NODE v2.34.0 (update it), changing the height keeps your angle, and Save Prompt entries are no longer lost. (v1.68.1, reload)
>
> 🆕 **✨ Prompt Enhance · ⌨️ Save Prompt, 카메라 패널 개선.** 메인 입력칸에서 바로 향상·프리셋 저장. 카메라는 앵글(하늘색)과 높이(주황색 바)를 따로 조절하고, 패널을 접을 수 있습니다. (v1.68.0, 새로고침)
>
> 🆕 **✨ Prompt Enhance · ⌨️ Save Prompt, a clearer camera panel.** Enhance and save presets from the main prompt box; angle (teal arc) and height (orange bar) have their own handles, and the panel folds. (v1.68.0, reload)
>
> 🆕 **이미지 노드에 Camera Control.** SEED 위의 스위치를 켜면 왼쪽 메뉴에 카메라 패널이 열리고, 카메라 문구가 Generate와 Write / Enhance / Refine에 함께 전달됩니다. 기본 꺼짐. (v1.67.0, ComfyUI-TJ_NODE v2.32.0 이상 필요, 새로고침)
>
> 🆕 **Camera Control on the image nodes.** The switch above SEED opens a camera panel in the left menu; the camera sentence goes with Generate and with Write / Enhance / Refine. Off by default. (v1.67.0, needs ComfyUI-TJ_NODE v2.32.0+, reload)
>
> 🆕 **로컬 GGUF의 n_ctx가 자동으로 늘어납니다.** 입력이 길어도 n_ctx 부족으로 실패하지 않습니다. (v1.66.2, ComfyUI 재시작 필요)
>
> 🆕 **Local GGUF context grows on its own.** Long prompts no longer fail on a small n_ctx. (v1.66.2, restart ComfyUI)
>
> 🆕 **갤러리 프라이버시 스위치.** 👁 Show 옆의 **🔒 Privacy ON / 🔓 OFF**: ON이면 가리기한 사진이 썸네일에서 완전히 빠지고, OFF면 모든 썸네일이 보입니다(가린 것은 흐리게). 모든 갤러리 공통, 저장됩니다.
>
> 🆕 **Gallery Privacy switch.** **🔒 Privacy ON / 🔓 OFF** next to 👁 Show: ON leaves hidden pictures out of the thumbnails completely, OFF lists every thumbnail (hidden ones blurred). One setting for all galleries, remembered.
>
> 🆕 **H3 Image Generator에도 ⏭ Next Gen이 생겼습니다.** 이미지를 생성하는 동안 패널 설정을 그대로 큐에 쌓아 두면(📋에서 목록·취소) 끝나는 대로 다음 이미지가 이어서 생성됩니다. Stop은 큐 전체를 비웁니다.
>
> 🆕 **The H3 Image Generator now has ⏭ Next Gen.** While an image is generating, snapshot the panel into a queue (📋 lists / cancels) and the next images run one after another. Stop clears the whole queue.
>
> 🆕 **Asset 카테고리를 직접 관리합니다.** Asset 탭 왼쪽 아래 **⚙ Manage categories**: 추가 · 이름 변경 · 삭제(에셋을 옮길 곳 선택) · 순서 변경(드래그/▲▼), `etc`는 고정. (ComfyUI-TJ_NODE 최신 버전 필요)
>
> 🆕 **Manage Asset categories yourself.** **⚙ Manage categories** at the bottom of the Asset tab: add · rename · delete (choose where the assets go) · reorder (drag or ▲▼); `etc` is fixed. (Needs the latest ComfyUI-TJ_NODE)
>
> 🆕 **갤러리가 파일 탐색기처럼 바뀌었습니다.** 왼쪽 **폴더 트리**(＋ Folder / ✎ 이름 변경 / 🗑 삭제 — 삭제 때 사진을 상위 폴더로 합치거나 휴지통으로 보낼 수 있음 / ↻ 새로고침)와 사진 이동(**Select → 📂 Move to…**, 새 폴더를 만들며 이동, 타일 드래그)이 이미지 노드 8종 · H3 이미지 · H3 영상 · LTX 갤러리와 "Image from gallery" 창에 들어갔습니다. 메타 폴더는 트리에 보이지 않고 사진을 따라갑니다. 갤러리는 브라우저 창 전체를 채우고(바깥을 눌러도 안 닫힘), 노드 위에서 **P** 키로 열고 **Esc**로 닫습니다. 🔍 썸네일 크기 슬라이더(Grid·Masonry 공통, 저장됨), 새 눈 아이콘(보임 ◍ / 숨김 ◯, 썸네일 크기에 비례). **ComfyUI를 한 번 재시작하세요.**
>
> 🆕 **Galleries now work like a file browser.** A left **folder tree** (＋ Folder / ✎ rename / 🗑 delete — merge the pictures into the parent or send them to the Trash / ↻ refresh) and moving pictures (**Select → 📂 Move to…**, move into a brand-new folder, or drag tiles) are in the 8 image nodes, H3 Image, H3 video, LTX galleries and the "Image from gallery" window. Metadata folders stay out of the tree and follow their pictures. Galleries fill the whole browser window (clicking outside no longer closes them); press **P** over a node to open its gallery and **Esc** to close it. A 🔍 thumbnail-size slider (shared by Grid and Masonry, remembered), a new eye icon (visible ◍ / hidden ◯, scales with the thumbnail). **Restart ComfyUI once.**
>
> 🆕 **LTX 2.5 ONE STUDIO가 모드 3개로 나뉘었습니다.** **Text To Video**(클립당 프롬프트 한 칸), **Image to Video (F/L)**(첫/마지막 프레임 1~2장, 마지막 이미지는 첫 이미지 모양으로 중앙 크롭), **LTX Director**(세그먼트 타임라인은 여기서만). 글로벌 프롬프트도 Refine 할 수 있고, 프롬프트 세트는 H3와 완전히 분리되었습니다.
>
> 🆕 **LTX 2.5 ONE STUDIO now has three modes.** **Text To Video** (one prompt per clip), **Image to Video (F/L)** (one or two frames; the last image is centre-cropped to the first image's shape) and **LTX Director** (the segment timeline lives only here). The global prompt can be refined too, and prompt sets are fully separate from H3's.
>
> 🆕 **이미지 노드 7종**: `prompt_override`가 노드의 프롬프트를 통째로 대체하고(PromptDBLoader 또는 일반 텍스트 노드), Qwen 2.1 · Anima도 PromptDB `pipe`를 적용합니다. 새 출력 **`prompt`** · **`settings`**(JSON)가 추가되었고, 모든 노드(H3 · LTX · Music 포함)가 1310 × 1034로 통일되었습니다.
>
> 🆕 **The 7 image nodes**: `prompt_override` replaces the node's prompt outright (a PromptDBLoader or any text node), and Qwen 2.1 / Anima now apply the PromptDB `pipe`. New outputs **`prompt`** and **`settings`** (JSON), and every node (H3, LTX, Music included) is now 1310 × 1034.
>
> 🆕 **새 노드 Moss Image ONE STUDIO (TJ)**: ComfyUI의 MOSS-Image 모델용 이미지 노드입니다. 모드는 **T2I** · **I2I** · **INPAINT**(마스크) · **R2I (bboxes)**. R2I는 캔버스에 박스를 그려 각 박스를 오브젝트 또는 텍스트(정확한 글자)로 지정하고, 순서대로 레이아웃 프롬프트로 만들어 생성합니다. 다른 이미지 노드와 같은 UI·기능(갤러리, LoRA, Prompt Edit, 라이브 프리뷰, Override 스위치, `prompt`/`settings` 출력)을 씁니다. 모델은 Hugging Face `Comfy-Org/MOSS-Image`(`moss_image_sft_*` · `qwen3.5_9b_*` · `flux2-vae`)입니다.
>
> 🆕 **New node: Moss Image ONE STUDIO (TJ)**, an image node for ComfyUI's MOSS-Image model. Modes: **T2I**, **I2I**, **INPAINT** (mask) and **R2I (bboxes)**. In R2I you draw boxes on a canvas, set each one as an object or a text block (exact words), and they are turned into the layout prompt in drawing order. It has the same UI and features as the other image nodes (gallery, LoRAs, Prompt Edit, live preview, Override switch, `prompt` / `settings` outputs). Models are on Hugging Face `Comfy-Org/MOSS-Image` (`moss_image_sft_*`, `qwen3.5_9b_*`, `flux2-vae`).

>
> 🆕 **이미지 노드 7종 생성 중 실시간 프리뷰**: 샘플링 중간 이미지가 프리뷰 칸에 보이고(완성 이미지와 같은 크기·자리), 아래쪽 줄에 `Preview [n/step]` 진행바가 표시됩니다. ComfyUI-KJNodes의 Model Preview Override가 필요하며 없으면 평소처럼 생성합니다.
>
> 🆕 **Live sampling preview in the 7 image nodes**: the in-progress image shows in the preview box (same size and place as the final image) with a `Preview [n/step]` progress strip along the bottom. Needs ComfyUI-KJNodes' Model Preview Override; without it generation runs as before.
>
> 🆕 **이미지 노드 7종 상단바에 `Prompt/pipe Override` 스위치**가 생겼습니다. 끄면 `prompt_override` · `pipe`가 연결돼 있어도 무시하므로, PromptDBLoader 하나를 모든 노드에 연결해 두고 노드별로 켜고 끌 수 있습니다. 바이패스·뮤트된 소스 노드는 연결 없음으로 취급합니다.
>
> 🆕 **A `Prompt/pipe Override` switch in the top bar of the 7 image nodes.** Off ignores a connected `prompt_override` / `pipe`, so one PromptDBLoader can stay wired to every node and be switched per node. A muted or bypassed source node counts as not connected.
>
> 🆕 **MiniMax H3 Prompt Edit이 크게 좋아졌습니다.** 클립마다 **시간 오버라이드**(1초~15초, 0.5초 단위로 실제 렌더 길이에 맞춰 정리)를 줄 수 있고, **CLIPS** 목록에 클립별 누적 시간과 샷 범위(`[shot 1] 0~4.5`)가 보입니다(One-Take에서는 겹침을 뺀 `stitched` 시간도). 오버라이드한 클립은 주황, 에셋 라이브러리 오버라이드는 핑크로 표시됩니다. 클립을 나누면 각 클립의 샷 번호와 시간이 `[Shot 1]`부터 다시 시작하고(시간은 0.5초 단위), 클립별 전체 브리프(헤더 / 샷 / 사운드·음악)는 각각 THIS CLIP 칸으로 들어갑니다. ✨ Prompt Write · 🔧 Prompt Refine은 ✓ Done 옆에 항상 보입니다.
>
> 🆕 **MiniMax H3 Prompt Edit got a big upgrade.** Each clip can have its own **time override** (1 s to 15 s, tidied to half seconds that match the length really rendered), and the **CLIPS** list shows each clip's running clock and shot ranges (`[shot 1] 0~4.5`), plus the `stitched` time without the overlap in One-Take. A clip with an override is orange, one with an Asset Library override is pink. Splitting restarts the shot numbers and times of every clip from `[Shot 1]` (times in half seconds), and a full brief per clip (header / shots / sound-music) goes into that clip's own THIS CLIP boxes. ✨ Prompt Write and 🔧 Prompt Refine stay beside ✓ Done.
>
> 🆕 **원테이크 프롬프트 규칙.** Continuity ▸ One-Take (latent)의 새 체크 **Write prompts with the One-Take rules**를 켜면 LLM이 [원테이크 교본](ONE_TAKE_Guide_Korean/ONE_TAKE_Guide_Korean.md)의 규칙(클립당 `[Shot 1]`만, 클립 끝 상태를 다음 클립 시작에 그대로 복사, 빠른 동작은 클립 끝 1.7초 전에 마감)으로 브리프를 씁니다. 프롬프트에 "원테이크 / one take / one-take"가 있으면 이 체크와 One-Take 모드가 자동으로 켜집니다. 왼쪽 메뉴의 **Canvas · Clip length · Preset · Steps**도 접이식 아코디언이 되었고, Continuity 설명은 툴팁으로 옮겼습니다.
>
> 🆕 **One-Take prompt rules.** The new box **Write prompts with the One-Take rules** under Continuity ▸ One-Take (latent) makes the LLM write briefs by the rules of the [One-Take guide](ONE_TAKE_Guide_Korean/ONE_TAKE_Guide_Korean.md): one `[Shot 1]` per clip, each clip's end state copied into the start of the next, fast actions finished 1.7 s before a clip ends. A prompt that says "원테이크 / one take / one-take" turns the box and the One-Take mode on by itself. **Canvas, Clip length, Preset and Steps** in the left menu are accordions now, and the Continuity explanations are tooltips.
>
> 🆕 **MiniMax H3 Image to Video (F/L)**: 첫/마지막 프레임도 Reference처럼 **Files / Gallery** 또는 **Asset Library** 중 하나만 고릅니다. Prompt Edit에 에셋 프레임이 보이고, Prompt Write/Refine이 그 이미지를 LLM에 보냅니다.
>
> 🆕 **MiniMax H3 Image to Video (F/L)**: First / Last frames now pick one source, **Files / Gallery** or **Asset Library**, like Reference. Prompt Edit shows the library frames and Prompt Write / Refine send them to the vision model.
>
> 🆕 **ITDA ONE STUDIO**: 렌더 결과를 ITDA 갤러리에 저장하고(목록·삭제·가져오기), 앱 설정이 서버에 저장되며, 설정·프로젝트·저장·갤러리가 **☰ Menu** 하나로 모였습니다.
>
> 🆕 **ITDA ONE STUDIO**: renders are saved to the ITDA gallery (list, delete, import), app settings are stored on the server, and Settings / Project / Save / Gallery now live in one **☰ Menu**.
>
> 🆕 **이미지 노드 미리보기·비교·갤러리 확대에서 휠 = 확대, 왼쪽 드래그 = 이동, 더블클릭 = 맞춤.** 비교 바는 그대로 있습니다. UPSCALE에 **VOSR**가 SeedVR2 옆에 추가되었고(Anima에도 UPSCALE 모드 추가), Qwen 2.1 POSE에 **Preview & Angle** 3D 뷰어와 **Load 3D Pose** 목록이 생겼습니다. 갤러리에는 3D 포즈 그림이 더 이상 섞이지 않습니다.
>
> 🆕 **Wheel = zoom, left-drag = pan, double-click = fit** in previews, Compare and the enlarged gallery picture of the image nodes; the compare bar stays put. UPSCALE gets **VOSR** next to SeedVR2 (Anima gains an UPSCALE mode), and Qwen 2.1 POSE gets the **Preview & Angle** 3D viewer and a **Load 3D Pose** list. Galleries no longer show the 3D pose pictures.
>
> 🆕 **참조 영상이 훨씬 가벼워집니다.** Reference 모드의 참조 영상은 원본 크기 그대로 모델에 들어가 프레임마다 토큰이 되기 때문에 큰 영상은 첫 스텝이 시작되기 전에 매우 오래 걸릴 수 있었습니다. 이제 영상 타일의 **mp** 칸(그리고 Asset 탭 영상 에셋의 **mp (downscale)**)으로 큐에 들어갈 때 지정한 MP까지 줄입니다(원본 파일은 그대로, 더 작은 영상은 키우지 않음). Asset 탭 영상 에셋에는 **구간(in/out)**, **Video sound**도 생겼습니다. **Face Refine의 Turbo**는 이제 메인 Turbo 섹션과 같은 선택(None / Turbo LoRA (Basic) / larryvrh / SLA)과 자기만의 LoRA·steps를 씁니다. 7+1에는 2단계 **Activation chunk rows** 칸이 추가되었습니다.
>
> 🆕 **Reference videos get much lighter.** A reference video went to the model at its own size and every frame became tokens, so a large clip could take very long before the first step. The video tile's **mp** field (and **mp (downscale)** on a video asset in the Asset tab) now downsizes it when the clip is queued — the file is untouched and a smaller video is never upscaled. Video assets in the Asset tab also get an **in/out range** and **Video sound**. **Face Refine's Turbo** now offers the main Turbo section's choices (None / Turbo LoRA (Basic) / larryvrh / SLA) with its own LoRA and steps. 7+1 gains a stage-2 **Activation chunk rows** field.
>
> 🆕 **MiniMax H3에 7+1 하이레스 마무리가 추가되었습니다.** Turbo LoRA (Basic)에서 **7+1 hi-res finish**를 켜면 8스텝 중 7스텝을 작은 해상도(Start MP)로 돌리고, 비디오 latent를 업스케일한 뒤 **마지막 1스텝만 최종 해상도(Final MP)**에서 마무리합니다. 같은 8스텝보다 빠르게 큰 해상도를 얻습니다. 텍스트·First/Last·Reference(라이브러리 포함), Audio Lock, One-Take와 함께 쓸 수 있고, 켜면 Canvas MP는 잠기며 7+1로 만든 클립은 갤러리에서 **연핑크 테두리**로 표시됩니다.
>
> 🆕 **MiniMax H3 now has a 7+1 hi-res finish.** With Turbo LoRA (Basic), tick **7+1 hi-res finish**: 7 of the 8 steps run small (Start MP), the video latent is scaled up, and **only the last step runs at the final size (Final MP)**. You get a larger picture faster than a full-size 8-step run. It works with Text, First/Last, Reference (library too), Audio Lock and One-Take; Canvas MP is locked while it is on, and 7+1 clips get a **light-pink border** in the gallery.
>
> 🆕 **MiniMax H3에 Asset Library가 추가되었습니다.** 첫 번째 **Asset 탭**의 **+ Add ▾** 메뉴(Single Image / Images as a set / Video / Audio / From Gallery)로 이미지·영상·오디오·이미지 세트를 등록하고(From Gallery는 모든 갤러리·MusicMaker에서 가져오며 숨김·Cache·미리듣기를 지원), 카테고리·태그·구간 자르기, **프로젝트**(@별칭·순서)를 관리합니다. 참조 이미지는 노드 전체와 클립별 모두 **Files / Gallery** 또는 **Asset Library** 중 하나를 골라 쓰고, 프롬프트(메인 입력칸과 Prompt Edit 모두)에는 `@토큰`(자동완성 + Load 검사)을 쓰며 Prompt Write/Refine도 `@토큰`으로 작성합니다. ComfyUI-TJ_NODE의 Reference Asset Library가 필요합니다.
>
> 🆕 **MiniMax H3 now has an Asset Library.** The first **Asset tab**'s **+ Add ▾** menu (Single Image / Images as a set / Video / Audio / From Gallery) registers images, videos, audio and image sets (From Gallery imports from every gallery and MusicMaker, with hide, Cache and audio preview), with categories, tags, audio trim and **projects** (@aliases, order). References — node-wide and per clip — come from either **Files / Gallery** or **Asset Library**; prompts (main box and Prompt Edit) use `@tokens` (autocomplete + a Load check) and Prompt Write / Refine write with them. Needs ComfyUI-TJ_NODE's Reference Asset Library.

>
> ![MiniMax H3 Asset tab: categories, assets, viewer and details](docs/asset-mode.png)
>
> 🆕 **`@` / `#` / tag autocomplete in the prompt.** While you write a prompt (main box or Prompt Edit), typing `@`, `#` or a tag name lists the matching library assets right under the box, as a small card with its thumbnail, `@id`, name, type and category, so you can pick one instead of remembering ids. A picked asset becomes an `@token` in the prompt; the **Asset Library** reference panel below shows what is attached, and **Load** checks that the prompt's `@tokens` match those references.
>
> 🆕 **프롬프트에서 `@` / `#` / 태그 자동완성.** 프롬프트(메인 입력칸과 Prompt Edit)에 `@`, `#`, 태그 이름을 입력하면 입력칸 바로 아래에 맞는 라이브러리 에셋이 썸네일·`@id`·이름·종류·카테고리가 있는 작은 카드로 나타나, id를 외우지 않고 골라 쓸 수 있습니다. 고른 에셋은 프롬프트에 `@토큰`으로 들어가고, 아래 **Asset Library** 참조 패널에 붙은 에셋이 보이며, **Load**가 프롬프트의 `@토큰`과 참조가 맞는지 검사합니다.
>
> ![Asset tag suggestion under the prompt box, and the Asset Library reference panel](docs/asset-tag.png)
>
> 🆕 **모든 LLM 백엔드에 Connect Custom이 추가되었습니다.** MiniMax H3(Brief · Vision · LTX Upscale), 이미지 노드의 Prompt Enhance · Image → Prompt Write, MusicMaker에서 OpenAI 호환 서버(LM Studio · Ollama · llama.cpp · 게이트웨이)를 URL/모델/컨텍스트만 넣어 쓸 수 있습니다. 이미지 노드의 LLM 설정은 이제 **브라우저가 아니라 서버에 저장**되어 브라우저가 바뀌어도(웹 앱 포함) 같습니다. H3에는 **Prompt Refine → Include Images**, 갤러리 **Load more**(Settings → Output에서 개수 지정, 기본 50), 2-pass 업스케일이 추가되었습니다.
>
> 🆕 **Connect Custom is now a backend in every LLM picker.** MiniMax H3 (Brief · Vision · LTX Upscale), the image nodes' Prompt Enhance · Image → Prompt Write, and MusicMaker can use any OpenAI-compatible server (LM Studio · Ollama · llama.cpp · a gateway) with just a URL / model / context. The image nodes' LLM settings are now **stored on the server, not per browser**, so they match across browsers (and the web app). H3 gains **Prompt Refine → Include Images**, gallery **Load more** (page size set in Settings → Output, default 50) and a 2-pass upscale.
>
> 🆕 **MusicMaker 대규모 업데이트.** 세 번째 엔진 **YuE2**(Text to Music · Cover Music)가 추가되었고, **Melody Editor**(피아노롤)로 멜로디를 직접 그리거나 **실물 MIDI 건반**·컴퓨터 키보드로 녹음해 YuE2에 넘길 수 있습니다(샘플 음원 악기, MIDI 파일 가져오기/내보내기 포함). 트랙 ⋯ 메뉴에 **앨범 커버 복사 · 붙여넣기 · 업로드 · 갤러리에서 선택**이 생겨 시리즈 곡의 커버를 통일할 수 있고, 태그(제목·가사·커버 등)는 이제 저장된 파일 자체에 들어갑니다. 플레이리스트 ↻ 새로고침 버튼도 추가되었습니다.
>
> 🆕 **Big MusicMaker update.** A third engine, **YuE2** (Text to Music · Cover Music), and a **Melody Editor** piano roll where you draw a melody or record it from a **real MIDI keyboard** / the computer keyboard and hand it to YuE2 (with sample-based instruments and MIDI file import/export). The track ⋯ menu gains **album cover Copy · Paste · Upload · From Gallery** so a series can share one cover, and tags (title, lyrics, cover…) are now embedded in the saved file itself. A playlist ↻ refresh button was added too.
>
> 🆕 **ITDA ONE STUDIO (TJ)가 새롭게 추가되었습니다.** 영상·오디오 3-레인 스티치 타임라인 노드입니다(분할 · 그룹 · 스티치 · 스냅 · 웨이브폼 · Auto Stitch · 장면/비트 감지 · ffmpeg 내보내기). H3 영상 갤러리와 MusicMaker 플레이리스트에서 바로 미디어를 불러올 수 있습니다.
>
> 🆕 **ITDA ONE STUDIO (TJ) has been added.** A 3-lane video/audio stitch timeline node (split · group · stitch · snap · waveforms · Auto Stitch · scene/beat detect · ffmpeg export). Media can be imported straight from the H3 video gallery and the MusicMaker playlist.
>
> 🆕 **MiniMax H3에 Postprocess · Image Generator · Character Sheet가 추가되었습니다.** Postprocess는 Deblur → Denoise → Upscale → Skin Retouch → Add Grain → Interpolate → Resize를 한 번에 체인으로 처리하고, Image Generator는 T2I · Reference to Image 정지 이미지를, Character Sheet는 캐릭터 시트를 만듭니다(전용 H3 이미지 갤러리 포함).
>
> 🆕 **MiniMax H3 gains Postprocess · Image Generator · Character Sheet.** Postprocess chains Deblur → Denoise → Upscale → Skin Retouch → Add Grain → Interpolate → Resize in one pass, Image Generator makes T2I / Reference-to-Image stills, and Character Sheet makes character sheets (with a dedicated H3 image gallery).
>
> 🆕 **이미지 노드 Prompt Edit 통합.** Krea2 · Z-Image · Flux.2 Klein · Qwen 2511 · SDXL · Anima의 Prompt Edit이 한 화면으로 합쳐지고 LLM 백엔드가 세 가지(Local GGUF · ComfyUI native · OpenRouter)로 늘었으며, 프롬프트 헤더에 **Auto Enhance** 체크가 생겼습니다.
>
> 🆕 **Unified Prompt Edit on the image nodes.** Krea2 · Z-Image · Flux.2 Klein · Qwen 2511 · SDXL · Anima get one merged Prompt Edit screen with three LLM backends (Local GGUF · ComfyUI native · OpenRouter), plus an **Auto Enhance** checkbox in the prompt header.
>
> 🆕 **Qwen Image 2.1 ONE STUDIO가 새롭게 추가되었습니다.** Qwen Image 2.1 모델 계열을 위한 노드로, 2511의 UI/기능(T2I · I2I · Ref to Image · Edit · Inpaint/Outpaint · Upscale)을 그대로 따르면서 마스크 없는 인라인 드로잉 도구(펜/선/원/사각형, 단축키, 오른쪽 클릭 지우개)를 씁니다. **POSE** 모드도 새로 추가되어, VNCCS PoseStudio LoRA와 SAM3D Body를 사용해 한 이미지의 포즈를 다른 캐릭터에게 그대로 옮길 수 있습니다(비율 프리셋이 달린 크롭 도구 포함).
>
> 🆕 **Qwen Image 2.1 ONE STUDIO has been added.** A node for the Qwen Image 2.1 model family, following 2511's own UI/feature set (T2I · I2I · Ref to Image · Edit · Inpaint/Outpaint · Upscale) with a mask-free inline drawing tool (pen/line/circle/rect, keyboard shortcuts, right-click eraser). Also adds a new **POSE** mode that copies a pose from one image onto another character using the VNCCS PoseStudio LoRA and SAM3D Body (with an aspect-ratio-preset crop tool).
>
> 🆕 **Anima ONE STUDIO가 새롭게 추가되었습니다.** ComfyUI 네이티브 애니메이션풍 이미지 모델 Anima를 위한 노드로, T2I · Inpainting · Any Control to Image · Depth Control to Image 4가지 모드와 Turbo LoRA 토글, 브러시로 직접 칠하는 인라인 마스크 에디터(반전 포함)를 제공합니다.
>
> 🆕 **Anima ONE STUDIO has been added.** A node for ComfyUI's native anime-style image model Anima, with T2I · Inpainting · Any Control to Image · Depth Control to Image modes, a Turbo LoRA toggle, and an inline brush-paint mask editor (with invert).
>
> 미니맥스 H3 노드가 새롭게 추가 되었습니다. FL2VA / REF2VA / Turbo Lora / Cache와 멀티 프롬포트로 동시에 여러개의 클립을 생성하거나 이전 클립의 라스트 프레임을 다음 클립의 퍼스트 프레임으로 받아서 연속적인 영상을 만들수 있습니다. 여러개 클립의 생성시 최종 클립이 완료되면 모든 영상을 스티치하여 하나의 영상으로 생성도 가능합니다.
>
> The MiniMax H3 node has been added. Using FL2VA, REF2VA, Turbo Lora, and Cache, along with multi-port functionality, you can create multiple clips simultaneously or use the last frame of the previous clip as the first frame of the next clip to generate a continuous video. When creating multiple clips, once the final clip is complete, you can stitch all the clips together to create a single video.
>
> 🆕 **MusicMaker ONE STUDIO가 새롭게 추가되었습니다.** 노드 하나에서 세 엔진 — **Ace-Step 1.5**(48 kHz, 3-스테이지 순차 샘플링, 기본값), **MiniMax Music 3**, **YuE2** — 으로 노래·연주곡을 생성합니다. SUNO식 2-패널 레이아웃(스타일·가사·보컬·BPM/키/박자 / 인라인 플레이어가 붙은 플레이리스트), H3식 **대기 큐**(카드별 취소), 태그가 박힌 파일 다운로드, Krea2 앨범 커버, 캡션·가사 LLM(로컬 GGUF / **OpenRouter** / ComfyUI TextGenerate). 노래/연주곡 토글, 저장 폴더 지정.
>
> 🆕 **MusicMaker ONE STUDIO has been added.** One node, three engines — **Ace-Step 1.5** (48 kHz, 3-stage progressive sampling, default), **MiniMax Music 3** and **YuE2** — for songs and instrumentals. SUNO-style two-pane layout (style · lyrics · vocals · BPM/key/time-sig, and a playlist with an inline player), an H3-style **generation queue** (per-card cancel), downloads of files with tags already embedded, Krea2 album covers, and a caption + lyrics LLM (Local GGUF / **OpenRouter** / ComfyUI TextGenerate). Song/Instrumental toggle, configurable save folder.
>
> 🆕 **이미지 노드 · MiniMax H3의 LLM에 OpenRouter 백엔드가 추가되었습니다.** Enhance / Image → Prompt 패널(Krea2 · Z-Image · Flux.2 Klein · Qwen 2511 · SDXL)과 MiniMax H3의 Image → Brief에서 로컬 GGUF 대신 OpenRouter 클라우드 모델을 선택할 수 있습니다. 키는 노드의 `.env` 하나에 저장되어 세 계열이 공유하며 Settings에서 마스킹 표시됩니다.
>
> 🆕 **OpenRouter LLM backend for the image nodes and MiniMax H3.** The Enhance / Image → Prompt panel (Krea2 · Z-Image · Flux.2 Klein · Qwen 2511 · SDXL) and MiniMax H3's Image → Brief can now use an OpenRouter cloud model instead of a local GGUF. One key in the node's `.env`, shared by all three, shown masked in Settings.
>
> 🆕 **갤러리 눈가리기.** 모든 노드 갤러리(+ MusicMaker 플레이리스트)의 각 썸네일에 👁 토글이 생겨 가릴 수 있고, 가린 목록은 서버에 한 곳으로 저장되어 노드와 AI ONE STUDIO 웹앱이 동기화됩니다.
>
> 🆕 **Per-thumbnail blur (눈가리기).** Every node gallery (and the MusicMaker playlist) gets a 👁 toggle on each thumbnail; the hidden list is stored server-side in one place and stays in sync between the nodes and the AI ONE STUDIO web app.
>
> 🧪 **SDXL ONE STUDIO는 현재 테스트 버전입니다.** 기능은 동작하지만 일부 옵션이 변경될 수 있습니다.  
> 🧪 **SDXL ONE STUDIO is currently a test/beta version.** Core features are functional but some options may change.
>
> ⚠️ **생성 방식**: 모든 노드의 생성은 ComfyUI 상단 **RUN**이 아닌 노드 내부의 **▶ Generate** 버튼으로 실행합니다. RUN 실행 시 마지막으로 생성된 이미지가 OUTPUT image 슬롯으로 출력됩니다.
> ⚠️ **Generation Method**: generation for all nodes is executed using at the top of ComfyUI **RUN**instead of, use the button inside the node **▶ Generate** button. When RUN is executed, the most recently generated image is output through the OUTPUT image slot..

---

## ☁ RunningHub 백엔드 / RunningHub Backend

내 GPU 대신 [RunningHub](https://www.runninghub.ai) 클라우드에서 생성합니다. 노드의 모델·설정·갤러리·에셋은 그대로 쓰고, **생성이 도는 곳만** 바꿉니다. RunningHub는 실행마다 포인트가 차감됩니다.
Generate on the [RunningHub](https://www.runninghub.ai) cloud instead of your own GPU. Models, settings, gallery and assets of the node stay the same; only **where the generation runs** changes. RunningHub charges points per run.

**설정 (한 번만) / Setup (once)**

1. RunningHub에 가입하고 API Key를 확인합니다. / Sign up at RunningHub and get an API key.
2. RunningHub **내 워크플로우**에서 **가져오기**로 [`workflows/runninghub/h3_ref_basic.json`](workflows/runninghub/h3_ref_basic.json)을 올리고 열어 둡니다(**실행할 필요 없음**). 주소 끝 숫자가 Workflow ID입니다. / In **My Workflows** import [`workflows/runninghub/h3_ref_basic.json`](workflows/runninghub/h3_ref_basic.json) and open it (**no need to run it**); the number at the end of the URL is the Workflow ID.
3. **MiniMax H3 ONE STUDIO → ⚙ Settings → Output**에 API Key와 Workflow ID를 입력합니다(모든 노드 공통, 키는 이 PC의 `config_runninghub.json`에만 저장되고 화면에 다시 나오지 않습니다). / Enter the API key and Workflow ID in **MiniMax H3 ONE STUDIO → ⚙ Settings → Output** (shared by every node; the key is stored only in this PC's `config_runninghub.json` and is never shown again).
4. 각 노드의 Generate 위 **백엔드** 줄을 눌러 **로컬 ⇄ RunningHub**를 바꿉니다. / Click the **backend** line above Generate to switch **Local ⇄ RunningHub**.

ID 하나로 모든 노드·모드가 실행됩니다(노드가 생성할 때마다 그래프 전체를 함께 보냅니다). 자세한 안내: [workflows/runninghub/README.md](workflows/runninghub/README.md), 동작 원리·API: [docs/specs/SPEC_RUNNINGHUB.md](docs/specs/SPEC_RUNNINGHUB.md).
One ID is enough for every node and mode (the node sends the whole graph with each run). Details: [workflows/runninghub/README.md](workflows/runninghub/README.md); how it works and the API: [docs/specs/SPEC_RUNNINGHUB.md](docs/specs/SPEC_RUNNINGHUB.md).

**RunningHub에서 실행되는 것 / What runs on RunningHub**

| 노드<br><sub>Node</sub>| 지원 범위<br><sub>Coverage</sub>|
|---|---|
| **MiniMax H3** | T2V · First/Last · Reference(7+1 하이레스 포함) · 영상 후처리(RTX VSR · Deblur · Denoise · FlashVSR · RelayVSR · RIFE · Resize …) · **Face Refine**(구간 Start/Length, 끝난 뒤 원본에 이어 붙이기) · **Image Generator** T2I/R2I(Character Sheet는 로컬) · 에셋 라이브러리 참조<br><sub>T2V · First/Last · Reference (incl. 7+1 hi-res) · post-processing · **Face Refine** (range Start/Length, splice back into the original) · **Image Generator** T2I / R2I (Character Sheet stays local) · Asset Library references</sub>|
| **Image Studio ONE** | 9개 모델의 모든 모드 + LoRA, Krea 2 Enhance (Krea 2 EDIT · Film Grain은 로컬 전용)<br><sub>every mode of all 9 models + LoRAs, Krea 2 Enhance (Krea 2 EDIT and Film Grain are local only)</sub>|
| **MusicMaker** | Ace-Step 1.5 · MiniMax Music 3 · YuE2 + 앨범 커버<br><sub>Ace-Step 1.5 · MiniMax Music 3 · YuE2 + album cover</sub>|
| LTX 2.5 · ITDA · Vertex Image | RunningHub 대상이 아닙니다(로컬/각자의 백엔드).<br><sub>not RunningHub targets (local / their own backends).</sub>|

**알아둘 점 / Good to know**

- **모델 고르기** — RunningHub 모드에서는 모델 칸마다 **🔎 RunningHub** 버튼으로 RunningHub 라이브러리에서 직접 고릅니다(로컬에 없는 RunningHub 전용 모델·LoRA도 사용 가능). 로컬로 되돌리면 로컬에서 고른 값으로 돌아갑니다. RunningHub에 없는 모델이면 보내기 전에 멈추고 안내합니다. SeedVR2는 RunningHub가 받아 주는 DiT·VAE 목록만 보여 줍니다. 모델 이름을 손으로 적지 않습니다.
- **Models** — in RunningHub mode every model box has a **🔎 RunningHub** button that picks from the RunningHub library (RunningHub-only models and LoRAs work even if the file is not local). Switching back to local restores your local choice. A model RunningHub does not have stops the run before sending, with a notice. SeedVR2 lists only the DiT / VAE files RunningHub accepts. You never type a model name by hand.
- **로컬로 하는 기능** — 생성에 끼워 넣어야 하는데 RunningHub에서 안 되는 옵션은 비활성화됩니다. 통째로 로컬에서 할 수 있는 작업(이 PC에 그 기능이 있을 때)은 납작한 연두색 점으로 "로컬"이 표시되고 그 작업만 로컬로 실행됩니다.
- **Local-only features** — options that would have to be woven into the generation but do not work on RunningHub are disabled. Jobs that can run as a whole locally (when this PC has the feature) show a flat green dot for "local" and only that job runs locally.
- **H3 GPU** — 영상은 24GB / 48GB 중 선택합니다(예: 15초 2.0MP는 24GB에서 메모리 부족, 48GB에서 성공). H3 외 노드는 24GB로 고정입니다.
- **H3 GPU** — pick 24 GB or 48 GB for video (e.g. 15 s at 2.0 MP runs out of memory on 24 GB and succeeds on 48 GB). Other nodes always use 24 GB.
- **포인트 · 계정** — 남은 포인트와 계정 유형이 표시되고 작업 중 갱신됩니다. 포인트가 부족하거나(1000P 미만 안내) 작업 한도에 걸리면 충전/구독 안내창이 뜹니다. 구독 여부·만료일은 API가 알려 주지 않아 표시하지 않습니다.
- **Points and account** — remaining points and account type are shown and refreshed during a run. A low-balance notice (below 1000 P) or a job-limit error opens a top-up / subscribe dialog. The API does not report subscription status or expiry, so they are not shown.
- **취소 · 새로고침** — Stop은 RunningHub 작업을 즉시 취소하고, 생성 중 새로고침하면 결과를 받거나 취소할 수 있습니다.
- **Cancel and refresh** — Stop cancels the RunningHub task right away; after a refresh during a run you can fetch the result or cancel it.
- **LLM** — `:free` OpenRouter 모델은 유료로 넘어가지 않습니다. ComfyUI 프로세스는 켜져 있어야 하고(화면이 그 안에 있음) 생성에는 GPU를 쓰지 않습니다. 웹 버전 AI ONE STUDIO는 ComfyUI 없이도 RunningHub만으로 생성합니다.
- **LLM** — a `:free` OpenRouter model never falls through to a paid one. ComfyUI itself must be running (the UI lives in it) but its GPU is not used for generation. The web version AI ONE STUDIO can generate through RunningHub alone, without ComfyUI.

## ⚠️ 설치 후 필수 단계 — 의존성 노드 설치
## ⚠️ Required step after install — install the dependency nodes

> **ComfyUI-Manager로 이 패키지를 설치하면 Python 패키지는 자동으로 설치되지만, 이 노드가 의존하는 다른 커스텀 노드 팩은 자동으로 설치되지 않습니다.** (Manager의 nightly/git 설치 경로에는 노드 팩을 자동 설치하는 기능이 없습니다.) 설치 직후 아래 스크립트를 **한 번** 실행한 뒤 ComfyUI를 재시작하세요. 실행하지 않으면 노드는 뜨지만 Face Redraw · Faceswap · ControlNet · RE-BG · Upscale · MiniMax H3 Reference 등 여러 모드가 로드에 실패합니다. 어떤 팩이 빠졌는지는 ComfyUI 시작 시 콘솔에 배너로 표시됩니다.
>
> **Windows:** 패키지 폴더의 `install_requirements.bat` 더블클릭
> **Mac / Linux:** `bash install_requirements.sh`
>
> 자세한 목록은 [필수 커스텀 노드](#필수-커스텀-노드) 섹션 참고.
>
> **업데이트:** ComfyUI-Manager에서 업데이트가 막히면 패키지 폴더의 `Node_Update.bat`을 **더블클릭**하세요(`git pull` 자동 실행, 설정·즐겨찾기는 그대로 유지, 핵심 팩 ComfyUI-TJ_NODE도 같이 업데이트). 끝나면 ComfyUI를 재시작하세요.
>
> ---
>
> **When you install this package via ComfyUI-Manager, the Python packages install automatically but the other custom-node packs this node depends on do NOT** (Manager's nightly/git install path has no mechanism for auto-installing node packs). Run the script below **once** right after install, then restart ComfyUI. Without it the node loads but several modes fail — Face Redraw, Faceswap, ControlNet, RE-BG, Upscale, MiniMax H3 Reference. The ComfyUI console prints a banner at startup listing exactly which packs are missing.
>
> **Windows:** double-click `install_requirements.bat` in the package folder
> **Mac / Linux:** `bash install_requirements.sh`
>
> See [Required Custom Nodes](#필수-커스텀-노드) for the full list.
>
> **Updating:** if ComfyUI-Manager blocks the update, **double-click** `Node_Update.bat` in the package folder (it runs `git pull` for you, keeps your settings and favorites, and also updates the core pack ComfyUI-TJ_NODE). Restart ComfyUI afterwards.

---

## 🌐 웹 버전 — AI ONE STUDIO
## 🌐 Web Version — AI ONE STUDIO

**[designloves2/AI-ONE-STUDIO](https://github.com/designloves2/AI-ONE-STUDIO)** — 이 커스텀 노드 패키지의 UI를 그대로 재현한 독립 웹 애플리케이션입니다. ComfyUI를 백엔드로 그대로 사용하며(Manager/노드 설치 불필요, ComfyUI 서버만 켜져 있으면 됨), 브라우저에서 ComfyUI 캔버스 없이 풀스크린 메뉴형 UI로 각 ONE STUDIO 툴을 바로 사용할 수 있습니다.

**[designloves2/AI-ONE-STUDIO](https://github.com/designloves2/AI-ONE-STUDIO)** — a standalone web app that reproduces this custom-node package's UI as-is. It runs against a plain ComfyUI server as its backend (no Manager or node install needed on the client side — just keep ComfyUI running), and lets you use every ONE STUDIO tool in a fullscreen, menu-driven UI in the browser, without the ComfyUI graph canvas.

<img width="240" height="480" alt="m6" src="https://github.com/user-attachments/assets/1ba815a1-f980-4ee9-9f6c-595cb0bec63b" />
<img width="240" height="480" alt="m3" src="https://github.com/user-attachments/assets/aaba6fa9-a61b-47b1-b1b6-5110d753aed6" />
<img width="240" height="480" alt="m2" src="https://github.com/user-attachments/assets/53358f5c-d3ba-4544-93dd-448de6f28b00" />
<img width="240" height="480" alt="m1" src="https://github.com/user-attachments/assets/12520cc6-150a-4102-849e-f44f59a4bef2" />
<img width="1280" height="800" alt="w1" src="https://github.com/user-attachments/assets/79374177-b812-45f8-b2e3-e2ad30271a6f" />

---

## 목차
## Table of Contents

1. [포함 노드](#포함-노드)
1. [Included Nodes](#포함-노드)
2. [설치 방법](#설치-방법)
2. [Installation](#설치-방법)
3. [필수 커스텀 노드](#필수-커스텀-노드)
3. [Required Custom Nodes](#필수-커스텀-노드)
4. [Image Studio ONE (TJ) — 기능 상세](#image-studio-one-tj--기능-상세)
4. [Image Studio ONE (TJ) — Feature Details](#image-studio-one-tj--기능-상세)
5. [MiniMax H3 ONE STUDIO — 기능 상세 🧪](#minimax-h3-one-studio--기능-상세-)
5. [MiniMax H3 ONE STUDIO — Feature Details 🧪](#minimax-h3-one-studio--기능-상세-)
6. [LTX 2.5 ONE STUDIO — 기능 상세 🧪](#ltx-25-one-studio--기능-상세-)
6. [LTX 2.5 ONE STUDIO — Feature Details 🧪](#ltx-25-one-studio--기능-상세-)
7. [MusicMaker ONE STUDIO — 기능 상세 🧪](#musicmaker-one-studio--기능-상세-)
7. [MusicMaker ONE STUDIO — Feature Details 🧪](#musicmaker-one-studio--기능-상세-)
8. [ITDA ONE STUDIO — 기능 상세](#itda-one-studio--기능-상세)
8. [ITDA ONE STUDIO — Feature Details](#itda-one-studio--기능-상세)
9. [Vertex Image ONE STUDIO — 기능 상세](#vertex-image-one-studio--기능-상세)
9. [Vertex Image ONE STUDIO — Feature Details](#vertex-image-one-studio--기능-상세)
10. [버그 수정 이력](#버그-수정-이력)
10. [Bug Fix History](#버그-수정-이력)
11. [감사의 말](#감사의-말-acknowledgements)
11. [Acknowledgements](#감사의-말-acknowledgements)
12. [라이선스](#라이선스)
12. [License](#라이선스)

---

## 포함 노드
## Included Nodes

| 노드 이름<br><sub>Node Name</sub>| 대상 모델<br><sub>Target Model</sub>| 지원 모드<br><sub>Supported Modes</sub>|
|---|---|---|
| **Image Studio ONE (TJ)** 🆕 | 이미지 모델 9종을 탭으로 통합: **생성** Krea 2 · Moss · Z-Image · Anima · SDXL / **편집** Qwen 2.1 · Ideogram 4.6 · Qwen 2511 · Flux 2 Klein<br><sub>All 9 image models in one tabbed node: **generate** Krea 2 · Moss · Z-Image · Anima · SDXL / **edit** Qwen 2.1 · Ideogram 4.6 · Qwen 2511 · Flux 2 Klein</sub>| 모델별 모드: T2I · I2I · Edit · Inpaint · Outpaint · ControlNet · Faceswap · ANGLE · POSE · IDENTITY · R2I · Upscale 등 (아래 모델별 상세 참고) · 통합 갤러리(All) · Send to · UPSCALE · Next Gen · Film Grain · Camera Prompt · Turbo · Node Skin<br><sub>per-model modes (T2I · I2I · Edit · Inpaint · Outpaint · ControlNet · Faceswap · ANGLE · POSE · IDENTITY · R2I · Upscale … see the per-model details below) · unified gallery (All) · Send to · UPSCALE · Next Gen · Film Grain · Camera Prompt · Turbo · Node Skin</sub>|
| **MiniMax H3 ONE STUDIO (TJ)** 🧪 | MiniMax H3 영상+오디오 생성 모델<br><sub>MiniMax H3 video + audio model</sub>| Text / First-Last / Reference · **클립 릴레이 + 자동 합본** · 라이브 프리뷰 · **Postprocess** · **Image Generator** · **Character Sheet** *(실험적 / Experimental)* |
| **LTX 2.5 ONE STUDIO (TJ)** 🆕🧪 | LTX 2.5 영상+오디오 (Lightricks)<br><sub>LTX 2.5 video + audio (Lightricks)</sub>| Text To Video · Image to Video (F/L) · **LTX Director**(세그먼트 타임라인) · 2단계 렌더 · Last Frame Chain · Postprocess · Asset<br><sub>Text To Video · Image to Video (F/L) · **LTX Director** (segment timeline) · two-stage render · Last Frame Chain · Postprocess · Asset</sub>|
| **MusicMaker ONE STUDIO (TJ)** 🆕🧪 | Ace-Step 1.5 · MiniMax Music 3 · YuE2 (음악 생성)<br><sub>Ace-Step 1.5 / MiniMax Music 3 / YuE2 music model</sub>| 노래 / 연주곡 · 3 엔진 · **Melody Editor(피아노롤 + MIDI 건반)** · **앨범 커버 복사/붙여넣기/업로드/갤러리** · **대기 큐** · 캡션·가사 LLM (로컬 / OpenRouter / TextGenerate / Connect Custom) · 태그가 박힌 파일<br><sub>song / instrumental · 3 engines · **Melody Editor (piano roll + MIDI keyboard)** · **album cover copy / paste / upload / gallery** · **generation queue** · caption+lyric LLM (local / OpenRouter / TextGenerate / Connect Custom) · tags embedded in the file</sub>|
| **ITDA ONE STUDIO (TJ)** 🆕 | 영상·오디오 스티치 타임라인 (ffmpeg)<br><sub>video / audio stitch timeline (ffmpeg)</sub>| 3-레인 타임라인 · 분할 / 그룹 / 스티치 / 스냅 · 웨이브폼 · Auto Stitch · 장면/비트 감지 · 내보내기 · H3 영상 갤러리·MusicMaker 플레이리스트에서 불러오기<br><sub>3-lane timeline · split / group / stitch / snap · waveforms · Auto Stitch · scene/beat detect · export · import from the H3 video gallery and MusicMaker playlist</sub>|
| **Vertex Image ONE STUDIO (TJ)** 🆕 | Google Vertex AI (Nano Banana) — 로컬 Vertex OpenAI Proxy 경유<br><sub>Google Vertex AI (Nano Banana) through the local Vertex OpenAI Proxy</sub>| 채팅식 이미지 생성·수정 · 참조 이미지 최대 14장 · 갤러리 · Continue from this<br><sub>chat-style image generation and editing · up to 14 reference images · gallery · Continue from this</sub>|

> **언어 지원**: 모든 노드의 Settings에서 한국어 / English 전환 가능
> **Language Support**: Korean / English can be selected in Settings for every node

> **🔗 PromptDB 파이프 연동 (TJ_NODE)**: 모든 ONE STUDIO 노드에 `pipe` 입력이 있어, [`ComfyUI-TJ_NODE`](https://github.com/designloves2/ComfyUI-TJ_NODE)의 **`PromptDBLoader(TJ)`** 에서 고른 기록을 **소켓 하나로** 받아 **생성 시점에 적용**합니다. 적용 필드: 프롬프트(pos/neg) · seed · steps · cfg · sampler · scheduler. **모델은 파이프에서 적용하지 않고 각 노드가 자기 설정 모델을 사용**합니다(노드마다 필요한 모델 계열이 달라서). 파이프에 있는 값만 오버라이드하고 없는 값은 노드 설정을 그대로 쓰며, 노드 UI는 변경되지 않습니다. TJ_NODE 미설치 시 해당 소켓만 비활성이고 노드는 정상 동작합니다. (TJ_NODE v2.10.1+)
> **🔗 PromptDB pipe (TJ_NODE)**: every ONE STUDIO node has a `pipe` input that receives a selected record from **`PromptDBLoader(TJ)`** and applies it **at generation time** — prompt (pos/neg), seed, steps, cfg, sampler, scheduler. **The model is NOT taken from the pipe**; each node keeps its own configured model (different nodes need different model families). Only fields present in the pipe override the node's settings, the rest keep the node's own values, and the node UI is never changed. No hard dependency: if TJ_NODE isn't installed the socket is simply inactive. (TJ_NODE v2.10.1+)

>
> **프롬프트 DB 연동 · 저장 정리 (이미지 노드 7종)**
> - **`pipe`** (표시 이름 "PDBLoader pipe"): `PromptDBLoader(TJ)`의 선택 기록으로 프롬프트(pos/neg) · seed · steps · cfg · sampler · scheduler를 덮어씁니다. 내부 이름은 `pipe` 그대로라 저장된 워크플로우와 호환됩니다.
> - **`prompt_override`**: 연결하면 노드의 프롬프트를 **통째로 대체**하며 pipe의 프롬프트보다 우선합니다. `PromptDBLoader(TJ)`(선택 행의 positive prompt), 일반 텍스트 노드, Reroute 경유 모두 읽습니다.
> - **출력 `prompt` · `settings`**: 생성 뒤 실제로 쓰인 프롬프트(문자열)와 설정(JSON)을 내보냅니다. `settings` JSON 키: `model`, `seed`, `steps`, `cfg`, `sampler`, `scheduler`, `positive_prompt`, `negative_prompt`. 값은 pipe · `prompt_override`가 적용된 **실제 제출 그래프**에서 읽습니다.
> - **저장**: `settings`를 `PromptDBSave(TJ)`의 JSON 입력(`json_input`)에 연결하면 DB로 저장됩니다(키 대응: `model` → `model_name`, `sampler` → `sampler_name`). `json_input`이 있는 TJ_NODE 버전이 필요합니다.
>
> **PromptDB hookup and saving (the 7 image nodes)**
> - **`pipe`** (shown as "PDBLoader pipe"): a `PromptDBLoader(TJ)` record overrides the prompt (pos/neg), seed, steps, cfg, sampler and scheduler. The internal name stays `pipe`, so saved workflows keep working.
> - **`prompt_override`**: when connected it **replaces the node's prompt outright** and wins over the pipe's prompt. It reads a `PromptDBLoader(TJ)` (the selected row's positive prompt), any text node, or either through a Reroute.
> - **Outputs `prompt` and `settings`**: after a run they give the prompt that was really used (string) and the settings (JSON). `settings` keys: `model`, `seed`, `steps`, `cfg`, `sampler`, `scheduler`, `positive_prompt`, `negative_prompt`, read from the **graph actually submitted**, so pipe and `prompt_override` are included.
> - **Saving**: wire `settings` into `PromptDBSave(TJ)`'s JSON input (`json_input`) to store it in the DB (key mapping: `model` → `model_name`, `sampler` → `sampler_name`). Needs a TJ_NODE version that has `json_input`.
>
> ![PromptDBLoader(TJ) → Flux.2 Klein ONE STUDIO (TJ) pipe connection](docs/promptdb_pipe_connection.png)
> _`PromptDBLoader(TJ)`의 `pipe` 출력을 ONE STUDIO 노드의 `pipe` 입력에 연결한 예시 (Flux.2 Klein) / example `pipe` connection (Flux.2 Klein)_
>
> ![PromptDBLoader(TJ) selected row detail](docs/promptdb_pipe_row_detail.png)
> _선택된 기록의 상세 필드(model · seed · steps · cfg · sampler · scheduler · extra_settings · note) — model은 파이프로 전달되지 않음 / selected record's detail fields — model is not carried over the pipe_

---

## 설치 방법
## Installation

### ComfyUI Manager (권장)
### ComfyUI Manager (recommended)

ComfyUI Manager → Install Custom Nodes → `ComfyUI-TJ_NODE_STUDIO_ONE` 검색 후 설치
ComfyUI Manager → Install Custom Nodes → `ComfyUI-TJ_NODE_STUDIO_ONE` search and install

### 수동 설치
### Manual Installation

```bash
cd ComfyUI/custom_nodes
git clone https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE.git
```

ComfyUI를 재시작하면 Add Node 메뉴에서 모든 노드를 찾을 수 있습니다.
ComfyUI After restarting all nodes will be available in the Add Node menu.

---

## 필수 커스텀 노드
## Required Custom Nodes

> **아래 노드들을 수동으로 설치하기 번거롭다면 자동 설치 스크립트를 사용하세요.**
> **Use the automatic installation script if installing the nodes below manually is inconvenient..**

### ⚡ 자동 설치 (권장)
### ⚡ Automatic Installation (recommended)

이 패키지 폴더 안에 포함된 스크립트를 실행하면 필수 노드를 한 번에 설치합니다.
Run the script included in this package folder to install all required nodes at once..

**Windows:**
```
install_requirements.bat  ← 더블클릭으로 실행
```

**Mac / Linux:**
```bash
chmod +x install_requirements.sh
./install_requirements.sh
```

- 이미 설치된 노드는 자동으로 건너뜁니다
- Already installed nodes are skipped automatically
- `requirements.txt`가 있는 노드는 pip install까지 자동 처리
- `requirements.txt`Nodes with requirements.txt are automatically processed through pip install
- 완료 후 ComfyUI를 재시작하면 모든 노드가 로드됩니다
- Restart ComfyUI after completion to load all nodes

### 수동 설치 목록
### Manual Installation List

| 노드<br><sub>Node</sub>| 용도<br><sub>Purpose</sub>| 필수 대상<br><sub>Required For</sub>|
|---|---|---|
| [ComfyUI-Impact-Pack](https://github.com/ltdrdata/ComfyUI-Impact-Pack) | FaceDetailer — 얼굴 감지·재생성·블렌드 핵심 엔진<br><sub>FaceDetailer — core engine for face detection, regeneration, and blending</sub>| Z-Image Face Redraw |
| [ComfyUI-Impact-Subpack](https://github.com/ltdrdata/ComfyUI-Impact-Subpack) | Impact Pack 필수 서브팩 (함께 설치 필요)<br><sub>Impact Pack required subpack (must be installed together)</sub>| Z-Image Face Redraw |
| [ComfyUI-KJNodes](https://github.com/kijai/ComfyUI-KJNodes) | FluxKVCache · ImagePadKJ · FluxKontext 관련 노드<br><sub>FluxKVCache · ImagePadKJ · FluxKontext related nodes</sub>| Klein · QE2511 |
| [ComfyUI-GGUF](https://github.com/city96/ComfyUI-GGUF) | GGUF 형식 모델 로딩<br><sub>GGUF format model loading</sub>| 선택 (GGUF 사용 시)<br><sub>selection (GGUF when used)</sub>|
| [ComfyUI_FaceAnalysis](https://github.com/cubiq/ComfyUI_FaceAnalysis) | Faceswap 모드 얼굴 감지<br><sub>Faceswap mode face detection</sub>| Klein · QE2511 Faceswap |
| [ComfyUI-RMBG](https://github.com/1038lab/ComfyUI-RMBG) | 배경 제거<br><sub>background removal</sub>| Z-Image RE-BG |
| [comfyui_controlnet_aux](https://github.com/Fannovel16/comfyui_controlnet_aux) | ControlNet 전처리기 (depth/canny)<br><sub>ControlNet preprocessor (depth/canny)</sub>| Z-Image ControlNet · Krea2 ControlNet 🧪 |
| [ComfyUI-SeedVR2](https://github.com/numz/ComfyUI-SeedVR2_VideoUpscaler) | SeedVR2 AI 업스케일 노드<br><sub>SeedVR2 AI upscaling node</sub>| 전체 노드 Upscale 모드<br><sub>Upscale mode for all nodes</sub>|
| [comfyui-krea2-controlnet](https://github.com/facok/comfyui-krea2-controlnet) 🧪 | Krea2 Control LoRA (depth)<br><sub>Krea2 Control LoRA (depth)</sub>| Krea2 ControlNet Depth |
| [comfyui-krea2edit](https://github.com/lbouaraba/comfyui-krea2edit) 🧪 | Krea2 in-context 편집<br><sub>Krea2 in-context edit</sub>| Krea2 IDENTITY |
| [comfyui-krea2-efficient-edit](https://github.com/BenDLH/comfyui-krea2-efficient-edit) | Krea2 부분 편집<br><sub>Krea2 region edit</sub>| Krea2 EDIT |
| [ComfyUI-NK2E](https://github.com/Nynxz/ComfyUI-NK2E) 🧪 | Krea2 NK2E in-context (canny)<br><sub>Krea2 NK2E in-context (canny)</sub>| Krea2 ControlNet Canny |
| [ComfyUI-MiniMaxH3-FirstBlockCache](https://github.com/duckyshell/ComfyUI-MiniMaxH3-FirstBlockCache) 🧪 | 스텝 재사용 캐시<br><sub>step-reuse cache</sub>| MiniMax H3 (선택)<br><sub>optional</sub>|
| [ComfyUI-PlagueKind-Nodes](https://github.com/PlagueKind/ComfyUI-PlagueKind-Nodes) 🧪 | H3 SLA Attention (블록-스파스)<br><sub>H3 SLA Attention (block-sparse)</sub>| MiniMax H3 (선택)<br><sub>optional</sub>|
| [ComfyUI-sol-attn](https://github.com/designloves2/ComfyUI-sol-attn) 🧪 | H3 전용 Sol 어텐션 · Fused Modulation<br><sub>H3-specific Sol attention + AdaLN fusion</sub>| MiniMax H3 (선택)<br><sub>optional</sub>|
| [ComfyUI-SolAttn_triton](https://github.com/kijai/ComfyUI-SolAttn_triton) 🧪 | SolAttn 가속<br><sub>SolAttn acceleration</sub>| MiniMax H3 Accel=SolAttn (기본값)<br><sub>default</sub>|
| [ComfyUI-Spectrum-MiniMax-H3](https://github.com/xmarre/ComfyUI-Spectrum-MiniMax-H3) 🧪 | Spectrum 가속<br><sub>Spectrum acceleration</sub>| MiniMax H3 Accel=Spectrum |
| [ComfyUI-VideoHelperSuite](https://github.com/Kosinkadink/ComfyUI-VideoHelperSuite) 🧪 | 레퍼런스 **비디오** 입력<br><sub>reference video inputs</sub>| MiniMax H3 Reference 모드<br><sub>Reference mode</sub>|
| [Nvidia RTX Nodes](https://github.com/Comfy-Org/Nvidia_RTX_Nodes_ComfyUI) 🧪 | RTX Video Super Resolution | MiniMax H3 Upscale=RTX VSR |
| [ComfyUI-FlashVSR_Ultra_Fast](https://github.com/lihaoyun6/ComfyUI-FlashVSR_Ultra_Fast) 🧪 | 타일 기반 디퓨전 VSR<br><sub>tiled diffusion video super-resolution</sub>| MiniMax H3 Upscale=FlashVSR VSR (좌측 패널 · 갤러리)<br><sub>left panel + gallery</sub>|
| [ComfyUI-ReCaVSR](https://github.com/PedroMarinhoDev/ComfyUI-ReCaVSR) 🆕 | 원스텝 스트리밍 비디오 초해상도(Wan2.2 기반) · 모델 파일은 `models/recavsr/`<br><sub>one-step streaming video super-resolution (Wan2.2 based) · model files in `models/recavsr/`</sub>| MiniMax H3 Upscale / Postprocess = ReCaVSR<br><sub>left panel + Postprocess</sub>|
| [ComfyUI-TaoMate-RefVSR](https://github.com/1Kynx/ComfyUI-TaoMate-RefVSR) 🆕 | 레퍼런스 기반 H3 영상 업스케일 · LoRA와 업샘플러는 직접 받아 `models/loras` · `models/latent_upscale_models`에<br><sub>reference-guided H3 video upscale · put the LoRA in `models/loras` and the upsampler in `models/latent_upscale_models`</sub>| MiniMax H3 Upscale / Postprocess = TaoMate-RefVSR |
| [ComfyUI-H3-CrispVAE](https://github.com/dheeai/ComfyUI-H3-CrispVAE) 🆕 | 빠른 H3 영상 디코더(기본값) · 모델은 직접 받아 `models/vae`에<br><sub>fast H3 video decoder (default) · put the model in `models/vae`</sub>| MiniMax H3 (선택)<br><sub>optional</sub>|
| [ComfyUI-MiniMaxH3Mod](https://github.com/Luisacaotica/ComfyUI-MiniMaxH3Mod) 🆕 | 저장해 둔 이미지·영상·소리 레퍼런스(RefMod)를 H3 레퍼런스 경로에 얹는 노드 · 파일은 `models/refmods/`<br><sub>reusable saved image / video / audio references (RefMod) added to the H3 reference path · files in `models/refmods/`</sub>| MiniMax H3 Reference 모드의 **RefMod** 켜기/끄기 + Asset 탭 **Mods**(등록·삭제)<br><sub>Reference mode **RefMod** ON/OFF + Asset tab **Mods** (register / delete)</sub>|
| [AnyFlow2](https://github.com/NVlabs/AnyFlow/tree/anyflow2-comfyui) 🆕 | NVIDIA 4스텝 Turbo LoRA 노드 · 설치 폴더 `AnyFlow2` · LoRA `.pt`는 직접 받아 `models/loras`에<br><sub>NVIDIA 4-step turbo LoRA nodes · folder `AnyFlow2` · put the LoRA `.pt` files in `models/loras`</sub>| MiniMax H3 Turbo=AnyFlow2 |
| [ComfyUI-Fizgig-H3-Still](https://github.com/shootthesound/ComfyUI-Fizgig-H3-Still) 🧪 | 진짜 1프레임 H3 latent · 줄무늬 없는 디코드<br><sub>true single-frame H3 latent + banding-free decode</sub>| MiniMax H3 Image Generator Latent=Use Fizgig Latent<br><sub>(선택 · optional)</sub>|
| [JK-AceStep-Nodes](https://github.com/jeankassio/JK-AceStep-Nodes) 🧪 | JKASS 품질 샘플러 (`jkass_quality`)<br><sub>JKASS quality sampler</sub>| MusicMaker Ace-Step 엔진<br><sub>MusicMaker Ace-Step engine</sub>|
| [ComfyUI-Openrouter_node](https://github.com/gabe-init/ComfyUI-Openrouter_node) | OpenRouter LLM 키 저장소<br><sub>OpenRouter LLM key store</sub>| MusicMaker · 이미지 노드 · H3 의 OpenRouter LLM 백엔드 (선택)<br><sub>optional — OpenRouter LLM backend for MusicMaker / image nodes / H3</sub>|
| [ComfyUI-VFI](https://github.com/GACLove/ComfyUI-VFI) 🧪 | RIFE 프레임 보간 (`RIFEInterpolation`)<br><sub>RIFE frame interpolation</sub>| 갤러리 "Interpolate a finished clip" 후처리 (선택)<br><sub>gallery "Interpolate a finished clip" post-process (optional)</sub>|
| [H3-Optimizations](https://github.com/Zironic/H3-Optimizations) 🧪 | VRAM 최적화 · H3 Sparse Attention<br><sub>VRAM optimizer + H3 Sparse Attention</sub>| MiniMax H3 (선택)<br><sub>optional</sub>|
| [ComfyUI-VOSR2](https://github.com/ylchen333/ComfyUI-VOSR2) 🧪 | 1스텝 이미지 초해상 (모델 ~7 GB는 첫 실행 때 `models/vosr2`로 자동 다운로드)<br><sub>one-step image super-resolution (the ~7 GB model downloads itself into `models/vosr2` on first run)</sub>| 모든 이미지 노드 UPSCALE 탭의 VOSR2<br><sub>VOSR2 in the UPSCALE tab of every image node</sub>|
| [ComfyUI-H3-FaceRefine](https://github.com/Carasibana/ComfyUI-H3-FaceRefine) 🧪 | 얼굴 추적·크롭·프레임별 디노이즈·스티치<br><sub>face track / crop / per-frame denoise / stitch</sub>| MiniMax H3 Face Refine MMH3 (선택)<br><sub>optional</sub>|
| [ComfyUI-H3-FaceRefine-Plus](https://github.com/AnniCodex/ComfyUI-H3-FaceRefine-Plus) 🆕 | 보정한 얼굴 붙이기(색 · 떨림 · 선명도). 위 FaceRefine도 함께 필요<br><sub>puts the refined face back (color, wobble, sharpness); needs FaceRefine above as well</sub>| MiniMax H3 Face Refine MMH3 (선택)<br><sub>optional</sub>|
| [Comfyui_Minimax_h3_latent_Upscaler](https://github.com/LBH-123-AI/Comfyui_Minimax_h3_latent_Upscaler) 🧪 | H3 latent 3D 업스케일 (`MinimaxH3LatentUpscaler3D`)<br><sub>H3 3D latent upscaler</sub>| MiniMax H3 7+1 하이레스 · Image Generator<br><sub>7+1 hi-res finish / Image Generator</sub>|
| [H3-Latent-Upscale-Tiled-TJ-](https://github.com/designloves2/H3-Latent-Upscale-Tiled-TJ-) 🧪 | H3 Latent Upscale Tiled (TJ) (`TJLatentUpscaleTiledMP`) — 별도 설치되는 팩. [ComfyUI-Kimchy-Minimax-H3-Suite](https://github.com/AI-KIMCHY/ComfyUI-Kimchy-Minimax-H3-Suite)(Copyright 2026 Kimchy, [Apache License 2.0](https://github.com/AI-KIMCHY/ComfyUI-Kimchy-Minimax-H3-Suite/blob/main/LICENSE))를 수정한 사본이며 큰 해상도 device 오류를 고쳤습니다. Studio One은 이 노드를 의존성으로 호출만 합니다<br><sub>H3 Latent Upscale Tiled (TJ) — separate pack, a modified copy of the Kimchy suite (Apache-2.0), called as a dependency only.</sub> |

---

## Image Studio ONE (TJ) — 기능 상세
## Image Studio ONE (TJ) — Feature Details

이미지 모델 9개를 위쪽 탭으로 바꿔 쓰는 노드 하나입니다. 탭 순서: **이미지 생성** Krea 2 · Moss · Z-Image · Anima · SDXL / **이미지 편집** Qwen 2.1 · Ideogram 4.6 · Qwen 2511 · Flux 2 Klein. 모델마다 자기 모드·설정·LoRA·갤러리를 그대로 가지며, 마지막으로 생성한 모델의 이미지가 노드 출력(`image` · `prompt` · `settings`)으로 나갑니다. 예전 단일 노드 8종은 노드 목록에서 숨겨졌고(기존 워크플로는 그대로 열림) 이 노드 하나만 나옵니다.
One node with a tab per image model. Tab order: **Image Generation** Krea 2 · Moss · Z-Image · Anima · SDXL / **Image Editing** Qwen 2.1 · Ideogram 4.6 · Qwen 2511 · Flux 2 Klein. Every model keeps its own modes, settings, LoRAs and gallery; the picture of the model that generated last goes to the node outputs (`image` · `prompt` · `settings`). The old single nodes are hidden from the node list (existing workflows still open); only this node shows up.

### 노드 위쪽 · 아래쪽 기능
### What the node itself adds

| 기능<br><sub>Feature</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **⚙ Settings** | 누르면 지금 보고 있는 모델의 설정 창이 바로 열립니다. 위쪽 탭 줄은 `[모델 9개] LLM · Translation · Common · OUTPUT · NODE SKIN`입니다. **Common**은 언어·모델 오버라이드·RunningHub 같은 공통 설정, **OUTPUT**은 모든 모델의 저장 폴더를 한곳에서 고칩니다. **Save Current Setting**으로 저장하며, 저장하지 않은 변경이 있으면 닫거나 다른 탭으로 갈 때 물어봅니다.<br><sub>opens the settings of the model you are on, straight away. The tab strip is `[9 models] LLM · Translation · Common · OUTPUT · NODE SKIN`. **Common** holds shared settings (language, model override, RunningHub); **OUTPUT** edits every save folder in one place. Save with **Save Current Setting**; with unsaved changes it asks before closing or switching.</sub>|
| **🖼 Gallery → All** | 맨 앞 **All** 탭은 모든 모델과 UPSCALE의 그림을 시간순으로 한 목록에 모읍니다(모델 배지 · 모델 필터 · Load more). 그림을 누르면 그 모델 탭으로 이동해 그 모델 갤러리 뷰어에서 열립니다(Reuse · Send to 사용). 나머지 탭은 모델별 갤러리입니다.<br><sub>the first **All** tab lists the pictures of every model and UPSCALE by time (model badge · model filter · Load more). Clicking one jumps to that model's tab and opens it in the model's gallery viewer (Reuse · Send to work). The other tabs are the per-model galleries.</sub>|
| **➡ Send to** | 미리보기 아래의 **모델 드롭다운 + 기능 드롭다운 + Send**. 지금 화면의 그림을 9개 모델의 어느 모드나 UPSCALE로 보냅니다(갤러리 뷰어 안에서도 같은 방식).<br><sub>**model dropdown + function dropdown + Send** under the preview. Sends the picture on screen to any mode of any of the 9 models, or to UPSCALE (the gallery viewer has the same control).</sub>|
| **미리보기 크기 핸들**<br><sub>Preview resize handle</sub>| 미리보기 아래 핸들을 끌어 높이를 줄이면 프롬프트 칸이 그만큼 커집니다(모든 모델 공통으로 기억).<br><sub>drag the handle under the preview to shorten it; the prompt box grows by the same amount (remembered for every model).</sub>|
| **Node Skin** | 이 노드 전용 프레임·탭 줄 색(`image_studio`). 모델 안쪽은 각 모델의 Node Skin을 따릅니다.<br><sub>node-specific frame and tab-strip colours (`image_studio`); the inside of each model follows that model's own Node Skin.</sub>|
| **Stop** | 내가 시작한 작업만 멈춥니다(다른 앱이나 탭의 작업은 그대로). 강화·번역 중에도 듣습니다.<br><sub>ends only the job you started (jobs of other apps or tabs keep running); works during Prompt Enhance and translation too.</sub>|
| **UPSCALE 탭**<br><sub>UPSCALE tab</sub>| 모델과 별개인 업스케일 전용 탭: **Kandinsky**(x2 / x4) · **VOSR** · **SeedVR2**. 방식마다 결과를 따로 보관해 같은 자리에서 비교할 수 있고, 결과는 `output/one_upscale`과 전용 갤러리에 저장됩니다. SDXL의 ESRGAN · Refiner만 SDXL 모델 안에 남아 있습니다.<br><sub>one place for upscaling, separate from the models: **Kandinsky** (x2 / x4) · **VOSR** · **SeedVR2**. Each method keeps its own result so you can compare the same spot; results go to `output/one_upscale` with their own gallery. Only SDXL's ESRGAN and Refiner stay inside SDXL.</sub>|
| **⏭ Next Gen** | 생성 중에 설정을 바꿔 다음 작업으로 쌓습니다. 모든 모델과 UPSCALE이 대기열 하나를 같이 쓰고, 결과는 시작한 탭에 남습니다. 대기열은 디스크에 저장되어 새로고침·재시작 뒤 이어집니다. **Stop**은 일시정지, **▶ 이어서 진행**은 계속, **Clear all**은 비우기. MiniMax H3와 LTX 2.5에도 같은 방식의 대기열이 있습니다.<br><sub>queue the next job while one is running. All models and UPSCALE share one queue and each result stays on the tab it came from. It is kept on disk and carries on after a reload or restart. **Stop** pauses, **▶ 이어서 진행** continues, **Clear all** empties it. MiniMax H3 and LTX 2.5 have their own queue that works the same way.</sub>|
| **🗑 Free memory** | 모든 모델을 VRAM·RAM에서 내리고 ComfyUI 캐시를 비운 뒤, 전후 사용량을 보여 줍니다. 생성이나 로컬 LLM이 도는 중이면 끝난 뒤 비웁니다. H3 · LTX 2.5 · MusicMaker · ITDA에도 있습니다.<br><sub>unloads every model from VRAM and RAM, clears ComfyUI's cache and shows the memory in use before and after. During a job or a local LLM call it runs when that ends. Also in H3, LTX 2.5, MusicMaker and ITDA.</sub>|
| **⛶** | 노드를 브라우저 창 전체로 엽니다(H3에도 있음).<br><sub>opens the node over the whole browser window (H3 has it too).</sub>|

---

### Krea 2 — 기능 상세
### Krea 2 — Feature Details

#### 지원 모드
#### Supported Modes

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **T2I** | 텍스트로 이미지 생성 (+ ControlNet depth/canny 🧪)<br><sub>generate an image from text (+ ControlNet depth/canny 🧪)</sub>|
| **I2I** | 소스 이미지 기반 변형 생성 (+ ControlNet depth/canny 🧪)<br><sub>source image-based transformation (+ ControlNet depth/canny 🧪)</sub>|
| **EDIT** | 지시문으로 바뀌는 영역만 다시 그림, 나머지는 원본 유지 (로컬 전용)<br><sub>instruction edit that redraws only the changed region (local only)</sub>|
| **IDENTITY** 🧪 | 지시문 기반 인물 정체성/외형 편집<br><sub>instruction-based identity / appearance editing</sub>|

#### 필수 모델
#### Required Models

| 종류<br><sub>Type</sub>| 경로<br><sub>Path</sub>| 다운로드<br><sub>Download</sub>|
|---|---|---|
| Diffusion Model | `models/diffusion_models/` | [Comfy-Org Krea2](https://huggingface.co/Comfy-Org/Krea-2/tree/main/diffusion_models) |
| Text Encoder | `models/text_encoders/` | [Comfy-Org Krea2](https://huggingface.co/Comfy-Org/Krea-2/tree/main/text_encoders) |
| VAE | `models/vae/` | [Comfy-Org Krea2](https://huggingface.co/Comfy-Org/Krea-2/tree/main/vae) |

#### 🧪 IDENTITY · ControlNet (depth / canny) — 실험적 기능
#### 🧪 IDENTITY · ControlNet (depth / canny) — Experimental Features

> ⚠️ **실험적 기능 · 오류 가능성 있음 (Experimental — may produce errors or unexpected results)**  
> IDENTITY 탭과 ControlNet(depth/canny)은 외부 커스텀 노드 + 별도 LoRA에 의존하는 실험적 기능입니다. 결과 품질이 일정하지 않을 수 있고, 노드/모델 미설치 시 생성이 실패합니다. depth·canny는 **LoRA 기반**이라 픽셀 단위로 정확하지 않습니다.  
> The IDENTITY tab and ControlNet (depth/canny) are experimental and depend on external custom nodes + separate LoRAs. Output quality can be inconsistent, and generation fails if the required nodes/models are missing. Because depth/canny are **LoRA-based**, they are not pixel-accurate.
>
> - **Depth** = 전체 구도·프레이밍·스케일을 잡음(세밀한 포즈는 느슨) / captures overall composition·framing·scale (loose on fine pose)  
> - **Canny** = 윤곽선을 정확히 고정해 포즈·얼굴 방향·실루엣 재현 / locks contours for faithful pose·face-direction·silhouette

**필수 커스텀 노드 (Required custom nodes)**

| 노드<br><sub>Node</sub>| 기능<br><sub>Used for</sub>|
|---|---|
| [comfyui-krea2edit](https://github.com/lbouaraba/comfyui-krea2edit) | IDENTITY (`Krea2EditModelPatch` · `Krea2EditGroundedEncode`) |
| [comfyui-krea2-efficient-edit](https://github.com/BenDLH/comfyui-krea2-efficient-edit) | EDIT (`Krea2EfficientEdit`) |
| [comfyui-krea2-controlnet](https://github.com/facok/comfyui-krea2-controlnet) | ControlNet **Depth** (`Krea2ControlLoRALoader` · `…ImageEncode` · `…Apply`) |
| [ComfyUI-NK2E](https://github.com/Nynxz/ComfyUI-NK2E) | ControlNet **Canny** (`NK2EInContextEditNode`) |
| [comfyui_controlnet_aux](https://github.com/Fannovel16/comfyui_controlnet_aux) | depth/canny 전처리기 (`DepthAnythingV2Preprocessor` · `CannyEdgePreprocessor`) |

**필수 LoRA / 모델 (Required LoRAs / models) — `models/loras/` 에 배치**

| 기능<br><sub>Feature</sub>| 파일<br><sub>File</sub>| 다운로드<br><sub>Download</sub>|
|---|---|---|
| IDENTITY · EDIT | `krea2_identity_edit_v1_2.safetensors` | [conradlocke/krea2-identity-edit](https://huggingface.co/conradlocke/krea2-identity-edit) |
| Depth ControlNet | depth control LoRA (예: `depth-control-lora.safetensors`) | [Patil/Krea-2-depth-controlnet](https://huggingface.co/Patil/Krea-2-depth-controlnet) |
| Canny ControlNet | NK2E canny LoRA (예: `NK2E-canny-v0.1.safetensors`) | [nynxz/NK2E](https://huggingface.co/nynxz/NK2E) |

> **Depth 전처리 모델 자동 다운로드**: depth 사용 시 `depth_anything_v2_vitl.pth`(Large, 권장)가 첫 실행에 `comfyui_controlnet_aux/ckpts/depth-anything/…` 로 자동 다운로드됩니다. (vitb/vits도 선택 가능. **vitg(Giant)는 저장소가 비공개라 지원 안 함.**)  
> **Depth preprocessor auto-download**: on first use, `depth_anything_v2_vitl.pth` (Large, recommended) is auto-downloaded to `comfyui_controlnet_aux/ckpts/depth-anything/…`. (vitb/vits selectable too. **vitg (Giant) is unsupported — its repo is gated.**)

**설정 방법 (Setup)**  
1. 위 커스텀 노드 설치 후 ComfyUI 재시작 / install the nodes above, restart ComfyUI  
2. LoRA 파일을 `models/loras/` 에 배치 / place the LoRA files in `models/loras/`  
3. ⚙ **Settings** 에서 IDENTITY LoRA, Depth/Canny Control LoRA **파일만 등록** / register only the LoRA **files** in Settings  
4. 조절값(strength·임계값·depth 모델·해상도 등)은 **사이드 메뉴 CONTROLNET 패널**에서 직접 조절 / adjust all tuning values in the **side-menu CONTROLNET panel**


---

### Moss — 기능 상세
### Moss — Feature Details

MOSS-Image(오픈 ~5B 텍스트→이미지 모델, 영·중 문자 렌더링과 레이아웃 제어).
MOSS-Image (open ~5B text-to-image model, strong English / Chinese text rendering and layout control).

#### 지원 모드
#### Supported Modes

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **T2I** | 텍스트 → 이미지<br><sub>text-to-image</sub>|
| **R2I (bboxes)** | 캔버스에 박스를 그려 각 박스를 오브젝트 또는 정확한 글자로 지정 → 순서대로 레이아웃 프롬프트로 만들어 생성<br><sub>draw boxes on a canvas, set each as an object or exact text, and generate from the resulting layout prompt</sub>|
| **I2I** | 소스 이미지 기반 변형. 왼쪽 맨 위 **Basic / Depth** 탭 — Depth는 MoGe 3로 깊이를 뽑아 color/depth control LoRA로 제어<br><sub>source-image variation; **Basic / Depth** tab on top of the left menu — Depth extracts depth with MoGe 3 and steers with the color/depth control LoRA</sub>|
| **EDIT** | 참조 이미지 최대 3장으로 편집 (edit LoRA)<br><sub>edit with up to 3 reference images (edit LoRA)</sub>|
| **INPAINT** | 마스크 영역 재생성<br><sub>regenerate a masked area</sub>|

#### 필수 모델
#### Required Models

| 종류<br><sub>Type</sub>| 경로<br><sub>Path</sub>| 파일 · 다운로드<br><sub>File · Download</sub>|
|---|---|---|
| Diffusion Model | `models/diffusion_models/` | `moss_image_sft_*` ([Comfy-Org/MOSS-Image](https://huggingface.co/Comfy-Org/MOSS-Image)) |
| Text Encoder | `models/text_encoders/` | `qwen3.5_9b_*` (CLIP type moss_image) |
| VAE | `models/vae/` | `flux2-vae` |
| Depth / Edit LoRA (선택)<br><sub>(optional)</sub>| `models/loras/` | `moss_image_color_depth_control` · `moss_image_edit_lora_rank_64_bf16` |
| MoGe 3 (I2I Depth) | `models/geometry_estimation/` | `moge_3_vitg_fp16` (Comfy-Org/MoGe) |

---

### Z-Image — 기능 상세
### Z-Image — Feature Details

#### 지원 모드
#### Supported Modes

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **T2I** | 텍스트 → 이미지 기본 생성<br><sub>basic text-to-image generation</sub>|
| **I2I** | 소스 이미지 기반 변형 생성<br><sub>source image-based transformation</sub>|
| **INPAINT** | 내장 마스크 에디터로 특정 영역만 재생성 (DifferentialDiffusion)<br><sub>regenerate only selected areas using the built-in mask editor (DifferentialDiffusion)</sub>|
| **OUTPAINT** | 이미지 캔버스 확장 후 빈 영역 인페인트<br><sub>extend the image canvas and inpaint empty areas</sub>|
| **RE-BG** | RMBG로 서브젝트 분리 → 배경 완전 재생성 (경계선 없음)<br><sub>RMBGseparate the subject with RMBG and completely regenerate the background (without boundary artifacts)</sub>|
| **CONTROLNET** | Depth / Canny / Pose / HED / MLSD 레퍼런스 가이드 생성<br><sub>Depth / Canny / Pose / HED / MLSD generate a reference guide</sub>|
| **FACE REDRAW** | 얼굴 자동 감지 → 크롭 → LoRA 재생성 → 원본에 블렌드<br><sub>automatically detect the face, crop it, regenerate with LoRA, and blend it into the original</sub>|

#### 필수 모델
#### Required Models

| 종류<br><sub>Type</sub>| 경로<br><sub>Path</sub>| 다운로드<br><sub>Download</sub>|
|---|---|---|
| Diffusion Model | `models/diffusion_models/` | [z_image_turbo_bf16](https://huggingface.co/Comfy-Org/z_image_turbo) |
| Text Encoder | `models/text_encoders/` | [qwen_3_4b](https://huggingface.co/Comfy-Org/z_image_turbo) |
| VAE | `models/vae/` | [ae.safetensors](https://huggingface.co/Comfy-Org/z_image_turbo) |
| ControlNet (선택)<br><sub>ControlNet (selection)</sub>| `models/controlnet/` | [Z-Image-Turbo-Fun-Controlnet-Union](https://huggingface.co/alibaba-pai/Z-Image-Turbo-Fun-Controlnet-Union) |


---

### Anima — 기능 상세
### Anima — Feature Details

Anima(ComfyUI 네이티브 2B 애니메이션풍 이미지 모델). 현실감은 일부러 낮은 모델입니다.
Anima (ComfyUI-native 2B anime-style image model); realism is intentionally weak.

#### 지원 모드
#### Supported Modes

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **T2I** | 텍스트 → 이미지 (Base 1.0 또는 Preview3)<br><sub>text-to-image (Base 1.0 or Preview3)</sub>|
| **Inpainting** | 인라인 마스크 페인터 + LLLite 인페인트 패치<br><sub>inline mask painter + LLLite inpainting patch</sub>|
| **Any Control to Image** | 참조 이미지를 가이드로 쓰는 LLLite 컨트롤<br><sub>LLLite control using a guide image</sub>|
| **Depth Control to Image** | Depth-Anything 3로 깊이를 뽑아 LLLite depth 컨트롤<br><sub>Depth-Anything 3 depth map → LLLite depth control</sub>|

**Turbo LoRA**: Base 1.0 위에 LoRA를 얹고 8스텝 / CFG 1로 바꿉니다(별도 체크포인트가 아님).
**Turbo LoRA**: a LoRA on top of Base 1.0 that switches sampling to 8 steps / CFG 1 (not a separate checkpoint).

#### 필수 모델
#### Required Models

| 파일<br><sub>File</sub>| 경로<br><sub>Path</sub>|
|---|---|
| `qwen_3_06b_base.safetensors` (텍스트 인코더) | `models/text_encoders/` |
| `qwen_image_vae.safetensors` | `models/vae/` |
| `anima-base-v1.0.safetensors` | `models/diffusion_models/` |
| `anima-preview3-base.safetensors` (선택, T2I 전용) | `models/diffusion_models/` |
| `anima-turbo-lora-v0.2.safetensors` (선택) | `models/loras/` |
| `anima-lllite-inpainting-v2` · `anima-lllite-any-test-like-v2` · `anima-lllite-depth-1` | `models/model_patches/` |
| `depth_anything_3_mono_large.safetensors` (Depth Control) | `models/geometry_estimation/` |

모델 출처: `circlestone-labs/Anima` · `circlestone-labs/Anima-Official-LoRAs` · `Comfy-Org/Anima-LLLite`.
Sources: `circlestone-labs/Anima` · `circlestone-labs/Anima-Official-LoRAs` · `Comfy-Org/Anima-LLLite`.

---

### SDXL 🧪 — 기능 상세
### SDXL 🧪 — Feature Details

> 🧪 **테스트 버전 (Test / Beta Version)**  
> SDXL ONE STUDIO는 현재 테스트 단계입니다. 핵심 기능은 동작하지만 UI 및 옵션이 향후 변경될 수 있습니다.  
> SDXL ONE STUDIO is currently in the test stage. Core features are functional, but the UI and options may change in future versions.

#### 지원 모드
#### Supported Modes

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **T2I** | 텍스트 → 이미지 기본 생성<br><sub>basic text-to-image generation</sub>|
| **I2I** | 소스 이미지 기반 변형 생성<br><sub>source image-based transformation</sub>|
| **INPAINT** | 내장 풀스크린 마스크 에디터 (줌 1x–32x · 팬 · 브러시/지우개) — VAEEncodeForInpaint로 완전 마스킹<br><sub>built-in full-screen mask editor (zoom 1x–32x · pan · brush/eraser) — fully masked with VAEEncodeForInpaint</sub>|
| **OUTPAINT** | 이미지 캔버스 확장 후 빈 영역 인페인트. 비교 슬라이더에서 패딩된 원본 미리보기 제공<br><sub>extend the image canvas and inpaint empty areas. padded original preview in compare slider</sub>|
| **UPSCALE** | ESRGAN AI 업스케일 (latent 확대 → Refiner KSampler 정제)<br><sub>ESRGAN AI upscale (latent upscale → Refiner KSampler refinement)</sub>|

#### 모델 로딩 방식
#### Model Loading Mode

SDXL ONE STUDIO는 Settings에서 두 가지 로딩 방식을 지원합니다.  
SDXL ONE STUDIO supports two model loading modes in Settings.

| 방식<br><sub>Mode</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **CKPT** | 단일 Checkpoint 파일 (`models/checkpoints/`) — 가장 간단한 방식<br><sub>single Checkpoint file (`models/checkpoints/`) — simplest setup</sub>|
| **Separate (UNET)** | UNET + DualCLIP(L/G) + VAE 분리 로딩 — GGUF·FP8 경량 모델 지원<br><sub>separate UNET + DualCLIP(L/G) + VAE loading — supports GGUF·FP8 lightweight models</sub>|

> **Refiner**: CKPT / Separate 방식 모두 별도 Refiner Checkpoint를 항상 설정할 수 있습니다. Refiner는 `CheckpointLoaderSimple`로 독립 로딩됩니다.  
> **Refiner**: In both CKPT and Separate modes, a separate Refiner Checkpoint can always be configured. The Refiner is loaded independently via `CheckpointLoaderSimple`.

#### 주요 기능
#### Key Features

| 기능<br><sub>Feature</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **📋 프롬프트 템플릿**<br><sub>📋 Prompt Template</sub>| 자주 쓰는 프롬프트 저장·불러오기 (Klein 공유 템플릿 DB 사용)<br><sub>save and load frequently used prompts (shared template DB with Klein)</sub>|
| **🔍 프롬프트 확대 편집**<br><sub>🔍 Prompt Expand Edit</sub>| 전체화면 편집 팝업. TJ_NODE 설치 시 ✨ Enhance · 🖼 Image→Prompt 자동 활성화<br><sub>fullscreen edit popup. TJ_NODE install enables ✨ Enhance · 🖼 Image→Prompt</sub>|
| **CKPT ↔ UNET 표시기**<br><sub>CKPT ↔ UNET Indicator</sub>| 현재 로딩 방식을 상단 배지로 표시. 방식 전환 시 즉시 업데이트<br><sub>display current loading mode as a top badge. Updates instantly on mode change</sub>|
| **⇌ 비교 슬라이더**<br><sub>⇌ Compare Slider</sub>| Outpaint: 패딩된 원본 vs 결과 / Inpaint: 원본 vs 마스킹 결과<br><sub>Outpaint: padded original vs result / Inpaint: original vs masked result</sub>|
| **마스크 에디터**<br><sub>Mask Editor</sub>| 팝업 풀스크린 에디터 — 줌·팬·브러시/지우개·크기 슬라이더 내장<br><sub>popup fullscreen editor — zoom · pan · brush/eraser · size slider built-in</sub>|

#### 필수 모델
#### Required Models

| 종류<br><sub>Type</sub>| 경로<br><sub>Path</sub>| 비고<br><sub>Notes</sub>|
|---|---|---|
| **SDXL Checkpoint** (CKPT 방식) | `models/checkpoints/` | 일반 SDXL .safetensors 파일<br><sub>standard SDXL .safetensors file</sub>|
| **SDXL UNET** (Separate 방식) | `models/diffusion_models/` | GGUF / FP8 경량 파일도 지원<br><sub>GGUF / FP8 lightweight files also supported</sub>|
| **CLIP-L** (Separate 방식) | `models/text_encoders/` | SDXL dual-encoder: clip_l<br><sub>SDXL dual-encoder: clip_l</sub>|
| **CLIP-G** (Separate 방식) | `models/text_encoders/` | SDXL dual-encoder: clip_g<br><sub>SDXL dual-encoder: clip_g</sub>|
| **VAE** (Separate 방식) | `models/vae/` | sdxl_vae.safetensors 등<br><sub>sdxl_vae.safetensors etc.</sub>|
| **Refiner Checkpoint** (선택)<br><sub>Refiner Checkpoint (optional)</sub>| `models/checkpoints/` | SDXL-Refiner 계열 모델<br><sub>SDXL-Refiner series model</sub>|
| **ESRGAN Upscale** (Upscale 시 필수)<br><sub>ESRGAN Upscale (required for Upscale)</sub>| `models/upscale_models/` | 4x-UltraSharp 등<br><sub>4x-UltraSharp etc.</sub>|


---

### Qwen 2.1 — 기능 상세
### Qwen 2.1 — Feature Details

Qwen Image 2.1 모델 계열. 2511의 구성(T2I · I2I · Edit · Inpaint)을 따르면서 마스크 없는 인라인 드로잉 도구(펜/선/원/사각형, 단축키, 오른쪽 클릭 지우개)를 씁니다.
The Qwen Image 2.1 model family. Follows the 2511 layout while using a mask-less inline drawing tool (pen / line / circle / rectangle, shortcuts, right-click eraser).

#### 지원 모드
#### Supported Modes

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **T2I** | 텍스트 → 이미지<br><sub>text-to-image</sub>|
| **I2I** | 소스 이미지 기반 변형 (Ref to Image: 참조 최대 10장)<br><sub>source-image variation (Ref to Image: up to 10 references)</sub>|
| **EDIT** | 텍스트로 편집, 이미지 최대 10장. **Folder Sequence(시험)** — 폴더의 그림을 차례로 같은 지시로 편집(원본 크기 유지, Limit 긴 변 px 초과만 축소)<br><sub>edit by text with up to 10 images. **Folder Sequence (trial)** — apply the same instruction to every picture of a folder (original size kept; only pictures above the Limit long-side px are shrunk)</sub>|
| **PAINT** | 인페인트 + Outpaint<br><sub>inpaint + outpaint</sub>|
| **POSE** | VNCCS PoseStudio LoRA와 SAM3D Body로 한 이미지의 포즈를 다른 캐릭터에게 옮김(비율 프리셋이 있는 크롭 도구 포함)<br><sub>move the pose of one picture onto another character with the VNCCS PoseStudio LoRA and SAM3D Body (crop tool with ratio presets)</sub>|
| **ANGLE** 🆕 | 한 이미지를 다른 카메라 위치(방향 · 높이 · 거리)에서 본 모습으로. Qwen 2511의 ANGLE과 같은 3D 화면<br><sub>one picture seen from another camera position (direction · height · distance), with the same 3D panel as Qwen 2511 ANGLE</sub>|

#### 필수 모델
#### Required Models

모델은 ⚙ Settings의 Model 탭에서 고릅니다: Diffusion Model → `models/diffusion_models/` · Text Encoder → `models/text_encoders/` · VAE → `models/vae/`. POSE는 `VNCCS_QI2_PoseStudioV1.1.safetensors`(`models/loras/`)와 `sam_3d_body_dinov3_bf16.safetensors`가 필요합니다. ANGLE은 `qwen-image-2.1-qma-camera-angles.safetensors`(`models/loras/`, [받는 곳](https://huggingface.co/gribbliest/qwen-image-2.1-qma-camera-angles))가 필요하고, 설정의 ANGLE 칸에서 고릅니다.
Pick the models in ⚙ Settings → Model: Diffusion Model → `models/diffusion_models/` · Text Encoder → `models/text_encoders/` · VAE → `models/vae/`. POSE needs `VNCCS_QI2_PoseStudioV1.1.safetensors` (`models/loras/`) and `sam_3d_body_dinov3_bf16.safetensors`. ANGLE needs `qwen-image-2.1-qma-camera-angles.safetensors` (`models/loras/`, [download](https://huggingface.co/gribbliest/qwen-image-2.1-qma-camera-angles)), picked in the ANGLE box of the settings.

---

### Qwen 2511 — 기능 상세
### Qwen 2511 — Feature Details

#### 지원 모드
#### Supported Modes

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **T2I** | 텍스트로 이미지 생성<br><sub>generate an image from text</sub>|
| **I2I** | 소스 이미지 기반 변형 생성<br><sub>source image-based transformation</sub>|
| **EDIT** | 텍스트 프롬프트로 이미지 편집. 원본 + 참조 이미지 최대 3장 지원<br><sub>edit images using a text prompt. supports the original plus up to three reference images</sub>|
| **PAINT** | 마스크 영역 인페인트. Outpaint(캔버스 확장) 포함<br><sub>inpaint masked areas. Outpaint(canvas expansion) included</sub>|
| **FACESWAP** | BFS LoRA를 활용한 얼굴 교체. 자동 기본 프롬프트 제공<br><sub>BFS LoRAface replacement using BFS LoRA. provides an automatic default prompt</sub>|
| **ANGLE** | 3D 씬에서 카메라 앵글(H/V/Z) 드래그 조절. Camera Angle LoRA는 ⚙ Settings에서 설정<br><sub>3D scene camera angle(H/V/Z) drag control. Camera Angle LoRAis configured in ⚙ Settings</sub>|

#### 필수 모델
#### Required Models

| 종류<br><sub>Type</sub>| 경로<br><sub>Path</sub>| 다운로드<br><sub>Download</sub>|
|---|---|---|
| Diffusion Model | `models/diffusion_models/` | [Comfy-Org QE2511](https://huggingface.co/Comfy-Org/Qwen-Image-Edit_ComfyUI/tree/main/split_files/diffusion_models) |
| Text Encoder | `models/text_encoders/` | [Comfy-Org QE2511](https://huggingface.co/Comfy-Org/Qwen-Image_ComfyUI/tree/main/split_files/text_encoders) |
| VAE | `models/vae/` | [Comfy-Org QE2511](https://huggingface.co/Comfy-Org/Qwen-Image_ComfyUI/tree/main/split_files/vae) |
| Lightning LoRA (선택)<br><sub>Lightning LoRA (selection)</sub>| `models/loras/` | [Qwen-Image-Edit-2511-Lightning](https://huggingface.co/lightx2v/Qwen-Image-Edit-2511-Lightning/tree/main) |
| Camera Angle LoRA (선택)<br><sub>Camera Angle LoRA (selection)</sub>| `models/loras/` | [Multi Angle LoRa](https://huggingface.co/fal/Qwen-Image-Edit-2511-Multiple-Angles-LoRA) |
| BFS LoRA (Faceswap 필수)<br><sub>BFS LoRA (Faceswap required)</sub>| `models/loras/` | [BFS-Best-Face-Swap](https://huggingface.co/Alissonerdx/BFS-Best-Face-Swap) |

> **내부 의존 노드**: `FluxKontextImageScale` · `TextEncodeQwenImageEditPlus` · `FluxKontextMultiReferenceLatentMethod` — ComfyUI-KJNodes에 포함
> **Internal Dependency Nodes**: `FluxKontextImageScale` · `TextEncodeQwenImageEditPlus` · `FluxKontextMultiReferenceLatentMethod` — ComfyUI-KJNodesincluded in


---

### Ideogram 4.6 — 기능 상세
### Ideogram 4.6 — Feature Details

이미지 편집 탭의 Qwen 2.1 다음에 있습니다. ComfyUI 코어의 Ideogram 노드를 쓰므로 최신 ComfyUI가 필요합니다.
Sits after Qwen 2.1. It runs on ComfyUI core Ideogram nodes, so a recent ComfyUI is required.

- **T2I** — 12 steps. **Layout (bbox)** 를 켜면 전체 화면 편집기에서 OBJECT/TEXT 박스와 색을 지정합니다. / Turn on **Layout (bbox)** to place OBJECT/TEXT boxes and colors in a full-screen editor.
- **EDIT** — 원본 + 참조 3장, Turbo(2 steps), Snapback(안 바꾼 부분 유지). / Source + 3 references, turbo, Snapback keeps untouched areas.
- **Magic Prompt** — ✨ Prompt Enhance와 Auto Prompt가 전용 LoRA로 JSON 프롬프트를 씁니다. / Prompt Enhance and Auto Prompt write the JSON prompt with the model's own LoRA.
- **EN / 한** — 프롬프트의 한글 번역 보기(읽기 전용). / Read-only Korean view of the prompt.
- **모델 / Models** — `diffusion_models/ideogram_4.6_int8_convrot`, `text_encoders/qwen3vl_8b_*`, `vae/flux2-vae`, `loras/…magic_prompt_lora…`, `loras/ideogram_4_turbotime_v1` (EDIT turbo)
- **라이선스 / License** — Ideogram 4.6 **Non-Commercial** ([ideogram-oss/ideogram4.6](https://github.com/ideogram-oss/ideogram4.6)). 상업적 사용 전에 확인하세요. / Check it before commercial use.

### Flux 2 Klein — 기능 상세
### Flux 2 Klein — Feature Details

#### 지원 모드
#### Supported Modes

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **T2I** | 텍스트 → 이미지 기본 생성<br><sub>basic text-to-image generation</sub>|
| **I2I** | 소스 이미지 기반 변형 생성<br><sub>source image-based transformation</sub>|
| **EDIT** | 레퍼런스 이미지 1~5장 기반 멀티 레퍼런스 편집<br><sub>multi-reference editing based on 1–5 reference images</sub>|
| **PAINT** | 내장 마스크 에디터로 특정 영역 재생성 + Outpaint 지원<br><sub>built-in mask editor regenerate selected areas with Outpaint support</sub>|
| **FACESWAP** | BFS 얼굴 LoRA를 사용한 얼굴 교체·재생성<br><sub>BFS face replacement and regeneration using a BFS face LoRA</sub>|

#### 필수 모델
#### Required Models

| 종류<br><sub>Type</sub>| 경로<br><sub>Path</sub>| 다운로드<br><sub>Download</sub>|
|---|---|---|
| Diffusion Model | `models/diffusion_models/` | [BFL FLUX.2 Collection](https://huggingface.co/collections/black-forest-labs/flux2) |
| Text Encoder (9B) | `models/text_encoders/` | [Comfy-Org 9B pack](https://huggingface.co/Comfy-Org/vae-text-encorder-for-flux-klein-9b) |
| Text Encoder (4B) | `models/text_encoders/` | [Comfy-Org 4B pack](https://huggingface.co/Comfy-Org/vae-text-encorder-for-flux-klein-4b) |
| VAE | `models/vae/` | [Comfy-Org 9B pack](https://huggingface.co/Comfy-Org/vae-text-encorder-for-flux-klein-9b) |
| BFS LoRA (Faceswap) | `models/loras/` | [BFS-Best-Face-Swap](https://huggingface.co/Alissonerdx/BFS-Best-Face-Swap) |

> **KV Cache**: 파일명에 `kv`가 포함된 모델은 자동으로 FluxKVCache 노드를 활성화합니다.
> **KV Cache**: Models whose filenames contain `kv` automatically FluxKVCache enable the node.

---

### 공통 기능 (이미지 모델 9개)
### Common Features (all 9 image models)

#### 프롬프트 줄
#### Prompt row

- **✨ Prompt Enhance · Refine · ✏ Prompt Edit · ⌨ Save Prompt · 📋 Prompt Preset · 🕘 History** — 메인 프롬프트 칸에서 바로 LLM으로 향상·다듬기·작성, 프리셋 저장/불러오기. **History**는 내가 입력한 원본만 기억합니다(LLM 결과 제외, 설정에서 개수 조절). 창 위쪽 탭으로 다른 모델이나 전체(All)의 기록도 불러옵니다.
- **✨ Prompt Enhance · Refine · ✏ Prompt Edit · ⌨ Save Prompt · 📋 Prompt Preset · 🕘 History** — enhance, refine or write with the LLM right from the main prompt box, save/load presets. **History** remembers only what you typed (not LLM output; the count is set in Settings); its tabs also show the other models or All.
- **Auto Enhance** — Generate 직전에 자동 향상. **EN / 한** 버튼 — 영어(모델로 가는 원문)와 한국어 보기를 오가며, 한국어만 고친 칸은 Generate 직전에 영어로 번역됩니다(노드별 "한글 번역 사용"으로 자동 번역만 끌 수 있음).
- **Auto Enhance** — enhance automatically right before Generate. **EN / 한** — switch between the English text (what the model gets) and the Korean view; a box edited only in Korean is translated to English right before Generate (the per-node "use Korean translation" switch turns off only the automatic translation).
- **job.json Download** — 현재 설정을 헤드리스 작업 파일로 저장.
- **job.json Download** — save the current setup as a headless job file.

#### 카메라 · 터보 · 에셋
#### Camera, Turbo, Assets

- **켜기/끄기 아이콘 줄** — SEED 위의 **Grain · Camera · Turbo** 아이콘(보라색 = 켜짐). 옵션은 아이콘 위로 펼쳐집니다. H3 영상 화면에는 **CodecOPSD**가 하나 더 있습니다.
- **Switch icons** — **Grain · Camera · Turbo** above SEED (purple = on); their options open above the icons. H3 video screens have a fourth, **CodecOPSD**.
- **Film Grain** — 생성 결과에 필름 그레인을 입힙니다(Amount · Size · Color · Lum bias · Noise). 이미 만든 그림은 갤러리의 **✨ Grain**으로 골라 한 번에 입히며, 원본은 그대로 두고 `_grain_` 파일을 새로 만듭니다. 로컬 전용. (ComfyUI-TJ_NODE v2.40.0 이상)
- **Film Grain** — adds grain to the result (Amount · Size · Color · Lum bias · Noise). For finished pictures use **✨ Grain** in the gallery: it keeps the originals and writes new `_grain_` files. Local only. (ComfyUI-TJ_NODE v2.40.0+)
- **Camera Prompt** — Camera 아이콘을 켜면 왼쪽 메뉴에 카메라 패널(앵글 호 · 높이 바 · 피사체 · 문장 수치 옵션)이 열리고, 카메라 문장이 프롬프트에 붙습니다. 업스케일·얼굴·ANGLE·POSE 같은 모드에서는 쓸 수 없습니다. (ComfyUI-TJ_NODE v2.36.0 이상 권장)
- **Camera Prompt** — the Camera icon opens a camera panel in the left menu (angle arc · height bar · subject · numbers in the sentence) and the camera sentence is added to the prompt. Not available where it makes no sense (upscale, face, ANGLE, POSE). (ComfyUI-TJ_NODE v2.36.0+ recommended)
- **Turbo Mode** — Settings → Model에서 Turbo LoRA · 강도 · **Steps with this LoRA**(기본 8)를 정해 두면 Turbo 아이콘으로 켜고 끕니다. 켜면 LoRA가 목록 맨 앞에 들어가고 스텝은 그 값, CFG는 1이 되며, 끄면 원래 값으로 돌아갑니다.
- **Turbo Mode** — pick a Turbo LoRA, its strength and **Steps with this LoRA** (default 8) in Settings → Model, then use the Turbo icon. While on, the LoRA goes in front of your list, steps take that value and CFG becomes 1; off restores your own values.
- **Asset 탭 · 📦 To Asset** — 입력 칸의 🖼 갤러리 창 왼쪽 위에 Asset Library(카테고리 · 검색, 이미지 에셋만). 결과는 📦 To Asset으로 에셋에 등록(이름 중복 경고, 태그·메모).
- **Asset tab · 📦 To Asset** — the 🖼 gallery window of an input box has the Asset Library at its top-left (categories · search, image assets only). Register a result with 📦 To Asset (duplicate-name warning, tags and notes).
- **Prompt/pipe Override · 출력** — `pipe`(PromptDBLoader) · `prompt_override` 입력, `image` · `prompt` · `settings` 출력은 [포함 노드](#포함-노드) 설명 참고.
- **Prompt/pipe Override · outputs** — the `pipe` (PromptDBLoader) and `prompt_override` inputs and the `image` · `prompt` · `settings` outputs are described under [Included Nodes](#included-nodes).

#### 설정 패널 (⚙ Settings)
#### Settings Panel (⚙ Settings)

- **Model** — Diffusion Model / Text Encoder / VAE 드롭다운 + 🔎 검색, **↻ Refresh Models**(ComfyUI 재시작 없이 새 파일 인식, 창으로 돌아오면 목록이 자동 갱신), Turbo LoRA, Negative Prompt, Prompt Suffix, 모델 오버라이드 슬롯(Primitive(String) 연결)
- **Model** — Diffusion Model / Text Encoder / VAE dropdowns + 🔎 search, **↻ Refresh Models** (new files are recognised without a restart; the lists refresh by themselves when you come back to the window), Turbo LoRA, Negative Prompt, Prompt Suffix, model override slots (connect a Primitive(String))
- **LLM** — 프롬프트 작성·향상용 LLM: 로컬 GGUF · ComfyUI Native · OpenRouter · Connect Custom(Ollama/LM Studio). 모델을 고르지 않으면 "모델을 선택하세요" 안내만 나오고 요청은 보내지 않습니다(숨은 기본 모델 없음). 로컬 GGUF의 컨텍스트(n_ctx)는 설정값이 최소이고 필요하면 자동으로 늘어납니다. 로컬 LLM이 도는 동안 생성은 대기하고, 생성 중에는 로컬 LLM이 거절됩니다(GPU 상호 배제). 아래 가운데의 실시간 줄에 모델·토큰 수가 보입니다.
- **LLM** — the LLM for writing/enhancing prompts: local GGUF · ComfyUI Native · OpenRouter · Connect Custom (Ollama / LM Studio). With no model chosen you only get a "pick a model" notice and nothing is sent (no hidden default model). The local GGUF context (n_ctx) is a minimum and grows automatically when needed. While a local LLM runs, generation waits, and a local LLM is refused during generation (GPU exclusion). The live line at the bottom centre shows model and token count.
- **Translation** — 번역 모델은 서버에 하나만 저장되어 모든 노드가 공유합니다. LLM · Translation 탭의 **Thinking** 스위치(기본 꺼짐)도 하나로 모든 LLM 호출에 적용됩니다.
- **Translation** — one translation model is stored on the server and shared by every node. The **Thinking** switch in the LLM and Translation tabs (off by default) is also one setting for every LLM call.
- **Node Skin** — 제목 · 노드 · 하이라이트 색과 세부 역할 색. 이름 붙인 스킨은 전체 노드가 공유.
- **Node Skin** — title · node · highlight colours and detailed role colours; a named skin is shared by all nodes.
- **언어 / Language** — 한국어 / English (새로고침 적용).
- **언어 / Language** — Korean / English (applied after a page refresh).

#### SeedVR2 Upscale 모델 (UPSCALE 탭)
#### SeedVR2 Upscale model (UPSCALE tab)

| 경로<br><sub>Path</sub>| 파일<br><sub>File</sub>| 다운로드<br><sub>Download</sub>|
|---|---|---|
| `models/SEEDVR2/` | DiT + VAE 모델<br><sub>DiT + VAE model</sub>| [SeedVR2-models](https://huggingface.co/numz/SeedVR2_comfyUI/tree/main) |

#### LoRA

- 최대 3개 LoRA 체인 (Faceswap 모드는 1개), ON/OFF 토글, Strength 0~2
- up to three LoRA chains (one in Faceswap mode), ON/OFF toggle, Strength 0–2
- `.safetensors` 헤더에서 트리거 워드 자동 추출 · LoRA 교체 시 새 트리거 워드로 갱신
- trigger words are read from the `.safetensors` header and refreshed when the LoRA changes

#### 갤러리 (🖼 Gallery)
#### Gallery (🖼 Gallery)

- 모델별 갤러리(무한 스크롤 · **Load All** · Grid / Masonry) + 맨 앞 **All** 탭. ★ 즐겨찾기 / 삭제 / 폴더 열기 / **Reuse** / **Send to**
- per-model galleries (infinite scroll · **Load All** · Grid / Masonry) plus the **All** tab. ★ favorite / delete / open folder / **Reuse** / **Send to**
- 왼쪽 폴더 트리: 서브 폴더 만들기 · 이름 변경 · 삭제(합치기 또는 휴지통) · 새로고침, 폭은 드래그. **Select → 📂 Move to…** 또는 타일을 폴더로 끌어 이동(메타·썸네일·즐겨찾기가 따라감)
- left folder tree: create / rename / delete (merge or Trash) / refresh sub-folders, drag its edge to resize. **Select → 📂 Move to…** or drag tiles onto a folder (metadata, thumbnails and favourites follow)
- **🧹 Tools** — 고아 메타·썸네일 정리 · 폴더 병합 · 휴지통(복원/비우기)
- **🧹 Tools** — clean orphan metadata/thumbnails · merge folders · Trash (restore / empty)
- **🔒 Privacy** — 켜면 가리기한 그림 타일이 목록에서 사라지고, 👁 Show로 다시 보입니다. 🔍 썸네일 크기 슬라이더, 눈 아이콘 ◍ 보임 / ◯ 숨김
- **🔒 Privacy** — when on, tiles you hid disappear from the list and 👁 Show brings them back. 🔍 thumbnail-size slider, eye icon ◍ visible / ◯ hidden
- 브라우저 창 전체를 채우는 갤러리, 노드 위에서 **P** 키로 열기, **ESC**로 닫기
- full-window gallery; press **P** over the node to open it, **ESC** to close

#### 미리보기 · 비교
#### Preview and compare

- 미리보기 배경색 상자(체커보드 포함), 라이브 KSampler 미리보기, **⇌ Compare** 슬라이더(생성 전후를 나란히)
- preview background colour box (with checkerboard), live KSampler preview, **⇌ Compare** slider (before / after)

#### RunningHub · 로컬 백엔드
#### RunningHub and the local backend

- Generate 위의 **로컬 ⇄ RunningHub** 스위치로 생성 위치만 바꿉니다. RunningHub에서는 모델 칸의 **🔎 RunningHub** 버튼으로 RunningHub 라이브러리에서 모델을 고릅니다. 자세한 설정은 위쪽 [RunningHub backend](#-runninghub-백엔드--runninghub-backend) 참고.
- the **Local ⇄ RunningHub** switch above Generate changes only where the generation runs. In RunningHub mode the **🔎 RunningHub** button next to a model box picks from the RunningHub library. See [RunningHub backend](#-runninghub-백엔드--runninghub-backend) above.

#### 단축키
#### Keyboard Shortcuts

| 키<br><sub>Key</sub>| 동작<br><sub>Action</sub>|
|---|---|
| `P` | 마우스를 올린 노드의 갤러리 열기<br><sub>open the Gallery of the node under the mouse</sub>|
| `ESC` | 열린 팝업 / 갤러리 / 오버레이 닫기<br><sub>close open popups, Gallery, or overlays</sub>|

---

## MiniMax H3 ONE STUDIO — 기능 상세 🧪
## MiniMax H3 ONE STUDIO — Feature Details 🧪

> ⚠️ **실험적 기능 · 오류 가능성 있음 (Experimental — may produce errors)**
> 영상+오디오 생성 노드입니다. 외부 커스텀 노드와 별도 모델에 의존하며, 긴 영상은 클립을 이어 붙이는 방식이라 결과가 완벽하지 않을 수 있습니다.
> Video + audio node. It depends on external custom nodes and separate models, and long videos are assembled from chained clips, so results are not seamless.

### 왜 클립으로 나누는가 / Why clips
MiniMax H3는 프레임 수가 **17k+5 격자**에만 떨어지고 한 번에 만들 수 있는 길이가 제한적입니다(VRAM). 이 노드는 긴 프롬프트를 **클립 단위로 나눠 순차 생성**하고, 각 클립을 개별 저장한 뒤 마지막에 **하나로 합칩니다**. 클립마다 큐를 새로 제출하고, 클립 사이와 실행이 끝날 때 VRAM을 명시적으로 해제합니다(ComfyUI는 프롬프트 사이에 모델을 그대로 들고 있습니다).
MiniMax H3 only accepts frame counts on a **17k+5 grid** and a single pass is VRAM-limited. This node renders a long prompt as **sequential clips**, saves each one, then **stitches them into one file**. Each clip is its own queue submission, and VRAM is freed explicitly between clips and once the run ends — ComfyUI itself keeps models resident between prompts.

> ⚠️ **이미지 노드의 RUN 큐와는 다른 구조입니다 — 브라우저 탭이 계속 열려 있어야 합니다.**
> 이미지 생성 노드는 ComfyUI 상단 RUN으로 그래프 전체를 서버에 한 번에 제출하므로, 브라우저를 닫아도 서버가 큐에 쌓인 걸 계속 처리합니다(이미지는 느려도 보통 2분 내외로 끝나서 체감이 잘 안 될 뿐입니다). 반면 MiniMax H3의 클립 릴레이(그리고 ⏭ Next Gen 대기 큐)는 **다음 클립의 그래프를 "이전 클립의 실제 결과"를 보고 그때그때 만들기 때문에** 미리 통째로 제출해둘 수가 없고, 그 판단을 브라우저 쪽 JS가 매 클립마다 내립니다. 그래서 지금 실행 중인 클립 하나는 브라우저를 닫아도 서버에서 끝까지 돌지만, **그다음 클립을 이어서 큐에 넣어줄 코드가 사라져 거기서 멈춥니다.** 영상은 클립이 여러 개면 총 소요 시간이 수 분~수 시간까지 갈 수 있으니, 탭을 (백그라운드/최소화는 괜찮지만) 완전히 닫지 마세요. **컴퓨터/모니터가 절전모드(잠자기)로 들어가는 것도 탭을 닫는 것과 같은 문제**입니다 — 그 시점의 클립은 서버에서 끝까지 돌지만 다음 클립을 이어서 넣어줄 브라우저 쪽 실행이 멈추므로, 긴 런을 돌릴 때는 절전모드를 꺼두세요. (완화책으로 실행 중에는 거의 무음에 가까운 낮은 볼륨의 오디오를 백그라운드에서 계속 재생해, 브라우저/OS가 탭을 완전히 절전 상태로 넘기지 않도록 유도합니다 — 100% 보장은 아니니 긴 런은 절전모드 자체를 꺼두는 쪽을 권장합니다.) 페이지를 그냥 **새로고침**한 경우에는 진행 상황이 저장되어 있어 자동으로 이어집니다.
> **This is a different structure from the RUN queue on image nodes — the browser tab has to stay open.** Image nodes submit the whole graph to the server in one shot via RUN, so the server keeps processing the queue even with the browser closed (this is easy to miss since an image usually finishes within ~2 minutes regardless). MiniMax H3's clip relay (and the ⏭ Next Gen queue) is different: the next clip's graph depends on the *actual result* of the previous one, so it can't be submitted upfront — that decision is made by the browser's own JS, clip by clip. The clip currently in flight will finish server-side even if you close the tab, but nothing is left to queue the next one, so the run stops there. A video run with several clips can take anywhere from minutes to hours, so keep the tab open (backgrounded/minimized is fine, just not closed). **The computer/monitor going to sleep causes the exact same problem as closing the tab** — the clip in flight still finishes server-side, but nothing is left running in the browser to queue the next one, so disable sleep for a long run. (As a mitigation, a near-silent low-volume tone plays in the background for the whole run, nudging the browser/OS away from fully suspending the tab — not a guarantee, so disabling sleep is still the reliable option for a long run.) A plain page **refresh** is safe — saved progress picks the run back up automatically.

### 지원 모드 / Supported Modes

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **Text only** (T2VA) | 프롬프트만으로 생성<br><sub>prompt only</sub>|
| **First/Last Frame** (FL2VA) | 시작(+선택적 끝) 키프레임 지정<br><sub>start (+optional end) keyframe</sub>|
| **Reference** (REF2VA) | 레퍼런스 이미지 최대 9장, 프롬프트에서 `<Picture 1>` 등으로 지칭<br><sub>up to 9 reference images, addressed as `<Picture 1>` …</sub>|
| **Postprocess** 🆕 | 이미 만든 클립을 후처리: A Deblur · B Denoise · C Upscale(FlashVSR / ReCaVSR / RelayVSR / TaoMate-RefVSR / RTX VSR / 모델 / Latent Upscale) · D Skin Retouch · E Add Grain · F Interpolate · G Motion Smooth · H Resize(각 단계 선택). 실행 순서는 Skin Retouch → Motion Smooth → Grain → Interpolate → Resize로 고정입니다. Preview 범위·버튼, 전용 Generate/Stop, Compare 뷰어. 메모리에 다 못 올리는 큰 영상은 자동으로 나눠 처리한 뒤 이어 붙입니다<br><sub>post-process an existing clip: A Deblur · B Denoise · C Upscale (FlashVSR / ReCaVSR / RelayVSR / TaoMate-RefVSR / RTX VSR / model / latent upscale) · D Skin Retouch · E Add Grain · F Interpolate · G Motion Smooth · H Resize (each optional). After Skin Retouch the run order is always Motion Smooth → Grain → Interpolate → Resize. Preview range + button, its own Generate / Stop, Compare viewer. A clip too big for RAM is split, processed and joined again by itself</sub>|
| **RefMod (저장된 레퍼런스)** 🆕<br><sub>RefMod (saved references)</sub>| **Reference to Video** 모드의 왼쪽 메뉴 **RefMod** 섹션(Images 아래). 켜면(**Use RefMod**) 고른 mod(최대 8개, mod마다 Strength 0~1 · Copies 1~10, 전체 Retention)가 Reference 이미지·영상 위에 **추가 레퍼런스**로 얹힙니다(`Load H3 RefMods → Apply H3 RefMod`가 레퍼런스 conditioning과 가이더 사이에 들어감, 7+1이면 2단계에도 같은 mod). 끄면 그래프에 아무것도 안 들어갑니다. 추가되는 토큰 수가 표시되고 6000이 넘으면 경고합니다. **Asset 탭 → Mods**: 저장된 mod 목록(종류 필터·검색·상세, 등록할 때 저장한 이미지·영상 썸네일과 오디오 미리듣기 표시, mod는 여기서 등록해야 RefMod 목록에 나타남, **⇪ Import mod file**로 배포받은 `.safetensors` 가져오기), **＋ Register mod**(갤러리·플레이리스트, 로컬 파일, 라이브러리 에셋에서 바로 고름 — 앞의 둘은 에셋에 추가되지 않음;  이미지(최대 16)·영상(최대 8)·소리(1)를 골라 이름·Mode(Full/Compressed)·Type·Max tokens로 새 mod 저장 — 영상·소리는 에셋의 in/out 트림 적용, VAE는 ⚙ H3 Model의 것 사용), **Use in RefMod**, **Delete**(`user/tj_refmod_trash`로 이동, `models/refmods` 안의 파일만). 필요: `ComfyUI-MiniMaxH3Mod` 팩(설치 스크립트가 받음). 아이덴티티·음성이 그대로 옮겨진다는 보장은 없습니다(팩 설명 참고). 레퍼런스 모드 전용이며 Image Generator에는 적용 안 됨<br><sub>**RefMod** section in the left menu of **Reference to Video** (below Images). With **Use RefMod** on, the chosen mods (up to 8; Strength 0-1 and Copies 1-10 per mod, one overall Retention) are added as **extra references** on top of the reference images / videos (`Load H3 RefMods → Apply H3 RefMod` sits between the reference conditioning and the guider; with 7+1 stage 2 gets the same mods). Off = nothing is added to the graph. The added token count is shown, with a warning above 6000. **Asset tab → Mods**: the saved mods (type filter, search, details, with the image / video thumbnails and an audio player saved at registration; a mod must be registered here to show up in the RefMod list; **⇪ Import mod file** adds a downloaded `.safetensors`), **＋ Register mod** (take sources straight from a gallery / playlist, from disk or from the library - the first two are not added to the library; pick files - up to 16 images, 8 videos, 1 audio - and save a new mod with a name, Mode (Full / Compressed), Type and Max tokens; videos and audio use the asset's in / out trim, the VAE is the one from ⚙ H3 Model), **Use in RefMod**, and **Delete** (moves the file to `user/tj_refmod_trash`; only files inside `models/refmods`). Needs the `ComfyUI-MiniMaxH3Mod` pack (the installer fetches it). Identity / voice transfer is not guaranteed (see that pack's notes). Reference mode only; not used by the Image Generator</sub>|
| **Image Generator** 🆕 | 정지 이미지 생성: T2I · Reference to Image는 **ComfyUI 공식 MiniMax H3 Image 노드**(레퍼런스 최대 9장·이미지별 MP, 단일 MP + 계산된 해상도 표시, Sampler · Scheduler · Steps 6 · CFG · 선택 Shift, T2I "H3 prompt weight"(검정 레퍼런스), R2I 참조 없음 경고, ➡ Send to R2I, 결과 이미지 휠 확대/드래그 이동, Auto Enhance · Refine, 모드별 Model Format 자동 선택, ⚙ H3 Model에서 이미지 전용 MODEL/CLIP/VAE). Character Sheet은 기존 방식. 전용 **H3 이미지 갤러리**(카드 레이아웃 · 멀티 선택 · Reuse Setting · Prompt View · 전체 화면 팬/줌)<br><sub>still images: T2I · Reference to Image use **ComfyUI's official MiniMax H3 Image nodes** (up to 9 references with an MP each, one MP + the calculated resolution shown, Sampler · Scheduler · Steps 6 · CFG · optional Shift, T2I "H3 prompt weight" black reference, R2I no-reference warning, ➡ Send to R2I, wheel zoom / drag pan on results, Auto Enhance · Refine, Model Format picked per mode, image-only MODEL / CLIP / VAE in ⚙ H3 Model). Character Sheet keeps its old route. Dedicated **H3 image gallery** (card layout · multi-select · Reuse Setting · Prompt View · full-screen pan / zoom)</sub>|
| **Character Sheet** 🆕 | 레퍼런스에서 캐릭터 시트 생성(전용 프롬프트 박스)<br><sub>character sheets from references (own prompt box)</sub>|

> **Reference 모드는 전용 UNET을 사용**합니다. Settings에서 First/Last용과 Reference용 UNET을 각각 지정하세요.
> **Reference mode uses its own UNET** — set the First/Last and Reference UNETs separately in Settings.

### 주요 기능 / Key Features

| 기능<br><sub>Feature</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **라이브 프리뷰**<br><sub>Live preview</sub>| 샘플링 중 디코딩된 프레임이 노드에 실시간 표시 (`ModelPreviewOverrideKJ`). 스피너가 아니라 실제 영상이 만들어지는 걸 봅니다<br><sub>decoded frames stream into the node while sampling — not a spinner</sub>|
| **클립 릴레이**<br><sub>Clip relay</sub>| 클립 수 · 실제 총 길이 · 예상 소요시간을 설정 즉시 표시. 실측 시간으로 예상치 자동 보정<br><sub>clip count / actual length / ETA shown live, ETA self-corrects from measured clip times</sub>|
| **연속성**<br><sub>Continuity</sub>| 메뉴 순서 **None → One-Take (latent) → Reference → Last Frame Chain**, 기본값은 **One-Take**. **One-Take**(기본값) — 클립의 샘플링된 latent 꼬리를 다음 클립의 머리에 그대로 이어붙입니다(TJ_NODE의 `TJ_H3_LatentContinuation`). VAE 왕복이 없고 원래 모드(Reference 포함)가 그대로 유지됩니다. 클립마다 새 큐를 제출하는 릴레이 구조상, latent는 디스크 체크포인트(`TJ_H3_SaveLatentCheckpoint`/`LoadLatentCheckpoint`)로 클립 사이를 이동합니다 · **Last Frame Chain** — 이전 클립의 마지막 프레임이 다음 클립의 첫 프레임이 됩니다(FL2VA로 강제 전환) · **Reference**(Reference 모드 전용) — 모든 클립이 같은 레퍼런스 이미지를 사용 · **None** — 아무것도 넘기지 않되 해당 모드의 모델은 그대로<br>모든 경우에 프롬프트의 **공통 부분(스타일 머리말 · 사운드 꼬리말)은 모든 클립에 전달**됩니다<br><sub>Menu order is **None → One-Take (latent) → Reference → Last Frame Chain**, default is **One-Take**. One-Take (default) feeds the previous clip's sampled latent tail straight into the next clip's head (TJ_NODE's `TJ_H3_LatentContinuation`) — no VAE round trip, and the run's own mode (Reference included) keeps going. Since the relay submits a fresh queue per clip, the latent crosses that boundary through a disk checkpoint (`TJ_H3_SaveLatentCheckpoint`/`LoadLatentCheckpoint`). Last Frame Chain hands the previous ending over as a real first frame (forces FL2VA); Reference (Reference mode only) re-uses the same reference images; None hands nothing across but stays on the run's own model. In every case the shared part of the prompt reaches every clip.</sub>|
| **원테이크 세부 설정**<br><sub>One-Take controls</sub>| 겹침은 **39프레임(1.625초)로 고정**(latent에 실제로 구운 값과 어긋나면 잘못 합쳐지므로 조절 불가) · 오디오 전체 고정 옵션 · 실행 완료 시 **자동으로 겹침을 잘라내고 하나로 합쳐 갤러리에 등록**(끌 수 있음) — 개별 클립 파일 · 체크포인트도 재개용으로 그대로 남습니다<br><sub>overlap is fixed at **39 frames (1.625s)** — not user-adjustable, since it has to match what's actually baked into the sampled latents or the stitch would be wrong · optional whole-audio lock · on a finished run, auto-stitches the overlap out and registers the combined file in the Gallery (toggle-able) — per-clip files and checkpoints stay on disk for resuming</sub>|
| **프롬프트 워크벤치**<br><sub>Prompt workbench</sub>| 프롬프트마다 **켜기/끄기** 체크박스(끈 프롬프트는 건너뛰되 시드·파일명·오디오락 구간은 원래 번호 그대로 유지 — 중단 후 재개에 사용) · 클립별 **첫 프레임 오버라이드**(FL2VA로 전환) · **초기화** 버튼 · 이름 붙여 서버에 저장하는 **프롬프트 세트**(불러오기/저장/삭제) — v1.20.0부터 **레퍼런스 이미지·비디오·오디오까지 함께 저장/복원**되고, 그 사이 사라진 파일은 빈 칸이 아니라 이름이 적힌 고스트 썸네일로 표시됩니다<br><sub>per-prompt **on/off** checkbox (an off prompt is skipped but keeps its own seed/filename/audio-lock offset) · per-clip **first-frame override** (forces FL2VA) · **Reset** button · named **prompt sets** saved server-side. Since v1.20.0 a set also carries its reference images, video and audio; a file that has since left the input folder shows as a named ghost tile rather than an empty slot</sub>|
| **클립별 레퍼런스 오버라이드** 🆕<br><sub>Per-clip reference override</sub>| Prompt Edit의 `override for this clip` 체크박스. 켜면 그 클립만 **자기 전용** 이미지·first/last frame·비디오·오디오·헤더·사운드 꼬리말을 쓰고 공통 세트를 무시합니다(처음 켤 때 공통 세트를 복사해 채움). 멀티 프롬프트를 한 번에 돌리면서 샷마다 그림을 바꿔야 할 때를 위한 것입니다<br><sub>a checkbox in Prompt Edit makes one clip render with its **own** images, first/last frame, video, audio, header and sound tail instead of the shared set (seeded from the common set on first tick). This is what lets a multi-prompt run change its pictures shot by shot</sub>|
| **클립별 시간 오버라이드** 🆕<br><sub>Per-clip time override</sub>| Prompt Edit의 `clip time override` 체크 + 초(1~15, 0.5초 단위). 입력한 시간을 모델이 만들 수 있는 프레임 수(17k+5, 22~362프레임)로 바꾼 뒤 그 **실제 길이를 0.5초로 정리**해서 값에 대입합니다(12초 → 294프레임 12.25초 → 12.5). 렌더 큐 · 합계 시간 · 메타의 프레임 수가 클립마다 그 길이를 따르고, **CLIPS** 목록에는 누적 시간과 샷 범위, One-Take에서는 겹침을 뺀 `stitched` 시간이 함께 보입니다. 클립 길이보다 늦게 시작하는 샷은 빨간색으로 표시됩니다<br><sub>the `clip time override` box in Prompt Edit plus seconds (1-15, half-second steps). The typed time becomes the frame count the model can render (17k+5, 22-362 frames) and the real length, tidied to half seconds, is what is stored (12 s -> 294 frames, 12.25 s -> 12.5). The render queue, the totals and the saved frame count follow each clip's length; the **CLIPS** list shows the running clock, the shot ranges and, in One-Take, the `stitched` time without the overlap. A shot that starts after its clip ends is shown in red</sub> |
| **클립 분리 · 샷 시간** 🆕<br><sub>Clip split and shot times</sub>| 나눈 클립마다 `[Shot 1]`(시간 없음)부터 다시 시작하고 같은 클립 안의 다음 샷만 `At MM:SS.mmm`으로 이어갑니다. 본문의 샷 시간은 **0.5초 단위**로 정리되며, 한가운데 값(x.25 / x.75)은 그 클립의 실제 렌더 길이가 반올림된 쪽을 따릅니다. Prompt Write의 "split into all clips"는 클립마다 전체 브리프(`subject_definitions` … `detailed_description` + 샷 + `overall_soundscape` / `non_diegetic_music`)를 요청하고, Auto Split이 각각 THIS CLIP — HEADER / 클립 프롬프트 / THIS CLIP — SOUND / MUSIC으로 나눕니다. 이미 THIS CLIP 헤더·사운드가 있는 클립은 헤더 + 본문 + 사운드를 함께 보내 다시 씁니다<br><sub>every clip made by a split starts again at `[Shot 1]` (no time) and only the next shots of the same clip continue with `At MM:SS.mmm`. Shot times in the text are tidied to **half seconds**; a time exactly halfway (x.25 / x.75) goes the way the clip's real render length rounds. "Split into all clips" in Prompt Write asks for a full brief per clip and Auto Split puts each into THIS CLIP - HEADER / the clip prompt / THIS CLIP - SOUND / MUSIC. A clip that already has its own header and sound is written from all three together</sub> |
| **원테이크 프롬프트 규칙** 🆕<br><sub>One-Take prompt rules</sub>| Continuity ▸ One-Take (latent) ▸ `Write prompts with the One-Take rules (Prompt Write / Refine)`. 켜면 LLM 요청에 [원테이크 교본](ONE_TAKE_Guide_Korean/ONE_TAKE_Guide_Korean.md) 8장의 규칙이 클립 길이와 함께 붙습니다. 결과의 추가 `[Shot N]`은 `[Shot 1]` 문단으로 합쳐지고, 이음매 문장이 빠진 클립은 리뷰에서 경고됩니다. 프롬프트에 `원테이크` / `원 테이크` / `onetake` / `one take` / `one-take`가 있으면 Prompt Write 때 자동으로 켜집니다<br><sub>when on, the rules of chapter 8 of the [One-Take guide](ONE_TAKE_Guide_Korean/ONE_TAKE_Guide_Korean.md) go into the LLM request with each clip's length. Extra `[Shot N]` in a result are folded into `[Shot 1]` and clips with a broken seam are flagged in the review. A prompt containing `원테이크` / `원 테이크` / `onetake` / `one take` / `one-take` turns it on by itself when you press Prompt Write</sub> |
| **왼쪽 메뉴 아코디언** 🆕<br><sub>Left menu accordions</sub>| Text To Video · Image to Video (F/L) · Reference to Video의 **Canvas · Clip length · Preset · Steps**가 다른 항목처럼 접이식입니다. 접힌 줄에 현재 값(`9:16 Portrait · 1 MP`, `8.00s × 3 · 24.00s total`, 프리셋 이름, 스텝)이 보이고 값이 바뀌면 함께 바뀝니다. 설명은 제목 옆 "?" 툴팁입니다<br><sub>Canvas, Clip length, Preset and Steps of Text To Video, Image to Video (F/L) and Reference to Video are collapsible like the other sections. The closed line shows the current value and follows changes; the explanations are "?" tooltips on the title</sub> |
| **레퍼런스 비디오/오디오 슬롯** 🆕<br><sub>Reference video / audio slots</sub>| 이미지 칸과 같은 썸네일 타일. 비디오는 **마우스 오버 시 무음 재생**되고 🖼 버튼으로 갤러리에서 바로 고를 수 있습니다. 타일 아래 재생/정지·처음부터·재생시간·(오디오)스크럽 바·in·out·소스 정보. **in/out은 그 타일이 재생하는 구간**이라 값을 고치면 즉시 반영되고, 파일을 처음 넣으면 in 0 / out 전체 길이로 채워집니다<br><sub>thumbnail tiles like the image slots — video previews muted on hover and can be picked straight from the gallery. Transport, play time, scrub bar (audio), in/out and source facts sit under each tile. **in/out is the window the tile plays**, applied live; a newly added file starts at in 0 / out = full length</sub>|
| **프롬프트 자동 분할**<br><sub>Prompt auto-split</sub>| `[Shot N]` 타임코드 · `---` · 빈 줄 기준으로 긴 브리프를 클립별 프롬프트로 분할. 스타일 머리말과 사운드 꼬리말은 **공통 영역으로 올려서 모든 클립이 함께 받습니다** — 길이를 늘려도 룩이 유지되는 이유입니다<br><sub>splits a long brief on `[Shot N]`, `---`, or blank lines, and lifts the style preamble and sound tail into the common header/footer so every clip carries them</sub>|
| **이미지 → 브리프**<br><sub>Image → Brief</sub>| 이미지 1~8장(First/Last=최대 2, Reference=최대 8)을 브리프로 변환. **ComfyUI 자체 CLIP**을 씁니다(`TextGenerate`로 이미지 전체를 한 번에 배치 분석 — 진짜 멀티이미지). 브리프 작성 모델과 비전 분석 모델은 각각 따로 지정<br><sub>turns 1-8 images (First/Last: max 2, Reference: max 8) into a brief, using **ComfyUI's own CLIP** via `TextGenerate` — every image batched in one call, genuine multi-image. Brief-writing and vision-analysis models are set separately. (v1.20.0: the external Ollama backend was removed)</sub>|
| **가속 / 업스케일**<br><sub>Accel / Upscale</sub>| Turbo · SolAttn · Spectrum · None / Upscale Model · RTX VSR · **FlashVSR VSR** 🆕 · None. **Turbo를 켜면 H3 Cache는 자동으로 꺼집니다**(4스텝 스케줄은 캐시 재사용 임계값에 도달하지 않아 같이 켜면 속도/품질 비교가 왜곡됨). FlashVSR는 타일 기반이라 실시간 프리뷰가 없고(진행 중 배너로 대체), 좌측 패널과 갤러리 양쪽에서 모델/모드/배율/컬러픽스/타일 사이즈/타일 오버랩/시드/시드 컨트롤 8개 값을 설정합니다 — 기본값은 16GB 카드 기준 2배·384px 타일(약 7분 30초/클립), 타일을 256px로 줄이면 3배도 가능합니다(약 18분/클립)<br><sub>selectable acceleration and upscaling. **Turbo forces H3 Cache off** — its 4-step schedule never reaches the threshold H3 Cache reuses steps at, so leaving both on skews any speed/quality comparison. FlashVSR is tile-based with no live preview of its own (a waiting banner shows instead); both the left panel and the gallery expose the same 8 fields — model/mode/scale/color fix/tile size/tile overlap/seed/seed control. Shipped default is 2x/384px tiles on a 16GB card (~7m30s/clip); dropping the tile to 256px enables 3x (~18min/clip)</sub>|
| **ReCaVSR · RelayVSR 업스케일** 🆕<br><sub>ReCaVSR · RelayVSR upscale</sub>| 좌측 패널 **Upscale**과 **Postprocess → C. Upscale** 양쪽의 새 방식 두 가지. 모델 파일은 ⚙ Settings → **UpScale Model** 탭에서 고릅니다(RelayVSR: UNET + VAE, ReCaVSR: transformer, 디코더 `vae`용 Wan 2.2 VAE는 선택). **RelayVSR**(ComfyUI 코어 노드, 별도 팩 없음)는 모델 자체가 배율을 정합니다: x2 파일 = 2배, x4 파일 = 4배. **16GB VRAM에서는 x2 모델만 실용적**이고 x4는 어렵습니다. **Seed**만 있습니다(기본 42 고정, 직접 바꿀 수 있음 — 같은 영상·같은 시드면 결과가 똑같습니다). **ReCaVSR**(`ComfyUI-ReCaVSR` 팩 필요)은 **Scale · Color fix(none/adain/wavelet) · Decoder(flashdecoder/vae) · Kernels(fast/exact) · KV offload · Encoder(auto/hevc nvenc/h264 nvenc/h264) · Seed** 를 모두 표시합니다. 다운로드: RelayVSR [Comfy-Org/RelayVSR](https://huggingface.co/Comfy-Org/RelayVSR) (`diffusion_models/relayvsr_x2_lightx2v_int8_convrot.safetensors` → `models/diffusion_models/`, `vae/relayvsr_flash_vae_x2_fp32.safetensors` → `models/vae/`), ReCaVSR `models/recavsr/`에 `transformer_int8_convrot.safetensors`([PedroMarinhoDev/ReCaVSR-ComfyUI](https://huggingface.co/PedroMarinhoDev/ReCaVSR-ComfyUI), 6.27GB) 또는 bf16 `transformer.safetensors`와 `prompt.safetensors` · `flashdecoder.safetensors`([kopper/ReCaVSR](https://huggingface.co/kopper/ReCaVSR))<br><sub>two new methods in both the left-panel **Upscale** and **Postprocess → C. Upscale**. Pick the model files in ⚙ Settings → **UpScale Model** (RelayVSR: UNET + VAE; ReCaVSR: transformer, plus the Wan 2.2 VAE for decoder `vae`, optional). **RelayVSR** (ComfyUI core nodes, no extra pack) lets the model decide the scale: the x2 file doubles, the x4 file quadruples. **On a 16GB VRAM card only the x2 model is practical**; x4 is hard. Only a **Seed** (fixed at 42 by default and editable — the same clip with the same seed gives the same result). **ReCaVSR** (needs the `ComfyUI-ReCaVSR` pack) shows every option: **Scale · Color fix (none/adain/wavelet) · Decoder (flashdecoder/vae) · Kernels (fast/exact) · KV offload · Encoder (auto/hevc nvenc/h264 nvenc/h264) · Seed**. Download: RelayVSR [Comfy-Org/RelayVSR](https://huggingface.co/Comfy-Org/RelayVSR) (`diffusion_models/relayvsr_x2_lightx2v_int8_convrot.safetensors` → `models/diffusion_models/`, `vae/relayvsr_flash_vae_x2_fp32.safetensors` → `models/vae/`); ReCaVSR: `transformer_int8_convrot.safetensors` ([PedroMarinhoDev/ReCaVSR-ComfyUI](https://huggingface.co/PedroMarinhoDev/ReCaVSR-ComfyUI), 6.27GB) or the bf16 `transformer.safetensors`, plus `prompt.safetensors` and `flashdecoder.safetensors` ([kopper/ReCaVSR](https://huggingface.co/kopper/ReCaVSR)), all in `models/recavsr/`</sub>|
| **TaoMate-RefVSR 업스케일** 🆕<br><sub>TaoMate-RefVSR upscale</sub>| **Upscale**과 **Postprocess → C. Upscale**의 새 방식. 영상을 H3로 다시 그려 디테일을 올립니다(2배, 클립의 레퍼런스 이미지 최대 3장 사용). 10초 영상을 2.0MP로 올리는 데 16GB 카드에서 7~14분, 원본은 약 0.5MP까지 권장. 한계를 넘으면 시작 전에 멈춥니다(**Max load**). 색과 대비가 진해지고 흰 배경이 누렇게 되거나 작은 로고·화장이 바뀔 수 있습니다. 로컬 전용.<br><sub>redraws the clip with H3 to add detail (2×, up to 3 of the clip's reference images). 7–14 min for 10 s to 2.0 MP on a 16GB card; use a source of about 0.5 MP. A run above **Max load** is refused before it starts. Colors get deeper, a white background can turn yellowish, and small logos or makeup can change. Local only.</sub>|
| **CrispVAE (Video VAE 2)** 🆕| 완성된 영상을 프레임으로 푸는 단계를 2.3~2.5배 빠르게 합니다(10초 1088×1920 기준 81초 → 35초, RTX 5060 Ti 16GB). 기본으로 켜져 있고, 노드 팩이나 파일이 없거나 VRAM이 모자라거나 RunningHub이면 자동으로 Video VAE를 씁니다. **Settings → H3 Model → Video VAE 2**에서 바꿉니다.<br><sub>decodes finished clips 2.3–2.5x faster; on by default. The Video VAE takes over when the pack or file is missing, when VRAM is short, and on RunningHub. Change it in Settings → H3 Model → Video VAE 2.</sub>|
| **CodecOPSD** 🆕 | Reference 모드의 켜기/끄기 아이콘(SEED 위). 레퍼런스의 중복 데이터를 줄여 생성이 10~15% 빨라집니다(레퍼런스 3장, 1.0→2.0MP 10초 기준 1분 30초~2분 50초 단축). 손동작과 작은 디테일이 달라질 수 있습니다. AnyFlow2에서는 Tiled 업스케일러일 때만 켤 수 있습니다. **비상업 라이선스라 자동으로 설치되지 않습니다** → [설치 방법](#codecopsd-install). 로컬 전용.<br><sub>on/off icon of Reference mode (above SEED). Skips repeated reference data: 10–15% faster with 3 reference images. Hand motion and small details can change. **Non-commercial license, so it is not installed automatically** → [how to install](#codecopsd-install). Local only.</sub>|
| **Thinking 스위치 (모든 LLM)** 🆕<br><sub>Thinking switch (every LLM call)</sub>| 모든 노드의 LLM·Translation 설정에 있는 스위치 하나로, 모델이 답하기 전에 생각(추론)하게 할지 정합니다. **기본 꺼짐**. 강화·수정·작성·이미지 분석·번역·MusicMaker 전부, 모든 백엔드에 적용되고 한 곳에서 바꾸면 모든 노드가 따라갑니다. OpenRouter와 Connect Custom은 선택한 모델이 지원하는 **단계**(예: low / high / xhigh)도 고를 수 있습니다. 단계는 모델마다 달라서 그 모델의 서버에서 자동으로 읽고, 고른 단계가 없는 모델은 모델 기본값으로 동작합니다. 켜면 느려지고 출력 토큰이 더 필요합니다. 끌 수 없는 경우: 항상 생각하는 OpenRouter 모델(가장 적게 생각하도록 요청), 채팅 템플릿에 스위치가 없는 GGUF, 요청을 무시하는 Connect Custom 서버.<br><sub>One switch in the LLM and Translation settings of every node decides whether a model reasons before it answers. **Off by default.** It covers Enhance, Refine, Write, picture analysis, translation and MusicMaker on every backend; change it once and every node follows. With OpenRouter and Connect Custom you can also pick a **level** the chosen model offers (for example low / high / xhigh); the levels are read from the model's own server, and a model without the chosen one uses its default. On is slower and needs more output tokens. It cannot be turned off for OpenRouter models that always think (they are asked for the least), GGUF files whose chat template has no switch, and Connect Custom servers that ignore the request.</sub>|
| **Basalt와 GPU 나눠 쓰기** 🆕<br><sub>Sharing the GPU with Basalt</sub>| 로컬 LLM 서버 Basalt가 실행 중인 PC의 LLM 설정에만 보이는 스위치 하나(모든 노드 공통, **기본 꺼짐**). 이 팩의 노드가 생성·로컬 GGUF·Native LLM을 실행하기 직전에 Basalt가 쓰던 답을 마치고 모델을 내리며, 마지막 작업 1분 뒤 ComfyUI 모델을 내리고 Basalt가 다시 올라옵니다. 내려가 있는 동안에도 다른 프로그램의 요청은 받으며, 그때는 모델이 바로 올라와 VRAM을 함께 씁니다(v1.102.7). 이 규칙을 지원하는 AI One Studio 웹 앱의 작업에도 똑같이 적용되고, 다른 워크플로와 그 밖의 앱에는 동작하지 않습니다. API 키가 필요하면 키 파일의 경로만 적습니다(키는 저장하지 않음). Prompt Enhance나 번역을 Basalt로 쓰려면 백엔드를 Connect Custom, 주소를 `http://127.0.0.1:8080/v1`로 하면 되고 키는 같은 파일을 씁니다(스위치를 꺼도 동작). 지금 상태는 화면 아래 가운데에 한 줄로 나옵니다(ComfyUI 화면에서는 ComfyUI-TJ_NODE v2.43.0 이상 필요). 모든 워크플로에서 내리고 싶으면 그 팩의 "Local LLM idle mode"(ComfyUI 설정 > TJ_NODE)를 켜면 되고, 둘을 같이 켜도 됩니다.<br><sub>One switch for all nodes (**off by default**), shown in the LLM settings only on a PC where the local LLM server Basalt is running. Right before these nodes generate or run a local GGUF / native LLM, Basalt finishes its answer and unloads its model; one minute after the last job ComfyUI unloads its models and Basalt loads again. AI One Studio web apps that support it follow the same rule; other workflows and other programs do not trigger it. If Basalt needs an API key, enter only the path of the key file (the key is not stored). To use Basalt for Prompt Enhance or translation choose Connect Custom with `http://127.0.0.1:8080/v1`; it uses the same key file, also with the switch off. A line at the bottom center tells what Basalt is doing (on the ComfyUI page this needs ComfyUI-TJ_NODE v2.43.0 or newer). To unload it for every workflow, switch on "Local LLM idle mode" of that pack in ComfyUI Settings > TJ_NODE; both can be on together.</sub>|
| **ComfyUI 네이티브 Generate Text 옵션** 🆕<br><sub>ComfyUI-native Generate Text options</sub>| 모든 노드의 LLM 설정에서 `max_length` · Sampling Mode · `temperature` · `top_k` · `top_p` · `min_p` · `repetition_penalty` · `presence_penalty` · `seed` · `use_default_template` · `mtp`를 조정합니다. 백엔드가 **GGUF**면 기존 GPU Layers/n_ctx/최대 토큰/Temperature/Seed 줄, **Comfy native**면 이 블록이 보입니다. 값은 브라우저에 저장되어 모든 노드가 공유합니다. 이미지→브리프 · 브리프 작성 · 번역 · MusicMaker가 이 값으로 `TextGenerateV2`(없으면 `TextGenerate`)를 만듭니다. 이미지 노드의 Enhance는 TJ_NODE를 거치므로 max_length · temperature · seed만 적용됩니다.<br><sub>Adjust `max_length`, Sampling Mode, `temperature`, `top_k`, `top_p`, `min_p`, `repetition_penalty`, `presence_penalty`, `seed`, `use_default_template` and `mtp` in every node's LLM settings. With the **GGUF** backend the old GPU Layers / n_ctx / Max tokens / Temperature / Seed row shows; with **Comfy native** this block shows. Values are stored in the browser and shared by all nodes. Image → Brief, Write, Translate and MusicMaker build `TextGenerateV2` (or `TextGenerate`) from them. Enhance in the image nodes goes through TJ_NODE, so only max_length, temperature and seed apply there.</sub>|
| **설정 누락 차단**<br><sub>Missing-model guard</sub>| UNET이 지정되지 않은 모드는 **진입 자체가 막히고**, 상단에 무엇이 빠졌는지 경고가 뜹니다. 해당 모델이 필요한 연속성 옵션도 사라지지 않고 **회색으로 비활성화되어 이유가 표시**됩니다<br><sub>a mode whose UNET is unset cannot be entered — the top bar says what Settings still needs, and a continuity option needing that model stays in the menu, greyed out with a reason, instead of disappearing</sub>|
| **갤러리**<br><sub>Gallery</sub>| 클립·합본을 한 곳에서, 실제 첫 프레임 썸네일(서버에서 ffmpeg로 추출·캐시) + 길이 표시. **🔗 스티치** 모드로 순서대로 골라 합치기(최대 10개, One-Take 클립이면 겹침 자동 트림 옵션 자동 체크) · **⬆ 업스케일 / 🎞 보간 / 디블러**(디블러는 업스케일과 독립된 단계라 업스케일 없이 단독 실행되고 해상도를 바꾸지 않습니다). 업스케일·디블러·스티치 결과는 **원본의 메타데이터를 그대로 가져갑니다** · 카드마다 **✕ 삭제**(중앙 팝업 확인, Enter=삭제/Esc=취소) · 카드마다 **생성에 쓰인 프롬프트**로 다시 불러오거나 복사 · 전체화면 플레이어(스페이스=재생, ←→=이동, `[`/`]`=이전/다음, Esc=닫기)<br><sub>real first-frame thumbnails (ffmpeg-extracted and cached server-side) plus each clip's length. **🔗 Stitch** mode picks clips in order (max 10, auto-checks overlap-trim for One-Take clips) · **✕ delete** on every card (centered confirm, Enter=Delete/Esc=Cancel) · each card keeps the prompt it was rendered from (reuse or copy) · fullscreen player</sub>|
| **Prompt Refine — Include Images** 🆕<br><sub>Prompt Refine — Include Images</sub>| 🔧 Refine 입력창의 **Include Images**를 켜면 지금 첨부된 이미지(First/Last의 첫·끝 프레임, Reference의 참조 이미지)를 비전 LLM이 다시 분석해, 이미지를 바꾼 뒤에도 프롬프트를 새 이미지에 맞게 고쳐 줍니다. 끄면 텍스트만 보냅니다<br><sub>tick **Include Images** in the Refine dialog and the images attached right now are re-analysed by the vision LLM, so the prompt is rewritten to match pictures you swapped after writing it; off = text only</sub>|
| **LLM 백엔드 — Connect Custom** 🆕<br><sub>LLM backend — Connect Custom</sub>| Brief · Vision · LTX Upscale가 각각 OpenAI 호환 서버(LM Studio · Ollama · llama.cpp · 게이트웨이)를 따로 지정할 수 있습니다. 공개 주소는 HTTPS 필요, 로컬/사설망은 HTTP 가능. API 키는 *Connect & test* 때 한 번만 보내져 서버 메모리에만 머물고(저장 안 함) 입력한 서버에만 보냅니다<br><sub>Brief, Vision and LTX Upscale can each point at their own OpenAI-compatible server; public hosts need HTTPS, loopback / private LAN may use HTTP; the API key is sent once on Connect &amp; test, kept only in server memory and sent only to that server</sub>|
| **참조 영상 MP / 영상 에셋 설정** 🆕<br><sub>Reference video MP / video asset settings</sub>| 영상 타일의 **mp** 칸은 큐에 들어갈 때 영상을 그 MP까지 줄입니다(0 = 그대로, 원본보다 크게 키우지 않음, 파일은 변경 안 됨). Asset 탭의 영상 에셋은 **in/out 구간**(숫자칸 + Whole / ▶ Range), **mp (downscale)**, **Video sound**를 가지며 구간을 자른 카드에는 ✂ 표시가 붙습니다. 라이브러리 영상은 TJ_NODE의 레퍼런스 노드가 큐에 넣을 때 같은 설정을 적용합니다<br><sub>a video tile's **mp** downsizes it when queued (0 = as is, never upscaled, the file is not changed). A video asset in the Asset tab has an **in/out range** (number fields + Whole / ▶ Range), **mp (downscale)** and **Video sound**; trimmed cards show ✂. Library videos get the same settings applied by TJ_NODE's reference node when queued</sub>|
| **Face Refine** 🆕 | 이미 만든 클립에서 작게 나온 얼굴을 추적해 H3로 다시 그린 뒤 원본에 붙입니다(색·떨림·선명도는 [FaceRefine-Plus](https://github.com/AnniCodex/ComfyUI-H3-FaceRefine-Plus)가 자동 처리, **Denoise strength** 기본 0.30). Start / Length로 구간만 고칠 수 있습니다. **Turbo**(None / Turbo LoRA (Basic))는 메인 렌더와 따로 저장됩니다<br><sub>tracks small faces in a finished clip, redraws them with H3 and pastes them back (color, wobble and sharpness are handled by FaceRefine-Plus; **Denoise strength** defaults to 0.30). Start / Length limits it to a range. Its **Turbo** (None / Turbo LoRA (Basic)) is stored apart from the main render's</sub>|
| **Motion Smooth** 🆕 | Postprocess G. 타이밍이 어긋난 프레임을 RIFE로 다시 맞추고(**Fix timing**), 움직이는 곳에만 모션 블러를 넣습니다(**Blur strength** 0~3, 기본 1.0). 크기·프레임 수·fps는 그대로입니다. `rife49.pth`와 ComfyUI-TJ_NODE v2.39.0 이상 필요, 로컬 전용<br><sub>Postprocess G. Re-times frames that are off with RIFE (**Fix timing**) and adds motion blur only where things move (**Blur strength** 0–3, default 1.0). Size, frame count and fps stay the same. Needs `rife49.pth` and ComfyUI-TJ_NODE v2.39.0+; local only</sub>|
| **Turbo** 🆕 | **None** · **Turbo LoRA (Basic)**(아무 터보 LoRA나, 스텝은 LoRA에 맞게) · **AnyFlow2**(NVIDIA 4스텝, `.pt` LoRA를 Text/First-Last용과 Reference용으로 지정, 로컬 전용)<br><sub>**None** · **Turbo LoRA (Basic)** (any turbo LoRA, set the steps it was made for) · **AnyFlow2** (NVIDIA 4-step; pick the `.pt` LoRAs for Text / First-Last and for Reference; local only)</sub>|
| **Split Sigma (하이레스 마무리)** 🆕<br><sub>Split Sigma (hi-res finish)</sub>| 터보 스텝을 LOW + HIGH로 나눕니다(예: 8 = 7+1, AnyFlow2 4 = 3+1). LOW는 **Start MP**에서, 비디오 latent를 업스케일한 뒤 HIGH는 **Final MP**에서 실행합니다. 업스케일러는 **H3 Latent Upscaler**(3D / 2D 선택) 또는 **H3 Latent Upscale Tiled (TJ)**(`tile n/N` 진행 표시). 시드(Fixed)와 Start MP가 같으면 앞 단계를 다시 계산하지 않습니다(클립 하나일 때). 켜져 있는 동안 Canvas MP는 잠기고, 갤러리 카드는 연핑크 테두리입니다<br><sub>splits the turbo steps into LOW + HIGH (8 = 7+1, AnyFlow2 4 = 3+1). LOW runs at **Start MP**, the video latent is upscaled, HIGH runs at **Final MP**. Upscaler: **H3 Latent Upscaler** (3D / 2D) or **H3 Latent Upscale Tiled (TJ)** (shows `tile n/N`). With a fixed seed and the same Start MP the first part is not computed again (single clip). Canvas MP is locked while on; gallery cards get a light-pink border</sub>|
| **Asset Library** 🆕<br><sub>Asset Library</sub>| Asset 탭의 **+ Add ▾** 메뉴(Single Image · Images as a set 2-10 · Video · Audio · From Gallery)로 이미지·영상·오디오·세트를 등록·정리하고 프로젝트로 묶어, 참조 이미지를 파일 대신 에셋/프로젝트로 지정합니다. 프롬프트의 `@토큰`은 자동완성되고 LLM 작성·리파인도 같은 토큰을 씁니다<br><sub>register and organise images / videos / audio / sets in the Asset tab (**+ Add ▾**: Single Image · Images as a set 2-10 · Video · Audio · From Gallery), group them into projects, and use assets or a project as references instead of files; @tokens autocomplete in the prompt and the LLM writes with them</sub>|
| **갤러리 Load more** 🆕<br><sub>Gallery Load more</sub>| 갤러리·레퍼런스 비디오 피커가 Settings → Output의 **Gallery — items per load**(기본 50, 10–300)만큼 먼저 불러오고 *Load more*로 이어 불러옵니다. 새로고침·삭제 후에도 불러온 개수를 유지합니다<br><sub>galleries and the reference-video picker load the first page (Settings → Output → Gallery — items per load, default 50, 10–300) and more on demand; refresh / delete keep what was loaded</sub>|
| **설정 저장**<br><sub>Settings persistence</sub>| 노드 설정이 **워크플로우에 함께 저장**됩니다. 다른 PC에서 열거나 남에게 파일을 넘겨도 그대로 재현되고, 한 그래프에 노드를 여러 개 둬도 각자 값을 유지합니다<br><sub>settings are saved inside the workflow, so the file reproduces on another machine and multiple nodes keep separate values</sub>|
| **텍스트 인코더 VRAM 명시적 해제**<br><sub>Explicit text-encoder VRAM release</sub>| conditioning 계산이 끝난 직후, 샘플링 시작 직전에 텍스트 인코더를 강제로 언로드(`TJ_FreeTextEncoderVRAM`, 설치돼 있을 때만 자동 적용). 아래 "왜 이걸 만들었는가" 참고<br><sub>force-unloads the text encoder right after conditioning is built and before sampling starts (`TJ_FreeTextEncoderVRAM`, applied automatically only when installed). See "Why this exists" below</sub>|
| **Image Generator — 카메라 · Enhance · Next Gen** 🆕<br><sub>Image Generator — camera, Enhance, Next Gen</sub>| T2I/R2I에 **Camera Control**(앵글 호 · 높이 · 피사체 · 문장 수치), ✨ **Prompt Enhance**, ⌨ **Save Prompt**. R2I의 🔍 Prompt Edit은 전용 창(T2I/R2I 전환, 참조 줄을 눌러 `<Picture N>`/`@토큰` 삽입, Files 또는 Asset Library 참조 이미지 최대 9장, Write는 참조 이미지를 실제로 보냄 — OpenRouter/Connect Custom). Generate 중 **⏭ Next Gen**으로 다음 작업을 대기열에 넣습니다<br><sub>Camera Control (angle arc, height, subject, numbers in the sentence), ✨ Prompt Enhance and ⌨ Save Prompt on T2I/R2I. R2I has its own 🔍 Prompt Edit window (T2I/R2I switch, click a reference row to insert `<Picture N>` / `@token`, up to 9 reference images from Files or the Asset Library, Write really sends the reference images — OpenRouter / Connect Custom). **⏭ Next Gen** queues the next run while one is generating</sub>|
| **프롬프트 히스토리 · LLM GPU 보호**<br><sub>Prompt history · LLM GPU guard</sub>| 내가 입력한 원본 프롬프트만 기억하는 History(LLM 결과 제외). 로컬 LLM이 도는 동안 `/prompt`가 거절되고 생성 중에는 로컬 LLM이 거절됩니다(GPU 상호 배제; OpenRouter·Vertex는 제한 없음)<br><sub>History remembers only what you typed (not LLM output). While a local LLM runs, `/prompt` is refused and a local LLM is refused during generation (GPU exclusion; OpenRouter and Vertex are not limited)</sub>|
| **갤러리 폴더 · Tools · Privacy** 🆕<br><sub>Gallery folders, Tools, Privacy</sub>| 왼쪽 폴더 트리(만들기 · 이름 변경 · 삭제 · 이동 · 끌어서 이동), 🧹 Tools(정리 · 병합 · 휴지통), 🔒 Privacy, 🔍 썸네일 슬라이더, **P** 키 전체 창 갤러리<br><sub>left folder tree (create / rename / delete / move / drag-move), 🧹 Tools (cleanup / merge / Trash), 🔒 Privacy, 🔍 thumbnail slider, full-window gallery with the **P** key</sub>|
| **RunningHub 실행** 🆕<br><sub>RunningHub backend</sub>| Generate 위 **로컬 ⇄ RunningHub** 스위치. 영상·후처리·이미지·Face Refine(구간 Start/Length, 끝난 뒤 원본에 이어 붙이기)를 RunningHub에서 실행하고, 남은 포인트·계정 유형이 표시됩니다. 영상 GPU는 24/48GB 중 선택. 로컬 전용 기능은 이 PC에 있으면 "로컬"로 표시되고 그 작업만 로컬 실행됩니다. 설정은 [RunningHub backend](#-runninghub-백엔드--runninghub-backend) 참고<br><sub>a **Local ⇄ RunningHub** switch above Generate. Video, post-processing, images and Face Refine (range Start/Length, splice back into the original afterwards) can run on RunningHub; remaining points and account type are shown. Pick 24 / 48 GB GPU for video. Local-only features show as "local" when this PC has them and only that job runs locally. See [RunningHub backend](#-runninghub-백엔드--runninghub-backend)</sub>|

### 왜 텍스트 인코더를 명시적으로 내리는가 / Why explicit text-encoder unload

MiniMax H3는 한 클립 안에서 텍스트 인코더 로드 → conditioning 계산 → 디퓨즈 모델 로드 →
샘플링 → 디코드가 전부 한 큐 제출 안에서 순서대로 돕니다. 16GB급 카드에서 이 노드를 굴리며
**VRAM이 빠듯해서 나온 최적화**입니다 — ComfyUI의 스마트 메모리 관리가 필요할 때 알아서
모델을 내려주긴 하지만, 그 판단이 항상 100% 깔끔하게 텍스트 인코더를 전부 내려주는 건
아니라서(일부가 VRAM에 남는 경우가 있음), 샘플링 동안 디퓨즈 모델과 나란히 자리를 차지하며
여유 VRAM을 갉아먹었습니다. 샘플링 중엔 디퓨즈 모델만 올라와 있는 게 가장 효율적이라서,
"conditioning이 다 나온 시점"에 명시적으로 강제 언로드 지점을 그래프에 박아뒀습니다.

**구조**: [ComfyUI-TJ_NODE](https://github.com/designloves2/ComfyUI-TJ_NODE)의
`TJ_FreeTextEncoderVRAM` 노드가 이 역할을 합니다. `clip`(내릴 텍스트 인코더)과
`trigger`(CONDITIONING 등 아무 타입이나)를 입력받아 `trigger`를 그대로 통과시키기만
하면서, 그 시점에 `comfy.model_management.unload_model_and_clones(clip.patcher,
unload_additional_models=True)`를 호출합니다. 핵심은 `unload_all_models()`처럼 전부
내리는 게 아니라 **그 CLIP 모델 하나만** 콕 집어 내린다는 것 — 그래야 이미 로드해둔
디퓨즈 모델까지 같이 내려가서 최적화 의미가 없어지는 걸 피할 수 있습니다. 이 저장소에서는
`MiniMaxH3ImageToVideo`/`MiniMaxH3ReferenceToVideo`(conditioning 계산)와 `BasicGuider`
(샘플러 직전) 사이에 이 노드를 끼워 넣는 식으로 그래프를 구성합니다
(`web/minimax/graph_builder_minimax.js`). 노드가 설치돼 있지 않으면 조용히 건너뛰고
평소대로 동작합니다.

**남들도 쓰거나 만들 수 있게 공개합니다.** 어떤 워크플로우든 "텍스트 인코더로 conditioning을
다 뽑고 → 그 다음 디퓨즈 모델을 로드/샘플링"하는 순서라면 똑같이 적용 가능한 범용 기법입니다
— `TJ_FreeTextEncoderVRAM`을 conditioning 출력 바로 뒤에 끼워 넣기만 하면 됩니다(CLIPTextEncode
등 어떤 노드 조합이든 무방). 직접 만들고 싶다면 핵심은 이 세 줄뿐입니다:
```python
import comfy.model_management as mm
mm.unload_model_and_clones(clip.patcher, unload_additional_models=True)
mm.soft_empty_cache()
```
주의할 점: negative conditioning을 별도로 인코딩하는 모델(SD1.5/SDXL류, CFGGuider 사용)은
positive만 트리거로 걸면 negative 인코딩이 이 노드보다 늦게 끝날 위험이 있어, 그런 모델을
지원하려면 트리거를 두 개(positive/negative) 받게 확장하는 게 안전합니다. MiniMax H3처럼
`BasicGuider`(positive만 있음)만 쓰는 모델은 이 문제가 없습니다.

MiniMax H3 runs text-encoder load → conditioning → diffusion-model load → sampling →
decode all inside one queue submission per clip. This optimization came out of running this
node on a 16GB card and needing to squeeze out every bit of headroom — ComfyUI's smart memory
management unloads models when needed, but that judgment doesn't always fully clean out the
text encoder (a piece can linger in VRAM), quietly eating into the headroom sampling needs.
The diffusion model alone is the most efficient thing to have resident during sampling, so an
explicit forced-unload checkpoint is placed right at "conditioning is done."

**How it works**: [ComfyUI-TJ_NODE](https://github.com/designloves2/ComfyUI-TJ_NODE)'s
`TJ_FreeTextEncoderVRAM` node does this. It takes `clip` (the text encoder to unload) and
`trigger` (any type — CONDITIONING, etc.), passes `trigger` straight through, and as a side
effect calls `comfy.model_management.unload_model_and_clones(clip.patcher,
unload_additional_models=True)` at that point. The key is that this targets **only that one
CLIP model** — not `unload_all_models()`, which would also drop the already-loaded diffusion
model and defeat the point. Here it's inserted between conditioning
(`MiniMaxH3ImageToVideo`/`MiniMaxH3ReferenceToVideo`) and the sampler's `BasicGuider`
(`web/minimax/graph_builder_minimax.js`), skipped silently if the node isn't installed.

**Published so others can use or build it too** — this is a general technique for any
workflow shaped "text encoder produces conditioning, then a diffusion model loads and
samples": drop `TJ_FreeTextEncoderVRAM` right after the conditioning output (works with any
node combination, not just CLIPTextEncode). To build your own, the core is just those three
lines above. Caveat: models that encode negative conditioning separately (SD1.5/SDXL-style,
CFGGuider) risk the negative encode finishing after this node if only positive is wired as
the trigger — supporting those safely needs two triggers (positive/negative). Models using
only `BasicGuider` (positive-only), like MiniMax H3, don't have this problem.

### 필수 모델 / Required Models

| 종류<br><sub>Type</sub>| 경로<br><sub>Path</sub>| 비고<br><sub>Notes</sub>|
|---|---|---|
| Diffusion Model (FL2VA) | `models/diffusion_models/` | Text only · First/Last 모드용<br><sub>for text-only and first/last modes</sub>|
| Diffusion Model (REF2VA) | `models/diffusion_models/` | Reference 모드용<br><sub>for reference mode</sub>|
| Text Encoder | `models/text_encoders/` | Qwen3-VL 계열, `CLIPLoader type=minimax`<br><sub>Qwen3-VL, loaded with `type=minimax`</sub>|
| Video VAE / Audio VAE | `models/vae/` | 두 개 모두 필요<br><sub>both are required</sub>|
| Turbo LoRA / AnyFlow2 LoRA (선택) | `models/loras/` | Turbo = Turbo LoRA (Basic) 또는 AnyFlow2일 때. AnyFlow2의 `.pt` 파일은 [여기](https://huggingface.co/dc-ai/AnyFlow2-LoRA-Collections)서 직접 받습니다<br><sub>when Turbo = Turbo LoRA (Basic) or AnyFlow2. Download the AnyFlow2 `.pt` files [here](https://huggingface.co/dc-ai/AnyFlow2-LoRA-Collections)</sub>|
| RelayVSR UNET + VAE (선택) 🆕 | `models/diffusion_models/` · `models/vae/` | Upscale / Postprocess = RelayVSR. x2 쌍 권장(16GB), x4는 어려움<br><sub>when Upscale / Postprocess = RelayVSR; the x2 pair is the one for 16GB, x4 is hard</sub>|
| ReCaVSR transformer (선택) 🆕 | `models/recavsr/` | Upscale / Postprocess = ReCaVSR (`prompt.safetensors`, `flashdecoder.safetensors`도 같은 폴더)<br><sub>when Upscale / Postprocess = ReCaVSR (with `prompt.safetensors` and `flashdecoder.safetensors` in the same folder)</sub>|
| TaoMate-RefVSR (선택) 🆕 | `models/loras/` · `models/latent_upscale_models/` | `TaoMate-RefVSR-1550-raw-PCA-r16.safetensors` · `TaoMate-RefVSR-upsampler.safetensors` ([다운로드](https://huggingface.co/Denoche/ComfyUI-TaoMate-RefVSR)), H3 모델은 `minimax_h3_ref2va_pruned_int8_convrot`<br><sub>when Upscale / Postprocess = TaoMate-RefVSR</sub>|
| CrispVAE (선택) 🆕 | `models/vae/` | `minimax_h3_crispvae_int8_convrot.safetensors` ([다운로드](https://huggingface.co/indhic-ai/MiniMax-H3-CrispVAE), 1.6GB) — 없으면 Video VAE로 디코딩<br><sub>optional; without it the Video VAE decodes</sub>|
| CodecOPSD LoRA (선택) 🆕 | `models/loras/` | `codecopsd_minimax_h3_ref2va.safetensors` 2.6GB, Reference 모드의 CodecOPSD용 ([설치 방법](#codecopsd-install))<br><sub>for CodecOPSD in Reference mode</sub>|

다운로드 / Download: [Comfy-Org/MiniMax-H3](https://huggingface.co/Comfy-Org/MiniMax-H3)

### 필수 · 선택 커스텀 노드 / Required & Optional Custom Nodes

| 노드<br><sub>Node</sub>| 용도<br><sub>Purpose</sub>| 없으면<br><sub>If missing</sub>|
|---|---|---|
| ComfyUI 코어<br><sub>ComfyUI core</sub>| `MiniMaxH3ImageToVideo` · `MiniMaxH3ReferenceToVideo` · `MiniMaxH3SigmaShift` · `CreateVideo` · `SaveVideo` | **필수**<br><sub>required</sub>|
| [ComfyUI-KJNodes](https://github.com/kijai/ComfyUI-KJNodes) | 라이브 프리뷰 · SageAttention 패치<br><sub>live preview, SageAttention patch</sub>| 프리뷰만 비활성<br><sub>preview disabled</sub>|
| [ComfyUI-MiniMaxH3-FirstBlockCache](https://github.com/duckyshell/ComfyUI-MiniMaxH3-FirstBlockCache) | 스텝 캐시 가속<br><sub>step-reuse cache</sub>| 해당 옵션만 비활성<br><sub>that option disabled</sub>|
| [ComfyUI-PlagueKind-Nodes](https://github.com/PlagueKind/ComfyUI-PlagueKind-Nodes) | H3 SLA Attention<br><sub>block-sparse attention</sub>| 해당 옵션만 비활성<br><sub>that option disabled</sub>|
| [ComfyUI-sol-attn](https://github.com/designloves2/ComfyUI-sol-attn) | H3 Sol 어텐션 · Fused Modulation<br><sub>H3 Sol attention + AdaLN fusion</sub>| 해당 옵션만 비활성<br><sub>that option disabled</sub>|
| [ComfyUI-SolAttn_triton](https://github.com/kijai/ComfyUI-SolAttn_triton) | SolAttn 가속<br><sub>SolAttn acceleration</sub>| Accel=SolAttn 비활성<br><sub>SolAttn disabled</sub>|
| [ComfyUI-ReCaVSR](https://github.com/PedroMarinhoDev/ComfyUI-ReCaVSR) 🆕 | ReCaVSR 업스케일 (`ReCaVSRLoader` · `ReCaVSRUpscale`)<br><sub>ReCaVSR upscale</sub>| Upscale=ReCaVSR 비활성<br><sub>ReCaVSR upscale disabled</sub>|
| [ComfyUI-TaoMate-RefVSR](https://github.com/1Kynx/ComfyUI-TaoMate-RefVSR) 🆕 | TaoMate-RefVSR 업스케일<br><sub>TaoMate-RefVSR upscale</sub>| Upscale=TaoMate-RefVSR 비활성<br><sub>TaoMate-RefVSR disabled</sub>|
| [ComfyUI-H3-CrispVAE](https://github.com/dheeai/ComfyUI-H3-CrispVAE) 🆕 | H3 영상 디코딩 2.3~2.5배 빠름<br><sub>H3 video decoding 2.3–2.5x faster</sub>| 기존 Video VAE로 디코딩<br><sub>the normal Video VAE decodes</sub>|
| [CodecOPSD](https://github.com/Kiteretsu77/CodecOPSD) 🆕 (비상업, 자동 설치 안 됨 → [설치 방법](#codecopsd-install) / non-commercial, not installed automatically) | CodecOPSD 스위치 (`CodecOPSDRef2VAEncode` · `CodecOPSDLoRA`)<br><sub>CodecOPSD switch</sub>| CodecOPSD 아이콘 비활성<br><sub>CodecOPSD icon disabled</sub>|
| [ComfyUI-MiniMaxH3Mod](https://github.com/Luisacaotica/ComfyUI-MiniMaxH3Mod) 🆕 | RefMod (`MiniMaxH3RefModsLoader` · `MiniMaxH3RefModApply`)<br><sub>RefMod layer</sub>| RefMod 섹션 "Not installed", Asset 탭 Mods 비어 있음<br><sub>RefMod section shows "Not installed", Asset > Mods empty</sub>|
| [AnyFlow2](https://github.com/NVlabs/AnyFlow/tree/anyflow2-comfyui) 🆕 | AnyFlow2 4스텝 Turbo (`AnyFlow2LoraLoader` · `AnyFlow2Sigmas`)<br><sub>AnyFlow2 4-step turbo</sub>| Turbo=AnyFlow2 비활성<br><sub>AnyFlow2 disabled</sub>|
| [Nvidia RTX Nodes](https://github.com/Comfy-Org/Nvidia_RTX_Nodes_ComfyUI) | RTX Video Super Resolution | RTX 업스케일만 비활성<br><sub>RTX upscale disabled</sub>|
| [ComfyUI-Spectrum-MiniMax-H3](https://github.com/xmarre/ComfyUI-Spectrum-MiniMax-H3) | Spectrum 가속<br><sub>Spectrum acceleration</sub>| Accel=Spectrum 비활성<br><sub>Spectrum disabled</sub>|
| [ComfyUI-VideoHelperSuite](https://github.com/Kosinkadink/ComfyUI-VideoHelperSuite) | Reference 모드의 **레퍼런스 비디오** 입력<br><sub>reference video inputs</sub>| 레퍼런스 비디오만 비활성 (이미지·오디오는 정상)<br><sub>reference videos disabled</sub>|
| ComfyUI-TJ_NODE (같은 제작자, 필요)<br><sub>ComfyUI-TJ_NODE (same author, required for some features)</sub>| `TJ_H3_AudioLock`(오디오 락) · `TJ_H3_LatentContinuation` + `TJ_H3_Save/LoadLatentCheckpoint`(Continuity: One-Take)<br><sub>`TJ_H3_AudioLock` (audio lock) · `TJ_H3_LatentContinuation` + `TJ_H3_Save/LoadLatentCheckpoint` (Continuity: One-Take)</sub>| 해당 기능만 비활성 — Continuity 메뉴에서 One-Take가 회색으로 비활성화되고 이유가 표시됨<br><sub>that feature disabled — One-Take stays in the Continuity menu, greyed out with a reason</sub>|

> 선택 노드는 설치 안 돼 있으면 **해당 기능만 꺼지고 나머지는 정상 동작**합니다 (설정 화면에 상태 표시).
> Optional packs degrade gracefully — the matching feature switches off and everything else still runs (status is shown in Settings).

<a id="codecopsd-install"></a>
### CodecOPSD 직접 설치 / Installing CodecOPSD yourself 🆕

> ⚠ **CodecOPSD는 비상업 라이선스라 `install_requirements`로 자동 설치되지 않습니다.** 연구 목적 사용은 무료이고, 상업적 이용(제품·서비스·수익 목적)은 저작자의 별도 허락이 필요합니다. **유튜브 수익이나 판매용 영상처럼 돈과 관련된 용도라면 저작자에게 먼저 문의하세요.** 설치하기 전에 [라이선스 원문](https://github.com/Kiteretsu77/CodecOPSD/blob/main/LICENSE)을 확인하세요. LoRA 파일은 [MiniMax Community License](https://huggingface.co/HikariDawn/CodecOPSD-H3-Ref2VA/blob/main/LICENSE)를 따릅니다.
> ⚠ **CodecOPSD has a non-commercial license, so `install_requirements` does not install it.** Research use is free; commercial use needs a separate license from its authors. **For anything that involves money, such as monetized YouTube videos or videos made for sale, ask the authors first.** Read the [license](https://github.com/Kiteretsu77/CodecOPSD/blob/main/LICENSE) first. The LoRA file follows the [MiniMax Community License](https://huggingface.co/HikariDawn/CodecOPSD-H3-Ref2VA/blob/main/LICENSE).

필요한 것: Windows 또는 Linux(macOS 불가), NVIDIA RTX 30 시리즈 이상. / Needs Windows or Linux (no macOS) and an NVIDIA RTX 30 series card or newer.

**1. 노드 받기 / Get the node**

[CodecOPSD 저장소](https://github.com/Kiteretsu77/CodecOPSD)에서 **Code → Download ZIP**으로 받아 압축을 풀고, 그 안의 **`comfyui` 폴더만** `custom_nodes`에 복사한 뒤 이름을 `ComfyUI-CodecOPSD`로 바꿉니다. 저장소 전체를 `custom_nodes`에 넣으면 안 됩니다.
<sub>Download the repository as a ZIP, unzip it, copy **only its `comfyui` folder** into `custom_nodes` and rename it to `ComfyUI-CodecOPSD`. Do not put the whole repository there.</sub>

**2. LoRA 받기 / Get the LoRA**

[`codecopsd_minimax_h3_ref2va.safetensors`](https://huggingface.co/HikariDawn/CodecOPSD-H3-Ref2VA/blob/main/codecopsd_minimax_h3_ref2va.safetensors)(2.6GB)를 받아 `models/loras`에 넣습니다. `models/loras/MinimaxH3`처럼 하위 폴더에 넣어도 됩니다.
<sub>Put the 2.6 GB file into `models/loras`; a subfolder is fine.</sub>

두 가지를 넣은 뒤의 폴더 모양 / The folders afterwards:

```text
ComfyUI/
├─ custom_nodes/
│  └─ ComfyUI-CodecOPSD/          ← 저장소의 comfyui 폴더 / the repository's comfyui folder
│     ├─ __init__.py              ← 이 파일이 바로 보여야 정상 / must be directly here
│     ├─ nodes.py
│     ├─ requirements.txt
│     └─ codecopsd_lib/
└─ models/
   └─ loras/
      └─ codecopsd_minimax_h3_ref2va.safetensors
```

**3. 필요한 파이썬 패키지 설치 / Install its Python packages**

ComfyUI를 끄고, `custom_nodes/ComfyUI-CodecOPSD` 폴더에서 명령 창을 열어 실행합니다.
<sub>Close ComfyUI, open a terminal in `custom_nodes/ComfyUI-CodecOPSD` and run:</sub>

```bat
..\..\..\python_embeded\python.exe -m pip install -r requirements.txt
```

포터블이 아니면 ComfyUI가 쓰는 파이썬으로 `python -m pip install -r requirements.txt`를 실행합니다.
<sub>Not portable: run `python -m pip install -r requirements.txt` with the Python ComfyUI uses.</sub>

**4. 켜기 / Turn it on**

ComfyUI를 다시 시작하고 브라우저를 새로고침합니다. MiniMax H3 노드의 **Reference to Video**에서 SEED 위 **CodecOPSD** 아이콘이 켜져 있으면, 그 아래 칸에서 LoRA를 한 번 고릅니다. 고른 LoRA는 기억되고, 고르기 전에는 적용되지 않습니다. 아이콘이 흐리면 마우스를 올려 이유를 확인하세요(설치 안 됨, 또는 AnyFlow2인데 Tiled 업스케일러가 아님).
<sub>Restart ComfyUI and refresh the page. In **Reference to Video** the **CodecOPSD** icon above SEED is on; pick the LoRA once under it (it is remembered, and nothing is applied until then). If the icon is greyed out, hover over it for the reason (not installed, or AnyFlow2 without the Tiled upscaler).</sub>

---

## LTX 2.5 ONE STUDIO — 기능 상세 🧪
## LTX 2.5 ONE STUDIO — Feature Details 🧪

> 🧪 실험적 — LTX 2.5(Lightricks) 영상+오디오 생성 노드. H3 노드와 같은 화면 구성에 LTX 전용 부분만 새로 만들었습니다.
> 🧪 Experimental — LTX 2.5 (Lightricks) video + audio node. It copies the H3 layout and rewrites only the LTX-specific parts.

**모드 / Modes**

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **Text To Video** | 클립당 프롬프트 한 칸으로 생성<br><sub>one prompt box per clip</sub>|
| **Image to Video (F/L)** | 첫/마지막 프레임 1~2장(마지막 이미지는 첫 이미지 모양으로 중앙 크롭)<br><sub>one or two frames (the last image is centre-cropped to the first)</sub>|
| **LTX Director** | 클립마다 **세그먼트 타임라인**(텍스트·이미지 세그먼트, 프롬프트 릴레이). 타임라인 편집기는 LTX Director 코드를 복사해 온 것입니다(GPL-3.0, 아래 출처)<br><sub>a **segment timeline** per clip (text and image segments, prompt relay). The editor is copied from the LTX Director (GPL-3.0, credits below)</sub>|
| **Postprocess** · **Asset** | H3와 같은 후처리 체인, Asset Library<br><sub>the same post-processing chain and Asset Library as H3</sub>|

**주요 기능 / Key features**

- **2단계 렌더** — 절반 크기 → 2배 latent 업스케일 → 정제. 프레임은 8n+1, 24fps, 최종 크기는 64의 배수.
- **two-stage render** — half size → 2x latent upscale → refine. Frames are 8n+1 at 24 fps, final size snaps to multiples of 64.
- **Prompt Write / Refine** — LTX-2.5 프롬프트 가이드로 클립과 세그먼트를 계획하고, 글로벌 프롬프트도 Refine 할 수 있습니다. 프롬프트 세트는 H3와 완전히 분리되어 있습니다.
- **Prompt Write / Refine** — plan clips and segments with the LTX-2.5 prompt guide; the global prompt can be refined too. Prompt sets are fully separate from H3.
- **Last Frame Chain** — 이전 클립의 마지막 프레임이 다음 클립의 첫 프레임. 갤러리는 **Extend / Reuse**, ⏭ Next Gen, 폴더 트리·Tools·Privacy를 H3와 같이 지원합니다.
- **Last Frame Chain** — the previous clip's last frame becomes the next first frame. The gallery has **Extend / Reuse**, ⏭ Next Gen, the folder tree, Tools and Privacy like H3.
- **모델 설정** — ⚙ Settings → LTX Model에서 한 번만 지정(LTX 모델 · 텍스트 인코더 · 비디오/오디오 VAE · latent 업스케일러, distilled LoRA 스위치는 non-distilled 모델 전용). 레퍼런스 기능(`@ref`, MSR)은 원본처럼 숨겨져 있습니다.
- **Model settings** — set once in ⚙ Settings → LTX Model (LTX model · text encoder · video / audio VAE · latent upscaler; the distilled LoRA switch is for a non-distilled model only). Reference features (`@ref`, MSR) stay hidden, as in the original.
- **프롬프트 히스토리** — 입력한 원본만 기억(`ltx25`). **H3 영상 → LTX Upscale**: H3 클립을 LTX로 업스케일하는 H3의 4번째 모드가 있습니다.
- **Prompt history** — remembers only what you typed (`ltx25`). **H3 → LTX Upscale**: H3 has a fourth mode that upscales an H3 clip with LTX.

> **출처 / Credits** — LTX Director 코드는 CGlide의 [LTX-2.5-Director](https://github.com/CGlide/LTX-2.5-Director)(WhatDreamsCost의 [LTX Director](https://github.com/WhatDreamsCost/WhatDreamsCost-ComfyUI) 포크, 둘 다 GPL-3.0)에서 가져왔고, LTX 모델은 [Lightricks](https://github.com/Lightricks)의 것입니다. 자세한 변경 사항은 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). 이 폴더(`ltx25_studio_backend/director/`, `web/ltx25/director/`)는 GPL-3.0 전용이라 다른 비 GPL 프로젝트로 복사하지 마세요.
> **Credits** — the LTX Director code comes from CGlide's [LTX-2.5-Director](https://github.com/CGlide/LTX-2.5-Director) (a fork of WhatDreamsCost's [LTX Director](https://github.com/WhatDreamsCost/WhatDreamsCost-ComfyUI), both GPL-3.0); the LTX models are by [Lightricks](https://github.com/Lightricks). Changes are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Those folders (`ltx25_studio_backend/director/`, `web/ltx25/director/`) are GPL-3.0 only — do not copy them into a non-GPL project.

---

## MusicMaker ONE STUDIO — 기능 상세 🧪
## MusicMaker ONE STUDIO — Feature Details 🧪

> 🧪 실험적 — 음악(노래·연주곡) 생성 노드. 노드 하나에서 세 엔진을 전환합니다.
> 🧪 Experimental — a music (song / instrumental) node. One node switches between three engines.

**엔진 / Engines**

| 엔진<br><sub>Engine</sub>| 그래프<br><sub>Graph</sub>| 특징<br><sub>Notes</sub>|
| --- | --- | --- |
| **Ace-Step 1.5** *(기본값 / default)* | `DualCLIPLoader(ace)` + `ModelSamplingAuraFlow` + `KSamplerSelect` + **3-스테이지 `SamplerCustom`** (progressive refine) + `VAEDecodeAudio` | 48 kHz, 깨끗한 고역. `TextEncodeAceStepAudio1.5`가 BPM·키·박자·언어를 **구조화된 입력**으로 받음. JKASS 품질 샘플러(`jkass_quality`) 사용 → `JK-AceStep-Nodes` 필요<br><sub>48 kHz, clean highs. BPM / key / time-sig / language are structured inputs. Uses the JKASS quality sampler → needs `JK-AceStep-Nodes`</sub>|
| **MiniMax Music 3** | `CLIPLoader(minimax)` + `MiniMaxMusic3TextEncode` + `KSampler` 1회 + `ConditioningZeroOut` 네거티브 + `VAEDecodeAudio(Tiled)` | 구조화된 필드 없음 — BPM·키·박자·보컬은 캡션 텍스트에 녹여 전달. 오디오 VAE가 ~16.5 kHz에서 브릭월, 5–12 kHz를 광대역 노이즈로 렌더 → 보컬이 "바람 소리"처럼 들릴 수 있음(모델 특성, cfg 문제 아님)<br><sub>no structured fields — BPM / key / vocals are folded into the caption text. The audio VAE brick-walls at ~16.5 kHz and renders 5–12 kHz as broadband noise, so vocals can sound "windy" (a model trait, not a cfg artifact)</sub>|
| **YuE2** | `CheckpointLoaderSimple`(모델·CLIP·VAE 한 파일) + `YuE2GenerateABC`(선택) + `YuE2GenerateMusic` + `KSampler`(32스텝 고정) + `VAEDecodeAudio` | **Text to Music**(스타일+가사로 작곡, 멜로디 스케치 자동 또는 직접 그린 멜로디 사용)와 **Cover Music**(올린 녹음의 멜로디를 SheetSage2가 악보로 옮기고 그걸 따라 새 곡 생성) 두 모드. 별도 네거티브 프롬프트·LoRA 슬롯 없음<br><sub>**Text to Music** (compose from style + lyrics, with an auto-sketched or a hand-made melody) and **Cover Music** (SheetSage2 transcribes an uploaded recording's melody and a new song follows it). No separate negative prompt and no LoRA slot</sub>|

**Melody Editor (YuE2 · Text to Music)**

- 작곡 패널의 **Melody** 섹션에서 `🎹 Open Melody Editor…` → 피아노롤이 열립니다. **✎ Pen**으로 노트를 그리거나(드래그로 이동·길이 조절, 우클릭/더블클릭/Del 삭제, 박스 선택, 복사·붙여넣기, 방향키, Quantize, Undo/Redo), **● 녹음**으로 입력합니다.
- **실물 MIDI 건반**: `🎛 Connect MIDI` → 장치 선택(All / 개별) · ↻ 재검색 · 핫플러그 · 마지막 장치 기억 · 활동 LED. 브라우저의 Web MIDI를 쓰므로 **Chrome / Edge**에서 동작하고, 처음 한 번 접근 허용이 필요합니다(건반은 브라우저를 여는 PC에 연결).
- **컴퓨터 키보드**: `Z–M` / `Q–P`가 건반, `[` `]`가 옥타브. 녹음은 카운트인(0/1/2마디) · 메트로놈 · 루프 · 입력 Quantize를 지원하고, 누르는 동안 노트가 실시간으로 길어지며, 소리가 귀에 닿는 출력 지연을 보정합니다.
- **건반 소리**: 내장 신디사이저 또는 직접 올린 음원 파일(wav 등)을 **샘플 악기**로 사용합니다(루트 노트 기준으로 음높이를 옮겨 재생, 루트는 파일명/오디오로 자동 감지, 브라우저에 저장).
- **MIDI 파일**: 가져오기(여러 트랙이면 선택)와 내보내기. BPM · 박자(4/4, 3/4, 6/8 …) · 조 · 마디 수 설정.
- **적용**: ✓ Apply Melody → "Use my melody"가 켜지고, 멜로디는 단선율 ABC 악보(마지막 노트가 있는 마디까지)로 `YuE2GenerateMusic`에 `melody` 모드로 전달됩니다. 코드(동시 음)는 한 음(최고음/최저음 선택)으로 줄여집니다. 곡 길이는 Length 슬라이더가 아니라 멜로디 길이를 따릅니다.
<sub>Open the **Melody** section in the compose panel → `🎹 Open Melody Editor…`. Draw notes with **✎ Pen** (drag to move / resize, right-click / double-click / Del to delete, box select, copy-paste, arrow keys, Quantize, Undo/Redo) or record with **●**. **Real MIDI keyboard**: `🎛 Connect MIDI` → pick a device (All / one) · ↻ rescan · hot-plug · remembers the last device · activity LED; it uses the browser's Web MIDI, so it works in **Chrome / Edge** and asks for access once (the keyboard must be plugged into the PC running the browser). **Computer keyboard**: `Z–M` / `Q–P` are keys, `[` `]` change octave. Recording has a count-in (0/1/2 bars), metronome, loop and input quantize, notes grow while a key is held, and output latency is compensated. **Sound**: the built-in synth or an audio file (wav, …) loaded as a **sample instrument** (pitch-shifted from its root note, auto-detected, stored in the browser). **MIDI files**: import (pick tracks) and export; BPM · meter · key · bars are editable. **Apply**: ✓ Apply Melody turns on "Use my melody" and sends a single-line ABC score (up to the bar of the last note) to `YuE2GenerateMusic` in `melody` mode; chords are reduced to one note (highest / lowest). The song length follows the melody, not the Length slider.</sub>

**작곡 패널 / Compose panel**

- **Style** — 스타일 캡션(짧게 쓰면 ✨로 확장) + 스타일 칩. **Reroll**로 다른 표현 재작성.
- **Lyrics** — `[Verse]`/`[Chorus]` 태그 가사. 비어 있으면 제목·브리프에서 ✨로 작성. **Song / Instrumental 토글** — Instrumental이면 가사·보컬 섹션이 숨겨지고 가사 없이 렌더.
- **Vocals** — gender / delivery / tone. `auto`가 아니면 캡션에 반영(✨나 Reroll 안 눌러도 그래프 빌드 시 적용).
- **BPM · key · time signature · Length** — Ace-Step은 구조화 입력, MiniMax는 캡션 힌트. 브리프에 `3:00` / `3분`이 있으면 슬라이더보다 우선.
- **Advanced** — MiniMax: steps · sampler cfg · **guidance (cfg_scale, 텍스트 인코더 별도 노브)** · top_k · tiled decode. Ace-Step: cfg_scale · temperature · top_p / min_p / top_k · shift · **샘플링 스테이지**(1 항시, 2·3 체크박스 — 3은 2가 켜져야 활성, 끄면 이후 캐스케이드).
- **LoRA** — 최대 3개 (`LoraLoaderModelOnly` 체인, 두 엔진 공용).

**대기 큐 / Generation queue**

- ▶ Generate → 패널 전체를 스냅샷하고 플레이리스트 상단에 잡 카드 추가. 워커 1개가 FIFO로 소진(ComfyUI가 실제 실행을 직렬화).
- 카드별 ✕ — 대기 중이면 큐에서 제거, 실행 중이면 `/interrupt` 후 다음 잡으로. **Stop**은 큐 전체 비움.
- 클릭 후 패널을 수정해도 이미 스냅샷된 잡에는 반영되지 않음.

**LLM (캡션 · 가사) / LLM**

- 백엔드 4종: **Local GGUF**(`ComfyUI-TJ_NODE`), **OpenRouter**(클라우드), **ComfyUI TextGenerate**, **Connect Custom**(OpenAI 호환 서버, URL·모델·컨텍스트 지정). Settings에서 선택.
- 가사 작성 시 실제 곡 길이를 전달하고, 프롬프트에 길이별 구조표가 들어 있어 3분 곡이 20초짜리 가사로 나오지 않음.
- OpenRouter는 reasoning 모델이 `finish_reason=length`로 빈 응답을 주면 토큰 2배 + reasoning 포함으로 1회 재시도 후 답을 추출. reasoning 모델이 계속 실패하면 non-reasoning 모델 추천 메시지.

**플레이리스트 / Playlist**

- 인라인 플레이어(재생/일시정지, 다음/이전, single/continuous 토글), 즐겨찾기, 트랙별 **Info**(엔진·길이·시드·사용 LLM·파라미터) / **Reuse**.
- **태그** — 생성 직후, 그리고 제목·가사·커버를 바꿀 때마다 ffmpeg(스트림 복사, 재인코딩 없음)로 **저장된 파일 자체**에 제목·아티스트·앨범·스타일 코멘트·엔진·전체 가사·시드·커버 아트가 박힙니다(FLAC/MP3, Opus는 커버 제외). 이전에 만든 곡은 메타를 다시 저장하면 채워집니다.
- **↓ Download** — 위 파일을 변환 없이 그대로 내려받습니다(확장자는 원본 그대로).
- **↻ Refresh** — 다른 세션/웹앱에서 추가·삭제된 곡을 노드 리로드 없이 반영.
- **커버** — `Auto-generate album cover (Krea2)` 기본 ON. `⋯ → Regenerate cover`로 Auto(제목+가사) / Prompt(직접 설명 → LLM → Krea2 프롬프트) 선택. `⋯ → Cover Image Copy / Paste / Upload / From Gallery`로 이미 있는 커버를 다른 트랙에 붙여넣거나(여러 곡 선택 시 전체에 적용), 이미지를 올리거나, 이미지 노드 갤러리에서 골라 정사각으로 잘라 쓸 수 있습니다. 작곡 패널의 **Use my own cover image**를 지정하면 이후 생성 곡은 Krea2 대신 그 커버를 씁니다.
- **저장 폴더** — Settings에서 지정, 저장 위치와 플레이리스트 스캔 둘 다에 반영.
- **눈가리기** — 각 커버에 👁 토글(서버 공유 목록).
- **iOS Safari** — 탭 시 동기 재생(제스처 스코프), FLAC은 브라우저가 못 읽으면 `/music_one/download` MP3로 대체.

**그 밖의 기능 / More**

- **프롬프트 히스토리** — Style과 Lyrics 각각 입력한 원본만 기억(`music_style` · `music_lyrics`).
- **Prompt history** — remembers only what you typed, separately for Style and Lyrics (`music_style`, `music_lyrics`).
- **RunningHub** — 세 엔진과 커버 생성을 RunningHub에서 실행할 수 있습니다(Generate 위 스위치).
- **RunningHub** — the three engines and the cover can run on RunningHub (switch above Generate).
- **로컬 LLM 컨텍스트** — 로컬 GGUF의 n_ctx는 기본 16000이고 필요하면 자동으로 늘어납니다.
- **Local LLM context** — the local GGUF n_ctx defaults to 16000 and grows automatically when needed.

**필수 · 선택 노드 / Required & Optional Custom Nodes**

| 노드<br><sub>Node</sub>| 용도<br><sub>Purpose</sub>| 없으면<br><sub>If missing</sub>|
| --- | --- | --- |
| ComfyUI 코어<br><sub>ComfyUI core</sub>| `MiniMaxMusic3TextEncode` · `EmptyMiniMaxMusic3LatentAudio` · `TextEncodeAceStepAudio1.5` · `EmptyAceStep1.5LatentAudio` · `ModelSamplingAuraFlow` · `KSamplerSelect` · `BasicScheduler` · `SamplerCustom` · `VAEDecodeAudio` · `SaveAudioAdvanced` · `YuE2GenerateABC` · `YuE2GenerateMusic` · `EmptyYuE2LatentAudio` · `SheetSage2AudioToABC` | **필수** (최신 ComfyUI 필요)<br><sub>required (recent ComfyUI)</sub>|
| [JK-AceStep-Nodes](https://github.com/jeankassio/JK-AceStep-Nodes)| JKASS 품질 샘플러 (`jkass_quality`)<br><sub>JKASS quality sampler</sub>| Ace-Step 엔진의 기본 샘플러 실패 — Settings에서 다른 샘플러로 바꾸거나 설치<br><sub>the Ace-Step engine's default sampler fails — pick another in Settings, or install it</sub>|
| [ComfyUI-Openrouter_node](https://github.com/gabe-init/ComfyUI-Openrouter_node)| OpenRouter LLM 키 저장소 (선택)<br><sub>OpenRouter LLM key store (optional)</sub>| OpenRouter LLM 백엔드만 비활성 (로컬·TextGenerate는 정상)<br><sub>only the OpenRouter LLM backend is disabled</sub>|
| ComfyUI-TJ_NODE| 로컬 GGUF LLM · `TextGenerate` · `TJ_MultiImageLoader`<br><sub>local GGUF LLM path</sub>| 로컬 LLM 백엔드만 비활성 (OpenRouter는 정상)<br><sub>only the local LLM backend is disabled</sub>|

**필수 모델 / Required Models**

Ace-Step 1.5 / MiniMax Music 3 모델은 각자 배포처에서 받아 `models/` 아래에 놓고 Settings에서 지정합니다 (Diffusion / Text Encoder(들) / Audio VAE). 어떤 엔진을 쓰느냐에 따라 필요한 파일이 다릅니다.
Download the Ace-Step 1.5 / MiniMax Music 3 model files from their own distributions, place them under `models/`, and pick them in Settings (Diffusion / Text Encoder(s) / Audio VAE). Which files you need depends on the engine.

**YuE2**는 체크포인트 한 파일(`models/checkpoints/` — 예: `yue2_3b_int8_convrot.safetensors`, 모델·CLIP·VAE 포함)을 Settings의 YuE2 탭에서 지정하고, **Cover Music**에는 추가로 SheetSage2 오디오 인코더(`models/audio_encoders/sheetsage2_bf16.safetensors`)가 필요합니다.
**YuE2** needs one checkpoint file (in `models/checkpoints/` — e.g. `yue2_3b_int8_convrot.safetensors`, containing model + CLIP + VAE) picked in Settings → YuE2; **Cover Music** additionally needs the SheetSage2 audio encoder (`models/audio_encoders/sheetsage2_bf16.safetensors`).

---

## ITDA ONE STUDIO — 기능 상세
## ITDA ONE STUDIO — Feature Details

> 영상·오디오를 3개 레인에 올려 자르고 이어 붙이는 **스티치 타임라인** 노드입니다("잇다" = 이어 붙이다). 별도 ITDA 노드 팩에 의존하지 않고 그 코드를 이 패키지에 그대로 흡수했습니다.
> A **stitch timeline** node: put video and audio on three lanes, cut and join them. It no longer depends on a separate ITDA pack — that code was absorbed into this package as-is.

| 항목<br><sub>Item</sub>| 설명<br><sub>Description</sub>|
| --- | --- |
| **편집 / Editing** | 분할 · 그룹 · 스티치 · 스냅 · 박스 선택 · 복사/붙여넣기 · 웨이브폼 · 줌/스크럽 · 전체 화면<br><sub>split · group · stitch · snap · box-select · copy-paste · waveforms · zoom / scrub · full screen</sub>|
| **자동화 / Automation** | Auto Stitch · 장면 감지 · 비트 감지 · 버전 · Pre-render<br><sub>Auto Stitch · scene detect · beat detect · versions · pre-render</sub>|
| **미디어 빈 / Media bin** | 로컬 영상·오디오 업로드, 그리고 **H3 영상 갤러리 · MusicMaker 플레이리스트에서 바로 불러오기**<br><sub>local video / audio upload, plus **import straight from the H3 video gallery and the MusicMaker playlist**</sub>|
| **내보내기 / Export** | 실제 ffmpeg로 스티치 적용·내보내기 (ffmpeg 필요)<br><sub>real ffmpeg stitch apply / export (needs ffmpeg)</sub>|

---

## Vertex Image ONE STUDIO — 기능 상세
## Vertex Image ONE STUDIO — Feature Details

> Google Vertex AI(Nano Banana)로 **채팅식** 이미지 생성·수정을 하는 노드입니다. 로컬 **Vertex OpenAI Proxy**(기본 3000번 포트)에 연결합니다. 유료 서비스이므로 같은 요청은 캐시에서 재사용하고, **↻ New variation**을 눌렀을 때만 새로 호출합니다.
> A node for **chat-style** image generation and editing with Google Vertex AI (Nano Banana), connected to the local **Vertex OpenAI Proxy** (port 3000 by default). Vertex is a paid service: an identical request is served from a cache, and only **↻ New variation** makes a new call.

| 기능<br><sub>Feature</sub>| 설명<br><sub>Description</sub>|
|---|---|
| **채팅 · 후속 수정**<br><sub>Chat and follow-ups</sub>| 새 채팅을 만들고, 이어서 말로 수정합니다(한국어는 자동 번역). 채팅 이름 변경 · 삭제 · Compact<br><sub>start a chat and keep editing by talking (Korean is translated automatically); rename, delete and Compact a chat</sub>|
| **참조 이미지**<br><sub>Reference images</sub>| 왼쪽 메뉴 슬롯에 최대 14장(Add from gallery 포함)<br><sub>up to 14 images in the left-menu slots (including Add from gallery)</sub>|
| **모델 · 이미지 설정**<br><sub>Model and image settings</sub>| Nano Banana 모델 선택, 비율 · 해상도 · 형식 · 출력, Generation / Grounding, Celebrities Deny/Allow<br><sub>Nano Banana model, aspect · resolution · format · output, Generation / Grounding, Celebrities Deny / Allow</sub>|
| **LLM · 번역**<br><sub>LLM and translation</sub>| 기존 백엔드 목록에 **Vertex** 항목이 추가됩니다(이 노드에서만 보임). Enhance · Refine · Write · 번역에 사용<br><sub>a **Vertex** entry in the usual backend list (shown only in this node), used for Enhance, Refine, Write and translation</sub>|
| **갤러리 · Continue**<br><sub>Gallery and Continue</sub>| H3 이미지 갤러리와 같은 구성(Reuse 포함), **↪ Continue from this**로 결과를 이어서 수정. 이미지는 원본 바이트 그대로 저장하고 메타는 별도 json<br><sub>the same layout as the H3 image gallery (with Reuse), **↪ Continue from this** keeps editing a result. Images are saved byte for byte, metadata goes to a side json</sub>|
| **Node Skin**<br><sub>Node Skin</sub>| 노드 전용 색 설정(`vertex`), 탭 Model / LLM / Translation / Node Skin<br><sub>node-specific colours (`vertex`), tabs Model / LLM / Translation / Node Skin</sub>|

> 출처: Vertex AI Studio 앱([designloves2/Vertex-AI-Studio](https://github.com/designloves2/Vertex-AI-Studio))을 이 노드로 옮겼고, Google Vertex AI를 사용합니다. 프록시 연결이 없으면 Generate 위에 설치 링크가 보입니다.
> Credits: ported from the Vertex AI Studio app ([designloves2/Vertex-AI-Studio](https://github.com/designloves2/Vertex-AI-Studio)); uses Google Vertex AI. Without the proxy connection an install link is shown above Generate.

---

## 버그 수정 이력
## Bug Fix History

> 최신 변경 내역은 [CHANGELOG.md](CHANGELOG.md)에 있습니다. 아래는 초기 버전 기록입니다.
> The current history is in [CHANGELOG.md](CHANGELOG.md); below are early versions.

### v1.20.0 — MiniMax H3: 클립별 레퍼런스 오버라이드
### v1.20.0 — MiniMax H3: per-clip reference override

- **추가** 클립별 레퍼런스 오버라이드 — 헤더·사운드 꼬리말까지 함께 따라갑니다
- **추가** 레퍼런스 비디오/오디오 입력을 미리보기·재생 가능한 썸네일 타일로 교체
  (왼쪽 패널과 Prompt Edit 공용). 갤러리에서 레퍼런스 비디오 고르기
- **추가** 프롬프트 세트가 첨부 파일까지 저장/복원. 사라진 파일은 고스트 썸네일로 표시
- **추가** 파이프라인 프리셋 저장·이름변경·순서변경·삭제 · 노드 전체화면 · 노드 폭 +25%
- **추가** 갤러리 이미지 피커에 INPUT 폴더 탭(기본 선택)
- **변경** 디블러가 업스케일과 독립된 단계로 분리 — 업스케일 없이 단독 실행
- **삭제** Image → Brief의 외부 Ollama 백엔드. 네이티브 CLIP 경로만 남습니다
- **수정** Reuse가 이미지를 복원하지 못하던 문제(메타데이터에 이미지가 없었음).
  업스케일·디블러·스티치 결과가 원본 메타를 가져가고, 스티치본 Reuse는 프롬프트를 분리 복원
- **수정** 프롬프트 세트의 Save/Delete 버튼이 눌리지 않던 문제(ComfyUI가 브라우저 기본
  다이얼로그를 억제), 저장 라우트가 첨부 파일 필드를 버리던 문제

- **added** per-clip reference override, carrying the header and sound tail with it
- **added** reference video/audio inputs rebuilt as previewable thumbnail tiles, shared by
  the left panel and Prompt Edit; reference video can be picked from the gallery
- **added** prompt sets now save and restore their attachments; a file that has since been
  deleted shows as a named ghost tile
- **added** savable pipeline presets, node fullscreen, +25% node width, INPUT folder tab
- **changed** deblur is its own stage, independent of upscale
- **removed** the external Ollama backend for Image → Brief — native CLIP only
- **fixed** Reuse could not restore images (metadata never stored them); upscale/deblur/
  stitch outputs now carry their source metadata
- **fixed** prompt-set Save/Delete did nothing (ComfyUI suppresses browser dialogs), and the
  save route dropped every attachment field

### v1.13.0 — 프롬프트 템플릿 저장소 독립화
### v1.13.0 — prompt-template storage decoupled

- **사용자 템플릿을 Klein config에서 완전히 독립** — nl 풀(Klein·Krea2·Z-Image·Qwen2511·
  Anima 공유) / tag 풀(SDXL 전용) 두 개로 분리. 기존 템플릿은 중복 제거 후 자동 병합
- **decoupled custom templates from Klein's config** — split into an nl pool (shared by
  Klein/Krea2/Z-Image/Qwen2511/Anima) and a tag pool (SDXL only); existing templates
  auto-merged (deduped) on first boot

### v1.12.0 — Anima ONE STUDIO 신규 + 마스크 에디터 공용화
### v1.12.0 — new Anima ONE STUDIO + shared mask editor

- **[신규] Anima ONE STUDIO** — T2I · Inpainting · Any Control to Image · Depth Control to
  Image, Turbo LoRA 토글, 인라인 마스크 페인터(반전 포함), 다른 노드와 동일한 Settings/
  Gallery(Send to)/템플릿/LLM 강화 패널 구조
- **[new] Anima ONE STUDIO** — T2I · Inpainting · Any Control to Image · Depth Control to
  Image, a Turbo LoRA toggle, an inline mask painter (with invert), and the same
  Settings/Gallery(Send to)/template/LLM-enhance structure as every other node
- **마스크 에디터를 `web/shared/mask_paint.js`로 통합** — Z-Image INPAINT 모드의 인라인
  브러시/지우개/줌팬 에디터를 모든 노드가 공유
- **shared mask editor** — Z-Image's INPAINT inline brush/eraser/zoom-pan editor is now
  one module every node reuses
- **마스크 재로드 버그 수정** — 저장된 마스크를 다시 불러올 때 알파 채널 변환이 첫 픽셀에만
  적용되어 이미지 전체가 마스크로 덮여 보이던 문제 (Klein/Qwen2511/SDXL/공용 모듈 4곳)
- **fixed mask-reload bug** — reloading a saved mask only rebuilt alpha on pixel 0, so the
  whole image read as masked (fixed in Klein/Qwen2511/SDXL/the shared module — 4 spots)
- **브러시 커서를 실제 반경 원으로 표시**, **Invert 버튼** 추가
- **brush cursor now shows the true-radius ring**, added an **Invert** button

### v1.11.0 — MiniMax H3: 프롬프트 워크벤치 + One-Take
### v1.11.0 — MiniMax H3: prompt workbench + One-Take

- **[MiniMax H3] One-Take (latent continuation) 신규** — TJ_NODE에 `TJ_H3_LatentContinuation` /
  `TJ_H3_SaveLatentCheckpoint` / `TJ_H3_LoadLatentCheckpoint` 3개 노드 신설. 클립의 샘플링된
  latent 꼬리를 다음 클립의 머리에 그대로 이어붙여 VAE 왕복 없이, 원래 모드(Reference 포함)를
  유지한 채 연속성을 만듭니다. Continuity 메뉴 신규 항목이자 **기본값**. 실기기 2·3·4클립 체인을
  FL2VA·REF2VA 양쪽에서 실행해 겹침 구간 latent가 float32 오차 수준(≤4.77e-7)으로 보존됨을
  직접 대조 확인
- **[MiniMax H3] One-Take** new (latent continuation)** — three new TJ_NODE nodes
  (`TJ_H3_LatentContinuation` / `TJ_H3_SaveLatentCheckpoint` / `TJ_H3_LoadLatentCheckpoint`).
  Feeds a clip's sampled latent tail straight into the next clip's head — no VAE round trip,
  and the run's own mode (Reference included) keeps going. New Continuity menu entry and now
  the **default**. Live-verified 2/3/4-clip chains on both FL2VA and REF2VA, diffing the raw
  latent checkpoints directly — overlap region matches to float32 noise (≤4.77e-7)
- **[MiniMax H3] 갤러리 스티치에 One-Take 겹침 트림 옵션** — 🔗 스티치에서 고른 클립이 전부
  One-Take 클립이면 자동 체크. 실행 완료 시에도 자동으로 겹침을 잘라내고 합쳐서 갤러리에 등록
  (끌 수 있음)
- **[MiniMax H3] gallery stitch gained a One-Take overlap-trim toggle** — auto-checks when
  every picked clip is from a One-Take run. A finished One-Take run also auto-stitches with
  the overlap trimmed and registers the result in the Gallery (toggle-able)
- **[MiniMax H3] 프롬프트 워크벤치** — 프롬프트별 켜기/끄기(원래 번호로 재개), 클립별 첫 프레임
  오버라이드, 초기화 버튼, 서버에 저장하는 이름 붙인 프롬프트 세트
- **[MiniMax H3] prompt workbench** — per-prompt on/off (resume by original number), per-clip
  first-frame override, reset button, named prompt sets saved server-side
- **[MiniMax H3] 갤러리 개선** — 실제 첫 프레임 썸네일(video 태그 대신 서버 추출 이미지라 클립이
  많아도 크래시 없음), 카드마다 길이 표시, 삭제 버튼(중앙 팝업, Enter/Esc 단축키)
- **[MiniMax H3] gallery improvements** — real first-frame thumbnails (server-extracted images
  instead of a `<video>` per card, so large galleries no longer crash the tab), per-card
  duration, delete button (centered confirm, Enter/Esc shortcuts)
- **[MiniMax H3] Image → Brief 네이티브 비전 경로 추가** — Ollama 외에 ComfyUI 자체 CLIP
  (`TextGenerate`)으로 이미지 전체를 한 번에 배치 분석하는 경로 선택 가능. 실기기 검증 완료
- **[MiniMax H3] Image → Brief gained a native vision path** — alongside Ollama, ComfyUI's own
  CLIP (`TextGenerate`) can batch-analyze every image in one call. Live-verified
- **[MiniMax H3] Turbo + H3 Cache 상호배제** — Turbo 켜면 H3 Cache 자동으로 꺼짐(체크박스도
  비활성화) — 4스텝 스케줄에서는 캐시가 아무 역할도 못 하면서 결과만 왜곡시킴
- **[MiniMax H3] Turbo/H3 Cache mutual exclusion** — Turbo now forces H3 Cache off (checkbox
  disabled too) — the cache never reuses anything on a 4-step schedule, just skews results
- **[MiniMax H3] Canvas Aspect 5:4/2:3/3:2 추가, 비율순 정렬**
- **[MiniMax H3] added 5:4/2:3/3:2 aspect ratios, sorted by ratio**
- **[MiniMax H3] 프리뷰 영상 백그라운드 재생 버그 수정** — 재생 중인 클립을 숨기기만 하고 멈추지
  않아서 다음 클립 넘어가도 뒤에서 계속 재생되던 문제 3곳 수정
- **[MiniMax H3] fixed preview videos playing in the background** — three spots hid a playing
  `<video>` without pausing it, so a clip kept playing behind whatever came next

### v1.5.0

- **[Krea2] I2I ControlNet 추가** — comfyui-krea2-controlnet 통합. I2I 탭 하단에 ControlNet 패널 추가. Control LoRA 선택 + 강도 + Channel Mode(RGB/Grayscale) + Normalize + Invert + 컨트롤 이미지 업로드. ON/OFF 토글로 기존 I2I와 동일하게 사용 가능. Depth Control LoRA: [Patil/Krea-2-depth-controlnet](https://huggingface.co/Patil/Krea-2-depth-controlnet)

### v1.4.1

- **[전체] LoRA 트리거 워드 초기화 버그 수정**: `loraSelect` 검색 필터 입력 시 표시값(`s.value`)이 아닌 내부 `currentValue` 기준으로 복원하도록 수정 — `availableLoras` 로드 전 UI가 "none"으로 표시된 상태에서 검색 타이핑 시 currentValue가 오염되던 문제 해결
- **[All] LoRA fixed the LoRA trigger-word reset bug**: `loraSelect` when typing in the search filter display value(`s.value`)instead of the internal `currentValue` restored based on — `availableLoras` before availableLoras was loaded, the UI "none"fixed an issue where typing in search while displayed as "none" corrupted currentValue
- **[전체] LoRA 교체 시 트리거 워드 재로드**: 다른 LoRA로 교체하면 이전 트리거 워드를 초기화하고 새 트리거 워드를 자동 fetch. 같은 LoRA 재선택 시에는 기존 트리거 워드 유지
- **[All] reload trigger words when changing LoRA**: when switching to another LoRA, clear the previous trigger word and automatically fetch the new one. reselecting the same LoRA preserves the existing trigger word
- **[전체] strength 0 저장 버그 수정**: `parseFloat(v) || 1` 연산으로 strength=0 설정 시 항상 1로 리셋되던 문제 수정 → `isNaN(v) ? 1 : v`로 변경
- **[All] strength 0 fixed the save bug**: `parseFloat(v) || 1` fixed an issue where setting strength=0 always reset it to 1 because of the operation → `isNaN(v) ? 1 : v`changed to

### v1.2

- **[전체] 언어 지원 추가**: QE2511 · Krea2 Settings에 한국어/English 언어 선택기 추가
- **[All] added language support**: QE2511 · Krea2 Settings Korean/English added a Korean/English language selector
- **[전체] 도움말 개선**: QE2511 · Krea2 도움말을 Z-Image 스타일로 전면 재작성 (모델 다운로드 URL 포함, 클릭 가능 링크)
- **[All] improved Help**: QE2511 · Krea2 completely rewrote QE2511 and Krea2 Help in the Z-Image style (including model download URLs, clickable links)
- **[Klein · QE2511] Outpaint 색상 버그 수정**: `ImagePadKJ`의 color 파라미터를 `[R,G,B]` 배열(ComfyUI가 노드 링크로 오해 → "Bad linked input" 오류)에서 `"R, G, B"` 문자열 형식으로 수정
- **[Klein · QE2511] Outpaint fixed the Outpaint color bug**: `ImagePadKJ`changed the ImagePadKJ color parameter from `[R,G,B]` array(which ComfyUI misinterpreted as a node link → "Bad linked input" error)to `"R, G, B"` string format
- **[Klein] Outpaint 레퍼런스 불인식 버그 수정**: `GetImageSize`가 패딩 전 원본 이미지를 읽어 `EmptyFlux2LatentImage`와 `VAEEncode`의 해상도가 불일치 → 모델이 레퍼런스 컨디셔닝을 무시하고 완전히 새 이미지를 생성하던 문제 수정. `GetImageSize`가 `ImageScaleToTotalPixels` 출력(스케일된 패딩 이미지)을 읽도록 변경
- **[Klein] Outpaint fixed the Outpaint reference recognition bug**: `GetImageSize`GetImageSize read the original image before padding, causing `EmptyFlux2LatentImage`and `VAEEncode`to have mismatched resolutions → fixed an issue where the model ignored reference conditioning and generated a completely new image. `GetImageSize` `ImageScaleToTotalPixels` output(scaled padded image)now reads

### v1.1

- **[QE2511]** `FluxKontextMakeReferenceLatent` 노드 제거 (미설치 오류 수정) → `FluxKontextMultiReferenceLatentMethod`에 vaeEnc 직접 연결
- **[QE2511]** `FluxKontextMakeReferenceLatent` removed the node (fixed missing-node errors) → `FluxKontextMultiReferenceLatentMethod`connected vaeEnc directly to FluxKontextMultiReferenceLatentMethod
- **[QE2511]** Camera Angle LoRA를 ⚙ Settings 패널로 이동 (영구 저장)
- **[QE2511]** Camera Angle LoRA ⚙ Settings moved to the Settings panel (persistent storage)
- **[QE2511]** ANGLE 모드 카메라 바디 핑크 블롭 → 작은 점으로 교체
- **[QE2511]** ANGLE ANGLE mode camera-body pink blob → replaced with a small dot
- **[QE2511]** ANGLE 모드 Send To 대상 추가 (→ Edit, → I2I, → Paint, → Upscale)
- **[QE2511]** ANGLE Mode Send To added Send To targets (→ Edit, → I2I, → Paint, → Upscale)
- **[QE2511]** Send To Edit 모드 필드명 버그 수정 (`editImage` → `editImage1`)
- **[QE2511]** Send To Edit fixed the Send To Edit field-name bug (`editImage` → `editImage1`)
- **[QE2511]** FACESWAP 모드 진입 시 기본 프롬프트 자동 설정
- **[QE2511]** FACESWAP automatically sets the default prompt when entering FACESWAP mode
- **[QE2511 · Krea2]** 갤러리 그리드 `gridAutoRows: 120px` 추가로 정사각형 타일 수정
- **[QE2511 · Krea2]** Gallery `gridAutoRows: 120px` added to fix square Gallery tiles

---

## 함께 쓰면 더 강력한 — TJ_NODE
## More Powerful Together with — TJ_NODE

> **[ComfyUI-TJ_NODE](https://github.com/designloves2/ComfyUI-TJ_NODE)** — Wireless Workflow Architecture Toolkit

| TJ_NODE 주요 노드<br><sub>TJ_NODE Key Nodes</sub>| 기능<br><sub>Feature</sub>|
|---|---|
| **Prompt Studio (TJ)** | LLM 기반 프롬프트 생성 · 강화 · 이미지→프롬프트 변환<br><sub>LLM LLM-based prompt generation, enhancement, and image-to-prompt conversion</sub>|
| **Scene Maker (TJ)** | Visual Beat 프롬프트 구조 노드. KO/EN/JP/CN 자동 번역<br><sub>Visual Beat Visual Beat prompt-structure node. KO/EN/JP/CN automatic translation</sub>|
| **Wireless Architecture** | Fake-Wire 무선 라우팅 · Multi Router · Batch Workflow<br><sub>Fake-Wire wireless routing · Multi Router · Batch Workflow</sub>|

### ✨ 인노드 LLM 통합 (v1.4+)
### ✨ In-Node LLM Integration (v1.4+)

TJ_NODE가 설치되어 있으면 **4개 노드 모두**의 프롬프트 확대창(`🔍` 버튼)에서 LLM 기능이 자동 활성화됩니다.
TJ_NODEWhen TJ_NODE is installed **all four nodes**prompt expansion window(`🔍` button)automatically enables LLM features.

| 탭<br><sub>Tab</sub>| 기능<br><sub>Feature</sub>|
|---|---|
| **✏️ Edit** | 기존 전체화면 텍스트 편집 (변경 없음)<br><sub>existing full-screen text editor (unchanged)</sub>|
| **✨ Enhance** | 현재 프롬프트를 LLM으로 강화. Model Format · Aesthetic · Extra Instructions 설정 지원<br><sub>enhance the current prompt with an LLM. Model Format · Aesthetic · Extra Instructions supports settings</sub>|
| **🖼 Image→Prompt** | 이미지 업로드 또는 **URL 다운로드** → 비전 LLM으로 프롬프트 생성 → 현재 모드에 전송<br><sub>upload an image or **download from a URL** → generate a prompt with a vision LLM → send it to the current mode</sub>|

> **v1.25+**: Enhance / Image→Prompt 패널에 **Backend 선택**이 생겼습니다 — *Local GGUF*(TJ_NODE), *ComfyUI native*(TextGenerate; v1.31에서 추가) 또는 **OpenRouter**(클라우드). OpenRouter를 고르면 OR 모델 선택 + 마스킹된 키 필드가 나오고, 키는 노드의 `.env` 하나에 저장되어 MusicMaker·MiniMax H3와 공유됩니다. TJ_NODE 미설치 시 자동으로 OpenRouter로 폴백합니다. **v1.32+**: *Connect Custom*(OpenAI 호환 서버)도 선택할 수 있고, 이 패널의 설정은 브라우저가 아니라 **서버에 저장**됩니다.
> **v1.25+**: the Enhance / Image→Prompt panels gained a **Backend** selector — *Local GGUF* (TJ_NODE), *ComfyUI native* (TextGenerate; added in v1.31) or **OpenRouter** (cloud). Under OpenRouter you get an OR model picker + a masked key field; the key lives in the node's `.env`, shared with MusicMaker and MiniMax H3. If TJ_NODE isn't installed the panel falls back to OpenRouter automatically. **v1.32+**: *Connect Custom* (any OpenAI-compatible server) is also selectable, and this panel's settings are **stored on the server**, not per browser.

- GGUF 모델·설정이 **자동 기억**되어 매번 다시 선택할 필요 없음 (4개 노드 공유)
- GGUF models and settings are **remembered automatically**so they do not need to be selected every time (shared by all four nodes)
- 이미지 전송 전 **1MP 이하 자동 리사이즈** — Context Overflow 방지
- before sending an image **1MP automatically resize to 1 MP or less** — Context Overflow prevention
- AI 처리 중 **링 스피너 오버레이**로 진행 상태 시각 표시
- AI during AI processing **ring spinner overlay**visually displays progress
- TJ_NODE 미설치 시 확대창 안 **⬇ 설치 버튼** 한 번으로 자동 설치 (git clone + pip)
- TJ_NODE if TJ_NODE is not installed, use the **⬇ install button** to install automatically with one click (git clone + pip)
- ComfyUI Manager 미등록 상태이므로 수동 설치: `git clone https://github.com/designloves2/ComfyUI-TJ_NODE`
- ComfyUI Manager is not registered in ComfyUI Manager, so install it manually: `git clone https://github.com/designloves2/ComfyUI-TJ_NODE`

**→ [github.com/designloves2/ComfyUI-TJ_NODE](https://github.com/designloves2/ComfyUI-TJ_NODE)**

---

# TJ NODE STUDIO ONE — 설치 및 설정 가이드
# TJ NODE STUDIO ONE — Installation and Configuration Guide

> **Z-Image ONE STUDIO · Flux.2 Klein ONE STUDIO · Qwen Image Edit 2511 ONE STUDIO · Krea 2 ONE STUDIO**  
> ComfyUI 올인원 이미지 생성 UI — 워크플로우 배선 없이 노드 하나에서 T2I · I2I · Inpaint · Outpaint · Edit · Faceswap · Upscale 등 모든 모드를 전환합니다.
> ComfyUI image generation UI — switch between modes in a single node without workflow wiring T2I · I2I · Inpaint · Outpaint · Edit · Faceswap · Upscale etc. Mode before.

---

## 목차
## Table of Contents

1. [TJ NODE 패키지](#1-tj-node-패키지)
1. [TJ NODE Package](#1-tj-node-패키지)
2. [필수 커스텀 노드](#2-필수-커스텀-노드)
2. [Required Custom Nodes](#2-필수-커스텀-노드)
3. [모델 다운로드](#3-모델-다운로드)
3. [Model Downloads](#3-모델-다운로드)
4. [초기 설정](#4-초기-설정)
4. [Initial Setup](#4-초기-설정)
5. [모드별 간략 설명](#5-모드별-간략-설명)
5. [Mode Overview](#5-모드별-간략-설명)
6. [문제 해결](#6-문제-해결)
6. [Troubleshooting](#6-문제-해결)

---

## 1. TJ NODE 패키지
## 1. TJ NODE Package

### 이 패키지 (통합 설치)
### This Package (Unified Installation)

| 패키지<br><sub>Package</sub>| 설명<br><sub>Description</sub>| GitHub                                                       |
| ---------------------- | ------------------------------------------------ | ------------------------------------------------------------ |
| **TJ_NODE_STUDIO_ONE** | Z-Image · Klein · QE2511 · Krea2 ONE STUDIO 통합<br><sub>Z-Image · Klein · QE2511 · Krea2 ONE STUDIO</sub>| [ComfyUI-TJ_NODE_STUDIO_ONE](https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE) |

> **설치**: ComfyUI Manager → Install Custom Nodes → `ComfyUI-TJ_NODE_STUDIO_ONE` 검색  
> **Installation**: ComfyUI Manager → Install Custom Nodes → `ComfyUI-TJ_NODE_STUDIO_ONE`
> 또는 수동: `cd ComfyUI/custom_nodes && git clone https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE.git`
> or manually: `cd ComfyUI/custom_nodes && git clone https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE.git`

### 함께 쓰면 더 강력한 — TJ_NODE
### More Powerful Together with — TJ_NODE

| 패키지<br><sub>Package</sub>| 설명<br><sub>Description</sub>| GitHub                                                       |
| ----------- | ------------------------------------------------------------ | ------------------------------------------------------------ |
| **TJ_NODE** | Wireless Workflow Architecture Toolkit — LLM 프롬프트 생성 · Fake-Wire 무선 라우팅 · 대규모 워크플로우 구조화<br><sub>Wireless Workflow Architecture Toolkit — LLM generation · Fake-Wire wireless routing ·</sub>| [ComfyUI-TJ_NODE](https://github.com/designloves2/ComfyUI-TJ_NODE) |

---

## 2. 필수 커스텀 노드
## 2. Required Custom Nodes

### ⚡ 자동 설치 스크립트 (권장)
### ⚡ Automatic Installation (recommended)

이 패키지 폴더(`ComfyUI-TJ_NODE_STUDIO_ONE/`) 안에 설치 스크립트가 포함되어 있습니다.  
This Package (`ComfyUI-TJ_NODE_STUDIO_ONE/`) Installation included .
필수 노드 **8개를 한 번에** 설치하고 pip requirements까지 처리합니다.
required Node **8 ** Installation pip requirements .

**Windows** — 파일 탐색기에서 더블클릭:
**Windows** — double-click in File Explorer:

```
install_requirements.bat
```

**Mac / Linux** — 터미널에서 실행:
**Mac / Linux** — run in Terminal:

```bash
chmod +x install_requirements.sh
./install_requirements.sh
```

> 이미 설치된 노드는 자동으로 건너뜁니다. 완료 후 ComfyUI를 재시작하세요.
> Already installed nodes are skipped automatically. Restart ComfyUI when installation is complete.

---

### 수동 설치 목록
### Manual Installation List

| 커스텀 노드<br><sub>Custom Node</sub>| 용도<br><sub>Purpose</sub>| 필요 노드<br><sub>Required Node</sub>| GitHub                                                       |
| -------------------------- | ------------------------------------------------ | ----------------------- | ------------------------------------------------------------ |
| **ComfyUI-Impact-Pack**    | FaceDetailer — 얼굴 감지·재생성·블렌드 핵심 엔진<br><sub>FaceDetailer — core engine for face detection, regeneration, and blending</sub>| Z-Image · Face Redraw   | [ltdrdata/ComfyUI-Impact-Pack](https://github.com/ltdrdata/ComfyUI-Impact-Pack) |
| **ComfyUI-Impact-Subpack** | Impact Pack 의존 서브팩<br><sub>Impact Pack dependency subpack</sub>| Z-Image · Face Redraw   | [ltdrdata/ComfyUI-Impact-Subpack](https://github.com/ltdrdata/ComfyUI-Impact-Subpack) |
| **ComfyUI-KJNodes**        | FluxKVCache · ImagePadKJ · FluxKontext 노드 포함<br><sub>FluxKVCache · ImagePadKJ · FluxKontext Node included</sub>| Klein · QE2511          | [kijai/ComfyUI-KJNodes](https://github.com/kijai/ComfyUI-KJNodes) |
| **ComfyUI-GGUF**           | GGUF 양자화 모델 로딩<br><sub>GGUF model</sub>| 선택 (GGUF 사용 시)<br><sub>selection (GGUF when used)</sub>| [city96/ComfyUI-GGUF](https://github.com/city96/ComfyUI-GGUF) |
| **ComfyUI_FaceAnalysis**   | Faceswap 얼굴 임베딩 분석<br><sub>Faceswap face embedding analysis</sub>| Klein · QE2511 Faceswap | [cubiq/ComfyUI_FaceAnalysis](https://github.com/cubiq/ComfyUI_FaceAnalysis) |
| **ComfyUI-RMBG**           | 배경 제거 (RE-BG 모드)<br><sub>background removal (RE-BG Mode)</sub>| Z-Image · RE-BG         | [1038lab/ComfyUI-RMBG](https://github.com/1038lab/ComfyUI-RMBG) |
| **comfyui_controlnet_aux** | ControlNet 전처리기 (Depth · Canny · Pose 등)<br><sub>ControlNet preprocessor (Depth · Canny · Pose etc.)</sub>| Z-Image · ControlNet    | [Fannovel16/comfyui_controlnet_aux](https://github.com/Fannovel16/comfyui_controlnet_aux) |
| **ComfyUI-SeedVR2**        | SeedVR2 AI 업스케일 (UPSCALE 모드)<br><sub>SeedVR2 AI (UPSCALE Mode)</sub>| 전체 노드<br><sub>All Node</sub>| [numz](https://github.com/numz) [ComfyUI-SeedVR2_VideoUpscaler](https://github.com/numz/ComfyUI-SeedVR2_VideoUpscaler) |
| **comfyui-krea2-controlnet** 🧪 | Krea2 Control LoRA (depth)<br><sub>Krea2 Control LoRA (depth)</sub>| Krea2 · ControlNet Depth | [facok/comfyui-krea2-controlnet](https://github.com/facok/comfyui-krea2-controlnet) |
| **comfyui-krea2edit** 🧪 | Krea2 in-context 편집<br><sub>Krea2 in-context edit</sub>| Krea2 · IDENTITY | [lbouaraba/comfyui-krea2edit](https://github.com/lbouaraba/comfyui-krea2edit) |
| **comfyui-krea2-efficient-edit** | Krea2 부분 편집<br><sub>Krea2 region edit</sub>| Krea2 · EDIT | [BenDLH/comfyui-krea2-efficient-edit](https://github.com/BenDLH/comfyui-krea2-efficient-edit) |
| **ComfyUI-NK2E** 🧪 | Krea2 NK2E in-context (canny)<br><sub>Krea2 NK2E in-context (canny)</sub>| Krea2 · ControlNet Canny | [Nynxz/ComfyUI-NK2E](https://github.com/Nynxz/ComfyUI-NK2E) |
| **ComfyUI-KJNodes** 🧪 | 라이브 프리뷰 (`ModelPreviewOverrideKJ`) · SageAttention 패치<br><sub>live preview + SageAttention patch</sub>| MiniMax H3 | [kijai/ComfyUI-KJNodes](https://github.com/kijai/ComfyUI-KJNodes) |
| **ComfyUI-SolAttn_triton** 🧪 | SolAttn 가속 (**기본 가속값**)<br><sub>SolAttn acceleration (default)</sub>| MiniMax H3 | [kijai/ComfyUI-SolAttn_triton](https://github.com/kijai/ComfyUI-SolAttn_triton) |
| **ComfyUI-Spectrum-MiniMax-H3** 🧪 | Spectrum 가속<br><sub>Spectrum acceleration</sub>| MiniMax H3 | [xmarre/ComfyUI-Spectrum-MiniMax-H3](https://github.com/xmarre/ComfyUI-Spectrum-MiniMax-H3) |
| **ComfyUI-MiniMaxH3-FirstBlockCache** 🧪 | 스텝 재사용 캐시<br><sub>step-reuse cache</sub>| MiniMax H3 | [duckyshell/ComfyUI-MiniMaxH3-FirstBlockCache](https://github.com/duckyshell/ComfyUI-MiniMaxH3-FirstBlockCache) |
| **ComfyUI-PlagueKind-Nodes** 🧪 | H3 SLA Attention (블록-스파스)<br><sub>H3 SLA Attention (block-sparse)</sub>| MiniMax H3 | [PlagueKind/ComfyUI-PlagueKind-Nodes](https://github.com/PlagueKind/ComfyUI-PlagueKind-Nodes) |
| **ComfyUI-MiniMax-H3-Turbo** 🧪 | Turbo LoRA · Turbo 샘플러 (FL2VA 전용)<br><sub>turbo LoRA + sampler, FL2VA only</sub>| MiniMax H3 | [Larryvrh/ComfyUI-MiniMax-H3-Turbo](https://github.com/Larryvrh/ComfyUI-MiniMax-H3-Turbo) |
| **ComfyUI-VideoHelperSuite** 🧪 | 레퍼런스 **비디오** 입력 (`VHS_LoadVideo`)<br><sub>reference video inputs</sub>| MiniMax H3 · Reference | [Kosinkadink/ComfyUI-VideoHelperSuite](https://github.com/Kosinkadink/ComfyUI-VideoHelperSuite) |
| **Nvidia RTX Nodes** 🧪 | RTX Video Super Resolution | MiniMax H3 · Upscale | [Comfy-Org/Nvidia_RTX_Nodes_ComfyUI](https://github.com/Comfy-Org/Nvidia_RTX_Nodes_ComfyUI) |
| **ComfyUI-FlashVSR_Ultra_Fast** 🧪 | 타일 기반 디퓨전 VSR (`FlashVSRInitPipe`/`FlashVSRNodeAdv`)<br><sub>tiled diffusion video super-resolution</sub>| MiniMax H3 · Upscale=FlashVSR VSR | [lihaoyun6/ComfyUI-FlashVSR_Ultra_Fast](https://github.com/lihaoyun6/ComfyUI-FlashVSR_Ultra_Fast) |
| **ComfyUI-ReCaVSR** 🆕 | 원스텝 스트리밍 비디오 초해상도 (`ReCaVSRLoader`/`ReCaVSRUpscale`)<br><sub>one-step streaming video super-resolution</sub>| MiniMax H3 · Upscale=ReCaVSR | [PedroMarinhoDev/ComfyUI-ReCaVSR](https://github.com/PedroMarinhoDev/ComfyUI-ReCaVSR) |
| **ComfyUI-TaoMate-RefVSR** 🆕 | 레퍼런스 기반 H3 영상 업스케일<br><sub>reference-guided H3 video upscale</sub>| MiniMax H3 · Upscale=TaoMate-RefVSR | [1Kynx/ComfyUI-TaoMate-RefVSR](https://github.com/1Kynx/ComfyUI-TaoMate-RefVSR) |
| **ComfyUI-H3-CrispVAE** 🆕 | 빠른 H3 영상 디코더<br><sub>fast H3 video decoder</sub>| MiniMax H3 | [dheeai/ComfyUI-H3-CrispVAE](https://github.com/dheeai/ComfyUI-H3-CrispVAE) |
| **ComfyUI-MiniMaxH3Mod** 🆕 | 저장된 레퍼런스(RefMod)를 레퍼런스 conditioning에 추가 (`MiniMaxH3RefModsLoader`/`MiniMaxH3RefModApply`)<br><sub>adds saved references (RefMod) to the reference conditioning</sub>| MiniMax H3 · Reference 모드 RefMod / Asset Mods | [Luisacaotica/ComfyUI-MiniMaxH3Mod](https://github.com/Luisacaotica/ComfyUI-MiniMaxH3Mod) |
| **JK-AceStep-Nodes** 🧪 | JKASS 품질 샘플러 (`jkass_quality`)<br><sub>JKASS quality sampler</sub>| MusicMaker · Ace-Step | [jeankassio/JK-AceStep-Nodes](https://github.com/jeankassio/JK-AceStep-Nodes) |
| **ComfyUI-Openrouter_node** | OpenRouter LLM 키 저장소<br><sub>OpenRouter LLM key store</sub>| MusicMaker · 이미지 노드 · H3 (OpenRouter LLM) | [gabe-init/ComfyUI-Openrouter_node](https://github.com/gabe-init/ComfyUI-Openrouter_node) |
| **ComfyUI-VFI** 🧪 | RIFE 프레임 보간 (`RIFEInterpolation`)<br><sub>RIFE frame interpolation</sub>| 갤러리 · Interpolate | [GACLove/ComfyUI-VFI](https://github.com/GACLove/ComfyUI-VFI) |
| **H3-Optimizations** 🧪 | VRAM 최적화 · H3 Sparse Attention<br><sub>VRAM optimizer + H3 Sparse Attention</sub>| MiniMax H3 | [Zironic/H3-Optimizations](https://github.com/Zironic/H3-Optimizations) |
| **ComfyUI-VOSR2** 🧪 | 1스텝 이미지 초해상<br><sub>one-step image super-resolution</sub>| 이미지 노드 · UPSCALE | [ylchen333/ComfyUI-VOSR2](https://github.com/ylchen333/ComfyUI-VOSR2) |
| **ComfyUI-H3-FaceRefine** 🧪 | 얼굴 추적·크롭·프레임별 디노이즈·스티치<br><sub>face track / crop / per-frame denoise / stitch</sub>| MiniMax H3 · Face Refine | [Carasibana/ComfyUI-H3-FaceRefine](https://github.com/Carasibana/ComfyUI-H3-FaceRefine) |
| **ComfyUI-H3-FaceRefine-Plus** 🆕 | 보정한 얼굴 붙이기(색 · 떨림 · 선명도)<br><sub>puts the refined face back (color, wobble, sharpness)</sub>| MiniMax H3 · Face Refine | [AnniCodex/ComfyUI-H3-FaceRefine-Plus](https://github.com/AnniCodex/ComfyUI-H3-FaceRefine-Plus) |
| **Comfyui_Minimax_h3_latent_Upscaler** 🧪 | H3 latent 3D 업스케일<br><sub>H3 3D latent upscaler</sub>| MiniMax H3 · 7+1 · Image Generator | [LBH-123-AI/Comfyui_Minimax_h3_latent_Upscaler](https://github.com/LBH-123-AI/Comfyui_Minimax_h3_latent_Upscaler) |

> MiniMax H3용 노드는 **모두 선택 사항**입니다. 없으면 해당 기능만 꺼지고 나머지는 정상 동작하며, 노드 설정 화면에 상태가 표시됩니다.
> Every MiniMax H3 pack is optional — a missing one only switches its own feature off, and Settings shows the status.

---

## 3. 모델 다운로드
## 3. Model Downloads

### 3-1. Z-Image ONE STUDIO 모델
### 3-1. Z-Image ONE STUDIO model

#### Diffusion Model → `models/diffusion_models/`

| 파일명<br><sub>File</sub>| 설명<br><sub>Description</sub>| 다운로드<br><sub>Download</sub>|
| -------------------------------- | --------------------------- | ------------------------------------------------------------ |
| `z_image_turbo_bf16.safetensors` | Z-Image Turbo BF16 **권장**<br><sub>Z-Image Turbo BF16 **recommended**</sub>| [다운로드](https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/diffusion_models/z_image_turbo_bf16.safetensors)<br><sub>[Download](https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/diffusion_models/z_image_turbo_bf16.safetensors)</sub>|

> 전체 모델 목록: https://huggingface.co/Comfy-Org/z_image_turbo
> Full model list: https://huggingface.co/Comfy-Org/z_image_turbo

#### Text Encoder → `models/text_encoders/`

| 파일명<br><sub>File</sub>| 다운로드<br><sub>Download</sub>|
| ----------------------- | ------------------------------------------------------------ |
| `qwen_3_4b.safetensors` | [다운로드](https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/text_encoders/qwen_3_4b.safetensors)<br><sub>[Download](https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/text_encoders/qwen_3_4b.safetensors)</sub>|

#### VAE → `models/vae/`

| 파일명<br><sub>File</sub>| 다운로드<br><sub>Download</sub>|
| ---------------- | ------------------------------------------------------------ |
| `ae.safetensors` | [다운로드](https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/vae/ae.safetensors)<br><sub>[Download](https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/vae/ae.safetensors)</sub>|

#### ControlNet → `models/controlnet/`  *(ControlNet 모드 사용 시)*
#### ControlNet → `models/controlnet/` *(ControlNet Mode when used)*

| 파일명<br><sub>File</sub>| 다운로드<br><sub>Download</sub>|
| ------------------------------------------------ | ------------------------------------------------------------ |
| `Z-Image-Turbo-Fun-Controlnet-Union.safetensors` | [다운로드](https://huggingface.co/alibaba-pai/Z-Image-Turbo-Fun-Controlnet-Union/resolve/main/Z-Image-Turbo-Fun-Controlnet-Union.safetensors)<br><sub>[Download](https://huggingface.co/alibaba-pai/Z-Image-Turbo-Fun-Controlnet-Union/resolve/main/Z-Image-Turbo-Fun-Controlnet-Union.safetensors)</sub>|

#### Face Detector → `models/ultralytics/bbox/`  *(Face Redraw 모드 사용 시)*
#### Face Detector → `models/ultralytics/bbox/` *(Face Redraw Mode when used)*

| 파일명<br><sub>File</sub>| 다운로드<br><sub>Download</sub>|
| -------------------------- | ------------------------------------------------------------ |
| `face_yolov8m.pt` **권장**<br><sub>`face_yolov8m.pt` **recommended**</sub>| [다운로드](https://huggingface.co/Bingsu/adetailer/resolve/main/face_yolov8m.pt)<br><sub>[Download](https://huggingface.co/Bingsu/adetailer/resolve/main/face_yolov8m.pt)</sub>|
| `face_yolov9c.pt`          | [다운로드](https://huggingface.co/Bingsu/adetailer/resolve/main/face_yolov9c.pt)<br><sub>[Download](https://huggingface.co/Bingsu/adetailer/resolve/main/face_yolov9c.pt)</sub>|

#### BG Removal → `models/background_removal/`  *(RE-BG 모드 사용 시)*
#### BG Removal → `models/background_removal/` *(RE-BG Mode when used)*

| 다운로드<br><sub>Download</sub>|      |
| ------------------------------------------------------------ | ---- |
| [Comfy-Org/BiRefNet — background_removal](https://huggingface.co/Comfy-Org/BiRefNet/tree/main/background_removal) |      |

---

### 3-2. Flux.2 Klein ONE STUDIO 모델
### 3-2. Flux.2 Klein ONE STUDIO model

#### Diffusion Model → `models/diffusion_models/`

| 모델<br><sub>model</sub>| 설명<br><sub>Description</sub>| 다운로드<br><sub>Download</sub>|
| ---------------------------- | ---------------------- | ------------------------------------------------------------ |
| `flux2-klein-9b.safetensors` | FLUX.2 Klein 9B (메인)<br><sub>FLUX.2 Klein 9B (main)</sub>| [Black Forest Labs Collection](https://huggingface.co/collections/black-forest-labs/flux2) |
| `flux2-klein-4b.safetensors` | FLUX.2 Klein 4B (경량)<br><sub>FLUX.2 Klein 4B (lightweight)</sub>| [Black Forest Labs Collection](https://huggingface.co/collections/black-forest-labs/flux2) |

> ⚠ **9B 모델**은 HuggingFace 로그인 후 Non-Commercial License 동의 필요
> ⚠ **9B model** is HuggingFace requires Hugging Face login and acceptance of the Non-Commercial License

#### Text Encoder → `models/text_encoders/`

| 대상<br><sub></sub>| 다운로드<br><sub>Download</sub>|
| --------- | ------------------------------------------------------------ |
| 9B 모델용<br><sub>9B for the model</sub>| [Comfy-Org 9B — split_files/text_encoders](https://huggingface.co/Comfy-Org/vae-text-encorder-for-flux-klein-9b/tree/main/split_files/text_encoders) |
| 4B 모델용<br><sub>4B for the model</sub>| [Comfy-Org 4B — split_files/text_encoders](https://huggingface.co/Comfy-Org/vae-text-encorder-for-flux-klein-4b/tree/main/split_files/text_encoders) |

#### VAE → `models/vae/`

| 다운로드<br><sub>Download</sub>|
| ------------------------------------------------------------ |
| [Comfy-Org 9B — split_files/vae](https://huggingface.co/Comfy-Org/vae-text-encorder-for-flux-klein-9b/tree/main/split_files/vae) |

#### Faceswap LoRA → `models/loras/`  *(Faceswap 모드 사용 시)*
#### Faceswap LoRA → `models/loras/` *(Faceswap Mode when used)*

| 파일명<br><sub>File</sub>| 다운로드<br><sub>Download</sub>|
| -------------------------------------------------------- | ------------------------------------------------------------ |
| `bfs_head_v1_flux-klein_9b_step3500_rank128.safetensors` | [다운로드](https://huggingface.co/Alissonerdx/BFS-Best-Face-Swap/blob/main/bfs_head_v1_flux-klein_9b_step3500_rank128.safetensors)<br><sub>[Download](https://huggingface.co/Alissonerdx/BFS-Best-Face-Swap/blob/main/bfs_head_v1_flux-klein_9b_step3500_rank128.safetensors)</sub>|
| `bfs_head_v1_flux-klein_4b.safetensors`                  | [다운로드](https://huggingface.co/Alissonerdx/BFS-Best-Face-Swap/blob/main/bfs_head_v1_flux-klein_4b.safetensors)<br><sub>[Download](https://huggingface.co/Alissonerdx/BFS-Best-Face-Swap/blob/main/bfs_head_v1_flux-klein_4b.safetensors)</sub>|

#### BG Removal → `models/background_removal/`  *(Edit·Paint 마스크 사용 시)*
#### BG Removal → `models/background_removal/` *(Edit·Paint when used)*

| 다운로드<br><sub>Download</sub>|
| ------------------------------------------------------------ |
| [Comfy-Org/BiRefNet — background_removal](https://huggingface.co/Comfy-Org/BiRefNet/tree/main/background_removal) |

---

### 3-3. Qwen Image Edit 2511 ONE STUDIO 모델
### 3-3. Qwen Image Edit 2511 ONE STUDIO model

> 전체 모델 목록: https://huggingface.co/Comfy-Org/Qwen-Image-Edit_ComfyUI/tree/main/split_files
> Full model list: https://huggingface.co/Comfy-Org/Qwen-Image-Edit_ComfyUI/tree/main/split_files

#### Diffusion Model → `models/diffusion_models/`

| 파일명<br><sub>File</sub>| 설명<br><sub>Description</sub>| 다운로드<br><sub>Download</sub>|
| ------------------------------------------- | ----------------------- | ------------------------------------------------------------ |
| `Qwen2.5-VL-7B-Image-Edit-bf16.safetensors` | 메인 모델 BF16 **권장**<br><sub>main model BF16 **recommended**</sub>| [HF 목록](https://huggingface.co/Comfy-Org/Qwen-Image-Edit_ComfyUI/tree/main/split_files/diffusion_models)<br><sub>[HF list](https://huggingface.co/Comfy-Org/Qwen-Image-Edit_ComfyUI/tree/main/split_files/diffusion_models)</sub>|
| GGUF 경량 버전<br><sub>GGUF lightweight version</sub>| 저VRAM 환경<br><sub>low-VRAM environment</sub>| [HF 목록](https://huggingface.co/unsloth/Qwen-Image-Edit-2511-GGUF/tree/main)<br><sub>[HF list](https://huggingface.co/unsloth/Qwen-Image-Edit-2511-GGUF/tree/main)</sub>|

#### Text Encoder (CLIPLoader qwen_image) → `models/text_encoders/`

| 파일명<br><sub>File</sub>| 다운로드<br><sub>Download</sub>|
| -------------------------------------- | ------------------------------------------------------------ |
| `qwen2.5vl-7b-vis-encoder.safetensors` | [HF 목록](https://huggingface.co/Comfy-Org/Qwen-Image_ComfyUI/tree/main/split_files/text_encoders)<br><sub>[HF list](https://huggingface.co/Comfy-Org/Qwen-Image_ComfyUI/tree/main/split_files/text_encoders)</sub>|

#### VAE → `models/vae/`

| 파일명<br><sub>File</sub>| 다운로드<br><sub>Download</sub>|
| ---------------- | ------------------------------------------------------------ |
| `ae.safetensors` | [HF 목록](https://huggingface.co/Comfy-Org/Qwen-Image_ComfyUI/tree/main/split_files/vae)<br><sub>[HF list](https://huggingface.co/Comfy-Org/Qwen-Image_ComfyUI/tree/main/split_files/vae)</sub>|

#### Lightning LoRA → `models/loras/`  *(4스텝 고속 생성, 선택사항)*
#### Lightning LoRA → `models/loras/` *(4 fast generation, optional)*

| 파일명<br><sub>File</sub>| 다운로드<br><sub>Download</sub>|
| ------------------------------------------------------------ | ------------------------------------------------------------ |
| `Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors` | [HF 목록](https://huggingface.co/lightx2v/Qwen-Image-Edit-2511-Lightning/tree/main)<br><sub>[HF list](https://huggingface.co/lightx2v/Qwen-Image-Edit-2511-Lightning/tree/main)</sub>|

#### Multi Angle LoRA → `models/loras/`  *(Angle 모드 필수)*
#### Multi Angle LoRA → `models/loras/` *(Angle Mode required)*

| 파일명<br><sub>File</sub>| 다운로드<br><sub>Download</sub>|
| ------------------------------------------------------- | ------------------------------------------------------------ |
| `qwen-image-edit-2511-multiple-angles-lora.safetensors` | [HF 목록](https://huggingface.co/fal/Qwen-Image-Edit-2511-Multiple-Angles-LoRA)<br><sub>[HF list](https://huggingface.co/fal/Qwen-Image-Edit-2511-Multiple-Angles-LoRA)</sub>|

#### BFS LoRA → `models/loras/`  *(Faceswap 모드 필수)*
#### BFS LoRA → `models/loras/` *(Faceswap Mode required)*

| 다운로드<br><sub>Download</sub>|
| ------------------------------------------------------------ |
| [Alissonerdx/BFS-Best-Face-Swap](https://huggingface.co/Alissonerdx/BFS-Best-Face-Swap) |

#### QWEN IMAGE 2.1 ONE STUDIO — POSE 모드 모델 *(POSE 모드 필수)*
#### QWEN IMAGE 2.1 ONE STUDIO — POSE mode models *(POSE mode required)*

VNCCS PoseStudio LoRA → `models/loras/`

| 파일명<br><sub>File</sub>| 다운로드<br><sub>Download</sub>|
| ------------------------------------------ | ------------------------------------------------------------ |
| `VNCCS_QI2_PoseStudioV1.1.safetensors` | [MIUProject/VNCCS_PoseStudio_QI2.1](https://huggingface.co/MIUProject/VNCCS_PoseStudio_QI2.1/blob/main/VNCCS_QI2_PoseStudioV1.1.safetensors) |

SAM3D Body pose-extraction model (✂ Crop Pose Image → SAM3D 단계에 필요, ComfyUI 코어 내장 `comfy_extras.nodes_sam3d_body`의 `SAM3DBody_Loader`가 요구하는 파일 — 이 노드팩은 모델 1개만 필요합니다<br><sub>required for the ✂ Crop Pose Image → SAM3D step, needed by the core `SAM3DBody_Loader` node (`comfy_extras.nodes_sam3d_body`) — this node pack needs only one model</sub>)

| 폴더<br><sub>Folder</sub>| 파일명<br><sub>File</sub>| 다운로드<br><sub>Download</sub>|
| -------------------- | ------------------------------------------ | ------------------------------------------------------------ |
| `detection/` | `sam_3d_body_dinov3_bf16.safetensors` | [Comfy-Org/sam-3d-body](https://huggingface.co/Comfy-Org/sam-3d-body/resolve/main/detection/sam_3d_body_dinov3_bf16.safetensors) |

---

### 3-4. Krea 2 ONE STUDIO 모델
### 3-4. Krea 2 ONE STUDIO model

> 전체 모델 목록: https://huggingface.co/Comfy-Org/Krea2
> Full model list: https://huggingface.co/Comfy-Org/Krea2

#### Diffusion Model → `models/diffusion_models/`

| 설명<br><sub>Description</sub>| 다운로드<br><sub>Download</sub>|
| ----- | ------------------------------------------------------------ |
| Krea2 | [HF 목록](https://huggingface.co/Comfy-Org/Krea-2/tree/main/diffusion_models)<br><sub>[HF list](https://huggingface.co/Comfy-Org/Krea-2/tree/main/diffusion_models)</sub>|

#### Text Encoder (CLIP krea2) → `models/text_encoders/`

| 다운로드<br><sub>Download</sub>|
| ------------------------------------------------------------ |
| [HF 목록](https://huggingface.co/Comfy-Org/Krea-2/tree/main/text_encoders)<br><sub>[HF list](https://huggingface.co/Comfy-Org/Krea-2/tree/main/text_encoders)</sub>|

#### VAE → `models/vae/`

| 다운로드<br><sub>Download</sub>|
| ------------------------------------------------------------ |
| [HF 목록](https://huggingface.co/Comfy-Org/Krea-2/tree/main/vae)<br><sub>[HF list](https://huggingface.co/Comfy-Org/Krea-2/tree/main/vae)</sub>|

---

### 3-5. SDXL ONE STUDIO 모델 🧪
### 3-5. SDXL ONE STUDIO model 🧪

> 🧪 테스트 버전 — SDXL 계열 모델을 그대로 사용합니다.  
> 🧪 Test Version — uses standard SDXL-family models as-is.

#### Checkpoint → `models/checkpoints/`  *(CKPT 방식)*
#### Checkpoint → `models/checkpoints/`  *(CKPT mode)*

| 예시<br><sub>Example</sub>| 설명<br><sub>Description</sub>|
|---|---|
| `sd_xl_base_1.0.safetensors` | SDXL Base 공식 모델<br><sub>SDXL Base official model</sub>|
| SDXL 계열 커스텀 Checkpoint | CivitAI 등에서 배포되는 SDXL 파인튠 모델<br><sub>SDXL fine-tuned models distributed on CivitAI etc.</sub>|

#### Separate 방식 — UNET → `models/diffusion_models/`
#### Separate Mode — UNET → `models/diffusion_models/`

GGUF 또는 FP8 경량 SDXL UNET 파일 사용 가능.  
GGUF or FP8 lightweight SDXL UNET files are supported.

#### Separate 방식 — Text Encoder → `models/text_encoders/`
#### Separate Mode — Text Encoder → `models/text_encoders/`

| 파일<br><sub>File</sub>| 설명<br><sub>Description</sub>|
|---|---|
| `clip_l.safetensors` | SDXL CLIP-L 텍스트 인코더<br><sub>SDXL CLIP-L text encoder</sub>|
| `clip_g.safetensors` | SDXL CLIP-G 텍스트 인코더 (DualCLIP 필요)<br><sub>SDXL CLIP-G text encoder (DualCLIP required)</sub>|

#### VAE → `models/vae/`

| 예시<br><sub>Example</sub>|
|---|
| `sdxl_vae.safetensors` |

#### Refiner Checkpoint (선택) → `models/checkpoints/`
#### Refiner Checkpoint (optional) → `models/checkpoints/`

| 예시<br><sub>Example</sub>| 설명<br><sub>Description</sub>|
|---|---|
| `sd_xl_refiner_1.0.safetensors` | SDXL Refiner 공식 모델<br><sub>SDXL Refiner official model</sub>|

> Refiner는 CKPT / Separate 방식 모두에서 항상 선택 가능합니다.  
> The Refiner can always be configured regardless of CKPT or Separate loading mode.

#### ESRGAN Upscale (Upscale 모드 필수) → `models/upscale_models/`
#### ESRGAN Upscale (required for Upscale mode) → `models/upscale_models/`

| 예시<br><sub>Example</sub>| 설명<br><sub>Description</sub>|
|---|---|
| `4x-UltraSharp.pth` | 고품질 4x 업스케일 모델 (권장)<br><sub>high-quality 4x upscale model (recommended)</sub>|
| `4x_NMKD-Superscale-SP_178000_G.pth` | 범용 4x 업스케일 모델<br><sub>general-purpose 4x upscale model</sub>|

---

### 3-6. MiniMax H3 ONE STUDIO 모델 🧪
### 3-6. MiniMax H3 ONE STUDIO model 🧪

영상+오디오 노드입니다. **UNET 2종 · 텍스트 인코더 · VAE 2종**이 모두 필요합니다.
Video + audio node. It needs **two UNETs, a text encoder and both VAEs**.

전부 한 저장소에 있습니다 / All from one repo: [Comfy-Org/MiniMax-H3](https://huggingface.co/Comfy-Org/MiniMax-H3)

#### Diffusion Model → `models/diffusion_models/`

| 파일명<br><sub>File</sub>| 설명<br><sub>Description</sub>| 필요 모드<br><sub>Needed for</sub>|
| --- | --- | --- |
| `minimax_h3_fl2va_*` | First/Last-to-Video+Audio | **Text only · First/Last** — 그리고 Last Frame Chain으로 이어지는 모든 클립<br><sub>and every chained clip</sub>|
| `minimax_h3_ref2va_*` | Reference-to-Video+Audio | **Reference** |

> 두 모드를 다 쓰려면 **둘 다** 받아야 합니다. Settings에서 각각 지정하며, 지정되지 않은 모드는 노드에서 진입이 막히고 상단에 경고가 뜹니다.
> Download **both** if you want both modes. They are set separately in Settings; a mode whose UNET is unset cannot be entered and the node's top bar says so.

#### Text Encoder → `models/text_encoders/`

| 파일명<br><sub>File</sub>| 설명<br><sub>Description</sub>|
| --- | --- |
| `qwen3vl_*_minimax_h3_*` | Qwen3-VL 계열. `CLIPLoader type=minimax` 로 로드됩니다<br><sub>loaded with `type=minimax`</sub>|

#### VAE → `models/vae/`

| 파일명<br><sub>File</sub>| 설명<br><sub>Description</sub>|
| --- | --- |
| `minimax_h3_video_vae_*` | 영상 VAE<br><sub>video VAE</sub>|
| `minimax_h3_audio_vae_*` | 오디오 VAE<br><sub>audio VAE</sub>|

> **둘 다 필수**입니다. 그리고 오디오 슬롯에는 반드시 `minimax_h3_audio_vae_*` 를 넣으세요 — 다른 오디오 VAE(예: LTX)를 넣으면 디코딩 단계에서 `size of tensor a … must match … b (128)` 같은 크기 불일치 오류가 납니다.
> **Both are required**, and the audio slot must hold a `minimax_h3_audio_vae_*` file — pointing it at another audio VAE (LTX's, for example) fails at decode with a tensor-size mismatch.

#### Turbo LoRA (선택) → `models/loras/`

| 파일명<br><sub>File</sub>| 설명<br><sub>Description</sub>|
| --- | --- |
| `minimax_h3*turbo*` | 4스텝 고속 생성. **FL2VA 전용** — Reference 모드에서는 선택지에 나타나지 않습니다<br><sub>4-step fast path, FL2VA only — not offered in Reference mode</sub>|

---

### 3-7. SeedVR2 Upscale 모델 (전체 노드 공용)
### 3-7. SeedVR2 Upscale model (shared by all nodes)

Image Studio ONE의 **UPSCALE 탭**(SeedVR2)이 사용하는 폴더입니다.
Used by the **UPSCALE tab** (SeedVR2) of Image Studio ONE.

#### → `models/SEEDVR2/`

| 파일명<br><sub>File</sub>| 설명<br><sub>Description</sub>| 다운로드<br><sub>Download</sub>|
| --------------------------------------- | ------------------- | ------------------------------------------------------------ |
| `seedvr2_ema_3b_fp16.safetensors`       | DiT 3B FP16         | [SeedVR2-models](https://huggingface.co/numz/SeedVR2_comfyUI/tree/main) |
| `seedvr2_ema_3b_fp8_e4m3fn.safetensors` | DiT 3B FP8 (저VRAM)<br><sub>DiT 3B FP8 (VRAM)</sub>| [SeedVR2-models](https://huggingface.co/numz/SeedVR2_comfyUI/tree/main) |
| `seedvr2_ema_7b_fp8_e4m3fn.safetensors` | DiT 7B FP8 (고품질)<br><sub>DiT 7B FP8 (high quality)</sub>| [SeedVR2-models](https://huggingface.co/numz/SeedVR2_comfyUI/tree/main) |
| `ema_vae_fp16.safetensors`              | VAE FP16            | [SeedVR2-models](https://huggingface.co/numz/SeedVR2_comfyUI/tree/main) |

> DiT 모델과 VAE 모델 **둘 다** 필요합니다.  
> DiT model VAE model **both** are required.
> UPSCALE 탭 → **↻ Refresh** 버튼으로 모델 목록을 새로 고칩니다.
> UPSCALE tab → **↻ Refresh** button refreshes the model list.

---

## 4. 초기 설정
## 4. Initial Setup

ComfyUI 캔버스에서 노드 우상단 **⚙** 버튼을 눌러 Settings를 엽니다.
ComfyUI on the ComfyUI canvas, click the **⚙** button at the top-right of the node to open Settings.

| 항목<br><sub>Item</sub>| 설명<br><sub>Description</sub>|
| -------------------- | --------------------------------------------- |
| **Diffusion Model**  | 다운로드한 UNet/DiT 파일 선택<br><sub>select the downloaded UNet/DiT file</sub>|
| **Text Encoder**     | 텍스트 인코더 파일 선택<br><sub>select the text encoder file</sub>|
| **VAE**              | VAE 파일 선택<br><sub>select the VAE file</sub>|
| **↻ Refresh Models** | ComfyUI 재시작 없이 새 모델 파일 인식<br><sub>ComfyUI when recognize new model files</sub>|
| **언어 / Language**<br><sub>** / Language**</sub>| 한국어 / English 전환 (선택 후 자동 새로고침)<br><sub>Korean / English before (automatically refreshes after selection)</sub>|
| **Negative Prompt**  | 전 모드 공통 부정 프롬프트<br><sub>negative prompt shared by all modes</sub>|
| **Prompt Suffix**    | 모든 프롬프트 끝에 자동 추가 키워드<br><sub>keywords automatically appended to all prompts</sub>|
| **Save Subfolder**   | `ComfyUI/output/` 하위 저장 폴더명<br><sub>`ComfyUI/output/` output subfolder name</sub>|
| **💾 Save All**       | 서버에 설정 영구 저장<br><sub>save settings permanently on the server</sub>|

**MiniMax H3는 항목이 조금 다릅니다** — UNET을 **First/Last용과 Reference용 두 개** 지정하고, VAE도
**영상용·오디오용 두 개**를 지정합니다. 지정되지 않은 모델이 있으면 노드 상단에 ⚠ 경고가 뜨고, 그 모델이
필요한 모드와 연속성 옵션은 선택할 수 없습니다.
**MiniMax H3 differs**: it takes two UNETs (First/Last and Reference) and two VAEs (video and audio).
Anything unset raises a ⚠ in the node's top bar, and the modes and continuity options needing it are disabled.

**설정이 저장되는 곳 / Where settings live** *(v1.10.0~)*

- **워크플로우 파일** — 노드 설정이 워크플로우와 함께 저장됩니다. 다른 PC에서 열거나 파일을 남에게 넘겨도
  그대로 재현되고, 한 그래프에 같은 노드를 여러 개 둬도 각자 값을 유지합니다
- **브라우저** — 마지막에 쓰던 설정이 별도로 기억되어, **새로 꺼낸 노드**가 그 값을 물려받습니다.
  남의 워크플로우를 여는 것만으로는 이 값이 바뀌지 않습니다
- v1.10.0 이전에 저장한 워크플로우는 설정이 파일에 담겨 있지 않습니다 — 다시 설정하고 저장하면 이후로는 유지됩니다

- **Workflow file** — settings are stored in the workflow, so it reproduces elsewhere and multiple nodes keep separate values.
- **Browser** — the settings you last used are remembered separately and seed any newly added node; opening someone else's workflow does not overwrite them.
- Workflows saved before v1.10.0 carry no settings — set them once more and save.

### 모델 오버라이드 슬롯 (고급)
### Model Override Slots (Advanced)

Settings → **Model Override** 체크박스를 켜면 노드에 입력 슬롯이 노출됩니다.  
Settings → **Model Override** enable the checkbox to expose input slots on the node.
`Primitive (String)` 노드를 연결해 파일명을 입력하면 드롭다운보다 우선 적용됩니다.  
`Primitive (String)` connect a Primitive (String) node and enter a filename to override the dropdown.
`.gguf` 파일명 입력 시 자동으로 GGUF 로더를 사용합니다.
`.gguf` entering a .gguf filename automatically uses the GGUF loader.

---

## 5. 모드별 간략 설명
## 5. Mode Overview

> 아래 이미지 모델(Z-Image · Klein · Qwen · Krea 2 · SDXL …)은 이제 모두 **Image Studio ONE (TJ)** 한 노드의 탭입니다. 모드 설명은 그대로 유효하고, 최신 상세는 [Image Studio ONE — 기능 상세](#image-studio-one-tj--기능-상세)를 보세요.
> The image models below (Z-Image · Klein · Qwen · Krea 2 · SDXL …) are now tabs of the single **Image Studio ONE (TJ)** node. The mode descriptions still apply; for the latest details see [Image Studio ONE — Feature Details](#image-studio-one-tj--기능-상세).

### Z-Image ONE STUDIO (TJ)

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>| 주요 설정<br><sub>Key Settings</sub>|
| --------------- | ------------------------ | ------------------------------------------------------------ |
| **T2I**         | 텍스트 → 이미지<br><sub>→ image</sub>| 해상도 프리셋, Steps, CFG, Shift, Sampler, LoRA (최대 3개)<br><sub>resolution preset, Steps, CFG, Shift, Sampler, LoRA ( 3)</sub>|
| **I2I**         | 이미지 → 이미지 변형<br><sub>image → image</sub>| 소스 이미지 업로드, Denoise (0.5~1.0)<br><sub>upload source image, Denoise (0.5~1.0)</sub>|
| **INPAINT**     | 특정 영역 재생성<br><sub>regenerate selected area</sub>| 소스 이미지 → 캔버스에서 마스크 드로잉 (DifferentialDiffusion)<br><sub>source image → draw a mask on the canvas (DifferentialDiffusion)</sub>|
| **OUTPAINT**    | 캔버스 확장<br><sub>canvas expansion</sub>| Up/Down/Left/Right 픽셀 설정 → 빈 영역 자동 생성<br><sub>Up/Down/Left/Right pixel settings → automatically generate empty areas</sub>|
| **RE-BG**       | 배경 완전 재생성<br><sub>completely regenerate the background</sub>| BiRefNet으로 피사체 분리 → 새 배경 생성 후 합성<br><sub>BiRefNet separate the subject → generate a new background and composite it</sub>|
| **CONTROLNET**  | 레퍼런스 기반 생성<br><sub>reference-based generation</sub>| 레퍼런스 이미지 → Preprocessor 선택 → Strength 조절<br><sub>reference image → Preprocessor selection → Strength adjustment</sub>|
| **FACE REDRAW** | 얼굴 자동 감지 후 재생성<br><sub>automatically detect and regenerate the face</sub>| YOLOv8/v9 감지 → LoRA 적용 재생성 → 원본에 자연 블렌드<br><sub>YOLOv8/v9 detection → LoRA regenerate with LoRA → blend naturally into the original</sub>|

### Flux.2 Klein ONE STUDIO (TJ)

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>| 주요 설정<br><sub>Key Settings</sub>|
| ------------ | --------------------------- | ------------------------------------------------------------ |
| **T2I**      | 텍스트 → 이미지<br><sub>→ image</sub>| 해상도, Steps(권장 4), CFG(권장 1), Sampler(euler_sde), LoRA (최대 3개)<br><sub>resolution, Steps(recommended 4), CFG(recommended 1), Sampler(euler_sde), LoRA ( 3)</sub>|
| **I2I**      | 이미지 → 이미지 변형<br><sub>image → image</sub>| Denoise 0.5~0.75(형태 유지) / 0.8~1.0(대폭 변형)<br><sub>Denoise 0.5~0.75(preserve structure) / 0.8~1.0(major transformation)</sub>|
| **EDIT**     | 멀티 레퍼런스 편집<br><sub>multi-reference editing</sub>| 참조 이미지 1~5장, Size Source (이미지1 기준 출력 크기)<br><sub>reference images 1~5, Size Source (output size based on Image 1)</sub>|
| **PAINT**    | 특정 영역 재생성 + Outpaint<br><sub>regenerate selected area + Outpaint</sub>| 캔버스 마스크 드로잉, 아웃페인트 방향/크기 설정<br><sub>draw a canvas mask, set Outpaint direction and size</sub>|
| **FACESWAP** | 얼굴 교체 재생성<br><sub>face replacement and regeneration</sub>| Source(얼굴 공여자) + Target(원본) 업로드, BFS LoRA 강도 조절<br><sub>Source(face donor) + Target(original) upload, BFS LoRA adjust strength</sub>|

### Qwen Image Edit 2511 ONE STUDIO (TJ)

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>| 주요 설정<br><sub>Key Settings</sub>|
| ------------ | ------------------------- | ------------------------------------------------------------ |
| **T2I**      | 텍스트 → 이미지<br><sub>→ image</sub>| 해상도, Steps, CFG, Sampler, LoRA (최대 3개), Lightning LoRA (⚙ Settings)<br><sub>resolution, Steps, CFG, Sampler, LoRA ( 3), Lightning LoRA (⚙ Settings)</sub>|
| **I2I**      | 이미지 → 이미지 변형<br><sub>image → image</sub>| 소스 이미지, Denoise 조절<br><sub>source image, Denoise adjustment</sub>|
| **EDIT**     | 멀티 레퍼런스 텍스트 편집<br><sub>multi-reference text editing</sub>| 참조 이미지 최대 3장, Outpaint 포함<br><sub>up to three reference images, Outpaint included</sub>|
| **PAINT**    | 특정 영역 재생성<br><sub>regenerate selected area</sub>| ComfyUI 내장 마스크 에디터, Denoise 0.7~0.9 권장<br><sub>ComfyUI built-in mask editor, Denoise 0.7~0.9 recommended</sub>|
| **FACESWAP** | 얼굴 교체<br><sub>face replacement</sub>| Target + Source 이미지, BFS LoRA 필수<br><sub>Target + Source image, BFS LoRA required</sub>|
| **ANGLE**    | 카메라 앵글 3D 조절<br><sub>3D camera-angle control</sub>| H(방위각) · V(고도각) · Z(줌) 드래그 조절, Camera Angle LoRA (⚙ Settings)<br><sub>H(azimuth) · V(elevation) · Z(zoom) drag control, Camera Angle LoRA (⚙ Settings)</sub>|

### Krea 2 ONE STUDIO (TJ)

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>| 주요 설정<br><sub>Key Settings</sub>|
| ----------- | -------------------- | ------------------------------------------------------------ |
| **T2I**     | 텍스트 → 이미지<br><sub>→ image</sub>| 해상도, Steps, CFG, Sampler, LoRA (최대 3개), Lightning LoRA (⚙ Settings)<br><sub>resolution, Steps, CFG, Sampler, LoRA ( 3), Lightning LoRA (⚙ Settings)</sub>|
| **I2I**     | 이미지 → 이미지 변형<br><sub>image → image</sub>| 소스 이미지, Denoise 조절<br><sub>source image, Denoise adjustment</sub>|

### SDXL ONE STUDIO (TJ) 🧪

> 🧪 테스트 버전 — 기능 동작 중이나 일부 옵션이 변경될 수 있습니다.  
> 🧪 Test Version — functional but some options may change.

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>| 주요 설정<br><sub>Key Settings</sub>|
| ----------- | -------------------- | ------------------------------------------------------------ |
| **T2I**     | 텍스트 → 이미지<br><sub>text → image</sub>| CKPT 또는 Separate(UNET+CLIP-L/G+VAE) 선택, 해상도, Steps, CFG, Sampler, Refiner<br><sub>CKPT or Separate(UNET+CLIP-L/G+VAE), resolution, Steps, CFG, Sampler, Refiner</sub>|
| **I2I**     | 이미지 → 이미지 변형<br><sub>image → image</sub>| 소스 이미지, Denoise 조절<br><sub>source image, Denoise adjustment</sub>|
| **INPAINT** | 특정 영역 재생성<br><sub>regenerate selected area</sub>| 팝업 풀스크린 마스크 에디터 (줌·팬·브러시), VAEEncodeForInpaint 방식<br><sub>popup fullscreen mask editor (zoom · pan · brush), VAEEncodeForInpaint method</sub>|
| **OUTPAINT** | 캔버스 확장<br><sub>canvas expansion</sub>| Top/Bottom/Left/Right 픽셀 설정, 비교 슬라이더에서 패딩 미리보기<br><sub>Top/Bottom/Left/Right pixel settings, padded preview in compare slider</sub>|
| **UPSCALE** | ESRGAN + Refiner 업스케일<br><sub>ESRGAN + Refiner upscale</sub>| ESRGAN 모델 선택 (`models/upscale_models/`), Refiner KSampler 정제<br><sub>ESRGAN model selection (`models/upscale_models/`), Refiner KSampler refinement</sub>|

### LTX 2.5 ONE STUDIO (TJ) 🧪

LTX 2.5 video + audio in the ONE STUDIO layout in three modes (Text To Video, Image to Video (F/L), LTX Director): in LTX Director a segment timeline per clip (the LTX Director editor, copied into this package — GPL-3.0, see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)), a two-stage render (half size → 2x latent upscale → refine), Prompt Write / Refine that plan clips and
segments with the LTX-2.5 prompt guide, Last Frame Chain between clips, gallery with Extend / Reuse, Postprocess and the Asset Library.
Models are set once in ⚙ Settings → LTX Model (one LTX model, text encoder, video / audio VAE, latent upscaler; the distilled LoRA switch is for a
non-distilled model only). Reference features (`@ref`, MSR) stay hidden, as in the original for LTX 2.5.

### MiniMax H3 ONE STUDIO (TJ) 🧪

> 🧪 실험적 — 영상+오디오 노드. 긴 영상은 클립을 이어 붙여 만들므로 결과가 완벽하지 않을 수 있습니다.
> 🧪 Experimental — video + audio. Long videos are assembled from chained clips, so results are not seamless.

| 모드<br><sub>Mode</sub>| 설명<br><sub>Description</sub>| 주요 설정<br><sub>Key Settings</sub>|
| --- | --- | --- |
| **Text only** (T2VA) | 프롬프트만으로 영상+오디오<br><sub>prompt only</sub>| 클립 길이, 해상도(비율·MP), Steps, 가속<br><sub>clip length, aspect + MP, steps, accel</sub>|
| **First/Last Frame** (FL2VA) | 시작(+선택적 끝) 키프레임<br><sub>start (+optional end) keyframe</sub>| 키프레임 이미지 업로드<br><sub>keyframe upload</sub>|
| **Reference** (REF2VA) | 레퍼런스 이미지·비디오·오디오로 인물/장면 고정<br><sub>reference images, videos and audio</sub>| 이미지 최대 9장 · 비디오/오디오 각 3개(인·아웃 구간 지정)<br><sub>up to 9 images, 3 videos, 3 audio with in/out points</sub>|

**클립과 길이 / Clips and length**

프롬프트 **1개 = 클립 1개**입니다. 총 길이는 입력하는 값이 아니라 `클립 수 × 클립 길이`로 따라옵니다. 길게 만들려면 프롬프트를 추가하거나, 긴 브리프를 **✂ Split into clips** 로 샷 단위 분리하세요. 분리하면 스타일 머리말과 사운드 꼬리말이 **공통 영역으로 올라가 모든 클립에 함께 전달**되므로 길이를 늘려도 룩이 유지됩니다.
One prompt is one clip; total length follows from `clips × clip length` rather than being typed in. Split a long brief into shots to make a longer piece — the shared style and sound text is lifted into the common header/footer so every clip carries it.

| 연속성<br><sub>Continuity</sub>| 동작<br><sub>What it does</sub>|
| --- | --- |
| **Last Frame Chain** | 이전 클립의 마지막 프레임이 다음 클립의 첫 프레임이 됩니다. first frame을 받는 모델은 FL2VA뿐이라, 이어지는 클립은 **어떤 모드로 시작했든 FL2VA로 렌더**됩니다 (Reference 이미지는 첫 클립에만 적용)<br><sub>frame-exact continuation; continued clips render on FL2VA whatever the run started as</sub>|
| **Reference** *(Reference 모드 전용)* | 모든 클립이 같은 레퍼런스 이미지를 사용. 컷은 붙지 않지만 인물·화풍이 유지됩니다<br><sub>every clip re-uses the same references</sub>|
| **None** | 클립 간 전달 없음. 해당 모드의 모델은 그대로 유지되며, 공통 프롬프트만 일관성을 잡아줍니다<br><sub>nothing handed across; the run stays on its own model</sub>|

**그 밖에 / Also**

- **라이브 프리뷰** — 샘플링 중 디코딩 프레임이 노드에 실시간 표시 (KJNodes 필요)
- **갤러리** — 클립·합본을 한 곳에서. 카드마다 생성에 쓰인 프롬프트가 저장되어 `↩ Reuse` / `⧉ Copy` 가능. 전체화면 플레이어(Space 재생, ←→ 이동, `[`/`]` 이전·다음, Esc 닫기)
- **Prompt Edit / COMMON Prompt** — 클립별 프롬프트 편집 팝업, 공통 머리말·꼬리말 분리 편집, Ollama LLM으로 브리프 확장(결과는 팝업으로 먼저 검토)
- **스티치 On/Off** — 합본 여부를 왼쪽 패널에서 선택. 개별 클립은 항상 저장됩니다
- **VRAM** — 클립 사이(선택)와 **실행 종료 시(항상)** 자동 해제

---

### MusicMaker ONE STUDIO (TJ) 🧪

> 🧪 실험적 — 음악(노래·연주곡) 생성. 노드 하나에 Ace-Step 1.5 / MiniMax Music 3 / YuE2 세 엔진.
> 🧪 Experimental — music (song / instrumental). One node, three engines: Ace-Step 1.5 / MiniMax Music 3 / YuE2.

| 항목<br><sub>Item</sub>| 설명<br><sub>Description</sub>|
| --- | --- |
| **엔진 / Engine** | **Ace-Step 1.5**(기본, 48 kHz, 3-스테이지 샘플링, BPM/키/박자 구조화 입력) · **MiniMax Music 3**(단일 KSampler, 캡션에 힌트 녹임) · **YuE2**(Text to Music / Cover Music)<br><sub>Ace-Step 1.5 (default) / MiniMax Music 3 / YuE2</sub>|
| **Melody Editor** 🆕 | YuE2 전용 피아노롤 — 펜으로 그리거나 실물 MIDI 건반·컴퓨터 키보드로 녹음, 샘플 악기, MIDI 가져오기/내보내기<br><sub>YuE2-only piano roll — draw, or record from a real MIDI keyboard / computer keys; sample instruments; MIDI import / export</sub>|
| **Song / Instrumental** | 명시적 토글. Instrumental은 가사·보컬 섹션을 숨기고 가사 없이 렌더<br><sub>explicit toggle</sub>|
| **캡션·가사 LLM / LLM** | Local GGUF · **OpenRouter** · ComfyUI TextGenerate · Connect Custom 중 선택. 가사 작성 시 실제 곡 길이 반영<br><sub>pick a backend; the lyric writer gets the real target length</sub>|
| **대기 큐 / Queue** | ▶ Generate가 패널을 스냅샷 → 플레이리스트에 잡 카드. 카드별 취소, Stop으로 전체 비움<br><sub>H3-style queue with per-card cancel</sub>|
| **플레이리스트 / Playlist** | 인라인 플레이어, 즐겨찾기, Info/Reuse, ↻ 새로고침, 태그가 박힌 파일 다운로드, Krea2 앨범 커버(기본 ON, Auto/Prompt 재생성) + 커버 복사/붙여넣기/업로드/갤러리<br><sub>inline player, ↻ refresh, download of files with tags embedded, Krea2 covers + cover copy / paste / upload / gallery</sub>|
| **저장 폴더 / Save folder** | Settings에서 지정 — 저장 위치 + 플레이리스트 스캔<br><sub>configurable, drives save + scan</sub>|

자세한 내용은 [MusicMaker ONE STUDIO — 기능 상세](#musicmaker-one-studio--기능-상세-) 참고.
See [MusicMaker ONE STUDIO — Feature Details](#musicmaker-one-studio--기능-상세-) for the full breakdown.

---

## 공통 기능
## Common Features

| 기능<br><sub>Feature</sub>| 설명<br><sub>Description</sub>|
| ----------------- | ------------------------------------------------------------ |
| **⇌ Compare**     | 드래그 슬라이더로 원본 / 결과 나란히 비교<br><sub>original / result</sub>|
| **🖼 Gallery**     | 저장된 이미지 정사각형 그리드 보기. 즐겨찾기(★) · 삭제 · Send to<br><sub>save image square grid view. favorite(★) · delete · Send to</sub>|
| **📋 Templates**   | 자주 쓰는 프롬프트 저장 · 불러오기<br><sub>save · load</sub>|
| **🔍 Prompt Edit** | 확장 편집 팝업. TJ_NODE 설치 시 ✨ Enhance · 🖼 Image→Prompt 탭 자동 활성화 (GGUF 모델 필요)<br><sub>. TJ_NODE Installation when ✨ Enhance · 🖼 Image→Prompt Tab automatic (GGUF model required)</sub>|
| **Scroll Zoom**   | 결과 이미지 위 마우스 스크롤 확대/축소<br><sub>result image zoom/out</sub>|
| **Double Click**  | 결과 이미지 더블클릭 → 전체화면 뷰어<br><sub>result image click → All</sub>|
| **Send to**       | 결과를 다른 모드의 소스로 즉시 전달<br><sub>result Mode source when send</sub>|
| **Language**      | Settings에서 한국어 / English 전환<br><sub>Settingsto Korean / English before</sub>|
| **ESC**           | 열린 팝업 / 갤러리 / 전체화면 닫기<br><sub>/ Gallery / All close</sub>|

### LLM 모델 안내 (Enhance · Image→Prompt)
### LLM model (Enhance · Image→Prompt)

LLM 기능은 **GGUF 형식** 모델만 지원합니다. 일부 모델은 호환되지 않을 수 있으므로 동작하지 않으면 다른 모델로 교체해 보세요.
LLM The feature **GGUF ** model supports. Some models may be incompatible; try another model if it does not work..

**✨ Enhance** — 텍스트 LLM GGUF 사용:
**✨ Enhance** — uses a text LLM GGUF:

| 추천<br><sub>Recommended</sub>| 다운로드<br><sub>Download</sub>|
|---|---|
| huihui-ai GGUF 컬렉션 (Qwen · Llama · Mistral 계열)<br><sub>huihui-ai GGUF collection (Qwen · Llama · Mistral family)</sub>| [noctrex/huihui-ai 컬렉션](https://huggingface.co/collections/noctrex/huihui-ai)<br><sub>[noctrex/huihui-ai collection](https://huggingface.co/collections/noctrex/huihui-ai)</sub>|

**🖼 Image→Prompt** — 비전 LLM(VLM) GGUF + mmproj 파일 필요. **Qwen3-VL 계열 권장**:
**🖼 Image→Prompt** — vision LLM(VLM) GGUF + mmproj file required. **Qwen3-VL family recommended**:

| 추천<br><sub>Recommended</sub>| 다운로드<br><sub>Download</sub>|
|---|---|
| Qwen3-VL-8B-NSFW-Caption-V4.5 GGUF | [mradermacher GGUF](https://huggingface.co/mradermacher/Qwen3-VL-8B-NSFW-Caption-V4.5-GGUF) |
| huihui-ai Qwen3-VL 계열 GGUF<br><sub>huihui-ai Qwen3-VL family GGUF</sub>| [noctrex/huihui-ai 컬렉션](https://huggingface.co/collections/noctrex/huihui-ai)<br><sub>[noctrex/huihui-ai collection](https://huggingface.co/collections/noctrex/huihui-ai)</sub>|

> 모델 파일(`.gguf`)과 mmproj 파일을 함께 다운로드한 뒤 TJ_NODE GGUF 모델 폴더에 넣고, LLM 설정 패널에서 각각 선택하세요.
> model file(`.gguf`) mmproj File download together, then TJ_NODE GGUF place them in the TJ_NODE GGUF model folder and, LLM select each file in the LLM settings panel.

---

## 6. 문제 해결
## 6. Troubleshooting

| 증상<br><sub>Symptom</sub>| 해결 방법<br><sub>Solution</sub>|
| -------------------------------------- | ------------------------------------------------------------ |
| 모델이 드롭다운에 안 보임<br><sub>model not shown in the dropdown</sub>| Settings → ↻ **Refresh Models** 클릭<br><sub>Settings → ↻ **Refresh Models** click</sub>|
| SEEDVR2 모델 목록 안 나옴<br><sub>SEEDVR2 model list is empty</sub>| UPSCALE 탭 → SeedVR2 → **↻ Refresh** 클릭 · `models/SEEDVR2/` 폴더 확인<br><sub>UPSCALE tab → SeedVR2 → **↻ Refresh** · `models/SEEDVR2/` check the folder</sub>|
| Outpaint 생성 시 완전히 새 이미지 생성<br><sub>Outpaint generates a completely new image during Outpaint</sub>| ComfyUI-KJNodes 최신 버전 설치 확인 (`ImagePadKJ` 노드 필요)<br><sub>ComfyUI-KJNodes make sure the latest version is installed (`ImagePadKJ` node required)</sub>|
| Face Redraw 오류<br><sub>Face Redraw error</sub>| ComfyUI-Impact-Pack + ComfyUI-Impact-Subpack 설치 확인<br><sub>ComfyUI-Impact-Pack + ComfyUI-Impact-Subpack verify installation</sub>|
| KV Cache 오류 (Klein)<br><sub>KV Cache error (Klein)</sub>| 파일명에 `kv` 미포함 시 자동 비활성화 — KV 모델 파일명 확인<br><sub>Models whose filenames contain `kv` automatically disabled when the filename does not contain kv — KV check the KV model filename</sub>|
| GGUF 모델 안 로딩<br><sub>GGUF model does not load</sub>| ComfyUI-GGUF 커스텀 노드 설치 확인<br><sub>ComfyUI-GGUF Custom Node verify installation</sub>|
| Faceswap 얼굴 미감지<br><sub>Faceswap face is not detected</sub>| ComfyUI_FaceAnalysis 설치 + `insightface` pip 설치 확인<br><sub>ComfyUI_FaceAnalysis Installation + `insightface` pip verify installation</sub>|
| RE-BG 오류<br><sub>RE-BG error</sub>| ComfyUI-RMBG 설치 + `models/background_removal/` 모델 확인<br><sub>ComfyUI-RMBG Installation + `models/background_removal/` model check</sub>|
| QE2511 FluxKontext 노드 미발견 오류<br><sub>QE2511 FluxKontext Node missing-node error</sub>| ComfyUI-KJNodes 최신 버전으로 업데이트<br><sub>ComfyUI-KJNodes update to the latest version</sub>|
| 언어 전환 후 반영 안 됨<br><sub>language change is not applied</sub>| Settings에서 언어 선택 후 자동 새로고침 대기<br><sub>Settingsto automatically refreshes after selection</sub>|
| **[MiniMax H3]** 모드 버튼이 눌리지 않음<br><sub>a mode pill is greyed out</sub>| 그 모드의 UNET이 지정되지 않은 상태입니다. 상단 ⚠ 경고를 클릭 → Settings에서 First/Last · Reference UNET 지정<br><sub>its UNET is unset — click the ⚠ in the top bar and set it in Settings</sub>|
| **[MiniMax H3]** 오디오 디코딩 크기 불일치 오류<br><sub>audio decode tensor-size mismatch</sub>| 오디오 VAE 슬롯에 `minimax_h3_audio_vae_*` 가 맞게 지정됐는지 확인. 다른 오디오 VAE(LTX 등)를 넣으면 발생합니다<br><sub>the audio VAE slot must hold a MiniMax audio VAE</sub>|
| **[MiniMax H3]** Turbo를 켰는데 결과가 뭉개짐<br><sub>Turbo gives a mushy result</sub>| 모드에 맞는 LoRA인지 확인하세요. First/Last · Text용(FL2VA)과 Reference용(REF2VA) LoRA가 다르고, 스텝도 그 LoRA가 만들어진 값이어야 합니다<br><sub>use the LoRA made for the mode (FL2VA for Text / First-Last, REF2VA for Reference) and the step count it was made for</sub>|
| **[MiniMax H3]** 레퍼런스 **비디오** 항목이 없음<br><sub>reference video inputs missing</sub>| ComfyUI-VideoHelperSuite 설치 확인 (`VHS_LoadVideo`)<br><sub>install ComfyUI-VideoHelperSuite</sub>|
| **[MiniMax H3]** 합본(스티치) 실패<br><sub>stitching fails</sub>| ffmpeg가 필요합니다. `pip install imageio-ffmpeg` 또는 시스템 PATH에 ffmpeg 설치<br><sub>needs ffmpeg — `pip install imageio-ffmpeg` or put one on PATH</sub>|
| **[MiniMax H3]** 클립이 이어지지 않고 따로 노는 느낌<br><sub>clips feel unrelated</sub>| Continuity를 **Last Frame Chain**으로. 그리고 공통 스타일·사운드 문구는 **COMMON Prompt**에 넣으세요(모든 클립에 전달됩니다)<br><sub>use Last Frame Chain, and put shared style/sound text in COMMON Prompt</sub>|
| **[MiniMax H3]** 생성 후 VRAM이 안 내려감<br><sub>VRAM stays high after a run</sub>| 실행이 끝나면 자동 해제됩니다. 즉시 비우려면 상단 🗑 버튼(모든 모델 + 캐시)<br><sub>freed automatically when a run ends; 🗑 in the top bar frees every model and the cache now</sub>|
| **[전체]** 워크플로우를 열었는데 설정이 기본값<br><sub>settings are default after opening a workflow</sub>| v1.10.0 이전에 저장한 워크플로우입니다. 그때는 설정이 파일에 담기지 않았습니다 — 다시 설정하고 저장하면 이후로는 유지됩니다<br><sub>saved before v1.10.0, when settings were not stored in the file</sub>|

---

## 폴더 구조
## Folder Structure

```
ComfyUI/
├── custom_nodes/
│   └── ComfyUI-TJ_NODE_STUDIO_ONE/     ← 이 패키지
│
└── models/
    ├── diffusion_models/         ← UNet / DiT 메인 모델 (전체 노드)
    ├── text_encoders/            ← CLIP / Qwen / Gemma / Krea2 인코더
    ├── vae/                      ← VAE (전체 노드)
    ├── loras/                    ← LoRA (Faceswap BFS, Lightning, Angle 포함)
    ├── controlnet/               ← ControlNet Union (Z-Image)
    ├── ultralytics/
    │   └── bbox/                 ← face_yolov8m.pt 등 (Z-Image Face Redraw)
    ├── background_removal/       ← BiRefNet 모델 (Z-Image RE-BG)
    ├── upscale_models/           ← ESRGAN 계열 (SDXL Upscale · MiniMax H3 Upscale)
    └── SEEDVR2/                  ← SeedVR2 DiT + VAE (UPSCALE 탭)
```

MiniMax H3는 위 폴더들을 그대로 씁니다 — UNET 2종은 `diffusion_models/`, 텍스트 인코더는 `text_encoders/`,
**영상 VAE와 오디오 VAE 두 개 모두** `vae/`, Turbo LoRA(선택)는 `loras/`.
결과물은 `output/one_minimax_h3/` 아래에 모입니다:

```
output/
└── one_minimax_h3/
    ├── MMH3_clip001_*.mp4        ← 클립별 결과 (항상 저장)
    ├── MMH3_full_*.mp4           ← 합본 (스티치를 켠 경우)
    ├── frames/                   ← 각 클립의 마지막 프레임 PNG (체인·노드 IMAGE 출력용)
    └── metadata/                 ← 클립별 사이드카 JSON (생성에 쓰인 프롬프트 등)
```

---



## 감사의 말 (Acknowledgements)
## Acknowledgements (Acknowledgements)

이 패키지의 핵심 아이디어와 기본 구조는 **[yanokusnir-ai](https://github.com/yanokusnir-ai)** 님의 오픈소스 프로젝트에서 영감을 받아 탄생했습니다.
The core idea and basic structure of this package were inspired by **[yanokusnir-ai](https://github.com/yanokusnir-ai)** open-source project..

> **[one-node-flux-2-klein](https://github.com/yanokusnir-ai/one-node-flux-2-klein)**  
> — 단일 노드에서 Flux.2 Klein을 올인원으로 다루는 핵심 아이디어의 원작
> — the original project behind the core idea of handling Flux.2 Klein as an all-in-one solution within a single node

TJ NODE STUDIO ONE 패밀리(Image Studio ONE의 9개 모델 · MiniMax H3 · LTX 2.5 · MusicMaker · ITDA · Vertex Image)는 이 아이디어를 기반으로 다중 모델·다중 모드로 확장한 파생 작업입니다.  
The TJ NODE STUDIO ONE family (the 9 models of Image Studio ONE · MiniMax H3 · LTX 2.5 · MusicMaker · ITDA · Vertex Image) is a derivative work that expands this idea to multiple models and multiple modes.
원작자의 기여와 오픈소스 정신에 진심으로 감사드립니다. 🙏
We sincerely thank the original author for their contribution and open-source spirit.. 🙏



Some TJ_NODE systems were rebuilt and extended based on concepts inspired by:

- TooBusy Nodes - 너무바쁜베짱이
- TooBusy Nodes - TooBusy Grasshopper
  https://github.com/designloves2/toobusy<br>
  https://www.youtube.com/@%EB%84%88%EB%AC%B4%EB%B0%94%EC%81%9C%EB%B2%A0%EC%A7%B1%EC%9D%B4<br>

- comfyui-deno-custom-nodes
  https://github.com/Deno2026/comfyui-deno-custom-nodes<br>
  https://www.youtube.com/@Denoise-AI<br>

- RebelsPromptEnhancer node
  https://github.com/designloves2/RebelsPromptEnhancer<br>
  https://www.youtube.com/@realrebelai<br>

  

Several nodes were heavily reworked and integrated into the TJ wireless workflow architecture.

### MiniMax H3 🧪

- [Comfy-Org/MiniMax-H3](https://huggingface.co/Comfy-Org/MiniMax-H3) — 모델 / models
- [duckyshell/ComfyUI-MiniMaxH3-FirstBlockCache](https://github.com/duckyshell/ComfyUI-MiniMaxH3-FirstBlockCache) — 스텝 재사용 캐시 / step-reuse cache
- [PlagueKind/ComfyUI-PlagueKind-Nodes](https://github.com/PlagueKind/ComfyUI-PlagueKind-Nodes) — H3 SLA Attention (블록-스파스) / H3 SLA Attention (block-sparse)
- [designloves2/ComfyUI-sol-attn](https://github.com/designloves2/ComfyUI-sol-attn) — H3 Sol 어텐션 · Fused Modulation / H3 Sol attention + AdaLN fusion (원 저장소 삭제되어 미러 / original repo deleted, this is a mirror)
- [NVlabs/AnyFlow](https://github.com/NVlabs/AnyFlow/tree/anyflow2-comfyui) (NVIDIA, Apache-2.0) — AnyFlow2 4스텝 Turbo LoRA와 노드 / 4-step turbo LoRA and nodes
- [Larryvrh/ComfyUI-MiniMax-H3-Turbo](https://github.com/Larryvrh/ComfyUI-MiniMax-H3-Turbo) — Turbo LoRA · 샘플러 / turbo LoRA + sampler (이전 버전에서 사용 / used in earlier versions)
- [kijai/ComfyUI-SolAttn_triton](https://github.com/kijai/ComfyUI-SolAttn_triton) — SolAttn 가속 / acceleration
- [xmarre/ComfyUI-Spectrum-MiniMax-H3](https://github.com/xmarre/ComfyUI-Spectrum-MiniMax-H3) — Spectrum 가속 / acceleration
- [kijai/ComfyUI-KJNodes](https://github.com/kijai/ComfyUI-KJNodes) — 라이브 프리뷰 / live preview
- [Kosinkadink/ComfyUI-VideoHelperSuite](https://github.com/Kosinkadink/ComfyUI-VideoHelperSuite) — 레퍼런스 비디오 입력 / reference video inputs
- [Comfy-Org/Nvidia_RTX_Nodes_ComfyUI](https://github.com/Comfy-Org/Nvidia_RTX_Nodes_ComfyUI) — RTX Video Super Resolution
- [lihaoyun6/ComfyUI-FlashVSR_Ultra_Fast](https://github.com/lihaoyun6/ComfyUI-FlashVSR_Ultra_Fast) — 타일 기반 디퓨전 VSR / tiled diffusion video super-resolution
- [PedroMarinhoDev/ComfyUI-ReCaVSR](https://github.com/PedroMarinhoDev/ComfyUI-ReCaVSR) · [kopperx/ReCaVSR](https://github.com/kopperx/ReCaVSR) — 원스텝 스트리밍 비디오 초해상도 / one-step streaming video super-resolution
- [1Kynx/ComfyUI-TaoMate-RefVSR](https://github.com/1Kynx/ComfyUI-TaoMate-RefVSR) · [TaoLiveAIGC/TaoMate-RefVSR](https://github.com/TaoLiveAIGC/TaoMate-RefVSR) — 레퍼런스 기반 H3 영상 업스케일 / reference-guided H3 video upscale
- [dheeai/ComfyUI-H3-CrispVAE](https://github.com/dheeai/ComfyUI-H3-CrispVAE) · [indhic-ai/MiniMax-H3-CrispVAE](https://huggingface.co/indhic-ai/MiniMax-H3-CrispVAE) — 빠른 H3 영상 디코더 / fast H3 video decoder
- [Kiteretsu77/CodecOPSD](https://github.com/Kiteretsu77/CodecOPSD) — H3 레퍼런스 토큰 절약과 LoRA([HikariDawn/CodecOPSD-H3-Ref2VA](https://huggingface.co/HikariDawn/CodecOPSD-H3-Ref2VA)). **비상업 라이선스(연구 목적 무료, 상업적 이용은 저작자 허락 필요)라 이 패키지에 포함하지 않고 자동으로 설치하지도 않습니다. 유튜브 수익이나 판매용 영상처럼 돈과 관련된 용도라면 저작자에게 먼저 문의하세요** → [설치 방법](#codecopsd-install) / H3 reference token pruning and its LoRA. Non-commercial license (free for research, commercial use needs a license from the authors), so it is neither bundled nor installed automatically. For anything that involves money, such as monetized YouTube videos or videos made for sale, ask the authors first
- [Luisacaotica/ComfyUI-MiniMaxH3Mod](https://github.com/Luisacaotica/ComfyUI-MiniMaxH3Mod) — 저장된 이미지·영상·소리 레퍼런스(RefMod) / saved image · video · audio references (RefMod)
- [Comfy-Org/RelayVSR](https://huggingface.co/Comfy-Org/RelayVSR) — RelayVSR 모델 (ComfyUI 코어 노드) / RelayVSR models (ComfyUI core nodes)
- [shootthesound/ComfyUI-Fizgig-H3-Still](https://github.com/shootthesound/ComfyUI-Fizgig-H3-Still) — 진짜 1프레임 H3 latent + 디코드 / true single-frame H3 latent + decode

### Upscale

- [PedroMarinhoDev/ComfyUI-KandinskySR](https://github.com/PedroMarinhoDev/ComfyUI-KandinskySR) (GPL-3.0) · [models](https://huggingface.co/PedroMarinhoDev/Kandinsky-SR-ComfyUI) — Kandinsky ImageSR 업스케일 노드·변환 모델 / Kandinsky ImageSR node and repackaged models
- [kandinskylab/Kandinsky-ImageSR-2.0](https://huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0) (MIT) — 원본 모델 / the original model
- [Comfy-Org/Lumina_Image_2.0_Repackaged](https://huggingface.co/Comfy-Org/Lumina_Image_2.0_Repackaged) — `ae.safetensors` (FLUX.1 VAE, Black Forest Labs)

### Krea2 ControlNet

- [Krea-2-controlnet](https://github.com/Tanmaypatil123/Krea-2-controlnet) — Thanks to Tanmaypatil123 for documenting the reference Krea2 control-LoRA inference pipeline.
- [Patil/Krea-2-depth-controlnet](https://huggingface.co/Patil/Krea-2-depth-controlnet) — Thanks for providing the public depth Control LoRA weights.
- [facok/comfyui-krea2-controlnet](https://github.com/facok/comfyui-krea2-controlnet) — Thanks for the ComfyUI Krea2 Control LoRA node implementation used in this project.

### 이미지 모델별 모델 · LoRA · 노드 / Image models, LoRAs and nodes

- **Z-Image** — [Comfy-Org/z_image_turbo](https://huggingface.co/Comfy-Org/z_image_turbo) · [alibaba-pai/Z-Image-Turbo-Fun-Controlnet-Union](https://huggingface.co/alibaba-pai/Z-Image-Turbo-Fun-Controlnet-Union)
- **Flux 2 Klein** — [Black Forest Labs FLUX.2](https://huggingface.co/collections/black-forest-labs/flux2) · [Comfy-Org 9B pack](https://huggingface.co/Comfy-Org/vae-text-encorder-for-flux-klein-9b) · [4B pack](https://huggingface.co/Comfy-Org/vae-text-encorder-for-flux-klein-4b)
- **Qwen Image Edit 2511 / Qwen Image 2.1** — [Comfy-Org Qwen-Image-Edit_ComfyUI](https://huggingface.co/Comfy-Org/Qwen-Image-Edit_ComfyUI) · [Comfy-Org Qwen-Image_ComfyUI](https://huggingface.co/Comfy-Org/Qwen-Image_ComfyUI) · [lightx2v/Qwen-Image-Edit-2511-Lightning](https://huggingface.co/lightx2v/Qwen-Image-Edit-2511-Lightning) · [fal/Qwen-Image-Edit-2511-Multiple-Angles-LoRA](https://huggingface.co/fal/Qwen-Image-Edit-2511-Multiple-Angles-LoRA) · [MIUProject/VNCCS_PoseStudio_QI2.1](https://huggingface.co/MIUProject/VNCCS_PoseStudio_QI2.1) (POSE) · [Comfy-Org/sam-3d-body](https://huggingface.co/Comfy-Org/sam-3d-body) (SAM3D Body)
- **Faceswap (Klein · Qwen)** — [Alissonerdx/BFS-Best-Face-Swap](https://huggingface.co/Alissonerdx/BFS-Best-Face-Swap)
- **Ideogram 4.6** — [ideogram-oss/ideogram4.6](https://github.com/ideogram-oss/ideogram4.6) (model, magic prompt LoRA, prompting docs; Ideogram 4.6 Non-Commercial license) · Ideogram 4 turbotime LoRA · ComfyUI core Ideogram nodes
- **Krea 2** — [Comfy-Org/Krea-2](https://huggingface.co/Comfy-Org/Krea-2) · [conradlocke/krea2-identity-edit](https://huggingface.co/conradlocke/krea2-identity-edit) (IDENTITY) · [nynxz/NK2E](https://huggingface.co/nynxz/NK2E) (canny LoRA)
- **Anima** — [circlestone-labs/Anima](https://huggingface.co/circlestone-labs/Anima) · [circlestone-labs/Anima-Official-LoRAs](https://huggingface.co/circlestone-labs/Anima-Official-LoRAs) · [Comfy-Org/Anima-LLLite](https://huggingface.co/Comfy-Org/Anima-LLLite) · Depth-Anything 3 (depth control)
- **Moss** — [Comfy-Org/MOSS-Image](https://huggingface.co/Comfy-Org/MOSS-Image) · [Comfy-Org/MoGe](https://huggingface.co/Comfy-Org/MoGe) (I2I Depth)
- **SeedVR2** — [numz/SeedVR2_comfyUI](https://huggingface.co/numz/SeedVR2_comfyUI) (models)

### 영상 · 음악 · 기타 / Video, music and others

- **영상 업스케일 모델 / Video upscalers** — [JunhaoZhuang/FlashVSR](https://huggingface.co/JunhaoZhuang/FlashVSR) · [PedroMarinhoDev/ReCaVSR-ComfyUI](https://huggingface.co/PedroMarinhoDev/ReCaVSR-ComfyUI) · [kopper/ReCaVSR](https://huggingface.co/kopper/ReCaVSR) · [Denoche/ComfyUI-TaoMate-RefVSR](https://huggingface.co/Denoche/ComfyUI-TaoMate-RefVSR)
- **H3 Latent Upscale Tiled (TJ)** — [designloves2/H3-Latent-Upscale-Tiled-TJ-](https://github.com/designloves2/H3-Latent-Upscale-Tiled-TJ-), a modified copy of ComfyUI-Kimchy-Minimax-H3-Suite (Kimchy, Apache-2.0); see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
- **MusicMaker** — MiniMax Music 3 (MiniMax) · [ACE-Step](https://github.com/ace-step/ACE-Step-1.5) · [YuE](https://github.com/multimodal-art-projection/YuE) (multimodal-art-projection)
- **Vertex Image** — Vertex AI Studio ([designloves2/Vertex-AI-Studio](https://github.com/designloves2/Vertex-AI-Studio)) and the local Vertex OpenAI Proxy; Google Vertex AI (Nano Banana)
- **RunningHub** — [RunningHub](https://www.runninghub.ai) cloud backend (optional)
- **LLM** — [llama.cpp](https://github.com/ggml-org/llama.cpp) · [OpenRouter](https://openrouter.ai) · Ollama · LM Studio (optional backends)
- **번들 라이브러리 / Bundled library** — [three.js](https://threejs.org) r170 (MIT, `web/vendor/three/`; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md))
- **ffmpeg** — 영상·오디오 처리(ITDA · 후처리) / video and audio processing (ITDA, post-processing)

### 함께 쓰는 핵심 노드 · 모델 / Core nodes and models we build on

이 패키지는 아래 개발자들의 노드와 모델 위에서 동작합니다. 모든 분께 진심으로 감사드립니다. 🙏
This package runs on the nodes and models of the people below. Thank you all. 🙏

**공통 · 이미지 / Shared and image nodes**
- [ltdrdata/ComfyUI-Impact-Pack](https://github.com/ltdrdata/ComfyUI-Impact-Pack) · [ComfyUI-Impact-Subpack](https://github.com/ltdrdata/ComfyUI-Impact-Subpack) — FaceDetailer, 얼굴 감지 / face detection
- [kijai/ComfyUI-KJNodes](https://github.com/kijai/ComfyUI-KJNodes) — 라이브 프리뷰(Model Preview Override) · SageAttention · ImagePad · KV cache / live preview, SageAttention, ImagePad, KV cache
- [numz/ComfyUI-SeedVR2_VideoUpscaler](https://github.com/numz/ComfyUI-SeedVR2_VideoUpscaler) — SeedVR2 업스케일 / upscaling
- [ylchen333/ComfyUI-VOSR2](https://github.com/ylchen333/ComfyUI-VOSR2) — VOSR2 1스텝 초해상 / one-step super-resolution
- [cubiq/ComfyUI_FaceAnalysis](https://github.com/cubiq/ComfyUI_FaceAnalysis) — Faceswap 얼굴 분석 / face analysis
- [1038lab/ComfyUI-RMBG](https://github.com/1038lab/ComfyUI-RMBG) — 배경 제거 / background removal
- [Fannovel16/comfyui_controlnet_aux](https://github.com/Fannovel16/comfyui_controlnet_aux) — ControlNet 전처리기 / preprocessors
- [city96/ComfyUI-GGUF](https://github.com/city96/ComfyUI-GGUF) — GGUF 모델 로딩 / GGUF model loading
- [lbouaraba/comfyui-krea2edit](https://github.com/lbouaraba/comfyui-krea2edit) — Krea2 in-context 편집 / in-context edit
- [BenDLH/comfyui-krea2-efficient-edit](https://github.com/BenDLH/comfyui-krea2-efficient-edit) — Krea2 EDIT 탭의 부분 편집 노드 / region edit node (Apache-2.0). 감사합니다, **BenDLH**. 이 노드의 바탕인 comfyui-krea2edit 와 Identity Edit LoRA를 만든 **Conrad Locke** 님께도 감사드립니다. / Thanks to **BenDLH**, and to **Conrad Locke** for comfyui-krea2edit and the Identity Edit LoRA it builds on.
- [Nynxz/ComfyUI-NK2E](https://github.com/Nynxz/ComfyUI-NK2E) — Krea2 NK2E (canny)

**MiniMax H3 · LTX 후처리 / MiniMax H3 and post-processing**
- [Carasibana/ComfyUI-H3-FaceRefine](https://github.com/Carasibana/ComfyUI-H3-FaceRefine) — H3 Face Refine
- [AnniCodex/ComfyUI-H3-FaceRefine-Plus](https://github.com/AnniCodex/ComfyUI-H3-FaceRefine-Plus) — Face Refine 붙이기 단계(색 · 떨림 · 선명도) / stitch-back stage (MIT). 감사합니다, **AnniCodex**.
- [gribbliest/qwen-image-2.1-qma-camera-angles](https://huggingface.co/gribbliest/qwen-image-2.1-qma-camera-angles) — Qwen 2.1 ANGLE 카메라 로라 / camera-angle LoRA (Apache-2.0). 감사합니다, **gribbliest**.
- [LBH-123-AI/Comfyui_Minimax_h3_latent_Upscaler](https://github.com/LBH-123-AI/Comfyui_Minimax_h3_latent_Upscaler) — H3 latent 3D 업스케일 / 3D latent upscaler
- [Zironic/H3-Optimizations](https://github.com/Zironic/H3-Optimizations) — VRAM 최적화 · Sparse Attention
- [GACLove/ComfyUI-VFI](https://github.com/GACLove/ComfyUI-VFI) — RIFE 프레임 보간 / frame interpolation

**LTX 2.5**
- [CGlide/LTX-2.5-Director](https://github.com/CGlide/LTX-2.5-Director) · [WhatDreamsCost/WhatDreamsCost-ComfyUI](https://github.com/WhatDreamsCost/WhatDreamsCost-ComfyUI) — LTX Director 타임라인 (GPL-3.0) / Director timeline (see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md))
- [Lightricks](https://github.com/Lightricks) — LTX 모델 / LTX models

**MusicMaker**
- [jeankassio/JK-AceStep-Nodes](https://github.com/jeankassio/JK-AceStep-Nodes) — JKASS 품질 샘플러 / quality sampler
- [gabe-init/ComfyUI-Openrouter_node](https://github.com/gabe-init/ComfyUI-Openrouter_node) — OpenRouter LLM 키 저장소 / key store

**모델 / Models**: Krea 2 (Comfy-Org / Krea), Z-Image, Flux.2 Klein (Black Forest Labs), Qwen Image · Qwen Image Edit (Alibaba Qwen), Anima, SDXL (Stability AI), MiniMax H3 · MiniMax Music (MiniMax), ACE-Step 1.5, YuE, LTX 2.5 (Lightricks), llama.cpp

---

## 라이선스
## License

*GPL-3.0 · [TJ NODE STUDIO ONE](https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE)* — the package includes code derived from [LTX-2.5-Director](https://github.com/CGlide/LTX-2.5-Director) (CGlide) and WhatDreamsCost's LTX Director, both GPL-3.0. Earlier MIT terms: [LICENSE-MIT](LICENSE-MIT). Details: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
