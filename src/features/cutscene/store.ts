import { MODULE_ID } from "../../core/constants";
import type { CutsceneDef } from "./model";

const KEY = "cutscene.definitions";

export const CUTSCENE_DEFINITIONS_SETTING = `${MODULE_ID}.${KEY}`;

export class CutsceneStore {
  registerSettings(): void {
    game.settings.register(MODULE_ID, KEY, {
      scope: "world",
      config: false,
      type: Object,
      default: {},
    });
  }

  private all(): Record<string, CutsceneDef> {
    try {
      return (game.settings.get(MODULE_ID, KEY) as Record<string, CutsceneDef>) ?? {};
    } catch {
      return {};
    }
  }

  list(): CutsceneDef[] {
    return Object.values(this.all());
  }

  get(id: string): CutsceneDef | undefined {
    return this.all()[id];
  }

  async save(def: CutsceneDef): Promise<void> {
    if (!game.user?.isGM) throw new Error("Only a GM can save cutscenes");
    const all = this.all();
    all[def.id] = def;
    await game.settings.set(MODULE_ID, KEY, all);
  }

  async delete(id: string): Promise<void> {
    if (!game.user?.isGM) throw new Error("Only a GM can delete cutscenes");
    const all = this.all();
    delete all[id];
    await game.settings.set(MODULE_ID, KEY, all);
  }
}
