// graph_builder_minimax.js — MiniMax H3 ONE STUDIO (TJ) workflow graph builder
//
// Rebuilds the reference workflow's 37-node subgraph as a compact API graph.
// The helper nodes it used (ResolutionSelector / ComfyMathExpression / TJ_MultiSwitch ×5)
// are gone: their values are computed here in JS, so the submitted graph is ~20 nodes and
// every branch is an explicit `if` instead of a runtime switch.
//
// Optional third-party nodes are gated on `avail` (from /minimax_h3_one/node_availability):
// a missing pack disables that one feature rather than failing the whole prompt.
import { codecActive, codecOf, addCodecLora, swapCodecEncode } from "./codecopsd.js";
import { SUBFOLDER, FPS, resolveResolution, computeRtxTarget, effectiveTurbo, effectiveSteps, hiresActive, hiresSizes, hiresMp, hiresSplitStep, hiresTotalSteps, turboLoraForMode, pddFileForMode, anyflowFileForMode, blockCacheBlockedReason, h3OptimizerBlockedReason, framesToSeconds, ONE_TAKE_OVERLAP_FRAMES, randomSeed, TAOMATE_MAX_MP} from "./core_minimax.js";

// Builds the RTXVideoSuperResolution node (+ an optional ImageCrop node ahead of it for
// the "wh" size mode's forced crop, per computeRtxTarget) and returns the final image
// link plus the {method, ...} descriptor buildPreset()/gallery cards already display.
function buildRtxNode(g, ids, images, state, srcW, srcH) {
  const t = computeRtxTarget(state, srcW, srcH);
  if (t.crop) {
    g[ids.crop] = { class_type: "ImageCrop", inputs: {
      image: images, width: t.crop.width, height: t.crop.height, x: t.crop.x, y: t.crop.y,
    }};
    images = [ids.crop, 0];
  }
  g[ids.rtx] = t.resizeType === "scale by multiplier"
    ? { class_type: "RTXVideoSuperResolution", inputs: {
        images, resize_type: "scale by multiplier", "resize_type.scale": t.scale, quality: state.rtxQuality || "ULTRA",
      }}
    : { class_type: "RTXVideoSuperResolution", inputs: {
        images, resize_type: "target dimensions",
        "resize_type.width": t.width, "resize_type.height": t.height, quality: state.rtxQuality || "ULTRA",
      }};
  const upscaleUsed = t.resizeType === "scale by multiplier"
    ? { method: "rtx", scale: t.scale, quality: state.rtxQuality || "ULTRA" }
    : { method: "rtx", width: t.width, height: t.height, quality: state.rtxQuality || "ULTRA" };
  return { images: [ids.rtx, 0], upscaleUsed };
}
import { matchPreset } from "./presets_minimax.js";
import { refModActive, addRefModToGraph } from "./refmod.js";

const N = {
  unet:   "MM:unet",
  clip:   "MM:clip",
  vaeV:   "MM:vae_video",
  vaeA:   "MM:vae_audio",
  sage:   "MM:sage",
  memSage:"MM:mem_sage",
  ckAttn: "MM:ck_attn",
  solSag: "MM:sol_sag",
  fusedMod: "MM:fused_mod",
  slaTurboLora: "MM:sla_turbo_lora",
  pdd:    "MM:pdd_acc",
  sla:    "MM:sla",
  freeClipVram: "MM:free_clip_vram",
  torch:  "MM:torch",
  shift:  "MM:sigma_shift",
  cache:  "MM:cache",
  fbcache:"MM:fbcache",
  sol:     "MM:solattn",
  h3mem:   "MM:h3_mem",
  h3sparse:"MM:h3_sparse",
  spectrum:"MM:spectrum",
  turbo:   "MM:turbo_lora",
  preview:"MM:preview",
  cond:   "MM:cond",
  noise:  "MM:noise",
  sampSel:"MM:sampler_sel",
  sched:  "MM:scheduler",
  guider: "MM:guider",
  sampler:"MM:sampler",
  decode: "MM:decode",
  decodeA:"MM:decode_audio",
  upModel:"MM:upscale_model",
  upApply:"MM:upscale",
  rtx:    "MM:rtx",
  rtxCrop:"MM:rtx_crop",
  fvsrPipe: "MM:flashvsr_pipe",
  fvsr:     "MM:flashvsr",
  deblurR:"MM:deblur",
  video:  "MM:video",
  save:   "MM:save_video",
  videoRaw: "MM:video_raw",
  saveRaw:  "MM:save_video_raw",
  lastF:  "MM:last_frame",
  saveLF: "MM:save_last_frame",
  tailF:  "MM:tail_frames",
  tailPrev: "MM:tail_preview",
  loadFirst: "MM:load_first",
  loadLast:  "MM:load_last",
  ref:      (i) => `MM:ref_${i}`,
  refResize:(i) => `MM:ref_resize_${i}`,
  loadFirstResize: "MM:load_first_resize",
  loadLastResize:  "MM:load_last_resize",
  refVid:   (i) => `MM:refvid_${i}`,
  refVidResize: (i) => `MM:refvid_resize_${i}`,
  refAud:   (i) => `MM:refaud_${i}`,
  refAudTrim: (i) => `MM:refaud_trim_${i}`,
  audioLock:  "MM:audio_lock",
  lockAud:    "MM:lock_audio",
  lockAudTrim:"MM:lock_audio_trim",
  chkLoad:    "MM:h3_chk_load",
  continuation: "MM:h3_continuation",
  chkSave:    "MM:h3_chk_save",
  hrSplit:    "MM:hr_split_sigmas",
  hrSep:      "MM:hr_separate",
  hrUp:       "MM:hr_latent_upscale",
  hrTiled:      "MM:hr_tiled_upscale",
  hrNeg:      "MM:hr_tiled_negative",
  hrCat:      "MM:hr_concat",
  hrLock:     "MM:hr_audio_lock",
  hrShift:    "MM:hr_sigma_shift",
  hrPdd:      "MM:hr_turbo_lora",
  codecLora:  "MM:codecopsd_lora",
  codecLoraHr: "MM:hr_codecopsd_lora",
  taoSampler: "MM:tao_sampler",
  hrUnet:     "MM:hr_unet",
  hrMem:      "MM:hr_h3_mem",
  hrSparse:   "MM:hr_block_sparse",
  hrGuider:   "MM:hr_guider",
  hrSampler:  "MM:hr_sampler",
  hrCond:     "MM:hr_cond",
  refModLoader: "MM:refmod_loader",
  refModApply:  "MM:refmod_apply",
  refModApplyHr:"MM:refmod_apply_hr",
  hrEnc:      "MM:hr_encode",
  hrAv0:      "MM:hr_av_source",
  hrAudSep:   "MM:hr_audio_sep",
  hrFirst:    "MM:hr_first_frame",
  hrLast:     "MM:hr_last_frame",
  hrDecode:   "MM:hr_decode",
  hrCond2:    "MM:hr_cond_final",
  hrLora:     (i) => `MM:hr_lora${i}`,
};

// How many trailing frames to keep as chain candidates. Enough to step over a short
// fade-out without reaching back into a materially different moment.
export const TAIL_CANDIDATES = 8;

const has = (avail, name) => !!(avail && avail[name]);

// Writes the final video-save step: VHS_VideoCombine's nvenc_h264-mp4 format (real
// NVIDIA GPU/NVENC hardware encoding) when the pack is installed, falling back to
// ComfyUI core's CreateVideo -> SaveVideo pair (CPU software encoding via PyAV/libx264)
// otherwise — same "missing pack disables the feature, not the whole prompt" policy as
// every other optional node here. VHS reports its saved file under a `gifs` key; both
// ui_gallery_minimax.js and one_node_minimax_h3.js already read `.images || .gifs` for
// every save node, so nothing downstream needs to change either way.
function saveVideoNode(g, ids, images, audio, fps, filenamePrefix, avail, preview = false) {
  if (has(avail, "VHS_VideoCombine")) {
    g[ids.save] = { class_type: "VHS_VideoCombine", inputs: {
      images, audio, frame_rate: fps, loop_count: 0,
      filename_prefix: filenamePrefix, format: "video/nvenc_h264-mp4",
      pingpong: false, save_output: !preview,
    }};
  } else {
    g[ids.video] = { class_type: "CreateVideo", inputs: { images, fps, audio } };
    g[ids.save] = { class_type: "SaveVideo", inputs: {
      video: [ids.video, 0], filename_prefix: filenamePrefix, format: "auto", codec: "auto",
    }};
  }
}

// FlashVSR VSR (lihaoyun6/ComfyUI-FlashVSR-Ultra-Fast) — shared by the inline per-clip
// upscale (buildClipGraph) and the gallery's standalone post-process (buildUpscaleGraph).
// Only 8 fields are exposed in the UI (model/mode/scale/color fix/tile size/tile
// overlap/seed/seed control); everything else below is fixed at the values from the
// shipped API workflow ([TJ]FlashVSR-Upscale.json) and never surfaced.
function buildFlashVSR(g, pipeId, nodeId, p, images) {
  // Seed 0 means random: draw it here and write it back, so flashvsrUsed() records the seed that actually ran.
  if (p.seed === 0 || p.seed === "0") p.seed = randomSeed();
  g[pipeId] = { class_type: "FlashVSRInitPipe", inputs: {
    model: p.model || "FlashVSR-v1.1",
    mode: p.mode || "tiny",
    alt_vae: "none",
    force_offload: true,
    precision: "bf16",
    device: "cuda:0",
    attention_mode: "sparse_sage_attention",
  }};
  g[nodeId] = { class_type: "FlashVSRNodeAdv", inputs: {
    pipe: [pipeId, 0],
    frames: images,
    // FlashVSRNodeAdv's own `scale` is an INT combo, 2-4 only (no 1x, no fractional).
    scale: Math.min(4, Math.max(2, Math.round(p.scale ?? 2))),
    color_fix: p.colorFix !== false,
    tiled_vae: true,
    tiled_dit: true,
    tile_size: p.tileSize ?? 384,
    tile_overlap: p.tileOverlap ?? 32,
    unload_dit: false,
    sparse_ratio: 2,
    kv_ratio: 3,
    local_range: 11,
    seed: p.seed ?? 42,
  }};
}
// ReCaVSR (PedroMarinhoDev/ComfyUI-ReCaVSR) and RelayVSR (ComfyUI core) — two more video super-resolution methods, used by the
// inline per-clip Upscale and by Postprocess. Node ids are made per caller (the "MM:" and "PPX:" families).
function vsrIds(prefix) {
  return {
    rcLoad: `${prefix}recavsr_load`, rcVae: `${prefix}recavsr_vae`, rcUp: `${prefix}recavsr`, rcFrames: `${prefix}recavsr_frames`,
    rlUnet: `${prefix}relayvsr_unet`, rlVae: `${prefix}relayvsr_vae`, rlCond: `${prefix}relayvsr_cond`,
    rlSamp: `${prefix}relayvsr_sampler`, rlDec: `${prefix}relayvsr_decode`,
  };
}
const VSR_MM = vsrIds("MM:");
const VSR_PP = vsrIds("PPX:");

/** ReCaVSR: ReCaVSRLoader -> ReCaVSRUpscale (frames in, a VIDEO out) -> GetVideoComponents (frames again, so the rest of the
 *  graph — audio, saving, the next step — works on frames like every other method). Returns the frames link. */
function buildReCaVSR(g, ids, p, images, fps, avail) {
  if (!has(avail, "ReCaVSRUpscale") || !has(avail, "ReCaVSRLoader") || !has(avail, "GetVideoComponents"))
    throw new Error("ReCaVSR is not installed (ReCaVSRLoader / ReCaVSRUpscale) — run install_requirements and restart ComfyUI.");
  if (!p.transformer) throw new Error("ReCaVSR: no transformer file selected — pick one in Settings → UpScale Model.");
  const decoder = p.decoder || "flashdecoder";
  if (decoder === "vae" && !p.vae) throw new Error("ReCaVSR: the 'vae' decoder needs the Wan 2.2 VAE — pick it in Settings → UpScale Model.");
  g[ids.rcLoad] = { class_type: "ReCaVSRLoader", inputs: { transformer: p.transformer } };
  const inputs = {
    model: [ids.rcLoad, 0], images,
    scale: Math.min(8, Math.max(0.5, p.scale ?? 2)),
    color_fix: p.colorFix || "wavelet",
    seed: Math.max(0, Math.round(Number(p.seed ?? 42)) || 0),
    decoder,
    kernels: p.kernels || "fast",
    kv_offload: !!p.kvOffload,
    encoder: p.encoder || "auto",
    fps: Math.round(fps || FPS) || FPS,
  };
  if (decoder === "vae") {
    g[ids.rcVae] = { class_type: "VAELoader", inputs: { vae_name: p.vae } };
    inputs.vae = [ids.rcVae, 0];
  }
  g[ids.rcUp] = { class_type: "ReCaVSRUpscale", inputs };
  g[ids.rcFrames] = { class_type: "GetVideoComponents", inputs: { video: [ids.rcUp, 0] } };
  return [ids.rcFrames, 0];
}
/** VAE Decode of an H3 video: CrispVAE when the server can use it, else `vae` (TJH3VideoDecode in nodes.py decides when it runs). */
function decodeVideo(samples, vae, decoder, avail) {
  return has(avail, "TJH3VideoDecode")
    ? { class_type: "TJH3VideoDecode", inputs: { samples, vae, decoder: decoder || "" } }
    : { class_type: "VAEDecode", inputs: { samples, vae } };
}

export function recavsrUsed(p) {
  return {
    method: "recavsr", scale: p.scale ?? 2, colorFix: p.colorFix || "wavelet", decoder: p.decoder || "flashdecoder",
    kernels: p.kernels || "fast", kvOffload: !!p.kvOffload, encoder: p.encoder || "auto", seed: p.seed ?? 42,
    transformer: p.transformer || "",
  };
}
function recavsrParamsFromState(state) {
  return {
    transformer: state.recavsrTransformer, vae: state.recavsrVae, scale: state.recavsrScale, colorFix: state.recavsrColorFix,
    seed: state.recavsrSeed, decoder: state.recavsrDecoder, kernels: state.recavsrKernels,
    kvOffload: state.recavsrKvOffload, encoder: state.recavsrEncoder,
  };
}

/** RelayVSR: UNETLoader -> RelayVSRConditioning -> KSampler (1 step, cfg 1) -> VSRDecode. The upscale factor is the model's own
 *  (the x2 file doubles, the x4 file quadruples). Returns the frames link. */
function buildRelayVSR(g, ids, p, images, avail) {
  if (!has(avail, "RelayVSRConditioning") || !has(avail, "VSRDecode"))
    throw new Error("RelayVSR is not available (RelayVSRConditioning / VSRDecode are ComfyUI core nodes) — update ComfyUI.");
  if (!p.unet) throw new Error("RelayVSR: no model selected — pick the RelayVSR UNET in Settings → UpScale Model.");
  if (!p.vae) throw new Error("RelayVSR: no VAE selected — pick the RelayVSR VAE in Settings → UpScale Model.");
  g[ids.rlUnet] = { class_type: "UNETLoader", inputs: { unet_name: p.unet, weight_dtype: "default" } };
  g[ids.rlCond] = { class_type: "RelayVSRConditioning", inputs: { model: [ids.rlUnet, 0], images } };
  g[ids.rlSamp] = { class_type: "KSampler", inputs: {
    model: [ids.rlUnet, 0], positive: [ids.rlCond, 0], negative: [ids.rlCond, 0], latent_image: [ids.rlCond, 1],
    seed: p.seed ?? 42, steps: 1, cfg: 1, sampler_name: "euler", scheduler: "simple", denoise: 1,
  }};
  // the Flash decoder must have the model's factor: picking the x4 model is enough, its decoder follows
  const factor = p.unet.match(/relayvsr_x([24])_/i)?.[1];
  const vae = factor ? p.vae.replace(/(relayvsr_flash_vae_x)[24]/i, `$1${factor}`) : p.vae;
  g[ids.rlVae] = { class_type: "VAELoader", inputs: { vae_name: vae } };
  g[ids.rlDec] = { class_type: "VSRDecode", inputs: { vae: [ids.rlVae, 0], samples: [ids.rlSamp, 0], images, detail: 1 } };
  return [ids.rlDec, 0];
}
export function relayvsrUsed(p) {
  return { method: "relayvsr", model: p.unet || "", vae: p.vae || "", seed: p.seed ?? 42 };
}
function relayvsrParamsFromState(state) {
  return { unet: state.relayvsrUnet, vae: state.relayvsrVae, seed: state.relayvsrSeed ?? 42 };
}

/** TaoMate-RefVSR (1Kynx/ComfyUI-TaoMate-RefVSR): the finished frames go back through MiniMax H3 Ref2VA with the RefVSR LoRA —
 *  VIDEO → Prepare (VAE encode) → latent upsampler → 1–2 Euler steps from sigma 0.5 → decode → Finish (crops the padding).
 *  The whole clip runs at once, so the output size is what decides whether it fits the card; p.maxMp stops a run that does not.
 *  l = links { images, audio, clip, vae, audioVae } (missing loaders are added). Returns the frames link. */
export const TAOMATE_NODES = ["TaoMateUpsamplerLoader", "TaoMateVSRPrepare", "TaoMateVSRConditioning", "TaoMateVSRSampling", "TaoMateVSRFinish", "MiniMaxH3LatentUpscaleWithModel"];
const TAOMATE_PROMPT = "Restore natural detail and clarity. Preserve the original content, style, framing, lighting, colors and motion. "
  + "Use any reference images only for details that match the scene. Keep textures stable across frames without introducing new elements.";
/** What the run costs: the working area (sides padded to 128 px, as the node does) × scale², scaled to a 10 s (243 frame) clip. */
export function taomateLoad(w, h, frames, scale) {
  const pad = (v) => Math.ceil(v / 128) * 128;
  return pad(w) * pad(h) * scale * scale / 1e6 * (Math.max(1, frames || 243) / 243);
}
function buildTaoMate(g, prefix, p, l, avail) {
  const miss = TAOMATE_NODES.filter(n => !has(avail, n));
  if (miss.length) throw new Error(`TaoMate-RefVSR is not installed (${miss.join(", ")}) — run install_requirements and restart ComfyUI.`);
  for (const [v, name] of [[p.unet, "H3 Ref2VA model"], [p.lora, "RefVSR LoRA"], [p.upsampler, "latent upsampler"]])
    if (!v || v === "none") throw new Error(`TaoMate-RefVSR: no ${name} selected — pick it in Settings → UpScale Model.`);
  const scale = Math.min(4, Math.max(2, Math.round(p.scale ?? 2)));
  const load = p.srcW && p.srcH ? taomateLoad(p.srcW, p.srcH, p.frames, scale) : 0, max = p.maxMp ?? TAOMATE_MAX_MP;
  if (load > max) throw new Error(`TaoMate-RefVSR: ${p.srcW}×${p.srcH} ×${scale} (${p.frames || "?"} frames) needs a load of ${load.toFixed(1)}, above the limit of ${max}. `
    + "Generate smaller (about 0.5 MP) or shorter, or raise Max load if your GPU has more than 16 GB.");
  const id = (n) => `${prefix}tao_${n}`, add = (n, class_type, inputs) => { g[id(n)] = { class_type, inputs }; return [id(n), 0]; };
  const clip = l.clip || add("clip", "CLIPLoader", { clip_name: p.clipName, type: "minimax", device: "default" });
  const vae = l.vae || add("vae", "VAELoader", { vae_name: p.vaeVideo });
  const audioVae = l.audioVae || add("audio_vae", "VAELoader", { vae_name: p.vaeAudio });
  const video = add("video", "CreateVideo", { images: l.images, fps: p.fps || FPS, ...(l.audio ? { audio: l.audio } : {}) });
  const prep = add("prepare", "TaoMateVSRPrepare", { video, vae, audio_vae: audioVae, scale, output_width: 0, output_height: 0 });
  const upModel = add("up_model", "TaoMateUpsamplerLoader", { model_name: p.upsampler });
  const up = add("upsample", "MiniMaxH3LatentUpscaleWithModel", { model: upModel, samples: prep, width: [id("prepare"), 1], height: [id("prepare"), 2] });
  const cond = { clip, vae, prompt: TAOMATE_PROMPT, short_edge: Math.round((p.shortEdge ?? 768) / 32) * 32 };
  (p.refs || []).filter(Boolean).slice(0, 9).forEach((image, i) => { cond[`reference_${i + 1}`] = add(`ref${i}`, "LoadImage", { image }); });
  const conditioning = add("cond", "TaoMateVSRConditioning", cond);
  let model = add("unet", "UNETLoader", { unet_name: p.unet, weight_dtype: "default" });
  model = add("lora", "LoraLoaderModelOnly", { model, lora_name: p.lora, strength_model: 1 });
  if (has(avail, "ModelAttentionBackend")) model = add("attn", "ModelAttentionBackend", { model, attention: "comfy kitchen attention" });
  if (has(avail, "BlockSparseAttention")) model = add("sparse", "BlockSparseAttention", { model,
    selection: "spark-attn", "selection.keep_percent": 20, start_percent: 0, end_percent: 1, dense_blocks: "",
    min_tokens: 12288, extra_tokens: 256, sink_conditioning: "exact_kv_and_rows", verbose: false });
  add("inputs", "TaoMateVSRSampling", { model, samples: up, steps: Math.min(4, Math.max(1, Math.round(p.steps ?? 2))), sigma: 0.5, seed: p.seed ?? 42 });
  add("guider", "BasicGuider", { model: [id("inputs"), 0], conditioning });
  add("sampler_sel", "KSamplerSelect", { sampler_name: "euler" });
  const out = add("sampler", "SamplerCustomAdvanced", { noise: [id("inputs"), 2], guider: [id("guider"), 0], sampler: [id("sampler_sel"), 0],
    sigmas: [id("inputs"), 3], latent_image: [id("inputs"), 1] });
  const dec = decodeVideo(out, vae, p.videoDecoder, avail);
  const frames = add("decode", dec.class_type, dec.inputs);
  const fin = add("finish", "TaoMateVSRFinish", { images: frames, info: [id("prepare"), 3] });
  return add("frames", "GetVideoComponents", { video: fin });
}
export function taomateUsed(p) {
  return { method: "taomate", scale: p.scale ?? 2, steps: p.steps ?? 2, seed: p.seed ?? 42, references: (p.refs || []).filter(Boolean).length, lora: p.lora || "" };
}
/** Settings of the TaoMate method from the panel state; refs = the clip's own reference pictures (input files). */
export function taomateParamsFromState(state, refs = []) {
  return {
    unet: state.taoUnet, lora: state.taoLora, upsampler: state.taoUpsampler, scale: state.taoScale, steps: state.taoSteps, seed: state.taoSeed,
    maxMp: state.taoMaxMp, shortEdge: state.taoShortEdge, refs: state.taoUseRefs === false ? [] : (refs || []).filter(Boolean).slice(0, 3),
    clipName: state.clipName, vaeVideo: state.vaeVideo, videoDecoder: state.videoDecoder, vaeAudio: state.vaeAudio,
  };
}

/** Normalizes a flashvsr params object (from state.* or an opts.flashvsr passthrough)
 *  into the shape saved as clip metadata's upscale.* field. */
export function flashvsrUsed(p) {
  return {
    method: "flashvsr",
    model: p.model || "FlashVSR-v1.1",
    mode: p.mode || "tiny",
    scale: p.scale ?? 2,
    colorFix: p.colorFix !== false,
    tileSize: p.tileSize ?? 384,
    tileOverlap: p.tileOverlap ?? 32,
    seed: p.seed ?? 42,
  };
}
/** state.flashvsr* -> the { model, mode, scale, colorFix, tileSize, tileOverlap, seed }
 *  shape buildFlashVSR/flashvsrUsed take, so buildClipGraph's inline path and the
 *  gallery's own opts.flashvsr passthrough share one params shape. */
