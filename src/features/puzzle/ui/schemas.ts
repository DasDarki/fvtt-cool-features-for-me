import type { FieldDef } from "./fields";
import type { ConditionDef, ActionDef, PuzzleElementDef } from "../model";

export interface ElementSchema {
  type: string;
  label: string;
  icon: string;
  configFields: FieldDef[];
}

export const ELEMENT_SCHEMAS: Record<string, ElementSchema> = {
  switch: {
    type: "switch",
    label: "Switch / Button",
    icon: "fa-solid fa-toggle-on",
    configFields: [
      { key: "momentary", label: "Momentary (press)", type: "checkbox", default: false },
      { key: "initial", label: "Initially on", type: "checkbox", default: false },
      { key: "correct", label: "Correct value (blank = on)", type: "any", default: "" },
    ],
  },
  socket: {
    type: "socket",
    label: "Socket / Slot",
    icon: "fa-solid fa-circle-dot",
    configFields: [
      { key: "accepts", label: "Accepts (comma list)", type: "list", default: [] },
      { key: "correct", label: "Correct value", type: "any", default: "" },
    ],
  },
  offering: {
    type: "offering",
    label: "Offering / Sacrifice",
    icon: "fa-solid fa-hand-holding-heart",
    configFields: [
      { key: "step", label: "Amount per offer", type: "number", default: 1, min: 0, step: 1 },
      { key: "required", label: "Required total", type: "number", default: 1, min: 0, step: 1 },
    ],
  },
  lineTrace: {
    type: "lineTrace",
    label: "Line trace (path)",
    icon: "fa-solid fa-pen-nib",
    configFields: [
      { key: "rows", label: "Grid rows", type: "number", default: 3, min: 1, step: 1 },
      { key: "cols", label: "Grid columns", type: "number", default: 3, min: 1, step: 1 },
      { key: "path", label: "Correct path (node indices)", type: "list", default: [] },
      { key: "freehand", label: "Free-hand (no grid snapping)", type: "checkbox", default: false },
      { key: "threshold", label: "Free-hand tolerance", type: "number", default: 0.08, min: 0.01, max: 0.5, step: 0.01 },
      { key: "showGuide", label: "Show guide line (free-hand)", type: "checkbox", default: true },
    ],
  },
  memory: {
    type: "memory",
    label: "Memory (match pairs)",
    icon: "fa-solid fa-clone",
    configFields: [
      { key: "cards", label: "Cards (pair keys, each twice)", type: "list", default: [] },
      { key: "images", label: "Card images (optional, parallel to cards)", type: "list", default: [] },
      { key: "cols", label: "Columns", type: "number", default: 4, min: 1, step: 1 },
    ],
  },
  check: {
    type: "check",
    label: "Skill check (roll gate)",
    icon: "fa-solid fa-dice-d20",
    configFields: [
      { key: "formula", label: "Roll formula", type: "text", default: "1d20" },
      { key: "dc", label: "DC", type: "number", default: 10, min: 0, step: 1 },
      { key: "label", label: "Roll flavor (optional)", type: "text", default: "" },
    ],
  },
  itemSequence: {
    type: "itemSequence",
    label: "Item drop (sequence)",
    icon: "fa-solid fa-hand-holding-hand",
    configFields: [
      { key: "required", label: "Required item names", type: "list", default: [] },
      { key: "ordered", label: "Order matters", type: "checkbox", default: true },
      { key: "count", label: "Max items (0 = unlimited)", type: "number", default: 0, min: 0, step: 1 },
    ],
  },
  patternPad: {
    type: "patternPad",
    label: "Pattern pad (sequence)",
    icon: "fa-solid fa-table-cells",
    configFields: [
      { key: "symbols", label: "Symbols (labels)", type: "list", default: [] },
      { key: "images", label: "Symbol images (optional)", type: "list", default: [] },
      { key: "cols", label: "Columns", type: "number", default: 3, min: 1, step: 1 },
      { key: "pattern", label: "Correct sequence (symbol indices)", type: "list", default: [] },
    ],
  },
  sudoku: {
    type: "sudoku",
    label: "Sudoku",
    icon: "fa-solid fa-border-all",
    configFields: [
      { key: "size", label: "Size (4, 6 or 9)", type: "number", default: 9, min: 4, max: 9, step: 1 },
      { key: "given", label: "Givens (digits, 0/. = empty)", type: "text", default: "" },
    ],
  },
  nonogram: {
    type: "nonogram",
    label: "Nonogram (picross)",
    icon: "fa-solid fa-table-cells-large",
    configFields: [
      { key: "rows", label: "Rows", type: "number", default: 5, min: 1, step: 1 },
      { key: "cols", label: "Columns", type: "number", default: 5, min: 1, step: 1 },
      { key: "solution", label: "Solution (0/1, row by row)", type: "text", default: "" },
    ],
  },
};

