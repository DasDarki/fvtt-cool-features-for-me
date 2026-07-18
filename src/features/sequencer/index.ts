import { i18nKey } from "../../core/constants";
import type { Feature } from "../../core/feature";
import { controlHub } from "../../core/controls";
import { Sequence } from "./sequence";
import { SequencerEditor } from "./editor/sequencer-editor";
import { SequenceFlowEditor } from "./flow/flow-editor";
import { playbackManager } from "./playback-manager";
import {
  broadcastSteps,
  broadcastStop,
  registerSequenceBroadcast,
  type RawStep,
} from "./broadcast";
import type { PlayOptions } from "./sequence";

export class SequencerFeature implements Feature {
  readonly id = "sequencer";
  readonly title = i18nKey("features", "sequencer", "title");

  private editor: any = null;
  private flowEditor: any = null;

  onReady(): void {
    registerSequenceBroadcast();
    controlHub.register({
      name: "cffm-sequencer-editor",
      title: i18nKey("editor", "title"),
      icon: "fa-solid fa-wand-magic-sparkles",
      order: 10,
      visible: game.user?.isGM ?? true,
      onChange: () => void this.openEditor(),
    });
    controlHub.register({
      name: "cffm-flow-editor",
      title: i18nKey("flowEditor", "title"),
      icon: "fa-solid fa-diagram-project",
      order: 11,
      visible: game.user?.isGM ?? true,
      onChange: () => void this.openFlowEditor(),
    });
  }

  buildApi(): Record<string, unknown> {
    return {
      Sequence,
      SequencerEditor,
      SequenceFlowEditor,
      sequence: (): Sequence => new Sequence(),
      openEditor: (): unknown => this.openEditor(),
      openFlowEditor: (): unknown => this.openFlowEditor(),
      stop: (name: string): number => playbackManager.stop(name),
      stopAll: (): void => playbackManager.stopAll(),
      playing: (): string[] => playbackManager.playing(),
      broadcast: (steps: RawStep[], options?: PlayOptions): void => broadcastSteps(steps, options ?? {}),
      broadcastStop: (name?: string): void => broadcastStop(name),
    };
  }

  openEditor(): unknown {
    this.editor ??= new SequencerEditor();
    this.editor.render(true);
    return this.editor;
  }

  openFlowEditor(): unknown {
    this.flowEditor ??= new SequenceFlowEditor();
    this.flowEditor.render(true);
    return this.flowEditor;
  }

}

export { Sequence } from "./sequence";
export { SequencerEditor } from "./editor/sequencer-editor";
export { SequenceFlowEditor } from "./flow/flow-editor";
