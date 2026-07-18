import { log } from "../../../core/logger";
import type { ElementInteraction, ElementController } from "../elements";
import type { PuzzleService } from "../service";
import { PUZZLE_STATES_SETTING } from "../service";

const ApplicationV2Base: any = foundry.applications.api.ApplicationV2;

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, "&quot;");
}

export class PuzzlePanel extends ApplicationV2Base {
  static DEFAULT_OPTIONS = {
    tag: "div",
    classes: ["cool-features-for-me", "cffm-puzzle-panel"],
    window: {
      title: "cool-features-for-me.puzzlePanel.title",
      icon: "fa-solid fa-puzzle-piece",
      resizable: true,
    },
    position: { width: 460, height: 560 },
    actions: {
      interact(this: any, _event: Event, target: HTMLElement): void {
        this._interact(target);
      },
      reset(this: any): void {
        this._reset();
      },
      gmReveal(this: any, _event: Event, target: HTMLElement): void {
        this._gmToggle(target.dataset.id, "hidden");
      },
      gmEnable(this: any, _event: Event, target: HTMLElement): void {
        this._gmToggle(target.dataset.id, "disabled");
      },
      audience(this: any, _event: Event, target: HTMLElement): void {
        this._audience(target.dataset.id, target.dataset.user);
      },
      selectHotspot(this: any, _event: Event, target: HTMLElement): void {
        this._selectHotspot(target.dataset.id);
      },
    },
  };

  private readonly service: PuzzleService;
  private readonly puzzleId: string;
  private interactionsById: Record<string, ElementInteraction[]> = {};
  private stateHookId: number | null = null;
  private currentEngine: any = null;
  private liveUnsubs: Array<() => void> = [];
  private activeElementId: string | null = null;

  constructor(service: PuzzleService, puzzleId: string, options: object = {}) {
    super(options);
    this.service = service;
    this.puzzleId = puzzleId;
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
    this.stateHookId = Hooks.on("updateSetting", (setting: any) => {
      if (setting?.key === PUZZLE_STATES_SETTING) this.render();
    });
  }

  _onRender(context: unknown, options: unknown): void {
    super._onRender?.(context, options);
    this.liveUnsubs.forEach((unsub) => unsub());
    this.liveUnsubs = [];

    const engine = this.currentEngine;
    const root = this.element as HTMLElement;
    if (!engine || !root) return;
    const isGM = game.user?.isGM ?? false;

    root.querySelectorAll<HTMLElement>(".cffm-puzzle-el-custom").forEach((custom) => {
      const elementId = custom.dataset.id;
      if (!elementId) return;
      const def = engine.def.elements.find((element: any) => element.id === elementId);
      const runtime = engine.getState().elements[elementId];
      const type = this.service.registries.elements.get(def?.type);
      if (!def || !runtime || !type?.hydrate) return;
      type.hydrate(custom, { def, runtime, isGM }, this.makeController(elementId));
    });
  }

  private actingActorId(): string | undefined {
    return game.user?.character?.id;
  }

  private makeController(elementId: string): ElementController {
    return {
      commit: (interaction) => {
        void this.service
          .interact(this.puzzleId, elementId, interaction, this.actingActorId())
          .catch((error) => log.error("Puzzle interaction failed", error));
      },
      emitLive: (payload) => this.service.emitLive(this.puzzleId, elementId, payload),
      onLive: (handler) => {
        const unsub = this.service.onLive((event) => {
          if (
            event.puzzleId === this.puzzleId &&
            event.elementId === elementId &&
            event.userId !== game.user?.id
          ) {
            handler(event.payload, event.userId);
          }
        });
        this.liveUnsubs.push(unsub);
      },
    };
  }

  _onClose(options: unknown): void {
    super._onClose?.(options);
    if (this.stateHookId != null) Hooks.off("updateSetting", this.stateHookId);
    this.stateHookId = null;
    this.liveUnsubs.forEach((unsub) => unsub());
    this.liveUnsubs = [];
  }

