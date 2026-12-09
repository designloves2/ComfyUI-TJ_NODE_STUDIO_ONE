// one_node_image_studio.js — Image Studio ONE (TJ): every image model in one node.
// A tab bar picks the model; the model's own ONE STUDIO UI (the same code the single nodes run) is mounted under it the
// first time its tab is opened. Each model keeps its own settings (its own localStorage key and config file), and its
// state rides in its own hidden widget (tj_state_<model>), so nothing is shared between models except the node.
// The single nodes stay as they are.
import { app } from "../../scripts/app.js";
import { C, BRAND } from "./krea2/core_krea2.js";
import { restoreNodeState } from "./shared/node_state.js";
import { labelPipeInput } from "./shared/promptdb_pipe.js";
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
        active = key; paintTabs();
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
