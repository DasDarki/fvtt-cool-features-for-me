import type { EffectStep, EffectContext } from "./effect";
import { animate, wait, untilAborted } from "../util/animate";

export type FilterTarget = "stage" | "environment";

export function resolveFilterTarget(target: FilterTarget): any {
  if (target === "environment") return canvas?.environment ?? canvas?.stage;
  return canvas?.stage;
}

export function attachFilter(target: any, filter: unknown): void {
  target.filters = [...(target.filters ?? []), filter];
}

export function detachFilter(target: any, filter: unknown): void {
  target.filters = (target.filters ?? []).filter((f: unknown) => f !== filter);
}

export interface BlurOptions {
  duration?: number;
  strength?: number;
  fadeIn?: number;
  fadeOut?: number;
  infinite?: boolean;
  target?: FilterTarget;
}

export function createBlur(options: BlurOptions = {}): EffectStep {
  const duration = options.duration ?? 1000;
  const strength = options.strength ?? 8;
  const fadeIn = options.fadeIn ?? 200;
  const fadeOut = options.fadeOut ?? 200;
  const infinite = options.infinite ?? false;

  return {
    kind: "blur",
    delay: 0,
    waitUntilFinished: true,
    async execute({ signal }: EffectContext): Promise<void> {
      const target = resolveFilterTarget(options.target ?? "stage");
      if (!target || typeof PIXI === "undefined") return;

      const filter = new PIXI.BlurFilter(0);
      attachFilter(target, filter);
      const hold = Math.max(0, duration - fadeIn - fadeOut);

      try {
        await animate(fadeIn, (t) => (filter.blur = strength * t), undefined, signal);
        if (infinite) await untilAborted(signal);
        else await wait(hold, signal);
        await animate(fadeOut, (t) => (filter.blur = strength * (1 - t)));
      } finally {
        detachFilter(target, filter);
        filter.destroy?.();
      }
    },
  };
}

export interface CustomFilterOptions {
  duration?: number;
  infinite?: boolean;
  target?: FilterTarget;
}

export function createFilter(filter: unknown, options: CustomFilterOptions = {}): EffectStep {
  const duration = options.duration ?? 1000;
  const infinite = options.infinite ?? false;

  return {
    kind: "filter",
    delay: 0,
    waitUntilFinished: true,
    async execute({ signal }: EffectContext): Promise<void> {
      const target = resolveFilterTarget(options.target ?? "stage");
      if (!target) return;

      attachFilter(target, filter);
      try {
        if (infinite) await untilAborted(signal);
        else await wait(duration, signal);
      } finally {
        detachFilter(target, filter);
      }
    },
  };
}
