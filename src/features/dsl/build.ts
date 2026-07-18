import { STEP_DEFS, type EditorStep } from "../sequencer/editor/step-defs";
import { ELEMENT_SCHEMAS, CONDITION_SCHEMAS, ACTION_SCHEMAS } from "../puzzle/ui/schemas";
import { STEP_SCHEMAS as CUTSCENE_STEP_SCHEMAS } from "../cutscene/ui/schemas";
import type { FieldDef } from "../puzzle/ui/fields";
import type { PuzzleDef, PuzzleElementDef, RuleDef, ConditionDef, ActionDef } from "../puzzle/model";
import type { CutsceneDef, CutsceneStep } from "../cutscene/model";
import type { Node, EntryNode, PropNode, Value, ParseIssue } from "./parser";

const ELEMENT_PROPS = new Set(["label", "image", "x", "y", "hidden", "disabled"]);
const PUZZLE_PROPS = new Set(["name", "description", "background"]);

export interface BuildResult {
  puzzles: PuzzleDef[];
  cutscenes: CutsceneDef[];
  sequences: Record<string, EditorStep[]>;
  issues: ParseIssue[];
}

function coerce(field: FieldDef | undefined, value: Value): unknown {
  if (!field) return value;
  switch (field.type) {
    case "number":
      return typeof value === "number" ? value : Number(value);
    case "checkbox":
      return Boolean(value);
    case "list":
      return Array.isArray(value) ? value : value === "" ? [] : [value];
    default:
      return value;
  }
}

function entries(nodes: Node[] | null): EntryNode[] {
  return (nodes ?? []).filter((n): n is EntryNode => n.kind === "entry");
}

function props(nodes: Node[] | null): PropNode[] {
  return (nodes ?? []).filter((n): n is PropNode => n.kind === "prop");
}

function buildSequenceSteps(nodes: Node[] | null, issues: ParseIssue[]): EditorStep[] {
  const steps: EditorStep[] = [];
  entries(nodes).forEach((entry, index) => {
    const def = STEP_DEFS[entry.keyword];
    if (!def) {
      issues.push({ message: `Unknown effect "${entry.keyword}"`, line: entry.line });
      return;
    }
    const params: Record<string, string | number | boolean> = {};
    for (const [key, value] of Object.entries(entry.args)) {
      const field = def.fields.find((f) => f.key === key);
      if (!field) {
        issues.push({ message: `Unknown option "${key}" for ${entry.keyword}`, line: entry.line });
        continue;
      }
      params[key] = coerce(field, value) as string | number | boolean;
    }
    steps.push({
      uid: `dsl-${index}`,
      type: entry.keyword,
      params,
      async: entry.parts.includes("async"),
    });
  });
  return steps;
}

function buildCondition(
  type: string,
  args: Record<string, Value>,
  block: Node[] | null,
  line: number,
  issues: ParseIssue[],
): ConditionDef {
  const schema = CONDITION_SCHEMAS[type];
  if (!schema) issues.push({ message: `Unknown condition "${type}"`, line });

  const condition: ConditionDef = { type };
  if (schema?.composite) {
    condition.children = entries(block).map((child) =>
      buildCondition(child.keyword, child.args, child.block, child.line, issues),
    );
    return condition;
  }

  const params: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(args)) {
    const field = schema?.paramFields.find((f) => f.key === key);
    if (schema && !field) {
      issues.push({ message: `Unknown option "${key}" for condition ${type}`, line });
      continue;
    }
    params[key] = coerce(field, value);
  }
  if (Object.keys(params).length) condition.params = params;
  return condition;
}

function buildAction(entry: EntryNode, issues: ParseIssue[]): ActionDef {
  const schema = ACTION_SCHEMAS[entry.keyword];
  if (!schema) issues.push({ message: `Unknown action "${entry.keyword}"`, line: entry.line });

  const params: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(entry.args)) {
    const field = schema?.paramFields.find((f) => f.key === key);
    if (schema && !field) {
      issues.push({ message: `Unknown option "${key}" for action ${entry.keyword}`, line: entry.line });
      continue;
    }
    params[key] = coerce(field, value);
  }
  if (schema?.special === "sequence" && entry.block) {
    params.steps = buildSequenceSteps(entry.block, issues);
  }
  return { type: entry.keyword, params };
}

function buildElement(entry: EntryNode, issues: ParseIssue[]): PuzzleElementDef {
  const schema = ELEMENT_SCHEMAS[entry.keyword];
  const id = entry.parts[0] ?? "";
  if (!id) issues.push({ message: `Element of type "${entry.keyword}" needs a name`, line: entry.line });

  const element: PuzzleElementDef = { id, type: entry.keyword, label: id, config: {} };
  const merged: Record<string, Value> = { ...entry.args };
  for (const prop of props(entry.block)) merged[prop.key] = prop.value;

  for (const [key, value] of Object.entries(merged)) {
    if (ELEMENT_PROPS.has(key)) {
      (element as unknown as Record<string, unknown>)[key] = value;
      continue;
    }
    const field = schema?.configFields.find((f) => f.key === key);
    if (!field) {
      issues.push({ message: `Unknown option "${key}" for ${entry.keyword}`, line: entry.line });
      continue;
    }
    element.config![key] = coerce(field, value);
  }
  return element;
}

