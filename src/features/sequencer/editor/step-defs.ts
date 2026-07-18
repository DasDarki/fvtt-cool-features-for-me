import { Sequence } from "../sequence";

export type FieldType = "number" | "text" | "checkbox" | "select" | "color" | "file";

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  default: string | number | boolean;
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
  step?: number;
  picker?: string;
}

export interface StepDef {
  type: string;
  label: string;
  icon: string;
  method: string;
  fields: FieldDef[];
}

const filterTargets = [
  { value: "stage", label: "Whole canvas" },
  { value: "environment", label: "Environment" },
];

export const STEP_DEFS: Record<string, StepDef> = {
  shake: {
    type: "shake",
    label: "Shake",
    icon: "fa-solid fa-arrows-left-right",
    method: "shake",
    fields: [
      { key: "intensity", label: "Intensity (px)", type: "number", default: 6, min: 0, step: 1 },
      { key: "frequency", label: "Frequency (slow ↔ fast)", type: "number", default: 30, min: 1, step: 1 },
      { key: "duration", label: "Duration (ms)", type: "number", default: 500, min: 0, step: 50 },
      { key: "fadeOut", label: "Fade out", type: "checkbox", default: true },
      { key: "loop", label: "Loop (until stopped)", type: "checkbox", default: false },
      {
        key: "target",
        label: "Target",
        type: "select",
        default: "board",
        options: [
          { value: "board", label: "Canvas" },
          { value: "interface", label: "Interface" },
        ],
      },
    ],
  },
  blur: {
    type: "blur",
    label: "Blur",
    icon: "fa-solid fa-droplet-slash",
    method: "blur",
    fields: [
      { key: "strength", label: "Strength", type: "number", default: 8, min: 0, step: 1 },
      { key: "duration", label: "Duration (ms)", type: "number", default: 1000, min: 0, step: 50 },
      { key: "fadeIn", label: "Fade in (ms)", type: "number", default: 200, min: 0, step: 50 },
      { key: "fadeOut", label: "Fade out (ms)", type: "number", default: 200, min: 0, step: 50 },
      { key: "infinite", label: "Hold until stopped", type: "checkbox", default: false },
      { key: "target", label: "Target", type: "select", default: "stage", options: filterTargets },
    ],
  },
  colorGrade: {
    type: "colorGrade",
    label: "Color grade",
    icon: "fa-solid fa-palette",
    method: "colorGrade",
    fields: [
      {
        key: "preset",
        label: "Preset",
        type: "select",
        default: "grayscale",
        options: [
          { value: "grayscale", label: "Grayscale" },
          { value: "tint", label: "Tint" },
          { value: "sepia", label: "Sepia" },
          { value: "negative", label: "Negative" },
          { value: "milky", label: "Milky / hazy" },
        ],
      },
      { key: "tint", label: "Tint color", type: "color", default: "#ff0000" },
      { key: "intensity", label: "Intensity (0-1)", type: "number", default: 1, min: 0, max: 1, step: 0.05 },
      { key: "brightness", label: "Brightness (1 = normal)", type: "number", default: 1, min: 0, max: 2, step: 0.05 },
      { key: "duration", label: "Duration (ms)", type: "number", default: 1000, min: 0, step: 50 },
      { key: "fadeIn", label: "Fade in (ms)", type: "number", default: 200, min: 0, step: 50 },
      { key: "fadeOut", label: "Fade out (ms)", type: "number", default: 200, min: 0, step: 50 },
      { key: "infinite", label: "Hold until stopped", type: "checkbox", default: false },
      { key: "target", label: "Target", type: "select", default: "stage", options: filterTargets },
    ],
  },
  ripple: {
    type: "ripple",
    label: "Ripple",
    icon: "fa-solid fa-water",
    method: "ripple",
    fields: [
      { key: "amplitude", label: "Amplitude (0-1)", type: "number", default: 0.03, min: 0, max: 0.3, step: 0.005 },
      { key: "wavelength", label: "Wavelength (0-1)", type: "number", default: 0.1, min: 0.01, max: 0.5, step: 0.01 },
      { key: "speed", label: "Speed (0-1/frame)", type: "number", default: 1.2, min: 0.1, max: 3, step: 0.1 },
      { key: "duration", label: "Duration (ms)", type: "number", default: 1200, min: 0, step: 50 },
      { key: "centerX", label: "Center X (0-1)", type: "number", default: 0.5, min: 0, max: 1, step: 0.05 },
      { key: "centerY", label: "Center Y (0-1)", type: "number", default: 0.5, min: 0, max: 1, step: 0.05 },
      { key: "loop", label: "Loop (until stopped)", type: "checkbox", default: false },
      { key: "target", label: "Target", type: "select", default: "stage", options: filterTargets },
    ],
  },
  sound: {
    type: "sound",
    label: "Sound",
    icon: "fa-solid fa-volume-high",
    method: "sound",
    fields: [
      { key: "src", label: "Sound path", type: "file", default: "", picker: "audio" },
      { key: "volume", label: "Volume (0-1)", type: "number", default: 1, min: 0, max: 1, step: 0.05 },
      { key: "loop", label: "Loop", type: "checkbox", default: false },
      { key: "wait", label: "Wait for end", type: "checkbox", default: false },
    ],
  },
  warp: {
    type: "warp",
    label: "Warp",
    icon: "fa-solid fa-wind",
    method: "warp",
    fields: [
      { key: "amplitude", label: "Amplitude (px)", type: "number", default: 12, min: 0, step: 1 },
      { key: "frequency", label: "Frequency", type: "number", default: 8, min: 0, step: 0.5 },
      { key: "speed", label: "Speed", type: "number", default: 2, min: 0, step: 0.5 },
      { key: "duration", label: "Duration (ms)", type: "number", default: 1500, min: 0, step: 50 },
      { key: "fadeIn", label: "Fade in (ms)", type: "number", default: 300, min: 0, step: 50 },
      { key: "fadeOut", label: "Fade out (ms)", type: "number", default: 300, min: 0, step: 50 },
      { key: "infinite", label: "Hold until stopped", type: "checkbox", default: false },
      { key: "target", label: "Target", type: "select", default: "stage", options: filterTargets },
    ],
  },
  echo: {
    type: "echo",
    label: "Echo / RGB layers",
    icon: "fa-solid fa-clone",
    method: "echo",
    fields: [
      {
        key: "mode",
        label: "Mode",
        type: "select",
        default: "mono",
        options: [
          { value: "mono", label: "Mono ghost" },
          { value: "rgb", label: "RGB split" },
          { value: "rainbow", label: "Rainbow" },
        ],
      },
      { key: "layers", label: "Layers (1-6)", type: "number", default: 1, min: 1, max: 6, step: 1 },
      { key: "amplitude", label: "Amplitude (px)", type: "number", default: 14, min: 0, step: 1 },
      { key: "speed", label: "Speed", type: "number", default: 3, min: 0, step: 0.5 },
      { key: "ghost", label: "Ghost opacity", type: "number", default: 0.5, min: 0, max: 1, step: 0.05 },
      { key: "spread", label: "Spread", type: "number", default: 1, min: 0, max: 3, step: 0.1 },
      {
        key: "blend",
        label: "Blend",
        type: "select",
        default: "auto",
        options: [
          { value: "auto", label: "Auto" },
          { value: "add", label: "Add" },
          { value: "replace", label: "Replace" },
        ],
      },
      { key: "duration", label: "Duration (ms)", type: "number", default: 1500, min: 0, step: 50 },
      { key: "fadeIn", label: "Fade in (ms)", type: "number", default: 300, min: 0, step: 50 },
      { key: "fadeOut", label: "Fade out (ms)", type: "number", default: 300, min: 0, step: 50 },
      { key: "infinite", label: "Hold until stopped", type: "checkbox", default: false },
      { key: "target", label: "Target", type: "select", default: "stage", options: filterTargets },
    ],
  },
  glitch: {
    type: "glitch",
    label: "Glitch",
    icon: "fa-solid fa-bolt",
    method: "glitch",
    fields: [
      { key: "intensity", label: "Intensity", type: "number", default: 0.08, min: 0, max: 1, step: 0.01 },
      { key: "colorOffset", label: "RGB split (px)", type: "number", default: 6, min: 0, step: 1 },
      { key: "duration", label: "Duration (ms)", type: "number", default: 1200, min: 0, step: 50 },
      { key: "fadeIn", label: "Fade in (ms)", type: "number", default: 200, min: 0, step: 50 },
      { key: "fadeOut", label: "Fade out (ms)", type: "number", default: 200, min: 0, step: 50 },
      { key: "infinite", label: "Hold until stopped", type: "checkbox", default: false },
      { key: "target", label: "Target", type: "select", default: "stage", options: filterTargets },
    ],
  },
  filmGrain: {
    type: "filmGrain",
    label: "Film grain",
    icon: "fa-solid fa-film",
    method: "filmGrain",
    fields: [
      { key: "amount", label: "Grain amount", type: "number", default: 0.12, min: 0, max: 1, step: 0.01 },
      { key: "scanlines", label: "Scanlines", type: "number", default: 0.15, min: 0, max: 1, step: 0.01 },
      { key: "duration", label: "Duration (ms)", type: "number", default: 1500, min: 0, step: 50 },
      { key: "fadeIn", label: "Fade in (ms)", type: "number", default: 300, min: 0, step: 50 },
      { key: "fadeOut", label: "Fade out (ms)", type: "number", default: 300, min: 0, step: 50 },
      { key: "infinite", label: "Hold until stopped", type: "checkbox", default: false },
      { key: "target", label: "Target", type: "select", default: "stage", options: filterTargets },
    ],
  },
  pixelate: {
    type: "pixelate",
    label: "Pixelate",
    icon: "fa-solid fa-border-all",
    method: "pixelate",
    fields: [
      { key: "pixel", label: "Block size (px)", type: "number", default: 8, min: 1, step: 1 },
      { key: "duration", label: "Duration (ms)", type: "number", default: 1500, min: 0, step: 50 },
      { key: "fadeIn", label: "Fade in (ms)", type: "number", default: 300, min: 0, step: 50 },
      { key: "fadeOut", label: "Fade out (ms)", type: "number", default: 300, min: 0, step: 50 },
      { key: "infinite", label: "Hold until stopped", type: "checkbox", default: false },
      { key: "target", label: "Target", type: "select", default: "stage", options: filterTargets },
    ],
  },
  ink: {
    type: "ink",
    label: "Ink wash",
    icon: "fa-solid fa-droplet",
    method: "ink",
    fields: [
      { key: "color", label: "Ink color", type: "color", default: "#0a0512" },
      { key: "drip", label: "Drip amount", type: "number", default: 0.35, min: 0, max: 1, step: 0.05 },
      { key: "duration", label: "Duration (ms)", type: "number", default: 1800, min: 0, step: 50 },
      { key: "fadeIn", label: "Run-down (ms)", type: "number", default: 700, min: 0, step: 50 },
      { key: "fadeOut", label: "Recede (ms)", type: "number", default: 700, min: 0, step: 50 },
      { key: "infinite", label: "Hold until stopped", type: "checkbox", default: false },
      { key: "target", label: "Target", type: "select", default: "stage", options: filterTargets },
    ],
  },
  melt: {
    type: "melt",
    label: "Melt / flow away",
    icon: "fa-solid fa-water",
    method: "melt",
    fields: [
      { key: "color", label: "Reveal color", type: "color", default: "#000000" },
      { key: "drip", label: "Drip amount", type: "number", default: 0.35, min: 0, max: 1, step: 0.05 },
      { key: "duration", label: "Duration (ms)", type: "number", default: 1800, min: 0, step: 50 },
      { key: "fadeIn", label: "Melt-down (ms)", type: "number", default: 900, min: 0, step: 50 },
      { key: "fadeOut", label: "Reform (ms)", type: "number", default: 900, min: 0, step: 50 },
      { key: "infinite", label: "Hold until stopped", type: "checkbox", default: false },
      { key: "target", label: "Target", type: "select", default: "stage", options: filterTargets },
    ],
  },
  vignette: {
    type: "vignette",
    label: "Vignette",
    icon: "fa-solid fa-circle-dot",
    method: "vignette",
    fields: [
      { key: "intensity", label: "Edge darkness", type: "number", default: 0.5, min: 0, max: 1, step: 0.05 },
      { key: "radius", label: "Radius", type: "number", default: 0.75, min: 0, max: 1.5, step: 0.05 },
      { key: "softness", label: "Softness", type: "number", default: 0.45, min: 0, max: 1, step: 0.05 },
      { key: "color", label: "Color", type: "color", default: "#000000" },
      { key: "close", label: "Close (eyes shut)", type: "checkbox", default: false },
      { key: "duration", label: "Duration (ms)", type: "number", default: 1500, min: 0, step: 50 },
      { key: "infinite", label: "Hold until stopped", type: "checkbox", default: false },
      { key: "target", label: "Target", type: "select", default: "stage", options: filterTargets },
    ],
  },
  cinematicBars: {
    type: "cinematicBars",
    label: "Cinematic bars",
    icon: "fa-solid fa-clapperboard",
    method: "cinematicBars",
    fields: [
      { key: "size", label: "Bar size (0-1 of height)", type: "number", default: 0.12, min: 0, max: 0.5, step: 0.01 },
      { key: "slide", label: "Slide (ms)", type: "number", default: 500, min: 0, step: 50 },
      { key: "duration", label: "Duration (ms)", type: "number", default: 3000, min: 0, step: 50 },
      { key: "color", label: "Color", type: "color", default: "#000000" },
      { key: "infinite", label: "Hold until stopped", type: "checkbox", default: false },
    ],
  },
  wait: {
    type: "wait",
    label: "Wait",
    icon: "fa-solid fa-hourglass-half",
    method: "wait",
    fields: [{ key: "ms", label: "Duration (ms)", type: "number", default: 500, min: 0, step: 50 }],
  },
};

