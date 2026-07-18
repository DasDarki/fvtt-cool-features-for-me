import { log } from "../../../core/logger";
import { SequenceFlowEditor } from "../../sequencer/flow/flow-editor";
import { bindFilePickers } from "../../sequencer/editor/file-picker";
import type { PuzzleService } from "../service";
import type { PuzzleDef, PuzzleElementDef, RuleDef, ConditionDef, ActionDef } from "../model";
import {
  ELEMENT_SCHEMAS,
  CONDITION_SCHEMAS,
  ACTION_SCHEMAS,
  ELEMENT_TYPES,
  CONDITION_TYPES,
  ACTION_TYPES,
  createElementDef,
  createConditionDef,
  createActionDef,
} from "./schemas";
import {
  fieldRowHtml,
  coerceFieldValue,
  escapeHtml,
  escapeAttr,
  type FieldDef,
} from "./fields";

const ApplicationV2Base: any = foundry.applications.api.ApplicationV2;

type NodeRef =
  | { kind: "element"; ref: PuzzleElementDef }
  | { kind: "rule"; ref: RuleDef }
  | { kind: "action"; ref: ActionDef; rule: RuleDef }
  | { kind: "condition"; ref: ConditionDef; parentList: ConditionDef[] | null };

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function newPuzzleTemplate(): PuzzleDef {
  const id = foundry?.utils?.randomID?.() ?? `puzzle-${Math.floor(Math.random() * 1e8)}`;
  return { id, name: "New Puzzle", description: "", elements: [], rules: [] };
}

function typeSelect(cssClass: string, uid: string, current: string, types: string[], labelOf: (t: string) => string): string {
  const opts = types
    .map((type) => `<option value="${type}" ${type === current ? "selected" : ""}>${escapeHtml(labelOf(type))}</option>`)
    .join("");
  return `<select class="${cssClass}" data-uid="${uid}">${opts}</select>`;
}

function addRow(action: string, uid: string, types: string[], labelOf: (t: string) => string, label: string): string {
  const opts = types.map((type) => `<option value="${type}">${escapeHtml(labelOf(type))}</option>`).join("");
  return `<div class="cffm-pe-add">
    <select>${opts}</select>
    <button type="button" data-action="${action}" data-uid="${uid}"><i class="fa-solid fa-plus"></i> ${escapeHtml(label)}</button>
  </div>`;
}

export class PuzzleEditor extends ApplicationV2Base {
  static DEFAULT_OPTIONS = {
    id: "cffm-puzzle-editor",
    tag: "div",
    classes: ["cool-features-for-me", "cffm-puzzle-editor"],
    window: {
      title: "cool-features-for-me.puzzleEditor.title",
      icon: "fa-solid fa-pen-ruler",
      resizable: true,
    },
    position: { width: 640, height: 720 },
    actions: {
      save(this: any): void {
        this._save();
      },
      addElement(this: any, _e: Event, t: HTMLElement): void {
        this._addElement(t);
      },
      removeElement(this: any, _e: Event, t: HTMLElement): void {
        this._removeElement(t.dataset.uid);
      },
      addRule(this: any): void {
        this._addRule();
      },
      removeRule(this: any, _e: Event, t: HTMLElement): void {
        this._removeRule(t.dataset.uid);
      },
      addAction(this: any, _e: Event, t: HTMLElement): void {
        this._addAction(t);
      },
      removeAction(this: any, _e: Event, t: HTMLElement): void {
        this._removeAction(t.dataset.uid);
      },
      addCondition(this: any, _e: Event, t: HTMLElement): void {
        this._addCondition(t);
      },
      removeCondition(this: any, _e: Event, t: HTMLElement): void {
        this._removeCondition(t.dataset.uid);
      },
      editFx(this: any, _e: Event, t: HTMLElement): void {
        this._editFx(t.dataset.uid);
      },
    },
  };

  private readonly service: PuzzleService;
  private readonly onSaved: (() => void) | null;
  private readonly isNew: boolean;
  private def: PuzzleDef;
  private map: Record<string, NodeRef> = {};
  private uidCounter = 0;