function flashvsrParamsFromState(state) {
  return {
    model: state.flashvsrModel, mode: state.flashvsrMode, scale: state.flashvsrScale,
    colorFix: state.flashvsrColorFix, tileSize: state.flashvsrTileSize,
    tileOverlap: state.flashvsrTileOverlap, seed: state.flashvsrSeed,
  };
}

/**
 * Wire the lock, if it applies. Returns true when the sampler should read from it.
 *
 * The relay renders one clip per prompt, so each clip has to be handed *its own slice*
 * of the track — feeding the whole file to every clip would repeat the same seconds N
 * times in the stitched result. The slice is cut with TrimAudioDuration, the same node
 * the reference-audio inputs already use.
 */
function buildAudioLock(g, state, avail, clipIndex, frames) {
  if (!state.audioLock) return false;
  // Say what's wrong up front rather than silently rendering without the lock — a run
  // that quietly ignores it looks like the lock simply doesn't work.
  if (!has(avail, "TJ_H3_AudioLock"))
    throw new Error("Audio lock needs the TJ_H3_AudioLock node — install the TJ_NODE pack, or switch the lock off.");
  if (!state.lockAudioFile)
    throw new Error("Audio lock is on but no audio file is selected — pick one under Lock audio in the left panel.");

  const clipSeconds = framesToSeconds(frames);
  const startSec = clipIndex * clipSeconds;

  g[N.lockAud] = { class_type: "LoadAudio", inputs: { audio: state.lockAudioFile } };
  let audioLink = [N.lockAud, 0];

  // Without the trimmer every clip would lock onto the opening seconds of the track.
  if (has(avail, "TrimAudioDuration")) {
    g[N.lockAudTrim] = { class_type: "TrimAudioDuration", inputs: {
      audio: audioLink, start_index: startSec, duration: clipSeconds,
    }};
    audioLink = [N.lockAudTrim, 0];
  }

  g[N.audioLock] = { class_type: "TJ_H3_AudioLock", inputs: {
    av_latent: [N.cond, 1],
    audio:     audioLink,
    audio_vae: [N.vaeA, 0],
    mode:      state.audioLockMode || "lock",
    strength:  state.audioLockStrength ?? 0.5,
    fit:       state.audioLockFit || "pad_silence",
    // TJ_NODE's wireless Set/Get widgets are declared `required`, so an API graph that
    // omits them is rejected outright with required_input_missing.
    get_name_av_latent: "(none)",
    get_name_audio:     "(none)",
    get_name_audio_vae: "(none)",
    auto_set: false,
  }};
  return true;
}

/**
 * One-Take (latent continuation, TJ_NODE): the sampled latent from the previous clip's
 * SamplerCustomAdvanced feeds straight into this clip's head, no VAE round trip. The
 * relay submits one queue per clip (so the model can be unloaded between them), which
 * means ComfyUI holds no tensor state across submissions — the previous clip's latent
 * has to round-trip through a disk checkpoint (TJ_H3_SaveLatentCheckpoint /
 * TJ_H3_LoadLatentCheckpoint) rather than being wired directly.
 *
 * Returns the latent link the sampler should read from — either the continuation node's
 * output (clip 2+) or `defaultLatent` unchanged (clip 1, nothing to continue from yet).
 */
function buildOneTake(g, state, avail, clipIndex, prevCheckpointName, defaultLatent) {
  if (state.continuityMode !== "onetake") return defaultLatent;
  if (!has(avail, "TJ_H3_LatentContinuation"))
    throw new Error("One-Take needs the TJ_H3_LatentContinuation node — install/update the TJ_NODE pack, or switch Continuity to something else.");
  if (clipIndex === 0 || !prevCheckpointName) return defaultLatent;   // nothing to continue from yet
  if (!has(avail, "TJ_H3_LoadLatentCheckpoint"))
    throw new Error("One-Take needs the TJ_H3_LoadLatentCheckpoint node — install/update the TJ_NODE pack.");

  g[N.chkLoad] = { class_type: "TJ_H3_LoadLatentCheckpoint", inputs: {
    checkpoint_name: prevCheckpointName,
    // Required by TJ_NODE's node def even though it has a widget default — API-submitted
    // graphs must always spell out required inputs explicitly. We're past clipIndex 0 here,
    // so a missing checkpoint IS a real error and strict=true is the right value.
    strict: true,
  }};
  g[N.continuation] = { class_type: "TJ_H3_LatentContinuation", inputs: {
    overlap_frames: ONE_TAKE_OVERLAP_FRAMES,
    lock_audio: !!state.oneTakeLockAudio,
    prev_latent: [N.chkLoad, 0],
    target_latent: defaultLatent,
  }};
  return [N.continuation, 0];
}

/** Persist this clip's sampled (undecoded) latent so the next clip's queue submission
 * can load it back for One-Take — see buildOneTake above for why this round-trips
 * through disk instead of an in-memory link. */
function saveOneTakeCheckpoint(g, state, avail, checkpointName, latent = [N.sampler, 0]) {
  if (state.continuityMode !== "onetake" || !checkpointName) return;
  if (!has(avail, "TJ_H3_SaveLatentCheckpoint")) return;   // buildOneTake already threw if this run needed loading; saving is best-effort for the *next* clip
  g[N.chkSave] = { class_type: "TJ_H3_SaveLatentCheckpoint", inputs: {
    latent,
    checkpoint_name: checkpointName,
  }};
}

/**
 * 7+1 stage 2. The stage-1 latent's video part goes up to the final size and the last sigma
 * interval refines it on a model chain rebuilt for that one step: same UNET, user LoRAs and
 * turbo LoRA, then H3 Memory Optimization and Sol-Attn block-sparse attention with fixed
 * values (the bigger latent is what makes them necessary). The conditioning is stage 1's.
 * With state.hiresUpscaler === "tiled" the upscale and the last step are one TJLatentUpscaleTiledMP
 * node instead (it upscales the video latent and refines it itself, audio passes through).
 * Returns the final latent link.
 * `avLatent` is the stage-1 AV latent (default: the clip sampler's x0). `schedule` builds the last
 * sigma interval here from the stage's own shifted model when there is no stage 1 to take it from.
 */
// The H3 latent upscaler node for Split Sigma: the 3D model (default) or the 2D one (state.hiresUpscaleDim).
function h3LatentUpNode(state, latent, width, height) {
  if (state.hiresUpscaleDim === "2d") return { class_type: "MinimaxH3LatentUpscalerNode2D", inputs: {
    latent, model_name: "minimax_h3_latent_upscaler_2d_conv_v1_bf16.safetensors",
    mode: "target dimensions", "mode.width": width, "mode.height": height,
    sharpness: 1, align: 32, temporal_chunking: "chunked", "temporal_chunking.chunk_frames": 32,
    force_unload: true, device: "cuda", precision: "fp16",
  }};
  return { class_type: "MinimaxH3LatentUpscaler3D", inputs: {
    latent, model_name: "minimax_h3_latent_upscaler_3d_bf16.safetensors",
    mode: "target dimensions", "mode.width": width, "mode.height": height,
    align: 32, enable_temporal_chunking: true, force_unload: true, device: "cuda", precision: "fp16",
  }};
}
const h3LatentUpClass = (state) => state.hiresUpscaleDim === "2d" ? "MinimaxH3LatentUpscalerNode2D" : "MinimaxH3LatentUpscaler3D";

// Turbo methods that distil a fixed sampler contract (12/3 shift, euler): Turbo LoRA (Basic) and AnyFlow2.
const isDistilled = (state, avail) => { const m = effectiveTurbo(state, avail).mode; return m === "pdd" || m === "anyflow2"; };
// The LoRA node of that turbo. AnyFlow2 needs its own loader (fused-layer mapping + basis head).
function distilledLoraNode(state, avail, model) {
  if (effectiveTurbo(state, avail).mode === "anyflow2")
    return { class_type: "AnyFlow2LoraLoader", inputs: { model, lora_name: anyflowFileForMode(state), strength: state.anyflowStrength ?? 1.0 } };
  return { class_type: "LoraLoaderModelOnly", inputs: { model, lora_name: pddFileForMode(state), strength_model: state.pddLoraStrength ?? 1.0 } };
}
// The sigma schedule: AnyFlow2 has its own (4 steps, t2va / ref2va), everything else a BasicScheduler.
function sigmasNode(state, avail, model, scheduler, steps, denoise) {
  if (effectiveTurbo(state, avail).mode === "anyflow2")
    return { class_type: "AnyFlow2Sigmas", inputs: { steps, mode: state.generationMode === "reference" ? "ref2va" : "t2va" } };
  return { class_type: "BasicScheduler", inputs: { model, scheduler: scheduler || "simple", steps, denoise } };
}

function buildHiresStage(g, state, avail, hires, condLink, lowSigmas, lockAudio, avLatent = [N.sampler, 1], schedule = null, noUpscale = false) {
  const tiled = state.hiresUpscaler === "tiled" && !noUpscale;
  if (tiled && !has(avail, "TJLatentUpscaleTiledMP"))
    throw new Error("Split Sigma H3 Latent Upscale Tiled (TJ) needs the H3-Latent-Upscale-Tiled-TJ- pack — install it (github.com/designloves2/H3-Latent-Upscale-Tiled-TJ-), or pick H3 Latent Upscaler.");
  const needed = tiled ? [] : noUpscale ? ["BlockSparseAttention"] : [h3LatentUpClass(state), "BlockSparseAttention"];
  if (!state.hiresNoOpt) needed.push("H3MemoryOptimization");
  for (const n of needed)
    if (!has(avail, n)) throw new Error(`Split Sigma needs ${n} — install it, or switch Split Sigma off.`);

  let latent = null;
  if (noUpscale) {
    // the caller upscales afterwards: sample the latent as it is, audio re-locked
    latent = avLatent;
    if (lockAudio) {
      g[N.hrLock] = { class_type: "TJ_H3_AudioLock", inputs: { ...g[N.audioLock].inputs, av_latent: latent } };
      latent = [N.hrLock, 0];
    }
  } else if (!tiled) {
    g[N.hrSep] = { class_type: "LTXVSeparateAVLatent", inputs: { av_latent: avLatent } };
    g[N.hrUp] = h3LatentUpNode(state, [N.hrSep, 0], hires.final.width, hires.final.height);
    g[N.hrCat] = { class_type: "LTXVConcatAVLatent", inputs: {
      video_latent: [N.hrUp, 0], audio_latent: [N.hrSep, 1],
    }};
    latent = [N.hrCat, 0];
    // The separate/concat round trip drops the lock's denoise mask, so lock the same audio again.
    if (lockAudio) {
      g[N.hrLock] = { class_type: "TJ_H3_AudioLock", inputs: { ...g[N.audioLock].inputs, av_latent: latent } };
      latent = [N.hrLock, 0];
    }
  }

  // The last step may run on its own checkpoint (Settings → Models → 7+1 last step model).
  const fixedUnet = !!state.hiresLastFixed;
  if (fixedUnet) {
    if (!state.hiresLastModel || state.hiresLastModel === "none")
      throw new Error("Split Sigma last step is set to a fixed model but none is selected — open ⚙ Settings → Models.");
    g[N.hrUnet] = unetNode(state.hiresLastModel);
  }
  let m = [fixedUnet ? N.hrUnet : N.unet, 0];
  (state.loras || []).forEach((lora, i) => {
    if (!lora?.name || lora.name === "none" || lora.enabled === false) return;
    const strength = parseFloat(lora.strength ?? 1.0);
    if (!(strength > 0)) return;
    g[N.hrLora(i)] = { class_type: "LoraLoaderModelOnly", inputs: { model: m, lora_name: lora.name, strength_model: strength } };
    m = [N.hrLora(i), 0];
  });
  // Turbo None: the checkpoint already is the 8-step model, so no LoRA and the user's own shift.
  const pdd = isDistilled(state, avail);
  if (pdd) {
    g[N.hrPdd] = distilledLoraNode(state, avail, m);
    m = [N.hrPdd, 0];
  }
  if (g[N.codecLora]) m = addCodecLora(g, state, N.codecLoraHr, m);   // same as the LOW steps (Postprocess has none)
  g[N.hrShift] = { class_type: "MiniMaxH3SigmaShift", inputs: { model: m,
    shift_video: pdd ? 12 : (state.shiftVideo ?? 12), shift_audio: pdd ? 3 : (state.shiftAudio ?? 3) } };
  let stageModel = [N.hrShift, 0];
  if (schedule) {
    g[N.sched] = sigmasNode(state, avail, stageModel, schedule.scheduler, hiresTotalSteps(state), 1);
    g[N.hrSplit] = { class_type: "SplitSigmas", inputs: { sigmas: [N.sched, 0], step: hiresSplitStep(state) } };
    lowSigmas = [N.hrSplit, 1];
  }
  if (!state.hiresNoOpt) {
    g[N.hrMem] = { class_type: "H3MemoryOptimization", inputs: {
      model: stageModel,
      fused_qkv: "auto", preserve_precision: true, embedding_memory_mode: "Auto",
      mlp_memory: "auto", chunk_rows: Math.round(state.hiresChunkRows ?? 2048), precision_mode: "Preserve native",
      qkv_streaming_mode: "Forced", kitchen_v_memory_mode: "Lower VRAM (slower)",
    }};
    stageModel = [N.hrMem, 0];
  }
  if (tiled) {
    // The TJ Tiled node takes the memory-optimised model without Sol-Attn and the whole stage-1 AV latent.
    const mp = hiresMp(state).final;
    if (!(mp >= 1 && mp <= 8.5)) throw new Error("H3 Latent Upscale Tiled (TJ) supports Final MP 1.0 – 8.5.");
    g[N.hrNeg] = { class_type: "ConditioningZeroOut", inputs: { conditioning: condLink } };
    g[N.hrTiled] = { class_type: "TJLatentUpscaleTiledMP", inputs: {
      model: stageModel, conditioning: condLink, latent: avLatent,
      noise: [N.noise, 0], sampler: [N.sampSel, 0], sigmas: lowSigmas, negative: [N.hrNeg, 0],
      model_name: "minimax_h3_latent_upscaler_3d_bf16.safetensors",
      upscale_by: "megapixels", target_megapixels: mp, scale: 2, align: 32, precision: "fp16", cfg: 1, color_match: true,
    }};
    return [N.hrTiled, 0];
  }
  g[N.hrSparse] = { class_type: "BlockSparseAttention", inputs: {
    model: stageModel,
    selection: "sol-attn", "selection.tau": 1.3,
    start_percent: 0.2, end_percent: 1, dense_blocks: "",
    min_tokens: 12288, extra_tokens: 256, sink_conditioning: "exact_kv_and_rows", verbose: true,
  }};
  stageModel = [N.hrSparse, 0];

  g[N.hrGuider] = { class_type: "BasicGuider", inputs: { model: stageModel, conditioning: condLink } };
  g[N.hrSampler] = { class_type: "SamplerCustomAdvanced", inputs: {
    noise: [N.noise, 0], guider: [N.hrGuider, 0], sampler: [N.sampSel, 0],
    sigmas: lowSigmas, latent_image: latent,
  }};
  return [N.hrSampler, 0];
}

/**
 * Postprocess → Latent Upscale (Use H3): a finished 8-step clip goes back through the last sigma interval.
 * H3 Latent Upscaler: video → VAE encode → latent upscale → the last step at the final size (the 7+1 stage 2, whole
 * picture, first and last frame as keyframes) → decode.
 * H3 Latent Upscale Tiled (TJ): video → VAE encode → one step at the clip's own size (whole picture, keyframes) → TJ Tiled
 * (upscale, then its tile step) → decode. The TJ Tiled node cuts the picture into tiles and a keyframe block cannot be
 * cut with it, so its tile step runs on the prompt alone; the step before it is what carries the images.
 * Clip audio is locked into the latent and the clip's own soundtrack passes through unchanged.
 * o = { images, audio, hasAudio, promptText, frames, srcSize: {width, height}, finalSize: {width, height}, seed }
 * Returns { images, audio } for the rest of the Postprocess chain.
 */
export function addH3LastStep(g, state0, avail, o) {
  const state = { ...state0, hiresFinish: true };
  const ref = state.generationMode === "reference";
  const tiled = state.hiresUpscaler === "tiled";
  if (!hiresActive(state, avail))
    throw new Error("Latent Upscale (Use H3) needs an 8-step model: Turbo = PDD, or Turbo None with an 8-step checkpoint.");
  if (!String(o.promptText || "").trim()) throw new Error("Latent Upscale (Use H3): the prompt is empty.");
  if (tiled && !has(avail, "TJLatentUpscaleTiledMP"))
    throw new Error("H3 Latent Upscale Tiled (TJ) needs the H3-Latent-Upscale-Tiled-TJ- pack — install it (github.com/designloves2/H3-Latent-Upscale-Tiled-TJ-), or pick H3 Latent Upscaler.");
  if (!tiled && !has(avail, h3LatentUpClass(state))) throw new Error(`Latent Upscale (Use H3) needs ${h3LatentUpClass(state)} — install it.`);
  const unet = requireModels(state);
  g[N.unet] = unetNode(unet);
  g[N.clip] = { class_type: "CLIPLoader", inputs: { clip_name: state.clipName, type: "minimax", device: "default" } };
  g[N.vaeV] = { class_type: "VAELoader", inputs: { vae_name: state.vaeVideo } };
  g[N.vaeA] = { class_type: "VAELoader", inputs: { vae_name: state.vaeAudio } };

  const prompt = String(o.promptText).trim();
  // keyframes and references are encoded at the canvas size inside the conditioning, so each size has its own
  const condAt = (id, size, keyframes) => {
    g[id] = ref
      ? { class_type: "MiniMaxH3ReferenceToVideo", inputs: {
          clip: [N.clip, 0], vae: [N.vaeV, 0], audio_vae: [N.vaeA, 0], prompt,
          width: size.width, height: size.height, length: o.frames, ref_image_size: o.refImageSize || "match" } }
      : { class_type: "MiniMaxH3ImageToVideo", inputs: {
          clip: [N.clip, 0], vae: [N.vaeV, 0], prompt, width: size.width, height: size.height, length: o.frames } };
    if (ref) {   // the reference images the clip was made with (saved in its record), wired like the clip graph does
      (o.refImages || []).slice(0, 9).forEach((name, i) => {
        if (!name) return;
        if (!g[N.ref(i)]) g[N.ref(i)] = { class_type: "LoadImage", inputs: { image: name } };
        g[id].inputs[`ref_images.ref_image_${i}`] = resizeToMp(g, N.refResize(i), [N.ref(i), 0], (o.refImagesMp || [])[i]);
      });
    }
    if (!ref && keyframes && !o.noKeyframes) {
      g[id].inputs.first_frame = [N.hrFirst, 0];
      g[id].inputs.last_frame = [N.hrLast, 0];
    }
    return [id, 0];
  };
  g[N.hrFirst] = { class_type: "ImageFromBatch", inputs: { image: o.images, batch_index: 0, length: 1 } };
  // ImageFromBatch clamps the index to the last frame.
  g[N.hrLast] = { class_type: "ImageFromBatch", inputs: { image: o.images, batch_index: 4095, length: 1 } };
  // A samples once at the final size; TJ Tiled samples first at the clip's own size
  const cond1 = condAt(N.hrCond, tiled ? o.srcSize : o.finalSize, true);

  g[N.hrEnc] = { class_type: "VAEEncode", inputs: { pixels: o.images, vae: [N.vaeV, 0] } };
  let lockAudio = false;
  let audioSource = [N.hrCond, 1];
  if (o.hasAudio) {
    if (!has(avail, "TJ_H3_AudioLock")) throw new Error("Latent Upscale (Use H3) needs the TJ_H3_AudioLock node (TJ_NODE pack) to carry the clip's audio.");
    g[N.audioLock] = { class_type: "TJ_H3_AudioLock", inputs: {
      av_latent: [N.hrCond, 1], audio: o.audio, audio_vae: [N.vaeA, 0],
      mode: "lock", strength: state.audioLockStrength ?? 0.5, fit: state.audioLockFit || "pad_silence",
      get_name_av_latent: "(none)", get_name_audio: "(none)", get_name_audio_vae: "(none)", auto_set: false,
    }};
    audioSource = [N.audioLock, 0];
    lockAudio = true;
  }
  g[N.hrAudSep] = { class_type: "LTXVSeparateAVLatent", inputs: { av_latent: audioSource } };
  g[N.hrAv0] = { class_type: "LTXVConcatAVLatent", inputs: { video_latent: [N.hrEnc, 0], audio_latent: [N.hrAudSep, 1] } };

  g[N.noise] = { class_type: "RandomNoise", inputs: { noise_seed: o.seed ?? 0 } };
  const pdd = isDistilled(state, avail);
  g[N.sampSel] = { class_type: "KSamplerSelect", inputs: { sampler_name: pdd ? "euler" : (state.sampler || "er_sde") } };

  let latent;
  if (!tiled) {
    latent = buildHiresStage(g, state, avail, { final: o.finalSize }, cond1, null, lockAudio,
      [N.hrAv0, 0], { scheduler: state.scheduler });
    g[N.hrDecode] = decodeVideo(latent, [N.vaeV, 0], state.videoDecoder, avail);
    return { images: [N.hrDecode, 0], audio: o.audio };
  }

  // TJ Tiled, step 1: the clip's own size
  const step1 = buildHiresStage(g, state, avail, { final: o.srcSize }, cond1, null, lockAudio,
    [N.hrAv0, 0], { scheduler: state.scheduler }, true);
  const lowSigmas = [N.hrSplit, 1];
  // the stage model after Memory Optimization (no Sol-Attn), as the TJ Tiled node takes it
  const memModel = state.hiresNoOpt ? [N.hrShift, 0] : [N.hrMem, 0];

  // TJ Tiled, step 2: it upscales and samples tile by tile, so its prompt stands alone
  const cond2 = condAt(N.hrCond2, o.finalSize, false);
  g[N.hrNeg] = { class_type: "ConditioningZeroOut", inputs: { conditioning: cond2 } };
  const mp = hiresMp(state).final;
  if (!(mp >= 1 && mp <= 8.5)) throw new Error("H3 Latent Upscale Tiled (TJ) supports Final MP 1.0 – 8.5.");
  g[N.hrTiled] = { class_type: "TJLatentUpscaleTiledMP", inputs: {
    model: memModel, conditioning: cond2, latent: step1,
    noise: [N.noise, 0], sampler: [N.sampSel, 0], sigmas: lowSigmas, negative: [N.hrNeg, 0],
    model_name: o.upscalerModel || "minimax_h3_latent_upscaler_3d_bf16.safetensors",
    upscale_by: "megapixels", target_megapixels: mp, scale: 2, align: 32, precision: "fp16", cfg: 1, color_match: true,
  }};
  latent = [N.hrTiled, 0];
  g[N.hrDecode] = decodeVideo(latent, [N.vaeV, 0], state.videoDecoder, avail);
  return { images: [N.hrDecode, 0], audio: o.audio };
}

function requireModels(state) {
  const mode = state.generationMode || "t2v";
  const unet = mode === "reference" ? state.unetReference : state.unetFirstLast;
  if (!unet || unet === "none")
    throw new Error(`No ${mode === "reference" ? "Reference" : "First/Last"} UNET selected — open ⚙ Settings → Models.`);
  if (!state.clipName || state.clipName === "none")
    throw new Error("No text encoder selected — open ⚙ Settings → Models.");
  if (!state.vaeVideo || state.vaeVideo === "none")
    throw new Error("No video VAE selected — open ⚙ Settings → Models.");
  if (!state.vaeAudio || state.vaeAudio === "none")
    throw new Error("No audio VAE selected — open ⚙ Settings → Models.");
  return unet;
}

