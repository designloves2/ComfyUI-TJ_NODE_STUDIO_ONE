// codecopsd.js — CodecOPSD (codec-guided token pruning for MiniMax H3, separate pack ComfyUI-CodecOPSD): an on / off
// layer of Reference (REF2VA) video. On: the reference conditioning node is replaced by the pack's encoder, which leaves
// out reference tokens that repeat, and the pack's LoRA is added after the turbo LoRA in both Split Sigma stages.
//   state.codecOpsd = { on, lora, strength }
// On by default wherever it can run; it is left out until its LoRA is picked. Off changes nothing in the graph. Local only. The pack / LoRA are for non-commercial use and not bundled.
export const CODEC_NODES = ["CodecOPSDRef2VAEncode", "CodecOPSDLoRA"];
export const codecOf = (state) => {
  const c = { on: true, strength: 1, ...(state?.codecOpsd || {}) };
  return { ...c, lora: c.lora || state?.codecLora || "" };
};
export const codecAvailable = (avail) => CODEC_NODES.every(n => !!avail?.[n]);
/** AnyFlow2 has only 3 LOW steps, so CodecOPSD saves time there with the Tiled upscaler only (measured 2026-12-22: tile 65 → 50 s;
 *  normal upscaler 607 → 602 s). Returns why it is off, or "". */
export const codecBlocked = (state) => state.turboMode === "anyflow2" && !(state.hiresFinish && state.hiresUpscaler === "tiled")
  ? "with AnyFlow2 it saves time only with Split Sigma + H3 Latent Upscale Tiled (TJ)" : "";
export const codecActive = (state, avail) => state.generationMode === "reference" && codecOf(state).on && !!codecOf(state).lora && codecAvailable(avail) && !codecBlocked(state);

export function addCodecLora(g, state, id, model) {
  const c = codecOf(state);
  g[id] = { class_type: "CodecOPSDLoRA", inputs: { model, lora_name: c.lora, strength: Number(c.strength) || 1 } };
  return [id, 0];
}

// Swaps every core reference node of the graph. Returns true while Asset Library nodes (which hide their files) remain.
export function swapCodecEncode(g) {
  let left = false;
  for (const node of Object.values(g)) {
    if (node.class_type === "TJ_H3Reference") left = true;
    if (node.class_type !== "MiniMaxH3ReferenceToVideo") continue;
    const { ref_image_size, ...inputs } = node.inputs;
    node.class_type = "CodecOPSDRef2VAEncode";
    node.inputs = { ...inputs, codec_pruning: "default", drop_rate: 66, vlm_drop: true,
      picture_size: "Adjusted (CodecOPSD)", video_size: "Adjusted (CodecOPSD)", vlm_precision: "bf16" };
  }
  return left;
}

// Asset Library references: the server turns them into plain files + the core node first.
export async function expandForCodec(graph) {
  const r = await fetch("/tj_studio_one/runninghub/expand", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ graph }) });
  const d = await r.json();
  if (!d.ok) throw new Error(`CodecOPSD: could not read the Asset Library references — ${d.error || r.status}`);
  if (swapCodecEncode(d.graph)) throw new Error("CodecOPSD: the Asset Library references could not be converted.");
  return d.graph;
}
