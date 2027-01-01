// core_minimax.js — MiniMax H3 ONE STUDIO (TJ) constants, state, helpers
import { bilingualSlots } from "../shared/bilingual.js";
import { normalizeRefMod } from "./refmod.js";
export const BRAND = "#7612DA";   // pack-wide TJ purple, same as every other ONE STUDIO node
export const C = {
  lime: BRAND, bg0: "#0b0b0b", bg1: "#111111", bg2: "#181818",
  bg3: "#222222", border: "#2a2a2a", borderH: "#3c3c3c",
  text: "#dedede", muted: "#565656", dim: "#2e2e2e",
  warn: "#ffb347", err: "#ff6767", ok: "#5fd38d",
};

// LEFT_W / NODE_W move together (keeps the right column's own width unchanged) — user:
// 380 -> 330 -> 340.
export const NODE_W       = 1280;   // widened 25% from 1000, then adjusted alongside LEFT_W — the right column is flex:1, so the extra width goes to the preview
export const PREVIEW_SIZE = 620;
export const LEFT_W       = 340;
export const PAD          = 12;
export const SUBFOLDER    = "one_minimax_h3";
// Every preview run (Postprocess's, and any other mode's later) that opts out of the
// real output/ gallery writes here instead, under ComfyUI's own temp/ dir — one fixed
// folder so Settings → Output can report its total size and clear it in one shot.
export const TEMP_PREVIEW_SUBFOLDER = "one_minimax_h3_preview";
export const API          = "/minimax_h3_one";
export const LS_KEY       = "minimax_h3_one_state_v1";
// Bump to re-run migrateLegacyAccel once on the next load, when a past revision of it
// left states wrong. v1 = original boolean flag; v2 = SLA no longer hijacks the backend.
export const PIPELINE_MIGRATION = 2;

export const FPS = 24;

// The model only accepts frame counts on the 17k+5 grid (comfy_extras/nodes_minimax_h3.py:
// `while n % 17 != 5: n += 1`). Free-form seconds would silently snap up, so the UI offers
// the exact ladder instead. Trained range is ~124-362 frames.
export const CLIP_LENGTHS = (() => {
  const out = [];
  for (let n = 124; n <= 362; n += 17) {
    const sec = n / FPS;
    out.push({ frames: n, seconds: sec, label: `${sec.toFixed(2)}s  (${n}f)` });
  }
  return out;
})();
export const DEFAULT_FRAMES = 192;   // 8.000s — the only exact-second option at 24fps

export function framesToSeconds(frames) { return frames / FPS; }

// Mirrors comfy_extras/nodes_minimax_h3.py's align_frame_count — the video latent grid
// only accepts 17k+5 frame counts, always rounding up. Used to compute the *actual*
// overlap TJ_H3_LatentContinuation applied, so a One-Take auto-stitch trims exactly
// that much.
export function alignFrameCount(n) {
  let f = Math.max(5, Math.round(n));
  while (f % 17 !== 5) f++;
  return f;
}

// Per-clip time override (Prompt Edit): a clip with `timeOverride` on renders `timeSec` seconds
// (1 s up) instead of the global clip length. The model only takes 17k+5 frames, so the length
// snaps to the nearest such count (1 s -> 22 frames); the top is the global list's longest clip.
export const CLIP_MAX_FRAMES = 362;
// Clip times are handled in half-second steps: a typed or computed value in between rounds to the
// nearest half second (a tie goes up), from 1 s to 15 s.
export const snapHalf = (sec) => Math.round(sec * 2) / 2;
export const snapClipSec = (sec) => Math.min(15, Math.max(1, snapHalf(sec)));
// A typed length is first turned into the frame count the model can really render (nearest 17k+5, i.e.
// rounded down or up, whichever is closer), and that real length - in half seconds - is what gets stored:
// 12 s -> 294 frames (12.25 s) -> 12.5. So the box, the CLIPS list and the render always agree.
export function clipSecForTyped(sec) {
  const k = Math.min(21, Math.max(1, Math.round((sec * FPS - 5) / 17)));
  return snapClipSec((17 * k + 5) / FPS);
}
export function clipFramesFor(state, i) {
  const p = (state.prompts || [])[i];
  if (p && typeof p === "object" && p.timeOverride && p.timeSec > 0) {
    const k = Math.max(1, Math.round((snapClipSec(p.timeSec) * FPS - 5) / 17));
    return Math.min(CLIP_MAX_FRAMES, 17 * k + 5);
  }
  return state.clipFrames ?? DEFAULT_FRAMES;
}
export function clipSecondsFor(state, i) { return framesToSeconds(clipFramesFor(state, i)); }

/** Running clock of the run, in half-second steps: { start, end, sec } per prompt; a switched-off clip has start/end null.
 *  `sec` is the planned length (what was typed, or the global length); the frames really rendered are clipFramesFor().
 *  With Continuity = One-Take each clip after the first shares 1.625 s (39 frames) with the one before it, so the finished
 *  video is shorter: fstart / fend are the clip's place in that stitched video (null otherwise). */
export const ONE_TAKE_OVERLAP_SEC = 39 / 24;
export function clipTimeline(state) {
  let t = 0, ft = 0, first = true;
  const oneTake = state.continuityMode === "onetake";
  return (state.prompts || []).map((p, i) => {
    const o = p && typeof p === "object" && p.timeOverride && p.timeSec > 0;
    const sec = o ? snapClipSec(p.timeSec) : snapHalf(framesToSeconds(state.clipFrames ?? DEFAULT_FRAMES));
    if (!promptEnabled(p)) return { start: null, end: null, sec, fstart: null, fend: null };
    const row = { start: t, end: t + sec, sec, fstart: null, fend: null };
    if (oneTake) {
      row.fstart = ft;
      row.fend = ft + (first ? sec : Math.max(0, sec - ONE_TAKE_OVERLAP_SEC));
      ft = row.fend; first = false;
    }
    t += sec;
    return row;
  });
}

