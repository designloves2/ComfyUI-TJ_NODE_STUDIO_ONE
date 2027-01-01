MANUAL.add({
 "id": "common",
 "title": {
  "ko": "공통 기능",
  "en": "Common features"
 },
 "lead": {
  "ko": "여러 노드가 같이 쓰는 기능입니다.",
  "en": "Features shared by several nodes."
 },
 "sections": [
  {
   "h": {
    "ko": "설정 창 (⚙)",
    "en": "Settings window (⚙)"
   },
   "body": {
    "ko": "노드 오른쪽 위의 ⚙를 누르면 그 노드의 설정 창이 열립니다. 노드마다 탭 구성은 조금 다르지만 공통으로 **Model**(또는 노드 전용 모델 탭), **LLM**, **Translation**, **Node Skin** 탭이 있습니다. 위쪽 **Save All**(Image Studio ONE에서는 **Save Current Setting**)로 저장하고 ✕로 닫습니다(Esc도 됩니다).\n• **모델 칸** — 각 칸 위의 검색창으로 파일을 찾고, **↻ Refresh Models**로 ComfyUI를 다시 켜지 않고 모델 폴더를 다시 읽습니다.\n• **언어** — 한국어 / English. 바꾸면 페이지를 새로고침합니다.\n• **Negative Prompt** — 모든 모드에 적용됩니다. **Prompt Suffix** — 프롬프트 뒤에 자동으로 붙습니다.\n• **Save Folder** — `ComfyUI/output/` 안의 저장 폴더 이름.\n• **모델 오버라이드 슬롯** — 켜면 Primitive(String) 노드로 모델 파일명을 연결해 설정 칸보다 우선 적용합니다(.gguf는 자동으로 GGUF 로더 사용).\n• **SeedVR2 업스케일 모델** — Image Studio ONE의 UPSCALE 탭이 씁니다(`models/SEEDVR2/`의 DiT + VAE 모델).",
    "en": "Press ⚙ at the top right of a node to open its settings window. The tabs differ a little per node, but all have **Model** (or a node-specific model tab), **LLM**, **Translation** and **Node Skin**. Use **Save All** at the top (**Save Current Setting** in Image Studio ONE) to save and ✕ to close (Esc works too).\n• **Model fields** — a search box above each field finds files; **↻ Refresh Models** rescans the model folders without restarting ComfyUI.\n• **Language** — 한국어 / English. Changing it reloads the page.\n• **Negative Prompt** — applies to every mode. **Prompt Suffix** — appended to the prompt automatically.\n• **Save Folder** — the folder name inside `ComfyUI/output/`.\n• **Model override slots** — when on, a Primitive(String) node can supply the model file name, which wins over the settings field (.gguf files use the GGUF loader automatically).\n• **SeedVR2 upscale model** — used by the UPSCALE tab of Image Studio ONE (a DiT + VAE model pair in `models/SEEDVR2/`)."
   }
  },
  {
   "h": {
    "ko": "켜기/끄기 아이콘 (Grain · Camera · Turbo · CodecOPSD)",
    "en": "Switch icons (Grain · Camera · Turbo · CodecOPSD)"
   },
   "body": {
    "ko": "SEED 위에 한 줄로 있고, 보라색이면 켜진 상태입니다. 그 화면에서 쓸 수 없는 것은 흐리게 보입니다. 켜면 옵션이 아이콘 위로 펼쳐집니다.\n• **Grain** — 결과 이미지에 필름 그레인을 입힙니다(로컬 전용, ComfyUI-TJ_NODE v2.40.0 이상). 영상은 Postprocess의 Add Grain을 쓰세요.\n• **Camera** — 카메라 앵글·높이·피사체를 정하면 카메라 문장이 프롬프트에 붙습니다(Camera Prompt).\n• **Turbo** — ⚙ Settings → Model에서 정한 Turbo LoRA를 켭니다. 스텝은 정해 둔 값(기본 8), CFG는 1이 되고 끄면 원래 값으로 돌아갑니다.\n• **CodecOPSD** — MiniMax H3 영상 화면에만 있고 Reference to Video에서 씁니다.",
    "en": "One row above SEED; purple means on, and one that cannot be used on the current screen is greyed out. Options open above the icons.\n• **Grain** — film grain on the result (local only, ComfyUI-TJ_NODE v2.40.0+). For videos use Add Grain in Postprocess.\n• **Camera** — set angle, height and subject; the camera sentence is added to the prompt (Camera Prompt).\n• **Turbo** — turns on the Turbo LoRA chosen in ⚙ Settings → Model. Steps take the value set there (default 8) and CFG becomes 1; off restores your own values.\n• **CodecOPSD** — only on MiniMax H3 video screens, used in Reference to Video."
   }
  },
  {
   "h": {
    "ko": "Next Gen 대기열 · Stop",
    "en": "Next Gen queue and Stop"
   },
   "body": {
    "ko": "• **⏭ Next Gen** — 생성 중에 설정을 바꿔 다음 작업으로 쌓습니다. Image Studio ONE은 모든 모델이 대기열 하나를 같이 쓰고, MiniMax H3와 LTX 2.5는 각자의 대기열이 있습니다. 대기열은 디스크에 저장되어 새로고침이나 재시작 뒤 이어집니다.\n• **Stop** — 내가 시작한 작업만 멈춥니다(다른 앱이나 탭의 작업은 그대로). 강화·번역 중에도 듣습니다. 대기열은 일시정지되며 **▶ 이어서 진행**으로 계속하고 **Clear all**로 비웁니다.",
    "en": "• **⏭ Next Gen** — change the settings while a job runs and queue the next one. Image Studio ONE has one queue for all models; MiniMax H3 and LTX 2.5 have their own. Queues are kept on disk and carry on after a reload or restart.\n• **Stop** — ends only the job you started (jobs of other apps or tabs keep running), also during Prompt Enhance and translation. The queue is paused: **▶ 이어서 진행** continues it, **Clear all** empties it."
   }
  },
  {
   "h": {
    "ko": "메모리 비우기 (🗑)",
    "en": "Free memory (🗑)"
   },
   "body": {
    "ko": "모든 모델을 VRAM과 RAM에서 내리고 ComfyUI 캐시를 비운 뒤, 전후 사용량을 화면 아래에 보여 줍니다. 생성이나 로컬 LLM이 도는 중이면 끝난 뒤 비웁니다. 다음 생성은 모델을 다시 읽느라 조금 늦게 시작합니다. Vertex Image에는 없습니다.",
    "en": "Unloads every model from VRAM and RAM, clears ComfyUI's cache and shows the memory in use before and after at the bottom of the screen. During a job or a local LLM call it runs when that ends. The next generation starts a little later because models are read again. Vertex Image does not have it."
   }
  },
  {
   "h": {
    "ko": "RunningHub로 생성하기",
    "en": "Generating on RunningHub"
   },
   "body": {
    "ko": "Generate 위의 **로컬 ⇄ RunningHub** 스위치로 생성만 클라우드에서 돌립니다(실행마다 포인트 차감). API Key와 Workflow ID는 MiniMax H3의 ⚙ Settings → Output에서 한 번만 넣으면 모든 노드가 같이 씁니다. RunningHub 모드에서는 모델 칸의 **🔎 RunningHub** 버튼으로 모델을 고릅니다. LTX 2.5 · ITDA · Vertex Image는 대상이 아닙니다. [설정 방법](https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE/blob/main/workflows/runninghub/README.md)",
    "en": "The **Local ⇄ RunningHub** switch above Generate moves only the generation to the cloud (points are charged per run). Enter the API key and Workflow ID once in MiniMax H3 ⚙ Settings → Output; every node shares them. In RunningHub mode pick models with the **🔎 RunningHub** button next to a model box. LTX 2.5, ITDA and Vertex Image are not covered. [Setup guide](https://github.com/designloves2/ComfyUI-TJ_NODE_STUDIO_ONE/blob/main/workflows/runninghub/README.md)"
   }
  },
  {
   "h": {
    "ko": "LoRA",
    "en": "LoRA"
   },
   "body": {
    "ko": "• 이미지 노드는 LoRA를 최대 3개까지 체인으로 쓸 수 있습니다(Faceswap 모드는 1개, SDXL은 5개).\n• LoRA의 `.safetensors` 헤더에서 트리거 워드를 자동으로 읽어 보여 줍니다. LoRA를 바꾸면 이전 트리거 워드는 지워지고 새 LoRA의 것이 불러와집니다.\n• ON/OFF 토글로 LoRA마다 켜고 끕니다.\n• Strength는 0~2까지 조절하며, 0도 정상 값으로 저장됩니다.",
    "en": "• The image nodes chain up to three LoRAs (one in Faceswap mode, five in SDXL).\n• Trigger words are read automatically from the LoRA's `.safetensors` header and shown. When you change the LoRA the old trigger words are cleared and the new LoRA's are loaded.\n• An ON/OFF toggle enables each LoRA individually.\n• Strength runs from 0 to 2, and 0 is stored as a real value."
   }
  },
  {
   "h": {
    "ko": "프롬프트와 번역",
    "en": "Prompts and translation"
   },
   "body": {
    "ko": "• 프롬프트 칸의 **EN / 한** 버튼으로 영어(모델에 가는 원문)와 한국어 보기를 오갑니다. 한국어만 고친 칸은 **Generate 직전에 자동으로 영어로 번역**됩니다.\n• 번역에 쓸 모델은 ⚙ Settings의 **Translation** 탭에서 한 번만 정하며 모든 노드가 같이 씁니다.\n• 노드별로 \"한글 번역 사용\"을 끄면 *자동* 번역만 꺼지고 EN/한 버튼은 남습니다.\n• OpenRouter 모델이 비어 있으면 임의의 모델을 쓰지 않고 \"모델을 선택하세요\" 안내를 띄우며 요청을 보내지 않습니다.\n• **Refine**, **Auto Enhance**, **Prompt Edit**, **Prompt Preset**은 프롬프트 줄의 버튼입니다. LLM은 ⚙ Settings의 LLM 탭에서 고릅니다.\n• **🕘 History**는 내가 입력한 원본 프롬프트를 기억합니다(LLM 결과 제외). 위쪽 탭으로 다른 모델이나 전체 기록도 불러옵니다.\n• **Thinking** 스위치(LLM · Translation 탭, 기본 꺼짐)는 모델이 답하기 전에 생각하게 할지 정하며, 모든 노드의 모든 LLM 호출에 적용됩니다. 켜면 느려집니다. OpenRouter와 Connect Custom은 선택한 모델이 지원하는 단계(예: low / high / xhigh)도 고를 수 있습니다.\n• 로컬 LLM이 도는 동안 Generate는 거절되고, 생성 중에는 로컬 LLM이 거절됩니다(번역은 기다렸다 실행). OpenRouter는 제한이 없습니다.\n• **ComfyUI Native** 목록에는 safetensors 모델만, **Local GGUF** 목록에는 GGUF만 나옵니다. 설정 창을 연 채로 넣거나 지운 파일도 바로 반영됩니다.\n• **Basalt** 항목(LLM 탭, 기본 꺼짐)은 이 PC에서 로컬 LLM 서버 Basalt가 실행 중일 때만 보입니다. 켜면 생성이나 로컬 LLM 직전에 Basalt가 VRAM에서 내려가고, 마지막 작업 1분 뒤 다시 올라옵니다. 내려가 있는 동안 다른 프로그램이 Basalt에 요청하면 모델이 바로 올라와 VRAM을 함께 씁니다. 강화나 번역을 Basalt로 하려면 백엔드를 **Connect Custom**, 주소를 `http://127.0.0.1:8080/v1`로 정합니다.\n• Basalt의 지금 상태(내려가 있음, 몇 초 뒤 다시 올림, 올라옴)는 화면 아래 가운데의 💤 줄에 나옵니다. ComfyUI-TJ_NODE v2.43.0 이상이 필요합니다. 그 팩의 \"Local LLM idle mode\"(ComfyUI 설정 > TJ_NODE)는 모든 워크플로에서 로컬 LLM을 내리며, Basalt 항목과 같이 켜도 됩니다.",
    "en": "• The **EN / 한** button of a prompt box switches between the English text (what goes to the model) and the Korean view. A box where you edited only the Korean is **translated to English automatically right before Generate**.\n• The translation model is chosen once in the **Translation** tab of ⚙ Settings and shared by every node.\n• Turning off \"Korean translation\" for a node switches off only the *automatic* translation; the EN / 한 button stays.\n• If the OpenRouter model is empty, no model is picked for you: a \"choose a model\" notice appears and no request is sent.\n• **Refine**, **Auto Enhance**, **Prompt Edit** and **Prompt Preset** are buttons in the prompt row. The LLM is chosen in the LLM tab of ⚙ Settings.\n• **🕘 History** remembers the prompts you typed (not LLM output); its tabs also show the other models or all of them.\n• The **Thinking** switch (LLM and Translation tabs, off by default) decides whether a model reasons before it answers. It covers every LLM call of every node; on is slower. With OpenRouter and Connect Custom you can also pick a level the chosen model offers (for example low / high / xhigh).\n• While a local LLM runs, Generate is refused, and a local LLM is refused during a generation (translation waits its turn). OpenRouter is not limited.\n• The **ComfyUI Native** list shows safetensors models only, **Local GGUF** shows GGUF files only. Files added or removed while the settings are open show up at once.\n• The **Basalt** row (LLM tab, off by default) is shown only while the local LLM server Basalt runs on this PC. Switched on, Basalt leaves the VRAM right before a generation or a local LLM call and loads again one minute after the last job. A request from another program meanwhile loads the model at once, which then shares the VRAM. To use Basalt for enhance or translation, choose **Connect Custom** with `http://127.0.0.1:8080/v1`.\n• The 💤 line at the bottom center tells what Basalt is doing (unloaded, loading again in N seconds, loaded). It needs ComfyUI-TJ_NODE v2.43.0 or newer. \"Local LLM idle mode\" of that pack (ComfyUI Settings > TJ_NODE) unloads local LLMs for every workflow and can be on together with the Basalt row."
   }
  },
  {
   "h": {
    "ko": "갤러리 (🖼)",
    "en": "Gallery (🖼)"
   },
   "body": {
    "ko": "• 저장된 결과를 타일로 보여 줍니다(무한 스크롤, 정사각형 격자).\n• 카드마다 ★ 즐겨찾기, 삭제, 폴더 열기, **Send to**(이미지를 다른 모드로 보내기)를 쓸 수 있습니다.\n• 왼쪽 폴더 트리로 서브 폴더를 만들고(＋ Folder) 이름 변경·삭제·새로고침을 하며, Select → 📂 Move to… 또는 타일 드래그로 사진을 옮깁니다.\n• 갤러리는 브라우저 창 전체를 채웁니다. 노드 위에서 P 키로 열고 Esc로 닫습니다.\n• 🔍 슬라이더로 썸네일 크기를 조절합니다(모든 갤러리 공통, 저장됨).\n• 영상 노드(H3, LTX)의 갤러리에는 합치기(🔗 Stitch), 업스케일, 보간, 디블러 같은 후처리와 전체 화면 플레이어가 더 있습니다.\n• **Load All**은 남은 항목을 한 번에 모두 불러옵니다. **🧹 Tools**는 남은 메타·썸네일 정리와 폴더 병합, 휴지통입니다. **🔒 Privacy**를 켜면 가려 둔 항목이 목록에서 사라집니다.\n• 이미지 갤러리의 **✨ Grain**은 고른 그림에 필름 그레인을 입혀 새 파일로 저장합니다(원본 유지).",
    "en": "• Shows saved results as tiles (infinite scroll, square grid).\n• Each card has ★ favourite, delete, open folder and **Send to** (hand the image to another mode).\n• A left folder tree creates sub-folders (＋ Folder), renames, deletes and refreshes; move pictures with Select → 📂 Move to… or by dragging tiles.\n• The gallery fills the whole browser window: press P over a node to open it, Esc to close.\n• The 🔍 slider sets the thumbnail size (shared by all galleries, remembered).\n• The galleries of the video nodes (H3, LTX) add post-processing such as 🔗 Stitch, upscale, interpolate and deblur, plus a full-screen player.\n• **Load All** loads everything that is left at once. **🧹 Tools** cleans leftover metadata and thumbnails, merges folders and holds the Trash. With **🔒 Privacy** on, hidden items leave the list.\n• **✨ Grain** in image galleries adds film grain to the pictures you pick and saves new files (originals kept)."
   }
  },
  {
   "h": {
    "ko": "비교 슬라이더 (⇌)",
    "en": "Compare slider (⇌)"
   },
   "body": {
    "ko": "켜면 생성 전 원본과 생성 결과를 슬라이더를 끌어 나란히 비교합니다. SDXL에서는 Inpaint / Outpaint에서 쓰입니다(Outpaint는 패딩된 원본, Inpaint는 마스크가 적용된 결과와 비교).",
    "en": "When on, drag the slider to compare the source and the generated result side by side. In SDXL it is used in Inpaint / Outpaint (padded original for Outpaint, the masked result for Inpaint)."
   }
  },
  {
   "h": {
    "ko": "단축키",
    "en": "Keyboard shortcuts"
   },
   "body": {
    "ko": "| 키 | 동작 |\n|---|---|\n| `P` | 마우스를 올린 노드의 갤러리 열기 |\n| `Esc` | 열린 팝업 / 갤러리 / 오버레이 닫기 |\n\n영상 갤러리의 전체 화면 플레이어에서는 스페이스 = 재생, ← → = 이동, `[` `]` = 이전/다음, Esc = 닫기입니다.",
    "en": "| Key | Action |\n|---|---|\n| `P` | open the gallery of the node under the mouse |\n| `Esc` | close open popups, galleries or overlays |\n\nIn the video gallery's full-screen player: Space = play, ← → = seek, `[` `]` = previous / next, Esc = close."
   }
  },
  {
   "h": {
    "ko": "Node Skin — 노드 색 바꾸기",
    "en": "Node Skin — change a node's colors"
   },
   "body": {
    "ko": "각 노드의 ⚙ 설정 창에 있는 **Node Skin** 탭(ITDA는 ☰ Menu → App Settings의 🎨 버튼, 노드를 우클릭한 메뉴의 \"🎨 ONE STUDIO Node Skin…\"도 같은 창을 엽니다)에서 노드의 색을 바꿉니다. 색은 **노드 종류별로** 저장되어, 한 노드를 바꿔도 다른 노드는 그대로입니다.\n• **세 가지 기본 색** — Title Color(제목 줄), Node Color(노드 바탕), HighLight Color(보라색 포인트). 색 상자를 누르면 스펙트럼 팝업이 열리고 HEX / RGB 입력, 스포이트, 이전/현재 비교, 저장해 둔 색을 쓸 수 있습니다.\n• **세부 조정** — 실제 노드의 프레임·제목 글자·제목 점, 글자색 7종, 패널·입력칸·올림 면·테두리, 성공/경고/오류 색을 하나씩 정합니다. 정하지 않은 부분은 기본 세 색을 따라가고, ↺ 버튼으로 되돌립니다.\n• **스킨** — 색 묶음에 이름을 붙여 저장하면 **모든 노드가 같은 목록을 공유**합니다. 한 노드에서 만든 스킨을 다른 노드에서 Use로 불러오거나 All nodes로 전부에 적용할 수 있습니다.\n• **Apply**를 누르면 새로고침 없이 그 종류의 모든 노드에 바로 적용됩니다. 색은 브라우저와 서버(`config_theme.json`)에 저장되어 다른 브라우저에서도 같은 모습입니다.\n• 기본 색일 때는 아무것도 바꾸지 않습니다. 마스크 편집기처럼 따로 그려지는 일부 화면은 스킨 대상이 아닙니다.",
    "en": "Change a node's colors in the **Node Skin** tab of its ⚙ settings window (for ITDA: the 🎨 button in ☰ Menu → App Settings; the node's right-click menu entry \"🎨 ONE STUDIO Node Skin…\" opens the same window). Colors are stored **per node kind**, so changing one node leaves the others alone.\n• **Three main colors** — Title Color (title bar), Node Color (node background), HighLight Color (the purple accent). A color box opens a spectrum popup with HEX / RGB entry, an eyedropper, a before / now comparison and your saved colors.\n• **Fine tuning** — set the real node's frame, title text and title dot, seven text colors, panels, text fields, raised surfaces, borders and the success / warning / error colors one by one. A part you leave alone follows the three main colors; the ↺ button gives it back.\n• **Skins** — save a set of colors under a name and **every node shares the same list**. A skin made on one node can be loaded on another with Use, or put on all nodes at once with All nodes.\n• **Apply** puts the colors on every node of that kind at once, with no reload. Colors are kept in the browser and on the server (`config_theme.json`), so another browser shows the same look.\n• With the default colors nothing is changed. A few screens that draw themselves, such as the mask editor, are not skinned."
   }
  },
  {
   "h": {
    "ko": "보안 — 다른 주소에서 쓰기",
    "en": "Security — using it from another address"
   },
   "body": {
    "ko": "• 다른 웹사이트는 이 노드 팩의 기능을 부를 수 없습니다. ComfyUI 화면, 같은 공유기의 다른 PC와 휴대폰, RunPod나 https 터널, 웹 앱은 그대로 쓸 수 있습니다.\n• 다른 주소의 웹페이지에서 \"Requests from … are not allowed\" 오류가 나면 ComfyUI의 user 폴더에 있는 `tj_reflib.json`에 그 주소를 적습니다: `{\"allowed_origins\": [\"https://studio.example.com\"]}`. 파일이 없으면 새로 만듭니다. 재시작은 필요 없습니다.\n• **Connect Custom**의 API Key는 입력한 서버에만 보냅니다. 서버 주소를 바꾸면 키를 넣고 **Connect & test**를 다시 누르세요.",
    "en": "• Other web sites cannot call the features of this node pack. The ComfyUI page, another PC or a phone on your network, RunPod or an https tunnel, and the web apps work as usual.\n• If a page at another address shows \"Requests from … are not allowed\", add that address to `tj_reflib.json` in ComfyUI's user folder: `{\"allowed_origins\": [\"https://studio.example.com\"]}`. Create the file if it is not there. No restart is needed.\n• The API key of **Connect Custom** goes only to the server it was entered for. After changing the server address, enter the key and press **Connect & test** again."
   }
  }
 ]
});
