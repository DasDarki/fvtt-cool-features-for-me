import { MODULE_ID } from "../../core/constants";
import { log } from "../../core/logger";
import { socketBus } from "../../core/socket";
import type { PuzzleDef, PuzzleRuntimeState, ConditionDef, Primitive } from "./model";
import type { ElementInteraction } from "./elements";
import { PuzzleEngine } from "./engine";
import { PuzzleRegistries } from "./registries";
import { PuzzleStore } from "./store";

const STATES_KEY = "puzzle.states";
const GLOBALS_KEY = "puzzle.globals";

export const PUZZLE_STATES_SETTING = `${MODULE_ID}.${STATES_KEY}`;
export const PUZZLE_GLOBALS_SETTING = `${MODULE_ID}.${GLOBALS_KEY}`;

export interface PuzzleLiveEvent {
  puzzleId: string;
  elementId: string;
  payload: unknown;
  userId: string | undefined;
}

export class PuzzleService {
  private readonly localDefs = new Map<string, PuzzleDef>();
  private readonly liveListeners = new Set<(event: PuzzleLiveEvent) => void>();
  private readonly externals = {
    isPuzzleSolved: (puzzleId: string): boolean => this.getState(puzzleId)?.solved ?? false,
    getGlobal: (name: string): Primitive | undefined => this.getGlobal(name),
    setGlobal: (name: string, value: Primitive): Promise<void> => this.writeGlobal(name, value),
    getActorVar: (actorId: string | undefined, name: string): Primitive | undefined =>
      this.getActorVar(actorId, name),
    setActorVar: (actorId: string | undefined, name: string, value: Primitive): Promise<void> =>
      this.writeActorVar(actorId, name, value),
  };

  constructor(
    readonly registries: PuzzleRegistries,
    private readonly store: PuzzleStore,
  ) {}

  registerSettings(): void {
    game.settings.register(MODULE_ID, STATES_KEY, {
      scope: "world",
      config: false,
      type: Object,
      default: {},
    });
    game.settings.register(MODULE_ID, GLOBALS_KEY, {
      scope: "world",
      config: false,
      type: Object,
      default: {},
    });
  }

  getGlobals(): Record<string, Primitive> {
    try {
      return (game.settings.get(MODULE_ID, GLOBALS_KEY) as Record<string, Primitive>) ?? {};
    } catch {
      return {};
    }
  }

  getGlobal(name: string): Primitive | undefined {
    return this.getGlobals()[name];
  }

  private async writeGlobal(name: string, value: Primitive): Promise<void> {
    if (!game.user?.isGM || !name) return;
    const all = this.getGlobals();
    all[name] = value;
    await game.settings.set(MODULE_ID, GLOBALS_KEY, all);
  }

  async setGlobalValue(name: string, value: Primitive): Promise<void> {
    await this.writeGlobal(name, value);
    await this.cascade();
  }

  async removeGlobal(name: string): Promise<void> {
    if (!game.user?.isGM) return;
    const all = this.getGlobals();
    delete all[name];
    await game.settings.set(MODULE_ID, GLOBALS_KEY, all);
    await this.cascade();
  }

  getActorVar(actorId: string | undefined, name: string): Primitive | undefined {
    if (!actorId) return undefined;
    const actor = game.actors?.get(actorId);
    const vars = actor?.getFlag?.(MODULE_ID, "puzzleVars") as Record<string, Primitive> | undefined;
    return vars?.[name];
  }

  private async writeActorVar(
    actorId: string | undefined,
    name: string,
    value: Primitive,
  ): Promise<void> {
    if (!game.user?.isGM || !actorId || !name) return;
    const actor = game.actors?.get(actorId);
    await actor?.setFlag?.(MODULE_ID, `puzzleVars.${name}`, value);
  }

  registerDef(def: PuzzleDef): void {
    this.localDefs.set(def.id, def);
  }

