// one_node_image_studio.js — Image Studio ONE (TJ): every image model in one node.
// A tab bar picks the model; the model's own ONE STUDIO UI (the same code the single nodes run) is mounted under it the
// first time its tab is opened. Each model keeps its own settings (its own localStorage key and config file), and its
// state rides in its own hidden widget (tj_state_<model>), so nothing is shared between models except the node.
// The single nodes stay as they are.
import { app } from "../../scripts/app.js";
import { C, BRAND } from "./krea2/core_krea2.js";
import { restoreNodeState } from "./shared/node_state.js";
import { labelPipeInput } from "./shared/promptdb_pipe.js";
import { copyOutputToInput } from "./krea2/api_krea2.js";
import { OUTER_W, OUTER_H } from "./shared/node_size.js";

const TAB_H = 40;
const UI_W = OUTER_W - 30;
const UI_H = OUTER_H - 40 - 3 * 20;
const TAB_KEY = "tj_image_studio_tab";

const GROUPS = [
  { title: "Image Generation", models: [
    { key: "krea2",   cls: "Krea2OneTJNode",             label: "Krea 2" },
    { key: "moss",    cls: "MossImageOneTJNode",         label: "Moss" },
    { key: "zimage",  cls: "ZImageTurboOneNode",         label: "Z-Image" },
    { key: "anima",   cls: "AnimaOneTJNode",             label: "Anima" },
    { key: "sdxl",    cls: "SDXLOneTJNode",              label: "SDXL" },
  ] },
  { title: "Image Editing", models: [
    { key: "qwen21",   cls: "QwenImage21OneTJNode",        label: "Qwen 2.1" },
    { key: "qwen2511", cls: "QwenImageEdit2511OneTJNode",  label: "Qwen 2511" },
    { key: "klein",    cls: "Flux2KleinOneTJNode",         label: "Flux 2 Klein" },
  ] },
];
const MODELS = GROUPS.flatMap((g) => g.models);


// Send to: the picture modes of each model that take an input image (mode, state field; sub = Inpaint/Outpaint switch)
const T = (mode, label, field, sub) => ({ mode, label, field, sub });
const SEND_TARGETS = {
  krea2:    [T("i2i", "I2I", "i2iImage"), T("identity", "Identity", "identityImage"), T("upscale", "Upscale", "upscaleImage")],
  moss:     [T("i2i", "I2I", "i2iImage"), T("edit", "Edit", "editImage"), T("inpaint", "Inpaint", "inpaintImage")],
  zimage:   [T("i2i", "I2I", "i2iImage"), T("inpaint", "Inpaint", "inpaintImage"), T("rebg", "RE-BG", "rebgImage"), T("controlnet", "ControlNet", "controlnetImage"), T("face_redraw", "Face Redraw", "faceImage"), T("upscale", "Upscale", "upscaleImage")],
  anima:    [T("inpaint", "Inpainting", "inpaintImage"), T("anycontrol", "Any Control", "anyControlImage"), T("depthcontrol", "Depth Control", "depthControlImage"), T("upscale", "Upscale", "upscaleImage")],
  sdxl:     [T("i2i", "I2I", "i2iImage"), T("inpaint", "Inpaint", "inpaintImage"), T("outpaint", "Outpaint", "outpaintImage"), T("upscale", "Upscale", "upscaleImage")],
  qwen21:   [T("i2i", "I2I", "i2iImage"), T("edit", "Edit", "editImage1"), T("inpaint", "Inpaint", "inpaintImage", "inpaint"), T("inpaint", "Outpaint", "inpaintImage", "outpaint"), T("upscale", "Upscale", "upscaleImage"), T("pose", "Pose", "poseCharacterImage")],
  qwen2511: [T("i2i", "I2I", "i2iImage"), T("edit", "Edit", "editImage1"), T("inpaint", "Inpaint", "inpaintImage", "inpaint"), T("inpaint", "Outpaint", "inpaintImage", "outpaint"), T("faceswap", "Face", "faceswapTarget"), T("angle", "Angle", "angleCameraImage"), T("upscale", "Upscale", "upscaleImage")],
  klein:    [T("i2i", "I2I", "i2iImage"), T("edit", "Edit", "editImage1"), T("inpaint", "Inpaint", "inpaintImage", "inpaint"), T("inpaint", "Outpaint", "outpaintImage", "outpaint"), T("faceswap", "Faceswap", "faceswapTarget"), T("upscale", "Upscale", "upscaleImage")],
};

