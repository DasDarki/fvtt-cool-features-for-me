import { log } from "../../../core/logger";
import { playbackManager } from "../playback-manager";
import type { SequencePlayback } from "../playback";
import { bindFilePickers, fileFieldHtml } from "./file-picker";
import {
  STEP_DEFS,
  STEP_ORDER,
  createEditorStep,
  coerceValue,
  sequenceToCode,
  buildSequence,
  type EditorStep,
  type FieldDef,
} from "./step-defs";

const ApplicationV2Base: any = foundry.applications.api.ApplicationV2;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, "&quot;");
}

export class SequencerEditor extends ApplicationV2Base {
  static DEFAULT_OPTIONS = {
    id: "cffm-sequencer-editor",
    tag: "div",
    classes: ["cool-features-for-me", "cffm-sequencer-editor"],
    window: {
      title: "cool-features-for-me.editor.title",
      icon: "fa-solid fa-wand-magic-sparkles",
      resizable: true,
    },
    position: { width: 560, height: 700 },
    actions: {
      addStep(this: any): void {
        this._addSelectedStep();
      },
      play(this: any): void {
        this._play();
      },
      stop(this: any): void {
        this._stop();
      },
      clear(this: any): void {
        this._clear();
      },
      copyCode(this: any): void {
        this._copyCode();
      },
      removeStep(this: any, _event: Event, target: HTMLElement): void {
        this._removeStep(target.dataset.uid);
      },
      moveUp(this: any, _event: Event, target: HTMLElement): void {
        this._moveStep(target.dataset.uid, -1);
      },
      moveDown(this: any, _event: Event, target: HTMLElement): void {
        this._moveStep(target.dataset.uid, 1);
      },
    },
  };

  private steps: EditorStep[] = [];
  private selectedType: string = STEP_ORDER[0];
  private playbackName = "";
  private currentPlayback: SequencePlayback | null = null;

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
    const root: HTMLElement = this.element;
    if (!root) return;

    root.querySelector<HTMLSelectElement>(".cffm-step-type")?.addEventListener("change", (event) => {
      this.selectedType = (event.target as HTMLSelectElement).value;
    });

    root.querySelector<HTMLInputElement>(".cffm-play-name")?.addEventListener("input", (event) => {
      this.playbackName = (event.target as HTMLInputElement).value;
    });

    root.querySelectorAll<HTMLElement>(".cffm-field-input").forEach((element) => {
      element.addEventListener("change", (event) => this.onFieldChange(event));
    });

    root.querySelectorAll<HTMLInputElement>(".cffm-async-input").forEach((element) => {
      element.addEventListener("change", (event) => {
        const input = event.target as HTMLInputElement;
        this.setAsync(input.dataset.uid, input.checked);
        this.refreshCode();
      });
    });