  registerSocket(onLaunch: (puzzleId: string) => void): void {
    socketBus.on("cffm.puzzleInteract", (payload: any) => {
      if (!game.user?.isGM) return;
      void this.applyInteract(payload.puzzleId, payload.elementId, payload.interaction, payload.actorId);
    });
    socketBus.on("cffm.puzzleReset", (payload: any) => {
      if (game.user?.isGM) void this.reset(payload.puzzleId);
    });
    socketBus.on("cffm.puzzleLaunch", (payload: any) => onLaunch(String(payload.puzzleId)));
    socketBus.on("cffm.lootPickup", (payload: any) => {
      if (game.user?.isGM) {
        void this.applyLootPickup(String(payload?.noteUuid), payload?.userId, payload?.actorId);
      }
    });
    socketBus.on("cffm.puzzleLive", (payload: any) => {
      const event: PuzzleLiveEvent = {
        puzzleId: String(payload?.puzzleId),
        elementId: String(payload?.elementId),
        payload: payload?.payload,
        userId: payload?.userId,
      };
      this.liveListeners.forEach((listener) => listener(event));
    });
  }

  emitLive(puzzleId: string, elementId: string, payload: unknown): void {
    socketBus.emit("cffm.puzzleLive", { puzzleId, elementId, payload, userId: game.user?.id });
  }

  onLive(handler: (event: PuzzleLiveEvent) => void): () => void {
    this.liveListeners.add(handler);
    return () => this.liveListeners.delete(handler);
  }

  listDefs(): PuzzleDef[] {
    const map = new Map<string, PuzzleDef>();
    for (const def of this.localDefs.values()) map.set(def.id, def);
    for (const def of this.store.list()) map.set(def.id, def);
    return [...map.values()];
  }

  resolveDef(puzzleId: string): PuzzleDef | undefined {
    return this.store.get(puzzleId) ?? this.localDefs.get(puzzleId);
  }

  async saveDef(def: PuzzleDef): Promise<void> {
    await this.store.save(def);
  }

  async deleteDef(puzzleId: string): Promise<void> {
    await this.store.delete(puzzleId);
  }

  getState(puzzleId: string): PuzzleRuntimeState | undefined {
    return this.allStates()[puzzleId];
  }

  viewEngine(puzzleId: string): PuzzleEngine | undefined {
    const def = this.resolveDef(puzzleId);
    if (!def) return undefined;
    const state = this.getState(puzzleId) ?? PuzzleEngine.initialState(def, this.registries);
    return new PuzzleEngine(def, this.registries, state, this.externals);
  }

  async gmSetElement(
    puzzleId: string,
    elementId: string,
    patch: { hidden?: boolean; disabled?: boolean; visibleTo?: string[] },
  ): Promise<void> {
    if (!game.user?.isGM) return;
    const def = this.resolveDef(puzzleId);
    if (!def) return;
    const state = this.getState(puzzleId) ?? PuzzleEngine.initialState(def, this.registries);
    const next = JSON.parse(JSON.stringify(state)) as PuzzleRuntimeState;
    const element = next.elements[elementId];
    if (!element) return;
    if (patch.hidden != null) element.hidden = patch.hidden;
    if (patch.disabled != null) element.disabled = patch.disabled;
    if (patch.visibleTo != null) element.visibleTo = patch.visibleTo;
    await this.saveState(puzzleId, next);
  }

  async interact(
    puzzleId: string,
    elementId: string,
    interaction: ElementInteraction,
    actorId?: string,
  ): Promise<void> {
    if (game.user?.isGM) {
      await this.applyInteract(puzzleId, elementId, interaction, actorId);
    } else {
      socketBus.emit("cffm.puzzleInteract", { puzzleId, elementId, interaction, actorId });
    }
  }

  async reset(puzzleId: string): Promise<void> {
    if (!game.user?.isGM) {
      socketBus.emit("cffm.puzzleReset", { puzzleId });
      return;
    }
    const def = this.resolveDef(puzzleId);
    if (!def) return;
    await this.saveState(puzzleId, PuzzleEngine.initialState(def, this.registries));
  }

  launch(puzzleId: string): void {
    socketBus.emit("cffm.puzzleLaunch", { puzzleId });
  }

  async pickupLoot(noteUuid: string, actorId?: string): Promise<void> {
    if (game.user?.isGM) await this.applyLootPickup(noteUuid, game.user?.id, actorId);
    else socketBus.emit("cffm.lootPickup", { noteUuid, userId: game.user?.id, actorId });
  }

  private lootMessage(content: string, whisper: string[]): void {
    if (typeof ChatMessage !== "undefined") ChatMessage.create({ content, whisper });
  }

