import { i18nKey } from "../../core/constants";
import type { Feature } from "../../core/feature";
import { socketBus } from "../../core/socket";
import { screenLock } from "../../core/screen-lock";
import { controlHub } from "../../core/controls";
import { CutscenePlayer } from "./player";
import { CutsceneStage } from "./stage";
import { CutsceneStore } from "./store";
import { CutsceneEditor } from "./ui/editor";
import type { PropOptions } from "./stage";
import type { CutsceneDef, CharacterOptions, CharacterAction } from "./model";

type StageCommand =
  | { op: "transparent"; on: boolean }
  | { op: "char"; id: string; options: CharacterOptions }
  | { op: "anim"; id: string; action: CharacterAction; options?: Record<string, unknown> }
  | { op: "prop"; id: string; options: PropOptions }
  | { op: "propMove"; id: string; options?: Record<string, unknown> }
  | { op: "propHide"; id: string; options?: Record<string, unknown> }
  | { op: "dialogue"; speaker?: string; text: string; portrait?: string }
  | { op: "hideDialogue" }
  | { op: "filter"; target: string; filter: string; duration?: number }
  | { op: "veilTo"; color?: string; duration?: number }
  | { op: "veilFrom"; duration?: number }
  | { op: "clear" }
  | { op: "destroy" };

async function applyStageCommand(stage: CutsceneStage, cmd: StageCommand): Promise<void> {
  switch (cmd.op) {
    case "transparent":
      stage.setTransparent(cmd.on);
      break;
    case "char":
      stage.addCharacter(cmd.id, cmd.options ?? {});
      break;
    case "anim":
      await stage.animateCharacter(cmd.id, cmd.action, cmd.options ?? {});
      break;
    case "prop":
      stage.showProp(cmd.id, cmd.options ?? {});
      break;
    case "propMove":
      await stage.moveProp(cmd.id, cmd.options ?? {});
      break;
    case "propHide":
      await stage.hideProp(cmd.id, cmd.options ?? {});
      break;
    case "dialogue":
      stage.setDialogue(cmd.speaker, cmd.text, cmd.portrait);
      break;
    case "hideDialogue":
      stage.hideDialogue();
      break;
    case "filter":
      stage.setFilter(cmd.target, cmd.filter, cmd.duration ?? 600);
      break;
    case "veilTo":
      await stage.fadeVeil(cmd.color ?? "#000000", cmd.duration ?? 1200);
      break;
    case "veilFrom":
      await stage.unfadeVeil(cmd.duration ?? 1200);
      break;
    case "clear":
      stage.clearChars();
      break;
    case "destroy":
      stage.destroy();
      break;
  }
}

export class CutsceneFeature implements Feature {
  readonly id = "cutscene";
  readonly title = i18nKey("features", "cutscene", "title");

  private readonly player = new CutscenePlayer();
  private readonly store = new CutsceneStore();
  private editor: any = null;

  registerSettings(): void {
    this.store.registerSettings();
  }

  onReady(): void {
    socketBus.on("cffm.cutscene", (payload: any) => {
      if (payload?.def) void this.player.play(payload.def);
    });
    socketBus.on("cffm.cutsceneStop", () => this.player.stop());
    socketBus.on("cffm.cutsceneCmd", (payload: any) => {
      if (payload?.cmd) void applyStageCommand(this.player.stage, payload.cmd as StageCommand);
    });
    socketBus.on("cffm.screenLock", (payload: any) => {
      if (payload?.op === "lock") screenLock.lock(String(payload.reason ?? "cutscene"), payload.mode ?? "contain");
      else if (payload?.op === "unlock") screenLock.unlock(String(payload.reason ?? "cutscene"));
    });

    controlHub.register({
      name: "cffm-cutscene-editor",
      title: i18nKey("cutsceneEditor", "title"),
      icon: "fa-solid fa-film",
      order: 30,
      visible: game.user?.isGM ?? true,
      onChange: () => void this.openEditor(),
    });
  }

