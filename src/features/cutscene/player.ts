import { log } from "../../core/logger";
import { wait } from "../sequencer/util/animate";
import { playSteps, type RawStep } from "../sequencer/broadcast";
import { CutsceneStage } from "./stage";
import type { CutsceneDef, CutsceneStep, CharacterAction } from "./model";

const ANIMATE_ACTIONS = new Set<CharacterAction>([
  "exit",
  "move",
  "bob",
  "shake",
  "nod",
  "pose",
  "dissolve",
]);

function autoHold(text: string): number {
  return Math.min(7000, 1200 + text.length * 35);
}

export class CutscenePlayer {
  readonly stage = new CutsceneStage();
  private controller: AbortController | null = null;

  isPlaying(): boolean {
    return this.controller != null && !this.controller.signal.aborted;
  }

  async play(def: CutsceneDef): Promise<void> {
    this.stop();
    const controller = new AbortController();
    this.controller = controller;
    const signal = controller.signal;
    this.stage.ensure();

    try {
      for (const step of def.steps ?? []) {
        if (signal.aborted) return;
        await this.runStep(step, signal);
      }
      if (!signal.aborted) {
        await wait(700, signal);
        this.stage.destroy();
      }
    } catch (error) {
      log.error("Cutscene playback failed", error);
    } finally {
      if (this.controller === controller) this.controller = null;
    }
  }

  stop(): void {
    this.controller?.abort();
    this.controller = null;
    this.stage.destroy();
  }

  private async runStep(step: CutsceneStep, signal: AbortSignal): Promise<void> {
    const s = step as Record<string, any>;
    switch (step.type) {
      case "background": {
        const layers = Array.isArray(s.layers)
          ? s.layers
          : s.image
            ? [{ image: String(s.image), depth: 1 }]
            : [];
        this.stage.setBackground(layers);
        break;
      }
      case "character": {
        const id = String(s.id ?? "");
        if (!id) break;
        const action = s.action as CharacterAction | undefined;
        const opts = {
          image: s.image,
          x: s.x,
          y: s.y,
          scale: s.scale,
          flip: s.flip,
          idle: s.idle,
          glow: s.glow,
          echo: s.echo,
        };
        if (action === "enter") {
          this.stage.addCharacter(id, opts);
          await this.stage.animateCharacter(id, "enter", s);
        } else if (action && ANIMATE_ACTIONS.has(action)) {
          await this.stage.animateCharacter(id, action, s);
        } else {
          this.stage.addCharacter(id, opts);
        }
        break;
      }
      case "dialogue": {
        const text = String(s.text ?? "");
        this.stage.setDialogue(s.speaker, text, s.portrait);
        await wait(s.hold ? Number(s.hold) : autoHold(text), signal);
        break;
      }
      case "wait":
        await wait(Number(s.ms ?? 500), signal);
        break;
      case "fx":
        playSteps((s.steps as RawStep[]) ?? [], {});
        break;
      case "sound": {
        const helper = foundry?.audio?.AudioHelper ?? (globalThis as any).AudioHelper;
        helper?.play?.({ src: String(s.src ?? ""), volume: Number(s.volume ?? 1), autoplay: true }, false);
        break;
      }
      case "filter":
        this.stage.setFilter(
          String(s.target ?? "background"),
          String(s.filter ?? "none"),
          Number(s.duration ?? 600),
        );
        break;
      case "clearChars":
        this.stage.clearChars();
        break;
      case "end":
        this.stage.hideDialogue();
        await wait(300, signal);
        this.stage.destroy();
        break;
    }
  }
}