function unetNode(name) {
  if ((name || "").toLowerCase().endsWith(".gguf"))
    return { class_type: "UnetLoaderGGUF", inputs: { unet_name: name } };
  return { class_type: "UNETLoader", inputs: { unet_name: name, weight_dtype: "default" } };
}

/** Model patch chain, in the reference workflow's order. Returns the final MODEL link. */
function buildModelChain(g, state, avail) {
  const unet = requireModels(state);
  g[N.unet] = unetNode(unet);
  let m = [N.unet, 0];

  // ── attention backend (transformer_options override slot) ─────────────────
  // Exactly one of these may be installed: they all write the same
  // `optimized_attention_override` key (CK writes the sibling `optimized_attention`),
  // and the last writer silently wins. The UI offers them as one dropdown for that
  // reason — stacking two used to look enabled while only one actually ran.
  //
  // SLA is deliberately NOT placed here even though it claims the same slot: it wants
  // to be the last patch before the sampler, so it is applied in applySla() further
  // down, after the preview wrapper.
  const attn = state.attnBackend || "none";
  if (attn === "ck" && has(avail, "ModelAttentionBackend")) {
    g[N.ckAttn] = { class_type: "ModelAttentionBackend", inputs: {
      model: m,
      attention: state.ckAttentionBackend === "pytorch" ? "pytorch attention" : "comfy kitchen attention",
    }};
    m = [N.ckAttn, 0];
  } else if (attn === "sage" && has(avail, "PathchSageAttentionKJ")) {
    g[N.sage] = { class_type: "PathchSageAttentionKJ", inputs: {
      model: m, sage_attention: state.sageAttnMode || "auto",
    }};
    m = [N.sage, 0];
  } else if (attn === "solattn_kijai" && has(avail, "SolAttnPatch")) {
    g[N.sol] = { class_type: "SolAttnPatch", inputs: {
      model: m,
      tau: state.solTau ?? 1.3,
      start_percent: state.solStart ?? 0.2,
      end_percent:   state.solEnd ?? 0.9,
      min_tokens:    state.solMinTokens ?? 4096,
      int8_qk: true, sink_conditioning: "exact_kv_and_rows",
      morton: false, morton_curve: "2d_frame",
      int8_pv: true, verbose: false, use_tma: false, dense_blocks: "",
    }};
    m = [N.sol, 0];
  }

  // ── H3 attention forward (blocks[i].attn.forward object patch) ────────────
  // A different layer from the override above, so it combines with it. Order matters
  // for the Saganaki22 node specifically: it adopts whatever already patched
  // attn.forward as its own fallback for calls its kernel can't take, which is how
  // "MemEff Sage + Sol" ends up being a working stack rather than a collision — so
  // Sage has to be installed first.
  const attnFwd = state.attnForward || "none";
  if ((attnFwd === "memeff_sage" || attnFwd === "solattn_sag")
      && has(avail, "MiniMaxH3MemoryEfficientSageAttentionPatch")
      && (attnFwd === "memeff_sage" || state.solSagAdoptSage !== false)) {
    g[N.memSage] = { class_type: "MiniMaxH3MemoryEfficientSageAttentionPatch", inputs: { model: m } };
    m = [N.memSage, 0];
  }
  if (attnFwd === "solattn_sag" && has(avail, "MiniMaxH3ScheduledSolAttentionPatch")) {
    g[N.solSag] = { class_type: "MiniMaxH3ScheduledSolAttentionPatch", inputs: {
      model: m,
      enabled: true,
      tau_start:     state.solSagTauStart ?? 1.3,
      tau_end:       state.solSagTauEnd ?? 0.8,
      curve:         state.solSagCurve || "linear",
      min_tokens:    Math.round(state.solSagMinTokens ?? 4096),
      strict:        !!state.solSagStrict,
      dense_percent: state.solSagDensePercent ?? 0.0,
      thresh_type:   state.solSagThreshType || "diag",
      int8_qk:       !!state.solSagInt8Qk,
      int8_pv:       !!state.solSagInt8Pv,
      sink_conditioning: state.solSagSinkCond || "exact_kv",
      dense_blocks:  state.solSagDenseBlocks || "",
    }};
    m = [N.solSag, 0];
  }
  if (state.useTorchPatch && has(avail, "ModelPatchTorchSettings")) {
    g[N.torch] = { class_type: "ModelPatchTorchSettings", inputs: {
      model: m, enable_fp16_accumulation: state.fp16Accum !== false,
    }};
    m = [N.torch, 0];
  }

  // PDD's heads are trained against a 12/3 shift and its wrapper refuses anything else —
  // a hard error, but one that arrives minutes into sampling. The shift is part of the
  // same trained contract as the sigmas and the sampler, so pin it here rather than let a
  // changed slider turn into a failed render.
  const pddShift = isDistilled(state, avail);
  g[N.shift] = { class_type: "MiniMaxH3SigmaShift", inputs: {
    model: m,
    shift_video: pddShift ? 12 : (state.shiftVideo ?? 12),
    shift_audio: pddShift ? 3  : (state.shiftAudio ?? 3),
  }};
  m = [N.shift, 0];

  // User LoRA chain (the reference workflow had LoraManager wired here, outside the
  // subgraph; keeping it inline avoids the model round-trip that would be a graph cycle).
  (state.loras || []).forEach((lora, i) => {
    if (!lora?.name || lora.name === "none" || lora.enabled === false) return;
    const strength = parseFloat(lora.strength ?? 1.0);
    if (!(strength > 0)) return;
    const id = `MM:lora${i}`;
    g[id] = { class_type: "LoraLoaderModelOnly", inputs: {
      model: m, lora_name: lora.name, strength_model: strength,
    }};
    m = [id, 0];
  });

  // ── turbo (weights) ───────────────────────────────────────────────────────
  // Goes after the user LoRA chain so a turbo LoRA sits closest to the sampler, and
  // before the caches for the same reason the caches sit before Spectrum: each layer
  // wraps the one above it.
  const turbo = effectiveTurbo(state, avail).mode;
  if (turbo === "larryvrh" && has(avail, "MiniMaxH3TurboLoRA")) {
    g[N.turbo] = { class_type: "MiniMaxH3TurboLoRA", inputs: {
      model: m, lora_name: turboLoraForMode(state),
      strength: state.turboLoraStrength ?? 1.0,
      low_vram: !!state.turboLoraLowVram,
    }};
    m = [N.turbo, 0];
  } else if (turbo === "lightx2v") {
    // An ordinary LoRA — the speedup comes from the SLA kernel it was distilled
    // against, which applySla() installs later.
    g[N.slaTurboLora] = { class_type: "LoraLoaderModelOnly", inputs: {
      model: m, lora_name: state.slaTurboLora,
      strength_model: state.slaTurboStrength ?? 1.0,
    }};
    m = [N.slaTurboLora, 0];
  } else if (turbo === "pdd") {
    // Core-native since ComfyUI v0.35.0 (#15908 "Support PDD LoRA"). The Acc checkpoint —
    // the ComfyUI-converted one, not the raw alibaba-pai file, whose DiffSynth key names
    // no core loader maps — is an ordinary model-only LoRA that expands video_out / audio_out
    // into an N-interval head bank (a shape-changing patch, which core's model_patcher only
    // learned to allow in that same PR). FinalLayer.forward detects the bank from the weight
    // shape and, per step, picks the head(s) spanning that step's sigma range off the
    // sampler's own schedule (transformer_options["sample_sigmas"]) — so there is no apply
    // node, no emitted sigmas, no on-grid contract: a plain BasicScheduler at the distilled
    // step count feeds it (see the sampler wiring below). Needs core >= v0.35.0.
    g[N.pdd] = distilledLoraNode(state, avail, m);
    m = [N.pdd, 0];
  } else if (turbo === "anyflow2") {
    // NVIDIA AnyFlow2: own loader (fused-layer mapping, 128-basis head) + own 4-step sigmas below
    g[N.pdd] = distilledLoraNode(state, avail, m);
    m = [N.pdd, 0];
  }

  // CodecOPSD's LoRA works on the reference rows only and goes after the turbo LoRA (its encoder is swapped in at the end)
  if (codecActive(state, avail)) m = addCodecLora(g, state, N.codecLora, m);

  // ── block-output cache ────────────────────────────────────────────────────
  // FirstBlockCache reuses block outputs across steps. A turbo schedule rules it out
  // entirely — a handful of steps never reaches the threshold it reuses at. The panel
  // already refuses the combination and says so, but it can only do that once it has
  // rendered; a graph built from state that has not been through it would otherwise carry
  // a cache the run was never meant to have, and record it in the clip's metadata as
  // though it had been chosen. Enforce it where the graph is actually made.
  const cache = blockCacheBlockedReason(state.blockCache || "none", turbo)
    ? "none" : (state.blockCache || "none");
  if (cache === "fbcache" && has(avail, "ApplyMiniMaxH3FirstBlockCache")) {
    g[N.fbcache] = { class_type: "ApplyMiniMaxH3FirstBlockCache", inputs: {
      model: m,
      mode: state.fbcMode || "H3 Fast — 0.10 / max 2",
      threshold: state.fbcThreshold ?? 0.10,
      start_percent: state.fbcStartPercent ?? 0.10,
      end_percent: state.fbcEndPercent ?? 0.95,
      max_consecutive_hits: state.fbcMaxHits ?? 2,
      temporal_guard: !!state.fbcTemporalGuard,
    }};
    m = [N.fbcache, 0];
  }

  // ── H3-Optimizations (Zironic): VRAM + optional sparse, backend-preserving ─
  // Unlike the KJ forward patch, H3 Memory Optimization does NOT replace the blocks'
  // attention — it wraps the selected dense backend (sage / comfy kitchen / stock) with
  // chunked QKV/MLP/FinalLayer and early embedding release, so it is how you get a
  // memory-efficient CK. Its nodes are order-independent and reconcile at the
  // prepare-sampling boundary, so placement here (after the caches, inside Spectrum's
  // wrapper) is safe. The Sparse stage is gated exactly like the sparse backends.
  const h3opt = state.h3Optimizer || "none";
  if ((h3opt === "memory" || h3opt === "memory_sparse") && has(avail, "H3MemoryOptimization")) {
    g[N.h3mem] = { class_type: "H3MemoryOptimization", inputs: {
      model: m,
      // Legacy serialized slots — ignored by execution but kept as required inputs.
      fused_qkv: "auto",
      preserve_precision: true,
      embedding_memory_mode: "Auto",
      // Authoritative controls.
      mlp_memory: "auto",
      chunk_rows: Math.round(state.h3MemChunkRows ?? 4096),
      precision_mode: state.h3MemPrecision || "Auto",
      qkv_streaming_mode: state.h3MemQkvStreaming || "Auto",
      kitchen_v_memory_mode: state.h3MemLowVram ? "Lower VRAM (slower)" : "Standard",
    }};
    m = [N.h3mem, 0];
  }
  if (h3opt === "memory_sparse"
      && !h3OptimizerBlockedReason("memory_sparse", turbo, state.attnBackend, state.attnForward)
      && has(avail, "H3SparseAttention")) {
    g[N.h3sparse] = { class_type: "H3SparseAttention", inputs: {
      model: m,
      video_budget: state.h3SparseBudget ?? 0.15,
      denser_early_late_steps: state.h3SparseDenserEdges !== false,
      layer_video_budgets: state.h3SparseLayerBudgets || "",
    }};
    m = [N.h3sparse, 0];
  }

  // ── Spectrum (latent-level step forecasting) ──────────────────────────────
  // Independent of the caches above: those decide whether to recompute blocks *within*
  // a step, Spectrum decides whether to run the model for a step at all. Its wrapper
  // sits outside theirs, so the two compose instead of competing.
  if (state.useSpectrum && has(avail, "SpectrumApplyMiniMaxH3")) {
    g[N.spectrum] = { class_type: "SpectrumApplyMiniMaxH3", inputs: {
      model: m,
      enabled: true,
      blend_weight:      state.specBlendWeight ?? 0.5,
      degree:            Math.round(state.specDegree ?? 1),
      ridge_lambda:      state.specRidgeLambda ?? 0.1,
      window_size:       state.specWindowSize ?? 2.0,
      flex_window:       state.specFlexWindow ?? 0.75,
      warmup_steps:      Math.round(state.specWarmupSteps ?? 1),
      tail_actual_steps: Math.round(state.specTailSteps ?? 1),
      max_history:       Math.round(state.specMaxHistory ?? 8),
      debug: false,
      history_storage: state.specHistoryStore || "system_ram",
      bootstrap_first_forecast: true,
    }};
    m = [N.spectrum, 0];
  }

  return m;
}

/**
 * Live sampling preview. ModelPreviewOverrideKJ wraps the model and streams decoded frames
 * to the frontend over the `kj_preview_override` socket event.
 *
 * The event is tagged with the KJ node's OWN id in the submitted graph (it reads
 * `hidden.unique_id`), not with anything we hand it — so we give that node a key derived
 * from this ONE STUDIO node's id and have the UI listen for exactly that key. Two MiniMax
 * nodes on the same canvas then never pick up each other's frames.
 */
// NOTE: no colon in this key. ComfyUI treats `parent:child` node ids as dynamic-expansion
// paths, so a colon-suffixed id comes back truncated in `hidden.unique_id` (MM:preview:7 →
// MM:preview) and the frames would land on the wrong node.
export function previewNodeKey(nodeId) { return `MMH3_preview_${nodeId}`; }

function applyPreview(g, state, avail, modelLink, nodeId) {
  if (!state.previewEnabled || !has(avail, "ModelPreviewOverrideKJ") || nodeId == null) return modelLink;
  const key = previewNodeKey(nodeId);
  const inputs = {
    model: modelLink,
    max_resolution: state.previewMaxRes ?? 512,
    jpeg_quality:   state.previewQuality ?? 85,
    suppress_default_preview: true,
    preview_frames: Math.max(1, state.previewFrames ?? 8),
    preview_fps:    state.previewFps ?? 12,
  };
  if (state.previewTinyVae && state.previewTinyVae !== "none") inputs.tiny_vae = state.previewTinyVae;
  g[key] = { class_type: "ModelPreviewOverrideKJ", inputs, _meta: { title: `MMH3 preview #${nodeId}` } };
  return [key, 0];
}

// H3 SLA Attention wants to be last before the sampler (its own README: "place it after
// your LoRA loader, last before the sampler"), so it goes after preview, not inside
// buildModelChain. Enabling it lives in Settings; the node's own `enabled` bypass is the
// left-panel per-run checkbox, so the node stays in the graph either way once turned on
// in Settings — flipping the left-panel box just toggles sparse vs dense passthrough.
// Fuses H3's segmented AdaLN scale/shift and gated residual updates into Triton
// kernels. It patches blocks[i].forward, a layer nothing else here touches, and it
// still *calls* block.adaln_proj() rather than reading its weights — so a turbo LoRA's
// AdaLN injection survives it. That makes this safe to leave on with any combination
// of the axes above.
function applyFusedModulation(g, state, avail, modelLink) {
  if (!state.useFusedModulation || !has(avail, "MiniMaxH3FusedModulation")) return modelLink;
  g[N.fusedMod] = { class_type: "MiniMaxH3FusedModulation", inputs: {
    model: modelLink, enabled: true,
  }};
  return [N.fusedMod, 0];
}

function applySla(g, state, avail, modelLink) {
  // Selected either as the attention backend outright, or implied by the lightx2v
  // turbo LoRA, which is worthless without it.
  const wantSla = state.attnBackend === "sla" || state.turboMode === "lightx2v";
  if (!wantSla || !has(avail, "H3SLAAttention")) return modelLink;
  g[N.sla] = { class_type: "H3SLAAttention", inputs: {
    model: modelLink,
    sparsity_ratio: state.slaSparsity ?? 0.90,
    block_size: state.slaBlockSize || "64",
    min_seq_len: state.slaMinSeqLen ?? 8192,
    dense_last_steps: state.slaDenseLastSteps ?? 0,
    protect_audio: state.slaProtectAudio !== false,
    enabled: state.slaRunEnabled !== false,
  }};
  return [N.sla, 0];
}

// Per-card megapixel override for a keyframe/reference image — 0 (or unset) means "send
// as uploaded, no resize". ImageScaleToTotalPixels is a ComfyUI core node, so this needs
// no availability gate.
function resizeToMp(g, key, imageLink, mp) {
  if (!(mp > 0)) return imageLink;
  g[key] = { class_type: "ImageScaleToTotalPixels", inputs: {
    image: imageLink, upscale_method: "lanczos", megapixels: mp, resolution_steps: 1,
  }};
  return [key, 0];
}

function buildConditioning(g, state, promptText, width, height, frames, opts, avail, key = N.cond) {
  const mode = state.generationMode || "t2v";
  const { firstFrame, lastFrame, refImages } = opts || {};

  if (mode === "reference") {
    // A clip that uses library assets / a project: TJ_H3Reference loads and orders them itself
    // (images, videos with their soundtrack, audio) and has the same outputs as the core node,
    // so nothing downstream changes. The file slots are not used for this clip.
    const ref = state.assetRef;
    if (ref && (ref.project || (ref.ids || []).length)) {
      const libInputs = {
        clip: [N.clip, 0], vae: [N.vaeV, 0], audio_vae: [N.vaeA, 0],
        prompt: promptText, width, height, length: frames,
        ref_image_size: state.refImageSize || "match",
        match_check: "warn",
      };
      if (ref.project) {
        libInputs.mode = "project";
        libInputs.project = String(ref.project);
      } else {
        const ids = ref.ids.slice(0, 15);
        libInputs.mode = "assets";
        libInputs.asset_count = ids.length;
        ids.forEach((id, i) => { libInputs[`asset_${i + 1}`] = String(id); });
      }
      g[key] = { class_type: "TJ_H3Reference", inputs: libInputs };
      return;
    }
    const inputs = {
      clip: [N.clip, 0], vae: [N.vaeV, 0], audio_vae: [N.vaeA, 0],
      prompt: promptText, width, height, length: frames,
      ref_image_size: state.refImageSize || "match",
    };
    // Ref2VA has no first_frame input. Feeding a previous clip's final frame in here as
    // an extra reference was measured and does nothing for continuity, so the relay
    // switches continued clips to FL2VA instead and never sends a frame this way.
    (refImages || []).slice(0, 9).forEach((name, i) => {
      if (!name) return;
      g[N.ref(i)] = { class_type: "LoadImage", inputs: { image: name } };
      let link = resizeToMp(g, N.refResize(i), [N.ref(i), 0], (state.refImagesMp || [])[i]);
      // Autogrow inputs are addressed with the dotted path the schema expands to.
      inputs[`ref_images.ref_image_${i}`] = link;
    });

    // Reference videos. VHS_LoadVideo does the whole job in one node: force_rate pins
    // the 24fps the model expects, and skip/cap are the in/out points in frames. Its
    // AUDIO output is the same clip's soundtrack, which the model pairs by index.
    if (has(avail, "VHS_LoadVideo")) {
      (state.refVideos || []).slice(0, 3).forEach((v, i) => {
        if (!v || !v.file) return;
        const start = Math.max(0, Number(v.start) || 0);
        const end   = Math.max(start, Number(v.end) || 0);
        const skip  = Math.round(start * FPS);
        const cap   = Math.max(0, Math.round((end - start) * FPS));   // 0 = to the end
        g[N.refVid(i)] = { class_type: "VHS_LoadVideo", inputs: {
          video: v.file,
          force_rate: FPS,
          custom_width: 0, custom_height: 0,
          frame_load_cap: cap,
          skip_first_frames: skip,
          select_every_nth: 1,
        }};
        // Downscale to v.mp megapixels (never upscale: skipped when the probed source is already
        // smaller). Without this the video keeps its own size and every frame becomes tokens.
        const tooBig = !v.srcW || !v.srcH || v.srcW * v.srcH > v.mp * 1e6;
        inputs[`ref_videos.ref_video_${i}`] = v.mp > 0 && tooBig
          ? resizeToMp(g, N.refVidResize(i), [N.refVid(i), 0], v.mp) : [N.refVid(i), 0];
        if (v.withAudio !== false) {
          inputs[`ref_video_audios.ref_video_audio_${i}`] = [N.refVid(i), 2];
        }
      });
    }

    // Standalone reference audio, trimmed to the requested window.
    (state.refAudios || []).slice(0, 3).forEach((a, i) => {
      if (!a || !a.file) return;
      g[N.refAud(i)] = { class_type: "LoadAudio", inputs: { audio: a.file } };
      let link = [N.refAud(i), 0];
      const start = Math.max(0, Number(a.start) || 0);
      const end   = Math.max(start, Number(a.end) || 0);
      const dur   = end - start;
      if ((start > 0 || dur > 0) && has(avail, "TrimAudioDuration")) {
        g[N.refAudTrim(i)] = { class_type: "TrimAudioDuration", inputs: {
          audio: link, start_index: start, duration: dur > 0 ? dur : 60.0,
        }};
        link = [N.refAudTrim(i), 0];
      }
      inputs[`ref_audios.ref_audio_${i}`] = link;
    });

    g[key] = { class_type: "MiniMaxH3ReferenceToVideo", inputs };
    return;
  }

  // t2v and firstlast share MiniMaxH3ImageToVideo; the keyframes are optional.
  const inputs = {
    clip: [N.clip, 0], vae: [N.vaeV, 0],
    prompt: promptText, width, height, length: frames,
  };
  // Library First / Last frames: TJ_H3ImageToVideo wraps the same core node and takes an
  // asset id per frame; a frame without an asset still comes from its file as before.
  const lib = mode === "firstlast" ? state.assetRef : null;
  const libFirst = lib?.first || null, libLast = lib?.last || null;
  if (mode === "firstlast") {
    if (libFirst) inputs.first_asset = String(libFirst);
    else if (firstFrame) {
      g[N.loadFirst] = { class_type: "LoadImage", inputs: { image: firstFrame } };
      inputs.first_frame = resizeToMp(g, N.loadFirstResize, [N.loadFirst, 0], state.firstFrameMp);
    }
    if (libLast) inputs.last_asset = String(libLast);
    else if (lastFrame) {
      g[N.loadLast] = { class_type: "LoadImage", inputs: { image: lastFrame } };
      inputs.last_frame = resizeToMp(g, N.loadLastResize, [N.loadLast, 0], state.lastFrameMp);
    }
  }
  g[key] = { class_type: libFirst || libLast ? "TJ_H3ImageToVideo" : "MiniMaxH3ImageToVideo", inputs };
}

/**
 * Build one clip's graph.
 *
 * @param state      UI state
 * @param avail      node availability map
 * @param opts       { nodeId, promptText, seed, firstFrame, lastFrame, refImages,
 *                     clipIndex, filenamePrefix, saveLastFrame,
 *                     prevCheckpointName, checkpointName }
 */