  buildApi(): Record<string, unknown> {
    return {
      cutscene: {
        player: this.player,
        stage: this.player.stage,
        store: this.store,
        play: (def: CutsceneDef): void => this.play(def),
        playId: (id: string): void => {
          const def = this.store.get(id);
          if (def) this.play(def);
        },
        stop: (): void => this.stopAll(),
        demo: (): CutsceneDef => demoCutscene(),
        list: (): CutsceneDef[] => this.store.list(),
        get: (id: string): CutsceneDef | undefined => this.store.get(id),
        openEditor: (id?: string): unknown => this.openEditor(id),
        cmd: (cmd: StageCommand): Promise<void> => this.command(cmd),
        passthrough: (on = true): Promise<void> => this.command({ op: "transparent", on }),
        showChar: (id: string, options: CharacterOptions = {}): Promise<void> =>
          this.command({ op: "char", id, options }),
        moveChar: (id: string, options: Record<string, unknown> = {}): Promise<void> =>
          this.command({ op: "anim", id, action: "move", options }),
        dissolveChar: (id: string, options: Record<string, unknown> = {}): Promise<void> =>
          this.command({ op: "anim", id, action: "dissolve", options }),
        animChar: (id: string, action: CharacterAction, options: Record<string, unknown> = {}): Promise<void> =>
          this.command({ op: "anim", id, action, options }),
        showProp: (id: string, options: PropOptions = {}): Promise<void> =>
          this.command({ op: "prop", id, options }),
        moveProp: (id: string, options: Record<string, unknown> = {}): Promise<void> =>
          this.command({ op: "propMove", id, options }),
        hideProp: (id: string, options: Record<string, unknown> = {}): Promise<void> =>
          this.command({ op: "propHide", id, options }),
        say: (speaker: string, text: string, portrait?: string): Promise<void> =>
          this.command({ op: "dialogue", speaker, text, portrait }),
        hideSay: (): Promise<void> => this.command({ op: "hideDialogue" }),
        fadeToBlack: (opts: { color?: string; duration?: number } = {}): Promise<void> =>
          this.command({ op: "veilTo", color: opts.color, duration: opts.duration }),
        fadeFromBlack: (opts: { duration?: number } = {}): Promise<void> =>
          this.command({ op: "veilFrom", duration: opts.duration }),
        lockScreen: (reason = "cutscene", mode: "contain" | "cover" = "contain"): void =>
          this.lockScreen(reason, mode),
        unlockScreen: (reason = "cutscene"): void => this.unlockScreen(reason),
        sleep: (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms)),
        clearStage: (): Promise<void> => this.command({ op: "destroy" }),
      },
    };
  }

  command(cmd: StageCommand): Promise<void> {
    socketBus.emit("cffm.cutsceneCmd", { cmd });
    return applyStageCommand(this.player.stage, cmd);
  }

  lockScreen(reason: string, mode: "contain" | "cover" = "contain"): void {
    socketBus.emit("cffm.screenLock", { op: "lock", reason, mode });
    screenLock.lock(reason, mode);
  }

  unlockScreen(reason: string): void {
    socketBus.emit("cffm.screenLock", { op: "unlock", reason });
    screenLock.unlock(reason);
  }

  play(def: CutsceneDef): void {
    socketBus.emit("cffm.cutscene", { def });
    void this.player.play(def);
  }

  openEditor(id?: string): unknown {
    if (this.editor?.rendered) void this.editor.close();
    this.editor = new CutsceneEditor(this.store, {
      cutsceneId: id,
      preview: (def) => void this.player.play(def),
    });
    this.editor.render(true);
    return this.editor;
  }

  private stopAll(): void {
    socketBus.emit("cffm.cutsceneStop", {});
    this.player.stop();
  }
}

function demoCutscene(): CutsceneDef {
  return {
    id: "cffm-cutscene-demo",
    name: "Demo Cutscene",
    steps: [
      { type: "background", layers: [{ image: "", depth: 1 }] },
      { type: "character", id: "hero", action: "enter", from: "left", x: 0.32, y: 0.96, scale: 1 },
      { type: "dialogue", speaker: "Hero", text: "So… this is where the ritual takes place." },
      { type: "character", id: "villain", action: "enter", from: "right", x: 0.68, y: 0.96, flip: true },
      { type: "filter", target: "background", filter: "grayscale", duration: 900 },
      { type: "dialogue", speaker: "Villain", text: "You are too late, wanderer." },
      { type: "character", id: "villain", action: "shake" },
      { type: "fx", steps: [{ type: "shake", params: { intensity: 10, duration: 400 } }] },
      { type: "dialogue", speaker: "Hero", text: "We'll see about that." },
      { type: "character", id: "hero", action: "nod" },
      { type: "character", id: "villain", action: "exit", from: "right" },
      { type: "end" },
    ],
  };
}

export { CutscenePlayer } from "./player";
export { CutsceneStage } from "./stage";
export type * from "./model";
