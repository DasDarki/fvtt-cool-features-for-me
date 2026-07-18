import { log } from "../../core/logger";
import type {
  PuzzleDef,
  PuzzleRuntimeState,
  ElementRuntimeState,
  ConditionDef,
  ActionDef,
  Primitive,
} from "./model";
import type { ElementInteraction } from "./elements";
import type { ConditionContext } from "./conditions";
import type { ActionContext } from "./actions";
import type { PuzzleRegistries } from "./registries";

export interface InteractionResult {
  ok: boolean;
  reason?: "unknown-element" | "locked" | "unknown-type";
  message?: string;
}

export type PuzzleListener = (state: PuzzleRuntimeState) => void;

export interface EngineExternals {
  isPuzzleSolved?(puzzleId: string): boolean;
  getGlobal?(name: string): Primitive | undefined;
  setGlobal?(name: string, value: Primitive): Promise<void> | void;
  getActorVar?(actorId: string | undefined, name: string): Primitive | undefined;
  setActorVar?(actorId: string | undefined, name: string, value: Primitive): Promise<void> | void;
}

export class PuzzleEngine {
  readonly def: PuzzleDef;
  private state: PuzzleRuntimeState;
  private readonly registries: PuzzleRegistries;
  private readonly externals: EngineExternals;
  private readonly listeners = new Set<PuzzleListener>();
  private actorId: string | undefined;

  constructor(
    def: PuzzleDef,
    registries: PuzzleRegistries,
    state?: PuzzleRuntimeState,
    externals: EngineExternals = {},
  ) {
    this.def = def;
    this.registries = registries;
    this.externals = externals;
    this.state = state ?? PuzzleEngine.initialState(def, registries);
  }

  static initialState(def: PuzzleDef, registries: PuzzleRegistries): PuzzleRuntimeState {
    const elements: Record<string, ElementRuntimeState> = {};
    for (const element of def.elements) {
      const type = registries.elements.get(element.type);
      elements[element.id] = {
        state: type ? type.createState(element) : null,
        hidden: element.hidden ?? false,
        disabled: element.disabled ?? false,
        visibleTo: element.visibleTo,
      };
    }
    return {
      puzzleId: def.id,
      solved: false,
      variables: { ...(def.variables ?? {}) },
      elements,
      sequence: [],
      firedRules: [],
    };
  }

  getState(): PuzzleRuntimeState {
    return this.state;
  }

  onChange(listener: PuzzleListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  availableInteractions(elementId: string): ElementInteraction[] {
    const elementDef = this.def.elements.find((element) => element.id === elementId);
    const runtime = this.state.elements[elementId];
    if (!elementDef || !runtime || runtime.hidden || runtime.disabled) return [];
    const type = this.registries.elements.get(elementDef.type);
    return type?.interactions({ def: elementDef, runtime }) ?? [];
  }

  async interact(
    elementId: string,
    interaction: ElementInteraction,
    actorId?: string,
  ): Promise<InteractionResult> {
    this.actorId = actorId;
    const elementDef = this.def.elements.find((element) => element.id === elementId);
    const runtime = this.state.elements[elementId];
    if (!elementDef || !runtime) return { ok: false, reason: "unknown-element" };
    if (runtime.hidden || runtime.disabled) return { ok: false, reason: "locked" };

    const type = this.registries.elements.get(elementDef.type);
    if (!type) return { ok: false, reason: "unknown-type" };

    const outcome = type.apply({ def: elementDef, runtime }, interaction);
    runtime.state = outcome.state;
    if (outcome.activated) this.state.sequence.push(elementId);
    this.emit();

    await this.evaluateRules();
    return { ok: true, message: outcome.message };
  }

  async evaluateRules(): Promise<void> {
    for (const rule of this.def.rules) {
      if (rule.once && this.state.firedRules.includes(rule.id)) continue;
      if (!this.evaluateCondition(rule.condition)) continue;
      if (!this.state.firedRules.includes(rule.id)) this.state.firedRules.push(rule.id);
      await this.runActions(rule.actions, undefined);
    }
  }

  evaluateCondition(condition: ConditionDef): boolean {
    const type = this.registries.conditions.get(condition.type);
    if (!type) {
      log.warn(`Unknown condition type "${condition.type}"`);
      return false;
    }
    const ctx: ConditionContext = {
      variables: this.state.variables,
      solved: this.state.solved,
      sequence: this.state.sequence,
      elementState: (id) => this.state.elements[id]?.state,
      isElementCorrect: (id) => this.isElementCorrect(id),
      elementIds: () => this.def.elements.map((element) => element.id),
      puzzleSolved: (puzzleId) => this.externals.isPuzzleSolved?.(puzzleId) ?? false,
      getGlobal: (name) => this.externals.getGlobal?.(name),
      getActorVar: (name) => this.externals.getActorVar?.(this.actorId, name),
      evaluate: (child) => this.evaluateCondition(child),
    };
    return type.evaluate(condition, ctx);
  }

  isElementCorrect(elementId: string): boolean {
    const elementDef = this.def.elements.find((element) => element.id === elementId);
    const runtime = this.state.elements[elementId];
    if (!elementDef || !runtime) return false;
    const type = this.registries.elements.get(elementDef.type);
    return type?.isCorrect?.({ def: elementDef, runtime }) ?? false;
  }

  async runActions(actions: ActionDef[], sourceElementId: string | undefined): Promise<void> {
    const ctx: ActionContext = {
      def: this.def,
      state: this.state,
      sourceElementId,
      setSolved: (value) => {
        this.state.solved = value;
      },
      setVariable: (name, value) => {
        this.state.variables[name] = value;
      },
      setElementHidden: (id, hidden) => {
        const runtime = this.state.elements[id];
        if (runtime) runtime.hidden = hidden;
      },
      setElementDisabled: (id, disabled) => {
        const runtime = this.state.elements[id];
        if (runtime) runtime.disabled = disabled;
      },
      setElementState: (id, state) => {
        const runtime = this.state.elements[id];
        if (runtime) runtime.state = state;
      },
      setGlobal: (name, value) => this.externals.setGlobal?.(name, value),
      setActorVar: (name, value) => this.externals.setActorVar?.(this.actorId, name, value),
    };

    for (const action of actions) {
      const type = this.registries.actions.get(action.type);
      if (!type) {
        log.warn(`Unknown action type "${action.type}"`);
        continue;
      }
      try {
        await type.execute(action, ctx);
      } catch (error) {
        log.error(`Puzzle action "${action.type}" failed`, error);
      }
    }
    this.emit();
  }

  reset(): void {
    this.state = PuzzleEngine.initialState(this.def, this.registries);
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.state);
  }
}
