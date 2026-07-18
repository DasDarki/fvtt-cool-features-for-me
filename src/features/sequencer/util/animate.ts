export function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    let id = 0;
    const done = (): void => {
      window.clearTimeout(id);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    id = window.setTimeout(done, Math.max(0, ms));
    signal?.addEventListener("abort", done, { once: true });
  });
}

export function untilAborted(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    signal.addEventListener("abort", () => resolve(), { once: true });
  });
}

export type Easing = (t: number) => number;

export const easings = {
  linear: (t: number): number => t,
  easeIn: (t: number): number => t * t,
  easeOut: (t: number): number => 1 - (1 - t) * (1 - t),
  easeInOut: (t: number): number => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
} satisfies Record<string, Easing>;

export function animate(
  duration: number,
  onUpdate: (progress: number) => void,
  easing: Easing = easings.linear,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    if (duration <= 0) {
      onUpdate(1);
      resolve();
      return;
    }
    const start = performance.now();
    let raf = 0;
    const finish = (): void => {
      cancelAnimationFrame(raf);
      signal?.removeEventListener("abort", finish);
      resolve();
    };
    const tick = (now: number): void => {
      if (signal?.aborted) {
        finish();
        return;
      }
      const raw = Math.min((now - start) / duration, 1);
      onUpdate(easing(raw));
      if (raw < 1) raf = requestAnimationFrame(tick);
      else finish();
    };
    raf = requestAnimationFrame(tick);
    signal?.addEventListener("abort", finish, { once: true });
  });
}

export function animateLoop(
  onUpdate: (elapsed: number) => void,
  signal: AbortSignal,
): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const start = performance.now();
    let raf = 0;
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
      onUpdate(now - start);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    signal.addEventListener("abort", finish, { once: true });
  });
}
