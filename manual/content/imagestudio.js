MANUAL.add({
 "id": "imagestudio",
 "title": {
  "ko": "Image Studio ONE",
  "en": "Image Studio ONE"
 },
 "lead": {
  "ko": "이미지 모델 9개와 업스케일, 에셋을 한 노드에서 씁니다.",
  "en": "Nine image models, upscaling and assets in one node."
 },
 "sections": [
  {
   "h": {
    "ko": "화면 구성",
    "en": "The screen"
   },
   "body": {
    "ko": "• **맨 위 탭 줄** — Asset, 이미지 생성(Krea 2 · Moss · Z-Image · Anima · SDXL), 이미지 편집(Qwen 2.1 · Ideogram 4.6 · Qwen 2511 · Flux 2 Klein), UPSCALE. 오른쪽에 갤러리, 메모리 비우기(🗑), 설정이 있습니다.\n• 모델마다 모드 · 설정 · LoRA · 프롬프트를 따로 기억합니다. 탭을 바꿔도 하던 작업은 그대로입니다.\n• 노드 출력(`image` · `prompt` · `settings`)은 마지막으로 생성한 모델의 것입니다.\n• 미리보기 아래 핸들을 끌면 미리보기 높이가 바뀌고, **⛶**는 노드를 브라우저 창 전체로 엽니다.",
    "en": "• **Tabs on top** — Asset, Image Generation (Krea 2 · Moss · Z-Image · Anima · SDXL), Image Editing (Qwen 2.1 · Ideogram 4.6 · Qwen 2511 · Flux 2 Klein), UPSCALE. The gallery, Free memory (🗑) and Settings are on the right.\n• Every model keeps its own mode, settings, LoRAs and prompt; switching tabs does not disturb your work.\n• The node outputs (`image` · `prompt` · `settings`) come from the model that generated last.\n• Drag the handle under the preview to change its height; **⛶** opens the node over the whole browser window."
   },
   "img": {
    "src": "../docs/image-studio-one.png",
    "cap": {
     "ko": "Image Studio ONE (이전 버전 화면이라 Ideogram · UPSCALE 탭은 보이지 않습니다)",
     "en": "Image Studio ONE (taken before the Ideogram and UPSCALE tabs were added)"
    }
   }
  },
  {
   "h": {
    "ko": "⚙ Settings",
    "en": "⚙ Settings"
   },
   "body": {
    "ko": "탭 줄은 `[모델 9개] LLM · Translation · Common · OUTPUT · NODE SKIN`입니다.\n• **모델 탭** — 그 모델의 파일과 Turbo LoRA.\n• **LLM · Translation** — 모든 모델이 같이 쓰는 설정입니다(Model Format만 모델별).\n• **Common** — 언어, 모델 오버라이드, RunningHub 같은 공통 설정.\n• **OUTPUT** — 모든 모델의 저장 폴더.\n• **NODE SKIN** — 이 노드의 색.\n**Save Current Setting**으로 저장합니다. 저장하지 않은 변경이 있으면 닫거나 다른 탭으로 갈 때 물어봅니다.",
    "en": "The tab strip is `[9 models] LLM · Translation · Common · OUTPUT · NODE SKIN`.\n• **Model tabs** — the files and Turbo LoRA of that model.\n• **LLM · Translation** — shared by all models (only Model Format is per model).\n• **Common** — language, model override, RunningHub.\n• **OUTPUT** — the save folder of every model.\n• **NODE SKIN** — the colors of this node.\nSave with **Save Current Setting**. With unsaved changes it asks before closing or switching tabs."
   }
  },
  {
   "h": {
    "ko": "갤러리와 ➡ Send to",
    "en": "Gallery and ➡ Send to"
   },
   "body": {
    "ko": "• 갤러리의 **All** 탭은 모든 모델과 UPSCALE의 그림을 시간순으로 모읍니다. 그림을 누르면 그 모델 탭에서 열려 Reuse와 Send to를 쓸 수 있습니다.\n• **➡ Send to** — 미리보기 아래에서 모델과 기능을 고르고 Send를 누르면, 화면의 그림이 그 모델의 입력으로 들어갑니다. 갤러리에서 크게 연 그림에서도 됩니다.",
    "en": "• The **All** tab lists the pictures of every model and UPSCALE by time. Clicking one opens it on its model tab, where Reuse and Send to work.\n• **➡ Send to** — pick a model and a function under the preview and press Send; the picture on screen becomes that model's input. It also works from an enlarged gallery picture."
   }
  },
  {
   "h": {
    "ko": "UPSCALE 탭",
    "en": "The UPSCALE tab"
   },
   "body": {
    "ko": "• **Kandinsky** — x2 / x4. 모델은 `install_requirements`가 받습니다.\n• **VOSR** — 1스텝 초해상. `ComfyUI-VOSR2`가 필요합니다.\n• **SeedVR2** — `models/SEEDVR2/`의 DiT와 VAE를 고릅니다.\n방식마다 결과를 따로 보관하고 확대 위치와 비교 바를 같이 써서, 같은 자리를 놓고 비교할 수 있습니다. 결과는 `output/one_upscale`에 저장됩니다. SDXL의 ESRGAN · Refiner 업스케일은 SDXL 탭 안에 있습니다.",
    "en": "• **Kandinsky** — x2 / x4. `install_requirements` downloads the models.\n• **VOSR** — one-step super-resolution. Needs `ComfyUI-VOSR2`.\n• **SeedVR2** — pick the DiT and VAE from `models/SEEDVR2/`.\nEach method keeps its own result and they share the zoom position and compare bar, so you can compare the same spot. Results go to `output/one_upscale`. SDXL's ESRGAN and Refiner upscale stays in the SDXL tab."
   }
  }
 ]
});