  private buildHtml(): string {
    const engine = this.service.viewEngine(this.puzzleId);
    this.currentEngine = engine ?? null;
    if (!engine) {
      return `<div class="cffm-puzzle-body"><p class="cffm-puzzle-missing">Puzzle not found.</p></div>`;
    }

    const def = engine.def;
    const state = engine.getState();
    const isGM = game.user?.isGM ?? false;
    this.interactionsById = {};

    const background = def.background
      ? `<img class="cffm-puzzle-bg" src="${escapeAttr(def.background)}" alt=""/>`
      : "";

    const description = def.description
      ? `<p class="cffm-puzzle-desc">${escapeHtml(def.description)}</p>`
      : "";

    const solved = state.solved
      ? `<div class="cffm-puzzle-solved"><i class="fa-solid fa-circle-check"></i> Solved!</div>`
      : "";

    const visibleElements = def.elements.filter((element) =>
      this.canSee(state.elements[element.id], isGM),
    );
    const hotspot = Boolean(def.background) && def.elements.some((e) => e.x != null && e.y != null);

    let banner = background;
    let sceneHtml = "";
    let elementsHtml = "";

    if (hotspot) {
      banner = "";
      const markers = visibleElements
        .filter((e) => e.x != null && e.y != null)
        .map((e) => this.markerHtml(engine, e.id, isGM))
        .join("");
      sceneHtml = `<div class="cffm-puzzle-scene">${background}<div class="cffm-puzzle-markers">${markers}</div></div>`;

      const activeVisible =
        this.activeElementId && visibleElements.some((e) => e.id === this.activeElementId);
      const detail = activeVisible
        ? this.elementHtml(engine, this.activeElementId as string, isGM)
        : `<p class="cffm-puzzle-hint">Click a marker to interact.</p>`;
      const listEls = visibleElements
        .filter((e) => e.x == null || e.y == null)
        .map((e) => this.elementHtml(engine, e.id, isGM))
        .join("");
      elementsHtml = `<div class="cffm-puzzle-detail">${detail}</div>${listEls ? `<div class="cffm-puzzle-elements">${listEls}</div>` : ""}`;
    } else {
      elementsHtml = `<div class="cffm-puzzle-elements">${visibleElements
        .map((e) => this.elementHtml(engine, e.id, isGM))
        .join("")}</div>`;
    }

    const resetButton = isGM
      ? `<button type="button" class="cffm-puzzle-reset" data-action="reset"><i class="fa-solid fa-rotate-left"></i> Reset</button>`
      : "";

    return `
      <div class="cffm-puzzle-body">
        <div class="cffm-puzzle-header">
          <span class="cffm-puzzle-name">${escapeHtml(def.name)}</span>
          ${resetButton}
        </div>
        ${banner}
        ${sceneHtml}
        ${description}
        ${solved}
        ${elementsHtml}
      </div>`;
  }

  private canSee(runtime: any, isGM: boolean): boolean {
    if (isGM) return true;
    if (runtime?.hidden) return false;
    const visibleTo = runtime?.visibleTo;
    if (Array.isArray(visibleTo) && visibleTo.length && !visibleTo.includes(game.user?.id)) {
      return false;
    }
    return true;
  }

  private markerHtml(engine: any, elementId: string, isGM: boolean): string {
    const def = engine.def.elements.find((element: any) => element.id === elementId);
    const runtime = engine.getState().elements[elementId];
    if (!def || !runtime) return "";
    const active = this.activeElementId === elementId ? "is-active" : "";
    const correct = isGM && engine.isElementCorrect(elementId) ? "is-correct" : "";
    const hidden = runtime.hidden ? "is-hidden" : "";
    return `<button type="button" class="cffm-hotspot ${active} ${correct} ${hidden}" style="left:${(def.x ?? 0) * 100}%;top:${(def.y ?? 0) * 100}%" data-action="selectHotspot" data-id="${elementId}">
      <i class="fa-solid fa-circle-dot"></i><span>${escapeHtml(def.label)}</span>
    </button>`;
  }

