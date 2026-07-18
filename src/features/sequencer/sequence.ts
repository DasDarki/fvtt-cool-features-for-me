import { log } from "../../core/logger";
import type { EffectStep } from "./effects/effect";
import { createShake, type ShakeOptions } from "./effects/shake";
import {
  createBlur,
  createFilter,
  type BlurOptions,
  type CustomFilterOptions,
} from "./effects/filter";
import { createColorGrade, type ColorGradeOptions } from "./effects/color";
import { createRipple, type RippleOptions } from "./effects/ripple";
import { createSound, type SoundOptions } from "./effects/sound";
import { createVignette, type VignetteOptions } from "./effects/vignette";
import { createCinematicBars, type CinematicBarsOptions } from "./effects/cinematic";
import {
  createFilmGrain,
  createGlitch,
  createWarp,
  createEcho,
  createPixelate,
  createInk,
  createMelt,
  type FilmGrainOptions,
  type GlitchOptions,
  type WarpOptions,
  type EchoOptions,
  type PixelateOptions,
  type InkOptions,
  type MeltOptions,
} from "./effects/shader";
import { wait } from "./util/animate";
import { SequencePlayback } from "./playback";
import { playbackManager } from "./playback-manager";

export interface PlayOptions {
  name?: string;
}

export class Sequence {
  private readonly steps: EffectStep[] = [];
  private lastStep: EffectStep | null = null;

  shake(options?: ShakeOptions): this {
    return this.push(createShake(options));
  }

  blur(options?: BlurOptions): this {
    return this.push(createBlur(options));
  }

  filter(filter: unknown, options?: CustomFilterOptions): this {
    return this.push(createFilter(filter, options));
  }

  colorGrade(options?: ColorGradeOptions): this {
    return this.push(createColorGrade(options));
  }

  grayscale(options?: Omit<ColorGradeOptions, "preset">): this {
    return this.push(createColorGrade({ ...options, preset: "grayscale" }));
  }

  tint(color: number | string, options?: Omit<ColorGradeOptions, "preset" | "tint">): this {
    return this.push(createColorGrade({ ...options, preset: "tint", tint: color }));
  }

  milky(options?: Omit<ColorGradeOptions, "preset">): this {
    return this.push(createColorGrade({ ...options, preset: "milky" }));
  }

  ripple(options?: RippleOptions): this {
    return this.push(createRipple(options));
  }

  vignette(options?: VignetteOptions): this {
    return this.push(createVignette(options));
  }

  cinematicBars(options?: CinematicBarsOptions): this {
    return this.push(createCinematicBars(options));
  }

  letterbox(options?: CinematicBarsOptions): this {
    return this.push(createCinematicBars(options));
  }

  filmGrain(options?: FilmGrainOptions): this {
    return this.push(createFilmGrain(options));
  }

  glitch(options?: GlitchOptions): this {
    return this.push(createGlitch(options));
  }

  warp(options?: WarpOptions): this {
    return this.push(createWarp(options));
  }

  echo(options?: EchoOptions): this {
    return this.push(createEcho(options));
  }

  pixelate(options?: PixelateOptions): this {
    return this.push(createPixelate(options));
  }

  ink(options?: InkOptions): this {
    return this.push(createInk(options));
  }

  melt(options?: MeltOptions): this {
    return this.push(createMelt(options));
  }

  sound(src: string, options?: SoundOptions): this {
    return this.push(createSound(src, options));
  }

  wait(ms: number): this {
    return this.push({
      kind: "wait",
      delay: 0,
      waitUntilFinished: true,
      execute: ({ signal }) => wait(ms, signal),
    });
  }

  delay(ms: number): this {
    if (this.lastStep) this.lastStep.delay = ms;
    return this;
  }

  waitUntilFinished(value = true): this {
    if (this.lastStep) this.lastStep.waitUntilFinished = value;
    return this;
  }

  async(): this {
    return this.waitUntilFinished(false);
  }

  play(options: PlayOptions = {}): SequencePlayback {
    const controller = new AbortController();
    const finished = this.run(controller.signal);
    const playback = new SequencePlayback(options.name, controller, finished);
    playbackManager.add(playback);
    return playback;
  }

  private async run(signal: AbortSignal): Promise<void> {
    const running: Array<Promise<void>> = [];
    for (const step of this.steps) {
      if (signal.aborted) break;
      if (step.delay > 0) await wait(step.delay, signal);
      if (signal.aborted) break;
      try {
        const result = Promise.resolve(step.execute({ signal }));
        if (step.waitUntilFinished) await result;
        else running.push(result.catch((error) => this.reportError(step, error)));
      } catch (error) {
        this.reportError(step, error);
      }
    }
    await Promise.allSettled(running);
  }

  private reportError(step: EffectStep, error: unknown): void {
    log.error(`Sequence step "${step.kind}" failed`, error);
  }

  private push(step: EffectStep): this {
    this.steps.push(step);
    this.lastStep = step;
    return this;
  }
}
