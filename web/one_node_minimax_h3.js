// one_node_minimax_h3.js — MiniMax H3 ONE STUDIO (TJ)
//
// Video + audio in one node, with a clip relay loop: a long prompt is rendered as N
// short clips (the model's frame grid caps clip length), each clip is saved on its own,
// and the run ends with a stitched file.
//
// The relay runs here in the frontend, one `queuePrompt` per clip — the same pattern the
// other ONE STUDIO nodes use. ComfyUI keeps models resident between prompts, so the clip
// boundary is only a VRAM reset because we ask for one: `unloadBetweenClips` frees between
// clips, and the run always frees once it finishes.
//
// While a clip samples, ModelPreviewOverrideKJ streams decoded frames over the
// `kj_preview_override` socket event tagged with this node's id — they are painted into
// the preview box below, so the user watches the video form instead of a spinner.
import { rhLock } from "./shared/runninghub_image.js";
import { applyGrain, createGrainControl } from "./shared/film_grain.js";
import { iconSwitch, switchStrip } from "./shared/switch_strip.js";
import { codecOf, codecAvailable, codecBlocked, expandForCodec, CODEC_NODES } from "./minimax/codecopsd.js";
import { newId, queueStore, serverAlive, waitIdle, watchRestart, resumeChip, hoverLift } from "./shared/gen_queue.js";
import { assetRegisterButton } from "./shared/asset_register.js";
import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";
import "./shared/llm_live.js";
import {
  C, BRAND, NODE_W, PREVIEW_SIZE, LEFT_W, PAD, SUBFOLDER, TEMP_PREVIEW_SUBFOLDER,
  TAOMATE_MAX_MP, el, clear, loadState, saveState, lastUsedAt, defaultState, randomSeed,
  CLIP_LENGTHS, ASPECTS, UPSCALE_MODES, FLASHVSR_MODELS, FLASHVSR_MODES, RECAVSR_COLOR_FIX, RECAVSR_DECODERS, RECAVSR_KERNELS, RECAVSR_ENCODERS, SAMPLERS, SCHEDULERS,
  TURBO_MODES, ATTN_BACKENDS, ATTN_FORWARDS, BLOCK_CACHES, H3_OPTIMIZERS, FBC_MODES,
  attnBlockedReason, attnForwardBlockedReason, attnForwardOverlapNote, blockCacheBlockedReason,
  h3OptimizerBlockedReason, h3OptimizerOverlapNote,
  effectiveTurbo, effectiveSteps, hiresActive, hiresSizes, hiresMp, hiresMpTyped, hiresSplitStep, hiresTotalSteps, hiresHighSteps, sizeForMp, ppH3State, ppH3Kind, PP_H3_UP_MODELS, tiledTileCount, migrateLegacyAccel,
  continuityModesFor, generationModesFor, configIssues, ltxUpscaleReady, ltxUpscaleMissing,
  faceRefineReady, faceRefineMissing, postprocessReady, IMAGE_GEN_MODES, imageGenSubModeReady,
  CHARSHEET_PROMPT_TEMPLATE,
  clipPlan, formatDuration, formatClock, framesToSeconds, alignFrameCount, FPS, ONE_TAKE_OVERLAP_FRAMES, resolveResolution,
  parseBrief, groupShots, composeClipPrompt, composeStitchedPrompt,
  turboLoraForMode, pddFileForMode, clipAssets, flLibrarySource, clipFramesFor, clipSecondsFor, normalizeAssetRef, explainGenerationError,
  promptText, promptFirstFrame, promptEnabled, activePrompts, buildAgentJob,
} from "./minimax/core_minimax.js";
import { downloadAgentJob, agentStamp } from "./shared/agent_job.js";
import { attachPanZoom } from "./shared/pan_zoom.js";
import { panel, label, button, select, loraSelect, numberField, slider, row, col, modeBar, iconBtn, openVideoFullscreen, openFullscreen }
  from "./klein/ui_common.js";
import {
  queuePrompt, waitForHistory, historyEntry, fixAudioSuffixes, interrupt, freeMemory, setLastResult, stitchClips, getVideoInfo,
  copyOutputToInput, getNodeAvailability, getModels, saveMeta, pickChainFrame, getLoraTriggers, deleteImage,
  getMediaFiles, uploadMedia, getVramStats, listVideos,
  saveConfig, analyzeImagesNative, analyzeImagesOpenRouter, writeBriefNative, writeBriefOpenRouter, getMediaInfo,
  listPromptSets, getPromptSet, getClipLastFrame, analyzeImageLlama, writeBriefLlama,
  analyzeImagesCustom, writeBriefCustom,
} from "./minimax/api_minimax.js";
import { buildClipGraph, buildLtxUpscaleGraph, buildFaceRefineGraph, buildPostprocessGraph, buildImageGenGraph, buildOfficialImageGraph,
  buildCharacterSheetVideoGraph, buildCharacterSheetGridGraph, CHARSHEET_DEFAULT_FRAME_INDICES, CHARSHEET_FRAMES,
  NODE_IDS, previewNodeKey, TAOMATE_NODES, taomateParamsFromState } from "./minimax/graph_builder_minimax.js";
import { PIPELINE_PRESETS, allPresets, captureAxes, matchPreset, applyPreset } from "./minimax/presets_minimax.js";
import { createPresetDialogs } from "./minimax/ui_presets_minimax.js";
import { createSettingsOverlay } from "./minimax/ui_app_settings_minimax.js";
import { mountImagePanel, imageSlot } from "./minimax/ui_images_minimax.js";
import { attachLLMPanel } from "./shared/llm_panel.js";
import { mountAssetBrowser } from "./shared/reflib_browser.js";
import { assetRefActive } from "./shared/reflib_refpanel.js";
import { libraryRefFor, libraryContextCached } from "./shared/reflib_llm.js";
import { attachAtComplete } from "./shared/reflib_at.js";
import { createImagePromptEdit, imageLibraryRef, imageRefCount, resolveLibraryRefs } from "./minimax/ui_image_prompt_edit_minimax.js";
import { mountLibraryRefs, emptyAssetRef, sourceToggle } from "./shared/reflib_refpanel.js";
import { createPromptEditOverlay } from "./minimax/ui_prompt_edit_minimax.js";
import { createTemplateOverlay } from "./klein/ui_prompt_templates.js";
import { createCameraControl } from "./shared/camera_control.js";
import { reflib } from "./shared/reflib_api.js";
import { mountPromptButtons } from "./shared/prompt_header.js";
import { normalizeRefMod, refModAvailable, refModNames, listRefMods, tokensOf, REFMOD_MAX_SLOTS, REFMOD_REPO } from "./minimax/refmod.js";
import { createCommonPromptOverlay } from "./minimax/ui_common_prompt_minimax.js";
import { rhConfig, rhRun, rhCancel, rhReset, rhSetEnabled, rhLocalReason, rhBusy, RH_LOCAL, RH_NA, rhGpu, rhSetGpu, rhCoins, rhLabel, rhHasKey } from "./minimax/runninghub.js";
import { createGalleryOverlay } from "./minimax/ui_gallery_minimax.js";
import { createImageGalleryOverlay } from "./minimax/ui_gallery_minimax_images.js";
import { resolvePipeOverrides, applyOverridesTemp } from "./shared/promptdb_pipe.js";
import { attachNodeState, restoreNodeState } from "./shared/node_state.js";
import { attachBilingual } from "./shared/bilingual_ui.js";
import { ensureEnglish, fieldNeedsEnglish, fieldSetBoth } from "./shared/bilingual.js";
import { getUseKo } from "./shared/ko_setting.js";
import { translateLlm } from "./shared/translate_config.js";
import { h3ProtectWords } from "./minimax/translate_minimax.js";
import { createNodeFullscreen } from "./shared/node_fullscreen.js";
import { openAudioGalleryPicker } from "./shared/ui_audio_gallery_picker.js";
import { fullscreenOverlay } from "./shared/fullscreen_overlay.js";

// ── Layout ────────────────────────────────────────────────────────────────────
const TOPBAR_H   = 40;
const BOTTOM_PAD = 20;
const STATUS_H   = 46;
const PROMPT_H   = 190;   // the strip scrolls; the fields inside it are the tall part. +40 over the old 150 so the node is 1310 x 1034 like the other ONE STUDIO nodes
const RIGHT_H    = PREVIEW_SIZE + PAD + STATUS_H + PAD + PROMPT_H;
const ROOT_H     = PAD + TOPBAR_H + PAD + RIGHT_H + BOTTOM_PAD;
const NODE_H     = ROOT_H + 30;
const NODE_MW    = NODE_W + 30;
const NODE_MH    = NODE_H + 40;

app.registerExtension({
  name: "TJ.MiniMaxH3ONE.v1",

  async beforeRegisterNodeDef(nodeType, nodeData) {
    if (nodeData.name !== "MiniMaxH3OneTJNode") return;

    nodeType.prototype.onNodeCreated = function () {
      this.color       = BRAND;
      this.bgcolor     = C.bg0;
      this.title_color = "#ffffff";
      this.resizable   = false;
      this.size        = [NODE_MW, NODE_MH];
      this._buildUI();
    };
    // Runs after the workflow's widgets_values have been applied, which is the first
    // moment the stored state is readable. A node dropped fresh has none, and keeps the
    // values it inherited from the browser.
    nodeType.prototype.onConfigure = function () {
      this.size = [NODE_MW, NODE_MH];
      // The node was already seeded with the settings last used in this browser.
      // Only let the workflow's own copy replace them if it is the newer of the two,
      // so reopening an older file does not undo everything configured since.
      restoreNodeState(this, { preferNewerThan: lastUsedAt() });
    };
    nodeType.prototype.onResize    = function () { this.size = [NODE_MW, NODE_MH]; };
    nodeType.prototype.getSlotMenuOptions = function () { return []; };

    nodeType.prototype._buildUI = function () {
      const self  = this;
      // Seeded from the last settings used in this browser, so a freshly dropped node
      // starts where the user left off. A node loaded from a saved workflow overwrites
      // this from its own stored copy in onConfigure.
      const state = defaultState(loadState());
      // A node saved before the pipeline was split into separate axes still carries the
      // old single `accelMode`; fold it into the new fields before anything renders.
      migrateLegacyAccel(state);

      // The settings ride along in the workflow — see web/shared/node_state.js.
      const persist = attachNodeState(self, {
        state, save: saveState,
        normalize: (raw) => { const s = defaultState(raw); migrateLegacyAccel(s); return s; },
        rerender: () => self._mmh3Repaint?.(),
      });
      // Install-level defaults — beyond the per-node/per-workflow `persist()`, these also
      // round-trip through the shared backend config (saveConfig/getConfig), so a freshly
      // dropped node (or one on a different workflow) starts with the *last value used
      // anywhere*, not just "unset". Same mechanism the main pipeline's own turboLora/
      // turboLoraReference already use.
      const rememberLora = (patch) => { persist(); saveConfig(patch).catch(() => {}); };

      if (!document.getElementById("mmh3-styles")) {
        const s = document.createElement("style"); s.id = "mmh3-styles";
        s.textContent = `@keyframes mmh3-spin{to{transform:rotate(360deg)}}`
          + `.mmh3-lp::-webkit-scrollbar{width:5px}.mmh3-lp::-webkit-scrollbar-track{background:transparent}`
          + `.mmh3-lp::-webkit-scrollbar-thumb{background:${C.border};border-radius:3px}`
          // Plain accent-color on a range input renders a large native thumb in this
          // Chromium build — fine at web-app width, but it swallows the whole track in the
          // node's ~276px panel. Pin it to a small circle instead.
          + `.mmh3-seek{-webkit-appearance:none;appearance:none;height:4px;background:${C.border};border-radius:2px;}`
          + `.mmh3-seek::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;border-radius:50%;background:${BRAND};cursor:pointer;}`
          + `.mmh3-seek::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:${BRAND};border:none;cursor:pointer;}`;
        document.head.appendChild(s);
      }

      const ctx = {
        persist, rootEl: null, showPopup: null, availability: {}, availableModels: null,
        refreshPlan: null, _rerenderImages: null,
        // the prompt editor sizes its brief to the run's real shape
        currentPlan: () => currentPlan(),
        // gallery → editor: put a saved clip's prompt back the way it was written
        reusePrompt: null,
        // Settings changed a model — the mode pills and continuity list gate on it
        refreshModes: null,
      };

      // ── root ────────────────────────────────────────────────────────────────
      const root = el("div", { style: {
        width: `${NODE_W}px`, height: `${ROOT_H}px`, boxSizing: "border-box",
        position: "relative", overflow: "hidden",
        background: C.bg0, borderRadius: "8px",
        padding: `${PAD}px ${PAD}px ${BOTTOM_PAD}px ${PAD}px`,
        color: C.text, fontFamily: "'Segoe UI',sans-serif",
      }});
      ctx.rootEl = root;
      root.dataset.tjNode = "minimax_h3";

      let popTimer;
      function showPopup(msg, isError = true) {
        let pop = root.querySelector(".mmh3-pop");
        if (!pop) {
          pop = el("div", { style: {
            position: "absolute", bottom: "30px", left: "50%", transform: "translateX(-50%)",
            background: C.bg2, border: `1px solid ${C.border}`, borderRadius: "6px",
            padding: "6px 14px", fontSize: "11px", color: C.text, zIndex: "10001",
            maxWidth: "80%", textAlign: "center", pointerEvents: "none", transition: "opacity .3s",
          }});
          pop.className = "mmh3-pop"; root.appendChild(pop);
        }
        pop.textContent = msg;
        pop.style.color = isError ? C.err : BRAND;
        pop.style.opacity = "1";
        clearTimeout(popTimer);
        popTimer = setTimeout(() => { pop.style.opacity = "0"; }, 4000);
      }
      ctx.showPopup = showPopup;

      // ── topbar ──────────────────────────────────────────────────────────────
      const topBar = el("div", { style: { display: "flex", alignItems: "center", gap: "6px", height: `${TOPBAR_H}px`, marginBottom: `${PAD}px`, flexShrink: "0" } });
      const pillsWrap = el("div", { style: { flex: "1" } });
      // Sits between the mode pills and the icon buttons: what Settings still needs
      // before a run can work. Clicking it opens Settings at the problem.
      const warnTag = el("div", { style: {
        display: "none", alignItems: "center", gap: "5px", cursor: "pointer",
        fontSize: "11px", color: C.warn, background: "rgba(255,179,71,0.12)",
        border: `1px solid ${C.warn}`, borderRadius: "6px", padding: "4px 9px",
        maxWidth: "360px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
      }});
      warnTag.addEventListener("click", () => settingsOv?.show());

      let assetView = false;        // Asset tab showing instead of the generation screen
      function renderPills() {
        clear(pillsWrap);
        const modes = generationModesFor(state);
        // Never sit on a mode whose model is missing — move to one that works.
        if (!modes.find(m => m.key === state.generationMode)?.enabled) {
          const first = modes.find(m => m.enabled);
          if (first) { state.generationMode = first.key; persist(); }
        }
        // The Asset tab is a view, not a generation mode: state.generationMode keeps the mode
        // the node will run, so leaving the tab returns to it unchanged.
        const assetTab = { key: "assets", label: "Asset", enabled: true, hint: "Reference asset library" };
        pillsWrap.appendChild(modeBar([assetTab, ...modes], assetView ? "assets" : state.generationMode, key => {
          if (key === "assets") { setAssetView(true); renderPills(); return; }
          setAssetView(false);
          state.generationMode = key;
          // Turbo isn't offered in Reference mode, so don't leave it selected there.
          persist(); renderPills(); renderLeft(); renderPrompts();
          restoreModeResult();
        }));

        const issues = configIssues(state);
        const off = modes.filter(m => !m.enabled).map(m => m.label);
        const parts = [];
        if (issues.length) parts.push(`Settings needs ${issues.join(", ")}`);
        else if (off.length) parts.push(`${off.join(" / ")} unavailable — UNET not set`);
        if (parts.length) {
          clear(warnTag);
          warnTag.append(el("span", { text: "⚠" }), el("span", { text: parts.join(" · ") }));
          warnTag.title = `${parts.join("\n")}\n\nClick to open Settings.`;
          warnTag.style.display = "flex";
        } else {
          warnTag.style.display = "none";
        }
      }
      let settingsOv, helpOv, promptEditOv, galleryOv, imageGalleryOv, commonOv, presetDlgs;
      topBar.appendChild(pillsWrap);
      topBar.appendChild(warnTag);
      topBar.appendChild(iconBtn("🗑", "Unload models / free VRAM", async () => {
        await freeMemory(); showPopup("VRAM freed.", false);
      }));
      topBar.appendChild(iconBtn("⚙", "Settings", () => settingsOv?.show()));
      topBar.appendChild(iconBtn("🖼", "Gallery — clips and stitched videos", () => galleryOv?.show()));
      topBar.appendChild(iconBtn("🎨", "Image Gallery — Image Generator's own outputs", () => imageGalleryOv?.show()));
      // Fills the monitor with this node alone, scaled but proportional. The button is the
      // only way back out, and it inverts to white-on-black while the view is open so the
      // mode is obvious at a glance.
      // `fsBtn` further down is the preview player's own fullscreen control — this one is
      // the node's, so it needs its own name.
      const nodeFsBtn = iconBtn("⛶", "Fullscreen this node", () => fullscreen.toggle());
      const nodeFsIdle = { fg: nodeFsBtn.style.color, bd: nodeFsBtn.style.border };
      const paintFsBtn = (open) => {
        nodeFsBtn.style.background = open ? "#ffffff" : "";
        nodeFsBtn.style.color      = open ? "#000000" : nodeFsIdle.fg;
        nodeFsBtn.style.border     = open ? "1px solid #ffffff" : nodeFsIdle.bd;
      };
      const fullscreen = createNodeFullscreen(root, NODE_W, ROOT_H, (open) => {
        paintFsBtn(open);
        nodeFsBtn.title = open ? "Exit fullscreen" : "Fullscreen this node";
      });
      // iconBtn assigns `style.background` directly on hover in and out, and a later
      // inline assignment beats an earlier one whatever its priority — so the white had to
      // be re-applied after those handlers rather than declared harder than them. These
      // run second because they are registered second.
      nodeFsBtn.addEventListener("mouseenter", () => { if (fullscreen.isOpen()) paintFsBtn(true); });
      nodeFsBtn.addEventListener("mouseleave", () => { if (fullscreen.isOpen()) paintFsBtn(true); });
      topBar.appendChild(nodeFsBtn);
      topBar.appendChild(iconBtn("?", "Help", () => helpOv?.show()));
      root.appendChild(topBar);

      // ── dependency banner ───────────────────────────────────────────────────
      // ComfyUI-Manager installs this pack's Python requirements but not the other
      // node packs it depends on. When some are missing the node still loads, so a
      // startup console line is easy to miss — this strip stays on the node face
      // until the user runs the installer (or dismisses it for the session).
      let depDismissed = false;
      const depBanner = el("div", { style: {
        display: "none", flexDirection: "column", gap: "4px", flexShrink: "0",
        marginBottom: `${PAD}px`, padding: "8px 10px", borderRadius: "8px",
        fontSize: "11px", lineHeight: "1.5",
      }});
      function renderDepBanner(av) {
        const mc = (av?.missing_core || []), mo = (av?.missing_optional || []);
        if (depDismissed || (!mc.length && !mo.length)) { depBanner.style.display = "none"; return; }
        const dir = av.install_dir || "the package folder";
        const isCore = mc.length > 0;
        depBanner.style.background = isCore ? "rgba(255,90,90,0.12)" : "rgba(255,179,71,0.12)";
        depBanner.style.border = `1px solid ${isCore ? "#ff5a5a" : C.warn}`;
        depBanner.style.color = isCore ? "#ff8a8a" : C.warn;
        clear(depBanner);

        const head = el("div", { style: { display: "flex", alignItems: "center", gap: "6px" } });
        head.appendChild(el("span", { text: isCore
          ? `⚠ Required node packs missing — this node cannot render (${mc.length}).`
          : `⚠ ${mo.length} optional node pack${mo.length > 1 ? "s" : ""} not installed — the matching features stay off.` ,
          style: { flex: "1", fontWeight: "700" } }));
        const x = el("span", { text: "Close", title: "Dismiss until reload", style: { cursor: "pointer", padding: "0 4px" } });
        x.addEventListener("click", () => { depDismissed = true; depBanner.style.display = "none"; });
        head.appendChild(x);
        depBanner.appendChild(head);

        if (isCore) depBanner.appendChild(el("div", {
          text: mc.join(", "),
          style: { opacity: "0.9", wordBreak: "break-word" } }));

        depBanner.appendChild(el("div", {
          html: "Fix — run one of these once, then restart ComfyUI:",
          style: { marginTop: "2px", color: C.text } }));

        const winCmd = `${dir}\\${av.install_script_win || "install_requirements.bat"}`;
        const nixCmd = `${dir}/${av.install_script_nix || "install_requirements.sh"}`;
        for (const [os, line] of [["Windows", winCmd], ["Mac / Linux", nixCmd]]) {
          const rowEl = el("div", { style: { display: "flex", alignItems: "stretch", gap: "5px", marginTop: "3px" } });
          rowEl.appendChild(el("code", { text: line, style: {
            flex: "1", fontFamily: "ui-monospace, Consolas, monospace", fontSize: "10.5px",
            background: C.bg2, border: `1px solid ${C.border}`, borderRadius: "6px",
            padding: "5px 8px", color: C.text, userSelect: "text", whiteSpace: "pre-wrap", wordBreak: "break-all",
          }}));
          const copyBtn = el("button", { type: "button", text: "⧉ Copy", title: `Copy the ${os} path`, style: {
            flexShrink: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "10px", fontWeight: "700",
            border: `1px solid ${C.border}`, borderRadius: "6px", background: C.bg2, color: C.text, padding: "0 9px",
          }});
          copyBtn.addEventListener("click", async () => {
            try { await navigator.clipboard.writeText(line); }
            catch { const t = el("textarea"); t.value = line; document.body.appendChild(t); t.select();
              try { document.execCommand("copy"); } catch {} t.remove(); }
            copyBtn.textContent = "✓ Copied";
            setTimeout(() => { copyBtn.textContent = "⧉ Copy"; }, 1500);
            showPopup("Path copied. Run this script from a terminal, then restart ComfyUI.", false);
          });
          rowEl.appendChild(copyBtn);
          depBanner.appendChild(rowEl);
        }

        depBanner.appendChild(el("div", {
          text: "Run the script for your OS from a terminal, then restart ComfyUI. "
            + "Details: Settings ⚙ → Third-party pack status.",
          style: { color: C.muted, fontSize: "10px", marginTop: "3px" } }));

        depBanner.style.display = "flex";
      }
      root.appendChild(depBanner);

      // ── main row ────────────────────────────────────────────────────────────
      const mainRow   = el("div", { style: { display: "flex", gap: `${PAD}px`, height: `${RIGHT_H}px`, flexShrink: "0" } });
      const leftOuter = el("div", { style: { width: `${LEFT_W}px`, flexShrink: "0", height: `${RIGHT_H}px`, display: "flex", flexDirection: "column" } });
      const leftPanel = el("div", { style: { flex: "1", overflowY: "auto", overflowX: "hidden", display: "flex", flexDirection: "column", gap: "6px" } });
      leftPanel.className = "mmh3-lp";
      leftOuter.appendChild(leftPanel);
      const rightPanel = el("div", { style: { flex: "1", minWidth: `${PREVIEW_SIZE}px`, display: "flex", flexDirection: "column", gap: `${PAD}px`, height: `${RIGHT_H}px` } });

      // ══ LIVE PREVIEW ════════════════════════════════════════════════════════
      // Frames arrive as base64 over `kj_preview_override`; mp4 when preview_frames > 1.
      const previewBox = el("div", { style: {
        width: "100%", height: `${PREVIEW_SIZE}px`, flexShrink: "0", background: "#000",
        borderRadius: "8px", border: `1px solid ${C.border}`, position: "relative",
        display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden",
      }});
      const placeholder = el("div", { style: { color: C.muted, fontSize: "12px", textAlign: "center", lineHeight: "1.7" } });
      placeholder.innerHTML = "▶ Generate to render the first clip<br><span style='font-size:10px'>live sampling frames appear here</span>";
      // Face Refine's model-load + detection/tracking pass (H3FaceSelect/H3FaceTrackCrop)
      // runs BEFORE sampling starts and streams no live-preview frames of its own — from the
      // frontend it's just silent time, with only the small left-aligned status-strip text
      // saying so. That read as "is it even doing anything?", so this sits centered and
      // large in the preview box for that whole stretch. Kept generic ("Preparing
      // generation…", not "Detecting faces…") because that stretch also covers plain model
      // loading, not just face tracking — a user seeing "detecting faces" while the model is
      // still loading assumed it belonged only inside the Pick Faces popup. Hidden the
      // moment ANY real sampling activity appears — either the numeric step-progress
      // callback (runFaceRefine's prog()) or a live preview frame (showPreviewFrame()),
      // since a preview frame can arrive over its own websocket message ahead of the first
      // progress callback and previously left the banner showing next to the image.
      // Both banners below sit on their own full-cover layer over whatever is already in
      // the preview box (a finished clip's resultVid included) — previewBox is a flex
      // container, so a plain block/text child of it competes for row space with
      // whatever ELSE is visible there and gets squeezed to one side the moment a video
      // becomes visible next to it (reported: text centered while nothing was playing,
      // then shoved left once the preview video loaded in). `position:absolute; inset:0`
      // takes them out of that flex flow entirely, and the dim background is what makes
      // this read as a real "busy" overlay rather than another sibling on the canvas.
      const frDetectBanner = el("div", { text: "⏳ Preparing generation…", style: {
        display: "none", position: "absolute", inset: "0", zIndex: "5",
        alignItems: "center", justifyContent: "center", textAlign: "center",
        background: "rgba(0,0,0,0.6)", padding: "0 16px",
        color: "#b57bff", fontSize: "18px", fontWeight: "700",
        textShadow: "0 0 12px rgba(181,123,255,0.5)",
      }});
      // FlashVSR runs no live sampling preview of its own either — it's a tiled
      // post-process pass over the already-sampled frames, minutes long, with the same
      // "is it doing anything?" problem frDetectBanner solves for Face Refine's
      // detection stretch. Same pattern, own color/text/glyph so the two aren't confused.
      const fvsrBanner = el("div", { text: "◮ FlashVSR upscaling… please wait — no live preview for this pass", style: {
        display: "none", position: "absolute", inset: "0", zIndex: "5",
        alignItems: "center", justifyContent: "center", textAlign: "center",
        background: "rgba(0,0,0,0.6)", padding: "0 16px",
        color: "#e0a530", fontSize: "16px", fontWeight: "700",
        textShadow: "0 0 12px rgba(224,165,48,0.5)",
      }});
      // 7+1: the last step runs on a second sampler with no live preview of its own, so the
      // preview freezes on the 7th step's frame — this says why, same layer as the banners above.
      const hiresBanner = el("div", { text: "Upscaling in progress...", style: {
        display: "none", position: "absolute", inset: "0", zIndex: "5",
        alignItems: "center", justifyContent: "center", textAlign: "center",
        background: "rgba(0,0,0,0.6)", padding: "0 16px",
        color: "#ffd84a", fontSize: "24px", fontWeight: "700",
        textShadow: "0 0 12px rgba(255,216,74,0.5)",
      }});
      // Postprocess and Image Generator have no live per-step sampling preview of their
      // own either (Postprocess is a fixed video-effects chain; Image Generator's H3
      // sampling is too short at 8 frames to bother streaming) — same "is it doing
      // anything?" gap frDetectBanner/fvsrBanner solve above, generic enough for both
      // (busyBanner.textContent is set per call instead of a fixed string per mode).
      const busyBanner = el("div", { style: {
        display: "none", position: "absolute", inset: "0", zIndex: "5",
        alignItems: "center", justifyContent: "center", textAlign: "center",
        background: "rgba(0,0,0,0.6)", padding: "0 16px",
        color: "#b57bff", fontSize: "16px", fontWeight: "700",
        textShadow: "0 0 12px rgba(181,123,255,0.5)",
      }});
      // The source clip's first frame behind the banner, so a long wait does not look like an empty screen.
      const busyBackdrop = el("video", { muted: true, playsInline: true, preload: "metadata", style: {
        display: "none", position: "absolute", inset: "0", width: "100%", height: "100%",
        objectFit: "contain", background: "#000", zIndex: "4",
      }});
      function showBusyBanner(text, backdropFile = "") {
        busyBanner.textContent = text; busyBanner.style.display = "flex";
        if (backdropFile) {
          busyBackdrop.src = `/view?filename=${encodeURIComponent(backdropFile)}&type=input#t=0.1`;
          busyBackdrop.style.display = "block";
        }
      }
      function hideBusyBanner() {
        busyBanner.style.display = "none";
        busyBackdrop.style.display = "none"; busyBackdrop.removeAttribute("src");
      }
      // width/height 100% (not max-*) so a small latent preview is scaled UP to fill the
      // box on its long edge; object-fit keeps the aspect ratio.
      const FIT = { width: "100%", height: "100%", objectFit: "contain", display: "none" };
      const previewImg = el("img", { style: { ...FIT, imageRendering: "auto" } });
      const previewVid = el("video", { autoplay: "", loop: "", muted: "", playsinline: "", style: { ...FIT } });
      previewVid.muted = true;
      const resultVid  = el("video", { controls: "", loop: "", playsinline: "", style: { ...FIT } });

      // corner badge: LIVE while sampling, CLIP n/N when showing a finished clip
      const badge = el("div", { style: {
        position: "absolute", top: "8px", left: "8px", zIndex: "6",
        background: "rgba(0,0,0,0.7)", color: "#fff", borderRadius: "10px",
        padding: "3px 10px", fontSize: "10px", fontWeight: "700", letterSpacing: "0.05em", display: "none",
      }});
      const fsBtn = el("button", { type: "button", text: "⛶", title: "Fullscreen", style: {
        position: "absolute", top: "6px", right: "6px", zIndex: "6", background: "rgba(0,0,0,0.65)",
        color: "#fff", border: "none", borderRadius: "4px", width: "22px", height: "22px",
        cursor: "pointer", fontSize: "12px", padding: "0", display: "none",
      }});
      // Only meaningful for a post-process mode (Face Refine today) — there is an "Original"
      // to compare against. Sits left of fsBtn, same show/hide lifecycle.
      const compareBtn = el("button", { type: "button", text: "◐", title: "Compare with original", style: {
        position: "absolute", top: "6px", right: "6px", zIndex: "6", background: "rgba(0,0,0,0.65)",
        color: "#fff", border: "none", borderRadius: "4px", width: "22px", height: "22px",
        cursor: "pointer", fontSize: "12px", padding: "0", display: "none",
      }});
      // Image Generator → Reference to Image: hand the finished T2I picture to R2I as a reference (shown only on a final T2I result)
      const sendR2iBtn = el("button", { type: "button", text: "➡ Send to R2I", title: "Use this picture as a reference image in Reference to Image", style: {
        position: "absolute", bottom: "8px", right: "8px", zIndex: "6", background: BRAND, color: "#fff", border: "none",
        borderRadius: "5px", padding: "5px 10px", cursor: "pointer", fontSize: "11px", fontWeight: "700", display: "none",
      }});
      sendR2iBtn.setAttribute("data-pz-ignore", "");
      let lastImgOut = null;   // { filename, subfolder, type } of the last final Image Generator result
      // Any finished Image Generator result can go straight into the Asset Library
      const assetBtn = assetRegisterButton(() => lastImgOut && { url: previewImg.src, filename: lastImgOut.filename },
        { position: "absolute", bottom: "8px", left: "8px", zIndex: "6", display: "none" });
      assetBtn.setAttribute("data-pz-ignore", "");
      sendR2iBtn.addEventListener("click", async () => {
        if (!lastImgOut) return;
        try {
          const list = (state.imgRefImages || []).slice();
          if (list.length >= 9) { showPopup("9 reference images max.", true); return; }
          const name = await copyOutputToInput(lastImgOut.filename, lastImgOut.subfolder || "", lastImgOut.type || "output");
          list.push(name);
          state.imgRefImages = list;
          state.imgRefImagesMp = (state.imgRefImagesMp || []).slice(0, list.length - 1).concat([1.0]);
          state.imageGenMode = "ref2i";
          persist(); renderLeft(); renderPrompts(); restoreModeResult();
          showPopup("Added as a reference image in Reference to Image.", false);
        } catch (e) { showPopup(e?.message || String(e), true); }
      });
      // RunningHub renders send no live frames, so the whole preview says what is going on.
      const rhBanner = el("div", { style: {
        display: "none", position: "absolute", inset: "0", zIndex: "5", pointerEvents: "none",
        alignItems: "center", justifyContent: "center", textAlign: "center", whiteSpace: "pre-line",
        background: "rgba(0,0,0,0.82)", color: "#fff", padding: "0 16px",
        fontSize: "26px", fontWeight: "700", lineHeight: "1.6",
      }});
      const showRh = (text) => { rhBanner.textContent = text || ""; rhBanner.style.display = text ? "flex" : "none"; };
      previewBox.append(placeholder, frDetectBanner, fvsrBanner, hiresBanner, busyBackdrop, busyBanner, previewImg, previewVid, resultVid, rhBanner, badge, fsBtn, compareBtn, sendR2iBtn, assetBtn);
      // wheel = zoom · left-drag = pan · double-click = fit (shared/pan_zoom.js) — on still images (Image Generator results / live preview)
      attachPanZoom(previewBox, () => [previewImg], { enabled: () => previewImg.style.display === "block" });

      let lastResultURL = null;
      // Captured in showResultVideo() at the moment a result becomes the shown preview —
      // NOT read live from state at click time. Switching the mode pill (t2v <-> facerefine
      // <-> ltxupscale) never resets the preview box on its own, so a Face Refine result can
      // still be sitting there with fsBtn/compareBtn visible after the user has switched to
      // a different mode; reading state.frSource/ltxSource live at click time would then
      // pair the OLD result with whatever source the NEW mode currently has — wrong
      // original, wrong comparison. (Found via the web mirror's own audit of this same
      // pattern; confirmed the same bug shape exists here by reading this file directly.)
      let lastCompareSource = null;
      // Set alongside lastCompareSource when the shown result came from a TRIMMED run
      // (Postprocess Preview's Start(s)/End(s)) — { start, end } in seconds into the
      // ORIGINAL clip. Without this the Compare viewer played the full untrimmed original
      // against a 1-second preview result, drifting apart immediately (reported: "풀영상
      // 8초면 원본은 8초 / 미리보기는 1초 이러면 안된다고... 원본도 미리보기 시간이랑
      // 맞춰야되지"). null means "compare the whole original" (a real/final Generate run).
      let lastCompareRange = null;
      // openFullscreen() (shared/klein/ui_common.js) renders the target inside an <img> —
      // fine for the image tools it was written for, but a no-op here since lastResultURL
      // is a video file: an <img src="*.mp4"> shows nothing. Double-click on resultVid
      // already triggers the browser's own native Fullscreen API (it's a <video controls>
      // element) — using that same API here would make this button do nothing double-click
      // doesn't already do. openVideoFullscreen() is the in-page overlay instead: tab
      // chrome/address bar stay visible, closes with ✕/ESC/outside-click.
      fsBtn.addEventListener("click", () => {
        if (!lastResultURL) return;
        if (previewImg.style.display === "block") openFullscreen(lastResultURL);   // a still image
        else openVideoFullscreen(lastResultURL, { startAt: resultVid.currentTime || 0 });
      });
      compareBtn.addEventListener("click", () => {
        if (!lastResultURL || !lastCompareSource) return;
        openCompareViewer(`/view?filename=${encodeURIComponent(lastCompareSource)}&type=input`, lastResultURL, lastCompareRange);
      });

      // Original / Restored / Compare (wipe) / Side-by-side viewer for a finished
      // post-process result (Face Refine today) against the clip it started from. Wheel to
      // zoom, drag to pan, double-click to reset — same gestures on Original/Restored/Compare;
      // Side-by-side keeps both clips at 1:1 so a direct pixel comparison isn't distorted by
      // an unsynced zoom on only one side.
      function openCompareViewer(originalUrl, restoredUrl, range = null) {
        let mode = "compare";      // original | restored | compare | side
        let wipe = 50;             // percent, compare mode only
        let zoom = 1, panX = 0, panY = 0;
        const FPS = 24;            // this app's clips are constant-framerate 24fps throughout
        let kh = null;
        // range = { start, end } seconds into originalUrl — set when restoredUrl came from
        // a TRIMMED run (Postprocess Preview). origVid is clamped/looped to that window
        // instead of its own full native duration, so it always matches restVid's length
        // (reported: "풀영상 8초면 원본은 8초 / 미리보기는 1초 이러면 안된다고... 원본도
        // 미리보기 시간이랑 맞춰야되지"). null means "compare the whole original".
        const rangeStart = range ? Math.max(0, range.start || 0) : 0;
        let rangeEnd = range ? Math.max(rangeStart, range.end || 0) : 0;

        const ov = el("div", { style: {
          position: "fixed", inset: "0", background: "rgba(10,10,14,0.97)", zIndex: "100060",
          display: "flex", flexDirection: "column",
        }});

        const tabsWrap = el("div", { style: {
          display: "flex", alignItems: "center", gap: "6px", padding: "10px 14px",
          borderBottom: `1px solid ${C.border}`, background: "#14141a", flexShrink: "0",
        }});
        const closeBtn = el("button", { type: "button", text: "Close", style: {
          marginLeft: "auto", cursor: "pointer", fontFamily: "inherit", fontSize: "12px",
          padding: "6px 12px", borderRadius: "6px", background: "transparent", color: C.err,
          border: `1px solid ${C.border}`,
        }});
        function tabBtn(label, key) {
          const on = mode === key;
          const b = el("button", { type: "button", text: label, style: {
            cursor: "pointer", fontFamily: "inherit", fontSize: "12px", fontWeight: "600",
            padding: "6px 12px", borderRadius: "6px",
            border: `1px solid ${on ? BRAND : C.border}`, background: on ? BRAND : "transparent",
            color: on ? "#fff" : C.text,
          }});
          b.addEventListener("click", () => { mode = key; zoom = 1; panX = 0; panY = 0; renderTabs(); renderStage(); });
          return b;
        }
        function renderTabs() {
          clear(tabsWrap);
          tabsWrap.append(
            tabBtn("Original", "original"), tabBtn("Restored", "restored"),
            tabBtn("◐ Compare", "compare"), tabBtn("▦ Side by side", "side"), closeBtn,
          );
        }

        const stage = el("div", { style: {
          flex: "1", position: "relative", overflow: "hidden", background: "#000",
          display: "flex", alignItems: "center", justifyContent: "center", cursor: "grab",
        }});
        const stageInner = el("div", { style: {
          position: "relative", width: "100%", height: "100%",
          display: "flex", alignItems: "center", justifyContent: "center",
        }});
        stage.appendChild(stageInner);

        // Geometry (left/top/width/height) is set explicitly by layoutVideos() below, from
        // origVid's own aspect ratio only - NOT objectFit:"contain" on each video
        // independently. An upscale changes resolution, not framing, but letting each
        // <video> auto-fit against its OWN native size independently still visibly
        // mismatched the two pictures (reported with a screenshot: the upscaled side showed
        // noticeably larger/closer subjects than the original side). objectFit:"fill" here
        // is deliberate: it forces restVid's pixels to exactly match origVid's on-screen
        // rectangle rather than trusting the file's own reported aspect ratio.
        // No native `loop` on ANY video here — origVid is the master clock and looping is
        // handled manually (below) between rangeStart/rangeEnd, so a Postprocess Preview's
        // TRIMMED restoredUrl (shorter than the full source) compares against only the
        // matching WINDOW of the original, not its full length (reported: "풀영상 8초면
        // 원본은 8초 / 미리보기는 1초 이러면 안된다고... 원본도 미리보기 시간이랑
        // 맞춰야되지"). restVid/side clips are then kept glued to origVid's clock every
        // timeupdate tick (see syncTo below) rather than looping on their own native
        // duration, which used to drift them apart mid-playback.
        const origVid = el("video", { src: originalUrl, muted: "", playsinline: "",
          style: { position: "absolute", objectFit: "fill" } });
        const restVid = el("video", { src: restoredUrl, muted: "", playsinline: "",
          style: { position: "absolute", objectFit: "fill" } });
        origVid.muted = true; restVid.muted = true;

        const label = (text, side) => el("div", { text, style: {
          position: "absolute", top: "10px", [side]: "10px", zIndex: "2",
          color: "#fff", fontSize: "12px", fontWeight: "700", textShadow: "0 1px 4px rgba(0,0,0,0.8)",
        }});
        const origLabel = label("Original", "left");
        const restLabel = label("Restored", "right");
        // Divider lives directly on `stage`, NOT inside a transformed container - it must
        // stay pinned at a fixed screen position while zoom/pan moves the footage
        // underneath it, or comparing while zoomed in is pointless (reported: "컴패어 바가
        // 같이 커지고 움직이면 어떻게 비교하니"). Same reasoning for restMask below.
        const divider = el("div", { style: {
          position: "absolute", top: "0", bottom: "0", width: "2px", background: "#fff",
          left: "50%", zIndex: "3", cursor: "ew-resize", touchAction: "none", display: "none",
        }});
        const divHandle = el("div", { text: "↔", style: {
          position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)",
          width: "34px", height: "34px", borderRadius: "50%", background: "#fff", color: "#111",
          display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.5)", cursor: "ew-resize", touchAction: "none",
        }});
        divider.appendChild(divHandle);

        // restVid's own wrapper: `restMask` is screen-fixed (same as `stage`, never
        // transformed) and does the wipe clipping in real screen pixels; `restInner` inside
        // it gets the exact same pan/zoom transform as `stageInner` so the restored footage
        // still zooms/pans in lock-step with the original - only the CUT LINE stays put.
        const restMask = el("div", { style: { position: "absolute", inset: "0", overflow: "hidden" } });
        const restInner = el("div", { style: {
          position: "relative", width: "100%", height: "100%",
          display: "flex", alignItems: "center", justifyContent: "center",
        }});
        restMask.appendChild(restInner);

        // Side-by-side pane (built once, plain 1:1 — no zoom/pan, so left vs right stays a
        // true pixel comparison rather than two independently-panned crops).
        const sideWrap = el("div", { style: {
          position: "absolute", inset: "0", display: "none", gap: "2px",
        }});
        // flex:1 belongs on the WRAPPER (the actual flex child of sideWrap) - putting it on
        // the <video> itself did nothing (its parent isn't a flex container), and left
        // width:0 as the only surviving rule, collapsing both videos to zero width (reported:
        // "사이드 바이 사이드는 영상이 안나와").
        const sideOrig = el("video", { src: originalUrl, muted: "", playsinline: "",
          style: { width: "100%", height: "100%", objectFit: "contain", background: "#000" } });
        const sideRest = el("video", { src: restoredUrl, muted: "", playsinline: "",
          style: { width: "100%", height: "100%", objectFit: "contain", background: "#000" } });
        sideOrig.muted = true; sideRest.muted = true;
        const sideOrigWrap = el("div", { style: { position: "relative", flex: "1", height: "100%" } }, [sideOrig, label("Original", "left")]);
        const sideRestWrap = el("div", { style: { position: "relative", flex: "1", height: "100%" } }, [sideRest, label("Restored", "left")]);
        sideWrap.append(sideOrigWrap, sideRestWrap);

        stageInner.append(origVid);
        restInner.append(restVid);
        // Labels are fixed UI chrome, same reasoning as the divider - not appended inside
        // stageInner/restInner, or they'd zoom/pan along with the footage too.
        stage.append(restMask, divider, origLabel, restLabel, sideWrap);

        function applyTransform() {
          const t = `translate(${panX}px, ${panY}px) scale(${zoom})`;
          stageInner.style.transform = t;
          restInner.style.transform = t;
        }
        // A "contain" fit inside `stage` can letterbox/pillarbox when the video's aspect
        // ratio doesn't match the stage's - a wipe % of the whole STAGE width then lands
        // somewhere other than that same % across the actual picture (reported: "컴패어 바가
        // 두 영상의 경계랑 어긋나는 것도 확인했어?" / a screenshot showing the divider off the
        // true centre of the frame). Computed from origVid's aspect ratio ONLY, and BOTH
        // videos are explicitly sized/positioned to this exact rect (objectFit:"fill" on
        // both, see their creation above) - an upscale changes resolution, not framing, but
        // letting restVid auto-fit against its own (higher) native resolution independently
        // still visibly mismatched the two pictures' apparent scale (reported with a
        // screenshot: the upscaled side showed noticeably larger/closer subjects). Forcing
        // one shared rect guarantees they always register at identical scale/position.
        function contentRect() {
          const cw = stage.clientWidth || 1, ch = stage.clientHeight || 1;
          const vw = origVid.videoWidth || cw, vh = origVid.videoHeight || ch;
          const fit = Math.min(cw / vw, ch / vh);
          const dispW = vw * fit, dispH = vh * fit;
          return { left: (cw - dispW) / 2, top: (ch - dispH) / 2, width: dispW, height: dispH };
        }
        function layoutVideos() {
          const r = contentRect();
          for (const v of [origVid, restVid]) {
            v.style.left = `${r.left}px`; v.style.top = `${r.top}px`;
            v.style.width = `${r.width}px`; v.style.height = `${r.height}px`;
          }
          return r;
        }
        function wipePx() {
          const r = layoutVideos();
          return r.left + (wipe / 100) * r.width;
        }
        function renderStage() {
          const isSide = mode === "side";
          stageInner.style.display = isSide ? "none" : "flex";
          restMask.style.display = isSide ? "none" : "block";
          sideWrap.style.display = isSide ? "flex" : "none";
          origVid.style.display = mode === "original" || mode === "compare" ? "block" : "none";
          restVid.style.display = mode === "restored" || mode === "compare" ? "block" : "none";
          origLabel.style.display = mode === "compare" ? "block" : "none";
          restLabel.style.display = mode === "compare" ? "block" : "none";
          divider.style.display = mode === "compare" ? "block" : "none";
          if (!isSide) layoutVideos();
          if (mode === "compare") {
            const px = wipePx();
            divider.style.left = `${px}px`;
            restMask.style.clipPath = `inset(0 0 0 ${px}px)`;
          } else {
            restMask.style.clipPath = "none";
          }
          wipeRow.style.display = mode === "compare" ? "flex" : "none";
          applyTransform();
        }
        // videoWidth/videoHeight are 0 until metadata loads, and the modal's own size can
        // change (window resize) - recompute the content rect whenever either happens.
        let rangeInited = false;
        origVid.addEventListener("loadedmetadata", () => {
          if (!rangeInited) {
            rangeInited = true;
            if (!rangeEnd) rangeEnd = origVid.duration || 0;
            try { origVid.currentTime = rangeStart; } catch {}
          }
          renderStage();
        });
        const onWinResize = () => renderStage();
        window.addEventListener("resize", onWinResize);

        // ── wheel-zoom (cursor-anchored) + drag-to-pan + double-click reset ──
        stage.addEventListener("wheel", (e) => {
          if (mode === "side") return;
          e.preventDefault();
          const rect = stage.getBoundingClientRect();
          const mx = e.clientX - rect.left - rect.width / 2;
          const my = e.clientY - rect.top - rect.height / 2;
          const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
          const nextZoom = Math.min(6, Math.max(1, zoom * factor));
          panX = mx - (mx - panX) * (nextZoom / zoom);
          panY = my - (my - panY) * (nextZoom / zoom);
          zoom = nextZoom;
          if (zoom === 1) { panX = 0; panY = 0; }
          applyTransform();
        }, { passive: false });
        stage.addEventListener("pointerdown", (e) => {
          if (mode === "side" || e.target === divider || e.target === divHandle) return;
          stage.setPointerCapture(e.pointerId);
          stage.style.cursor = "grabbing";
          const startX = e.clientX, startY = e.clientY, baseX = panX, baseY = panY;
          const onMove = (ev) => { panX = baseX + (ev.clientX - startX); panY = baseY + (ev.clientY - startY); applyTransform(); };
          const onUp = (ev) => {
            stage.releasePointerCapture(ev.pointerId);
            stage.style.cursor = "grab";
            stage.removeEventListener("pointermove", onMove);
            stage.removeEventListener("pointerup", onUp);
            stage.removeEventListener("pointercancel", onUp);
          };
          stage.addEventListener("pointermove", onMove);
          stage.addEventListener("pointerup", onUp);
          stage.addEventListener("pointercancel", onUp);
        });
        stage.addEventListener("dblclick", () => { zoom = 1; panX = 0; panY = 0; applyTransform(); });

        // ── compare divider drag ──
        const onDividerDown = (e) => {
          e.stopPropagation();
          divider.setPointerCapture(e.pointerId);
          const onMove = (ev) => {
            const rect = stage.getBoundingClientRect();
            const r = contentRect();
            const px = ev.clientX - rect.left;
            wipe = Math.min(100, Math.max(0, ((px - r.left) / r.width) * 100));
            const clampedPx = wipePx();
            divider.style.left = `${clampedPx}px`;
            restMask.style.clipPath = `inset(0 0 0 ${clampedPx}px)`;
            wipeSlider.value = String(Math.round(wipe));
            wipeLabel.textContent = `${Math.round(wipe)}%`;
          };
          const onUp = (ev) => {
            divider.releasePointerCapture(ev.pointerId);
            divider.removeEventListener("pointermove", onMove);
            divider.removeEventListener("pointerup", onUp);
          };
          divider.addEventListener("pointermove", onMove);
          divider.addEventListener("pointerup", onUp);
        };
        divider.addEventListener("pointerdown", onDividerDown);
        divHandle.addEventListener("pointerdown", onDividerDown);

        // ── footer: sync play/pause + scrub across whichever videos are active ──
        const footer = el("div", { style: {
          display: "flex", flexDirection: "column", gap: "8px", padding: "10px 14px",
          borderTop: `1px solid ${C.border}`, background: "#14141a", flexShrink: "0",
        }});
        const scrub = el("input", { type: "range", min: "0", max: "1000", value: "0", style: { width: "100%" } });
        const timeRow = el("div", { style: { display: "flex", justifyContent: "space-between", fontSize: "11px", color: C.muted } });
        const timeText = el("div", { text: "00:00.000 / 00:00.000" });
        timeRow.append(timeText);
        const ctrlRow = el("div", { style: { display: "flex", alignItems: "center", gap: "10px" } });
        const playBtn = el("button", { type: "button", text: "▶", style: {
          cursor: "pointer", fontFamily: "inherit", fontSize: "13px", width: "34px", height: "28px",
          borderRadius: "6px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
        }});
        const prevBtn = el("button", { type: "button", text: "◀|", style: {
          cursor: "pointer", fontFamily: "inherit", fontSize: "11px", width: "34px", height: "28px",
          borderRadius: "6px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
        }});
        const nextBtn = el("button", { type: "button", text: "|▶", style: {
          cursor: "pointer", fontFamily: "inherit", fontSize: "11px", width: "34px", height: "28px",
          borderRadius: "6px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
        }});
        const frameText = el("div", { text: "Frame 0 / 0", style: { fontSize: "11px", color: C.muted } });
        const wipeRow = el("div", { style: { display: "none", alignItems: "center", gap: "8px", marginLeft: "auto" } });
        const wipeSlider = el("input", { type: "range", min: "0", max: "100", value: "50", style: { width: "140px" } });
        const wipeLabel = el("div", { text: "50%", style: { fontSize: "11px", color: C.muted, minWidth: "32px" } });
        wipeRow.append(el("div", { text: "Wipe", style: { fontSize: "11px", color: C.muted } }), wipeSlider, wipeLabel);
        ctrlRow.append(playBtn, prevBtn, nextBtn, frameText, wipeRow);
        footer.append(scrub, timeRow, ctrlRow);

        wipeSlider.addEventListener("input", () => {
          wipe = parseFloat(wipeSlider.value);
          const px = wipePx();
          divider.style.left = `${px}px`;
          restMask.style.clipPath = `inset(0 0 0 ${px}px)`;
          wipeLabel.textContent = `${Math.round(wipe)}%`;
        });

        function fmtT(s) {
          s = Math.max(0, s || 0);
          const m = Math.floor(s / 60), sec = s - m * 60;
          return `${String(m).padStart(2, "0")}:${sec.toFixed(3).padStart(6, "0")}`;
        }
        // The "master" clock is always origVid — restVid (and the two side clips) are kept
        // in lock-step with it. origVid's own clock runs in ABSOLUTE source-clip time
        // (rangeStart..rangeEnd); restVid/side clips run in RELATIVE time from their own
        // start (0..rangeEnd-rangeStart), since a trimmed Postprocess Preview result's file
        // only ever contains that window, not the full original.
        function allVids() { return [origVid, restVid, sideOrig, sideRest]; }
        function syncTo(origT) {
          const relT = Math.max(0, origT - rangeStart);
          for (const v of allVids()) {
            const target = v === origVid ? origT : relT;
            if (Math.abs(v.currentTime - target) > 0.03) { try { v.currentTime = target; } catch {} }
            // A clip can pause itself on `ended` (e.g. restVid reaching ITS OWN short end
            // while origVid still has more of its window left) - once the loop below wraps
            // everything back to rangeStart it needs an explicit play() to resume, or it
            // just sits on its last frame forever.
            if (playing && v.paused) { try { v.play().catch(() => {}); } catch {} }
          }
        }
        let playing = false;
        function setPlaying(p) {
          playing = p;
          playBtn.textContent = playing ? "⏸" : "▶";
          for (const v of allVids()) { try { playing ? v.play().catch(() => {}) : v.pause(); } catch {} }
        }
        playBtn.addEventListener("click", () => setPlaying(!playing));
        prevBtn.addEventListener("click", () => { setPlaying(false); syncTo(Math.max(rangeStart, origVid.currentTime - 1 / FPS)); });
        nextBtn.addEventListener("click", () => { setPlaying(false); syncTo(Math.min(rangeEnd || origVid.duration || 0, origVid.currentTime + 1 / FPS)); });
        scrub.addEventListener("input", () => {
          setPlaying(false);
          const dur = (rangeEnd || origVid.duration || 0) - rangeStart;
          syncTo(rangeStart + (parseFloat(scrub.value) / 1000) * dur);
        });
        origVid.addEventListener("timeupdate", () => {
          const dur = (rangeEnd || origVid.duration || 0) - rangeStart;
          const t = Math.max(0, origVid.currentTime - rangeStart);
          if (dur > 0) scrub.value = String(Math.round((t / dur) * 1000));
          timeText.textContent = `${fmtT(t)} / ${fmtT(dur)}`;
          frameText.textContent = `Frame ${Math.round(t * FPS)} / ${Math.round(dur * FPS)}`;
          if (playing) {
            // No native `loop` on origVid any more (see its own comment above) - once its
            // clock reaches rangeEnd, wrap everything back to rangeStart by hand instead.
            if (rangeEnd && origVid.currentTime >= rangeEnd - 0.02) syncTo(rangeStart);
            else syncTo(origVid.currentTime);
          }
        });

        function close() {
          document.removeEventListener("keydown", kh);
          window.removeEventListener("resize", onWinResize);
          for (const v of allVids()) { try { v.pause(); v.removeAttribute("src"); v.load(); } catch {} }
          document.body.removeChild(ov);
        }
        kh = (e) => { if (e.key === "Escape") close(); };
        document.addEventListener("keydown", kh);
        closeBtn.addEventListener("click", close);

        ov.append(tabsWrap, stage, footer);
        document.body.appendChild(ov);
        // Must attach to the document first - renderStage()/layoutVideos() read
        // stage.clientWidth/Height, which are 0 on a detached element.
        renderTabs(); renderStage();
      }

      // KJ encodes preview frames on a background thread, so the last few can land
      // after execution_success — and after the run has already put its final video in
      // this box. Without a lock those late frames hide the result behind a looping
      // preview clip that never stops, which reads as "the run never finished".
      let previewLocked = false;

      function showPreviewFrame(dataURL, mime) {
        if (previewLocked) return;
        placeholder.style.display = "none";
        if (state.generationMode === "imagegen") hideBusyBanner();
        // A live preview frame arrives over its own websocket message, independent of the
        // numeric step-progress callback that normally hides this banner (prog() in
        // runFaceRefine) - so if a preview frame lands first, the banner and the live image
        // showed at once, squeezing each other sideways. Any preview frame means sampling
        // has visibly started, so always clear it here too.
        frDetectBanner.style.display = "none";
        // Same bug as resetPreview originally had, other direction: hiding resultVid
        // here doesn't stop it. If the user pressed play on clip N's finished result and
        // the next clip's live preview then takes over this box, clip N kept playing in
        // the background underneath it.
        try { resultVid.pause(); } catch {}
        resultVid.style.display = "none";
        if (mime === "video/mp4") {
          previewImg.style.display = "none";
          previewVid.src = dataURL;
          previewVid.style.display = "block";
          previewVid.play?.().catch(() => {});
        } else {
          try { previewVid.pause(); } catch {}
          previewVid.style.display = "none";
          previewImg.src = dataURL;
          previewImg.style.display = "block";
        }
        badge.style.display = "block";
      }
      // Every mode/sub-mode shared ONE preview box with no memory of its own — switching
      // from, say, Postprocess to Image Generator kept showing Postprocess's last result,
      // since lastResultURL is a single variable and nothing ever repainted the box on a
      // mode switch (user: "프리뷰창의 결과물이 왜 모든 메뉴 프리뷰창에 동일하게
      // 적용되지???? 전부 독립적으로 동작되야하는데"). This cache keys the last shown
      // result by mode (Image Generator further by its own t2i/ref2i/charsheet sub-mode,
      // since those are just as independent as the top-level pills), and
      // restoreModeResult() repaints the box to match whenever the mode/sub-mode changes.
      const modeResultCache = {};
      function resultModeKey() {
        return state.generationMode === "imagegen"
          ? `imagegen:${state.imageGenMode || "t2i"}` : state.generationMode;
      }
      function restoreModeResult() {
        const cached = modeResultCache[resultModeKey()];
        if (!cached) { resetPreview(); return; }
        if (cached.kind === "image") showResultImage(cached.url, { final: cached.final });
        else showResultVideo(cached.url, { final: cached.final, compareRange: cached.compareRange });
      }
      function showResultImage(url, { final = false } = {}) {
        lastResultURL = url;
        modeResultCache[resultModeKey()] = { kind: "image", url, final };
        if (final) previewLocked = true;
        placeholder.style.display = "none"; frDetectBanner.style.display = "none"; fvsrBanner.style.display = "none"; hiresBanner.style.display = "none";
        hideBusyBanner();
        try { previewVid.pause(); } catch {}
        previewVid.style.display = "none";
        try { resultVid.pause(); } catch {}
        resultVid.style.display = "none";
        previewImg.src = url; previewImg.style.display = "block";
        badge.style.display = "block"; fsBtn.style.display = "block"; compareBtn.style.display = "none";
        sendR2iBtn.style.display = (final && lastImgOut && state.generationMode === "imagegen" && state.imageGenMode === "t2i") ? "block" : "none";
        assetBtn.style.display = (final && lastImgOut && state.generationMode === "imagegen") ? "block" : "none";
      }
      function showResultVideo(url, { final = false, compareRange = null } = {}) {
        lastResultURL = url;
        modeResultCache[resultModeKey()] = { kind: "video", url, final, compareRange };
        if (final) previewLocked = true;
        placeholder.style.display = "none";
        frDetectBanner.style.display = "none";
        fvsrBanner.style.display = "none"; hiresBanner.style.display = "none";
        hideBusyBanner();
        previewImg.style.display = "none"; sendR2iBtn.style.display = "none"; assetBtn.style.display = "none";
        try { previewVid.pause(); } catch {}
        previewVid.style.display = "none";
        resultVid.src = url;
        try { resultVid.load(); } catch {}
        resultVid.style.display = "block";
        // Loaded and ready, but left paused — a clip finishing mid-run should not start
        // making noise on its own. The user presses play.
        try { resultVid.pause(); resultVid.currentTime = 0; } catch {}
        // Captured NOW, not read live later at compareBtn's click time — see
        // lastCompareSource's own comment above.
        lastCompareSource = state.generationMode === "facerefine" ? (state.frSource || null)
                          : state.generationMode === "ltxupscale" ? (state.ltxSource || null)
                          : state.generationMode === "postprocess" ? (state.ppSource || null) : null;
        lastCompareRange = compareRange;
        const hasOriginal = !!lastCompareSource;
        // The compare viewer already covers fullscreen viewing (its own overlay, zoom/pan)
        // for these two modes, so a separate fullscreen button is redundant there.
        fsBtn.style.display = hasOriginal ? "none" : "block";
        compareBtn.style.display = hasOriginal ? "block" : "none";
      }
      function resetPreview() {
        previewLocked = false;
        lastCompareSource = null;
        lastCompareRange = null;
        placeholder.style.display = "block";
        frDetectBanner.style.display = "none";
        hideBusyBanner();
        previewImg.style.display = "none"; sendR2iBtn.style.display = "none"; assetBtn.style.display = "none";
        previewVid.style.display = "none";
        // Hiding a playing <video> does not stop it — previewVid has autoplay+loop for the
        // live KJ preview stream, so a run left mid-preview (or a stray click on it) kept
        // looping silently in the background even after this box moved on to something else.
        try { previewVid.pause(); previewVid.removeAttribute("src"); previewVid.load(); } catch {}
        try { resultVid.pause(); } catch {}
        resultVid.style.display = "none";
        badge.style.display = "none";
        fsBtn.style.display = "none";
        compareBtn.style.display = "none";
      }

      // Socket listener. ModelPreviewOverrideKJ stamps the event with its own graph key,
      // which we mint per node instance — so match on that, not on this node's canvas id.
      const onKJPreview = (ev) => {
        try {
          const d = ev.detail || {};
          if (String(d.node_id) !== previewNodeKey(self.id)) return;
          if (d.image) showPreviewFrame(`data:${d.mime || "image/jpeg"};base64,${d.image}`, d.mime);
          if (d.step != null && d.total) setStepProgress(d.step, d.total);
        } catch {}
      };
      api.addEventListener("kj_preview_override", onKJPreview);
      const origOnRemoved = nodeType.prototype.onRemoved;
      self.onRemoved = function () {
        api.removeEventListener("kj_preview_override", onKJPreview);
        stopWakeAudio();
        stopQueueWatch();
        window.removeEventListener("beforeunload", onBeforeUnload);
        self._qDead = true;   // the Next Gen queue stays on disk for the next node
        origOnRemoved?.apply(this, arguments);
      };

      // ══ STATUS STRIP ════════════════════════════════════════════════════════
      const statusWrap = el("div", { style: { height: `${STATUS_H}px`, flexShrink: "0", display: "flex", flexDirection: "column", gap: "4px", justifyContent: "center" } });
      const statusLine = el("div", { style: { display: "flex", alignItems: "center", gap: "10px", fontSize: "11px", color: C.text } });
      const statusText = el("div", { text: "Idle", style: { flex: "1", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } });
      const clockText  = el("div", { text: "00:00:00", style: { color: C.muted, fontVariantNumeric: "tabular-nums" } });
      statusLine.append(statusText, clockText);
      const barOuter = el("div", { style: { height: "6px", background: C.bg2, borderRadius: "3px", overflow: "hidden", border: `1px solid ${C.border}` } });
      const barInner = el("div", { style: { height: "100%", width: "0%", background: BRAND, transition: "width .15s linear" } });
      barOuter.appendChild(barInner);
      // Same warning the web version shows: something ELSE besides this screen's own
      // in-flight clip is sitting in ComfyUI's queue, which usually means another node/tab
      // is competing for the GPU and this run's steps will be slower/stalled than the ETA
      // assumes.
      const queueWarn = el("div", { style: {
        display: "none", marginTop: "3px", fontSize: "10px", padding: "4px 8px",
        borderRadius: "5px", background: "rgba(230,160,20,0.15)", color: "#e6a014",
        border: "1px solid rgba(230,160,20,0.4)",
      }});
      // A gallery post-process job (Upscale/Deblur, FlashVSR especially — 7-18 minutes
      // with its own popup that the user can hide or close) shows here regardless of
      // whether the gallery itself is open, so closing either one never reads as "did it
      // stop?" (user: "팝업창을 닫거나 갤러리를 닫아도 메인 화면에서도 진행중이면
      // 진행상황 표시되게 해줘."). Wired via ctx.reportGalleryJob/clearGalleryJob, called
      // by ui_gallery_minimax.js's runPost() on every progress tick.
      const galleryJobPill = el("div", { style: {
        display: "none", marginTop: "3px", fontSize: "10px", padding: "4px 8px",
        borderRadius: "5px", background: "rgba(224,165,48,0.15)", color: "#e0a530",
        border: "1px solid rgba(224,165,48,0.4)",
      }});
      statusWrap.append(statusLine, barOuter, queueWarn, galleryJobPill);
      ctx.reportGalleryJob = (label, pct, text) => {
        galleryJobPill.style.display = "block";
        galleryJobPill.textContent = `◮ ${label} (gallery)${text ? ` — ${text}` : pct != null ? ` — ${Math.round(pct)}%` : "…"}`;
      };
      ctx.clearGalleryJob = () => { galleryJobPill.style.display = "none"; };

      let queuePollTimer = null;
      async function checkOtherQueue() {
        try {
          const r = await api.fetchApi("/queue");
          const d = await r.json();
          const total = (d.queue_running || []).length + (d.queue_pending || []).length;
          const extra = Math.max(0, total - 1);   // 1 = this screen's own in-flight clip
          queueWarn.style.display = extra > 0 ? "block" : "none";
          queueWarn.textContent = extra > 0
            ? `⚠ ComfyUI queue: ${extra} more pending besides this screen's generation.` : "";
        } catch {}
      }
      function startQueueWatch() {
        if (queuePollTimer) return;
        checkOtherQueue();
        queuePollTimer = setInterval(checkOtherQueue, 4000);
      }
      function stopQueueWatch() {
        if (queuePollTimer) clearInterval(queuePollTimer);
        queuePollTimer = null;
        queueWarn.style.display = "none";
      }

      let runStart = 0, clockTimer = null;
      let curClip = 0, totClip = 0;
      function setStatus(msg) { statusText.textContent = msg; }
      function setStepProgress(step, total) {
        const clipFrac = total ? step / total : 0;
        const overall = totClip ? ((curClip - 1) + clipFrac) / totClip : clipFrac;
        barInner.style.width = `${Math.max(0, Math.min(100, overall * 100)).toFixed(1)}%`;
        badge.textContent = totClip > 1 ? `● LIVE  CLIP ${curClip}/${totClip}  ·  step ${step}/${total}`
                                        : `● LIVE  step ${step}/${total}`;
        setStatus(totClip > 1 ? `Clip ${curClip}/${totClip} · step ${step}/${total}`
                              : `Sampling · step ${step}/${total}`);
      }
      // FlashVSR runs as a second node in the SAME graph submission, right after the
      // sampler — its own tile-by-tile progress arrives on the same websocket event,
      // distinguished only by node id (see the onProgress(v, m, nodeId) callbacks below).
      // Sampling's own bar fraction (0..1 of this clip) is already spent by the time this
      // fires, so the overall bar just continues past it rather than restarting.
      function setFlashVSRProgress(tile, total) {
        placeholder.style.display = "none";
        fvsrBanner.style.display = "flex";
        const clipFrac = total ? tile / total : 0;
        const overall = totClip ? ((curClip - 1) + clipFrac) / totClip : clipFrac;
        barInner.style.width = `${Math.max(0, Math.min(100, overall * 100)).toFixed(1)}%`;
        badge.textContent = totClip > 1 ? `● LIVE  CLIP ${curClip}/${totClip}  ·  FlashVSR tile ${tile}/${total}`
                                        : `● LIVE  FlashVSR tile ${tile}/${total}`;
        setStatus(totClip > 1 ? `Clip ${curClip}/${totClip} · FlashVSR upscaling · tile ${tile}/${total}`
                              : `FlashVSR upscaling · tile ${tile}/${total}`);
      }
      function startClock() {
        runStart = Date.now();
        clearInterval(clockTimer);
        clockTimer = setInterval(() => { clockText.textContent = formatClock(Date.now() - runStart); }, 1000);
      }
      function stopClock() { clearInterval(clockTimer); clockTimer = null; }

      // ══ PROMPTS ═════════════════════════════════════════════════════════════
      const promptWrap = el("div", { style: { height: `${PROMPT_H}px`, flexShrink: "0", display: "flex", flexDirection: "column", gap: "4px" } });
      const promptHdr  = el("div", { style: { display: "flex", alignItems: "center", gap: "6px", height: "18px" } });
      const promptTitle = el("div", { text: "PROMPTS", style: { color: C.muted, fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.04em" } });
      const promptCount = el("span", { style: { color: C.muted, fontSize: "10px" } });
      // The title and the clip count sit on their own line; the buttons get the line below.
      const promptTitleRow = el("div", { style: { display: "flex", alignItems: "center", gap: "6px", height: "18px", flexShrink: "0" } });
      promptTitleRow.append(promptTitle, promptCount);
      // Insert-at-cursor tags — <Picture N>, <Subject N>, <Shot N> — into whichever clip
      // textarea below was last focused. "N" is inserted literally; the user replaces it
      // with the actual number themselves.
      let lastFocusedPromptTA = null;
      function insertTagAtCursor(ta, tag) {
        const s = ta.selectionStart ?? ta.value.length;
        const e = ta.selectionEnd ?? ta.value.length;
        const token = `<${tag} N>`;
        ta.value = ta.value.slice(0, s) + token + ta.value.slice(e);
        ta.focus();
        ta.setSelectionRange(s + token.length, s + token.length);
        ta.dispatchEvent(new Event("input", { bubbles: true }));
      }
      const tagBtnRow = el("div", { style: { display: "flex", gap: "4px" } },
        ["Picture", "Subject", "Shot"].map(tag => {
          const b = el("button", { type: "button", text: tag, title: `Insert <${tag} N> into the last-focused clip prompt`, style: {
            cursor: "pointer", fontFamily: "inherit", fontSize: "10px", padding: "3px 8px",
            borderRadius: "5px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
          }});
          // mousedown steals focus from the clip textarea before click fires, collapsing
          // its selection to the end — preventDefault keeps it focused throughout.
          b.addEventListener("mousedown", (e) => e.preventDefault());
          b.addEventListener("click", () => {
            const ta = lastFocusedPromptTA;
            if (!ta) { ctx.showPopup?.("Click into a clip's prompt field first.", true); return; }
            insertTagAtCursor(ta, tag);
          });
          return b;
        }));
      promptHdr.appendChild(tagBtnRow);

      const autoPromptChk = el("input", { type: "checkbox", style: { cursor: "pointer", margin: "0" } });
      autoPromptChk.checked = !!state.autoPrompt;
      autoPromptChk.addEventListener("change", () => { state.autoPrompt = autoPromptChk.checked; persist(); });
      const autoPromptLbl = el("label", {
        title: "Right before Generate, send each clip's whole prompt to the LLM (Prompt Write settings; Reference mode uses the Ref2VA guide, the other modes the FL2VA/T2VA/I2VA/L2VA one) and generate from the result. No review, no split - the prompt is replaced in place.",
        style: { display: "flex", alignItems: "center", gap: "4px", fontSize: "10px", color: C.muted, cursor: "pointer" },
      }, [autoPromptChk, el("span", { text: "Auto Prompt" })]);
      promptHdr.appendChild(autoPromptLbl);

      const commonBtn = el("button", { type: "button", text: "🧩 Common", title: "Edit the header / sound-music text shared by every clip", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "10px",
        padding: "3px 9px", borderRadius: "5px", background: C.bg2, color: C.text,
        border: `1px solid ${C.border}`,
      }});
      commonBtn.addEventListener("click", () => commonOv?.show());
      promptHdr.appendChild(commonBtn);

      const refineBtn = el("button", { type: "button", text: "🔧 Refine", title: "Revise the current clip's prompt from a typed instruction — same result review as Prompt Write", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "10px",
        padding: "3px 9px", borderRadius: "5px", background: C.bg2, color: C.text,
        border: `1px solid ${BRAND}`, fontWeight: "600",
      }});
      // Whichever clip's textarea was last focused, so Refine/Prompt Write from the main
      // screen act on the clip the user was actually just looking at — same tracking the
      // tag-insert buttons above use.
      const lastFocusedClipIndex = () => {
        const idx = Number(lastFocusedPromptTA?.dataset.clipIndex);
        return Number.isFinite(idx) ? idx : null;
      };
      refineBtn.addEventListener("click", () => {
        if (state.generationMode === "imagegen" && state.imageGenMode !== "charsheet") { imgLlmApi?.refine?.(); return; }   // Image Generator: its own prompt box
        promptEditOv?.openRefine?.(lastFocusedClipIndex());
      });
      promptHdr.appendChild(refineBtn);

      const writeBtn = el("button", { type: "button", text: "✨ Prompt Write", title: "Write a fresh prompt for the current clip — same result review as inside Prompt Edit", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "10px",
        padding: "3px 9px", borderRadius: "5px", background: C.bg2, color: C.text,
        border: `1px solid ${BRAND}`, fontWeight: "600",
      }});
      writeBtn.addEventListener("click", () => promptEditOv?.openWrite?.(lastFocusedClipIndex()));
      promptHdr.appendChild(writeBtn);

      const editBtn = el("button", { type: "button", text: "📝 Prompt Edit", title: "Open the full prompt editor (with local enhance)", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "10px",
        padding: "3px 9px", borderRadius: "5px", background: C.bg2, color: C.text,
        border: `1px solid ${BRAND}`, fontWeight: "600",
      }});
      editBtn.addEventListener("click", () => {
        if (state.generationMode === "ltxupscale") { openLtxPromptEdit(); return; }
        if (state.generationMode === "facerefine") { openFaceRefinePromptEdit(); return; }
        if (state.generationMode === "imagegen" && state.imageGenMode !== "charsheet") {
          imgPromptExpandOv.show();   // the popup box is filled from the field's slots when it opens
          return;
        }
        promptEditOv?.show();
      });
      promptHdr.appendChild(editBtn);

      // Auto Enhance (Image Generator T2I / Ref2I): run Prompt Enhance on the prompt right before Generate
      const autoEnhChk = el("input", { type: "checkbox", style: { cursor: "pointer" } });
      autoEnhChk.checked = !!state.imgAutoEnhance;
      autoEnhChk.addEventListener("change", () => { state.imgAutoEnhance = autoEnhChk.checked; persist(); });
      const autoEnhLbl = el("label", { title: "Automatically run Prompt Enhance on the current prompt right before Generate, updating the prompt in place.", style: {
        display: "none", alignItems: "center", gap: "4px", fontSize: "11px", color: C.muted, cursor: "pointer" } }, [autoEnhChk, el("span", { text: "Auto Enhance" })]);
      promptHdr.insertBefore(autoEnhLbl, refineBtn);   // sits just left of 🔧 Refine

      // Image Generator's prompt templates (T2I / Ref2I) — the same 📋 panel the other
      // image nodes have, with this node's own pool; opened by templateOv (mounted below).
      const tplBtn = el("button", { type: "button", text: "📋 Templates", title: "Prompt templates and tag presets", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "10px", display: "none",
        padding: "3px 9px", borderRadius: "5px", background: C.bg2, color: C.text,
        border: `1px solid ${BRAND}`, fontWeight: "600",
      }});
      tplBtn.addEventListener("click", () => imgTemplateOv?.show());
      promptHdr.appendChild(tplBtn);
      let imgTemplateOv = null;

      // Image Generator T2I / R2I only: ✨ Prompt Enhance (left of Refine), ⌨️ Save Prompt (right of Prompt Edit)
      // and Camera Control (created further down)
      let cameraCtl = null;
      const imgButtons = mountPromptButtons(promptHdr, {
        pool: "minimax_h3",
        getPrompt: () => state.imgPrompt || "",
        bilingual: () => ({ ensure: () => ensureEnglishPrompts("image") }),
        llm: () => ({ loadPrompt: (text) => imgLlmApi.loadPrompt(text), enhanceMain: async () => {
          await ensureEnglishPrompts("image");
          if (!(state.imgPrompt || "").trim() && !imgLlmApi.usesImage()) { alert("프롬프트를 입력하거나, 이미지를 넣고 체크를 켜 주세요."); return; }
          ctx.setPromptBusy(true, "✨ Prompt: Enhance…");
          try { await imgLlmApi.enhance(); } finally { ctx.setPromptBusy(false); cameraCtl?.refresh(); }
        } }),
      });

      // Character Sheet's own pair, same slot/size as writeBtn/editBtn above — occupies
      // that spot instead of a separate row under the textarea (user: "기존 ✨ Prompt
      // Write 📝 Prompt Edit가 있던 자리와 사이즈 동일하게").
      const sysPromptSaveBtn = el("button", { type: "button", text: "💾 System Prompt Save", title: "Save the current box contents as the system prompt", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "10px", display: "none",
        padding: "3px 9px", borderRadius: "5px", background: C.bg2, color: C.text,
        border: `1px solid ${BRAND}`, fontWeight: "600", marginLeft: "auto",
      }});
      sysPromptSaveBtn.addEventListener("click", () => {
        const overwriting = !!state.charSheetSystemPrompt;
        if (!window.confirm(overwriting
          ? "This replaces the saved system prompt with the current box contents. Continue?"
          : "Save the current box contents as the system prompt (used whenever Reset is pressed, or a new session opens Character Sheet for the first time)?")) return;
        const ta = promptList.querySelector("textarea");
        state.charSheetSystemPrompt = ta ? ta.value : (state.charSheetPrompt || "");
        persist();
        saveConfig({ charsheet_system_prompt: state.charSheetSystemPrompt });
        showPopup("System prompt saved.", false);
      });
      promptHdr.appendChild(sysPromptSaveBtn);

      const sysPromptResetBtn = el("button", { type: "button", text: "↺ System Prompt Reset", title: "Discard edits and reload the saved system prompt", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "10px", display: "none",
        padding: "3px 9px", borderRadius: "5px", background: C.bg2, color: C.text,
        border: `1px solid ${C.border}`,
      }});
      sysPromptResetBtn.addEventListener("click", () => {
        state.charSheetPrompt = state.charSheetSystemPrompt || CHARSHEET_PROMPT_TEMPLATE;
        persist(); renderPrompts();
      });
      promptHdr.appendChild(sysPromptResetBtn);

      const splitBtn = el("button", { type: "button", text: "✂ Split into clips", title: "Split this brief into one prompt per clip", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "10px",
        padding: "3px 9px", borderRadius: "5px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
      }});
      const addBtn = el("button", { type: "button", text: "+", title: "Add a clip prompt", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "11px", padding: "3px 9px",
        borderRadius: "5px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
      }});
      const resetTAHBtn = el("button", { type: "button", text: "↕", title: "Reset text field size (not the prompt text itself) back to the default", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "11px", padding: "3px 9px",
        borderRadius: "5px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
      }});
      resetTAHBtn.addEventListener("click", () => resetPromptTAHeights());
      // Merge clips: the counterpart of Split into clips; the dialog lives in Prompt Edit
      const mergeBtn = el("button", { type: "button", text: "🔗 Merge clips", title: "Join clips into longer ones: pick which clips go together", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "10px",
        padding: "3px 9px", borderRadius: "5px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
      }});
      mergeBtn.addEventListener("click", () => { promptEditOv?.openMerge(); });
      promptHdr.append(splitBtn, mergeBtn, addBtn, resetTAHBtn);

      const promptList = el("div", { style: { flex: "1", minHeight: "0", overflowY: "auto", display: "flex", flexDirection: "column", gap: "4px" } });
      promptList.className = "mmh3-lp";
      // Sibling wrapper, not a child of promptList itself — promptList gets clear()'d and
      // fully rebuilt by renderPrompts(), which would wipe an overlay appended inside it.
      // display:flex (column) so promptList's flex:1 is bounded by this box: as a block parent the list grew to its content, so
      // 6 clips were cut off with no scrollbar.
      const promptListWrap = el("div", { style: { flex: "1", position: "relative", minHeight: "0", display: "flex", flexDirection: "column" } });
      // Same visual language as the live-preview's own "busy, no per-step feedback"
      // banners (frDetectBanner/fvsrBanner above) — dim cover + centered glowing text —
      // so a Refine/Prompt Write run reads as "busy" the same way a render does, instead
      // of looking like the fields just silently stopped responding to clicks.
      const promptBusyOv = el("div", { text: "✨ Writing the prompt…", style: {
        display: "none", position: "absolute", inset: "0", zIndex: "5",
        alignItems: "center", justifyContent: "center", textAlign: "center",
        background: "rgba(0,0,0,0.75)", padding: "0 16px", borderRadius: "6px",
        color: "#b57bff", fontSize: "18px", fontWeight: "700",
        textShadow: "0 0 12px rgba(181,123,255,0.5)",
      }});
      promptListWrap.append(promptList, promptBusyOv);
      // Picture / Subject / Shot stay on the left; every other control is pushed to the right as one group.
      const promptRight = el("div", { style: { display: "flex", alignItems: "center", gap: "6px", marginLeft: "auto" } });
      for (const c of [...promptHdr.children]) if (c !== tagBtnRow) promptRight.appendChild(c);
      promptHdr.appendChild(promptRight);
      promptHdr.querySelectorAll("button, label").forEach(c => { c.style.whiteSpace = "nowrap"; c.style.flexShrink = "0"; });
      promptCount.style.whiteSpace = "nowrap";
      promptWrap.append(promptTitleRow, promptHdr, promptListWrap);
      // Shared by the main-screen Refine/Prompt Write buttons AND the Prompt Edit popup —
      // whichever one is running an LLM call locks every clip's prompt field here too,
      // since they all edit the same underlying state.prompts.
      ctx.setPromptBusy = (busy, label) => {
        promptBusyOv.textContent = label || "✨ Writing the prompt…";
        promptBusyOv.style.display = busy ? "flex" : "none";
        promptList.querySelectorAll("textarea").forEach(t => { t.disabled = busy; });
      };

      // ══ PREVIEW RESIZE ══════════════════════════════════════════════════════
      // The current preview height is the max the user can go back up to — dragging the
      // handle only shrinks it, and whatever height it gives up goes straight to the
      // prompt list below. RIGHT_H (and so the node's overall size) never changes; only
      // the split between the two boxes does.
      const PREVIEW_MIN_H = 220;
      const PREVIEW_H_KEY = "mmh3_preview_h";
      let previewH = Number(localStorage.getItem(PREVIEW_H_KEY)) || PREVIEW_SIZE;
      function applyPreviewH(h) {
        previewH = Math.min(PREVIEW_SIZE, Math.max(PREVIEW_MIN_H, h));
        previewBox.style.height = `${previewH}px`;
        promptWrap.style.height = `${PROMPT_H + (PREVIEW_SIZE - previewH)}px`;
      }
      applyPreviewH(previewH);

      const previewResizeHandle = el("div", { title: "Drag to resize the preview", style: {
        position: "absolute", left: "0", right: "0", bottom: "0", height: "8px",
        cursor: "ns-resize", zIndex: "7", display: "flex", alignItems: "center", justifyContent: "center",
      }});
      const previewResizeGrip = el("div", { style: {
        width: "40px", height: "3px", borderRadius: "2px", background: "rgba(255,255,255,0.35)",
        pointerEvents: "none",
      }});
      previewResizeHandle.appendChild(previewResizeGrip);
      previewResizeHandle.addEventListener("mouseenter", () => { previewResizeGrip.style.background = BRAND; });
      previewResizeHandle.addEventListener("mouseleave", () => { previewResizeGrip.style.background = "rgba(255,255,255,0.35)"; });
      // Pointer Capture, not window mousemove/mouseup: dragging this handle up crosses
      // over previewVid's native <video> controls, and the browser's own control layer can
      // swallow the mouseup there before it ever reaches a window-level listener - leaving
      // the drag "stuck" engaged forever (reported: resize bar stays grabbed after the
      // cursor passes over the playback toolbar). setPointerCapture pins ALL subsequent
      // pointer events to the handle itself regardless of what's under the cursor,
      // including native video controls, so pointerup always fires here.
      previewResizeHandle.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        previewResizeHandle.setPointerCapture(e.pointerId);
        const startY = e.clientY, startH = previewH;
        // The capture can still be lost (e.g. the progress banner above re-renders under the
        // cursor), and then pointerup never reaches the handle: also end on lostpointercapture,
        // on a move with no button held, and on a window-level pointerup — once.
        let ended = false;
        const onMove = (ev) => {
          if (ev.buttons === 0) { onUp(ev); return; }
          applyPreviewH(startH + (ev.clientY - startY));
        };
        const onUp = (ev) => {
          if (ended) return;
          ended = true;
          try { previewResizeHandle.releasePointerCapture(e.pointerId); } catch {}
          previewResizeHandle.removeEventListener("pointermove", onMove);
          previewResizeHandle.removeEventListener("pointerup", onUp);
          previewResizeHandle.removeEventListener("pointercancel", onUp);
          previewResizeHandle.removeEventListener("lostpointercapture", onUp);
          window.removeEventListener("pointermove", onMove, true);
          window.removeEventListener("pointerup", onUp, true);
          localStorage.setItem(PREVIEW_H_KEY, String(previewH));
        };
        previewResizeHandle.addEventListener("pointermove", onMove);
        previewResizeHandle.addEventListener("pointerup", onUp);
        previewResizeHandle.addEventListener("pointercancel", onUp);
        previewResizeHandle.addEventListener("lostpointercapture", onUp);
        window.addEventListener("pointermove", onMove, true);
        window.addEventListener("pointerup", onUp, true);
      });
      previewBox.appendChild(previewResizeHandle);

      function normPrompt(p) {
        return typeof p === "string" ? { text: p, firstFrame: "", enabled: true } : p;
      }
      // Per-clip prompt textareas (H3's shot list, one per clip): remembers a user's own
      // resize (native resize:vertical drag) across reloads, same pattern as the preview
      // box's own PREVIEW_H_KEY, and keeps every clip's field the same height as whichever
      // one was just resized (user: "h3하단 프롬포트 필드도 사용자가 사이즈 조절했으면
      // 기억하기. 그리고 추가된 어떤 클립이든 높이 사이즈를 조절하면 추가되어 있는 클립의
      // 프롬포트 필드 높이도 전부 동기화 시키기.").
      const PROMPT_TA_H_KEY = "mmh3_prompt_ta_h";
      // 1.5x the original 120px default (user: "지금보다 초기 사이즈를 1.5배 늘려서
      // 기본값으로 잡아줘"), plus a sane floor/ceiling so a bad reading (see below)
      // can't runaway in either direction.
      const PROMPT_TA_DEFAULT_H = 180;
      const PROMPT_TA_MIN_H = 80;
      const PROMPT_TA_MAX_H = 600;
      const clampPromptTAH = (h) => Math.min(PROMPT_TA_MAX_H, Math.max(PROMPT_TA_MIN_H, h));
      let promptTaH = clampPromptTAH(Number(localStorage.getItem(PROMPT_TA_H_KEY)) || PROMPT_TA_DEFAULT_H);
      let promptTAs = [];          // this render's textareas, for cross-syncing
      let promptTAObservers = [];  // disconnected before every re-render
      let syncingPromptTAHeights = false;
      // Bug (user: "사용자가 조절하면 기억한다고 했는데... 늘리지도 않았는데 늘어나서
      // 줄어들지 않아"): the ResizeObserver fired — and was trusted — for ANY size
      // change, including ones the browser itself causes (a fractional/DPI-rounded
      // layout pass, a re-render's first paint before fonts/scrollbars settle), not
      // just an actual drag on the native resize handle. Each stray tick got saved as
      // the new "user" height and pushed onto every clip's textarea, so it could only
      // ever ratchet up over a session, never back down. Gated behind an actual
      // mousedown-drag on one of the watched textareas now, so a layout-driven size
      // change is measured but ignored instead of adopted.
      let promptTAResizing = false;
      document.addEventListener("mousedown", (e) => {
        if (e.target && promptTAs.includes(e.target)) promptTAResizing = true;
      }, true);
      document.addEventListener("mouseup", () => { promptTAResizing = false; }, true);
      function watchPromptTA(ta) {
        promptTAs.push(ta);
        ta.style.height = `${promptTaH}px`;
        const ro = new ResizeObserver(() => {
          if (syncingPromptTAHeights || !promptTAResizing) return;
          const h = clampPromptTAH(Math.round(ta.getBoundingClientRect().height));
          if (!h || h === promptTaH) return;
          promptTaH = h;
          localStorage.setItem(PROMPT_TA_H_KEY, String(promptTaH));
          syncingPromptTAHeights = true;
          promptTAs.forEach(other => { if (other !== ta) other.style.height = `${promptTaH}px`; });
          syncingPromptTAHeights = false;
        });
        ro.observe(ta);
        promptTAObservers.push(ro);
      }
      // ↺ Reset — puts every clip's textarea back to the shared default height.
      function resetPromptTAHeights() {
        promptTaH = PROMPT_TA_DEFAULT_H;
        localStorage.setItem(PROMPT_TA_H_KEY, String(promptTaH));
        syncingPromptTAHeights = true;
        promptTAs.forEach(ta => { ta.style.height = `${promptTaH}px`; });
        syncingPromptTAHeights = false;
      }
      function renderPrompts() {
        promptTAObservers.forEach(ro => ro.disconnect());
        promptTAObservers = []; promptTAs = [];
        clear(promptList);
        const isLtx = state.generationMode === "ltxupscale";
        const isFaceRefine = state.generationMode === "facerefine";
        const isPostprocess = state.generationMode === "postprocess";
        const isImageGen = state.generationMode === "imagegen";
        // The bottom prompt area is per-mode: the H3 shot list, or (LTX Upscale / Face
        // Refine / Image Generator) one plain prompt box down here — same spot every mode
        // uses, not the left panel. Common / Split / Add are H3-only. Postprocess needs no
        // prompt at all — every control lives in the left panel's accordion, so this area
        // just says so instead of showing an empty/irrelevant box.
        const hideShotControls = isLtx || isFaceRefine || isPostprocess || isImageGen;
        commonBtn.style.display  = hideShotControls ? "none" : "";
        autoPromptLbl.style.display = hideShotControls ? "none" : "flex";
        splitBtn.style.display   = hideShotControls ? "none" : "";
        mergeBtn.style.display   = hideShotControls ? "none" : "";
        addBtn.style.display     = hideShotControls ? "none" : "";
        resetTAHBtn.style.display = hideShotControls ? "none" : "";
        // Picture/Subject/Shot tag-inserters and Refine/Prompt Write/Prompt Edit all act
        // on the H3 shot list's per-clip textareas (lastFocusedPromptTA/clip index) — none
        // of that exists in Image Generator's single plain prompt box, so they were dead
        // weight left visible there (user: "Picture Subject Shot 🔧 Refine ✨ Prompt Write
        // 📝 Prompt Edit 이거는 지우고").
        // Postprocess has no prompt at all, so these three are hidden there too.
        tagBtnRow.style.display = isImageGen || isPostprocess ? "none" : "";
        const isImgPrompt = isImageGen && state.imageGenMode !== "charsheet";
        refineBtn.style.display = (isImageGen && !isImgPrompt) || isPostprocess ? "none" : "";
        autoEnhLbl.style.display = isImgPrompt ? "flex" : "none";
        writeBtn.style.display  = isImageGen || isPostprocess ? "none" : "";
        const isCharSheetHdr = isImageGen && state.imageGenMode === "charsheet";
        // editBtn is repurposed as t2i/ref2i's own "🔍 Prompt Edit" (see its onclick's
        // imagegen branch) — only truly hidden for Character Sheet, which uses
        // sysPromptSaveBtn/ResetBtn in this same slot instead.
        editBtn.style.display = isCharSheetHdr || isPostprocess ? "none" : "";
        tplBtn.style.display = isImageGen && !isCharSheetHdr ? "" : "none";
        for (const b of [imgButtons.enhance, imgButtons.save]) b.style.display = isImgPrompt ? "" : "none";
        cameraCtl?.refresh();
        sysPromptSaveBtn.style.display  = isCharSheetHdr ? "" : "none";
        sysPromptResetBtn.style.display = isCharSheetHdr ? "" : "none";
        promptTitle.textContent = isLtx ? "UPSCALE PROMPT" : isFaceRefine ? "FACE REFINE PROMPT"
          : isPostprocess ? "POSTPROCESS" : isImageGen ? "IMAGE PROMPT" : "PROMPTS";
        promptList.style.gap = hideShotControls ? "6px" : "4px";
        if (isLtx) { renderLtxPrompt(); return; }
        if (isFaceRefine) { renderFaceRefinePrompt(); return; }
        if (isPostprocess) {
          promptList.appendChild(el("div", {
            text: "No prompt needed — pick a source clip and the effects to chain in the left panel, then hit Preview.",
            style: { fontSize: "12px", color: C.muted, lineHeight: "1.6", padding: "8px 2px" },
          }));
          return;
        }
        if (isImageGen) { renderImageGenPrompt(); return; }
        const plan = currentPlan();
        const onCount = state.prompts.filter(p => promptEnabled(p)).length;
        promptCount.textContent = `(${plan.promptCount} prompt${plan.promptCount > 1 ? "s" : ""} · ${onCount} on → ${plan.count} clip${plan.count > 1 ? "s" : ""} · ${plan.actualSeconds.toFixed(2)}s)`;
        state.prompts.forEach((raw, i) => {
          const p = normPrompt(raw);
          const on = promptEnabled(p);
          const line = el("div", { style: { display: "flex", gap: "4px", alignItems: "flex-start", opacity: on ? "1" : "0.5" } });
          const sideCol = el("div", { style: { width: "28px", flexShrink: "0", display: "flex", flexDirection: "column", gap: "2px", alignItems: "center", paddingTop: "5px" } });
          sideCol.appendChild(el("div", {
            text: `C${i + 1}`,
            style: { fontSize: "9px", fontWeight: "700", color: BRAND, whiteSpace: "nowrap" } }));
          const cb = el("input", { type: "checkbox" });
          cb.checked = on;
          cb.title = on ? "On — included in the run" : "Off — skipped when running";
          cb.style.cursor = "pointer";
          cb.addEventListener("change", () => {
            state.prompts[i] = normPrompt(state.prompts[i]);
            state.prompts[i].enabled = cb.checked;
            persist(); refreshPlan();
          });
          sideCol.appendChild(cb);
          const jsonBtn = el("button", {
            type: "button", text: "⬇", title: "Download this clip as a job.json for the h3-headless Hermes agent",
            style: { cursor: "pointer", background: "transparent", color: C.muted, border: "none", fontSize: "11px", padding: "0" },
          });
          jsonBtn.addEventListener("click", () => {
            const presetName = (matchPreset(state, state.userPresets) || matchPreset(state) || {}).label ?? null;
            const job = buildAgentJob(state, i, presetName);
            const seed = state.seedPerClip ? ((state.seed ?? 0) + i) % Number.MAX_SAFE_INTEGER : state.seed ?? 0;
            downloadAgentJob("h3", job, `MMH3_${job.mode}_${agentStamp()}_${seed}_${i + 1}.json`);
          });
          sideCol.appendChild(jsonBtn);

          const ta = el("textarea", { placeholder: i === 0 ? "Describe the shot…" : "(blank = reuse the previous prompt)", style: {
            flex: "1", minHeight: "120px", boxSizing: "border-box", background: C.bg2, color: C.text,
            border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px",
            fontSize: "12px", fontFamily: "inherit", outline: "none", resize: "vertical",
          }});
          ta.value = promptText(p);
          watchPromptTA(ta);
          ta.addEventListener("input", () => {
            state.prompts[i] = normPrompt(state.prompts[i]);
            state.prompts[i].text = ta.value;
            persist();
          });
          ta.dataset.clipIndex = String(i);
          // Same "@" list as Prompt Edit: this clip's library references (nothing for a file clip).
          attachAtComplete(ta, async () => (await libraryContextCached(libraryRefFor(clipAssets(state, i), state.generationMode)))?.items || []);
          ta.addEventListener("focus", () => { ta.style.borderColor = BRAND; lastFocusedPromptTA = ta; });
          ta.addEventListener("blur",  () => ta.style.borderColor = C.border);
          // KO / EN button: the English text is what the model gets, the Korean one is its view
          const bil = attachBilingual(ta, {
            target: () => (state.prompts[i] = normPrompt(state.prompts[i])), key: "text",
            persist, protect: () => h3ProtectWords(state), onError: (m) => showPopup(m, true),
          });

          const del = el("button", { type: "button", text: "✕", title: "Remove", style: {
            flexShrink: "0", cursor: "pointer", background: "transparent", color: C.muted,
            border: "none", fontSize: "11px", padding: "6px 2px",
          }});
          del.addEventListener("click", () => {
            if (state.prompts.length <= 1) state.prompts = [{ text: "", firstFrame: "", enabled: true }];
            else state.prompts.splice(i, 1);
            persist(); refreshPlan();
          });
          line.append(sideCol, bil.el, del);
          promptList.appendChild(line);
        });
      }
      // ── LTX Upscale — bottom prompt area (replaces the H3 shot list in this mode) ──
      // One prompt + one negative, and a ✨ that reads the source clip's first frame and
      // writes a matching prompt. The refine follows the prompt closely at low denoise, so
      // "matches the original" is the whole job — for a gallery pick we already have the
      // clip's saved prompt; for an upload the vision model reconstructs one.
      let _ltxBusy = false;
      async function grabSampleFrames(srcFile = state.ltxSource, perSec = 1.5, maxN = 10, minN = 3, edges = false) {
        // client-side: sample several frames spread across the clip (not just frame 0) and
        // upload each as a PNG — one frame alone can't show action or camera movement, and
        // the LTX-2.5 prompt format needs both. Roughly 1.5 frames/sec of clip, clamped so
        // a short clip still gets a minimum spread and a long one doesn't balloon the
        // vision call — LTX Upscale's own ceiling is ~8s/pass anyway.
        if (!srcFile) throw new Error("No source clip.");
        const v = document.createElement("video");
        v.src = `/view?filename=${encodeURIComponent(srcFile)}&type=input`;
        v.muted = true; v.crossOrigin = "anonymous";
        await new Promise((res, rej) => {
          v.addEventListener("loadeddata", res, { once: true });
          v.addEventListener("error", () => rej(new Error("Could not read the source video.")), { once: true });
          setTimeout(() => rej(new Error("Source video load timed out.")), 15000);
        });
        const dur = Math.max(0.1, v.duration || 0);
        const count = edges ? 2 : Math.min(maxN, Math.max(minN, Math.round(dur * perSec)));   // edges: just the first and the last frame
        const cv = document.createElement("canvas");
        cv.width = v.videoWidth || 1024; cv.height = v.videoHeight || 576;
        const ctx2d = cv.getContext("2d");
        const files = [];
        for (let i = 0; i < count; i++) {
          // spread across the clip, never quite touching either edge (encode padding / black frames)
          const t = edges ? (i === 0 ? Math.min(0.05, dur) : Math.max(0, dur - 0.05))
            : Math.min(dur - 0.05, Math.max(0.05, (dur * (i + 0.5)) / count));
          try { v.currentTime = t; await new Promise(r => v.addEventListener("seeked", r, { once: true })); } catch {}
          ctx2d.drawImage(v, 0, 0, cv.width, cv.height);
          const blob = await new Promise(r => cv.toBlob(r, "image/png"));
          files.push(await uploadMedia(new File([blob], `ltx_srcframe_${Date.now()}_${i}.png`, { type: "image/png" })));
        }
        return files;
      }
      // The ✨ vision setup, its own — not shared with H3. Configured in Settings.
      function ltxVisionLabel() {
        const backend = state.ltxVisionBackend || "native";
        if (backend === "openrouter")
          return `OpenRouter · ${(state.ltxVisionOrModel || "(model not set)").split("/").pop()}`;
        if (backend === "llamagguf")
          return `Llama GGUF · ${(state.ltxLlamaModel || "(model not set)").split(/[\\/]/).pop()}`;
        if (backend === "custom")
          return `Custom · ${state.ltxCustomModel || "(model not set)"}`;
        return `native CLIP · ${(state.ltxVisionClip || "(clip not set)").split(/[\\/]/).pop()}`;
      }
      const ltxCustomEp = () => ({ baseUrl: state.ltxCustomBase, model: state.ltxCustomModel, context: state.ltxCustomCtx, role: "ltx" });
      const ltxCustomMissing = () => !(state.ltxCustomBase && state.ltxCustomModel);
      // Same megapixel cap the Prompt Edit panel's Llama GGUF vision path uses, client-side
      // since there's no server hop for this call to do it in.
      async function ltxFilenameToB64(filename) {
        const resp = await fetch(`/view?filename=${encodeURIComponent(filename)}&type=input`);
        const blob = await resp.blob();
        const bitmap = await createImageBitmap(blob);
        const targetPixels = 1024 * 1024;
        const scale = Math.min(1, Math.sqrt(targetPixels / (bitmap.width * bitmap.height)));
        const w = Math.max(1, Math.round(bitmap.width * scale));
        const h = Math.max(1, Math.round(bitmap.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d").drawImage(bitmap, 0, 0, w, h);
        return canvas.toDataURL("image/jpeg", 0.92).split(",")[1] || "";
      }
      async function ltxWritePrompt() {
        if (_ltxBusy) return;
        if (!state.ltxSource) { showPopup("Pick a source clip first.", true); return; }
        const backend = state.ltxVisionBackend || "native";
        if (backend === "openrouter" && !(state.ltxVisionOrModel || "").trim()) {
          showPopup("Set the OpenRouter vision model in ⚙ Settings → Models → LTX Upscale.", true); return;
        }
        if (backend === "llamagguf" && !(state.ltxLlamaModel || "").trim()) {
          showPopup("Set the Llama GGUF model in ⚙ Settings → LLM Setting → LTX Upscale.", true); return;
        }
        if (backend === "custom" && ltxCustomMissing()) {
          showPopup("Connect Custom (LTX Upscale) needs an API base URL and a model ID - set them in ⚙ Settings → LLM Setting → LTX Upscale.", true); return;
        }
        if (backend === "native" && !(state.ltxVisionClip || "").trim()) {
          showPopup("Set the native vision CLIP in ⚙ Settings → Models → LTX Upscale (or switch that backend to OpenRouter).", true); return;
        }
        _ltxBusy = true; renderPrompts();
        try {
          const frames = await grabSampleFrames();
          const instr = (state.ltxLlmPrompt || "").trim()
            || "Describe this video frame as one text-to-image prompt matching exactly what is shown.";
          let text;
          if (backend === "openrouter") text = await analyzeImagesOpenRouter(frames, instr, state.ltxVisionOrModel);
          else if (backend === "custom") text = await analyzeImagesCustom(frames, instr, ltxCustomEp());
          else if (backend === "llamagguf") {
            // The shared /tj_studio_one/llm/image_to_prompt route takes one image per call —
            // same loop the Prompt Edit panel's own Llama GGUF vision path uses.
            const lines = [];
            for (const f of frames) {
              const b64 = await ltxFilenameToB64(f);
              lines.push(String(await analyzeImageLlama(b64, state.ltxLlamaModel, state.ltxLlamaMmproj, instr,
                state.h3LlamaNCtx, state.h3LlamaMaxTokens) || "").trim());
            }
            text = lines.join("\n");
          }
          else text = await analyzeImagesNative(state.ltxVisionClip, frames, instr, "ltxv");
          if (text && text.trim()) { state.ltxPrompt = text.trim(); persist(); showPopup(`Prompt written from ${frames.length} frames sampled across the clip.`, false); }
          else showPopup("The vision model returned nothing — try again or write the prompt by hand.", true);
        } catch (e) { showPopup(e.message, true); }
        _ltxBusy = false; renderPrompts();
      }
      // "H3 → LTX 2.5" — a gallery clip's saved prompt is a MiniMax-H3 structured brief;
      // rewrite it into a plain LTX-2.5 prompt. Text-only (no frame needed). Uses the same
      // LTX Upscale LLM configured in Settings.
      async function ltxConvertToLtx() {
        if (_ltxBusy) return;
        const src = String(state.ltxPrompt || "").trim();
        if (!src) { showPopup("Nothing to convert — the prompt box is empty. Load a gallery clip or use ✨.", true); return; }
        const backend = state.ltxVisionBackend || "native";
        if (backend === "openrouter" && !(state.ltxVisionOrModel || "").trim()) {
          showPopup("Set the OpenRouter model in ⚙ Settings → LLM Setting → LTX Upscale.", true); return;
        }
        if (backend === "llamagguf" && !(state.ltxLlamaModel || "").trim()) {
          showPopup("Set the Llama GGUF model in ⚙ Settings → LLM Setting → LTX Upscale.", true); return;
        }
        if (backend === "custom" && ltxCustomMissing()) {
          showPopup("Connect Custom (LTX Upscale) needs an API base URL and a model ID - set them in ⚙ Settings → LLM Setting → LTX Upscale.", true); return;
        }
        if (backend === "native" && !(state.ltxVisionClip || "").trim()) {
          showPopup("Set the native LLM CLIP in ⚙ Settings → LLM Setting → LTX Upscale.", true); return;
        }
        _ltxBusy = true; renderPrompts();
        try {
          const sys = (state.ltxConvertPrompt || "").trim() || "Rewrite this MiniMax-H3 brief as one LTX-2.5 prompt paragraph.";
          let text;
          if (backend === "openrouter") text = await writeBriefOpenRouter(sys, src, state.ltxVisionOrModel);
          else if (backend === "custom") text = await writeBriefCustom(sys, src, ltxCustomEp());
          else if (backend === "llamagguf")
            text = await writeBriefLlama(`${sys}\n\n${src}`, state.ltxLlamaModel, state.h3LlamaNCtx, state.h3LlamaMaxTokens);
          else text = await writeBriefNative(state.ltxVisionClip, sys, src, "ltxv");
          if (text && text.trim()) { state.ltxPrompt = text.trim(); persist(); showPopup("Converted the H3 brief to an LTX 2.5 prompt.", false); }
          else showPopup("The model returned nothing — try again.", true);
        } catch (e) { showPopup(e.message, true); }
        _ltxBusy = false; renderPrompts();
      }
      function renderLtxPrompt() {
        clear(promptList);
        promptCount.textContent = state.ltxSource ? "" : "(no source clip)";
        // Not flex:1 — promptList is a column flex container, so flex:1 there fights the
        // native resize handle (same bug fixed for Image Generator's own prompt box).
        const ta = el("textarea", {
          placeholder: "Prompt for the refine pass — should match the source clip closely. Gallery picks auto-fill from the clip's saved prompt; ✨ writes one from an upload.",
          style: { minHeight: "120px", width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
                   border: `1px solid ${C.border}`, borderRadius: "6px", padding: "8px", fontSize: "12px",
                   fontFamily: "inherit", outline: "none", resize: "vertical" },
        });
        ta.value = state.ltxPrompt || "";   // textarea content must be set as a property — el() only setAttribute()s
        ta.addEventListener("input", () => { state.ltxPrompt = ta.value; persist(); });
        ta.addEventListener("focus", () => ta.style.borderColor = BRAND);
        ta.addEventListener("blur", () => ta.style.borderColor = C.border);
        // While the LLM is writing, freeze the box so a stray keystroke can't be
        // overwritten by the result landing.
        if (_ltxBusy) {
          ta.disabled = true;
          ta.style.opacity = "0.6";
          ta.value = "✨ LLM is writing the prompt from the source clip — please wait…";
        }

        const enh = el("button", { type: "button", text: _ltxBusy ? "✨ …" : "✨ Write from frame", style: {
          cursor: _ltxBusy ? "wait" : "pointer", fontFamily: "inherit", fontSize: "11px", padding: "5px 10px",
          borderRadius: "6px", background: BRAND, color: "#fff", border: "none", fontWeight: "600",
          opacity: (_ltxBusy || !state.ltxSource) ? "0.55" : "1",
        }});
        enh.disabled = _ltxBusy || !state.ltxSource;
        enh.addEventListener("click", ltxWritePrompt);
        const conv = el("button", { type: "button", text: "H3 → LTX 2.5", title: "Rewrite the current prompt (a MiniMax H3 brief) as an LTX 2.5 prompt", style: {
          cursor: _ltxBusy ? "wait" : "pointer", fontFamily: "inherit", fontSize: "11px", padding: "5px 10px",
          borderRadius: "6px", background: C.bg3, color: C.text, border: `1px solid ${C.border}`,
          opacity: (_ltxBusy || !String(state.ltxPrompt || "").trim()) ? "0.55" : "1",
        }});
        conv.disabled = _ltxBusy || !String(state.ltxPrompt || "").trim();
        conv.addEventListener("click", ltxConvertToLtx);

        const neg = el("input", { type: "text", value: state.ltxNegPrompt || "",
          placeholder: "Negative (optional)", style: {
          width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
          border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px 8px", fontSize: "11px",
          fontFamily: "inherit", outline: "none" } });
        neg.addEventListener("input", () => { state.ltxNegPrompt = neg.value; persist(); });
        if (_ltxBusy) neg.disabled = true;

        const btnRow = el("div", { style: { display: "flex", gap: "6px", alignItems: "center", flexShrink: "0", flexWrap: "wrap" } });
        btnRow.append(enh, conv, el("div", { style: { flex: "1", minWidth: "0" } }),
          el("div", { text: `LLM: ${ltxVisionLabel()}`, title: "Configured in ⚙ Settings → LLM Setting → LTX Upscale",
            style: { fontSize: "10px", color: C.muted } }));

        promptList.style.gap = "6px";
        promptList.append(ta, neg, btnRow);
        if (_ltxBusy) promptList.append(el("div", {
          text: "⏳ Running the LLM — the prompt box is locked until it returns.",
          style: { fontSize: "10px", color: BRAND, fontWeight: "600" } }));
      }

      // Image Generator's bottom prompt box — plain single textarea, no LLM helpers (v1).
      // Character Sheet gets its own prompt field (state.charSheetPrompt), always
      // pre-filled with the reference workflow's own structured prompt (subject_
      // definitions/style_definitions/8-shot detailed_description) so the box never
      // starts blank — still fully editable, this is just the starting value.
      function renderImageGenPrompt() {
        clear(promptList);
        promptCount.textContent = "";
        const isCharSheet = state.imageGenMode === "charsheet";
        if (isCharSheet && !state.charSheetPrompt) { state.charSheetPrompt = CHARSHEET_PROMPT_TEMPLATE; persist(); }
        // Deliberately NOT flex:1 — promptList is a column flex container, so flex:1
        // there controls HEIGHT and fights the native resize handle on every re-layout
        // (the shot-list textarea's own flex:1 is safe because ITS parent is a row flex
        // container, where flex only affects width). minHeight alone plus resize:vertical
        // is what actually lets the user drag it taller.
        const ta = el("textarea", {
          placeholder: "Describe the image…",
          style: { minHeight: "120px", width: "100%", boxSizing: "border-box",
                   background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
                   borderRadius: "6px", padding: "8px", fontSize: "12px",
                   fontFamily: "inherit", outline: "none", resize: "vertical" },
        });
        ta.value = isCharSheet ? (state.charSheetPrompt || "") : (state.imgPrompt || "");
        ta.addEventListener("input", () => {
          if (isCharSheet) state.charSheetPrompt = ta.value; else state.imgPrompt = ta.value;
          persist(); cameraCtl?.refresh();
        });
        ta.addEventListener("focus", () => ta.style.borderColor = BRAND);
        ta.addEventListener("blur", () => ta.style.borderColor = C.border);
        // KO / EN button: the English text is what the model gets, the Korean one is its view
        const bil = attachBilingual(ta, {
          target: () => state, key: isCharSheet ? "charSheetPrompt" : "imgPrompt",
          persist, protect: () => h3ProtectWords(state), onError: (m) => showPopup(m, true),
        });
        promptList.style.gap = "6px";
        promptList.append(bil.el);
        // t2i/ref2i's "🔍 Prompt Edit" (editBtn, in promptHdr) needs a live handle on
        // whichever textarea is currently on screen — rebuilt every render, unlike
        // Krea2's own mount-once box.
        // "@" lists the R2I Asset Library references (nothing for files / T2I)
        if (!isCharSheet) attachAtComplete(ta, async () => {
          const ref = state.imageGenMode === "ref2i" ? imageLibraryRef(state) : null;
          return ref ? ((await libraryContextCached(ref))?.items || []) : [];
        });
        imgInlineTA = isCharSheet ? null : ta;
        imgInlineBil = isCharSheet ? null : bil;
        // Save/Reset for Character Sheet live in promptHdr (sysPromptSaveBtn/
        // sysPromptResetBtn) — same slot writeBtn/editBtn use for every other mode —
        // their visibility is synced from renderPrompts() alongside those.
      }

      // "Prompt Edit" in LTX mode → a modal: source video on top, prompt below.
      // ✓ Apply keeps the edits (they are already bound live to state) and syncs the
      // bottom area; ✕ Cancel reverts to the snapshot taken on open.
      // A saved set's own promptHeader (common) + one shot's text + promptFooter (the
      // sound/music tail) — the same three-part structure the main shot-list editor
      // composes per clip (core_minimax.js composeClipPrompt), but built directly from the
      // LOADED set's own header/footer rather than the live state's — these two modes have
      // no LoRA-trigger/suffix concept of their own, so only the three parts asked for.
      function composeSetPrompt(setData, shotText) {
        return [setData.promptHeader, shotText, setData.promptFooter]
          .map(s => (s || "").trim()).filter(Boolean).join("\n\n");
      }
      // Multiple shots in one set → let the user pick which one becomes the single prompt,
      // rather than silently always taking the first.
      function pickShotFromSet(setData) {
        return new Promise((resolve) => {
          const shots = setData.prompts.map(p => (typeof p === "string" ? p : (p?.text || "")));
          const overlay = el("div", { style: {
            position: "fixed", inset: "0", background: "rgba(0,0,0,0.75)", zIndex: "100055",
            display: "flex", alignItems: "center", justifyContent: "center", padding: "20px",
          }});
          const modal = el("div", { style: {
            background: C.bg, border: `1px solid ${C.border}`, borderRadius: "10px",
            width: "min(560px, 100%)", maxHeight: "80vh", overflowY: "auto", padding: "14px",
            display: "flex", flexDirection: "column", gap: "8px", boxSizing: "border-box",
          }});
          modal.append(el("div", { text: `"${setData.name || ""}" has ${shots.length} shots — pick one`,
            style: { fontSize: "13px", fontWeight: "700", color: C.text } }));
          let settled = false;
          const finish = (v) => { if (settled) return; settled = true; overlay.remove(); resolve(v); };
          shots.forEach((t, i) => {
            const item = el("button", { type: "button", style: {
              textAlign: "left", cursor: "pointer", fontFamily: "inherit", fontSize: "12px",
              padding: "8px 10px", borderRadius: "6px", background: C.bg2, color: C.text,
              border: `1px solid ${C.border}`,
            }});
            item.append(
              el("div", { text: `Shot ${i + 1}`, style: { fontSize: "10px", color: C.muted, marginBottom: "3px" } }),
              el("div", { text: t.trim() || "(empty)", style: { whiteSpace: "pre-wrap" } }),
            );
            item.addEventListener("click", () => finish(t));
            modal.appendChild(item);
          });
          modal.appendChild(el("button", { type: "button", text: "✕ Cancel", style: {
            alignSelf: "flex-end", cursor: "pointer", fontFamily: "inherit", fontSize: "11px",
            padding: "5px 10px", borderRadius: "6px", background: "transparent", color: C.err,
            border: `1px solid ${C.border}`,
          }, onclick: () => finish(null) }));
          overlay.addEventListener("click", (e) => { if (e.target === overlay) finish(null); });
          overlay.appendChild(modal);
          document.body.appendChild(overlay);
        });
      }
      // Shared "load a saved prompt preset" row for the LTX Upscale / Face Refine prompt-edit
      // modals — a select of the same server-side prompt sets the main shot-list editor
      // saves/loads (ui_prompt_edit_minimax.js's Prompt Sets), but these two modes have one
      // flat prompt, not a per-clip list. Loading composes header+shot+footer into a single
      // prompt (composeSetPrompt) and drops everything else the set carries (images,
      // ref video/audio) — per the user's explicit ask. A set with more than one shot pops
      // pickShotFromSet() to choose which shot goes into that single prompt.
      function promptPresetLoadRow(onLoad) {
        const wrap = el("div", { style: { display: "flex", gap: "6px", alignItems: "center" } });
        const sel = el("select", { style: {
          flex: "1", minWidth: "0", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
          borderRadius: "6px", padding: "5px 7px", fontSize: "11px", fontFamily: "inherit", outline: "none",
        }});
        const loadBtn = el("button", { type: "button", text: "📂 Load preset", title: "Load a saved prompt preset — composed as header + shot + sound/music, no images/refs", style: {
          cursor: "pointer", fontFamily: "inherit", fontSize: "11px", padding: "5px 10px", borderRadius: "6px",
          background: C.bg2, color: C.text, border: `1px solid ${C.border}`, flexShrink: "0",
        }});
        listPromptSets().then(sets => {
          clear(sel);
          if (!sets.length) sel.appendChild(el("option", { text: "(no saved prompt presets)", value: "" }));
          else sets.forEach(s => sel.appendChild(el("option", { text: `${s.name} · ${s.count}`, value: s.name })));
        }).catch(() => { clear(sel); sel.appendChild(el("option", { text: "(failed to load)", value: "" })); });
        loadBtn.addEventListener("click", async () => {
          const name = sel.value;
          if (!name) return;
          try {
            const s = await getPromptSet(name);
            const shots = Array.isArray(s.prompts) ? s.prompts : [];
            let shotText = "";
            if (shots.length > 1) {
              const picked = await pickShotFromSet({ ...s, name });
              if (picked == null) return;   // cancelled
              shotText = picked;
            } else if (shots.length === 1) {
              shotText = typeof shots[0] === "string" ? shots[0] : (shots[0]?.text || "");
            }
            onLoad(composeSetPrompt(s, shotText), name);
          } catch (e) {
            showPopup(`Load failed: ${e.message || e}`, true);
          }
        });
        wrap.append(sel, loadBtn);
        return wrap;
      }

      function openLtxPromptEdit() {
        const snap = { p: state.ltxPrompt || "", n: state.ltxNegPrompt || "" };
        const box = el("div", { style: {
          background: "#0e0e0e", border: `1px solid ${C.border}`, borderRadius: "10px",
          width: "760px", maxWidth: "94%", maxHeight: "90vh", display: "flex", flexDirection: "column",
          overflow: "hidden", boxShadow: "0 16px 50px rgba(0,0,0,0.65)" } });
        const head = el("div", { style: {
          display: "flex", alignItems: "center", gap: "8px", padding: "10px 12px",
          borderBottom: `1px solid ${C.border}`, flexShrink: "0" } },
          [el("div", { text: "📝 Upscale prompt", style: { color: "#fff", fontSize: "13px", fontWeight: "700", flex: "1" } })]);
        const ov = el("div", { style: {
          position: "fixed", inset: "0", zIndex: "100050", display: "flex", alignItems: "center",
          justifyContent: "center", background: "rgba(0,0,0,0.72)" } }, [box]);
        const finish = (apply) => {
          if (!apply) { state.ltxPrompt = snap.p; state.ltxNegPrompt = snap.n; }
          persist(); ov.remove();
          try { renderPrompts(); } catch (e) { console.warn("[MMH3] LTX prompt sync:", e); }
        };
        ov.addEventListener("mousedown", e => { if (e.target === ov) finish(true); });
        head.appendChild(el("button", { type: "button", text: "✕ Cancel", style: {
          cursor: "pointer", fontFamily: "inherit", fontSize: "11px", padding: "4px 10px", borderRadius: "6px",
          background: "transparent", color: C.err, border: `1px solid ${C.border}` }, onclick: () => finish(false) }));

        const body = el("div", { style: { display: "flex", flexDirection: "column", gap: "10px", padding: "12px", overflow: "auto" } });

        // — source video on top —
        if (state.ltxSource) {
          const pv = el("video", { src: `/view?filename=${encodeURIComponent(state.ltxSource)}&type=input`,
            controls: true, muted: true, loop: true, preload: "metadata",
            style: { width: "100%", maxHeight: "300px", objectFit: "contain", borderRadius: "6px", background: "#000" } });
          body.append(pv);
          if (_ltxSrcInfo) body.append(el("div", {
            text: `${_ltxSrcInfo.width}×${_ltxSrcInfo.height} · ${(_ltxSrcInfo.duration || 0).toFixed(2)}s · ${(_ltxSrcInfo.fps || 0).toFixed(2)} fps · ${_ltxSrcInfo.has_audio ? "audio" : "no audio"}`,
            style: { fontSize: "10px", color: C.muted } }));
        } else {
          body.append(el("div", { text: "No source clip — pick one in the left panel.", style: { fontSize: "11px", color: C.warn } }));
        }

        // — LLM backend + model — changing it here also writes the Settings config
        //   so the two stay in sync (Settings re-reads config each time it opens).
        const llmWrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } });
        const syncLlmCfg = () => saveConfig({
          ltx_vision_backend: state.ltxVisionBackend || "native",
          ltx_vision_clip:    state.ltxVisionClip    || "",
          ltx_vision_or_model: state.ltxVisionOrModel || "",
          ltx_custom_base:    state.ltxCustomBase    || "",
          ltx_custom_model:   state.ltxCustomModel   || "",
          ltx_custom_ctx:     state.ltxCustomCtx     ?? 0,
        }).catch(() => {});
        function renderLlmPicker() {
          clear(llmWrap);
          const backend = state.ltxVisionBackend || "native";
          const bSel = select(
            [{ value: "native", label: "Native CLIP (local)" }, { value: "openrouter", label: "OpenRouter (cloud)" },
             { value: "custom", label: "Connect Custom" }],
            backend, v => { state.ltxVisionBackend = v; persist(); syncLlmCfg(); renderLlmPicker(); llmLabel.textContent = `LLM: ${ltxVisionLabel()}`; });
          let mSel;
          if (backend === "custom") {
            // The URL / key / context live in ⚙ Settings → LLM Setting → LTX Upscale; only the
            // model id is quick to change here.
            mSel = el("input", { type: "text", value: state.ltxCustomModel || "", placeholder: "model id (URL + key: Settings → LLM Setting)",
              style: { width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
                border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px", fontSize: "12px", fontFamily: "inherit", outline: "none" } });
            mSel.addEventListener("change", () => { state.ltxCustomModel = mSel.value.trim(); persist(); syncLlmCfg(); llmLabel.textContent = `LLM: ${ltxVisionLabel()}`; });
          } else if (backend === "openrouter") {
            mSel = el("select", { style: { width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
              border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px", fontSize: "12px", fontFamily: "inherit", outline: "none" } },
              [el("option", { value: state.ltxVisionOrModel || "", text: state.ltxVisionOrModel || "loading models…" })]);
            mSel.addEventListener("change", () => { state.ltxVisionOrModel = mSel.value; persist(); syncLlmCfg(); llmLabel.textContent = `LLM: ${ltxVisionLabel()}`; });
            fetch("/music_one/openrouter_models").then(r => r.json()).then(d => {
              const ms = d.models || []; clear(mSel);
              if (!ms.length) mSel.appendChild(el("option", { value: "", text: "(no models — set the OpenRouter key in Settings)" }));
              ms.forEach(m => mSel.appendChild(el("option", { value: m, text: m, ...(m === state.ltxVisionOrModel ? { selected: "selected" } : {}) })));
              if (!state.ltxVisionOrModel && ms[0]) { state.ltxVisionOrModel = ms[0]; persist(); syncLlmCfg(); llmLabel.textContent = `LLM: ${ltxVisionLabel()}`; }
            }).catch(() => {});
          } else {
            const te = ["none", ...((ctx.availableModels?.text_encoders_all || ctx.availableModels?.text_encoders || []).filter(x => x !== "none"))];
            mSel = select(te.map(x => ({ value: x, label: x })), state.ltxVisionClip || "none",
              v => { state.ltxVisionClip = v === "none" ? "" : v; persist(); syncLlmCfg(); llmLabel.textContent = `LLM: ${ltxVisionLabel()}`; });
          }
          llmWrap.append(row([
            col([label("LLM backend"), bSel]),
            col([label(backend === "openrouter" ? "OpenRouter model" : backend === "custom" ? "Model ID" : "Vision CLIP"), mSel]),
          ]));
        }

        // — prompt below —
        const bigTA = el("textarea", { style: {
          width: "100%", minHeight: "200px", boxSizing: "border-box", background: C.bg2, color: C.text,
          border: `1px solid ${C.border}`, borderRadius: "6px", padding: "10px", fontSize: "13px",
          fontFamily: "inherit", outline: "none", resize: "vertical" } });
        bigTA.value = state.ltxPrompt || "";   // textarea text is a property, not an attribute
        bigTA.addEventListener("input", () => { state.ltxPrompt = bigTA.value; persist(); });
        const bigNeg = el("input", { type: "text", value: state.ltxNegPrompt || "", placeholder: "Negative (optional)", style: {
          width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
          borderRadius: "6px", padding: "8px", fontSize: "12px", fontFamily: "inherit", outline: "none" } });
        bigNeg.addEventListener("input", () => { state.ltxNegPrompt = bigNeg.value; persist(); });
        const llmLabel = el("div", { text: `LLM: ${ltxVisionLabel()}`, style: { fontSize: "10px", color: C.muted, alignSelf: "center" } });
        // Lock the prompt box while the LLM runs so a keystroke can't collide with the result.
        const lockBig = (on, msg) => {
          bigTA.disabled = on; bigNeg.disabled = on; enh2.disabled = on || !state.ltxSource;
          conv2.disabled = on || !String(state.ltxPrompt || "").trim();
          bigTA.style.opacity = on ? "0.6" : "1";
          if (on) bigTA.value = msg || "✨ LLM is writing — please wait…";
        };
        const enh2 = button("✨ Write from frame", async () => {
          lockBig(true, "✨ LLM is writing the prompt from the source clip's first frame…");
          try { await ltxWritePrompt(); } finally { lockBig(false); bigTA.value = state.ltxPrompt || ""; renderLlmPicker(); }
        }, "primary");
        enh2.disabled = _ltxBusy || !state.ltxSource;
        const conv2 = button("H3 → LTX 2.5", async () => {
          lockBig(true, "🔄 Converting the H3 brief to an LTX 2.5 prompt…");
          try { await ltxConvertToLtx(); } finally { lockBig(false); bigTA.value = state.ltxPrompt || ""; renderLlmPicker(); }
        }, "default");
        conv2.disabled = _ltxBusy || !String(state.ltxPrompt || "").trim();
        renderLlmPicker();
        const presetRow = promptPresetLoadRow((text, name) => {
          state.ltxPrompt = text; bigTA.value = text; persist();
          showPopup(`Loaded prompt from "${name}".`, false);
        });
        body.append(label("LLM"), llmWrap, label("Prompt"), presetRow, bigTA, label("Negative"), bigNeg,
          row([enh2, conv2, el("div", { style: { flex: "1" } }), llmLabel]));

        const foot = el("div", { style: {
          display: "flex", gap: "8px", padding: "10px 12px", borderTop: `1px solid ${C.border}`, flexShrink: "0", justifyContent: "flex-end" } });
        foot.append(
          button("✕ Cancel", () => finish(false), "default"),
          button("✓ Apply", () => finish(true), "primary"),
        );

        box.append(head, body, foot);
        document.body.appendChild(ov);
        bigTA.focus();
      }

      // Face Refine's bottom prompt strip — same spot every mode's prompt lives in, not
      // the left panel (LTX Upscale's own pattern, moved here per user feedback: the left
      // panel is for the source card + refine params, not the prompt text).
      function renderFaceRefinePrompt() {
        clear(promptList);
        promptCount.textContent = state.frSource ? "" : "(no source clip)";
        // Not flex:1 — same resize-handle fix as the LTX/Image Generator prompt boxes.
        const ta = el("textarea", {
          placeholder: "Describe the clip (character, scene) — helps H3 re-render the face consistently.",
          style: { minHeight: "120px", width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
                   border: `1px solid ${C.border}`, borderRadius: "6px", padding: "8px", fontSize: "12px",
                   fontFamily: "inherit", outline: "none", resize: "vertical" },
        });
        ta.value = state.frPrompt || "";   // textarea content must be set as a property
        ta.addEventListener("input", () => { state.frPrompt = ta.value; persist(); });
        ta.addEventListener("focus", () => ta.style.borderColor = BRAND);
        ta.addEventListener("blur", () => ta.style.borderColor = C.border);
        // KO / EN button: the English text is what the model gets, the Korean one is its view
        const bil = attachBilingual(ta, { target: () => state, key: "frPrompt", persist, protect: () => h3ProtectWords(state), onError: (m) => showPopup(m, true) });
        promptList.style.gap = "6px";
        promptList.append(bil.el);
      }

      // "Prompt Edit" in Face Refine mode → a modal: source clip on top, prompt below,
      // view/edit only (no LLM write button — Face Refine has no vision feature yet).
      function openFaceRefinePromptEdit() {
        const snap = { p: state.frPrompt || "", ko: state.frPromptKo, newest: state.frPromptNewest, view: state.frPromptView };
        const box = el("div", { style: {
          background: "#0e0e0e", border: `1px solid ${C.border}`, borderRadius: "10px",
          width: "760px", maxWidth: "94%", maxHeight: "90vh", display: "flex", flexDirection: "column",
          overflow: "hidden", boxShadow: "0 16px 50px rgba(0,0,0,0.65)" } });
        const head = el("div", { style: {
          display: "flex", alignItems: "center", gap: "8px", padding: "10px 12px",
          borderBottom: `1px solid ${C.border}`, flexShrink: "0" } },
          [el("div", { text: "📝 Face Refine prompt", style: { color: "#fff", fontSize: "13px", fontWeight: "700", flex: "1" } })]);
        const ov = el("div", { style: {
          position: "fixed", inset: "0", zIndex: "100050", display: "flex", alignItems: "center",
          justifyContent: "center", background: "rgba(0,0,0,0.72)" } }, [box]);
        const finish = (apply) => {
          if (!apply) {
            state.frPrompt = snap.p;
            for (const [k, v] of [["frPromptKo", snap.ko], ["frPromptNewest", snap.newest], ["frPromptView", snap.view]]) { if (v === undefined) delete state[k]; else state[k] = v; }
          }
          persist(); ov.remove();
          try { renderPrompts(); } catch (e) { console.warn("[MMH3] Face Refine prompt sync:", e); }
        };
        ov.addEventListener("mousedown", e => { if (e.target === ov) finish(true); });
        head.appendChild(el("button", { type: "button", text: "✕ Cancel", style: {
          cursor: "pointer", fontFamily: "inherit", fontSize: "11px", padding: "4px 10px", borderRadius: "6px",
          background: "transparent", color: C.err, border: `1px solid ${C.border}` }, onclick: () => finish(false) }));

        const body = el("div", { style: { display: "flex", flexDirection: "column", gap: "10px", padding: "12px", overflow: "auto" } });
        if (state.frSource) {
          const pv = el("video", { src: `/view?filename=${encodeURIComponent(state.frSource)}&type=input`,
            controls: true, muted: true, loop: true, preload: "metadata",
            style: { width: "100%", maxHeight: "300px", objectFit: "contain", borderRadius: "6px", background: "#000" } });
          body.append(pv);
        } else {
          body.append(el("div", { text: "No source clip — pick one in the left panel.", style: { fontSize: "11px", color: C.warn } }));
        }

        const bigTA = el("textarea", { style: {
          width: "100%", minHeight: "200px", boxSizing: "border-box", background: C.bg2, color: C.text,
          border: `1px solid ${C.border}`, borderRadius: "6px", padding: "10px", fontSize: "13px",
          fontFamily: "inherit", outline: "none", resize: "vertical" } });
        bigTA.value = state.frPrompt || "";
        bigTA.addEventListener("input", () => { state.frPrompt = bigTA.value; persist(); });
        const bigBil = attachBilingual(bigTA, { target: () => state, key: "frPrompt", persist, protect: () => h3ProtectWords(state), onError: (m) => showPopup(m, true) });
        const presetRow = promptPresetLoadRow((text, name) => {
          fieldSetBoth(state, "frPrompt", text, ""); bigBil.refresh(); persist();
          showPopup(`Loaded prompt from "${name}".`, false);
        });
        body.append(label("Prompt"), presetRow, bigBil.el);

        const foot = el("div", { style: {
          display: "flex", gap: "8px", padding: "10px 12px", borderTop: `1px solid ${C.border}`, flexShrink: "0", justifyContent: "flex-end" } });
        foot.append(
          button("✕ Cancel", () => finish(false), "default"),
          button("✓ Apply", () => finish(true), "primary"),
        );

        box.append(head, body, foot);
        document.body.appendChild(ov);
        bigTA.focus();
      }

      addBtn.addEventListener("click", () => {
        state.prompts.push({ text: "", firstFrame: "", enabled: true });
        persist(); refreshPlan();
      });
      splitBtn.addEventListener("click", async () => {
        // the split reads the English text: a Korean-only edit is translated first
        try { await ensureEnglishPrompts("video"); } catch (e) { showPopup(e.message, true); return; }
        const joined = state.prompts.map(promptText).filter(t => t && t.trim()).join("\n\n");
        if (!joined.trim()) { showPopup("Nothing to split — write the brief in the first box.", true); return; }
        // The style preamble and the sound/music tail are what every clip needs to look
        // and sound like the same piece. Splitting used to glue them onto the first and
        // last clip, leaving everything in between without them, so lift them out as the
        // common header/footer instead — composeClipPrompt then gives them to each clip.
        const { header, shots, footer } = parseBrief(joined);
        if (shots.length <= 1) { showPopup("Could not find clip boundaries ([Shot N], --- or blank lines).", true); return; }
        const parts = groupShots(shots, shots.length);
        // new English text: the old Korean view of the common pair is cleared (the KO / EN button writes it again)
        if (header) fieldSetBoth(state, "promptHeader", header, "");
        if (footer) fieldSetBoth(state, "promptFooter", footer, "");
        state.prompts = parts.map(t => ({ text: t, firstFrame: "", enabled: true }));
        persist(); refreshPlan();
        const carried = [header && "header", footer && "tail"].filter(Boolean).join(" + ");
        showPopup(`Split into ${parts.length} clips${carried ? ` — shared ${carried} kept on every clip` : ""}.`, false);
      });

      rightPanel.append(previewBox, statusWrap, promptWrap);
      mainRow.append(leftOuter, rightPanel);
      root.appendChild(mainRow);

      // Asset tab: the reference asset library, same height as the generation screen.
      const assetBrowser = mountAssetBrowser({ height: RIGHT_H, mods: { getState: () => state, onUse: (m) => {
        // "Use in RefMod": the mod goes into the first empty slot (or a new one), and the layer is switched on
        const rm = state.refMod = normalizeRefMod(state.refMod);
        if (!rm.slots.some(s => s.name === m.name)) {
          const free = rm.slots.find(s => !s.name);
          if (free) free.name = m.name; else if (rm.slots.length < REFMOD_MAX_SLOTS) rm.slots.push({ name: m.name, strength: 1, copies: 1 });
        }
        rm.on = true; persist(); renderLeft();
      } } });
      const assetRow = el("div", { style: { display: "none" } }, [assetBrowser.el]);
      root.appendChild(assetRow);
      function setAssetView(on) {
        assetView = on;
        mainRow.style.display = on ? "none" : "flex";
        assetRow.style.display = on ? "block" : "none";
        if (on) assetBrowser.reload(); else assetBrowser.stop();
      }

      // ══ LEFT PANEL ══════════════════════════════════════════════════════════
      function currentPlan() { return clipPlan(state); }

      let planLine = null, totalLine = null;
      let canvasAcc = null, clipLenAcc = null;   // accordions whose summary line refreshPlan() keeps current
      function refreshPlan() {
        const p = currentPlan();
        const { width, height } = resolveResolution(state.aspect, state.megapixels);
        if (totalLine) {
          // Total length is derived, never typed: prompts x their repeat x clip length.
          // One-Take + auto-stitch trims `overlap` seconds off every clip after the first,
          // so the naive sum ("single") and what actually gets saved ("onetake") diverge —
          // show both rather than silently picking one.
          if (p.isOneTakeStitched && p.count > 1) {
            totalLine.innerHTML =
              `<span style="font-size:13px;color:${C.muted}">single: </span>`
              + `<span style="font-size:15px;font-weight:700;color:${C.muted}">${p.actualSeconds.toFixed(2)}s</span>`
              + `<span style="font-size:13px;color:${C.muted}"> / </span>`
              + `<span style="font-size:13px;color:${C.muted}">onetake: </span>`
              + `<span style="font-size:20px;font-weight:700;color:${BRAND}">${p.stitchedSeconds.toFixed(2)}s</span>`
              + `<span style="font-size:11px;color:${C.muted}"> total</span>`;
          } else {
            totalLine.innerHTML =
              `<span style="font-size:20px;font-weight:700;color:${BRAND}">${p.actualSeconds.toFixed(2)}s</span>`
              + `<span style="font-size:11px;color:${C.muted}"> total</span>`;
          }
        }
        if (planLine) {
          planLine.innerHTML =
            `<b>${p.count}</b> clip${p.count > 1 ? "s" : ""} from <b>${p.promptCount}</b> prompt${p.promptCount > 1 ? "s" : ""}`
            + ` · est. <b>${formatDuration(p.estimateMinutes)}</b>`
            + `<br><span style="color:${C.muted}">${width}×${height} · ${p.clipSec.toFixed(2)}s/clip · ${state.clipFrames} frames</span>`;
        }
        const setSummary = (acc, text) => { if (acc?._summary) { acc._summary.textContent = text; acc._summary.title = text; } };
        setSummary(canvasAcc, `${state.aspect} · ${state.megapixels ?? 1.0} MP`);
        setSummary(clipLenAcc, `${p.clipSec.toFixed(2)}s × ${p.count} · ${(p.isOneTakeStitched && p.count > 1 ? p.stitchedSeconds : p.actualSeconds).toFixed(2)}s total`);
        renderPrompts();
      }
      ctx.refreshPlan = refreshPlan;
      ctx.refreshModes = () => { renderPills(); renderLeft(); renderPrompts(); };

      // Audio for the lock: pick something already in ComfyUI's input folder, or
      // upload one. Same two-control shape the reference-audio rows use.
      function audioFilePicker() {
        const files = ctx.audioFiles || [];
        const opts = ['', ...files].map(f => ({ value: f, label: f || (ctx.audioFiles ? '— pick a file —' : 'loading…') }));
        const sel = select(opts, state.lockAudioFile || '', v => { state.lockAudioFile = v; persist(); renderLeft(); });
        const up = el('button', { type: 'button', text: '⬆', title: 'Upload', style: {
          cursor: 'pointer', fontFamily: 'inherit', fontSize: '10px', padding: '4px', width: '26px',
          borderRadius: '5px', background: C.bg3, color: C.text, border: `1px solid ${C.border}`, flexShrink: '0',
        }});
        const inp = el('input', { type: 'file', accept: 'audio/*', style: { display: 'none' } });
        up.addEventListener('click', () => inp.click());
        inp.addEventListener('change', async () => {
          const f = inp.files[0]; inp.value = '';
          if (!f) return;
          up.textContent = '…';
          try {
            state.lockAudioFile = await uploadMedia(f);
            ctx.audioFiles = null;                 // force a refetch so it lists
            persist(); loadAudioFiles(); renderLeft();
          } catch (e) { showPopup(e.message, true); up.textContent = '⬆'; }
        });
        const mm = el('button', { type: 'button', text: '🎵', title: 'Pick from the MusicMaker playlist', style: {
          cursor: 'pointer', fontFamily: 'inherit', fontSize: '10px', padding: '4px', width: '26px',
          borderRadius: '5px', background: C.bg3, color: C.text, border: `1px solid ${C.border}`, flexShrink: '0',
        }});
        mm.addEventListener('click', () => openAudioGalleryPicker((name) => {
          state.lockAudioFile = name;
          ctx.audioFiles = null;
          persist(); loadAudioFiles(); renderLeft();
        }));
        return col([row([col([sel]), up, mm, inp]), state.lockAudioFile ? audioPreviewPlayer(state.lockAudioFile) : null]);
      }

      // Playback + trim controls for the locked audio file. Playback/seek stay confined to
      // the trimmed range ([effStart, effEnd]) — content outside it never reaches Audio Lock
      // either, so previewing it would be misleading.
      function audioPreviewPlayer(filename) {
        const audio = el("audio", { preload: "metadata", src: `/view?filename=${encodeURIComponent(filename)}&type=input`, style: { display: "none" } });
        const playBtn = el("button", { type: "button", text: "▶", style: {
          cursor: "pointer", fontFamily: "inherit", fontSize: "11px", width: "26px", height: "26px",
          borderRadius: "5px", background: C.bg3, color: C.text, border: `1px solid ${C.border}`, flexShrink: "0",
        }});
        const timeLbl = el("span", { text: "0:00 / 0:00", style: { fontSize: "10px", color: C.muted, minWidth: "72px", textAlign: "center", flexShrink: "0" } });
        const seek = el("input", { type: "range", min: "0", max: "1000", value: "0", class: "mmh3-seek", style: { flex: "1", minWidth: "0" } });
        let seeking = false, loopOn = false;
        const loopBtn = el("button", { type: "button", text: "🔁", title: "Loop the trimmed range", style: {
          cursor: "pointer", fontFamily: "inherit", fontSize: "11px", width: "26px", height: "26px",
          borderRadius: "5px", background: C.bg3, color: C.muted, border: `1px solid ${C.border}`, flexShrink: "0",
        }});
        loopBtn.addEventListener("click", () => {
          loopOn = !loopOn;
          loopBtn.style.background = loopOn ? BRAND : C.bg3;
          loopBtn.style.color = loopOn ? "#fff" : C.muted;
        });

        const fmt = s => {
          if (!isFinite(s) || s < 0) return "0:00";
          const m = Math.floor(s / 60), ss = Math.floor(s % 60).toString().padStart(2, "0");
          return `${m}:${ss}`;
        };
        const effStart = () => Math.max(0, state.audioLockTrimStart || 0);
        const effEnd = () => {
          const dur = audio.duration || 0;
          const e = state.audioLockTrimEnd || 0;
          return e > 0 ? Math.min(e, dur || e) : dur;
        };

        playBtn.addEventListener("click", () => {
          if (audio.paused) {
            const s = effStart(), e = effEnd();
            if (audio.currentTime < s || (e > s && audio.currentTime >= e)) audio.currentTime = s;
            audio.play().catch(() => {});
          } else audio.pause();
        });
        audio.addEventListener("play",  () => { playBtn.textContent = "⏸"; });
        audio.addEventListener("pause", () => { playBtn.textContent = "▶"; });
        audio.addEventListener("ended", () => { playBtn.textContent = "▶"; });
        audio.addEventListener("timeupdate", () => {
          if (seeking) return;
          const s = effStart(), e = effEnd();
          if (e > s && audio.currentTime >= e) {
            if (loopOn) { audio.currentTime = s; audio.play().catch(() => {}); }
            else { audio.pause(); audio.currentTime = e; }
          }
          const span = Math.max(0.001, e - s);
          const pos = Math.min(1, Math.max(0, (audio.currentTime - s) / span));
          seek.value = String(pos * 1000);
          timeLbl.textContent = `${fmt(Math.max(0, audio.currentTime - s))} / ${fmt(span)}`;
        });
        audio.addEventListener("loadedmetadata", () => {
          audio.currentTime = effStart();
          timeLbl.textContent = `0:00 / ${fmt(effEnd() - effStart())}`;
          updateTrimHint();
        });
        seek.addEventListener("input", () => {
          seeking = true;
          const s = effStart(), e = effEnd(), span = Math.max(0.001, e - s);
          audio.currentTime = s + (parseFloat(seek.value) / 1000) * span;
          timeLbl.textContent = `${fmt(audio.currentTime - s)} / ${fmt(span)}`;
        });
        seek.addEventListener("change", () => { seeking = false; });

        const trimHint = el("div", { text: "", style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } });
        function updateTrimHint() {
          const dur = audio.duration || 0;
          const s = effStart(), e = effEnd(), len = Math.max(0, e - s);
          trimHint.textContent = dur
            ? `Usable range: ${fmt(s)} – ${fmt(e)} (${len.toFixed(1)}s) — preview is confined to this range too`
            : "";
          if (audio.currentTime < s || (e > s && audio.currentTime > e)) audio.currentTime = s;
          const span = Math.max(0.001, e - s);
          const pos = Math.min(1, Math.max(0, (audio.currentTime - s) / span));
          seek.value = String(pos * 1000);
          timeLbl.textContent = `${fmt(Math.max(0, audio.currentTime - s))} / ${fmt(span)}`;
        }
        // Fixed width, not flex-grow — the buttons next to these fields already claim a
        // known amount of space in the node's ~276px panel, and a plain flex-item with
        // width:100% (numberField's own style) collapsed to 0 here instead of filling the
        // remainder, so give it something concrete to size against instead.
        const startField = numberField(state.audioLockTrimStart || 0, v => { state.audioLockTrimStart = Math.max(0, v); persist(); updateTrimHint(); }, 0.1);
        const endField   = numberField(state.audioLockTrimEnd   || 0, v => { state.audioLockTrimEnd   = Math.max(0, v); persist(); updateTrimHint(); }, 0.1);
        startField.style.width = "64px"; startField.style.flexShrink = "0";
        endField.style.width   = "64px"; endField.style.flexShrink   = "0";
        // Short labels on purpose — the node's ~276px panel is much narrower than the web
        // app's, and "At playhead"/"Full length" alongside a number field wouldn't fit
        // (the field would get crushed to a sliver, which is exactly what happened before).
        const setBtnStyle = { cursor: "pointer", fontFamily: "inherit", fontSize: "10px", padding: "4px 6px", borderRadius: "5px", background: C.bg3, color: C.text, border: `1px solid ${C.border}`, flexShrink: "0" };
        const setStartBtn   = el("button", { type: "button", text: "Now",  title: "Set to current playhead position", style: setBtnStyle });
        const setEndBtn      = el("button", { type: "button", text: "Now",  title: "Set to current playhead position", style: setBtnStyle });
        const setEndFullBtn = el("button", { type: "button", text: "Full", title: "Set to the full length of the file", style: setBtnStyle });
        setStartBtn.addEventListener("click", () => {
          state.audioLockTrimStart = Math.round((audio.currentTime || 0) * 100) / 100;
          startField.value = String(state.audioLockTrimStart); persist(); updateTrimHint();
        });
        setEndBtn.addEventListener("click", () => {
          state.audioLockTrimEnd = Math.round((audio.currentTime || 0) * 100) / 100;
          endField.value = String(state.audioLockTrimEnd); persist(); updateTrimHint();
        });
        setEndFullBtn.addEventListener("click", () => {
          state.audioLockTrimEnd = Math.round((audio.duration || 0) * 100) / 100;
          endField.value = String(state.audioLockTrimEnd); persist(); updateTrimHint();
        });
        updateTrimHint();

        // Stacked full-width, not side-by-side — at half the ~276px panel width there's no
        // room left for a usable number field once a couple of buttons sit next to it.
        const trimRow = row([
          col([label("Trim start (s)"), row([startField, setStartBtn])]),
          col([label("Trim End (s)"), row([col([endField]), setEndBtn, setEndFullBtn])]),
        ]);

        return col([row([playBtn, loopBtn, seek, timeLbl, audio], "6px"), trimRow, trimHint]);
      }

      function checkboxRow(text, checked, onChange, opts) {
        const { disabled = false, title = "" } = opts || {};
        const chk = el("input", { type: "checkbox" });
        chk.checked = !!checked;
        chk.disabled = disabled;
        chk.addEventListener("change", () => onChange(chk.checked));
        const label = el("label", { style: { display: "flex", alignItems: "center", gap: "6px",
          fontSize: "11px", color: disabled ? C.muted : C.text, cursor: disabled ? "default" : "pointer" } },
          [chk, el("span", { text })]);
        if (title) label.title = title;
        return label;
      }

      /**
       * A collapsible left-panel section.
       *
       * The panel is narrow and the pipeline now has enough knobs that showing them all
       * at once buries the ones being used. Collapsed sections still carry a summary of
       * what they're set to, so the column reads as a status list without expanding
       * anything; `state.accordion` remembers what was open, so a reopened workflow
       * looks the way it was left.
       *
       * `body` is a thunk — a collapsed section never builds its contents at all.
       */
      function accordion(key, title, summary, body, help = "") {
        const open = !!state.accordion?.[key];
        // only this PC has these nodes: with them on, the job runs locally even when RunningHub is selected
        const head = el("div", { style: {
          display: "flex", alignItems: "center", gap: "6px", cursor: "pointer",
          userSelect: "none", padding: "1px 0",
        }});
        const summaryEl = el("div", { text: summary || "", title: summary || "", style: {
          flex: "1", textAlign: "right", fontSize: "10px",
          color: summary && summary !== "OFF" && summary !== "None" ? BRAND : C.muted,
          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } });
        head.append(
          el("div", { text: open ? "▼" : "▶", style: { fontSize: "9px", color: C.muted, width: "10px", flexShrink: "0" } }),
          el("div", { text: title, style: {
            fontSize: "10px", fontWeight: "700", letterSpacing: "0.06em",
            textTransform: "uppercase", color: C.muted, flexShrink: "0" } }),
          ...(help ? [helpDot(help)] : []),
          summaryEl,
          ...(ctx.rhNow && ["ppGrain", "ppSkinRetouch"].includes(key) ? [el("span", { title: "Local Backend", style: {
            flexShrink: "0", width: "8px", height: "8px", borderRadius: "50%", background: "#9be15d" } })] : []),
        );
        head.addEventListener("click", () => {
          state.accordion = { ...(state.accordion || {}), [key]: !open };
          persist(); renderLeft();
        });
        const acc = panel([head, ...(open ? body().filter(Boolean) : [])]);
        acc._summary = summaryEl;   // refreshPlan() keeps the Canvas / Clip length summaries current
        return acc;
      }

      // Install detection: why this PC cannot run an option, or "". Only a definite "missing" blocks
      // (not yet checked = allowed). On RunningHub only the nodes it does not have (RH_LOCAL) count.
      // RunningHub is selected: can it run this graph? If not, the line above Generate says this job runs locally.
      // RunningHub cannot do these inside a generation: they are disabled, and a run leaves them out (saved values stay).
      const rhContinuity = (s) => (s.generationMode === "reference" ? "none" : "lastframe");   // stands in for One-Take
      const contNow = () => (ctx.rhNow && state.continuityMode === "onetake" ? rhContinuity(state) : state.continuityMode);
      const mpState = () => (ctx.rhNow ? { ...state, hiresUpscaler: "h3" } : state);
      function rhStrip(rs, clips) {
        const off = [];
        if (rs.audioLock) { rs.audioLock = false; off.push("Audio lock"); }
        if (rs.generationMode === "reference" && rs.refMod?.on) { rs.refMod = { ...rs.refMod, on: false }; off.push("RefMod"); }
        if (rs.continuityMode === "onetake") { rs.continuityMode = rhContinuity(rs); if (clips > 1) off.push("One-Take"); }
        if (rs.hiresFinish && rs.hiresUpscaler === "tiled") { rs.hiresUpscaler = "h3"; off.push("Tiled 업스케일러 → H3 Latent Upscaler"); }
        if (rs.upscaleMode === "recavsr") { rs.upscaleMode = "none"; off.push("ReCaVSR"); }
        if (rs.upscaleMode === "taomate") { rs.upscaleMode = "none"; off.push("TaoMate-RefVSR"); }
        rs.codecOpsd = { ...codecOf(rs), on: false };   // on by default, so no notice: its icon is already greyed out
        if (rs.blockCache === "fbcache") { rs.blockCache = "none"; off.push("FirstBlockCache"); }
        if (rs.h3Optimizer === "memory_sparse") { rs.h3Optimizer = "memory"; off.push("H3 Sparse"); }
        return off;
      }

      function localDot(node) {
        if (ctx.rhNow) {
          node.title = "Local Backend";
          node.appendChild(el("span", { style: { display: "inline-block", width: "8px", height: "8px", marginLeft: "6px", borderRadius: "50%", background: "#9be15d" } }));
        }
        return node;
      }

      async function onRh(graph) {
        ctx.rhWhy = await rhLocalReason(graph);
        ctx.paintBackend?.();
        return !ctx.rhWhy;
      }

      function needNodes(...names) {
        if (ctx.rhNow) names = names.filter(n => RH_LOCAL.test(n || ""));
        const miss = names.filter(n => n && ctx.availability?.[n] === false);
        return miss.length ? `설치 필요: ${miss.join(", ")}` : "";
      }
      function needFile(file, list) {
        const have = (list || []).filter(x => x !== "none");
        if (ctx.rhNow || !file || file === "none" || !have.length) return "";
        return have.includes(file) ? "" : `파일 없음: ${String(file).split(/[\/]/).pop()}`;
      }
      function upscaleNeed(key) {
        const m = ctx.availableModels || {};
        if (key === "model") return !ctx.rhNow && m.upscale_models && !m.upscale_models.some(x => x !== "none")
          ? "설치 필요: models/upscale_models 파일" : "";
        if (key === "rtx") return needNodes("RTXVideoSuperResolution");
        if (key === "flashvsr") return needNodes("FlashVSRInitPipe", "FlashVSRNodeAdv");
        if (key === "recavsr") return needNodes("ReCaVSRLoader", "ReCaVSRUpscale");
        if (key === "taomate") return needNodes(...TAOMATE_NODES);
        if (key === "relayvsr") return needNodes("RelayVSRConditioning", "VSRDecode")
          || needFile(state.relayvsrUnet, m.diffusion_models) || needFile(state.relayvsrVae, m.vaes);
        return "";
      }

      // A small circled "?" that carries the long explanation as a native title tooltip —
      // for text that was pushing the left panel's height up without being read every time.
      function helpDot(text) {
        return el("span", { text: "?", title: text, style: {
          display: "inline-flex", alignItems: "center", justifyContent: "center",
          width: "13px", height: "13px", borderRadius: "50%", flexShrink: "0",
          background: C.border, color: C.muted, fontSize: "9px", fontWeight: "700",
          cursor: "help", marginLeft: "5px" } });
      }
      function labelHelp(text, helpText) {
        const l = label(text);
        l.style.display = "flex"; l.style.alignItems = "center";
        l.appendChild(helpDot(helpText));
        return l;
      }

      // ── LTX 2.5 Upscale mode left panel ─────────────────────────────────────
      // A standalone refine pass on the LTX 2.5 model — nothing to do with the H3
      // pipeline. Its prompt + LLM live in the bottom prompt area (renderPrompts), its
      // seed on the fixed bottom row. Only the source, the refine params, its own LoRA
      // list and the RTX finisher are here.
      const LTX_SAMPLERS   = ["euler_ancestral", "euler", "dpmpp_2m", "dpmpp_sde", "res_multistep", "lcm"];
      const LTX_SCHEDULERS = ["simple", "normal", "sgm_uniform", "beta", "linear_quadratic", "karras"];

      // Gallery pick / local upload both end with the file sitting in ComfyUI's input/.
      // `item` is the picker's gallery entry ({filename, subfolder, meta, prompt, ...}).
      let _ltxSrcInfo = null;   // { width, height, duration, fps, has_audio } for the current source
      async function loadLtxSrcInfo() {
        _ltxSrcInfo = null;
        if (!state.ltxSource) { renderLeft(); return; }
        try {
          const d = await getMediaInfo(state.ltxSource);
          if (d && d.ok) _ltxSrcInfo = d;
        } catch {}
        renderLeft();
      }
      function setLtxSource(inputFilename, kind, item) {
        state.ltxSource = inputFilename; state.ltxSourceKind = kind;
        // A gallery pick means "refine THIS clip" — load its saved prompt/negative
        // (from the sidecar meta json) straight into the boxes, replacing whatever was
        // there. An upload carries no prompt, so leave the boxes for ✨ / manual entry.
        let m = (item && item.meta) || {};
        if (typeof m === "string") { try { m = JSON.parse(m); } catch { m = {}; } }
        const p = (item && item.prompt) || m.prompt || (Array.isArray(m.prompts) && m.prompts[0]) || "";
        const n = m.negativePrompt || m.negative || "";
        if (kind === "gallery") {
          if (String(p).trim()) { state.ltxPrompt = String(p); showPopup("Prompt loaded from the clip's saved metadata.", false); }
          else showPopup("That clip has no prompt saved in its metadata — write one or use ✨.", true);
          if (String(n).trim())  state.ltxNegPrompt = String(n);
        } else {
          if (String(p).trim() && !String(state.ltxPrompt || "").trim())    state.ltxPrompt = String(p);
          if (String(n).trim() && !String(state.ltxNegPrompt || "").trim()) state.ltxNegPrompt = String(n);
        }
        // The clip's own sidecar meta is the instant, reliable source for the info line
        // (duration / fps / size) — ffmpeg probe fills gaps and covers uploads.
        const durM = m.durationSeconds || m.seconds || (m.frames && m.fps ? m.frames / m.fps : 0) || 0;
        state.ltxSourceMeta = (m.w || m.h || m.fps || m.frames || durM)
          ? { w: m.w || 0, h: m.h || 0, fps: m.fps || 0, frames: m.frames || 0, duration: durM }
          : null;
        _ltxSrcInfo = null;
        persist(); renderLeft(); renderPrompts();
        loadLtxSrcInfo();
      }

      // Gallery pick / upload for H3 Face Refine — mirrors setLtxSource above (same
      // sidecar-meta prompt load), but a video/detector/cut change also invalidates any
      // Manual Select pick (those shots no longer describe this clip — see
      // SPEC_MINIMAX_H3_FACE_REFINE.md §6-B).
      function setFrSource(inputFilename, kind, item) {
        state.frStart = 0; state.frLength = 0;   // a new clip starts with the whole range
        state.frSource = inputFilename; state.frSourceKind = kind;
        state.frConfirmedPick = ""; state.frChainPicks = [];   // a different video/skip/cap invalidates any prior pick
        let m = (item && item.meta) || {};
        if (typeof m === "string") { try { m = JSON.parse(m); } catch { m = {}; } }
        const p = (item && item.prompt) || m.prompt || (Array.isArray(m.prompts) && m.prompts[0]) || "";
        if (kind === "gallery" && String(p).trim()) fieldSetBoth(state, "frPrompt", String(p), "");
        const durM = m.durationSeconds || m.seconds || (m.frames && m.fps ? m.frames / m.fps : 0) || 0;
        state.frSourceMeta = (m.w || m.h || m.fps || m.frames || durM)
          ? { w: m.w || 0, h: m.h || 0, fps: m.fps || 0, frames: m.frames || 0, duration: durM }
          : null;
        persist(); renderLeft(); renderPrompts();
      }

      // Gallery pick / upload for Postprocess — mirrors setLtxSource/setFrSource, but no
      // prompt to load (Postprocess has none): just the source file + its probed meta.
      function setPpSource(inputFilename, kind, item) {
        state.ppSource = inputFilename; state.ppSourceKind = kind;
        let m = (item && item.meta) || {};
        if (typeof m === "string") { try { m = JSON.parse(m); } catch { m = {}; } }
        const durM = m.durationSeconds || m.seconds || (m.frames && m.fps ? m.frames / m.fps : 0) || 0;
        state.ppSourceMeta = (m.w || m.h || m.fps || m.frames || durM)
          ? { w: m.w || 0, h: m.h || 0, fps: m.fps || 0, frames: m.frames || 0, duration: durM }
          : null;
        // The full source meta (prompt, seed, loras, everything) — kept separately from
        // the numeric subset above so the panel's own display logic is unaffected;
        // runPostprocess spreads this onto the output's own meta (same "carry the
        // source's own info forward" shape the gallery's own post-process tools use —
        // writePostMeta in ui_gallery_minimax.js), which is what feeds the bottom-left
        // info strip and Reuse Setting for a Postprocess output.
        state.ppSourceFullMeta = (m && Object.keys(m).length) ? m : null;
        // A different source invalidates any preview range picked against the old clip's
        // length — 0/0 (whole clip) is always safe regardless of the new duration.
        state.ppPreviewStart = 0; state.ppPreviewEnd = 0;
        _ppSrcInfo = null;
        persist(); renderLeft(); renderPrompts();
        loadPpSrcInfo();
      }
      let _ppSrcInfo = null;
      async function loadPpSrcInfo() {
        _ppSrcInfo = null;
        if (!state.ppSource) { renderLeft(); return; }
        try {
          const d = await getMediaInfo(state.ppSource);
          if (d && d.ok) _ppSrcInfo = d;
        } catch {}
        renderLeft();
      }

      // Shared source-card sizing for LTX Upscale / Face Refine's left-panel source clip
      // cards. Landscape-through-square clips get a card that shrinks to their own aspect
      // ratio (no letterbox); portrait clips are capped at a 1:1 square (pillarboxed) so a
      // tall clip doesn't blow out the left panel's height — this is the behaviour LTX
      // Upscale's card already had. Face Refine's card used a fixed 16:9 box instead, so the
      // two cards visibly differed in size for the same clip (reported: "face refine과
      // upscale by LTX 2.5의 비디오 인풋 카드 사이즈가 다릅니다").
      function applySourceCardAspect(card, vid) {
        const w = vid.videoWidth, h = vid.videoHeight;
        if (!w || !h) return;
        card.style.aspectRatio = (w / h) >= 1 ? `${w} / ${h}` : "1 / 1";
      }

      // LTX LoRA list editor, shared by the LTX Upscale mode and Postprocess → Upscale by LTX 2.5.
      // ReCaVSR / RelayVSR (video super-resolution) — the option rows shared by the left-panel Upscale section and Postprocess → C. Upscale.
      // The model files themselves are picked in Settings → UpScale Model; what is picked is shown here so a missing one is obvious.
      function vsrOptionRows(kind) {
        const av = ctx.availability || {};
        const base = (p) => String(p || "").split(/[\\/]/).pop();
        const small = (color) => ({ fontSize: "10px", color, lineHeight: "1.5" });
        const picked = (text, name) => el("div", { text: name ? `${text}: ${base(name)}` : `⚠ ${text}: none — set it in Settings → UpScale Model`, style: small(name ? C.muted : C.warn) });
        const choice = (list, key, def, after) => select(list.map(v => ({ value: v, label: v })), state[key] || def, v => { state[key] = v; persist(); after?.(); });
        if (kind === "recavsr") {
          return [
            row([
              col([labelHelp("Scale (×)", "Output size = input size × scale. The model was trained for 4×; 2× and 1.5× are the reference's other settings. "
                + "0.5–8 in steps of 0.25. A bigger scale needs much more VRAM and time — 2× is the setting for a 16GB card."),
                numberField(state.recavsrScale ?? 2, v => { state.recavsrScale = Math.min(8, Math.max(0.5, Math.round(v * 4) / 4)); persist(); }, 0.25)]),
              col([labelHelp("Color fix", "Per-frame colour match to the input. none: off. adain: matches mean and variance. wavelet: keeps the input's low frequencies."),
                choice(RECAVSR_COLOR_FIX, "recavsrColorFix", "wavelet")]),
            ]),
            row([
              col([labelHelp("Decoder", "flashdecoder: the model's own LQ-conditioned decoder — streaming and 25–40× faster. "
                + "vae: the stock Wan 2.2 VAE (pick it in Settings → UpScale Model), decoded at the end — finer texture, but much slower and it needs the whole video at once."),
                choice(RECAVSR_DECODERS, "recavsrDecoder", "flashdecoder", () => renderLeft())]),
              col([labelHelp("Kernels", "fast: fused norm / rope / residual kernels and retuned attention tiles — about 47 dB from exact, no visible difference, 7–24% faster "
                + "(the decoder's window kernel needs an RTX 30 series card or newer). exact: the reference's own sequence of operations, bit for bit."),
                choice(RECAVSR_KERNELS, "recavsrKernels", "fast")]),
            ]),
            row([
              col([labelHelp("Encoder", "How the upscaled video is encoded as it is made. hevc nvenc / h264 nvenc: NVIDIA's video encoder (constant quality 19 / 17; "
                + "H.264 up to 4096 px a side). h264: x264 on the CPU, CRF 14. auto tries them in that order and falls back down the same order."),
                choice(RECAVSR_ENCODERS, "recavsrEncoder", "auto")]),
              col([labelHelp("Seed", "Seed of the one-step noise."),
                numberField(state.recavsrSeed ?? 42, v => { state.recavsrSeed = Math.max(0, Math.round(v)); persist(); }, 1)]),
            ]),
            checkboxRow("KV offload", !!state.recavsrKvOffload, v => { state.recavsrKvOffload = v; persist(); },
              { title: "Keep the attention history (the past latent frames every block attends) in RAM instead of VRAM — about 0.8 MB per output token, 5 GB at 4× of 480p. For outputs that do not fit the card; costs the transfer time each step." }),
            picked("Transformer", state.recavsrTransformer),
            state.recavsrDecoder === "vae" ? picked("Wan 2.2 VAE", state.recavsrVae) : null,
            el("div", { text: "ReCaVSR runs the whole clip in streaming blocks (21 frames, then 8). Its own encoder step writes an intermediate video that is read back as frames, "
              + "so this method keeps the clip's audio and joins the rest of the pipeline like any other upscale.", style: small(C.muted) }),
            (!av.ReCaVSRUpscale || !av.ReCaVSRLoader) ? el("div", { html: "⚠ <code>ReCaVSRLoader</code> / <code>ReCaVSRUpscale</code> not installed — install ComfyUI-ReCaVSR "
              + "(install_requirements) and restart ComfyUI.", style: small(C.warn) }) : null,
          ].filter(Boolean);
        }
        if (kind === "taomate") {
          return [
            row([
              col([labelHelp("Scale (×)", "Output size = input size × scale (2–4). 2× of a 0.5 MP clip is what a 16GB card can do for 10 seconds."),
                numberField(state.taoScale ?? 2, v => { state.taoScale = Math.min(4, Math.max(2, Math.round(v))); persist(); }, 1)]),
              col([labelHelp("Steps", "1 or 2 are the official settings (2 is the default); 3 and 4 are experimental."),
                numberField(state.taoSteps ?? 2, v => { state.taoSteps = Math.min(4, Math.max(1, Math.round(v))); persist(); }, 1)]),
            ]),
            row([
              col([label("Seed"), numberField(state.taoSeed ?? 42, v => { state.taoSeed = Math.max(0, Math.round(v)); persist(); }, 1)]),
              col([labelHelp("Max load", "Safety stop. Load = the output size in MP (sides padded to 128 px) × length ÷ 10 s. Above this the run is refused before it starts, "
                + "because a 16GB card then falls back to the CPU and does not finish. Raise it on a bigger card."),
                numberField(state.taoMaxMp ?? TAOMATE_MAX_MP, v => { state.taoMaxMp = Math.max(0.5, v); persist(); }, 0.1)]),
            ]),
            checkboxRow("Use the clip's reference images", state.taoUseRefs !== false, v => { state.taoUseRefs = v; persist(); renderLeft(); },
              { title: "Reference mode clips: the first 3 reference images guide the details. Asset Library references are not used here." }),
            state.taoUseRefs !== false ? col([labelHelp("Reference short edge", "512–2048 px. Bigger keeps more reference detail and uses more VRAM."),
              numberField(state.taoShortEdge ?? 768, v => { state.taoShortEdge = Math.min(2048, Math.max(512, Math.round(v / 32) * 32)); persist(); }, 32)]) : null,
            picked("Model", state.taoUnet), picked("LoRA", state.taoLora), picked("Upsampler", state.taoUpsampler),
            el("div", { text: "Slow: 7–14 minutes for a 10 s clip to 2.0 MP on a 16GB card. Colors and contrast get deeper, a white background can turn yellowish, and small logos or makeup can change.", style: small(C.muted) }),
            TAOMATE_NODES.some(n => !av[n]) ? el("div", { html: "⚠ <code>ComfyUI-TaoMate-RefVSR</code> is not installed — install it and restart ComfyUI.", style: small(C.warn) }) : null,
          ].filter(Boolean);
        }
        const x4 = /x4/i.test(base(state.relayvsrUnet));
        return [
          picked("UNET", state.relayvsrUnet),
          picked("VAE", state.relayvsrVae),
          row([col([labelHelp("Seed", "Seed of the one-step sampler. Fixed at 42 by default, so the same clip gives the same result; change it to get another variation."),
            numberField(state.relayvsrSeed ?? 42, v => { state.relayvsrSeed = Math.max(0, Math.round(v)); persist(); }, 1)])]),
          x4 ? el("div", { text: "⚠ The x4 model is hard to run on a 16GB card — use the x2 pair (relayvsr_x2_… with relayvsr_flash_vae_x2_…).", style: small(C.warn) }) : null,
          el("div", { text: "RelayVSR has no scale setting: the x2 file doubles and the x4 file quadruples the size. One sampling step; only every 15th frame goes through the model "
            + "and the VSR decoder restores all of them. The model files are picked in Settings → UpScale Model.", style: small(C.muted) }),
          (!av.RelayVSRConditioning || !av.VSRDecode) ? el("div", { html: "⚠ <code>RelayVSRConditioning</code> / <code>VSRDecode</code> not found — "
            + "they are ComfyUI core nodes; update ComfyUI.", style: small(C.warn) }) : null,
        ].filter(Boolean);
      }
      function makeLtxLoraWrap() {
        const loraOpts = ["none", ...((ctx.availableModels?.loras) || []).filter(x => x !== "none")];
        const ltxL = state.ltxLoras ||= [];
        const ltxLoraWrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } });
        function renderLtxLoras() {
          clear(ltxLoraWrap);
          ltxL.forEach((l, i) => {
            const off = l.enabled === false;
            const card = el("div", { style: {
              border: `1px solid ${off ? C.dim : C.border}`, borderRadius: "6px", padding: "6px",
              display: "flex", flexDirection: "column", gap: "5px", opacity: off ? "0.55" : "1" } });
            const head = el("div", { style: { display: "flex", alignItems: "center", gap: "5px" } });
            const tog = el("button", { type: "button", text: off ? "OFF" : "ON", style: {
              flexShrink: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "10px", padding: "3px 9px",
              borderRadius: "10px", border: "none", fontWeight: "700", background: off ? "#444" : BRAND, color: "#fff" },
              onclick: () => { l.enabled = off; persist(); renderLtxLoras(); } });
            const strWrap = el("div", { style: { flexShrink: "0", width: "62px" } });
            strWrap.appendChild(numberField(l.strength ?? 1.0, v => { l.strength = v; persist(); }, 0.05));
            const del = el("button", { type: "button", text: "✕", title: "Remove", style: {
              flexShrink: "0", cursor: "pointer", background: "transparent", color: C.err, border: "none", fontSize: "11px", padding: "2px 4px" },
              onclick: () => { ltxL.splice(i, 1); persist(); renderLtxLoras(); } });
            head.append(tog, el("div", { style: { flex: "1" } }), strWrap, del);
            const sel = loraSelect(loraOpts, l.name || "none", v => { l.name = v; persist(); });
            card.append(head, sel.el);
            ltxLoraWrap.appendChild(card);
          });
          const add = el("button", { type: "button", text: "+ Add LoRA", style: {
            cursor: "pointer", fontFamily: "inherit", fontSize: "11px", padding: "5px 10px", borderRadius: "6px",
            background: C.bg2, color: C.text, border: `1px solid ${C.border}` },
            onclick: () => { ltxL.push({ name: "none", strength: 1.0, enabled: true }); persist(); renderLtxLoras(); } });
          ltxLoraWrap.appendChild(add);
          ltxLoraWrap.appendChild(el("div", { text: "Loads on the LTX 2.5 unet (before the attention patch). Separate from the H3 LoRA list.",
            style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }));
        }
        renderLtxLoras();
        return ltxLoraWrap;
      }

      // Split mode of the LTX 2.5 upscale (a long clip is cut into pieces that run one after another, then joined).
      // `durNow` gives the source clip's length in seconds.
      // `K` names the state keys, so the H3 Latent Upscale split keeps its own values.
      const LTX_SPLIT_KEYS = { mode: "ltxSegmentMode", count: "ltxSegmentCount", sec: "ltxSegmentSeconds" };
      const LTX_SPLIT_HELP = "Splitting a long/large clip into fixed-length pieces upscales each on its own queue turn (VRAM freed between turns) then ffmpeg-concats — each piece is first-frame-anchored + low-denoise so the joins are seamless.";
      function ltxSplitControls(durNow, K = LTX_SPLIT_KEYS, help = LTX_SPLIT_HELP) {
        // Two ways to say the same plan: "seconds" derives the piece count from a
        // target size (rounded to whatever avoids a stub piece a few frames long);
        // "count" takes the piece count directly — no rounding surprise, and no
        // reloading the whole model just to run a handful of leftover frames.
        const segWrap = el("div", {});
        function renderSegWrap() {
          clear(segWrap);
          const mode = state[K.mode] === "count" ? "count" : "seconds";
          const segHint = el("div", { style: { fontSize: "13px", fontWeight: "700", color: BRAND, whiteSpace: "nowrap" } });
          const updateSegHint = () => {
            const d = durNow();
            if (mode === "count") {
              const n = Math.max(1, Math.round(Number(state[K.count]) || 1));
              if (n <= 1) segHint.textContent = "1 = whole clip, one pass";
              else if (!d) segHint.textContent = `${n} piece(s) — pick a source to see the length`;
              else segHint.textContent = `${n} piece(s) → ~${(d / n).toFixed(1)}s each      Total : ${d.toFixed(1)}s clip`;
            } else {
              const s = Math.max(0, Number(state[K.sec]) || 0);
              if (!s) segHint.textContent = "0 = whole clip, one pass";
              else if (!d) segHint.textContent = `${s}s per piece — pick a source to see the piece count`;
              else segHint.textContent = `${s}s per piece → ${Math.max(1, Math.round(d / s))} piece(s)      Total : ${d.toFixed(1)}s clip`;
            }
          };
          updateSegHint();
          const modeSel = select([{ value: "seconds", label: "By seconds" }, { value: "count", label: "By count" }], mode, v => { state[K.mode] = v; persist(); renderSegWrap(); });
          const valueField = mode === "count" ? numberField(state[K.count] ?? 2, v => { state[K.count] = Math.max(1, Math.round(v)); persist(); updateSegHint(); }, 1) : numberField(state[K.sec] ?? 5, v => { state[K.sec] = Math.max(0, Math.round(v)); persist(); updateSegHint(); }, 1);
        const captionLabel = label(mode === "count" ? "Piece count (1 = whole clip)" : "Seconds per piece (0 = whole clip)");
        segWrap.append(el("div", { style: { display: "flex", flexDirection: "column", gap: "4px" } }, [
          el("div", { style: { display: "flex", alignItems: "center", gap: "4px" } }, [label("Split mode"), el("span", { text: "❔", title: help, style: { cursor: "help", fontSize: "11px" } })]),
          row([col([modeSel]), col([valueField])]),
          captionLabel,
          segHint,
        ]));
        }
        renderSegWrap();
        return segWrap;
      }

      // Split mode of Latent Upscale (Use H3): the same piece-length / piece-count fields, with its own values.
      function ppH3SplitControls() {
        return ltxSplitControls(
          () => (_ppSrcInfo && _ppSrcInfo.duration) || (state.ppSourceMeta && state.ppSourceMeta.duration) || 0,
          { mode: "ppH3SegMode", count: "ppH3SegCount", sec: "ppH3SegSeconds" },
          "Splitting a long clip into pieces: each piece is upscaled on its own queue turn (VRAM freed between turns), then ffmpeg joins them. The pieces tile the source exactly, so no frames are repeated; the sound is cut from the source the same way.");
      }

      // Steps / Denoise / Sampler / Scheduler of the LTX refine pass, shared like the LoRA list.
      function ltxRefineRows() {
        return [
          row([
            col([label("Steps"), numberField(state.ltxSteps ?? 4, v => { state.ltxSteps = Math.max(1, Math.round(v)); persist(); }, 1)]),
            col([label("Denoise"), numberField(state.ltxDenoise ?? 0.15, v => { state.ltxDenoise = Math.min(1, Math.max(0.01, v)); persist(); }, 0.01)]),
          ]),
          row([
            col([label("Sampler"), select(LTX_SAMPLERS.map(s => ({ value: s, label: s })),
              state.ltxSampler || "euler_ancestral", v => { state.ltxSampler = v; persist(); })]),
            col([label("Scheduler"), select(LTX_SCHEDULERS.map(s => ({ value: s, label: s })),
              state.ltxScheduler || "simple", v => { state.ltxScheduler = v; persist(); })]),
          ]),
        ];
      }

      // Prompt for Postprocess → Upscale by LTX 2.5: a ONE STUDIO clip carries its own prompt in its
      // meta (an H3 brief is rewritten as an LTX prompt); any other clip is read from sampled frames.
      async function ppLtxPrompt() {
        const keep = { p: state.ltxPrompt, s: state.ltxSource };
        try {
          const meta = String(state.ppSourceFullMeta?.prompt || "").trim();
          state.ltxSource = state.ppSource;
          if (meta && /\[Shot|<Picture|subject_definitions|technical_settings|integrated_multimodal_description/.test(meta)) {
            state.ltxPrompt = meta; await ltxConvertToLtx();
            if (state.ltxPrompt.trim() === meta) throw new Error("Could not rewrite the clip's saved H3 prompt for LTX — check ⚙ Settings → LLM Setting → LTX Upscale.");
          } else if (meta) {
            state.ltxPrompt = meta;
          } else {
            state.ltxPrompt = ""; await ltxWritePrompt();
            if (!state.ltxPrompt.trim()) throw new Error("Could not write an LTX prompt from the clip's frames — check ⚙ Settings → LLM Setting → LTX Upscale.");
          }
          return state.ltxPrompt.trim();
        } finally { state.ltxPrompt = keep.p; state.ltxSource = keep.s; }
      }

      // Prompt for Postprocess → Latent Upscale (Use H3): a ONE STUDIO H3 clip keeps its own brief;
      // anything else (LTX prompt, reference-mode brief, no meta) is written as an H3 first/last brief from frames.
      // The clip's own record comes first: its H3 prompt and generation mode (T2VA / FL2VA / REF2VA with its saved reference images)
      // are reused as they are, with no LLM. Only when the record is lost, or the reference images it used are gone from the input
      // folder, the first and last frames are read and an FL2VA prompt is written by the LLM.
      async function ppH3Plan(seconds) {
        const fm = state.ppSourceFullMeta || {};
        const meta = String(fm.prompt || "").trim();
        if (meta && /integrated_multimodal_description|\[Shot 1\]|<(?:Picture|Video|Audio)\b/.test(meta)) {
          if (fm.mode === "reference") {
            const refs = (Array.isArray(fm.refImages) ? fm.refImages : []).filter(Boolean).slice(0, 9);
            if (refs.length) {
              const found = await Promise.all(refs.map(n => fetch(`/view?filename=${encodeURIComponent(n)}&type=input`, { method: "HEAD" }).then(r => r.ok).catch(() => false)));
              if (found.every(Boolean)) return { kind: "ref", promptText: meta, refImages: refs,
                refImagesMp: Array.isArray(fm.refImagesMp) ? fm.refImagesMp.slice(0, refs.length) : [], refImageSize: fm.refImageSize || "match" };
            }
          } else if (!/<(?:Picture|Video|Audio)\b|@\w/.test(meta)) {
            return { kind: "fl", promptText: meta, noKeyframes: fm.mode === "t2v" };   // T2VA: text only; FL2VA: first and last frame of the clip
          }
        }
        return { kind: "fl", promptText: await ppH3Prompt(seconds) };   // lost record / missing references: FL2VA with an LLM-written prompt
      }
      async function ppH3Prompt(seconds) {
        const meta = String(state.ppSourceFullMeta?.prompt || "").trim();
        if (!promptEditOv?.writeFromVideo) throw new Error("Prompt writer is not ready.");
        barInner.style.width = "3%"; setStatus("Postprocess: sampling frames…");
        const frames = await grabSampleFrames(state.ppSource, 1, 2, 2, true);   // only the first and the last frame are analysed
        // the bar steps through the prompt stages (frames 3% → analysis 8–18% → brief 20%); rendering fills the rest
        const onStage = (t) => {
          const m = /Analyzing image (\d+)\/(\d+)/.exec(t);
          barInner.style.width = /Writing/.test(t) ? "20%" : m ? `${8 + 10 * m[1] / m[2]}%` : /Analyzing/.test(t) ? "8%" : barInner.style.width;
          setStatus(`Postprocess: ${t}`);
        };
        return await promptEditOv.writeFromVideo({ base: meta, frames, seconds, onStage });
      }

      function renderLtxUpscaleLeft() {
        const prevScroll = leftPanel.scrollTop;
        clear(leftPanel);

        if (!ltxUpscaleReady(state)) {
          leftPanel.appendChild(panel([
            el("div", { html: "⚙ <b>LTX 2.5 Upscale</b> needs its models set first.<br>Open <b>⚙ Settings → LTX 2.5 Upscale</b> and pick:", style: { fontSize: "12px", lineHeight: "1.6" } }),
            el("div", { text: "missing: " + ltxUpscaleMissing(state).join(", "), style: { fontSize: "11px", color: C.warn, marginTop: "4px" } }),
          ]));
          useBottomWrap(seedGenWrap);
          leftPanel.scrollTop = prevScroll;
          return;
        }

        // ── source clip — square card, controls BELOW the video, clean frame ──
        const srcKids = [label("Source clip")];
        const hasSrc = !!state.ltxSource;

        const card = el("div", { style: {
          position: "relative", width: "100%", aspectRatio: "16 / 9", background: "#000",
          borderRadius: "8px", overflow: "hidden",
          border: `1px solid ${hasSrc ? BRAND : C.border}`,
          display: "flex", alignItems: "center", justifyContent: "center",
        }});

        if (hasSrc) {
          // clean video — no native controls, landscape fits width / portrait fits height
          const vid = el("video", { src: `/view?filename=${encodeURIComponent(state.ltxSource)}&type=input`,
            muted: true, loop: true, playsInline: true, preload: "metadata",
            style: { width: "100%", height: "100%", objectFit: "contain", background: "#000", display: "block", cursor: "pointer" } });
          vid.addEventListener("click", () => { vid.paused ? vid.play() : vid.pause(); });
          vid.addEventListener("loadedmetadata", () => applySourceCardAspect(card, vid));
          card.appendChild(vid);
          card.appendChild(el("button", { type: "button", text: "✕", title: "Clear source", style: {
            position: "absolute", top: "6px", right: "6px", zIndex: "3", width: "24px", height: "24px",
            border: "none", borderRadius: "6px", background: "rgba(0,0,0,0.7)", color: "#fff", cursor: "pointer", fontSize: "12px",
          }, onclick: () => { state.ltxSource = ""; state.ltxSourceKind = "gallery"; state.ltxSourceMeta = null; _ltxSrcInfo = null; persist(); renderLeft(); renderPrompts(); } }));
          srcKids.push(card);

          // ── control bar — sits under the card, never over the picture ────────
          const fmtT = (s) => { s = Math.max(0, s || 0); const m = Math.floor(s / 60); const ss = Math.floor(s % 60); return `${m}:${String(ss).padStart(2, "0")}`; };
          const btnStyle = { width: "30px", height: "26px", flexShrink: "0", border: `1px solid ${C.border}`,
            borderRadius: "5px", background: C.bg2, color: C.text, cursor: "pointer", fontSize: "11px" };
          const playBtn = el("button", { type: "button", text: "▶", style: btnStyle });
          const muteBtn = el("button", { type: "button", text: "🔇", title: "Unmute", style: btnStyle });
          const seek = el("input", { type: "range", min: "0", max: "1000", value: "0",
            style: { flex: "1", accentColor: BRAND, cursor: "pointer" } });
          playBtn.addEventListener("click", () => { vid.paused ? vid.play() : vid.pause(); });
          vid.addEventListener("play",  () => playBtn.textContent = "⏸");
          vid.addEventListener("pause", () => playBtn.textContent = "▶");
          muteBtn.addEventListener("click", () => { vid.muted = !vid.muted; muteBtn.textContent = vid.muted ? "🔇" : "🔊"; muteBtn.title = vid.muted ? "Unmute" : "Mute"; });
          let seeking = false;
          seek.addEventListener("input", () => { seeking = true; if (vid.duration) vid.currentTime = (parseFloat(seek.value) / 1000) * vid.duration; });
          seek.addEventListener("change", () => { seeking = false; });
          vid.addEventListener("timeupdate", () => {
            if (!seeking && vid.duration) seek.value = String(Math.round((vid.currentTime / vid.duration) * 1000));
          });
          srcKids.push(el("div", { style: { display: "flex", alignItems: "center", gap: "8px", padding: "6px 2px" } }, [playBtn, seek, muteBtn]));

          // ── info line — length · fps · size ────────────────────────────────
          // The <video> element itself gives exact duration + pixel size once its
          // metadata loads; fps comes from the ffmpeg probe or (frames ÷ duration)
          // off the clip's sidecar. No dependency on the probe succeeding.
          const durLabel  = el("span", { text: "0:00 / 0:00" });
          const fpsSpan   = el("span", { text: "—", style: { color: C.muted } });
          const sizeSpan  = el("span", { text: "—", style: { color: C.muted } });
          const refreshInfo = () => {
            const info = _ltxSrcInfo, sm = state.ltxSourceMeta || {};
            const dur = vid.duration || (info && info.duration) || sm.duration || 0;
            const w   = vid.videoWidth  || (info && info.width)  || sm.w || 0;
            const h   = vid.videoHeight || (info && info.height) || sm.h || 0;
            let fps   = (info && info.fps) || sm.fps || 0;
            if (!fps && sm.frames && dur) fps = sm.frames / dur;
            durLabel.textContent = `${fmtT(vid.currentTime)} / ${fmtT(dur)}`;
            if (fps)   { fpsSpan.textContent  = `${Math.round(fps)}fps`; fpsSpan.style.color  = C.text; }
            if (w && h){ sizeSpan.textContent = `${w}x${h}`;             sizeSpan.style.color = C.text; }
          };
          vid.addEventListener("loadedmetadata", refreshInfo);
          vid.addEventListener("timeupdate", refreshInfo);
          refreshInfo();
          srcKids.push(el("div", { style: {
            display: "flex", alignItems: "center", gap: "16px", padding: "0 2px",
            fontSize: "11px", color: C.text, fontVariantNumeric: "tabular-nums",
          }}, [durLabel, fpsSpan, sizeSpan]));
          if (_ltxSrcInfo && _ltxSrcInfo.has_audio === false) srcKids.push(el("div", {
            text: "⚠ No audio track — the LTX audio branch needs one. Add audio to the clip first.",
            style: { fontSize: "10px", color: C.warn, lineHeight: "1.5" } }));
        } else {
          card.appendChild(el("div", { text: "no source clip", style: { color: C.muted, fontSize: "12px" } }));
          srcKids.push(card);
        }

        const fileInp = el("input", { type: "file", accept: "video/*", style: { display: "none" } });
        fileInp.addEventListener("change", async () => {
          const f = fileInp.files[0]; fileInp.value = "";
          if (!f) return;
          try { showPopup("Uploading…", false); const name = await uploadMedia(f); setLtxSource(name, "upload"); }
          catch (e) { showPopup(e.message, true); }
        });
        // From gallery | Upload — equal width (1:1). The real clip gallery (badges,
        // 눈가리기 blur, info, everything) opens in pick mode instead of a separate,
        // stripped-down grid — a click there copies the clip to input/ and returns here.
        const galBtn = button("🖼 From gallery", () => galleryOv?.showPicker((inputFilename, item) =>
          setLtxSource(inputFilename, "gallery", item)));
        const upBtn = button("⬆ Upload", () => fileInp.click(), "default");
        galBtn.style.flex = "1"; upBtn.style.flex = "1";
        srcKids.push(el("div", { style: { display: "flex", gap: "8px" } }, [galBtn, upBtn]));
        srcKids.push(fileInp);
        srcKids.push(el("div", { text: "The whole clip is upscaled 2× and its audio is carried through. Gallery picks auto-fill the prompt from the clip's saved meta.",
          style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }));
        leftPanel.appendChild(panel(srcKids));

        // ── refine sampling ──────────────────────────────────────────────────
        leftPanel.appendChild(panel([
          label("UPSCALE SETTING"),
          ...ltxRefineRows(),
          ltxSplitControls(() => (_ltxSrcInfo && _ltxSrcInfo.duration) || (state.ltxSourceMeta && state.ltxSourceMeta.duration) || 0),
          el("div", { text: "2x latent upscale + a light refine. Verified defaults: 4 steps / 0.15 denoise / euler_ancestral / simple. ~0.8MP / 8s per piece on 16GB (~6 min each).",
            style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
        ]));

        // ── LTX LoRA (own list — different model from H3) ────────────────────
        const ltxL = state.ltxLoras ||= [];
        const ltxLoraWrap = makeLtxLoraWrap();
        leftPanel.appendChild(accordion("ltxlora", "LTX LoRA",
          ltxL.filter(l => l?.name && l.name !== "none" && l.enabled !== false).length
            ? `${ltxL.filter(l => l?.name && l.name !== "none" && l.enabled !== false).length} on` : "OFF",
          () => [ltxLoraWrap]));

        // RTX VSR's own node takes either a scale multiplier or an exact width/height
        // (see computeRtxTarget in core_minimax.js). Short/Long are a convenience on top
        // of that exact-size mode: type one side, the other is computed from the source's
        // own aspect ratio, so the result is never distorted. W×H is the node's raw
        // exact-size mode, always paired with a forced crop here so a mismatched aspect
        // never stretches either — same 4 modes wherever RTX VSR appears (here, the main
        // Upscale panel, and the gallery's own upscale bar).
        function rtxSizeControls(rtxOn) {
          const MODES = [["scale", "Scale (×)"], ["short", "Short"], ["long", "Long"], ["wh", "W×H"]];
          const modeNow = state.rtxSizeMode || "scale";
          const modeRow = el("div", { style: { display: "flex", gap: "4px" } },
            MODES.map(([k, lbl]) => {
              const active = k === modeNow;
              const b = el("button", { type: "button", text: lbl, style: {
                cursor: "pointer", fontFamily: "inherit", fontSize: "10px", padding: "4px 9px",
                borderRadius: "5px", fontWeight: active ? "700" : "400",
                background: active ? BRAND : C.bg2, color: "#fff",
                border: `1px solid ${active ? BRAND : C.border}`,
              }});
              b.disabled = !rtxOn;
              if (!rtxOn) b.style.opacity = "0.4";
              b.addEventListener("click", () => { state.rtxSizeMode = k; persist(); renderLeft(); });
              return b;
            }));
          const disabledField = (f) => { if (!rtxOn) { f.disabled = true; f.style.opacity = "0.4"; } return f; };
          const rows = [col([label("Size"), modeRow])];
          if (modeNow === "scale") {
            rows.push(col([label("Scale (×)"), disabledField(
              numberField(state.rtxScale ?? 2, v => { state.rtxScale = Math.max(1, v); persist(); }, 0.5))]));
          } else if (modeNow === "short" || modeNow === "long") {
            const key = modeNow === "short" ? "rtxShort" : "rtxLong";
            rows.push(col([label(`${modeNow === "short" ? "Short" : "Long"} side (px)`), disabledField(
              numberField(state[key] ?? (modeNow === "short" ? 1080 : 1920),
                v => { state[key] = Math.max(8, Math.round(v)); persist(); }, 8))]));
          } else {
            rows.push(row([
              col([label("Width"), disabledField(numberField(state.rtxW ?? 1920,
                v => { state.rtxW = Math.max(8, Math.round(v)); persist(); }, 8))]),
              col([label("Height"), disabledField(numberField(state.rtxH ?? 1080,
                v => { state.rtxH = Math.max(8, Math.round(v)); persist(); }, 8))]),
            ]));
            rows.push(col([label("Crop anchor"), disabledField(select(
              ["center", "left", "right", "top", "bottom"].map(a => ({ value: a, label: a[0].toUpperCase() + a.slice(1) })),
              state.rtxCropAnchor || "center", v => { state.rtxCropAnchor = v; persist(); }))]));
          }
          return rows;
        }

        // ── post finish — Deblur + RTX VSR, both as a quality dropdown (none = off) ──
        const QUAL = ["none", "LOW", "MEDIUM", "HIGH", "ULTRA"].map(v => ({ value: v, label: v === "none" ? "None" : v }));
        const deblurNow = state.deblurStrength || "none";
        const rtxQualNow = state.upscaleMode === "rtx" ? (state.rtxQuality || "ULTRA") : "none";
        const rtxOn = rtxQualNow !== "none";
        const rtxSizeTag = () => {
          const m = state.rtxSizeMode || "scale";
          return m === "scale" ? `${state.rtxScale ?? 2}×`
            : m === "short" ? `short ${state.rtxShort ?? 1080}px`
            : m === "long"  ? `long ${state.rtxLong ?? 1920}px`
            : `${state.rtxW ?? 1920}×${state.rtxH ?? 1080}`;
        };
        leftPanel.appendChild(accordion("upscale", "Post finish",
          [deblurNow !== "none" && `Deblur ${deblurNow}`, rtxOn && `RTX VSR ${rtxSizeTag()}`].filter(Boolean).join(" → ") || "OFF",
          () => [
            col([label("Deblur"), select(QUAL, deblurNow,
              v => { state.deblurStrength = v; persist(); renderLeft(); })]),
            col([label("RTX Video Super Resolution"), select(QUAL, rtxQualNow, v => {
              if (v === "none") { state.upscaleMode = "none"; }
              else { state.upscaleMode = "rtx"; state.rtxQuality = v; if (!(state.rtxScale > 0)) state.rtxScale = 2; }
              persist(); renderLeft();
            })]),
            ...rtxSizeControls(rtxOn),
            !ctx.availability?.RTXVideoSuperResolution ? el("div", {
              html: "⚠ <code>RTXVideoSuperResolution</code> not installed — RTX VSR is skipped.",
              style: { fontSize: "10px", color: C.warn, lineHeight: "1.5" } }) : null,
            el("div", { text: "A standalone pass over this clip's own frames (not chained through LTX's own scale). Deblur sharpens at the same size; RTX VSR scales it further.",
              style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
          ]));

        leftPanel.appendChild(el("div", {
          html: `Models: <code>${(state.ltxUnet || "?").split(/[\\/]/).pop()}</code> · clip <code>${(state.ltxClip || "?").split(/[\\/]/).pop()}</code> — change in ⚙ Settings.`,
          style: { fontSize: "9px", color: C.muted, lineHeight: "1.6", marginTop: "2px", wordBreak: "break-all" } }));

        useBottomWrap(seedGenWrap);   // keep the Generate button below the panel
        leftPanel.scrollTop = prevScroll;
      }

      // H3 Face Refine — post-process pass on a finished/uploaded clip. Same category as
      // LTX Upscale (source card + accordions, no shot-list prompt), see
      // SPEC_MINIMAX_H3_FACE_REFINE.md §5/§6.
      const FR_SELECT_MODES = [
        "largest_face", "smallest_face", "left_most", "right_most",
        "top_most", "bottom_most", "centre_most", "detector_score", "manual",
      ];

      // Manual Select's "Pick Faces" dialog — the front end for ComfyUI-H3-FaceRefine's
      // own two-stage backend (SPEC_MINIMAX_H3_FACE_REFINE.md §6-A): POST /h3_facerefine/scan
      // runs the detector across the whole clip once (cached, GPU-busy-guarded on the
      // server), returns one card per shot with every detected face boxed and numbered;
      // the user's answer becomes `confirmed_pick` ("0,1,-1", one index per shot, -1 =
      // "not in this shot"), which H3FaceSelect re-reads at actual graph-execution time.
      async function openFacePickModal() {
        if (!state.frSource) { showPopup("Pick a source clip first.", true); return; }

        const overlay = el("div", { style: {
          position: "fixed", inset: "0", background: "rgba(0,0,0,0.75)", zIndex: "10000",
          display: "flex", alignItems: "center", justifyContent: "center", padding: "20px",
        }});
        const modal = el("div", { style: {
          background: C.bg, border: `1px solid ${C.border}`, borderRadius: "10px",
          width: "min(900px, 100%)", maxHeight: "90vh", overflowY: "auto", padding: "16px",
          display: "flex", flexDirection: "column", gap: "12px", boxSizing: "border-box",
        }});
        const title = el("div", { text: "Pick Faces", style: { fontSize: "14px", fontWeight: "700", color: C.text } });
        // The scan is one blocking request with nothing to show yet (no cards, no boxes) -
        // make that wait obvious with the same big-centered-purple treatment as the main
        // render's own "preparing" banner, then drop back to small/muted once real content
        // (shot cards, or an error) has something to show.
        const status = el("div", { text: "🔍 Scanning the clip for faces and cuts…", style: {
          fontSize: "18px", fontWeight: "700", color: "#b57bff", textAlign: "center",
          padding: "24px 16px", textShadow: "0 0 12px rgba(181,123,255,0.5)",
        }});
        const scanningStyle = () => {
          status.style.fontSize = "12px"; status.style.fontWeight = "400";
          status.style.color = C.muted; status.style.textAlign = "left";
          status.style.padding = "0"; status.style.textShadow = "none";
        };
        const capWarn = el("div", { style: { fontSize: "11px", color: C.warn, display: "none" } });
        const cardsWrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "12px" } });
        const closeBtn = button("✕ Cancel", () => overlay.remove(), "default");
        const useBtn = button("✓ Use these", () => {}, "primary");
        useBtn.disabled = true; useBtn.style.opacity = "0.5";
        const footer = el("div", { style: { display: "flex", gap: "8px", justifyContent: "flex-end" } }, [closeBtn, useBtn]);
        modal.append(title, status, capWarn, cardsWrap, footer);
        overlay.appendChild(modal);
        overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });
        document.body.appendChild(overlay);

        let shots = [];
        const picks = [];      // per-shot single chosen face index (multi-shot path); -1 = "not in this shot"; null = unanswered
        const order = [];      // single-shot path: ORDERED list of face indices to chain through — §12

        // FaceRefine's /h3_facerefine/scan decodes the WHOLE clip into memory up front
        // (same class of issue ui_gallery_minimax.js's chunked post-process already works
        // around) — CPU+RAM, not GPU/VRAM, so a long/large clip can exhaust system RAM and
        // hang the whole ComfyUI process rather than erroring cleanly (hit this for real,
        // 2026-09-12 — see SPEC §13). Cap frame_load_cap with the same byte-budget formula
        // (1.25 GB / (w*h*16), clamped 8..240) so a long clip only scans its opening window
        // instead of loading everything.
        let scanFrameCap = 0;
        try {
          const info = await getVideoInfo(state.frSource, "", "input");
          const totalFrames = info.frames || 0;
          const perFrameBytes = Math.max(1, (info.width || 0) * (info.height || 0) * 16);
          const budgetFrames = Math.max(8, Math.min(240, Math.floor((1.25 * 1024 ** 3) / perFrameBytes)));
          if (totalFrames > budgetFrames) scanFrameCap = budgetFrames;
        } catch { /* video_info unavailable — scan uncapped, same as before */ }

        try {
          const body = {
            video: state.frSource, detector: state.faceDetector, confidence: state.frConfidence ?? 0.35,
            cut_detection: state.frCutDetection ? "auto (pyscenedetect)" : "none",
            cut_threshold: state.frCutThreshold ?? 3.0,
            skip_first_frames: Math.round((state.frStart || 0) * FPS), select_every_nth: 1,
            frame_load_cap: Math.min(...[scanFrameCap, Math.round((state.frLength || 0) * FPS)].filter(Boolean), 100000) % 100000,
            // Numbering MUST match H3FaceSelect's own numbering at render time, or a pick
            // here refines a different face there. picker_api.py defaults `select` to
            // "largest_face" (ranks boxes by size) when it's left out — but H3FaceSelect's
            // manual mode numbers boxes by _MANUAL_RANK = "left_most" (leftmost first).
            // Those two rankings can disagree on which box is "1" (found via a real report:
            // picked box 1, box 2 got refined instead - see SPEC sec 20). Passing "manual"
            // here makes picker_api._review_select() resolve to the same "left_most" order.
            select: "manual",
          };
          const r = await fetch("/h3_facerefine/scan", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
          });
          const d = await r.json();
          if (d.error) throw new Error(d.error + (d.busy ? " (retry once the queue is clear)" : ""));
          scanningStyle();
          if (scanFrameCap) {
            capWarn.textContent = `⚠ Large clip — scan capped to the first ${scanFrameCap} frames to avoid exhausting RAM. Cuts after that point won't show up here.`;
            capWarn.style.display = "";
          }
          shots = d.shots || [];
          if (!shots.length) throw new Error("No shots found.");

          if (shots.length === 1) {
            // ── single-shot clip: pick MULTIPLE faces, in the order to chain them ──
            // Each pick becomes its own H3 Face Refine pass over the PREVIOUS pass's own
            // output (runFaceRefine's chain loop, §12) — "5 faces found, only 3/5/7 in
            // this order" is exactly clicking them in that order here.
            const shot = shots[0];
            status.textContent = `${shot.faces} face(s) found — click them in the order to refine (skip anyone you don't want).`;
            const imgWrap = el("div", { style: {
              position: "relative", width: "100%", background: "#000", borderRadius: "6px", overflow: "hidden",
            }});
            const chipsWrap = el("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } });
            const orderLine = el("div", { style: { fontSize: "11px", color: C.muted } });

            function renderChips() {
              clear(chipsWrap);
              for (let fi = 0; fi < shot.faces; fi++) {
                const pos = order.indexOf(fi);
                const on = pos >= 0;
                const chip = el("button", { type: "button", text: on ? `${fi} (${pos + 1})` : String(fi), style: {
                  minWidth: "34px", height: "26px", borderRadius: "13px", cursor: "pointer", fontSize: "11px",
                  padding: "0 8px", border: `1px solid ${on ? BRAND : C.border}`, background: on ? BRAND : C.bg2,
                  color: on ? "#fff" : C.text,
                }});
                chip.addEventListener("click", () => {
                  const p = order.indexOf(fi);
                  if (p >= 0) order.splice(p, 1); else order.push(fi);
                  renderChips(); renderBoxes();
                });
                chipsWrap.appendChild(chip);
              }
              orderLine.textContent = order.length
                ? `Order: ${order.join(" → ")} (${order.length} pass${order.length > 1 ? "es" : ""})` : "Nothing picked yet.";
              useBtn.disabled = order.length === 0;
              useBtn.style.opacity = useBtn.disabled ? "0.5" : "1";
            }
            function renderBoxes() {
              clear(imgWrap);
              if (!shot.jpg) {
                imgWrap.appendChild(el("div", { text: "no face found", style: {
                  color: C.muted, fontSize: "11px", padding: "24px", textAlign: "center" } }));
                return;
              }
              imgWrap.appendChild(el("img", { src: `data:image/jpeg;base64,${shot.jpg}`,
                style: { width: "100%", display: "block" } }));
              (shot.boxes || []).forEach((b, fi) => {
                const [x0, y0, x1, y1] = b;
                const pos = order.indexOf(fi);
                const on = pos >= 0;
                const box = el("div", { title: `Face ${fi}`, style: {
                  position: "absolute", left: `${x0 * 100}%`, top: `${y0 * 100}%`,
                  width: `${(x1 - x0) * 100}%`, height: `${(y1 - y0) * 100}%`,
                  border: `2px solid ${on ? BRAND : "rgba(255,255,255,0.7)"}`, borderRadius: "3px",
                  cursor: "pointer", boxSizing: "border-box",
                }});
                if (on) box.appendChild(el("div", { text: String(pos + 1), style: {
                  position: "absolute", top: "-9px", left: "-9px", width: "18px", height: "18px",
                  borderRadius: "9px", background: BRAND, color: "#fff", fontSize: "10px",
                  display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700",
                }}));
                box.addEventListener("click", () => {
                  const p = order.indexOf(fi);
                  if (p >= 0) order.splice(p, 1); else order.push(fi);
                  renderChips(); renderBoxes();
                });
                imgWrap.appendChild(box);
              });
            }
            renderBoxes(); renderChips();
            cardsWrap.appendChild(el("div", { style: {
              border: `1px solid ${C.border}`, borderRadius: "8px", padding: "8px",
              display: "flex", flexDirection: "column", gap: "6px",
            }}, [imgWrap, chipsWrap, orderLine]));
          } else {
            // ── multiple shots (cuts): one subject per shot, no cross-person chain ──
            status.textContent = `${shots.length} shot(s) found${d.cached ? " (cached scan)" : ""} — click a face per shot.`;
            const prior = String(state.frConfirmedPick || "").split(",").map(s => parseInt(s.trim(), 10));
            const priorValid = prior.length === shots.length && prior.every(n => !Number.isNaN(n));

            shots.forEach((shot, i) => {
              picks[i] = priorValid ? prior[i] : null;
              const card = el("div", { style: {
                border: `1px solid ${C.border}`, borderRadius: "8px", padding: "8px",
                display: "flex", flexDirection: "column", gap: "6px",
              }});
              const imgWrap = el("div", { style: {
                position: "relative", width: "100%", background: "#000", borderRadius: "6px", overflow: "hidden",
              }});
              const chipsWrap = el("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } });

              function renderChips() {
                clear(chipsWrap);
                for (let fi = 0; fi < shot.faces; fi++) {
                  const on = picks[i] === fi;
                  const chip = el("button", { type: "button", text: String(fi), style: {
                    width: "26px", height: "26px", borderRadius: "13px", cursor: "pointer", fontSize: "11px",
                    border: `1px solid ${on ? BRAND : C.border}`, background: on ? BRAND : C.bg2,
                    color: on ? "#fff" : C.text,
                  }});
                  chip.addEventListener("click", () => { picks[i] = fi; renderChips(); renderBoxes(); });
                  chipsWrap.appendChild(chip);
                }
                const noneOn = picks[i] === -1;
                const noneChip = el("button", { type: "button", text: "not in this shot", style: {
                  padding: "4px 8px", borderRadius: "6px", cursor: "pointer", fontSize: "11px",
                  border: `1px solid ${noneOn ? BRAND : C.border}`, background: noneOn ? BRAND : C.bg2,
                  color: noneOn ? "#fff" : C.text,
                }});
                noneChip.addEventListener("click", () => { picks[i] = -1; renderChips(); renderBoxes(); });
                chipsWrap.appendChild(noneChip);
                useBtn.disabled = picks.some(p => p == null);
                useBtn.style.opacity = useBtn.disabled ? "0.5" : "1";
              }

              function renderBoxes() {
                clear(imgWrap);
                if (!shot.jpg) {
                  imgWrap.appendChild(el("div", { text: "no face found in this shot", style: {
                    color: C.muted, fontSize: "11px", padding: "24px", textAlign: "center" } }));
                  return;
                }
                imgWrap.appendChild(el("img", { src: `data:image/jpeg;base64,${shot.jpg}`,
                  style: { width: "100%", display: "block" } }));
                (shot.boxes || []).forEach((b, fi) => {
                  const [x0, y0, x1, y1] = b;
                  const on = picks[i] === fi;
                  const box = el("div", { title: `Face ${fi}`, style: {
                    position: "absolute", left: `${x0 * 100}%`, top: `${y0 * 100}%`,
                    width: `${(x1 - x0) * 100}%`, height: `${(y1 - y0) * 100}%`,
                    border: `2px solid ${on ? BRAND : "rgba(255,255,255,0.7)"}`, borderRadius: "3px",
                    cursor: "pointer", boxSizing: "border-box",
                  }});
                  box.addEventListener("click", () => { picks[i] = fi; renderChips(); renderBoxes(); });
                  imgWrap.appendChild(box);
                });
              }

              renderBoxes(); renderChips();
              card.append(
                el("div", { text: `Shot ${i + 1} — frame ${shot.frame} — ${shot.faces} face(s) detected`,
                  style: { fontSize: "11px", color: C.muted } }),
                imgWrap, chipsWrap,
              );
              cardsWrap.appendChild(card);
            });
            useBtn.disabled = picks.some(p => p == null);
            useBtn.style.opacity = useBtn.disabled ? "0.5" : "1";
          }
        } catch (e) {
          scanningStyle();
          status.textContent = `Error: ${e.message}`;
          status.style.color = C.warn;
        }

        useBtn.addEventListener("click", () => {
          if (shots.length === 1) {
            if (!order.length) return;
            state.frChainPicks = order.slice();
            state.frConfirmedPick = String(order[0]);
            persist();
            overlay.remove();
            showPopup(`Face picks saved — ${order.length} pass${order.length > 1 ? "es" : ""} queued.`, false);
          } else {
            if (picks.some(p => p == null)) return;
            state.frChainPicks = [];
            state.frConfirmedPick = picks.join(",");
            persist();
            overlay.remove();
            showPopup(`Face picks saved — ${shots.length} shot(s).`, false);
          }
          renderLeft();
        });
      }
      function renderFaceRefineLeft() {
        const prevScroll = leftPanel.scrollTop;
        clear(leftPanel);

        if (!faceRefineReady(state)) {
          leftPanel.appendChild(panel([
            el("div", { html: "⚙ <b>H3 Face Refine</b> needs a face detector set first.<br>Open <b>⚙ Settings → Models → H3 Face Refine</b> and pick one.", style: { fontSize: "12px", lineHeight: "1.6" } }),
            el("div", { text: "missing: " + faceRefineMissing(state).join(", "), style: { fontSize: "11px", color: C.warn, marginTop: "4px" } }),
          ]));
          useBottomWrap(seedGenWrap);
          leftPanel.scrollTop = prevScroll;
          return;
        }

        // ── source clip ────────────────────────────────────────────────────────
        const hasSrc = !!state.frSource;
        const srcKids = [label("Source clip")];
        const card = el("div", { style: {
          position: "relative", width: "100%", aspectRatio: "16 / 9", background: "#000",
          borderRadius: "8px", overflow: "hidden", border: `1px solid ${hasSrc ? BRAND : C.border}`,
          display: "flex", alignItems: "center", justifyContent: "center",
        }});
        if (hasSrc) {
          const vid = el("video", {
            src: `/view?filename=${encodeURIComponent(state.frSource)}&type=input`,
            controls: true, muted: true, preload: "metadata",
            style: { width: "100%", height: "100%", objectFit: "contain", background: "#000", display: "block" },
          });
          vid.addEventListener("loadedmetadata", () => applySourceCardAspect(card, vid));
          card.appendChild(vid);
          card.appendChild(el("button", { type: "button", text: "✕", title: "Clear source", style: {
            position: "absolute", top: "6px", right: "6px", zIndex: "3", width: "24px", height: "24px",
            border: "none", borderRadius: "6px", background: "rgba(0,0,0,0.7)", color: "#fff", cursor: "pointer", fontSize: "12px",
          }, onclick: () => { state.frSource = ""; state.frSourceKind = "gallery"; state.frSourceMeta = null; state.frConfirmedPick = ""; state.frChainPicks = []; persist(); renderLeft(); renderPrompts(); } }));
        } else {
          card.appendChild(el("div", { text: "no source clip", style: { color: C.muted, fontSize: "12px" } }));
        }
        srcKids.push(card);

        const fileInp = el("input", { type: "file", accept: "video/*", style: { display: "none" } });
        fileInp.addEventListener("change", async () => {
          const f = fileInp.files[0]; fileInp.value = "";
          if (!f) return;
          try { showPopup("Uploading…", false); const name = await uploadMedia(f); setFrSource(name, "upload"); }
          catch (e) { showPopup(e.message, true); }
        });
        const galBtn = button("🖼 From gallery", () => galleryOv?.showPicker((inputFilename, item) =>
          setFrSource(inputFilename, "gallery", item)));
        const upBtn = button("⬆ Upload", () => fileInp.click(), "default");
        galBtn.style.flex = "1"; upBtn.style.flex = "1";
        srcKids.push(el("div", { style: { display: "flex", gap: "8px" } }, [galBtn, upBtn]));
        srcKids.push(fileInp);
        // range to refine; a new range invalidates faces picked on the old one
        const setRange = (key, v) => { state[key] = Math.max(0, v || 0); state.frConfirmedPick = ""; state.frChainPicks = []; persist(); renderLeft(); };
        srcKids.push(row([
          col([label("Start (sec)"), numberField(state.frStart || 0, v => setRange("frStart", v), 0.5)]),
          col([label("Length (sec, 0 = all)"), numberField(state.frLength || 0, v => setRange("frLength", v), 0.5)]),
        ]));
        srcKids.push(el("div", {
          text: "Tracks the face per frame, crops it to fill a canvas, re-renders it through H3, "
              + "then stitches it back onto the original frames.",
          style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }));
        leftPanel.appendChild(panel(srcKids));
        // Prompt lives in the bottom strip now (renderFaceRefinePrompt), same spot every
        // other mode's prompt uses — not here in the left panel.

        // ── face selection ────────────────────────────────────────────────────
        const isManualSelect = state.frSelect === "manual";
        const faceKids = [
          label("Face"),
          row([
            col([label("Select"), select(FR_SELECT_MODES.map(s => ({ value: s, label: s })),
              state.frSelect || "largest_face", v => { state.frSelect = v; persist(); renderLeft(); })]),
            col([label("Confidence"), numberField(state.frConfidence ?? 0.35, v => { state.frConfidence = Math.min(0.95, Math.max(0.05, v)); persist(); }, 0.05)]),
          ]),
          row([
            col([checkboxRow("Cut detection", state.frCutDetection, v => { state.frCutDetection = v; persist(); })]),
            col([checkboxRow("Identity tracking", state.frIdentityTrack !== false, v => { state.frIdentityTrack = v; persist(); })]),
          ]),
        ];
        if (isManualSelect) {
          const chainN = (state.frChainPicks || []).length;
          const pickCount = chainN > 1 ? chainN : (String(state.frConfirmedPick || "").trim()
            ? String(state.frConfirmedPick).split(",").length : 0);
          const label_ = chainN > 1 ? `🎯 Pick Faces — ${chainN} pass chain (${state.frChainPicks.join("→")})`
            : pickCount ? `🎯 Pick Faces — ${pickCount} shot(s) picked` : "🎯 Pick Faces";
          const pickBtn = button(label_, () => openFacePickModal(), pickCount ? "default" : "primary");
          pickBtn.style.width = "100%";
          faceKids.push(pickBtn);
          if (!pickCount) faceKids.push(el("div", { text: "⚠ Manual is selected but no face has been picked yet — click Pick Faces.",
            style: { fontSize: "10px", color: C.warn, lineHeight: "1.5" } }));
        }
        faceKids.push(el("div", { text: isManualSelect
            ? "Manual: you choose the subject per shot in Pick Faces. A different source clip, detector, confidence or cut setting clears the pick."
            : "Which face is the subject, chosen once per shot (or per clip if Cut detection is off). "
              + "Identity tracking holds one person through a crowd once a face is locked on.",
          style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }));
        leftPanel.appendChild(panel(faceKids));

        // ── Face LoRA (own list — e.g. a face-detail LoRA, never state.loras) ─────
        const frLoraOpts = ["none", ...((ctx.availableModels?.loras) || []).filter(x => x !== "none")];
        const frL = state.frLoras ||= [];
        const frLoraWrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } });
        function renderFrLoras() {
          clear(frLoraWrap);
          frL.forEach((l, i) => {
            const off = l.enabled === false;
            const card = el("div", { style: {
              border: `1px solid ${off ? C.dim : C.border}`, borderRadius: "6px", padding: "6px",
              display: "flex", flexDirection: "column", gap: "5px", opacity: off ? "0.55" : "1" } });
            const head = el("div", { style: { display: "flex", alignItems: "center", gap: "5px" } });
            const tog = el("button", { type: "button", text: off ? "OFF" : "ON", style: {
              flexShrink: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "10px", padding: "3px 9px",
              borderRadius: "10px", border: "none", fontWeight: "700", background: off ? "#444" : BRAND, color: "#fff" },
              onclick: () => { l.enabled = off; persist(); renderFrLoras(); } });
            const strWrap = el("div", { style: { flexShrink: "0", width: "62px" } });
            strWrap.appendChild(numberField(l.strength ?? 1.0, v => { l.strength = v; persist(); }, 0.05));
            const del = el("button", { type: "button", text: "✕", title: "Remove", style: {
              flexShrink: "0", cursor: "pointer", background: "transparent", color: C.err, border: "none", fontSize: "11px", padding: "2px 4px" },
              onclick: () => { frL.splice(i, 1); persist(); renderFrLoras(); } });
            head.append(tog, el("div", { style: { flex: "1" } }), strWrap, del);
            const sel = loraSelect(frLoraOpts, l.name || "none", v => { l.name = v; persist(); });
            card.append(head, sel.el);
            frLoraWrap.appendChild(card);
          });
          const add = el("button", { type: "button", text: "+ Add LoRA", style: {
            cursor: "pointer", fontFamily: "inherit", fontSize: "11px", padding: "5px 10px", borderRadius: "6px",
            background: C.bg2, color: C.text, border: `1px solid ${C.border}` },
            onclick: () => { frL.push({ name: "none", strength: 1.0, enabled: true }); persist(); renderFrLoras(); } });
          frLoraWrap.appendChild(add);
          frLoraWrap.appendChild(el("div", { text: "Applied on top of the model this run uses (H3's own, or Face Refine's separate model if "
              + "'use a separate model' is on) — e.g. a face-detail LoRA. Separate from the main H3 LoRA list.",
            style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }));
        }
        renderFrLoras();
        leftPanel.appendChild(accordion("frlora", "Face LoRA",
          frL.filter(l => l?.name && l.name !== "none" && l.enabled !== false).length
            ? `${frL.filter(l => l?.name && l.name !== "none" && l.enabled !== false).length} on` : "OFF",
          () => [frLoraWrap]));

        // ── crop / canvas ─────────────────────────────────────────────────────
        leftPanel.appendChild(panel([
          label("Crop / Canvas"),
          row([
            col([label("Crop factor"), numberField(state.frCropFactor ?? 2.5, v => { state.frCropFactor = Math.min(8, Math.max(1.2, v)); persist(); }, 0.1)]),
            col([label("Canvas mode"), select([
              { value: "auto_capped_768", label: "Auto (capped 768)" },
              { value: "auto_no_downscale", label: "Auto (no downscale)" },
              { value: "manual", label: "Manual" },
            ], state.frCanvasMode || "auto_capped_768", v => { state.frCanvasMode = v; persist(); renderLeft(); })]),
          ]),
          state.frCanvasMode === "manual" ? row([
            col([label("Canvas width"), numberField(state.frCanvasWidth ?? 768, v => { state.frCanvasWidth = Math.round(v); persist(); }, 32)]),
            col([label("Canvas height"), numberField(state.frCanvasHeight ?? 768, v => { state.frCanvasHeight = Math.round(v); persist(); }, 32)]),
          ]) : null,
        ].filter(Boolean)));

        // ── denoise ────────────────────────────────────────────────────────────
        // Face Refine's own Turbo switch — independent of whatever the main H3
        // generation modes are set to (turning turbo on/off here never touches those).
        // OFF: no turbo LoRA at all, Steps below is the real step count. ON: applies a
        // saved preset's full accel recipe (turbo LoRA + its trained step count) — the
        // Steps field is ignored while it's on, since a turbo LoRA's step count is not a
        // preference (SPEC_MINIMAX_H3_FACE_REFINE.md §17-B/§18).
        // Same choices as the main Turbo section: None / Turbo LoRA (Basic) / larryvrh / SLA, each with
        // its own LoRA, strength and steps — kept in fr* keys so the main render's Turbo is untouched.
        const frMode = state.frTurboMode || "none";
        const frNote = (t) => el("div", { text: t, style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } });
        const frTurboRow = [
          label("Turbo"),
          select(TURBO_MODES.filter(t => t.key !== "anyflow2").map(t => ({ value: t.key, label: t.label })), frMode,
            v => { state.frTurboMode = v; persist(); renderLeft(); }),
        ];
        const frNode = (TURBO_MODES.find(t => t.key === frMode) || {}).node;
        if (frNode && ctx.availability && Object.keys(ctx.availability).length && !ctx.availability[frNode]) {
          frTurboRow.push(el("div", { html: `⚠ <code>${frNode}</code> not installed — this option is skipped at run time.`,
            style: { fontSize: "10px", color: C.warn, lineHeight: "1.5" } }));
        }
        if (frMode === "pdd") {
          frTurboRow.push(
            label("Turbo LoRA"),
            loraSelect(frLoraOpts, state.frPddFile || "none", v => { state.frPddFile = v; persist(); renderLeft(); }).el,
            row([
              col([label("steps"), numberField(Number(state.frPddNfe) || 8,
                v => { state.frPddNfe = String(Math.max(1, Math.round(v))); persist(); renderLeft(); }, 1)]),
              col([label("lora strength"), numberField(state.frPddLoraStrength ?? 1.0,
                v => { state.frPddLoraStrength = v; persist(); }, 0.05)]),
            ]));
          if (!state.frPddFile || state.frPddFile === "none")
            frTurboRow.push(el("div", { text: "⚠ No turbo LoRA set — turbo is skipped.", style: { fontSize: "10px", color: C.warn } }));
        } else if (frMode === "larryvrh") {
          frTurboRow.push(
            label("Turbo LoRA"),
            loraSelect(frLoraOpts, state.frTurboLora || "none", v => { state.frTurboLora = v; persist(); renderLeft(); }).el,
            row([
              col([label("strength"), numberField(state.frTurboLoraStrength ?? 1.0,
                v => { state.frTurboLoraStrength = v; persist(); }, 0.05)]),
              col([label("turbo steps"), numberField(state.frTurboSteps ?? 4,
                v => { state.frTurboSteps = Math.max(1, Math.round(v)); persist(); renderLeft(); }, 1)]),
            ]),
            checkboxRow("Low VRAM turbo load", !!state.frTurboLoraLowVram, v => { state.frTurboLoraLowVram = v; persist(); }));
          if (!state.frTurboLora || state.frTurboLora === "none")
            frTurboRow.push(el("div", { text: "⚠ No turbo LoRA set — turbo is skipped.", style: { fontSize: "10px", color: C.warn } }));
        } else if (frMode === "lightx2v") {
          frTurboRow.push(
            label("SLA turbo LoRA"),
            loraSelect(frLoraOpts, state.frSlaTurboLora || "none", v => { state.frSlaTurboLora = v; persist(); renderLeft(); }).el,
            row([
              col([label("strength"), numberField(state.frSlaTurboStrength ?? 1.0,
                v => { state.frSlaTurboStrength = v; persist(); }, 0.05)]),
              col([label("steps"), numberField(state.frSlaTurboSteps ?? 6,
                v => { state.frSlaTurboSteps = Math.max(1, Math.round(v)); persist(); renderLeft(); }, 1)]),
            ]),
            frNote("An ordinary LoRA distilled against the SLA kernel; H3 SLA Attention is applied with it."));
          if (!state.frSlaTurboLora || state.frSlaTurboLora === "none")
            frTurboRow.push(el("div", { text: "⚠ No SLA turbo LoRA set — turbo is skipped.", style: { fontSize: "10px", color: C.warn } }));
        }
        const frTurboSteps = frMode === "pdd" ? Number(state.frPddNfe) || 8
          : frMode === "larryvrh" ? state.frTurboSteps ?? 4 : frMode === "lightx2v" ? state.frSlaTurboSteps ?? 6 : null;
        leftPanel.appendChild(panel([
          label("Denoise"),
          row([col(frTurboRow)]),
          row([
            col([label(frMode !== "none" ? "Steps (set by Turbo)" : "Steps"),
              (() => {
                const nf = numberField(frMode !== "none" ? frTurboSteps : (state.frSteps ?? 8),
                  v => { state.frSteps = Math.max(1, Math.round(v)); persist(); }, 1);
                if (frMode !== "none") { nf.disabled = true; nf.style.opacity = "0.5"; }
                return nf;
              })()]),
            col([label("Base denoise"), numberField(state.frDenoise ?? 0.40, v => { state.frDenoise = Math.min(1, Math.max(0.01, v)); persist(); }, 0.01)]),
          ]),
          row([
            col([label("Small-face ×"), numberField(state.frDenoiseMulSmall ?? 1.0, v => { state.frDenoiseMulSmall = Math.min(1, Math.max(0, v)); persist(); }, 0.05)]),
            col([label("Large-face ×"), numberField(state.frDenoiseMulLarge ?? 0.35, v => { state.frDenoiseMulLarge = Math.min(1, Math.max(0, v)); persist(); }, 0.05)]),
          ]),
          el("div", { text: "Base denoise and the two multipliers are tuned as a set — the default 0.40 base is "
              + "gentled down per frame by these (small face = full strength, large face = ×0.35). "
              + "Change one, expect to retune the others.",
            style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
        ]));

        // ── stitch ─────────────────────────────────────────────────────────────
        leftPanel.appendChild(panel([
          label("Stitch"),
          row([
            col([label("Paste region"), select([
              { value: "face_only", label: "Face only" },
              { value: "face_ellipse", label: "Face (ellipse)" },
              { value: "full_crop", label: "Full crop" },
            ], state.frPasteRegion || "face_only", v => { state.frPasteRegion = v; persist(); })]),
            col([label("Feather"), numberField(state.frFeather ?? 6, v => { state.frFeather = Math.max(0, Math.round(v)); persist(); }, 2)]),
          ]),
          row([
            col([label("Colour match"), numberField(state.frColourMatch ?? 1.0, v => { state.frColourMatch = Math.min(1, Math.max(0, v)); persist(); }, 0.05)]),
            col([label("Blend"), numberField(state.frBlend ?? 1.0, v => { state.frBlend = Math.min(1, Math.max(0, v)); persist(); }, 0.05)]),
          ]),
        ]));

        useBottomWrap(seedGenWrap);
        leftPanel.scrollTop = prevScroll;
      }

      // ── Postprocess mode left panel ──────────────────────────────────────────
      // Chains Deblur -> Denoise -> Upscale -> Skin Retouch -> Add Grain -> Interpolate ->
      // Resize on an existing clip. Fixed order (A-G), each step independently toggled. No
      // prompt, no Seed/Mode — the fixed bottom row is replaced with a preview-range +
      // Preview/Generate/Stop (see ppPreviewWrap below), and any step needing a seed
      // (FlashVSR) just randomizes.
      function renderPostprocessLeft() {
        const prevScroll = leftPanel.scrollTop;
        clear(leftPanel);

        // ── source clip ──────────────────────────────────────────────────────
        const srcKids = [label("Source clip")];
        const hasSrc = !!state.ppSource;
        const card = el("div", { style: {
          position: "relative", width: "100%", aspectRatio: "16 / 9", background: "#000",
          borderRadius: "8px", overflow: "hidden",
          border: `1px solid ${hasSrc ? BRAND : C.border}`,
          display: "flex", alignItems: "center", justifyContent: "center",
        }});
        if (hasSrc) {
          const vid = el("video", { src: `/view?filename=${encodeURIComponent(state.ppSource)}&type=input`,
            muted: true, loop: true, playsInline: true, preload: "metadata",
            style: { width: "100%", height: "100%", objectFit: "contain", background: "#000", display: "block", cursor: "pointer" } });
          vid.addEventListener("click", () => { vid.paused ? vid.play() : vid.pause(); });
          vid.addEventListener("loadedmetadata", () => applySourceCardAspect(card, vid));
          card.appendChild(vid);
          card.appendChild(el("button", { type: "button", text: "✕", title: "Clear source", style: {
            position: "absolute", top: "6px", right: "6px", zIndex: "3", width: "24px", height: "24px",
            border: "none", borderRadius: "6px", background: "rgba(0,0,0,0.7)", color: "#fff", cursor: "pointer", fontSize: "12px",
          }, onclick: () => { state.ppSource = ""; state.ppSourceKind = "gallery"; state.ppSourceMeta = null; _ppSrcInfo = null; persist(); renderLeft(); renderPrompts(); } }));
          srcKids.push(card);
          const info = _ppSrcInfo, sm = state.ppSourceMeta || {};
          const dur = (info && info.duration) || sm.duration || 0;
          const w = (info && info.width) || sm.w || 0, h = (info && info.height) || sm.h || 0;
          let fpsV = (info && info.fps) || sm.fps || 0;
          if (!fpsV && sm.frames && dur) fpsV = sm.frames / dur;
          const fmtT = (s) => { s = Math.max(0, s || 0); const m = Math.floor(s / 60); const ss = Math.floor(s % 60); return `${m}:${String(ss).padStart(2, "0")}`; };
          srcKids.push(el("div", { style: {
            display: "flex", alignItems: "center", gap: "16px", padding: "4px 2px",
            fontSize: "11px", color: C.text, fontVariantNumeric: "tabular-nums",
          }}, [
            el("span", { text: `${fmtT(dur)}` }),
            el("span", { text: fpsV ? `${Math.round(fpsV)}fps` : "—", style: { color: fpsV ? C.text : C.muted } }),
            el("span", { text: (w && h) ? `${w}x${h}` : "—", style: { color: (w && h) ? C.text : C.muted } }),
          ]));
        } else {
          card.appendChild(el("div", { text: "no source clip", style: { color: C.muted, fontSize: "12px" } }));
          srcKids.push(card);
        }
        const ppFileInp = el("input", { type: "file", accept: "video/*", style: { display: "none" } });
        ppFileInp.addEventListener("change", async () => {
          const f = ppFileInp.files[0]; ppFileInp.value = "";
          if (!f) return;
          try { showPopup("Uploading…", false); const name = await uploadMedia(f); setPpSource(name, "upload"); }
          catch (e) { showPopup(e.message, true); }
        });
        const ppGalBtn = button("🖼 From gallery", () => galleryOv?.showPicker((inputFilename, item) =>
          setPpSource(inputFilename, "gallery", item)));
        const ppUpBtn = button("⬆ Upload", () => ppFileInp.click(), "default");
        ppGalBtn.style.flex = "1"; ppUpBtn.style.flex = "1";
        srcKids.push(el("div", { style: { display: "flex", gap: "8px" } }, [ppGalBtn, ppUpBtn]));
        srcKids.push(ppFileInp);
        leftPanel.appendChild(panel(srcKids));

        // ── A. Deblur ────────────────────────────────────────────────────────
        leftPanel.appendChild(accordion("ppDeblur", "A. Deblur",
          state.ppDeblurOn ? (state.ppDeblurStrength || "MEDIUM") : "OFF", () => [
            checkboxRow("Enable Deblur (RTX Deblur)", state.ppDeblurOn, v => { state.ppDeblurOn = v; persist(); renderLeft(); }),
            state.ppDeblurOn ? row([col([label("Strength"), select(
              ["LOW", "MEDIUM", "HIGH", "ULTRA"].map(s => ({ value: s, label: s })),
              state.ppDeblurStrength || "MEDIUM", v => { state.ppDeblurStrength = v; persist(); })])]) : null,
          ]));

        // ── B. Denoise ───────────────────────────────────────────────────────
        leftPanel.appendChild(accordion("ppDenoise", "B. Denoise",
          state.ppDenoiseOn ? (state.ppDenoiseStrength || "MEDIUM") : "OFF", () => [
            checkboxRow("Enable Denoise (RTX Denoise)", state.ppDenoiseOn, v => { state.ppDenoiseOn = v; persist(); renderLeft(); }),
            state.ppDenoiseOn ? row([col([label("Strength"), select(
              ["LOW", "MEDIUM", "HIGH", "ULTRA"].map(s => ({ value: s, label: s })),
              state.ppDenoiseStrength || "MEDIUM", v => { state.ppDenoiseStrength = v; persist(); })])]) : null,
          ]));

        // ── C. Upscale ───────────────────────────────────────────────────────
        // Order and labels per the user's own numbered spec: 1. FlashVSR, 2. RTX VSR (TJ)
        // — TJ_NODE's own node, not the third-party RTXVideoSuperResolution the main
        // Upscale accordion/gallery use, so the chain depends on one pack — 3. Model.
        // Still reuses the shared rtx*/flashvsr*/upscaleModel state fields those other
        // accordions read/write, per the established "one setting, offered everywhere"
        // convention — only the menu's order/labels are Postprocess-specific.
        // RTX VSR (TJ) size controls — Scale (×) / Short / Long / W×H (+ crop anchor for W×H).
        // `k` names the state fields, so the standalone RTX method and the 2nd pass of a 2-pass
        // upscale each keep their own values.
        const rtxSizeControls = (k) => {
          const MODES = [["scale", "Scale (×)"], ["short", "Short"], ["long", "Long"], ["wh", "W×H"]];
          const mode = state[k.mode] || "scale";
          const out = [col([label("Quality"), select(["LOW", "MEDIUM", "HIGH", "ULTRA"].map(q => ({ value: q, label: q })),
            state[k.quality] || "ULTRA", v => { state[k.quality] = v; persist(); })])];
          out.push(col([label("Size"), el("div", { style: { display: "flex", gap: "4px" } }, MODES.map(([key, lbl]) => {
            const active = key === mode;
            const b = el("button", { type: "button", text: lbl, style: {
              cursor: "pointer", fontFamily: "inherit", fontSize: "10px", padding: "4px 9px",
              borderRadius: "5px", fontWeight: active ? "700" : "400",
              background: active ? BRAND : C.bg2, color: "#fff",
              border: `1px solid ${active ? BRAND : C.border}`,
            }});
            b.addEventListener("click", () => { state[k.mode] = key; persist(); renderLeft(); });
            return b;
          }))]));
          if (mode === "scale") {
            out.push(col([label("Scale (×)"), numberField(state[k.scale] ?? 2,
              v => { state[k.scale] = Math.max(1, v); persist(); }, 0.25)]));
          } else if (mode === "short" || mode === "long") {
            const f = mode === "short" ? k.short : k.long;
            out.push(col([label(`${mode === "short" ? "Short" : "Long"} side (px)`),
              numberField(state[f] ?? (mode === "short" ? 1080 : 1920),
                v => { state[f] = Math.max(8, Math.round(v)); persist(); }, 8)]));
          } else {
            out.push(row([
              col([label("Width"), numberField(state[k.w] ?? 1920, v => { state[k.w] = Math.max(8, Math.round(v)); persist(); }, 8)]),
              col([label("Height"), numberField(state[k.h] ?? 1080, v => { state[k.h] = Math.max(8, Math.round(v)); persist(); }, 8)]),
            ]));
            out.push(col([label("Crop anchor"), select(
              ["center", "left", "right", "top", "bottom"].map(a => ({ value: a, label: a[0].toUpperCase() + a.slice(1) })),
              state[k.anchor] || "center", v => { state[k.anchor] = v; persist(); })]));
          }
          return out;
        };
        const RTX_KEYS_SOLO = { mode: "rtxSizeMode", quality: "rtxQuality", scale: "rtxScale", short: "rtxShort", long: "rtxLong", w: "rtxW", h: "rtxH", anchor: "rtxCropAnchor" };
        const RTX_KEYS_PASS2 = { mode: "pp2RtxSizeMode", quality: "pp2RtxQuality", scale: "pp2RtxScale", short: "pp2RtxShort", long: "pp2RtxLong", w: "pp2RtxW", h: "pp2RtxH", anchor: "pp2RtxCropAnchor" };
        const PP_UPSCALE_METHODS = [
          { value: "h3lat",    label: "Latent Upscale (Use H3)" },
          { value: "flashvsr", label: "FlashVSR" },
          { value: "recavsr",  label: "ReCaVSR" },
          { value: "relayvsr", label: "RelayVSR" },
          { value: "taomate",  label: "TaoMate-RefVSR" },
          { value: "ltx",      label: "LTX 2.5 Upscale" },
          { value: "rtx",      label: "RTX VSR(TJ)" },
          { value: "model",    label: "Model" },
        ];
        leftPanel.appendChild(accordion("ppUpscale", "C. Upscale",
          state.ppUpscaleOn ? ((state.upscaleMode && state.upscaleMode !== "none" ? state.upscaleMode : "model")
            + (state.ppUpscale2On && state.upscaleMode !== "rtx" ? " → rtx" : "")) : "OFF", () => {
            const kids = [checkboxRow("Enable Upscale", state.ppUpscaleOn, v => { state.ppUpscaleOn = v; persist(); renderLeft(); })];
            if (!state.ppUpscaleOn) return kids;
            const method = (state.upscaleMode && state.upscaleMode !== "none") ? state.upscaleMode : "flashvsr";
            kids.push(row([col([label("Method"), select(
              PP_UPSCALE_METHODS, method, v => { state.upscaleMode = v; persist(); renderLeft(); })])]));
            if (method === "flashvsr") {
              kids.push(row([
                col([label("Model"), select(FLASHVSR_MODELS.map(m => ({ value: m, label: m })),
                  state.flashvsrModel || "FlashVSR-v1.1", v => { state.flashvsrModel = v; persist(); })]),
                col([label("Mode"), select(FLASHVSR_MODES.map(m => ({ value: m, label: m })),
                  state.flashvsrMode || "tiny", v => { state.flashvsrMode = v; persist(); })]),
              ]));
              kids.push(row([
                col([label("Scale"), numberField(state.flashvsrScale ?? 2, v => { state.flashvsrScale = Math.min(4, Math.max(2, Math.round(v))); persist(); }, 1)]),
                col([label("Tile"), numberField(state.flashvsrTileSize ?? 384, v => { state.flashvsrTileSize = Math.max(32, Math.round(v)); persist(); }, 32)]),
              ]));
            } else if (method === "recavsr" || method === "relayvsr" || method === "taomate") {
              kids.push(...vsrOptionRows(method));
            } else if (method === "rtx") {
              kids.push(...rtxSizeControls(RTX_KEYS_SOLO));
            } else if (method === "h3lat") {
              // The 7+1 last-step options, kept separately for Postprocess (pp*). The models come from Settings;
              // the Turbo LoRAs are this panel's own.
              const tiled = state.ppH3Upscaler === "tiled";
              const kind = ppH3Kind(state.ppSourceFullMeta);
              const loraOptsPp = ["none", ...((ctx.availableModels?.loras) || []).filter(x => x !== "none")];
              const baseName = (p) => String(p || "").split(/[\\/]/).pop();
              kids.push(col([label("Turbo"), select([{ value: "pdd", label: "Turbo LoRA (Basic)" }, { value: "none", label: "None (8-step checkpoint)" }],
                state.ppH3TurboMode, v => { state.ppH3TurboMode = v; persist(); renderLeft(); })]));
              if (state.ppH3TurboMode === "pdd") {
                kids.push(col([label(`Turbo LoRA (Basic)${kind === "fl" ? " ●" : ""}`),
                  loraSelect(loraOptsPp, state.ppH3PddFile || "none", v => { state.ppH3PddFile = v; persist(); }).el]));
                kids.push(col([label(`Turbo LoRA (Reference)${kind === "ref" ? " ●" : ""}`),
                  loraSelect(loraOptsPp, state.ppH3PddFileReference || "none", v => { state.ppH3PddFileReference = v; persist(); }).el]));
                kids.push(col([label("lora strength"), numberField(state.ppH3PddStrength ?? 1.0, v => { state.ppH3PddStrength = v; persist(); }, 0.05)]));
              }
              {
                // slot-style switch, same as the 7+1 "Last step model": left = the main model of this clip's family, right = the fixed one
                const fixed = !!state.ppH3LastFixed;
                const slot = (text, on) => el("div", { text, style: {
                  flex: "1", textAlign: "center", padding: "4px 6px", fontSize: "11px", cursor: "pointer",
                  background: on ? "#7612DA" : "transparent", color: on ? "#fff" : C.muted, fontWeight: on ? "700" : "400",
                }, onclick: () => { state.ppH3LastFixed = !fixed; persist(); renderLeft(); } });
                const mainModel = baseName(kind === "ref" ? state.unetReference : state.unetFirstLast);
                const fixedModel = baseName(state.hiresLastModel);
                kids.push(col([label("Model"),
                  el("div", { style: { display: "flex", border: `1px solid ${C.border}`, borderRadius: "6px", overflow: "hidden" } },
                    [slot("Same as generation", !fixed), slot("Fixed model", fixed)]),
                  el("div", { text: fixed ? (fixedModel || "⚠ none set — Settings → Models → Split Sigma last step")
                                          : (mainModel || `⚠ none set — Settings → Models (${kind === "ref" ? "Reference" : "First/Last"})`),
                    style: { fontSize: "10px", color: (fixed ? fixedModel : mainModel) ? C.muted : C.warn, wordBreak: "break-all" } })]));
              }
              const half = (text, on, tip, v) => el("div", { text, title: tip, style: {
                flex: "1", textAlign: "center", padding: "4px 6px", fontSize: "11px", cursor: "pointer",
                background: on ? "#7612DA" : "transparent", color: on ? "#fff" : C.muted, fontWeight: on ? "700" : "400",
              }, onclick: () => { state.ppH3Upscaler = v; persist(); renderLeft(); } });
              kids.push(col([label("Upscaler"),
                el("div", { style: { display: "flex", border: `1px solid ${C.border}`, borderRadius: "6px", overflow: "hidden" } },
                  [half("H3 Latent Upscaler", !tiled, "A : 기존 방식 : H3 Latent Up Scaler", "h3"),
                   half("H3 Latent Upscale Tiled (TJ)", tiled, "B : 신규 추가 : H3 Latent Upscale Tiled (TJ)", "tiled")])]));
              if (tiled) kids.push(col([label("Latent upscale"), select([
                { value: "neural", label: "Neural (trained upscaler)" },
                { value: "bicubic", label: "Bicubic (plain interpolation)" },
                { value: "trilinear", label: "Trilinear (plain interpolation)" }],
                state.ppH3UpModel, v => { state.ppH3UpModel = v; persist(); })]));
              {
                // Turbo step = LOW + HIGH. HIGH Sigma steps are what the refine sampling runs after the upscale; the rest of the schedule is skipped.
                const ppTotal = Math.max(2, Math.round(state.ppH3Steps ?? 8));
                const ppHigh = Math.min(ppTotal - 1, Math.max(1, Math.round(state.ppH3HighSteps ?? 1)));
                const totalIn = numberField(ppTotal, v => { state.ppH3Steps = Math.max(2, Math.round(v)); state.ppH3HighSteps = Math.min(state.ppH3Steps - 1, ppHigh); persist(); renderLeft(); }, 1);
                const highIn = numberField(ppHigh, v => { state.ppH3HighSteps = Math.min(ppTotal - 1, Math.max(1, Math.round(v))); persist(); renderLeft(); }, 1);
                if (tiled) highIn.title = "Tiled upscale samples tile by tile and takes a long time, so HIGH Sigma step 1 is recommended.";
                kids.push(row([col([label("Turbo step"), totalIn]), col([label("HIGH Sigma step"), highIn])]));
                kids.push(el("div", { text: `Turbo step = the step count this clip was made with (its Turbo LoRA: 4, 6, 8 …); the schedule is LOW ${ppTotal - ppHigh} + HIGH ${ppHigh}. `
                  + "The clip is upscaled, then only the HIGH Sigma steps are sampled (refine). "
                  + (tiled ? "Tiled is slow, so HIGH Sigma step 1 is recommended." : "HIGH 1 is recommended."),
                  style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }));
              }
              kids.push(checkboxRow("Bypass H3 Memory Optimization", !!state.ppH3NoOpt, v => { state.ppH3NoOpt = v; persist(); },
                { title: "Skip only the H3 Memory Optimization node. Use it with FastH3 checkpoints." }));
              // The warnings depend on Final MP, so they are repainted in place: a renderLeft() here
              // put the column back at the top while the number was being typed.
              const ppWarn = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } });
              const paintPpWarn = () => {
                ppWarn.replaceChildren();
                // The neural latent upscaler is made for about 2x; at a ratio near 1 it leaves a diagonal grid on fine textures.
                const sm = state.ppSourceMeta || {};
                const mpNow = tiled ? state.ppH3TiledFinalMp : state.ppH3FinalMp;
                const ratio = sm.w && sm.h ? Math.sqrt(mpNow * 1e6 / (sm.w * sm.h)) : 0;
                if (ratio && ratio < 1.3 && !(tiled && state.ppH3UpModel !== "neural")) ppWarn.append(el("div", {
                  text: `⚠ This is a ×${ratio.toFixed(2)} upscale. The neural upscaler is made for about ×2 and leaves a diagonal grid on fine textures (hair, fabric) near ×1. `
                    + (tiled ? "Raise Final MP, or switch Latent upscale to Bicubic for a small ratio." : "Raise Final MP, or use H3 Latent Upscale Tiled (TJ) with Bicubic for a small ratio."),
                  style: { fontSize: "10px", color: C.warn, lineHeight: "1.5" } }));
                // the Tiled node samples in tiles, so it can go past what fits in VRAM; the whole-picture step cannot
                if (!tiled && (state.ppH3FinalMp ?? 1.6) > 1.6) ppWarn.append(el("div", { text: "⚠ On a 16 GB VRAM card, above 1.6 MP the H3 Latent Upscaler can run out of VRAM and spill to the CPU (an hour or more). 1.6 is its sweet spot; H3 Latent Upscale Tiled (TJ) handles 2.0 and above.",
                  style: { fontSize: "10px", color: C.warn, lineHeight: "1.5" } }));
              };
              kids.push(col([label("Final MP"), numberField(tiled ? state.ppH3TiledFinalMp : state.ppH3FinalMp,
                v => { state[tiled ? "ppH3TiledFinalMp" : "ppH3FinalMp"] = Math.max(0.1, v); persist(); paintPpWarn(); }, 0.1)]));
              paintPpWarn();
              kids.push(ppWarn);
              kids.push(col([label("Activation chunk rows"), numberField(state.ppH3ChunkRows ?? 2048,
                v => { state.ppH3ChunkRows = Math.max(256, Math.round(v)); persist(); }, 256)]));
              // a long clip is upscaled in pieces, one after the other, then joined (the controls only show/hide, so the column stays put)
              const ppH3SplitWrap = ppH3SplitControls();
              ppH3SplitWrap.style.display = state.ppH3Split ? "" : "none";
              kids.push(checkboxRow("Split mode (long clips)", !!state.ppH3Split, v => { state.ppH3Split = v; persist(); ppH3SplitWrap.style.display = v ? "" : "none"; },
                { title: "Cut a long clip into pieces of the length you set, upscale each piece on its own queue turn, then join them with ffmpeg into one clip." }));
              kids.push(ppH3SplitWrap);
              kids.push(el("div", { text: (tiled
                  ? `H3 Latent Upscale Tiled (TJ): encodes the clip, runs one step at its own size (the HIGH Sigma steps are sampled by the Tiled node)${kind === "fl" ? " (first and last frame as keyframes)" : ""}, then the Tiled node upscales to Final MP and runs its tile step on the prompt alone. `
                  : `Re-runs only the HIGH Sigma steps of an H3 clip (its Turbo step = LOW + HIGH): upscales the latent to Final MP, then runs those steps${kind === "fl" ? " with the first and last frame as keyframes" : ""}. `)
                + `This clip runs as ${kind === "ref" ? "Reference (REF2VA)" : "First/Last (FL2VA)"} (● marks the LoRA it uses). `
                + "These settings are separate from the main H3 modes. A ONE STUDIO clip's own prompt is used; any other clip is read from its frames and written as an H3 brief.",
                style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }));
            } else if (method === "ltx") {
              if (!ltxUpscaleReady(state)) {
                kids.push(el("div", { text: "⚙ Set the LTX 2.5 models first (Settings → LTX 2.5 Upscale) — missing: " + ltxUpscaleMissing(state).join(", "),
                  style: { fontSize: "11px", color: C.warn, lineHeight: "1.5" } }));
              }
              kids.push(label("UPSCALE SETTING"), ...ltxRefineRows(),
                ltxSplitControls(() => (_ppSrcInfo && _ppSrcInfo.duration) || (state.ppSourceMeta && state.ppSourceMeta.duration) || 0),
                label("LTX LoRA"), makeLtxLoraWrap(),
                el("div", { text: "The prompt comes from the clip's own ONE STUDIO meta, otherwise it is written from sampled frames. Split mode cuts a long clip into pieces (each continues from the last frame of the one before) and joins them; Preview always runs the range in one pass.",
                  style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }));
            } else {
              kids.push(row([col([label("Model"), select(
                (ctx.availableModels?.upscale_models || ["none"]).map(m => ({ value: m, label: m })),
                state.upscaleModel || "none", v => { state.upscaleModel = v; persist(); })])]));
            }
            // 2-pass: only FlashVSR / Model can be followed by an RTX VSR pass (RTX itself
            // would just be run twice), and the second pass is always RTX VSR (TJ).
            if (method !== "rtx") {
              kids.push(checkboxRow("2-pass: run RTX VSR (TJ) on the result", !!state.ppUpscale2On,
                v => { state.ppUpscale2On = v; persist(); renderLeft(); }));
              if (state.ppUpscale2On) {
                kids.push(el("div", { text: "2nd pass — RTX VSR (TJ)", style: { fontSize: "11px", fontWeight: "700", color: BRAND } }));
                kids.push(...rtxSizeControls(RTX_KEYS_PASS2));
                kids.push(el("div", {
                  text: `${(PP_UPSCALE_METHODS.find(m => m.value === method) || {}).label || "Model"} → RTX VSR → next effect. These RTX settings belong to the 2nd pass only; the standalone RTX VSR method keeps its own. Scale multiplies the first pass's output (2× then 2× = 4×); Short / Long / W×H size the final frames, and W×H crops to the aspect first.`,
                  style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }));
              }
            }
            return kids;
          }));

        // ── D. Skin Retouch ──────────────────────────────────────────────────
        // Right after Upscale per the user's explicit call. Pure-PyTorch, non-generative
        // (YCbCr skin mask, no model file) — TJ_SkinRetouch, ported from VRGDG-SeedVR2-
        // TensorRT-Studio's apply_skin_finishing()/apply_skin_microtexture().
        leftPanel.appendChild(accordion("ppSkinRetouch", "D. Skin Retouch",
          state.ppSkinRetouchOn ? "on" : "OFF", () => [
            checkboxRow("Enable Skin Retouch (TJ)", state.ppSkinRetouchOn, v => { state.ppSkinRetouchOn = v; persist(); renderLeft(); }),
            !state.ppSkinRetouchOn ? null : row([
              col([label("Evenness"), numberField(state.ppSkinEvenness ?? 0, v => { state.ppSkinEvenness = Math.max(0, Math.min(1, v)); persist(); }, 0.1)]),
              col([label("Smoothing"), numberField(state.ppSkinSmoothing ?? 0, v => { state.ppSkinSmoothing = Math.max(0, Math.min(1, v)); persist(); }, 0.1)]),
            ]),
            !state.ppSkinRetouchOn ? null : row([
              col([label("Redness"), numberField(state.ppSkinRedness ?? 0, v => { state.ppSkinRedness = Math.max(0, Math.min(1, v)); persist(); }, 0.1)]),
              col([label("Shine"), numberField(state.ppSkinShine ?? 0, v => { state.ppSkinShine = Math.max(0, Math.min(1, v)); persist(); }, 0.1)]),
            ]),
            !state.ppSkinRetouchOn ? null : row([
              col([label("Blemish"), select(
                [{ value: "off", label: "Off" }, { value: "subtle", label: "Subtle" }, { value: "strong", label: "Strong" }],
                state.ppSkinBlemishMode || "off", v => { state.ppSkinBlemishMode = v; persist(); })]),
              col([label("Microtexture"), numberField(state.ppSkinMicrotexture ?? 0, v => { state.ppSkinMicrotexture = Math.max(0, Math.min(3, v)); persist(); }, 0.1)]),
            ]),
            !state.ppSkinRetouchOn ? null : checkboxRow("Preserve marks (moles/scars)", state.ppSkinPreserveMarks !== false,
              v => { state.ppSkinPreserveMarks = v; persist(); }),
          ]));

        // ── E. Add Grain ─────────────────────────────────────────────────────
        leftPanel.appendChild(accordion("ppGrain", "E. Add Grain",
          state.ppGrainOn ? "on" : "OFF", () => [
            checkboxRow("Enable Add Grain (GLSL film grain)", state.ppGrainOn, v => { state.ppGrainOn = v; persist(); renderLeft(); }),
            !state.ppGrainOn ? null : row([
              col([label("Amount"), numberField(state.ppGrainAmount ?? 0.25, v => { state.ppGrainAmount = Math.max(0, Math.min(1, v)); persist(); }, 0.05)]),
              col([label("Size"), numberField(state.ppGrainSize ?? 0.1, v => { state.ppGrainSize = Math.max(0.01, v); persist(); }, 0.05)]),
            ]),
            !state.ppGrainOn ? null : row([
              col([label("Color"), numberField(state.ppGrainColor ?? 0, v => { state.ppGrainColor = Math.max(0, Math.min(1, v)); persist(); }, 0.1)]),
              col([label("Lum bias"), numberField(state.ppGrainLumBias ?? 0, v => { state.ppGrainLumBias = Math.max(0, Math.min(1, v)); persist(); }, 0.1)]),
            ]),
            !state.ppGrainOn ? null : row([col([label("Noise"), select(
              [{ value: "smooth", label: "Smooth" }, { value: "grainy", label: "Grainy" }],
              state.ppGrainNoiseMode || "smooth", v => { state.ppGrainNoiseMode = v; persist(); })])]),
            !state.ppGrainOn || !ctx.availability?.TJ_FilmGrain ? null : checkboxRow("Animated (different grain every frame)", state.ppGrainAnimated !== false, v => { state.ppGrainAnimated = v; persist(); }),
          ]));

        // ── F. Interpolate ───────────────────────────────────────────────────
        leftPanel.appendChild(accordion("ppInterpolate", "F. Interpolate",
          state.ppInterpolateOn ? `${FPS} → ${state.ppInterpolateTargetFps ?? FPS * 2}fps` : "OFF", () => [
            checkboxRow("Enable Interpolate (RIFE)", state.ppInterpolateOn, v => { state.ppInterpolateOn = v; persist(); renderLeft(); }),
            !state.ppInterpolateOn ? null : row([
              col([label(`${FPS} fps →`), numberField(state.ppInterpolateTargetFps ?? FPS * 2, v => { state.ppInterpolateTargetFps = Math.max(FPS + 1, Math.round(v)); persist(); }, 1)]),
              col([label("Scale"), select(["0.25", "0.5", "1.0", "2.0", "4.0"].map(v => ({ value: v, label: v })),
                String(state.ppInterpolateScale ?? 1.0), v => { state.ppInterpolateScale = parseFloat(v); persist(); })]),
            ]),
          ]));

        // ── G. Motion Smooth ─────────────────────────────────────────────────
        // TJ_MotionSmooth (TJ_NODE v2.39.0+). Listed before Resize, but in the chain it runs right after Skin
        // Retouch (before Grain and Interpolate). Needs rife49.pth.
        leftPanel.appendChild(accordion("ppMotion", "G. Motion Smooth",
          state.ppMotionOn ? "on" : "OFF", () => [
            checkboxRow("Enable Motion Smooth (TJ)", state.ppMotionOn, v => { state.ppMotionOn = v; persist(); renderLeft(); }),
            !state.ppMotionOn ? null : checkboxRow("Fix timing (re-time frames that are off)", state.ppMotionFixTiming !== false, v => { state.ppMotionFixTiming = v; persist(); }),
            !state.ppMotionOn ? null : checkboxRow("Motion blur (only where things move)", state.ppMotionBlur !== false, v => { state.ppMotionBlur = v; persist(); renderLeft(); }),
            !state.ppMotionOn || state.ppMotionBlur === false ? null : row([
              col([label("Blur strength (0–3)"), numberField(state.ppMotionBlurStrength ?? 1.0, v => { state.ppMotionBlurStrength = Math.max(0, Math.min(3, v)); persist(); }, 0.1)]),
            ]),
            !state.ppMotionOn ? null : el("div", { text: "Same size, frame count and fps (audio stays in sync). Uses RIFE 4.9 (rife49.pth). 0.5 keeps more detail; 3.0 is too strong.", style: { fontSize: "10px", color: C.muted } }),
          ]));

        // ── H. Resize ────────────────────────────────────────────────────────
        // Reuses the same state.resize* fields the gallery's own "↔ Resize" bar uses.
        leftPanel.appendChild(accordion("ppResize", "H. Resize",
          state.ppResizeOn ? (state.resizeMode || "Long side") : "OFF", () => {
            const kids = [checkboxRow("Enable Resize (Video Resize (TJ))", state.ppResizeOn, v => { state.ppResizeOn = v; persist(); renderLeft(); })];
            if (!state.ppResizeOn) return kids;
            const RESIZE_MODES = ["Long side", "Short side", "Ratio", "Mega Pixel", "Width x Height"];
            const mode = state.resizeMode || "Long side";
            kids.push(row([col([label("Mode"), select(RESIZE_MODES.map(m => ({ value: m, label: m, title: ctx.rhNow && m === "Ratio" ? "Local Backend" : "" })),
              mode, v => { state.resizeMode = v; persist(); renderLeft(); })])]));
            if (mode === "Long side" || mode === "Short side") {
              kids.push(row([col([label("Target px"), numberField(state.resizeTargetPx ?? 1920, v => { state.resizeTargetPx = Math.max(8, Math.round(v)); persist(); }, 8)])]));
            } else if (mode === "Ratio") {
              kids.push(row([
                col([label("Ratio W"), numberField(state.resizeRatioW ?? 16, v => { state.resizeRatioW = Math.max(1, Math.round(v)); persist(); }, 1)]),
                col([label("Ratio H"), numberField(state.resizeRatioH ?? 9, v => { state.resizeRatioH = Math.max(1, Math.round(v)); persist(); }, 1)]),
              ]));
            } else if (mode === "Mega Pixel") {
              kids.push(row([col([label("Megapixels"), numberField(state.resizeMegapixels ?? 1.0, v => { state.resizeMegapixels = Math.max(0.01, v); persist(); }, 0.1)])]));
            } else {
              kids.push(row([
                col([label("Width"), numberField(state.resizeTargetWidth ?? 1920, v => { state.resizeTargetWidth = Math.max(8, Math.round(v)); persist(); }, 8)]),
                col([label("Height"), numberField(state.resizeTargetHeight ?? 1080, v => { state.resizeTargetHeight = Math.max(8, Math.round(v)); persist(); }, 8)]),
              ]));
              kids.push(row([col([label("Crop mode"), select(
                [{ value: "crop", label: "Crop" }, { value: "stretch", label: "Stretch" }],
                state.resizeCropMode || "crop", v => { state.resizeCropMode = v; persist(); })])]));
            }
            kids.push(row([col([label("Upscale method"), select(
              ["lanczos", "bilinear", "bicubic", "area", "nearest-exact"].map(m => ({ value: m, label: m })),
              state.resizeUpscaleMethod || "lanczos", v => { state.resizeUpscaleMethod = v; persist(); })])]));
            return kids;
          }));

        useBottomWrap(ppPreviewWrap);
        leftPanel.scrollTop = prevScroll;
      }

      // Replaces the fixed Seed/Mode row for Postprocess mode: a preview-range (start/end
      // seconds) with its own light-purple "Preview" button — a quick, NOT-saved look at
      // a short slice — plus the usual ▶ Generate / ■ Stop pair underneath, which always
      // runs (and saves) the FULL clip regardless of the range fields. Preview is an
      // optional check, not a gate: Generate works with nothing previewed at all.
      // Built once at node mount (not per-render, unlike most fields here), so its
      // initial value must be read from state directly — a literal 0 here would show
      // 0:00 forever regardless of what was actually restored/typed, even right after
      // defaultState() correctly restored ppPreviewStart/End from a saved session.
      const ppPreviewStartIn = numberField(state.ppPreviewStart ?? 0, v => { state.ppPreviewStart = Math.max(0, v); persist(); }, 0.1);
      const ppPreviewEndIn = numberField(state.ppPreviewEnd ?? 0, v => { state.ppPreviewEnd = Math.max(0, v); persist(); }, 0.1);
      const ppPreviewBtn = el("button", { type: "button", text: "Preview", style: {
        cursor: "pointer", width: "100%", padding: "10px", fontSize: "13px", fontWeight: "700",
        borderRadius: "6px", border: "none", background: "#e4d4fb", color: BRAND,
      }});
      ppPreviewBtn.addEventListener("click", () => runPostprocess({ full: false }));
      const ppGenBtn = button("▶ Generate", null, "primary");
      ppGenBtn.style.cssText += "width:100%;padding:11px;font-size:13px;";
      ppGenBtn.addEventListener("click", () => runPostprocess({ full: true }));
      const ppStopBtn = button("■ Stop", async () => {
        ppStopRequested = true;
        const onCloud = rhBusy();
        await rhCancel();
        if (!onCloud) await interrupt();
        setStatus("Stopping…");
      });
      ppStopBtn.style.flexShrink = "0";
      const ppPreviewWrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "6px",
        paddingTop: "6px", flexShrink: "0", borderTop: `1px solid ${C.border}` } });
      ppPreviewWrap.appendChild(panel([row([
        col([label("Start (s)"), ppPreviewStartIn]),
        col([label("End (s) — 0 = full"), ppPreviewEndIn]),
      ])]));
      ppPreviewWrap.appendChild(ppPreviewBtn);
      ppPreviewWrap.appendChild(row([ppGenBtn, ppStopBtn]));

      // The pieces Split mode cuts a clip into: [{ window: { skip, cap } | null, suffix }].
      async function ltxSegmentPasses(rs, sourceFile, srcMeta) {
        const segMode = rs.ltxSegmentMode === "count" ? "count" : "seconds";
        const sSec = Math.max(0, Number(rs.ltxSegmentSeconds) || 0);
        const segCount = Math.max(1, Math.round(Number(rs.ltxSegmentCount) || 1));
        let passes = [{ window: null, suffix: "" }];
        if ((segMode === "count" && segCount > 1) || (segMode === "seconds" && sSec > 0)) {
          let srcInfo = null;
          try { srcInfo = await getVideoInfo(sourceFile, "", "input"); } catch {}
          const sFps = (srcInfo && srcInfo.fps) || srcMeta?.fps || FPS;
          const total = (srcInfo && srcInfo.frames) || Math.round((srcMeta?.duration || 0) * sFps) || 0;
          // LTX 2.5's video VAE only takes 8n+1 pixel frames cleanly (not H3's 17k+5)
          const snap8n1 = (n) => 8 * Math.max(0, Math.round((n - 1) / 8)) + 1;
          // "count" takes the piece count directly; "seconds" derives it from the target size so a leftover of a
          // single frame never becomes a piece of its own (it would reload the whole model for nothing)
          const nPieces = segMode === "count"
            ? Math.min(segCount, Math.max(1, Math.floor(total / 9)))
            : Math.max(1, Math.round(total / Math.max(9, snap8n1(sSec * sFps))));
          if (nPieces > 1 && total > 9) {
            const pieceLen = Math.max(9, snap8n1(Math.round(total / nPieces)));
            passes = [];
            let skip = 0;
            for (let k = 0; k < nPieces; k++) {
              const cap = k === nPieces - 1 ? (total - skip) : pieceLen;   // only the last piece takes a raw remainder
              if (cap <= 0) break;
              passes.push({ window: { skip, cap }, suffix: `_seg${String(k).padStart(2, "0")}` });
              skip += cap;
            }
          }
        }
        return { passes, segSec: sSec };
      }

      // The pieces Split mode cuts a clip into for Latent Upscale (Use H3). An H3 piece is 17k+5 frames long, which
      // rarely divides a clip evenly, so each piece starts `overlap` frames before the one before ends and the join
      // trims that stretch off the later piece (same as One-Take). No frame of the clip is lost.
      function h3SegmentPasses(rs, total, fps) {
        const segMode = rs.ppH3SegMode === "count" ? "count" : "seconds";
        const sSec = Math.max(0, Number(rs.ppH3SegSeconds) || 0);
        const segCount = Math.max(1, Math.round(Number(rs.ppH3SegCount) || 1));
        const maxPieces = Math.max(1, Math.floor((total - 5) / 22));   // every piece needs at least one 17-frame block + 5
        let nPieces = 1;
        if (segMode === "count") nPieces = Math.min(segCount, maxPieces);
        else if (sSec > 0) nPieces = Math.min(maxPieces, Math.max(1, Math.round(total / Math.max(22, sSec * fps))));
        if (nPieces < 2) return { passes: [{ window: null, suffix: "" }], overlap: 0 };
        // blocks = the 17-frame blocks all pieces hold together; pick the fewest that cover the clip with a whole-frame overlap
        let blocks = Math.max(nPieces, Math.ceil((total - 5 * nPieces) / 17));
        while ((17 * blocks + 5 * nPieces - total) % (nPieces - 1)) blocks++;
        const overlap = (17 * blocks + 5 * nPieces - total) / (nPieces - 1);
        const passes = [];
        let skip = 0;
        for (let k = 0; k < nPieces; k++) {
          const cap = 17 * (Math.floor(blocks / nPieces) + (k < blocks % nPieces ? 1 : 0)) + 5;
          passes.push({ window: { skip, cap }, suffix: `_seg${String(k).padStart(2, "0")}` });
          skip += cap - overlap;
        }
        return { passes, overlap };
      }

      let ppRunning = false;
      let ppStopRequested = false;

      // ── Postprocess run: progress, finish, busy state ───────────────────────────
      // They take `info` (what the run needs to be shown and finished) instead of reading the
      // closure of one click, so a run that was queued before a reload can be picked up again.
      function ppProgress(info) {
        let tiledDone = 0, tiledMark = 0, tiledTimer = null, tiledExec = null;
        const tiledDurs = [];
        const fmtDur = (ms) => { const t = Math.round(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
        // one tile = one single-step sample, shown like the console bar: "1/1 [00:45<00:00, 45.12s/it]"
        const fmtIt = (ms) => `${(ms / 1000).toFixed(2)}s/it`;
        // tile 1 also covers the TJ Tiled node's load and latent upscale, so the estimate leans on the tiles after it
        const tiledLine = () => {
          const cur = Math.min(tiledDone + 1, info.tiledTiles);
          const parts = [`Postprocess: Tiled upscale tile ${cur}/${info.tiledTiles}`];
          if (tiledDone < info.tiledTiles) parts.push(`running ${fmtDur(Date.now() - tiledMark)}`);
          if (tiledDurs.length) parts.push(`tile ${tiledDurs.length} took ${fmtDur(tiledDurs[tiledDurs.length - 1])} (${fmtIt(tiledDurs[tiledDurs.length - 1])}${tiledDurs.length === 1 ? ", incl. load" : ""})`);
          const base = tiledDurs.length > 1 ? tiledDurs.slice(1) : tiledDurs;
          if (base.length && tiledDone < info.tiledTiles) {
            const avg = base.reduce((a, d) => a + d, 0) / base.length;
            parts.push(`avg ${fmtIt(avg)}`, `ETA ~${fmtDur(Math.max(0, avg * (info.tiledTiles - tiledDone) - (Date.now() - tiledMark)))}`);
          }
          if (info.resumed) parts.push("reconnected: tile numbers restart here, the run itself is unaffected");
          return parts.join(" · ") + (tiledDone >= info.tiledTiles ? " — finishing" : "");
        };
        // the bar counts finished tiles, plus a share of the running one once an average is known
        const tiledBar = () => {
          const base = tiledDurs.length > 1 ? tiledDurs.slice(1) : tiledDurs;
          const avg = base.length ? base.reduce((a, d) => a + d, 0) / base.length : 0;
          const part = avg ? Math.min(0.95, (Date.now() - tiledMark) / avg) : 0;
          const frac = (tiledDone + (tiledDone < info.tiledTiles ? part : 0)) / info.tiledTiles;
          const lo = info.tiledLo || info.barBase;
          barInner.style.width = `${Math.min(100, lo + (98 - lo) * frac).toFixed(1)}%`;
        };
        return {
          start() {
            if (!info.tiledTiles) return;
            tiledMark = Date.now();
            // the clock for tile 1 starts when the TJ Tiled node starts, not when the queue was submitted
            tiledExec = (ev) => { const d = ev.detail; if ((d && d.node != null ? d.node : d) === "MM:hr_tiled_upscale") tiledMark = Date.now(); };
            api.addEventListener("executing", tiledExec);
            tiledTimer = setInterval(() => { if (tiledDone < info.tiledTiles) { setStatus(tiledLine()); tiledBar(); } }, 1000);
          },
          stop() {
            clearInterval(tiledTimer);
            if (tiledExec) api.removeEventListener("executing", tiledExec);
          },
          onProgress: (v, m, nodeId) => {
            // the TJ Tiled upscaler runs one single-step sampler per tile, so each tile is one tick of 1/1
            if (info.tiledTiles && nodeId === "MM:hr_tiled_upscale" && m === 1) {
              if (v >= 1) { tiledDurs.push(Date.now() - tiledMark); tiledMark = Date.now(); tiledDone++; }
              setStatus(tiledLine()); tiledBar();
              return;
            }
            // Latent Upscale (Use H3): the sampler is the step at the clip's own size (TJ Tiled) or the last step (H3 Latent Upscaler)
            if (info.h3 && nodeId === "MM:hr_sampler") {
              const hi = info.tiledTiles ? info.tiledLo : 95;
              barInner.style.width = `${(info.barBase + (hi - info.barBase) * (v / (m || 1))).toFixed(1)}%`;
              setStatus(`Postprocess: ${info.tiledTiles ? "step 1 at the clip's own size" : "last step"} — ${Math.round((v / (m || 1)) * 100)}%`);
              return;
            }
            barInner.style.width = `${Math.round(info.barBase + (100 - info.barBase) * (v / (m || 1)))}%`;
            setStatus(`Postprocess: ${info.usedSteps.join(" + ")} — ${Math.round((v / (m || 1)) * 100)}%`);
          },
        };
      }

      function ppBusyOn(info) {
        ppRunning = true; ppStopRequested = false;
        const busyBtn = info.full ? ppGenBtn : ppPreviewBtn;
        ppGenBtn.disabled = true; ppPreviewBtn.disabled = true;
        busyBtn.textContent = "⏳ Running…"; busyBtn.style.opacity = "0.6";
        showBusyBanner(info.full ? "후보정을 반영하여 처리중입니다. 잠시 기다려주세요."
          : "미리보기 처리중입니다. 잠시 기다려주세요.", info.source);
      }
      async function ppBusyOff() {
        hideBusyBanner(); stopClock();
        ppRunning = false; ppStopRequested = false;
        ppGenBtn.disabled = false; ppGenBtn.textContent = "▶ Generate"; ppGenBtn.style.opacity = "1";
        ppPreviewBtn.disabled = false; ppPreviewBtn.textContent = "Preview"; ppPreviewBtn.style.opacity = "1";
        try { await freeMemory(); } catch {}
      }

      // Show the result and write its metadata. Used by the click that queued the run and by the
      // reattach after a reload — the meta is written here, by the page, so it must not depend on
      // the page that queued the run still being open.
      async function ppFinish(res, info) {
        const o = res.byNode[info.saveNode]?.images?.[0] || res.byNode[info.saveNode]?.gifs?.[0];
        if (!o) throw new Error("No output produced.");
        // A Preview run's VHS_VideoCombine has save_output:false, so ComfyUI reports it
        // back with type "temp", not "output" — a hardcoded type=output 404s for it.
        // &t=Date.now() busts the browser's HTTP cache: a preview's counter resets
        // every backend restart (and VHS's own numbering can repeat), so two different
        // preview runs can share the exact same filename/subfolder/type — without this,
        // the SECOND (and every later) preview click just re-shows the FIRST run's
        // cached response, no matter what Start/End/effects actually changed.
        const url = `/view?filename=${encodeURIComponent(o.filename)}&subfolder=${encodeURIComponent(o.subfolder || "")}&type=${encodeURIComponent(o.type || "output")}&t=${Date.now()}`;
        // A Preview run's result file only covers [startS, endS) of the source clip — the
        // Compare viewer needs that same window on the ORIGINAL side too, or it plays the
        // whole untrimmed source against a few trimmed seconds (see openCompareViewer's
        // own range comment). A real/final Generate run covers the whole clip, same as
        // the original, so no range restriction there.
        showResultVideo(url, { final: true, compareRange: (!info.full && info.endS > info.startS) ? { start: info.startS, end: info.endS } : null });
        if (info.full) {
          // A full-range run (not a short preview) writes real metadata — spreads the
          // SOURCE clip's own full meta (prompt, seed, loras, everything) forward first,
          // same shape the gallery's own post-process tools use (writePostMeta in
          // ui_gallery_minimax.js), so Reuse/the bottom-left info strip pick it up; only
          // then overwrite created/postProcess/postSource and recompute geometry/fps for
          // whatever the job actually produced (an upscale/resize step changes those).
          try {
            const patched = {
              ...(info.sourceFullMeta || {}),
              created: Date.now(), postProcess: info.usedSteps.join(" + "), postSource: info.source,
              ...(info.upscaleUsedInfo ? { postUpscale: info.upscaleUsedInfo } : {}),
              ...(info.usedPrompt ? { postPrompt: info.usedPrompt } : {}),
            };
            delete patched.elapsedSec;
            delete patched.sourceW; delete patched.sourceH;
            try {
              const oi = await getVideoInfo(o.filename, o.subfolder || "", "output");
              if (oi?.width || oi?.height) {
                const srcW = info.sourceMeta?.w, srcH = info.sourceMeta?.h;
                if ((oi.width && oi.width !== srcW) || (oi.height && oi.height !== srcH)) {
                  patched.sourceW = srcW; patched.sourceH = srcH;
                }
                if (oi.width)  patched.w = oi.width;
                if (oi.height) patched.h = oi.height;
              }
              if (oi?.frames) { patched.frames = oi.frames; patched.durationSeconds = oi.frames / (oi.fps || FPS); }
              if (oi?.fps)    patched.fps = oi.fps;
            } catch { /* keep the source geometry rather than fail */ }
            // An H3 latent upscale is the 7+1 route taken afterwards, so it is marked the same way:
            // the gallery card border (and its colour) reads `hires`, not a tag.
            if (info.upscaleUsedInfo?.method === "h3lat") {
              const sw = info.sourceMeta?.w, fw = patched.w || info.upscaleUsedInfo.width;
              patched.hires = { startW: sw, startH: info.sourceMeta?.h, scale: sw ? Math.round(fw / sw * 1000) / 1000 : null };
            }
            await saveMeta(o.filename, o.subfolder || (state.saveSubfolder || SUBFOLDER), patched);
          } catch {}
        }
        barInner.style.width = "100%";
        setStatus(`✓ Postprocess done (${info.usedSteps.join(" + ")})${info.full ? "" : " — preview only, not saved to the gallery"}.`);
        showPopup(info.full ? "Postprocess finished — the new file is in the gallery."
          : "Preview ready — compare it, then hit ▶ Generate to produce and save the full clip.", false);
      }

      // LTX 2.5 upscale / Latent Upscale (Use H3) in pieces. R = { kind, args, passes, parts, curPromptId, info } is also
      // the run record kept in state._ppRelay, so a reload resumes with the next piece (or reattaches to the one in flight).
      async function ppRunSegments(R) {
        const N = R.passes.length, info = R.info;
        // kind "chunk" = the plain filter chain (grain, deblur, resize, ...) run in frame pieces so a long / large clip never
        // holds every frame in RAM at once (a 10 s 8 MP clip is ~46 GB as float32); pieces are joined with ffmpeg below
        const chunk = R.kind === "chunk";
        const h3 = R.kind === "h3", tag = chunk ? "chunk" : h3 ? "H3" : "LTX", sampler = chunk ? undefined : h3 ? "MM:hr_sampler" : "LX:sampler";
        const folder = R.args.folder, prefix = `${R.args.folder}/${R.args.stem}${R.args.saveSuffix}`;
        let inFlightId = R.resumed ? R.curPromptId : null;
        for (let i = R.parts.length; i < N; i++) {
          if (ppStopRequested) throw new Error("Stopped.");
          const p = R.passes[i];
          const segLabel = chunk ? `piece ${i + 1}/${N}` : `${tag} segment ${i + 1}/${N}`;   // what the status line says is running
          const prog = (v, m) => {
            const frac = (i + (m ? v / m : 0)) / N;
            barInner.style.width = `${(info.barBase + (100 - info.barBase) * frac).toFixed(1)}%`;
            setStatus(`Postprocess: ${segLabel}${m ? ` — ${Math.round((v / m) * 100)}%` : ""}`);
          };
          setStatus(`Postprocess: ${segLabel} (frames ${p.window.skip}–${p.window.skip + p.window.cap})`);
          // each LTX piece continues from the last frame of the one before, or the joins show; H3 pieces are cut from the source itself
          let anchorImage = null;
          if (i > 0 && !h3 && !chunk) {
            setStatus(`Postprocess: LTX segment ${i + 1}/${N} — reading the previous segment's last frame…`);
            anchorImage = await getClipLastFrame(R.parts[i - 1].filename, R.parts[i - 1].subfolder || "");
          }
          const built = buildPostprocessGraph({
            ...R.args, skipFirstFrames: (R.args.skipFirstFrames || 0) + p.window.skip, frameLoadCap: p.window.cap,
            saveSuffix: p.suffix,
            upscale: chunk ? R.args.upscale : h3 ? { ...R.args.upscale, h3: { ...R.args.upscale.h3, frames: p.window.cap } } : { ...R.args.upscale, ltxAnchor: anchorImage },
          }, ctx.availability || {});
          let r = null;
          if (inFlightId) {
            setStatus(`Postprocess: reconnecting to segment ${i + 1}/${N} after the reload…`);
            r = await resolveInFlightSegment(inFlightId, prog, sampler);
            inFlightId = null;
          }
          if (!r) {
            r = await queuePrompt(built.graph, {
              onProgress: prog, samplerNode: sampler,
              onQueued: (pid) => { R.curPromptId = pid; if (state._ppRelay) { state._ppRelay.curPromptId = pid; persist(); } },
            });
          }
          const out = r.byNode[built.saveNode]?.images?.[0] || r.byNode[built.saveNode]?.gifs?.[0];
          if (!out) throw new Error(`Postprocess segment ${i + 1} produced no output.`);
          R.parts.push({ filename: out.filename, subfolder: out.subfolder || folder });
          if (state._ppRelay) { state._ppRelay.parts = R.parts; state._ppRelay.curPromptId = null; persist(); }
          try { await freeMemory(); } catch {}
        }
        let vid = R.parts[0];
        if (R.parts.length > 1) {
          setStatus(`Postprocess: joining ${R.parts.length} ${chunk ? "pieces" : "segments"} with ffmpeg…`);
          // chunk pieces keep their own audio and are stream-copied: swapping in the source soundtrack goes through "-shortest",
          // which cuts the last frame or two off the joined clip
          // H3 pieces are cut from the source, so its own soundtrack goes under the joined clip: joining the pieces' audio would
          // leave a few milliseconds of AAC padding at every join
          const srcAudio = h3 ? { filename: R.args.inputFile, subfolder: "", type: "input", start: (R.args.skipFirstFrames || 0) / (info.sourceMeta?.fps || FPS) } : null;
          const st = await stitchClips(R.parts.map(q => ({ filename: q.filename, subfolder: q.subfolder || "" })), prefix, chunk ? 0 : null, chunk ? 0 : (R.overlapSec || null), srcAudio);   // pieces join back to back: no trim, no overlap
          vid = { filename: st.filename, subfolder: st.subfolder || "", type: "output" };
          // the pieces were scratch: drop them so the gallery keeps only the joined clip
          for (const q of R.parts) { try { await deleteImage(q.filename, q.subfolder || ""); } catch {} }
        }
        await ppFinish({ byNode: { [info.saveNode]: { images: [vid] } } }, info);
      }

      async function runPostprocess({ full = true } = {}) {
        if (ppRunning) return;
        if (!state.ppSource) { showPopup("Pick a source clip first.", true); return; }
        const steps = ["ppDeblurOn", "ppDenoiseOn", "ppUpscaleOn", "ppSkinRetouchOn", "ppMotionOn", "ppGrainOn", "ppInterpolateOn", "ppResizeOn"];
        if (!steps.some(k => state[k])) { showPopup("Enable at least one effect (A-H) first.", true); return; }
        let prog = null;
        ppBusyOn({ full, source: state.ppSource });
        setStatus("Postprocess running…");
        barInner.style.width = "0%"; startClock();
        try {
          if (!ctx.availability || !Object.keys(ctx.availability).length) {
            const av = await getNodeAvailability();
            ctx.availability = av.available || {}; ctx.availabilityInfo = av;
          }
          // Generate always runs the whole clip — the range fields only ever apply to
          // Preview's own short-look run, never to a real/final one.
          const ppMethod = (state.upscaleMode && state.upscaleMode !== "none") ? state.upscaleMode : "flashvsr";
          let ltxState = null, h3State = null, h3Opts = null, usedPrompt = "";
          let h3Cap = 0, tiledTiles = 0, barBase = 0;   // barBase: share of the bar the prompt stages already used
          let tiledLo = 0;   // where the TJ Tiled tile step starts on the bar (after the first step)
          let h3Total = 0, h3Fps = FPS;   // the source's frame count and rate, for Split mode
          if (state.ppUpscaleOn && ppMethod === "h3lat") {
            const info = _ppSrcInfo || {};
            const sm0 = state.ppSourceMeta || {};
            const fps0 = info.fps || sm0.fps || FPS;
            let total = info.frames || sm0.frames || Math.round((info.duration || sm0.duration || 0) * fps0);
            if (!total) throw new Error("Could not read the clip's length — pick the source again.");
            const range = Math.round(Math.max(0, (state.ppPreviewEnd || 0) - (state.ppPreviewStart || 0)) * fps0);
            if (!full && range > 0) total = Math.min(total, range);
            h3Total = total; h3Fps = fps0;
            // H3 clip lengths are 17n + 5 frames; extra tail frames are dropped
            const frames = Math.floor((total - 5) / 17) * 17 + 5;
            if (frames < 5) throw new Error("The clip is too short for Latent Upscale (Use H3).");
            h3Cap = frames;
            const w0 = info.width || sm0.w, h0 = info.height || sm0.h;
            setStatus("Postprocess: reading the clip's record…");
            const plan = await ppH3Plan(frames / FPS);
            const kind = plan.kind;
            if (state.ppH3Upscaler === "tiled" && (w0 % 32 || h0 % 32)) throw new Error(`Latent Upscale (Use H3) needs a clip whose width and height are multiples of 32 (this one is ${w0}×${h0}).`);
            const finalSize = sizeForMp(w0, h0, hiresMp(ppH3State(state, kind)).final);
            usedPrompt = plan.promptText;
            barBase = 25; barInner.style.width = "25%";
            h3State = ppH3State(state, kind);
            if (state.ppH3Upscaler === "tiled") { tiledTiles = tiledTileCount(w0, h0, hiresMp(h3State).final); tiledLo = 55; }
            h3Opts = { promptText: usedPrompt, frames, srcSize: { width: w0, height: h0 }, finalSize, hasAudio: info.has_audio !== false, seed: randomSeed(),
              upscalerModel: PP_H3_UP_MODELS[state.ppH3UpModel],
              refImages: plan.refImages || null, refImagesMp: plan.refImagesMp || [], refImageSize: plan.refImageSize || "match", noKeyframes: !!plan.noKeyframes };
          }
          if (state.ppUpscaleOn && ppMethod === "ltx") {
            if (!ltxUpscaleReady(state)) throw new Error("Set the LTX 2.5 models in ⚙ Settings first — missing: " + ltxUpscaleMissing(state).join(", "));
            setStatus("Postprocess: writing the LTX prompt…"); barInner.style.width = "10%";
            usedPrompt = await ppLtxPrompt();
            barBase = 25; barInner.style.width = "25%";
            ltxState = { ...state, ltxPrompt: usedPrompt };
          }
          const startS = full ? 0 : Math.max(0, state.ppPreviewStart || 0);
          const endS = full ? 0 : Math.max(0, state.ppPreviewEnd || 0);
          const srcMeta = state.ppSourceMeta || (_ppSrcInfo ? { fps: _ppSrcInfo.fps, w: _ppSrcInfo.width, h: _ppSrcInfo.height } : {});
          const srcFps = srcMeta.fps || FPS;
          const skipFirstFrames = Math.round(startS * srcFps);
          const frameLoadCap = endS > startS ? Math.round((endS - startS) * srcFps) : 0;
          // Latent Upscale (Use H3) also trims the clip to a valid H3 length; that is not a preview range
          const loadCap = h3Cap ? (frameLoadCap ? Math.min(frameLoadCap, h3Cap) : h3Cap) : frameLoadCap;

          let taoOpts = null;
          if (state.ppUpscaleOn && ppMethod === "taomate") {
            const fm = state.ppSourceFullMeta || {}, si = _ppSrcInfo || {};
            const total = si.frames || srcMeta.frames || Math.round((si.duration || srcMeta.duration || 0) * srcFps);
            const frames = Math.round((loadCap || Math.max(0, total - skipFirstFrames)) * FPS / srcFps);
            let refs = fm.generationMode === "reference" && !fm.assetRef && Array.isArray(fm.refImages) ? fm.refImages.filter(Boolean).slice(0, 3) : [];
            const there = await Promise.all(refs.map(f => fetch(`/view?filename=${encodeURIComponent(f)}&type=input`, { method: "HEAD" }).then(r => r.ok).catch(() => false)));
            refs = refs.filter((_, k) => there[k]);
            taoOpts = { ...taomateParamsFromState(state, refs), srcW: srcMeta.w || si.width, srcH: srcMeta.h || si.height, frames, hasAudio: si.has_audio !== false };
          }

          // A preview writes into ComfyUI's own temp/ dir (save_output:false below), under
          // one fixed subfolder shared by every tool's preview runs — so Settings → Output
          // can report its total size and clear it in one shot without touching anything
          // in the real output/ gallery.
          const ppArgs = {
            inputFile: state.ppSource,
            folder: full ? (state.saveSubfolder || SUBFOLDER) : TEMP_PREVIEW_SUBFOLDER,
            stem: state.ppSource.replace(/\.[^.]+$/, ""),
            skipFirstFrames, frameLoadCap: loadCap,
            saveSuffix: frameLoadCap ? "_post_preview" : "_post",
            preview: !full,
            deblur: { enabled: state.ppDeblurOn, strength: state.ppDeblurStrength || "MEDIUM" },
            denoise: { enabled: state.ppDenoiseOn, strength: state.ppDenoiseStrength || "MEDIUM" },
            upscale: {
              enabled: state.ppUpscaleOn,
              method: (state.upscaleMode && state.upscaleMode !== "none") ? state.upscaleMode : "flashvsr",
              ltxState, h3State, h3: h3Opts,
              twoPass: !!state.ppUpscale2On,
              pass2: {
                rtxSizeMode: state.pp2RtxSizeMode || "scale", rtxScale: state.pp2RtxScale, rtxShort: state.pp2RtxShort,
                rtxLong: state.pp2RtxLong, rtxW: state.pp2RtxW, rtxH: state.pp2RtxH,
                rtxCropAnchor: state.pp2RtxCropAnchor, rtxQuality: state.pp2RtxQuality,
              },
              modelName: state.upscaleModel,
              rtxScale: state.rtxScale, rtxQuality: state.rtxQuality, rtxSizeMode: state.rtxSizeMode || "scale",
              rtxShort: state.rtxShort, rtxLong: state.rtxLong, rtxW: state.rtxW, rtxH: state.rtxH,
              rtxCropAnchor: state.rtxCropAnchor, srcW: srcMeta.w, srcH: srcMeta.h,
              flashvsr: {
                model: state.flashvsrModel, mode: state.flashvsrMode, scale: state.flashvsrScale,
                colorFix: state.flashvsrColorFix, tileSize: state.flashvsrTileSize,
                tileOverlap: state.flashvsrTileOverlap, seed: randomSeed(),
              },
              recavsr: {
                transformer: state.recavsrTransformer, vae: state.recavsrVae, scale: state.recavsrScale, colorFix: state.recavsrColorFix,
                seed: state.recavsrSeed, decoder: state.recavsrDecoder, kernels: state.recavsrKernels,
                kvOffload: state.recavsrKvOffload, encoder: state.recavsrEncoder,
              },
              relayvsr: { unet: state.relayvsrUnet, vae: state.relayvsrVae, seed: state.relayvsrSeed ?? 42 },
              taomate: taoOpts,
            },
            skinRetouch: {
              enabled: state.ppSkinRetouchOn, evenness: state.ppSkinEvenness, smoothing: state.ppSkinSmoothing,
              redness: state.ppSkinRedness, shine: state.ppSkinShine, blemishMode: state.ppSkinBlemishMode,
              preserveMarks: state.ppSkinPreserveMarks, microtextureStrength: state.ppSkinMicrotexture,
            },
            motionSmooth: {
              enabled: state.ppMotionOn, fixTiming: state.ppMotionFixTiming, motionBlur: state.ppMotionBlur,
              blurStrength: state.ppMotionBlurStrength,
            },
            grain: {
              enabled: state.ppGrainOn, amount: state.ppGrainAmount, size: state.ppGrainSize,
              color: state.ppGrainColor, lumBias: state.ppGrainLumBias, noiseMode: state.ppGrainNoiseMode,
              animated: state.ppGrainAnimated,
            },
            interpolate: {
              enabled: state.ppInterpolateOn, targetFps: state.ppInterpolateTargetFps,
              scale: state.ppInterpolateScale, batchSize: 8, useFp16: true,
            },
            resize: {
              enabled: state.ppResizeOn, mode: state.resizeMode, upscaleMethod: state.resizeUpscaleMethod,
              targetPx: state.resizeTargetPx, ratioW: state.resizeRatioW, ratioH: state.resizeRatioH,
              megapixels: state.resizeMegapixels, targetWidth: state.resizeTargetWidth,
              targetHeight: state.resizeTargetHeight, cropMode: state.resizeCropMode,
            },
          };
          let built = buildPostprocessGraph(ppArgs, ctx.availability || {});

          setStatus(`Postprocess: ${built.usedSteps.join(" + ")}…`);
          const info = {
            nodeId: self.id, saveNode: built.saveNode, usedSteps: built.usedSteps,
            upscaleUsedInfo: built.upscaleUsedInfo || null, usedPrompt, full, startS, endS,
            source: state.ppSource, sourceMeta: state.ppSourceMeta, sourceFullMeta: state.ppSourceFullMeta,
            tiledTiles, tiledLo, barBase, h3: !!h3Opts,
          };
          const h3Split = !!(state.ppUpscaleOn && ppMethod === "h3lat" && full && state.ppH3Split);
          let segPlan = (state.ppUpscaleOn && ppMethod === "ltx" && full) ? await ltxSegmentPasses(state, state.ppSource, state.ppSourceMeta)
            : h3Split ? h3SegmentPasses(state, h3Total, h3Fps) : null;
          let segKind = h3Split ? "h3" : "ltx", segOverlap = h3Split && segPlan ? segPlan.overlap / h3Fps : 0;
          // Plain filter chain on a clip too big to hold in RAM: run it in pieces (not for RunningHub, which has its own machine,
          // nor for the LTX / H3 latent upscalers, which already split themselves)
          const latentUp = state.ppUpscaleOn && ["ltx", "h3lat", "taomate"].includes(ppMethod);
          if (!segPlan && !latentUp && !(await rhConfig()).enabled) {
            // the source's frame count / size: the card's record, else read the file now (a clip set without the card has neither)
            let si = _ppSrcInfo;
            if (!si || !si.frames) { try { const d = await getMediaInfo(state.ppSource); if (d && d.ok) si = d; } catch {} }
            const fps1 = srcMeta.fps || si?.fps || FPS;
            const total1 = si?.frames || srcMeta.frames || Math.round((si?.duration || srcMeta.duration || 0) * fps1);
            const w1 = srcMeta.w || si?.width || 0, h1 = srcMeta.h || si?.height || 0;
            if (total1 && w1 && h1) {
              // float32 RGB per frame in + out (an upscale makes the out side bigger) against an 8 GiB piece budget
              const upS = state.ppUpscaleOn ? Math.max(1, Number(state.rtxScale) || Number(state.flashvsrScale) || 2) : 1;
              const perFrame = w1 * h1 * 12 * (1 + upS * upS);
              const cf = Math.max(8, Math.min(240, Math.floor(8 * 1024 ** 3 / perFrame)));
              const avail1 = total1 - skipFirstFrames;
              const want = frameLoadCap ? Math.min(frameLoadCap, avail1) : avail1;
              if (want > cf * 1.2) {
                if (!full) {
                  // a preview is not saved or joined, so it can only show one piece: the opening one
                  ppArgs.frameLoadCap = cf;
                  built = buildPostprocessGraph(ppArgs, ctx.availability || {});
                  info.saveNode = built.saveNode;
                  showPopup(`This clip is large (${w1}x${h1}, ${want} frames): Preview shows only the first ${cf} frames. Generate runs the whole clip in pieces.`, false);
                } else {
                  const n = Math.ceil(want / cf), size = Math.ceil(want / n), passes = [];
                  for (let k = 0; k < n; k++) passes.push({ window: { skip: k * size, cap: Math.min(size, want - k * size) }, suffix: `_c${String(k).padStart(3, "0")}` });
                  segPlan = { passes, overlap: 0 }; segKind = "chunk"; segOverlap = 0;
                  showPopup(`This clip is large (${w1}x${h1}, ${want} frames), so it is processed in ${n} pieces and joined at the end (piece 1/${n}, 2/${n}, …).`, false);
                }
              }
            }
          }
          if (segPlan && segPlan.passes.length > 1) {
            state._ppRelay = { v: 2, seg: true, kind: segKind, overlapSec: segOverlap, args: ppArgs, passes: segPlan.passes, parts: [], curPromptId: null, info: { ...info }, startedAt: Date.now() };
            persist();
            await ppRunSegments(state._ppRelay);
            return;
          }
          // RunningHub runs the filter chain (VSR, deblur, RIFE, resize); the LTX / H3 latent upscalers stay local
          if ((await rhConfig()).enabled && !(state.ppUpscaleOn && (ppMethod === "ltx" || ppMethod === "h3lat")) && await onRh(built.graph)) {
            rhReset();
            await ppFinish(await rhRun(built.graph, { onStatus: (t) => setStatus(`Postprocess · ${t}`) }), info);
            return;
          }
          prog = ppProgress(info);
          prog.start();
          const res = await queuePrompt(built.graph, {
            onProgress: prog.onProgress,
            // what a reload needs to reattach to this run and finish it (state is saved with the node)
            onQueued: (pid) => { state._ppRelay = { ...info, promptId: pid, startedAt: Date.now() }; persist(); },
          });
          await ppFinish(res, info);
        } catch (e) {
          setStatus(`Error: ${e?.message || e}`);
          showPopup(e?.message || String(e), true);
        } finally {
          prog?.stop();
          if (state._ppRelay) { state._ppRelay = null; persist(); }
          await ppBusyOff();
        }
      }

      // A Postprocess run that was in flight when the page reloaded: ComfyUI kept working, so reattach to that
      // exact prompt, show its progress again and — the part that must not be lost — write its metadata.
      async function resumePostprocess() {
        const R = state._ppRelay;
        if (!R || (!R.promptId && !R.seg) || ppRunning) return;
        if (R.nodeId != null && String(R.nodeId) !== String(self.id)) return;   // another node's run
        // Two copies of the node (the workflow's own and a re-created one) would both pick the run up and finish it twice.
        const runKey = String(R.startedAt || R.promptId);
        if (window.__tjPpResumed === runKey) return;
        window.__tjPpResumed = runKey;
        if (R.seg) {
          ppBusyOn(R.info);
          setStatus("Postprocess: continuing the split upscale after the reload…");
          startClock(); if (R.startedAt) runStart = R.startedAt;
          R.resumed = true;
          try { await ppRunSegments(R); }
          catch (e) { setStatus(`Error: ${e?.message || e}`); showPopup(e?.message || String(e), true); }
          finally { state._ppRelay = null; persist(); await ppBusyOff(); }
          return;
        }
        const entry = await historyEntry(R.promptId);
        let queued = false;
        try {
          const d = await (await api.fetchApi("/queue")).json();
          queued = [...(d.queue_running || []), ...(d.queue_pending || [])].some(item => item[1] === R.promptId);
        } catch {}
        if (!entry && !queued) {
          state._ppRelay = null; persist();
          setStatus("Postprocess: the run did not survive the reload (ComfyUI has no record of it).");
          return;
        }
        ppBusyOn(R);
        setStatus("Postprocess: reattaching to the run that was in flight…");
        startClock(); if (R.startedAt) runStart = R.startedAt;
        const prog = ppProgress({ ...R, resumed: true });
        prog.start();
        try {
          const res = entry?.status?.completed
            ? { byNode: await fixAudioSuffixes(entry.outputs || {}) }
            : await waitForHistory(R.promptId, { onProgress: prog.onProgress });
          await ppFinish(res, R);
        } catch (e) {
          setStatus(`Error: ${e?.message || e}`);
          showPopup(e?.message || String(e), true);
        } finally {
          prog.stop();
          state._ppRelay = null; persist();
          await ppBusyOff();
        }
      }

      // Image Generator's "🔍 Prompt Edit" (T2I / R2I) — its own MiniMax H3 Image editor
      // (minimax/ui_image_prompt_edit_minimax.js): the shared image popup's items (analysis image / URL →
      // Write, Vision Task, LLM settings, Aesthetic, Extra Instructions, LLM seed, Enhance, Refine, APPLY,
      // KO / EN, log) plus a T2I / R2I switch with the fixed H3 Image Model Format and the R2I references
      // (files or Asset Library, @tokens). Character Sheet keeps its own system-prompt flow and never opens it.
      // `imgInlineTA` tracks whichever <textarea> renderImageGenPrompt() most recently built.
      let imgInlineTA = null;
      let imgInlineBil = null;   // the KO / EN handle of that box
      // Camera Control: T2I / R2I only (Character Sheet and the video modes never see it)
      cameraCtl = createCameraControl(state, {
        persist,
        visible: () => state.generationMode === "imagegen" && state.imageGenMode !== "charsheet",
        getKey: () => state.imageGenMode === "ref2i" ? "h3img_ref2i" : "h3img_t2i",
        getPrompt: () => state.imgPrompt || "",
        getReference: () => state.imageGenMode === "ref2i" && imageRefCount(state) !== 0,
        getImageURL: () => {
          if (state.imgRefSource === "library") {
            const id = imageLibraryRef(state)?.ids?.[0];
            return id != null ? reflib.fileUrl({ id }) : "";
          }
          const file = (state.imgRefImages || []).find(Boolean);
          return file ? api.apiURL(`/view?filename=${encodeURIComponent(file)}&type=input`) : "";
        },
      });
      const imgLlmApi = createImagePromptEdit({
        state, persist, showPopup,
        camera: () => cameraCtl,
        openSettings: () => ctx.openImageLlmSettings?.() ?? settingsOv?.show(),
        getMainBil: () => imgInlineBil,
        onModeChange: () => { renderLeft(); renderPrompts(); restoreModeResult(); },
        onRefsChange: () => renderLeft(),
        protect: () => h3ProtectWords(state),
      });
      const imgPromptExpandEl = imgLlmApi.el;
      const imgPromptExpandOv = { show: () => imgLlmApi.show(), hide: () => imgLlmApi.hide() };

      // ── Image Generator mode left panel ──────────────────────────────────────
      // T2I / Reference to Image (Character Sheet ships separately) — not a new model,
      // the same H3 fl2va/ref2va pipeline run at a short fixed length and read back as a
      // still (see buildImageGenGraph's own comment). Keeps Seed/Mode + Generate/Stop
      // (unlike Postprocess) and adds a "👁 Preview" button next to Generate for a cheap
      // look at the preview resolution before spending the final-resolution run.
      // The full sampler / scheduler lists of ComfyUI's own KSampler (read once from /object_info; the short built-in lists are the fallback)
      let _ksLists = null;
      function ksList(kind, fallback, current) {
        if (!_ksLists) {
          _ksLists = { samplers: null, schedulers: null };
          api.fetchApi("/object_info/KSampler").then(r => r.json()).then(d => {
            const req = d?.KSampler?.input?.required || {};
            _ksLists.samplers = req.sampler_name?.[0] || null;
            _ksLists.schedulers = req.scheduler?.[0] || null;
            renderLeft();   // video and image samplers both read these lists
          }).catch(() => {});
        }
        const list = (_ksLists[kind] && _ksLists[kind].length) ? _ksLists[kind] : fallback;
        return current && !list.includes(current) ? [...list, current] : list;
      }
      function renderImageGenLeft() {
        const prevScroll = leftPanel.scrollTop;
        clear(leftPanel);
        const subMode = IMAGE_GEN_MODES.some(m => m.key === state.imageGenMode) ? state.imageGenMode : "t2i";
        if (state.imageGenMode !== subMode) { state.imageGenMode = subMode; persist(); }

        // ── sub-mode pills ───────────────────────────────────────────────────
        const pillRow = el("div", { style: { display: "flex", gap: "4px", flexWrap: "wrap" } });
        IMAGE_GEN_MODES.forEach(m => {
          const active = m.key === subMode;
          const b = el("button", { type: "button", text: m.label, title: m.hint, style: {
            cursor: "pointer", fontFamily: "inherit", fontSize: "10.5px", padding: "6px 8px", flex: "1",
            borderRadius: "6px", fontWeight: active ? "700" : "400",
            background: active ? BRAND : C.bg2, color: active ? "#fff" : C.text,
            border: `1px solid ${active ? BRAND : C.border}`,
          }});
          b.addEventListener("click", () => { state.imageGenMode = m.key; persist(); try { imgLlmApi?.syncFormat?.(); } catch {} renderLeft(); renderPrompts(); restoreModeResult(); });
          pillRow.appendChild(b);
        });
        leftPanel.appendChild(panel([pillRow]));
        if (cameraCtl) { leftPanel.appendChild(cameraCtl.panel); cameraCtl.refresh(); }

        const ready = subMode === "charsheet" ? imageGenSubModeReady("ref2i", state) : imageGenSubModeReady(subMode, state);
        if (!ready) {
          leftPanel.appendChild(panel([el("div", {
            html: `⚙ <b>${IMAGE_GEN_MODES.find(m => m.key === subMode).label}</b> needs its model set first — `
              + `open <b>⚙ Settings → Models</b> and set the ${subMode === "t2i" ? "First/Last" : "Reference"} UNET, text encoder and video VAE.`,
            style: { fontSize: "12px", lineHeight: "1.6" } })]));
        }

        // ── reference images (ref2i / charsheet only) — same multi-slot grid as the
        // video Reference to Video mode's own "Images (N/9)" (mountImagePanel in
        // ui_images_minimax.js), images only (no ref videos/audios for a still) ──────
        // R2I: Source = Files / Gallery (the slots below) or Asset Library (assets / a project; @tokens in the
        // prompt become <Picture N> at Generate). Character Sheet keeps the file slots only.
        if (subMode === "ref2i") {
          const useLib = state.imgRefSource === "library";
          const kids = [label("Reference Images"), sourceToggle(useLib ? "library" : "files", (src) => {
            state.imgRefSource = src;
            if (src === "library" && !state.imgAssetRef) state.imgAssetRef = emptyAssetRef();
            persist(); renderLeft(); imgLlmApi.refreshRefs?.();
          })];
          if (useLib) {
            kids.push(mountLibraryRefs({
              mode: "reference", collapsibleReport: true,   // the Load result box folds away (narrow left menu)
              note: "Images only, up to 9 pictures. Name them in the prompt with their @token (type @); they become <Picture N> at Generate. The file slots are not used.",
              getRef: () => state.imgAssetRef || (state.imgAssetRef = emptyAssetRef()),
              getPrompt: () => state.imgPrompt || "",
              onChange: (ref) => { state.imgAssetRef = normalizeAssetRef(ref) || emptyAssetRef(); persist(); imgLlmApi.refreshRefs?.(); },
            }).el);
            kids.push(row([col([label("Reference size"), select(
              [{ value: "match", label: "match — scale to output area (faster)" },
               { value: "max",   label: "max — 2048px short edge (best identity, slower)" }],
              state.imgRefImageSize || "max", v => { state.imgRefImageSize = v; persist(); })])]));
          }
          leftPanel.appendChild(panel(kids));
        }
        if ((subMode === "ref2i" && state.imgRefSource !== "library") || subMode === "charsheet") {
          const refs = (state.imgRefImages || []).slice(0, 9);
          const grid = el("div", { style: { display: "flex", flexWrap: "wrap", gap: "5px", justifyContent: "center" } });
          for (let i = 0; i < Math.min(9, refs.length + 1); i++) {
            const slot = imageSlot(refs[i] ? `<Picture ${i + 1}>` : "+ add\nreference", refs[i] || null,
              name => {
                const list = (state.imgRefImages || []).slice();
                const mpList = (state.imgRefImagesMp || []).slice();
                if (name) { list[i] = name; } else { list.splice(i, 1); mpList.splice(i, 1); }
                state.imgRefImages = list.filter(Boolean).slice(0, 9);
                state.imgRefImagesMp = mpList.slice(0, 9);
                persist(); renderLeft();
              }, { box: 92 });
            const cell = el("div", { style: { display: "flex", flexDirection: "column", gap: "2px", alignItems: "center" } }, [slot.el]);
            if (refs[i]) {
              const mpIn = numberField(state.imgRefImagesMp?.[i] ?? 1.0, v => {
                const mpList = (state.imgRefImagesMp || []).slice();
                mpList[i] = Math.max(0, v);
                state.imgRefImagesMp = mpList;
                persist();
              }, 0.1);
              mpIn.style.width = "60px"; mpIn.title = "Megapixels sent to the model (0 = send as uploaded)";
              cell.appendChild(mpIn);
              cell.draggable = true;
              cell.addEventListener("dragstart", (e) => {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(i));
                cell.style.opacity = "0.4";
              });
              cell.addEventListener("dragend", () => { cell.style.opacity = "1"; });
              cell.addEventListener("dragover", (e) => {
                e.preventDefault(); e.dataTransfer.dropEffect = "move";
                slot.el.style.outline = `2px solid ${BRAND}`;
              });
              cell.addEventListener("dragleave", () => { slot.el.style.outline = "none"; });
              cell.addEventListener("drop", (e) => {
                e.preventDefault();
                slot.el.style.outline = "none";
                const from = Number(e.dataTransfer.getData("text/plain"));
                if (Number.isNaN(from) || from === i) return;
                const list = (state.imgRefImages || []).slice();
                const mpList = (state.imgRefImagesMp || []).slice();
                const [movedImg] = list.splice(from, 1);
                list.splice(i, 0, movedImg);
                const [movedMp] = mpList.splice(from, 1);
                mpList.splice(i, 0, movedMp);
                state.imgRefImages = list.slice(0, 9);
                state.imgRefImagesMp = mpList.slice(0, 9);
                persist(); renderLeft();
              });
            }
            grid.appendChild(cell);
          }
          leftPanel.appendChild(panel([label(`Reference Images (${refs.length}/9)`), grid,
            el("div", { text: "MP = megapixels sent to the model for that image (0 = send as uploaded, no resize). Drag to reorder — the number is the <Picture N> token position.",
              style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
            row([col([label("Reference size"), select(
              [{ value: "match", label: "match — scale to output area (faster)" },
               { value: "max",   label: "max — 2048px short edge (best identity, slower)" }],
              state.imgRefImageSize || "max", v => { state.imgRefImageSize = v; persist(); })])]),
          ]));
          // Also: pull a previously-generated H3 image straight in as a new reference —
          // opens the dedicated image gallery's own picker (a second entry point beside
          // each slot's own generic gallery/upload buttons, which already cover the
          // rest of the app's galleries).
          const imgGalBtn = button("🎨 Add from H3 Images", () => imageGalleryOv?.showPicker((inputFilename) => {
            const list = (state.imgRefImages || []).slice();
            if (list.length >= 9) { showPopup("9 reference images max.", true); return; }
            list.push(inputFilename);
            state.imgRefImages = list;
            persist(); renderLeft();
          }));
          imgGalBtn.style.width = "100%";
          leftPanel.appendChild(panel([imgGalBtn]));
        }

        // ── resolution — one aspect ratio, separate preview/final megapixels ─
        const imgResInfo = el("div", { style: { fontSize: "11px", color: C.muted, lineHeight: "1.5" } });
        // T2I/R2I keep their own MP, counted as 1024x1024 like ComfyUI's ResolutionSelector (16 → 4096x4096)
        const mpKey = subMode === "charsheet" ? "imgFinalMp" : "imgOfficialMp";
        const mpVal = () => state[mpKey] ?? (subMode === "charsheet" ? 1.0 : 16);
        const updateImgRes = () => {
          const r = resolveResolution(state.imgAspect || "2:3 Portrait", mpVal() * (subMode === "charsheet" ? 1 : 1.048576));
          imgResInfo.textContent = `→ ${r.width} × ${r.height} px (${(r.width * r.height / 1e6).toFixed(2)} MP, multiples of 32)`;
        };
        updateImgRes();
        leftPanel.appendChild(panel([
          label("Resolution"),
          row([col([label("Aspect"), select(ASPECTS.map(a => ({ value: a.label, label: a.label })),
            state.imgAspect || "2:3 Portrait", v => { state.imgAspect = v; persist(); updateImgRes(); })])]),
          row([
            col([label("MP"), numberField(mpVal(),
              v => { state[mpKey] = Math.max(0.1, v); persist(); updateImgRes(); }, 0.1)]),
          ]),
          imgResInfo,
        ]));

        // ── LoRA — same dynamic Add-LoRA accordion as the video modes ───────────
        const imgLoraOn = (state.imgLoras || []).filter(l => l && l.enabled !== false && l.name && l.name !== "none").length;
        leftPanel.appendChild(accordion("imgLora", "LoRA", imgLoraOn ? `${imgLoraOn} active` : "None",
          () => [mountImgLoraPanel()]));

        // ── Latent — T2I/Ref2I only. Basic = the 8-frame clip latent read back as a
        // still (preview pass, then latent upscale + 2nd pass). Fizgig = the true
        // one-frame latent + its own decode (ComfyUI-Fizgig-H3-Still), one pass at the
        // resolution being rendered.
        if (false) {   // legacy video-pipeline Latent choice — T2I / Ref2I now use the official MiniMax H3 Image nodes
          const fizgigOn = state.imgLatentMode === "fizgig";
          leftPanel.appendChild(accordion("imgLatent", "Latent", fizgigOn ? "Fizgig" : "Basic",
            () => [
              row([col([label("Latent"), select(
                [{ value: "basic", label: "Use Basic Latent" }, { value: "fizgig", label: "Use Fizgig Latent" }],
                fizgigOn ? "fizgig" : "basic",
                v => { state.imgLatentMode = v === "fizgig" ? "fizgig" : "basic"; persist(); renderLeft(); })])]),
              el("div", {
                text: fizgigOn
                  ? "Fizgig: a true single-frame latent and a decode that avoids the banding of the stock VAE Decode. One pass at the resolution being rendered — Preview renders at the Preview MP size, Generate at Final MP (no latent upscale or 2nd pass, so 2nd Pass Steps is ignored). Sharpest from about 3 MP up. Needs the ComfyUI-Fizgig-H3-Still pack."
                  : "Basic: the 8-frame clip latent read back as a still — a cheap preview pass, then a latent upscale and a 2nd pass at the final resolution.",
                style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
            ]));
        }

        // ── Turbo — T2I/Ref2I only (Character Sheet's render shares the main pipeline's
        // own turbo stack via effectiveTurbo, unrelated to this). Off by default: with no
        // turbo LoRA this pipeline runs as a plain, non-accelerated render at the chosen
        // step count. Two separate LoRA slots (t2i/ref2i) since a turbo LoRA is trained
        // against one base model, same reasoning as the main pipeline's own turboLora /
        // turboLoraReference split.
        if (subMode === "t2i" || subMode === "ref2i") {
          leftPanel.appendChild(panel([
            label("Sampling"),
            row([
              col([label("Sampler"), select(ksList("samplers", SAMPLERS, state.imgSampler).map(x => ({ value: x, label: x })),
                state.imgSampler || "euler", v => { state.imgSampler = v; persist(); })]),
              col([label("Scheduler"), select(ksList("schedulers", SCHEDULERS, state.imgScheduler).map(x => ({ value: x, label: x })),
                state.imgScheduler || "simple", v => { state.imgScheduler = v; persist(); })]),
            ]),
            row([
              col([label("Steps"), numberField(state.imgOfficialSteps ?? 6, v => { state.imgOfficialSteps = Math.max(1, Math.round(v)); persist(); }, 1)]),
              col([label("CFG"), numberField(state.imgCfg ?? 1, v => { state.imgCfg = Math.max(0, v); persist(); }, 0.1)]),
            ]),
            subMode === "t2i" ? checkboxRow("H3 prompt weight", state.imgPromptWeight !== false, v => { state.imgPromptWeight = v; persist(); },
              { title: "Text to Image works better with a reference: when on, a 1024x1024 pure-black image (#000000, an Empty Image node) is added as reference image 0. Leave it on for better results; turn it off to send the prompt alone." }) : null,
            subMode === "ref2i" ? checkboxRow("Warn if no reference image", state.imgWarnNoRef !== false, v => { state.imgWarnNoRef = v; persist(); },
              { title: "Reference to Image needs at least one picture. When on, Generate shows a notice popup instead of running if no reference image is loaded; turn it off to run without one." }) : null,
            checkboxRow("Use Shift", !!state.imgShiftOn, v => { state.imgShiftOn = v; persist(); renderLeft(); }),
            state.imgShiftOn ? row([col([label("Shift"), numberField(state.imgShift ?? 3, v => { state.imgShift = Math.max(0.01, v); persist(); }, 0.1)])]) : null,
            el("div", { text: "Official MiniMax H3 Image nodes — one sampling pass at the chosen resolution. Template defaults: euler · simple · cfg 1 · 6 steps. "
              + "Shift is off by default (the model's own shift is used); turn it on to patch the model with the H3 Sigma Shift node.",
              style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
          ].filter(Boolean)));
        }
        if (false) {   // legacy Turbo LoRA slots — not used by the official image nodes
          const turboKey = subMode === "ref2i" ? "imgTurboLoraRef2i" : "imgTurboLoraT2i";
          const turboOn = !!state.imgTurboOn;
          leftPanel.appendChild(accordion("imgTurbo", "Turbo",
            turboOn ? `${state[turboKey] && state[turboKey] !== "none" ? state[turboKey] : "no LoRA set"}` : "Off",
            () => {
              const loraOpts = ["none", ...((ctx.availableModels?.loras) || []).filter(x => x !== "none")];
              const kids = [
                checkboxRow("Use Turbo LoRA", turboOn, v => {
                  state.imgTurboOn = v; rememberLora({ img_turbo_on: v }); renderLeft();
                }),
              ];
              if (turboOn) {
                kids.push(row([col([label(`Turbo LoRA (${subMode === "ref2i" ? "Reference" : "Text/First-Last"})`),
                  loraSelect(loraOpts, state[turboKey] || "none", v => {
                    state[turboKey] = v;
                    rememberLora(subMode === "ref2i" ? { img_turbo_lora_ref2i: v } : { img_turbo_lora_t2i: v });
                  }).el])]));
                kids.push(row([col([label("strength"), numberField(state.imgTurboLoraStrength ?? 1.0,
                  v => { state.imgTurboLoraStrength = v; rememberLora({ img_turbo_lora_strength: v }); }, 0.05)])]));
              }
              kids.push(row([
                col([label("Steps"), numberField(state.imgSteps ?? 20,
                  v => { state.imgSteps = Math.max(1, Math.round(v)); persist(); }, 1)]),
                col([label("2nd Pass Steps"), select(
                  [3, 4, 5].map(n => ({ value: String(n), label: `${n} step` })),
                  String(state.imgSecondPassSteps ?? 3),
                  v => { state.imgSecondPassSteps = Number(v); persist(); })]),
              ]));
              kids.push(el("div", {
                text: "Steps sets the first (preview) pass only — 20+ for a plain render (no turbo LoRA); a turbo LoRA is trained for far fewer, typically 3/4/8 depending on the LoRA. 2nd Pass Steps picks which fixed sigma schedule the final-resolution pass uses — independent of Steps and Turbo.",
                style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }));
              return kids;
            }));
        }

        if (subMode === "charsheet") {
          // Subject name — folds into the saved filename, matching the reference
          // workflow's own "Subject Name" + Finalize concat.
          leftPanel.appendChild(panel([
            label("Subject Name"),
            (() => {
              const inp = el("input", { type: "text", value: state.charSheetSubjectName || "Character", style: {
                width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
                border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px 8px", fontSize: "12px", fontFamily: "inherit",
              }});
              inp.addEventListener("input", () => { state.charSheetSubjectName = inp.value.trim() || "Character"; persist(); });
              return inp;
            })(),
          ]));

          // Post-finish on the raw 124-frame render — same tools as everywhere else in
          // this app (Deblur + native RTX VSR), plus the reference workflow's own
          // two-pass "Use Latent Upscale" option and per-frame saving. Install-level
          // defaults via rememberLora, same as the Turbo panel above — these settings
          // tend to be a per-user habit ("I always deblur + latent-upscale my sheets"),
          // not something that should reset to Off on every fresh node.
          const rtxOn = !!state.charSheetRtxVsr;
          leftPanel.appendChild(panel([
            label("Post finish"),
            row([col([label("Deblur"), select(
              ["none", "LOW", "MEDIUM", "HIGH", "ULTRA"].map(v => ({ value: v, label: v === "none" ? "Off" : v })),
              state.charSheetDeblur || "none", v => { state.charSheetDeblur = v; rememberLora({ charsheet_deblur: v }); })])]),
            checkboxRow("RTX VSR (2× scale, ULTRA quality)", rtxOn,
              v => { state.charSheetRtxVsr = v; rememberLora({ charsheet_rtx_vsr: v }); renderLeft(); }),
            !rtxOn ? null : checkboxRow("↳ For Supersampling (resize back down to render size)", !!state.charSheetRtxSupersample,
              v => { state.charSheetRtxSupersample = v; rememberLora({ charsheet_rtx_supersample: v }); }),
            checkboxRow("Use Latent Upscale (cheap first pass, then upscale)", !!state.charSheetUseLatentUpscale,
              v => { state.charSheetUseLatentUpscale = v; rememberLora({ charsheet_use_latent_upscale: v }); renderLeft(); }),
            !state.charSheetUseLatentUpscale ? null : row([
              col([label("First Pass MP"), numberField(
                state.charSheetFirstPassRatio ?? 0.36,
                v => { state.charSheetFirstPassRatio = Math.max(0.05, v); rememberLora({ charsheet_first_pass_ratio: state.charSheetFirstPassRatio }); }, 0.02)]),
              col([label("2nd Pass Steps"), select(
                [3, 4, 5].map(n => ({ value: String(n), label: `${n} step` })),
                String(state.charSheetSecondPassSteps ?? 3),
                v => { state.charSheetSecondPassSteps = Number(v); rememberLora({ charsheet_second_pass_steps: Number(v) }); })]),
            ]),
            checkboxRow("Save Each Frame separately", !!state.charSheetSaveEachFrames,
              v => { state.charSheetSaveEachFrames = v; rememberLora({ charsheet_save_each_frames: v }); }),
            row([col([label("Sheet Max Size (px)"), numberField(
              state.charSheetMaxSize ?? 2048,
              v => { state.charSheetMaxSize = Math.max(256, Math.round(v)); rememberLora({ charsheet_max_size: state.charSheetMaxSize }); }, 64)])]),
          ]));

          // 8 frame indices, directly editable — same fields the reference workflow
          // exposed as "indexes"/"indexes_1".."indexes_7" — an alternative to scrubbing
          // through 🖼 View & Edit Sheet below for a quick numeric tweak.
          if (!Array.isArray(state.charSheetFrameIndices) || state.charSheetFrameIndices.length !== 8) {
            state.charSheetFrameIndices = CHARSHEET_DEFAULT_FRAME_INDICES.slice();
          }
          leftPanel.appendChild(accordion("charsheetFrames", "Frame Indices (8 shots)",
            state.charSheetFrameIndices.join(","), () => {
              const rows = [];
              for (let i = 0; i < 8; i += 2) {
                rows.push(row([
                  col([label(`Shot ${i + 1}`), numberField(state.charSheetFrameIndices[i],
                    v => { state.charSheetFrameIndices[i] = Math.max(0, Math.min(CHARSHEET_FRAMES - 1, Math.round(v))); persist(); }, 1)]),
                  col([label(`Shot ${i + 2}`), numberField(state.charSheetFrameIndices[i + 1],
                    v => { state.charSheetFrameIndices[i + 1] = Math.max(0, Math.min(CHARSHEET_FRAMES - 1, Math.round(v))); persist(); }, 1)]),
                ]));
              }
              rows.push(state.charSheetVideoFile
                ? button("↻ Rebuild sheet with these indices", async () => {
                    try { await rebuildCharacterSheetGrid(); showPopup("Sheet rebuilt.", false); }
                    catch (e) { showPopup(e?.message || String(e), true); }
                  })
                : el("div", { text: "Render the sheet once first — these apply on rebuild.", style: { fontSize: "10px", color: C.muted } }));
              return rows;
            }));

          if (state.charSheetVideoFile) {
            const editBtn2 = button("🖼 View & Edit Sheet", () => openCharSheetEditor());
            editBtn2.style.width = "100%";
            leftPanel.appendChild(panel([editBtn2]));
          }
        }

        useBottomWrap(seedGenWrap);
        imgPreviewBtn.style.display = "none";   // the official image nodes are one pass: no separate preview
        leftPanel.scrollTop = prevScroll;
      }

      async function runImageGen({ final = true } = {}) {
        if (running) return;
        const subMode = state.imageGenMode === "ref2i" ? "ref2i" : "t2i";
        if (subMode === "ref2i" && state.imgWarnNoRef !== false && !imageRefCount(state)) {
          showPopup(state.imgRefSource === "library"
            ? "Reference to Image is set to the Asset Library but no asset / project is picked — pick one in the Reference Images box (or turn off \"Warn if no reference image\" to run without one)."
            : "Reference to Image needs at least one reference image — add a picture in the Reference Images box first (or turn off \"Warn if no reference image\" to run without one).", true); return;
        }
        running = true;
        const busyBtn = final ? genBtn : imgPreviewBtn;
        genBtn.disabled = true; imgPreviewBtn.disabled = true;
        const genLabel = genBtn.textContent, previewLabel = imgPreviewBtn.textContent;
        busyBtn.textContent = "⏳ Running…";
        // Next Gen: a full (non-preview) run can have the next panel snapshots queued behind it.
        if (final) { stopRequested = false; nextGenBtn.style.display = ""; }
        setStatus("Image Generator running…");
        showBusyBanner(final ? "이미지를 생성하는 중입니다. 잠시 기다려주세요."
          : "미리보기 처리중입니다. 잠시 기다려주세요.");
        try {
          if (!ctx.availability || !Object.keys(ctx.availability).length) {
            const av = await getNodeAvailability();
            ctx.availability = av.available || {}; ctx.availabilityInfo = av;
          }
          imgLlmApi.recordUser?.();   // prompt history: what the user typed, before Auto Enhance / translation change it
          if (state.imgAutoEnhance && (state.imgPrompt || "").trim()) {
            busyBtn.textContent = "⏳ Enhancing…";
            await imgLlmApi.enhance();
            try { imgInlineBil?.refresh?.(); } catch {}
            persist();
            busyBtn.textContent = "⏳ Running…";
          }
          await ensureEnglishPrompts("image");
          const previewRes = resolveResolution(state.imgAspect || "2:3 Portrait", state.imgPreviewMp ?? 0.2);
          const finalRes = resolveResolution(state.imgAspect || "2:3 Portrait", (state.imgOfficialMp ?? 16) * 1.048576);
          const seed = state.seedMode === "fixed" ? (state.seed ?? 0) : randomSeed();
          if (state.seedMode !== "fixed") { state.seed = seed; persist(); seedInput.value = String(seed); }
          const turboKey = subMode === "ref2i" ? "imgTurboLoraRef2i" : "imgTurboLoraT2i";
          // R2I with Asset Library references: @tokens → <Picture N>, asset files copied into input/
          const libRun = subMode === "ref2i" ? await resolveLibraryRefs(state, state.imgPrompt || "") : null;
          const cam = await cameraCtl.applyText(libRun ? libRun.prompt : (state.imgPrompt || ""));
          previewLocked = false;
          const built = buildOfficialImageGraph(state, ctx.availability || {}, {
            nodeId: self.id,
            subMode, final,
            refImages: subMode === "ref2i" ? (libRun ? libRun.refImages : state.imgRefImages) : null,
            refImageMps: libRun ? libRun.refImageMps : (state.imgRefImagesMp || []),
            refImageSize: state.imgRefImageSize || "max",
            prompt: cam ? cam.text : libRun ? libRun.prompt : (state.imgPrompt || ""), seed, previewRes, finalRes,
            filenamePrefix: `${state.imgSaveSubfolder || state.saveSubfolder || SUBFOLDER}/${subMode}_${final ? "final" : "preview"}`,
            steps: state.imgOfficialSteps ?? 6, secondPassSteps: state.imgSecondPassSteps ?? 3,
            sampler: state.imgSampler, scheduler: state.imgScheduler, cfg: state.imgCfg ?? 1,
            shiftOn: !!state.imgShiftOn, shift: state.imgShift ?? 3,
            promptWeight: state.imgPromptWeight !== false, warnNoRef: state.imgWarnNoRef !== false,
            turboOn: !!state.imgTurboOn, turboLora: state[turboKey], turboLoraStrength: state.imgTurboLoraStrength ?? 1.0,
            savePreview: !!state.imgPreviewSaveToGallery,
            latentMode: state.imgLatentMode,
          });
          applyGrain(built.graph, state);   // optional film grain in front of the save / preview node
          let res;
          if ((await rhConfig()).enabled && await onRh(built.graph)) {
            // an unsaved preview has no file to download, so it is saved to its own folder
            const pv = built.graph[built.saveNode];
            if (pv.class_type === "PreviewImage")
              built.graph[built.saveNode] = { class_type: "SaveImage", inputs: { ...pv.inputs, filename_prefix: "runninghub_preview/H3" } };
            rhReset();
            res = await rhRun(built.graph, { onStatus: (t) => setStatus(`Image Generator — ${t}`) });
          } else res = await queuePrompt(built.graph, {
            onProgress: (v, m) => setStatus(`Image Generator — ${Math.round((v / (m || 1)) * 100)}%`),
          });
          const o = res.byNode[built.saveNode]?.images?.[0];
          if (!o) throw new Error("No output produced.");
          // A preview that wasn't opted into the gallery comes back as a PreviewImage
          // output (type "temp"), not SaveImage's "output" — /view needs the right type
          // or it 404s. &t=Date.now() busts the browser cache too — PreviewImage's own
          // counter can repeat the same filename across separate runs.
          const url = `/view?filename=${encodeURIComponent(o.filename)}&subfolder=${encodeURIComponent(o.subfolder || "")}&type=${encodeURIComponent(o.type || "output")}&t=${Date.now()}`;
          if (final) lastImgOut = { filename: o.filename, subfolder: o.subfolder || "", type: o.type || "output" };
          showResultImage(url, { final });
          if (final) {
            // Everything the gallery's own "↩ Reuse Setting" needs to restore this exact
            // run into the panel — same idea as the main clip's own meta, scoped to what
            // Image Generator actually has (no accelerator/turbo stack of its own).
            await saveMeta(o.filename, o.subfolder || (state.imgSaveSubfolder || state.saveSubfolder || SUBFOLDER), {
              created: Date.now(), prompt: state.imgPrompt || state.charSheetPrompt || "",
              w: finalRes.width, h: finalRes.height,
              imgAspect: state.imgAspect || "2:3 Portrait",
              imgPreviewMp: state.imgPreviewMp ?? 0.2, imgFinalMp: state.imgOfficialMp ?? 16,
              imgLoras: state.imgLoras || [], subMode, ...(cam?.meta || {}),
              refImages: subMode === "ref2i" ? (libRun ? libRun.refImages : (state.imgRefImages || [])) : [],
              ...(libRun ? { refSource: "library", assetRef: state.imgAssetRef, resolvedPrompt: libRun.prompt } : {}),
              refImageSize: state.imgRefImageSize || "max", seed,
              imgOfficialSteps: state.imgOfficialSteps ?? 6, imgSampler: state.imgSampler, imgScheduler: state.imgScheduler, imgCfg: state.imgCfg ?? 1, imgShiftOn: !!state.imgShiftOn, imgShift: state.imgShift ?? 3, imgPromptWeight: state.imgPromptWeight !== false, imgSteps: state.imgSteps ?? 20, imgSecondPassSteps: state.imgSecondPassSteps ?? 3,
              imgLatentMode: state.imgLatentMode === "fizgig" ? "fizgig" : "basic",
              imgTurboOn: !!state.imgTurboOn,
              imgTurboLora: state.imgTurboOn ? (state[turboKey] || null) : null,
              imgTurboLoraStrength: state.imgTurboLoraStrength ?? 1.0,
            }).catch(() => {});
          }
          setStatus(`✓ Image Generator done${final ? "" : " (preview)"}.`);
          showPopup(final ? "Image finished — saved to output." : "Preview ready.", false);
        } catch (e) {
          setStatus(`Error: ${e?.message || e}`);
          showPopup(e?.message || String(e), true);
        } finally {
          // Next Gen (Image Generator): entry #1 takes over the panel and runs when this one finished cleanly;
          // Stop drops the whole queue (same rules as the video run).
          const queued = final ? await takeQueued(stopRequested) : null;
          if (final && !queued) nextGenBtn.style.display = "none";
          running = false; if (final) stopRequested = false;
          genBtn.disabled = false; genBtn.textContent = genLabel || "▶ Generate";
          imgPreviewBtn.disabled = false; imgPreviewBtn.textContent = previewLabel || "👁 Preview";
          hideBusyBanner();
          try { await freeMemory(); } catch {}
          if (final) renderNextQueue();
          if (queued) {
            Object.assign(state, queued);
            persist(); renderPills(); renderLeft(); renderPrompts();
            setTimeout(() => runGeneration(), 50);
          }
        }
      }

      async function runCharacterSheet() {
        if (running) return;
        const refImages = (state.imgRefImages || []).filter(Boolean);
        if (!refImages.length) { showPopup("Pick at least one reference image first.", true); return; }
        running = true;
        genBtn.disabled = true;
        const genLabel = genBtn.textContent;
        genBtn.textContent = "⏳ Rendering…";
        setStatus(`Character Sheet — rendering ${CHARSHEET_FRAMES} frames…`);
        try {
          if (!ctx.availability || !Object.keys(ctx.availability).length) {
            const av = await getNodeAvailability();
            ctx.availability = av.available || {}; ctx.availabilityInfo = av;
          }
          await ensureEnglishPrompts("charsheet");
          const finalRes = resolveResolution(state.imgAspect || "2:3 Portrait", state.imgFinalMp ?? 1.0);
          const firstPassRes = state.charSheetUseLatentUpscale
            ? resolveResolution(state.imgAspect || "2:3 Portrait", state.charSheetFirstPassRatio ?? 0.36) : null;
          const seed = state.seedMode === "fixed" ? (state.seed ?? 0) : randomSeed();
          if (state.seedMode !== "fixed") { state.seed = seed; persist(); seedInput.value = String(seed); }
          const subjectStem = (state.charSheetSubjectName || "Character").replace(/[^\w-]+/g, "_");
          const built = buildCharacterSheetVideoGraph(state, ctx.availability || {}, {
            refImages, refImageSize: state.imgRefImageSize || "max",
            prompt: state.charSheetPrompt || CHARSHEET_PROMPT_TEMPLATE,
            deblur: state.charSheetDeblur || "none",
            rtx: state.charSheetRtxVsr ? { rtxSizeMode: "scale", rtxScale: 2.0, rtxQuality: "ULTRA" } : null,
            rtxSupersample: !!state.charSheetRtxSupersample,
            useLatentUpscale: !!state.charSheetUseLatentUpscale, firstPassRes,
            secondPassSteps: state.charSheetSecondPassSteps ?? 3,
            width: finalRes.width, height: finalRes.height, seed,
            filenamePrefix: `${state.sheetVideoSaveSubfolder || state.imgSaveSubfolder || state.saveSubfolder || SUBFOLDER}/${subjectStem}_${Date.now()}`,
          });
          const res = await queuePrompt(built.graph, {
            onProgress: (v, m) => setStatus(`Character Sheet — ${Math.round((v / (m || 1)) * 100)}%`),
          });
          const o = res.byNode[built.saveNode]?.images?.[0] || res.byNode[built.saveNode]?.gifs?.[0];
          if (!o) throw new Error("No output produced.");
          setStatus("Character Sheet — preparing for frame picking…");
          const videoInputFile = await copyOutputToInput(o.filename, o.subfolder || "", "output");
          state.charSheetVideoFile = videoInputFile;
          state.charSheetVideoOutput = { filename: o.filename, subfolder: o.subfolder || "" };
          state.charSheetRefImage = refImages[0];
          if (!Array.isArray(state.charSheetFrameIndices) || state.charSheetFrameIndices.length !== 8) {
            state.charSheetFrameIndices = CHARSHEET_DEFAULT_FRAME_INDICES.slice();
          }
          state.charSheetCellW = finalRes.width; state.charSheetCellH = finalRes.height;
          persist();
          setStatus("Character Sheet — assembling the sheet…");
          await rebuildCharacterSheetGrid();
          setStatus("✓ Character Sheet done.");
          showPopup("Character Sheet finished — pick 🖼 View & Edit Sheet to swap any shot.", false);
          renderLeft();
        } catch (e) {
          setStatus(`Error: ${e?.message || e}`);
          showPopup(e?.message || String(e), true);
        } finally {
          running = false;
          genBtn.disabled = false; genBtn.textContent = genLabel || "▶ Generate";
          try { await freeMemory(); } catch {}
        }
      }

      // Re-assembles the sheet image from the ALREADY-RENDERED video + whatever
      // state.charSheetFrameIndices currently holds — cheap, no H3 model touched. Used
      // both right after the render and every time the editor swaps one shot.
      async function rebuildCharacterSheetGrid() {
        const subjectStem = (state.charSheetSubjectName || "Character").replace(/[^\w-]+/g, "_");
        const folder = state.imgSaveSubfolder || state.saveSubfolder || SUBFOLDER;
        const built = buildCharacterSheetGridGraph({
          videoFile: state.charSheetVideoFile, refImage: state.charSheetRefImage,
          frameIndices: state.charSheetFrameIndices, cellWidth: state.charSheetCellW, cellHeight: state.charSheetCellH,
          maxDimension: state.charSheetMaxSize ?? 2048,
          saveEachFrames: !!state.charSheetSaveEachFrames,
          framesFilenamePrefix: `${folder}/${subjectStem}_frames`,
          filenamePrefix: `${folder}/${subjectStem}_sheet_${Date.now()}`,
        }, ctx.availability || {});
        const res = await queuePrompt(built.graph, {});
        const o = res.byNode[built.saveNode]?.images?.[0];
        if (!o) throw new Error("No sheet output produced.");
        const url = `/view?filename=${encodeURIComponent(o.filename)}&subfolder=${encodeURIComponent(o.subfolder || "")}&type=output&t=${Date.now()}`;
        showResultImage(url, { final: true });
        await saveMeta(o.filename, o.subfolder || (state.imgSaveSubfolder || state.saveSubfolder || SUBFOLDER), {
          created: Date.now(), prompt: state.charSheetPrompt || "", subMode: "charsheet",
          frameIndices: state.charSheetFrameIndices, sheetSource: state.charSheetVideoOutput,
        }).catch(() => {});
        return { filename: o.filename, subfolder: o.subfolder || "" };
      }

      // "🖼 View & Edit Sheet" — scrub the raw render to pick a different frame for any
      // of the 8 shots, then rebuild just the (cheap) grid. User's own flow: "교체 수정할
      // 이미지 선택 -> 배치 이미지에서 확인후 교체 -> 최종 시트 이미지 완성."
      function openCharSheetEditor() {
        let armedShot = null;
        const sheetImg = el("img", { src: lastResultURL || "", style: {
          width: "100%", maxHeight: "50vh", objectFit: "contain", background: "#000", borderRadius: "6px", display: "block" } });
        const shotRow = el("div", { style: { display: "flex", gap: "5px", flexWrap: "wrap" } });
        const scrubWrap = el("div", { style: { display: "none", flexDirection: "column", gap: "6px",
          background: C.bg2, border: `1px solid ${BRAND}`, borderRadius: "6px", padding: "10px" } });
        const armedLabel = el("div", { style: { fontSize: "12px", color: BRAND, fontWeight: "700" } });
        const vid = el("video", { muted: true, preload: "metadata", style: { width: "100%", background: "#000", borderRadius: "4px", display: "block" } });
        vid.src = `/view?filename=${encodeURIComponent(state.charSheetVideoOutput.filename)}&subfolder=${encodeURIComponent(state.charSheetVideoOutput.subfolder || "")}&type=output`;
        const frameSlider = el("input", { type: "range", min: "0", max: String(CHARSHEET_FRAMES - 1), value: "0",
          style: { width: "100%", accentColor: BRAND, cursor: "pointer" } });
        const frameLabel = el("div", { style: { fontSize: "11px", color: C.muted, textAlign: "center" } });
        const seekTo = (idx) => { try { vid.currentTime = idx / FPS; } catch {} frameLabel.textContent = `frame ${idx} / ${CHARSHEET_FRAMES - 1}`; };
        frameSlider.addEventListener("input", () => seekTo(parseInt(frameSlider.value, 10)));
        const useBtn = button("✓ Use this frame", async () => {
          if (armedShot == null) return;
          state.charSheetFrameIndices[armedShot] = parseInt(frameSlider.value, 10);
          persist();
          useBtn.disabled = true; useBtn.textContent = "⏳ Rebuilding…";
          try {
            const o = await rebuildCharacterSheetGrid();
            sheetImg.src = `/view?filename=${encodeURIComponent(o.filename)}&subfolder=${encodeURIComponent(o.subfolder || "")}&type=output&t=${Date.now()}`;
            renderShotRow();
            showPopup(`Shot ${armedShot + 1} replaced.`, false);
          } catch (e) { showPopup(e?.message || String(e), true); }
          useBtn.disabled = false; useBtn.textContent = "✓ Use this frame";
        }, "primary");
        scrubWrap.append(armedLabel, vid, frameSlider, frameLabel, useBtn);

        function renderShotRow() {
          clear(shotRow);
          for (let i = 0; i < 8; i++) {
            const active = armedShot === i;
            const b = el("button", { type: "button", text: `Shot ${i + 1} (f${state.charSheetFrameIndices[i]})`, style: {
              cursor: "pointer", fontFamily: "inherit", fontSize: "10.5px", padding: "5px 8px",
              borderRadius: "6px", background: active ? BRAND : C.bg2, color: active ? "#fff" : C.text,
              border: `1px solid ${active ? BRAND : C.border}`,
            }});
            b.addEventListener("click", () => {
              armedShot = i;
              armedLabel.textContent = `Scrubbing for Shot ${i + 1} — drag the slider, then confirm.`;
              scrubWrap.style.display = "flex";
              frameSlider.value = String(state.charSheetFrameIndices[i]);
              seekTo(state.charSheetFrameIndices[i]);
              renderShotRow();
            });
            shotRow.appendChild(b);
          }
        }
        renderShotRow();

        const closeBtn = el("button", { type: "button", text: "Close", style: {
          cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "6px 14px",
          borderRadius: "6px", border: "none", background: "#c0392b", color: "#fff", alignSelf: "flex-end",
        }});
        const box = el("div", { style: {
          background: "#141414", border: `1px solid ${C.border}`, borderRadius: "10px",
          width: "720px", maxWidth: "94%", maxHeight: "92vh", overflowY: "auto", padding: "16px",
          display: "flex", flexDirection: "column", gap: "10px", boxShadow: "0 16px 50px rgba(0,0,0,0.65)",
        }}, [
          el("div", { text: "Character Sheet — View & Edit", style: { color: "#fff", fontSize: "14px", fontWeight: "700" } }),
          sheetImg, el("div", { text: "Click a shot below, scrub the raw render, then confirm to replace just that cell.",
            style: { fontSize: "10.5px", color: C.muted } }),
          shotRow, scrubWrap, closeBtn,
        ]);
        const pop = el("div", { style: {
          position: "fixed", inset: "0", zIndex: "100060", display: "flex",
          alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.72)",
        }}, [box]);
        const close = () => { try { vid.pause(); } catch {} pop.remove(); };
        closeBtn.addEventListener("click", close);
        pop.addEventListener("mousedown", e => { if (e.target === pop) close(); });
        document.body.appendChild(pop);
      }

      function renderLeft() {
        // Every control in this column re-runs renderLeft(), which rebuilds the whole
        // panel — and a rebuilt scroll container starts back at the top. Ticking one
        // checkbox halfway down therefore threw you back to Canvas and you had to scroll
        // down again for the next one. Remember where the column was and put it back
        // after the rebuild; the browser clamps for us if the new content is shorter.
        if (state.generationMode === "ltxupscale") { renderLtxUpscaleLeft(); return; }
        if (state.generationMode === "facerefine") { renderFaceRefineLeft(); return; }
        if (state.generationMode === "postprocess") { renderPostprocessLeft(); return; }
        if (state.generationMode === "imagegen") { renderImageGenLeft(); return; }
        const prevScroll = leftPanel.scrollTop;
        const contModes = continuityModesFor(state.generationMode, state);
        const lockAvailable = !!ctx.availability?.TJ_H3_AudioLock;
        const hasTrim       = !!ctx.availability?.TrimAudioDuration;
        // A continuity option that this mode does not offer, or whose model is
        // missing, must not stay selected. None is always available.
        const cur = contModes.find(m => m.key === state.continuityMode);
        if (!cur || cur.disabled) { state.continuityMode = "none"; persist(); }
        clear(leftPanel);

        // A saved state can hold a combination the current turbo selection forbids —
        // carried over from before, or left behind when turbo was switched on. Normalise
        // here rather than only on change, so a reloaded node can never sit on an option
        // that its own dropdown greys out.
        //
        // Every change here is announced. These used to be silent, and a silently
        // rewritten accelerator is invisible until a render takes hours: the panel shows
        // the value it just wrote, so it agrees with itself and looks like what you
        // chose. If this code is going to overrule a selection, saying so is the whole
        // job — the render is long enough that a wrong stack costs an evening.
        const forced = [];
        const force = (what, from, to, why) => {
          if (from === to) return;
          forced.push(`${what}: ${from} → ${to} (${why})`);
        };
        let reason;
        if ((reason = attnBlockedReason(state.attnBackend, state.turboMode))) {
          const next = state.turboMode === "lightx2v" ? "sla" : "sage";
          force("Attention backend", state.attnBackend, next, reason);
          state.attnBackend = next;
          persist();
        }
        if ((reason = attnForwardBlockedReason(state.attnForward, state.turboMode, state.attnBackend))) {
          const next =
            attnForwardBlockedReason("memeff_sage", state.turboMode, state.attnBackend) ? "none" : "memeff_sage";
          force("H3 attention forward", state.attnForward, next, reason);
          state.attnForward = next;
          persist();
        }
        if ((reason = blockCacheBlockedReason(state.blockCache, state.turboMode))) {
          force("Block cache", state.blockCache, "none", reason);
          state.blockCache = "none";
          persist();
        }
        if ((reason = h3OptimizerBlockedReason(state.h3Optimizer, state.turboMode, state.attnBackend, state.attnForward))) {
          // Only the sparse stage is ever blocked — fall back to plain Memory Opt, not off.
          force("H3 optimizer", state.h3Optimizer, "memory", reason);
          state.h3Optimizer = "memory";
          persist();
        }
        if (forced.length) {
          console.warn("[MMH3] pipeline selections overruled:\n  " + forced.join("\n  "));
          showPopup("Pipeline changed automatically — " + forced.join(" · "), true);
        }

        // resolution
        canvasAcc = accordion("canvas", "Canvas", `${state.aspect} · ${state.megapixels ?? 1.0} MP`, () => [
          row([
            col([label("Aspect"), select(ASPECTS.map(a => ({ value: a.label, label: a.label })), state.aspect,
              v => { state.aspect = v; persist(); refreshPlan(); })]),
            col([label("Megapixels"), (() => {
              const f = numberField(state.megapixels ?? 1.0,
                v => { state.megapixels = Math.max(0.1, v); persist(); refreshPlan(); }, 0.1);
              if (hiresActive(state, ctx.availability)) {
                f.disabled = true; f.style.opacity = "0.4";
                f.title = "Split Sigma is on — set Start / Final MP in the Turbo section.";
              }
              return f;
            })()]),
          ]),
        ]);
        leftPanel.appendChild(canvasAcc);

        // length — total is computed from the prompts, so there is nothing to type here
        planLine  = el("div", { style: { fontSize: "11px", lineHeight: "1.65", color: C.text } });
        totalLine = el("div", { style: {
          textAlign: "center", padding: "6px 0 2px", lineHeight: "1.1",
          borderBottom: `1px solid ${C.border}`, marginBottom: "5px",
        }});
        const planNow = currentPlan();
        clipLenAcc = accordion("cliplen", "Clip length",
          `${planNow.clipSec.toFixed(2)}s × ${planNow.count} · ${(planNow.isOneTakeStitched && planNow.count > 1 ? planNow.stitchedSeconds : planNow.actualSeconds).toFixed(2)}s total`,
          () => [
          select(
            [...CLIP_LENGTHS.map(c => ({ value: String(c.frames), label: c.label })), { value: "custom", label: "Custom (seconds)…" }],
            state.clipLengthCustom ? "custom" : String(state.clipFrames),
            v => {
              if (v === "custom") {
                state.clipLengthCustom = true;
                state.clipFrames = alignFrameCount(state.clipLengthCustomSec * FPS);
              } else {
                state.clipLengthCustom = false;
                state.clipFrames = parseInt(v, 10);
              }
              persist(); renderLeft();
            }),
          ...(state.clipLengthCustom ? [row([
            numberField(state.clipLengthCustomSec, v => {
              state.clipLengthCustomSec = Math.max(0.1, v);
              state.clipFrames = alignFrameCount(state.clipLengthCustomSec * FPS);
              persist(); refreshPlan();
            }, 0.1),
          ])] : []),
          totalLine,
          planLine,
        ], "Length follows the prompts: one prompt is one clip. Add a "
          + "prompt (or split the brief into shots) to make the piece longer. Each clip is "
          + "saved on its own; combine them afterwards from 🖼 Gallery → 🔗 Stitch.");
        leftPanel.appendChild(clipLenAcc);
        refreshPlan();

        // preset — one entry per combination worth measuring, numbered to match the test
        // matrix. It writes the pipeline axes below and nothing else: steps, seed, length
        // and resolution are what a comparison is held constant against, so a preset that
        // moved them would invalidate the run it was picked for.
        //
        // The current selection is derived from the axes rather than remembered. Change a
        // dropdown further down by hand and this falls back to Custom on its own, instead
        // of going on displaying the name of a combination that has been edited away.
        {
          const userPresets = Array.isArray(state.userPresets) ? state.userPresets : [];
          const entries = allPresets(userPresets);
          const activePreset = matchPreset(state, userPresets);
          // Hovering an entry has to answer "what does this actually turn on", because the
          // label can't: the whole point of a preset is that it sets six things at once,
          // and a label long enough to list them would be truncated by the column anyway.
          const presetTip = (p) => {
            const nameOf = (list, key) => (list.find(x => x.key === key) || {}).label || key;
            const attn = p.forward === "none"
              ? nameOf(ATTN_BACKENDS, p.backend)
              : `${nameOf(ATTN_BACKENDS, p.backend)} + ${nameOf(ATTN_FORWARDS, p.forward)}`;
            return [
              `Turbo:        ${nameOf(TURBO_MODES, p.turbo)}`,
              `Attention:    ${attn}`,
              `Block cache:  ${nameOf(BLOCK_CACHES, p.cache)}`,
              `Spectrum:     ${p.spectrum ? "ON" : "OFF"}`,
              `Torch + fp16: ${p.torch ? "ON" : "OFF"}`,
              `Fused Mod:    ${p.fused ? "ON" : "OFF"}`,
              "",
              p.note,
            ].join("\n");
          };
          leftPanel.appendChild(accordion("preset", "Preset",
            activePreset ? (activePreset.user ? `★ ${activePreset.label}` : `${activePreset.id}. ${activePreset.label}`) : "Custom",
            () => [
            select(
              [{ value: "", label: activePreset ? "— Custom —" : "— Custom (current settings) —",
                 title: "The pipeline sections below, as you have them now." },
               // Group headers, disabled so they cannot be picked. The User section is
               // only drawn when there is something under it — a lone header over an
               // empty group reads as a bug rather than as structure.
               ...(userPresets.length
                 ? [{ value: "", disabled: true, label: "────── User Preset ──────" }]
                 : []),
               ...entries.filter(p => p.user).map(p => ({
                 value: String(p.id), label: `★ ${p.label}`, title: presetTip(p),
               })),
               { value: "", disabled: true, label: "───── System Preset ─────" },
               ...entries.filter(p => !p.user).map(p => ({
                 value: String(p.id),
                 // The built-ins keep their benchmark number so they still match the report.
                 label: `${p.id}. [${p.phase}] ${p.label}`,
                 title: presetTip(p),
               }))],
              activePreset ? String(activePreset.id) : "",
              v => {
                if (!v) return;                        // Custom is a readout, not a command
                const p = entries.find(x => String(x.id) === v);
                if (!p) return;
                applyPreset(state, p);
                persist(); renderLeft();
              }),
            // Same total width as the dropdown above, split evenly: `row` lays its
            // children out with flex but does not stretch them, so each button has to
            // claim its half explicitly.
            (() => {
              const r = row([
                ...[button("💾 Save", () => presetDlgs.openSave()),
                    button("⚙ Setting", () => presetDlgs.openManage())]
                  .map(b => { b.style.flex = "1"; b.style.minWidth = "0"; return b; }),
              ]);
              r.style.marginTop = "5px";   // the buttons sat flush against the dropdown
              return r;
            })(),
          ], "Hover a preset to see what it turns on."));
        }

        // images (mode-specific) — right after Preset, since picking a preset and
        // then supplying the images it needs is the natural next step.
        const imgPanel = mountImagePanel(state, ctx);
        const imgCount = state.generationMode === "reference"
          ? (state.refImages || []).filter(Boolean).length
          : [state.firstFrameImage, state.lastFrameImage].filter(Boolean).length;
        const libOn = assetRefActive(state.assetRef, state.generationMode);
        leftPanel.appendChild(accordion("images", "Images",
          state.generationMode === "t2v" ? "Text only" : (libOn ? "Asset Library" : imgCount ? `${imgCount} set` : "None"),
          () => [imgPanel.el]));

        // RefMod (ComfyUI-MiniMaxH3Mod): saved reference latents as an ON / OFF layer on top of the Reference images.
        if (state.generationMode === "reference") {
          const rm = state.refMod = normalizeRefMod(state.refMod);
          const haveRm = refModAvailable(ctx.availability);
          const rmCount = refModNames(rm).length;
          leftPanel.appendChild(accordion("refmod", "RefMod",
            ctx.rhNow ? RH_NA : !haveRm ? "Not installed" : rm.on ? (rmCount ? `ON · ${rmCount} mod${rmCount > 1 ? "s" : ""}` : "ON · none picked") : "OFF",
            () => {
              if (ctx.rhNow) return [el("div", { text: `${RH_NA}. 저장해 둔 설정은 그대로이며, 로컬로 바꾸면 다시 적용됩니다.`,
                style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } })];
              if (!haveRm) return [el("div", {
                html: `⚠ <code>ComfyUI-MiniMaxH3Mod</code> is not installed — RefMod unavailable. Run <b>install_requirements.bat</b>, or clone <a href="${REFMOD_REPO}" target="_blank" style="color:${BRAND}">the repo</a> into custom_nodes and restart.`,
                style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } })];
              const rows = [checkboxRow("Use RefMod (saved references)", rm.on, v => { rm.on = v; persist(); renderLeft(); },
                { title: "Adds saved reference latents (Asset tab > Mods) on top of the Reference images, through the model's own reference path." })];
              if (!rm.on) return rows;
              const list = ctx.refModList;
              if (!list) listRefMods().then(d => { ctx.refModList = d; renderLeft(); });
              const mods = list?.mods || [];
              const opts = [{ value: "", label: "(none)" }, ...mods.map(m => ({ value: m.name, label: `${m.name}  ·  ${m.kind}${m.tokens ? " · " + m.tokens + " tok" : ""}` }))];
              rm.slots.forEach((sl, i) => {
                if (sl.name && !mods.some(m => m.name === sl.name) && list) opts.push({ value: sl.name, label: `${sl.name}  ·  (missing)` });
                rows.push(row([
                  col([label(`Mod ${i + 1}`), select(opts, sl.name, v => { sl.name = v; persist(); renderLeft(); })]),
                  col([label("Strength"), numberField(sl.strength, v => { sl.strength = Math.min(1, Math.max(0, v)); persist(); }, 0.05)]),
                  col([label("Copies"), numberField(sl.copies, v => { sl.copies = Math.min(10, Math.max(1, Math.round(v) || 1)); persist(); }, 1)]),
                  ...(rm.slots.length > 1 ? [iconBtn("✕", "Remove this mod", () => { rm.slots.splice(i, 1); persist(); renderLeft(); })] : []),
                ]));
              });
              rows.push(row([
                ...(rm.slots.length < REFMOD_MAX_SLOTS ? [button("+ Add RefMod", () => { rm.slots.push({ name: "", strength: 1, copies: 1 }); persist(); renderLeft(); })] : []),
                button("↻ Refresh", async () => { ctx.refModList = await listRefMods(true); renderLeft(); }),
              ]));
              rows.push(col([label("Retention"), numberField(rm.retention, v => { rm.retention = Math.min(1, Math.max(0, v)); persist(); }, 0.05)]));
              const tok = tokensOf(mods, rm);
              rows.push(el("div", { text: `Reference tokens added: ${tok}${tok > 6000 ? "  (a lot - slower and heavier)" : ""}. Create / delete mods in the Asset tab > Mods.`,
                style: { fontSize: "10px", color: tok > 6000 ? C.warn : C.muted, lineHeight: "1.5" } }));
              return rows;
            },
            "A RefMod must be registered in the Asset tab first: Asset > Mods > \"＋ Register mod\" (make one from library images / videos / audio) or \"⇪ Import mod file\" (a mod file made elsewhere). Only registered mods appear in the list here. Saved references (RefMods) from ComfyUI-MiniMaxH3Mod. They are added to the Reference conditioning, so use them in Reference mode. Strength = how strongly the mod is kept; Copies = repeat it (stronger, but costs its tokens each time)."));
        }

        const loraOn = (state.loras || []).filter(l => l && l.enabled !== false && l.name && l.name !== "none").length;
        leftPanel.appendChild(accordion("lora", "LoRA", loraOn ? `${loraOn} active` : "None",
          () => [mountLoraPanel()]));

        // pipeline options — each accel mode's knobs render right under the dropdown so
        // switching modes never means a round-trip through the Settings modal.
        // ── pipeline ──────────────────────────────────────────────────────────
        // One accordion per patch layer. The layers are genuinely independent (see the
        // graph builder), so the only thing keeping combinations apart is the turbo
        // selection, which is why it sits first.
        const availKnown = ctx.availability && Object.keys(ctx.availability).length;
        const missingNode = (node) => node && availKnown && !ctx.availability[node];
        const warn = (node) => missingNode(node) ? el("div", {
          html: `⚠ <code>${node}</code> not installed — this option is skipped at run time.`,
          style: { fontSize: "10px", color: C.warn, lineHeight: "1.5" } }) : null;
        // Same shape as warn(), muted rather than amber: this describes how two legal
        // options interact, it is not something to fix.
        const hint = (text) => text ? el("div", {
          text,
          style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }) : null;
        // A dropdown whose blocked entries stay visible, greyed, with the reason inline —
        // an option that vanishes just reads as a bug.
        const gatedSelect = (opts, value, reasonFor, onChange) => select(
          opts.map(o => {
            const why = (ctx.rhNow && RH_LOCAL.test(o.node || "") ? RH_NA : needNodes(o.node)) || reasonFor(o.key);
            return { value: o.key, disabled: !!why, label: why ? `${o.label} — ${why}` : o.label };
          }), value, onChange);
        const loraOpts = ["none", ...((ctx.availableModels?.loras) || []).filter(x => x !== "none")];
        // Basic and larryvrh would both shorten to "Turbo LoRA", so Basic keeps its suffix.
        const shortLabel = (s) => /\(Basic\)/.test(s) ? String(s) : String(s || "").replace(/ \(.*\)/, "");

        const turboMode = state.turboMode || "none";
        const turboLabel = (TURBO_MODES.find(t => t.key === turboMode) || {}).label || "None";
        leftPanel.appendChild(accordion("turbo", "Turbo",
          turboMode === "none" ? "None"
            : (effectiveTurbo(state, ctx.availability).mode === "none"
                ? `${shortLabel(turboLabel)} · inactive`
                : `${shortLabel(turboLabel)} · ${effectiveSteps(state, ctx.availability)} steps`),
          () => {
            const rows = [
              col([label("Turbo"), gatedSelect(TURBO_MODES, turboMode, k => (ctx.rhNow && k === "anyflow2" ? "로컬 전용" : ""),
                v => { state.turboMode = v; rememberLora({ turbo_mode: v }); renderLeft(); })]),
              warn((TURBO_MODES.find(t => t.key === turboMode) || {}).node),
              (() => {
                const eff = effectiveTurbo(state, ctx.availability);
                return eff.fellBack ? el("div", { text: `⚠ ${eff.reason}`,
                  style: { fontSize: "10px", color: C.warn, lineHeight: "1.5" } }) : null;
              })(),
            ];
            const hiresOn = hiresActive(state, ctx.availability);
            // The two MP fields only change this line, so they must not rebuild the panel
            // (a rebuild put the column back at the top while you were typing).
            const hiresText = () => {
              const hs = hiresSizes(mpState());
              const typed = hiresMpTyped(mpState());
              return `${hs.start.width}×${hs.start.height} → ${hs.final.width}×${hs.final.height} (×${hs.scale})`
                + (typed.final < typed.start ? " — Final MP is below Start MP, so it is raised to Start MP" : "");
            };
            const hiresLine = el("div", { text: hiresText(), style: { fontSize: "10px", color: C.muted } });
            // the 8 turbo steps are split in two: the LOW Sigma steps are typed in, the HIGH Sigma steps are 8 minus that
            const hiresRows = () => [
              // the explanation is a tooltip on a "?" next to the checkbox, not a text block under it
              el("div", { style: { display: "flex", alignItems: "center" } }, [
                (() => {
                  const why = needNodes(mpState().hiresUpscaler === "tiled" ? "TJLatentUpscaleTiledMP" : state.hiresUpscaleDim === "2d" ? "MinimaxH3LatentUpscalerNode2D" : "MinimaxH3LatentUpscaler3D");
                  return checkboxRow(why ? `Split Sigma — ${why}` : "Split Sigma", !!state.hiresFinish, v => {
                    state.hiresFinish = v;
                    persist(); renderLeft(); refreshPlan();
                  }, { disabled: !!why && !state.hiresFinish });   // already on = can still be switched off
                })(),
                helpDot("Needs an 8-step turbo: the Turbo LoRA above, or Turbo None with an 8-step checkpoint. Steps are fixed at 8: LOW Sigma steps run small, the HIGH Sigma steps (8 − LOW) run after the latent upscale (7 LOW is recommended)."),
              ]),
              ...(hiresOn ? [
                (() => {
                  // slot-style switch: left = the generation model, right = the fixed model from Settings
                  const fixed = !!state.hiresLastFixed;
                  const slot = (text, on) => el("div", { text, style: {
                    flex: "1", textAlign: "center", padding: "4px 6px", fontSize: "11px", cursor: "pointer",
                    background: on ? "#7612DA" : "transparent", color: on ? "#fff" : C.muted, fontWeight: on ? "700" : "400",
                  }, onclick: () => { state.hiresLastFixed = !fixed; persist(); renderLeft(); } });
                  const name = (state.hiresLastModel || "").split(/[\\/]/).pop();
                  return col([label("Last step model"),
                    el("div", { style: { display: "flex", border: `1px solid ${C.border}`, borderRadius: "6px", overflow: "hidden" } },
                      [slot("Same as generation", !fixed), slot("Fixed model", fixed)]),
                    ...(fixed ? [el("div", { text: name || "⚠ none set — Settings → Models → Split Sigma last step",
                      style: { fontSize: "10px", color: name ? C.muted : C.warn, wordBreak: "break-all" } })] : []),
                  ]);
                })(),
                (() => {
                  // capsule switch: A = H3 Latent Up Scaler (default), B = H3 Latent Upscale Tiled (TJ)
                  const tiled = mpState().hiresUpscaler === "tiled";
                  const off = (node) => { if (ctx.rhNow) { node.title = RH_NA; node.style.opacity = "0.35"; node.style.pointerEvents = "none"; } return node; };
                  const half = (text, on, tip, v) => el("div", { text, title: tip, style: {
                    flex: "1", textAlign: "center", padding: "4px 6px", fontSize: "11px", cursor: "pointer",
                    background: on ? "#7612DA" : "transparent", color: on ? "#fff" : C.muted, fontWeight: on ? "700" : "400",
                  }, onclick: () => { state.hiresUpscaler = v; persist(); renderLeft(); } });
                  return col([label("Upscaler"),
                    el("div", { style: { display: "flex", border: `1px solid ${C.border}`, borderRadius: "6px", overflow: "hidden" } },
                      [half("H3 Latent Upscaler", !tiled, "A : 기존 방식 : H3 Latent Up Scaler", "h3"),
                       off(half("H3 Latent Upscale Tiled (TJ)", tiled, "B : 신규 추가 : H3 Latent Upscale Tiled (TJ)", "tiled"))]),
                    ...(tiled ? [warn("TJLatentUpscaleTiledMP"),
                      hint("The Tiled node runs the upscale and the last step in one node (Sol-Attn is not used). Final MP must be 1.0 – 8.5.")]
                      : [(() => {
                        // H3 Latent Up Scaler model family: 3D (default) or 2D (minimax_h3_latent_upscaler_2d_conv_v1_bf16)
                        const d2 = state.hiresUpscaleDim === "2d";
                        const dim = (text, on, v) => el("div", { text, style: {
                          flex: "1", textAlign: "center", padding: "3px 6px", fontSize: "11px", cursor: "pointer",
                          background: on ? "#7612DA" : "transparent", color: on ? "#fff" : C.muted, fontWeight: on ? "700" : "400",
                        }, onclick: () => { state.hiresUpscaleDim = v; persist(); renderLeft(); } });
                        const why = needNodes(d2 ? "MinimaxH3LatentUpscalerNode2D" : "MinimaxH3LatentUpscaler3D");
                        return col([el("div", { style: { display: "flex", border: `1px solid ${C.border}`, borderRadius: "6px", overflow: "hidden" } },
                          [dim("3D", !d2, "3d"), dim("2D", d2, "2d")]),
                          ...(why ? [warn(d2 ? "MinimaxH3LatentUpscalerNode2D" : "MinimaxH3LatentUpscaler3D")] : []),
                          ...(d2 ? [hint("2D model: minimax_h3_latent_upscaler_2d_conv_v1_bf16.safetensors in models/latent_upscale_models.")] : [])]);
                      })()]),
                  ]);
                })(),
                (() => {
                  // LOW + HIGH = the Turbo step count (the "steps" field above; 8 for Turbo None). Typing in either one sets the other.
                  const total = hiresTotalSteps(state);
                  const tiledUp = mpState().hiresUpscaler === "tiled";
                  const lowIn = numberField(total - hiresHighSteps(state), () => {}, 1);
                  const highIn = numberField(hiresHighSteps(state), () => {}, 1);
                  const setHigh = (high, from) => {
                    state.hiresHighSteps = Math.min(total - 1, Math.max(1, Math.round(high)));
                    persist(); refreshPlan();
                    if (from !== "low") lowIn.value = total - state.hiresHighSteps;
                    if (from !== "high") highIn.value = state.hiresHighSteps;
                  };
                  lowIn.oninput = () => setHigh(total - (parseFloat(lowIn.value) || 0), "low");
                  highIn.oninput = () => setHigh(parseFloat(highIn.value) || 0, "high");
                  for (const inp of [lowIn, highIn]) inp.onblur = () => setHigh(hiresHighSteps(state), null);
                  if (tiledUp) highIn.title = "Tiled upscale samples tile by tile and takes a long time, so HIGH Sigma step 1 is recommended.";
                  return col([
                    row([col([label("LOW Sigma step"), lowIn]), col([label("HIGH Sigma step"), highIn])]),
                    el("div", { text: `Turbo step ${total} = LOW + HIGH. The latent upscale runs after the LOW Sigma steps, then the HIGH Sigma steps run at Final MP.`
                      + (tiledUp ? " Tiled is slow, so HIGH Sigma step 1 is recommended." : " LOW 7 / HIGH 1 is recommended for 8 steps."),
                      style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
                  ]);
                })(),
                checkboxRow("Bypass H3 Memory Optimization on the last step", !!state.hiresNoOpt, v => {
                  state.hiresNoOpt = v; persist(); renderLeft();
                }, { title: "Skip only the H3 Memory Optimization node on the last (large) step. Sol-Attn stays on. Use it if the last step fails with a shape error." }),
                row([
                  col([label("Start MP"), numberField(hiresMpTyped(mpState()).start,
                    v => { state[mpState().hiresUpscaler === "tiled" ? "hiresTiledStartMp" : "hiresStartMp"] = Math.max(0.1, v); persist(); hiresLine.textContent = hiresText(); refreshPlan(); }, 0.1)]),
                  col([label("Final MP"), numberField(hiresMpTyped(mpState()).final,
                    v => { state[mpState().hiresUpscaler === "tiled" ? "hiresTiledFinalMp" : "hiresFinalMp"] = Math.max(0.1, v); persist(); hiresLine.textContent = hiresText(); refreshPlan(); }, 0.1)]),
                ]),
                col([label("Activation chunk rows"), numberField(state.hiresChunkRows ?? 2048,
                  v => { state.hiresChunkRows = Math.max(256, Math.round(v)); persist(); }, 256)]),
                hiresLine,
              ] : []),
            ];
            if (turboMode === "none") {
              rows.push(...hiresRows());
            } else if (turboMode === "larryvrh") {
              const isRef = state.generationMode === "reference";
              rows.push(
                col([label(`Turbo LoRA (Text / First-Last)${isRef ? "" : " ●"}`),
                  loraSelect(loraOpts, state.turboLora || "none",
                    v => { state.turboLora = v; rememberLora({ turbo_lora: v }); }).el]),
                col([label(`Turbo LoRA (Reference)${isRef ? " ●" : ""}`),
                  loraSelect(loraOpts, state.turboLoraReference || "none",
                    v => { state.turboLoraReference = v; rememberLora({ turbo_lora_reference: v }); }).el]),
                el("div", { text: isRef
                    ? "● Reference mode uses the Reference slot; it falls back to the first one when that is unset."
                    : "● This mode uses the first slot.",
                  style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
                row([
                  col([label("strength"), numberField(state.turboLoraStrength ?? 1.0,
                    v => { state.turboLoraStrength = v; rememberLora({ turbo_lora_strength: v }); }, 0.05)]),
                  col([label("turbo steps"), numberField(state.turboSteps ?? 4,
                    v => { state.turboSteps = Math.max(1, Math.round(v)); persist(); renderLeft(); }, 1)]),
                ]),
                checkboxRow("Low VRAM turbo load", !!state.turboLoraLowVram,
                  v => { state.turboLoraLowVram = v; rememberLora({ turbo_lora_low_vram: v }); }),
                el("div", { text: "Runs a 4-step schedule, so sparse attention and the step caches are unavailable — their error has nowhere to average out.",
                  style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
              );
            } else if (turboMode === "pdd") {
              const isRef = state.generationMode === "reference";
              // Core-native PDD (v0.35.0+) loads the Acc file as a plain LoRA, so it comes
              // from the normal loras list — not the pdd_acc folder the old pack registered.
              const pddOpts = ["none", ...((ctx.availableModels?.loras) || []).filter(x => x !== "none")];
              const pddHelp = "Loads any turbo LoRA as a plain model-only LoRA (core-native since "
                + "ComfyUI v0.35.0 — no separate pack). Set steps to what the LoRA was distilled for.\n\n"
                + "PDD Acc (alibaba-pai) works here too: the release is per-variant, so pair Ref2VA "
                + "with the reference UNET and FL2VA with the first-last one — a mismatched pair does "
                + "not error, it just renders badly. Use the ComfyUI-converted file "
                + "(…_comfy.safetensors); the raw alibaba-pai one applies 0 patches. 8 and 4 steps are "
                + "its official counts. Strength was trained at 1.0.";
              rows.push(
                col([labelHelp(`Turbo LoRA (First-Last / Text)${isRef ? "" : " ●"}`, pddHelp),
                  loraSelect(pddOpts, state.pddFile || "none",
                    v => { state.pddFile = v; rememberLora({ pdd_file: v }); }).el]),
                col([label(`Turbo LoRA (Reference)${isRef ? " ●" : ""}`),
                  loraSelect(pddOpts, state.pddFileReference || "none",
                    v => { state.pddFileReference = v; rememberLora({ pdd_file_reference: v }); }).el]),
                row([
                  col([label("steps"), (() => {
                    const f = numberField(Number(state.pddNfe) || 8,
                      v => { state.pddNfe = String(Math.max(1, Math.round(v))); persist(); renderLeft(); refreshPlan(); }, 1);
                    return f;
                  })()]),
                  col([label("lora strength"), numberField(state.pddLoraStrength ?? 1.0,
                    v => { state.pddLoraStrength = v; persist(); }, 0.05)]),
                ]),
                ...hiresRows(),
              );
            } else if (turboMode === "anyflow2") {
              const isRef = state.generationMode === "reference";
              // only the original .pt files (the AnyFlow2 loader reads those); safetensors conversions are for tela
              const ptOpts = ["none", ...((ctx.availableModels?.loras) || []).filter(x => /\.pt$/i.test(x))];
              const afHelp = "NVIDIA AnyFlow2: a 4-step distilled turbo LoRA. It needs its own loader and sigma node "
                + "(custom_nodes/AnyFlow2), not a plain LoRA load. Pair the T2VA file with Text / First-Last and the "
                + "Ref2VA file with Reference. Sampler is euler, CFG 1, shift 12/3.";
              rows.push(
                col([labelHelp(`AnyFlow2 LoRA (Text / First-Last)${isRef ? "" : " ●"}`, afHelp),
                  loraSelect(ptOpts, state.anyflowFile || "none",
                    v => { state.anyflowFile = v; rememberLora({ anyflow_file: v }); renderLeft(); }).el]),
                col([label(`AnyFlow2 LoRA (Reference)${isRef ? " ●" : ""}`),
                  loraSelect(ptOpts, state.anyflowFileReference || "none",
                    v => { state.anyflowFileReference = v; rememberLora({ anyflow_file_reference: v }); renderLeft(); }).el]),
                row([
                  col([label("steps"), numberField(Number(state.anyflowSteps) || 4,
                    v => { state.anyflowSteps = Math.max(1, Math.round(v)); rememberLora({ anyflow_steps: state.anyflowSteps }); renderLeft(); refreshPlan(); }, 1)]),
                  col([label("lora strength"), numberField(state.anyflowStrength ?? 1.0,
                    v => { state.anyflowStrength = v; rememberLora({ anyflow_strength: v }); }, 0.05)]),
                ]),
                ...hiresRows(),
              );
            } else if (turboMode === "lightx2v") {
              rows.push(
                col([label("SLA turbo LoRA"), loraSelect(loraOpts, state.slaTurboLora || "none",
                  v => { state.slaTurboLora = v; rememberLora({ sla_turbo_lora: v }); }).el]),
                row([
                  col([label("strength"), numberField(state.slaTurboStrength ?? 1.0,
                    v => { state.slaTurboStrength = v; rememberLora({ sla_turbo_strength: v }); }, 0.05)]),
                  col([label("steps"), numberField(state.slaTurboSteps ?? 6,
                    v => { state.slaTurboSteps = Math.max(1, Math.round(v)); persist(); renderLeft(); }, 1)]),
                ]),
                el("div", { text: "An ordinary LoRA distilled against the SLA kernel — it gives no speedup on its own, so H3 SLA Attention is selected and locked below. 6 steps is what its authors recommend.",
                  style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
              );
            }
            return rows;
          }));

        const attnLabel = (ATTN_BACKENDS.find(a => a.key === state.attnBackend) || {}).label || "None";
        const fwdLabel  = (ATTN_FORWARDS.find(a => a.key === state.attnForward) || {}).label || "None";
        leftPanel.appendChild(accordion("attn", "Attention",
          (() => {
            let s = state.attnForward === "none" ? attnLabel
              : `${shortLabel(attnLabel)} + ${shortLabel(fwdLabel).replace("H3 ", "")}`;
            if (state.h3Optimizer === "memory") s += " · MemOpt";
            else if (state.h3Optimizer === "memory_sparse") s += " · MemOpt+Sparse";
            return s;
          })(),
          () => {
            const rows = [
              col([label("Attention backend"), gatedSelect(ATTN_BACKENDS, state.attnBackend,
                k => attnBlockedReason(k, turboMode),
                v => { state.attnBackend = v; persist(); renderLeft(); })]),
              warn((ATTN_BACKENDS.find(a => a.key === state.attnBackend) || {}).node),
            ];
            if (state.attnBackend === "sage") {
              rows.push(col([label("mode"), select(
                ["auto", "disabled", "sageattn3", "sageattn3_per_block_mean",
                 "sageattn_qk_int8_pv_fp16_cuda", "sageattn_qk_int8_pv_fp8_cuda"].map(x => ({ value: x, label: x })),
                state.sageAttnMode || "auto", v => { state.sageAttnMode = v; persist(); })]));
            } else if (state.attnBackend === "ck") {
              rows.push(col([label("attention"), select(
                [{ value: "comfy_kitchen", label: "comfy kitchen attention" }, { value: "pytorch", label: "pytorch attention" }],
                state.ckAttentionBackend || "comfy_kitchen", v => { state.ckAttentionBackend = v; persist(); })]));
            } else if (state.attnBackend === "solattn_kijai") {
              rows.push(
                row([
                  col([label("tau"), numberField(state.solTau ?? 1.3, v => { state.solTau = v; persist(); }, 0.05)]),
                  col([label("min tokens"), numberField(state.solMinTokens ?? 4096, v => { state.solMinTokens = Math.round(v); persist(); }, 512)]),
                ]),
                row([
                  col([label("start %"), numberField(state.solStart ?? 0.2, v => { state.solStart = v; persist(); }, 0.05)]),
                  col([label("end %"),   numberField(state.solEnd ?? 0.9,   v => { state.solEnd = v; persist(); }, 0.05)]),
                ]));
            } else if (state.attnBackend === "sla") {
              rows.push(
                row([
                  col([label("sparsity"), numberField(state.slaSparsity ?? 0.90, v => { state.slaSparsity = v; persist(); }, 0.05)]),
                  col([label("block size"), select(["64", "128"].map(x => ({ value: x, label: x })),
                    state.slaBlockSize || "64", v => { state.slaBlockSize = v; persist(); })]),
                ]),
                row([
                  col([label("min seq len"), numberField(state.slaMinSeqLen ?? 8192, v => { state.slaMinSeqLen = Math.round(v); persist(); }, 1024)]),
                  col([label("dense last steps"), numberField(state.slaDenseLastSteps ?? 0, v => { state.slaDenseLastSteps = Math.round(v); persist(); }, 1)]),
                ]),
                checkboxRow("Protect audio (always attend text/cond/audio prefix)", state.slaProtectAudio !== false,
                  v => { state.slaProtectAudio = v; persist(); }),
                checkboxRow("Enabled (node bypass)", state.slaRunEnabled !== false,
                  v => { state.slaRunEnabled = v; persist(); },
                  { title: "Off runs dense attention without removing the node — for a like-for-like baseline." }));
            }

            rows.push(
              col([label("H3 attention forward"), gatedSelect(ATTN_FORWARDS, state.attnForward,
                k => attnForwardBlockedReason(k, turboMode, state.attnBackend),
                v => { state.attnForward = v; persist(); renderLeft(); })]),
              warn((ATTN_FORWARDS.find(a => a.key === state.attnForward) || {}).node));
            const overlap = attnForwardOverlapNote(state.attnForward, state.attnBackend);
            if (overlap) rows.push(hint(overlap));

            if (state.attnForward === "solattn_sag") {
              rows.push(
                row([
                  col([label("tau start"), numberField(state.solSagTauStart ?? 1.3, v => { state.solSagTauStart = v; persist(); }, 0.05)]),
                  col([label("tau end"),   numberField(state.solSagTauEnd ?? 0.8,   v => { state.solSagTauEnd = v; persist(); }, 0.05)]),
                ]),
                row([
                  col([label("curve"), select(["linear", "cosine", "sqrt", "smoothstep"].map(x => ({ value: x, label: x })),
                    state.solSagCurve || "linear", v => { state.solSagCurve = v; persist(); })]),
                  col([label("dense %"), numberField(state.solSagDensePercent ?? 0, v => { state.solSagDensePercent = v; persist(); }, 0.05)]),
                ]),
                row([
                  col([label("min tokens"), numberField(state.solSagMinTokens ?? 4096, v => { state.solSagMinTokens = Math.round(v); persist(); }, 256)]),
                  col([label("thresh"), select(["diag", "exact"].map(x => ({ value: x, label: x })),
                    state.solSagThreshType || "diag", v => { state.solSagThreshType = v; persist(); })]),
                ]),
                col([label("sink conditioning"), select(
                  ["exact_kv", "exact_kv_and_rows", "off"].map(x => ({ value: x, label: x })),
                  state.solSagSinkCond || "exact_kv", v => { state.solSagSinkCond = v; persist(); })]),
                col([label("dense blocks (e.g. 0-2,-1)"), (() => {
                  const i = el("input", { type: "text", style: {
                    width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
                    border: `1px solid ${C.border}`, borderRadius: "6px", padding: "6px",
                    fontSize: "12px", fontFamily: "inherit", outline: "none" } });
                  i.value = state.solSagDenseBlocks || "";
                  i.addEventListener("input", () => { state.solSagDenseBlocks = i.value; persist(); });
                  return i;
                })()]),
                row([
                  col([checkboxRow("int8 qk", !!state.solSagInt8Qk, v => { state.solSagInt8Qk = v; persist(); })]),
                  col([checkboxRow("int8 pv", !!state.solSagInt8Pv, v => { state.solSagInt8Pv = v; persist(); })]),
                ]),
                el("div", { text: ctx.availability?.MiniMaxH3MemoryEfficientSageAttentionPatch
                    ? "Runs on strided views of the fused qkv projection — no q/k/v copies. MemEff Sage is installed ahead of it and adopted as the fallback for calls the sparse kernel can't take."
                    : "Runs on strided views of the fused qkv projection — no q/k/v copies.",
                  style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
              );
            }

            // ── H3-Optimizations (Zironic): backend-preserving VRAM / sparse ──
            rows.push(
              col([label("H3 optimizer (VRAM / sparse)"), gatedSelect(H3_OPTIMIZERS, ctx.rhNow && state.h3Optimizer === "memory_sparse" ? "memory" : state.h3Optimizer || "none",
                k => h3OptimizerBlockedReason(k, turboMode, state.attnBackend, state.attnForward),
                v => { state.h3Optimizer = v; persist(); renderLeft(); })]),
              warn((H3_OPTIMIZERS.find(o => o.key === (state.h3Optimizer || "none")) || {}).node));
            const h3OptNote = h3OptimizerOverlapNote(state.h3Optimizer, state.attnForward);
            if (h3OptNote) rows.push(hint(h3OptNote));
            if (state.h3Optimizer === "memory" || state.h3Optimizer === "memory_sparse") {
              rows.push(
                row([
                  col([label("precision"), select(
                    ["Auto", "BF16", "Preserve native", "Force quant"].map(x => ({ value: x, label: x })),
                    state.h3MemPrecision || "Auto", v => { state.h3MemPrecision = v; persist(); })]),
                  col([label("qkv streaming"), select(
                    ["Auto", "Off", "Forced"].map(x => ({ value: x, label: x })),
                    state.h3MemQkvStreaming || "Auto", v => { state.h3MemQkvStreaming = v; persist(); })]),
                ]),
                checkboxRow("Lower VRAM (slower attention V handling)", !!state.h3MemLowVram,
                  v => { state.h3MemLowVram = v; persist(); },
                  { title: "Two-pass attention V handling — trims peak memory further at a speed cost." }),
                el("div", { text: ctx.availability?.H3MemoryOptimization
                    ? "Wraps the selected dense backend (Sage / Comfy Kitchen / stock) with chunked QKV/MLP/FinalLayer — the backend still runs. This is how to get a memory-efficient CK."
                    : "Requires the H3-Optimizations pack — run install_requirements.",
                  style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }));
            }
            if (state.h3Optimizer === "memory_sparse"
                && !h3OptimizerBlockedReason("memory_sparse", turboMode, state.attnBackend, state.attnForward)) {
              rows.push(
                col([label("video attention budget"), numberField(state.h3SparseBudget ?? 0.15,
                  v => { state.h3SparseBudget = Math.min(1, Math.max(0.01, v)); persist(); }, 0.05)]),
                checkboxRow("Denser early/late steps (>= 50% for first & last 20%)", state.h3SparseDenserEdges !== false,
                  v => { state.h3SparseDenserEdges = v; persist(); }),
                el("div", { text: "Sparse attention changes the result — no budget is lossless for every prompt. 0.15 is the pack default; raise it if motion or prompt adherence degrades. H3 is most sensitive in the early steps.",
                  style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }));
            }
            return rows;
          }));

        const cacheLabel = (BLOCK_CACHES.find(c => c.key === state.blockCache) || {}).label || "None";
        leftPanel.appendChild(accordion("cache", "Block cache",
          state.blockCache === "fbcache"
            ? `${cacheLabel.replace("H3 ", "")} · ${String(state.fbcMode || "").split(" — ")[0].replace("H3 ", "")}`
            : cacheLabel,
          () => {
            const rows = [
              col([label("Block cache"), gatedSelect(BLOCK_CACHES, ctx.rhNow && state.blockCache === "fbcache" ? "none" : state.blockCache,
                k => blockCacheBlockedReason(k, turboMode),
                v => { state.blockCache = v; persist(); renderLeft(); })]),
              warn((BLOCK_CACHES.find(c => c.key === state.blockCache) || {}).node),
            ];
            if (!ctx.rhNow && state.blockCache === "fbcache") {
              const custom = (state.fbcMode || FBC_MODES[1]) === FBC_MODES[3];
              const dim = (f) => { if (!custom) { f.disabled = true; f.style.opacity = "0.4"; } return f; };
              // Same treatment for a row that wraps its input. The node reads NONE of the
              // manual values outside Custom mode — it swaps in the preset's own config
              // wholesale — so anything still live here is the panel telling you it did
              // something it didn't.
              const dimRow = (rowEl) => {
                if (!custom) {
                  rowEl.style.opacity = "0.4";
                  rowEl.querySelectorAll("input, select").forEach(i => { i.disabled = true; });
                }
                return rowEl;
              };
              rows.push(
                col([label("mode"), select(FBC_MODES.map(m => ({ value: m, label: m })),
                  state.fbcMode || FBC_MODES[1], v => { state.fbcMode = v; persist(); renderLeft(); })]),
                row([
                  col([label("threshold"), dim(numberField(state.fbcThreshold ?? 0.10, v => { state.fbcThreshold = v; persist(); }, 0.005))]),
                  col([label("max hits"),  dim(numberField(state.fbcMaxHits ?? 2, v => { state.fbcMaxHits = Math.round(v); persist(); }, 1))]),
                ]),
                row([
                  col([label("start %"), dim(numberField(state.fbcStartPercent ?? 0.10, v => { state.fbcStartPercent = v; persist(); }, 0.01))]),
                  col([label("end %"),   dim(numberField(state.fbcEndPercent ?? 0.95, v => { state.fbcEndPercent = v; persist(); }, 0.01))]),
                ]),
                dimRow(checkboxRow("Temporal guard", !!state.fbcTemporalGuard, v => { state.fbcTemporalGuard = v; persist(); })),
                custom ? null : el("div", { text: "The three named presets carry their own calibration — every value above, Temporal guard included, applies only in Custom mode.",
                  style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
              );
            }
            return rows;
          }));

        leftPanel.appendChild(accordion("spectrum", "Spectrum", state.useSpectrum ? "ON" : "OFF", () => {
          const rows = [
            checkboxRow("Spectrum (forecast whole steps)", !!state.useSpectrum,
              v => { state.useSpectrum = v; persist(); renderLeft(); }),
            warn(state.useSpectrum ? "SpectrumApplyMiniMaxH3" : null),
          ];
          if (state.useSpectrum) {
            const n = (v, set, step = 0.05) => numberField(v, x => { set(x); persist(); }, step);
            rows.push(
              row([
                col([label("blend weight"), n(state.specBlendWeight ?? 0.5, v => state.specBlendWeight = v)]),
                col([label("degree"),       n(state.specDegree ?? 1, v => state.specDegree = Math.round(v), 1)]),
              ]),
              row([
                col([label("ridge lambda"), n(state.specRidgeLambda ?? 0.1, v => state.specRidgeLambda = v)]),
                col([label("window size"),  n(state.specWindowSize ?? 2.0, v => state.specWindowSize = v, 0.25)]),
              ]),
              row([
                col([label("flex window"),  n(state.specFlexWindow ?? 0.75, v => state.specFlexWindow = v)]),
                col([label("max history"),  n(state.specMaxHistory ?? 8, v => state.specMaxHistory = Math.round(v), 1)]),
              ]),
              row([
                col([label("warmup steps"), n(state.specWarmupSteps ?? 1, v => state.specWarmupSteps = Math.round(v), 1)]),
                col([label("tail steps"),   n(state.specTailSteps ?? 1, v => state.specTailSteps = Math.round(v), 1)]),
              ]),
              col([label("history storage"), select(
                [{ value: "system_ram", label: "system_ram" }, { value: "vram", label: "vram" }],
                state.specHistoryStore || "system_ram", v => { state.specHistoryStore = v; persist(); })]),
              el("div", { text: "Skips whole sampling steps by extrapolating the latent — a different axis from the block cache above, so the two combine.",
                style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
            );
          }
          return rows;
        }));

        leftPanel.appendChild(accordion("patches", "Model patches",
          [state.useFusedModulation && "Fused Mod",
           state.useTorchPatch !== false && "Torch",
           state.useTorchPatch !== false && state.fp16Accum !== false && "fp16"].filter(Boolean).join(" + ") || "OFF",
          () => [
            checkboxRow("Fused Modulation (AdaLN + gated residual)", !!state.useFusedModulation,
              v => { state.useFusedModulation = v; persist(); renderLeft(); },
              { title: "Patches blocks[i].forward — a layer nothing else here uses, so it stacks with every option above." }),
            warn(state.useFusedModulation ? "MiniMaxH3FusedModulation" : null),
            checkboxRow("Torch settings patch", state.useTorchPatch !== false,
              v => { state.useTorchPatch = v; persist(); renderLeft(); }),
            state.useTorchPatch !== false
              ? checkboxRow("fp16 accumulation", state.fp16Accum !== false, v => { state.fp16Accum = v; persist(); })
              : null,
          ]));

        // Deblur and Upscale share one accordion because they run back to back on the same
        // frames, but they are independent settings: either can be None. Deblur is listed
        // first because that is the order they execute in.
        const deblurNow = state.deblurStrength || "none";
        const upNow = (UPSCALE_MODES.find(m => m.key === state.upscaleMode) || {}).label || "None";
        leftPanel.appendChild(accordion("upscale", "Upscale",
          deblurNow === "none" ? upNow : `Deblur ${deblurNow} → ${upNow}`,
          () => [
            col([labelHelp("Deblur (before upscale)", "Sharpens soft or motion-blurred frames at "
              + "the clip's own resolution — it never changes the size. Runs before whichever "
              + "upscale is set below, and works with Upscale set to None."), select(
              [{ value: "none", label: "None" }, ...["Low", "Medium", "High", "Ultra"].map(t =>
                ({ value: t.toUpperCase(), label: t, disabled: !!needNodes("TJ_RTXDeblur") }))],
              deblurNow, v => { state.deblurStrength = v; persist(); renderLeft(); })]),
            // a saved strength stays selectable so it can be set back to None
            needNodes("TJ_RTXDeblur") && deblurNow === "none"
              ? el("div", { text: needNodes("TJ_RTXDeblur"), style: { fontSize: "10px", color: C.warn } }) : null,
            deblurNow !== "none" && !ctx.availability?.TJ_RTXDeblur
              ? el("div", { html: "⚠ <code>TJ_RTXDeblur</code> not installed — restart ComfyUI after updating this pack.",
                  style: { fontSize: "10px", color: C.warn, lineHeight: "1.5" } })
              : null,
            col([label("Upscale"), select(UPSCALE_MODES.map(m => {
                const why = ctx.rhNow && ["recavsr", "taomate"].includes(m.key) ? RH_NA : upscaleNeed(m.key);
                return { value: m.key, disabled: !!why, label: why ? `${m.label} — ${why}` : m.label };
              }), ctx.rhNow && ["recavsr", "taomate"].includes(state.upscaleMode) ? "none" : state.upscaleMode, v => { state.upscaleMode = v; persist(); renderLeft(); })]),
            state.upscaleMode === "rtx" ? col([
              col([label("Quality"), select(["LOW","MEDIUM","HIGH","ULTRA"].map(q => ({ value: q, label: q })),
                state.rtxQuality || "ULTRA", v => { state.rtxQuality = v; persist(); })]),
              ...(() => {
                // Same 4 size-input modes as LTX Upscale's own RTX VSR panel — see
                // computeRtxTarget in core_minimax.js for what each one does.
                const MODES = [["scale", "Scale (×)"], ["short", "Short"], ["long", "Long"], ["wh", "W×H"]];
                const modeNow = state.rtxSizeMode || "scale";
                const modeRow = el("div", { style: { display: "flex", gap: "4px" } },
                  MODES.map(([k, lbl]) => {
                    const active = k === modeNow;
                    const b = el("button", { type: "button", text: lbl, style: {
                      cursor: "pointer", fontFamily: "inherit", fontSize: "10px", padding: "4px 9px",
                      borderRadius: "5px", fontWeight: active ? "700" : "400",
                      background: active ? BRAND : C.bg2, color: "#fff",
                      border: `1px solid ${active ? BRAND : C.border}`,
                    }});
                    b.addEventListener("click", () => { state.rtxSizeMode = k; persist(); renderLeft(); });
                    return b;
                  }));
                const out = [col([label("Size"), modeRow])];
                if (modeNow === "scale") {
                  out.push(col([label("Scale (×)"), numberField(state.rtxScale ?? 2,
                    v => { state.rtxScale = Math.max(1, v); persist(); }, 0.5)]));
                } else if (modeNow === "short" || modeNow === "long") {
                  const key = modeNow === "short" ? "rtxShort" : "rtxLong";
                  out.push(col([label(`${modeNow === "short" ? "Short" : "Long"} side (px)`),
                    numberField(state[key] ?? (modeNow === "short" ? 1080 : 1920),
                      v => { state[key] = Math.max(8, Math.round(v)); persist(); }, 8)]));
                } else {
                  out.push(row([
                    col([label("Width"), numberField(state.rtxW ?? 1920,
                      v => { state.rtxW = Math.max(8, Math.round(v)); persist(); }, 8)]),
                    col([label("Height"), numberField(state.rtxH ?? 1080,
                      v => { state.rtxH = Math.max(8, Math.round(v)); persist(); }, 8)]),
                  ]));
                  out.push(col([label("Crop anchor"), select(
                    ["center", "left", "right", "top", "bottom"].map(a => ({ value: a, label: a[0].toUpperCase() + a.slice(1) })),
                    state.rtxCropAnchor || "center", v => { state.rtxCropAnchor = v; persist(); })]));
                }
                return out;
              })(),
            ]) : null,
            // FlashVSR (lihaoyun6/ComfyUI-FlashVSR-Ultra-Fast) — only 8 fields are exposed;
            // the rest of FlashVSRInitPipe/FlashVSRNodeAdv is fixed at the shipped API
            // workflow's own values (see buildFlashVSR in graph_builder_minimax.js).
            state.upscaleMode === "flashvsr" ? col([
              row([
                col([label("Model"), select(FLASHVSR_MODELS.map(m => ({ value: m, label: m })),
                  state.flashvsrModel || "FlashVSR-v1.1", v => { state.flashvsrModel = v; persist(); })]),
                col([label("Mode"), select(FLASHVSR_MODES.map(m => ({ value: m, label: m })),
                  state.flashvsrMode || "tiny", v => { state.flashvsrMode = v; persist(); })]),
              ]),
              row([
                col([label("Scale (×)"), numberField(state.flashvsrScale ?? 2,
                  // FlashVSRNodeAdv's own `scale` is an INT combo, 2-4 only.
                  v => { state.flashvsrScale = Math.min(4, Math.max(2, Math.round(v))); persist(); }, 1)]),
                col([labelHelp("Tile size", "Set for a 16GB card at 2× — 384px tiles measured "
                  + "~7m30s per clip. 3× is possible by dropping this to 256px, measured ~18min "
                  + "per clip. A larger tile uses more VRAM; a smaller one trades VRAM for time."),
                  numberField(state.flashvsrTileSize ?? 384,
                    // FlashVSRNodeAdv's own range: 32-1024, step 32.
                    v => { state.flashvsrTileSize = Math.min(1024, Math.max(32, Math.round(v))); persist(); }, 32)]),
              ]),
              row([
                col([label("Tile overlap"), numberField(state.flashvsrTileOverlap ?? 32,
                  // FlashVSRNodeAdv's own range: 8-512, step 8.
                  v => { state.flashvsrTileOverlap = Math.min(512, Math.max(8, Math.round(v))); persist(); }, 8)]),
                col([label("Seed"), numberField(state.flashvsrSeed ?? 42,
                  v => { state.flashvsrSeed = v; persist(); }, 1)]),
              ]),
              row([
                col([label("Seed control"), select(
                  [{ value: "randomize", label: "Random" }, { value: "fixed", label: "Fixed" },
                   { value: "increment", label: "+1" }, { value: "decrement", label: "-1" }],
                  state.flashvsrSeedMode || "fixed", v => { state.flashvsrSeedMode = v; persist(); })]),
              ]),
              checkboxRow("Color fix", state.flashvsrColorFix !== false,
                v => { state.flashvsrColorFix = v; persist(); }),
              el("div", { text: `Currently set for a 16GB card at ${state.flashvsrScale ?? 2}× / `
                  + `${state.flashvsrTileSize ?? 384}px tiles — the shipped default (2× / 384px) `
                  + `measured ~7m30s per clip; 3× (tile 256px) measured ~18min. No live preview `
                  + `during this pass — the preview box shows a waiting banner instead.`,
                style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
              !ctx.availability?.FlashVSRNodeAdv ? el("div", {
                html: "⚠ <code>FlashVSRInitPipe</code>/<code>FlashVSRNodeAdv</code> not installed "
                  + "— install ComfyUI-FlashVSR-Ultra-Fast and restart ComfyUI.",
                style: { fontSize: "10px", color: C.warn, lineHeight: "1.5" } }) : null,
            ]) : null,
            // ReCaVSR / RelayVSR — all their options (the model files are in Settings → UpScale Model)
            ((!ctx.rhNow && ["recavsr", "taomate"].includes(state.upscaleMode)) || state.upscaleMode === "relayvsr")
              ? col(vsrOptionRows(state.upscaleMode)) : null,
            // Only meaningful once deblur or upscale is actually doing something — off it
            // just saves the final clip, on it saves the raw decode as a second file too.
            (deblurNow !== "none" || state.upscaleMode !== "none")
              ? checkboxRow("Also save the clip before deblur / upscale",
                  !!state.saveUnprocessed,
                  v => { state.saveUnprocessed = v; persist(); },
                  { title: "Keeps the un-processed clip as a separate `_raw` file in the gallery. It never joins a stitch or the last-frame chain." })
              : null,
          ]));

        leftPanel.appendChild(accordion("continuity", "Continuity",
          (contModes.find(m => m.key === contNow()) || {}).label || "None",
          () => {
            const contHint = (contModes.find(m => m.key === contNow()) || {}).hint || "";
            const rows = [
              col([labelHelp("Continuity between clips",
                  [contHint, "One prompt renders one clip. To make a longer piece that holds together, split the brief into shots — each shot becomes a clip and continuity carries the look forward."]
                    .filter(Boolean).join("\n\n")),
                select(
                contModes.map(m => {
                    const why = (ctx.rhNow && m.key === "onetake" ? RH_NA : "") || (m.disabled && m.reason) || (m.key === "onetake" ? needNodes("TJ_H3_LatentContinuation") : "");
                    return { value: m.key, disabled: !!why, label: why ? `${m.label} — ${why}` : m.label };
                  }),
                contNow(), v => { state.continuityMode = v; persist(); renderLeft(); })]),
            ];
            if (contNow() === "onetake") {
              if (!ctx.availability?.TJ_H3_LatentContinuation) rows.push(el("div", {
                html: "⚠ <code>TJ_H3_LatentContinuation</code> not installed — update the TJ_NODE pack, or switch Continuity to something else.",
                style: { fontSize: "10px", color: C.warn, lineHeight: "1.5", marginTop: "4px" } }));
              // The explanations are tooltips on the checkbox and its text, not paragraphs under them.
              rows.push(
                checkboxRow("Write prompts with the One-Take rules (Prompt Write / Refine)", !!state.oneTakeLlm,
                  v => { state.oneTakeLlm = v; persist(); renderLeft(); },
                  { title: "On: the LLM follows the ONE_TAKE guide - one [Shot 1] per clip, the end state of each clip copied into the start of the next, fast actions finished 1.7 s before a clip ends. Extra [Shot N] in a result are folded into [Shot 1]; broken seams are flagged in the review.\nOff: prompts are written as usual.\nA prompt that says \"원테이크\" / \"one take\" turns this on by itself." }),
                checkboxRow("Lock the whole audio stream (with Latent Continuation)", !!state.oneTakeLockAudio,
                  v => { state.oneTakeLockAudio = v; persist(); }),
                checkboxRow("Auto-stitch into one clip when the run finishes (overlap trimmed)",
                  state.oneTakeAutoStitch !== false, v => { state.oneTakeAutoStitch = v; persist(); renderLeft(); },
                  { title: "On: the stitched result (overlap trimmed) is what lands in the Gallery. Per-clip files and checkpoints stay on disk too, for resuming a stopped run.\nOff: clips stay separate, same as any other run; nothing gets auto-combined." }),
              );
              if (state.oneTakeAutoStitch !== false) rows.push(
                checkboxRow("Replace with Audio Lock source (skip generated audio)",
                  !!state.oneTakeAudioOverride, v => { state.oneTakeAudioOverride = v; persist(); },
                  { disabled: !state.audioLock || !state.lockAudioFile,
                    title: "The stitched result's audio track is swapped for the locked source file itself (trimmed to match), instead of the model's generated audio.\nNeeds Audio Lock on with a file selected." }),
              );
            }
            return rows;
          }));

        // H3 treats a reference track as a reference and writes new audio over it.
        // Locking pins the real thing into the latent instead, which is what lip-sync
        // and music videos need.
        leftPanel.appendChild(accordion("audiolock", "Audio lock",
          ctx.rhNow ? RH_NA : state.audioLock
            ? (state.lockAudioFile ? String(state.lockAudioFile).split(/[\\/]/).pop() : "ON")
            : "OFF",
          () => {
            if (ctx.rhNow) return [el("div", {
              text: `${RH_NA}. 저장해 둔 설정은 그대로이며, 로컬로 바꾸면 다시 적용됩니다.`,
              style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } })];
            if (!lockAvailable) return [el("div", {
              html: "⚠ <code>TJ_H3_AudioLock</code> not installed — audio lock unavailable. It ships with <b>TJ_NODE</b>.",
              style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } })];
            const rows = [
              checkboxRow("Lock audio (keep the source track)", !!state.audioLock,
                v => { state.audioLock = v; persist(); renderLeft(); }),
            ];
            if (!state.audioLock) return rows;
            rows.push(col([label("Audio file"), audioFilePicker()]));
            if (!hasTrim) rows.push(el("div", {
              html: "⚠ <code>TrimAudioDuration</code> missing — every clip would lock onto the start of the track. Install it, or keep this to a single clip.",
              style: { fontSize: "10px", color: C.warn, lineHeight: "1.5" } }));
            rows.push(
              row([
                col([label("Mode"), select([
                  { value: "lock",  label: "Lock — source as-is" },
                  { value: "remix", label: "Remix — partly kept" },
                ], state.audioLockMode || "lock", v => { state.audioLockMode = v; persist(); renderLeft(); })]),
                ...(state.audioLockMode === "remix" ? [
                  col([label("Strength"), numberField(state.audioLockStrength ?? 0.5,
                    v => { state.audioLockStrength = Math.min(1, Math.max(0, v)); persist(); }, 0.05)]),
                ] : []),
              ]),
              col([label("Fit"), select([
                { value: "pad_silence",  label: "Pad silence" },
                { value: "loop",         label: "Loop" },
                { value: "stretch_none", label: "None (pad + warn)" },
              ], state.audioLockFit || "pad_silence", v => { state.audioLockFit = v; persist(); })]),
              el("div", { text: "The saved video uses the source audio directly — no codec round trip.",
                style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
            );
            return rows;
          }));

        // No Output panel here: "Free VRAM between clips" is the same setting as the one
        // in Settings → Output → Relay, which also round-trips through the server config
        // so a new node inherits it. Two checkboxes for one value is just a way to end up
        // wondering which one won.

        // Last in the scrolling column, directly above the pinned Seed/Generate block:
        // steps change per run far more often than the rest of the sampler config, which
        // stays in Settings, so this sits where the eye lands right before pressing
        // Generate. A turbo schedule supplies its own count, so the field goes read-only
        // rather than sitting there looking editable while something else decides.
        const turboNow = effectiveTurbo(state, ctx.availability).mode;

        // Sampler / scheduler / sigma shift moved here from the Settings modal: they are
        // read together with Steps when judging a run, and having half the sampler config
        // behind a modal meant switching between the two to change one thing. Collapsed by
        // default — the summary line carries the values, so the column still reads as a
        // status list without expanding it.
        leftPanel.appendChild(accordion("sampling", "Sampling",
          `${state.sampler || "er_sde"} · ${state.scheduler || "simple"}`,
          () => [
            row([
              col([label("Sampler"), select(ksList("samplers", SAMPLERS, state.sampler).map(x => ({ value: x, label: x })),
                state.sampler || "er_sde", v => { state.sampler = v; persist(); renderLeft(); })]),
              col([label("Scheduler"), select(ksList("schedulers", SCHEDULERS, state.scheduler).map(x => ({ value: x, label: x })),
                state.scheduler || "simple", v => { state.scheduler = v; persist(); renderLeft(); })]),
            ]),
            col([label("Denoise"), numberField(state.denoise ?? 1.0,
              v => { state.denoise = v; persist(); }, 0.05)]),
            row([
              col([label("shift_video"), numberField(state.shiftVideo ?? 12,
                v => { state.shiftVideo = v; persist(); }, 0.5)]),
              col([label("shift_audio"), numberField(state.shiftAudio ?? 3,
                v => { state.shiftAudio = v; persist(); }, 0.5)]),
            ]),
            el("div", { text: turboNow === "pdd"
                ? "PDD pins the sampler to euler and the shift to 12/3 — its heads were trained on that grid, so these are ignored for this run."
                : "Sigma shift feeds MiniMaxH3SigmaShift.",
              style: { fontSize: "10px", color: C.muted, lineHeight: "1.5" } }),
          ]));

        leftPanel.appendChild(accordion("steps", "Steps",
          turboNow === "none" ? String(state.steps ?? 20) : `${effectiveSteps(state, ctx.availability)} (turbo)`,
          () => [
          (() => {
            const f = numberField(state.steps ?? 20,
              v => { state.steps = Math.max(1, Math.round(v)); persist(); }, 1);
            if (turboNow !== "none") { f.disabled = true; f.style.opacity = "0.4"; }
            return f;
          })(),
        ], turboNow === "none"
          ? "Used as-is."
          : `Turbo is on — ${effectiveSteps(state, ctx.availability)} steps from the Turbo section are used instead.`));

        useBottomWrap(seedGenWrap);
        leftPanel.scrollTop = prevScroll;
      }

      function mountLoraPanel() {
        const wrap = el("div");
        function render() {
          clear(wrap);
          const loras = state.loras || [];
          // Live count, updated in place — picking a file must not tear the panel down
          // and wipe what the user typed into the search box.
          const countEl = label("");
          const refreshCount = () => {
            const on = loras.filter(l => l.enabled !== false && l.name && l.name !== "none").length;
            countEl.textContent = `LoRA (${on}/${loras.length} on)`;
          };
          refreshCount();

          // LoRAs dropped into the folder after the page loaded are invisible until the
          // list is asked for again, so offer that here rather than making it a reload.
          const reload = el("button", { type: "button", text: "⟳", title: "Rescan the LoRA folder", style: {
            flexShrink: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "11px",
            padding: "1px 7px", borderRadius: "5px",
            background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
          }});
          reload.addEventListener("click", async () => {
            reload.disabled = true; reload.textContent = "…";
            try {
              const before = (ctx.availableModels?.loras || []).length;
              ctx.availableModels = await getModels();
              const after = (ctx.availableModels?.loras || []).length;
              showPopup(after === before ? `LoRA list refreshed — ${after} found.`
                                         : `LoRA list refreshed — ${after} found (${after - before > 0 ? "+" : ""}${after - before}).`, false);
            } catch { showPopup("Could not refresh the model list.", true); }
            reload.disabled = false; reload.textContent = "⟳";
            render();
          });

          const head0 = el("div", { style: { display: "flex", alignItems: "center", gap: "6px" } });
          head0.append(countEl, el("div", { style: { flex: "1" } }), reload);
          const kids = [head0];
          const all = ["none", ...((ctx.availableModels?.loras) || []).filter(x => x !== "none")];
          loras.forEach((l, i) => {
            const off = l.enabled === false;
            const card = el("div", { style: {
              border: `1px solid ${off ? C.dim : C.border}`, borderRadius: "6px",
              padding: "6px", display: "flex", flexDirection: "column", gap: "5px",
              opacity: off ? "0.55" : "1",
            }});

            // ON/OFF, then the file, then what it needs typed into the prompt.
            const head = el("div", { style: { display: "flex", alignItems: "center", gap: "5px" } });
            const tog = el("button", { type: "button", text: off ? "OFF" : "ON", style: {
              flexShrink: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "10px",
              padding: "3px 9px", borderRadius: "10px", border: "none", fontWeight: "700",
              background: off ? "#444" : BRAND, color: "#fff",
            }});
            tog.title = off ? "Switched off — neither the weights nor its trigger words are used"
                            : "Switched on";
            tog.addEventListener("click", () => { l.enabled = off; persist(); render(); });

            const del = el("button", { type: "button", text: "✕", title: "Remove", style: {
              flexShrink: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "11px",
              background: "transparent", color: C.err, border: "none", padding: "2px 4px",
            }});
            del.addEventListener("click", () => { state.loras.splice(i, 1); persist(); render(); });

            const strWrap = el("div", { style: { flexShrink: "0", width: "62px" } });
            strWrap.appendChild(numberField(l.strength ?? 1.0,
              v => { l.strength = v; persist(); }, 0.05));

            head.append(tog, el("div", { style: { flex: "1" } }), strWrap, del);

            const tw = el("input", { type: "text", placeholder: "Trigger word…", style: {
              width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
              border: `1px solid ${C.border}`, borderRadius: "4px", padding: "4px 6px",
              fontSize: "11px", fontFamily: "inherit", outline: "none",
            }});
            tw.value = l.triggerWord || "";
            tw.title = "Added to every clip's prompt while this LoRA is on";
            tw.addEventListener("input", () => { l.triggerWord = tw.value; persist(); });

            // Searchable — a LoRA folder is far too long to scroll through.
            const sel = loraSelect(all, l.name || "none", async v => {
              const prev = l.name;
              l.name = v; persist();
              if (v && v !== "none") {
                // a different file means different words — never keep the old ones
                if (v !== prev) { l.triggerWord = ""; tw.value = ""; }
                if (!l.triggerWord) {
                  tw.placeholder = "Loading…";
                  try {
                    const d = await getLoraTriggers(v);
                    if (d.ok && d.triggers?.length) {
                      l.triggerWord = d.triggers.join(", "); tw.value = l.triggerWord; persist();
                    }
                  } catch {}
                  tw.placeholder = "Trigger word…";
                }
              } else { l.triggerWord = ""; tw.value = ""; persist(); }
              refreshCount();   // in place — rebuilding here would wipe the search box
            });

            card.append(head, sel.el, tw);
            kids.push(card);
          });
          const add = el("button", { type: "button", text: "+ Add LoRA", style: {
            width: "100%", cursor: "pointer", fontFamily: "inherit", fontSize: "11px",
            padding: "6px", borderRadius: "6px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
          }});
          add.addEventListener("click", () => {
            if (!state.loras) state.loras = [];
            if (state.loras.length >= 4) { showPopup("4 LoRAs max.", true); return; }
            state.loras.push({ name: "none", strength: 1.0, triggerWord: "", enabled: true });
            persist(); render();
          });
          kids.push(add);
          wrap.appendChild(panel(kids));
        }
        render();
        return wrap;
      }

      // Image Generator's own LoRA list — same dynamic add/remove/toggle/trigger-word
      // shape as mountLoraPanel() above, just keyed to state.imgLoras instead of
      // state.loras so the two modes' LoRA stacks never collide.
      function mountImgLoraPanel() {
        const wrap = el("div");
        function render() {
          clear(wrap);
          const loras = state.imgLoras || (state.imgLoras = []);
          const countEl = label("");
          const refreshCount = () => {
            const on = loras.filter(l => l.enabled !== false && l.name && l.name !== "none").length;
            countEl.textContent = `LoRA (${on}/${loras.length} on)`;
          };
          refreshCount();

          const reload = el("button", { type: "button", text: "⟳", title: "Rescan the LoRA folder", style: {
            flexShrink: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "11px",
            padding: "1px 7px", borderRadius: "5px",
            background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
          }});
          reload.addEventListener("click", async () => {
            reload.disabled = true; reload.textContent = "…";
            try {
              const before = (ctx.availableModels?.loras || []).length;
              ctx.availableModels = await getModels();
              const after = (ctx.availableModels?.loras || []).length;
              showPopup(after === before ? `LoRA list refreshed — ${after} found.`
                                         : `LoRA list refreshed — ${after} found (${after - before > 0 ? "+" : ""}${after - before}).`, false);
            } catch { showPopup("Could not refresh the model list.", true); }
            reload.disabled = false; reload.textContent = "⟳";
            render();
          });

          const head0 = el("div", { style: { display: "flex", alignItems: "center", gap: "6px" } });
          head0.append(countEl, el("div", { style: { flex: "1" } }), reload);
          const kids = [head0];
          const all = ["none", ...((ctx.availableModels?.loras) || []).filter(x => x !== "none")];
          loras.forEach((l, i) => {
            const off = l.enabled === false;
            const card = el("div", { style: {
              border: `1px solid ${off ? C.dim : C.border}`, borderRadius: "6px",
              padding: "6px", display: "flex", flexDirection: "column", gap: "5px",
              opacity: off ? "0.55" : "1",
            }});
            const head = el("div", { style: { display: "flex", alignItems: "center", gap: "5px" } });
            const tog = el("button", { type: "button", text: off ? "OFF" : "ON", style: {
              flexShrink: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "10px",
              padding: "3px 9px", borderRadius: "10px", border: "none", fontWeight: "700",
              background: off ? "#444" : BRAND, color: "#fff",
            }});
            tog.title = off ? "Switched off — neither the weights nor its trigger words are used" : "Switched on";
            tog.addEventListener("click", () => { l.enabled = off; persist(); render(); });

            const del = el("button", { type: "button", text: "✕", title: "Remove", style: {
              flexShrink: "0", cursor: "pointer", fontFamily: "inherit", fontSize: "11px",
              background: "transparent", color: C.err, border: "none", padding: "2px 4px",
            }});
            del.addEventListener("click", () => { state.imgLoras.splice(i, 1); persist(); render(); });

            const strWrap = el("div", { style: { flexShrink: "0", width: "62px" } });
            strWrap.appendChild(numberField(l.strength ?? 1.0, v => { l.strength = v; persist(); }, 0.05));
            head.append(tog, el("div", { style: { flex: "1" } }), strWrap, del);

            const tw = el("input", { type: "text", placeholder: "Trigger word…", style: {
              width: "100%", boxSizing: "border-box", background: C.bg2, color: C.text,
              border: `1px solid ${C.border}`, borderRadius: "4px", padding: "4px 6px",
              fontSize: "11px", fontFamily: "inherit", outline: "none",
            }});
            tw.value = l.triggerWord || "";
            tw.title = "Added to the image prompt while this LoRA is on";
            tw.addEventListener("input", () => { l.triggerWord = tw.value; persist(); });

            const sel = loraSelect(all, l.name || "none", async v => {
              const prev = l.name;
              l.name = v; persist();
              if (v && v !== "none") {
                if (v !== prev) { l.triggerWord = ""; tw.value = ""; }
                if (!l.triggerWord) {
                  tw.placeholder = "Loading…";
                  try {
                    const d = await getLoraTriggers(v);
                    if (d.ok && d.triggers?.length) { l.triggerWord = d.triggers.join(", "); tw.value = l.triggerWord; persist(); }
                  } catch {}
                  tw.placeholder = "Trigger word…";
                }
              } else { l.triggerWord = ""; tw.value = ""; persist(); }
              refreshCount();
            });

            card.append(head, sel.el, tw);
            kids.push(card);
          });
          const add = el("button", { type: "button", text: "+ Add LoRA", style: {
            width: "100%", cursor: "pointer", fontFamily: "inherit", fontSize: "11px",
            padding: "6px", borderRadius: "6px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
          }});
          add.addEventListener("click", () => {
            if (state.imgLoras.length >= 4) { showPopup("4 LoRAs max.", true); return; }
            state.imgLoras.push({ name: "none", strength: 1.0, triggerWord: "", enabled: true });
            persist(); render();
          });
          kids.push(add);
          wrap.appendChild(panel(kids));
        }
        render();
        return wrap;
      }

      // ══ SEED + GENERATE ═════════════════════════════════════════════════════
      const seedInput = numberField(state.seed, v => { state.seed = v; persist(); }, 1);
      const seedModeDD = select(
        [{ value: "randomize", label: "Random" }, { value: "fixed", label: "Fixed" },
         { value: "increment", label: "+1" }, { value: "decrement", label: "-1" }],
        state.seedMode, v => { state.seedMode = v; persist(); });
      const seedGenWrap = el("div", { style: { display: "flex", flexDirection: "column", gap: "4px", paddingTop: "6px", flexShrink: "0", borderTop: `1px solid ${C.border}` } });
      // Film Grain switch (same as the image nodes), above Camera; Image Generator T2I / R2I only — its options show only while it is on
      const grainCtl = createGrainControl(state, { persist, visible: () => state.generationMode === "imagegen" && state.imageGenMode !== "charsheet" });
      // CodecOPSD (Reference video only): drops repeated reference tokens, so every step is shorter. Its settings show while it is on.
      const codecCtl = (() => {
        const opts = el("div", { style: { display: "none", flexDirection: "column", gap: "4px", padding: "6px", background: C.bg2, border: `1px solid ${C.border}`, borderRadius: "6px" } });
        const set = (patch) => { state.codecOpsd = { ...codecOf(state), ...patch }; persist(); refresh(); };
        const btn = iconSwitch("codec", "CodecOPSD", () => set({ on: !codecOf(state).on }));
        let drawn = "";
        function refresh() {
          const known = ctx.availability && Object.keys(ctx.availability).length;
          const show = state.generationMode === "reference";
          const why = ctx.rhNow ? RH_NA : known && !codecAvailable(ctx.availability) ? needNodes(...CODEC_NODES) || "CodecOPSD is not installed" : codecBlocked(state);
          const c = codecOf(state), on = c.on && !why;
          btn.set({ on, usable: !why, show, title: why ? `CodecOPSD: ${why}`
            : `CodecOPSD: ${on ? "ON" : "OFF"}. Skips repeated reference data: 10–15% faster with 3 reference images. Best with the pika 5+1 setup; hand motion and small details can change. Non-commercial license.` });
          opts.style.display = on && show ? "flex" : "none";
          const all = ["none", ...((ctx.availableModels?.loras) || []).filter(x => /codecopsd/i.test(x) && !/image/i.test(x.split(/[\\/]/).pop()))];
          if (c.lora && !all.includes(c.lora)) all.push(c.lora);
          const sig = JSON.stringify([all, c.lora, c.strength]);
          if (!on || sig === drawn) return;
          drawn = sig;
          clear(opts);
          opts.append(row([
            col([label("CodecOPSD LoRA"), loraSelect(all, c.lora || "none", v => { state.codecLora = v === "none" ? "" : v; rememberLora({ codec_lora: state.codecLora }); set({ lora: state.codecLora }); }).el]),
            el("div", { style: { flex: "0 0 62px" } }, [label("Strength"), numberField(c.strength, v => { state.codecOpsd = { ...codecOf(state), strength: v }; persist(); }, 0.05)]),
          ]));
          if (!c.lora) opts.append(el("div", { text: "⚠ Not used yet: pick the CodecOPSD LoRA (codecopsd_minimax_h3_ref2va).", style: { fontSize: "10px", color: C.warn } }));
        }
        return { el: btn.el, opts, refresh };
      })();
      // Turbo: off = None in the Turbo panel, on = the turbo that was picked there last
      const turboCtl = (() => {
        const NAME = { pdd: "Turbo LoRA (Basic)", anyflow2: "AnyFlow2" };
        const btn = iconSwitch("turbo", "Turbo", () => {
          const v = NAME[state.turboMode] ? "none" : state.turboLast;
          state.turboMode = v; rememberLora({ turbo_mode: v }); persist(); renderLeft(); refresh();
        });
        function refresh() {
          const on = !!NAME[state.turboMode];
          if (on) state.turboLast = state.turboMode;
          const last = NAME[state.turboLast];
          btn.set({ on, usable: on || !!last, show: ["t2v", "firstlast", "reference"].includes(state.generationMode),
            title: on || last ? `Turbo: ${on ? "ON" : "OFF"} (${last || NAME[state.turboMode]}). Settings are in the Turbo panel.` : "Turbo: pick one in the Turbo panel first." });
        }
        return { el: btn.el, refresh };
      })();
      const syncStrip = () => { grainCtl.refresh(); codecCtl.refresh(); turboCtl.refresh(); };
      syncStrip(); setInterval(syncStrip, 400);
      seedGenWrap.appendChild(switchStrip(grainCtl, cameraCtl, turboCtl, codecCtl));   // greyed out in the modes they do not work in
      seedGenWrap.appendChild(panel([row([col([label("SEED"), seedInput]), col([label("MODE"), seedModeDD])])]));

      // Every mode shares one fixed bottom slot in leftOuter — normally seedGenWrap
      // (Seed/Mode + Generate/Stop), but Postprocess swaps in ppPreviewWrap instead (no
      // seed/mode, a preview-range + Preview button in their place). Whichever wrap isn't
      // wanted this render has to be explicitly detached first, since appendChild alone
      // only guarantees the WANTED one ends up attached — the other stays put if it was
      // never removed, and both would show at once.
      function useBottomWrap(wrap) {
        if (seedGenWrap.parentNode && seedGenWrap !== wrap) seedGenWrap.parentNode.removeChild(seedGenWrap);
        if (ppPreviewWrap.parentNode && ppPreviewWrap !== wrap) ppPreviewWrap.parentNode.removeChild(ppPreviewWrap);
        leftOuter.appendChild(wrap);
        wrap.insertBefore(backendBox, wrap.lastElementChild);   // the one backend toggle sits above whichever Generate shows
        wrap.insertBefore(queueListBtn, wrap.lastElementChild);   // queue button sits between the switch and Generate
        // Default hidden every time — only Image Generator's own render (t2i/ref2i) turns
        // it back on, right after calling this. Without this reset it stayed visible after
        // switching away from Image Generator into any other mode (video modes included).
        imgPreviewBtn.style.display = "none";
      }

      const genBtn = button("▶ Generate", null, "primary");
      genBtn.style.cssText += "width:100%;padding:11px;font-size:13px;";
      // /interrupt is global — it kills whatever ComfyUI is CURRENTLY executing, with no
      // idea which session queued it. If something else cut in line (see the queue-watch
      // warning above), this node's own clip might not even be the thing running yet, and
      // Stop would silently interrupt someone else's generation instead. Check before
      // firing it, and only bother the user with a confirm when it actually looks like
      // that's about to happen.
      async function isOurClipCurrentlyRunning() {
        try {
          const r = await api.fetchApi("/queue");
          const d = await r.json();
          const running = d.queue_running || [];
          if (!running.length) return true;   // nothing running — Stop is a no-op either way
          const key = previewNodeKey(self.id);
          return running.some(item => item[2] && Object.prototype.hasOwnProperty.call(item[2], key));
        } catch { return true; }   // couldn't check — don't block the user over that
      }
      const stopBtn = button("■ Stop", async () => {
        if (rhBusy()) { stopRequested = true; await rhCancel(); setStatus("Stopping…"); return; }
        if (!(await isOurClipCurrentlyRunning())) {
          const proceed = window.confirm(
            "What's currently running on the ComfyUI server doesn't look like this node's own clip "
            + "— it looks like something else got queued ahead of it.\n\n"
            + "Stop will interrupt whatever IS running right now, which may belong to a different "
            + "generation. Continue anyway?");
          if (!proceed) return;
        }
        stopRequested = true;
        await rhCancel();
        await interrupt();
        setStatus("Stopping after the current clip…");
      });
      stopBtn.style.flexShrink = "0";
      // Offered for any run, any clip count: runGeneration() freezes the whole panel into
      // its own snapshot (`rs`) the moment it starts, so editing the live panel afterward
      // — to prep this queue entry, or just because a run takes a while — can never leak
      // into a clip the running snapshot hasn't rendered yet, no matter how many clips are
      // still ahead of it.
      //
      // Like ComfyUI's own queue: every click snapshots the whole panel as-is and appends
      // it as one more entry. When the current run finishes cleanly, entry #1 takes over
      // the panel and restarts; when THAT one finishes, #2 takes over, and so on — a plain
      // FIFO, not a single toggle.
      const nextGenBtn = button("⏭ Next Gen", null);
      nextGenBtn.style.cssText += "flexShrink:0;";
      nextGenBtn.style.display = "none";
      nextGenBtn.title = "Snapshot this exact panel and append it to the queue — takes over once everything ahead of it finishes.";
      // Small badge button next to it opens the full list — same idea as ComfyUI's own
      // queue button, just scoped to this node's Next Gen entries.
      // queue status line, between the backend switch and Generate; a click opens the list
      const queueListBtn = el("div", { text: "📋 대기열: 대기 0", title: "View queued runs" });
      queueListBtn.style.cssText = "cursor:pointer;font-size:11px;text-align:center;padding:5px 8px;user-select:none;border-radius:6px;border:1px solid #4a4a52;background:#26262b;color:#9aa0a6;flex-shrink:0;";
      queueListBtn.onmouseenter = () => { queueListBtn.style.borderColor = "#7612DA"; };
      queueListBtn.onmouseleave = () => { queueListBtn.style.borderColor = "#4a4a52"; };
      let nextQueue = [];
      // The queue is kept on disk and carries on by itself after a reload, crash or server restart.
      const qStore = queueStore("tj_queue_minimax_h3.json");
      let qCurrent = null, qReady = false, qLost = false, qResuming = false, qPaused = false;
      const qStart = () => {
        qCurrent = nextQueue.shift();
        qCurrent._qTries = (qCurrent._qTries || 0) + 1;
        const snap = { ...qCurrent }; delete snap._qTries;
        return snap;
      };
      // The entry to run after the one that just ended (null: stop here)
      async function takeQueued(stopped) {
        if (self._qDead) {   // node removed: mark the finished entry done on disk, run nothing more here
          if (qReady && !stopped && !qLost && await serverAlive()) await qStore.save(null, nextQueue, qPaused);
          return null;
        }
        if (stopped) { qCurrent = null; qPaused = nextQueue.length > 0; return null; }   // Stop pauses the queue
        if (qPaused) { qCurrent = null; return null; }
        if (qLost || !(await serverAlive())) {
          if (qCurrent) nextQueue.unshift(qCurrent);
          qCurrent = null; qLost = false;
          if (nextQueue.length) resumeQueue();
          return null;
        }
        if (!nextQueue.length) { qCurrent = null; return null; }
        return qStart();
      }
      async function resumeQueue() {
        if (qResuming) return;
        qResuming = true;
        await waitIdle();
        await new Promise(r => setTimeout(r, 5000));
        qResuming = false;
        if (self._qDead || qPaused || running || !nextQueue.length) return;
        Object.assign(state, qStart());
        persist(); renderPills(); renderLeft(); renderPrompts();
        renderNextQueue();
        nextGenBtn.style.display = "";
        runGeneration();
      }
      watchRestart(() => running && !!qCurrent, () => { qLost = true; });
      // read the file only once the server is idle: a removed node may still be finishing its last entry
      (async () => {
        await new Promise(r => setTimeout(r, 0));
        const hadRelay = !!state._relay;    // read now: the record is cleared when that resumed run ends
        await waitIdle(); await new Promise(r => setTimeout(r, 5000));
        if (self._qDead) return;
        const saved = await qStore.load();
        // the node's own "resume after reload" is already redoing the entry that was running: don't run it twice
        if (saved.hadCurrent && hadRelay) saved.shift();
        qPaused = saved.paused && !nextQueue.length;
        nextQueue = qStore.merge(saved, nextQueue);
        qReady = true; renderNextQueue();
        if (nextQueue.length) resumeQueue();
      })();
      function summarizeQueued(snap) {
        if (snap.generationMode === "imagegen") {
          const t = String(snap.imgPrompt || snap.charSheetPrompt || "(no prompt text)");
          return `${snap.imageGenMode === "ref2i" ? "R2I" : snap.imageGenMode === "charsheet" ? "Character Sheet" : "T2I"} · ${t.slice(0, 40)}${t.length > 40 ? "…" : ""}`;
        }
        const active = (snap.prompts || []).filter(p => p && p.enabled !== false && (p.text || "").trim());
        const first = active[0]?.text || "(no prompt text)";
        return `${active.length} clip${active.length === 1 ? "" : "s"} · ${String(first).slice(0, 40)}${first.length > 40 ? "…" : ""}`;
      }
      function renderNextQueue() {
        if (!self._qDead) qReady ? qStore.save(qCurrent, nextQueue, qPaused) : qStore.saveEarly(qCurrent, nextQueue);
        nextGenBtn.textContent = `⏭ Next Gen\n(${nextQueue.length})`;
        nextGenBtn.style.background = nextQueue.length ? BRAND : "";
        queueListBtn.textContent = `📋 대기열: 진행 ${qCurrent || genBtn.disabled ? 1 : 0} · 대기 ${nextQueue.length}${qPaused && nextQueue.length ? " · ⏸ 멈춤" : ""}`;
        queueListBtn.style.color = qCurrent || nextQueue.length ? "#ffffff" : "#9aa0a6";
        if (qPaused && nextQueue.length) queueListBtn.append(resumeChip(() => { qPaused = false; renderNextQueue(); resumeQueue(); }));
        if (queueListOv.el.style.display !== "none") renderQueueListPopup();
      }
      nextGenBtn.onclick = () => {
        nextQueue.push({ ...JSON.parse(JSON.stringify(state)), _id: newId() });
        qPaused = false;
        renderNextQueue();
      };
      queueListBtn.addEventListener("click", () => {
        renderQueueListPopup();
        previewBox.appendChild(queueListOv.el);   // over the preview area, not the whole node
        queueListOv.el.style.display = "flex";
      });
      // Image Generator only (t2i/ref2i): a preview-resolution look before spending the
      // full run's time on the final resolution's latent-upscale pass. Hidden for every
      // other mode (including Character Sheet, which has no preview step) — visibility is
      // synced from renderImageGenLeft(). Its own full-width row, same light-purple/
      // BRAND-text look as Postprocess's own Preview button, rather than squeezed in as a
      // 5th small button alongside Generate/Stop/Next/Queue.
      const imgPreviewBtn = el("button", { type: "button", text: "👁 Preview", style: {
        display: "none", cursor: "pointer", width: "100%", padding: "10px", fontSize: "13px", fontWeight: "700",
        borderRadius: "6px", border: "none", background: "#e4d4fb", color: BRAND, marginBottom: "4px",
      }});
      imgPreviewBtn.addEventListener("click", () => runImageGen({ final: false }));
      seedGenWrap.appendChild(imgPreviewBtn);
      // Where Generate runs, always visible above the button (video modes and Image Generator T2I / R2I can use RunningHub).
      const rhCapable = () => ["t2v", "firstlast", "reference", "facerefine"].includes(state.generationMode)
        || (state.generationMode === "imagegen" && state.imageGenMode !== "charsheet")
        || (state.generationMode === "postprocess" && !(state.ppUpscaleOn && ["ltx", "h3lat"].includes(state.upscaleMode)));
      const backendLine = el("div", { style: { fontSize: "11px", fontWeight: "700", textAlign: "center",
        padding: "4px 6px", borderRadius: "6px", border: `1px solid ${C.border}`, flexShrink: "0" } });
      const gpuSelect = el("select", { title: "RunningHub GPU (H3 전용). 15초 2.0MP는 48GB가 필요합니다. 48GB는 포인트가 더 듭니다.",
        style: { display: "none", fontSize: "11px", background: C.bg2, color: C.text, border: `1px solid ${C.border}`, borderRadius: "6px", flexShrink: "0" } },
        [["", "GPU 24GB"], ["plus", "GPU 48GB"]].map(([value, text]) => el("option", { value, text })));
      gpuSelect.addEventListener("change", () => rhSetGpu(gpuSelect.value));
      backendLine.style.flex = "1";
      const backendBox = el("div", { style: { display: "flex", gap: "6px", flexShrink: "0" } }, [backendLine, gpuSelect]);
      const backendLock = rhLock("h3");
      backendBox.prepend(backendLock.btn);
      backendLock.btn.addEventListener("click", () => { gpuSelect.disabled = backendLock.locked(); });
      gpuSelect.disabled = backendLock.locked();
      const showBackend = async () => {
        const c = await rhConfig();
        const rh = c.enabled && rhCapable();
        root.dataset.tjRh = rh ? "1" : "";
        if (!!ctx.rhNow !== !!rh) { ctx.rhNow = !!rh; renderLeft(); }
        const canToggle = rhCapable();
        const here = rh && ctx.rhWhy;
        backendLine.textContent = (here ? "🖥 이번 생성은 로컬 GPU (RunningHub 불가 항목 포함)" : rh ? rhLabel() : "🖥 백엔드: 로컬 GPU") + (canToggle ? "  ⇄" : "");
        if (rh && !here) rhCoins().then(n => { if (n != null && /^[☁⚠]/.test(backendLine.textContent)) backendLine.textContent = rhLabel() + "  ⇄"; });
        backendLine.style.cursor = canToggle ? "pointer" : "default";
        backendLine.title = here ? ctx.rhWhy : canToggle ? "클릭하면 로컬 GPU ↔ RunningHub 전환" : "이 모드는 로컬 GPU에서만 실행됩니다";
        backendLine.style.background = rh ? "#c96a00" : "transparent";
        backendLine.style.color = rh ? "#fff" : C.muted;
        gpuSelect.style.display = rh && !here ? "" : "none";
        gpuSelect.value = rhGpu();
      };
      backendLine.addEventListener("click", async () => {
        if (!rhCapable() || backendLock.locked()) return;
        if (backendLine.textContent.startsWith("⚠")) { await rhHasKey(); return; }   // on, but no key: the box, not a switch
        const c = await rhConfig();
        if (!c.enabled && !(await rhHasKey())) return;
        await rhSetEnabled(!c.enabled);
      });
      window.addEventListener("tj-rh-changed", showBackend);
      window.addEventListener("tj-rh-coins", () => { if (/^[☁⚠]/.test(backendLine.textContent)) backendLine.textContent = rhLabel() + "  ⇄"; });
      ctx.paintBackend = showBackend;
      // the "this job runs locally" note ends with the job
      queueMicrotask(() => [genBtn, ppGenBtn].forEach(b => new MutationObserver(() => {
        if (!b.disabled && ctx.rhWhy) { ctx.rhWhy = ""; showBackend(); }
      }).observe(b, { attributes: true, attributeFilter: ["disabled"] })));
      root.addEventListener("click", () => setTimeout(showBackend, 50));
      showBackend();
      seedGenWrap.appendChild(backendBox);
      seedGenWrap.appendChild(queueListBtn);
      nextGenBtn.textContent = "⏭ Next Gen\n(0)";
      nextGenBtn.style.whiteSpace = "pre"; nextGenBtn.style.flexShrink = "0"; nextGenBtn.style.lineHeight = "1.25";
      const genRow = row([genBtn, stopBtn, nextGenBtn]);
      genRow.style.alignItems = "stretch";    // Generate, Stop and Next Gen share one height
      seedGenWrap.appendChild(genRow);

      // ── Queued-runs popup ──────────────────────────────────────────────────
      const queueListOv = { el: el("div", { style: {
        position: "absolute", inset: "0", zIndex: "60", background: "rgba(11,11,11,0.97)",
        borderRadius: "inherit", cursor: "default", display: "none", flexDirection: "column", padding: "14px", boxSizing: "border-box",
      }})};
      const queueListTop = el("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", marginBottom: "10px" } });
      queueListTop.appendChild(el("div", { text: "Next Gen queue", style: { color: "#fff", fontSize: "14px", fontWeight: "700", flex: "1" } }));
      const queueListClose = el("button", { type: "button", text: "Close", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "5px 10px",
        borderRadius: "6px", border: "none", background: C.bg2, color: "#fff",
      }});
      queueListClose.addEventListener("click", () => { queueListOv.el.style.display = "none"; });
      const queueListClear = el("button", { type: "button", text: "Clear all", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "5px 10px",
        borderRadius: "6px", border: "none", background: C.bg2, color: "#fff",
      }});
      queueListClear.addEventListener("click", () => { nextQueue = []; qPaused = false; renderNextQueue(); renderQueueListPopup(); });
      queueListTop.appendChild(queueListClear);
      queueListTop.appendChild(queueListClose);
      const queueListBody = el("div", { style: { flex: "1", overflowY: "auto", display: "flex", flexDirection: "column", gap: "6px", minHeight: "0" } });
      const queueListGo = el("button", { type: "button", text: "▶ 이어서 진행", style: {
        cursor: "pointer", fontFamily: "inherit", fontSize: "12px", padding: "8px 10px", marginTop: "8px",
        borderRadius: "7px", background: BRAND, color: "#fff", border: "none", flexShrink: "0", display: "none",
      }});
      hoverLift(queueListGo);
      queueListGo.addEventListener("click", () => { qPaused = false; renderNextQueue(); resumeQueue(); });
      queueListOv.el.append(queueListTop, queueListBody, queueListGo);   // the button stays at the bottom; only the list scrolls
      function renderQueueListPopup() {
        clear(queueListBody);
        queueListGo.style.display = qPaused && nextQueue.length ? "" : "none";
        if (!nextQueue.length) {
          queueListBody.appendChild(el("div", { text: "Nothing queued.", style: { color: C.muted, fontSize: "11px" } }));
          return;
        }
        nextQueue.forEach((snap, idx) => {
          const row_ = el("div", { style: {
            display: "flex", alignItems: "center", gap: "8px", background: C.bg1,
            border: `1px solid ${C.border}`, borderRadius: "8px", padding: "8px 10px",
          }});
          row_.appendChild(el("div", { text: `#${idx + 1}`, style: { color: BRAND, fontSize: "12px", fontWeight: "700", flexShrink: "0" } }));
          row_.appendChild(el("div", { text: summarizeQueued(snap), style: { flex: "1", fontSize: "11px", color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }));
          const cancelBtn = el("button", { type: "button", text: "✕ Cancel", style: {
            cursor: "pointer", fontFamily: "inherit", fontSize: "10px", padding: "4px 8px",
            borderRadius: "5px", background: "#c0392b", color: "#fff", border: "none", flexShrink: "0",
          }});
          cancelBtn.addEventListener("click", () => {
            nextQueue.splice(idx, 1);
            renderNextQueue(); renderQueueListPopup();
          });
          row_.appendChild(cancelBtn);
          queueListBody.appendChild(row_);
        });
      }

      // ══ RELAY LOOP ══════════════════════════════════════════════════════════
      let running = false, stopRequested = false;

      // Keeps a near-silent tone playing for the whole run (across Next Gen chaining too),
      // same trick the web version uses. A backgrounded/minimized tab gets throttled by the
      // browser and the OS is free to sleep, either of which stops the relay from queuing
      // its next clip the same way closing the tab does — active audio playback is what
      // most browsers/OSes treat as "still doing something," so it heads that off. The
      // Screen Wake Lock API was considered instead, but it's released the moment the tab
      // loses visibility (minimized or switched away from), which is exactly the case this
      // needs to survive. Volume is near-zero but NOT muted — a muted/zero-gain element is
      // exactly what a browser's power-saving heuristics look for to deprioritize a tab, so
      // this defeats its own purpose if actually silent.
      let wakeCtx = null, wakeSource = null;
      function startWakeAudio() {
        if (wakeCtx) return;
        try {
          wakeCtx = new (window.AudioContext || window.webkitAudioContext)();
          const buffer = wakeCtx.createBuffer(1, wakeCtx.sampleRate, wakeCtx.sampleRate);
          wakeSource = wakeCtx.createBufferSource();
          wakeSource.buffer = buffer;
          wakeSource.loop = true;
          const gain = wakeCtx.createGain();
          gain.gain.value = 0.0005;
          wakeSource.connect(gain).connect(wakeCtx.destination);
          wakeSource.start(0);
          wakeCtx.resume?.().catch(() => {});
        } catch { wakeCtx = null; wakeSource = null; }   // autoplay policy on a non-gesture resume, or unsupported — best-effort only
      }
      function stopWakeAudio() {
        try { wakeSource?.stop(); } catch {}
        try { wakeCtx?.close(); } catch {}
        wakeCtx = null; wakeSource = null;
      }

      // Warn before an accidental tab close only while THIS node's own relay/Next Gen
      // queue is actually active — other tabs, other tools, and this node sitting idle
      // never trigger it. Each MiniMax H3 node on the canvas registers its own listener
      // scoped to its own `running`/`nextQueue`, so one busy node warns without implicating
      // any other node or queue.
      const onBeforeUnload = (e) => {
        if (!running && !nextQueue.length) return;
        e.preventDefault();
        e.returnValue = "";
      };
      window.addEventListener("beforeunload", onBeforeUnload);

      // Header + this clip's shots + footer, assembled only now — the parts stay
      // separate in the editor so a split never eats the shared style/sound text.
      // A clip index maps back through the per-prompt repeat counts.
      function promptForClip(clipIdx, st = state) {
        return composeClipPrompt(st, clipIdx);
      }

      // The models are prompted in English. A field that was last edited in Korean (or has Korean typed into its
      // English text) is translated first; the Korean stays as the field's Korean view. `scope` picks the fields
      // the run reads. Throws when the translation fails, which stops the run.
      async function ensureEnglishPrompts(scope = "video") {
        const jobs = [];
        if (scope === "video") {
          jobs.push([state, "promptHeader"], [state, "promptFooter"]);
          state.prompts.forEach((raw, i) => {
            const p = (state.prompts[i] = normPrompt(raw));
            if (promptEnabled(p)) jobs.push([p, "text"], [p, "header"], [p, "footer"]);
          });
        } else {
          const key = { image: "imgPrompt", charsheet: "charSheetPrompt", ltx: "ltxPrompt", face: "frPrompt" }[scope];
          if (key) jobs.push([state, key]);
        }
        const need = getUseKo("minimax_h3") ? jobs.filter(([obj, key]) => fieldNeedsEnglish(obj, key)) : [];
        if (!need.length) return;
        const llm = translateLlm(), protect = h3ProtectWords(state);
        for (let n = 0; n < need.length; n++) {
          setStatus(`Translating Korean prompt ${n + 1}/${need.length} to English…`);
          await ensureEnglish(need[n][0], need[n][1], llm, { protect });
        }
        persist();
        renderPrompts();
        setStatus("");
      }

      function seedForClip(i, st = state) {
        if (!st.seedPerClip) return st.seed ?? 0;
        return ((st.seed ?? 0) + i) % Number.MAX_SAFE_INTEGER;
      }

      // What the gallery needs to show a clip and to put its prompt back into the
      // editor. Kept flat and small — this is written next to every video file.
      function metaForVideo(promptText, extra = {}, st = state) {
        const { width, height } = hiresActive(st, ctx.availability) ? hiresSizes(st).final : resolveResolution(st.aspect, st.megapixels);
        return {
          v: 1,
          prompt: String(promptText || ""),
          promptHeader: st.promptHeader || "",
          promptFooter: st.promptFooter || "",
          w: width, h: height,
          mode: st.generationMode || "t2v",
          aspect: st.aspect,
          megapixels: st.megapixels,
          hiresFinish: hiresActive(st, ctx.availability),
          hiresStartMp: st.hiresStartMp, hiresFinalMp: st.hiresFinalMp, hiresTiledStartMp: st.hiresTiledStartMp, hiresTiledFinalMp: st.hiresTiledFinalMp, hiresChunkRows: st.hiresChunkRows, hiresHighSteps: st.hiresHighSteps, hiresUpscaler: st.hiresUpscaler,
          frames: st.clipFrames,
          steps: st.steps,
          sampler: st.sampler,
          scheduler: st.scheduler,
          denoise: st.denoise,
          shiftVideo: st.shiftVideo,
          shiftAudio: st.shiftAudio,
          // Turbo needs its own step count and its model file to actually engage — without
          // these, Reuse restored `turboMode` alone and effectiveTurbo() fell back to none,
          // so a PDD clip came back rendering at the normal step count.
          turboSteps: st.turboSteps,
          slaTurboSteps: st.slaTurboSteps,
          slaTurboLora: st.slaTurboLora,
          pddNfe: st.pddNfe,
          pddFile: st.pddFile,
          pddFileReference: st.pddFileReference,
          anyflowFile: st.anyflowFile,
          anyflowFileReference: st.anyflowFileReference,
          anyflowSteps: st.anyflowSteps,
          // Only recorded when Turbo is actually set to the larryvrh LoRA mode - these two
          // fields stay populated in state even with Turbo off or set to pdd/lightx2v, so
          // writing them unconditionally made a clip's sidecar (and Reuse) claim the 4-step
          // LoRA ran on every clip regardless of what actually rendered it.
          turboLora: st.turboMode === "larryvrh" ? st.turboLora : null,
          turboLoraReference: st.turboMode === "larryvrh" ? st.turboLoraReference : null,
          // The pipeline is one field per patch layer now. `accel` stays only so a clip
          // written today still says something to a reader that predates the split.
          accel: st.attnBackend,
          turboMode:   st.turboMode,
          attnBackend: st.attnBackend,
          attnForward: st.attnForward,
          h3Optimizer: st.h3Optimizer || "none",
          h3SparseBudget: (st.h3Optimizer === "memory_sparse") ? (st.h3SparseBudget ?? 0.15) : null,
          blockCache:  st.blockCache,
          useSpectrum: !!st.useSpectrum,
          useFusedModulation: !!st.useFusedModulation,
          // The Torch patch was missing here while every other pipeline axis was recorded,
          // which left two clips that differ only by it indistinguishable after the fact —
          // exactly the comparison the A/B presets exist to make.
          useTorchPatch: st.useTorchPatch !== false,
          fp16Accum: st.fp16Accum !== false,
          // Which named combination produced this, when the axes match one. Saves reading
          // six fields back to work out what a clip in the gallery actually was.
          preset: (matchPreset(st) || {}).id ?? null,
          // The images the clip was actually built from. Without these, Reuse restored the
          // prompt and every setting but none of the pictures, so in Reference mode it
          // could not reproduce the clip at all — the one thing it exists to do.
          refImages:   Array.isArray(st.refImages) ? st.refImages.slice() : [],
          refImagesMp: Array.isArray(st.refImagesMp) ? st.refImagesMp.slice() : [],
          firstFrameImage: st.firstFrameImage || null,
          lastFrameImage:  st.lastFrameImage  || null,
          refVideos: Array.isArray(st.refVideos) ? st.refVideos.map(v => ({ ...v })) : [],
          refAudios: Array.isArray(st.refAudios) ? st.refAudios.map(a => ({ ...a })) : [],
          // Library assets / project the clip used (Asset tab). null = the clip used the file slots.
          assetRef: st.assetRef ? { ...st.assetRef, ids: [...(st.assetRef.ids || [])] } : null,
          seed: st.seed,
          node: "minimax_h3",
          created: Date.now(),
          ...extra,
        };
      }

      // metaForVideo()'s w/h come from resolveResolution() — the pre-decode size. An inline
      // deblur/upscale (or a stitch re-encode) makes the real file differ, so probe what
      // actually landed and correct w/h/fps in place. On a size change the pre-op size is
      // kept as sourceW/H — the same shape the gallery post-process (writePostMeta) writes,
      // so the ⓘ tooltip and Reuse read one field set either way. `keepFrames` is for the
      // One-Take path, whose durationSeconds is computed with the overlap trim already.
      async function reconcileGeometry(meta, file, { keepFrames = false, noSource = false } = {}) {
        try {
          const oi = await getVideoInfo(file.filename, file.subfolder || "", file.type || "output");
          if (!oi || (!oi.width && !oi.height && !oi.frames)) return meta;
          // noSource: the file IS the original (the "_raw" un-processed clip) — record its
          // real dimensions, never treat a difference from meta.w as a pre-op size.
          if (!noSource && ((oi.width && oi.width !== meta.w) || (oi.height && oi.height !== meta.h))) {
            meta.sourceW = meta.w;
            meta.sourceH = meta.h;
          }
          if (oi.width)  meta.w = oi.width;
          if (oi.height) meta.h = oi.height;
          if (oi.fps)    meta.fps = oi.fps;
          if (!keepFrames && oi.frames) {
            meta.frames = oi.frames;
            meta.durationSeconds = oi.frames / (oi.fps || FPS);
          }
        } catch { /* keep the computed geometry rather than fail the run */ }
        return meta;
      }

      // SaveVideo / SaveImage report through `ui.PreviewVideo` / images — both land in
      // output.images, so one extractor covers them.
      function firstOutput(byNode, nodeKey) {
        const out = byNode?.[nodeKey];
        const arr = out?.images || out?.gifs || [];
        return arr.length ? arr[0] : null;
      }
      function allOutputs(byNode, nodeKey) {
        const out = byNode?.[nodeKey];
        return out?.images || out?.gifs || [];
      }

      // resume: { pos, activeIdx, chainFrame, prevCheckpointName, clipRecords, runState,
      // inFlightPromptId } — set only by checkResumeRunning() below, after a page reload
      // finds this node's own state._relay progress left over from a run that was still
      // going when it refreshed. Everything else (a plain Generate click, or a queued Next
      // Gen restart) calls this with no argument, same as before.
      /**
       * Poll VRAM / system RAM for as long as a clip is running and keep the extremes.
       *
       * Cheap on purpose — a few reads a minute, no logging, and it never throws: if the
       * route is missing (an older backend that has not been restarted) it simply records
       * nothing rather than taking the run down with it.
       */
      function watchMemory(everyMs = 10000) {
        let vramFreeMin = Infinity, vramUsedMax = 0, ramFreeMin = Infinity, samples = 0;
        // Temperature separates "this configuration is genuinely slow" from "this run was
        // spilling the whole time", which elapsed seconds alone cannot. Measured on this
        // card: idle sits at ~52C, real sampling runs 58-80C. So 58 is the floor of doing
        // work, not 60 — a run held at 58-59C is computing, and calling that a spill would
        // throw away a valid row.
        const WORKING_C = 58;
        let tempMax = 0, powerMax = 0, tempSamples = 0, tempIdle = 0;
        const tick = async () => {
          const d = await getVramStats();
          if (!d || !d.ok) return;
          samples++;
          if (typeof d.vramFreeMiB === "number") vramFreeMin = Math.min(vramFreeMin, d.vramFreeMiB);
          if (typeof d.vramUsedMiB === "number") vramUsedMax = Math.max(vramUsedMax, d.vramUsedMiB);
          if (typeof d.ramFreeMiB === "number")  ramFreeMin  = Math.min(ramFreeMin, d.ramFreeMiB);
          if (typeof d.gpuTempC === "number") {
            tempSamples++;
            tempMax = Math.max(tempMax, d.gpuTempC);
            if (d.gpuTempC < WORKING_C) tempIdle++;
          }
          if (typeof d.gpuPowerW === "number") powerMax = Math.max(powerMax, d.gpuPowerW);
        };
        tick();
        const id = setInterval(tick, everyMs);
        return {
          stop() { clearInterval(id); },
          peak() {
            if (!samples) return null;
            return {
              vramFreeMinMiB: Number.isFinite(vramFreeMin) ? vramFreeMin : null,
              vramUsedMaxMiB: vramUsedMax || null,
              ramFreeMinMiB:  Number.isFinite(ramFreeMin) ? ramFreeMin : null,
              gpuTempMaxC:    tempMax || null,
              gpuPowerMaxW:   powerMax || null,
              // Share of the run spent below the temperature that means real compute.
              // High here on a clip that still finished is the signature of a slow spill
              // rather than a configuration that is simply expensive.
              gpuIdlePct:     tempSamples ? Math.round((tempIdle / tempSamples) * 100) : null,
            };
          },
        };
      }

      // ── LTX 2.5 Upscale run — segmented, survives a page reload ─────────────
      // Each segment is queued as its own /prompt; state._ltxRelay persists the plan +
      // finished parts + the in-flight prompt_id after every step. A tab switch that
      // reloads the page kills this JS loop but not ComfyUI's queue — checkResumeLtx()
      // below rebuilds the loop from _ltxRelay, reconnects to the running segment, and
      // finishes the concat.
      async function resolveInFlightSegment(pid, prog, samplerNode = "LX:sampler") {
        if (!pid) return null;
        try {
          const e = await historyEntry(pid);
          if (e && e.status && e.status.completed && e.status.status_str !== "error") {
            return { byNode: await fixAudioSuffixes(e.outputs || {}) };
          }
        } catch {}
        try {
          const q = await (await api.fetchApi("/queue")).json();
          const live = [...(q.queue_running || []), ...(q.queue_pending || [])].some(it => it[1] === pid);
          if (live) return await waitForHistory(pid, { onProgress: prog, samplerNode });
        } catch {}
        return null;   // gone — the caller re-queues this segment fresh
      }

      async function runLtxUpscale(resume = null) {
        if (running) return;

        let rs, passes, parts, segSec, sourceFile, folder;
        if (resume) {
          const R = state._ltxRelay;
          if (!R || !Array.isArray(R.passes) || !Array.isArray(R.parts) || !R.rs) {
            delete state._ltxRelay; persist(); return;
          }
          rs = R.rs; passes = R.passes; parts = R.parts.slice(); segSec = R.segSec || 0;
        } else {
          try { await ensureEnglishPrompts("ltx"); } catch (e) { showPopup(e.message, true); return; }
          if (state.seedMode === "randomize")      { state.seed = randomSeed(); seedInput.value = state.seed; }
          else if (state.seedMode === "increment") { state.seed = (state.seed || 0) + 1; seedInput.value = state.seed; }
          else if (state.seedMode === "decrement") { state.seed = Math.max(0, (state.seed || 0) - 1); seedInput.value = state.seed; }
          persist();
          rs = JSON.parse(JSON.stringify(state));
          if (!ltxUpscaleReady(rs)) { showPopup("Set the LTX 2.5 models in ⚙ Settings first — missing: " + ltxUpscaleMissing(rs).join(", "), true); return; }
          if (!rs.ltxSource)        { showPopup("Pick a source clip (gallery) or upload a video.", true); return; }
          // Every segment shares one seed so the low-denoise refine stays coherent across
          // the joins (the reroll above already stamped rs.seed).
          rs.seedMode = "fixed";
        }
        sourceFile = rs.ltxSource;
        folder = (rs.saveSubfolder || SUBFOLDER).replace(/\\/g, "/");

        running = true; stopRequested = false;
        startWakeAudio(); startQueueWatch();
        genBtn.disabled = true; genBtn.textContent = "⏳ LTX Upscale…";
        nextGenBtn.style.display = "none";
        if (!resume) { resetPreview(); barInner.style.width = "0%"; }
        startClock();
        let mem = null;
        try {
          if (!ctx.availability || !Object.keys(ctx.availability).length) {
            const av = await getNodeAvailability();
            ctx.availability = av.available || {}; ctx.availabilityInfo = av;
          }

          // ── plan the passes (fresh run only) ────────────────────────────────
          if (!resume) {
            const segMode = rs.ltxSegmentMode === "count" ? "count" : "seconds";
            const s = Math.max(0, Number(rs.ltxSegmentSeconds) || 0);
            const segCount = Math.max(1, Math.round(Number(rs.ltxSegmentCount) || 1));
            segSec = s;
            passes = [{ window: null, suffix: "" }];
            if ((segMode === "count" && segCount > 1) || (segMode === "seconds" && s > 0)) {
              let srcInfo = null;
              try { srcInfo = await getVideoInfo(sourceFile, "", "input"); } catch {}
              const sFps = (srcInfo && srcInfo.fps) || rs.ltxSourceMeta?.fps || FPS;
              const total = (srcInfo && srcInfo.frames)
                || Math.round(((rs.ltxSourceMeta?.duration) || 0) * sFps) || 0;
              // LTX 2.5's video VAE only takes 8n+1 pixel frames cleanly — anything else
              // gets silently cropped to the nearest 8n+1 (comfy_extras/nodes_lt.py:
              // "Must be 8*n + 1 frames"). Not the same 17k+5 rule H3's own transformer
              // uses (unrelated; this pass never touches H3's graph) — LTX needs its own.
              const snap8n1 = (n) => 8 * Math.max(0, Math.round((n - 1) / 8)) + 1;

              // How many pieces: "count" takes it directly (no seconds→frames guess, no
              // rounding surprise); "seconds" derives it from the target size so a request
              // for ~5s pieces on a 10.13s clip lands on 2 pieces, not a 3rd one holding a
              // single leftover frame that would reload the whole model just to run it.
              let nPieces;
              if (segMode === "count") {
                nPieces = Math.min(segCount, Math.max(1, Math.floor(total / 9)));
              } else {
                const targetSeg = Math.max(9, snap8n1(s * sFps));
                nPieces = Math.max(1, Math.round(total / targetSeg));
              }

              if (nPieces > 1 && total > 9) {
                const pieceLen = Math.max(9, snap8n1(Math.round(total / nPieces)));
                passes = [];
                let skip = 0;
                for (let k = 0; k < nPieces; k++) {
                  const isLast = k === nPieces - 1;
                  // Only the last piece takes a raw (non-8n+1) remainder — nothing after
                  // it depends on the count, so whatever LTX crops it to is fine.
                  const cap = isLast ? (total - skip) : pieceLen;
                  if (cap <= 0) break;
                  passes.push({ window: { skip, cap }, suffix: `_seg${String(k).padStart(2, "0")}` });
                  skip += cap;
                }
              }
            }
            parts = [];
            state._ltxRelay = { rs, passes, parts, segSec, curPromptId: null }; persist();
          }

          mem = watchMemory();
          let meta = null;
          let inFlightId = resume ? (state._ltxRelay?.curPromptId || null) : null;
          try {
            for (let i = parts.length; i < passes.length; i++) {
              if (stopRequested) throw new Error("Stopped.");
              const p = passes[i];
              const prog = (v, m) => setStepProgress(
                passes.length > 1 ? (i + (v || 0)) / passes.length : v,
                passes.length > 1 ? `seg ${i + 1}/${passes.length}${m ? " — " + m : ""}` : m);
              setStatus(passes.length > 1
                ? `LTX Upscale · segment ${i + 1}/${passes.length}${p.window ? ` (frames ${p.window.skip}–${p.window.skip + p.window.cap})` : ""}`
                : "LTX Upscale · queued (≈6 min sampling on 16GB)");
              // Segment 1 anchors on its own window's own frame 0 (the clip's true first
              // frame, still the un-upscaled original — buildLtxUpscaleGraph's own default).
              // Every later segment must instead anchor on the PREVIOUS segment's own
              // (already-upscaled) LAST frame, or each segment quietly re-anchors to the
              // original source and the stitched result shows a seam at every boundary.
              let anchorImage = null;
              if (i > 0) {
                setStatus(`LTX Upscale · segment ${i + 1}/${passes.length} — reading the previous segment's last frame…`);
                anchorImage = await getClipLastFrame(parts[i - 1].filename, parts[i - 1].subfolder || "");
              }
              const built = buildLtxUpscaleGraph(rs, ctx.availability, {
                nodeId: self.id, sourceFile, window: p.window, saveSuffix: p.suffix, anchorImage,
              });
              meta = built.meta;

              let r = null;
              if (inFlightId) {
                setStatus(`Reconnecting to segment ${i + 1}/${passes.length} after reload…`);
                r = await resolveInFlightSegment(inFlightId, prog);
                inFlightId = null;
              }
              if (!r) {
                r = await queuePrompt(built.graph, {
                  onProgress: prog, samplerNode: "LX:sampler",
                  onQueued: (pid) => {
                    if (state._ltxRelay) { state._ltxRelay.curPromptId = pid; persist(); }
                  },
                });
              }
              const out = firstOutput(r.byNode, "LX:save");
              if (!out) throw new Error(`LTX Upscale segment ${i + 1} produced no output.`);
              parts.push(out);
              if (state._ltxRelay) { state._ltxRelay.parts = parts; state._ltxRelay.curPromptId = null; persist(); }
              try { await freeMemory(); } catch {}
            }
          } finally { mem.stop(); }

          // ── assemble ─────────────────────────────────────────────────────────
          let vid;
          if (parts.length === 1) {
            vid = parts[0];
          } else {
            setStatus(`Assembling ${parts.length} segments with ffmpeg…`);
            // Deliberately no "_full" in this name — that substring is what flags a gallery
            // card "★ stitched" (nodes.py's /minimax_h3_one/videos route: `"_full" in
            // name.lower()`), and splitting into segments is a VRAM workaround for ONE
            // upscale job, not a real multi-clip stitch. "★ stitched" is reserved for a
            // manual gallery Stitch or a multi-clip generation's own auto-stitch result.
            const st = await stitchClips(
              parts.map(p => ({ filename: p.filename, subfolder: p.subfolder || "" })),
              `${folder}/${rs.filenamePrefix || "MMH3"}_LTXUP`, null, null, null,
            );
            vid = { filename: st.filename, subfolder: st.subfolder || "", type: "output" };
            // the per-segment files were scratch — drop them so the gallery stays clean
            for (const p of parts) {
              try { await deleteImage(p.filename, p.subfolder || ""); } catch {}
            }
          }
          if (!vid) throw new Error("LTX Upscale finished but produced no video output.");
          delete state._ltxRelay; persist();
          meta = meta || {};
          const memPeak = mem ? mem.peak() : null;
          const clipMeta = {
            v: 1,
            prompt: String(rs.ltxPrompt || ""),
            mode: "ltxupscale",
            source: rs.ltxSource, sourceKind: rs.ltxSourceKind,
            ltx: {
              unet: rs.ltxUnet, clip: rs.ltxClip, latentUpscaler: rs.ltxLatentUpscaler,
              vaeVideo: rs.ltxVaeVideo, vaeAudio: rs.ltxVaeAudio,
            },
            steps: meta.steps, denoise: meta.denoise, sampler: meta.sampler,
            scheduler: meta.scheduler, seed: meta.seed, fps: meta.fps,
            deblur: meta.deblur || null, upscale: meta.upscale || null,
            loras: meta.loras || [],
            negativePrompt: String(rs.ltxNegPrompt || ""),
            segments: passes.length,
            ...(passes.length > 1 ? { stitched: true, segmentSeconds: segSec, frames: null } : {}),
            elapsedSec: (Date.now() - (runStart || Date.now())) / 1000,
            ...(memPeak || {}),
          };
          try { await reconcileGeometry?.(clipMeta, vid); } catch {}
          saveMeta(vid.filename, vid.subfolder || "", clipMeta);

          const url = `/view?filename=${encodeURIComponent(vid.filename)}&subfolder=${encodeURIComponent(vid.subfolder || "")}&type=output`;
          lastResultURL = url;
          showResultVideo(url, { final: true });
          badge.textContent = "LTX UPSCALED";
          setStatus(`Done — ${vid.filename}`);
          barInner.style.width = "100%";
          try { galleryOv?.refresh?.(); } catch {}
        } catch (e) {
          // A real failure (or an explicit Stop) — drop the relay so a later load doesn't
          // try to resume a dead run. A page reload never reaches here (JS is killed), so
          // _ltxRelay survives that and checkResumeLtx picks it up.
          delete state._ltxRelay; persist();
          const why = explainGenerationError(e.message);
          setStatus(why ? `Error: ${why}` : `Error: ${e.message}`);
          showPopup(why || e.message, true);
        } finally {
          try { await freeMemory(); } catch {}
          stopWakeAudio(); stopQueueWatch();
          running = false; stopRequested = false;
          genBtn.disabled = false; genBtn.textContent = "▶ Generate";
          stopClock();
        }
      }

      // Single-queue run, no relay/segmenting (Face Refine's frame count comes off the
      // tracker itself, so there's no seconds/count plan to build — see
      // SPEC_MINIMAX_H3_FACE_REFINE.md §4/§10, unlike LTX Upscale which can split a long
      // clip across queue turns).
      // Multi-person chain (SPEC_MINIMAX_H3_FACE_REFINE.md §12): frChainPicks (>1 entry) is
      // an ORDERED list of face indices — each pass refines one person over the PREVIOUS
      // pass's own output, so the final save has every picked person refined in one clip.
      // A 0-or-1-length frChainPicks is the plain single-subject path (frConfirmedPick as-is).
      async function runFaceRefine() {
        if (running) return;
        if (!faceRefineReady(state)) { showPopup("Set a face detector in ⚙ Settings → Models first — missing: " + faceRefineMissing(state).join(", "), true); return; }
        if (!state.frSource) { showPopup("Pick a source clip (gallery) or upload a video.", true); return; }
        if (state.frSelect === "manual" && !String(state.frConfirmedPick || "").trim() && !(state.frChainPicks || []).length) {
          showPopup("Select is Manual but no face has been picked yet.", true); return;
        }
        try { await ensureEnglishPrompts("face"); } catch (e) { showPopup(e.message, true); return; }

        if (state.seedMode === "randomize")      { state.seed = randomSeed(); seedInput.value = state.seed; }
        else if (state.seedMode === "increment") { state.seed = (state.seed || 0) + 1; seedInput.value = state.seed; }
        else if (state.seedMode === "decrement") { state.seed = Math.max(0, (state.seed || 0) - 1); seedInput.value = state.seed; }
        persist();
        const rs = JSON.parse(JSON.stringify(state));
        const chain = rs.frSelect === "manual" && Array.isArray(rs.frChainPicks) && rs.frChainPicks.length > 1
          ? rs.frChainPicks : null;

        running = true; stopRequested = false;
        startWakeAudio(); startQueueWatch();
        genBtn.disabled = true; genBtn.textContent = "⏳ Face Refine…";
        nextGenBtn.style.display = "none";
        resetPreview(); barInner.style.width = "0%";
        startClock();
        // Editing the prompt or opening the editor mid-run can't affect the job already
        // queued (the graph is built once, up front) - disable both while running so that
        // isn't implied.
        editBtn.disabled = true; editBtn.style.opacity = "0.4"; editBtn.style.pointerEvents = "none";
        promptList.style.opacity = "0.5"; promptList.style.pointerEvents = "none";
        let mem = null;
        try {
          if (!ctx.availability || !Object.keys(ctx.availability).length) {
            const av = await getNodeAvailability();
            ctx.availability = av.available || {}; ctx.availabilityInfo = av;
          }
          mem = watchMemory();

          let out = null;
          let sourceFile = rs.frSource;
          let lastMeta = null;
          const steps = chain || [null];   // null = single-subject run, uses rs.frConfirmedPick as-is

          try {
            for (let i = 0; i < steps.length; i++) {
              if (stopRequested) throw new Error("Stopped.");
              const passLabel = chain ? ` — pass ${i + 1}/${chain.length} (face ${chain[i]})` : "";
              setStatus(`Face Refine${passLabel} · queued (tracking + per-frame img2img)`);
              // Detection/tracking runs before sampling and streams nothing of its own —
              // show the big centered banner for that silent stretch, hide it the moment
              // real sampling progress starts arriving (see prog() below).
              placeholder.style.display = "none";
              frDetectBanner.style.display = "flex";
              const prog = (v, m) => {
                frDetectBanner.style.display = "none";
                setStepProgress(
                  chain ? (i + (v || 0)) / chain.length : v,
                  chain ? `pass ${i + 1}/${chain.length}${m ? " — " + m : ""}` : m);
              };

              // later passes read the previous pass's output, which is already cut to the range
              const built = buildFaceRefineGraph(i ? { ...rs, frStart: 0, frLength: 0 } : rs, ctx.availability, {
                nodeId: self.id, sourceFile, promptText: rs.frPrompt, seed: rs.seed,
                refImages: rs.refImages,
                confirmedPickOverride: steps[i] != null ? String(steps[i]) : undefined,
              });
              lastMeta = built.meta;
              let r;
              if ((await rhConfig()).enabled && await onRh(built.graph)) {
                rhReset();
                r = await rhRun(built.graph, { onStatus: (t) => setStatus(`Face Refine${passLabel} · ${t}`) });
              } else r = await queuePrompt(built.graph, { onProgress: prog, samplerNode: "MM:sampler" });
              out = firstOutput(r.byNode, "FR:save");
              if (!out) throw new Error(`Face Refine${passLabel} produced no output.`);

              // Not the last pass: this pass's own output becomes the next pass's source —
              // copy_to_input so the next VHS_LoadVideo/H3FaceSelect can read it.
              if (i < steps.length - 1) {
                const passOut = out;
                sourceFile = await copyOutputToInput(passOut.filename, passOut.subfolder || "", "output");
                // The pass's own output/ file was only ever scratch for the next pass to read
                // (already copied into input/ above) - drop it so a multi-person chain
                // doesn't leave every intermediate pass sitting in the gallery as its own
                // untagged clip. Same cleanup LTX Upscale already does for its segment
                // scratch files.
                try { await deleteImage(passOut.filename, passOut.subfolder || ""); } catch {}
                try { await freeMemory(); } catch {}
              }
            }
          } finally { mem.stop(); }
          if (!out) throw new Error("Face Refine produced no output.");

          const memPeak = mem ? mem.peak() : null;
          const clipMeta = {
            v: 1, prompt: String(rs.frPrompt || ""), mode: "facerefine",
            source: rs.frSource, sourceKind: rs.frSourceKind,
            faceRefine: {
              select: rs.frSelect, detector: rs.faceDetector, cropFactor: rs.frCropFactor,
              canvasMode: rs.frCanvasMode, denoise: rs.frDenoise,
              turboMode: lastMeta.turboMode, loras: lastMeta.loras || [],
              ...(chain ? { chainPicks: chain } : {}),
            },
            steps: lastMeta.steps, seed: lastMeta.seed,
            elapsedSec: (Date.now() - (runStart || Date.now())) / 1000,
            ...(memPeak || {}),
          };
          try { await reconcileGeometry?.(clipMeta, out); } catch {}
          saveMeta(out.filename, out.subfolder || "", clipMeta);

          // a refined range goes back into the whole clip; both files stay in the gallery
          if (rs.frStart || rs.frLength) {
            setStatus("Face Refine · putting the range back into the clip…");
            const res = await fetch("/minimax_h3_one/splice", { method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ source: rs.frSource, clip: out, fps: FPS,
                start_frame: Math.round((rs.frStart || 0) * FPS), frames: Math.round((rs.frLength || 0) * FPS) }) }).then(r => r.json());
            if (!res.ok) showPopup(`The refined range is saved, but joining it back failed: ${res.error}`, true);
            else if (!res.skipped) {
              out = { filename: res.filename, subfolder: res.subfolder, type: "output" };
              saveMeta(out.filename, out.subfolder, { ...clipMeta, range: { start: rs.frStart || 0, length: rs.frLength || 0 } });
            }
          }

          const url = `/view?filename=${encodeURIComponent(out.filename)}&subfolder=${encodeURIComponent(out.subfolder || "")}&type=output`;
          lastResultURL = url;
          showResultVideo(url, { final: true });
          badge.textContent = "FACE REFINED";
          setStatus(`Done — ${out.filename}`);
          barInner.style.width = "100%";
          try { galleryOv?.refresh?.(); } catch {}
        } catch (e) {
          const why = explainGenerationError(e.message);
          setStatus(why ? `Error: ${why}` : `Error: ${e.message}`);
          showPopup(why || e.message, true);
        } finally {
          frDetectBanner.style.display = "none";
          editBtn.disabled = false; editBtn.style.opacity = "1"; editBtn.style.pointerEvents = "";
          promptList.style.opacity = "1"; promptList.style.pointerEvents = "";
          try { await freeMemory(); } catch {}
          stopWakeAudio(); stopQueueWatch();
          running = false; stopRequested = false;
          genBtn.disabled = false; genBtn.textContent = "▶ Generate";
          stopClock();
        }
      }

      async function runGeneration(resume = null) {
        if (running) return;
        if (state.generationMode === "ltxupscale" && !resume) return runLtxUpscale();
        if (state.generationMode === "facerefine" && !resume) return runFaceRefine();
        if (state.generationMode === "imagegen" && !resume) {
          return state.imageGenMode === "charsheet" ? runCharacterSheet() : runImageGen({ final: true });
        }
        running = true; stopRequested = false;
        startWakeAudio();
        startQueueWatch();
        genBtn.disabled = true; genBtn.textContent = "⏳ Preparing…";
        nextGenBtn.style.display = "none";
        resetPreview(); barInner.style.width = "0%"; startClock();
        let cleanFinish = false;

        try {
          if (!ctx.availability || !Object.keys(ctx.availability).length) {
            const av = await getNodeAvailability();
            ctx.availability = av.available || {};
            ctx.availabilityInfo = av;
          }
          if (ctx.availabilityInfo && ctx.availabilityInfo.core_ok === false) {
            throw new Error(`Missing core nodes: ${(ctx.availabilityInfo.missing_core || []).join(", ")}`);
          }

          // PromptDB pipe — present fields override node settings for this run only.
          let pipeOv = null;
          try {
            pipeOv = await resolvePipeOverrides(self, state);
            if (pipeOv) showPopup(pipeOv.summary, false);
          } catch {}

          // Resuming continues the same seed sequence it already started with — reroll
          // only on a genuinely fresh run.
          if (!resume) {
            if (state.seedMode === "randomize")      { state.seed = randomSeed(); seedInput.value = state.seed; }
            else if (state.seedMode === "increment") { state.seed = (state.seed || 0) + 1; seedInput.value = state.seed; }
            else if (state.seedMode === "decrement") { state.seed = Math.max(0, (state.seed || 0) - 1); seedInput.value = state.seed; }
            persist();
          }

          // Auto Prompt: the prompts are rewritten before the run is frozen into `rs`, so what
          // gets rendered is what ends up in the panel. A failure stops the run.
          if (!resume && state.autoPrompt && promptEditOv) {
            genBtn.textContent = "⏳ Writing prompts…";
            await promptEditOv.autoWrite();
            renderPrompts();
            genBtn.textContent = "⏳ Preparing…";
          }

          // Korean in a prompt field is translated to English before the run is frozen.
          if (!resume) {
            genBtn.textContent = "⏳ Translating…";
            await ensureEnglishPrompts("video");
            genBtn.textContent = "⏳ Preparing…";
          }

          // Queueing is the moment the panel becomes "the settings I last used" — more so
          // than any individual edit, since this is the configuration that actually
          // produced something. Stamp it now so a node dropped later, or the same node
          // after a workflow reload, comes back to exactly this.
          persist();

          // Same idea as ComfyUI's own queue: clicking Generate (or Next Gen) freezes the
          // whole panel into one snapshot right here, and everything below reads only that
          // snapshot (`rs`) — never live `state` — for the rest of the run. Editing the
          // panel afterward (to prep a Next Gen entry, or just because a run takes a while)
          // can never leak into clips this run hasn't rendered yet. Resuming after a reload
          // reuses the exact snapshot the interrupted run was already using.
          // Falls back to live state if resuming from a _relay saved before this node's
          // last update (no runState field yet) — better than crashing on a stale resume.
          const rs = resume ? (resume.runState || state) : JSON.parse(JSON.stringify(state));

          const plan = currentPlan();
          // Resuming reconstructs the exact same clip list the interrupted run had, from
          // the frozen snapshot — not a fresh activePrompts(state) read, which could
          // disagree with it if prompts were toggled while nothing was watching, and that
          // would desync every saved index (clipRecords, pos, checkpoint names) from what
          // they actually mean.
          const active = resume ? (resume.activeIdx || []).map(i => ({ i })) : activePrompts(rs);
          if (!active.length) throw new Error("No prompts are switched on.");
          totClip = active.length;
          nextGenBtn.style.display = "";
          const clipRecords = resume ? resume.clipRecords.slice() : [];
          let chainFrame = resume ? resume.chainFrame
            : (rs.generationMode === "reference" ? null : (rs.firstFrameImage || null));
          let prevCheckpointName = resume ? resume.prevCheckpointName : null;   // One-Take: previous clip's saved latent, loaded fresh each queue submission
          const clipTimes = [];
          let stitchedName = "";
          const startPos = resume ? resume.pos : 0;

          // Snapshot enough to continue this exact run from `pos` after a reload. Cleared
          // on a clean finish, a manual Stop, or an error — resuming is only for "the page
          // reloaded while this was still actively running," never for restarting a run
          // the user (or an error) already ended on purpose.
          function saveRelay(pos) {
            state._relay = {
              pos, totClip, activeIdx: active.map(a => a.i),
              chainFrame, prevCheckpointName, clipRecords: clipRecords.slice(), runState: rs,
            };
            persist();
          }
          if (!resume) saveRelay(0);

          // What one clip renders with. `chain` is the previous clip's last frame (Last Frame Chain only).
          function clipSetup(pos, i, chain) {
            const isRef = rs.generationMode === "reference";
            const libFrames = flLibrarySource(rs);   // First/Last from the Asset Library: file frames stay out
            let firstFrame = (isRef || libFrames) ? null : (rs.firstFrameImage || null);
            let refImages  = rs.refImages || [];
            const continued = pos > 0 && rs.continuityMode === "lastframe" && !!chain;
            if (pos > 0) firstFrame = continued ? chain : null;
            if (continued) refImages = [];   // FL2VA takes no reference images

            // Per-prompt first-image override (A3) beats the continuity default outright.
            // Like Last Frame Chain, only FL2VA accepts a first frame, so a clip with an
            // override is forced to FL2VA even in Reference mode — the reference images
            // drop out for that clip, same rule as the chained case above.
            const override = promptFirstFrame(rs.prompts[i]);
            let overridden = false;
            if (override) { firstFrame = override; refImages = []; overridden = true; }

            // Per-clip reference override. One resolver decides which set a clip renders
            // with (clipAssets), and its answer is written straight into the snapshot the
            // graph builder reads — so the builder, the editor and the saved metadata can
            // never disagree about which images a clip actually used.
            const assets = clipAssets(rs, i);
            if (assets.own && !continued) {
              refImages = assets.refImages;
              if (assets.firstFrame) { firstFrame = assets.firstFrame; overridden = true; }
            }

            const modeForClip = (continued || overridden) ? "firstlast" : rs.generationMode;

            const clipState = { ...rs, generationMode: modeForClip, clipFrames: clipFramesFor(rs, i) };
            // Library assets / project of this clip (its own when overriding, else the node's). A
            // chained clip starts from the previous clip's last frame, so a library First frame
            // does not apply to it.
            clipState.assetRef = assets.assetRef
              ? { ...assets.assetRef, first: continued ? null : assets.assetRef.first }
              : null;
            if (assets.own) {
              clipState.refImages      = assets.refImages;
              clipState.refImagesMp    = assets.refImagesMp;
              clipState.firstFrameImage = assets.firstFrame || null;
              clipState.lastFrameImage  = assets.lastFrame || null;
              clipState.refVideos      = assets.refVideos;
              clipState.refAudios      = assets.refAudios;
            }
            return { libFrames, firstFrame, refImages, continued, overridden, modeForClip, clipState };
          }

          // RunningHub runs up to 5 tasks at once. Clips that take nothing from the previous one are all sent
          // up front; Last Frame Chain / One-Take need the previous result, so those stay one at a time.
          const rhOn = (await rhConfig()).enabled;
          // AnyFlow2 is local only. Stop here: dropping it silently would send a full-step (paid) render instead.
          if (rhOn && effectiveTurbo(rs, ctx.availability).mode === "anyflow2")
            throw new Error("AnyFlow2는 로컬 전용입니다. Turbo를 바꾸거나 백엔드를 Local로 바꿔 주세요.");
          if (rhOn && rs !== state) {
            const off = rhStrip(rs, active.length);
            if (off.length) showPopup(`RunningHub에서 사용할 수 없어 빼고 생성합니다: ${off.join(", ")}`, false);
          }
          let rhJobs = null;
          if (rhOn && !resume && active.length > 1 && !["lastframe", "onetake"].includes(rs.continuityMode)) {
            let busy = 0, done = 0;
            const waiting = [], t0 = Date.now();
            const slot = async () => { while (busy >= 5) await new Promise(r => waiting.push(r)); busy++; };
            const free = () => { busy--; waiting.shift()?.(); };
            const report = () => {
              const s = Math.round((Date.now() - t0) / 1000);
              const lines = [`${active.length}개 클립 동시 생성 중입니다`,
                `완료 ${done}/${active.length} · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`];
              showRh(["RunningHub", ...lines].join("\n")); setStatus(`RunningHub · ${lines.join(" · ")}`);
            };
            rhReset();
            const graphs = active.map(({ i }, pos) => {
              const c = clipSetup(pos, i, null);
              const restoreOv = pipeOv ? applyOverridesTemp(c.clipState, pipeOv.overrides) : null;
              let graph;
              try {
                graph = buildClipGraph(c.clipState, ctx.availability, {
                  nodeId: self.id, promptText: promptForClip(i, rs), seed: seedForClip(i, rs),
                  firstFrame: c.firstFrame, lastFrame: (pos === active.length - 1 && !c.libFrames) ? (rs.lastFrameImage || null) : null,
                  refImages: c.refImages, clipIndex: i, saveLastFrame: true, saveTailPreviews: false,
                }).graph;
              } finally { restoreOv?.(); }
              return graph;
            });
            // local-only parts: the normal one-at-a-time path below runs them, with progress and a working Stop
            const reasons = await Promise.all(graphs.map(rhLocalReason));
            if (!reasons.some(Boolean)) rhJobs = graphs.map(graph => {
              const job = (async () => {
                await slot();
                try {
                  if (stopRequested) throw new Error("cancelled");
                  const r = await rhRun(graph, { onStatus: report });
                  done++; report();
                  return r;
                } finally { free(); }
              })();
              job.catch(() => {});   // awaited in order below; a later failure must not go unhandled
              return job;
            });
          }

          for (let pos = startPos; pos < active.length; pos++) {
            if (stopRequested) { setStatus(`Stopped after ${pos - startPos} clip(s).`); break; }
            const i = active[pos].i;   // original prompt index — drives seed, filenames, audio-lock offset
            curClip = pos + 1;
            const clipStart = Date.now();
            setStatus(`Clip ${curClip}/${totClip} (prompt ${i + 1}) · building graph…`);
            badge.style.display = "block";
            badge.textContent = `● CLIP ${curClip}/${totClip}`;

            // Continuity decides what a clip after the first inherits. The first *active*
            // clip is always rendered by whatever mode the run is in — "first" here means
            // first in the on/off filtered sequence, not prompt index 0, so resuming a run
            // from clip 11 renders clip 11 in the run's base mode rather than FL2VA.
            //
            //   Last Frame Chain — the previous clip's ending becomes this clip's first
            //     frame. Only FL2VA takes a first frame (Ref2VA has none, and measuring a
            //     run showed that passing the frame as a reference image does nothing),
            //     so a chained clip is rendered by FL2VA whatever the run started as.
            //   Reference — offered in Reference mode only, since a text-only run has
            //     nothing to reference. The mode carries on unchanged, every clip
            //     re-using the same reference images.
            //   None — nothing is handed between clips: no frame, and each clip is made
            //     from its prompt on the run's own model.
            //
            // Across all three the shared part of the prompt still reaches every clip,
            // which is what keeps a run looking like one piece.
            const { libFrames, firstFrame, refImages, continued, overridden, modeForClip, clipState } = clipSetup(pos, i, chainFrame);
            const restore = pipeOv ? applyOverridesTemp(clipState, pipeOv.overrides) : null;
            // One-Take: a checkpoint name unique to this node instance + prompt index, so
            // two MiniMax H3 nodes on the same canvas (or a re-run over old prompt indices)
            // never collide on the same checkpoint file.
            const isOneTake = rs.continuityMode === "onetake";
            const checkpointName = isOneTake ? `${self.id}_${i}` : null;

            const fvsrOn = clipState.upscaleMode === "flashvsr";
            const hiresOn = hiresActive(clipState, ctx.availability);
            // Split Sigma with the TJ Tiled upscaler: it cuts the upscaled latent into windows and runs one 1-step sampler per
            // tile, so the tile count is known up front and each finished tile is one 1/1 progress tick
            const tiledOn = hiresOn && clipState.hiresUpscaler === "tiled";
            const tiledTotal = tiledOn ? tiledTileCount(hiresSizes(clipState).start.width, hiresSizes(clipState).start.height, hiresMp(clipState).final) : 0;
            let tiledDone = 0, tiledMark = Date.now(); const tiledDurs = [];
            const mmss = (ms) => { const t = Math.round(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
            const tiledText = () => {
              const cur = Math.min(tiledDone + 1, tiledTotal);
              let s = `Upscaling — tile ${cur}/${tiledTotal}`;
              if (tiledDurs.length && tiledDone < tiledTotal) {
                const avg = tiledDurs.reduce((a, c) => a + c, 0) / tiledDurs.length;
                s += `\nETA ~${mmss(Math.max(0, avg * (tiledTotal - tiledDone) - (Date.now() - tiledMark)))}`;
              }
              return s;
            };
            const showTiled = () => { hiresBanner.style.whiteSpace = "pre-line"; hiresBanner.textContent = tiledText(); hiresBanner.style.display = "flex";
              setStatus(`Clip ${curClip}/${totClip} · ${tiledText().replace("\n", " · ")}`); };
            const progressNodes = [NODE_IDS.sampler, ...(hiresOn ? [NODE_IDS.hrSampler] : []), ...(tiledOn ? [NODE_IDS.hrTiled] : []), ...(fvsrOn ? [NODE_IDS.fvsr] : []), ...(clipState.upscaleMode === "taomate" ? [NODE_IDS.taoSampler] : [])];
            const onClipProgress = (v, m, nodeId) => {
              if (nodeId === NODE_IDS.hrSampler) hiresBanner.style.display = "flex";
              else if (nodeId === NODE_IDS.taoSampler) {
                hiresBanner.textContent = `TaoMate-RefVSR ${v}/${m}`; hiresBanner.style.display = "flex";
                setStatus(`Clip ${curClip}/${totClip} · TaoMate-RefVSR step ${v}/${m}`);
              }
              else if (nodeId === NODE_IDS.hrTiled) {
                if (m === 1 && v >= 1) { tiledDurs.push(Date.now() - tiledMark); tiledMark = Date.now(); tiledDone++; }
                showTiled();
              }
              else if (nodeId === NODE_IDS.fvsr) setFlashVSRProgress(v, m);
              else {
                fvsrBanner.style.display = "none";
                // Split Sigma: stage 1 is finished and the latent upscale that follows reports no progress, so the banner
                // starts here instead of waiting for the last-step sampler
                const stage1Done = hiresOn && m > 0 && v >= m;
                if (stage1Done && tiledTotal) { if (!tiledDone) tiledMark = Date.now(); showTiled(); }
                else { hiresBanner.textContent = "Upscaling in progress..."; hiresBanner.style.display = stage1Done ? "flex" : "none"; }
                setStepProgress(v, m);
              }
            };
            let res;
            let mem = null;   // memory watcher for this clip; see watchMemory()
            // What the graph builder actually wired — sampler, effective step count and the
            // turbo weights. Turbo overrides the panel's sampler and steps, so recording the
            // panel's copies makes two runs look like the same work when they were not. Left
            // null on the resume path, where this clip's graph was built before the reload.
            let ran = null;
            if (resume && pos === startPos && resume.inFlightPromptId) {
              // This exact clip was already queued before the reload — reconnect to it
              // instead of building and submitting a second copy.
              restore?.();
              setStatus(`Clip ${curClip}/${totClip} · reconnecting to in-flight render…`);
              res = await waitForHistory(resume.inFlightPromptId, {
                onProgress: onClipProgress,
                samplerNode: progressNodes,
              });
            } else {
              let built;
              try {
                built = buildClipGraph(clipState, ctx.availability, {
                  nodeId: self.id,
                  promptText: promptForClip(i, rs),
                  seed: seedForClip(i, rs),
                  firstFrame,
                  lastFrame: (pos === active.length - 1 && !libFrames) ? (rs.lastFrameImage || null) : null,
                  refImages,
                  clipIndex: i,
                  saveLastFrame: true,
                  // Tail previews exist only so the relay can step back past a fade to
                  // black when picking a chain frame — dead weight (and eight temp PNGs
                  // per clip) in every other continuity mode.
                  saveTailPreviews: rs.continuityMode === "lastframe",
                  prevCheckpointName: isOneTake ? prevCheckpointName : null,
                  checkpointName,
                });
              } finally { restore?.(); }
              if (built.codecExpand) built.graph = await expandForCodec(built.graph);
              ran = built.meta;

              setStatus(`Clip ${curClip}/${totClip} · queued`);
              // Watch memory for the length of the clip. A render that runs out of VRAM
              // does not fail on Windows — the driver spills to system RAM, then to the
              // pagefile, and the only symptom is steps taking tens of times longer. That
              // is indistinguishable from a hang once it is over, so the extremes are
              // recorded while it happens and saved with the clip.
              mem = watchMemory();
              try {
                if (rhJobs) res = await rhJobs[pos].catch(async (e) => { await rhCancel(); throw e; });
                else if (rhOn && await onRh(built.graph)) {
                  rhReset();
                  res = await rhRun(built.graph, { onStatus: (t) => {
                    setStatus(`Clip ${curClip}/${totClip} · ${t}`);
                    showRh([`Clip ${curClip}/${totClip}`, "RunningHub", t.replace("RunningHub · ", "")].join("\n"));
                  } });
                } else res = await queuePrompt(built.graph, {   // local GPU (also a RunningHub-selected job with local-only parts)
                  onQueued: (pid) => { if (state._relay) { state._relay.promptId = pid; persist(); } },
                  onProgress: onClipProgress,
                  samplerNode: progressNodes,
                });
              } finally { mem.stop(); if (!rhJobs || pos === active.length - 1) showRh(""); }
            }
            fvsrBanner.style.display = "none"; hiresBanner.style.display = "none";
            if (isOneTake) prevCheckpointName = checkpointName;

            // Captured once, right after the clip actually finishes — reused for both the
            // saved meta (so the Gallery can show/average real per-clip time) and the
            // running ETA estimate below, instead of taking two slightly different
            // Date.now() readings for the same clip.
            const elapsedSec = (Date.now() - clipStart) / 1000;
            const memPeak = mem ? mem.peak() : null;

            const vid = firstOutput(res.byNode, NODE_IDS.save);
            const lastImg = firstOutput(res.byNode, NODE_IDS.saveLF);
            if (vid) {
              clipRecords.push(vid);
              // every clip carries the prompt it was actually rendered from, so the
              // gallery can put that exact text back into the editor
              const clipMeta = metaForVideo(promptForClip(i, rs), {
                clip: curClip, clips: plan.count, seed: seedForClip(i, rs), mode: modeForClip,
                // the editable source text, so "reuse" restores the editor exactly
                prompts: [promptText(rs.prompts?.[i])],
                // lets the Gallery's manual stitch auto-detect that adjacent clips share
                // an overlap and offer to trim it, instead of the user having to remember
                onetake: isOneTake,
                // everything a full Reuse needs to reproduce this exact clip, plus the
                // measured time it actually took (see refreshAvgFromHistory)
                elapsedSec,
                // What the graph actually ran, as opposed to what the panel was showing.
                ...(ran ? {
                  stepsEffective: ran.steps,
                  samplerUsed:    ran.samplerUsed,
                  turboFile:      ran.turboFile,
                  codecOpsd:      ran.codecOpsd || null,
                  pddNfe:         ran.pddNfe,
                  // Post-decode frame ops wired into this clip's graph (null when not run).
                  deblur:  ran.deblur  || null,
                  upscale: ran.upscale || null,
                  hires:   ran.hires   || null,
                } : {}),
                // Memory extremes over this clip. vramFreeMinMiB near zero is the
                // signature of a spill: the step times balloon and nothing errors.
                ...(memPeak || {}),
                // turboLora/turboLoraReference are gated inside metaForVideo() itself now
                // (only recorded when turboMode === "larryvrh"); strength/lowVram are just
                // config for that mode, harmless to keep even when unused.
                turboLoraStrength: rs.turboLoraStrength ?? 1.0, turboLoraLowVram: !!rs.turboLoraLowVram,
                loras: (rs.loras || []).map(l => ({
                  name: l.name || "none", strength: l.strength ?? 1.0,
                  triggerWord: l.triggerWord || "", enabled: l.enabled !== false,
                })),
              }, rs);
              // The library set this clip actually rendered with (its own when overriding), not
              // the node's common one metaForVideo() reads from `rs`.
              clipMeta.assetRef = clipState.assetRef ? { ...clipState.assetRef, ids: [...(clipState.assetRef.ids || [])] } : null;
              clipMeta.frames = clipState.clipFrames;   // this clip's own length, not the global one
              // An inline upscale changes the frame size metaForVideo() can't predict, so
              // re-probe the file. Deblur alone never resizes — skip the round trip for it.
              if (ran?.upscale || ran?.hires) await reconcileGeometry(clipMeta, vid);
              saveMeta(vid.filename, vid.subfolder || "", clipMeta);

              // "Save the un-processed clip too" — the second file the graph wrote straight
              // off the decode. Its own sidecar (no deblur/upscale marker, its own real
              // size), shown in the gallery like any clip, but it never joins the stitch or
              // the last-frame chain — the processed clip above stays the real one.
              const rawVid = ran?.rawVideoNode ? firstOutput(res.byNode, ran.rawVideoNode) : null;
              if (rawVid) {
                const rawMeta = { ...clipMeta,
                  deblur: null, upscale: null, unprocessed: true,
                  processedSibling: vid.filename,
                };
                // clipMeta was reconciled to the UPSCALED size — the raw clip is the
                // decode's own resolution, no pre-op size.
                delete rawMeta.sourceW; delete rawMeta.sourceH;
                const rr = resolveResolution(rs.aspect, rs.megapixels);
                rawMeta.w = rr.width; rawMeta.h = rr.height;
                await reconcileGeometry(rawMeta, rawVid, { noSource: true });
                saveMeta(rawVid.filename, rawVid.subfolder || "", rawMeta);
              }
              showResultVideo(`/view?filename=${encodeURIComponent(vid.filename)}&subfolder=${encodeURIComponent(vid.subfolder || "")}&type=${vid.type || "output"}&t=${Date.now()}`);
              badge.textContent = `CLIP ${curClip}/${totClip} done`;
            }
            if (lastImg) {
              await setLastResult(self.id, { image: lastImg });
              // The chain frame is only ever read by Last Frame Chain. Building it in the
              // other modes copied a PNG into the input folder for every clip that nothing
              // then looked at — they just accumulated there (89 of them before this was
              // noticed). Continuity is fixed for the whole run, so this decides once.
              if (rs.continuityMode === "lastframe") {
                // Prefer the newest trailing frame that is not a fade-to-black; the plain
                // last frame is the fallback when the tail is unreadable or all dark.
                let carry = lastImg;
                const tail = allOutputs(res.byNode, NODE_IDS.tailPrev);
                if (tail.length) {
                  const pick = await pickChainFrame(tail.map(t => ({
                    filename: t.filename, subfolder: t.subfolder || "", type: t.type || "temp",
                  })));
                  if (pick?.picked) {
                    carry = pick.picked;
                    if (pick.steppedBack) console.info("[MMH3] chain frame stepped back past a black tail:", pick.checked);
                  }
                }
                try { chainFrame = await copyOutputToInput(carry.filename, carry.subfolder || "", carry.type || "output"); }
                catch { chainFrame = null; }
              }
            }

            clipTimes.push((Date.now() - clipStart) / 60000);
            // keep the estimate honest using measured clip times
            state.avgMinutesPerClip = +(clipTimes.reduce((a, b) => a + b, 0) / clipTimes.length).toFixed(2);
            saveRelay(pos + 1); refreshPlan();

            if (rs.unloadBetweenClips && pos < active.length - 1) {
              setStatus(`Clip ${curClip}/${totClip} done · freeing VRAM…`);
              await freeMemory();
            }
          }

          // Stitching moved to the Gallery's 🔗 스티치 mode (SPEC A6) — clips are always
          // kept separate here so a stopped/resumed run never has a half-built combined file.
          // One-Take is the one exception: the whole point of the mode is a single
          // continuous take, and consecutive clips share `overlap` seconds by construction
          // (TJ_H3_LatentContinuation handed each clip's head the previous clip's tail), so
          // a plain concat would visibly repeat that stretch. Auto-stitch with that overlap
          // trimmed on a completed run — a stopped run still leaves the per-clip files and
          // checkpoints alone so resuming from A3's override still works.
          // RunningHub runs are joined too: clipRecords is filled in prompt order whatever order the tasks finished in.
          if (rhOn && (await rhConfig()).autoStitch && rs.continuityMode !== "onetake" && !stopRequested
              && clipRecords.length > 1 && clipRecords.length === active.length) {
            setStatus(`Stitching ${clipRecords.length} clips in prompt order…`);
            try {
              const folder = (rs.saveSubfolder || SUBFOLDER).replace(/\\/g, "/");
              // a chained clip starts on the previous clip's last frame, so that one frame is dropped at each join
              const overlap = rs.continuityMode === "lastframe" ? 1 / FPS : null;
              const out = await stitchClips(clipRecords, `${folder}/${rs.filenamePrefix || "MMH3"}_full`, null, overlap, null);
              const total = active.reduce((sum, { i }) => sum + clipSecondsFor(rs, i), 0) - (overlap || 0) * (clipRecords.length - 1);
              const meta = metaForVideo(active.map(({ i }) => promptForClip(i, rs)).join("\n\n"),
                { clips: clipRecords.length, stitched: true, frames: null, durationSeconds: total,
                  prompts: active.map(({ i }) => promptText(rs.prompts?.[i])) }, rs);
              await reconcileGeometry(meta, { filename: out.filename, subfolder: out.subfolder || "" });
              saveMeta(out.filename, out.subfolder || "", meta);
              showResultVideo(`/view?filename=${encodeURIComponent(out.filename)}&subfolder=${encodeURIComponent(out.subfolder || "")}&type=output&t=${Date.now()}`, { final: true });
              stitchedName = out.filename;
            } catch (e) { showPopup(`Stitch failed: ${e?.message || e}`, true); }
          }

          if (rs.continuityMode === "onetake" && rs.oneTakeAutoStitch !== false
              && !stopRequested && clipRecords.length > 1) {
            const overlapSec = framesToSeconds(alignFrameCount(ONE_TAKE_OVERLAP_FRAMES));
            setStatus(`Stitching ${clipRecords.length} clips (One-Take, ${overlapSec.toFixed(3)}s overlap trimmed)…`);
            try {
              const folder = (rs.saveSubfolder || SUBFOLDER).replace(/\\/g, "/");
              const audioOverride = rs.oneTakeAudioOverride && rs.audioLock && rs.lockAudioFile
                ? { filename: rs.lockAudioFile, start: Math.max(0, rs.audioLockTrimStart || 0) }
                : null;
              const out = await stitchClips(
                clipRecords, `${folder}/${rs.filenamePrefix || "MMH3"}_full`, null, overlapSec, audioOverride,
              );
              const url = `/view?filename=${encodeURIComponent(out.filename)}&subfolder=${encodeURIComponent(out.subfolder || "")}&type=output&t=${Date.now()}`;
              // metaForVideo's `frames` is per-clip (rs.clipFrames) — left as-is here it
              // would make the Gallery show this combined file's length as one clip's
              // length. durationSeconds carries the real total; frames:null stops the
              // per-clip value from being misread as this file's own.
              const totalSeconds = active.slice(0, clipRecords.length).reduce((sum, { i }) => sum + clipSecondsFor(rs, i), 0)
                - (clipRecords.length - 1) * overlapSec;
              const oneTakeMeta = metaForVideo(
                active.map(({ i }) => promptForClip(i, rs)).join("\n\n"),
                { clips: clipRecords.length, stitched: true, onetake: true, overlapSeconds: overlapSec,
                  frames: null, durationSeconds: totalSeconds,
                  prompts: (rs.prompts || []).map(promptText) },
                rs,
              );
              // Clips may have been upscaled inline — the stitched file inherits that size.
              await reconcileGeometry(oneTakeMeta, out, { keepFrames: true });
              saveMeta(out.filename, out.subfolder || "", oneTakeMeta);
              showResultVideo(url, { final: true });
              badge.textContent = `FULL · ${clipRecords.length} clips (One-Take)`;
              await setLastResult(self.id, { videoPath: out.path });
              setStatus(`Done — ${clipRecords.length} clips stitched (One-Take) → ${out.filename}`);
              showPopup(`One-Take stitched: ${out.filename}`, false);
            } catch (e) {
              setStatus(`Clips saved, One-Take stitch failed: ${e.message}`);
              showPopup(`One-Take stitch failed: ${e.message} — per-clip files are still on disk.`, true);
            }
          } else if (rs._extendFrom && clipRecords.length === 1 && !stopRequested) {
            // Gallery Extend: one continuation clip was rendered from the source's last
            // frame — concat [source, continuation] into the extended video, trimming the
            // one duplicated seed frame off the continuation's head. Read from the frozen
            // snapshot: the live state is repainted back to the panel during the run.
            const ext = rs._extendFrom;
            setStatus("Stitching the extended clip…");
            try {
              const folder = (rs.saveSubfolder || SUBFOLDER).replace(/\\/g, "/");
              const trimSec = framesToSeconds(alignFrameCount(1));
              const out = await stitchClips(
                [ext.clip, clipRecords[0]], `${folder}/${rs.filenamePrefix || "MMH3"}_full`, null, trimSec, null,
              );
              const url = `/view?filename=${encodeURIComponent(out.filename)}&subfolder=${encodeURIComponent(out.subfolder || "")}&type=output&t=${Date.now()}`;
              const clipPrompts = [ext.sourcePrompt || "", promptForClip(0, rs)];
              const extendMeta = metaForVideo(
                composeStitchedPrompt(clipPrompts),
                { clips: 2, stitched: true, extended: true, frames: null, prompts: clipPrompts },
                rs,
              );
              await reconcileGeometry(extendMeta, out);
              saveMeta(out.filename, out.subfolder || "", extendMeta);
              showResultVideo(url, { final: true });
              badge.textContent = "EXTENDED";
              await setLastResult(self.id, { videoPath: out.path });
              setStatus(`Done — extended → ${out.filename}`);
              showPopup(`Extended: ${out.filename}`, false);
            } catch (e) {
              setStatus(`Continuation saved, stitch failed: ${e.message}`);
              showPopup(`Extend stitch failed: ${e.message} — the new clip is on disk.`, true);
            }
          } else if (clipRecords.length) {
            setStatus(stopRequested ? `Stopped — ${clipRecords.length} clip(s) saved.`
                                    : `Done — ${clipRecords.length} clip(s) saved.${stitchedName ? ` Stitched → ${stitchedName}` : ""}`);
          }

          // Nothing left to resume — a fresh Generate click should never think it's
          // continuing a run that actually finished (or that the user deliberately stopped).
          delete state._relay; persist();
          barInner.style.width = "100%";
          cleanFinish = true;
        } catch (e) {
          delete state._relay; persist();
          if (e.message === "cancelled") { setStatus("Cancelled."); }
          else {
            const why = explainGenerationError(e.message);
            setStatus(why ? `Error: ${why}` : `Error: ${e.message}`);
            showPopup(why || e.message, true);
            if (why) console.warn("[MMH3] underlying error:", e.message);
          }
        } finally {
          fvsrBanner.style.display = "none"; hiresBanner.style.display = "none";
          delete state._extendFrom;   // one-shot: never let a stale flag stitch a later run
          // ComfyUI keeps the models resident after a prompt, so a finished run would
          // otherwise sit on the whole card until the next one. The run is over here —
          // nothing in this node still needs the weights.
          // A clean Split Sigma run keeps ComfyUI's node cache (about 5 GB of RAM for a 10 s clip): with the same
          // seed, changing only the upscaler or the final MP then reuses the LOW steps. Anything else clears it.
          try { await freeMemory({ emptyCache: !(cleanFinish && hiresActive(state, ctx.availability)) }); } catch {}
          // Entry #1 of the Next Gen queue takes over the live panel and restarts, but
          // only on a clean finish — a stopped or errored run shouldn't silently barrel
          // into whatever's queued, so Stop drops the whole queue, not just this run.
          const queued = await takeQueued(stopRequested);
          if (!queued && lastResultURL) showResultVideo(lastResultURL, { final: true });
          // Truly idle now (nothing queued to hand off to) — Next Gen only makes sense
          // while a run is live to append behind, so hide it instead of leaving it sitting
          // there forever after the first Generate of the session.
          if (!queued) { stopWakeAudio(); stopQueueWatch(); nextGenBtn.style.display = "none"; }
          running = false; stopRequested = false;
          genBtn.disabled = false; genBtn.textContent = "▶ Generate";
          renderNextQueue();
          badge.textContent = badge.textContent.replace("● LIVE", "").trim() || badge.textContent;
          stopClock();
          if (queued) {
            Object.assign(state, queued);
            persist(); renderPills(); renderLeft();
            setTimeout(() => runGeneration(), 50);
          }
        }
      }
      // Not `genBtn.onclick = runGeneration` — onclick hands the handler the click Event
      // as its first argument, which would land in `resume` (any truthy value there is
      // treated as a real resume descriptor, not the default `null`) and send every normal
      // click down the resume path with none of the fields it needs.
      genBtn.onclick = () => runGeneration();

      // ══ HELP ════════════════════════════════════════════════════════════════
      const helpEl = el("div", { style: {
        position: "absolute", inset: "0", zIndex: "9998", background: "rgba(11,11,11,0.98)",
        borderRadius: "inherit", display: "none", flexDirection: "column", padding: "14px", boxSizing: "border-box",
      }});
      const helpTop = el("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexShrink: "0", marginBottom: "10px" } });
      helpTop.appendChild(el("div", { text: "MiniMax H3 ONE STUDIO — Help", style: { color: "#fff", fontSize: "14px", fontWeight: "700", flex: "1" } }));
      helpTop.appendChild(button("Close", () => helpEl.style.display = "none", "danger"));
      helpEl.appendChild(helpTop);
      const helpBody = el("div", { style: { flex: "1", overflowY: "auto", display: "flex", flexDirection: "column", gap: "10px" } });
      helpBody.className = "mmh3-lp";
      [
        ["How the relay works",
         "A clip's length is capped by the model's frame grid, so a long video is rendered as several clips, "
         + "one queue submission each. Every clip is saved on its own, and when the run finishes they're "
         + "concatenated into one file. ComfyUI unloads models between submissions, which is what keeps a 16GB "
         + "card from spilling into system memory on a long run."],
        ["Clip length",
         "MiniMax H3 only accepts frame counts on a 17k+5 grid, so the dropdown lists the exact legal lengths "
         + "instead of letting you type seconds that would silently snap. 8.00s (192 frames) is the only option "
         + "that lands on a whole second at 24fps."],
        ["Modes",
         "Text only — prompt alone. First/Last Frame — supply a start (and optionally end) keyframe. "
         + "Reference — up to 9 reference images, addressed in the prompt as <Picture 1>, <Picture 2>…  "
         + "Reference mode uses its own UNET, set separately in Settings."],
        ["Continuity",
         "Last Frame Chain feeds each clip's final frame in as the next clip's first frame — motion continues, "
         + "but colour and detail drift a little every hop, which usually shows past 6-8 clips. Reference keeps a "
         + "face consistent but does not carry motion across the cut. Neither is perfect; that's the model, not the node."],
        ["Live preview",
         "While a clip samples, decoded frames are streamed into the preview box. Raise Preview frames in Settings "
         + "for a moving preview (mp4) rather than a still; it costs a little time per step. Needs comfyui-kjnodes."],
        ["Audio",
         "H3 generates a soundtrack per clip, so a stitched video has an audible seam at each clip boundary. "
         + "For music, lay a separate track over the result instead of relying on the per-clip audio."],
      ].forEach(([title, body]) => {
        const block = el("div", { style: { background: C.bg1, border: `1px solid ${C.border}`, borderRadius: "8px", padding: "10px 12px" } });
        block.appendChild(el("div", { text: title, style: { color: BRAND, fontSize: "12px", fontWeight: "700", marginBottom: "6px" } }));
        block.appendChild(el("div", { text: body, style: { fontSize: "11.5px", lineHeight: "1.65", color: C.text } }));
        helpBody.appendChild(block);
      });
      helpEl.appendChild(helpBody);
      helpOv = { el: helpEl, show() { helpEl.style.display = "flex"; } };

      // ══ MOUNT ═══════════════════════════════════════════════════════════════
      settingsOv = createSettingsOverlay(state, ctx);
      root.appendChild(settingsOv.el);
      // Prompt Edit's Brief / Vision line opens the LLM pickers in a popup.
      ctx.openLlmQuickSettings = (onChange) => settingsOv.openLlmQuick(onChange);

      promptEditOv = createPromptEditOverlay(state, ctx, () => { refreshPlan(); });
      root.appendChild(promptEditOv.el);

      commonOv = createCommonPromptOverlay(state, ctx, () => { refreshPlan(); promptEditOv?.syncCommon?.(); });
      root.appendChild(commonOv.el);

      // Restores the editor from a saved clip's sidecar. Older files only carry the
      // composed `prompt`; treat that as a single clip body so nothing is lost.
      ctx.reusePrompt = (meta) => {
        if (!meta) return false;
        const parts = Array.isArray(meta.prompts) && meta.prompts.length
          ? meta.prompts.slice()
          : [String(meta.prompt || "")];
        if (!parts.some(p => String(p || "").trim())) return false;
        state.prompts = parts.map(t => ({ text: String(t || ""), firstFrame: "", enabled: true }));
        if (Array.isArray(meta.prompts)) {
          // A stitched file's stored prompts are each clip's *composed* text — that clip's
          // own header and footer are already inside them, and the clips may not even
          // share the same ones. Restoring a common header/footer on top would apply them
          // a second time, so for a stitch the shared fields are cleared and each prompt
          // stands alone. A normal clip stores the raw body instead, which does need the
          // header and footer put back around it.
          fieldSetBoth(state, "promptHeader", meta.stitched ? "" : (meta.promptHeader || ""), "");
          fieldSetBoth(state, "promptFooter", meta.stitched ? "" : (meta.promptFooter || ""), "");
        }
        persist();
        refreshPlan();
        promptEditOv?.syncCommon?.();
        renderPrompts();
        return true;
      };

      // Full "make this exact clip again" restore — everything reusePrompt does, plus
      // every render setting saveMeta captured (resolution, sampling, acceleration, both
      // LoRA slots). Same seed on purpose — reproducing the clip exactly is the point;
      // switch Seed mode afterward if a variation is wanted instead. Missing fields (older
      // clips saved before this existed) are skipped rather than clobbering the current
      // panel value with something that was never actually recorded.
      ctx.reuseAll = (meta) => {
        if (!ctx.reusePrompt(meta)) return false;
        // Images first: they decide what the mode pills and reference panel show.
        if (Array.isArray(meta.refImages)) {
          state.refImages = meta.refImages.slice();
          state.refImagesMp = Array.isArray(meta.refImagesMp)
            ? meta.refImagesMp.slice()
            : state.refImages.map(() => 1.0);
        }
        if (meta.firstFrameImage !== undefined) state.firstFrameImage = meta.firstFrameImage || null;
        if (meta.lastFrameImage  !== undefined) state.lastFrameImage  = meta.lastFrameImage  || null;
        if (Array.isArray(meta.refVideos)) state.refVideos = meta.refVideos.map(v => ({ ...v }));
        if (Array.isArray(meta.refAudios)) state.refAudios = meta.refAudios.map(a => ({ ...a }));
        // The library choice comes back with the clip; a clip saved without one (or before the
        // library existed) restores to the file slots, so a leftover library set cannot win over them.
        state.assetRef = normalizeAssetRef(meta.assetRef);
        state.refSource = state.assetRef ? "library" : "files";
        // A restored set is worth showing — leaving its panel collapsed hides the fact
        // that anything came back.
        if (state.refImages?.length || state.refVideos?.length || state.refAudios?.length) {
          state.refTypes = { ...(state.refTypes || {}),
            images: !!state.refImages?.length || state.refTypes?.images !== false,
            videos: !!state.refVideos?.length || !!state.refTypes?.videos,
            audios: !!state.refAudios?.length || !!state.refTypes?.audios };
        }
        if (meta.aspect) state.aspect = meta.aspect;
        if (meta.megapixels != null) state.megapixels = meta.megapixels;
        state.hiresFinish = !!meta.hiresFinish;
        if (meta.hiresStartMp != null) state.hiresStartMp = meta.hiresStartMp;
        if (meta.hiresFinalMp != null) state.hiresFinalMp = meta.hiresFinalMp;
        if ((meta.hiresTiledStartMp ?? meta.hiresKimStartMp) != null) state.hiresTiledStartMp = meta.hiresTiledStartMp ?? meta.hiresKimStartMp;
        if ((meta.hiresTiledFinalMp ?? meta.hiresKimFinalMp) != null) state.hiresTiledFinalMp = meta.hiresTiledFinalMp ?? meta.hiresKimFinalMp;
        if (meta.hiresChunkRows != null) state.hiresChunkRows = meta.hiresChunkRows;
        if (meta.hiresHighSteps != null) state.hiresHighSteps = meta.hiresHighSteps;
        else if (meta.hiresSplitStep != null) state.hiresHighSteps = Math.max(1, 8 - meta.hiresSplitStep);   // clips saved before HIGH became the stored value
        state.hiresUpscaler = (meta.hiresUpscaler === "tiled" || meta.hiresUpscaler === "kimchy") ? "tiled" : "h3";
        if (meta.frames) { state.clipFrames = meta.frames; state.clipLengthCustom = false; }
        if (meta.steps != null) state.steps = meta.steps;
        if (meta.sampler) state.sampler = meta.sampler;
        // A clip saved after the pipeline split carries each axis; one saved before it
        // has only `accel`, holding turbo/solattn/spectrum/none — values that are not
        // valid on any of the new axes, so they get translated the same way
        // migrateLegacyAccel() translates a stored workflow.
        if (meta.attnBackend || meta.turboMode || meta.blockCache) {
          if (meta.turboMode)   state.turboMode   = meta.turboMode;
          if (meta.attnBackend) state.attnBackend = meta.attnBackend;
          if (meta.attnForward) state.attnForward = meta.attnForward;
          if (meta.h3Optimizer) state.h3Optimizer = meta.h3Optimizer;
          if (meta.h3SparseBudget != null) state.h3SparseBudget = meta.h3SparseBudget;
          if (meta.blockCache)  state.blockCache  = meta.blockCache;
          if (meta.useSpectrum != null)        state.useSpectrum        = !!meta.useSpectrum;
          if (meta.useFusedModulation != null) state.useFusedModulation = !!meta.useFusedModulation;
          // Clips written before these were recorded simply leave them alone, which keeps
          // the panel's current values rather than inventing a default the clip never had.
          if (meta.useTorchPatch != null)      state.useTorchPatch      = !!meta.useTorchPatch;
          if (meta.fp16Accum != null)          state.fp16Accum          = !!meta.fp16Accum;
        } else if (meta.accel) {
          if (meta.accel === "turbo")         state.turboMode   = "none";   // larryvrh was removed
          else if (meta.accel === "spectrum") state.useSpectrum = true;
          else if (meta.accel === "solattn")  state.attnBackend = "solattn_kijai";
        }
        if (meta.seed != null) {
          state.seed = meta.seed; state.seedMode = "fixed";
          seedInput.value = meta.seed; seedModeDD.value = "fixed";
        }
        if (meta.turboLora) state.turboLora = meta.turboLora;
        if (meta.turboLoraReference) state.turboLoraReference = meta.turboLoraReference;
        if (meta.turboLoraStrength != null) state.turboLoraStrength = meta.turboLoraStrength;
        if (meta.turboLoraLowVram != null) state.turboLoraLowVram = meta.turboLoraLowVram;
        if (meta.scheduler)  state.scheduler  = meta.scheduler;
        if (meta.denoise != null)    state.denoise    = meta.denoise;
        if (meta.shiftVideo != null) state.shiftVideo = meta.shiftVideo;
        if (meta.shiftAudio != null) state.shiftAudio = meta.shiftAudio;
        if (meta.turboSteps != null)    state.turboSteps    = meta.turboSteps;
        if (meta.slaTurboSteps != null) state.slaTurboSteps = meta.slaTurboSteps;
        if (meta.slaTurboLora)          state.slaTurboLora  = meta.slaTurboLora;
        if (meta.pddNfe)                state.pddNfe            = meta.pddNfe;
        if (meta.pddFile)              state.pddFile           = meta.pddFile;
        if (meta.pddFileReference)     state.pddFileReference  = meta.pddFileReference;
        if (meta.codecOpsd) state.codecOpsd = { on: true, lora: meta.codecOpsd.lora || "", strength: meta.codecOpsd.strength ?? 1 };
        else if (meta.mode === "reference") state.codecOpsd = { ...codecOf(state), on: false };   // the clip was made without it
        if (meta.anyflowFile)          state.anyflowFile       = meta.anyflowFile;
        if (meta.anyflowFileReference) state.anyflowFileReference = meta.anyflowFileReference;
        if (meta.anyflowSteps)         state.anyflowSteps      = meta.anyflowSteps;
        // Inline deblur / upscale the clip was made with — reproduce it. Only for a clip
        // whose pass ran INLINE at generation time: a gallery post-processed file
        // (meta.postProcess set) carries the SOURCE's meta, and §5 Reuse rebuilds that
        // un-processed original, not the upscale-again.
        if (!meta.postProcess) {
          if (meta.deblur !== undefined) state.deblurStrength = meta.deblur || "none";
          if (meta.upscale === null) {
            state.upscaleMode = "none";
          } else if (meta.upscale && meta.upscale.method === "rtx") {
            state.upscaleMode = "rtx";
            if (meta.upscale.scale != null)   state.rtxScale   = meta.upscale.scale;
            if (meta.upscale.quality)         state.rtxQuality = meta.upscale.quality;
          } else if (meta.upscale && meta.upscale.method === "model") {
            state.upscaleMode = "model";
            if (meta.upscale.model)           state.upscaleModel = meta.upscale.model;
          }
        }
        if (Array.isArray(meta.loras)) state.loras = meta.loras.map(l => ({
          name: l.name || "none", strength: l.strength ?? 1.0,
          triggerWord: l.triggerWord || "", enabled: l.enabled !== false,
        }));
        persist();
        refreshPlan();
        renderLeft();
        return true;
      };

      // H3 Image Gallery's own "↩ Reuse Setting" — Image Generator has none of the main
      // clip's accelerator/turbo stack, so this is a separate, much smaller restore than
      // ctx.reuseAll rather than a variant of it: prompt, sub-mode, resolution, LoRAs and
      // (for Reference to Image) the reference image set.
      ctx.reuseImageSettings = (meta) => {
        if (!meta) return false;
        state.generationMode = "imagegen";
        const subMode = ["t2i", "ref2i", "charsheet"].includes(meta.subMode) ? meta.subMode : "t2i";
        state.imageGenMode = subMode;
        if (subMode === "charsheet") state.charSheetPrompt = String(meta.prompt || "");
        else state.imgPrompt = String(meta.prompt || "");
        if (meta.imgAspect) state.imgAspect = meta.imgAspect;
        if (meta.imgPreviewMp != null) state.imgPreviewMp = meta.imgPreviewMp;
        if (meta.imgFinalMp != null) state[subMode === "charsheet" ? "imgFinalMp" : "imgOfficialMp"] = meta.imgFinalMp;
        if (Array.isArray(meta.imgLoras)) state.imgLoras = meta.imgLoras.map(l => ({
          name: l.name || "none", strength: l.strength ?? 1.0,
          triggerWord: l.triggerWord || "", enabled: l.enabled !== false,
        }));
        if (meta.refSource === "library" && meta.assetRef) {
          // a library run: reuse the same assets / project (the copied input files are kept only as a record)
          state.imgRefSource = "library"; state.imgAssetRef = normalizeAssetRef(meta.assetRef);
        } else {
          if (meta.subMode === "ref2i") state.imgRefSource = "files";
          if (Array.isArray(meta.refImages)) state.imgRefImages = meta.refImages.slice();
        }
        if (meta.refImageSize) state.imgRefImageSize = meta.refImageSize;
        if (meta.seed != null) { state.seed = meta.seed; state.seedMode = "fixed"; seedInput.value = meta.seed; seedModeDD.value = "fixed"; }
        if (meta.imgSteps != null) state.imgSteps = meta.imgSteps;
        if (meta.imgSecondPassSteps != null) state.imgSecondPassSteps = meta.imgSecondPassSteps;
        state.imgLatentMode = meta.imgLatentMode === "fizgig" ? "fizgig" : "basic";
        if (meta.imgOfficialSteps != null) state.imgOfficialSteps = meta.imgOfficialSteps;
        if (meta.imgSampler) state.imgSampler = meta.imgSampler;
        if (meta.imgScheduler) state.imgScheduler = meta.imgScheduler;
        if (meta.imgCfg != null) state.imgCfg = meta.imgCfg;
        if (meta.imgShiftOn != null) state.imgShiftOn = !!meta.imgShiftOn;
        if (meta.imgShift != null) state.imgShift = meta.imgShift;
        if (meta.imgPromptWeight != null) state.imgPromptWeight = !!meta.imgPromptWeight;
        if (meta.imgTurboOn != null) state.imgTurboOn = !!meta.imgTurboOn;
        if (meta.imgTurboLora) {
          const turboKey = subMode === "ref2i" ? "imgTurboLoraRef2i" : "imgTurboLoraT2i";
          state[turboKey] = meta.imgTurboLora;
        }
        if (meta.imgTurboLoraStrength != null) state.imgTurboLoraStrength = meta.imgTurboLoraStrength;
        persist();
        renderPills(); renderLeft(); renderPrompts();
        return true;
      };

      // Gallery Extend — render one continuation clip from a finished clip's last frame,
      // then auto-stitch [source, continuation] into one longer video. All render settings
      // come from the source via reuseAll; the caller supplies only the new prompt + seed.
      ctx.runExtend = async ({ sourceClip, seedFrame, prompt, sourcePrompt }) => {
        if (running) { showPopup("A render is already running.", true); return; }
        if (!sourceClip || !seedFrame || !String(prompt || "").trim()) {
          showPopup("Extend needs a clip, a seed frame and a prompt.", true); return;
        }
        ctx.reuseAll(sourceClip.meta || sourceClip);   // best-effort; missing meta just leaves panel defaults
        // The continuation must match the source's real size or the stitch concat fails.
        // reuseAll covers it when the clip has meta; probe the file itself when it doesn't.
        try {
          const info = await getVideoInfo(sourceClip.filename, sourceClip.subfolder || "", "output");
          if (info?.width && info?.height) {
            state.megapixels = Math.max(0.1, Math.round(info.width * info.height / 1e4) / 100);
            const r = info.width / info.height;
            state.aspect = ASPECTS.reduce((best, a) =>
              Math.abs(a.w / a.h - r) < Math.abs(best.w / best.h - r) ? a : best).label;
          }
        } catch {}
        state.prompts = [{ text: String(prompt), firstFrame: seedFrame, enabled: true, override: false }];
        fieldSetBoth(state, "promptHeader", "", ""); fieldSetBoth(state, "promptFooter", "", "");
        state.generationMode = "firstlast";
        state.continuityMode = "none";
        // Extend always renders First/Last. If the source ran in Reference mode its turbo
        // files sit in the *reference* slots, which firstlast never reads — carry them over
        // so the continuation keeps the same accelerator instead of silently dropping it.
        if (!state.pddFile || state.pddFile === "none") state.pddFile = state.pddFileReference || state.pddFile;
        if (!state.turboLora || state.turboLora === "none") state.turboLora = state.turboLoraReference || state.turboLora;
        if (!generationModesFor(state).find(m => m.key === "firstlast")?.enabled) {
          showPopup("Set the First/Last UNET in ⚙ Settings → Models to use Extend.", true);
          return;
        }
        state._extendFrom = {
          clip: { filename: sourceClip.filename, subfolder: sourceClip.subfolder || "" },
          sourcePrompt: sourcePrompt || "",
        };
        persist(); renderPills(); renderLeft(); renderPrompts();
        runGeneration();
      };

      // Preset save / manage dialogs. They persist through the same config route the
      // model pickers use, so a saved preset is not lost with the browser's storage.
      presetDlgs = createPresetDialogs(root, {
        getUserPresets: () => (Array.isArray(state.userPresets) ? state.userPresets.slice() : []),
        setUserPresets: (arr) => {
          state.userPresets = arr;
          persist();
          saveConfig({ user_presets: arr }).catch(() => {});
          renderLeft();
        },
        captureAxes: () => captureAxes(state),
        showPopup,
      });

      galleryOv = createGalleryOverlay(state, ctx);
      root.appendChild(galleryOv.el); fullscreenOverlay(galleryOv.el, root);
      document.body.appendChild(galleryOv.playerEl);   // fullscreen player lives above everything

      imageGalleryOv = createImageGalleryOverlay(state, ctx);
      root.appendChild(imageGalleryOv.el); fullscreenOverlay(imageGalleryOv.el, root);
      root.appendChild(imgPromptExpandEl);
      // Templates read only `state.mode`; T2I and Ref2I each keep their own tag presets.
      imgTemplateOv = createTemplateOverlay({ get mode() { return state.imageGenMode === "ref2i" ? "ref2i" : "t2i"; } }, ctx, txt => {
        fieldSetBoth(state, "imgPrompt", txt, "");   // new English text: the Korean view is written when the KO / EN button is used
        imgInlineBil?.refresh();
        persist();
      }, "minimax_h3");
      root.appendChild(imgTemplateOv.el);
      // Any reference-video picker (left panel media slots, Prompt Edit's per-clip slots)
      // opens this same gallery instead of a separate, badge-less grid of its own.
      ctx.pickVideoFromGallery = (onPick, opts) => galleryOv.showPicker(onPick, opts);

      root.appendChild(helpEl);
      for (const t of ["click", "dblclick", "pointerdown", "mousedown", "wheel"]) queueListOv.el.addEventListener(t, (e) => e.stopPropagation());

      document.addEventListener("keydown", e => {
        if (e.key !== "Escape") return;
        if (galleryOv?.isPlaying()) return;            // the player handles its own Esc
        if (commonOv?.isOpen())    { commonOv.hide(); return; }
        if (promptEditOv?.isOpen()) { promptEditOv.hide(); return; }
        if (galleryOv?.isOpen())   { galleryOv.hide(); return; }
        if (imageGalleryOv?.isOpen()) { imageGalleryOv.hide(); return; }
        if (helpEl.style.display !== "none") { helpEl.style.display = "none"; return; }
        if (queueListOv.el.style.display !== "none") { queueListOv.el.style.display = "none"; return; }
        if (settingsOv?.el.style.display !== "none") { settingsOv.hide(); return; }
      });

      self.addDOMWidget("mmh3_ui", "div", root, { serialize: false, computeSize: () => [NODE_W, ROOT_H] });

      // Every panel, repainted from `state` — used after a workflow restores settings.
      self._mmh3Repaint = () => {
        seedInput.value = state.seed ?? 0;
        renderPills();
        renderLeft();
        renderPrompts();
        refreshPlan();
        ctx._rerenderImages?.();
        promptEditOv?.syncCommon?.();
      };

      renderPills();
      renderLeft();
      renderPrompts();

      // model list drives the LoRA dropdown; fetch once in the background
      getModels().then(d => { ctx.availableModels = d; renderLeft(); }).catch(() => {});
      function loadAudioFiles() {
        getMediaFiles().then(d => { ctx.audioFiles = d.audios || []; renderLeft(); })
                      .catch(() => { ctx.audioFiles = []; });
      }
      loadAudioFiles();
      getNodeAvailability().then(av => {
        ctx.availability = av.available || {};
        ctx.availabilityInfo = av;
        // The panel gates options on this and rendered before it arrived, so redraw.
        renderLeft();
        renderDepBanner(av);
        if (av.core_ok === false) {
          showPopup(`Missing core nodes: ${(av.missing_core || []).join(", ")}`, true);
        } else if ((av.missing_optional || []).length) {
          setStatus(`Idle · optional packs missing: ${(av.missing_optional || []).join(", ")}`);
        }
      }).catch(() => {});

      // ══ RESUME AFTER REFRESH ═══════════════════════════════════════════════
      // A reload wipes this node's JS-side relay loop, but state._relay (persisted via the
      // node's own state, same as everything else on this panel) survives it — saveRelay()
      // inside runGeneration() writes it after every clip. So on load: if it's still there,
      // the run was still going when the page reloaded (a clean finish/stop/error always
      // clears it), and we can rebuild the loop from where it left off. If the clip that
      // was in flight is still in ComfyUI's queue, reconnect to that exact prompt_id
      // instead of submitting a second copy of it (see waitForHistory in runGeneration);
      // if it already finished (or the server restarted) while nobody was watching, the
      // loop just builds that clip fresh, same as any other clip.
      (async function checkResumeRunning() {
        const saved = state._relay;
        // Guards against a stale/older-shaped leftover (e.g. saved before activeIdx or
        // runState existed) driving a broken resume instead of just being dropped.
        if (!saved || !Array.isArray(saved.activeIdx) || !saved.activeIdx.length
            || !(saved.pos < saved.totClip)) {
          if (saved) { delete state._relay; persist(); }
          return;
        }
        let inFlightPromptId = null;
        try {
          const r = await api.fetchApi("/queue");
          const d = await r.json();
          const key = previewNodeKey(self.id);
          const hit = [...(d.queue_running || []), ...(d.queue_pending || [])]
            .find(item => item[2] && Object.prototype.hasOwnProperty.call(item[2], key));
          if (hit) inFlightPromptId = hit[1];
          // finished while the page was reloading: take that result instead of rendering the clip again
          if (!inFlightPromptId && saved.promptId) {
            const h = await (await api.fetchApi(`/history/${saved.promptId}`)).json();
            const st = h[saved.promptId]?.status;
            if (st?.completed && st.status_str !== "error") inFlightPromptId = saved.promptId;
          }
        } catch {}
        setStatus(`Resuming clip ${saved.pos + 1}/${saved.totClip} after reload…`);
        runGeneration({
          pos: saved.pos, activeIdx: saved.activeIdx, chainFrame: saved.chainFrame,
          prevCheckpointName: saved.prevCheckpointName, clipRecords: saved.clipRecords,
          runState: saved.runState, inFlightPromptId,
        });
      })();

      // Wait until the node is on the graph (it has no id while it is being constructed) and the workflow's saved
      // state has been put back, so the run record and the node id are the ones from before the reload.
      setTimeout(resumePostprocess, 1500);

      // Same idea for a segmented LTX Upscale run: state._ltxRelay carries the plan +
      // finished parts + the in-flight segment's prompt_id. A tab-switch reload that
      // kills the JS loop leaves ComfyUI still churning through the queued segments —
      // rebuild the loop and let it finish + concat.
      (async function checkResumeLtxRunning() {
        const R = state._ltxRelay;
        if (!R || !Array.isArray(R.passes) || !Array.isArray(R.parts) || !R.rs
            || !(R.parts.length < R.passes.length)) {
          if (R) { delete state._ltxRelay; persist(); }
          return;
        }
        setStatus(`Resuming LTX Upscale segment ${R.parts.length + 1}/${R.passes.length} after reload…`);
        runLtxUpscale({ resumed: true });
      })();
    };
  },
});