export interface ConditionSchema {
  type: string;
  label: string;
  composite?: boolean;
  paramFields: FieldDef[];
}

export const CONDITION_SCHEMAS: Record<string, ConditionSchema> = {
  elementState: {
    type: "elementState",
    label: "Element has value",
    paramFields: [
      { key: "elementId", label: "Element id", type: "text", default: "" },
      { key: "equals", label: "Equals", type: "any", default: true },
      { key: "key", label: "State key (optional)", type: "text", default: "" },
    ],
  },
  elementsCorrect: {
    type: "elementsCorrect",
    label: "Elements are correct",
    paramFields: [{ key: "elementIds", label: "Element ids (blank = all)", type: "list", default: [] }],
  },
  sequenceOrder: {
    type: "sequenceOrder",
    label: "Activated in order",
    paramFields: [
      { key: "order", label: "Element ids in order", type: "list", default: [] },
      {
        key: "mode",
        label: "Mode",
        type: "select",
        default: "exact",
        options: [
          { value: "exact", label: "Exact" },
          { value: "prefix", label: "Prefix" },
        ],
      },
    ],
  },
  variable: {
    type: "variable",
    label: "Variable compare",
    paramFields: [
      { key: "name", label: "Variable name", type: "text", default: "" },
      {
        key: "op",
        label: "Operator",
        type: "select",
        default: "==",
        options: [
          { value: "==", label: "==" },
          { value: "!=", label: "!=" },
          { value: ">", label: ">" },
          { value: ">=", label: ">=" },
          { value: "<", label: "<" },
          { value: "<=", label: "<=" },
        ],
      },
      { key: "value", label: "Value", type: "any", default: 0 },
    ],
  },
  solved: { type: "solved", label: "This puzzle is solved", paramFields: [] },
  puzzleSolved: {
    type: "puzzleSolved",
    label: "Another puzzle is solved",
    paramFields: [{ key: "puzzleId", label: "Puzzle id", type: "text", default: "" }],
  },
  globalFlag: {
    type: "globalFlag",
    label: "Global flag is set",
    paramFields: [
      { key: "name", label: "Flag name", type: "text", default: "" },
      { key: "equals", label: "Equals", type: "any", default: true },
    ],
  },
  actorFlag: {
    type: "actorFlag",
    label: "Acting actor's flag",
    paramFields: [
      { key: "name", label: "Flag name", type: "text", default: "" },
      { key: "equals", label: "Equals", type: "any", default: true },
    ],
  },
  allOf: { type: "allOf", label: "ALL of…", composite: true, paramFields: [] },
  anyOf: { type: "anyOf", label: "ANY of…", composite: true, paramFields: [] },
  not: { type: "not", label: "NOT…", composite: true, paramFields: [] },
};

export interface ActionSchema {
  type: string;
  label: string;
  special?: "sequence";
  paramFields: FieldDef[];
}

