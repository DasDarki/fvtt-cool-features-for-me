import { MODULE_ID } from "../../core/constants";
import { log } from "../../core/logger";

export interface SceneHandlers {
  openPanel: (puzzleId: string) => void;
  pickupLoot: (noteUuid: string) => void;
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
}

export function registerScene(handlers: SceneHandlers): void {
  Hooks.on("renderNoteConfig", (app: any, element: any) => {
    try {
      injectNoteFields(app, element);
    } catch (error) {
      log.debug("Could not inject Cool Features fields into note config", error);
    }
  });

  patchNoteClick(handlers);
}

function injectNoteFields(app: any, element: any): void {
  const root: HTMLElement | undefined = element?.[0] ?? element;
  const form: HTMLElement | null | undefined = root?.matches?.("form") ? root : root?.querySelector?.("form");
  if (!form || form.querySelector(".cffm-note-fields")) return;

  const doc = app?.document ?? app?.object;
  const puzzleId = doc?.getFlag?.(MODULE_ID, "puzzleId") ?? "";
  const loot = doc?.getFlag?.(MODULE_ID, "loot") ?? {};

  const group = document.createElement("div");
  group.className = "cffm-note-fields";
  group.innerHTML = `
    <div class="form-group">
      <label>Cool Feature Puzzle</label>
      <div class="form-fields">
        <input type="text" name="flags.${MODULE_ID}.puzzleId" value="${escapeAttr(String(puzzleId))}" placeholder="puzzle id"/>
      </div>
      <p class="hint">Double-click this note to open the puzzle panel.</p>
    </div>
    <div class="form-group">
      <label>Loot item (UUID)</label>
      <div class="form-fields">
        <input type="text" name="flags.${MODULE_ID}.loot.item" value="${escapeAttr(String(loot.item ?? ""))}" placeholder="Item UUID (right-click item → Copy UUID)"/>
      </div>
      <p class="hint">Double-click gives a copy of this item to the clicker's character.</p>
    </div>
    <div class="form-group">
      <label>Loot gate — global flag</label>
      <div class="form-fields">
        <input type="text" name="flags.${MODULE_ID}.loot.gateGlobal" value="${escapeAttr(String(loot.gateGlobal ?? ""))}" placeholder="optional global flag name"/>
      </div>
    </div>
    <div class="form-group">
      <label>Loot gate — puzzle solved</label>
      <div class="form-fields">
        <input type="text" name="flags.${MODULE_ID}.loot.gateSolved" value="${escapeAttr(String(loot.gateSolved ?? ""))}" placeholder="optional puzzle id"/>
      </div>
    </div>
    <div class="form-group">
      <label>Loot: take once</label>
      <div class="form-fields">
        <input type="checkbox" name="flags.${MODULE_ID}.loot.once" ${loot.once ? "checked" : ""}/>
      </div>
    </div>`;

  const submit = form.querySelector("button[type=submit], footer");
  if (submit) form.insertBefore(group, submit);
  else form.appendChild(group);
}

function patchNoteClick(handlers: SceneHandlers): void {
  try {
    const NoteClass: any = foundry?.canvas?.placeables?.Note ?? (globalThis as any).Note;
    const proto = NoteClass?.prototype;
    if (!proto || proto.__cffmPatched) return;

    const original = proto._onClickLeft2;
    proto._onClickLeft2 = function (event: any): any {
      try {
        const loot = this.document?.getFlag?.(MODULE_ID, "loot");
        if (loot?.item && this.document?.uuid) {
          handlers.pickupLoot(String(this.document.uuid));
          return;
        }
        const puzzleId = this.document?.getFlag?.(MODULE_ID, "puzzleId");
        if (puzzleId) {
          handlers.openPanel(String(puzzleId));
          return;
        }
      } catch (error) {
        log.debug("Note interaction failed", error);
      }
      return original?.call(this, event);
    };
    proto.__cffmPatched = true;
  } catch (error) {
    log.debug("Could not patch note double-click", error);
  }
}