// A shot's start time is the "At MM:SS.mmm" right after its [Shot N] marker. An "At 00:02.000," further into the
// paragraph (One-Take writes its 2-second development that way) belongs to the text and is left alone.
const SHOT_LEAD_TIME_RE = /^([ \t>*_#-]*\[{1,2}[ \t]*(?:Shot|SHOT|shot|샷)[ \t]*\d+\]{1,2}[ \t:]*)At[ \t]+(\d{1,2}):(\d{2}(?:\.\d+)?)([ \t]*,?[ \t]*)/i;
const SHOT_NUM_RE = /(\[{1,2}[ \t]*(?:Shot|SHOT|shot|샷)[ \t]*)(\d+)(\])/;
const fmtShotTime = (s) => {
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${String(m).padStart(2, "0")}:${r.toFixed(3).padStart(6, "0")}`;
};

/** The [Shot N] blocks of a clip's text, each with the start second it names (null = none written). */
function shotBlocks(text) {
  const raw = String(text || "");
  SHOT_LINE_RE.lastIndex = 0;
  const marks = [];
  let m;
  while ((m = SHOT_LINE_RE.exec(raw)) !== null) marks.push({ at: m.index, line: m[0] });
  return marks.map((mk, k) => {
    const tm = SHOT_LEAD_TIME_RE.exec(mk.line);
    return { from: mk.at, to: k + 1 < marks.length ? marks[k + 1].at : raw.length, line: mk.line,
             start: tm ? (+tm[2]) * 60 + (+tm[3]) : null };
  });
}

/** [{ n, start, end }] per shot of one clip, in seconds from the clip's own start (end of the last = clipSec). */
export function shotRanges(text, clipSec) {
  const blocks = shotBlocks(text);
  const starts = blocks.map((b, k) => (k === 0 ? 0 : (b.start ?? null)));
  return blocks.map((b, k) => {
    const next = starts.slice(k + 1).find(v => v != null);
    return { n: k + 1, start: starts[k] ?? 0, end: next ?? clipSec };
  });
}

/**
 * A clip is its own video, so its shots start over: [Shot 1] with no timestamp, the next ones
 * counted from there. Time only carries on between the shots of the same clip. Text with no
 * [Shot N] marker is returned as it is.
 */
export function rebaseShots(text) {
  const raw = String(text || "");
  const blocks = shotBlocks(raw);
  if (!blocks.length) return raw;
  const base = blocks[0].start ?? 0;
  let out = raw.slice(0, blocks[0].from);
  blocks.forEach((b, k) => {
    let block = raw.slice(b.from, b.to);
    const nl = block.indexOf("\n");
    let head = nl < 0 ? block : block.slice(0, nl);
    const rest = nl < 0 ? "" : block.slice(nl);
    head = head.replace(SHOT_NUM_RE, (_, a, _n, c) => `${a}${k + 1}${c}`);
    if (k === 0) {
      // Shot 1 has no timestamp, and "the camera cuts to" no longer makes sense for the opening shot.
      head = head.replace(SHOT_LEAD_TIME_RE, "$1")
        .replace(/(\][ \t:]*)the camera cuts to[ \t]+(\w)/i, (_, a2, c) => a2 + c.toUpperCase());
    }
    else if (b.start != null) head = head.replace(SHOT_LEAD_TIME_RE, (_, pre, _m, _s, post) => `${pre}At ${fmtShotTime(Math.max(0, b.start - base))}${post}`);
    out += head + rest;
  });
  return out;
}

/**
 * A clip's shots moved later by `offsetSec` and numbered from `startNo`, for putting a clip's text after the one before
 * it (Merge clips). Every shot time moves by the offset; the first shot, which has no time written, gets "At <offset>,".
 * Text with no [Shot N] marker is returned as it is.
 */
export function shiftShots(text, offsetSec, startNo) {
  const raw = String(text || "");
  const blocks = shotBlocks(raw);
  if (!blocks.length) return raw;
  let out = raw.slice(0, blocks[0].from);
  blocks.forEach((b, k) => {
    const block = raw.slice(b.from, b.to);
    const nl = block.indexOf("\n");
    let head = nl < 0 ? block : block.slice(0, nl);
    const rest = nl < 0 ? "" : block.slice(nl);
    head = head.replace(SHOT_NUM_RE, (_, a, _n, c) => `${a}${startNo + k}${c}`);
    if (b.start != null) head = head.replace(SHOT_LEAD_TIME_RE, (_, pre, _m, _s, post) => `${pre}At ${fmtShotTime(b.start + offsetSec)}${post}`);
    else if (k === 0 && offsetSec > 0) head = head.replace(/^([ \t>*_#-]*\[{1,2}[ \t]*(?:Shot|SHOT|shot|샷)[ \t]*\d+\]{1,2}[ \t:]*)/, (m) => `${m}At ${fmtShotTime(offsetSec)}, `);
    out += head + rest;
  });
  return out;
}

/** How many [Shot N] markers a clip's text has. */
export const shotCount = (text) => shotBlocks(text).length;

/**
 * A long text whose shot times run over the WHOLE piece (a long shot) cut into consecutive clips by time: clip k covers
 * [lens[0] + ... + lens[k-1], + lens[k]). A shot belongs to the clip its start time falls in (the first shot starts at 0, a shot
 * with no time continues from the one before). Every clip starts over: its shots are numbered from 1 and timed from its own
 * start. Returns [{ text, from, to }] for the clips that got at least one shot (from / to in seconds of the whole piece).
 */
export function splitShotsByTime(text, lens) {
  const raw = String(text || "");
  const blocks = shotBlocks(raw);
  if (!blocks.length || !lens.length) return [];
  const edges = [];
  let acc = 0;
  for (const l of lens) { edges.push(acc); acc += l; }
  const buckets = lens.map(() => []);
  let last = 0;
  blocks.forEach((b, k) => {
    const start = k === 0 ? 0 : (b.start ?? last);
    last = start;
    let w = 0;
    while (w + 1 < edges.length && edges[w + 1] <= start + 0.001) w++;
    buckets[w].push(raw.slice(b.from, b.to).replace(/\s+$/, ""));
  });
  return buckets
    .map((list, w) => ({ text: list.length ? rebaseShots(list.join("\n")) : "", from: edges[w], to: edges[w] + lens[w] }))
    .filter(c => c.text);
}

/**
 * Writes the shot times of one clip in half-second steps. A time between two half seconds goes to the
 * nearest one; a time exactly halfway (x.25 / x.75) goes the way the clip's own real render length rounds
 * to its half-second value - the clip rendered longer than its half-second value (rounded down) sends
 * the tie down, shorter or equal (rounded up) sends it up. Every shot starts at least half a second after
 * the one before it. `realSec` is the clip's real length (frames / 24); text with no timestamp is returned as it is.
 */
export function snapShotTimes(text, realSec) {
  const raw = String(text || "");
  const blocks = shotBlocks(raw);
  if (blocks.length < 2) return raw;
  const tieUp = snapClipSec(realSec) >= realSec - 1e-9;
  const snap = (x) => {
    const f = x * 2, fl = Math.floor(f + 1e-9);
    return (Math.abs(f - fl - 0.5) < 1e-6 ? (tieUp ? fl + 1 : fl) : Math.round(f)) / 2;
  };
  let out = raw.slice(0, blocks[0].from), prev = 0;
  blocks.forEach((b, k) => {
    let block = raw.slice(b.from, b.to);
    if (k > 0 && b.start != null) {
      const at = Math.max(snap(b.start), prev + 0.5);
      prev = at;
      const nl = block.indexOf("\n");
      const head = (nl < 0 ? block : block.slice(0, nl)).replace(SHOT_LEAD_TIME_RE, (_, pre, _m, _s, post) => `${pre}At ${fmtShotTime(at)}${post}`);
      block = head + (nl < 0 ? "" : block.slice(nl));
    }
    out += block;
  });
  return out;
}

// ── One-Take rules for the brief writer (ONE_TAKE_Guide_Korean, chapter 8) ────────────────────────
/** Whether Prompt Write / Refine should follow the One-Take guide: Continuity is One-Take and the box is ticked. */
export const oneTakeLlmOn = (state) => state.continuityMode === "onetake" && !!state.oneTakeLlm;

/** The rule block added to the brief request. `lens` = each clip's length in seconds; `prevEnding` = how the clip before ends. */
export function oneTakeRules(lens, prevEnding = "") {
  const cutoff = (l) => Math.max(0, l - 1.7).toFixed(1);
  const lines = [
    "ONE-TAKE MODE - the clips are chained into one continuous, unbroken take.",
    "How it works: consecutive clips overlap by 39 frames (1.625 s). The first 1.625 s of clip N+1 re-renders the last 1.625 s of clip N, "
    + "so the start of clip N+1 is a copy of the end state of clip N, not new content. New content of a clip begins at 2.0 s.",
    "Rules:",
    "1. Use exactly one [Shot 1] per clip. Never write [Shot 2] or higher - a shot number means a cut.",
    "2. Write the development at 2.0 s in the same paragraph, as \"At 00:02.000, ...\" (later beats the same way, in the same paragraph).",
    "3. End every clip by stating its exact final state, as if describing the last frame frozen: pose, direction, speed, camera position.",
    "4. Open every clip after the first by copying that final state word for word - keep the noun phrases exactly, change only the verbs "
    + "to \"is already ...ing\" / \"still\". Never rephrase it.",
    "5. Finish fast or irreversible actions (strikes, jumps, throws, opening doors, sudden expressions) at least 1.7 s before the clip ends"
    + (lens.length ? ` (cut-off per clip: ${lens.map((l, i) => `clip ${i + 1} ${cutoff(l)} s`).join(", ")})` : "")
    + "; only slow, sustainable motion at the seam.",
    "6. End each clip in motion (a moving vector), not stopped.",
    "7. Describe every element on screen - supporting characters, VFX (and the direction they dissipate), props, performance, crowd - with identical wording on both sides of each seam.",
    "8. State direction (left / right / clockwise) and speed (same steady pace) explicitly; the camera keeps moving too.",
    "9. Start each clip with: \"The entire clip is a single uninterrupted shot with no cuts.\" and, from clip 2 on, "
    + "\"The clip continues the same unbroken take; <the copied end state>.\"",
  ];
  if (prevEnding) lines.push("", `The clip before this one ends with: "${prevEnding}" - open this clip with that state, copied as rule 4 says.`);
  return lines.join("\n");
}

/**
 * One-Take clips have a single [Shot 1]: any [Shot N] after it is folded into its paragraph (its "At ...," stays), and a clip
 * without the "single uninterrupted shot" sentence (in `context` - the clip's header - or in the text) gets it right after [Shot 1].
 */
export function oneTakeFixShots(text, context = "") {
  const raw = String(text || "");
  const blocks = shotBlocks(raw);
  if (!blocks.length) return raw;
  let out = raw;
  if (blocks.length > 1) {
    out = raw.slice(0, blocks[0].from) + raw.slice(blocks[0].from, blocks[0].to).replace(/\s+$/, "");
    for (let k = 1; k < blocks.length; k++) {
      const part = raw.slice(blocks[k].from, blocks[k].to).replace(/^[ \t>*_#-]*\[{1,2}[ \t]*(?:Shot|SHOT|shot|샷)[ \t]*\d+\][ \t:]*/, "").trim();
      out += " " + part.replace(/\bthe camera cuts to\b/i, "the camera moves to");   // one take: no cut
    }
  }
  if (!/single uninterrupted shot/i.test(`${context}\n${out}`)) {
    out = out.replace(/(\[{1,2}[ \t]*(?:Shot|SHOT|shot|샷)[ \t]*1\][ \t:]*)/, "$1The entire clip is a single uninterrupted shot with no cuts. ");
  }
  return out;
}

/** Rule breaks worth a warning, per clip: [{ clip, msg }]. `briefs` = each clip's whole brief text, in order. */
export function oneTakeIssues(briefs) {
  const out = [];
  briefs.forEach((b, i) => {
    const text = String(b || "");
    const n = i + 1;
    if (!/single uninterrupted shot/i.test(text)) out.push({ clip: n, msg: "no 'single uninterrupted shot' sentence" });
    if (i > 0) {
      const at = text.search(/\[{1,2}[ \t]*(?:Shot|SHOT|shot|샷)/);
      const head = at >= 0 ? text.slice(Math.max(0, at - 700), at + 700) : text.slice(0, 1400);
      if (!/\balready\b|\bstill\b/i.test(head)) out.push({ clip: n, msg: "opening does not copy the previous end state (no 'already' / 'still')" });
    }
  });
  return out;
}

// One-Take's overlap window, in real (24fps) frames — fixed, not user-configurable.
// The stitch trim has to match exactly what TJ_H3_LatentContinuation used, and letting
// the two drift apart (e.g. changed mid-run) would silently mis-stitch a finished run,
// so this is one constant both the graph builder and the auto-stitch trim read from.
// 39 already sits on the video grid (align_frame_count is a no-op on it) and converts to
// an exact audio-latent step count (39/24*40 = 65, no rounding) — see
// SPEC_MINIMAX_H3_NEXT_ROUND.md §B2.
export const ONE_TAKE_OVERLAP_FRAMES = 39;

/**
 * The larryvrh turbo LoRA for the current mode.
 *
 * Reference mode has its own slot because a turbo LoRA is trained against one base
 * model, but it falls back to the main one when unset — that keeps a setup that only
 * ever filled the main slot working in Reference mode exactly as it did before.
 */
export function turboLoraForMode(state) {
  const isRef = (state.generationMode || "t2v") === "reference";
  const pick = (isRef && state.turboLoraReference && state.turboLoraReference !== "none")
    ? state.turboLoraReference
    : state.turboLora;
  return (pick && pick !== "none") ? pick : "";
}

/**
 * Whether the selected turbo actually runs, and why not when it doesn't.
 *
 * Both packs fail softly here rather than throwing mid-run: a missing LoRA or an
 * uninstalled pack just means the run falls back to the normal step count.
 */
export function effectiveTurbo(state, avail) {
  const want = state.turboMode || "none";
  if (want === "none") return { mode: "none", fellBack: false };

  const installed = (name) => !(avail && Object.keys(avail).length) || !!avail[name];

  // larryvrh / SLA Turbo were removed from the Turbo menu; an old saved state falls back to normal steps
  if (want === "larryvrh" || want === "lightx2v")
    return { mode: "none", fellBack: true, reason: "This Turbo method was removed — pick Turbo LoRA (Basic) or AnyFlow2." };

  if (want === "anyflow2") {
    if (!anyflowFileForMode(state))
      return { mode: "none", fellBack: true, reason: "No AnyFlow2 LoRA (.pt) set for this mode — turbo skipped." };
    if (!installed("AnyFlow2LoraLoader") || !installed("AnyFlow2Sigmas"))
      return { mode: "none", fellBack: true, reason: "The AnyFlow2 nodes are not installed (custom_nodes/AnyFlow2) — turbo skipped." };
    return { mode: "anyflow2", fellBack: false };
  }

  if (want === "larryvrh") {
    if (!turboLoraForMode(state))
      return { mode: "none", fellBack: true, reason: "No turbo LoRA set — turbo skipped." };
    if (!installed("MiniMaxH3TurboLoRA"))
      return { mode: "none", fellBack: true, reason: "comfyui-minimax-h3-turbo is not installed — turbo skipped." };
    return { mode: "larryvrh", fellBack: false };
  }

  // PDD is core-native since ComfyUI v0.35.0 (#15908): the ComfyUI-converted Acc checkpoint
  // loads as a plain model-only LoRA that expands the final projection into its per-interval
  // head bank, and FinalLayer picks the right head per step off the sampler's own schedule.
  // No apply node, no dedicated pack — just the file. (The raw alibaba-pai Acc file won't
  // load: its DiffSynth key names map to nothing, so it silently applies 0 patches. On a
  // pre-v0.35.0 core the shape-changing LoRA load errors at patch time — a loud failure.)
  if (want === "pdd") {
    if (!pddFileForMode(state))
      return { mode: "none", fellBack: true, reason: "No PDD Acc file set for this mode — turbo skipped." };
    return { mode: "pdd", fellBack: false };
  }

  // lightx2v is a plain LoRA, but without the SLA kernel it was distilled against it
  // contributes nothing but its own load time, so treat a missing SLA pack as a
  // fallback rather than quietly running a LoRA that can't pay off.
  if (!state.slaTurboLora || state.slaTurboLora === "none")
    return { mode: "none", fellBack: true, reason: "No SLA turbo LoRA set — turbo skipped." };
  if (!installed("H3SLAAttention"))
    return { mode: "none", fellBack: true, reason: "H3 SLA Attention is not installed — the lightx2v LoRA gives no speedup without it." };
  return { mode: "lightx2v", fellBack: false };
}

/**
 * 7+1 hi-res finish: the first 7 of the 8 turbo steps run at Start MP, the latent is scaled
 * up, and the last step refines it at Final MP. Runs with Turbo LoRA (Basic) or with Turbo None
 * (an 8-step checkpoint that already has the turbo baked in).
 */
export function hiresActive(state, avail) {
  const tm = effectiveTurbo(state, avail).mode;
  return !!state.hiresFinish && (tm === "pdd" || tm === "anyflow2" || (state.turboMode || "none") === "none");
}

/**
 * How many tiles the TJ Tiled upscaler samples for a source of srcW x srcH at `mp` megapixels: it cuts the upscaled
 * latent into 44 x 56 windows (tj_latent_upscale_tiled_mp.py: compute_target_hw_by_mode / compute_window_coords).
 */
export function tiledTileCount(srcW, srcH, mp) {
  const curW = Math.floor(srcW / 16) * 16, curH = Math.floor(srcH / 16) * 16;
  const aspect = curW / curH;
  const rawH = Math.sqrt(Math.max(1, Math.min(8.5, mp)) * 1_000_000 / aspect), rawW = rawH * aspect;
  const px = v => Math.max(32, Math.round(v / 32) * 32);
  const lat = v => Math.max(2, Math.floor(px(v) / 16 / 2) * 2);
  const coords = (total, win, overlap) => {
    if (total <= win) return [0];
    const stride = Math.max(2, Math.floor((win - overlap) / 2) * 2);
    const out = [];
    for (let c = 0; c < total - win; c += stride) out.push(c);
    if (!out.length || out[out.length - 1] !== total - win) out.push(total - win);
    return out;
  };
  const H = lat(rawH), W = lat(rawW);
  const winH = Math.min(H, 44), winW = Math.min(W, 56);
  return coords(H, winH, Math.min(12, Math.floor(winH / 3))).length * coords(W, winW, Math.min(16, Math.floor(winW / 3))).length;
}

/** The state the 7+1 last-step builders read, for Postprocess → Latent Upscale (Use H3): its own settings, not the main ones. */
export function ppH3State(s, kind = "fl") {
  return {
    // "ref" = a Reference-mode H3 clip (Ref2VA model + its LoRA slot); everything else is First/Last (FL2VA)
    generationMode: kind === "ref" ? "reference" : "firstlast", hiresFinish: true,
    // the models come from Settings: the main one per mode, or the fixed 7+1 last step model
    unetFirstLast: s.unetFirstLast, unetReference: s.unetReference,
    hiresLastFixed: !!s.ppH3LastFixed, hiresLastModel: s.hiresLastModel,
    clipName: s.clipName, vaeVideo: s.vaeVideo, videoDecoder: s.videoDecoder, vaeAudio: s.vaeAudio,
    // the LoRAs are Postprocess's own
    turboMode: s.ppH3TurboMode, pddFile: s.ppH3PddFile, pddFileReference: s.ppH3PddFileReference, pddLoraStrength: s.ppH3PddStrength,
    hiresUpscaler: s.ppH3Upscaler, hiresFinalMp: s.ppH3FinalMp, hiresTiledFinalMp: s.ppH3TiledFinalMp,
    hiresChunkRows: s.ppH3ChunkRows, hiresNoOpt: s.ppH3NoOpt,
    // the clip's Turbo step count (the sigma schedule it was made with) and how many HIGH Sigma steps this refine runs (the rest of that schedule is skipped)
    hiresTotalOverride: s.ppH3Steps ?? 8, hiresHighSteps: s.ppH3HighSteps ?? 1,
    loras: [], sampler: "euler", scheduler: "simple", shiftVideo: 12, shiftAudio: 3,
  };
}

/** The TJ Tiled node's `model_name` for each upscale choice (undefined = its trained network, the graph default). */
export const PP_H3_UP_MODELS = { neural: undefined, bicubic: "None (Bicubic)", trilinear: "None (Trilinear)" };

/** Which model family Postprocess → Latent Upscale (Use H3) runs a clip on: "ref" for a Reference-mode H3 clip, else "fl". */
export function ppH3Kind(meta) {
  return meta && meta.mode === "reference" ? "ref" : "fl";
}

/** Width x height for `mp` megapixels at a source clip's own aspect ratio, 32-aligned. */
export function sizeForMp(srcW, srcH, mp) {
  const ratio = (srcW || 16) / (srcH || 9);
  const h = Math.sqrt(Math.max(0.1, mp) * 1_000_000 / ratio);
  const snap = v => Math.max(32, Math.round(v / 32) * 32);
  return { width: snap(h * ratio), height: snap(h) };
}

/** Start / Final MP of the selected 7+1 upscaler — A and B keep separate values. */
export function hiresMp(state) {
  const typed = hiresMpTyped(state);
  // A Final MP under Start MP would make the "upscale" shrink the picture: use Start MP instead (the typed value stays in state).
  return { start: typed.start, final: Math.max(typed.final, typed.start) };
}

/** Start / Final MP exactly as typed, for the input fields and the "raised to Start MP" note. */
export function hiresMpTyped(state) {
  return state.hiresUpscaler === "tiled"
    ? { start: state.hiresTiledStartMp ?? 0.5, final: state.hiresTiledFinalMp ?? 2.0 }
    : { start: state.hiresStartMp ?? 0.7, final: state.hiresFinalMp ?? 1.6 };
}

/** Stage-1 size, the size the latent upscaler lands on (both 32-aligned), and the ratio between them. */
export function hiresSizes(state) {
  const mp = hiresMp(state);
  const start = resolveResolution(state.aspect, mp.start);
  const final = resolveResolution(state.aspect, mp.final);
  return { start, final, scale: Math.round(final.width / start.width * 1000) / 1000 };
}

/** Split Sigma total = the Turbo step count (Turbo LoRA steps); Turbo None keeps the fixed 8 of an 8-step checkpoint. TOTAL = LOW + HIGH. */
export function hiresTotalSteps(state) {
  if (state.hiresTotalOverride != null) return Math.max(2, Math.round(Number(state.hiresTotalOverride)) || 8);   // Postprocess → Latent Upscale sets its own
  if ((state.turboMode || "none") === "none") return 8;
  if (state.turboMode === "anyflow2") return Math.max(2, Math.round(Number(state.anyflowSteps) || 4));
  const n = Math.round(Number(state.pddNfe) || 8);
  return Math.max(2, n);
}
/** HIGH Sigma steps (run at Final MP after the latent upscale), 1 .. total-1; default 1 for both upscalers. */
export function hiresHighSteps(state) {
  const total = hiresTotalSteps(state);
  const n = Math.round(Number(state.hiresHighSteps ?? 1));
  return Math.min(total - 1, Math.max(1, Number.isFinite(n) ? n : 1));
}
/** Split Sigma step: the first LOW (= total - HIGH) steps run at Start MP, the rest at Final MP. */
export function hiresSplitStep(state) {
  return hiresTotalSteps(state) - hiresHighSteps(state);
}

/** Steps this run will actually sample at, given the turbo selection. */
export function effectiveSteps(state, avail) {
  const t = effectiveTurbo(state, avail).mode;
  if (hiresActive(state, avail)) return hiresTotalSteps(state);
  if (t === "anyflow2") return Math.max(1, Math.round(Number(state.anyflowSteps) || 4));
  if (t === "larryvrh") return Math.max(1, Math.round(state.turboSteps ?? 4));
  if (t === "lightx2v") return Math.max(1, Math.round(state.slaTurboSteps ?? 6));
  // Turbo LoRA (Basic): an ordinary step count — any turbo LoRA can be loaded, so there is
  // no fixed list. pddNfe is the saved key (string) from when this was a dedicated mode.
  if (t === "pdd") return Math.max(1, Math.round(Number(state.pddNfe) || 8));
  return Math.max(1, Math.round(state.steps ?? 20));
}

/**
 * The PDD Acc file for the current mode.
 *
 * The release is per-variant — Ref2VA for reference, FL2VA for first-last — and pairing a
 * file with the wrong UNET is a silent quality failure rather than an error, so the two
 * are kept in separate slots instead of one field the user has to remember to change.
 */
export function anyflowFileForMode(state) {
  const isRef = (state.generationMode || "t2v") === "reference";
  const pick = isRef ? state.anyflowFileReference : state.anyflowFile;
  return (pick && pick !== "none") ? pick : "";
}

export function pddFileForMode(state) {
  const isRef = (state.generationMode || "t2v") === "reference";
  const pick = isRef ? state.pddFileReference : state.pddFile;
  return (pick && pick !== "none") ? pick : "";
}

/**
 * Clips are driven by the prompts, not by a duration field: one prompt, one clip.
 *
 *     total clips   = prompts.length
 *     total seconds = total clips x clip length
 *
 * Total length is therefore a readout, never an input: change the clip length or add a
 * prompt and it follows.
 *
 * There used to be a per-prompt repeat count. It only ever resent the same text, so the
 * extra clips re-enacted the same beat with a different seed — to actually carry a scene
 * forward you write the next prompt, and Last Frame Chain continues the picture.
 */
/**
 * Seconds from what someone would actually type for a length: `3:20`, `200`, `200s`,
 * `3m20s`, `3분 20초`. Returns 0 when there is nothing usable, so callers can fall back.
 */
export function parseTargetSeconds(text) {
  const raw = String(text || "").trim().toLowerCase();
  if (!raw) return 0;

  const clock = raw.match(/^(\d+)\s*:\s*([0-5]?\d(?:\.\d+)?)$/);       // 3:20
  if (clock) return (+clock[1]) * 60 + (+clock[2]);

  // 3m20s / 3분 20초 / 3분 / 20초 — either script, both parts optional
  const min = raw.match(/(\d+(?:\.\d+)?)\s*(?:m|min|mins|minute|minutes|분)/);
  const sec = raw.match(/(\d+(?:\.\d+)?)\s*(?:s|sec|secs|second|seconds|초)/);
  if (min || sec) return (min ? +min[1] * 60 : 0) + (sec ? +sec[1] : 0);

  const plain = raw.match(/^(\d+(?:\.\d+)?)$/);                         // bare number = seconds
  return plain ? +plain[1] : 0;
}

/** Image → Brief source modes: how many images, and what the brief writer does with them. */
export const IMAGE_BRIEF_MODES = [
  { key: "fl",  label: "First/Last (max 2)", max: 2,
    hint: "image 1 = the starting frame, image 2 = the ending frame — write the brief as a first/last-frame shot" },
  { key: "ref", label: "Reference (max 9)",  max: 9,
    hint: "each image is a <Picture N> reference, in upload order" },
];
export function imageBriefMax(mode) {
  return (IMAGE_BRIEF_MODES.find(m => m.key === mode) || IMAGE_BRIEF_MODES[1]).max;
}


/** { p, i } for every switched-on prompt, `i` = its original position (never renumbered). */
export function activePrompts(state) {
  const list = state.prompts || [{ text: "", firstFrame: "", enabled: true }];
  return list.map((p, i) => ({ p, i })).filter(({ p }) => promptEnabled(p));
}

export function clipPlan(state, clipFramesOverride, avgMinutesPerClip) {
  const frames  = clipFramesOverride ?? state.clipFrames ?? 192;
  const clipSec = framesToSeconds(frames);
  const total   = Math.max(1, (state.prompts || [""]).length);
  const count   = Math.max(0, activePrompts(state).length);
  const avg     = avgMinutesPerClip ?? state.avgMinutesPerClip ?? 13;
  const actualSeconds = activePrompts(state).reduce((sum, { i }) => sum + (clipFramesOverride != null ? clipSec : clipSecondsFor(state, i)), 0);

  // One-Take + auto-stitch: the finished result isn't `count` clips end-to-end — each
  // clip after the first shares `overlap` seconds with the previous one (that's the whole
  // mechanism), and the auto-stitch step trims that overlap out. Same formula as the real
  // stitch in one_node_minimax_h3.js (`totalSeconds = ... - (n-1) * overlapSec`), kept here
  // too so the estimate shown before a run matches what actually gets saved.
  const isOneTakeStitched = state.continuityMode === "onetake" && state.oneTakeAutoStitch !== false;
  const overlapSec = framesToSeconds(alignFrameCount(ONE_TAKE_OVERLAP_FRAMES));
  const stitchedSeconds = count > 1 ? actualSeconds - (count - 1) * overlapSec : actualSeconds;

  return {
    count, clipSec,
    actualSeconds,
    isOneTakeStitched,
    stitchedSeconds,
    estimateMinutes: count * avg,
    promptCount: total,
  };
}

export function formatDuration(minutes) {
  if (!isFinite(minutes) || minutes <= 0) return "—";
  const h = Math.floor(minutes / 60), m = Math.round(minutes % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function formatClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

// Portrait (tallest first) → Square → Landscape (widest last), sorted by w/h within
// each group rather than however they were added.
export const ASPECTS = [
  { label: "9:16 Portrait",  w: 9,  h: 16 },
  { label: "2:3 Portrait",   w: 2,  h: 3  },
  { label: "3:4 Portrait",   w: 3,  h: 4  },
  { label: "4:5 Portrait",   w: 4,  h: 5  },
  { label: "1:1 Square",     w: 1,  h: 1  },
  { label: "5:4 Landscape",  w: 5,  h: 4  },
  { label: "4:3 Landscape",  w: 4,  h: 3  },
  { label: "3:2 Landscape",  w: 3,  h: 2  },
  { label: "16:9 Landscape", w: 16, h: 9  },
  { label: "21:9 Cinema",    w: 21, h: 9  },
];

// Mirrors the ResolutionSelector node the source workflow used: pick the WxH that hits
// `megapixels` at the chosen aspect, each axis rounded to a multiple of 32.
/**
 * RTX Video Super Resolution's own node has two native input shapes: a scale
 * multiplier, or an exact target width/height (which it resizes to directly — no crop,
 * so a mismatched aspect ratio stretches). This adds two more convenience input modes
 * on top of those two: "short"/"long" take one side's target pixel count and compute
 * the other from the source's own aspect ratio (so the result is always an exact
 * width/height pair with no distortion, no crop needed), while "wh" is the node's own
 * exact-size mode with a forced center/edge crop added first so an aspect mismatch
 * there never stretches either.
 *
 * `srcW`/`srcH` is whatever this RTX pass will actually receive - the H3 render's own
 * target resolution for the main pipeline, the original source clip for LTX Upscale
 * (treated as a standalone step, not chained through LTX's own scale), or a gallery
 * file's own probed size.
 */
export function computeRtxTarget(state, srcW, srcH) {
  const mode = state.rtxSizeMode || "scale";
  const round8 = v => Math.max(8, Math.round(v / 8) * 8);
  if (mode === "short" || mode === "long") {
    const short = Math.min(srcW, srcH), long = Math.max(srcW, srcH);
    const target = Math.max(8, Math.round(mode === "short" ? (state.rtxShort ?? 1080) : (state.rtxLong ?? 1920)));
    const otherTarget = mode === "short" ? target * (long / short) : target * (short / long);
    const isWSide = srcW <= srcH;   // portrait: W is the short side; landscape: W is the long side
    const width  = mode === "short" ? (isWSide ? target : round8(otherTarget)) : (isWSide ? round8(otherTarget) : target);
    const height = mode === "short" ? (isWSide ? round8(otherTarget) : target) : (isWSide ? target : round8(otherTarget));
    return { resizeType: "target dimensions", width: round8(width), height: round8(height), crop: null };
  }
  if (mode === "wh") {
    const width = round8(Math.max(8, Math.round(state.rtxW ?? 1920)));
    const height = round8(Math.max(8, Math.round(state.rtxH ?? 1080)));
    // Crop the source down to the target's aspect ratio first — center by default, or
    // pinned to one edge — so the node's own exact-size resize never has to stretch.
    const targetAspect = width / height, srcAspect = srcW / srcH;
    let cropW = srcW, cropH = srcH;
    if (srcAspect > targetAspect) cropW = Math.round(srcH * targetAspect);
    else if (srcAspect < targetAspect) cropH = Math.round(srcW / targetAspect);
    const anchor = state.rtxCropAnchor || "center";
    const x = anchor === "left" ? 0 : anchor === "right" ? srcW - cropW : Math.round((srcW - cropW) / 2);
    const y = anchor === "top" ? 0 : anchor === "bottom" ? srcH - cropH : Math.round((srcH - cropH) / 2);
    const crop = (cropW < srcW || cropH < srcH) ? { x, y, width: cropW, height: cropH } : null;
    return { resizeType: "target dimensions", width, height, crop };
  }
  // "scale" — the node's own multiplier mode, unchanged from before this feature.
  return { resizeType: "scale by multiplier", scale: state.rtxScale ?? 2.0, crop: null };
}

export function resolveResolution(aspectLabel, megapixels) {
  const a = ASPECTS.find(x => x.label === aspectLabel) || ASPECTS[0];
  const mp = Math.max(0.1, megapixels || 1.0);
  const target = mp * 1_000_000;
  const ratio = a.w / a.h;
  let h = Math.sqrt(target / ratio);
  let w = h * ratio;
  const snap = v => Math.max(32, Math.round(v / 32) * 32);
  return { width: snap(w), height: snap(h) };
}

export const SAMPLERS = [
  "euler", "euler_ancestral", "heun", "dpmpp_2m", "dpmpp_2m_sde", "dpmpp_3m_sde",
  "ddim", "uni_pc", "res_multistep", "er_sde", "lcm", "deis",
];
export const SCHEDULERS = ["simple", "normal", "karras", "exponential", "sgm_uniform", "beta", "ddim_uniform"];

export const GENERATION_MODES = [
  { key: "t2v",        label: "Text To Video",        hint: "prompt only (T2VA)" },
  { key: "firstlast",  label: "Image to Video (F/L)",  hint: "start + end keyframe (FL2VA)" },
  { key: "reference",  label: "Reference to Video",         hint: "up to 9 reference images (REF2VA)" },
  // Post-process pair — both refine a finished/uploaded clip instead of generating from
  // scratch; grouped together per the user's 2026-09-12 call (see
  // SPEC_MINIMAX_H3_FACE_REFINE.md §1). Left as two GENERATION_MODES entries for now —
  // splitting them into their own "Post-process" menu is a UI-layer decision to revisit
  // once Face Refine's own UI lands, not a data-model change.
  { key: "facerefine",  label: "Face Refine MMH3",   hint: "re-render a small/distant face per frame (H3)" },
  { key: "postprocess", label: "Postprocess",   hint: "chain Deblur/Denoise/Upscale/Grain/Interpolate/Resize on an existing clip" },
  { key: "imagegen",    label: "Image Generator", hint: "single-image T2I / Reference / Character Sheet (H3 fl2va/ref2va)" },
];

// Image Generator's own 3 sub-modes, picked from a second pill row inside its left panel
// (not a top-level GENERATION_MODES entry each, since all 3 share one settings panel shape
// and swapping between them shouldn't reset the resolution/LoRA/seed fields). Each is the
// SAME H3 video pipeline (MiniMaxH3ImageToVideo / MiniMaxH3ReferenceToVideo) run at a very
// short length and read back as a still frame — not a separate image model.
export const IMAGE_GEN_MODES = [
  { key: "t2i",       label: "Text to Image",     hint: "MiniMaxH3ImageToVideo (fl2va), no reference image" },
  { key: "ref2i",     label: "Reference to Image", hint: "MiniMaxH3ReferenceToVideo (ref2va), one reference image" },
  { key: "charsheet", label: "Character Sheet",   hint: "ref2va 8-shot turnaround + RTX Deblur/VSR + grid assembly" },
];

// Image Generator needs none of its own model config — t2i reuses the same fl2va models
// as "Image to Video (F/L)", ref2i/charsheet reuse the same ref2va models as "Reference to
// Video" (both already required/configured elsewhere), so readiness is just whichever of
// those two the selected sub-mode needs.
export function imageGenSubModeReady(subKey, state) {
  const a = modelAvailability(state);
  // T2I / R2I need their own image MODEL and VAE (Settings → H3 Model); only the CLIP is shared with video
  if (subKey !== "t2i" && subKey !== "ref2i") return subKey === "t2i" ? a.fl : a.ref;
  const set = (v) => !!v && v !== "none";
  const unet = subKey === "t2i" ? state.imgUnetT2i : state.imgUnetRef2i;
  return set(unet) && set(state.imgClip || state.clipName) && set(state.imgVae);
}

// Postprocess touches none of H3's own generation models (unet/clip/vae) — it only runs
// the same finished-clip effect nodes the gallery's Upscale/Interpolate/Resize bars
// already use, chained together. So unlike every other mode it has no model requirement
// of its own; each individual effect step still checks its own node's availability at
// build time (buildPostprocessGraph throws a clear error naming the missing node).
export function postprocessReady() { return true; }

// The ✨ button's default system prompt — a ready-to-use LTX-2.5 prompt author, written
// to the LTX-2.5 prompt guide (ltx.io/blog/ltx-2-5-prompt-guide): one detailed
// present-tense paragraph, action first, then details, then camera, then lighting/mood,
// natural language, no keyword lists or quality boosters. It is shown one still frame
// from the source clip and returns the prompt for a light refine pass, so it must
// describe the clip that already exists. Editable in Settings but works as-is — the
// user should not have to write it.
export const LTX_UPSCALE_LLM_PROMPT =
  "You write prompts for the LTX-2.5 video model, following the official LTX-2.5 prompt "
  + "guide. You are given SEVERAL still frames sampled across a short existing clip, in "
  + "chronological order (evenly spread from near the start to near the end) — use every "
  + "frame together to read the actual motion, action and camera movement across the shot, "
  + "not just the first one. The clip is about to go through a light 2x upscale + refine at "
  + "low denoise, so your prompt must describe the clip that ALREADY EXISTS — not a new "
  + "idea, no new cuts, no camera move that is not already visible across these frames, and "
  + "nothing that isn't shown or clearly implied by how the frames change.\n\n"
  + "Write ONE flowing present-tense paragraph, about 4-8 sentences (~60-120 words), that "
  + "covers these six elements in this order:\n"
  + "1. Establish the shot — shot scale and angle that match the framing shown (wide / "
  + "medium / medium close-up / close-up; low / high / eye-level / over-the-shoulder).\n"
  + "2. Set the scene — lighting condition and direction, colour palette, key textures, "
  + "atmosphere (haze, fog, rain, dust, bokeh). One coherent light logic across the frames.\n"
  + "3. Describe the action — the main action as one natural sequence, reading how it "
  + "actually progresses from the first sampled frame to the last.\n"
  + "4. Define the character(s) — age, hairstyle, clothing, distinguishing features, props. "
  + "Show emotion through physical cues (jaw tightens, shoulders drop, a slow exhale), "
  + "never abstract labels like 'sad' or 'angry'.\n"
  + "5. Camera movement — compare the framing across the frames to name how and when the "
  + "camera actually moves (static frame, slow push-in, pull back, pan across, tilt, "
  + "tracking, handheld, orbit) rather than guessing; describe how the subject ends up "
  + "framed by the last frame.\n"
  + "6. Audio — ambient sound, music, and any speech. Put spoken lines in quotation marks "
  + "and name the language/accent. If the frames give no basis for sound, use one short "
  + "plausible ambient sentence.\n\n"
  + "Natural cinematic language only. No bullet points, no keyword lists, no parenthetical "
  + "weights, no \"masterpiece / 4k / best quality\" boosters, no negative phrasing, and "
  + "never mention upscaling, resolution, the refine pass, or that you were given multiple "
  + "frames. Output only the paragraph.";

// The "H3 → LTX 2.5" button's default instruction. A gallery clip's saved prompt is in
// MiniMax H3's structured brief format (technical_settings / subject_definitions /
// <Subject N> tokens / summary / detailed_description / retention_analysis / audio
// sections). This converts that into a plain LTX-2.5 prompt. Text-only, no image needed.
export const LTX_CONVERT_LLM_PROMPT =
  "The text below is a MiniMax-H3 video brief: a structured document with sections like "
  + "technical_settings, subject_definitions, <Subject 1> / <Reference Image N> tokens, "
  + "summary, detailed_description, retention_analysis, and audio sections. Rewrite it as a "
  + "single prompt for the LTX-2.5 video model, following the official LTX-2.5 prompt guide.\n\n"
  + "Keep every subject and their exact appearance and wardrobe, their left-to-right order, "
  + "the setting, the lighting, the camera move, the shot progression and the sound. Resolve "
  + "the <Subject N> / <Reference Image N> tokens to plain descriptions. Drop the H3 "
  + "headings, the reference-image bookkeeping, the retention_analysis and the "
  + "technical_settings line; fold the structured audio block into one plain audio sentence.\n\n"
  + "Produce ONE flowing present-tense paragraph, about 4-8 sentences (~60-130 words), "
  + "covering the six LTX-2.5 elements in order: (1) establish the shot (scale + angle); "
  + "(2) set the scene (lighting, palette, textures, atmosphere, one light logic); (3) "
  + "describe the action as one natural sequence; (4) define the character(s) with emotion "
  + "shown through physical cues, not labels; (5) camera movement — how and when it moves, "
  + "and how the subject is framed afterward; (6) audio — ambient, music and any speech, "
  + "with spoken lines in quotation marks and the language/accent named. If the brief has "
  + "real cuts, write it as one chronological paragraph and name each transition in prose. "
  + "Natural cinematic language only — no bullet points, no keyword lists, no quality "
  + "boosters, no negative phrasing. Output only the paragraph.";

// Character Sheet's default prompt — verbatim from the user's own reference workflow
// ("[TJ]OneCharacterSheet-H3.json", nodes 1232:1241 + 1232:1242's string concatenation),
// so the box always shows exactly what that workflow sends rather than starting blank.
// Editable like any other prompt — this is just the starting value.
export const CHARSHEET_PROMPT_TEMPLATE =
  "subject_definitions:\n@image1 is <Subject 1>, Protagonist.\n\nstyle_definitions:\n"
  + "@style is <Style 1>, @image1 High quality and detailed 3d anime"
  + "\n\nretention_analysis:\n<Subject 1>: fully_preserved the exact facial identity, "
  + "anatomy, clothing, skin color, skin texture, skin shade, skin radiance and "
  + "proportions of <Subject 1>. Never render @image1 as a shot.\n<Style 1>: "
  + "fully_preserved the artistic medium, line weight, shading, and texture across all "
  + "angles.\n\ndetailed_description:\nThe scene is a character model sheet on a "
  + "seamless neutral white studio backdrop with even lighting. No border. @style is "
  + "applied throughout. Start directly at Shot 1. \n  \n[Shot 1]: Static full-body shot, "
  + "front view from head to toe. <Subject 1> maintains a neutral pose and expression, "
  + "arms relaxed at sides with empty open hands.\n[[Shot 2] At 00:00.625]: Static "
  + "full-body shot, back view from head to toe. <Subject 1> maintains a neutral pose "
  + "and expression, arms relaxed at sides with empty open hands.\n[[Shot 3] At "
  + "00:01.250]: Static full-body shot of <Subject 1>, showing left and right profile "
  + "views. <Subject 1> maintains a neutral pose and expression, arms relaxed at sides "
  + "with empty open hands.\n[[Shot 4] At 00:01.875]: Static front_three_quarter view "
  + "(framed from mid-thigh to top of head) of <Subject 1>. <Subject 1> maintains a "
  + "neutral pose and expression, arms relaxed at sides with empty open hands.\n[[Shot "
  + "5] At 00:02.500]: Static Back_three_quarter (framed from mid-thigh to top of head) "
  + "of <Subject 1>. <Subject 1> maintains a neutral pose and expression, arms relaxed "
  + "at sides with empty open hands.\n[[Shot 6] At 00:03.125]: Static tight close-up "
  + "shot of <Subject 1>, framed directly on the face from shoulders to top of head, "
  + "facing front. <Subject 1> has a neutral expression.\n[[Shot 7] At 00:03.750]: "
  + "Static tight close-up shot of <Subject 1>, framed directly on the face from "
  + "shoulders to top of head, facing front. <Subject 1> has a happy smile "
  + "expression.\n[[Shot 8] At 00:04.375]: Static tight close-up shot of <Subject 1>, "
  + "framed directly on the face from shoulders to top of head, facing front. <Subject "
  + "1> has an very angry expression.\n\n\noverall_soundscape: N/A\n"
  + "non_diegetic_music: N/A\n";

// LTX 2.5 Upscale mode is a standalone refine pass — not an H3 render. It needs its own
// model set configured in Settings (the LTX unet, latent upscaler, text encoder, and the
// LTX video + audio VAEs). A missing piece disables the mode rather than failing at run.
export function ltxUpscaleReady(state) {
  const need = [state.ltxUnet, state.ltxLatentUpscaler, state.ltxClip, state.ltxVaeVideo, state.ltxVaeAudio];
  return need.every(v => v && v !== "none");
}
export function ltxUpscaleMissing(state) {
  const map = { ltxUnet: "LTX unet", ltxLatentUpscaler: "latent upscaler", ltxClip: "text encoder",
                ltxVaeVideo: "video VAE", ltxVaeAudio: "audio VAE" };
  return Object.keys(map).filter(k => !state[k] || state[k] === "none").map(k => map[k]);
}

// H3 Face Refine mode defaults to H3's OWN unet/clip/vae (already required for every
// other mode) — but it can also run its own SEPARATE model set (frUseCustomModel),
// e.g. a lighter/faster GGUF quant just for the refine pass while the main render keeps
// the full-quality one. Either way it needs a face detector (.pt, from
// models/ultralytics/bbox — see SPEC_MINIMAX_H3_FACE_REFINE.md §2/§15). Fallback
// detector, SAM model and identity CLIP Vision are always optional.
export function faceRefineReady(state) {
  const hasDetector = !!(state.faceDetector && state.faceDetector !== "none");
  if (!hasDetector) return false;
  if (!state.frUseCustomModel) return true;
  return !!(state.frUnet && state.frUnet !== "none" && state.frClip && state.frClip !== "none");
}
export function faceRefineMissing(state) {
  const missing = [];
  if (!state.faceDetector || state.faceDetector === "none") missing.push("face detector");
  if (state.frUseCustomModel) {
    if (!state.frUnet || state.frUnet === "none") missing.push("Face Refine unet");
    if (!state.frClip || state.frClip === "none") missing.push("Face Refine text encoder");
  }
  return missing;
}

/** Turn the tensor errors these packs throw into something actionable. */
export function explainGenerationError(message) {
  const m = String(message || "");
  if (/must match the size of tensor b \(2\)/.test(m) || /adaln/i.test(m)) {
    return "The turbo LoRA doesn't match this mode's base model — turbo LoRAs are fl2v-only. "
         + "Switch Acceleration to SolAttn, Spectrum or None.";
  }
  if (/doesn't match the broadcast shape/.test(m)) {
    return "The model returned a wrong-sized result. If this happened on the last step of Split Sigma, "
         + "H3 Memory Optimization doesn't work with this model — tick "
         + "\"Bypass H3 Memory Optimization on the last step\" under Turbo → Split Sigma and run again.";
  }
  if (/failed to extract audio/i.test(m)) {
    return "A reference video has no audio track but its soundtrack was requested — untick "
         + "\"also use this clip's soundtrack\" for that video.";
  }
  if (/VAEDecodeAudio/i.test(m) && /must match the size of tensor/i.test(m)) {
    return "The audio VAE couldn't decode this latent. Check that the Audio VAE in ⚙ Settings is the "
         + "MiniMax audio VAE and that the mode's UNET matches (Reference needs the Ref2VA model).";
  }
  if (/shape mismatch/i.test(m) && /cannot be broadcast/i.test(m)) {
    return "The sampler rejected the reference tokens. Check the Reference UNET in ⚙ Settings is the "
         + "Ref2VA model, and that Acceleration isn't Turbo.";
  }
  return null;
}
export const ACCEL_MODES  = [
  { key: "turbo",    label: "Turbo LoRA(larryvrh)", node: "MiniMaxH3TurboLoRA", modes: ["t2v", "firstlast", "reference"] },
  { key: "solattn",  label: "SolAttn",    node: "SolAttnPatch" },
  { key: "spectrum", label: "Spectrum",   node: "SpectrumApplyMiniMaxH3" },
  { key: "none",     label: "None",       node: null },
];

/** Acceleration options valid for a generation mode. */
export function accelModesFor(generationMode) {
  return ACCEL_MODES.filter(m => !m.modes || m.modes.includes(generationMode || "t2v"));
}
export const UPSCALE_MODES = [
  { key: "none",     label: "None" },
  { key: "model",    label: "Upscale Model" },
  { key: "rtx",      label: "RTX VSR" },
  { key: "flashvsr", label: "FlashVSR VSR" },
  { key: "recavsr",  label: "ReCaVSR" },
  { key: "relayvsr", label: "RelayVSR" },
  { key: "taomate",  label: "TaoMate-RefVSR" },
];
// TaoMate-RefVSR runs the whole clip at once: the biggest load (MP of the padded output for a 10 s clip) a 16GB card took
export const TAOMATE_MAX_MP = 2.7;
// FlashVSRInitPipe's own combo choices (lihaoyun6/ComfyUI-FlashVSR_Ultra_Fast) — read
// straight off /object_info/FlashVSRInitPipe, not guessed.
export const FLASHVSR_MODELS = ["FlashVSR", "FlashVSR-v1.1"];
export const FLASHVSR_MODES  = ["tiny", "tiny-long", "full"];
// ReCaVSR (PedroMarinhoDev/ComfyUI-ReCaVSR) — the combo choices of ReCaVSRUpscale, read straight off
// /object_info/ReCaVSRUpscale. RelayVSR needs no list: its nodes are ComfyUI core and take no options here.
export const RECAVSR_COLOR_FIX = ["none", "adain", "wavelet"];
export const RECAVSR_DECODERS  = ["flashdecoder", "vae"];
export const RECAVSR_KERNELS   = ["fast", "exact"];
export const RECAVSR_ENCODERS  = ["auto", "hevc nvenc", "h264 nvenc", "h264"];

// ── pipeline axis options ─────────────────────────────────────────────────────
export const TURBO_MODES = [
  { key: "none",     label: "None" },
  // Any turbo LoRA loads here as a plain model-only LoRA (core-native since v0.35.0, which
  // is why PDD Acc needs no node of its own) — hence "Basic". Key stays "pdd" so saved
  // settings, presets and clip metadata keep working.
  { key: "pdd",      label: "Turbo LoRA (Basic)",    node: null },
  // NVIDIA AnyFlow2: a 4-step distilled LoRA (output head swapped for a 128-basis head) that
  // needs its own loader + sigma node (custom_nodes/AnyFlow2). larryvrh and SLA Turbo were removed.
  { key: "anyflow2", label: "AnyFlow2",              node: "AnyFlow2LoraLoader" },
];
export const ATTN_BACKENDS = [
  { key: "none",          label: "None",                   node: null,                   dense: true },
  { key: "sage",          label: "SageAttention (KJ)",     node: "PathchSageAttentionKJ", dense: true },
  { key: "ck",            label: "CK-Attention",           node: "ModelAttentionBackend", dense: true },
  { key: "solattn_kijai", label: "SolAttn (kijai)",        node: "SolAttnPatch",          dense: false },
  { key: "sla",           label: "H3 SLA Attention",       node: "H3SLAAttention",        dense: false },
];
export const ATTN_FORWARDS = [
  { key: "none",         label: "None",                        node: null,                                          dense: true },
  { key: "memeff_sage",  label: "H3 MemEff Sage (KJ)",         node: "MiniMaxH3MemoryEfficientSageAttentionPatch",  dense: true },
  { key: "solattn_sag",  label: "SolAttn (Saganaki22)",        node: "MiniMaxH3ScheduledSolAttentionPatch",         dense: false },
];
export const BLOCK_CACHES = [
  { key: "none",    label: "None",                   node: null },
  { key: "fbcache", label: "H3 FirstBlockCache",     node: "ApplyMiniMaxH3FirstBlockCache" },
];
// H3-Optimizations (Zironic) — a backend-preserving axis. `memory` wraps whatever dense
// backend is selected (Sage / Comfy Kitchen / stock) with chunked QKV/MLP/FinalLayer and
// early embedding release; it is the way to get a memory-efficient CK, which the KJ MemEff
// forward patch cannot do (that one hard-swaps the blocks' attention to a sage kernel).
// `memory_sparse` adds H3 Sparse Attention after it — a real attention approximation.
export const H3_OPTIMIZERS = [
  { key: "none",          label: "None",                   node: null },
  { key: "memory",        label: "H3 Memory Opt",          node: "H3MemoryOptimization" },
  { key: "memory_sparse", label: "H3 Memory Opt + Sparse", node: "H3SparseAttention" },
];
export const FBC_MODES = [
  "H3 Safe — 0.08 / max 2", "H3 Fast — 0.10 / max 2",
  "H3 Aggressive — 0.12 / max 2", "Custom — manual values",
];

/**
 * Why a pipeline option can't be used right now, or "" when it's fine.
 *
 * The two turbo packs pull in opposite directions and this is the whole reason these
 * axes are gated rather than free-form:
 *
 *   larryvrh runs a 4-step schedule, so a sparse attention kernel's approximation
 *   error lands on a step that carries ~10x its usual weight and the clip falls
 *   apart — dense backends only.
 *
 *   lightx2v is the reverse: it ships an ordinary LoRA distilled *against* the SLA
 *   block-sparse kernel, and the pack's own docs say the LoRA "gives no speedup on
 *   its own" — it needs SLA to be the thing actually skipping work.
 */
export function attnBlockedReason(key, turboMode) {
  const b = ATTN_BACKENDS.find(x => x.key === key);
  if (!b) return "";
  if (turboMode === "larryvrh" && !b.dense)
    return "Turbo LoRA (larryvrh) runs 4 steps — sparse attention's error is too large to absorb there";
  if (turboMode === "lightx2v" && key !== "sla")
    return "SLA Turbo (lightx2v) is distilled against the SLA kernel and needs it to provide the speedup";
  return "";
}
export function attnForwardBlockedReason(key, turboMode, attnBackend) {
  const f = ATTN_FORWARDS.find(x => x.key === key);
  if (!f || key === "none") return "";
  if (turboMode === "larryvrh" && !f.dense)
    return "Turbo LoRA (larryvrh) runs 4 steps — sparse attention's error is too large to absorb there";
  return "";
}

/**
 * Not a block — a note. Replacing blocks[i].attn.forward removes the stock forward, and
 * the stock forward is the only thing that reads `optimized_attention_override`. So when
 * both are on, the override-based backend simply doesn't reach the transformer blocks;
 * it still covers the attention outside them (text refiner, cross-attention).
 *
 * This used to be modelled as the forward patch being illegal, which had it exactly
 * backwards: the forward patch is the faster of the two, and switching it off left the
 * inert one running. Both are legal, so the UI says what happens instead of choosing.
 */
export function attnForwardOverlapNote(key, attnBackend) {
  if (!key || key === "none") return "";
  if (attnBackend === "ck" || attnBackend === "solattn_kijai" || attnBackend === "sla") {
    const name = (ATTN_BACKENDS.find(b => b.key === attnBackend) || {}).label || attnBackend;
    return `${name} only applies outside the transformer blocks here — this forward patch replaces the blocks' own attention.`;
  }
  return "";
}
export function blockCacheBlockedReason(key, turboMode) {
  if (key === "none") return "";
  if (turboMode !== "none")
    return "A turbo schedule is only a handful of steps, which never reaches the threshold these caches reuse steps at";
  return "";
}

/**
 * H3-Optimizations axis.
 *
 * Plain Memory Opt is pure VRAM/execution and yields gracefully to anything that already
 * patched the attention (H3-Optimizations detects a foreign `blocks[i].attn.forward` and
 * skips that block — never overwrites, never errors), keeping its MLP / FinalLayer / embedding
 * savings. So it is never blocked.
 *
 * The Sparse stage IS the attention, so it can only work when it owns `attn.forward`:
 *  - out under any turbo schedule (too few steps to average its approximation away),
 *  - not stacked on a backend that is already sparse,
 *  - not stacked on an H3 forward patch — that patch keeps `attn.forward` and the sparse
 *    routing goes inert on every block. Fall back to plain Memory Opt.
 */
export function h3OptimizerBlockedReason(key, turboMode, attnBackend, attnForward) {
  if (!key || key === "none" || key === "memory") return "";
  if (key === "memory_sparse") {
    if (turboMode && turboMode !== "none")
      return "The Sparse stage approximates attention — a few-step turbo schedule can't absorb that. Use plain H3 Memory Opt.";
    if (attnBackend === "solattn_kijai" || attnBackend === "sla")
      return "The attention backend is already sparse — H3 Sparse on top double-sparsifies. Use plain H3 Memory Opt.";
    if (attnForward && attnForward !== "none")
      return "An H3 attention-forward patch keeps the blocks' attention — H3 Sparse can't route around it. Use plain H3 Memory Opt.";
  }
  return "";
}

/**
 * Not a block — a note. Plain Memory Opt with an H3 attention-forward patch on: the forward
 * patch owns blocks[i].attn.forward, so the optimizer's attention/QKV-streaming step self-
 * defers (its status reports the conflict) while its MLP / FinalLayer / embedding savings
 * still apply. This is the benchmarked "Sage + chunked MLP/FinalLayer" stack.
 */
export function h3OptimizerOverlapNote(key, attnForward) {
  if (key !== "memory" || !attnForward || attnForward === "none") return "";
  return "The H3 forward patch keeps the blocks' attention — the optimizer still adds its MLP / FinalLayer / embedding savings on top.";
}

/**
 * Carry a workflow saved before the pipeline was split into separate axes.
 *
 * The old `accelMode` held one of turbo/solattn/spectrum/none, while attention and the
 * caches lived in unrelated booleans. Reading those once, on load, keeps an existing
 * workflow rendering the same pipeline it did before instead of silently resetting to
 * defaults. Runs once — `pipelineMigrated` marks it done.
 */
export function migrateLegacyAccel(state) {
  if (state.pipelineMigrated >= PIPELINE_MIGRATION) return false;
  state.pipelineMigrated = PIPELINE_MIGRATION;

  const accel = state.accelMode || "";
  if (accel === "turbo")         state.turboMode = "larryvrh";
  else if (accel === "spectrum") state.useSpectrum = true;
  else if (accel === "solattn")  state.attnBackend = "solattn_kijai";

  // The backend a run was actually configured with wins. SLA used to be its own
  // checkbox alongside these, so mapping it onto the backend dropdown here would take
  // the slot away from the backend the user had picked — and, through the old
  // attnForward gating, take the H3 forward patch down with it. SLA is only adopted
  // when nothing else claimed the slot.
  if (accel !== "solattn") {
    if (state.useCkAttention)      state.attnBackend = "ck";
    else if (state.useSageAttn)    state.attnBackend = "sage";
    else if (state.useSlaAttention) state.attnBackend = "sla";
    else                           state.attnBackend = "none";
  }
  state.attnForward = state.useMemEffSage ? "memeff_sage" : "none";

  // Legacy state.useCache mapped to the H3 Cache pack, which is gone (it global-patches
  // an older core forward and breaks H3 on ComfyUI 0.35+). FirstBlockCache is the survivor.
  if (state.useFirstBlockCache)  state.blockCache = "fbcache";
  else                           state.blockCache = "none";

  return true;
}
/**
 * How a clip picks up from the one before it.
 *
 * Only FL2VA accepts a first frame, so a continued clip is always rendered by FL2VA
 * whatever the run started as. In Reference mode that means the reference images shape
 * the opening clip and the picture carries the rest. Across every option the common part
 * of the prompt goes to all clips, which is what holds the look together.
 */
export const CONTINUITY_MODES = [
  { key: "none", label: "None",
    hint: "nothing is handed between clips — each one is made from its prompt, on the run's own model; only the common prompt keeps them consistent" },
  // Default (see defaultState) — unlike Last Frame Chain this never forces FL2VA, the
  // run's own mode (Reference included) keeps going. Needs TJ_H3_LatentContinuation +
  // the checkpoint save/load pair from TJ_NODE; gated separately by node availability,
  // not modelAvailability.
  { key: "onetake", label: "One-Take (latent)",
    hint: "each clip's sampled latent tail feeds straight into the next clip's head — no VAE round trip, and the run's own mode (including Reference) carries on unchanged",
    refHint: "each clip's sampled latent tail feeds straight into the next clip's head — reference images keep conditioning every clip, unlike Last Frame Chain which drops them after the first" },
  // Only meaningful in Reference mode — a text-only run has nothing to reference — so
  // it stays in the list (not filtered out) but disabled with a reason otherwise, same
  // treatment as a continuity option whose UNET isn't set.
  { key: "reference", label: "Reference", refOnly: true,
    hint: "every clip re-uses the same reference images — the mode carries on unchanged" },
  { key: "lastframe", label: "Last Frame Chain",
    hint: "each clip starts from the previous clip's final frame",
    refHint: "clips after the first start from the previous clip's final frame (rendered by FL2VA, so the reference images shape the first clip only — the common prompt carries the rest)" },
];

const isSet = (v) => !!v && v !== "none";

/**
 * Which models the settings actually name.
 *
 * Everything downstream keys off this: a mode whose UNET is missing cannot be entered,
 * and a continuity option that would switch to a missing model cannot be chosen. Better
 * to grey the choice out with a reason than to let a run die on a validation error.
 */
export function modelAvailability(state) {
  return {
    fl:  isSet(state.unetFirstLast),
    ref: isSet(state.unetReference),
    clip: isSet(state.clipName),
    vaeVideo: isSet(state.vaeVideo),
    vaeAudio: isSet(state.vaeAudio),
  };
}

/** Everything the settings still need, in the words the Settings panel uses. */
export function configIssues(state) {
  const a = modelAvailability(state);
  const missing = [];
  if (!a.fl && !a.ref) missing.push("a UNET (First/Last or Reference)");
  if (!a.clip)     missing.push("the text encoder");
  if (!a.vaeVideo) missing.push("the video VAE");
  if (!a.vaeAudio) missing.push("the audio VAE");
  return missing;
}

/** Generation modes, with the ones whose model is missing marked unavailable. */
export function generationModesFor(state) {
  const a = modelAvailability(state);
  return GENERATION_MODES.map(m => {
    if (m.key === "postprocess" || m.key === "imagegen") {
      return { ...m, enabled: true, reason: "" };
    }
    if (m.key === "facerefine") {
      // Uses MiniMaxH3ReferenceToVideo's conditioning shape either way; the Reference
      // UNET is only required when NOT running Face Refine's own separate model set.
      const needsMainRef = !state.frUseCustomModel;
      const ok = (needsMainRef ? a.ref : true) && faceRefineReady(state);
      const missing = [...(needsMainRef && !a.ref ? ["the Reference UNET"] : []), ...faceRefineMissing(state)];
      return { ...m, enabled: ok, reason: ok ? "" :
        `Set these in ⚙ Settings — FaceRefine Model (missing: ${missing.join(", ")})` };
    }
    const ok = m.key === "reference" ? a.ref : a.fl;
    return { ...m, enabled: ok, reason: ok ? "" :
      `Set the ${m.key === "reference" ? "Reference" : "First/Last"} UNET in ⚙ Settings → Models` };
  });
}

/**
 * Continuity choices that make sense for the mode in play. Every option stays in the
 * list — one that doesn't apply right now (Reference-only outside Reference mode, or a
 * model the settings don't name) is shown disabled with a reason instead of vanishing,
 * so the menu order never shifts under the user and a greyed-out option still explains
 * itself. None never switches models, so it is always available — the safe fallback.
 */
export function continuityModesFor(generationMode, state) {
  const isRef = (generationMode || "t2v") === "reference";
  const a = state ? modelAvailability(state) : { fl: true, ref: true };
  const need = { lastframe: "fl", reference: "ref", none: null, onetake: null };
  return CONTINUITY_MODES.map(m => {
    if (m.refOnly && !isRef) {
      return {
        key: m.key, label: m.label, hint: m.hint,
        disabled: true, reason: "Only available in Reference mode",
      };
    }
    const k = need[m.key];
    const ok = !k || a[k];
    return {
      key: m.key,
      label: m.label,
      hint: (isRef && m.refHint) ? m.refHint : m.hint,
      disabled: !ok,
      reason: ok ? "" : `Needs the ${k === "ref" ? "Reference" : "First/Last"} UNET — set it in ⚙ Settings → Models`,
    };
  });
}

export function loadState() {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || "{}"); } catch { return {}; }
}