  constructor(
    service: PuzzleService,
    config: { puzzleId?: string; onSaved?: () => void } = {},
    options: object = {},
  ) {
    super(options);
    this.service = service;
    this.onSaved = config.onSaved ?? null;
    const existing = config.puzzleId ? service.resolveDef(config.puzzleId) : undefined;
    this.isNew = !existing;
    this.def = existing ? clone(existing) : newPuzzleTemplate();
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

    root.querySelectorAll<HTMLElement>(".cffm-pe-field-input").forEach((el) =>
      el.addEventListener("change", this.onFieldChange),
    );
    root.querySelectorAll<HTMLElement>(".cffm-pe-meta-input").forEach((el) =>
      el.addEventListener("change", this.onMetaChange),
    );
    root.querySelectorAll<HTMLSelectElement>(".cffm-pe-type-el").forEach((el) =>
      el.addEventListener("change", (e) => this.changeElementType((e.target as HTMLSelectElement).dataset.uid, (e.target as HTMLSelectElement).value)),
    );
    root.querySelectorAll<HTMLSelectElement>(".cffm-pe-type-cond").forEach((el) =>
      el.addEventListener("change", (e) => this.changeConditionType((e.target as HTMLSelectElement).dataset.uid, (e.target as HTMLSelectElement).value)),
    );
    root.querySelectorAll<HTMLSelectElement>(".cffm-pe-type-act").forEach((el) =>
      el.addEventListener("change", (e) => this.changeActionType((e.target as HTMLSelectElement).dataset.uid, (e.target as HTMLSelectElement).value)),
    );

    bindFilePickers(root);
  }

  private register(descriptor: NodeRef): string {
    const uid = `n-${(this.uidCounter += 1)}`;
    this.map[uid] = descriptor;
    return uid;
  }

  private buildHtml(): string {
    this.map = {};
    this.uidCounter = 0;

    return `<div class="cffm-pe-body">
      ${this.metaHtml()}
      <section class="cffm-pe-section">
        <h3>Elements</h3>
        <div class="cffm-pe-list">${this.def.elements.map((el) => this.elementHtml(el)).join("")}</div>
        ${addRow("addElement", "", ELEMENT_TYPES, (t) => ELEMENT_SCHEMAS[t].label, "Add element")}
      </section>
      <section class="cffm-pe-section">
        <h3>Rules</h3>
        <div class="cffm-pe-list">${this.def.rules.map((rule) => this.ruleHtml(rule)).join("")}</div>
        <div class="cffm-pe-add"><button type="button" data-action="addRule"><i class="fa-solid fa-plus"></i> Add rule</button></div>
      </section>
      <footer class="cffm-pe-footer">
        <button type="button" class="cffm-pe-save" data-action="save"><i class="fa-solid fa-floppy-disk"></i> Save puzzle</button>
      </footer>
    </div>`;
  }

  private metaHtml(): string {
    const idField = this.isNew
      ? `<input type="text" class="cffm-pe-meta-input" data-key="id" value="${escapeAttr(this.def.id)}"/>`
      : `<input type="text" value="${escapeAttr(this.def.id)}" disabled/>`;
    return `<section class="cffm-pe-section cffm-pe-meta">
      <div class="cffm-pe-field"><label>Id</label>${idField}</div>
      <div class="cffm-pe-field"><label>Name</label><input type="text" class="cffm-pe-meta-input" data-key="name" value="${escapeAttr(this.def.name)}"/></div>
      <div class="cffm-pe-field"><label>Description</label><input type="text" class="cffm-pe-meta-input" data-key="description" value="${escapeAttr(this.def.description ?? "")}"/></div>
      <div class="cffm-pe-field"><label>Background image</label>
        <div class="cffm-file">
          <input type="text" class="cffm-pe-meta-input" data-key="background" value="${escapeAttr(this.def.background ?? "")}" placeholder="optional"/>
          <button type="button" class="cffm-file-browse" data-picker="image" title="Browse"><i class="fa-solid fa-folder-open"></i></button>
        </div>
      </div>
    </section>`;
  }

