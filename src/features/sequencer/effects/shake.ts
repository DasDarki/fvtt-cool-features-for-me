import type { EffectStep } from "./effect";

export interface ShakeOptions {
  duration?: number;
  intensity?: number;
  fadeOut?: boolean;
  frequency?: number;
  loop?: boolean;
  target?: "board" | "interface";
}

export function createShake(options: ShakeOptions = {}): EffectStep {
  const duration = options.duration ?? 500;
  const intensity = options.intensity ?? 6;
  const fadeOut = options.fadeOut ?? true;
  const loop = options.loop ?? false;
  const frequency = Math.max(1, options.frequency ?? 30);
  const interval = 1000 / frequency;
  const smoothing = Math.min(0.6, 0.08 + frequency * 0.006);
  const selector = options.target === "interface" ? "#interface" : "#board";

  return {
    kind: "shake",
    delay: 0,
    waitUntilFinished: true,
    async execute({ signal }): Promise<void> {
      const element = document.querySelector<HTMLElement>(selector);
      if (!element) return;

      const previousTransform = element.style.transform;
      const previousWillChange = element.style.willChange;
      element.style.willChange = "transform";

      await new Promise<void>((resolve) => {
        const start = performance.now();
        let raf = 0;
        let currentX = 0;
        let currentY = 0;
        let targetX = 0;
        let targetY = 0;
        let lastRetarget = -Infinity;

        const finish = (): void => {
          cancelAnimationFrame(raf);
          signal.removeEventListener("abort", finish);
          resolve();
        };

        const tick = (now: number): void => {
          if (signal.aborted) {
            finish();
            return;
          }
          const elapsed = now - start;
          const progress = duration > 0 ? elapsed / duration : 1;
          if (!loop && progress >= 1) {
            finish();
            return;
          }
          const amplitude = loop ? intensity : fadeOut ? intensity * (1 - Math.min(progress, 1)) : intensity;
          if (elapsed - lastRetarget >= interval) {
            targetX = (Math.random() * 2 - 1) * amplitude;
            targetY = (Math.random() * 2 - 1) * amplitude;
            lastRetarget = elapsed;
          }
          currentX += (targetX - currentX) * smoothing;
          currentY += (targetY - currentY) * smoothing;
          element.style.transform = `translate(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px)`;
          raf = requestAnimationFrame(tick);
        };

        raf = requestAnimationFrame(tick);
        signal.addEventListener("abort", finish, { once: true });
      });

      element.style.transform = previousTransform;
      element.style.willChange = previousWillChange;
    },
  };
}
