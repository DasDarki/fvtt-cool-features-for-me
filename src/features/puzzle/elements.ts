import type { PuzzleElementDef, ElementState, ElementRuntimeState, Primitive } from "./model";
import { lineTraceElement } from "./line-trace";
import { memoryElement } from "./memory";
import { checkElement } from "./check";
import { itemSequenceElement } from "./item-sequence";
import { patternPadElement } from "./pattern-pad";
import { sudokuElement } from "./sudoku";
import { nonogramElement } from "./nonogram";

export interface ElementInteraction {
  action: string;
  value?: unknown;
}

export interface ElementContext {
  def: PuzzleElementDef;
  runtime: ElementRuntimeState;
}

export interface InteractionOutcome {
  state: ElementState;
  activated?: boolean;
  message?: string;
}

export interface ElementRenderContext {
  def: PuzzleElementDef;
  runtime: ElementRuntimeState;
  isGM: boolean;
}

export interface ElementController {
  commit(interaction: ElementInteraction): void;
  emitLive(payload: unknown): void;
  onLive(handler: (payload: any, userId: string | undefined) => void): void;
}

export interface ElementType {
  id: string;
  label: string;
  createState(def: PuzzleElementDef): ElementState;
  interactions(ctx: ElementContext): ElementInteraction[];
  apply(ctx: ElementContext, interaction: ElementInteraction): InteractionOutcome;
  isCorrect?(ctx: ElementContext): boolean;
  describe?(ctx: ElementContext): string;
  interactionLabel?(interaction: ElementInteraction): string;
  render?(ctx: ElementRenderContext): string;
  hydrate?(root: HTMLElement, ctx: ElementRenderContext, controller: ElementController): void;
}

const switchElement: ElementType = {
  id: "switch",
  label: "Switch / Button",
  createState: (def) => (def.config?.initial as boolean) ?? false,
  interactions: (ctx) => (ctx.def.config?.momentary ? [{ action: "press" }] : [{ action: "toggle" }]),
  apply: (ctx, _interaction) => {
    if (ctx.def.config?.momentary) return { state: true, activated: true };
    const next = ctx.runtime.state !== true;
    return { state: next, activated: next };
  },
  isCorrect: (ctx) => {
    const expected = ctx.def.config?.correct;
    if (expected == null) return ctx.runtime.state === true;
    return ctx.runtime.state === expected;
  },
  describe: (ctx) => (ctx.runtime.state === true ? "On" : "Off"),
  interactionLabel: (interaction) => (interaction.action === "press" ? "Press" : "Toggle"),
};

const socketElement: ElementType = {
  id: "socket",
  label: "Socket / Slot",
  createState: (_def) => null,
  interactions: (ctx) => {
    if (ctx.runtime.state != null) return [{ action: "remove" }];
    const accepts = (ctx.def.config?.accepts as unknown[]) ?? [];
    return accepts.map((value) => ({ action: "insert", value }));
  },
  apply: (_ctx, interaction) => {
    if (interaction.action === "remove") return { state: null };
    return { state: (interaction.value as Primitive) ?? null, activated: true };
  },
  isCorrect: (ctx) => {
    const correct = ctx.def.config?.correct;
    if (correct == null) return ctx.runtime.state != null;
    return ctx.runtime.state === correct;
  },
  describe: (ctx) => (ctx.runtime.state == null ? "Empty" : `Holds: ${ctx.runtime.state}`),
  interactionLabel: (interaction) =>
    interaction.action === "remove" ? "Remove" : `Insert ${interaction.value}`,
};

const offeringElement: ElementType = {
  id: "offering",
  label: "Offering / Sacrifice",
  createState: (_def) => 0,
  interactions: (ctx) => {
    const step = (ctx.def.config?.step as number) ?? 1;
    return [{ action: "offer", value: step }];
  },
  apply: (ctx, interaction) => {
    const current = typeof ctx.runtime.state === "number" ? ctx.runtime.state : 0;
    const amount = typeof interaction.value === "number" ? interaction.value : 1;
    return { state: current + amount, activated: true };
  },
  isCorrect: (ctx) => {
    const required = (ctx.def.config?.required as number) ?? 1;
    const current = typeof ctx.runtime.state === "number" ? ctx.runtime.state : 0;
    return current >= required;
  },
  describe: (ctx) => {
    const required = (ctx.def.config?.required as number) ?? 1;
    const current = typeof ctx.runtime.state === "number" ? ctx.runtime.state : 0;
    return `${current} / ${required} offered`;
  },
  interactionLabel: (interaction) => `Offer ${interaction.value ?? ""}`.trim(),
};

export const builtinElements: ElementType[] = [
  switchElement,
  socketElement,
  offeringElement,
  lineTraceElement,
  memoryElement,
  checkElement,
  itemSequenceElement,
  patternPadElement,
  sudokuElement,
  nonogramElement,
];
