import type { ConditionDef, ElementState, Primitive } from "./model";

export interface ConditionContext {
  variables: Record<string, Primitive>;
  solved: boolean;
  sequence: string[];
  elementState(elementId: string): ElementState | undefined;
  isElementCorrect(elementId: string): boolean;
  elementIds(): string[];
  puzzleSolved(puzzleId: string): boolean;
  getGlobal(name: string): Primitive | undefined;
  getActorVar(name: string): Primitive | undefined;
  evaluate(condition: ConditionDef): boolean;
}

export interface ConditionType {
  id: string;
  evaluate(condition: ConditionDef, ctx: ConditionContext): boolean;
}

const elementState: ConditionType = {
  id: "elementState",
  evaluate: (condition, ctx) => {
    const params = condition.params ?? {};
    const state = ctx.elementState(String(params.elementId));
    if (params.key != null && state != null && typeof state === "object") {
      return (state as Record<string, Primitive>)[String(params.key)] === params.equals;
    }
    return state === params.equals;
  },
};

const elementsCorrect: ConditionType = {
  id: "elementsCorrect",
  evaluate: (condition, ctx) => {
    const ids = (condition.params?.elementIds as string[]) ?? ctx.elementIds();
    return ids.every((id) => ctx.isElementCorrect(id));
  },
};

const allOf: ConditionType = {
  id: "allOf",
  evaluate: (condition, ctx) => (condition.children ?? []).every((child) => ctx.evaluate(child)),
};

const anyOf: ConditionType = {
  id: "anyOf",
  evaluate: (condition, ctx) => (condition.children ?? []).some((child) => ctx.evaluate(child)),
};

const notCondition: ConditionType = {
  id: "not",
  evaluate: (condition, ctx) => !(condition.children ?? []).some((child) => ctx.evaluate(child)),
};

const sequenceOrder: ConditionType = {
  id: "sequenceOrder",
  evaluate: (condition, ctx) => {
    const order = (condition.params?.order as string[]) ?? [];
    const mode = String(condition.params?.mode ?? "exact");
    const sequence = ctx.sequence;
    if (mode === "prefix") return order.every((id, index) => sequence[index] === id);
    return sequence.length === order.length && order.every((id, index) => sequence[index] === id);
  },
};

const variable: ConditionType = {
  id: "variable",
  evaluate: (condition, ctx) => {
    const params = condition.params ?? {};
    const value = ctx.variables[String(params.name)];
    const target = params.value as Primitive;
    switch (String(params.op ?? "==")) {
      case ">":
        return Number(value) > Number(target);
      case ">=":
        return Number(value) >= Number(target);
      case "<":
        return Number(value) < Number(target);
      case "<=":
        return Number(value) <= Number(target);
      case "!=":
        return value !== target;
      default:
        return value === target;
    }
  },
};

const solved: ConditionType = {
  id: "solved",
  evaluate: (_condition, ctx) => ctx.solved,
};

const puzzleSolved: ConditionType = {
  id: "puzzleSolved",
  evaluate: (condition, ctx) => ctx.puzzleSolved(String(condition.params?.puzzleId ?? "")),
};

const globalFlag: ConditionType = {
  id: "globalFlag",
  evaluate: (condition, ctx) => {
    const value = ctx.getGlobal(String(condition.params?.name ?? ""));
    return value === (condition.params?.equals ?? true);
  },
};

const actorFlag: ConditionType = {
  id: "actorFlag",
  evaluate: (condition, ctx) => {
    const value = ctx.getActorVar(String(condition.params?.name ?? ""));
    return value === (condition.params?.equals ?? true);
  },
};

export const builtinConditions: ConditionType[] = [
  elementState,
  elementsCorrect,
  allOf,
  anyOf,
  notCondition,
  sequenceOrder,
  variable,
  solved,
  puzzleSolved,
  globalFlag,
  actorFlag,
];
