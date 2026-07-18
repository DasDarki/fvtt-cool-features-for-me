import { i18nKey } from "../../core/constants";
import type { Feature } from "../../core/feature";
import { controlHub } from "../../core/controls";
import type { PuzzleDef, PuzzleRuntimeState } from "./model";
import { PuzzleRegistries } from "./registries";
import { PuzzleEngine } from "./engine";
import { PuzzleStore } from "./store";
import { PuzzleService } from "./service";
import { PuzzlePanel } from "./ui/puzzle-panel";
import { PuzzleManager } from "./ui/puzzle-manager";
import { PuzzleEditor } from "./ui/puzzle-editor";
import { PuzzleControlPanel } from "./ui/control-panel";
import { registerScene } from "./scene";
import { registerRegionBehavior } from "./region";
import type { ElementType, ElementInteraction } from "./elements";
import type { ConditionType } from "./conditions";
import type { ActionType } from "./actions";

export class PuzzleFeature implements Feature {
  readonly id = "puzzle";
  readonly title = i18nKey("features", "puzzle", "title");

  readonly registries = new PuzzleRegistries();
  readonly store = new PuzzleStore();
  readonly service = new PuzzleService(this.registries, this.store);

  private readonly panels = new Map<string, any>();
  private manager: any = null;
  private editor: any = null;
  private controlPanel: any = null;

  registerSettings(): void {
    this.store.registerSettings();
    this.service.registerSettings();
  }

  onInit(): void {
    this.registries.registerBuiltins();
    registerRegionBehavior();
    this.service.registerDef(demoPuzzle());
    this.service.registerDef(traceDemoPuzzle());
    this.service.registerDef(memoryDemoPuzzle());
    this.service.registerDef(gateDemoPuzzle());
  }

  onReady(): void {
    this.service.registerSocket((puzzleId) => this.openPanel(puzzleId));
    registerScene({
      openPanel: (puzzleId) => this.openPanel(puzzleId),
      pickupLoot: (noteUuid) => void this.service.pickupLoot(noteUuid),
    });
    controlHub.register({
      name: "cffm-puzzle-manager",
      title: i18nKey("puzzleManager", "title"),
      icon: "fa-solid fa-puzzle-piece",
      order: 20,
      visible: game.user?.isGM ?? true,
      onChange: () => void this.openManager(),
    });
    controlHub.register({
      name: "cffm-puzzle-control",
      title: i18nKey("puzzleControl", "title"),
      icon: "fa-solid fa-sliders",
      order: 21,
      visible: game.user?.isGM ?? true,
      onChange: () => void this.openControlPanel(),
    });
  }

  openPanel(puzzleId: string): unknown {
    let panel = this.panels.get(puzzleId);
    if (!panel) {
      const def = this.service.resolveDef(puzzleId);
      const id = `cffm-puzzle-${puzzleId.replace(/[^a-z0-9]/gi, "-")}`;
      panel = new PuzzlePanel(this.service, puzzleId, { id, window: { title: def?.name ?? "Puzzle" } });
      this.panels.set(puzzleId, panel);
    }
    panel.render(true);
    return panel;
  }

  openManager(): unknown {
    this.manager ??= new PuzzleManager(
      this.service,
      (puzzleId) => this.openPanel(puzzleId),
      (puzzleId) => this.openEditor(puzzleId),
    );
    this.manager.render(true);
    return this.manager;
  }

  openEditor(puzzleId?: string): unknown {
    if (this.editor?.rendered) void this.editor.close();
    this.editor = new PuzzleEditor(this.service, {
      puzzleId,
      onSaved: () => {
        if (this.manager?.rendered) this.manager.render();
      },
    });
    this.editor.render(true);
    return this.editor;
  }

  openControlPanel(): unknown {
    this.controlPanel ??= new PuzzleControlPanel(this.service);
    this.controlPanel.render(true);
    return this.controlPanel;
  }

  buildApi(): Record<string, unknown> {
    return {
      Puzzle: PuzzleEngine,
      puzzles: {
        service: this.service,
        registries: this.registries,
        store: this.store,
        list: (): PuzzleDef[] => this.service.listDefs(),
        createEngine: (def: PuzzleDef, state?: PuzzleRuntimeState): PuzzleEngine =>
          new PuzzleEngine(def, this.registries, state),
        registerElementType: (type: ElementType): void => void this.registries.elements.register(type),
        registerCondition: (type: ConditionType): void => void this.registries.conditions.register(type),
        registerAction: (type: ActionType): void => void this.registries.actions.register(type),
        openPanel: (puzzleId: string): unknown => this.openPanel(puzzleId),
        openManager: (): unknown => this.openManager(),
        openEditor: (puzzleId?: string): unknown => this.openEditor(puzzleId),
        openControlPanel: (): unknown => this.openControlPanel(),
        launch: (puzzleId: string): void => this.service.launch(puzzleId),
        reset: (puzzleId: string): Promise<void> => this.service.reset(puzzleId),
        interact: (
          puzzleId: string,
          elementId: string,
          interaction: ElementInteraction,
          actorId?: string,
        ): Promise<void> => this.service.interact(puzzleId, elementId, interaction, actorId),
        pickupLoot: (noteUuid: string, actorId?: string): Promise<void> =>
          this.service.pickupLoot(noteUuid, actorId),
        setGlobal: (name: string, value: unknown): Promise<void> =>
          this.service.setGlobalValue(name, value as any),
        getGlobals: (): Record<string, unknown> => this.service.getGlobals(),
        save: (def: PuzzleDef): Promise<void> => this.service.saveDef(def),
        demo: (): PuzzleEngine => new PuzzleEngine(demoPuzzle(), this.registries),
      },
    };
  }

}

