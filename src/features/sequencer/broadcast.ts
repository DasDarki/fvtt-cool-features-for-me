import { socketBus } from "../../core/socket";
import { buildSequence, type EditorStep } from "./editor/step-defs";
import { playbackManager } from "./playback-manager";
import type { SequencePlayback } from "./playback";
import type { PlayOptions } from "./sequence";

export interface RawStep {
  uid?: string;
  type: string;
  params?: Record<string, unknown>;
  async?: boolean;
}

function normalize(steps: RawStep[]): EditorStep[] {
  return steps.map((step, index) => ({
    uid: String(step.uid ?? `b-${index}`),
    type: String(step.type),
    params: (step.params as Record<string, string | number | boolean>) ?? {},
    async: Boolean(step.async),
  }));
}

export function playSteps(steps: RawStep[], options: PlayOptions = {}): SequencePlayback {
  return buildSequence(normalize(steps)).play(options);
}

export function broadcastSteps(steps: RawStep[], options: PlayOptions = {}): void {
  socketBus.emit("cffm.playSequence", { steps, options });
  playSteps(steps, options);
}

export function broadcastStop(name?: string): void {
  socketBus.emit("cffm.stopSequence", { name });
  if (name) playbackManager.stop(name);
  else playbackManager.stopAll();
}

export function registerSequenceBroadcast(): void {
  socketBus.on("cffm.playSequence", (payload: any) =>
    playSteps((payload?.steps as RawStep[]) ?? [], payload?.options ?? {}),
  );
  socketBus.on("cffm.stopSequence", (payload: any) => {
    const name = payload?.name;
    if (name) playbackManager.stop(String(name));
    else playbackManager.stopAll();
  });
}
