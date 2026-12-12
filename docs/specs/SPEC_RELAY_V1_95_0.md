# SPEC_RELAY_V1_95_0 — Turbo step settings (web / Canvers)

Port the studio exactly; do not redesign. Source: `git diff v1.94.0 v1.95.0 -- web`.

## Shared turbo (Krea 2, Z-Image, Klein, SDXL, Moss, Qwen 2.1, Qwen 2511) — `web/shared/turbo_lora.js`
- Settings → Turbo LoRA: new number field "Steps with this LoRA" (state `turboSteps`, 0 = 8, 1-100).
- Turbo Mode ON: `steps` (and `editSteps` if it has a value) show and use the turbo count; the earlier values are kept in `stepsBeforeTurbo` and put back when Turbo goes OFF. The left panel redraws on toggle.
- New state keys in every model's defaults: `turboSteps`, `stepsBeforeTurbo`.

## Anima
- Same settings field; its own TURBO switch and graph use `turboSteps || 8` instead of the fixed 8. The label says "Turbo steps / CFG 1".

## Ideogram 4.6 — `web/ideogram46/`
- EDIT always shows the step field like T2I: "Steps" (`editSteps`, 12) or "Steps (Turbo)" (`turboSteps`, 2) while Turbo is on.
- Settings: each Turbo LoRA has its own "Steps with this LoRA" (EDIT `turboSteps`, default 2; T2I `turboStepsT2I`, default 4). Saved in the config as `turbo_steps`, `turbo_steps_t2i` (GET `/ideogram46_one/config` returns them; server already updated).
- The EDIT graph no longer hard-codes 2 steps.

## Checked in the studio
Ideogram EDIT showing 2 with Turbo on; on/off value swap in code; all 9 models mount. No render with these values, Anima's settings field not seen on screen.