function buildRule(entry: EntryNode, issues: ParseIssue[]): RuleDef {
  const id = entry.parts[0] ?? `rule-${entry.line}`;
  const rule: RuleDef = { id, condition: { type: "allOf", children: [] }, actions: [] };
  if (entry.parts.includes("once")) rule.once = true;

  for (const child of entries(entry.block)) {
    if (child.keyword === "when") {
      const type = child.parts[0];
      if (!type) {
        issues.push({ message: "'when' needs a condition", line: child.line });
        continue;
      }
      rule.condition = buildCondition(type, child.args, child.block, child.line, issues);
    } else if (child.keyword === "do" || child.keyword === "then") {
      rule.actions = entries(child.block).map((action) => buildAction(action, issues));
    } else {
      issues.push({ message: `Unexpected "${child.keyword}" in rule — use 'when' and 'do'`, line: child.line });
    }
  }
  return rule;
}

function buildPuzzle(entry: EntryNode, issues: ParseIssue[]): PuzzleDef {
  const id = entry.parts[0] ?? "";
  if (!id) issues.push({ message: "Puzzle needs an id", line: entry.line });

  const def: PuzzleDef = { id, name: id, elements: [], rules: [] };

  for (const node of entry.block ?? []) {
    if (node.kind === "prop") {
      if (!PUZZLE_PROPS.has(node.key)) {
        issues.push({ message: `Unknown puzzle option "${node.key}"`, line: node.line });
        continue;
      }
      (def as unknown as Record<string, unknown>)[node.key] = node.value;
      continue;
    }
    if (ELEMENT_SCHEMAS[node.keyword]) {
      def.elements.push(buildElement(node, issues));
    } else if (node.keyword === "rule") {
      def.rules.push(buildRule(node, issues));
    } else {
      issues.push({ message: `Unknown entry "${node.keyword}" in puzzle`, line: node.line });
    }
  }
  return def;
}

function buildCutsceneStep(entry: EntryNode, issues: ParseIssue[]): CutsceneStep | null {
  if (entry.keyword === "fx") {
    return { type: "fx", steps: buildSequenceSteps(entry.block, issues) } as unknown as CutsceneStep;
  }
  const schema = CUTSCENE_STEP_SCHEMAS[entry.keyword];
  if (!schema) {
    issues.push({ message: `Unknown cutscene step "${entry.keyword}"`, line: entry.line });
    return null;
  }
  const step: Record<string, unknown> = { type: entry.keyword };
  if (entry.keyword === "character") {
    if (entry.parts[0]) step.id = entry.parts[0];
    if (entry.parts[1]) step.action = entry.parts[1];
  }
  for (const [key, value] of Object.entries(entry.args)) {
    const field = schema.fields.find((f) => f.key === key);
    if (!field) {
      issues.push({ message: `Unknown option "${key}" for ${entry.keyword}`, line: entry.line });
      continue;
    }
    step[key] = coerce(field, value);
  }
  return step as CutsceneStep;
}

function buildCutscene(entry: EntryNode, issues: ParseIssue[]): CutsceneDef {
  const id = entry.parts[0] ?? "";
  if (!id) issues.push({ message: "Cutscene needs an id", line: entry.line });
  const def: CutsceneDef = { id, name: id, steps: [] };

  for (const node of entry.block ?? []) {
    if (node.kind === "prop") {
      if (node.key === "name") def.name = String(node.value);
      else issues.push({ message: `Unknown cutscene option "${node.key}"`, line: node.line });
      continue;
    }
    const step = buildCutsceneStep(node, issues);
    if (step) def.steps.push(step);
  }
  return def;
}

export function buildDocument(nodes: Node[], parseIssues: ParseIssue[] = []): BuildResult {
  const issues: ParseIssue[] = [...parseIssues];
  const puzzles: PuzzleDef[] = [];
  const cutscenes: CutsceneDef[] = [];
  const sequences: Record<string, EditorStep[]> = {};

  for (const node of nodes) {
    if (node.kind !== "entry") {
      issues.push({ message: "Top level must contain 'puzzle', 'cutscene' or 'sequence' blocks", line: node.line });
      continue;
    }
    if (node.keyword === "puzzle") puzzles.push(buildPuzzle(node, issues));
    else if (node.keyword === "cutscene") cutscenes.push(buildCutscene(node, issues));
    else if (node.keyword === "sequence") {
      sequences[node.parts[0] ?? "sequence"] = buildSequenceSteps(node.block, issues);
    } else {
      issues.push({
        message: `Unknown block "${node.keyword}" — expected 'puzzle', 'cutscene' or 'sequence'`,
        line: node.line,
      });
    }
  }

  return { puzzles, cutscenes, sequences, issues };
}