if (!document.getElementById("tj-studio-gal-css")) {
  const st = document.createElement("style"); st.id = "tj-studio-gal-css";
  // the gallery pins itself to the whole window; this keeps it under the model strip (it re-applies its own inline box, so CSS wins with !important)
  st.textContent = '[data-tj-studio-gal]{top:40px !important;height:calc(100vh - 40px) !important;}';
  document.head.append(st);
}
const mk = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; };

app.registerExtension({
  name: "TJ.ImageStudioONE.v1",

  async beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData.name !== "ImageStudioOneTJNode") return;

    nodeType.prototype.onNodeCreated = function () {
      labelPipeInput(this);
      this.color = BRAND; this.bgcolor = C.bg0; this.title_color = "#ffffff";
      this.resizable = false;
      this.size = [OUTER_W, OUTER_H + TAB_H];
      // one hidden state widget per model (workflow files restore widget values by position, so all exist from the start)
      for (const m of MODELS) {
        const w = this.addWidget("text", "tj_state_" + m.key, "", () => {});
        w.computeSize = () => [0, -4]; w.draw = () => {}; w.hidden = true;
      }
      const tabW = this.addWidget("text", TAB_KEY, "", () => {});
      tabW.computeSize = () => [0, -4]; tabW.draw = () => {}; tabW.hidden = true;
      this._isBuild();
    };
    nodeType.prototype.onConfigure = function () {
      labelPipeInput(this);
      const tab = this.widgets?.find((x) => x.name === TAB_KEY)?.value;
      if (tab && MODELS.some((m) => m.key === tab)) this._isSelect?.(tab);
      for (const sub of Object.values(this._isSubs || {})) restoreNodeState(sub);
      this._isFit?.();
    };
    nodeType.prototype.onResize = function () { this._isFit?.(); };
    nodeType.prototype.getSlotMenuOptions = function () { return []; };
    nodeType.prototype.onRemoved = function () {
      for (const sub of Object.values(this._isSubs || {})) { try { sub._tjOnRemoved?.(); } catch {} }
    };

    nodeType.prototype._isBuild = function () {
      const node = this;
      node._isSubs = {};
      const root = mk("div", `width:${UI_W}px;height:${TAB_H + UI_H}px;box-sizing:border-box;position:relative;overflow:hidden;background:${C.bg0};border-radius:8px;color:${C.text};font-family:'Segoe UI',sans-serif;`);
      const bar = mk("div", `height:${TAB_H}px;display:flex;align-items:center;gap:6px;padding:4px 8px;box-sizing:border-box;background:${C.bg1};border-bottom:1px solid ${C.border};overflow:hidden;`);
      const stage = mk("div", `position:absolute;left:0;right:0;top:${TAB_H}px;bottom:0;`);
      root.append(bar, stage);
      const panes = {}, buttons = {};
      let active = "";

      const savedTab = () => { try { return localStorage.getItem(TAB_KEY) || ""; } catch { return ""; } };

      GROUPS.forEach((g, gi) => {
        if (gi) bar.append(mk("div", `width:1px;height:20px;background:${C.border};margin:0 6px;`));
        bar.append(mk("span", `color:${C.muted};font-size:11px;margin-right:2px;`, g.title));
        for (const m of g.models) {
          const b = mk("button", "", m.label);
          b.type = "button";
          b.onclick = () => node._isSelect(m.key);
          buttons[m.key] = b; bar.append(b);
        }
      });
      // ── studio settings: one place for the model settings, the common LLM, and every model's output folder ──
      const gear = mk("button", `padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;border:1px solid ${C.border};background:${C.bg2};color:${C.text};`, "⚙ Settings");
      gear.type = "button";
      const gal = mk("button", `margin-left:auto;padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;border:1px solid ${C.border};background:${C.bg2};color:${C.text};`, "🖼 Gallery");
      gal.type = "button";
      // 🖼 Gallery: a strip of model tabs on top; the chosen model's own gallery (folders, move, Reuse, Send to) fills the rest
      let galBar = null, galOv = null, galTimer = 0;
      const closeGal = () => {
        clearInterval(galTimer); galBar?.remove(); galBar = null;
        if (galOv && galOv.style.display !== "none") [...galOv.querySelectorAll("button")].find((x) => /Close$/.test(x.textContent.trim()))?.click();
        galOv?.removeAttribute("data-tj-studio-gal"); galOv = null;
      };
      const shownNow = () => new Set([...document.body.children].filter((e) => getComputedStyle(e).position === "fixed" && getComputedStyle(e).display !== "none" && e !== galBar && /Gallery/.test(e.textContent.slice(0, 40))));
      const showGal = (key) => {
        if (galOv && galOv.style.display !== "none") [...galOv.querySelectorAll("button")].find((x) => /Close$/.test(x.textContent.trim()))?.click();
        if (galOv) galOv.removeAttribute("data-tj-studio-gal"); galOv = null;     // the timer must not take the old gallery's closing for the user's
        node._isSelect(key);
        const before = shownNow();
        [...(panes[key]?.querySelectorAll("button") || [])].find((x) => x.title === "Gallery")?.click();
        setTimeout(() => {
          galOv = [...shownNow()].find((e) => !before.has(e)) || null;
          if (galOv) { galOv.style.top = "40px"; galOv.style.height = "calc(100vh - 40px)"; galOv.style.inset = "40px 0 0 0"; }
        }, 150);
        for (const b of galBar.querySelectorAll("button[data-k]")) {
          const on = b.dataset.k === key;
          b.style.cssText = `padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:${on ? 700 : 500};border:1px solid ${on ? BRAND : C.border};background:${on ? BRAND : C.bg2};color:${on ? "#fff" : C.text};`;
        }
      };
      gal.onclick = () => {
        ov.style.display = "none"; menu.style.display = "none";
        if (galBar) { closeGal(); return; }
        galBar = mk("div", `position:fixed;left:0;right:0;top:0;height:40px;z-index:100001;display:flex;align-items:center;gap:6px;padding:4px 10px;box-sizing:border-box;background:${C.bg1};border-bottom:1px solid ${C.border};`);
        galBar.append(mk("span", `color:#fff;font-size:12px;font-weight:700;margin-right:6px;`, "🖼 Gallery"));
        for (const m of MODELS) { const b = mk("button", "", m.label); b.type = "button"; b.dataset.k = m.key; b.onclick = () => showGal(m.key); galBar.append(b); }
        const x = mk("button", `margin-left:auto;padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;border:1px solid ${C.border};background:#7a1f1f;color:#fff;`, "✕");
        x.type = "button"; x.onclick = closeGal; galBar.append(x);
        document.body.append(galBar);
        let seen = false, miss = 0;
        galTimer = setInterval(() => {
          if (!galBar) return;
          const g = [...shownNow()][0] || null;
          if (g) {
            seen = true; miss = 0; galOv = g;
            // the gallery sets its own full-screen box when it opens: keep it below the model strip
            g.setAttribute("data-tj-studio-gal", "1");
          } else if (seen && ++miss > 4) { clearInterval(galTimer); galBar?.remove(); galBar = null; galOv = null; }
        }, 150);
        showGal(active);
      };
      // ➡ Send to: the picture on screen goes to any mode of any model
      const send = mk("button", `padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;border:1px solid ${C.border};background:${C.bg2};color:${C.text};`, "➡ Send to");
      send.type = "button";
      const menu = mk("div", `position:absolute;right:8px;top:${TAB_H}px;z-index:10000;display:none;flex-direction:column;gap:6px;padding:10px;max-height:${UI_H - 20}px;overflow-y:auto;background:${C.bg1};border:1px solid ${C.border};border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.6);`);
      root.append(menu);
      const shownResult = () => {
        const imgs = [...(panes[active]?.querySelectorAll("img") || [])].filter((i) => /\/view\?/.test(i.src) && /type=output/.test(i.src) && i.getBoundingClientRect().width > 120);
        imgs.sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height);
        const u = imgs[0] && new URL(imgs[0].src, location.href);
        return u ? { filename: u.searchParams.get("filename"), subfolder: u.searchParams.get("subfolder") || "" } : null;
      };
      const sendTo = async (key, t, btn, getIm = shownResult, after = null) => {
        const im = getIm();
        if (!im) { btn.textContent = "No picture to send"; return; }
        btn.textContent = "Copying…";
        try {
          const name = await copyOutputToInput(im.filename, im.subfolder, "output");
          const m = MODELS.find((x) => x.key === key); mount(m);
          const w = node.widgets.find((x) => x.name === "tj_state_" + key);
          const st = JSON.parse(w?.value || "{}");
          st.mode = t.mode; st[t.field] = name; if (t.sub) st.paintSubMode = t.sub;
          if (key === "klein" && /^(in|out)paintImage$/.test(t.field)) st.inpaintImage = st.outpaintImage = name;   // Klein keeps one source for both
          node._isSubs[key]?._tjApplyState?.(st);
          if (w) w.value = JSON.stringify(st);      // the saved workflow carries it even before the next edit
          menu.style.display = "none";
          after?.();
          node._isSelect(key);
        } catch (e) { btn.textContent = "Error"; console.warn("[ImageStudio] send failed", e); }
      };
      // Model dropdown + Function dropdown + Send: used by the ➡ menu (picture on screen) and inside the gallery's picture viewer
      const sendControls = (getIm, after, row) => {
        const selCss = `width:170px;padding:6px 8px;border-radius:6px;font-size:12px;border:1px solid ${C.border};background:${C.bg2};color:${C.text};font-family:inherit;`;
        const modelSel = mk("select", selCss), funcSel = mk("select", selCss);
        for (const g of GROUPS) { const og = document.createElement("optgroup"); og.label = g.title; for (const m of g.models) { const o = document.createElement("option"); o.value = m.key; o.textContent = m.label; og.append(o); } modelSel.append(og); }
        const fill = () => { funcSel.replaceChildren(); SEND_TARGETS[modelSel.value].forEach((t, i) => { const o = document.createElement("option"); o.value = String(i); o.textContent = t.label; funcSel.append(o); }); };
        modelSel.value = active === "krea2" ? "moss" : "krea2"; fill();
        modelSel.onchange = fill;
        const go = mk("button", `padding:7px 14px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:700;border:1px solid ${BRAND};background:${BRAND};color:#fff;`, "Send");
        go.type = "button"; go.onclick = () => sendTo(modelSel.value, SEND_TARGETS[modelSel.value][+funcSel.value], go, getIm, after);
        const lab = (t) => mk("div", `font-size:11px;color:${C.muted};`, t);
        return row ? [lab("Model"), modelSel, lab("Function"), funcSel, go] : [lab("Model"), modelSel, lab("Function"), funcSel, go];
      };
      send.onclick = () => {
        if (menu.style.display !== "none") { menu.style.display = "none"; return; }
        ov.style.display = "none"; menu.replaceChildren();
        menu.style.maxHeight = "none"; menu.style.gap = "8px";
        menu.append(...sendControls(shownResult, null));
        menu.style.display = "flex";
      };
      // inside the gallery's picture viewer: add the same controls next to the viewer's own "Send to:" row
      const viewerObs = new MutationObserver(() => {
        if (!galBar) return;
        for (const v of document.body.children) {
          if (v === galBar || v.__tjSendAdded || getComputedStyle(v).position !== "fixed") continue;
          const rowEl = [...v.querySelectorAll("div")].find((d) => d.children.length >= 2 && /^Send to:/.test(d.textContent.trim()));
          const imgEl = v.querySelector("img");
          if (!rowEl || !imgEl) continue;
          v.__tjSendAdded = true;
          const box = mk("div", `display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:6px;`);
          box.append(mk("div", `font-size:12px;color:#fff;font-weight:700;`, "➡ Send to:"));
          const getIm = () => { const u = new URL(v.querySelector("img").src, location.href); return { filename: u.searchParams.get("filename"), subfolder: u.searchParams.get("subfolder") || "" }; };
          const after = () => { [...v.querySelectorAll("button")].find((b) => /Close|✕/.test(b.textContent))?.click(); closeGal(); };
          const items = sendControls(getIm, after, true);
          for (const it of items) { if (it.tagName === "DIV") it.style.display = "none"; box.append(it); }
          rowEl.after(box); rowEl.style.display = "none";     // one Model / Function picker instead of that model's own button row
        }
      });
      viewerObs.observe(document.body, { childList: true });
      bar.append(gal, send, gear);
      const ov = mk("div", `position:absolute;left:0;right:0;top:${TAB_H}px;bottom:0;z-index:9999;display:none;flex-direction:column;gap:10px;padding:14px;box-sizing:border-box;background:rgba(11,11,11,0.97);overflow-y:auto;`);
      root.append(ov);
      const ovBtn = (text, fn) => { const b = mk("button", `padding:7px 14px;border-radius:7px;cursor:pointer;font-size:12px;border:1px solid ${C.border};background:${C.bg2};color:${C.text};`, text); b.type = "button"; b.onclick = fn; return b; };
      const findSaveInput = (key) => {
        const pane = panes[key]; if (!pane) return null;
        const lab = [...pane.querySelectorAll("div,span,label")].find((e) => e.children.length === 0 && /^(Save Folder|SAVE SUBFOLDER)/i.test(e.textContent.trim()));
        return lab?.parentElement?.querySelector('input[type="text"]') || null;
      };
      const openModelOverlay = (tabName) => {
        ov.style.display = "none";
        const pane = panes[active]; if (!pane) return;
        const g = [...pane.querySelectorAll("button")].find((x) => x.title === "Settings" || x.getAttribute("aria-label") === "Settings");
        g?.click();
        if (tabName) setTimeout(() => { [...pane.querySelectorAll("button")].find((x) => x.textContent.trim() === tabName && x.offsetParent !== null)?.click(); }, 60);
      };
      const renderOv = () => {
        ov.replaceChildren();
        const head = mk("div", "display:flex;align-items:center;gap:8px;");
        head.append(mk("div", `flex:1;font-size:14px;font-weight:700;color:#fff;`, "⚙ Settings — Image Studio ONE (TJ)"), ovBtn("✕", () => { ov.style.display = "none"; }));
        const sec = (title, ...kids) => { const d = mk("div", `border:1px solid ${C.border};border-radius:8px;padding:12px;display:flex;flex-direction:column;gap:8px;background:${C.bg1};`); d.append(mk("div", `font-size:12px;font-weight:700;color:${BRAND};`, title), ...kids); return d; };
        const cur = MODELS.find((m) => m.key === active);
        const row1 = mk("div", "display:flex;gap:8px;flex-wrap:wrap;");
        row1.append(ovBtn(`${cur.label} model settings (models, LoRA, options)`, () => openModelOverlay("Model")));
        const row2 = mk("div", "display:flex;gap:8px;flex-wrap:wrap;");
        row2.append(ovBtn("LLM settings (shared by every model)", () => openModelOverlay("LLM")), ovBtn("Translation settings (shared)", () => openModelOverlay("Translation")), ovBtn(`Node Skin — ${cur.label}`, () => openModelOverlay("Node Skin")), ovBtn("Node Skin — Image Studio ONE (this node)", () => { ov.style.display = "none"; window.tjStudioTheme?.open("image_studio"); }));
        const outRows = mk("div", "display:grid;grid-template-columns:140px 1fr;gap:6px 10px;align-items:center;");
        for (const g of GROUPS) {
          outRows.append(mk("div", `grid-column:1/3;font-size:11px;color:${C.muted};margin-top:4px;`, g.title));
          for (const m of g.models) {
            outRows.append(mk("div", `font-size:12px;color:${C.text};`, m.label));
            const inp = mk("input", `width:100%;box-sizing:border-box;background:${C.bg2};color:${C.text};border:1px solid ${C.border};border-radius:6px;padding:6px 8px;font-size:12px;font-family:inherit;`);
            inp.type = "text";
            const src = findSaveInput(m.key);
            if (src) { inp.value = src.value; inp.placeholder = src.placeholder; }
            inp.addEventListener("input", () => {
              const t = findSaveInput(m.key); if (!t) return;
              t.value = inp.value; t.dispatchEvent(new Event("input", { bubbles: true }));
            });
            outRows.append(inp);
          }
        }
        ov.append(head,
          sec("Model — the model tabs above switch models; each keeps its own settings", row1),
          sec("LLM · Translation · Node Skin — one setup, the same for every model", row2),
          sec("Output — save folder inside ComfyUI/output/ for each model", outRows));
      };
      gear.onclick = () => {
        if (ov.style.display !== "none") { ov.style.display = "none"; return; }
        for (const m of MODELS) mount(m);          // every model's Save Folder field has to exist to be listed
        for (const k of Object.keys(panes)) if (k !== active) panes[k].style.display = "none";
        renderOv(); ov.style.display = "flex";
      };
      const paintTabs = () => {
        for (const m of MODELS) {
          const on = m.key === active;
          buttons[m.key].style.cssText = `padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:${on ? 700 : 500};` +
            `border:1px solid ${on ? BRAND : C.border};background:${on ? BRAND : C.bg2};color:${on ? "#fff" : C.text};`;
        }
      };

      // the model's UI is built by its own single-node code, with a stand-in for the node that keeps its per-model bits apart
      const mount = (m) => {
        if (node._isSubs[m.key]) return;
        const proto = LiteGraph.registered_node_types?.[m.cls]?.prototype;
        if (!proto?._buildUI) { console.warn("[ImageStudio] model UI not available:", m.cls); return; }
        const own = { _tjStateName: "tj_state_" + m.key, _extraH: 0 };
        let shown = null;
        const sub = new Proxy(node, {
          get(t, k) {
            if (k === "addDOMWidget") return (_name, _type, el) => { shown = el; return { element: el }; };
            if (k === "setSize") return (sz) => { t.setSize([sz[0], sz[1] + TAB_H]); };
            if (k === "onRemoved") return own.onRemoved;
            if (k in own) return own[k];
            const v = t[k];
            return typeof v === "function" ? v.bind(t) : v;
          },
          set(t, k, v) {
            if (k === "size") { t.size = [v[0], v[1] + TAB_H]; return true; }
            if (k === "onRemoved") { own.onRemoved = v; return true; }
            if (typeof k === "string" && (k.startsWith("_tj") || k === "_extraH")) { own[k] = v; return true; }
            t[k] = v; return true;
          },
        });
        node._isSubs[m.key] = sub;
        sub._tjOnRemoved = () => own.onRemoved?.call(node);
        // building the UI writes the default state into this model's widget; keep what the workflow file held
        const stateW = node.widgets?.find((x) => x.name === own._tjStateName);
        const held = stateW?.value;
        try { proto._buildUI.call(sub); } catch (e) { console.error("[ImageStudio] build failed for", m.key, e); }
        if (stateW && held) stateW.value = held;
        const pane = mk("div", "position:absolute;inset:0;display:none;");
        if (shown) pane.append(shown);
        stage.append(pane); panes[m.key] = pane;
        restoreNodeState(sub);
      };

      node._isSelect = (key) => {
        const m = MODELS.find((x) => x.key === key); if (!m) return;
        mount(m);
        for (const k of Object.keys(panes)) panes[k].style.display = k === key ? "block" : "none";
        active = key; paintTabs(); ov.style.display = "none"; menu.style.display = "none";
        try { localStorage.setItem(TAB_KEY, key); } catch {}
        const w = node.widgets?.find((x) => x.name === TAB_KEY); if (w) w.value = key;
        node._isFit();
      };
      node._isFit = () => {
        const extra = node._isSubs[active] ? (node._isSubs[active]._extraH || 0) : 0;
        const size = [OUTER_W, OUTER_H + TAB_H + extra];
        if (node.size[0] !== size[0] || node.size[1] !== size[1]) node.size = size;
      };

      node.addDOMWidget("image_studio_ui", "div", root, { serialize: false, computeSize: () => [UI_W, TAB_H + UI_H + (node._isSubs[active]?._extraH || 0)] });
      const first = savedTab();
      node._isSelect(MODELS.some((m) => m.key === first) ? first : "krea2");
    };
  },
});
