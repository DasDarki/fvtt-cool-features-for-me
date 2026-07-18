import { MODULE_ID } from "../../core/constants";
import { log } from "../../core/logger";

const ApplicationV2Base: any = foundry.applications.api.ApplicationV2;

function coolApi(): any {
  return (globalThis as any).CoolFX ?? game.modules.get(MODULE_ID)?.api;
}

interface LauncherEntry {
  action: string;
  icon: string;
  label: string;
  hint: string;
  run: (api: any) => void;
}

const ENTRIES: LauncherEntry[] = [
  {
    action: "openSequencer",
    icon: "fa-solid fa-wand-magic-sparkles",
    label: "Sequencer Editor",
    hint: "Author screen FX and sound sequences.",
    run: (api) => api?.openEditor?.(),
  },
  {
    action: "openFlow",
    icon: "fa-solid fa-diagram-project",
    label: "Sequence Flow Editor",
    hint: "Visual node flow for sequences.",
    run: (api) => api?.openFlowEditor?.(),
  },
  {
    action: "openPuzzleManager",
    icon: "fa-solid fa-puzzle-piece",
    label: "Puzzle Manager",
    hint: "Create and manage in-scene puzzles.",
    run: (api) => api?.puzzles?.openManager?.(),
  },
  {
    action: "openPuzzleControl",
    icon: "fa-solid fa-sliders",
    label: "Puzzle Control Panel",
    hint: "Live control of active puzzles.",
    run: (api) => api?.puzzles?.openControlPanel?.(),
  },
  {
    action: "openCutscene",
    icon: "fa-solid fa-film",
    label: "Cutscene Editor",
    hint: "Build living visual-novel scenes.",
    run: (api) => api?.cutscene?.openEditor?.(),
  },
  {
    action: "openDsl",
    icon: "fa-solid fa-code",
    label: "Script Editor (DSL)",
    hint: "Write puzzles, sequences and cutscenes as text.",
    run: (api) => api?.dsl?.openEditor?.(),
  },
];

function makeActions(): Record<string, (this: any) => void> {
  const actions: Record<string, (this: any) => void> = {};
  for (const entry of ENTRIES) {
    actions[entry.action] = function (this: any): void {
      try {
        entry.run(coolApi());
      } catch (error) {
        log.error(`Launcher entry "${entry.action}" failed`, error);
      }
    };
  }
  return actions;
}

export class CffmLauncher extends ApplicationV2Base {
  static DEFAULT_OPTIONS = {
    id: "cffm-launcher",
    tag: "div",
    classes: ["cool-features-for-me", "cffm-launcher"],
    window: {
      title: "cool-features-for-me.launcher.title",
      icon: "fa-solid fa-rocket",
    },
    position: { width: 420, height: "auto" as const },
    actions: makeActions(),
  };

  async _prepareContext(_options: unknown): Promise<object> {
    return {};
  }

  async _renderHTML(_context: unknown, _options: unknown): Promise<string> {
    const buttons = ENTRIES.map(
      (entry) => `<button type="button" class="cffm-launcher-btn" data-action="${entry.action}">
        <i class="${entry.icon}"></i>
        <span class="cffm-launcher-text">
          <span class="cffm-launcher-label">${entry.label}</span>
          <span class="cffm-launcher-hint">${entry.hint}</span>
        </span>
      </button>`,
    ).join("");
    return `<div class="cffm-launcher-body">${buttons}</div>`;
  }

  _replaceHTML(result: string, content: HTMLElement, _options: unknown): void {
    content.innerHTML = result;
  }
}
