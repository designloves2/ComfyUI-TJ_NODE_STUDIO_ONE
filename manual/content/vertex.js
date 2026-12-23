MANUAL.add({
 "id": "vertex",
 "title": {
  "ko": "Vertex Image",
  "en": "Vertex Image"
 },
 "lead": {
  "ko": "Google Vertex AI(Nano Banana)로 채팅하듯 이미지를 만들고 고칩니다.",
  "en": "Create and edit images by chatting with Google Vertex AI (Nano Banana)."
 },
 "sections": [
  {
   "h": {
    "ko": "⚠ 시작하기 전에",
    "en": "⚠ Before you start"
   },
   "body": {
    "ko": "• **유료 서비스**입니다. 같은 요청은 저장된 결과를 다시 쓰고, **↻ New variation**을 눌렀을 때만 새로 호출합니다.\n• 로컬 **Vertex OpenAI Proxy**(기본 `127.0.0.1:3000`)가 켜져 있어야 합니다. 연결되지 않으면 Generate 위에 설치 링크가 나옵니다.",
    "en": "• It is a **paid service**. An identical request reuses the saved result; only **↻ New variation** makes a new call.\n• The local **Vertex OpenAI Proxy** (`127.0.0.1:3000` by default) must be running. Without it an install link appears above Generate."
   }
  },
  {
   "h": {
    "ko": "쓰는 법",
    "en": "How to use it"
   },
   "body": {
    "ko": "• 새 채팅을 만들고 프롬프트를 보낸 뒤, 고칠 점을 이어서 말하면 됩니다. 한국어는 자동으로 번역됩니다.\n• **참조 이미지** — 왼쪽 메뉴 슬롯에 최대 14장. 갤러리에서도 고를 수 있습니다.\n• **설정** — 모델, 비율, 해상도, 형식, Grounding, Celebrities Deny / Allow.\n• **↪ Continue from this** — 고른 결과에서 이어서 수정합니다.\n• LLM과 번역 목록에 **Vertex** 항목이 있으며 이 노드에서만 보입니다.",
    "en": "• Start a chat, send a prompt, then keep telling it what to change. Korean is translated automatically.\n• **Reference images** — up to 14 in the left-menu slots, also from the gallery.\n• **Settings** — model, aspect, resolution, format, Grounding, Celebrities Deny / Allow.\n• **↪ Continue from this** — keep editing from a chosen result.\n• The LLM and translation lists have a **Vertex** entry that only this node shows."
   }
  }
 ]
});
