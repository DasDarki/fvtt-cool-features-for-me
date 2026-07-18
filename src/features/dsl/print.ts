import { CONDITION_SCHEMAS } from "../puzzle/ui/schemas";
import type { EditorStep } from "../sequencer/editor/step-defs";
import type { PuzzleDef, PuzzleElementDef, RuleDef, ConditionDef, ActionDef } from "../puzzle/model";
import type { CutsceneDef, CutsceneStep } from "../cutscene/model";

function isBare(value: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9_-]*$/.test(value) && value !== "true" && value !== "false";
}

function fmt(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((v) => fmt(v)).join(", ")}]`;
  if (typeof value === "string") return isBare(value) ? value : JSON.stringify(value);
  return String(value);
}

function printArgs(params: Record<string, unknown> | undefined): string {
  if (!params) return "";
  const parts = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== "" && value !== null)
    .map(([key, value]) => `${key}: ${fmt(value)}`);
  return parts.join(", ");
}

function pad(depth: number): string {
  return "  ".repeat(depth);
}

function printStep(step: EditorStep, depth: number): string {
  const args = printArgs(step.params as Record<string, unknown>);
  return `${pad(depth)}${step.type}${step.async ? " async" : ""}${args ? ` ${args}` : ""}`;
}

function printCondition(condition: ConditionDef, depth: number, prefix: string): string[] {
  const schema = CONDITION_SCHEMAS[condition.type];
  const args = printArgs(condition.params);
  const head = `${pad(depth)}${prefix}${condition.type}${args ? ` ${args}` : ""}`;
  if (!schema?.composite) return [head];
  const lines = [`${head} {`];
  for (const child of condition.children ?? []) lines.push(...printCondition(child, depth + 1, ""));
  lines.push(`${pad(depth)}}`);
  return lines;
}

function printAction(action: ActionDef, depth: number): string[] {
  const params = { ...(action.params ?? {}) };
  const steps = params.steps as EditorStep[] | undefined;
  delete params.steps;
  const args = printArgs(params);
  const head = `${pad(depth)}${action.type}${args ? ` ${args}` : ""}`;
  if (!Array.isArray(steps) || !steps.length) return [head];
  return [`${head} {`, ...steps.map((step) => printStep(step, depth + 1)), `${pad(depth)}}`];
}

function printElement(element: PuzzleElementDef, depth: number): string[] {
  const lines = [`${pad(depth)}${element.type} ${element.id} {`];
  const inner = depth + 1;
  if (element.label && element.label !== element.id) lines.push(`${pad(inner)}label: ${fmt(element.label)}`);
  if (element.image) lines.push(`${pad(inner)}image: ${fmt(element.image)}`);
  if (element.x != null) lines.push(`${pad(inner)}x: ${element.x}`);
  if (element.y != null) lines.push(`${pad(inner)}y: ${element.y}`);
  if (element.hidden) lines.push(`${pad(inner)}hidden: true`);
  if (element.disabled) lines.push(`${pad(inner)}disabled: true`);
  for (const [key, value] of Object.entries(element.config ?? {})) {
    lines.push(`${pad(inner)}${key}: ${fmt(value)}`);
  }
  lines.push(`${pad(depth)}}`);
  return lines;
}

function printRule(rule: RuleDef, depth: number): string[] {
  const lines = [`${pad(depth)}rule ${rule.id}${rule.once ? " once" : ""} {`];
  lines.push(...printCondition(rule.condition, depth + 1, "when "));
  lines.push(`${pad(depth + 1)}do {`);
  for (const action of rule.actions) lines.push(...printAction(action, depth + 2));
  lines.push(`${pad(depth + 1)}}`);
  lines.push(`${pad(depth)}}`);
  return lines;
}

export function printPuzzle(def: PuzzleDef): string {
  const lines: string[] = [`puzzle ${fmt(def.id)} {`];
  if (def.name) lines.push(`  name: ${fmt(def.name)}`);
  if (def.description) lines.push(`  description: ${fmt(def.description)}`);
  if (def.background) lines.push(`  background: ${fmt(def.background)}`);
  for (const element of def.elements) {
    lines.push("");
    lines.push(...printElement(element, 1));
  }
  for (const rule of def.rules) {
    lines.push("");
    lines.push(...printRule(rule, 1));
  }
  lines.push("}");
  return lines.join("\n");
}

export function printSequence(id: string, steps: EditorStep[]): string {
  return [`sequence ${fmt(id)} {`, ...steps.map((step) => printStep(step, 1)), "}"].join("\n");
}

function printCutsceneStep(step: CutsceneStep, depth: number): string[] {
  const s = { ...(step as Record<string, unknown>) };
  delete s.type;
  if (step.type === "fx") {
    const steps = (s.steps as EditorStep[]) ?? [];
    if (!steps.length) return [`${pad(depth)}fx`];
    return [`${pad(depth)}fx {`, ...steps.map((st) => printStep(st, depth + 1)), `${pad(depth)}}`];
  }
  let parts = "";
  if (step.type === "character") {
    if (s.id) {
      parts += ` ${s.id as string}`;
      delete s.id;
    }
    if (s.action) {
      parts += ` ${s.action as string}`;
      delete s.action;
    }
  }
  const args = printArgs(s);
  return [`${pad(depth)}${step.type}${parts}${args ? ` ${args}` : ""}`];
}

export function printCutscene(def: CutsceneDef): string {
  const lines: string[] = [`cutscene ${fmt(def.id)} {`];
  if (def.name && def.name !== def.id) lines.push(`  name: ${fmt(def.name)}`);
  for (const step of def.steps) lines.push(...printCutsceneStep(step, 1));
  lines.push("}");
  return lines.join("\n");
}