export function buildClipGraph(state, avail, opts = {}) {
  const {
    nodeId, promptText, seed,
    firstFrame = null, lastFrame = null, refImages = null,
    clipIndex = 0, saveLastFrame = true, saveTailPreviews = true,
    prevCheckpointName = null, checkpointName = null,
  } = opts;

  const frames = state.clipFrames || 192;
  // 7+1: conditioning and stage 1 run at Start MP; everything after the latent upscale
  // (decode, RTX target, the clip's recorded size) is the final size.
  const hires = hiresActive(state, avail) ? hiresSizes(state) : null;
  const { width, height } = hires ? hires.start : resolveResolution(state.aspect, state.megapixels);
  const outW = hires ? hires.final.width : width, outH = hires ? hires.final.height : height;
  const folder = (state.saveSubfolder || SUBFOLDER).replace(/\\/g, "/");
  const stem = state.filenamePrefix || "MMH3";

  const g = {};

  // ── loaders ────────────────────────────────────────────────────────────────
  const modelLink0 = buildModelChain(g, state, avail);
  g[N.clip] = { class_type: "CLIPLoader", inputs: {
    clip_name: state.clipName, type: "minimax", device: "default",
  }};
  g[N.vaeV] = { class_type: "VAELoader", inputs: { vae_name: state.vaeVideo } };
  g[N.vaeA] = { class_type: "VAELoader", inputs: { vae_name: state.vaeAudio } };

  const modelLink1 = applyFusedModulation(g, state, avail, modelLink0);
  const modelLink2 = applyPreview(g, state, avail, modelLink1, nodeId);
  const modelLink = applySla(g, state, avail, modelLink2);

  // ── conditioning ───────────────────────────────────────────────────────────
  // `promptText` arrives fully composed (header + shots + footer + suffix) from
  // composeClipPrompt; the builder does not re-append anything.
  const fullPrompt = String(promptText || "").trim();
  const condOpts = { firstFrame, lastFrame, refImages: refImages ?? state.refImages };
  buildConditioning(g, state, fullPrompt, width, height, frames, condOpts, avail);
  // 7+1: keyframe / reference images are encoded at the canvas size inside the conditioning,
  // so stage 2 (a bigger latent) needs its own copy built at the final size. Plain text
  // conditioning carries no image tokens and is shared.
  const mode = state.generationMode || "t2v";
  // The TJ Tiled upscaler samples the picture in tiles, and a First/Last keyframe is a full-picture token block
  // that cannot be cut into tiles, so for it stage 2 gets the prompt alone.
  const tiledFl = hires && state.hiresUpscaler === "tiled" && mode === "firstlast";
  const hrCond = hires && (mode === "reference" || tiledFl
    || (mode === "firstlast" && (firstFrame || lastFrame || state.assetRef?.first || state.assetRef?.last)));
  if (hrCond) {
    if (tiledFl) buildConditioning(g, { ...state, assetRef: null }, fullPrompt, outW, outH, frames, { ...condOpts, firstFrame: null, lastFrame: null }, avail, N.hrCond);
    else buildConditioning(g, state, fullPrompt, outW, outH, frames, condOpts, avail, N.hrCond);
  }

  // ── sampling ───────────────────────────────────────────────────────────────
  // The dedicated turbo sampler belongs to the larryvrh pack and only makes sense with
  // that LoRA applied. lightx2v is a plain LoRA distilled for the ordinary sampler, so
  // it keeps the normal sampler and only changes the step count.
  const turboMode = effectiveTurbo(state, avail).mode;
  const useTurboSampler = turboMode === "larryvrh" && has(avail, "MiniMaxH3TurboSampler");
  const steps = effectiveSteps(state, avail);

  g[N.noise] = { class_type: "RandomNoise", inputs: { noise_seed: seed ?? 0 } };
  // Reported back in `meta` so the clip records the sampler that ran rather than the one
  // the panel is showing. Turbo overrides both this and the step count, and a sidecar
  // that quietly keeps the panel's values makes runs look comparable when they are not.
  let samplerUsed = state.sampler || "er_sde";
  if (useTurboSampler) {
    g[N.sampSel] = { class_type: "MiniMaxH3TurboSampler", inputs: {} };
    samplerUsed = "MiniMaxH3TurboSampler";
  } else if (turboMode === "pdd" || turboMode === "anyflow2") {
    samplerUsed = "euler";
    // PDD distils a mean velocity per interval, which is what one Euler step consumes.
    // An ancestral or multistep sampler evaluates between the points the head bank was
    // trained for, so the sampler is fixed here even though the schedule is now a plain one.
    g[N.sampSel] = { class_type: "KSamplerSelect", inputs: { sampler_name: "euler" } };
  } else {
    g[N.sampSel] = { class_type: "KSamplerSelect", inputs: { sampler_name: state.sampler || "er_sde" } };
  }
  g[N.sched] = sigmasNode(state, avail, modelLink, state.scheduler, steps, state.denoise ?? 1.0);
  // Conditioning is fully computed by now and nothing downstream needs the text encoder
  // again this clip — free it before the diffusion model starts sampling instead of
  // leaving it to ComfyUI's own (not always fully clean) smart unload. TJ_NODE's node
  // just passes the conditioning straight through; freeing is its only side effect.
  // With 7+1 the trigger is the stage-2 copy, so both encodes finish before the clip goes.
  let condLink = [N.cond, 0];
  let hrCondLink = hrCond ? [N.hrCond, 0] : condLink;
  // RefMod (ComfyUI-MiniMaxH3Mod): saved references added on top of the Reference conditioning (stage 2 gets the same ones)
  if (refModActive(state, avail)) {
    const rm = addRefModToGraph(g, state, { cond: condLink, hrCond: hrCond ? hrCondLink : null },
      { loader: N.refModLoader, apply: N.refModApply, hrApply: N.refModApplyHr });
    condLink = rm.cond;
    hrCondLink = rm.hrCond || condLink;
  }
  if (has(avail, "TJ_FreeTextEncoderVRAM")) {
    g[N.freeClipVram] = { class_type: "TJ_FreeTextEncoderVRAM", inputs: {
      clip: [N.clip, 0], trigger: hrCond ? hrCondLink : condLink,
    }};
    // That node re-runs every time, so whatever hangs off it is never cached. With Split Sigma only stage 2 goes through
    // it: the LOW steps stay reusable when just the upscaler or the final MP changes.
    if (hires) hrCondLink = [N.freeClipVram, 0];
    else condLink = hrCondLink = [N.freeClipVram, 0];
  }
  g[N.guider] = { class_type: "BasicGuider", inputs: {
    model: modelLink, conditioning: condLink,
  }};
  // ── audio lock ─────────────────────────────────────────────────────────────
  // H3 treats ref_audio as a reference and regenerates the sound, which is no good for
  // lip-sync or a music video. TJ_H3_AudioLock encodes the real audio into the AV latent
  // and hands the sampler a nested denoise mask of video=1 / audio=0, so every step
  // restores the audio untouched while the video still generates.
  const lockAudio = buildAudioLock(g, state, avail, clipIndex, frames);
  const preOneTakeLatent = lockAudio ? [N.audioLock, 0] : [N.cond, 1];
  // One-Take (latent continuation): the previous clip's sampled latent tail becomes this
  // clip's head, so it goes on top of whatever Audio Lock already produced.
  const latentImage = buildOneTake(g, state, avail, clipIndex, prevCheckpointName, preOneTakeLatent);

  // Core-native PDD (v0.35.0+) reads the sampler's own schedule per step and maps it onto
  // its head bank, so BasicScheduler feeds it like any other run — no special sigma wiring.
  // 7+1 cuts that schedule after step 7: stage 1 takes the high part, stage 2 the last step.
  let sigmas = [N.sched, 0];
  if (hires) {
    g[N.hrSplit] = { class_type: "SplitSigmas", inputs: { sigmas, step: hiresSplitStep(state) } };
    sigmas = [N.hrSplit, 0];
  }
  g[N.sampler] = { class_type: "SamplerCustomAdvanced", inputs: {
    noise: [N.noise, 0], guider: [N.guider, 0],
    sampler: [N.sampSel, 0],
    sigmas,
    latent_image: latentImage,
  }};
  // 7+1 One-Take hands the next clip the low-res stage-1 result (its x0 estimate).
  saveOneTakeCheckpoint(g, state, avail, checkpointName, hires ? [N.sampler, 1] : [N.sampler, 0]);
  const finalSamples = hires
    ? buildHiresStage(g, state, avail, hires, hrCondLink, [N.hrSplit, 1], lockAudio)
    : [N.sampler, 0];

  // ── decode ─────────────────────────────────────────────────────────────────
  g[N.decode]  = decodeVideo(finalSamples, [N.vaeV, 0], state.videoDecoder, avail);
  g[N.decodeA] = { class_type: "VAEDecodeAudio", inputs: { samples: finalSamples, vae: [N.vaeA, 0] } };

  let images = [N.decode, 0];
  // The decoded frames as they are, before any deblur/upscale — kept so the run loop can
  // also save the un-processed clip when the panel asks for it.
  const preProcImages = [N.decode, 0];
  const up = state.upscaleMode || "none";
  // What the frame pipeline actually did, for the clip's sidecar — resolveResolution()
  // below only knows the pre-decode size, so the gallery needs these to badge an
  // inline-deblurred / upscaled clip and to show its real dimensions.
  let deblurUsed = null;
  let upscaleUsed = null;
  // Deblur runs on the decoded frames before any upscale, at their own resolution. It is
  // independent of the upscale setting: Upscale = None still deblurs.
  if (state.deblurStrength && state.deblurStrength !== "none" && has(avail, "TJ_RTXDeblur")) {
    g[N.deblurR] = { class_type: "TJ_RTXDeblur", inputs: {
      images, strength: state.deblurStrength,
    }};
    images = [N.deblurR, 0];
    deblurUsed = state.deblurStrength;
  }

  if (up === "model" && state.upscaleModel && state.upscaleModel !== "none") {
    g[N.upModel] = { class_type: "UpscaleModelLoader", inputs: { model_name: state.upscaleModel } };
    g[N.upApply] = { class_type: "ImageUpscaleWithModel", inputs: {
      upscale_model: [N.upModel, 0], image: images,
    }};
    images = [N.upApply, 0];
    upscaleUsed = { method: "model", model: state.upscaleModel };
  } else if (up === "rtx" && has(avail, "RTXVideoSuperResolution")) {
    const r = buildRtxNode(g, { crop: N.rtxCrop, rtx: N.rtx }, images, state, outW, outH);
    images = r.images; upscaleUsed = r.upscaleUsed;
  } else if (up === "flashvsr" && has(avail, "FlashVSRNodeAdv")) {
    const fvsrParams = flashvsrParamsFromState(state);
    buildFlashVSR(g, N.fvsrPipe, N.fvsr, fvsrParams, images);
    images = [N.fvsr, 0];
    upscaleUsed = flashvsrUsed(fvsrParams);
  } else if (up === "recavsr") {
    const rcParams = recavsrParamsFromState(state);
    images = buildReCaVSR(g, VSR_MM, rcParams, images, FPS, avail);
    upscaleUsed = recavsrUsed(rcParams);
  } else if (up === "relayvsr") {
    const rlParams = relayvsrParamsFromState(state);
    images = buildRelayVSR(g, VSR_MM, rlParams, images, avail);
    upscaleUsed = relayvsrUsed(rlParams);
  } else if (up === "taomate") {
    const tmParams = { ...taomateParamsFromState(state, mode === "reference" && !state.assetRef ? condOpts.refImages : []), srcW: outW, srcH: outH, frames, fps: FPS };
    images = buildTaoMate(g, "MM:", tmParams, { images, audio: lockAudio ? [N.audioLock, 1] : [N.decodeA, 0], clip: [N.clip, 0], vae: [N.vaeV, 0], audioVae: [N.vaeA, 0] }, avail);
    upscaleUsed = taomateUsed(tmParams);
  }

  // ── outputs ────────────────────────────────────────────────────────────────
  const clipTag = String(clipIndex + 1).padStart(3, "0");
  // The lock's own audio output passes the source through untouched. Decoding it back
  // out of the latent instead would cost a neural-codec round trip, which is audible
  // even though the lock held — so that path is only for when the lock is off.
  // When the pipeline happens to be exactly one of the named combinations, put its number
  // in the filename. The metadata sidecar already records it, but a benchmark produces
  // dozens of clips that differ only in settings, and reading them back one sidecar at a
  // time to find out which is which is the slow way. A run that matches nothing is left
  // untagged rather than labelled something misleading.
  const presetTag = (matchPreset(state) || {}).id;
  saveVideoNode(g, { video: N.video, save: N.save }, images,
    lockAudio ? [N.audioLock, 1] : [N.decodeA, 0], FPS,
    `${folder}/${stem}_clip${clipTag}${presetTag ? `_preset${presetTag}` : ""}`, avail);

  // "Save the un-processed clip too" — a second file straight off the decode, before
  // deblur/upscale touched it. Only worth writing when something actually ran; the run
  // loop saves its sidecar and drops it into the gallery, but it never joins the stitch
  // or the last-frame chain — the processed clip stays the real one.
  const saveRawToo = !!state.saveUnprocessed && !!(deblurUsed || upscaleUsed);
  if (saveRawToo) {
    saveVideoNode(g, { video: N.videoRaw, save: N.saveRaw }, preProcImages,
      lockAudio ? [N.audioLock, 1] : [N.decodeA, 0], FPS,
      `${folder}/${stem}_clip${clipTag}${presetTag ? `_preset${presetTag}` : ""}_raw`, avail);
  }

  // Final frame is saved as a PNG so the next clip can continue from it (and so the node
  // has an IMAGE to hand downstream).
  if (saveLastFrame) {
    g[N.lastF] = { class_type: "ImageFromBatch", inputs: {
      image: images, batch_index: Math.max(0, frames - 1), length: 1,
    }};
    g[N.saveLF] = { class_type: "SaveImage", inputs: {
      images: [N.lastF, 0],
      filename_prefix: `${folder}/frames/${stem}_clip${clipTag}_last`,
    }};
    // A clip sometimes fades to black over its final frames, and handing that to the
    // next clip starts it from an empty screen. Keep a short tail as temp previews so
    // the relay can step back to the last frame that actually has a picture in it.
    // Only Last Frame Chain reads them, so the caller switches them off otherwise
    // rather than writing eight temp PNGs per clip for nothing.
    if (saveTailPreviews) {
      const tail = Math.min(TAIL_CANDIDATES, frames);
      g[N.tailF] = { class_type: "ImageFromBatch", inputs: {
        image: images, batch_index: Math.max(0, frames - tail), length: tail,
      }};
      g[N.tailPrev] = { class_type: "PreviewImage", inputs: { images: [N.tailF, 0] } };
    }
  }

  const codec = codecActive(state, avail);
  const codecExpand = codec && swapCodecEncode(g);   // true: Asset Library references still have to be expanded (expandForCodec)
  return { graph: g, codecExpand, meta: {
    width: outW, height: outH, frames, steps, seed,
    codecOpsd: codec ? { lora: codecOf(state).lora, strength: codecOf(state).strength } : null,
    hires: hires ? { startW: width, startH: height, scale: hires.scale } : null,
    // What actually ran, for the clip's sidecar: `steps` above is already the effective
    // count, and these two complete the picture a turbo run needs to be comparable.
    samplerUsed,
    turboUsed: turboMode,
    turboFile:
      turboMode === "larryvrh" ? (turboLoraForMode(state) || null)
      : turboMode === "lightx2v" ? (state.slaTurboLora || null)
      : turboMode === "pdd" ? (pddFileForMode(state) || null)
      : turboMode === "anyflow2" ? (anyflowFileForMode(state) || null)
      : null,
    pddNfe: turboMode === "pdd" ? String(state.pddNfe ?? "8") : null,
    // null when the pipeline didn't run it; the save path re-probes the output only when
    // upscaleUsed is set (deblur alone never changes the size).
    deblur: deblurUsed,
    upscale: upscaleUsed,
    videoNode: N.save, lastFrameNode: N.saveLF,
    rawVideoNode: saveRawToo ? N.saveRaw : null,
  } };
}

export const NODE_IDS = N;

// ── LTX 2.5 Upscale mode ─────────────────────────────────────────────────────
// A standalone 2x latent-upscale + light refine pass over a finished/uploaded clip.
// Nothing about an H3 render is involved — its own model set (Settings → LTX 2.5 Upscale),
// its own euler_ancestral / BasicScheduler(steps 3, denoise 0.15) refine, its own LTX
// video+audio VAEs. The source video is read with VHS_LoadVideo (audio passes straight
// through), its first frame anchors LTXVImgToVideoInplace so colour/identity don't drift.
// Built from the verified MiniMaxH3-LTX-2-5-Upscale.json (dead nodes dropped).
const L = {
  load: "LX:load", unet: "LX:unet", clip: "LX:clip", vaeV: "LX:vae_v", vaeA: "LX:vae_a",
  lora: (i) => `LX:lora${i}`,
  upmodel: "LX:up_model", ckAttn: "LX:ck_attn", sol: "LX:sol", preview: "LX:preview",
  txtPos: "LX:txt_pos", txtNeg: "LX:txt_neg", cond: "LX:cond", freePos: "LX:free_pos",
  freeNeg: "LX:free_neg", guider: "LX:guider", enc: "LX:vae_encode", upsamp: "LX:upsampler",
  firstF: "LX:first_frame", i2v: "LX:i2v_inplace", audEnc: "LX:aud_encode", concat: "LX:concat",
  noise: "LX:noise", sampSel: "LX:sampler_sel", sched: "LX:scheduler", sampler: "LX:sampler",
  sep: "LX:separate", decV: "LX:decode_v", decA: "LX:decode_a", deblur: "LX:deblur",
  upApply: "LX:up_apply", upLoad: "LX:up_load", rtx: "LX:rtx", rtxCrop: "LX:rtx_crop",
  video: "LX:video", save: "LX:save",
};

/**
 * @param state  UI snapshot
 * @param avail  node availability map
 * @param opts   { nodeId, sourceFile, fps }  sourceFile = filename in ComfyUI's input/
 *               { into: { g, images, audio }, fps } instead adds the refine to an existing graph
 *               (Postprocess → C. Upscale) and returns { images, audio } rather than saving.
 */
export function buildLtxUpscaleGraph(state, avail, opts = {}) {
  const { nodeId, sourceFile, fps = FPS, window = null, saveSuffix = "", anchorImage = null, into = null } = opts;
  // window = { skip, cap } — one segment of the source when the clip is split for VRAM.
  if (!sourceFile && !into) throw new Error("LTX Upscale: pick a source clip (gallery or upload).");
  const need = { ltxUnet: "LTX unet", ltxLatentUpscaler: "latent upscaler", ltxClip: "text encoder",
                 ltxVaeVideo: "video VAE", ltxVaeAudio: "audio VAE" };
  const missing = Object.keys(need).filter(k => !state[k] || state[k] === "none").map(k => need[k]);
  if (missing.length) throw new Error(`LTX Upscale: set these in ⚙ Settings → LTX 2.5 Upscale — ${missing.join(", ")}`);

  const g = into ? into.g : {};
  const folder = (state.saveSubfolder || SUBFOLDER).replace(/\\/g, "/");
  const stem = state.filenamePrefix || "MMH3";
  const isGguf = (s) => String(s || "").toLowerCase().endsWith(".gguf");

  // ── source ─────────────────────────────────────────────────────────────────
  if (!into) g[L.load] = { class_type: "VHS_LoadVideo", inputs: {
    video: sourceFile, force_rate: 0, custom_width: 0, custom_height: 0,
    frame_load_cap: window ? Math.max(1, window.cap | 0) : 0,
    skip_first_frames: window ? Math.max(0, window.skip | 0) : 0,
    select_every_nth: 1, format: "AnimateDiff",
  }};
  // IMAGE = [L.load, 0], frame_count = [L.load, 1], audio = [L.load, 2]
  const srcImages = into ? into.images : [L.load, 0];
  const srcAudio = into ? into.audio : [L.load, 2];

  // ── loaders ────────────────────────────────────────────────────────────────
  g[L.unet] = isGguf(state.ltxUnet)
    ? { class_type: "UnetLoaderGGUF", inputs: { unet_name: state.ltxUnet } }
    : { class_type: "UNETLoader", inputs: { unet_name: state.ltxUnet, weight_dtype: "default" } };
  let model = [L.unet, 0];

  g[L.clip] = isGguf(state.ltxClip)
    ? { class_type: "TJ_LTX25ClipLoaderGGUF", inputs: { clip_name: state.ltxClip } }
    : { class_type: "CLIPLoader", inputs: { clip_name: state.ltxClip, type: "ltxv", device: "default" } };
  const clip = [L.clip, 0];

  g[L.vaeV] = { class_type: "VAELoader", inputs: { vae_name: state.ltxVaeVideo } };
  g[L.vaeA] = { class_type: "VAELoader", inputs: { vae_name: state.ltxVaeAudio } };
  const vaeV = [L.vaeV, 0], vaeA = [L.vaeA, 0];

  g[L.upmodel] = { class_type: "LatentUpscaleModelLoader", inputs: { model_name: state.ltxLatentUpscaler } };

  // ── LTX LoRA chain (own list — a different model from H3, so never state.loras) ──
  (state.ltxLoras || []).forEach((lora, i) => {
    if (!lora?.name || lora.name === "none" || lora.enabled === false) return;
    const s = parseFloat(lora.strength ?? 1.0);
    if (!(s > 0)) return;
    g[L.lora(i)] = { class_type: "LoraLoaderModelOnly", inputs: { model, lora_name: lora.name, strength_model: s } };
    model = [L.lora(i), 0];
  });

  // ── model patches (verified combo: comfy-kitchen attention → Sol-Attn → preview) ──
  if (has(avail, "ModelAttentionBackend")) {
    g[L.ckAttn] = { class_type: "ModelAttentionBackend", inputs: { model, attention: "comfy kitchen attention" } };
    model = [L.ckAttn, 0];
  }
  if (has(avail, "SolAttnPatch")) {
    g[L.sol] = { class_type: "SolAttnPatch", inputs: {
      model, tau: 1.3, start_percent: 0.2, end_percent: 0.9, min_tokens: 4096,
      int8_qk: true, sink_conditioning: "exact_kv_and_rows", morton: false, morton_curve: "2d_frame",
      int8_pv: true, verbose: false, use_tma: false, dense_blocks: "",
    }};
    model = [L.sol, 0];
  }
  if ((state.ltxPreviewEnabled ?? true) && has(avail, "ModelPreviewOverrideKJ") && nodeId != null) {
    // Same key the JS live-preview listener matches on (previewNodeKey) — the inline
    // "LX:preview" id used here before had a colon, which ComfyUI truncates in
    // hidden.unique_id for dynamic-expansion paths, so the frames never reached the UI.
    const key = previewNodeKey(nodeId);
    const pin = {
      model, max_resolution: state.ltxPreviewMaxRes ?? 512, jpeg_quality: state.ltxPreviewQuality ?? 85,
      suppress_default_preview: true, preview_frames: Math.max(1, state.ltxPreviewFrames ?? 8),
      preview_fps: state.ltxPreviewFps ?? fps,
    };
    const tv = state.ltxTinyVae;
    if (tv && tv !== "none") pin.tiny_vae = tv;
    g[key] = { class_type: "ModelPreviewOverrideKJ", inputs: pin, _meta: { title: `MMH3 LTX preview #${nodeId}` } };
    model = [key, 0];
  }

  // ── conditioning ───────────────────────────────────────────────────────────
  g[L.txtPos] = { class_type: "CLIPTextEncode", inputs: { text: String(state.ltxPrompt || ""), clip } };
  g[L.txtNeg] = { class_type: "CLIPTextEncode", inputs: {
    text: String(state.ltxNegPrompt || "bad anatomy, inconsistent look, low resolution,"), clip,
  }};
  g[L.cond] = { class_type: "LTXVConditioning", inputs: {
    frame_rate: fps, positive: [L.txtPos, 0], negative: [L.txtNeg, 0],
  }};
  let condPos = [L.cond, 0], condNeg = [L.cond, 1];
  if (has(avail, "TJ_FreeTextEncoderVRAM")) {
    g[L.freePos] = { class_type: "TJ_FreeTextEncoderVRAM", inputs: { clip, trigger: [L.cond, 0] } };
    g[L.freeNeg] = { class_type: "TJ_FreeTextEncoderVRAM", inputs: { clip, trigger: [L.cond, 1] } };
    condPos = [L.freePos, 0]; condNeg = [L.freeNeg, 0];
  }
  g[L.guider] = { class_type: "LTXVDualCFGGuider", inputs: {
    video_cfg: 1, audio_cfg: 1, model, positive: condPos, negative: condNeg,
  }};

  // ── latent: encode → 2x latent upscale → first-frame anchor → concat with audio ──
  g[L.enc] = { class_type: "VAEEncode", inputs: { pixels: srcImages, vae: vaeV } };
  g[L.upsamp] = { class_type: "LTXVLatentUpsampler", inputs: {
    samples: [L.enc, 0], upscale_model: [L.upmodel, 0], vae: vaeV,
  }};
  // Anchors this segment's img2video conditioning. Segment 1 (no anchorImage) uses its own
  // window's own frame 0 — the clip's true first frame. Every later segment must instead
  // anchor on the PREVIOUS segment's own (already-upscaled) LAST frame, not this window's
  // frame 0 pulled from the un-upscaled original - otherwise each segment quietly
  // re-anchors to the original source and the concatenated result can show a visible seam
  // at every segment boundary (reported: "지금은 원본에서 이미지를 추출해서 넣고 있음").
  if (anchorImage) {
    g[L.firstF] = { class_type: "LoadImage", inputs: { image: anchorImage } };
  } else {
    g[L.firstF] = { class_type: "ImageFromBatch", inputs: { image: srcImages, batch_index: 0, length: 1 } };
  }
  g[L.i2v] = { class_type: "LTXVImgToVideoInplace", inputs: {
    strength: 1, bypass: false, vae: vaeV, image: [L.firstF, 0], latent: [L.upsamp, 0],
  }};
  g[L.audEnc] = { class_type: "LTXVAudioVAEEncode", inputs: { audio: srcAudio, audio_vae: vaeA } };
  g[L.concat] = { class_type: "LTXVConcatAVLatent", inputs: {
    video_latent: [L.i2v, 0], audio_latent: [L.audEnc, 0],
  }};

  // ── refine sample ──────────────────────────────────────────────────────────
  // Seed comes from the node's fixed bottom Seed / Mode row (state.seed), not a mode-local
  // field — one seed control for every mode.
  const seed = state.seedMode === "randomize" ? (Math.floor(Math.random() * 1e15)) : (state.seed ?? 0);
  g[L.noise] = { class_type: "RandomNoise", inputs: { noise_seed: seed } };
  g[L.sampSel] = { class_type: "KSamplerSelect", inputs: { sampler_name: state.ltxSampler || "euler_ancestral" } };
  g[L.sched] = { class_type: "BasicScheduler", inputs: {
    model, scheduler: state.ltxScheduler || "simple",
    steps: Math.max(1, Math.round(state.ltxSteps ?? 4)), denoise: state.ltxDenoise ?? 0.15,
  }};
  g[L.sampler] = { class_type: "SamplerCustomAdvanced", inputs: {
    noise: [L.noise, 0], guider: [L.guider, 0], sampler: [L.sampSel, 0],
    sigmas: [L.sched, 0], latent_image: [L.concat, 0],
  }};

  // ── decode ─────────────────────────────────────────────────────────────────
  g[L.sep] = { class_type: "LTXVSeparateAVLatent", inputs: { av_latent: [L.sampler, 0] } };
  g[L.decV] = { class_type: "VAEDecodeTiled", inputs: {
    tile_size: 512, overlap: 64, temporal_size: 4096, temporal_overlap: 32,
    samples: [L.sep, 0], vae: vaeV,
  }};
  g[L.decA] = { class_type: "LTXVAudioVAEDecode", inputs: { samples: [L.sep, 1], audio_vae: vaeA } };
  let images = [L.decV, 0];
  if (into) return { images, audio: [L.decA, 0] };

  // ── optional RTX finisher (reuses the H3 node's deblur / RTX VSR settings) ──
  let deblurUsed = null, upscaleUsed = null;
  if (state.deblurStrength && state.deblurStrength !== "none" && has(avail, "TJ_RTXDeblur")) {
    g[L.deblur] = { class_type: "TJ_RTXDeblur", inputs: { images, strength: state.deblurStrength } };
    images = [L.deblur, 0]; deblurUsed = state.deblurStrength;
  }
  const up = state.upscaleMode || "none";
  if (up === "model" && state.upscaleModel && state.upscaleModel !== "none") {
    g[L.upLoad] = { class_type: "UpscaleModelLoader", inputs: { model_name: state.upscaleModel } };
    g[L.upApply] = { class_type: "ImageUpscaleWithModel", inputs: { upscale_model: [L.upLoad, 0], image: images } };
    images = [L.upApply, 0]; upscaleUsed = { method: "model", model: state.upscaleModel };
  } else if (up === "rtx" && has(avail, "RTXVideoSuperResolution")) {
    // Standalone RTX pass, not chained through LTX's own scale — sized off the original
    // source clip's own resolution (state.ltxSourceMeta), same as everywhere else RTX runs.
    const sm = state.ltxSourceMeta || {};
    const r = buildRtxNode(g, { crop: L.rtxCrop, rtx: L.rtx }, images, state, sm.w || 1280, sm.h || 720);
    images = r.images; upscaleUsed = r.upscaleUsed;
  }

  // ── output ─────────────────────────────────────────────────────────────────
  saveVideoNode(g, { video: L.video, save: L.save }, images, [L.decA, 0], fps,
    `${folder}/${stem}_LTXUP${saveSuffix}`, avail);

  const usedLoras = (state.ltxLoras || []).filter(l => l?.name && l.name !== "none" && l.enabled !== false)
    .map(l => ({ name: l.name, strength: l.strength ?? 1.0 }));
  return { graph: g, meta: {
    ltxUpscale: true, steps: Math.max(1, Math.round(state.ltxSteps ?? 4)),
    denoise: state.ltxDenoise ?? 0.15, sampler: state.ltxSampler || "euler_ancestral",
    scheduler: state.ltxScheduler || "simple", seed, source: sourceFile, fps,
    loras: usedLoras, deblur: deblurUsed, upscale: upscaleUsed,
    videoNode: L.save, lastFrameNode: null,
  } };
}

