import { type ElementType, builtinElements } from "./elements";
import { type ConditionType, builtinConditions } from "./conditions";
import { type ActionType, builtinActions } from "./actions";

export class Registry<T extends { id: string }> {
  private readonly items = new Map<string, T>();

  register(item: T): this {
    this.items.set(item.id, item);
    return this;
  }

  get(id: string): T | undefined {
    return this.items.get(id);
  }

  has(id: string): boolean {
    return this.items.has(id);
  }

  list(): T[] {
    return [...this.items.values()];
  }
}

export class PuzzleRegistries {
  readonly elements = new Registry<ElementType>();
  readonly conditions = new Registry<ConditionType>();
  readonly actions = new Registry<ActionType>();

  registerBuiltins(): this {
    builtinElements.forEach((element) => this.elements.register(element));
    builtinConditions.forEach((condition) => this.conditions.register(condition));
    builtinActions.forEach((action) => this.actions.register(action));
    return this;
  }
}
