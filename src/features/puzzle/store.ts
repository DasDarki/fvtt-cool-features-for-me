import { MODULE_ID } from "../../core/constants";
import type { PuzzleDef } from "./model";

const DEFINITIONS_KEY = "puzzle.definitions";

export const PUZZLE_DEFINITIONS_SETTING = `${MODULE_ID}.${DEFINITIONS_KEY}`;

export class PuzzleStore {
  registerSettings(): void {
    game.settings.register(MODULE_ID, DEFINITIONS_KEY, {
      scope: "world",
      config: false,
      type: Object,
      default: {},
    });
  }

  private all(): Record<string, PuzzleDef> {
    try {
      return (game.settings.get(MODULE_ID, DEFINITIONS_KEY) as Record<string, PuzzleDef>) ?? {};
    } catch {
      return {};
    }
  }

  list(): PuzzleDef[] {
    return Object.values(this.all());
  }

  get(id: string): PuzzleDef | undefined {
    return this.all()[id];
  }

  async save(def: PuzzleDef): Promise<void> {
    if (!game.user?.isGM) throw new Error("Only a GM can save puzzles");
    const all = this.all();
    all[def.id] = def;
    await game.settings.set(MODULE_ID, DEFINITIONS_KEY, all);
  }

  async delete(id: string): Promise<void> {
    if (!game.user?.isGM) throw new Error("Only a GM can delete puzzles");
    const all = this.all();
    delete all[id];
    await game.settings.set(MODULE_ID, DEFINITIONS_KEY, all);
  }
}