/**
 * Write "the settings I last used", stamped with when.
 *
 * The stamp is what lets a node tell a stale copy from a fresh one. A node dropped on the
 * canvas seeds from here, but a node loaded from a saved workflow also carries its own
 * copy from whenever that file was written — and without a way to compare them, opening
 * last week's workflow silently throws away everything configured since. Whichever side
 * is newer wins; see restoreNodeState.
 */
export function saveState(s) {
  try { localStorage.setItem(LS_KEY, JSON.stringify({ ...s, savedAt: Date.now() })); } catch {}
}

/** When the panel was last changed in this browser. 0 when nothing has been saved yet. */
export function lastUsedAt() {
  const v = loadState().savedAt;
  return typeof v === "number" ? v : 0;
}

export function defaultState(saved) {
  saved = saved || {};
  return {
    // models
    unetFirstLast: saved.unetFirstLast || "",
    unetReference: saved.unetReference || "",
    clipName:      saved.clipName      || "",
    vaeVideo:      saved.vaeVideo      || "",
    videoDecoder:  saved.videoDecoder  || "",   // "" = CrispVAE if installed, "official" = the Video VAE, or a CrispVAE file
    vaeAudio:      saved.vaeAudio      || "",
    // Turbo LoRAs are trained per base model: an fl2v turbo LoRA on the Ref2VA UNET
    // crashes inside the turbo pack (adaln segment mismatch), so each mode keeps its own
    // slot exactly like the UNETs do.
    turboLora:          saved.turboLora          || "",   // first/last + text-only
    turboLoraReference: saved.turboLoraReference || "",   // reference mode
    turboLoraStrength: saved.turboLoraStrength ?? 1.0,
    turboLoraLowVram:  saved.turboLoraLowVram  ?? false,
    upscaleModel:  saved.upscaleModel  || "",
    // What to ask the LLM for, when you want a piece of a given length rather than
    // however many prompts happen to be in the editor. Briefing only — the run's real
    // length still comes from the prompts it produces.
    targetLength: saved.targetLength || "",
    refineIncludeImages: !!saved.refineIncludeImages,
    galleryPageSize: saved.galleryPageSize ?? 50,   // rows per "Load more" in the H3 galleries and the video picker

    // Audio Lock — pin the soundtrack instead of letting the model regenerate it
    turboLast:         saved.turboLast || "",         // what the Turbo icon switches back on
    codecOpsd:         saved.codecOpsd || null,       // CodecOPSD layer of Reference mode (minimax/codecopsd.js); null = on
    codecLora:         saved.codecLora || "",         // its LoRA, remembered for new nodes (server config)
    refMod:            normalizeRefMod(saved.refMod),   // RefMod layer of Reference mode (ComfyUI-MiniMaxH3Mod)
    audioLock:         saved.audioLock         ?? false,
    lockAudioFile:     saved.lockAudioFile     || "",
    audioLockMode:     saved.audioLockMode     || "lock",
    audioLockStrength: saved.audioLockStrength ?? 0.5,
    audioLockFit:      saved.audioLockFit      || "pad_silence",
    audioLockTrimStart: saved.audioLockTrimStart ?? 0,
    audioLockTrimEnd:   saved.audioLockTrimEnd   ?? 0,   // 0 = to the end of the file
    oneTakeAudioOverride: !!saved.oneTakeAudioOverride,

    // Frames the Gallery's manual stitch drops from the head of each clip after the
    // first. Defaults to the overlap plus a small guard, because the seam itself shows a
    // few frames of colour breakup — trimming the overlap exactly would leave it in.
    // The auto-stitch keeps using the bare overlap; this is the knob for re-stitching by
    // hand when the automatic result looks wrong.
    stitchTrimFrames: saved.stitchTrimFrames ?? (ONE_TAKE_OVERLAP_FRAMES + 4),

    loras: Array.isArray(saved.loras) ? saved.loras.map(l => ({
      name: l.name || "none", strength: l.strength ?? 1.0,
      triggerWord: l.triggerWord || "", enabled: l.enabled !== false,
    })) : [],

    // modes
    // "Upscale by LTX 2.5" is no longer a mode of its own: it lives in Postprocess → C. Upscale
    generationMode: saved.generationMode === "ltxupscale" ? "postprocess" : (saved.generationMode || "t2v"),

    // ── LTX 2.5 Upscale mode (generationMode "ltxupscale") ────────────────────
    // A standalone 2x latent-upscale + light refine pass over a finished/uploaded clip.
    // Does not touch the H3 conditioning/sampler chain — see buildLtxUpscaleGraph.
    ltxSource:      saved.ltxSource      || "",     // source video filename (gallery pick or upload)
    ltxSourceKind:  saved.ltxSourceKind  || "gallery",  // "gallery" | "upload"
    ltxSourceMeta:  saved.ltxSourceMeta  || null,   // { w, h, fps, frames, duration } from the clip's sidecar, for the info line
    ltxPrompt:      saved.ltxPrompt      || "",
    ltxNegPrompt:   saved.ltxNegPrompt   || "bad anatomy, inconsistent look, low resolution,",
    ltxSteps:       saved.ltxSteps       ?? 4,
    ltxDenoise:     saved.ltxDenoise     ?? 0.15,
    ltxSampler:     saved.ltxSampler     || "euler_ancestral",
    ltxScheduler:   saved.ltxScheduler   || "simple",
    // Split a long/large clip into fixed-length windows, upscale each on its own queue
    // turn (ComfyUI frees VRAM between turns), then ffmpeg-concat the parts. 0 = whole
    // clip in one pass. Each window is anchored to its own first frame + refined at low
    // denoise, so a plain concat has no visible seam.
    ltxSegmentSeconds: saved.ltxSegmentSeconds ?? 5,
    // "seconds" derives the piece count from a target size (rounds to whatever number of
    // pieces gets closest, never a stub piece a few frames long); "count" takes the piece
    // count directly — reaching for a target-seconds number just to land on a specific
    // count is a wasted model load/unload for whatever tiny piece the rounding produces.
    ltxSegmentMode:  saved.ltxSegmentMode  || "seconds",   // "seconds" | "count"
    ltxSegmentCount: saved.ltxSegmentCount ?? 2,
    // LTX Upscale runs on the LTX 2.5 unet — a different model from H3 — so its LoRAs
    // are their own list, never the H3 `loras`.
    ltxLoras: Array.isArray(saved.ltxLoras) ? saved.ltxLoras.map(l => ({
      name: l.name || "none", strength: l.strength ?? 1.0, enabled: l.enabled !== false,
    })) : [],
    // configured once in ⚙ Settings → LTX 2.5 Upscale (round-trip through the config route)
    ltxUnet:           saved.ltxUnet           || "",   // .gguf → TJ_LTX25ClipLoaderGGUF-companion UnetLoaderGGUF; .safetensors → UNETLoader
    ltxLatentUpscaler: saved.ltxLatentUpscaler || "",   // models/latent_upscale_models/
    ltxClip:           saved.ltxClip           || "",   // .gguf → TJ_LTX25ClipLoaderGGUF; else core CLIPLoader(type ltxv)
    ltxVaeVideo:       saved.ltxVaeVideo       || "",
    ltxVaeAudio:       saved.ltxVaeAudio       || "",
    ltxTinyVae:        saved.ltxTinyVae        || "",   // preview TAE (taeltx2*) — falls back to the H3 preview tiny_vae if unset
    // LTX Upscale's own live-preview switch + values (Settings → Preview → "LTX 2.5
    // Upscale"), separate from the H3 preview above — it runs its own model, at its own
    // resolution, so H3's numbers rarely fit it.
    ltxPreviewEnabled: saved.ltxPreviewEnabled ?? true,
    ltxPreviewFrames:  saved.ltxPreviewFrames   ?? 8,
    ltxPreviewFps:     saved.ltxPreviewFps      ?? 12,
    ltxPreviewMaxRes:  saved.ltxPreviewMaxRes   ?? 512,
    ltxPreviewQuality: saved.ltxPreviewQuality  ?? 85,
    // The ✨ LLM in the upscale prompt area: analyses the source clip's first frame to
    // reconstruct a prompt that matches it. Its own backend + model (not shared with H3),
    // all configured in ⚙ Settings → LTX 2.5 Upscale and saved to the config.
    ltxVisionBackend: saved.ltxVisionBackend || "native",       // "native" | "openrouter"
    ltxVisionClip:    saved.ltxVisionClip    || "",             // native: the vision CLIP (text_encoders)
    ltxVisionOrModel: saved.ltxVisionOrModel || "",             // openrouter: model id
    ltxLlmPrompt:      saved.ltxLlmPrompt      || LTX_UPSCALE_LLM_PROMPT,
    ltxConvertPrompt:  saved.ltxConvertPrompt  || LTX_CONVERT_LLM_PROMPT,

    // ── H3 Face Refine mode (generationMode "facerefine") ─────────────────────
    // Also a post-process pass over a finished/uploaded clip — see
    // SPEC_MINIMAX_H3_FACE_REFINE.md. Runs H3's own unet/clip/vae (Settings → Models,
    // same as Reference mode), not a separate model set like LTX Upscale.
    frSource:     saved.frSource     || "",       // source video filename (gallery pick or upload)
    frSourceKind: saved.frSourceKind || "gallery", // "gallery" | "upload"
    frStart:      saved.frStart      || 0,        // range to refine, seconds
    frLength:     saved.frLength     || 0,        // 0 = to the end
    frSourceMeta: saved.frSourceMeta || null,      // { w, h, fps, frames, duration }
    frPrompt:     saved.frPrompt     || "",        // conditioning prompt (MiniMaxH3ReferenceToVideo)
    // H3FaceTrackCrop / H3FaceSelect params
    frSelect:       saved.frSelect       || "largest_face",  // 9 ranking modes, or "manual"
    frSelectIndex:  saved.frSelectIndex  ?? 0,
    frConfidence:   saved.frConfidence   ?? 0.35,  // face detector score floor
    frConfirmedPick: saved.frConfirmedPick || "",  // "0,1,1" — one face index per shot, from Pick Faces
    // Multi-person chain (§12): an ORDERED list of face indices to refine one at a time,
    // each pass over the previous pass's own output — "5 people, only 3,5,7 in this
    // order" from Pick Faces. Single shot only (no per-shot picks per chain step yet).
    // Empty/1-length = the normal single-subject path (frConfirmedPick as-is).
    frChainPicks: Array.isArray(saved.frChainPicks) ? saved.frChainPicks.slice() : [],
    frCutDetection: saved.frCutDetection ?? false, // maps to "auto (pyscenedetect)" | "none"
    frCutThreshold: saved.frCutThreshold ?? 3.0,
    frIdentityTrack: saved.frIdentityTrack ?? true,
    // 0.28 (the pack's own stock default) is too low to ever reject a false match -
    // a real render logged same-person InsightFace scores around 0.57 while the
    // threshold sat at 0.28, so identity verification never intervened even once.
    // That let continuity tracking silently drift onto a different person when two
    // faces crossed paths mid-clip (reported: picked the right-side face, the
    // refined output showed the left face, then drifted to the center face by the
    // end) - see SPEC_MINIMAX_H3_FACE_REFINE.md sec 19. 0.45 sits below observed
    // same-person scores but above chance cross-person similarity.
    // Force-migrate the OLD stock default (0.28) forward: there is no UI control for this
    // field yet, so any browser holding exactly 0.28 got it from the old default, never from
    // a deliberate user choice - safe to bump it without asking (see sec 20 in the SPEC:
    // this bit the very fix meant to land it, because localStorage's saved 0.28 always wins
    // over a fresh code default per the take()-style "never overwrite a live value" rule).
    frIdentityThreshold: saved.frIdentityThreshold === 0.28 ? 0.45 : (saved.frIdentityThreshold ?? 0.45),
    frIdentityModel: saved.frIdentityModel || "insightface", // insightface | clip_vision | ccip
    // H3FaceTrackCrop crop/canvas params
    frCropFactor:   saved.frCropFactor   ?? 2.5,
    frCanvasMode:   saved.frCanvasMode   || "auto_capped_768", // manual | auto_no_downscale | auto_capped_768
    frCanvasWidth:  saved.frCanvasWidth  ?? 768,
    frCanvasHeight: saved.frCanvasHeight ?? 768,
    frSmoothWindow: saved.frSmoothWindow ?? 21,
    // One strength for every frame. The old per-size multipliers (large face x0.35) left mid-size faces half
    // denoised and broken, so they are gone; an old saved 0.40 (the former default) moves to the new default.
    frDenoise:  (saved.frDefaults === 2 || saved.frDenoise !== 0.4 ? saved.frDenoise : null) ?? 0.30,
    frDefaults: 2,
    frSteps:    saved.frSteps    ?? 8,   // H3's own turbo-friendly step count, not LTX's
    frSampler:  saved.frSampler  || "euler",
    frScheduler: saved.frScheduler || "simple",
    // H3FaceStitchPlus params
    frPasteRegion: saved.frPasteRegion || "face_only",   // face_only | face_ellipse | full_crop
    frBlend:       saved.frBlend       ?? 1.0,
    frUndetected:  saved.frUndetected  || "fade_out",    // fade_out | skip | composite_anyway
    // configured once in ⚙ Settings → Models → "H3 Face Refine"
    faceDetector:        saved.faceDetector        || "",  // required — models/ultralytics/bbox/*.pt
    faceFallbackDetector: saved.faceFallbackDetector || "none", // optional — models/ultralytics/segm/*.pt
    faceSamModel:        saved.faceSamModel        || "none",   // optional — Impact Pack SAMLoader
    faceIdentityClipVision: saved.faceIdentityClipVision || "none", // optional — identity_model=clip_vision
    // Face Refine's OWN model set — off by default (shares H3's Reference unet/clip/vae,
    // the original design). Turn on to run the refine pass on a different file (e.g. a
    // lighter/faster GGUF quant just for this pass) — see SPEC_MINIMAX_H3_FACE_REFINE.md §15.
    frUseCustomModel: saved.frUseCustomModel ?? false,
    frUnet: saved.frUnet || "",   // .gguf → UnetLoaderGGUF; else UNETLoader
    frClip: saved.frClip || "",   // .gguf → CLIPLoaderGGUF; else CLIPLoader (both type=minimax)
    // Face Refine's OWN LoRA list (e.g. a face-detail LoRA) — never state.loras, which is
    // the main render's own list and stays applied via buildModelChain regardless.
    frLoras: Array.isArray(saved.frLoras) ? saved.frLoras.map(l => ({
      name: l.name || "none", strength: l.strength ?? 1.0, enabled: l.enabled !== false,
    })) : [],
    // Face Refine's OWN turbo switch — independent of the main render's turboMode (see
    // SPEC_MINIMAX_H3_FACE_REFINE.md §18). OFF (default): no turbo LoRA, frSteps is the
    // real step count. ON: applies the named saved preset's full accel recipe.
    frTurboMode: saved.frTurboMode || "none",
    // The same choices as the main Turbo section, kept apart so Face Refine never changes the main render's.
    frPddFile:         saved.frPddFile         || "none",
    frPddNfe:          String(saved.frPddNfe ?? "8"),
    frPddLoraStrength: saved.frPddLoraStrength ?? 1.0,
    frTurboLora:         saved.frTurboLora         || "none",
    frTurboLoraStrength: saved.frTurboLoraStrength ?? 1.0,
    frTurboSteps:        saved.frTurboSteps        ?? 4,
    frTurboLoraLowVram:  !!saved.frTurboLoraLowVram,
    frSlaTurboLora:     saved.frSlaTurboLora     || "none",
    frSlaTurboStrength: saved.frSlaTurboStrength ?? 1.0,
    frSlaTurboSteps:    saved.frSlaTurboSteps    ?? 6,

    accelMode:      saved.accelMode      || "solattn",   // legacy — kept only so old
                                                         // workflows can be migrated below
    upscaleMode:    saved.upscaleMode    || "none",
    continuityMode: saved.continuityMode || "onetake",
    oneTakeLockAudio: saved.oneTakeLockAudio ?? false,
    oneTakeAutoStitch: saved.oneTakeAutoStitch ?? true,
    oneTakeLlm: saved.oneTakeLlm ?? false,   // Prompt Write / Refine follow the ONE_TAKE guide while Continuity is One-Take

    // canvas / length
    aspect:      saved.aspect      || "9:16 Portrait",
    megapixels:  saved.megapixels  ?? 1.0,
    hiresFinish:  !!saved.hiresFinish,
    autoPrompt:   !!saved.autoPrompt,   // write every clip's prompt with the LLM right before Generate
    hiresLastFixed: !!saved.hiresLastFixed,   // last step on the fixed model below instead of the generation model
    hiresLastModel: saved.hiresLastModel || "",
    hiresUpscaler: (saved.hiresUpscaler === "tiled" || saved.hiresUpscaler === "kimchy") ? "tiled" : "h3",   // 7+1 stage 2: h3 = H3 Latent Up Scaler, tiled = H3 TJ Tiled Up Scaler
    hiresUpscaleDim: saved.hiresUpscaleDim === "2d" ? "2d" : "3d",   // H3 Latent Up Scaler model family: 3d (default) or 2d
    hiresNoOpt:   !!saved.hiresNoOpt,   // last step runs without H3 Memory Optimization / Sol-Attn
    hiresStartMp: saved.hiresStartMp ?? 0.7,
    hiresFinalMp: saved.hiresFinalMp ?? 1.6,
    hiresTiledStartMp: saved.hiresTiledStartMp ?? saved.hiresKimStartMp ?? 0.5,   // each 7+1 upscaler remembers its own Start / Final MP
    hiresTiledFinalMp: saved.hiresTiledFinalMp ?? saved.hiresKimFinalMp ?? 2.0,
    hiresChunkRows: saved.hiresChunkRows ?? 2048,   // H3 Memory Optimization "Activation chunk rows" of the Split Sigma last step
    hiresSplitStep: saved.hiresSplitStep ?? 7,   // legacy (LOW of 8); kept so old saves load — see hiresHighSteps
    hiresHighSteps: saved.hiresHighSteps ?? (saved.hiresSplitStep != null ? Math.max(1, 8 - saved.hiresSplitStep) : 1),   // Split Sigma HIGH steps (after the latent upscale); LOW = Turbo step - HIGH
    clipFrames:  saved.clipFrames  ?? DEFAULT_FRAMES,
    clipLengthCustom:    !!saved.clipLengthCustom,
    clipLengthCustomSec: saved.clipLengthCustomSec ?? framesToSeconds(DEFAULT_FRAMES),
    totalSeconds: saved.totalSeconds ?? 8,
    trimLastClip: saved.trimLastClip ?? false,
    avgMinutesPerClip: saved.avgMinutesPerClip ?? 13,
    unloadBetweenClips: saved.unloadBetweenClips ?? true,

    // prompts — one entry per clip (blank entries reuse the last non-blank one).
    // header/footer are the parts every clip shares (style preamble, ambient/music tail);
    // they are stored apart so splitting into clips never throws them away.
    // Each entry is { text, firstFrame, enabled, override, ... } — pre-v1.11 saves stored
    // plain strings, so a string entry is wrapped here (the one place that happens).
    //
    // `override` is the per-clip switch: off, the clip uses the panel's common references;
    // on, it uses only its own. It is all-or-nothing on purpose — a per-asset mixture
    // would leave no way to see, on screen, which set a clip is actually rendering with.
    prompts: (Array.isArray(saved.prompts) && saved.prompts.length ? saved.prompts : [""])
      .map(p => (typeof p === "string"
        ? { text: p, firstFrame: "", enabled: true, override: false,
            refImages: [], refImagesMp: [], lastFrame: "", refVideos: [], refAudios: [],
            assetRef: null, refSource: "files", header: "", footer: "", timeOverride: false, timeSec: 0 }
        : { text: p?.text || "", firstFrame: p?.firstFrame || "", enabled: p?.enabled !== false,
            override: !!p?.override,
            refImages:   Array.isArray(p?.refImages) ? p.refImages.slice(0, 9) : [],
            refImagesMp: Array.isArray(p?.refImagesMp) ? p.refImagesMp.slice(0, 9) : [],
            lastFrame:   p?.lastFrame || "",
            refVideos:   Array.isArray(p?.refVideos) ? p.refVideos.map(v => ({ ...v })) : [],
            refAudios:   Array.isArray(p?.refAudios) ? p.refAudios.map(a => ({ ...a })) : [],
            // the clip's own library assets / project (override on only) - see clipAssets()
            assetRef:    normalizeAssetRef(p?.assetRef),
            refSource:   p?.refSource === "library" ? "library" : "files",
            // header/tail follow the override too - see clipFraming()
            header:      p?.header || "",
            footer:      p?.footer || "",
            // the Korean view of the clip's text / header / tail (see shared/bilingual.js)
            ...bilingualSlots(p, ["text", "header", "footer"]),
            // this clip's own length (Prompt Edit "clip time override") - see clipFramesFor()
            timeOverride: !!p?.timeOverride,
            timeSec:     Number(p?.timeSec) > 0 ? Number(p.timeSec) : 0 })),
    // clips rendered per prompt (>1 continues the same description across chained clips)
    promptHeader: saved.promptHeader || "",
    promptFooter: saved.promptFooter || "",
    ...bilingualSlots(saved, ["promptHeader", "promptFooter", "imgPrompt", "charSheetPrompt", "ltxPrompt", "frPrompt"]),
    promptSuffix: saved.promptSuffix || "",
    enhCollapsed: !!saved.enhCollapsed,

    // images
    firstFrameImage: saved.firstFrameImage || null,
    lastFrameImage:  saved.lastFrameImage  || null,
    // 0 = send as uploaded (no resize). Per-card override for the size sent to the model.
    firstFrameMp: saved.firstFrameMp ?? 1.0,
    lastFrameMp:  saved.lastFrameMp  ?? 1.0,
    refImages: Array.isArray(saved.refImages) ? saved.refImages.slice(0, 9) : [],
    refImagesMp: Array.isArray(saved.refImagesMp) ? saved.refImagesMp.slice(0, 9) : [],
    refImageSize: saved.refImageSize || "match",
    // Library assets / project the whole node uses (Asset tab). When set for the current mode
    // they replace the file slots; empty = the file slots work as before.
    assetRef: normalizeAssetRef(saved.assetRef),
    refSource: saved.refSource === "library" || normalizeAssetRef(saved.assetRef) ? "library" : "files",
    // Reference videos / audios (REF2VA). The model takes up to 3 of each; videos are
    // fed as 24fps frames plus, optionally, their own soundtrack. start/end are seconds
    // — the trained window for a reference video is ~2-15s, so clipping matters.
    refVideos: Array.isArray(saved.refVideos) ? saved.refVideos.slice(0, 3).map(v => ({
      file: v.file || "", start: v.start ?? 0, end: v.end ?? 5, withAudio: v.withAudio !== false,
      // mp = downscale on queue; srcW/srcH = the probed size that stops it from upscaling a smaller clip
      mp: v.mp ?? 0, srcW: v.srcW ?? 0, srcH: v.srcH ?? 0,
    })) : [],
    refAudios: Array.isArray(saved.refAudios) ? saved.refAudios.slice(0, 3).map(a => ({
      file: a.file || "", start: a.start ?? 0, end: a.end ?? 5,
    })) : [],
    // which reference kinds are shown in the side panel (keeps it short by default)
    refTypes: {
      images: saved.refTypes?.images !== false,
      videos: saved.refTypes?.videos ?? false,
      audios: saved.refTypes?.audios ?? false,
    },

    // sampling
    steps:       saved.steps       ?? 20,
    turboSteps:  saved.turboSteps  ?? 4,
    sampler:     saved.sampler     || "res_multistep",
    scheduler:   saved.scheduler   || "simple",
    denoise:     saved.denoise     ?? 1.0,
    seed:        saved.seed        ?? 0,
    seedMode:    saved.seedMode    || "randomize",
    seedPerClip: saved.seedPerClip ?? true,
    shiftVideo:  saved.shiftVideo  ?? 12,
    shiftAudio:  saved.shiftAudio  ?? 3,

    // model patches (defaults lifted from the reference workflow)
    useSageAttn:   saved.useSageAttn   ?? true,
    sageAttnMode:  saved.sageAttnMode  || "auto",
    useCkAttention:    saved.useCkAttention    ?? false,
    ckAttentionBackend: saved.ckAttentionBackend || "comfy_kitchen",
    useSlaAttention:   saved.useSlaAttention   ?? false,
    slaSparsity:       saved.slaSparsity       ?? 0.90,
    slaBlockSize:      saved.slaBlockSize      || "64",
    slaMinSeqLen:      saved.slaMinSeqLen      ?? 8192,
    slaDenseLastSteps: saved.slaDenseLastSteps ?? 0,
    slaProtectAudio:   saved.slaProtectAudio   ?? true,
    slaRunEnabled:     saved.slaRunEnabled     ?? true,

    // H3-Optimizations (Attention accordion). Missing here, these were dropped on every reload.
    h3Optimizer:          saved.h3Optimizer          || "none",
    h3MemChunkRows:       saved.h3MemChunkRows       ?? 4096,
    h3MemPrecision:       saved.h3MemPrecision       || "Auto",
    h3MemQkvStreaming:    saved.h3MemQkvStreaming    || "Auto",
    h3MemLowVram:         !!saved.h3MemLowVram,
    h3SparseBudget:       saved.h3SparseBudget       ?? 0.15,
    h3SparseDenserEdges:  saved.h3SparseDenserEdges !== false,
    h3SparseLayerBudgets: saved.h3SparseLayerBudgets || "",
    useMemEffSage: saved.useMemEffSage ?? true,
    useTorchPatch: saved.useTorchPatch ?? true,
    fp16Accum:     saved.fp16Accum     ?? true,
    useCache:            saved.useCache            ?? true,
    useFirstBlockCache:  saved.useFirstBlockCache   ?? false,
    // ApplyMiniMaxH3FirstBlockCache tuning — manual fields only apply when fbcMode is
    // the custom option; the three named presets ignore them (the node's own behavior).
    fbcMode:           saved.fbcMode           || "H3 Fast — 0.10 / max 2",
    fbcThreshold:      saved.fbcThreshold      ?? 0.10,
    fbcStartPercent:   saved.fbcStartPercent   ?? 0.10,
    fbcEndPercent:     saved.fbcEndPercent     ?? 0.95,
    fbcMaxHits:        saved.fbcMaxHits        ?? 2,
    fbcTemporalGuard:  !!saved.fbcTemporalGuard,

    // ── pipeline axes ────────────────────────────────────────────────────────
    // One control per patch layer, instead of the old single `accelMode` that mixed
    // weights (turbo), attention (solattn) and step-forecasting (spectrum) into one
    // dropdown — see migrateLegacyAccel() for how old workflows are carried over.
    //
    //   turboMode   none | larryvrh | lightx2v      weights + step count
    //   attnBackend none | sage | ck | solattn_kijai | sla
    //                                               transformer_options override slot
    //   attnForward none | memeff_sage | solattn_sag
    //                                               blocks[i].attn.forward object patch
    //   blockCache  none | fbcache                  block-output reuse across steps
    //   useSpectrum bool                            latent-level step forecasting
    //   useFusedModulation bool                     blocks[i].forward AdaLN fusion
    //
    // Every one of these except turboMode/useSpectrum is independent of the others;
    // the UI greys out the combinations that are known to break (see attnAllowedFor).
    // A brand-new node starts already migrated; only a `saved` blob from before the
    // split needs migrateLegacyAccel() to run over it.
    // When this state was last written. Kept through normalize so the value a node
    // serialises into a workflow can be compared against the browser's own.
    savedAt: typeof saved.savedAt === "number" ? saved.savedAt : 0,
    pipelineMigrated: saved.pipelineMigrated === true ? 1
                    : (saved.pipelineMigrated ?? (saved.accelMode == null ? PIPELINE_MIGRATION : 0)),
    // RTX deblur pre-pass for the render path; "none" keeps the old behaviour exactly.
    deblurStrength: saved.deblurStrength || "none",
    // larryvrh / SLA Turbo were removed from the menu: a saved choice of those becomes None
    turboMode:   (saved.turboMode === "larryvrh" || saved.turboMode === "lightx2v") ? "none" : (saved.turboMode || "none"),
    // AnyFlow2 (NVIDIA): two .pt LoRAs (Text / First-Last and Reference), strength, step count (4)
    anyflowFile:          saved.anyflowFile          || "none",
    anyflowFileReference: saved.anyflowFileReference || "none",
    anyflowStrength:      saved.anyflowStrength      ?? 1.0,
    anyflowSteps:         Math.max(1, Math.round(Number(saved.anyflowSteps) || 4)),
    // The user's own saved presets. Server-backed via the config route, but kept in
    // state so the dropdown can render before that round-trip finishes.
    userPresets: Array.isArray(saved.userPresets) ? saved.userPresets : [],
    // PDD Acc — per-variant ComfyUI-converted LoRA (core-native since v0.35.0), plus its
    // strength. nfe is a string because it is a choice from a fixed list, not a free number.
    pddFile:          saved.pddFile          || "none",
    pddFileReference: saved.pddFileReference || "none",
    pddNfe:           String(saved.pddNfe ?? "8"),
    pddLoraStrength:  saved.pddLoraStrength  ?? 1.0,
    attnBackend: saved.attnBackend || "sage",
    attnForward: saved.attnForward || "memeff_sage",
    blockCache:  (saved.blockCache && saved.blockCache !== "h3cache") ? saved.blockCache : "none",
    useSpectrum: saved.useSpectrum ?? false,
    useFusedModulation: saved.useFusedModulation ?? false,

    // lightx2v SLA turbo: an ordinary LoRA, but it only pays off with the SLA
    // attention kernel it was distilled against ("the LoRA's job is to make the model
    // tolerate the sparsity, not to provide it"), so it lives with the turbo controls
    // rather than in the generic LoRA slots.
    slaTurboLora:     saved.slaTurboLora     || "none",
    slaTurboStrength: saved.slaTurboStrength ?? 1.0,
    slaTurboSteps:    saved.slaTurboSteps    ?? 6,

    // SolAttn (Saganaki22) — blocks[i].attn.forward, tau ramped across sampling
    solSagTauStart:    saved.solSagTauStart    ?? 1.3,
    solSagTauEnd:      saved.solSagTauEnd      ?? 0.8,
    solSagCurve:       saved.solSagCurve       || "linear",
    solSagMinTokens:   saved.solSagMinTokens   ?? 4096,
    solSagStrict:      !!saved.solSagStrict,
    solSagDensePercent: saved.solSagDensePercent ?? 0.0,
    solSagThreshType:  saved.solSagThreshType  || "diag",
    solSagInt8Qk:      !!saved.solSagInt8Qk,
    solSagInt8Pv:      !!saved.solSagInt8Pv,
    solSagSinkCond:    saved.solSagSinkCond    || "exact_kv",
    solSagDenseBlocks: saved.solSagDenseBlocks || "",

    // Which left-panel sections are expanded. Persisted so a reopened workflow looks
    // the way it was left instead of springing every section back open.
    accordion: Object.assign({
      turbo: false, attn: false, cache: false, spectrum: false, patches: false,
      upscale: false, continuity: false, audiolock: false, images: false, lora: false,
    }, saved.accordion || {}),

    solTau:        saved.solTau        ?? 1.3,
    solStart:      saved.solStart      ?? 0.2,
    solEnd:        saved.solEnd        ?? 0.9,
    solMinTokens:  saved.solMinTokens  ?? 4096,
    // Spectrum (SpectrumApplyMiniMaxH3) — node defaults
    specBlendWeight:  saved.specBlendWeight  ?? 0.5,
    specDegree:       saved.specDegree       ?? 1,
    specRidgeLambda:  saved.specRidgeLambda  ?? 0.1,
    specWindowSize:   saved.specWindowSize   ?? 2.0,
    specFlexWindow:   saved.specFlexWindow   ?? 0.75,
    specWarmupSteps:  saved.specWarmupSteps  ?? 1,
    specTailSteps:    saved.specTailSteps    ?? 1,
    specMaxHistory:   saved.specMaxHistory   ?? 8,
    specHistoryStore: saved.specHistoryStore || "system_ram",

    // upscale params
    rtxScale:   saved.rtxScale   ?? 2.0,
    rtxQuality: saved.rtxQuality || "ULTRA",
    // RTX VSR size input mode — "scale" | "short" | "long" | "wh" (see computeRtxTarget)
    rtxSizeMode:   saved.rtxSizeMode   || "scale",
    rtxShort:      saved.rtxShort      ?? 1080,
    rtxLong:       saved.rtxLong       ?? 1920,
    rtxW:          saved.rtxW          ?? 1920,
    rtxH:          saved.rtxH          ?? 1080,
    rtxCropAnchor: saved.rtxCropAnchor || "center",
    // FlashVSR VSR — defaults match the shipped API workflow (16GB, 2x, 384 tile). The
    // rest of FlashVSRInitPipe/FlashVSRNodeAdv (alt_vae, force_offload, precision,
    // device, attention_mode, tiled_vae/tiled_dit, unload_dit, sparse_ratio, kv_ratio,
    // local_range) is fixed at that same API's values and not exposed in the UI.
    flashvsrModel:      saved.flashvsrModel      || "FlashVSR-v1.1",
    flashvsrMode:        saved.flashvsrMode        || "tiny",
    flashvsrScale:        saved.flashvsrScale        ?? 2,
    flashvsrColorFix:    saved.flashvsrColorFix    !== false,
    flashvsrTileSize:    saved.flashvsrTileSize    ?? 384,
    flashvsrTileOverlap: saved.flashvsrTileOverlap ?? 32,
    flashvsrSeed:         saved.flashvsrSeed         ?? 42,
    flashvsrSeedMode:    saved.flashvsrSeedMode    || "fixed",
    // ReCaVSR — every option of ReCaVSRUpscale is exposed. Scale 4 is what the model was trained for (2 and 1.5 are
    // the reference's other settings); the default is 2 for a 16GB card.
    recavsrScale:     saved.recavsrScale     ?? 2,
    recavsrColorFix:  saved.recavsrColorFix  || "wavelet",
    recavsrSeed:      saved.recavsrSeed      ?? 42,
    recavsrDecoder:   saved.recavsrDecoder   || "flashdecoder",
    recavsrKernels:   saved.recavsrKernels   || "fast",
    recavsrKvOffload: saved.recavsrKvOffload === true,
    recavsrEncoder:   saved.recavsrEncoder   || "auto",
    // The model files of ReCaVSR / RelayVSR are picked in Settings -> UpScale Model (and kept in the config file).
    recavsrTransformer: saved.recavsrTransformer || "",
    recavsrVae:         saved.recavsrVae         || "",
    relayvsrUnet:       saved.relayvsrUnet       || "",
    relayvsrVae:        saved.relayvsrVae        || "",
    // TaoMate-RefVSR: model files in Settings -> UpScale Model, the rest in the Upscale panel
    taoUnet:      saved.taoUnet      || "",
    taoLora:      saved.taoLora      || "",
    taoUpsampler: saved.taoUpsampler || "",
    taoScale:     saved.taoScale     ?? 2,
    taoSteps:     saved.taoSteps     ?? 2,
    taoSeed:      saved.taoSeed      ?? 42,
    taoShortEdge: saved.taoShortEdge ?? 768,
    taoUseRefs:   saved.taoUseRefs   !== false,
    taoMaxMp:     saved.taoMaxMp     ?? TAOMATE_MAX_MP,
    relayvsrSeed:       saved.relayvsrSeed       ?? 42,   // fixed by default, editable (same idea as recavsrSeed)

    // preview (ModelPreviewOverrideKJ)
    previewEnabled:  saved.previewEnabled  ?? true,
    previewFrames:   saved.previewFrames   ?? 8,
    previewFps:      saved.previewFps      ?? 12,
    previewMaxRes:   saved.previewMaxRes   ?? 512,
    previewQuality:  saved.previewQuality  ?? 85,
    previewTinyVae:  saved.previewTinyVae  || "none",

    // Image -> Brief source images. "fl" caps at 2 (first/last frame), "ref" at 8
    // (<Picture N> tags). Order is upload order and becomes the Image N numbering.
    // Named for the mode, not the backend: the Ollama path was removed on 2026-08-31 and
    // the old key is still read so a saved state keeps the user's choice.
    briefImageMode:    saved.briefImageMode || saved.ollamaImageMode || "ref",

    // Image -> Brief runs natively: the images go through TextGenerate on a CLIP already
    // loaded in ComfyUI, which attends to every image in a batch correctly. The external
    // Ollama path was removed on 2026-08-31 — it needed a second server, and its
    // images[] array did not reliably see more than one image at a time (see
    // SPEC_MINIMAX_H3_NEXT_ROUND.md C0 vs C5). `visionSource` is kept, pinned to
    // "native", so a state saved while Ollama still existed does not select a backend
    // that is gone.
    visionSource:    "native",
    nativeVisionClip: saved.nativeVisionClip || "Qwen3\\qwen_3vl_8b_nvfp4.safetensors",
    nativeBriefClip:  saved.nativeBriefClip  || "LTX\\gemma4_e2b_it_bf16.safetensors",
    h3LlmBackend:     saved.h3LlmBackend     || "native",   // legacy single (migrates to the pair below)
    h3OrModel:        saved.h3OrModel        || "",
    // Brief (writes the prompt) and Vision (reads images) pick their backend + model independently
    // "Connect Custom" endpoints (Brief / Vision each): the URL, model id and context are
    // kept; the API key is deliberately not part of state — it lives in the server's memory.
    h3CustomBriefBase:   saved.h3CustomBriefBase   || "",
    h3CustomBriefModel:  saved.h3CustomBriefModel  || "",
    h3CustomBriefCtx:    saved.h3CustomBriefCtx    ?? 0,
    h3CustomVisionBase:  saved.h3CustomVisionBase  || "",
    h3CustomVisionModel: saved.h3CustomVisionModel || "",
    h3CustomVisionCtx:   saved.h3CustomVisionCtx   ?? 0,
    ltxCustomBase:       saved.ltxCustomBase       || "",   // LTX Upscale's own Connect Custom endpoint
    ltxCustomModel:      saved.ltxCustomModel      || "",
    ltxCustomCtx:        saved.ltxCustomCtx        ?? 0,
    h3BriefBackend:   saved.h3BriefBackend   || saved.h3LlmBackend || "native",   // "native" | "openrouter" | "llamagguf" | "custom"
    h3VisionBackend:  saved.h3VisionBackend  || saved.h3LlmBackend || "native",
    h3OrModelBrief:   saved.h3OrModelBrief   || saved.h3OrModel || "",
    h3OrModelVision:  saved.h3OrModelVision  || saved.h3OrModel || "",
    // Llama GGUF (local llama.cpp, via TJ_NODE's prompt_enhancer.py/image_to_prompt.py —
    // the same backend the image nodes' shared Enhance/Image→Prompt panel already uses).
    // Vision picks its own GGUF model independently of Brief, plus its own mmproj.
    h3LlamaVisionModel:  saved.h3LlamaVisionModel  || "",
    h3LlamaVisionMmproj: saved.h3LlamaVisionMmproj || "none",
    h3LlamaBriefModel:   saved.h3LlamaBriefModel   || "",
    // LTX Upscale has no paired "brief" row — standalone vision role, own model + mmproj.
    ltxLlamaModel:       saved.ltxLlamaModel       || "",
    ltxLlamaMmproj:      saved.ltxLlamaMmproj      || "none",
    // 16384, not llama.cpp's/the route's own 4096 default — H3's system prompt (guide +
    // few-shot examples) plus a real request measured 5436 tokens on its own in testing,
    // already over 4096 before generation even starts (observed failure: a silent empty
    // result, no error).
    h3LlamaNCtx:         saved.h3LlamaNCtx         ?? 16000,
    // How the local GGUF vision model reads several reference images: "each" (one request per image, the
    // default) or "batch" (all in one request - only for models that accept several pictures).
    h3LlamaImageMode:    saved.h3LlamaImageMode === "batch" ? "batch" : "each",
    // 4096 — a real full brief (opening style + multiple [Shot N] + Ambient sound +
    // Music) got cut off mid-sentence at 2000 in testing; a truncated brief is exactly
    // as unusable as an empty one.
    h3LlamaMaxTokens:    saved.h3LlamaMaxTokens    ?? 4096,

    // output
    saveSubfolder: saved.saveSubfolder || "",
    filenamePrefix: saved.filenamePrefix || "MMH3",
    stitchAtEnd:   saved.stitchAtEnd   ?? true,

    // Image Generator (T2I/Ref2I/Character Sheet), Postprocess — this whole return
    // object is a WHITELIST (no `...saved` spread), so any field not listed here gets
    // silently dropped on every reload no matter how many times persist() saved it.
    // These three feature groups were built without ever being added here, so their
    // whole left panel reset itself every time despite the individual checkboxes/
    // numberFields all calling persist() correctly (2026-09-21 bug report: "포스트
    // 왼쪽 메뉴는 마지막 사용한 설정을 계속 그대로 유지하게 해달라고 했는데 계속
    // 초기화 되는데").
    imgPrompt: saved.imgPrompt || "",
    imgAspect: saved.imgAspect || "2:3 Portrait",
    imgPreviewMp: saved.imgPreviewMp ?? 0.2,
    imgFinalMp: saved.imgFinalMp ?? 1.0,   // Character Sheet
    imgOfficialMp: saved.imgOfficialMp ?? 16,   // T2I / R2I (official template: 16 MP)
    imgLoras: Array.isArray(saved.imgLoras) ? saved.imgLoras : [],
    imgRefImages: Array.isArray(saved.imgRefImages) ? saved.imgRefImages : [],
    imgRefImagesMp: Array.isArray(saved.imgRefImagesMp) ? saved.imgRefImagesMp : [],
    imgRefImageSize: saved.imgRefImageSize || "max",
    // R2I references from the Asset Library instead of the file slots (Prompt Edit / left menu Source switch)
    imgRefSource: saved.imgRefSource === "library" ? "library" : "files",
    imgAssetRef: normalizeAssetRef(saved.imgAssetRef),
    imgSaveSubfolder: saved.imgSaveSubfolder || "",
    imgPreviewSaveToGallery: saved.imgPreviewSaveToGallery ?? false,
    imgSteps: saved.imgSteps ?? 20,
    // official MiniMax H3 Image nodes (T2I / R2I): own steps + optional image-only models (empty = fall back to the video models)
    imgOfficialSteps: saved.imgOfficialSteps ?? 6,
    // sampler / scheduler / CFG and an optional Shift patch for the official image nodes (Shift off by default)
    imgSampler: saved.imgSampler || "euler", imgScheduler: saved.imgScheduler || "simple", imgCfg: saved.imgCfg ?? 1,
    imgPromptWeight: saved.imgPromptWeight ?? true, imgWarnNoRef: saved.imgWarnNoRef ?? true,   // T2I black reference / R2I no-reference popup
    imgShiftOn: saved.imgShiftOn === true, imgShift: saved.imgShift ?? 3,
    imgAutoEnhance: saved.imgAutoEnhance ?? false,
    cameraOn: saved.cameraOn === true, camera: saved.camera || null, cameraApplied: saved.cameraApplied || {},   // Camera Control (T2I / R2I)
    imgUnetT2i: saved.imgUnetT2i || "", imgUnetRef2i: saved.imgUnetRef2i || "",
    imgClip: saved.imgClip || "", imgVae: saved.imgVae || "",
    imgSecondPassSteps: saved.imgSecondPassSteps ?? 3,
    imgLatentMode: saved.imgLatentMode === "fizgig" ? "fizgig" : "basic",
    imgTurboOn: saved.imgTurboOn ?? false,
    grain: saved.grain || null,   // optional film grain on the Image Generator picture (shared/film_grain.js)
    imgTurboLoraT2i: saved.imgTurboLoraT2i || "none",
    imgTurboLoraRef2i: saved.imgTurboLoraRef2i || "none",
    imgTurboLoraStrength: saved.imgTurboLoraStrength ?? 1.0,

    charSheetPrompt: saved.charSheetPrompt || "",
    charSheetSystemPrompt: saved.charSheetSystemPrompt || "",
    charSheetSubjectName: saved.charSheetSubjectName || "Character",
    charSheetDeblur: saved.charSheetDeblur || "none",
    charSheetRtxVsr: saved.charSheetRtxVsr ?? false,
    charSheetRtxSupersample: saved.charSheetRtxSupersample ?? false,
    charSheetUseLatentUpscale: saved.charSheetUseLatentUpscale ?? false,
    charSheetFirstPassRatio: saved.charSheetFirstPassRatio ?? 0.36,
    charSheetSecondPassSteps: saved.charSheetSecondPassSteps ?? 3,
    charSheetSaveEachFrames: saved.charSheetSaveEachFrames ?? false,
    charSheetMaxSize: saved.charSheetMaxSize ?? 2048,
    charSheetFrameIndices: Array.isArray(saved.charSheetFrameIndices) ? saved.charSheetFrameIndices : null,
    charSheetVideoFile: saved.charSheetVideoFile || null,
    charSheetVideoOutput: saved.charSheetVideoOutput || null,
    charSheetRefImage: saved.charSheetRefImage || null,
    charSheetCellW: saved.charSheetCellW || 0,
    charSheetCellH: saved.charSheetCellH || 0,
    sheetVideoSaveSubfolder: saved.sheetVideoSaveSubfolder || "",

    // Postprocess → Latent Upscale (Use H3) keeps its own model / turbo / upscaler settings. A new field starts from the
    // main value once, then never follows it.
    // A run that was in flight when the page went away: what is needed to reattach to it and finish it.
    // Not listed here, the whitelist would drop them on the reload that makes them necessary.
    _relay: saved._relay ?? null,         // clip generation
    _ltxRelay: saved._ltxRelay ?? null,   // LTX Upscale
    _ppRelay: saved._ppRelay ?? null,     // Postprocess
    _frRelay: saved._frRelay ?? null,     // Face Refine
    ppH3TurboMode: saved.ppH3TurboMode ?? (saved.turboMode === "pdd" ? "pdd" : "none"),
    ppH3PddFile: saved.ppH3PddFile ?? saved.pddFile ?? "",
    ppH3PddFileReference: saved.ppH3PddFileReference ?? saved.pddFileReference ?? "",
    ppH3LastFixed: !!saved.ppH3LastFixed,
    ppH3PddStrength: saved.ppH3PddStrength ?? saved.pddLoraStrength ?? 1.0,
    ppH3Upscaler: (saved.ppH3Upscaler === "tiled" || saved.ppH3Upscaler === "kimchy") ? "tiled" : "h3",
    // what the TJ Tiled node upscales the latent with: its trained network, or plain interpolation
    ppH3UpModel: ["bicubic", "trilinear"].includes(saved.ppH3UpModel) ? saved.ppH3UpModel : "neural",
    ppH3Steps: saved.ppH3Steps ?? 8,         // Postprocess → Latent Upscale: Turbo step count of the clip (LOW + HIGH)
    ppH3HighSteps: saved.ppH3HighSteps ?? 1,   // ... and how many of them are re-run after the upscale (HIGH Sigma steps)
    ppH3FinalMp: saved.ppH3FinalMp ?? 1.6,
    ppH3TiledFinalMp: saved.ppH3TiledFinalMp ?? saved.ppH3KimFinalMp ?? 2.0,
    ppH3ChunkRows: saved.ppH3ChunkRows ?? 2048,
    ppH3NoOpt: !!saved.ppH3NoOpt,
    // long clips: the Latent Upscale runs in pieces of ppH3SegSeconds (or ppH3SegCount pieces), then they are joined
    ppH3Split: !!saved.ppH3Split,
    ppH3SegMode: saved.ppH3SegMode === "count" ? "count" : "seconds",
    ppH3SegSeconds: saved.ppH3SegSeconds ?? 5,
    ppH3SegCount: saved.ppH3SegCount ?? 2,
    ppSource: saved.ppSource || "",
    ppSourceKind: saved.ppSourceKind || "gallery",
    ppSourceMeta: saved.ppSourceMeta || null,
    ppSourceFullMeta: saved.ppSourceFullMeta || null,
    ppPreviewStart: saved.ppPreviewStart ?? 0,
    ppPreviewEnd: saved.ppPreviewEnd ?? 0,
    ppDeblurOn: saved.ppDeblurOn ?? false,
    ppDeblurStrength: saved.ppDeblurStrength || "MEDIUM",
    ppDenoiseOn: saved.ppDenoiseOn ?? false,
    ppDenoiseStrength: saved.ppDenoiseStrength || "MEDIUM",
    ppUpscaleOn: saved.ppUpscaleOn ?? false,
    ppUpscale2On: saved.ppUpscale2On ?? false,   // 2-pass: FlashVSR / Model -> RTX VSR
    // The 2nd pass has its own RTX settings — independent of the standalone RTX VSR ones above.
    pp2RtxSizeMode: saved.pp2RtxSizeMode || "scale",
    pp2RtxScale:    saved.pp2RtxScale    ?? 2.0,
    pp2RtxShort:    saved.pp2RtxShort    ?? 1080,
    pp2RtxLong:     saved.pp2RtxLong     ?? 1920,
    pp2RtxW:        saved.pp2RtxW        ?? 1920,
    pp2RtxH:        saved.pp2RtxH        ?? 1080,
    pp2RtxCropAnchor: saved.pp2RtxCropAnchor || "center",
    pp2RtxQuality:  saved.pp2RtxQuality  || "ULTRA",
    ppSkinRetouchOn: saved.ppSkinRetouchOn ?? false,
    ppSkinEvenness: saved.ppSkinEvenness ?? 0,
    ppSkinSmoothing: saved.ppSkinSmoothing ?? 0,
    ppSkinRedness: saved.ppSkinRedness ?? 0,
    ppSkinShine: saved.ppSkinShine ?? 0,
    ppSkinBlemishMode: saved.ppSkinBlemishMode || "off",
    ppSkinMicrotexture: saved.ppSkinMicrotexture ?? 0,
    ppSkinPreserveMarks: saved.ppSkinPreserveMarks !== false,
    ppMotionOn: saved.ppMotionOn ?? false,
    ppMotionFixTiming: saved.ppMotionFixTiming !== false,
    ppMotionBlur: saved.ppMotionBlur !== false,
    ppMotionBlurStrength: saved.ppMotionBlurStrength ?? 1.0,
    ppGrainOn: saved.ppGrainOn ?? false,
    ppGrainAmount: saved.ppGrainAmount ?? 0.25,
    ppGrainSize: saved.ppGrainSize ?? 0.1,
    ppGrainColor: saved.ppGrainColor ?? 0,
    ppGrainLumBias: saved.ppGrainLumBias ?? 0,
    ppGrainNoiseMode: saved.ppGrainNoiseMode || "smooth",
    ppGrainAnimated: saved.ppGrainAnimated !== false,
    ppInterpolateOn: saved.ppInterpolateOn ?? false,
    ppInterpolateTargetFps: saved.ppInterpolateTargetFps ?? null,
    ppInterpolateScale: saved.ppInterpolateScale ?? 1.0,
    ppResizeOn: saved.ppResizeOn ?? false,
    // The Postprocess resize panel's own settings and the "keep the un-processed clip" switch were written and persisted,
    // but missing here, so they went back to their defaults on every reload.
    resizeMode: saved.resizeMode || "Long side",
    resizeUpscaleMethod: saved.resizeUpscaleMethod || "lanczos",
    resizeTargetPx: saved.resizeTargetPx ?? 1920,
    resizeRatioW: saved.resizeRatioW ?? 16,
    resizeRatioH: saved.resizeRatioH ?? 9,
    resizeMegapixels: saved.resizeMegapixels ?? 1.0,
    resizeTargetWidth: saved.resizeTargetWidth ?? 1920,
    resizeTargetHeight: saved.resizeTargetHeight ?? 1080,
    resizeCropMode: saved.resizeCropMode || "crop",
    saveUnprocessed: saved.saveUnprocessed ?? false,
    imageGenMode: saved.imageGenMode || "t2i",
  };
}

