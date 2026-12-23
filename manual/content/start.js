MANUAL.add({
 "id": "start",
 "title": {
  "ko": "시작하기",
  "en": "Getting started"
 },
 "lead": {
  "ko": "ONE STUDIO는 노드 하나에서 모드를 바꿔 쓰는 ComfyUI 커스텀 노드 팩입니다.",
  "en": "ONE STUDIO is a ComfyUI custom node pack where one node switches between modes."
 },
 "sections": [
  {
   "h": {
    "ko": "포함된 노드",
    "en": "Included nodes"
   },
   "body": {
    "ko": "노드 목록에는 6개가 나옵니다. 노드를 추가하면 화면 전체가 하나의 앱처럼 열립니다.\n\n| 노드 | 하는 일 |\n|---|---|\n| **Image Studio ONE (TJ)** | 이미지 모델 9개를 위쪽 탭으로 바꿔 씁니다: Krea 2 · Moss · Z-Image · Anima · SDXL(생성), Qwen 2.1 · Ideogram 4.6 · Qwen 2511 · Flux 2 Klein(편집). UPSCALE · Asset 탭 포함 |\n| **MiniMax H3 ONE STUDIO (TJ)** 🧪 | 영상 + 소리, 후처리, Face Refine, 이미지, 캐릭터 시트 |\n| **LTX 2.5 ONE STUDIO (TJ)** 🧪 | 영상 + 소리, 클립별 세그먼트 타임라인 |\n| **MusicMaker ONE STUDIO (TJ)** 🧪 | 노래 · 연주곡 (Ace-Step 1.5 · MiniMax Music 3 · YuE2) |\n| **ITDA ONE STUDIO (TJ)** | 영상 · 오디오 이어 붙이기 타임라인 |\n| **Vertex Image ONE STUDIO (TJ)** | Google Vertex AI로 채팅하듯 이미지 생성 · 수정(유료) |\n\n예전의 모델별 이미지 노드는 목록에서 숨겨졌지만, 그 노드를 쓴 워크플로는 그대로 열립니다. 이 설명서의 이미지 모델 페이지 화면 사진은 단일 노드 때 찍은 것이라 위쪽 탭과 UPSCALE 버튼이 지금과 다를 수 있습니다.",
    "en": "The node list shows six nodes. Add one and it opens like a full app.\n\n| Node | What it does |\n|---|---|\n| **Image Studio ONE (TJ)** | nine image models behind tabs: Krea 2 · Moss · Z-Image · Anima · SDXL (generate), Qwen 2.1 · Ideogram 4.6 · Qwen 2511 · Flux 2 Klein (edit). Includes the UPSCALE and Asset tabs |\n| **MiniMax H3 ONE STUDIO (TJ)** 🧪 | video with sound, post-processing, Face Refine, images, character sheets |\n| **LTX 2.5 ONE STUDIO (TJ)** 🧪 | video with sound, a segment timeline per clip |\n| **MusicMaker ONE STUDIO (TJ)** 🧪 | songs and instrumentals (Ace-Step 1.5 · MiniMax Music 3 · YuE2) |\n| **ITDA ONE STUDIO (TJ)** | a timeline that joins video and audio |\n| **Vertex Image ONE STUDIO (TJ)** | chat-style image generation and editing with Google Vertex AI (paid) |\n\nThe old per-model image nodes are hidden from the list, but workflows that use them still open. The pictures on the image-model pages of this manual were taken on those single nodes, so the tabs on top and the UPSCALE button can look different now."
   }
  },
  {
   "h": {
    "ko": "설치",
    "en": "Installation"
   },
   "body": {
    "ko": "**ComfyUI Manager(권장)** — Manager → Install Custom Nodes에서 `ComfyUI-TJ_NODE_STUDIO_ONE`를 검색해 설치합니다.\n**수동 설치** — `ComfyUI/custom_nodes` 폴더에서 `git clone https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE.git`를 실행합니다.\nComfyUI를 재시작하면 Add Node 메뉴에서 모든 노드를 찾을 수 있습니다.",
    "en": "**ComfyUI Manager (recommended)** — in Manager → Install Custom Nodes, search for `ComfyUI-TJ_NODE_STUDIO_ONE` and install it.\n**Manual install** — run `git clone https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE.git` inside `ComfyUI/custom_nodes`.\nAfter restarting ComfyUI, all the nodes are in the Add Node menu."
   }
  },
  {
   "h": {
    "ko": "⚠ 설치 뒤 꼭 해야 할 일",
    "en": "⚠ Required step after install"
   },
   "body": {
    "ko": "**ComfyUI-Manager로 이 패키지를 설치하면 Python 패키지는 자동으로 설치되지만, 이 노드가 의존하는 다른 커스텀 노드 팩은 자동으로 설치되지 않습니다.** (Manager의 nightly/git 설치 경로에는 노드 팩을 자동 설치하는 기능이 없습니다.) 설치 직후 아래 스크립트를 **한 번** 실행한 뒤 ComfyUI를 재시작하세요. 실행하지 않으면 노드는 뜨지만 Face Redraw · Faceswap · ControlNet · RE-BG · Upscale · MiniMax H3 Reference 등 여러 모드가 로드에 실패합니다. 어떤 팩이 빠졌는지는 ComfyUI 시작 시 콘솔에 배너로 표시됩니다.\n\n**Windows:** 패키지 폴더의 `install_requirements.bat`을 더블클릭\n**Mac / Linux:** `bash install_requirements.sh`",
    "en": "\n\n**Windows:** double-click `install_requirements.bat` in the package folder\n**Mac / Linux:** `bash install_requirements.sh`"
   }
  },
  {
   "h": {
    "ko": "언어",
    "en": "Language"
   },
   "body": {
    "ko": "모든 노드의 ⚙ Settings에서 한국어 / English를 고를 수 있습니다. 바꾸면 페이지를 새로고침합니다.",
    "en": "Every node's ⚙ Settings lets you choose Korean or English. Changing it reloads the page."
   }
  },
  {
   "h": {
    "ko": "PromptDB 연동 (pipe)",
    "en": "PromptDB hookup (pipe)"
   },
   "body": {
    "ko": "모든 ONE STUDIO 노드에는 `pipe` 입력이 있어, [ComfyUI-TJ_NODE](https://github.com/designloves2/ComfyUI-TJ_NODE)의 **PromptDBLoader(TJ)**에서 고른 기록을 소켓 하나로 받아 **생성하는 순간에 적용**합니다. 적용되는 값은 프롬프트(pos/neg) · seed · steps · cfg · sampler · scheduler입니다. **모델은 pipe로 바뀌지 않고** 각 노드가 자기 설정의 모델을 씁니다. pipe에 있는 값만 덮어쓰고 나머지는 노드 값 그대로이며, 노드 화면은 바뀌지 않습니다. TJ_NODE가 없으면 그 소켓만 비활성이고 노드는 정상 동작합니다.\n\n이미지 노드에는 이 밖에 두 가지가 더 있습니다.\n• **`prompt_override`** — 연결하면 노드의 프롬프트를 **통째로 대체**하고, pipe의 프롬프트보다 우선합니다(PromptDBLoader, 일반 텍스트 노드, Reroute를 거친 연결 모두 읽습니다).\n• **출력 `prompt`와 `settings`** — 생성 뒤 실제로 쓰인 프롬프트(문자열)와 설정(JSON: model, seed, steps, cfg, sampler, scheduler, positive_prompt, negative_prompt)을 내보냅니다. `settings`를 `PromptDBSave(TJ)`의 `json_input`에 연결하면 DB에 저장됩니다.\n\n맨 위 **Prompt/pipe Override** 스위치를 끄면 연결된 `prompt_override`와 `pipe`를 둘 다 무시합니다.",
    "en": "Every ONE STUDIO node has a `pipe` input. It receives a record picked in **PromptDBLoader(TJ)** from [ComfyUI-TJ_NODE](https://github.com/designloves2/ComfyUI-TJ_NODE) through a single socket and **applies it at generation time**: prompt (pos/neg), seed, steps, cfg, sampler and scheduler. **The model is not taken from the pipe** — each node keeps its own configured model. Only the fields present in the pipe override the node's values, the rest stay as set, and the node's screen never changes. Without TJ_NODE only that socket is inactive; the node works normally.\n\nThe image nodes have two more:\n• **`prompt_override`** — when connected it **replaces the node's prompt outright** and wins over the pipe's prompt (it reads a PromptDBLoader, any text node, or either through a Reroute).\n• **Outputs `prompt` and `settings`** — after a run they give the prompt that was really used (string) and the settings (JSON: model, seed, steps, cfg, sampler, scheduler, positive_prompt, negative_prompt). Wire `settings` into `PromptDBSave(TJ)`'s `json_input` to store it in the DB.\n\nThe **Prompt/pipe Override** switch at the top ignores both the connected `prompt_override` and `pipe` when turned off."
   }
  }
 ]
});
