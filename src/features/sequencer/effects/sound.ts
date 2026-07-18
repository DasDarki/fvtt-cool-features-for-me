import type { EffectStep, EffectContext } from "./effect";
import { wait, untilAborted } from "../util/animate";

export interface SoundOptions {
  volume?: number;
  loop?: boolean;
  duration?: number;
  wait?: boolean;
}

export function createSound(src: string, options: SoundOptions = {}): EffectStep {
  const loop = options.loop ?? false;
  const shouldWait = (options.wait ?? false) || options.duration != null;

  return {
    kind: "sound",
    delay: 0,
    waitUntilFinished: shouldWait,
    async execute({ signal }: EffectContext): Promise<void> {
      const helper = foundry?.audio?.AudioHelper ?? (globalThis as any).AudioHelper;
      if (!helper?.play) return;

      const sound = await helper.play(
        { src, volume: options.volume ?? 1, loop, autoplay: true },
        true,
      );

      if (loop) {
        await untilAborted(signal);
        sound?.stop?.();
        return;
      }

      if (options.duration != null) {
        await wait(options.duration, signal);
      } else if (shouldWait && typeof sound?.duration === "number") {
        await wait(sound.duration * 1000, signal);
      }

      if (signal.aborted) sound?.stop?.();
    },
  };
}