  private elementHtml(element: PuzzleElementDef): string {
    const uid = this.register({ kind: "element", ref: element });
    const schema = ELEMENT_SCHEMAS[element.type];
    const config = element.config ?? {};
    const configFields = (schema?.configFields ?? [])
      .map((field) => this.fieldHtml(uid, "config", field, config[field.key]))
      .join("");

    return `<div class="cffm-pe-card">
      <div class="cffm-pe-card-head">
        ${typeSelect("cffm-pe-type-el", uid, element.type, ELEMENT_TYPES, (t) => ELEMENT_SCHEMAS[t].label)}
        <input type="text" class="cffm-pe-field-input cffm-pe-id" data-uid="${uid}" data-target="prop" data-key="id" value="${escapeAttr(element.id)}" title="element id"/>
        <input type="text" class="cffm-pe-field-input" data-uid="${uid}" data-target="prop" data-key="label" value="${escapeAttr(element.label)}" title="label"/>
        <button type="button" data-action="removeElement" data-uid="${uid}" title="Remove"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="cffm-pe-field cffm-pe-field-image">
        <label>Image</label>
        <div class="cffm-file">
          <input type="text" class="cffm-pe-field-input" data-uid="${uid}" data-target="prop" data-key="image" value="${escapeAttr(element.image ?? "")}" placeholder="optional"/>
          <button type="button" class="cffm-file-browse" data-picker="image" title="Browse"><i class="fa-solid fa-folder-open"></i></button>
        </div>
      </div>
      <div class="cffm-pe-fields">
        <div class="cffm-pe-field"><label>Hotspot X (0-1)</label><input type="number" class="cffm-pe-field-input" data-uid="${uid}" data-target="prop" data-key="x" value="${escapeAttr(element.x != null ? String(element.x) : "")}" min="0" max="1" step="0.01" placeholder="on background"/></div>
        <div class="cffm-pe-field"><label>Hotspot Y (0-1)</label><input type="number" class="cffm-pe-field-input" data-uid="${uid}" data-target="prop" data-key="y" value="${escapeAttr(element.y != null ? String(element.y) : "")}" min="0" max="1" step="0.01" placeholder="on background"/></div>
      </div>
      <div class="cffm-pe-fields">${configFields}</div>
      <div class="cffm-pe-flags">
        <label><input type="checkbox" class="cffm-pe-field-input" data-uid="${uid}" data-target="prop" data-key="hidden" ${element.hidden ? "checked" : ""}/> hidden</label>
        <label><input type="checkbox" class="cffm-pe-field-input" data-uid="${uid}" data-target="prop" data-key="disabled" ${element.disabled ? "checked" : ""}/> disabled</label>
      </div>
    </div>`;
  }

  private ruleHtml(rule: RuleDef): string {
    const uid = this.register({ kind: "rule", ref: rule });
    const actions = rule.actions.map((action) => this.actionHtml(action, rule)).join("");

    return `<div class="cffm-pe-card cffm-pe-rule">
      <div class="cffm-pe-card-head">
        <span class="cffm-pe-rule-title"><i class="fa-solid fa-scale-balanced"></i> Rule</span>
        <input type="text" class="cffm-pe-field-input" data-uid="${uid}" data-target="prop" data-key="label" value="${escapeAttr(rule.label ?? "")}" placeholder="label"/>
        <label class="cffm-pe-once"><input type="checkbox" class="cffm-pe-field-input" data-uid="${uid}" data-target="prop" data-key="once" ${rule.once ? "checked" : ""}/> once</label>
        <button type="button" data-action="removeRule" data-uid="${uid}" title="Remove"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="cffm-pe-sub"><span class="cffm-pe-sub-label">When</span>${this.conditionHtml(rule.condition, null)}</div>
      <div class="cffm-pe-sub"><span class="cffm-pe-sub-label">Do</span>
        <div class="cffm-pe-actions">${actions}</div>
        ${addRow("addAction", uid, ACTION_TYPES, (t) => ACTION_SCHEMAS[t].label, "Add action")}
      </div>
    </div>`;
  }

  private conditionHtml(condition: ConditionDef, parentList: ConditionDef[] | null): string {
    const uid = this.register({ kind: "condition", ref: condition, parentList });
    const schema = CONDITION_SCHEMAS[condition.type];
    const removeButton = parentList
      ? `<button type="button" data-action="removeCondition" data-uid="${uid}" title="Remove"><i class="fa-solid fa-xmark"></i></button>`
      : "";

    let inner = "";
    if (schema?.composite) {
      condition.children ??= [];
      const children = condition.children.map((child) => this.conditionHtml(child, condition.children!)).join("");
      inner = `<div class="cffm-pe-children">${children}</div>${addRow("addCondition", uid, CONDITION_TYPES, (t) => CONDITION_SCHEMAS[t].label, "Add condition")}`;
    } else {
      const params = condition.params ?? {};
      inner = `<div class="cffm-pe-fields">${(schema?.paramFields ?? [])
        .map((field) => this.fieldHtml(uid, "param", field, params[field.key]))
        .join("")}</div>`;
    }

    return `<div class="cffm-pe-cond">
      <div class="cffm-pe-cond-head">
        ${typeSelect("cffm-pe-type-cond", uid, condition.type, CONDITION_TYPES, (t) => CONDITION_SCHEMAS[t].label)}
        ${removeButton}
      </div>
      ${inner}
    </div>`;
  }

