import { MODULE_ID } from "../../../core/constants";
import { log } from "../../../core/logger";
import { openFilePicker } from "../../sequencer/editor/file-picker";
import { playSteps } from "../../sequencer/broadcast";
import { parse } from "../parser";
import { buildDocument } from "../build";
import { printPuzzle, printCutscene } from "../print";
import { EXAMPLE_SOURCE } from "../example";

const ApplicationV2Base: any = foundry.applications.api.ApplicationV2;

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function puzzleApi(): any {
  return game.modules.get(MODULE_ID)?.api?.puzzles;
}

function puzzleStore(): any {
  return puzzleApi()?.store;
}

function cutsceneApi(): any {
  return game.modules.get(MODULE_ID)?.api?.cutscene;
}

function cutsceneStore(): any {
  return cutsceneApi()?.store;
}

export class DslEditor extends ApplicationV2Base {
  static DEFAULT_OPTIONS = {
    id: "cffm-dsl-editor",
    tag: "div",
    classes: ["cool-features-for-me", "cffm-dsl-editor"],
    window: {
      title: "cool-features-for-me.dslEditor.title",
      icon: "fa-solid fa-code",
      resizable: true,
    },
    position: { width: 760, height: 720 },
    actions: {
      insertImage(this: any): void {
        this._insertAsset("image");
      },
      insertSound(this: any): void {
        this._insertAsset("audio");
      },
      pickPosition(this: any): void {
        this._pickPosition();
      },
      validate(this: any): void {
        this._validate();
      },
      playSeq(this: any): void {
        this._playSequence();
      },
      save(this: any): void {
        this._save();
      },
    },
  };

  private source = EXAMPLE_SOURCE;
  private issuesHtml = "";
  private textarea: HTMLTextAreaElement | null = null;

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

    this.textarea = root.querySelector(".cffm-dsl-source");
    this.textarea?.addEventListener("input", () => {
      this.source = this.textarea?.value ?? "";
    });

    this.textarea?.addEventListener("dragover", (event) => event.preventDefault());
    this.textarea?.addEventListener("drop", (event) => this.onDrop(event));

