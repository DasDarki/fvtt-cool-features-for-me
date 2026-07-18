import { MODULE_ID, i18nKey } from "../../core/constants";
import { log } from "../../core/logger";

export function registerRegionBehavior(): void {
  try {
    const Base = foundry?.data?.regionBehaviors?.RegionBehaviorType;
    const config = CONFIG?.RegionBehavior;
    if (!Base || !config?.dataModels) return;

    const fields = foundry.data.fields;

    class PuzzleTriggerBehavior extends Base {
      static defineSchema(): any {
        return {
          events: this._createEventsField({
            events: ["tokenMoveIn", "tokenMoveOut", "tokenEnter", "tokenExit"],
            initial: ["tokenMoveIn"],
          }),
          puzzleId: new fields.StringField({ required: true, blank: true, label: "Puzzle ID" }),
          elementId: new fields.StringField({
            required: true,
            blank: true,
            label: "Element ID",
            hint: "The puzzle element this region interacts with.",
          }),
          action: new fields.StringField({
            required: true,
            blank: true,
            initial: "press",
            label: "Interaction action",
            hint: "e.g. press, toggle, activate — sent to the element on the chosen events.",
          }),
          lootNote: new fields.StringField({
            required: true,
            blank: true,
            label: "Loot note UUID",
            hint: "Optional: on the chosen events, auto-pick up this loot note for the entering token's actor.",
          }),
        };
      }

      async _handleRegionEvent(event: any): Promise<void> {
        try {
          if (event?.user?.id !== game.user?.id) return;
          const puzzleId = (this as any).puzzleId;
          const elementId = (this as any).elementId;
          const action = (this as any).action || "press";
          const lootNote = (this as any).lootNote;
          const actorId = event?.data?.token?.actor?.id;
          const api = game.modules.get(MODULE_ID)?.api;
          if (!api?.puzzles) return;

          if (puzzleId && elementId && api.puzzles.interact) {
            log.debug(`[region] trigger ${puzzleId}/${elementId} (${action}) actor=${actorId}`);
            await api.puzzles.interact(puzzleId, elementId, { action }, actorId);
          }
          if (lootNote && api.puzzles.pickupLoot) {
            log.debug(`[region] loot ${lootNote} actor=${actorId}`);
            await api.puzzles.pickupLoot(lootNote, actorId);
          }
        } catch (error) {
          log.error("Region puzzle trigger failed", error);
        }
      }
    }

    const type = `${MODULE_ID}.puzzleTrigger`;
    config.dataModels[type] = PuzzleTriggerBehavior;
    if (config.typeLabels) config.typeLabels[type] = i18nKey("regionBehavior", "label");
    if (config.typeIcons) config.typeIcons[type] = "fa-solid fa-puzzle-piece";
  } catch (error) {
    log.error("Could not register puzzle region behavior", error);
  }
}