  private actionHtml(action: ActionDef, rule: RuleDef): string {
    const uid = this.register({ kind: "action", ref: action, rule });
    const schema = ACTION_SCHEMAS[action.type];
    const params = action.params ?? {};
    const fields = (schema?.paramFields ?? [])
      .map((field) => this.fieldHtml(uid, "param", field, params[field.key]))
      .join("");

    const fxButton =
      schema?.special === "sequence"
        ? `<button type="button" class="cffm-pe-fx" data-action="editFx" data-uid="${uid}"><i class="fa-solid fa-wand-magic-sparkles"></i> Edit FX (${(params.steps as unknown[])?.length ?? 0})</button>`
        : "";

    return `<div class="cffm-pe-action">
      <div class="cffm-pe-cond-head">
        ${typeSelect("cffm-pe-type-act", uid, action.type, ACTION_TYPES, (t) => ACTION_SCHEMAS[t].label)}
        ${fxButton}
        <button type="button" data-action="removeAction" data-uid="${uid}" title="Remove"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <div class="cffm-pe-fields">${fields}</div>
    </div>`;
  }

  private fieldHtml(uid: string, target: "config" | "param", field: FieldDef, value: unknown): string {
    const id = `${uid}-${field.key}`;
    const attrs = `class="cffm-pe-field-input" data-uid="${uid}" data-target="${target}" data-key="${field.key}"`;
    return fieldRowHtml(id, field, value, attrs);
  }

  private onFieldChange = (event: Event): void => {
    const el = event.target as HTMLInputElement | HTMLSelectElement;
    const node = this.map[el.dataset.uid ?? ""];
    const key = el.dataset.key;
    const target = el.dataset.target;
    if (!node || !key) return;

    if (target === "prop") {
      let value: unknown;
      if (el.type === "checkbox") value = (el as HTMLInputElement).checked;
      else if (el.type === "number") value = el.value === "" ? undefined : Number(el.value);
      else value = el.value;
      (node.ref as unknown as Record<string, unknown>)[key] = value;
      return;
    }

    const field = this.fieldDefFor(node, target, key);
    if (!field) return;
    const raw = field.type === "checkbox" ? (el as HTMLInputElement).checked : el.value;
    const value = coerceFieldValue(field, raw);

    if (target === "config" && node.kind === "element") {
      (node.ref.config ??= {})[key] = value;
    } else if (target === "param") {
      const ref = node.ref as { params?: Record<string, unknown> };
      (ref.params ??= {})[key] = value;
    }
  };

  private onMetaChange = (event: Event): void => {
    const el = event.target as HTMLInputElement;
    const key = el.dataset.key;
    if (!key) return;
    (this.def as unknown as Record<string, unknown>)[key] = el.value;
  };

  private fieldDefFor(node: NodeRef, target: string | undefined, key: string): FieldDef | undefined {
    if (target === "config" && node.kind === "element") {
      return ELEMENT_SCHEMAS[node.ref.type]?.configFields.find((f) => f.key === key);
    }
    if (target === "param" && node.kind === "condition") {
      return CONDITION_SCHEMAS[node.ref.type]?.paramFields.find((f) => f.key === key);
    }
    if (target === "param" && node.kind === "action") {
      return ACTION_SCHEMAS[node.ref.type]?.paramFields.find((f) => f.key === key);
    }
    return undefined;
  }

  private changeElementType(uid: string | undefined, type: string): void {
    const node = this.map[uid ?? ""];
    if (node?.kind !== "element") return;
    node.ref.type = type;
    node.ref.config = { ...createElementDef(type).config };
    this.render();
  }

  private changeConditionType(uid: string | undefined, type: string): void {
    const node = this.map[uid ?? ""];
    if (node?.kind !== "condition") return;
    const fresh = createConditionDef(type);
    node.ref.type = type;
    node.ref.params = fresh.params;
    node.ref.children = fresh.children;
    this.render();
  }

  private changeActionType(uid: string | undefined, type: string): void {
    const node = this.map[uid ?? ""];
    if (node?.kind !== "action") return;
    node.ref.type = type;
    node.ref.params = createActionDef(type).params;
    this.render();
  }

  _addElement(target: HTMLElement): void {
    const type = target.closest(".cffm-pe-add")?.querySelector("select")?.value;
    if (!type) return;
    this.def.elements.push(createElementDef(type));
    this.render();
  }

  _removeElement(uid: string | undefined): void {
    const node = this.map[uid ?? ""];
    if (node?.kind !== "element") return;
    this.def.elements = this.def.elements.filter((el) => el !== node.ref);
    this.render();
  }