  private async applyLootPickup(
    noteUuid: string,
    userId: string | undefined,
    actorId?: string,
  ): Promise<void> {
    if (!game.user?.isGM) return;
    try {
      const note = typeof fromUuid === "function" ? await fromUuid(noteUuid) : null;
      const loot = note?.getFlag?.(MODULE_ID, "loot");
      if (!loot?.item) return;

      const whisper = userId ? [userId] : [];
      const user = game.users?.get(userId);

      if (loot.once && note?.getFlag?.(MODULE_ID, "lootTaken")) {
        this.lootMessage("It has already been taken.", whisper);
        return;
      }
      if (loot.gateGlobal && !this.getGlobal(String(loot.gateGlobal))) {
        this.lootMessage("It is sealed for now.", whisper);
        return;
      }
      if (loot.gateSolved && !this.getState(String(loot.gateSolved))?.solved) {
        this.lootMessage("It is sealed for now.", whisper);
        return;
      }

      const actor = actorId ? game.actors?.get(actorId) : user?.character;
      if (!actor?.createEmbeddedDocuments) {
        this.lootMessage("You need an assigned character to pick this up.", whisper);
        return;
      }

      const source = typeof fromUuid === "function" ? await fromUuid(String(loot.item)) : null;
      if (!source?.toObject) {
        this.lootMessage("The item could not be found.", whisper);
        return;
      }

      const data = source.toObject();
      delete data._id;
      await actor.createEmbeddedDocuments("Item", [data]);
      if (loot.once) await note?.setFlag?.(MODULE_ID, "lootTaken", true);
      this.lootMessage(`<b>${user?.name ?? "Someone"}</b> picked up <b>${source.name}</b>.`, []);
    } catch (error) {
      log.error("Loot pickup failed", error);
    }
  }

  private async applyInteract(
    puzzleId: string,
    elementId: string,
    interaction: ElementInteraction,
    actorId?: string,
  ): Promise<void> {
    const def = this.resolveDef(puzzleId);
    if (!def) {
      log.warn(`Puzzle "${puzzleId}" not found for interaction`);
      return;
    }
    const state = this.getState(puzzleId) ?? PuzzleEngine.initialState(def, this.registries);
    const engine = new PuzzleEngine(def, this.registries, state, this.externals);
    await engine.interact(elementId, interaction, actorId);
    await this.saveState(puzzleId, engine.getState());
    await this.cascade(puzzleId);
  }

  private async cascade(changedPuzzleId?: string): Promise<void> {
    const dependents = this.listDefs().filter(
      (def) => def.id !== changedPuzzleId && referencesExternal(def),
    );
    if (!dependents.length) return;

    for (let iteration = 0; iteration < 5; iteration += 1) {
      let changed = false;
      for (const def of dependents) {
        const state = this.getState(def.id) ?? PuzzleEngine.initialState(def, this.registries);
        const before = JSON.stringify(state);
        const engine = new PuzzleEngine(
          def,
          this.registries,
          JSON.parse(before) as PuzzleRuntimeState,
          this.externals,
        );
        await engine.evaluateRules();
        const after = JSON.stringify(engine.getState());
        if (after !== before) {
          await this.saveState(def.id, engine.getState());
          changed = true;
        }
      }
      if (!changed) break;
    }
  }

  private async saveState(puzzleId: string, state: PuzzleRuntimeState): Promise<void> {
    if (!game.user?.isGM) return;
    const all = this.allStates();
    all[puzzleId] = state;
    await game.settings.set(MODULE_ID, STATES_KEY, all);
  }

  private allStates(): Record<string, PuzzleRuntimeState> {
    try {
      return (game.settings.get(MODULE_ID, STATES_KEY) as Record<string, PuzzleRuntimeState>) ?? {};
    } catch {
      return {};
    }
  }
}

const EXTERNAL_CONDITIONS = new Set(["puzzleSolved", "globalFlag", "actorFlag"]);

function referencesExternal(def: PuzzleDef): boolean {
  const check = (condition: ConditionDef): boolean =>
    EXTERNAL_CONDITIONS.has(condition.type) || (condition.children ?? []).some(check);
  return def.rules.some((rule) => check(rule.condition));
}
