// ui_common.js — reusable UI building blocks
import { C, el, clear } from "./core_klein.js";
import { t } from "../shared/i18n.js";
import { isRhPicked } from "../shared/rh_models.js";

export function panel(children, extraStyle) {
  return el("div", { style: Object.assign({
    background: C.bg1, border: `1px solid ${C.border}`, borderRadius: "8px",
    padding: "10px", marginBottom: "6px",
  }, extraStyle || {}) }, children);
}

export function label(text) {
  return el("div", { text, style: { color: C.muted, fontSize: "11px", marginBottom: "3px", textTransform: "uppercase", letterSpacing: "0.04em" } });
}

export function button(text, onClick, variant = "default") {
  const styles = {
    default: { background: C.bg2, color: C.text, border: `1px solid ${C.border}` },
    primary: { background: C.lime, color: "#ffffff", border: `1px solid ${C.lime}`, fontWeight: "600" },
    danger:  { background: C.bg2, color: C.err,  border: `1px solid ${C.border}` },
  };
  const s = styles[variant] || styles.default;
  const b = el("button", {
    text, type: "button",
    style: Object.assign({ cursor: "pointer", borderRadius: "6px", padding: "7px 12px", fontSize: "12px", fontFamily: "inherit", transition: "filter 0.1s" }, s),
    onclick: onClick,
    onmouseenter: () => b.style.filter = "brightness(1.15)",
    onmouseleave: () => b.style.filter = "none",
  });
  return b;
}

export function select(options, value, onChange) {
  const s = el("select", { style: {
    width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
    border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px",
    fontSize: "12px", fontFamily: "inherit", outline: "none",
  }, onchange: e => onChange(e.target.value) }, options.map(opt => {
    const v = typeof opt === "string" ? opt : opt.value;
    const txt = typeof opt === "string" ? opt : opt.label;
    const dis = typeof opt === "object" && opt.disabled;
    // `title` is optional and per-option: a list whose entries need explaining can hand
    // the reader the detail on hover instead of growing the label until it truncates.
    const tip = typeof opt === "object" && opt.title;
    return el("option", { value: v, text: txt,
      ...(tip ? { title: tip } : {}),
      ...(dis ? { disabled: "disabled" } : {}),
      ...(v === value ? { selected: "selected" } : {}) });
  }));
  return s;
}

export function slider(min, max, step, value, onInput, fmt) {
  const wrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "2px" } });
  const valLabel = el("div", { text: fmt ? fmt(value) : String(value), style: { color: C.text, fontSize: "11px", textAlign: "right" } });
  const input = el("input", { type: "range", min, max, step, style: { width: "100%", accentColor: C.lime } });
  input.value = value;
  input.addEventListener("input", () => {
    const v = parseFloat(input.value);
    valLabel.textContent = fmt ? fmt(v) : String(v);
    onInput(v);
  });
  wrap.appendChild(valLabel);
  wrap.appendChild(input);
  return wrap;
}

export function numberField(value, onInput, step = 1) {
  const i = el("input", { type: "number", step, style: {
    width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
    border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px",
    fontSize: "12px", fontFamily: "inherit", outline: "none",
  }});
  i.value = value;
  i.addEventListener("input", () => onInput(parseFloat(i.value) || 0));
  return i;
}

export function row(children, gap = "6px") {
  return el("div", { style: { display: "flex", gap, alignItems: "flex-start" } }, children);
}

export function col(children, gap = "4px") {
  return el("div", { style: { display: "flex", flexDirection: "column", gap, flex: "1", minWidth: "0" } }, children);
}

export function modeBar(modes, activeKey, onSelect) {
  const wrap = el("div", { style: { display: "flex", gap: "4px", flexWrap: "wrap" } });
  modes.forEach(m => {
    const active = m.key === activeKey;
    const off = m.enabled === false;
    const btn = el("button", { text: m.label, type: "button", style: {
      cursor: off ? "not-allowed" : "pointer", fontFamily: "inherit", fontSize: "12px",
      padding: "5px 12px", borderRadius: "20px",
      background: active ? C.lime : C.bg2,
      color: off ? C.muted : (active ? "#ffffff" : C.text),
      border: `1px solid ${active ? C.lime : C.border}`,
      fontWeight: active ? "700" : "400",
      opacity: off ? "0.45" : "1",
    }, onclick: () => { if (!off) onSelect(m.key); }});
    if (off && m.reason) btn.title = m.reason;
    wrap.appendChild(btn);
  });
  return wrap;
}

export function loraSelect(options, value, onChange, titleOf) {
  if (isRhPicked(value) && !options.includes(value)) options = [value, ...options];  // a name picked from RunningHub stays visible
  const wrap = el("div", { style: { position: "relative", width: "100%" } });

  const filterIn = el("input", { type: "text", placeholder: t("lora_search"), style: {
    width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
    border: `1px solid ${C.border}`, borderRadius: "6px 6px 0 0",
    padding: "5px 8px", fontSize: "11px", fontFamily: "inherit", outline: "none",
    display: "block",
  }});

  let currentValue = value;

  const s = el("select", { style: {
    width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
    border: `1px solid ${C.border}`, borderTopWidth: "0",
    borderRadius: "0 0 6px 6px", padding: "5px",
    fontSize: "12px", fontFamily: "inherit", outline: "none",
  }, onchange: e => { currentValue = e.target.value; s.title = e.target.value; onChange(e.target.value); } });

  function buildOptions(filter) {
    const q = filter.toLowerCase();
    s.replaceChildren(...options
      .filter(o => !q || o.toLowerCase().includes(q))
      // A long folder path is cut off by the field's width, so carry the whole name in
      // the tooltip — on the closed select and on each entry in the open list.
      .map(o => el("option", { value: o, text: o, title: titleOf?.(o) || o, ...(o === currentValue ? { selected: "selected" } : {}) }))
    );
    // currentValue가 전체 목록에 있으면 복원, 없으면 표시만 options[0]으로 (currentValue는 변경하지 않음)
    if (options.includes(currentValue)) s.value = currentValue;
    else if (options.length) s.value = options[0];
    s.title = s.value || "";
    // 주의: s.value를 JS로 변경해도 "change" 이벤트는 발생하지 않음 — currentValue는 그대로 유지
  }

  buildOptions("");

  filterIn.addEventListener("input", () => {
    // currentValue 기준으로 필터링 — s.value(표시값)가 아닌 currentValue를 사용
    buildOptions(filterIn.value);
    if (options.includes(currentValue)) s.value = currentValue;
  });

  wrap.appendChild(filterIn);
  wrap.appendChild(s);

  return {
    el: wrap,
    setValue(v) { s.value = v; s.title = v || ""; },
    get value() { return s.value; },
  };
}