export const STEP_ORDER = [
  "shake",
  "blur",
  "colorGrade",
  "ripple",
  "warp",
  "echo",
  "glitch",
  "filmGrain",
  "pixelate",
  "ink",
  "melt",
  "vignette",
  "cinematicBars",
  "sound",
  "wait",
];

export type StepParams = Record<string, string | number | boolean>;

export interface EditorStep {
  uid: string;
  type: string;
  params: StepParams;
  async: boolean;
}

let stepCounter = 0;

export function createEditorStep(type: string): EditorStep {
  const def = STEP_DEFS[type];
  const params: StepParams = {};
  for (const field of def.fields) params[field.key] = field.default;
  stepCounter += 1;
  return { uid: `cffm-step-${stepCounter}`, type, params, async: false };
}

export function coerceValue(field: FieldDef, raw: string | boolean): string | number | boolean {
  if (field.type === "number") {
    const value = Number(raw);
    return Number.isFinite(value) ? value : (field.default as number);
  }
  if (field.type === "checkbox") return Boolean(raw);
  return String(raw);
}

function formatValue(value: string | number | boolean): string {
  if (typeof value === "string") return JSON.stringify(value);
  return String(value);
}

function optionsToCode(def: StepDef, step: EditorStep, skip: string[]): string {
  const parts: string[] = [];
  for (const field of def.fields) {
    if (skip.includes(field.key)) continue;
    const value = step.params[field.key];
    if (value === field.default || value === "" || value == null) continue;
    parts.push(`${field.key}: ${formatValue(value)}`);
  }
  return parts.length ? `{ ${parts.join(", ")} }` : "";
}

