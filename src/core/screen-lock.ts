import { log } from "./logger";

interface CameraTarget {
  x: number;
  y: number;
  scale: number;
}

class ScreenLock {
  private readonly reasons = new Set<string>();
  private target: CameraTarget | null = null;
  private origPan: ((view?: unknown) => unknown) | null = null;
  private origAnimatePan: ((view?: unknown) => unknown) | null = null;
  private mode: "contain" | "cover" = "contain";
  private readonly onResize = (): void => this.refit();

  isLocked(): boolean {
    return this.reasons.size > 0;
  }

  lock(reason: string, mode: "contain" | "cover" = "contain"): void {
    const wasEmpty = this.reasons.size === 0;
    this.mode = mode;
    this.reasons.add(reason);
    if (wasEmpty) this.apply();
    else this.refit();
  }

  unlock(reason: string): void {
    if (!this.reasons.delete(reason)) return;
    if (this.reasons.size === 0) this.release();
  }

  clear(): void {
    this.reasons.clear();
    this.release();
  }

  private computeFit(): CameraTarget | null {
    const c: any = canvas;
    const d = c?.dimensions;
    if (!d) return null;
    const screen = c.app?.renderer?.screen ?? { width: window.innerWidth, height: window.innerHeight };
    const sw = d.sceneWidth || d.width;
    const sh = d.sceneHeight || d.height;
    if (!sw || !sh) return null;
    const ratioW = screen.width / sw;
    const ratioH = screen.height / sh;
    const scale = this.mode === "cover" ? Math.max(ratioW, ratioH) : Math.min(ratioW, ratioH);
    const x = (d.sceneX ?? 0) + sw / 2;
    const y = (d.sceneY ?? 0) + sh / 2;
    return { x, y, scale };
  }

  private apply(): void {
    const c: any = canvas;
    if (!c?.ready) return;
    const target = this.computeFit();
    if (!target) return;
    this.target = target;

    if (!this.origPan) {
      this.origPan = c.pan;
      this.origAnimatePan = c.animatePan;
      c.pan = (_view?: unknown) => this.origPan!.call(c, this.target);
      c.animatePan = (_view?: unknown) => this.origAnimatePan!.call(c, this.target);
      window.addEventListener("resize", this.onResize);
    }

    try {
      this.origAnimatePan!.call(c, { ...target, duration: 600 });
    } catch (error) {
      log.debug("Screen lock initial pan failed", error);
    }
  }

  private refit(): void {
    if (!this.isLocked() || !this.origPan) return;
    const c: any = canvas;
    const target = this.computeFit();
    if (!target) return;
    this.target = target;
    try {
      this.origPan.call(c, this.target);
    } catch (error) {
      log.debug("Screen lock refit failed", error);
    }
  }

  private release(): void {
    const c: any = canvas;
    if (this.origPan && c) {
      c.pan = this.origPan;
      c.animatePan = this.origAnimatePan;
    }
    this.origPan = null;
    this.origAnimatePan = null;
    this.target = null;
    window.removeEventListener("resize", this.onResize);
  }
}

export const screenLock = new ScreenLock();
