import type { EffectStep } from "./effect";
import { animate, wait, untilAborted, easings } from "../util/animate";

export interface CinematicBarsOptions {
  size?: number;
  duration?: number;
  slide?: number;
  color?: string;
  infinite?: boolean;
}

export function createCinematicBars(options: CinematicBarsOptions = {}): EffectStep {
  const size = options.size ?? 0.12;
  const duration = options.duration ?? 3000;
  const slide = options.slide ?? 500;
  const color = options.color ?? "#000000";
  const infinite = options.infinite ?? false;

  return {
    kind: "cinematicBars",
    delay: 0,
    waitUntilFinished: true,
    async execute({ signal }): Promise<void> {
      const height = size <= 1 ? Math.round(window.innerHeight * size) : size;

      const container = document.createElement("div");
      container.className = "cffm-cinematic-bars";
      const top = document.createElement("div");
      const bottom = document.createElement("div");
      top.className = "cffm-cinematic-bar cffm-cinematic-top";
      bottom.className = "cffm-cinematic-bar cffm-cinematic-bottom";
      top.style.background = color;
      bottom.style.background = color;
      container.append(top, bottom);
      document.body.appendChild(container);

      const setHeight = (value: number): void => {
        top.style.height = `${value}px`;
        bottom.style.height = `${value}px`;
      };

      try {
        await animate(slide, (t) => setHeight(height * t), easings.easeOut, signal);
        if (infinite) await untilAborted(signal);
        else await wait(Math.max(0, duration - slide * 2), signal);
        await animate(slide, (t) => setHeight(height * (1 - t)), easings.easeIn);
      } finally {
        container.remove();
      }
    },
  };
}
