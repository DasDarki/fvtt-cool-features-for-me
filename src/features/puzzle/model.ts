export type Primitive = string | number | boolean | null;
export type ElementState = Primitive | ElementState[] | { [key: string]: ElementState };

export interface PuzzleElementDef {
  id: string;
  type: string;
  label: string;
  config?: Record<string, unknown>;
  image?: string;
  x?: number;
  y?: number;
  hidden?: boolean;
  disabled?: boolean;
  visibleTo?: string[];
}

export interface ConditionDef {
  type: string;
  params?: Record<string, unknown>;
  children?: ConditionDef[];
}

export interface ActionDef {
  type: string;
  params?: Record<string, unknown>;
}

export interface RuleDef {
  id: string;
  label?: string;
  condition: ConditionDef;
  actions: ActionDef[];
  once?: boolean;
}

export interface PuzzleDef {
  id: string;
  name: string;
  description?: string;
  background?: string;
  elements: PuzzleElementDef[];
  rules: RuleDef[];
  variables?: Record<string, Primitive>;
}

export interface ElementRuntimeState {
  state: ElementState;
  hidden: boolean;
  disabled: boolean;
  visibleTo?: string[];
}

export interface PuzzleRuntimeState {
  puzzleId: string;
  solved: boolean;
  variables: Record<string, Primitive>;
  elements: Record<string, ElementRuntimeState>;
  sequence: string[];
  firedRules: string[];
}