    bindFilePickers(root);
  }

  private buildHtml(): string {
    const options = STEP_ORDER.map(
      (type) =>
        `<option value="${type}" ${type === this.selectedType ? "selected" : ""}>${STEP_DEFS[type].label}</option>`,
    ).join("");

    const toolbar = `
      <div class="cffm-toolbar">
        <select class="cffm-step-type">${options}</select>
        <button type="button" data-action="addStep"><i class="fa-solid fa-plus"></i> Add</button>
        <button type="button" data-action="clear"><i class="fa-solid fa-trash"></i> Clear</button>
      </div>
      <div class="cffm-toolbar cffm-playbar">
        <input type="text" class="cffm-play-name" placeholder="playback name (for loops)" value="${escapeAttr(this.playbackName)}"/>
        <button type="button" class="cffm-play" data-action="play"><i class="fa-solid fa-play"></i> Play</button>
        <button type="button" class="cffm-stop" data-action="stop"><i class="fa-solid fa-stop"></i> Stop</button>
      </div>`;

    const stepsHtml = this.steps.length
      ? this.steps.map((step, index) => this.stepCard(step, index)).join("")
      : `<p class="cffm-empty">No steps yet — pick an effect above and hit Add.</p>`;

    const code = sequenceToCode(this.steps);
    const footer = `
      <div class="cffm-code">
        <div class="cffm-code-head">
          <label>Generated macro code</label>
          <button type="button" data-action="copyCode"><i class="fa-solid fa-copy"></i> Copy</button>
        </div>
        <textarea class="cffm-code-out" readonly rows="6">${escapeHtml(code)}</textarea>
      </div>`;

    return `<div class="cffm-editor-body">${toolbar}<div class="cffm-steps">${stepsHtml}</div>${footer}</div>`;
  }

  private stepCard(step: EditorStep, index: number): string {
    const def = STEP_DEFS[step.type];
    const fields = def.fields.map((field) => this.fieldHtml(step, field)).join("");
    return `
      <div class="cffm-step" data-uid="${step.uid}">
        <div class="cffm-step-header">
          <i class="${def.icon}"></i>
          <span class="cffm-step-title">${index + 1}. ${def.label}</span>
          <div class="cffm-step-actions">
            <label class="cffm-async" title="Fire without blocking the sequence">
              <input type="checkbox" class="cffm-async-input" data-uid="${step.uid}" ${step.async ? "checked" : ""}/> async
            </label>
            <button type="button" data-action="moveUp" data-uid="${step.uid}" title="Move up"><i class="fa-solid fa-arrow-up"></i></button>
            <button type="button" data-action="moveDown" data-uid="${step.uid}" title="Move down"><i class="fa-solid fa-arrow-down"></i></button>
            <button type="button" data-action="removeStep" data-uid="${step.uid}" title="Remove"><i class="fa-solid fa-xmark"></i></button>
          </div>
        </div>
        <div class="cffm-step-fields">${fields}</div>
      </div>`;
  }

  private fieldHtml(step: EditorStep, field: FieldDef): string {
    const value = step.params[field.key];
    const id = `${step.uid}-${field.key}`;
    const attrs = `class="cffm-field-input" data-uid="${step.uid}" data-key="${field.key}"`;
    let control: string;

    if (field.type === "checkbox") {
      control = `<input type="checkbox" id="${id}" ${attrs} ${value ? "checked" : ""}/>`;
    } else if (field.type === "file") {
      control = fileFieldHtml(id, attrs, escapeAttr(String(value)), field.picker ?? "audio");
    } else if (field.type === "select") {
      const opts = (field.options ?? [])
        .map(
          (option) =>
            `<option value="${option.value}" ${String(value) === option.value ? "selected" : ""}>${option.label}</option>`,
        )
        .join("");
      control = `<select id="${id}" ${attrs}>${opts}</select>`;
    } else if (field.type === "number") {
      const min = field.min != null ? `min="${field.min}"` : "";
      const max = field.max != null ? `max="${field.max}"` : "";
      const stepAttr = field.step != null ? `step="${field.step}"` : "";
      control = `<input type="number" id="${id}" ${attrs} value="${escapeAttr(String(value))}" ${min} ${max} ${stepAttr}/>`;
    } else {
      control = `<input type="text" id="${id}" ${attrs} value="${escapeAttr(String(value))}"/>`;
    }

    return `<div class="cffm-field cffm-field-${field.type}"><label for="${id}">${field.label}</label>${control}</div>`;
  }

  private onFieldChange(event: Event): void {
    const element = event.target as HTMLInputElement | HTMLSelectElement;
    const uid = element.dataset.uid;
    const key = element.dataset.key;
    const step = this.steps.find((candidate) => candidate.uid === uid);
    if (!step || !key) return;

    const field = STEP_DEFS[step.type].fields.find((candidate) => candidate.key === key);
    if (!field) return;

    const raw =
      field.type === "checkbox" ? (element as HTMLInputElement).checked : element.value;
    step.params[key] = coerceValue(field, raw);
    this.refreshCode();
  }

  private refreshCode(): void {
    const root = this.element as HTMLElement | undefined;
    const output = root?.querySelector(".cffm-code-out") as HTMLTextAreaElement | null;
    if (output) output.value = sequenceToCode(this.steps);
  }

  private setAsync(uid: string | undefined, value: boolean): void {
    const step = this.steps.find((candidate) => candidate.uid === uid);
    if (step) step.async = value;
  }

  _addSelectedStep(): void {
    this.steps.push(createEditorStep(this.selectedType));
    this.render();
  }

  _removeStep(uid: string | undefined): void {
    this.steps = this.steps.filter((step) => step.uid !== uid);
    this.render();
  }

  _moveStep(uid: string | undefined, direction: number): void {
    const index = this.steps.findIndex((step) => step.uid === uid);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= this.steps.length) return;
    const [moved] = this.steps.splice(index, 1);
    if (!moved) return;
    this.steps.splice(target, 0, moved);
    this.render();
  }

  _clear(): void {
    this.steps = [];
    this.render();
  }

  _play(): void {
    const name = this.playbackName.trim() || undefined;
    this.currentPlayback = buildSequence(this.steps).play({ name });
    this.currentPlayback.finished.catch((error) => log.error("Editor playback failed", error));
  }

  _stop(): void {
    const name = this.playbackName.trim();
    if (name) playbackManager.stop(name);
    this.currentPlayback?.stop();
    this.currentPlayback = null;
  }

  async _copyCode(): Promise<void> {
    const code = sequenceToCode(this.steps);
    try {
      if (game.clipboard?.copyPlainText) await game.clipboard.copyPlainText(code);
      else await navigator.clipboard.writeText(code);
      ui.notifications?.info?.("Sequence code copied to clipboard");
    } catch (error) {
      log.error("Failed to copy sequence code", error);
    }
  }
}
