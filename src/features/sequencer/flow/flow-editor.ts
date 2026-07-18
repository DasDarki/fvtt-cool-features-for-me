import { log } from "../../../core/logger";
import { playbackManager } from "../playback-manager";
import type { SequencePlayback } from "../playback";
import {
  STEP_DEFS,
  STEP_ORDER,
  coerceValue,
  sequenceToCode,
  buildSequence,
  type FieldDef,
  type EditorStep,
} from "../editor/step-defs";
import { bindFilePickers, fileFieldHtml } from "../editor/file-picker";
import {
  createFlowGraph,
  createFlowNode,
  compileFlow,
  type FlowGraph,
  type FlowNode,
} from "./flow-graph";

const ApplicationV2Base: any = foundry.applications.api.ApplicationV2;

const NODE_WIDTH = 220;
const PORT_Y = 25;

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, "&quot;");
}

type DragState =
  | { kind: "pan"; startX: number; startY: number; panX: number; panY: number }
  | { kind: "node"; id: string; offsetX: number; offsetY: number }
  | { kind: "wire"; from: string }
  | null;

export class SequenceFlowEditor extends ApplicationV2Base {
  static DEFAULT_OPTIONS = {
    id: "cffm-flow-editor",
    tag: "div",
    classes: ["cool-features-for-me", "cffm-flow-editor"],
    window: {
      title: "cool-features-for-me.flowEditor.title",
      icon: "fa-solid fa-diagram-project",
      resizable: true,
    },
    position: { width: 900, height: 640 },
    actions: {
      addNode(this: any, _event: Event, target: HTMLElement): void {
        this._addNode(target.dataset.nodeType);
      },
      removeNode(this: any, _event: Event, target: HTMLElement): void {
        this._removeNode(target.dataset.id);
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
      save(this: any): void {
        this._save();
      },
    },
  };

  private graph: FlowGraph = createFlowGraph();
  private onSave: ((steps: EditorStep[]) => void) | null = null;
  private pan = { x: 0, y: 0 };
  private zoom = 1;
  private playbackName = "";
  private currentPlayback: SequencePlayback | null = null;
  private drag: DragState = null;

  private canvasEl: HTMLElement | null = null;
  private worldEl: HTMLElement | null = null;
  private svgEl: SVGElement | null = null;
  private menuEl: HTMLElement | null = null;

  constructor(
    options: object = {},
    config: { initialSteps?: EditorStep[]; onSave?: (steps: EditorStep[]) => void } = {},
  ) {
    super(options);
    this.onSave = config.onSave ?? null;
    if (config.initialSteps?.length) this.graph = buildGraphFromSteps(config.initialSteps);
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

    this.canvasEl = root.querySelector(".cffm-flow-canvas");
    this.worldEl = root.querySelector(".cffm-flow-world");
    this.svgEl = root.querySelector(".cffm-flow-wires");

    this.applyTransform();
    this.canvasEl?.addEventListener("pointerdown", this.onPointerDown);
    this.canvasEl?.addEventListener("wheel", this.onWheel, { passive: false });
    this.svgEl?.addEventListener("click", this.onWireClick);
    this.renderWires();

    root.querySelector<HTMLInputElement>(".cffm-play-name")?.addEventListener("input", (event) => {
      this.playbackName = (event.target as HTMLInputElement).value;
    });

    root.querySelectorAll<HTMLElement>(".cffm-flow-field").forEach((element) => {
      element.addEventListener("change", this.onFieldChange);
    });

    root.querySelectorAll<HTMLInputElement>(".cffm-flow-async-input").forEach((element) => {
      element.addEventListener("change", (event) => {
        const input = event.target as HTMLInputElement;
        const node = this.node(input.dataset.id);
        if (node) node.async = input.checked;
        this.refreshCode();
      });
    });

    bindFilePickers(root);
  }

  private buildHtml(): string {
    const palette = STEP_ORDER.map(
      (type) =>
        `<button type="button" data-action="addNode" data-node-type="${type}"><i class="${STEP_DEFS[type].icon}"></i> ${STEP_DEFS[type].label}</button>`,
    ).join("");

    const toolbar = `
      <div class="cffm-flow-toolbar">
        <div class="cffm-flow-palette">${palette}</div>
        <div class="cffm-flow-playbar">
          ${this.onSave ? `<button type="button" class="cffm-flow-save" data-action="save"><i class="fa-solid fa-floppy-disk"></i> Save</button>` : ""}
          <input type="text" class="cffm-play-name" placeholder="playback name" value="${escapeAttr(this.playbackName)}"/>
          <button type="button" class="cffm-play" data-action="play"><i class="fa-solid fa-play"></i> Play</button>
          <button type="button" class="cffm-stop" data-action="stop"><i class="fa-solid fa-stop"></i> Stop</button>
          <button type="button" data-action="copyCode"><i class="fa-solid fa-copy"></i> Copy</button>
          <button type="button" data-action="clear"><i class="fa-solid fa-trash"></i> Clear</button>
        </div>
      </div>`;

    const nodes = this.graph.nodes.map((node) => this.nodeHtml(node)).join("");
    const canvas = `
      <div class="cffm-flow-canvas">
        <div class="cffm-flow-world">
          <svg class="cffm-flow-wires" xmlns="http://www.w3.org/2000/svg"></svg>
          ${nodes}
        </div>
      </div>`;

    const code = sequenceToCode(compileFlow(this.graph));
    const footer = `<textarea class="cffm-flow-code" readonly rows="3">${escapeHtml(code)}</textarea>`;

    return `<div class="cffm-flow-body">${toolbar}${canvas}${footer}</div>`;
  }

  private nodeHtml(node: FlowNode): string {
    const style = `left:${node.x}px;top:${node.y}px`;
    if (node.type === "start") {
      return `
        <div class="cffm-flow-node cffm-flow-start" data-id="${node.id}" style="${style}">
          <div class="cffm-flow-node-header" data-role="drag">
            <i class="fa-solid fa-flag"></i>
            <span class="cffm-flow-node-title">Start</span>
            <span class="cffm-flow-port port-out" data-role="port-out" data-id="${node.id}"></span>
          </div>
        </div>`;
    }

    const def = STEP_DEFS[node.type];
    const fields = def.fields.map((field) => this.fieldHtml(node, field)).join("");
    return `
      <div class="cffm-flow-node" data-id="${node.id}" style="${style}">
        <div class="cffm-flow-node-header" data-role="drag">
          <span class="cffm-flow-port port-in" data-role="port-in" data-id="${node.id}"></span>
          <i class="${def.icon}"></i>
          <span class="cffm-flow-node-title">${def.label}</span>
          <label class="cffm-flow-async" title="Fire without blocking the flow">
            <input type="checkbox" class="cffm-flow-async-input" data-id="${node.id}" ${node.async ? "checked" : ""}/> async
          </label>
          <button type="button" class="cffm-flow-remove" data-action="removeNode" data-id="${node.id}" title="Remove"><i class="fa-solid fa-xmark"></i></button>
          <span class="cffm-flow-port port-out" data-role="port-out" data-id="${node.id}"></span>
        </div>
        <div class="cffm-flow-node-body">${fields}</div>
      </div>`;
  }

  private fieldHtml(node: FlowNode, field: FieldDef): string {
    const value = node.params[field.key];
    const id = `${node.id}-${field.key}`;
    const attrs = `class="cffm-flow-field" data-id="${node.id}" data-key="${field.key}"`;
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

  private onFieldChange = (event: Event): void => {
    const element = event.target as HTMLInputElement | HTMLSelectElement;
    const node = this.node(element.dataset.id);
    const key = element.dataset.key;
    if (!node || !key) return;
    const field = STEP_DEFS[node.type]?.fields.find((candidate) => candidate.key === key);
    if (!field) return;
    const raw = field.type === "checkbox" ? (element as HTMLInputElement).checked : element.value;
    node.params[key] = coerceValue(field, raw);
    this.refreshCode();
  };

  private onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;

    const outPort = target.closest<HTMLElement>('[data-role="port-out"]');
    if (outPort?.dataset.id) {
      this.beginWire(outPort.dataset.id);
      this.renderWires(this.tempWirePath(event));
      this.addWindowDragListeners();
      return;
    }

    if (target.closest("button, input, select, textarea, label, .cffm-flow-port")) return;

    const nodeEl = target.closest<HTMLElement>(".cffm-flow-node");
    if (nodeEl?.dataset.id) {
      const node = this.node(nodeEl.dataset.id);
      if (!node) return;
      const point = this.screenToWorld(event.clientX, event.clientY);
      this.drag = { kind: "node", id: node.id, offsetX: point.x - node.x, offsetY: point.y - node.y };
      this.addWindowDragListeners();
      return;
    }

    this.drag = {
      kind: "pan",
      startX: event.clientX,
      startY: event.clientY,
      panX: this.pan.x,
      panY: this.pan.y,
    };
    this.addWindowDragListeners();
  };

  private onPointerMove = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag) return;