// ── H3 Face Refine ────────────────────────────────────────────────────────────
// Post-process pass over a finished/uploaded H3 clip: tracks a small/distant face per
// frame, crops it to fill a canvas, re-renders it through H3 as real img2img (via
// ComfyUI-H3-FaceRefine's H3InjectVideoLatent — H3's own nodes have no img2img path),
// then puts it back with ComfyUI-H3-FaceRefine-Plus (stitch → flow lock → tone match). See
// SPEC_MINIMAX_H3_FACE_REFINE.md. Reuses H3's OWN unet/clip/vae (buildModelChain /
// buildConditioning, same code path as Reference mode) — NOT a separate model set like
// LTX Upscale. Our own TJ_H3_AudioLock stands in for the pack's own
// MiniMaxH3NativeAudioLock (spec §4/§9-2: H3PerFrameDenoise doesn't depend on that node's
// side effects, only on the noise_mask shape ours already produces).
const FR = {
  load:    "FR:load",
  select:  "FR:select",      // H3FaceSelect — Manual Select only
  track:   "FR:track",
  inject:  "FR:inject",
  denoise: "FR:denoise",
  stitch:  "FR:stitch",
  flow:    "FR:flow",
  toneSrc: "FR:toneSrc",
  tone:    "FR:tone",
  video:   "FR:video",
  save:    "FR:save",
  lora:    (i) => `FR:lora${i}`,   // Face Refine's own LoRA chain — see §17, never state.loras
};

export function buildFaceRefineGraph(state, avail, opts = {}) {
  const { nodeId, sourceFile, promptText, seed, refImages, confirmedPickOverride } = opts;
  if (!sourceFile) throw new Error("Face Refine: pick a source clip (gallery or upload).");
  if (!state.faceDetector || state.faceDetector === "none")
    throw new Error("Face Refine: set a face detector in ⚙ Settings → Models — Face Refine.");
  for (const n of ["H3FaceStitchPlus", "H3FaceFlowLock", "H3FaceToneMatch"])
    if (avail?.[n] === false) throw new Error("Face Refine needs ComfyUI-H3-FaceRefine-Plus. Run install_requirements, then restart ComfyUI.");
  const isManual = state.frSelect === "manual";
  // Chain runs (multi-person, §12) pass a per-step pick here instead of reading the
  // single frConfirmedPick — each step is its own single-subject H3FaceSelect run over
  // whatever the previous step produced.
  const confirmedPick = confirmedPickOverride ?? state.frConfirmedPick;
  if (isManual && !String(confirmedPick || "").trim())
    throw new Error("Face Refine: pick a face for every shot first (Pick Faces button) — select is set to Manual.");

  const g = {};
  const folder = (state.saveSubfolder || SUBFOLDER).replace(/\\/g, "/");
  const stem = state.filenamePrefix || "MMH3";
  const cutMode = state.frCutDetection ? "auto (pyscenedetect)" : "none";

  // ── source + (optional) manual face pick ────────────────────────────────────
  // H3FaceSelect replaces the plain video loader when Manual Select is on: it detects
  // once, up front, and hands its boxes to the tracker via face_pick so the tracker does
  // not repeat the detection pass. Ranking-rule modes (largest_face etc.) skip this node
  // entirely — the tracker does its own detection using `select` directly.
  let imagesLink, audioLink, facePickLink = null;
  // range to refine (both loaders trim the audio with it); the result is that range only
  const skip = Math.max(0, Math.round((state.frStart || 0) * FPS));
  const cap = Math.max(0, Math.round((state.frLength || 0) * FPS));
  if (isManual && has(avail, "H3FaceSelect")) {
    g[FR.select] = { class_type: "H3FaceSelect", inputs: {
      video: sourceFile, detector: state.faceDetector, confidence: state.frConfidence ?? 0.35,
      select: "manual", select_index: 0, confirmed_pick: confirmedPick || "",
      cut_detection: cutMode, cut_threshold: state.frCutThreshold ?? 3.0,
      skip_first_frames: skip, frame_load_cap: cap, select_every_nth: 1,
    }};
    imagesLink = [FR.select, 0]; audioLink = [FR.select, 1]; facePickLink = [FR.select, 2];
  } else {
    g[FR.load] = { class_type: "VHS_LoadVideo", inputs: {
      video: sourceFile, force_rate: skip || cap ? FPS : 0, custom_width: 0, custom_height: 0,
      frame_load_cap: cap, skip_first_frames: skip, select_every_nth: 1, format: "AnimateDiff",
    }};
    imagesLink = [FR.load, 0]; audioLink = [FR.load, 2];
  }

  // ── track + crop ─────────────────────────────────────────────────────────────
  const trackInputs = {
    images: imagesLink, detector: state.faceDetector, confidence: state.frConfidence ?? 0.35,
    crop_factor: state.frCropFactor ?? 2.5,
    canvas_width: state.frCanvasWidth ?? 768, canvas_height: state.frCanvasHeight ?? 768,
    canvas_mode: state.frCanvasMode || "auto_capped_768",
    smooth_window: state.frSmoothWindow ?? 21, size_smooth_window: 51,
    smooth_method: "gaussian", size_mode: "per_frame",
    identity_track: state.frIdentityTrack !== false,
    // 0.45 (not the pack's own stock 0.28) - see core_minimax.js's frIdentityThreshold
    // default and SPEC_MINIMAX_H3_FACE_REFINE.md sec 19/20 for why 0.28 let continuity
    // tracking drift onto the wrong person uncorrected.
    identity_threshold: state.frIdentityThreshold ?? 0.45,
    fallback_detector: state.faceFallbackDetector || "none",
  };
  if (facePickLink) {
    trackInputs.face_pick = facePickLink;   // detection already done by H3FaceSelect
  } else {
    trackInputs.select = state.frSelect || "largest_face";
    trackInputs.cut_detection = cutMode;
    trackInputs.cut_threshold = state.frCutThreshold ?? 3.0;
  }
  if (state.frIdentityModel) trackInputs.identity_model = state.frIdentityModel;
  g[FR.track] = { class_type: "H3FaceTrackCrop", inputs: trackInputs };
  // RETURN_NAMES = (crops, transform, preview, report, canvas_w, canvas_h, frame_count)
  const canvasW = [FR.track, 4], canvasH = [FR.track, 5], frameCount = [FR.track, 6];
  const cropsLink = [FR.track, 0], transformLink = [FR.track, 1];

  // ── loaders + model chain ─────────────────────────────────────────────────────
  // Face Refine always conditions like Reference mode (refs + prompt, no first/last
  // keyframes), so buildModelChain/buildConditioning are called with generationMode
  // coerced to "reference" for this call only — requireModels() picks unetReference.
  // frUseCustomModel (§15) swaps in Face Refine's OWN unet/clip file (GGUF-aware) instead
  // of reusing H3's Reference model — same turbo/attention/cache pipeline either way,
  // only the loaded file changes.
  const useCustomModel = !!state.frUseCustomModel;
  const unetFile = useCustomModel ? state.frUnet : state.unetReference;
  const clipFile = useCustomModel ? state.frClip : state.clipName;
  if (useCustomModel && (!unetFile || unetFile === "none"))
    throw new Error("Face Refine: set its own UNET in ⚙ Settings → FaceRefine Model (or turn off 'use a separate model').");
  if (useCustomModel && (!clipFile || clipFile === "none"))
    throw new Error("Face Refine: set its own text encoder in ⚙ Settings → FaceRefine Model (or turn off 'use a separate model').");
  // CodecOPSD belongs to Reference video only: its LoRA must not come along with the borrowed mode
  const refState = { ...state, generationMode: "reference", unetReference: unetFile, codecOpsd: { ...state.codecOpsd, on: false } };
  // Face Refine's OWN turbo settings — the same choices as the main Turbo section (None / Turbo LoRA
  // (Basic) / larryvrh / SLA), independent of the main render's. refState is a shallow copy, so the
  // real `state` is untouched; Face Refine always runs Reference-style, hence the Reference LoRA slots.
  refState.turboMode = state.frTurboMode || "none";
  refState.pddFileReference = state.frPddFile;
  refState.pddNfe = state.frPddNfe;
  refState.pddLoraStrength = state.frPddLoraStrength;
  refState.turboLoraReference = state.frTurboLora;
  refState.turboLoraStrength = state.frTurboLoraStrength;
  refState.turboSteps = state.frTurboSteps;
  refState.turboLoraLowVram = state.frTurboLoraLowVram;
  refState.slaTurboLora = state.frSlaTurboLora;
  refState.slaTurboStrength = state.frSlaTurboStrength;
  refState.slaTurboSteps = state.frSlaTurboSteps;
  refState.hiresFinish = false;   // 7+1 is a clip-render mode
  const modelLink0 = buildModelChain(g, refState, avail);
  g[N.clip] = String(clipFile || "").toLowerCase().endsWith(".gguf")
    ? { class_type: "CLIPLoaderGGUF", inputs: { clip_name: clipFile, type: "minimax" } }
    : { class_type: "CLIPLoader", inputs: { clip_name: clipFile, type: "minimax", device: "default" } };
  g[N.vaeV] = { class_type: "VAELoader", inputs: { vae_name: state.vaeVideo } };
  g[N.vaeA] = { class_type: "VAELoader", inputs: { vae_name: state.vaeAudio } };

  // ── Face Refine's OWN LoRA chain (e.g. a face-detail LoRA) — never state.loras, which
  // buildModelChain already applied above for the main render's own LoRA list. Same
  // pattern as LTX Upscale's ltxLoras: its own list, applied after the shared chain so it
  // sits closest to the sampler. ──
  let modelLoraLink = modelLink0;
  (state.frLoras || []).forEach((lora, i) => {
    if (!lora?.name || lora.name === "none" || lora.enabled === false) return;
    const s = parseFloat(lora.strength ?? 1.0);
    if (!(s > 0)) return;
    g[FR.lora(i)] = { class_type: "LoraLoaderModelOnly", inputs: { model: modelLoraLink, lora_name: lora.name, strength_model: s } };
    modelLoraLink = [FR.lora(i), 0];
  });

  const modelLink1 = applyFusedModulation(g, refState, avail, modelLoraLink);
  // Live sampling preview — same ModelPreviewOverrideKJ + previewNodeKey(nodeId) wiring
  // buildClipGraph uses, so Face Refine streams into the same preview box every other
  // mode already shows.
  const modelLink2 = applyPreview(g, refState, avail, modelLink1, nodeId);
  const modelLink = applySla(g, refState, avail, modelLink2);

  // ── conditioning — width/height/length come from the TRACKER's outputs (links, not
  // literals): canvas_mode "auto_*" only knows the real size once the crop is built, so
  // guessing a JS number here would disagree with what the sampler actually gets. ──
  buildConditioning(g, refState, String(promptText || "").trim(), canvasW, canvasH, frameCount,
    { refImages: refImages ?? state.refImages }, avail);

  // ── img2img: encode the tracked crops into the video stream (H3 has no stock path) ──
  // H3 renders 17k+5 frames. A clip off that grid was filled up with reference content, which bled into its last frames:
  // repeat the last crop instead (16 = the most that can be missing; the inject node cuts off what is too much).
  g["FR:tail_frame"] = { class_type: "ImageFromBatch", inputs: { image: cropsLink, batch_index: -1, length: 1 } };
  g["FR:tail"] = { class_type: "RepeatImageBatch", inputs: { image: ["FR:tail_frame", 0], amount: 16 } };
  g["FR:padded"] = { class_type: "ImageBatch", inputs: { image1: cropsLink, image2: ["FR:tail", 0] } };
  g[FR.inject] = { class_type: "H3InjectVideoLatent", inputs: {
    av_latent: [N.cond, 1], images: ["FR:padded", 0], vae: [N.vaeV, 0],
  }};

  // ── audio lock — our own node, see the module doc-comment above for why ──────
  g[N.audioLock] = { class_type: "TJ_H3_AudioLock", inputs: {
    av_latent: [FR.inject, 0], audio: audioLink, audio_vae: [N.vaeA, 0],
    mode: "lock", strength: 0.5, fit: "pad_silence",
    get_name_av_latent: "(none)", get_name_audio: "(none)", get_name_audio_vae: "(none)",
    auto_set: false,
  }};

  // ── per-frame denoise: the same strength for every face size (1.0 / 1.0). The base pack's own gentler
  // large-face default (0.35) left half-denoised streaks on the face in our tests. ──
  g[FR.denoise] = { class_type: "H3PerFrameDenoise", inputs: {
    model: modelLink, av_latent: [N.audioLock, 0], transform: transformLink,
    denoise_multiplier_small_face: 1.0, denoise_multiplier_large_face: 1.0,
    scale_mode: "absolute_px", face_px_small: 30.0, face_px_large: 120.0,
    gamma: 1.0, smooth_frames: 9,
  }};
  // RETURN_NAMES = (av_latent, report, model) — this model MUST reach the sampler, not
  // modelLink: the two changes it makes are to the MODEL, not the latent (spec §4/§3).
  const denoisedModel = [FR.denoise, 2];

  // ── sample ─────────────────────────────────────────────────────────────────
  // buildModelChain already patched the turbo LoRA into modelLink0 (if one's active in
  // Settings) — but a turbo accelerator needs its OWN step count / sampler to mean
  // anything (PDD's head bank is trained for its exact NFE grid, larryvrh needs its
  // dedicated sampler node), so those have to follow it here too, exactly like
  // buildClipGraph does. frSteps/frSampler only apply when no turbo is active — with one
  // on, effectiveSteps() overrides them (frDenoise still trims the resulting schedule).
  const turboMode = effectiveTurbo(refState, avail).mode;
  const useTurboSampler = turboMode === "larryvrh" && has(avail, "MiniMaxH3TurboSampler");
  const steps = turboMode === "none" ? Math.max(1, Math.round(state.frSteps ?? 8)) : effectiveSteps(refState, avail);

  const useSeed = state.seedMode === "randomize"
    ? Math.floor(Math.random() * 1e15) : (seed ?? state.seed ?? 0);
  g[N.noise] = { class_type: "RandomNoise", inputs: { noise_seed: useSeed } };
  if (useTurboSampler) {
    g[N.sampSel] = { class_type: "MiniMaxH3TurboSampler", inputs: {} };
  } else if (turboMode === "pdd") {
    g[N.sampSel] = { class_type: "KSamplerSelect", inputs: { sampler_name: "euler" } };
  } else {
    g[N.sampSel] = { class_type: "KSamplerSelect", inputs: { sampler_name: state.frSampler || "euler" } };
  }
  g[N.sched] = { class_type: "BasicScheduler", inputs: {
    model: denoisedModel, scheduler: state.frScheduler || "simple",
    steps, denoise: state.frDenoise ?? 0.30,
  }};
  let condLink = [N.cond, 0];
  if (has(avail, "TJ_FreeTextEncoderVRAM")) {
    g[N.freeClipVram] = { class_type: "TJ_FreeTextEncoderVRAM", inputs: { clip: [N.clip, 0], trigger: condLink } };
    condLink = [N.freeClipVram, 0];
  }
  g[N.guider] = { class_type: "BasicGuider", inputs: { model: denoisedModel, conditioning: condLink } };
  g[N.sampler] = { class_type: "SamplerCustomAdvanced", inputs: {
    noise: [N.noise, 0], guider: [N.guider, 0], sampler: [N.sampSel, 0], sigmas: [N.sched, 0],
    latent_image: [FR.denoise, 0],
  }};
  g[N.decode] = decodeVideo([N.sampler, 0], [N.vaeV, 0], state.videoDecoder, avail);

  // ── put the refined crop back (ComfyUI-H3-FaceRefine-Plus), then save ────────
  // StitchPlus keeps the shot's own colour and light, FlowLock removes the wobble the pass adds, ToneMatch evens out
  // the rest. detail_gain 1.4 makes up for the softening of the paste (1.0 lost about half the sharpness). Tested values; there is nothing to set in the panel.
  g[FR.stitch] = { class_type: "H3FaceStitchPlus", inputs: {
    base_images: imagesLink, refined_crops: [N.decode, 0], transform: transformLink,
    paste_region: state.frPasteRegion || "face_only", mask_dilation: 24, feather: 24,
    tone_mode: "freq_sep", lowpass_face_frac: 0.15, detail_gain: 1.4, blend: state.frBlend ?? 1.0,
    undetected_frames: state.frUndetected || "fade_out",
  }};
  g[FR.flow] = { class_type: "H3FaceFlowLock", inputs: {
    refined_images: [FR.stitch, 0], base_images: imagesLink,
    sigma_frac: 1 / 150, threshold: 4, base_offset: 0,
  }};
  // ToneMatch compares with the source read as BT.709, which only the ffmpeg loader does (same range as above)
  g[FR.toneSrc] = { class_type: "VHS_LoadVideoFFmpeg", inputs: {
    video: sourceFile, force_rate: skip || cap ? FPS : 0, custom_width: 0, custom_height: 0,
    frame_load_cap: cap, start_time: skip / FPS, format: "AnimateDiff",
  }};
  g[FR.tone] = { class_type: "H3FaceToneMatch", inputs: {
    processed_images: [FR.flow, 0], source_images: [FR.toneSrc, 0],
    sigma_luma_frac: 0.01, sigma_chroma_frac: 1 / 300, source_offset: 0, lip_fix: true, face_detector: String(state.faceDetector).split(/[\\/]/).pop(),
  }};

  saveVideoNode(g, { video: FR.video, save: FR.save }, [FR.tone, 0], [N.audioLock, 1], FPS,
    `${folder}/${stem}_FACEREFINE`, avail);

  const usedLoras = (state.frLoras || []).filter(l => l?.name && l.name !== "none" && l.enabled !== false)
    .map(l => ({ name: l.name, strength: l.strength ?? 1.0 }));
  return { graph: g, meta: {
    faceRefine: true, source: sourceFile, select: state.frSelect,
    denoise: state.frDenoise ?? 0.30, steps, turboMode, loras: usedLoras,
    seed: useSeed, videoNode: FR.save, lastFrameNode: null,
  } };
}

