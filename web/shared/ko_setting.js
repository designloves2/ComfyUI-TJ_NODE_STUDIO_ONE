// "Use Korean translation" - one on / off choice per node type, kept in this browser. Off = no AUTOMATIC translation (before
// Generate, the Korean view after Write / Refine, the Korean side of the Refine result); the EN / 한 button still translates
// when it is pressed. The nodes mark their root element with data-tj-node="<key>" so shared code (the Prompt Edit panel)
// can find which node it is in.
// The image models share one choice; H3, LTX and the rest keep their own.
const IMAGE = ["krea2", "zimage", "klein", "qwen21", "qwen2511", "sdxl", "anima", "moss", "ideogram46"];
const KEY = (node) => `tj_use_ko_${IMAGE.includes(node) ? "image" : node}`;

export function getUseKo(node) {
  try {
    const v = localStorage.getItem(KEY(node));
    if (v !== null || !IMAGE.includes(node)) return v !== "0";
    return !IMAGE.some(n => localStorage.getItem(`tj_use_ko_${n}`) === "0");   // before it was shared: off stays off
  } catch { return true; }
}

export function setUseKo(node, on) {
  try { localStorage.setItem(KEY(node), on ? "1" : "0"); } catch { /* private window: the choice just isn't remembered */ }
  window.dispatchEvent(new Event("tj-use-ko"));
}

export const nodeKeyOf = (el) => el?.closest?.("[data-tj-node]")?.dataset.tjNode || "";

/** Is Korean on for the node that contains `el`? (true when `el` is not inside a marked node) */
export function useKoFor(el) {
  const node = nodeKeyOf(el);
  return node ? getUseKo(node) : true;
}

/** The settings checkbox. */
export function useKoCheckbox(node, { text = "#dedede", muted = "#8a8a8a" } = {}) {
  const label = document.createElement("label");
  Object.assign(label.style, { display: "flex", alignItems: "center", gap: "6px", color: text, fontSize: "12px", cursor: "pointer" });
  const chk = document.createElement("input");
  chk.type = "checkbox"; chk.checked = getUseKo(node);
  chk.addEventListener("change", () => setUseKo(node, chk.checked));
  window.addEventListener("tj-use-ko", () => { chk.checked = getUseKo(node); });
  const note = document.createElement("span");
  note.textContent = "한글 번역 사용";
  const hint = document.createElement("span");
  hint.textContent = `— 끄면 자동 번역(생성 전 번역, Write/Refine 뒤 한국어 채우기, Refine 결과 번역)이 꺼지고 EN/한 버튼을 직접 누를 때만 한 번 번역합니다. ${IMAGE.includes(node) ? "모든 이미지 모델에 함께 적용됩니다." : "이 노드에만 적용됩니다."}`;
  Object.assign(hint.style, { color: muted, fontSize: "10px" });
  label.append(chk, note, hint);
  return label;
}