    if (drag.kind === "pan") {
      this.pan = { x: drag.panX + (event.clientX - drag.startX), y: drag.panY + (event.clientY - drag.startY) };
      this.applyTransform();
    } else if (drag.kind === "node") {
      const node = this.node(drag.id);
      if (!node) return;
      const point = this.screenToWorld(event.clientX, event.clientY);
      node.x = Math.round(point.x - drag.offsetX);
      node.y = Math.round(point.y - drag.offsetY);
      const element = this.nodeEl(drag.id);
      if (element) {
        element.style.left = `${node.x}px`;
        element.style.top = `${node.y}px`;
      }
      this.renderWires();
    } else {
      this.renderWires(this.tempWirePath(event));
    }
  };

  private onPointerUp = (event: PointerEvent): void => {
    const drag = this.drag;
    this.drag = null;
    this.removeWindowDragListeners();
    if (!drag) return;

    if (drag.kind === "wire") {
      const element = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
      const inPort = element?.closest<HTMLElement>('[data-role="port-in"]');
      if (inPort?.dataset.id && inPort.dataset.id !== drag.from) {
        this.connect(drag.from, inPort.dataset.id);
        this.render();
      } else {
        this.render();
        this.openNodeMenu(event.clientX, event.clientY, drag.from);
      }
    }
  };

  private onWireClick = (event: Event): void => {
    const path = (event.target as HTMLElement).closest("path.cffm-wire");
    if (!path) return;
    const from = path.getAttribute("data-from");
    const to = path.getAttribute("data-to");
    if (!from || !to) return;
    this.graph.wires = this.graph.wires.filter((wire) => !(wire.from === from && wire.to === to));
    this.render();
  };

  private beginWire(from: string): void {
    this.drag = { kind: "wire", from };
  }

  private connect(from: string, to: string): void {
    this.graph.wires = this.graph.wires.filter((wire) => wire.from !== from);
    this.graph.wires.push({ from, to });
  }

  private openNodeMenu(clientX: number, clientY: number, fromId: string): void {
    this.closeNodeMenu();
    const menu = document.createElement("div");
    menu.className = "cffm-flow-menu cool-features-for-me";
    menu.style.left = `${clientX}px`;
    menu.style.top = `${clientY}px`;
    menu.innerHTML = STEP_ORDER.map(
      (type) =>
        `<button type="button" data-type="${type}"><i class="${STEP_DEFS[type].icon}"></i> ${STEP_DEFS[type].label}</button>`,
    ).join("");

    menu.addEventListener("pointerdown", (event) => event.stopPropagation());
    menu.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>("button[data-type]");
      if (!button?.dataset.type) return;
      const world = this.screenToWorld(clientX, clientY);
      const node = createFlowNode(button.dataset.type, Math.round(world.x), Math.round(world.y - PORT_Y));
      this.graph.nodes.push(node);
      this.connect(fromId, node.id);
      this.closeNodeMenu();
      this.render();
    });

    document.body.appendChild(menu);
    this.menuEl = menu;
    document.addEventListener("pointerdown", this.closeMenuOnOutside);
  }

  private closeMenuOnOutside = (): void => {
    this.closeNodeMenu();
  };

  private closeNodeMenu(): void {
    document.removeEventListener("pointerdown", this.closeMenuOnOutside);
    this.menuEl?.remove();
    this.menuEl = null;
  }

  _onClose(options: unknown): void {
    super._onClose?.(options);
    this.removeWindowDragListeners();
    this.closeNodeMenu();
  }

  private addWindowDragListeners(): void {
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
  }

  private removeWindowDragListeners(): void {
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvasEl?.getBoundingClientRect();
    const left = rect?.left ?? 0;
    const top = rect?.top ?? 0;
    return {
      x: (clientX - left - this.pan.x) / this.zoom,
      y: (clientY - top - this.pan.y) / this.zoom,
    };
  }

  private applyTransform(): void {
    if (this.worldEl) {
      this.worldEl.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px) scale(${this.zoom})`;
    }
  }

  private onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const rect = this.canvasEl?.getBoundingClientRect();
    if (!rect) return;
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    const worldX = (mx - this.pan.x) / this.zoom;
    const worldY = (my - this.pan.y) / this.zoom;
    const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
    const newZoom = Math.max(0.3, Math.min(2.5, this.zoom * factor));
    this.pan = { x: mx - worldX * newZoom, y: my - worldY * newZoom };
    this.zoom = newZoom;
    this.applyTransform();
  };

  private tempWirePath(event: PointerEvent): string | undefined {
    const from = this.node(this.drag?.kind === "wire" ? this.drag.from : undefined);
    if (!from) return undefined;
    const a = this.portOut(from);
    const b = this.screenToWorld(event.clientX, event.clientY);
    return this.wirePath(a.x, a.y, b.x, b.y);
  }

  private renderWires(temp?: string): void {
    if (!this.svgEl) return;
    const byId = new Map(this.graph.nodes.map((node) => [node.id, node] as const));
    const parts: string[] = [];
    for (const wire of this.graph.wires) {
      const from = byId.get(wire.from);
      const to = byId.get(wire.to);
      if (!from || !to) continue;
      const a = this.portOut(from);
      const b = this.portIn(to);
      parts.push(
        `<path class="cffm-wire" data-from="${wire.from}" data-to="${wire.to}" d="${this.wirePath(a.x, a.y, b.x, b.y)}"/>`,
      );
    }
    if (temp) parts.push(`<path class="cffm-wire cffm-wire-temp" d="${temp}"/>`);
    this.svgEl.innerHTML = parts.join("");
  }

  private portOut(node: FlowNode): { x: number; y: number } {
    return { x: node.x + NODE_WIDTH, y: node.y + PORT_Y };
  }

  private portIn(node: FlowNode): { x: number; y: number } {
    return { x: node.x, y: node.y + PORT_Y };
  }

  private wirePath(x1: number, y1: number, x2: number, y2: number): string {
    const dx = Math.max(40, Math.abs(x2 - x1) * 0.5);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  }

  private node(id: string | undefined): FlowNode | undefined {
    if (!id) return undefined;
    return this.graph.nodes.find((candidate) => candidate.id === id);
  }

  private nodeEl(id: string): HTMLElement | null {
    return (this.element as HTMLElement)?.querySelector(`.cffm-flow-node[data-id="${id}"]`) ?? null;
  }

  private refreshCode(): void {
    const output = (this.element as HTMLElement)?.querySelector<HTMLTextAreaElement>(".cffm-flow-code");
    if (output) output.value = sequenceToCode(compileFlow(this.graph));
  }

  _addNode(type: string | undefined): void {
    if (!type || !STEP_DEFS[type]) return;
    const rect = this.canvasEl?.getBoundingClientRect();
    const center = rect
      ? this.screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2)
      : { x: 200, y: 120 };
    const offset = (this.graph.nodes.length % 6) * 26;
    this.graph.nodes.push(createFlowNode(type, Math.round(center.x - NODE_WIDTH / 2 + offset), Math.round(center.y - 40 + offset)));
    this.render();
  }

  _removeNode(id: string | undefined): void {
    const node = this.node(id);
    if (!node || node.type === "start") return;
    this.graph.nodes = this.graph.nodes.filter((candidate) => candidate.id !== id);
    this.graph.wires = this.graph.wires.filter((wire) => wire.from !== id && wire.to !== id);
    this.render();
  }

  _clear(): void {
    this.graph = createFlowGraph();
    this.render();
  }

  _play(): void {
    const name = this.playbackName.trim() || undefined;
    this.currentPlayback = buildSequence(compileFlow(this.graph)).play({ name });
    this.currentPlayback.finished.catch((error) => log.error("Flow playback failed", error));
  }

  _stop(): void {
    const name = this.playbackName.trim();
    if (name) playbackManager.stop(name);
    this.currentPlayback?.stop();
    this.currentPlayback = null;
  }

  async _copyCode(): Promise<void> {
    const code = sequenceToCode(compileFlow(this.graph));
    try {
      if (game.clipboard?.copyPlainText) await game.clipboard.copyPlainText(code);
      else await navigator.clipboard.writeText(code);
      ui.notifications?.info?.("Flow code copied to clipboard");
    } catch (error) {
      log.error("Failed to copy flow code", error);
    }
  }

  _save(): void {
    this.onSave?.(compileFlow(this.graph));
    void this.close();
  }
}

function buildGraphFromSteps(steps: EditorStep[]): FlowGraph {
  const graph = createFlowGraph();
  const start = graph.nodes[0];
  let previousId = start.id;
  let y = start.y;
  const x = start.x + 260;

  for (const step of steps) {
    const node = createFlowNode(step.type, x, y);
    node.params = { ...step.params };
    node.async = step.async;
    graph.nodes.push(node);
    graph.wires.push({ from: previousId, to: node.id });
    previousId = node.id;
    y += 140;
  }

  return graph;
}