export function stepToCode(step: EditorStep): string {
  const def = STEP_DEFS[step.type];
  const suffix = step.async ? ".async()" : "";
  if (step.type === "wait") {
    return `.wait(${Number(step.params.ms) || 0})${suffix}`;
  }
  if (step.type === "sound") {
    const src = formatValue(String(step.params.src ?? ""));
    const opts = optionsToCode(def, step, ["src"]);
    return opts ? `.sound(${src}, ${opts})${suffix}` : `.sound(${src})${suffix}`;
  }
  const opts = optionsToCode(def, step, []);
  return `.${def.method}(${opts})${suffix}`;
}

export function sequenceToCode(steps: EditorStep[]): string {
  if (!steps.length) return "new CoolFX.Sequence().play();";
  const lines = steps.map((step) => `  ${stepToCode(step)}`);
  return ["new CoolFX.Sequence()", ...lines, "  .play();"].join("\n");
}

export function buildSequence(steps: EditorStep[]): Sequence {
  const sequence = new Sequence();
  for (const step of steps) {
    const params = step.params as Record<string, any>;
    switch (step.type) {
      case "shake":
        sequence.shake(params);
        break;
      case "blur":
        sequence.blur(params);
        break;
      case "colorGrade":
        sequence.colorGrade(params);
        break;
      case "ripple":
        sequence.ripple(params);
        break;
      case "vignette":
        sequence.vignette(params);
        break;
      case "cinematicBars":
        sequence.cinematicBars(params);
        break;
      case "warp":
        sequence.warp(params);
        break;
      case "echo":
        sequence.echo(params);
        break;
      case "glitch":
        sequence.glitch(params);
        break;
      case "filmGrain":
        sequence.filmGrain(params);
        break;
      case "pixelate":
        sequence.pixelate(params);
        break;
      case "ink":
        sequence.ink(params);
        break;
      case "melt":
        sequence.melt(params);
        break;
      case "sound":
        sequence.sound(String(params.src ?? ""), params);
        break;
      case "wait":
        sequence.wait(Number(params.ms) || 0);
        break;
    }
    if (step.async) sequence.async();
  }
  return sequence;
}
