import { log } from "../../../core/logger";
import { SequenceFlowEditor } from "../../sequencer/flow/flow-editor";
import { bindFilePickers } from "../../sequencer/editor/file-picker";
import { fieldRowHtml, coerceFieldValue, escapeHtml, escapeAttr } from "../../puzzle/ui/fields";
import { STEP_SCHEMAS, STEP_ORDER, createStep } from "./schemas";
import type { CutsceneStore } from "../store";
import type { CutsceneDef, CutsceneStep } from "../model";

const ApplicationV2Base: any = foundry.applications.api.ApplicationV2;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function newTemplate(): CutsceneDef {
  const id = foundry?.utils?.randomID?.() ?? `cutscene-${Math.floor(Math.random() * 1e8)}`;
  return { id, name: "New Cutscene", steps: [] };
}

function pruneStep(step: CutsceneStep): CutsceneStep {
  const out: Record<string, unknown> = { type: step.type };
  for (const [key, value] of Object.entries(step)) {
    if (key === "type" || value === "" || value == null) continue;
    if (Array.isArray(value) && value.length === 0) continue;
    out[key] = value;
  }
  return out as CutsceneStep;
}

export class CutsceneEditor extends ApplicationV2Base {
  static DEFAULT_OPTIONS = {
    id: "cffm-cutscene-editor",
    tag: "div",
    classes: ["cool-features-for-me", "cffm-cutscene-editor"],
    window: {
      title: "cool-features-for-me.cutsceneEditor.title",
      icon: "fa-solid fa-film",
      resizable: true,
    },
    position: { width: 600, height: 700 },
    actions: {
      addStep(this: any): void {
        this._addStep();
      },
      removeStep(this: any, _e: Event, t: HTMLElement): void {
        this._removeStep(t.dataset.uid);
      },
      moveStep(this: any, _e: Event, t: HTMLElement): void {
        this._moveStep(t.dataset.uid, Number(t.dataset.dir));
      },
      editFx(this: any, _e: Event, t: HTMLElement): void {
        this._editFx(t.dataset.uid);
      },
      play(this: any): void {
        this._play();
      },
      save(this: any): void {
        this._save();
      },
    },
  };

  private readonly store: CutsceneStore;
  private readonly onSaved: (() => void) | null;
  private readonly preview: ((def: CutsceneDef) => void) | null;
  private readonly isNew: boolean;
  private def: CutsceneDef;
  private map: Record<string, CutsceneStep> = {};
  private uidCounter = 0;

