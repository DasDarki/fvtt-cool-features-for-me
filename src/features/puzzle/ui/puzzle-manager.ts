import { log } from "../../../core/logger";
import { PUZZLE_DEFINITIONS_SETTING } from "../store";
import { PUZZLE_STATES_SETTING, type PuzzleService } from "../service";
import type { PuzzleDef } from "../model";

const ApplicationV2Base: any = foundry.applications.api.ApplicationV2;

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export class PuzzleManager extends ApplicationV2Base {
  static DEFAULT_OPTIONS = {
    id: "cffm-puzzle-manager",
    tag: "div",
    classes: ["cool-features-for-me", "cffm-puzzle-manager"],
    window: {
      title: "cool-features-for-me.puzzleManager.title",
      icon: "fa-solid fa-puzzle-piece",
      resizable: true,
    },
    position: { width: 520, height: 560 },
    actions: {
      newPuzzle(this: any): void {
        this._new();
      },
      edit(this: any, _event: Event, target: HTMLElement): void {
        this._edit(target.dataset.id);
      },
      open(this: any, _event: Event, target: HTMLElement): void {
        this._open(target.dataset.id);
      },
      launch(this: any, _event: Event, target: HTMLElement): void {
        this._launch(target.dataset.id);
      },
      reset(this: any, _event: Event, target: HTMLElement): void {
        this._reset(target.dataset.id);
      },
      del(this: any, _event: Event, target: HTMLElement): void {
        this._delete(target.dataset.id);
      },
      playDemo(this: any): void {
        this._open("cffm-demo");
      },
      importJson(this: any): void {
        this._import();
      },
    },
  };

  private readonly service: PuzzleService;
  private readonly openPanel: (puzzleId: string) => void;
  private readonly openEditor: (puzzleId?: string) => void;
  private hookId: number | null = null;

  constructor(
    service: PuzzleService,
    openPanel: (puzzleId: string) => void,
    openEditor: (puzzleId?: string) => void,
    options: object = {},
  ) {
    super(options);
    this.service = service;
    this.openPanel = openPanel;
    this.openEditor = openEditor;
  }

  async _prepareContext(_options: unknown): Promise<object> {
    return {};
  }

  async _renderHTML(_context: unknown, _options: unknown): Promise<string> {
    return this.buildHtml();
  }

  _replaceHTML(result: string, content: HTMLElement, _options: unknown): void {
    content.innerHTML = result;
  }

  _onFirstRender(context: unknown, options: unknown): void {
    super._onFirstRender?.(context, options);
    this.hookId = Hooks.on("updateSetting", (setting: any) => {
      if (setting?.key === PUZZLE_DEFINITIONS_SETTING || setting?.key === PUZZLE_STATES_SETTING) {
        this.render();
      }
    });
  }

  _onClose(options: unknown): void {
    super._onClose?.(options);
    if (this.hookId != null) Hooks.off("updateSetting", this.hookId);
    this.hookId = null;
  }

  private buildHtml(): string {
    const rows = this.service
      .listDefs()
      .map((def) => this.rowHtml(def))
      .join("");

    const list = rows || `<p class="cffm-pm-empty">No puzzles yet. Import one below or play the demo.</p>`;

    return `
      <div class="cffm-pm-body">
        <div class="cffm-pm-toolbar">
          <button type="button" class="cffm-pm-new" data-action="newPuzzle"><i class="fa-solid fa-plus"></i> New puzzle</button>
          <button type="button" data-action="playDemo"><i class="fa-solid fa-flask"></i> Play demo</button>
        </div>
        <div class="cffm-pm-list">${list}</div>
        <div class="cffm-pm-import">
          <label>Import puzzle JSON</label>
          <textarea class="cffm-pm-json" rows="4" placeholder='{ "id": "...", "name": "...", "elements": [], "rules": [] }'></textarea>
          <button type="button" data-action="importJson"><i class="fa-solid fa-file-import"></i> Import</button>
        </div>
      </div>`;
  }

  private rowHtml(def: PuzzleDef): string {
    const state = this.service.getState(def.id);
    const status = state?.solved
      ? `<span class="cffm-pm-status is-solved">Solved</span>`
      : `<span class="cffm-pm-status">${state ? "In progress" : "Fresh"}</span>`;

    return `
      <div class="cffm-pm-row" data-id="${def.id}">
        <div class="cffm-pm-row-info">
          <span class="cffm-pm-row-name">${escapeHtml(def.name)}</span>
          ${status}
        </div>
        <div class="cffm-pm-row-actions">
          <button type="button" data-action="edit" data-id="${def.id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
          <button type="button" data-action="open" data-id="${def.id}" title="Open"><i class="fa-solid fa-up-right-from-square"></i></button>
          <button type="button" data-action="launch" data-id="${def.id}" title="Launch to players"><i class="fa-solid fa-users"></i></button>
          <button type="button" data-action="reset" data-id="${def.id}" title="Reset"><i class="fa-solid fa-rotate-left"></i></button>
          <button type="button" data-action="del" data-id="${def.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>`;
  }

  _new(): void {
    this.openEditor();
  }

  _edit(puzzleId: string | undefined): void {
    if (puzzleId) this.openEditor(puzzleId);
  }

  _open(puzzleId: string | undefined): void {
    if (puzzleId) this.openPanel(puzzleId);
  }

  _launch(puzzleId: string | undefined): void {
    if (!puzzleId) return;
    this.service.launch(puzzleId);
    this.openPanel(puzzleId);
  }

  _reset(puzzleId: string | undefined): void {
    if (puzzleId) void this.service.reset(puzzleId).catch((error) => log.error("Reset failed", error));
  }

  _delete(puzzleId: string | undefined): void {
    if (puzzleId) void this.service.deleteDef(puzzleId).then(() => this.render()).catch((error) => log.error("Delete failed", error));
  }

  _import(): void {
    const textarea = (this.element as HTMLElement)?.querySelector<HTMLTextAreaElement>(".cffm-pm-json");
    const raw = textarea?.value?.trim();
    if (!raw) return;
    let def: PuzzleDef;
    try {
      def = JSON.parse(raw) as PuzzleDef;
    } catch (error) {
      ui.notifications?.error?.("Invalid puzzle JSON");
      log.error("Puzzle import parse failed", error);
      return;
    }
    if (!def.id || !def.name || !Array.isArray(def.elements) || !Array.isArray(def.rules)) {
      ui.notifications?.error?.("Puzzle JSON needs id, name, elements[] and rules[]");
      return;
    }
    void this.service
      .saveDef(def)
      .then(() => {
        ui.notifications?.info?.(`Imported "${def.name}"`);
        this.render();
      })
      .catch((error) => log.error("Puzzle import failed", error));
  }
}
