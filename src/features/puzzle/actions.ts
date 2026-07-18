import type { ActionDef, PuzzleDef, PuzzleRuntimeState, ElementState, Primitive } from "./model";
import { broadcastSteps, broadcastStop, type RawStep } from "../sequencer/broadcast";

export interface ActionContext {
  def: PuzzleDef;
  state: PuzzleRuntimeState;
  sourceElementId?: string;
  setSolved(value: boolean): void;
  setVariable(name: string, value: Primitive): void;
  setElementHidden(elementId: string, hidden: boolean): void;
  setElementDisabled(elementId: string, disabled: boolean): void;
  setElementState(elementId: string, state: ElementState): void;
  setGlobal(name: string, value: Primitive): Promise<void> | void;
  setActorVar(name: string, value: Primitive): Promise<void> | void;
}

export interface ActionType {
  id: string;
  execute(action: ActionDef, ctx: ActionContext): Promise<void> | void;
}

const playSequence: ActionType = {
  id: "playSequence",
  execute: (action) => {
    const steps = (action.params?.steps as RawStep[]) ?? [];
    const name = action.params?.name != null ? String(action.params.name) : undefined;
    broadcastSteps(steps, name ? { name } : {});
  },
};

const stopSequence: ActionType = {
  id: "stopSequence",
  execute: (action) => {
    broadcastStop(action.params?.name != null ? String(action.params.name) : undefined);
  },
};

const consumeItems: ActionType = {
  id: "consumeItems",
  execute: async (action, ctx) => {
    const elementId = String(action.params?.elementId ?? "");
    const runtime = ctx.state.elements[elementId];
    const items = Array.isArray(runtime?.state) ? (runtime.state as any[]) : [];
    for (const entry of items) {
      try {
        const doc = typeof fromUuid === "function" ? await fromUuid(String(entry?.uuid ?? "")) : null;
        await doc?.delete?.();
      } catch (error) {
        void error;
      }
    }
    ctx.setElementState(elementId, []);
  },
};

const setSolved: ActionType = {
  id: "setSolved",
  execute: (action, ctx) => ctx.setSolved((action.params?.value as boolean) ?? true),
};

const setVariable: ActionType = {
  id: "setVariable",
  execute: (action, ctx) => {
    const name = String(action.params?.name);
    const value = action.params?.value as Primitive;
    if (String(action.params?.op ?? "set") === "add") {
      ctx.setVariable(name, Number(ctx.state.variables[name] ?? 0) + Number(value));
    } else {
      ctx.setVariable(name, value);
    }
  },
};

const setGlobalFlag: ActionType = {
  id: "setGlobalFlag",
  execute: async (action, ctx) => {
    await ctx.setGlobal(String(action.params?.name), action.params?.value as Primitive);
  },
};

const setActorFlag: ActionType = {
  id: "setActorFlag",
  execute: async (action, ctx) => {
    await ctx.setActorVar(String(action.params?.name), action.params?.value as Primitive);
  },
};

const revealElement: ActionType = {
  id: "revealElement",
  execute: (action, ctx) =>
    ctx.setElementHidden(String(action.params?.elementId), (action.params?.hidden as boolean) ?? false),
};

const setElementDisabled: ActionType = {
  id: "setElementDisabled",
  execute: (action, ctx) =>
    ctx.setElementDisabled(String(action.params?.elementId), (action.params?.disabled as boolean) ?? true),
};

const notify: ActionType = {
  id: "notify",
  execute: (action) => {
    const type = String(action.params?.type ?? "info");
    const message = String(action.params?.message ?? "");
    ui?.notifications?.[type]?.(message);
  },
};

const chat: ActionType = {
  id: "chat",
  execute: (action) => {
    if (typeof ChatMessage === "undefined") return;
    ChatMessage.create({ content: String(action.params?.content ?? "") });
  },
};

export const builtinActions: ActionType[] = [
  playSequence,
  stopSequence,
  consumeItems,
  setSolved,
  setVariable,
  setGlobalFlag,
  setActorFlag,
  revealElement,
  setElementDisabled,
  notify,
  chat,
];