  private elementHtml(engine: any, elementId: string, isGM: boolean): string {
    const def = engine.def.elements.find((element: any) => element.id === elementId);
    const runtime = engine.getState().elements[elementId];
    if (!def || !runtime) return "";

    const type = this.service.registries.elements.get(def.type);
    const ctx = { def, runtime, isGM };
    const summary = type?.describe?.(ctx) ?? String(runtime.state);
    const isCustom = typeof type?.render === "function";
    const interactions: ElementInteraction[] =
      isCustom || runtime.disabled ? [] : engine.availableInteractions(elementId);
    this.interactionsById[elementId] = interactions;

    const correct = isGM && engine.isElementCorrect(elementId)
      ? `<i class="fa-solid fa-check cffm-puzzle-correct" title="Correct"></i>`
      : "";

    const locked = runtime.disabled ? `<span class="cffm-puzzle-locked"><i class="fa-solid fa-lock"></i></span>` : "";

    const players = isGM ? (game.users?.filter?.((u: any) => !u.isGM) ?? []) : [];
    const audience =
      isGM && players.length
        ? `<span class="cffm-puzzle-audience" title="Show to (none selected = everyone)">${players
            .map((u: any) => {
              const on = Array.isArray(runtime.visibleTo) && runtime.visibleTo.includes(u.id);
              return `<button type="button" class="cffm-aud-chip ${on ? "is-on" : ""}" data-action="audience" data-id="${elementId}" data-user="${u.id}" title="${escapeAttr(u.name ?? "")}">${escapeHtml((u.name ?? "?").slice(0, 2))}</button>`;
            })
            .join("")}</span>`
        : "";

    const gmControls = isGM
      ? `<span class="cffm-puzzle-gm-controls">
          <button type="button" class="cffm-puzzle-gm" data-action="gmReveal" data-id="${elementId}" title="${runtime.hidden ? "Reveal to players" : "Hide from players"}"><i class="fa-solid fa-eye${runtime.hidden ? "" : "-slash"}"></i></button>
          <button type="button" class="cffm-puzzle-gm" data-action="gmEnable" data-id="${elementId}" title="${runtime.disabled ? "Enable" : "Disable"}"><i class="fa-solid fa-${runtime.disabled ? "lock-open" : "lock"}"></i></button>
          ${audience}
        </span>`
      : "";

    const body = isCustom
      ? `<div class="cffm-puzzle-el-custom" data-id="${elementId}">${type!.render!(ctx)}</div>`
      : `<div class="cffm-puzzle-el-actions">${interactions
          .map((interaction, index) => {
            const label = type?.interactionLabel?.(interaction) ?? interaction.action;
            return `<button type="button" data-action="interact" data-id="${elementId}" data-idx="${index}">${escapeHtml(label)}</button>`;
          })
          .join("")}</div>`;

    const image = def.image
      ? `<img class="cffm-puzzle-el-img" src="${escapeAttr(def.image)}" alt=""/>`
      : "";

    return `
      <div class="cffm-puzzle-element ${runtime.disabled ? "is-locked" : ""} ${runtime.hidden ? "is-hidden" : ""}" data-id="${elementId}">
        <div class="cffm-puzzle-el-head">
          ${image}
          <span class="cffm-puzzle-el-label">${escapeHtml(def.label)}</span>
          <span class="cffm-puzzle-el-state">${escapeHtml(summary)}</span>
          ${correct}${locked}${gmControls}
        </div>
        ${body}
      </div>`;
  }

  _interact(target: HTMLElement): void {
    const elementId = target.dataset.id;
    const index = Number(target.dataset.idx);
    if (!elementId || Number.isNaN(index)) return;
    const interaction = this.interactionsById[elementId]?.[index];
    if (!interaction) return;
    void this.service
      .interact(this.puzzleId, elementId, interaction, this.actingActorId())
      .catch((error) => log.error("Puzzle interaction failed", error));
  }

  _reset(): void {
    void this.service.reset(this.puzzleId).catch((error) => log.error("Puzzle reset failed", error));
  }

  _gmToggle(elementId: string | undefined, key: "hidden" | "disabled"): void {
    if (!elementId) return;
    const runtime = this.currentEngine?.getState().elements[elementId];
    const patch = { [key]: !runtime?.[key] };
    void this.service
      .gmSetElement(this.puzzleId, elementId, patch)
      .catch((error) => log.error("GM toggle failed", error));
  }

  _audience(elementId: string | undefined, userId: string | undefined): void {
    if (!elementId || !userId) return;
    const runtime = this.currentEngine?.getState().elements[elementId];
    const current = Array.isArray(runtime?.visibleTo) ? [...runtime.visibleTo] : [];
    const index = current.indexOf(userId);
    if (index >= 0) current.splice(index, 1);
    else current.push(userId);
    void this.service
      .gmSetElement(this.puzzleId, elementId, { visibleTo: current })
      .catch((error) => log.error("GM audience change failed", error));
  }

  _selectHotspot(elementId: string | undefined): void {
    this.activeElementId = elementId ?? null;
    this.render();
  }
}