// ── post-processing an already-rendered clip ─────────────────────────────────
// Upscaling and frame interpolation both follow the same shape: read the finished mp4
// back in, run the frames through one node, and write a new mp4 beside it. They are
// separate from buildClipGraph because nothing about the original run is involved — no
// UNET, no sampler, no conditioning — so building them here keeps that graph from
// growing branches it would have to skip on every normal render.
//
// The source has to be copied into ComfyUI's input folder first (VHS_LoadVideo only
// lists input/), which the caller does with copyOutputToInput before calling this.
const P = {
  load:  "PP:load",
  model: "PP:upscale_model",
  apply: "PP:upscale",
  rtx:   "PP:rtx",
  rtxCrop: "PP:rtx_crop",
  fvsrPipe: "PP:flashvsr_pipe",
  fvsr:     "PP:flashvsr",
  rife:  "PP:rife",
  deblur:"PP:deblur",
  resize:"PP:resize",
  video: "PP:video",
  save:  "PP:save",
};

/**
 * Upscale every frame of a finished clip and re-encode it, audio intact.
 *
 * @param opts.inputFile   filename already in ComfyUI's input folder
 * @param opts.method      "model" | "rtx" | "flashvsr"
 * @param opts.modelName   upscale model file, for method "model"
 * @param opts.rtxScale    multiplier, for method "rtx"
 * @param opts.rtxQuality  LOW | MEDIUM | HIGH | ULTRA
 * @param opts.flashvsr    { model, mode, scale, colorFix, tileSize, tileOverlap, seed }, for method "flashvsr"
 * @param opts.folder      output subfolder
 * @param opts.stem        filename prefix
 */
export function buildUpscaleGraph(opts, avail) {
  const {
    inputFile, method, modelName, rtxScale, rtxQuality,
    // Same size-mode fields as the main/LTX Upscale RTX panels (see computeRtxTarget) —
    // srcW/srcH is this file's own probed resolution, from the gallery's metadata.
    rtxSizeMode, rtxShort, rtxLong, rtxW, rtxH, rtxCropAnchor, srcW, srcH,
    flashvsr, folder, stem,
    // Chunking: VHS_LoadVideo materializes every requested frame as a float32 array up
    // front, so a full stitched video (thousands of frames) loaded whole can exceed
    // available RAM. skipFirstFrames/frameLoadCap let the caller ask for one bounded
    // slice at a time; 0/0 (the defaults) keeps the old whole-file behaviour.
    skipFirstFrames = 0, frameLoadCap = 0,
    // Lets a chunked caller name each piece distinctly instead of always "_upscaled".
    saveSuffix = "_upscaled",
    deblur = "none",
  } = opts;
  const g = {};

  // force_rate 0 keeps the file's own timing; the frame count and audio come back
  // alongside the images so the re-encode can stay in sync with the original.
  g[P.load] = { class_type: "VHS_LoadVideo", inputs: {
    video: inputFile, force_rate: 0,
    custom_width: 0, custom_height: 0,
    frame_load_cap: frameLoadCap, skip_first_frames: skipFirstFrames, select_every_nth: 1,
  }};
  let images = [P.load, 0];

  // Deblur is a pre-pass, not part of upscaling: it sharpens at the input's own
  // resolution and runs whether or not an upscale follows. Keeping it as its own `if`
  // rather than nesting it inside the upscale branch is what lets the caller ask for
  // deblur alone — see method === "none" below.
  if (deblur && deblur !== "none") {
    if (!has(avail, "TJ_RTXDeblur"))
      throw new Error("TJ_RTXDeblur is not installed — restart ComfyUI after updating this pack.");
    g[P.deblur] = { class_type: "TJ_RTXDeblur", inputs: { images, strength: deblur } };
    images = [P.deblur, 0];
  }

  if (method === "none") {
    // deblur-only: nothing else touches the frames
    if (!g[P.deblur]) throw new Error("Nothing to do — pick deblur, an upscale, or both.");
  } else if (method === "rtx") {
    if (!has(avail, "RTXVideoSuperResolution"))
      throw new Error("RTXVideoSuperResolution is not installed.");
    const pseudoState = { rtxScale, rtxQuality, rtxSizeMode, rtxShort, rtxLong, rtxW, rtxH, rtxCropAnchor };
    const r = buildRtxNode(g, { crop: P.rtxCrop, rtx: P.rtx }, images, pseudoState, srcW || 1280, srcH || 720);
    images = r.images;
  } else if (method === "flashvsr") {
    if (!has(avail, "FlashVSRNodeAdv"))
      throw new Error("FlashVSRInitPipe/FlashVSRNodeAdv is not installed.");
    buildFlashVSR(g, P.fvsrPipe, P.fvsr, flashvsr || {}, images);
    images = [P.fvsr, 0];
  } else {
    if (!modelName || modelName === "none")
      throw new Error("No upscale model selected.");
    g[P.model] = { class_type: "UpscaleModelLoader", inputs: { model_name: modelName } };
    g[P.apply] = { class_type: "ImageUpscaleWithModel", inputs: {
      upscale_model: [P.model, 0], image: images,
    }};
    images = [P.apply, 0];
  }

  saveVideoNode(g, { video: P.video, save: P.save }, images, [P.load, 2], FPS,
    `${folder}/${stem}${saveSuffix}`, avail);
  return { graph: g, saveNode: P.save };
}

/**
 * Interpolate a finished clip to a higher frame rate with RIFE Frame Interpolation.
 *
 * This is `RIFEInterpolation` (image/animation), not ComfyUI-Frame-Interpolation's
 * `RIFE VFI` — they are different nodes with different interfaces, and this one is the
 * one the panel offers. It takes an explicit source/target fps pair rather than an
 * integer multiplier, so a 24 -> 60 conversion is expressible instead of being rounded
 * to the nearest whole multiple.
 *
 * The encode uses targetFps, so the clip keeps its original running time and simply
 * moves more smoothly. Encoding at the source rate instead would turn the extra frames
 * into slow motion — a real effect, but not what this is for, and the audio track would
 * no longer line up.
 */
export function buildInterpolateGraph(opts, avail) {
  const {
    inputFile, sourceFps, targetFps, scale, batchSize, useFp16, modelName, folder, stem,
    // Chunking — see buildUpscaleGraph's note; same bounded-slice mechanism.
    skipFirstFrames = 0, frameLoadCap = 0,
    saveSuffix = null,
  } = opts;
  if (!has(avail, "RIFEInterpolation")) throw new Error("RIFE Frame Interpolation is not installed.");
  const srcFps = Math.max(1, Number(sourceFps) || FPS);
  const dstFps = Math.max(srcFps, Number(targetFps) || srcFps * 2);
  const g = {};

  g[P.load] = { class_type: "VHS_LoadVideo", inputs: {
    video: inputFile, force_rate: 0,
    custom_width: 0, custom_height: 0,
    frame_load_cap: frameLoadCap, skip_first_frames: skipFirstFrames, select_every_nth: 1,
  }};

  g[P.rife] = { class_type: "RIFEInterpolation", inputs: {
    images: [P.load, 0],
    source_fps: srcFps,
    target_fps: dstFps,
    // Processing scale, not output scale — below 1.0 it estimates motion on a smaller
    // image, which is faster and lighter on VRAM at some cost in accuracy.
    scale: scale ?? 1.0,
    model_name: modelName || "flownet.pkl",
    batch_size: Math.max(1, Math.round(batchSize ?? 8)),
    use_fp16: useFp16 !== false,
  }};

  saveVideoNode(g, { video: P.video, save: P.save }, [P.rife, 0], [P.load, 2], dstFps,
    `${folder}/${stem}${saveSuffix ?? `_${Math.round(dstFps)}fps`}`, avail);
  return { graph: g, saveNode: P.save };
}

/**
 * Resize a finished clip with the node pack's own `TJ_VideoResize` ("Video Resize (TJ)") —
 * a single node covering all 5 sizing modes the left-panel RTX VSR controls don't (Ratio,
 * Mega Pixel, plain Long/Short side, or an exact Width x Height with crop/stretch), so this
 * is deliberately a separate tool from the Upscale bar's RTX/FlashVSR/model methods rather
 * than a 4th branch in buildUpscaleGraph.
 *
 * @param opts.mode "Long side" | "Short side" | "Ratio" | "Mega Pixel" | "Width x Height"
 * @param opts.upscaleMethod lanczos | bilinear | bicubic | area | nearest-exact
 * @param opts.targetPx      Long/Short side px, for those two modes
 * @param opts.ratioW/ratioH integers, for Ratio mode
 * @param opts.megapixels    float, for Mega Pixel mode
 * @param opts.targetWidth/targetHeight int, for Width x Height mode
 * @param opts.cropMode      "crop" | "stretch", for Width x Height mode
 */
export function buildResizeGraph(opts, avail) {
  const {
    inputFile, mode, upscaleMethod, targetPx, ratioW, ratioH, megapixels,
    targetWidth, targetHeight, cropMode, folder, stem,
    // Chunking — see buildUpscaleGraph's note; same bounded-slice mechanism.
    skipFirstFrames = 0, frameLoadCap = 0,
    saveSuffix = "_resized",
  } = opts;
  if (!has(avail, "TJ_VideoResize")) throw new Error("Video Resize (TJ) is not installed — restart ComfyUI after updating the TJ_NODE pack.");
  const g = {};

  g[P.load] = { class_type: "VHS_LoadVideo", inputs: {
    video: inputFile, force_rate: 0,
    custom_width: 0, custom_height: 0,
    frame_load_cap: frameLoadCap, skip_first_frames: skipFirstFrames, select_every_nth: 1,
  }};

  g[P.resize] = { class_type: "TJ_VideoResize", inputs: {
    images: [P.load, 0],
    mode: mode || "Long side",
    upscale_method: upscaleMethod || "lanczos",
    target_px: Math.max(8, Math.round(targetPx ?? 1920)),
    ratio_w: Math.max(1, Math.round(ratioW ?? 16)),
    ratio_h: Math.max(1, Math.round(ratioH ?? 9)),
    megapixels: Math.max(0.01, megapixels ?? 1.0),
    target_width: Math.max(8, Math.round(targetWidth ?? 1920)),
    target_height: Math.max(8, Math.round(targetHeight ?? 1080)),
    crop_mode: cropMode || "crop",
  }};

  saveVideoNode(g, { video: P.video, save: P.save }, [P.resize, 0], [P.load, 2], FPS,
    `${folder}/${stem}${saveSuffix}`, avail);
  return { graph: g, saveNode: P.save };
}

// ── Postprocess (chained) ───────────────────────────────────────────────────────────
//
// The Postprocess mode's own node-id map — separate from N/P above so a chain build never
// collides with the standalone single-effect graphs (buildUpscaleGraph etc. stay usable
// on their own from the gallery for a quick one-off pass).
const PPX = {
  load:   "PPX:load",
  deblur: "PPX:deblur",
  denoise:"PPX:denoise",
  rtxCrop:"PPX:rtx_crop",
  rtx:    "PPX:rtx",
  rtx2:   "PPX:rtx_pass2",
  fvsrPipe:"PPX:flashvsr_pipe",
  fvsr:    "PPX:flashvsr",
  upModel:"PPX:upscale_model",
  upApply:"PPX:upscale",
  skinRetouch: "PPX:skin_retouch",
  motion: "PPX:motion_smooth",
  grain:  "PPX:grain",
  grainDealpha: "PPX:grain_dealpha",
  rife:   "PPX:rife",
  resize: "PPX:resize",
  video:  "PPX:video",
  save:   "PPX:save",
};

// Film-grain fragment shader for GLSLShader (ComfyUI core) — verbatim from the reference
// "Flim Grain.json" export the user supplied: pcg-hash based grain, smooth or grainy noise
// mode, luminance-weighted (less grain in highlights), optional per-channel color grain.
const GRAIN_FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform sampler2D u_image0;
uniform vec2 u_resolution;
uniform float u_float0; // grain amount      [0.0 – 1.0]   typical: 0.2–0.8
uniform float u_float1; // grain size        [0.3 – 3.0]   lower = finer grain
uniform float u_float2; // color amount      [0.0 – 1.0]   0 = monochrome, 1 = RGB grain
uniform float u_float3; // luminance bias    [0.0 – 1.0]   0 = uniform, 1 = shadows only
uniform int   u_int0;   // noise mode        [0 or 1]      0 = smooth, 1 = grainy

in vec2 v_texCoord;
layout(location = 0) out vec4 fragColor0;

uint pcg(uint v) {
    uint state = v * 747796405u + 2891336453u;
    uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
    return (word >> 22u) ^ word;
}

uint hash2d(uvec2 p) {
    return pcg(p.x + pcg(p.y));
}

float hashf(uvec2 p) {
    return float(hash2d(p)) / float(0xffffffffu);
}

float hashf(uvec2 p, uint offset) {
    return float(pcg(hash2d(p) + offset)) / float(0xffffffffu);
}

float toGaussian(uvec2 p) {
    float sum = hashf(p, 0u) + hashf(p, 1u) + hashf(p, 2u) + hashf(p, 3u);
    return (sum - 2.0) * 0.7;
}

float toGaussian(uvec2 p, uint offset) {
    float sum = hashf(p, offset) + hashf(p, offset + 1u)
              + hashf(p, offset + 2u) + hashf(p, offset + 3u);
    return (sum - 2.0) * 0.7;
}

float smoothNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    uvec2 ui = uvec2(i);
    float a = toGaussian(ui);
    float b = toGaussian(ui + uvec2(1u, 0u));
    float c = toGaussian(ui + uvec2(0u, 1u));
    float d = toGaussian(ui + uvec2(1u, 1u));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float smoothNoise(vec2 p, uint offset) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    uvec2 ui = uvec2(i);
    float a = toGaussian(ui, offset);
    float b = toGaussian(ui + uvec2(1u, 0u), offset);
    float c = toGaussian(ui + uvec2(0u, 1u), offset);
    float d = toGaussian(ui + uvec2(1u, 1u), offset);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
    vec4 color = texture(u_image0, v_texCoord);
    float luma = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec2 grainUV = v_texCoord * u_resolution / max(u_float1, 0.01);
    uvec2 grainPixel = uvec2(grainUV);
    float g;
    vec3 grainRGB;
    if (u_int0 == 1) {
        g = toGaussian(grainPixel);
        grainRGB = vec3(
            toGaussian(grainPixel, 100u),
            toGaussian(grainPixel, 200u),
            toGaussian(grainPixel, 300u)
        );
    } else {
        g = smoothNoise(grainUV);
        grainRGB = vec3(
            smoothNoise(grainUV, 100u),
            smoothNoise(grainUV, 200u),
            smoothNoise(grainUV, 300u)
        );
    }
    float lumWeight = mix(1.0, 1.0 - luma, clamp(u_float3, 0.0, 1.0));
    float strength = u_float0 * 0.15;
    vec3 grainColor = mix(vec3(g), grainRGB, clamp(u_float2, 0.0, 1.0));
    color.rgb += grainColor * strength * lumWeight;
    fragColor0 = vec4(clamp(color.rgb, 0.0, 1.0), color.a);
}
`;

/**
 * Postprocess mode's chained pipeline — Deblur -> Denoise -> Upscale(FlashVSR/RTX VSR/
 * model) -> Skin Retouch -> Grain -> Interpolate -> Resize, in that fixed order (Skin
 * Retouch's spot right after Upscale is an explicit user call, not derived from the
 * original A-F spec). Every step is independently optional (`opts.<step>.enabled`); a
 * disabled step is simply skipped, so any subset can chain. Each step reassigns
 * `images`/`fps` for the next one, mirroring buildUpscaleGraph's single mutable-link
 * pattern.
 *
 * @param opts.deblur     { enabled, strength }
 * @param opts.denoise    { enabled, strength }
 * @param opts.upscale    { enabled, method: "rtx"|"flashvsr"|"recavsr"|"relayvsr"|"taomate"|"model", ...method params,
 *                          srcW, srcH, twoPass, pass2 }  — twoPass (flashvsr/model only) adds an
 *                          RTX VSR (TJ) pass after the first method; pass2 = { rtxSizeMode:
 *                          scale|short|long|wh, rtxScale, rtxShort, rtxLong, rtxW, rtxH,
 *                          rtxCropAnchor, rtxQuality } is its own, independent of the rtx* above  — same param shape as buildUpscaleGraph's method
 *                          branches (rtxScale/rtxQuality/rtxSizeMode/.../flashvsr/modelName)
 * @param opts.skinRetouch{ enabled, evenness, smoothing, redness, shine,
 *                          blemishMode: "off"|"subtle"|"strong", preserveMarks,
 *                          microtextureStrength }
 * @param opts.motionSmooth{ enabled, fixTiming, motionBlur, blurStrength } — TJ_MotionSmooth (TJ_NODE v2.39.0+), runs after
 *                          Skin Retouch and before Grain/Interpolate (frame count, fps and size stay the same)
 * @param opts.grain      { enabled, amount, size, color, lumBias, noiseMode: "smooth"|"grainy" }
 * @param opts.interpolate{ enabled, targetFps, scale, modelName, batchSize, useFp16 }
 * @param opts.resize     { enabled, mode, upscaleMethod, targetPx, ratioW, ratioH,
 *                          megapixels, targetWidth, targetHeight, cropMode }
 */
export function buildPostprocessGraph(opts, avail) {
  const {
    inputFile, folder, stem,
    deblur = {}, denoise = {}, upscale = {}, skinRetouch = {}, motionSmooth = {}, grain = {}, interpolate = {}, resize = {},
    skipFirstFrames = 0, frameLoadCap = 0,
    saveSuffix = "_post", preview = false,
  } = opts;
  const g = {};
  const usedSteps = [];

  g[PPX.load] = { class_type: "VHS_LoadVideo", inputs: {
    video: inputFile, force_rate: 0,
    custom_width: 0, custom_height: 0,
    frame_load_cap: frameLoadCap, skip_first_frames: skipFirstFrames, select_every_nth: 1,
  }};
  let images = [PPX.load, 0];
  let audio = [PPX.load, 2];
  let fps = FPS;

  // A. Deblur — TJ_RTXDeblur, the STUDIO_ONE-native key already wired into every other
  // deblur call site here (see buildUpscaleGraph's note — TJ_NODE's own pack registers
  // the same feature under the different key TJ_NODE_RTXDeblur, for pack coexistence).
  if (deblur.enabled && deblur.strength && deblur.strength !== "none") {
    if (!has(avail, "TJ_RTXDeblur")) throw new Error("RTX Deblur (TJ_RTXDeblur) is not installed.");
    g[PPX.deblur] = { class_type: "TJ_RTXDeblur", inputs: { images, strength: deblur.strength } };
    images = [PPX.deblur, 0];
    usedSteps.push("deblur");
  }

  // B. Denoise — TJ_NODE_RTXDenoise (ships with the separate TJ_NODE pack; no STUDIO_ONE-
  // native equivalent already exists, unlike Deblur/RTX VSR).
  if (denoise.enabled && denoise.strength && denoise.strength !== "none") {
    if (!has(avail, "TJ_NODE_RTXDenoise")) throw new Error("RTX Denoise (TJ_NODE_RTXDenoise) is not installed.");
    g[PPX.denoise] = { class_type: "TJ_NODE_RTXDenoise", inputs: { images, strength: denoise.strength } };
    images = [PPX.denoise, 0];
    usedSteps.push("denoise");
  }

  // C. Upscale — offered in the user's own numbered order (1. FlashVSR, 2. RTX VSR (TJ),
  // 3. Model). RTX VSR here is deliberately TJ_NODE's own "RTX VSR (TJ)" (TJ_NODE_RTXVSR),
  // not the third-party RTXVideoSuperResolution buildUpscaleGraph/buildRtxNode use
  // elsewhere — Postprocess's Deblur/Denoise already depend on TJ_NODE, so its VSR keeps
  // the whole chain to one dependency pack instead of also requiring the third-party one.
  let upscaleUsedInfo = null;
  if (upscale.enabled && upscale.method && upscale.method !== "none") {
    if (upscale.method === "flashvsr") {
      if (!has(avail, "FlashVSRNodeAdv")) throw new Error("FlashVSRInitPipe/FlashVSRNodeAdv is not installed.");
      buildFlashVSR(g, PPX.fvsrPipe, PPX.fvsr, upscale.flashvsr || {}, images);
      images = [PPX.fvsr, 0];
      upscaleUsedInfo = flashvsrUsed(upscale.flashvsr || {});
    } else if (upscale.method === "recavsr") {
      images = buildReCaVSR(g, VSR_PP, upscale.recavsr || {}, images, fps, avail);
      upscaleUsedInfo = recavsrUsed(upscale.recavsr || {});
    } else if (upscale.method === "relayvsr") {
      images = buildRelayVSR(g, VSR_PP, upscale.relayvsr || {}, images, avail);
      upscaleUsedInfo = relayvsrUsed(upscale.relayvsr || {});
    } else if (upscale.method === "taomate") {
      // the source is resampled to 24 fps by the node, so the rest of the chain (and the saved file) runs at 24 fps
      images = buildTaoMate(g, "PPX:", { ...upscale.taomate, fps }, { images, audio: upscale.taomate.hasAudio === false ? null : audio }, avail);
      upscaleUsedInfo = taomateUsed(upscale.taomate);
    } else if (upscale.method === "h3lat") {
      const r = addH3LastStep(g, upscale.h3State, avail, { images, audio, ...upscale.h3 });
      images = r.images;
      upscaleUsedInfo = { method: "h3lat", upscaler: upscale.h3State.hiresUpscaler === "tiled" ? "tiled" : "h3",
        width: upscale.h3.finalSize.width, height: upscale.h3.finalSize.height };
    } else if (upscale.method === "ltx") {
      // LTX 2.5 latent upscale + refine on the frames so far; the clip's audio goes through LTX's audio VAE.
      const r = buildLtxUpscaleGraph(upscale.ltxState, avail, { into: { g, images, audio }, fps, anchorImage: upscale.ltxAnchor || null });
      images = r.images; audio = r.audio;
      upscaleUsedInfo = { method: "ltx", steps: Math.max(1, Math.round(upscale.ltxState.ltxSteps ?? 4)),
        denoise: upscale.ltxState.ltxDenoise ?? 0.15 };
    } else if (upscale.method === "rtx") {
      if (!has(avail, "TJ_NODE_RTXVSR")) throw new Error("RTX VSR (TJ_NODE_RTXVSR) is not installed.");
      const t = computeRtxTarget({
        rtxSizeMode: upscale.rtxSizeMode, rtxScale: upscale.rtxScale, rtxShort: upscale.rtxShort,
        rtxLong: upscale.rtxLong, rtxW: upscale.rtxW, rtxH: upscale.rtxH, rtxCropAnchor: upscale.rtxCropAnchor,
      }, upscale.srcW || 1280, upscale.srcH || 720);
      if (t.crop) {
        g[PPX.rtxCrop] = { class_type: "ImageCrop", inputs: { image: images, ...t.crop } };
        images = [PPX.rtxCrop, 0];
      }
      g[PPX.rtx] = { class_type: "TJ_NODE_RTXVSR", inputs: {
        images,
        resize_type: t.resizeType,
        scale: t.scale ?? 2.0,
        width: t.width ?? 1920,
        height: t.height ?? 1080,
        quality: upscale.rtxQuality || "ULTRA",
      }};
      images = [PPX.rtx, 0];
      upscaleUsedInfo = t.resizeType === "scale by multiplier"
        ? { method: "rtx", scale: t.scale, quality: upscale.rtxQuality || "ULTRA" }
        : { method: "rtx", width: t.width, height: t.height, quality: upscale.rtxQuality || "ULTRA" };
    } else {
      if (!upscale.modelName || upscale.modelName === "none") throw new Error("No upscale model selected.");
      g[PPX.upModel] = { class_type: "UpscaleModelLoader", inputs: { model_name: upscale.modelName } };
      g[PPX.upApply] = { class_type: "ImageUpscaleWithModel", inputs: { upscale_model: [PPX.upModel, 0], image: images } };
      images = [PPX.upApply, 0];
      upscaleUsedInfo = { method: "model", model: upscale.modelName };
    }
    // Two-pass upscale: FlashVSR / Model first, then RTX VSR (TJ) on its result. Only those two
    // methods offer it — RTX as the first pass would just be RTX twice. The second pass has its
    // own settings (upscale.pass2), independent of the standalone RTX ones. The first pass's
    // output size is not known here, so the short / long edge and crop-to-fit sizing is done by
    // the node itself from the frames it receives (needs a TJ_NODE with those resize_type values).
    if (upscale.twoPass && upscale.method !== "rtx") {
      if (!has(avail, "TJ_NODE_RTXVSR")) throw new Error("2-pass Upscale needs RTX VSR (TJ_NODE_RTXVSR), which is not installed.");
      const p2 = upscale.pass2 || {};
      const mode2 = p2.rtxSizeMode || "scale";
      const inputs2 = { images, resize_type: "scale by multiplier", scale: 2.0, width: 1920, height: 1080,
                        quality: p2.rtxQuality || "ULTRA" };
      let info2;
      if (mode2 === "short" || mode2 === "long") {
        inputs2.resize_type = mode2 === "short" ? "short edge" : "long edge";
        inputs2.edge = Math.max(8, Math.round(mode2 === "short" ? (p2.rtxShort ?? 1080) : (p2.rtxLong ?? 1920)));
        info2 = { method: "rtx", [mode2]: inputs2.edge };
      } else if (mode2 === "wh") {
        inputs2.resize_type = "target dimensions (crop to fit)";
        inputs2.width = Math.max(8, Math.round(p2.rtxW ?? 1920));
        inputs2.height = Math.max(8, Math.round(p2.rtxH ?? 1080));
        inputs2.crop_anchor = p2.rtxCropAnchor || "center";
        info2 = { method: "rtx", width: inputs2.width, height: inputs2.height, crop: inputs2.crop_anchor };
      } else {
        inputs2.scale = Math.max(1, p2.rtxScale ?? 2.0);
        info2 = { method: "rtx", scale: inputs2.scale };
      }
      g[PPX.rtx2] = { class_type: "TJ_NODE_RTXVSR", inputs: inputs2 };
      images = [PPX.rtx2, 0];
      upscaleUsedInfo = { ...upscaleUsedInfo, secondPass: { ...info2, quality: inputs2.quality } };
    }
    usedSteps.push(upscale.twoPass && upscale.method !== "rtx" ? "upscale (2-pass)" : "upscale");
  }

  // D. Skin Retouch — TJ_SkinRetouch (TJ_NODE), placed right after Upscale per the user's
  // explicit call ("Skin Retouch의 위치는 업스케일 다음에"): pure-PyTorch, non-generative
  // (YCbCr skin-likelihood mask, no model/checkpoint) — ported from VRGDG-SeedVR2-
  // TensorRT-Studio's apply_skin_finishing()/apply_skin_microtexture().
  if (skinRetouch.enabled) {
    if (!has(avail, "TJ_SkinRetouch")) throw new Error("Skin Retouch (TJ_SkinRetouch) is not installed.");
    g[PPX.skinRetouch] = { class_type: "TJ_SkinRetouch", inputs: {
      images,
      evenness: skinRetouch.evenness ?? 0,
      smoothing: skinRetouch.smoothing ?? 0,
      redness: skinRetouch.redness ?? 0,
      shine: skinRetouch.shine ?? 0,
      blemish_mode: skinRetouch.blemishMode || "off",
      preserve_marks: skinRetouch.preserveMarks !== false,
      microtexture_strength: skinRetouch.microtextureStrength ?? 0,
    }};
    images = [PPX.skinRetouch, 0];
    usedSteps.push("skin retouch");
  }

  // Motion Smooth (accordion G) — TJ_MotionSmooth (TJ_NODE v2.39.0+): re-times frames whose timing is off with
  // RIFE 4.9 and adds motion blur only where things move. Frame count / fps / size do not change, so the
  // audio stays in sync. Placed before Grain (grain must not be blurred) and before Interpolate (which
  // changes the frame rate this node's timing check relies on). Needs rife49.pth (the node says so itself).
  if (motionSmooth.enabled) {
    if (!has(avail, "TJ_MotionSmooth")) throw new Error("Motion Smooth (TJ_MotionSmooth) is not installed — update ComfyUI-TJ_NODE to v2.39.0 or newer.");
    const fixT = motionSmooth.fixTiming !== false, blurOn = motionSmooth.motionBlur !== false;
    if (!fixT && !blurOn) throw new Error("Motion Smooth: turn on Fix timing and/or Motion blur.");
    g[PPX.motion] = { class_type: "TJ_MotionSmooth", inputs: {
      images, fix_timing: fixT, motion_blur: blurOn,
      blur_strength: Math.max(0, Math.min(3, Number(motionSmooth.blurStrength ?? 1.0))),
    }};
    images = [PPX.motion, 0];
    usedSteps.push("motion smooth");
  }

  // E. Add Grain — GLSLShader (ComfyUI core), the fixed grain shader above. `amount`/
  // `size`/`color`/`lumBias` map straight to the shader's u_float0-3; `noiseMode` picks
  // u_int0 (0 = smooth/interpolated, 1 = grainy/pure hash noise).
  if (grain.enabled && has(avail, "TJ_FilmGrain")) {
    // TJ_FilmGrain (TJ_NODE v2.40.0+): the same grain computed with torch on the GPU, in chunks. The GLSLShader
    // path below holds every frame as float32 RGBA x 4 outputs in RAM (10 s at 2 MP = ~36 GB -> paging, 10+ min).
    // Output is plain RGB, so no SplitImageWithAlpha step is needed.
    g[PPX.grain] = { class_type: "TJ_FilmGrain", inputs: {
      images,
      amount: grain.amount ?? 0.25,
      size: grain.size ?? 0.1,
      color: grain.color ?? 0,
      lum_bias: grain.lumBias ?? 0,
      noise_mode: grain.noiseMode === "grainy" ? "grainy" : "smooth",
      seed: 0,
      animated: grain.animated !== false,
    }};
    images = [PPX.grain, 0];
    usedSteps.push("grain");
  } else if (grain.enabled) {
    // Older ComfyUI-TJ_NODE (before v2.40.0): the slow GLSLShader path.
    if (!has(avail, "GLSLShader")) throw new Error("Film Grain (TJ_FilmGrain) is not installed — update ComfyUI-TJ_NODE to v2.40.0 or newer.");
    // GLSLShader's images/floats/ints groups are COMFY_AUTOGROW_V3. A live /prompt
    // submission's own validation error is the actual ground truth here (two earlier
    // guesses both wrong): the rejected node's extra_info names the missing input as
    // literally "images.image0" — the AUTOGROW group name, a dot, then the prefixed
    // slot name — not a bare "image0" and not a nested {images:{image0:...}} object.
    // Applying the same dotted shape to the floats/ints groups too.
    g[PPX.grain] = { class_type: "GLSLShader", inputs: {
      fragment_shader: GRAIN_FRAGMENT_SHADER,
      size_mode: "from_input",
      "images.image0": images,
      "floats.u_float0": grain.amount ?? 0.25,
      "floats.u_float1": grain.size ?? 0.1,
      "floats.u_float2": grain.color ?? 0,
      "floats.u_float3": grain.lumBias ?? 0,
      "ints.u_int0": grain.noiseMode === "grainy" ? 1 : 0,
    }};
    // GLSLShader's IMAGE0 output is RGBA (4 channels) even though every input frame here
    // is plain RGB — every downstream node in this chain (RIFEInterpolation, TJ_VideoResize,
    // VHS_VideoCombine) expects [N,H,W,3] and throws otherwise (live error: "Expected image
    // tensor shape [N, H, W, 3], got torch.Size([12, 1472, 2688, 4])" out of ComfyUI-VFI's
    // RIFEInterpolation, the very next step after Grain). SplitImageWithAlpha (ComfyUI core)
    // strips it back down to RGB; its MASK output is discarded, nothing downstream wants it.
    if (!has(avail, "SplitImageWithAlpha")) throw new Error("SplitImageWithAlpha is not installed (ComfyUI core is out of date).");
    g[PPX.grainDealpha] = { class_type: "SplitImageWithAlpha", inputs: { image: [PPX.grain, 0] } };
    images = [PPX.grainDealpha, 0];
    usedSteps.push("grain");
  }

  // F. Interpolate — RIFEInterpolation, same shape as buildInterpolateGraph.
  if (interpolate.enabled) {
    if (!has(avail, "RIFEInterpolation")) throw new Error("RIFE Frame Interpolation is not installed.");
    const dstFps = Math.max(fps, Number(interpolate.targetFps) || fps * 2);
    g[PPX.rife] = { class_type: "RIFEInterpolation", inputs: {
      images, source_fps: fps, target_fps: dstFps,
      scale: interpolate.scale ?? 1.0,
      model_name: interpolate.modelName || "flownet.pkl",
      batch_size: Math.max(1, Math.round(interpolate.batchSize ?? 8)),
      use_fp16: interpolate.useFp16 !== false,
    }};
    images = [PPX.rife, 0];
    fps = dstFps;
    usedSteps.push("interpolate");
  }

  // Resize (accordion H, always last) — TJ_VideoResize, same param shape as buildResizeGraph.
  if (resize.enabled) {
    if (!has(avail, "TJ_VideoResize")) throw new Error("Video Resize (TJ) is not installed.");
    g[PPX.resize] = { class_type: "TJ_VideoResize", inputs: {
      images,
      mode: resize.mode || "Long side",
      upscale_method: resize.upscaleMethod || "lanczos",
      target_px: Math.max(8, Math.round(resize.targetPx ?? 1920)),
      ratio_w: Math.max(1, Math.round(resize.ratioW ?? 16)),
      ratio_h: Math.max(1, Math.round(resize.ratioH ?? 9)),
      megapixels: Math.max(0.01, resize.megapixels ?? 1.0),
      target_width: Math.max(8, Math.round(resize.targetWidth ?? 1920)),
      target_height: Math.max(8, Math.round(resize.targetHeight ?? 1080)),
      crop_mode: resize.cropMode || "crop",
    }};
    images = [PPX.resize, 0];
    usedSteps.push("resize");
  }

  if (!usedSteps.length) throw new Error("Nothing to do — enable at least one Postprocess effect.");

  saveVideoNode(g, { video: PPX.video, save: PPX.save }, images, audio, fps,
    `${folder}/${stem}${saveSuffix}`, avail, preview);
  return { graph: g, saveNode: PPX.save, usedSteps, upscaleUsedInfo };
}

// ── Image Generator (T2I / Reference to Image) ──────────────────────────────────────
//
// Not a separate image model — the same H3 video pipeline (MiniMaxH3ImageToVideo /
// MiniMaxH3ReferenceToVideo) run at a short fixed length (8 frames) and read back as a
// single still. Mirrors the reference workflow the user supplied
// ("MiniMax-H3-Image-Generation.json"): a cheap first pass at the "preview" resolution,
// then — only for a real (non-preview) run — a second pass through
// MinimaxH3LatentUpscaler3D up to the "final" resolution, refining that upscaled latent
// with one of the reference workflow's own fixed sigma schedules (3/4/5 step, user-
// selectable) — independent of Turbo, since that pass refines an already-upscaled latent
// rather than sampling from scratch. A user-facing Turbo switch (off by default) optionally
// patches in one LoRA for the FIRST pass only — separate slots for T2I/Ref2I, same
// reasoning as the main pipeline's own turboLora/turboLoraReference split, since a turbo
// LoRA is trained against one base model. The user-facing Steps field only ever sets the
// first pass's step count. This is still its own small pipeline plus up to 3 user LoRA
// slots, not the main pipeline's turbo/accelerator stack (no attention backend, etc.).
const IMG = {
  unet: "IMG:unet", sage: "IMG:sage", memSage: "IMG:mem_sage",
  lora: (i) => `IMG:lora_${i}`,
  turboLora: "IMG:turbo_lora",
  clip: "IMG:clip", vaeV: "IMG:vae_video",
  ref: (i) => `IMG:ref_image_${i}`,
  cond: "IMG:cond", fizLatent: "IMG:fizgig_latent",
  noise: "IMG:noise", sampSel1: "IMG:sampler_sel1", sched: "IMG:scheduler",
  guider1: "IMG:guider1", sampler1: "IMG:sampler1",
  sepAV: "IMG:sep_av", latentUp: "IMG:latent_up", concatAV: "IMG:concat_av",
  sampSel2: "IMG:sampler_sel2", guider2: "IMG:guider2", sigmas2: "IMG:sigmas2", sampler2: "IMG:sampler2",
  decode: "IMG:decode", frame: "IMG:frame", save: "IMG:save",
};

// The reference workflow's own fixed second-pass schedules, by step count — user-selectable
// (3/4/5), not derived: each is its own hand-tuned sigma curve, not a subdivision of the
// others.
export const IMG_PASS2_SIGMAS_BY_STEPS = {
  3: "0.9035, 0.6316, 0.3158, 0.0000",
  4: "0.9035, 0.8000, 0.6316, 0.3158, 0.0000",
  5: "0.9231, 0.8780, 0.8000, 0.6316, 0.3158, 0.0000",
};
// Frame count for the short clip a still is read back from — fixed, not user-facing (the
// reference workflow's own PrimitiveInt value); ImageFromBatch's batch_index below always
// matches it, so this is the one place both must agree if it's ever changed.
const IMG_LENGTH = 8;

function buildImageLoraChain(g, state, modelLink, max = 3) {
  const loras = Array.isArray(state.imgLoras) ? state.imgLoras : [];
  let link = modelLink;
  loras.slice(0, max).forEach((l, i) => {
    if (!l || l.enabled === false || !l.name || l.name === "none") return;
    g[IMG.lora(i)] = { class_type: "LoraLoaderModelOnly", inputs: {
      lora_name: l.name, strength_model: l.strength ?? 1.0, model: link,
    }};
    link = [IMG.lora(i), 0];
  });
  return link;
}

/**
 * @param opts.subMode  "t2i" | "ref2i"
 * @param opts.final    false = preview pass only (decode the cheap first pass, don't
 *                      save real metadata); true = full run (adds the latent-upscale
 *                      second pass, decodes at the final resolution, saves for real)
 * @param opts.refImages up to 9 filenames already in ComfyUI's input/ (ref2i only) —
 *                        same ref_images.ref_image_N shape as the main Reference to
 *                        Video mode, images only (no ref videos/audios)
 * @param opts.refImageSize "match" | "max" (ref2va's own ref_image_size option)
 * @param opts.prompt   plain string — MiniMaxH3ImageToVideo/ReferenceToVideo encode text
 *                      themselves, no separate CLIPTextEncode
 * @param opts.seed, opts.previewRes {width,height}, opts.finalRes {width,height}
 * @param opts.filenamePrefix
 * @param opts.steps        first-pass step count only; default 20 (a plain, non-turbo
 *                          render needs 20+ steps — turbo LoRAs are trained for far fewer,
 *                          typically 3/4/8 depending on the LoRA).
 * @param opts.secondPassSteps  3 | 4 | 5 (default 3) — which of the reference workflow's
 *                          own fixed sigma schedules (IMG_PASS2_SIGMAS_BY_STEPS) the
 *                          latent-upscale second pass uses. Independent of opts.steps and
 *                          opts.turboOn — these are hand-tuned curves, not derived.
 * @param opts.turboOn      false (default) = no LoRA on the first pass
 * @param opts.turboLora, opts.turboLoraStrength  ignored unless opts.turboOn
 * @param opts.savePreview  false (default) = a !final run's still goes to PreviewImage
 *                          (ComfyUI's temp/ folder, not the output gallery) instead of
 *                          SaveImage; ignored when opts.final is true (always saved)
 * @param opts.latentMode   "basic" (default) = the 8-frame clip latent read back as a still,
 *                          preview pass then latent-upscale + 2nd pass; "fizgig" =
 *                          shootthesound/ComfyUI-Fizgig-H3-Still's true one-frame latent and
 *                          its own decode, one single pass at the resolution being rendered
 *                          (preview res for a preview, final res for a real run — no 2nd pass)
 */
export function buildImageGenGraph(state, avail, opts) {
  const { subMode, final, refImages, refImageSize, prompt, seed, previewRes, finalRes, filenamePrefix,
          steps, secondPassSteps, turboOn, turboLora, turboLoraStrength, savePreview } = opts;
  const fizgig = opts.latentMode === "fizgig";
  if (fizgig && !(has(avail, "FizgigH3StillLatent") && has(avail, "FizgigH3StillDecode")))
    throw new Error("Use Fizgig Latent needs ComfyUI-Fizgig-H3-Still (github.com/shootthesound/ComfyUI-Fizgig-H3-Still) — install it and restart ComfyUI, or switch to Use Basic Latent.");
  const renderRes = fizgig && final ? finalRes : previewRes;
  const refList = (refImages || []).filter(Boolean).slice(0, 9);
  if (subMode === "ref2i" && !refList.length) throw new Error("Reference to Image needs at least one reference image.");
  const g = {};

  const unetName = subMode === "ref2i" ? state.unetReference : state.unetFirstLast;
  if (!unetName || unetName === "none") throw new Error(
    `${subMode === "ref2i" ? "Reference" : "First/Last"} UNET is not set — check ⚙ Settings → Models.`);
  g[IMG.unet] = { class_type: "UNETLoader", inputs: { unet_name: unetName, weight_dtype: "default" } };
  let model = [IMG.unet, 0];

  if (has(avail, "PathchSageAttentionKJ")) {
    g[IMG.sage] = { class_type: "PathchSageAttentionKJ", inputs: { sage_attention: "auto", allow_compile: true, model } };
    model = [IMG.sage, 0];
  }
  if (has(avail, "MiniMaxH3MemoryEfficientSageAttentionPatch")) {
    g[IMG.memSage] = { class_type: "MiniMaxH3MemoryEfficientSageAttentionPatch", inputs: { model } };
    model = [IMG.memSage, 0];
  }
  model = buildImageLoraChain(g, state, model);

  // Turbo LoRA — user-selectable, off by default (goes after the user LoRA chain so it
  // sits closest to the sampler, same ordering the main pipeline's own turbo LoRA uses).
  if (turboOn && turboLora && turboLora !== "none") {
    g[IMG.turboLora] = { class_type: "LoraLoaderModelOnly", inputs: {
      model, lora_name: turboLora, strength_model: turboLoraStrength ?? 1.0,
    }};
    model = [IMG.turboLora, 0];
  }

  g[IMG.clip] = { class_type: "CLIPLoader", inputs: { clip_name: state.clipName, type: "minimax", device: "default" } };
  g[IMG.vaeV] = { class_type: "VAELoader", inputs: { vae_name: state.vaeVideo } };

  const condInputs = {
    clip: [IMG.clip, 0], vae: [IMG.vaeV, 0],
    prompt, width: renderRes.width, height: renderRes.height, length: IMG_LENGTH,
  };
  if (subMode === "ref2i") {
    condInputs.ref_image_size = refImageSize || "max";
    refList.forEach((name, i) => {
      g[IMG.ref(i)] = { class_type: "LoadImage", inputs: { image: name } };
      condInputs[`ref_images.ref_image_${i}`] = [IMG.ref(i), 0];
    });
    g[IMG.cond] = { class_type: "MiniMaxH3ReferenceToVideo", inputs: condInputs };
  } else {
    g[IMG.cond] = { class_type: "MiniMaxH3ImageToVideo", inputs: condInputs };
  }

  // The conditioning node's own LATENT output stays unconnected in Fizgig mode — only its
  // conditioning is used; the one-frame latent comes from the Fizgig node at the same size.
  let startLatent = [IMG.cond, 1];
  if (fizgig) {
    g[IMG.fizLatent] = { class_type: "FizgigH3StillLatent", inputs: {
      width: renderRes.width, height: renderRes.height, batch_size: 1,
    }};
    startLatent = [IMG.fizLatent, 0];
  }

  const stepCount = Math.max(1, Math.round(steps ?? 20));
  g[IMG.noise] = { class_type: "RandomNoise", inputs: { noise_seed: seed ?? 0 } };
  g[IMG.sampSel1] = { class_type: "KSamplerSelect", inputs: { sampler_name: "euler" } };
  g[IMG.sched] = { class_type: "BasicScheduler", inputs: { scheduler: "simple", steps: stepCount, denoise: 1, model } };
  g[IMG.guider1] = { class_type: "BasicGuider", inputs: { model, conditioning: [IMG.cond, 0] } };
  g[IMG.sampler1] = { class_type: "SamplerCustomAdvanced", inputs: {
    noise: [IMG.noise, 0], guider: [IMG.guider1, 0], sampler: [IMG.sampSel1, 0],
    sigmas: [IMG.sched, 0], latent_image: startLatent,
  }};

  let decodeSamples;
  if (fizgig || !final) {
    // Preview: decode the cheap first pass directly, at the preview resolution.
    decodeSamples = [IMG.sampler1, 0];
  } else {
    // Real run: latent-upscale the first pass's video component up to the final
    // resolution, re-attach its (unused) audio component, and run the fixed 3-step
    // second pass — exactly the reference workflow's own two-pass shape.
    if (!has(avail, "MinimaxH3LatentUpscaler3D")) throw new Error("MinimaxH3LatentUpscaler3D is not installed.");
    g[IMG.sepAV] = { class_type: "LTXVSeparateAVLatent", inputs: { av_latent: [IMG.sampler1, 1] } };
    g[IMG.latentUp] = { class_type: "MinimaxH3LatentUpscaler3D", inputs: {
      model_name: "minimax_h3_latent_upscaler_3d_bf16.safetensors",
      mode: "target dimensions", "mode.width": finalRes.width, "mode.height": finalRes.height,
      align: 32, enable_temporal_chunking: true, force_unload: true, device: "cuda", precision: "fp16",
      latent: [IMG.sepAV, 0],
    }};
    g[IMG.concatAV] = { class_type: "LTXVConcatAVLatent", inputs: {
      video_latent: [IMG.latentUp, 0], audio_latent: [IMG.sepAV, 1],
    }};
    g[IMG.sampSel2] = { class_type: "KSamplerSelect", inputs: { sampler_name: "euler" } };
    g[IMG.guider2] = { class_type: "BasicGuider", inputs: { model, conditioning: [IMG.cond, 0] } };
    // One of the reference workflow's own fixed sigma schedules — the second pass refines
    // an already-upscaled latent, not a from-scratch sample, so it doesn't need (and
    // Turbo on/off doesn't change) the first pass's own step count.
    const pass2Sigmas = IMG_PASS2_SIGMAS_BY_STEPS[secondPassSteps] || IMG_PASS2_SIGMAS_BY_STEPS[3];
    g[IMG.sigmas2] = { class_type: "ManualSigmas", inputs: { sigmas: pass2Sigmas } };
    g[IMG.sampler2] = { class_type: "SamplerCustomAdvanced", inputs: {
      noise: [IMG.noise, 0], guider: [IMG.guider2, 0], sampler: [IMG.sampSel2, 0],
      sigmas: [IMG.sigmas2, 0], latent_image: [IMG.concatAV, 0],
    }};
    decodeSamples = [IMG.sampler2, 0];
  }

  // A Fizgig still is already one frame — nothing to pick out of a clip.
  let stillImage;
  if (fizgig) {
    g[IMG.decode] = { class_type: "FizgigH3StillDecode", inputs: { samples: decodeSamples, vae: [IMG.vaeV, 0] } };
    stillImage = [IMG.decode, 0];
  } else {
    g[IMG.decode] = { class_type: "VAEDecode", inputs: { samples: decodeSamples, vae: [IMG.vaeV, 0] } };
    g[IMG.frame] = { class_type: "ImageFromBatch", inputs: { batch_index: IMG_LENGTH, length: 1, image: [IMG.decode, 0] } };
    stillImage = [IMG.frame, 0];
  }
  // A preview the user hasn't opted to keep goes to PreviewImage (ComfyUI's own temp/
  // folder) instead of SaveImage, so it never lands in the output folder the H3 image
  // gallery scans — nothing to clean up afterward. A real (final) run always saves.
  g[IMG.save] = (final || savePreview)
    ? { class_type: "SaveImage", inputs: { filename_prefix: filenamePrefix, images: stillImage } }
    : { class_type: "PreviewImage", inputs: { images: stillImage } };

  return { graph: g, saveNode: IMG.save };
}

// ── Official MiniMax H3 Image nodes — Text to Image / Reference to Image ────────────
//
// UNETLoader → (LoRAs) → KSampler, CLIPLoader(minimax) + VAELoader →
// MiniMaxH3ImageConditioning (+ ConditioningZeroOut as the negative) → VAEDecode → Save.
// Character Sheet does NOT use this: it keeps buildImageGenGraph's video-pipeline route.
const IMGO = {
  unet: "IMGO:unet", shift: "IMGO:shift", black: "IMGO:black", clip: "IMGO:clip", vae: "IMGO:vae", cond: "IMGO:cond", neg: "IMGO:neg",
  sampler: "IMGO:sampler", decode: "IMGO:decode", save: "IMGO:save",
  ref: (i) => `IMGO:ref_${i}`, refMp: (i) => `IMGO:refmp_${i}`, refSnap: (i) => `IMGO:refsnap_${i}`,
};

/**
 * @param opts same as buildImageGenGraph (subMode "t2i"|"ref2i", final, refImages, refImageMps,
 *             prompt, seed, previewRes, finalRes, filenamePrefix, steps, savePreview)
 */
export function buildOfficialImageGraph(state, avail, opts) {
  const { subMode, final, refImages, refImageMps, prompt, seed, previewRes, finalRes, filenamePrefix, steps, savePreview } = opts;
  for (const n of ["MiniMaxH3ImageConditioning", "ConditioningZeroOut"])
    if (!has(avail, n)) throw new Error(`${n} is not available — update ComfyUI to a version with the official MiniMax H3 Image nodes, then restart.`);
  const refList = (refImages || []).filter(Boolean).slice(0, 9);
  if (subMode === "ref2i" && !refList.length && opts.warnNoRef !== false) throw new Error("Reference to Image needs at least one reference image.");
  if (refList.length && !has(avail, "ResizeImageMaskNode")) throw new Error("ResizeImageMaskNode is not available — update ComfyUI.");
  const pick = (own, fallback) => (own && own !== "none") ? own : fallback;
  // MODEL and VAE are image-only files and are never taken from the video settings; the text encoder is the same file
  const unetName = subMode === "ref2i" ? state.imgUnetRef2i : state.imgUnetT2i;
  const clipName = pick(state.imgClip, state.clipName), vaeName = state.imgVae;
  if (!unetName || unetName === "none") throw new Error("모델을 선택하세요: Image MODEL (⚙ Settings → H3 Model → Image Generator models)");
  if (!clipName || clipName === "none") throw new Error("Image CLIP is not set — check ⚙ Settings → H3 Model.");
  if (!vaeName || vaeName === "none") throw new Error("모델을 선택하세요: Image VAE (⚙ Settings → H3 Model → Image Generator models)");
  const res = final ? finalRes : previewRes;
  const g = {};
  g[IMGO.unet] = { class_type: "UNETLoader", inputs: { unet_name: unetName, weight_dtype: "default" } };
  let model = buildImageLoraChain(g, state, [IMGO.unet, 0], 4);   // the LoRA panel allows 4; Character Sheet's chain stays at 3
  // Optional Shift patch (off by default): MiniMaxH3SigmaShift (the H3 node, shift_video = Shift), else the generic AuraFlow shift
  if (opts.shiftOn) {
    const sh = Number(opts.shift ?? 3);
    if (has(avail, "MiniMaxH3SigmaShift")) g[IMGO.shift] = { class_type: "MiniMaxH3SigmaShift", inputs: { model, shift_video: sh, shift_audio: 3 } };
    else if (has(avail, "ModelSamplingAuraFlow")) g[IMGO.shift] = { class_type: "ModelSamplingAuraFlow", inputs: { model, shift: sh } };
    else throw new Error("Shift needs MiniMaxH3SigmaShift or ModelSamplingAuraFlow — neither is available.");
    model = [IMGO.shift, 0];
  }
  g[IMGO.clip] = { class_type: "CLIPLoader", inputs: { clip_name: clipName, type: "minimax", device: "default" } };
  g[IMGO.vae] = { class_type: "VAELoader", inputs: { vae_name: vaeName } };

  const condInputs = { clip: [IMGO.clip, 0], vae: [IMGO.vae, 0], prompt, width: res.width, height: res.height };
  // "H3 prompt weight" (Text to Image): a 1024x1024 pure-black EmptyImage as reference 0 — the model gives a better result with it
  if (subMode === "t2i" && opts.promptWeight) {
    g[IMGO.black] = { class_type: "EmptyImage", inputs: { width: 1024, height: 1024, batch_size: 1, color: 0 } };
    condInputs["images.image_0"] = [IMGO.black, 0];
  }
  refList.forEach((name, i) => {
    g[IMGO.ref(i)] = { class_type: "LoadImage", inputs: { image: name } };
    let link = [IMGO.ref(i), 0];
    const mp = Number(refImageMps?.[i] ?? 1.0);
    if (mp > 0) {   // 0 = send as uploaded
      g[IMGO.refMp(i)] = { class_type: "ResizeImageMaskNode", inputs: {
        input: link, resize_type: "scale total pixels", "resize_type.megapixels": mp, scale_method: "area" } };
      link = [IMGO.refMp(i), 0];
    }
    g[IMGO.refSnap(i)] = { class_type: "ResizeImageMaskNode", inputs: {
      input: link, resize_type: "scale to multiple", "resize_type.multiple": 32, scale_method: "area" } };
    condInputs[`images.image_${i}`] = [IMGO.refSnap(i), 0];
  });
  g[IMGO.cond] = { class_type: "MiniMaxH3ImageConditioning", inputs: condInputs };
  g[IMGO.neg] = { class_type: "ConditioningZeroOut", inputs: { conditioning: [IMGO.cond, 0] } };
  // Live KSampler preview (same ModelPreviewOverrideKJ + previewNodeKey wiring as the video modes; one frame per step)
  model = applyPreview(g, { ...state, previewFrames: 1 }, avail, model, opts.nodeId);
  g[IMGO.sampler] = { class_type: "KSampler", inputs: {
    model, positive: [IMGO.cond, 0], negative: [IMGO.neg, 0], latent_image: [IMGO.cond, 1],
    seed: seed ?? 0, steps: Math.max(1, Math.round(steps ?? 6)), cfg: opts.cfg ?? 1, sampler_name: opts.sampler || "euler", scheduler: opts.scheduler || "simple", denoise: 1 } };
  g[IMGO.decode] = { class_type: "VAEDecode", inputs: { samples: [IMGO.sampler, 0], vae: [IMGO.vae, 0] } };
  g[IMGO.save] = (final || savePreview)
    ? { class_type: "SaveImage", inputs: { filename_prefix: filenamePrefix, images: [IMGO.decode, 0] } }
    : { class_type: "PreviewImage", inputs: { images: [IMGO.decode, 0] } };
  return { graph: g, saveNode: IMGO.save };
}

// ── H3 image gallery post-process (Deblur + RTX VSR only) ───────────────────────────
//
// The dedicated H3 image gallery keeps only Deblur/RTX VSR from the video gallery's
// wider post-process set (no Interpolate/Resize/Stitch — those are video-only concepts,
// and the image gallery is its own separate module, not the video one modified in
// place). Same shape as buildUpscaleGraph but LoadImage/SaveImage instead of
// VHS_LoadVideo/VHS_VideoCombine — a still has no audio/fps/chunking to carry through.
const IMGPP = { load: "IMGPP:load", deblur: "IMGPP:deblur", rtxCrop: "IMGPP:rtx_crop", rtx: "IMGPP:rtx", save: "IMGPP:save" };

/**
 * @param opts.inputFile  filename already in ComfyUI's input folder
 * @param opts.deblur     "none" | "LOW" | "MEDIUM" | "HIGH" | "ULTRA"
 * @param opts.rtx        null, or { rtxSizeMode, rtxScale, rtxShort, rtxLong, rtxW, rtxH,
 *                         rtxCropAnchor, rtxQuality, srcW, srcH } to run RTX VSR
 * @param opts.folder, opts.stem, opts.saveSuffix
 */
export function buildImageUpscaleGraph(opts, avail) {
  const { inputFile, deblur = "none", rtx = null, folder, stem, saveSuffix = "_post" } = opts;
  const g = {};
  g[IMGPP.load] = { class_type: "LoadImage", inputs: { image: inputFile } };
  let image = [IMGPP.load, 0];
  let used = false;

  if (deblur && deblur !== "none") {
    if (!has(avail, "TJ_RTXDeblur")) throw new Error("RTX Deblur (TJ_RTXDeblur) is not installed.");
    g[IMGPP.deblur] = { class_type: "TJ_RTXDeblur", inputs: { images: image, strength: deblur } };
    image = [IMGPP.deblur, 0];
    used = true;
  }
  if (rtx) {
    if (!has(avail, "RTXVideoSuperResolution")) throw new Error("RTXVideoSuperResolution is not installed.");
    const r = buildRtxNode(g, { crop: IMGPP.rtxCrop, rtx: IMGPP.rtx }, image, rtx, rtx.srcW || 1024, rtx.srcH || 1024);
    image = r.images;
    used = true;
  }
  if (!used) throw new Error("Nothing to do — enable Deblur, RTX VSR, or both.");

  g[IMGPP.save] = { class_type: "SaveImage", inputs: { filename_prefix: `${folder}/${stem}${saveSuffix}`, images: image } };
  return { graph: g, saveNode: IMGPP.save };
}

// ── Character Sheet ──────────────────────────────────────────────────────────────────
//
// Two separate graphs, deliberately: the H3 render (124-frame ref2va turnaround) is the
// expensive part and only needs to run once; picking different frames for the sheet's 8
// cells afterward (the user's own edit loop — pick a shot, scrub the raw video, replace,
// repeat) re-runs only the cheap grid-assembly graph against the ALREADY-SAVED video, not
// the whole render again.
const CS = {
  unet: "CS:unet", sage: "CS:sage", memSage: "CS:mem_sage",
  lora: (i) => `CS:lora_${i}`,
  shift: "CS:shift",
  clip: "CS:clip", vaeV: "CS:vae_video",
  ref: (i) => `CS:ref_image_${i}`,
  cond: "CS:cond",
  noise: "CS:noise", sampSel: "CS:sampler_sel", sched: "CS:scheduler",
  guider: "CS:guider", sampler: "CS:sampler",
  sepAV: "CS:sep_av", latentUp: "CS:latent_up", concatAV: "CS:concat_av",
  sampSel2: "CS:sampler_sel2", guider2: "CS:guider2", sigmas2: "CS:sigmas2", sampler2: "CS:sampler2",
  decode: "CS:decode", deblur: "CS:deblur", rtxCrop: "CS:rtx_crop", rtx: "CS:rtx", rtxDown: "CS:rtx_downsize",
  video: "CS:video", save: "CS:save",
};
// Frame count for the 8-shot turnaround — fixed by the reference workflow's own timed
// prompt (each [Shot N] At MM:SS.mmm marker assumes this exact length/fps).
export const CHARSHEET_FRAMES = 124;
// The reference workflow's own 8 frame picks (indices into the 124-frame render) — the
// grid graph's default before the user replaces any of them one at a time.
export const CHARSHEET_DEFAULT_FRAME_INDICES = [7, 22, 37, 52, 67, 82, 107, 118];

/**
 * The H3 render only — ref2va at CHARSHEET_FRAMES length, sigma-shifted, up to 3 user
 * LoRAs, optional Deblur/RTX VSR on the decoded frames, saved as a plain video (no audio
 * — a character sheet has no dialogue to preserve) to its own folder so the frame-picking
 * UI and the grid graph below can both come back to it later.
 *
 * @param opts.refImages   1-9 filenames already in ComfyUI's input/
 * @param opts.refImageSize "match" | "max"
 * @param opts.prompt      the Character Sheet system/edited prompt (plain string)
 * @param opts.deblur      "none" | "LOW" | "MEDIUM" | "HIGH" | "ULTRA"
 * @param opts.rtx         null, or { rtxSizeMode, rtxScale, ..., rtxQuality } — see
 *                         buildImageUpscaleGraph's own opts.rtx for the same shape
 * @param opts.rtxSupersample after RTX VSR, resize back down to width/height instead of
 *                         leaving the clip at the upscaled size — "RTX VSR for
 *                         supersampling" in the reference workflow: a cleaner-detail
 *                         same-size result rather than an actually-larger one.
 * @param opts.useLatentUpscale when true, renders a cheap first pass at firstPassRes
 *                         then latent-upscales to width/height for the real decode
 *                         (reference workflow's own "Use Latent Upscale" + "First Pass
 *                         Wanted Ratio" — that ratio is just the first pass's megapixel
 *                         count, so firstPassRes is computed the same way
 *                         buildImageGenGraph's own previewRes is: resolveResolution at
 *                         that MP value); false renders straight at width/height.
 * @param opts.firstPassRes {width,height} — only read when useLatentUpscale is true
 * @param opts.secondPassSteps 3 | 4 | 5 (default 3) — only read when useLatentUpscale is
 *                         true; which of IMG_PASS2_SIGMAS_BY_STEPS the second pass uses.
 * @param opts.width/height render (final) resolution; opts.seed; opts.filenamePrefix
 */
export function buildCharacterSheetVideoGraph(state, avail, opts) {
  const { refImages, refImageSize, prompt, deblur = "none", rtx = null, rtxSupersample = false,
          useLatentUpscale = false, firstPassRes, secondPassSteps, width, height, seed, filenamePrefix } = opts;
  const refList = (refImages || []).filter(Boolean).slice(0, 9);
  if (!refList.length) throw new Error("Character Sheet needs at least one reference image.");
  if (!state.unetReference || state.unetReference === "none")
    throw new Error("Reference UNET is not set — check ⚙ Settings → Models.");
  const g = {};

  g[CS.unet] = { class_type: "UNETLoader", inputs: { unet_name: state.unetReference, weight_dtype: "default" } };
  let model = [CS.unet, 0];
  if (has(avail, "PathchSageAttentionKJ")) {
    g[CS.sage] = { class_type: "PathchSageAttentionKJ", inputs: { sage_attention: "auto", allow_compile: false, model } };
    model = [CS.sage, 0];
  }
  if (has(avail, "MiniMaxH3MemoryEfficientSageAttentionPatch")) {
    g[CS.memSage] = { class_type: "MiniMaxH3MemoryEfficientSageAttentionPatch", inputs: { model } };
    model = [CS.memSage, 0];
  }
  model = buildImageLoraChain(g, state, model);
  g[CS.shift] = { class_type: "MiniMaxH3SigmaShift", inputs: { model, shift_video: 12, shift_audio: 3 } };
  model = [CS.shift, 0];

  g[CS.clip] = { class_type: "CLIPLoader", inputs: { clip_name: state.clipName, type: "minimax", device: "default" } };
  g[CS.vaeV] = { class_type: "VAELoader", inputs: { vae_name: state.vaeVideo } };

  const passRes = useLatentUpscale && firstPassRes ? firstPassRes : { width, height };
  const condInputs = {
    clip: [CS.clip, 0], vae: [CS.vaeV, 0],
    prompt, width: passRes.width, height: passRes.height, length: CHARSHEET_FRAMES, ref_image_size: refImageSize || "max",
  };
  refList.forEach((name, i) => {
    g[CS.ref(i)] = { class_type: "LoadImage", inputs: { image: name } };
    condInputs[`ref_images.ref_image_${i}`] = [CS.ref(i), 0];
  });
  g[CS.cond] = { class_type: "MiniMaxH3ReferenceToVideo", inputs: condInputs };

  g[CS.noise] = { class_type: "RandomNoise", inputs: { noise_seed: seed ?? 0 } };
  g[CS.sampSel] = { class_type: "KSamplerSelect", inputs: { sampler_name: "euler" } };
  g[CS.sched] = { class_type: "BasicScheduler", inputs: { scheduler: "simple", steps: 8, denoise: 1, model } };
  g[CS.guider] = { class_type: "BasicGuider", inputs: { model, conditioning: [CS.cond, 0] } };
  g[CS.sampler] = { class_type: "SamplerCustomAdvanced", inputs: {
    noise: [CS.noise, 0], guider: [CS.guider, 0], sampler: [CS.sampSel, 0],
    sigmas: [CS.sched, 0], latent_image: [CS.cond, 1],
  }};

  let decodeSamples = [CS.sampler, 0];
  if (useLatentUpscale) {
    if (!has(avail, "MinimaxH3LatentUpscaler3D")) throw new Error("MinimaxH3LatentUpscaler3D is not installed.");
    g[CS.sepAV] = { class_type: "LTXVSeparateAVLatent", inputs: { av_latent: [CS.sampler, 1] } };
    g[CS.latentUp] = { class_type: "MinimaxH3LatentUpscaler3D", inputs: {
      model_name: "minimax_h3_latent_upscaler_3d_bf16.safetensors",
      mode: "target dimensions", "mode.width": width, "mode.height": height,
      align: 32, enable_temporal_chunking: true, force_unload: true, device: "cuda", precision: "fp16",
      latent: [CS.sepAV, 0],
    }};
    g[CS.concatAV] = { class_type: "LTXVConcatAVLatent", inputs: { video_latent: [CS.latentUp, 0], audio_latent: [CS.sepAV, 1] } };
    g[CS.sampSel2] = { class_type: "KSamplerSelect", inputs: { sampler_name: "euler" } };
    g[CS.guider2] = { class_type: "BasicGuider", inputs: { model, conditioning: [CS.cond, 0] } };
    g[CS.sigmas2] = { class_type: "ManualSigmas", inputs: {
      sigmas: IMG_PASS2_SIGMAS_BY_STEPS[secondPassSteps] || IMG_PASS2_SIGMAS_BY_STEPS[3],
    }};
    g[CS.sampler2] = { class_type: "SamplerCustomAdvanced", inputs: {
      noise: [CS.noise, 0], guider: [CS.guider2, 0], sampler: [CS.sampSel2, 0],
      sigmas: [CS.sigmas2, 0], latent_image: [CS.concatAV, 0],
    }};
    decodeSamples = [CS.sampler2, 0];
  }
  g[CS.decode] = { class_type: "VAEDecode", inputs: { samples: decodeSamples, vae: [CS.vaeV, 0] } };
  let images = [CS.decode, 0];

  if (deblur && deblur !== "none") {
    if (!has(avail, "TJ_RTXDeblur")) throw new Error("RTX Deblur (TJ_RTXDeblur) is not installed.");
    g[CS.deblur] = { class_type: "TJ_RTXDeblur", inputs: { images, strength: deblur } };
    images = [CS.deblur, 0];
  }
  if (rtx) {
    if (!has(avail, "RTXVideoSuperResolution")) throw new Error("RTXVideoSuperResolution is not installed.");
    const r = buildRtxNode(g, { crop: CS.rtxCrop, rtx: CS.rtx }, images, rtx, width, height);
    images = r.images;
    if (rtxSupersample) {
      g[CS.rtxDown] = { class_type: "ImageScale", inputs: { image: images, upscale_method: "lanczos", width, height, crop: "center" } };
      images = [CS.rtxDown, 0];
    }
  }

  // No audio track — a character sheet has no dialogue to carry, and VHS_VideoCombine's
  // audio input is optional.
  if (has(avail, "VHS_VideoCombine")) {
    g[CS.save] = { class_type: "VHS_VideoCombine", inputs: {
      images, frame_rate: FPS, loop_count: 0, filename_prefix: filenamePrefix,
      format: "video/nvenc_h264-mp4", pingpong: false, save_output: true,
    }};
  } else {
    g[CS.video] = { class_type: "CreateVideo", inputs: { images, fps: FPS } };
    g[CS.save] = { class_type: "SaveVideo", inputs: { video: [CS.video, 0], filename_prefix: filenamePrefix, format: "auto", codec: "auto" } };
  }
  return { graph: g, saveNode: CS.save };
}

const CSG = {
  load: "CSG:load", ref: "CSG:ref", refResize: "CSG:ref_resize",
  frame: (i) => `CSG:frame_${i}`,
  frameSave: (i) => `CSG:frame_save_${i}`,
  batch: "CSG:batch", grid: "CSG:grid", scaleMax: "CSG:scale_max", save: "CSG:save",
};

/**
 * Assemble (or re-assemble) the sheet image from an already-rendered Character Sheet
 * video — the reference photo as cell 0, then one frame per index in `frameIndices` (8 by
 * default) as cells 1-N, in a 3-column grid. Cheap and fast: no H3 model touched.
 *
 * @param opts.videoFile    the raw sheet video, already in ComfyUI's input/
 * @param opts.refImage     the reference photo, already in ComfyUI's input/ (cell 0)
 * @param opts.frameIndices up to 8 frame numbers (0-based) into the video
 * @param opts.cellWidth/cellHeight the render resolution every cell is padded/scaled to
 * @param opts.maxDimension final ImageScaleToMaxDimension cap (default 2048, matches the
 *                          reference workflow's own SheetMaxSize)
 * @param opts.saveEachFrames when true, also SaveImage each of the 8 picked frames on
 *                          their own (reference workflow's own "Save Each Frames")
 * @param opts.folder/opts.stem/opts.filenamePrefix
 */
export function buildCharacterSheetGridGraph(opts, avail) {
  const { videoFile, refImage, frameIndices, cellWidth, cellHeight, maxDimension = 2048,
          saveEachFrames = false, framesFilenamePrefix, filenamePrefix } = opts;
  const indices = (frameIndices && frameIndices.length ? frameIndices : CHARSHEET_DEFAULT_FRAME_INDICES).slice(0, 8);
  for (const n of ["BatchImagesNode", "ImageGrid", "ImageScaleToMaxDimension"]) {
    if (!has(avail, n)) throw new Error(`${n} is not installed.`);
  }
  const g = {};

  g[CSG.load] = { class_type: "VHS_LoadVideo", inputs: {
    video: videoFile, force_rate: 0, custom_width: 0, custom_height: 0,
    frame_load_cap: 0, skip_first_frames: 0, select_every_nth: 1,
  }};
  g[CSG.ref] = { class_type: "LoadImage", inputs: { image: refImage } };
  g[CSG.refResize] = { class_type: "ImageScale", inputs: {
    image: [CSG.ref, 0], upscale_method: "lanczos", width: cellWidth, height: cellHeight, crop: "center",
  }};

  const batchInputs = { "images.image0": [CSG.refResize, 0] };
  indices.forEach((idx, i) => {
    g[CSG.frame(i)] = { class_type: "ImageFromBatch", inputs: { batch_index: idx, length: 1, image: [CSG.load, 0] } };
    batchInputs[`images.image${i + 1}`] = [CSG.frame(i), 0];
    if (saveEachFrames) {
      g[CSG.frameSave(i)] = { class_type: "SaveImage", inputs: {
        filename_prefix: `${framesFilenamePrefix || filenamePrefix}_shot${i + 1}`, images: [CSG.frame(i), 0],
      }};
    }
  });
  g[CSG.batch] = { class_type: "BatchImagesNode", inputs: batchInputs };
  g[CSG.grid] = { class_type: "ImageGrid", inputs: {
    columns: 3, cell_width: cellWidth, cell_height: cellHeight, padding: 8, images: [CSG.batch, 0],
  }};
  g[CSG.scaleMax] = { class_type: "ImageScaleToMaxDimension", inputs: {
    upscale_method: "area", largest_size: maxDimension, image: [CSG.grid, 0],
  }};
  g[CSG.save] = { class_type: "SaveImage", inputs: { filename_prefix: filenamePrefix, images: [CSG.scaleMax, 0] } };
  return { graph: g, saveNode: CSG.save };
}
