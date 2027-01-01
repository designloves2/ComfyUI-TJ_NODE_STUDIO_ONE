// one_node_image_studio.js — Image Studio ONE (TJ): every image model in one node.
// A tab bar picks the model; the model's own ONE STUDIO UI (the same code the single nodes run) is mounted under it the
// first time its tab is opened. Each model keeps its own settings (its own localStorage key and config file), and its
// state rides in its own hidden widget (tj_state_<model>), so nothing is shared between models except the node.
// The single nodes stay as they are.
import { freeAllMemory, FREE_TITLE } from "./shared/free_memory.js";
import { app } from "../../scripts/app.js";
import { C, BRAND } from "./krea2/core_krea2.js";
import { mountAssetBrowser } from "./shared/reflib_browser.js";
import { mountColorsPanel } from "./shared/ui_theme_dialog.js";
import { rhSettingsRow } from "./minimax/runninghub.js";
import { restoreNodeState } from "./shared/node_state.js";
import { labelPipeInput } from "./shared/promptdb_pipe.js";
import { copyOutputToInput } from "./krea2/api_krea2.js";
import { setThumb } from "./shared/gallery_thumb.js";
import { OUTER_W, OUTER_H } from "./shared/node_size.js";
import { createNodeFullscreen } from "./shared/node_fullscreen.js";
import { createUpscaleTab } from "./upscale/studio_upscale.js";
import { createStudioQueue } from "./shared/studio_queue.js";

const TAB_H = 30;
const UI_W = OUTER_W - 30;
const UI_H = OUTER_H - 40 - 3 * 20 + 20;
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
    { key: "ideogram46", cls: "Ideogram46OneTJNode",     label: "Ideogram 4.6" },
    { key: "qwen2511", cls: "QwenImageEdit2511OneTJNode",  label: "Qwen 2511" },
    { key: "klein",    cls: "Flux2KleinOneTJNode",         label: "Flux 2 Klein" },
  ] },
];
const MODELS = GROUPS.flatMap((g) => g.models);
const LATER = ["ideogram46"];   // models added after v1.93: their state widgets come last
const UP = { key: "upscale", label: "Upscale" };      // the UPSCALE tab: not a model, but a tab, a gallery and a Send to target