    root.querySelector<HTMLSelectElement>(".cffm-dsl-load")?.addEventListener("change", (event) => {
      const id = (event.target as HTMLSelectElement).value;
      if (id) this._load(id);
    });
  }

  private buildHtml(): string {
    const puzzles = (puzzleStore()?.list?.() ?? []) as Array<{ id: string; name?: string }>;
    const cutscenes = (cutsceneStore()?.list?.() ?? []) as Array<{ id: string; name?: string }>;
    const opt = (prefix: string, def: { id: string; name?: string }): string =>
      `<option value="${prefix}:${escapeHtml(def.id)}">${escapeHtml(def.name ?? def.id)}</option>`;
    const options =
      `<option value="">Load…</option>` +
      (puzzles.length ? `<optgroup label="Puzzles">${puzzles.map((d) => opt("p", d)).join("")}</optgroup>` : "") +
      (cutscenes.length ? `<optgroup label="Cutscenes">${cutscenes.map((d) => opt("c", d)).join("")}</optgroup>` : "");

    return `<div class="cffm-dsl-body">
      <div class="cffm-dsl-toolbar">
        <button type="button" data-action="insertImage" title="Insert an image path at the cursor"><i class="fa-solid fa-image"></i> Image</button>
        <button type="button" data-action="insertSound" title="Insert a sound path at the cursor"><i class="fa-solid fa-volume-high"></i> Sound</button>
        <button type="button" data-action="pickPosition" title="Click a point on the map to insert its coordinates"><i class="fa-solid fa-crosshairs"></i> Position</button>
        <select class="cffm-dsl-load">${options}</select>
        <span class="cffm-dsl-spacer"></span>
        <button type="button" data-action="validate"><i class="fa-solid fa-check"></i> Check</button>
        <button type="button" data-action="playSeq"><i class="fa-solid fa-play"></i> Preview</button>
        <button type="button" class="cffm-dsl-save" data-action="save"><i class="fa-solid fa-floppy-disk"></i> Save</button>
      </div>
      <textarea class="cffm-dsl-source" spellcheck="false">${escapeHtml(this.source)}</textarea>
      <div class="cffm-dsl-issues">${this.issuesHtml}</div>
      <p class="cffm-dsl-hint">Drag an <b>Actor</b> or <b>Item</b> onto the editor to insert its UUID. Use <b>Position</b> to click a point on the map.</p>
    </div>`;
  }

  private insertAtCursor(text: string): void {
    const area = this.textarea;
    if (!area) return;
    const start = area.selectionStart ?? area.value.length;
    const end = area.selectionEnd ?? start;
    area.value = `${area.value.slice(0, start)}${text}${area.value.slice(end)}`;
    const caret = start + text.length;
    area.selectionStart = caret;
    area.selectionEnd = caret;
    area.focus();
    this.source = area.value;
  }

  private onDrop(event: DragEvent): void {
    const raw = event.dataTransfer?.getData("text/plain");
    if (!raw) return;
    let data: any;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }
    if (!data?.uuid) return;
    event.preventDefault();
    this.insertAtCursor(`"${data.uuid}"`);
  }

  _insertAsset(type: string): void {
    openFilePicker(type, "", (path) => this.insertAtCursor(`"${path}"`));
  }

  _pickPosition(): void {
    ui.notifications?.info?.("Click a point on the map…");
    const handler = (event: PointerEvent): void => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest?.("#board")) return;
      const position = canvas?.mousePosition;
      document.removeEventListener("pointerdown", handler, true);
      if (!position) return;
      this.insertAtCursor(`x: ${Math.round(position.x)}, y: ${Math.round(position.y)}`);
    };
    document.addEventListener("pointerdown", handler, true);
  }

  private compile(): ReturnType<typeof buildDocument> {
    const { nodes, issues } = parse(this.source);
    return buildDocument(nodes, issues);
  }

  private showIssues(result: ReturnType<typeof buildDocument>): boolean {
    if (result.issues.length) {
      this.issuesHtml = `<ul class="cffm-dsl-errors">${result.issues
        .map((issue) => `<li><b>Line ${issue.line}</b> — ${escapeHtml(issue.message)}</li>`)
        .join("")}</ul>`;
    } else {
      const seq = Object.keys(result.sequences);
      this.issuesHtml = `<p class="cffm-dsl-ok">✓ ${result.puzzles.length} puzzle(s), ${seq.length} sequence(s) — no problems.</p>`;
    }
    const box = (this.element as HTMLElement)?.querySelector(".cffm-dsl-issues");
    if (box) box.innerHTML = this.issuesHtml;
    return result.issues.length === 0;
  }

  _validate(): void {
    this.showIssues(this.compile());
  }

  _playSequence(): void {
    const result = this.compile();
    const first = Object.values(result.sequences)[0];
    if (first?.length) {
      playSteps(first, {});
      return;
    }
    if (result.cutscenes[0]) {
      cutsceneApi()?.play?.(result.cutscenes[0]);
      return;
    }
    ui.notifications?.warn?.("No sequence or cutscene block found to preview");
  }

  _save(): void {
    const result = this.compile();
    if (!this.showIssues(result)) {
      ui.notifications?.error?.("Fix the problems first");
      return;
    }
    const pStore = puzzleStore();
    const cStore = cutsceneStore();
    const saves: Array<Promise<void>> = [];
    if (pStore?.save) for (const def of result.puzzles) saves.push(pStore.save(def));
    if (cStore?.save) for (const def of result.cutscenes) saves.push(cStore.save(def));

    Promise.all(saves)
      .then(() => {
        ui.notifications?.info?.(
          `Saved ${result.puzzles.length} puzzle(s), ${result.cutscenes.length} cutscene(s)`,
        );
        this.render();
      })
      .catch((error) => log.error("DSL save failed", error));
  }

  _load(value: string): void {
    const sep = value.indexOf(":");
    const kind = value.slice(0, sep);
    const id = value.slice(sep + 1);
    if (kind === "p") {
      const def = puzzleStore()?.get?.(id);
      if (def) this.source = printPuzzle(def);
    } else if (kind === "c") {
      const def = cutsceneStore()?.get?.(id);
      if (def) this.source = printCutscene(def);
    }
    this.render();
  }
}
