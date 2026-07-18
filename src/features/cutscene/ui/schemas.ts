import type { FieldDef } from "../../puzzle/ui/fields";
import type { CutsceneStep } from "../model";

export interface StepSchema {
  type: string;
  label: string;
  icon: string;
  special?: "fx";
  fields: FieldDef[];
}

const CHARACTER_ACTIONS = [
  { value: "show", label: "Show (instant)" },
  { value: "enter", label: "Enter" },
  { value: "move", label: "Move" },
  { value: "exit", label: "Exit" },
  { value: "bob", label: "Bob" },
  { value: "shake", label: "Shake" },
  { value: "nod", label: "Nod" },
  { value: "pose", label: "Pose (swap image)" },
  { value: "dissolve", label: "Dissolve (smoke away)" },
];

export const STEP_SCHEMAS: Record<string, StepSchema> = {
  background: {
    type: "background",
    label: "Background",
    icon: "fa-solid fa-image",
    fields: [
      { key: "image", label: "Image", type: "file", default: "", picker: "image" },
      { key: "depth", label: "Parallax depth", type: "number", default: 1, min: 0, max: 3, step: 0.1 },
    ],
  },
  character: {
    type: "character",
    label: "Character",
    icon: "fa-solid fa-person",
    fields: [
      { key: "id", label: "Character id", type: "text", default: "" },
      { key: "action", label: "Action", type: "select", default: "enter", options: CHARACTER_ACTIONS },
      { key: "image", label: "Image", type: "file", default: "", picker: "image" },
      { key: "x", label: "X (0-1)", type: "number", default: 0.5, min: 0, max: 1, step: 0.01 },
      { key: "y", label: "Y (0-1)", type: "number", default: 0.94, min: 0, max: 1, step: 0.01 },
      { key: "scale", label: "Scale", type: "number", default: 1, min: 0.1, max: 3, step: 0.05 },
      { key: "flip", label: "Flip", type: "checkbox", default: false },
      {
        key: "from",
        label: "Enter/exit from",
        type: "select",
        default: "fade",
        options: [
          { value: "fade", label: "Fade" },
          { value: "left", label: "Left" },
          { value: "right", label: "Right" },
          { value: "up", label: "Up" },
        ],
      },
      {
        key: "idle",
        label: "Idle",
        type: "select",
        default: "breathe",
        options: [
          { value: "breathe", label: "Breathe" },
          { value: "sway", label: "Sway" },
          { value: "float", label: "Float (ethereal)" },
          { value: "none", label: "None" },
        ],
      },
      { key: "glow", label: "Glow color (aura)", type: "color", default: "" },
      { key: "echo", label: "Smoke echo", type: "checkbox", default: false },
      { key: "duration", label: "Duration (ms)", type: "number", default: 600, min: 0, step: 50 },
    ],
  },
  dialogue: {
    type: "dialogue",
    label: "Dialogue",
    icon: "fa-solid fa-comment",
    fields: [
      { key: "speaker", label: "Speaker", type: "text", default: "" },
      { key: "text", label: "Text", type: "text", default: "" },
      { key: "portrait", label: "Portrait", type: "file", default: "", picker: "image" },
      { key: "hold", label: "Hold ms (0 = auto)", type: "number", default: 0, min: 0, step: 100 },
    ],
  },
  wait: {
    type: "wait",
    label: "Wait",
    icon: "fa-solid fa-hourglass-half",
    fields: [{ key: "ms", label: "Duration (ms)", type: "number", default: 800, min: 0, step: 50 }],
  },
  fx: {
    type: "fx",
    label: "FX (sequence)",
    icon: "fa-solid fa-wand-magic-sparkles",
    special: "fx",
    fields: [],
  },
  sound: {
    type: "sound",
    label: "Sound",
    icon: "fa-solid fa-volume-high",
    fields: [
      { key: "src", label: "Sound path", type: "file", default: "", picker: "audio" },
      { key: "volume", label: "Volume (0-1)", type: "number", default: 1, min: 0, max: 1, step: 0.05 },
    ],
  },
  filter: {
    type: "filter",
    label: "Filter (per layer)",
    icon: "fa-solid fa-palette",
    fields: [
      {
        key: "target",
        label: "Target",
        type: "select",
        default: "background",
        options: [
          { value: "background", label: "Background" },
          { value: "characters", label: "Characters" },
          { value: "all", label: "All" },
        ],
      },
      {
        key: "filter",
        label: "Filter",
        type: "select",
        default: "grayscale",
        options: [
          { value: "none", label: "None" },
          { value: "grayscale", label: "Grayscale" },
          { value: "sepia", label: "Sepia" },
          { value: "blur", label: "Blur" },
          { value: "dim", label: "Dim" },
          { value: "bright", label: "Bright" },
          { value: "contrast", label: "Contrast" },
          { value: "invert", label: "Invert" },
        ],
      },
      { key: "duration", label: "Fade (ms)", type: "number", default: 600, min: 0, step: 50 },
    ],
  },
  clearChars: { type: "clearChars", label: "Clear characters", icon: "fa-solid fa-users-slash", fields: [] },
  end: { type: "end", label: "End", icon: "fa-solid fa-flag-checkered", fields: [] },
};

export const STEP_ORDER = [
  "background",
  "character",
  "dialogue",
  "wait",
  "fx",
  "sound",
  "filter",
  "clearChars",
  "end",
];

export function createStep(type: string): CutsceneStep {
  const schema = STEP_SCHEMAS[type];
  const step: Record<string, unknown> = { type };
  for (const field of schema?.fields ?? []) step[field.key] = field.default;
  if (schema?.special === "fx") step.steps = [];
  return step as CutsceneStep;
}