export function iconBtn(icon, title, onClick) {
  const b = el("button", { text: icon, type: "button", title, style: {
    cursor: "pointer", fontSize: "15px", width: "30px", height: "30px",
    borderRadius: "7px", background: C.bg2, color: C.text,
    border: `1px solid ${C.border}`, padding: "0", lineHeight: "1",
  }, onclick: onClick,
    onmouseenter: () => b.style.background = C.bg3,
    onmouseleave: () => b.style.background = C.bg2,
  });
  return b;
}

export function outputModeToggle(state, ctx) {
  const wrap = el("div", { style: { display: "flex", gap: "6px", minHeight: "0" } });
  function render() {
    clear(wrap);
    if (ctx.appConfig?.output_mode_visible === false) return;
    ["save", "preview"].forEach(key => {
      const active = state.outputMode === key;
      const text = key === "save" ? "💾 Save" : "👁 Preview";
      const btn = el("button", { text, type: "button", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "12px",
        padding: "5px 13px", borderRadius: "20px",
        background: active ? C.lime : C.bg2,
        color: "#ffffff",
        border: `1px solid ${active ? C.lime : C.border}`,
        fontWeight: active ? "700" : "400",
      }, onclick: () => { state.outputMode = key; ctx.persist?.(); render(); }});
      wrap.appendChild(btn);
    });
  }
  render();
  ctx._refreshToggle = render;
  ctx.renderToggle   = render;
  return wrap;
}

export function placeholderPanel(text) {
  return panel([el("div", { text, style: { color: C.muted, fontSize: "12px", padding: "20px", textAlign: "center" } })]);
}

// 결과 이미지 전체화면 뷰어 (갤러리와 결과창 공용)
export function openFullscreen(url) {
  let kh = null;
  const ov = el("div", { style: {
    position: "fixed", inset: "0", background: "rgba(0,0,0,0.95)", zIndex: "99999",
    display: "flex", alignItems: "center", justifyContent: "center",
  }});
  const img = el("img", { src: url, style: {
    maxWidth: "95vw", maxHeight: "95vh", objectFit: "contain",
    borderRadius: "6px", userSelect: "none",
  }});
  const closeBtn = el("button", { text: "Close", type: "button", style: {
    position: "fixed", top: "16px", right: "16px",
    background: "rgba(40,40,40,0.9)", color: "#fff", border: "none",
    borderRadius: "20px", height: "40px", padding: "0 12px",
    fontSize: "18px", cursor: "pointer", zIndex: "1",
  }});
  function close() {
    document.removeEventListener("keydown", kh);
    document.body.removeChild(ov);
  }
  kh = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", kh);
  ov.addEventListener("click", e => { if (e.target === ov) close(); });
  closeBtn.addEventListener("click", close);
  ov.appendChild(img);
  ov.appendChild(closeBtn);
  document.body.appendChild(ov);
}

// 결과 영상 전체화면 뷰어 — openFullscreen()의 영상판. In-page overlay (not the browser's
// real Fullscreen API), so it does something double-click on the <video> doesn't already
// do for free: keeps the tab chrome/address bar visible and closes with ✕/ESC/outside-click
// instead of the OS fullscreen toggle.
export function openVideoFullscreen(url, { startAt = 0 } = {}) {
  let kh = null;
  const ov = el("div", { style: {
    position: "fixed", inset: "0", background: "rgba(0,0,0,0.95)", zIndex: "99999",
    display: "flex", alignItems: "center", justifyContent: "center",
  }});
  const vid = el("video", { src: url, controls: "", autoplay: "", style: {
    maxWidth: "95vw", maxHeight: "95vh", objectFit: "contain",
    borderRadius: "6px",
  }});
  if (startAt > 0) vid.addEventListener("loadedmetadata", () => { vid.currentTime = startAt; }, { once: true });
  const closeBtn = el("button", { text: "Close", type: "button", style: {
    position: "fixed", top: "16px", right: "16px",
    background: "rgba(40,40,40,0.9)", color: "#fff", border: "none",
    borderRadius: "20px", height: "40px", padding: "0 12px",
    fontSize: "18px", cursor: "pointer", zIndex: "1",
  }});
  function close() {
    document.removeEventListener("keydown", kh);
    try { vid.pause(); } catch {}
    document.body.removeChild(ov);
  }
  kh = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", kh);
  ov.addEventListener("click", e => { if (e.target === ov) close(); });
  closeBtn.addEventListener("click", close);
  ov.appendChild(vid);
  ov.appendChild(closeBtn);
  document.body.appendChild(ov);
}