function demoPuzzle(): PuzzleDef {
  return {
    id: "cffm-demo",
    name: "Demo Puzzle",
    description: "Pull the lever and socket the sun rune to solve.",
    elements: [
      { id: "lever", type: "switch", label: "Ancient Lever", config: {} },
      {
        id: "socket",
        type: "socket",
        label: "Rune Socket",
        config: { accepts: ["sun", "moon", "star"], correct: "sun" },
      },
    ],
    rules: [
      {
        id: "solve",
        once: true,
        condition: {
          type: "allOf",
          children: [
            { type: "elementState", params: { elementId: "lever", equals: true } },
            { type: "elementsCorrect", params: { elementIds: ["socket"] } },
          ],
        },
        actions: [
          {
            type: "playSequence",
            params: {
              steps: [
                { type: "shake", params: { intensity: 10, duration: 400 } },
                { type: "colorGrade", params: { preset: "tint", tint: "#aa0000", duration: 1500 } },
              ],
            },
          },
          { type: "notify", params: { message: "The puzzle is solved!", type: "info" } },
          { type: "setSolved" },
        ],
      },
    ],
  };
}

function traceDemoPuzzle(): PuzzleDef {
  return {
    id: "cffm-trace-demo",
    name: "Trace Demo",
    description: "Draw the correct path across the runes: bottom-left → centre → top-right.",
    elements: [
      {
        id: "sigil",
        type: "lineTrace",
        label: "Rune Sigil",
        config: { rows: 3, cols: 3, path: [3, 7, 2] },
      },
    ],
    rules: [
      {
        id: "solve",
        once: true,
        condition: { type: "elementsCorrect", params: { elementIds: ["sigil"] } },
        actions: [
          {
            type: "playSequence",
            params: { steps: [{ type: "shake", params: { intensity: 8, duration: 400 } }] },
          },
          { type: "notify", params: { message: "The sigil is complete!", type: "info" } },
          { type: "setSolved" },
        ],
      },
    ],
  };
}

function memoryDemoPuzzle(): PuzzleDef {
  return {
    id: "cffm-memory-demo",
    name: "Memory Demo",
    description: "Flip the runes and match all the pairs.",
    elements: [
      {
        id: "cards",
        type: "memory",
        label: "Rune Table",
        config: { cols: 4, cards: ["☀", "☾", "★", "✦", "★", "☀", "✦", "☾"] },
      },
    ],
    rules: [
      {
        id: "solve",
        once: true,
        condition: { type: "elementsCorrect", params: { elementIds: ["cards"] } },
        actions: [
          {
            type: "playSequence",
            params: { steps: [{ type: "colorGrade", params: { preset: "tint", tint: "#33cc66", duration: 1200 } }] },
          },
          { type: "notify", params: { message: "All pairs matched!", type: "info" } },
          { type: "setSolved" },
        ],
      },
    ],
  };
}

function gateDemoPuzzle(): PuzzleDef {
  return {
    id: "cffm-gate-demo",
    name: "Gate Demo",
    description: "Pass the Arcana check AND solve the Demo Puzzle to open the gate.",
    elements: [
      {
        id: "lock",
        type: "check",
        label: "Arcane Lock",
        config: { formula: "1d20", dc: 12, label: "Arcana" },
      },
    ],
    rules: [
      {
        id: "open",
        once: true,
        condition: {
          type: "allOf",
          children: [
            { type: "elementsCorrect", params: { elementIds: ["lock"] } },
            { type: "puzzleSolved", params: { puzzleId: "cffm-demo" } },
          ],
        },
        actions: [
          {
            type: "playSequence",
            params: { steps: [{ type: "cinematicBars", params: { duration: 2500 } }] },
          },
          { type: "notify", params: { message: "The gate opens!", type: "info" } },
          { type: "setSolved" },
        ],
      },
    ],
  };
}

export { PuzzleEngine } from "./engine";
export { PuzzleRegistries } from "./registries";
export { PuzzleStore } from "./store";
export { PuzzleService } from "./service";
export type * from "./model";
