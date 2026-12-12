// ko_view.js — EN / 한 button on a prompt box. 한 translates what the box holds and shows it READ-ONLY on top of the box
// (the English text underneath is never changed). A JSON caption is shown as a readable outline.
import { C, BRAND, el } from "./core_ideogram46.js";
import { TRANSLATE_SYSTEM } from "../shared/bilingual.js";
import { translateLlm } from "../shared/translate_config.js";
import { isCaption } from "./graph_builder_ideogram46.js";

const cache = new Map();   // English text -> Korean view

function outline(value, name = "", depth = 0) {
  const pad = "  ".repeat(depth), label = name.replace(/_/g, " ");
  if (Array.isArray(value)) {
    if (value.every(v => typeof v !== "object")) return [`${pad}${label}: ${value.join(", ")}`];
    return [`${pad}${label}:`, ...value.flatMap((v, i) => outline(v, String(i + 1), depth + 1))];
  }
  if (value && typeof value === "object") {
    const rows = Object.entries(value).filter(([k]) => k !== "bbox")   // positions are numbers: see the layout editor
      .flatMap(([k, v]) => outline(k === "text" ? `"${v}"` : v, k, name ? depth + 1 : depth));
    return name ? [`${pad}${label}.`, ...rows] : rows;
  }
  return [`${pad}${label}: ${value}`];
}

const lines = text => String(text).split("\n").filter(l => l.trim()).length;

// Some models join a heading with the next line, so one line fewer still counts as whole.
const complete = (ko, src) => lines(ko) >= lines(src) - 1 && ko.length >= src.length * 0.3;

// Translate in short pieces and check each came back whole: some models stop part-way through a long answer.
async function toKorean(text) {
  const pieces = [];
  for (const line of text.split("\n").filter(l => l.trim())) {
    const last = pieces[pieces.length - 1];
    if (last && last.length + line.length < 500) pieces[pieces.length - 1] = `${last}\n${line}`; else pieces.push(line);
  }
  const llm = translateLlm(), out = [];
  let whole = true;
  for (const piece of pieces) {
    let best = "";
    for (let attempt = 0; attempt < 2; attempt++) {
      const ko = String(await llm(TRANSLATE_SYSTEM("ko", false), piece) || "").replace(/^```[a-z]*\n?|\n?```$/gi, "").trim();
      if (ko.length > best.length) best = ko;
      // whole = every line came back and the text is not far shorter than Korean usually is (about half the English length)
      if (complete(ko, piece)) break;
    }
    if (!best) throw new Error("the translation model returned nothing");
    if (!complete(best, piece)) whole = false;
    out.push(best);
  }
  return { ko: out.join("\n"), whole };
}

export function attachKoView(ta) {
  const wrap = el("div", { style: { position: "relative", display: "flex", flexDirection: "column", flex: ta.style.flex || "0 0 auto", minHeight: "0", width: "100%" } });
  ta.parentNode.insertBefore(wrap, ta);
  wrap.appendChild(ta);
  const view = el("div", { style: { position: "absolute", inset: "0", display: "none", overflowY: "auto", whiteSpace: "pre-wrap", wordBreak: "break-word", userSelect: "text", background: "#14161c", color: C.text, border: `1px solid ${BRAND}`, borderRadius: "6px", padding: "7px 44px 7px 9px", fontSize: "13px", lineHeight: "1.6", boxSizing: "border-box", zIndex: "3" } });
  view.addEventListener("wheel", e => e.stopPropagation());
  const btn = el("button", { type: "button", style: { position: "absolute", top: "4px", right: "16px", zIndex: "4", cursor: "pointer", minWidth: "30px", padding: "2px 7px", fontSize: "11px", fontWeight: "700", borderRadius: "5px", border: `1px solid ${C.border}`, background: C.bg1, color: C.text, fontFamily: "inherit" } });
  wrap.append(view, btn);

  let shown = null, timer = null;   // shown = the English text the Korean view was made from
  const hide = () => {
    shown = null; clearInterval(timer);
    view.style.display = "none"; btn.textContent = "EN"; btn.disabled = false;
    btn.title = "Show a Korean translation (read only)";
  };
  async function show() {
    const src = ta.value.trim();
    if (!src) return;
    shown = src; btn.textContent = "⏳"; btn.disabled = true;
    view.style.display = "block"; view.textContent = cache.get(src) || "⏳ 번역중 (한국어로)…";
    // the box was rewritten (mode switch, Prompt Enhance, history…): the translation no longer belongs to it
    clearInterval(timer); timer = setInterval(() => { if (ta.value.trim() !== shown || !wrap.isConnected) hide(); }, 400);
    try {
      let ko = cache.get(src);
      if (!ko) {
        const plain = isCaption(src) ? outline(JSON.parse(src)).join("\n") : src;
        const res = await toKorean(plain);
        ko = res.whole ? res.ko : `⚠ 번역 모델이 일부를 빠뜨렸을 수 있습니다. 한 을 두 번 눌러 다시 번역해 보세요.\n\n${res.ko}`;
        if (res.whole) cache.set(src, ko);
      }
      if (shown !== src) return;
      view.textContent = ko; btn.textContent = "한"; btn.disabled = false;
      btn.title = "Korean view (read only) — click to go back to English and edit";
    } catch (e) { if (shown === src) { hide(); alert(`번역 실패: ${e.message}`); } }
  }
  btn.addEventListener("click", () => (shown === null ? show() : hide()));
  hide();
  return wrap;
}