  constructor(
    store: CutsceneStore,
    config: { cutsceneId?: string; onSaved?: () => void; preview?: (def: CutsceneDef) => void } = {},
    options: object = {},
  ) {
    super(options);
    this.store = store;
    this.onSaved = config.onSaved ?? null;
    this.preview = config.preview ?? null;
    const existing = config.cutsceneId ? store.get(config.cutsceneId) : undefined;
    this.isNew = !existing;
    this.def = existing ? clone(existing) : newTemplate();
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

  _onRender(context: unknown, options: unknown): void {
    super._onRender?.(context, options);
    const root = this.element as HTMLElement;
    if (!root) return;

    root.querySelectorAll<HTMLElement>(".cffm-ce-field").forEach((el) =>
      el.addEventListener("change", this.onFieldChange),
    );
    root.querySelectorAll<HTMLElement>(".cffm-ce-meta").forEach((el) =>
      el.addEventListener("change", (e) => {
        const input = e.target as HTMLInputElement;
        (this.def as unknown as Record<string, unknown>)[input.dataset.key ?? ""] = input.value;
      }),
    );
    root.querySelectorAll<HTMLSelectElement>(".cffm-ce-type").forEach((el) =>
      el.addEventListener("change", (e) => {
        const sel = e.target as HTMLSelectElement;
        this.changeType(sel.dataset.uid, sel.value);
      }),
    );
    bindFilePickers(root);
  }

  private register(step: CutsceneStep): string {
    const uid = `s-${(this.uidCounter += 1)}`;
    this.map[uid] = step;
    return uid;
  }

  private buildHtml(): string {
    this.map = {};
    this.uidCounter = 0;

    const idField = this.isNew
      ? `<input type="text" class="cffm-ce-meta" data-key="id" value="${escapeAttr(this.def.id)}"/>`
      : `<input type="text" value="${escapeAttr(this.def.id)}" disabled/>`;

    const steps = this.def.steps.map((step) => this.stepHtml(step)).join("");
    const addOptions = STEP_ORDER.map(
      (type) => `<option value="${type}">${escapeHtml(STEP_SCHEMAS[type].label)}</option>`,
    ).join("");

    return `<div class="cffm-ce-body">
      <div class="cffm-ce-meta-row">
        <div class="cffm-pe-field"><label>Id</label>${idField}</div>
        <div class="cffm-pe-field"><label>Name</label><input type="text" class="cffm-ce-meta" data-key="name" value="${escapeAttr(this.def.name ?? "")}"/></div>
      </div>
      <div class="cffm-ce-steps">${steps || `<p class="cffm-ce-empty">No steps yet.</p>`}</div>
      <div class="cffm-pe-add">
        <select class="cffm-ce-add-type">${addOptions}</select>
        <button type="button" data-action="addStep"><i class="fa-solid fa-plus"></i> Add step</button>
      </div>
      <footer class="cffm-ce-footer">
        <button type="button" class="cffm-ce-play" data-action="play"><i class="fa-solid fa-play"></i> Preview</button>
        <button type="button" class="cffm-ce-save" data-action="save"><i class="fa-solid fa-floppy-disk"></i> Save</button>
      </footer>
    </div>`;
  }

  private stepHtml(step: CutsceneStep): string {
    const uid = this.register(step);
    const schema = STEP_SCHEMAS[step.type];
    const s = step as Record<string, any>;

    const typeSelect = `<select class="cffm-ce-type" data-uid="${uid}">${STEP_ORDER.map(
      (type) => `<option value="${type}" ${type === step.type ? "selected" : ""}>${escapeHtml(STEP_SCHEMAS[type].label)}</option>`,
    ).join("")}</select>`;

    let body = "";
    if (schema?.special === "fx") {
      body = `<button type="button" class="cffm-ce-fx" data-action="editFx" data-uid="${uid}"><i class="fa-solid fa-wand-magic-sparkles"></i> Edit FX (${(s.steps as unknown[])?.length ?? 0})</button>`;
    } else if (schema?.fields.length) {
      body = `<div class="cffm-pe-fields">${schema.fields
        .map((field) => fieldRowHtml(`${uid}-${field.key}`, field, s[field.key], `class="cffm-ce-field" data-uid="${uid}" data-key="${field.key}"`))
        .join("")}</div>`;
    }

    return `<div class="cffm-ce-step cffm-pe-card">
      <div class="cffm-pe-card-head">
        <i class="${schema?.icon ?? "fa-solid fa-circle"}"></i>
        ${typeSelect}
        <button type="button" data-action="moveStep" data-uid="${uid}" data-dir="-1" title="Up"><i class="fa-solid fa-arrow-up"></i></button>
        <button type="button" data-action="moveStep" data-uid="${uid}" data-dir="1" title="Down"><i class="fa-solid fa-arrow-down"></i></button>
        <button type="button" data-action="removeStep" data-uid="${uid}" title="Remove"><i class="fa-solid fa-xmark"></i></button>
      </div>
      ${body}
    </div>`;
  }

  private onFieldChange = (event: Event): void => {
    const el = event.target as HTMLInputElement | HTMLSelectElement;
    const step = this.map[el.dataset.uid ?? ""];
    const key = el.dataset.key;
    if (!step || !key) return;
    const field = STEP_SCHEMAS[step.type]?.fields.find((f) => f.key === key);
    if (!field) return;
    const raw = field.type === "checkbox" ? (el as HTMLInputElement).checked : el.value;
    (step as Record<string, unknown>)[key] = coerceFieldValue(field, raw);
  };

  private changeType(uid: string | undefined, type: string): void {
    const step = this.map[uid ?? ""];
    const index = this.def.steps.indexOf(step);
    if (index < 0) return;
    this.def.steps[index] = createStep(type);
    this.render();
  }

  _addStep(): void {
    const type = (this.element as HTMLElement)?.querySelector<HTMLSelectElement>(".cffm-ce-add-type")?.value;
    if (!type) return;
    this.def.steps.push(createStep(type));
    this.render();
  }

  _removeStep(uid: string | undefined): void {
    const step = this.map[uid ?? ""];
    this.def.steps = this.def.steps.filter((s) => s !== step);
    this.render();
  }

  _moveStep(uid: string | undefined, dir: number): void {
    const step = this.map[uid ?? ""];
    const index = this.def.steps.indexOf(step);
    const target = index + dir;
    if (index < 0 || target < 0 || target >= this.def.steps.length) return;
    const [moved] = this.def.steps.splice(index, 1);
    this.def.steps.splice(target, 0, moved);
    this.render();
  }

  _editFx(uid: string | undefined): void {
    const step = this.map[uid ?? ""] as Record<string, any> | undefined;
    if (!step) return;
    const editor = new SequenceFlowEditor(
      { id: "cffm-flow-cs-editor", window: { title: "Edit cutscene FX" } },
      {
        initialSteps: (step.steps as any[]) ?? [],
        onSave: (saved) => {
          step.steps = saved;
          this.render();
        },
      },
    );
    editor.render(true);
  }

  _play(): void {
    this.preview?.(this.serialize());
  }

  _save(): void {
    const def = this.serialize();
    if (!def.id) {
      ui.notifications?.error?.("Cutscene needs an id");
      return;
    }
    void this.store
      .save(def)
      .then(() => {
        ui.notifications?.info?.(`Saved "${def.name ?? def.id}"`);
        this.onSaved?.();
        void this.close();
      })
      .catch((error) => log.error("Cutscene save failed", error));
  }

  private serialize(): CutsceneDef {
    return {
      id: this.def.id,
      name: this.def.name,
      steps: this.def.steps.map((step) => pruneStep(step)),
    };
  }
}