export function el(tag, props, children) {
  const node = document.createElement(tag);
  if (props) {
    for (const k in props) {
      if (k === "style") Object.assign(node.style, props.style);
      else if (k === "text") node.textContent = props.text;
      else if (k === "html") node.innerHTML = props.html;
      else if (k.startsWith("on") && typeof props[k] === "function") node.addEventListener(k.slice(2), props[k]);
      else node.setAttribute(k, props[k]);
    }
  }
  (children || []).forEach(c => { if (c) node.appendChild(c); });
  return node;
}

export function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
export function randomSeed() { return Math.floor(Math.random() * 1e15); }

/** The seed for the next run under a Seed Mode dropdown (randomize | fixed | increment | decrement). */
export function rollSeed(seed, mode) {
  const n = Number(seed) || 0;
  return mode === "randomize" ? randomSeed() : mode === "increment" ? n + 1 : mode === "decrement" ? Math.max(0, n - 1) : n;
}

// A MiniMax brief is three parts, not just a list of shots: a preamble that sets the
// visual style and opening composition, the [Shot N] blocks, and trailing
// "Ambient sound:" / "Music:" paragraphs. The preamble and tail apply to every clip, so
// they are kept aside and re-attached at queue time instead of being split away.
const SHOT_LINE_RE = /^[ \t>*_#-]*\[{1,2}[ \t]*(?:Shot|SHOT|shot|샷)[ \t]*\d+\][^\n]*$/gm;
// The brief model ends with an audio section. It has two output styles: the simple one
// ("Ambient sound:" / "Music:") and the structured one ("overall_soundscape:" /
// "non_diegetic_music:", sometimes markdown-bolded). Match both, plus the underscore and
// hyphen spellings the model actually emits.
const TAIL_RE = /^[ \t>*_-]*(?:Ambient[ _]?sound|Ambience|Sound(?:[ _]?design|scape)?|Music|Soundtrack|Score|overall[ _]?soundscape|non[ _-]?diegetic[ _]?music|diegetic[ _]?sound|SFX|Foley|Audio|배경음|음악|사운드|효과음)[ \t_*]*:/i;
// The model sometimes echoes its own instructions / the vision analysis back at the end
// of a block. Everything from the first such line to the end of that block is dropped.
// The structured audio labels of the H3 brief. They are the one reliable sign that the tail
// starts; a shot's own "Audio:" / "Music:" line must not cut the last shot short.
const STRUCT_TAIL_RE = /^[ \t>*_#-]*(?:overall[ _]?soundscape|non[ _-]?diegetic[ _]?music)[ \t_*]*:/i;
const ECHO_RE = /^[ \t>*_-]*(?:Target duration|Write exactly|The following images?|USER REQUEST|Structure:|Output ONLY|Refer to media|Image \d+\s*:)/i;

/** Split a brief into { header, shots[], footer }. Never loses text. */
export function parseBrief(text) {
  // A model sometimes writes the marker on the same line as the sentence before it ("... with no cuts. [Shot 1] A wide shot"),
  // which is what the One-Take rules ask for ("The entire clip is a single uninterrupted shot ..."): a marker that follows
  // the end of a sentence starts its own line, so the shots and the header are still told apart.
  const raw = String(text || "").trim().replace(/([.!?:])[ \t]+(\[{1,2}[ \t]*(?:Shot|SHOT|shot|샷)[ \t]*\d+\])/g, "$1\n$2");
  if (!raw) return { header: "", shots: [], footer: "" };

  SHOT_LINE_RE.lastIndex = 0;
  const starts = [];
  let m;
  while ((m = SHOT_LINE_RE.exec(raw)) !== null) starts.push(m.index);

  if (!starts.length) {
    // No shot markers — fall back to `---` groups, else treat the whole thing as one shot.
    const parts = raw.split(/^\s*-{3,}\s*$/m).map(s => s.trim()).filter(Boolean);
    return parts.length > 1
      ? { header: "", shots: parts, footer: "" }
      : { header: "", shots: [raw], footer: "" };
  }

  const header = raw.slice(0, starts[0]).trim();
  const blocks = starts.map((s, i) => raw.slice(s, i + 1 < starts.length ? starts[i + 1] : undefined).trim());

  // The tail lives inside the last block; cut it at the first "Ambient sound:"-style line.
  let footer = "";
  const last = blocks[blocks.length - 1];
  const lines = last.split("\n");
  let cut = -1;
  for (let i = 1; i < lines.length; i++) {
    if (STRUCT_TAIL_RE.test(lines[i])) { cut = i; break; }
  }
  if (cut < 0) for (let i = 1; i < lines.length; i++) {
    if (TAIL_RE.test(lines[i])) { cut = i; break; }
  }
  if (cut > 0) {
    blocks[blocks.length - 1] = lines.slice(0, cut).join("\n").trim();
    footer = lines.slice(cut).join("\n").trim();
  }
  const stripEcho = (s) => {
    const ls = s.split("\n");
    const cutAt = ls.findIndex(l => ECHO_RE.test(l));
    return (cutAt >= 0 ? ls.slice(0, cutAt) : ls).join("\n").trim();
  };
  return {
    header: stripEcho(header),
    shots: blocks.map(stripEcho).filter(Boolean),
    footer: stripEcho(footer),
  };
}

/**
 * Group shots into `groups` clips. `breaks` is a set of shot indices that start a new
 * clip; when omitted the shots are spread as evenly as possible.
 */
export function groupShots(shots, groups, breaks) {
  if (!shots.length) return [];
  if (breaks && breaks.length) {
    const cuts = [...new Set(breaks)].filter(i => i > 0 && i < shots.length).sort((a, b) => a - b);
    const out = [];
    let prev = 0;
    for (const c of cuts) { out.push(shots.slice(prev, c)); prev = c; }
    out.push(shots.slice(prev));
    return out.map(g => rebaseShots(g.join("\n\n")));
  }
  const n = Math.max(1, Math.min(groups || 1, shots.length));
  const per = Math.ceil(shots.length / n);
  const out = [];
  for (let i = 0; i < shots.length; i += per) out.push(rebaseShots(shots.slice(i, i + per).join("\n\n")));
  return out;
}

/** Default break points that spread `count` shots over `groups` clips. */
export function evenBreaks(count, groups) {
  const n = Math.max(1, Math.min(groups || 1, count));
  const per = Math.ceil(count / n);
  const b = [];
  for (let i = per; i < count; i += per) b.push(i);
  return b;
}

/**
 * A saved asset reference, cleaned: { project, ids, first, last } with real numbers, or null when it
 * points at nothing. Reference mode uses project OR ids, First/Last mode uses first / last.
 */
export function normalizeAssetRef(r) {
  if (!r || typeof r !== "object") return null;
  const id = (v) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
  const out = {
    project: id(r.project),
    ids: Array.isArray(r.ids) ? r.ids.map(id).filter(Boolean).slice(0, 15) : [],
    first: id(r.first),
    last: id(r.last),
  };
  return out.project || out.ids.length || out.first || out.last ? out : null;
}

/** Text of a prompt entry — entries may still be plain strings (pre-migration data in flight). */
export const promptText = (p) => (typeof p === "string" ? p : (p?.text || ""));
/** Per-clip first-frame override of a prompt entry, or "" if none set. */
export const promptFirstFrame = (p) => (typeof p === "string" ? "" : (p?.firstFrame || ""));
/** Whether a prompt entry is switched on (default true — plain-string/legacy entries are always on). */
export const promptEnabled = (p) => (typeof p === "string" ? true : p?.enabled !== false);

/** Whether this clip supplies its own references instead of the panel's common ones. */
export const promptOverrides = (p) => (typeof p === "string" ? false : !!p?.override);

/**
 * The reference set a clip actually renders with.
 *
 * One place decides this, so the render loop, the editor and the metadata can never
 * disagree about which images a clip used — that disagreement is exactly what makes a
 * wrong render expensive to notice.
 */
export function flLibrarySource(state) {
  return state.generationMode === "firstlast" && state.refSource === "library";
}

export function clipAssets(state, i) {
  const p = (state.prompts || [])[i];
  if (promptOverrides(p)) {
    return {
      own: true,
      assetRef:    p.assetRef || null,
      refImages:   (p.refImages || []).filter(Boolean),
      refImagesMp: p.refImagesMp || [],
      firstFrame:  p.firstFrame || "",
      lastFrame:   p.lastFrame || "",
      refVideos:   p.refVideos || [],
      refAudios:   p.refAudios || [],
    };
  }
  return {
    own: false,
    assetRef:    state.assetRef || null,
    refImages:   (state.refImages || []).filter(Boolean),
    refImagesMp: state.refImagesMp || [],
    // First/Last with the Asset Library as the source: the file frames are not used.
    firstFrame:  promptFirstFrame(p) || (flLibrarySource(state) ? "" : state.firstFrameImage || ""),
    lastFrame:   flLibrarySource(state) ? "" : state.lastFrameImage || "",
    refVideos:   state.refVideos || [],
    refAudios:   state.refAudios || [],
  };
}

/**
 * The header and sound/music tail a clip actually renders with.
 *
 * These follow the override for the same reason the images do: the header fixes the
 * visual style and opening composition, and the tail fixes the ambience and score — both
 * describe the scene the reference images establish. A clip that swapped its images to a
 * different set but kept the common pair gets the previous shot's setting and score
 * written over its new one, which is a silent wrong render, not a visible error.
 *
 * Same all-or-nothing rule as `clipAssets`: override on means the clip owns both fields,
 * with no per-field fallback to the common pair.
 */
export function clipFraming(state, i) {
  const p = (state.prompts || [])[i];
  if (promptOverrides(p)) {
    return { own: true, header: p.header || "", footer: p.footer || "" };
  }
  return { own: false, header: state.promptHeader || "", footer: state.promptFooter || "" };
}

/** What actually gets sent for clip `i`: header + that clip's shots + sound/music tail. */
/**
 * The one prompt that describes a stitched file.
 *
 * Each source clip was rendered from its own composed text — common header, that clip's
 * body, common footer — and that composed text is what its metadata already holds. So the
 * stitched prompt is those, in order, separated by a labelled divider: the divider is what
 * lets a reader (or a later Reuse) see where one shot ended and the next began, which a
 * bare blank line does not.
 */
export function composeStitchedPrompt(clipPrompts) {
  const parts = (clipPrompts || []).map(t => String(t || "").trim()).filter(Boolean);
  if (parts.length <= 1) return parts[0] || "";
  return parts.map((t, i) => `[Clip ${i + 1}]\n${t}`).join("\n\n");
}

export function composeClipPrompt(state, i) {
  const list = state.prompts || [];
  let body = "";
  for (let k = Math.min(i, list.length - 1); k >= 0; k--) {
    const t = promptText(list[k]).trim();
    if (t) { body = t; break; }
  }
  const { header, footer } = clipFraming(state, i);
  return [header, body, footer, loraTriggers(state), state.promptSuffix]
    .map(s => (s || "").trim()).filter(Boolean).join("\n\n");
}

/**
 * Trigger words of the LoRAs that are switched on, as one line.
 *
 * A LoRA that needs a trigger does nothing without it, so the words ride along with
 * every clip's prompt — the same arrangement the image nodes use. Switching a LoRA off
 * drops both its weights and its words.
 */
export function loraTriggers(state) {
  return (state.loras || [])
    .filter(l => l && l.enabled !== false && l.name && l.name !== "none" && l.triggerWord)
    .map(l => String(l.triggerWord).trim())
    .filter(Boolean)
    .join(", ");
}

// ── Hermes agent job export ───────────────────────────────────────────────────
// One clip's inner `job` object for an h3-headless `{tool:"h3", job:{...}, target:""}`
// file. Mirrors the exact per-clip resolution the render loop does (clipAssets() for
// the §1 override, then the always-on per-clip first-frame override on top, which
// forces firstlast mode). refImages / firstFrame / lastFrame are rewritten to
// ~/.hermes/render-queue/inputs/<filename>. Mirrors the web twin's buildAgentJob().
const AGENT_INPUTS_DIR = "/Users/hermes/.hermes/render-queue/inputs/";
function agentInputPath(filename) {
  if (!filename) return null;
  const base = String(filename).split(/[/\\]/).pop() || filename;
  return AGENT_INPUTS_DIR + base;
}

export function buildAgentJob(state, i, presetName = null) {
  const isRef = state.generationMode === "reference";
  const assets = clipAssets(state, i);
  let firstFrame = isRef ? null : state.firstFrameImage || null;
  let refImages = assets.refImages;
  const override = promptFirstFrame((state.prompts || [])[i]);
  let overridden = false;
  if (override) { firstFrame = override; refImages = []; overridden = true; }
  const lastFrame = assets.lastFrame || state.lastFrameImage || null;
  const modeForClip = overridden ? "firstlast" : state.generationMode || "t2v";
  const mode = modeForClip === "reference" ? "ref2va" : modeForClip === "firstlast" ? "fl2va" : "t2va";
  const seed = state.seedPerClip ? ((state.seed ?? 0) + i) % Number.MAX_SAFE_INTEGER : state.seed ?? 0;

  const job = {
    mode,
    preset: presetName,
    durationSeconds: clipSecondsFor(state, i),
    megapixels: state.megapixels,
    aspect: state.aspect,
    seed: state.seedMode === "randomize" ? null : seed,
    prompt: composeClipPrompt(state, i),
  };
  if (mode === "ref2va") job.refImages = (refImages || []).map(f => agentInputPath(f)).filter(Boolean);
  if (mode === "fl2va") {
    job.firstFrame = agentInputPath(firstFrame);
    job.lastFrame = agentInputPath(lastFrame);
  }
  if (state.unetFirstLast) job.unetFirstLast = state.unetFirstLast;
  if (state.unetReference) job.unetReference = state.unetReference;
  const loras = (state.loras || [])
    .filter(l => l && l.enabled !== false && l.name && l.name !== "none")
    .map(l => ({ name: l.name, strength: l.strength ?? 1.0 }));
  if (loras.length) job.loras = loras;
  return job;
}

// Kept for the plain "split this text" path (no header/footer awareness).
export function splitBrief(text, clipCount) {
  const { header, shots, footer } = parseBrief(text);
  if (!shots.length) return [];
  const groups = groupShots(shots, clipCount || shots.length);
  if (!header && !footer) return groups;
  return groups.map((g, i) => [i === 0 ? header : "", g, i === groups.length - 1 ? footer : ""]
    .filter(Boolean).join("\n\n"));
}
