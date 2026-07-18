import { log } from "../../../core/logger";
import { PUZZLE_GLOBALS_SETTING, type PuzzleService } from "../service";

const ApplicationV2Base: any = foundry.applications.api.ApplicationV2;

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, "&quot;");
}

export class PuzzleControlPanel extends ApplicationV2Base {
  static DEFAULT_OPTIONS = {
    id: "cffm-puzzle-control",
    tag: "div",
    classes: ["cool-features-for-me", "cffm-puzzle-control"],
    window: {
      title: "cool-features-for-me.puzzleControl.title",
      icon: "fa-solid fa-sliders",
      resizable: true,
    },
    position: { width: 440, height: 480 },
    actions: {
      add(this: any): void {
        this._add();
      },
      remove(this: any, _event: Event, target: HTMLElement): void {
        this._remove(target.dataset.name);
      },
    },
  };

  private readonly service: PuzzleService;
  private hookId: number | null = null;

  constructor(service: PuzzleService, options: object = {}) {
    super(options);
    this.service = service;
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
      if (setting?.key === PUZZLE_GLOBALS_SETTING) this.render();
    });
  }

  _onClose(options: unknown): void {
    super._onClose?.(options);
    if (this.hookId != null) Hooks.off("updateSetting", this.hookId);
    this.hookId = null;
  }

  _onRender(context: unknown, options: unknown): void {
    super._onRender?.(context, options);
    (this.element as HTMLElement)?.querySelectorAll<HTMLInputElement>(".cffm-cp-toggle").forEach((el) =>
      el.addEventListener("change", (event) => {
        const input = event.target as HTMLInputElement;
        void this.service
          .setGlobalValue(input.dataset.name ?? "", input.checked)
          .catch((error) => log.error("Set global flag failed", error));
      }),
    );
  }

  private buildHtml(): string {
    const globals = this.service.getGlobals();
    const rows = Object.entries(globals)
      .map(
        ([name, value]) =>
          `<div class="cffm-cp-row">
            <label class="cffm-cp-flag"><input type="checkbox" class="cffm-cp-toggle" data-name="${escapeAttr(name)}" ${value ? "checked" : ""}/> ${escapeHtml(name)}</label>
            <span class="cffm-cp-value">${escapeHtml(String(value))}</span>
            <button type="button" data-action="remove" data-name="${escapeAttr(name)}" title="Remove"><i class="fa-solid fa-xmark"></i></button>
          </div>`,
      )
      .join("");

    const list = rows || `<p class="cffm-cp-empty">No global flags yet. Add one below.</p>`;

    return `<div class="cffm-cp-body">
      <p class="cffm-cp-hint">Global manual gates. Rules can check these with the <b>globalFlag</b> condition — toggle one to reveal or solve puzzle parts on the fly.</p>
      <div class="cffm-cp-list">${list}</div>
      <div class="cffm-cp-add">
        <input type="text" class="cffm-cp-name" placeholder="flag name"/>
        <button type="button" data-action="add"><i class="fa-solid fa-plus"></i> Add flag</button>
      </div>
    </div>`;
  }

  _add(): void {
    const input = (this.element as HTMLElement)?.querySelector<HTMLInputElement>(".cffm-cp-name");
    const name = input?.value?.trim();
    if (!name) return;
    void this.service
      .setGlobalValue(name, false)
      .then(() => this.render())
      .catch((error) => log.error("Add global flag failed", error));
  }

  _remove(name: string | undefined): void {
    if (name) void this.service.removeGlobal(name).catch((error) => log.error("Remove global flag failed", error));
  }
}