  _addRule(): void {
    this.def.rules.push({
      id: foundry?.utils?.randomID?.() ?? `rule-${Math.floor(Math.random() * 1e8)}`,
      condition: createConditionDef("allOf"),
      actions: [],
    });
    this.render();
  }

  _removeRule(uid: string | undefined): void {
    const node = this.map[uid ?? ""];
    if (node?.kind !== "rule") return;
    this.def.rules = this.def.rules.filter((rule) => rule !== node.ref);
    this.render();
  }

  _addAction(target: HTMLElement): void {
    const node = this.map[target.dataset.uid ?? ""];
    if (node?.kind !== "rule") return;
    const type = target.closest(".cffm-pe-add")?.querySelector("select")?.value;
    if (!type) return;
    node.ref.actions.push(createActionDef(type));
    this.render();
  }

  _removeAction(uid: string | undefined): void {
    const node = this.map[uid ?? ""];
    if (node?.kind !== "action") return;
    node.rule.actions = node.rule.actions.filter((action) => action !== node.ref);
    this.render();
  }

  _addCondition(target: HTMLElement): void {
    const node = this.map[target.dataset.uid ?? ""];
    if (node?.kind !== "condition") return;
    const type = target.closest(".cffm-pe-add")?.querySelector("select")?.value;
    if (!type) return;
    node.ref.children ??= [];
    node.ref.children.push(createConditionDef(type));
    this.render();
  }

  _removeCondition(uid: string | undefined): void {
    const node = this.map[uid ?? ""];
    if (node?.kind !== "condition" || !node.parentList) return;
    const index = node.parentList.indexOf(node.ref);
    if (index >= 0) node.parentList.splice(index, 1);
    this.render();
  }

  _editFx(uid: string | undefined): void {
    const node = this.map[uid ?? ""];
    if (node?.kind !== "action") return;
    const ref = node.ref;
    const steps = (ref.params?.steps as any[]) ?? [];
    const editor = new SequenceFlowEditor(
      { id: "cffm-flow-fx-editor", window: { title: "Edit puzzle FX" } },
      {
        initialSteps: steps,
        onSave: (saved) => {
          (ref.params ??= {}).steps = saved;
          this.render();
        },
      },
    );
    editor.render(true);
  }

  _save(): void {
    const def = this.serialize();
    if (!def.id || !def.name) {
      ui.notifications?.error?.("Puzzle needs an id and a name");
      return;
    }
    void this.service
      .saveDef(def)
      .then(() => {
        ui.notifications?.info?.(`Saved "${def.name}"`);
        this.onSaved?.();
        void this.close();
      })
      .catch((error) => log.error("Puzzle save failed", error));
  }

  private serialize(): PuzzleDef {
    return {
      id: this.def.id,
      name: this.def.name,
      ...(this.def.description ? { description: this.def.description } : {}),
      ...(this.def.background ? { background: this.def.background } : {}),
      ...(this.def.variables ? { variables: this.def.variables } : {}),
      elements: this.def.elements.map((el) => cleanElement(el)),
      rules: this.def.rules.map((rule) => cleanRule(rule)),
    };
  }
}

function prune(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === "" || value == null) continue;
    if (Array.isArray(value) && value.length === 0) continue;
    result[key] = value;
  }
  return result;
}

function cleanElement(el: PuzzleElementDef): PuzzleElementDef {
  return {
    id: el.id,
    type: el.type,
    label: el.label,
    config: prune(el.config ?? {}),
    ...(el.image ? { image: el.image } : {}),
    ...(el.x != null ? { x: el.x } : {}),
    ...(el.y != null ? { y: el.y } : {}),
    ...(el.hidden ? { hidden: true } : {}),
    ...(el.disabled ? { disabled: true } : {}),
  };
}

function cleanCondition(condition: ConditionDef): ConditionDef {
  const params = prune(condition.params ?? {});
  return {
    type: condition.type,
    ...(Object.keys(params).length ? { params } : {}),
    ...(condition.children ? { children: condition.children.map(cleanCondition) } : {}),
  };
}

function cleanAction(action: ActionDef): ActionDef {
  return { type: action.type, params: prune(action.params ?? {}) };
}

function cleanRule(rule: RuleDef): RuleDef {
  return {
    id: rule.id,
    ...(rule.label ? { label: rule.label } : {}),
    ...(rule.once ? { once: true } : {}),
    condition: cleanCondition(rule.condition),
    actions: rule.actions.map(cleanAction),
  };
}
