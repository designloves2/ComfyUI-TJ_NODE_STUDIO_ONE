# CrispVAE - removed in v1.103.1

User's order (2027-01-02): remove CrispVAE completely. It was the default MiniMax H3 video decoder in v1.103.0 only.

## Why, so nobody adds it again untested

CrispVAE (dheeai/ComfyUI-H3-CrispVAE v0.3.0, `minimax_h3_crispvae_int8_convrot.safetensors`) works in 256 px windows shifted by
128 px and leaves horizontal lines every 128 px. Its model card says "reduced, not removed". The same latents were decoded with
both decoders; the number is the line strength at the 128 px rows, 1.0 = no line:

| Clips | CrispVAE | Official Video VAE |
|---|---|---|
| 16 clips, base / Singularity 1.3 / PRISM, AnyFlow2 4 steps and Pika 6 steps | 1.07-1.68 | 0.93-1.26 |
| 3 clips, Split Sigma Pika 6+1, the same three models | 1.69-1.86 | 1.10-1.22 |

Higher in all 19. INT8 or plain PyTorch, the model and the turbo LoRA make no difference. If a later version claims to fix it,
measure Split Sigma clips with wide plain clothes first and look at the frames.

## What to remove in the web app and Canvers

Everything the CrispVAE port added, back to the state before it:

1. Graph: `decodeVideo` goes, the 5 places write `{ class_type: "VAEDecode", inputs: { samples, vae } }` again.
   **The server has no `TJH3VideoDecode` node any more**, a graph that still contains it fails.
2. State key `videoDecoder`, config key `video_decoder` (the server no longer returns it; a saved leftover is ignored).
3. Settings > H3 Model: one field `Video VAE` next to `Audio VAE`, with every file of `vaes`; no CrispVAE status line.
4. `TJH3VideoDecode` / `MiniMaxH3CrispVAELoader` in availability lists, and the RunningHub conversion to `VAEDecode`.
5. Installer entry and the texts in README, manual and credits.

Fixes made on the way that have nothing to do with CrispVAE stay (for example the web installer loop that follows COUNT).

Done (2027-01-02): web v0.69.2; Canvers v2.70.1 (its releases never contained CrispVAE).
