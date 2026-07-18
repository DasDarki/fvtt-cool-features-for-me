import type { EffectStep, EffectContext } from "./effect";
import { animate, wait, untilAborted } from "../util/animate";
import {
  resolveFilterTarget,
  attachFilter,
  detachFilter,
  type FilterTarget,
} from "./filter";

export type ColorPreset = "grayscale" | "sepia" | "negative" | "tint" | "milky";

export interface ColorGradeOptions {
  preset?: ColorPreset;
  tint?: number | string;
  intensity?: number;
  brightness?: number;
  duration?: number;
  fadeIn?: number;
  fadeOut?: number;
  infinite?: boolean;
  target?: FilterTarget;
}

function toColorNumber(color: number | string | undefined, fallback = 0xff0000): number {
  if (typeof color === "number") return color;
  if (typeof color === "string") {
    const foundryColor = foundry?.utils?.Color?.from?.(color);
    if (foundryColor != null) {
      const value = Number(foundryColor.valueOf?.() ?? foundryColor);
      if (Number.isFinite(value)) return value;
    }
    const hex = color.replace(/^#/, "");
    const expanded = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
    const parsed = Number.parseInt(expanded, 16);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return fallback;
}

function applyPreset(
  filter: any,
  preset: ColorPreset,
  tint: number | string | undefined,
  brightness: number,
): void {
  switch (preset) {
    case "sepia":
      filter.sepia?.(false);
      break;
    case "negative":
      filter.negative?.(false);
      break;
    case "milky": {
      const s = 0.35;
      const lr = 0.2126;
      const lg = 0.7152;
      const lb = 0.0722;
      const lift = 0.12;
      filter.matrix = [
        lr * (1 - s) + s, lg * (1 - s), lb * (1 - s), 0, lift,
        lr * (1 - s), lg * (1 - s) + s, lb * (1 - s), 0, lift,
        lr * (1 - s), lg * (1 - s), lb * (1 - s) + s, 0, lift,
        0, 0, 0, 1, 0,
      ];
      break;
    }
    case "tint": {
      const color = toColorNumber(tint);
      if (typeof filter.tint === "function") {
        filter.tint(color, false);
      } else {
        const r = ((color >> 16) & 0xff) / 255;
        const g = ((color >> 8) & 0xff) / 255;
        const b = (color & 0xff) / 255;
        filter.matrix = [r, 0, 0, 0, 0, 0, g, 0, 0, 0, 0, 0, b, 0, 0, 0, 0, 0, 1, 0];
      }
      break;
    }
    case "grayscale":
    default: {
      const d = brightness;
      const lr = 0.2126 * d;
      const lg = 0.7152 * d;
      const lb = 0.0722 * d;
      filter.matrix = [
        lr, lg, lb, 0, 0,
        lr, lg, lb, 0, 0,
        lr, lg, lb, 0, 0,
        0, 0, 0, 1, 0,
      ];
      return;
    }
  }
  if (brightness !== 1 && typeof filter.brightness === "function") filter.brightness(brightness, true);
}

export function createColorGrade(options: ColorGradeOptions = {}): EffectStep {
  const preset = options.preset ?? "grayscale";
  const intensity = options.intensity ?? 1;
  const brightness = options.brightness ?? 1;
  const duration = options.duration ?? 1000;
  const fadeIn = options.fadeIn ?? 200;
  const fadeOut = options.fadeOut ?? 200;
  const infinite = options.infinite ?? false;

  return {
    kind: "colorGrade",
    delay: 0,
    waitUntilFinished: true,
    async execute({ signal }: EffectContext): Promise<void> {
      const target = resolveFilterTarget(options.target ?? "stage");
      if (!target || typeof PIXI === "undefined") return;

      const filter = new PIXI.ColorMatrixFilter();
      applyPreset(filter, preset, options.tint, brightness);
      filter.alpha = 0;
      attachFilter(target, filter);
      const hold = Math.max(0, duration - fadeIn - fadeOut);

      try {
        await animate(fadeIn, (t) => (filter.alpha = intensity * t), undefined, signal);
        if (infinite) await untilAborted(signal);
        else await wait(hold, signal);
        await animate(fadeOut, (t) => (filter.alpha = intensity * (1 - t)));
      } finally {
        detachFilter(target, filter);
        filter.destroy?.();
      }
    },
  };
}