export const ACTION_SCHEMAS: Record<string, ActionSchema> = {
  playSequence: {
    type: "playSequence",
    label: "Play sequence (FX)",
    special: "sequence",
    paramFields: [{ key: "name", label: "Playback name (optional)", type: "text", default: "" }],
  },
  stopSequence: {
    type: "stopSequence",
    label: "Stop sequence",
    paramFields: [{ key: "name", label: "Playback name (blank = all)", type: "text", default: "" }],
  },
  consumeItems: {
    type: "consumeItems",
    label: "Consume dropped items",
    paramFields: [{ key: "elementId", label: "Item element id", type: "text", default: "" }],
  },
  setSolved: {
    type: "setSolved",
    label: "Set solved",
    paramFields: [{ key: "value", label: "Solved", type: "checkbox", default: true }],
  },
  setVariable: {
    type: "setVariable",
    label: "Set variable",
    paramFields: [
      { key: "name", label: "Name", type: "text", default: "" },
      {
        key: "op",
        label: "Operation",
        type: "select",
        default: "set",
        options: [
          { value: "set", label: "Set" },
          { value: "add", label: "Add" },
        ],
      },
      { key: "value", label: "Value", type: "any", default: 0 },
    ],
  },
  setGlobalFlag: {
    type: "setGlobalFlag",
    label: "Set global flag",
    paramFields: [
      { key: "name", label: "Flag name", type: "text", default: "" },
      { key: "value", label: "Value", type: "any", default: true },
    ],
  },
  setActorFlag: {
    type: "setActorFlag",
    label: "Set acting actor's flag",
    paramFields: [
      { key: "name", label: "Flag name", type: "text", default: "" },
      { key: "value", label: "Value", type: "any", default: true },
    ],
  },
  revealElement: {
    type: "revealElement",
    label: "Reveal / hide element",
    paramFields: [
      { key: "elementId", label: "Element id", type: "text", default: "" },
      { key: "hidden", label: "Hide instead of reveal", type: "checkbox", default: false },
    ],
  },
  setElementDisabled: {
    type: "setElementDisabled",
    label: "Enable / disable element",
    paramFields: [
      { key: "elementId", label: "Element id", type: "text", default: "" },
      { key: "disabled", label: "Disabled", type: "checkbox", default: true },
    ],
  },
  notify: {
    type: "notify",
    label: "Notification",
    paramFields: [
      { key: "message", label: "Message", type: "text", default: "" },
      {
        key: "type",
        label: "Type",
        type: "select",
        default: "info",
        options: [
          { value: "info", label: "Info" },
          { value: "warn", label: "Warning" },
          { value: "error", label: "Error" },
        ],
      },
    ],
  },
  chat: {
    type: "chat",
    label: "Chat message",
    paramFields: [{ key: "content", label: "Content", type: "text", default: "" }],
  },
};

export const ELEMENT_TYPES = Object.keys(ELEMENT_SCHEMAS);
export const CONDITION_TYPES = Object.keys(CONDITION_SCHEMAS);
export const ACTION_TYPES = Object.keys(ACTION_SCHEMAS);

let idCounter = 0;

function uniqueId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

function defaultParams(fields: FieldDef[]): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  for (const field of fields) params[field.key] = field.default;
  return params;
}

export function createElementDef(type: string): PuzzleElementDef {
  const schema = ELEMENT_SCHEMAS[type];
  return {
    id: uniqueId("el"),
    type,
    label: schema?.label ?? type,
    config: defaultParams(schema?.configFields ?? []),
    hidden: false,
    disabled: false,
  };
}

export function createConditionDef(type: string): ConditionDef {
  const schema = CONDITION_SCHEMAS[type];
  const def: ConditionDef = { type };
  if (schema?.composite) def.children = [];
  else def.params = defaultParams(schema?.paramFields ?? []);
  return def;
}

export function createActionDef(type: string): ActionDef {
  const schema = ACTION_SCHEMAS[type];
  const params = defaultParams(schema?.paramFields ?? []);
  if (schema?.special === "sequence") params.steps = [];
  return { type, params };
}

export function pruneEmpty(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === "" || value == null) continue;
    if (Array.isArray(value) && value.length === 0) continue;
    result[key] = value;
  }
  return result;
}