// Send to: the picture modes of each model that take an input image (mode, state field; sub = Inpaint/Outpaint switch)
const T = (mode, label, field, sub) => ({ mode, label, field, sub });
const SEND_TARGETS = {
  krea2:    [T("i2i", "I2I", "i2iImage"), T("identity", "Identity", "identityImage"), T("edit", "Edit", "editImage")],
  moss:     [T("i2i", "I2I", "i2iImage"), T("edit", "Edit", "editImage"), T("inpaint", "Inpaint", "inpaintImage")],
  zimage:   [T("i2i", "I2I", "i2iImage"), T("inpaint", "Inpaint", "inpaintImage"), T("rebg", "RE-BG", "rebgImage"), T("controlnet", "ControlNet", "controlnetImage"), T("face_redraw", "Face Redraw", "faceImage")],
  anima:    [T("inpaint", "Inpainting", "inpaintImage"), T("anycontrol", "Any Control", "anyControlImage"), T("depthcontrol", "Depth Control", "depthControlImage")],
  sdxl:     [T("i2i", "I2I", "i2iImage"), T("inpaint", "Inpaint", "inpaintImage"), T("outpaint", "Outpaint", "outpaintImage"), T("upscale", "ESRGAN / Refiner", "upscaleImage")],
  qwen21:   [T("i2i", "I2I", "i2iImage"), T("edit", "Edit", "editImage1"), T("inpaint", "Inpaint", "inpaintImage", "inpaint"), T("inpaint", "Outpaint", "inpaintImage", "outpaint"), T("pose", "Pose", "poseCharacterImage"), T("angle", "Angle", "angleCameraImage")],
  ideogram46: [T("edit", "Edit", "editImage")],
  qwen2511: [T("i2i", "I2I", "i2iImage"), T("edit", "Edit", "editImage1"), T("inpaint", "Inpaint", "inpaintImage", "inpaint"), T("inpaint", "Outpaint", "inpaintImage", "outpaint"), T("faceswap", "Face", "faceswapTarget"), T("angle", "Angle", "angleCameraImage")],
  klein:    [T("i2i", "I2I", "i2iImage"), T("edit", "Edit", "editImage1"), T("inpaint", "Inpaint", "inpaintImage", "inpaint"), T("inpaint", "Outpaint", "outpaintImage", "outpaint"), T("faceswap", "Faceswap", "faceswapTarget")],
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
      this.size = [OUTER_W, OUTER_H];
      // one hidden state widget per model (workflow files restore widget values by position, so all exist from the start)
      for (const m of MODELS.filter((x) => !LATER.includes(x.key))) {
        const w = this.addWidget("text", "tj_state_" + m.key, "", () => {});
        w.computeSize = () => [0, -4]; w.draw = () => {}; w.hidden = true;
      }
      const tabW = this.addWidget("text", TAB_KEY, "", () => {});
      tabW.computeSize = () => [0, -4]; tabW.draw = () => {}; tabW.hidden = true;
      // added after the older widgets: saved workflows restore widget values by position
      const upW = this.addWidget("text", "tj_state_upscale", "", () => {});
      upW.computeSize = () => [0, -4]; upW.draw = () => {}; upW.hidden = true;
      for (const key of LATER) {
        const w = this.addWidget("text", "tj_state_" + key, "", () => {});
        w.computeSize = () => [0, -4]; w.draw = () => {}; w.hidden = true;
      }
      this._isBuild();
    };
    nodeType.prototype.onConfigure = function () {
      labelPipeInput(this);
      const tab = this.widgets?.find((x) => x.name === TAB_KEY)?.value;
      if (tab === UP.key) this._isUpscale?.();
      else if (tab && MODELS.some((m) => m.key === tab)) this._isSelect?.(tab);
      for (const sub of Object.values(this._isSubs || {})) restoreNodeState(sub);
      this._isFit?.();
    };
    nodeType.prototype.onResize = function () { this._isFit?.(); };
    nodeType.prototype.getSlotMenuOptions = function () { return []; };
    nodeType.prototype.onRemoved = function () {
      clearInterval(this._isLockTimer);
      this._isQueue?.destroy();
      this._isExitFs?.();
      for (const sub of Object.values(this._isSubs || {})) { try { sub._tjOnRemoved?.(); } catch {} }
    };

    nodeType.prototype._isBuild = function () {
      const node = this;
      node._isSubs = {};
      const root = mk("div", `width:${UI_W}px;height:${UI_H}px;box-sizing:border-box;position:relative;overflow:hidden;background:${C.bg0};border-radius:8px;color:${C.text};font-family:'Segoe UI',sans-serif;`);
      const bar = mk("div", `height:${TAB_H}px;display:flex;align-items:center;gap:4px;padding:1px 8px;white-space:nowrap;box-sizing:border-box;background:${C.bg1};border-bottom:1px solid ${C.border};overflow:hidden;`);
      const stage = mk("div", `position:absolute;left:0;right:0;top:${TAB_H}px;bottom:0;`);
      root.append(bar, stage);
      const panes = {}, buttons = {};
      let active = "";

      const savedTab = () => { try { return localStorage.getItem(TAB_KEY) || ""; } catch { return ""; } };

      // "Asset" is the first tab of the node: the image Asset Library fills the stage; picking a model tab brings that model back exactly as it was
      let assetOv = null, assetBrowser = null, assetOn = false;
      const assetBtn = mk("button", "", "Asset");
      assetBtn.type = "button";
      bar.append(assetBtn, mk("div", `width:1px;height:20px;background:${C.border};margin:0 6px;`));
      const showAsset = () => {
        hideUp();
        if (!assetOv) {
          assetOv = mk("div", `position:absolute;left:0;right:0;top:0;bottom:0;z-index:5;background:${C.bg0};overflow:auto;display:none;`);
          assetBrowser = mountAssetBrowser({ height: UI_H - TAB_H - 4, imageOnly: true });
          assetOv.append(assetBrowser.el); stage.append(assetOv);
        }
        assetOv.style.display = "block"; assetOn = true; assetBrowser.reload(); paintTabs();
      };
      const hideAsset = () => { if (!assetOn) return; assetOv.style.display = "none"; assetOn = false; assetBrowser?.stop(); };
      assetBtn.onclick = () => { if (!assetOn) showAsset(); };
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
      // ── UPSCALE tab: every upscale method in one place ──
      const upBtn = mk("button", "", "UPSCALE");
      upBtn.type = "button";
      bar.append(mk("div", `width:1px;height:20px;background:${C.border};margin:0 6px;`), upBtn);
      let upOv = null, upTab = null, upOn = false;
      const mountUp = () => {
        if (upTab) return;
        upOv = mk("div", "position:absolute;left:0;right:0;top:0;bottom:0;z-index:8;display:none;background:#0b0b0b;");
        upTab = createUpscaleTab({ node, stateWidget: node.widgets?.find((x) => x.name === "tj_state_upscale") });
        upOv.append(upTab.el); stage.append(upOv); panes[UP.key] = upOv;
        node._isSubs[UP.key] = { _tjApplyState: upTab.apply };
      };
      const showUp = () => {
        mountUp(); hideAsset();
        upOv.style.display = "block"; upOn = true; paintTabs();
        try { localStorage.setItem(TAB_KEY, UP.key); } catch {}
        const w = node.widgets?.find((x) => x.name === TAB_KEY); if (w) w.value = UP.key;
      };
      const hideUp = () => { if (!upOn) return; upOv.style.display = "none"; upOn = false; };
      upBtn.onclick = showUp;
      node._isUpscale = showUp;
      // ── studio settings: one place for the model settings, the common LLM, and every model's output folder ──
      const gear = mk("button", `padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;border:1px solid ${C.border};background:${C.bg2};color:${C.text};`, "⚙ Settings");
      gear.type = "button";
      const gal = mk("button", `margin-left:auto;padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;border:1px solid ${C.border};background:${C.bg2};color:${C.text};`, "🖼 Gallery");
      gal.type = "button";
      const freeBtn = mk("button", gear.style.cssText + "flex-shrink:0;", "🗑");   // icon only: a label makes the model tabs wrap
      freeBtn.type = "button"; freeBtn.title = FREE_TITLE; freeBtn.onclick = freeAllMemory;
      // 🖼 Gallery: a strip of model tabs on top; the chosen model's own gallery (folders, move, Reuse, Send to) fills the rest
      let galBar = null, galOv = null, galTimer = 0;
      const closeGal = () => {
        clearInterval(galTimer); galBar?.remove(); galBar = null; closeAll();
        if (galOv && galOv.style.display !== "none") [...galOv.querySelectorAll("button")].find((x) => /Close$/.test(x.textContent.trim()))?.click();
        galOv?.removeAttribute("data-tj-studio-gal"); galOv = null;
      };
      const shownNow = () => new Set([...document.body.children].filter((e) => getComputedStyle(e).position === "fixed" && getComputedStyle(e).display !== "none" && e !== galBar && /Gallery/.test(e.textContent.slice(0, 40))));
      // "All" tab: every model's pictures in one list (newest first); a click opens that picture in its model's gallery (Reuse / Send to / Delete)
      const GAL = { krea2: ["/krea2_one", "one_krea2"], moss: ["/moss_one", "one_moss"], zimage: ["/z_image_turbo", "one_z-image"], anima: ["/anima_one", "one_anima"], sdxl: ["/sdxl_one", "one_sdxl"], qwen21: ["/qwenimage21_one", "one_qwen21"], ideogram46: ["/ideogram46_one", "one_ideogram46"], qwen2511: ["/qwen2511_one", "one_qwen2511"], klein: ["/flux_klein", "one_flux2-klein"], upscale: ["/upscale_one", "one_upscale"] };
      let allOv = null;
      const closeAll = () => { allOv?.remove(); allOv = null; };
      // What was loaded in the All tab is loaded again when it is opened again.
      let allShown = 0, allFull = false;
      const showAll = async () => {
        if (galOv && galOv.style.display !== "none") [...galOv.querySelectorAll("button")].find((x) => /Close$/.test(x.textContent.trim()))?.click();
        if (galOv) galOv.removeAttribute("data-tj-studio-gal"); galOv = null;
        closeAll();
        for (const b of galBar.querySelectorAll("button[data-k]")) {
          const on = b.dataset.k === "all";
          b.style.cssText = `padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:${on ? 700 : 500};border:1px solid ${on ? BRAND : C.border};background:${on ? BRAND : C.bg2};color:${on ? "#fff" : C.text};`;
        }
        allOv = mk("div", `position:fixed;left:0;right:0;top:40px;bottom:0;z-index:100000;background:${C.bg0};color:${C.text};display:flex;flex-direction:column;font-family:'Segoe UI',sans-serif;`);
        const head = mk("div", `display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid ${C.border};`);
        const filt = mk("select", `padding:5px 8px;border-radius:6px;font-size:12px;border:1px solid ${C.border};background:${C.bg2};color:${C.text};`);
        for (const [v, t] of [["all", "All models"], ...[...MODELS, UP].map((m) => [m.key, m.label])]) { const o = document.createElement("option"); o.value = v; o.textContent = t; filt.append(o); }
        const info = mk("span", `font-size:12px;color:${C.muted};`, "Loading…");
        head.append(mk("span", `font-size:13px;font-weight:700;color:#fff;`, "All pictures"), filt, info);
        const grid = mk("div", `flex:1;overflow-y:auto;padding:10px;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;align-content:start;`);
        allOv.append(head, grid); document.body.append(allOv);
        let items = [], shown = 0;
        const label = (k) => [...MODELS, UP].find((m) => m.key === k)?.label || k;
        const render = (more, count = 120) => {
          if (!more) { grid.replaceChildren(); shown = 0; }
          const list = items.filter((x) => filt.value === "all" || x.k === filt.value);
          for (const x of list.slice(shown, shown + count)) {
            const t = mk("div", `position:relative;width:100%;height:0;padding-top:150%;background:${C.bg1};border:1px solid ${C.border};border-radius:6px;overflow:hidden;cursor:pointer;box-sizing:border-box;`);
            const im = document.createElement("img"); setThumb(im, x);
            im.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;display:block;";
            t.append(im, mk("div", `position:absolute;left:4px;top:4px;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:700;background:${BRAND};color:#fff;`, label(x.k)));
            t.onclick = () => openInModel(x);
            grid.append(t);
          }
          shown = Math.min(list.length, shown + count);
          allShown = Math.max(allShown, shown);
          grid.querySelector("[data-tj-more]")?.remove();
          info.textContent = `${shown} / ${list.length}`;
          if (shown < list.length || !allFull) {
            const row = mk("div", "grid-column:1/-1;display:flex;gap:8px;justify-content:center;");
            row.dataset.tjMore = "1";
            const make = (text, run) => { const b = mk("button", `padding:8px 28px;border-radius:7px;cursor:pointer;font-size:12px;border:1px solid ${C.border};background:${C.bg2};color:${C.text};`, text); b.type = "button"; b.onclick = async () => { b.disabled = true; b.textContent = "Loading…"; await run(); }; row.append(b); };
            if (shown < list.length) make("Load more", () => render(true));
            make("Load All", async () => { if (!allFull) await fetchAll(); render(true, items.length); });
            grid.append(row);
          }
        };
        filt.onchange = () => { allShown = 0; render(false); };
        const openInModel = async (x) => {
          const idx = items.filter((y) => y.k === x.k).findIndex((y) => y.filename === x.filename && y.subfolder === x.subfolder);
          closeAll(); if (x.k !== UP.key) node._isSelect(x.k); showGal(x.k);
          // the model gallery lists newest first, like this list: open the picture at the same position (Load more until it exists)
          for (let i = 0; i < 40; i++) {
            await new Promise((r) => setTimeout(r, 300));
            const g = [...document.body.children].find((e) => e.dataset.tjStudioGal && getComputedStyle(e).display !== "none");
            if (!g) continue;
            const tiles = [...g.querySelectorAll('button[title="Hide this item"]')].map((b) => b.parentElement);
            if (tiles.length > idx) { (tiles[idx].querySelector("img") || tiles[idx]).click(); return; }
            [...g.querySelectorAll("button")].find((b) => /Load more/i.test(b.textContent))?.click();
          }
        };
        allOv.dataset.tjAll = "1";
        const pages = async (m, everything) => {
          const out = [];
          for (;;) {
            const d = await fetch(`${GAL[m.key][0]}/gallery?subfolder=${encodeURIComponent(GAL[m.key][1])}&offset=${out.length}&limit=${everything ? 300 : 120}`).then((r) => r.json()).catch(() => ({}));
            const page = d.images || [];
            out.push(...page.map((i) => ({ ...i, k: m.key })));
            if (!everything || !page.length || out.length >= (d.total || 0)) return out;
          }
        };
        const fetchAll = async (everything = true) => {
          const lists = await Promise.all([...MODELS, UP].map((m) => pages(m, everything)));
          items = lists.flat().sort((a, b) => b.mtime - a.mtime);
          allFull = everything;
        };
        await fetchAll(allFull);
        if (allOv) render(false, Math.max(120, allShown));
      };
      const showGal = (key) => {
        closeAll();
        if (galOv && galOv.style.display !== "none") [...galOv.querySelectorAll("button")].find((x) => /Close$/.test(x.textContent.trim()))?.click();
        if (galOv) galOv.removeAttribute("data-tj-studio-gal"); galOv = null;     // the timer must not take the old gallery's closing for the user's
        if (key === UP.key) showUp(); else node._isSelect(key);
        const before = shownNow();
        if (key === UP.key) upTab.gallery.show(); else [...(panes[key]?.querySelectorAll("button") || [])].find((x) => x.title === "Gallery")?.click();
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
        fullscreen.exit();   // the model galleries open over the whole window, under the fullscreen layer
        ov.style.display = "none"; menu.style.display = "none";
        if (galBar) { closeGal(); return; }
        galBar = mk("div", `position:fixed;left:0;right:0;top:0;height:40px;z-index:100001;display:flex;align-items:center;gap:6px;padding:4px 10px;box-sizing:border-box;background:${C.bg1};border-bottom:1px solid ${C.border};`);
        galBar.append(mk("span", `color:#fff;font-size:12px;font-weight:700;margin-right:6px;`, "🖼 Gallery"));
        { const b = mk("button", "", "All"); b.type = "button"; b.dataset.k = "all"; b.onclick = () => showAll(); galBar.append(b); }
        for (const m of [...MODELS, UP]) { const b = mk("button", "", m.label); b.type = "button"; b.dataset.k = m.key; b.onclick = () => showGal(m.key); galBar.append(b); }
        const x = mk("button", `margin-left:auto;padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;border:1px solid ${C.border};background:#7a1f1f;color:#fff;`, "Close");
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
          } else if (seen && !allOv && ++miss > 4) { clearInterval(galTimer); galBar?.remove(); galBar = null; galOv = null; }
        }, 150);
        showGal(upOn ? UP.key : active);
      };
      // ➡ Send to: the picture on screen goes to any mode of any model
      const send = mk("button", `padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;border:1px solid ${C.border};background:${C.bg2};color:${C.text};`, "➡ Send to");
      send.type = "button";
      const menu = mk("div", `position:absolute;right:8px;top:${TAB_H}px;z-index:10000;display:none;flex-direction:column;gap:6px;padding:10px;max-height:${UI_H - 20}px;overflow-y:auto;background:${C.bg1};border:1px solid ${C.border};border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.6);`);
      root.append(menu);
      const shownResult = () => {
        const imgs = [...(panes[upOn ? UP.key : active]?.querySelectorAll("img") || [])].filter((i) => /\/view\?/.test(i.src) && /type=output/.test(i.src) && i.getBoundingClientRect().width > 120);
        imgs.sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height);
        const u = imgs[0] && new URL(imgs[0].src, location.href);
        return u ? { filename: u.searchParams.get("filename"), subfolder: u.searchParams.get("subfolder") || "" } : null;
      };
      const sendTo = async (key, t, btn, getIm = shownResult, after = null) => {
        const im = getIm();
        if (!im) { btn.textContent = "No picture to send"; return; }
        const label0 = btn.textContent === "Copying…" ? "Send" : btn.textContent;
        btn.textContent = "Copying…";
        try {
          const name = await copyOutputToInput(im.filename, im.subfolder, "output");
          if (key === UP.key) { mountUp(); upTab.setImage(name); menu.style.display = "none"; after?.(); showUp(); return; }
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
          btn.textContent = label0;
        } catch (e) { btn.textContent = "Error"; console.warn("[ImageStudio] send failed", e); }
      };
      // Model dropdown + Function dropdown + Send: used by the ➡ menu (picture on screen) and inside the gallery's picture viewer
      const sendControls = (getIm, after, row, inline) => {
        const selCss = inline ? `width:130px;padding:3px 6px;border-radius:6px;font-size:11px;border:1px solid ${C.border};background:${C.bg2};color:${C.text};font-family:inherit;` : `width:170px;padding:6px 8px;border-radius:6px;font-size:12px;border:1px solid ${C.border};background:${C.bg2};color:${C.text};font-family:inherit;`;
        const modelSel = mk("select", selCss), funcSel = mk("select", selCss);
        for (const g of GROUPS) { const og = document.createElement("optgroup"); og.label = g.title; for (const m of g.models) { const o = document.createElement("option"); o.value = m.key; o.textContent = m.label; og.append(o); } modelSel.append(og); }
        { const o = document.createElement("option"); o.value = UP.key; o.textContent = UP.label; modelSel.append(o); }
        const fill = () => { funcSel.replaceChildren(); (SEND_TARGETS[modelSel.value] || [T("upscale", "Upscale", "upscaleImage")]).forEach((t, i) => { const o = document.createElement("option"); o.value = String(i); o.textContent = t.label; funcSel.append(o); }); };
        modelSel.value = active === "krea2" ? "moss" : "krea2"; fill();
        modelSel.onchange = fill;
        const go = mk("button", `padding:7px 14px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:700;border:1px solid ${BRAND};background:${BRAND};color:#fff;`, "Send");
        go.type = "button"; go.onclick = () => sendTo(modelSel.value, SEND_TARGETS[modelSel.value]?.[+funcSel.value], go, getIm, after);
        const lab = (t) => mk("div", `font-size:11px;color:${C.muted};`, t);
        if (inline) { go.style.padding = "3px 10px"; go.style.fontSize = "11px"; return [modelSel, funcSel, go]; }
        return row ? [lab("Model"), modelSel, lab("Function"), funcSel, go] : [lab("Model"), modelSel, lab("Function"), funcSel, go];
      };
      // each model's own "Send to: →I2I …" row (under the preview) is replaced by the model / function / Send controls
      const placeSend = (pane) => {
        const row = [...pane.querySelectorAll("div")].find((d) => !d._tjRep && d.children.length >= 2 && /^Send to:/.test(d.textContent.trim()) && d.querySelectorAll("div").length < 4);
        if (!row) return false;
        row._tjRep = true; row.style.display = "none";
        const box = mk("div", "display:flex;align-items:center;gap:6px;");
        box.append(mk("span", `font-size:11px;color:${C.muted};`, "Send to:"), ...sendControls(shownResult, null, true, true));
        row.parentElement.insertBefore(box, row);
        return true;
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
      // ⛶ Fullscreen (same as MiniMax H3): the node fills the monitor, the button is the only way back
      const fsBtn = mk("button", "", "⛶");
      fsBtn.type = "button";
      const paintFs = (open) => {
        fsBtn.style.cssText = `padding:5px 10px;border-radius:7px;cursor:pointer;font-size:12px;border:1px solid ${open ? "#fff" : C.border};background:${open ? "#fff" : C.bg2};color:${open ? "#000" : C.text};`;
        fsBtn.title = open ? "Exit fullscreen" : "Fullscreen this node";
      };
      paintFs(false);
      // The button sits where H3 has it: in each model's icon row, left of "?". The tab-bar one stays only for views
      // without that row (Asset, UPSCALE), so there is always a way out of fullscreen.
      const rowFs = new Set();
      const paintRow = (btn, open) => {
        btn.style.background = open ? "#fff" : btn._tjIdle.bg;
        btn.style.color = open ? "#000" : btn._tjIdle.fg;
        btn.title = open ? "Exit fullscreen" : "Fullscreen this node";
      };
      const fullscreen = createNodeFullscreen(root, UI_W, UI_H, (open) => { paintFs(open); for (const b of rowFs) paintRow(b, open); syncFs(); });
      fsBtn.onclick = () => fullscreen.toggle();
      function syncFs() {
        for (const help of root.querySelectorAll("button")) {
          if (help._tjFs || help.textContent.trim() !== "?" || !help.previousElementSibling?.title?.startsWith("Gallery")) continue;
          help._tjFs = true;
          const b = mk("button", "", "⛶");
          b.type = "button";
          b.style.cssText = help.style.cssText;
          b._tjIdle = { bg: help.style.background, fg: help.style.color };
          b.onclick = () => fullscreen.toggle();
          paintRow(b, fullscreen.isOpen());
          help.before(b); rowFs.add(b);
        }
        const want = [...rowFs].some((b) => b.getClientRects().length) ? "none" : "";
        if (fsBtn.style.display !== want) fsBtn.style.display = want;
      }
      let fsTimer = 0;
      new MutationObserver(() => { if (!fsTimer) fsTimer = setTimeout(() => { fsTimer = 0; syncFs(); }, 60); })
        .observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
      node._isExitFs = () => fullscreen.exit();
      bar.append(gal, freeBtn, gear, fsBtn);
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
      // "Output" tab inside every model's settings window: the save folder of all 8 models in one place
      let dirtyOut = false; const outChanged = new Set();
      // A model's save button is recognised by its text once, then by its mark: right after saving it reads "✓ Saved!" for 1.5 s,
      // and not finding it then left the settings window open with no way to close it
      // Its label is always "Save Current Setting" here: the model writes "Save All" back after saving, so that is replaced at once.
      const isSaveBtn = (b) => {
        if (!b.dataset.tjSave && /Save All|Save Current/.test(b.textContent)) {
          b.dataset.tjSave = "1";
          const relabel = () => { if (/Save All/.test(b.textContent)) b.textContent = "💾 Save Current Setting"; };
          new MutationObserver(relabel).observe(b, { childList: true, characterData: true, subtree: true });
          relabel();
        }
        return !!b.dataset.tjSave;
      };
      const saveBtnOf = (key) => panes[key] && [...panes[key].querySelectorAll("button")].find(isSaveBtn);
      // the folders are only written to a model's settings when that model saves, so OUTPUT has its own Save: it presses Save for each model you changed
      const pressSave = async (b) => { b?.click(); return !!(await b?._tjSaved); };      // true: everything was stored (shared/config_sync.js saveAllButton)
      const saveOutput = async () => {
        await Promise.all([...outChanged].map(async (k) => { if (await pressSave(saveBtnOf(k))) outChanged.delete(k); }));
        const ok = !outChanged.size; dirtyOut = !ok;
        const btn = outOv.querySelector("[data-tj-save-out]");
        if (btn) { btn.textContent = ok ? "✓ Saved" : "⚠ Not saved — try again"; setTimeout(() => { if (btn.isConnected) btn.textContent = "💾 Save OUTPUT folders"; }, ok ? 1500 : 4000); }
        return ok;
      };
      const buildOutput = (box) => {
        for (const m of MODELS) mount(m);          // every model's Save Folder field has to exist to be listed
        box.replaceChildren();
        const rows = mk("div", "display:grid;grid-template-columns:140px 1fr;gap:6px 10px;align-items:center;");
        for (const g of GROUPS) {
          rows.append(mk("div", `grid-column:1/3;font-size:11px;color:${C.muted};margin-top:4px;`, g.title));
          for (const m of g.models) {
            rows.append(mk("div", `font-size:12px;color:${C.text};`, m.label));
            const inp = mk("input", `width:100%;box-sizing:border-box;background:${C.bg2};color:${C.text};border:1px solid ${C.border};border-radius:6px;padding:6px 8px;font-size:12px;font-family:inherit;`);
            inp.type = "text";
            const src = findSaveInput(m.key);
            if (src) { inp.value = src.value; inp.placeholder = src.placeholder; }
            saveBtnOf(m.key)?._tjRead?.then(() => { const s = findSaveInput(m.key); if (s && !outChanged.has(m.key)) inp.value = s.value; });   // a model opened just now reads its stored folder first
            inp.addEventListener("input", () => { const t = findSaveInput(m.key); if (!t) return; t.value = inp.value; t.dispatchEvent(new Event("input", { bubbles: true })); dirtyOut = true; outChanged.add(m.key); if (saveOut) saveOut.textContent = "💾 Save OUTPUT folders"; });
            rows.append(inp);
          }
        }
        const saveOut = mk("button", `align-self:flex-start;padding:7px 16px;border-radius:8px;cursor:pointer;font-size:12px;font-weight:700;border:1px solid ${BRAND};background:${BRAND};color:#fff;`, "💾 Save OUTPUT folders");
        saveOut.type = "button";
        saveOut.dataset.tjSaveOut = "1";
        saveOut.onclick = () => saveOutput();
        box.append(mk("div", `font-size:12px;color:${C.muted};`, "Save folder inside ComfyUI/output/ for each model"), rows, saveOut);
      };
      // Common tab: what every model repeated in its own Model tab (Language, Model Override, RunningHub) is set once here and pushed into the models
      const sectionOf = (e) => { let a = e; while (a.parentElement && a.parentElement.children.length < 4) a = a.parentElement; return a; };
      const langSels = () => MODELS.map((m) => panes[m.key] && [...panes[m.key].querySelectorAll("select")].find((x) => [...x.options].some((o) => /한국어/.test(o.text)))).filter(Boolean);
      const OV_RE = /^Model Override|model_override \/ clip_override/;
      const overrideChks = () => MODELS.map((m) => { const pane = panes[m.key]; if (!pane) return null; for (const lf of [...pane.querySelectorAll("div,span,label")].filter((e) => e.children.length === 0 && OV_RE.test(e.textContent.trim()))) { const c = sectionOf(lf).querySelector('input[type="checkbox"]'); if (c) return c; } return null; }).filter(Boolean);
      const buildCommon = (box) => {
        for (const m of MODELS) mount(m);
        box.replaceChildren();
        const sec = (title, ...kids) => { const d = mk("div", `display:flex;flex-direction:column;gap:6px;padding:10px 12px;border:1px solid ${C.border};border-radius:8px;background:${C.bg1};`); d.append(mk("div", `font-size:12px;font-weight:700;color:${C.text};`, title), ...kids); return d; };
        const ls = langSels();
        if (ls.length) {
          const sel = mk("select", `width:200px;background:${C.bg2};color:${C.text};border:1px solid ${C.border};border-radius:6px;padding:6px 8px;font-size:12px;`);
          for (const o of ls[0].options) { const op = document.createElement("option"); op.value = o.value; op.textContent = o.text; sel.append(op); }
          sel.value = ls[0].value;
          sel.onchange = () => { for (const x of ls) x.value = sel.value; ls[0].dispatchEvent(new Event("change", { bubbles: true })); };
          box.append(sec("언어 / Language (every model)", sel));
        }
        const oc = overrideChks();
        if (oc.length) {
          const chk = document.createElement("input"); chk.type = "checkbox"; chk.checked = oc.some((c) => c.checked);
          chk.onchange = () => { for (const c of oc) if (c.checked !== chk.checked) { c.checked = chk.checked; c.dispatchEvent(new Event("change", { bubbles: true })); } };
          const lab = mk("label", `display:flex;align-items:center;gap:6px;font-size:12px;color:${C.text};`); lab.append(chk, mk("span", "", "Enable Model Override (connects model / clip / vae from external nodes)"));
          box.append(sec("Model Override (every model)", lab));
        }
        box.append(rhSettingsRow({ shared: true }));
      };
      // the same rows inside each model's own Model tab are hidden: they live in Common now (Save Folder lives in OUTPUT)
      const trimPane = (key) => {
        const pane = panes[key]; if (!pane) return;
        const hit = (re) => [...pane.querySelectorAll("div,span,label")].filter((e) => e.children.length === 0 && re.test(e.textContent.trim()));
        for (const e of hit(/^Model Override|model_override \/ clip_override|^Save Folder \(inside/i)) sectionOf(e).style.display = "none";
        for (const e of hit(/^RunningHub 설정/)) e.parentElement.style.display = "none";
        for (const x of [...pane.querySelectorAll("select")].filter((x) => [...x.options].some((o) => /한국어/.test(o.text)))) sectionOf(x).style.display = "none";
      };
      // ⚙ Settings: one window, tabs  [8 models] LLM · Translation · OUTPUT · NODE SKIN.  The model / LLM / Translation / Node Skin tabs drive that model's own settings window.
      const SB_H = TAB_H;
      const sbar = mk("div", `position:absolute;left:0;right:0;top:0;height:${SB_H}px;z-index:10001;display:none;align-items:center;gap:6px;padding:3px 8px;box-sizing:border-box;background:${C.bg1};border-bottom:1px solid ${C.border};overflow:hidden;`);
      const outOv = mk("div", `position:absolute;left:0;right:0;top:${TAB_H}px;bottom:0;z-index:9999;display:none;flex-direction:column;gap:10px;padding:14px;box-sizing:border-box;background:rgba(11,11,11,0.97);overflow-y:auto;`);
      const skinOv = mk("div", `position:absolute;left:0;right:0;top:${TAB_H}px;bottom:0;z-index:9999;display:none;flex-direction:column;gap:10px;padding:14px;box-sizing:border-box;background:rgba(11,11,11,0.97);overflow-y:auto;`);
      const commonOv = mk("div", outOv.style.cssText);
      let skinMounted = false;
      root.append(sbar, outOv, skinOv, commonOv);
      const sbtn = {};
      const saveAllBtn = (key) => { const pane = panes[key]; return pane ? [...pane.querySelectorAll("button")].find((b) => isSaveBtn(b) && b.offsetParent !== null) : null; };
      const innerOpen = (key) => !!saveAllBtn(key);
      const innerClose = (key) => { const sa = saveAllBtn(key); if (sa) [...sa.parentElement.querySelectorAll("button")].filter((b) => b !== sa).pop()?.click(); };   // the ✕ / ✕ Close next to Save All
      const innerTab = (key, name) => {
        const pane = panes[key]; if (!pane) return;
        if (!innerOpen(key)) [...pane.querySelectorAll("button")].find((x) => x.title === "Settings" || x.getAttribute("aria-label") === "Settings")?.click();
        setTimeout(() => {
          const tb = [...pane.querySelectorAll("button")].find((x) => x.textContent.trim() === name && [...x.parentElement.children].some((c) => c.textContent.trim() === "LLM"));
          tb?.click();
          const bar = tb?.parentElement; if (bar) bar.style.display = "none";      // the tabs are on the strip above instead
        }, 80);
      };
      // unsaved changes: any real edit inside a model's settings window marks that model dirty until its Save is pressed
      const dirty = {};
      const askIfDirty = (cb) => {
        const key = active, outTab = sTab === "OUTPUT" && dirtyOut;
        if (!outTab && (!dirty[key] || !innerOpen(key))) { dirty[key] = false; cb(); return; }
        if (root.querySelector("[data-tj-ask]")) return;
        const name = outTab ? "OUTPUT" : (MODELS.find((m) => m.key === key)?.label || key);
        const clear = () => { if (outTab) { dirtyOut = false; outChanged.clear(); } else dirty[key] = false; };
        const doSave = () => outTab ? saveOutput() : pressSave(saveAllBtn(key));
        const ovl = mk("div", "position:absolute;left:0;right:0;top:0;bottom:0;z-index:10003;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.62);");
        ovl.dataset.tjAsk = "1";
        const box = mk("div", `min-width:340px;max-width:460px;padding:18px 20px;border-radius:12px;background:${C.bg1};border:1px solid ${BRAND};color:${C.text};display:flex;flex-direction:column;gap:12px;font-size:13px;`);
        const btn = (txt, primary, fn) => { const b = mk("button", `padding:7px 14px;border-radius:8px;cursor:pointer;font-size:12px;font-weight:${primary ? 700 : 500};border:1px solid ${primary ? BRAND : C.border};background:${primary ? BRAND : C.bg2};color:${primary ? "#fff" : C.text};`, txt); b.type = "button"; b.onclick = fn; return b; };
        const row = mk("div", "display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;");
        row.append(
          btn("Cancel", false, () => ovl.remove()),
          btn("Continue without saving", false, () => { ovl.remove(); clear(); cb(); }),
          btn("Save & continue", true, async () => { const ok = await doSave(); ovl.remove(); if (ok) { clear(); cb(); } }),   // not stored: stay, the save button says why
        );
        box.append(mk("div", "font-weight:700;font-size:14px;", "Unsaved changes"), mk("div", `color:${C.muted};line-height:1.5;`, `${name} ${outTab ? "folders" : "settings"} were changed but not saved. Save them before leaving?`), row);
        ovl.append(box); root.append(ovl);
      };
      // while the strip is open: the model's Save All becomes "Save Current Setting", its own ✕ is hidden (the strip's ✕ is the only close), edits are tracked,
      // and the window opens again after a save (the model closes it itself)
      const watchInner = () => {
        if (sbar.style.display === "none") return;
        const key = active, sa = saveAllBtn(key);
        trimPane(key);
        if (sa) {
          [...sa.parentElement.querySelectorAll("button")].filter((b) => b !== sa).forEach((b) => { b.style.display = "none"; });
          if (!sa._tjKeep) { sa._tjKeep = true; sa.addEventListener("click", async () => { if (await sa._tjSaved) dirty[key] = false; }); }
          let r = sa.parentElement; while (r && r !== panes[key] && !/absolute|fixed/.test(getComputedStyle(r).position)) r = r.parentElement;
          if (r && r !== panes[key] && !r._tjDirty) { r._tjDirty = true; const mark = (e) => { if (e.isTrusted && r.offsetParent !== null && !e.target.closest?.("[data-tj-basalt],[data-tj-thinking]")) dirty[key] = true; }; /* those two rows save by themselves */ r.addEventListener("input", mark, true); r.addEventListener("change", mark, true); }
        } else if (outOv.style.display === "none" && skinOv.style.display === "none" && commonOv.style.display === "none" && !root.querySelector("[data-tj-ask]") && (MODELS.some((m) => m.key === sTab) || sTab === "LLM" || sTab === "TRANSLATION")) {
          innerTab(key, MODELS.some((m) => m.key === sTab) ? "Model" : sTab === "LLM" ? "LLM" : "Translation");
        }
      };
      let sTab = "";
      const paintS = () => { for (const [k, b] of Object.entries(sbtn)) { const on = k === sTab; b.style.cssText = `padding:4px 11px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:${on ? 700 : 500};border:1px solid ${on ? BRAND : C.border};background:${on ? BRAND : C.bg2};color:${on ? "#fff" : C.text};flex-shrink:0;`; } };
      const sPick = (k) => {
        const prev = active;
        const isModel = MODELS.some((m) => m.key === k);
        if (((isModel && k !== active) || k === "OUTPUT" || k === "NODE SKIN" || k === "COMMON") && sbar.style.display !== "none" && ((dirty[active] && innerOpen(active)) || (sTab === "OUTPUT" && dirtyOut && k !== "OUTPUT"))) { askIfDirty(() => sPick(k)); return; }
        if (isModel && k !== active) { innerClose(prev); node._isSelect(k); }
        sTab = k; paintS();
        commonOv.style.display = "none";
        if (k === "COMMON") { innerClose(active); outOv.style.display = "none"; skinOv.style.display = "none"; buildCommon(commonOv); commonOv.style.display = "flex"; return; }
        if (k === "OUTPUT") { innerClose(active); skinOv.style.display = "none"; buildOutput(outOv); outOv.style.display = "flex"; return; }
        outOv.style.display = "none";
        if (k === "NODE SKIN") {   // the colours of this node itself (frame, title, tabs), not of one model
          innerClose(active);
          if (!skinMounted) { skinMounted = true; mountColorsPanel(skinOv, "image_studio"); }
          skinOv.style.display = "flex"; return;
        }
        skinOv.style.display = "none";
        innerTab(active, isModel ? "Model" : k === "LLM" ? "LLM" : "Translation");
      };
      for (const m of MODELS) { const b = mk("button", "", m.label); b.type = "button"; b.onclick = () => sPick(m.key); sbtn[m.key] = b; sbar.append(b); }
      for (const [k, t] of [["LLM", "LLM"], ["TRANSLATION", "Translation"], ["COMMON", "Common"], ["OUTPUT", "OUTPUT"], ["NODE SKIN", "NODE SKIN"]]) { const b = mk("button", "", t); b.type = "button"; b.onclick = () => sPick(k); sbtn[k] = b; sbar.append(b); }
      { const x = mk("button", `margin-left:auto;padding:4px 11px;border-radius:7px;cursor:pointer;font-size:12px;border:1px solid ${C.border};background:${C.bg2};color:${C.text};flex-shrink:0;`, "Close"); x.type = "button"; x.title = "Close settings"; x.onclick = () => gear.onclick(); sbar.append(x); }
      const closeSettings = () => { sbar.style.display = "none"; outOv.style.display = "none"; skinOv.style.display = "none"; commonOv.style.display = "none"; dirtyOut = false; outChanged.clear(); clearInterval(sTimer); };
      let sTimer = 0;
      gear.onclick = () => {
        ov.style.display = "none"; menu.style.display = "none";
        if (sbar.style.display !== "none") { askIfDirty(() => { innerClose(active); closeSettings(); }); return; }
        if (upOn) node._isSelect(active);     // the settings windows belong to the models
        sbar.style.display = "flex"; paintS();
        sPick(active);
        sTimer = setInterval(watchInner, 300);
      };
      const paintTabs = () => {
        assetBtn.style.cssText = `padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:${assetOn ? 700 : 500};` +
          `border:1px solid ${assetOn ? BRAND : C.border};background:${assetOn ? BRAND : C.bg2};color:${assetOn ? "#fff" : C.text};`;
        upBtn.style.cssText = `padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:700;border:1px solid ${upOn ? BRAND : C.border};background:${upOn ? BRAND : C.bg2};color:${upOn ? "#fff" : C.text};`;
        for (const m of MODELS) {
          const on = m.key === active && !assetOn && !upOn;
          buttons[m.key].style.cssText = `padding:5px 11px;border-radius:7px;cursor:pointer;font-size:12px;font-weight:${on ? 700 : 500};` +
            `border:1px solid ${on ? BRAND : C.border};background:${on ? BRAND : C.bg2};color:${on ? "#fff" : C.text};`;
        }
      };

      // Drag handle under the preview (like MiniMax H3): the preview shrinks, the prompt box below takes the height. One value for every model.
      const PV_KEY = "tj_studio_preview_h", PV_MAX = 640, PV_MIN = 220;
      const pvPanes = [];
      let pvH = Math.min(PV_MAX, Math.max(PV_MIN, Number(localStorage.getItem(PV_KEY)) || PV_MAX));
      const applyPv = () => {
        for (const { box, last, lastH, h } of pvPanes) { box.style.height = pvH + "px"; last.style.height = (lastH + PV_MAX - pvH) + "px"; h.style.top = (box.offsetTop + pvH - 10) + "px"; }
      };
      const addPreviewHandle = (pane) => {
        if (pane._pvDone) return;
        const box = [...pane.querySelectorAll("div")].find((d) => d.style.height === PV_MAX + "px" && d.style.position === "relative" && d.parentElement.children.length >= 3);
        if (!box) return;
        const last = box.parentElement.lastElementChild; const lastH = parseInt(last.style.height) || 0;
        if (!lastH) return;
        pane._pvDone = true;
        const h = mk("div", "position:absolute;left:0;right:0;height:10px;cursor:ns-resize;z-index:7;display:flex;align-items:center;justify-content:center;");
        h.title = "Drag to resize the preview";
        const grip = mk("div", "width:40px;height:3px;border-radius:2px;background:rgba(255,255,255,0.35);pointer-events:none;");
        h.append(grip);
        h.onmouseenter = () => { grip.style.background = BRAND; }; h.onmouseleave = () => { grip.style.background = "rgba(255,255,255,0.35)"; };
        h.addEventListener("pointerdown", (e) => {
          e.preventDefault(); h.setPointerCapture(e.pointerId);
          const y0 = e.clientY, h0 = pvH; let ended = false;
          const mv = (ev) => { if (ev.buttons === 0) { up(); return; } pvH = Math.min(PV_MAX, Math.max(PV_MIN, h0 + (ev.clientY - y0) / (window.comfyAPI?.app?.app?.canvas?.ds?.scale || 1))); applyPv(); };
          const up = () => { if (ended) return; ended = true; try { h.releasePointerCapture(e.pointerId); } catch {} h.removeEventListener("pointermove", mv); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up); h.removeEventListener("lostpointercapture", up); window.removeEventListener("pointermove", mv, true); window.removeEventListener("pointerup", up, true); try { localStorage.setItem(PV_KEY, String(pvH)); } catch {} };
          h.addEventListener("pointermove", mv); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up); h.addEventListener("lostpointercapture", up);
          window.addEventListener("pointermove", mv, true); window.addEventListener("pointerup", up, true);
        });
        box.parentElement.style.position = "relative"; box.parentElement.append(h); pvPanes.push({ pane, box, last, lastH, h }); applyPv();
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
        addPreviewHandle(pane);
        restoreNodeState(sub);
      };

      node._isSelect = (key) => {
        const m = MODELS.find((x) => x.key === key); if (!m) return;
        mount(m);
        for (const ms of [0, 600, 1500]) setTimeout(() => { addPreviewHandle(panes[key]); trimPane(key); [...panes[key].querySelectorAll("button")].filter((x) => (x.title === "Settings" || x.title === FREE_TITLE) && !x.closest("[data-tj-studio-settings]")).forEach((x) => { x.style.display = "none"; }); [...panes[key].querySelectorAll("div")].filter((d) => /^Output:/.test(d.textContent.trim()) && d.children.length <= 4 && d.parentElement?.style.height === "32px").forEach((d) => { d.style.marginLeft = "auto"; }); if (!panes[key]._sendDone && placeSend(panes[key])) panes[key]._sendDone = true; }, ms);
        for (const k of Object.keys(panes)) panes[k].style.display = k === key ? "block" : "none";
        hideAsset(); hideUp(); active = key; paintTabs(); ov.style.display = "none"; menu.style.display = "none";
        try { localStorage.setItem(TAB_KEY, key); } catch {}
        const w = node.widgets?.find((x) => x.name === TAB_KEY); if (w) w.value = key;
        node._isFit();
      };
      node._isFit = () => {
        const extra = node._isSubs[active] ? (node._isSubs[active]._extraH || 0) : 0;
        const size = [OUTER_W, OUTER_H + extra];
        if (node.size[0] !== size[0] || node.size[1] !== size[1]) node.size = size;
      };

      // One generation at a time for the whole node: while one model generates, every other model's Generate is locked.
      // (Not via .disabled on the others: Z-Image reads its own button's disabled state as "I am generating".)
      const genOf = (key) => {
        const pane = panes[key]; if (!pane) return null;
        if (!pane._genBtn) pane._genBtn = key === UP.key ? upTab.genBtn : [...pane.querySelectorAll("button")].find((b) => b.textContent.trim() === "▶ Generate") || null;
        return pane._genBtn;
      };
      const RUNNERS = [...MODELS, UP];      // everything with a Generate button: the models and the UPSCALE tab
      const idleText = (key) => (key === UP.key ? "▶ Upscale" : "▶ Generate");
      const busyModel = () => RUNNERS.find((m) => { const b = genOf(m.key); return b && b.disabled && b.textContent.trim() !== idleText(m.key); });
      const syncGen = () => {
        const busy = busyModel();
        for (const m of RUNNERS) {
          const b = genOf(m.key); if (!b) continue;
          if (busy && busy.key !== m.key) {
            const text = `⏳ ${busy.label} generating…`;
            if (b.textContent !== text) b.textContent = text;
            b.dataset.tjLocked = "1"; b.style.opacity = "0.5"; b.style.cursor = "not-allowed";
          } else if (b.dataset.tjLocked) {
            delete b.dataset.tjLocked; b.textContent = idleText(m.key); b.style.opacity = ""; b.style.cursor = "pointer";
          }
        }
      };
      root.addEventListener("click", (e) => {
        const b = e.target.closest?.("button"); if (!b) return;
        const mine = RUNNERS.find((m) => genOf(m.key) === b); if (!mine) return;
        const busy = busyModel();
        if (busy && busy.key !== mine.key) { e.preventDefault(); e.stopPropagation(); syncGen(); }
      }, true);
      node._isLockTimer = setInterval(syncGen, 250);
      // Next Gen: one queue for every model (the model's own Generate runs each entry)
      node._isQueue = createStudioQueue({ node, models: RUNNERS, C, BRAND, mount: (k) => (k === UP.key ? mountUp() : mount(MODELS.find((m) => m.key === k))), paneOf: (k) => panes[k], genOf, busy: busyModel, syncGen, previewOf: (k) => (k === UP.key ? upTab?.previewBox : pvPanes.find((v) => v.pane === panes[k])?.box) });

      node.addDOMWidget("image_studio_ui", "div", root, { serialize: false, computeSize: () => [UI_W, UI_H + (node._isSubs[active]?._extraH || 0)] });
      const first = savedTab();
      node._isSelect(MODELS.some((m) => m.key === first) ? first : "krea2");
      if (first === UP.key) showUp();
    };
  },
});
