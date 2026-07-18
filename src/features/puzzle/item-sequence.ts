import type { ElementType } from "./elements";

interface DroppedItem {
  name: string;
  uuid: string;
  img?: string;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, "&quot;");
}

function itemsOf(state: unknown): DroppedItem[] {
  if (!Array.isArray(state)) return [];
  return state
    .filter((entry) => entry && typeof entry === "object")
    .map((entry: any) => ({
      name: String(entry.name ?? ""),
      uuid: String(entry.uuid ?? ""),
      img: entry.img ? String(entry.img) : undefined,
    }));
}

function requiredOf(config: Record<string, unknown>): string[] {
  return Array.isArray(config.required) ? config.required.map((v) => String(v)) : [];
}

function sameMultiset(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  return sortedA.every((value, index) => value === sortedB[index]);
}

export const itemSequenceElement: ElementType = {
  id: "itemSequence",
  label: "Item drop (sequence)",

  createState: () => [],

  interactions: () => [],

  apply: (ctx, interaction) => {
    const items = itemsOf(ctx.runtime.state);
    if (interaction.action === "clear") return { state: [] };
    if (interaction.action === "remove") {
      const index = Number(interaction.value);
      return { state: items.filter((_, i) => i !== index) as any };
    }
    if (interaction.action === "drop") {
      const count = Number(ctx.def.config?.count ?? 0);
      if (count > 0 && items.length >= count) return { state: items as any };
      const value = interaction.value as any;
      const next = [
        ...items,
        { name: String(value?.name ?? ""), uuid: String(value?.uuid ?? ""), img: value?.img ? String(value.img) : undefined },
      ];
      return { state: next as any, activated: true };
    }
    return { state: items as any };
  },

  isCorrect: (ctx) => {
    const required = requiredOf(ctx.def.config ?? {});
    const ordered = ctx.def.config?.ordered == null ? true : Boolean(ctx.def.config.ordered);
    const names = itemsOf(ctx.runtime.state).map((item) => item.name);
    if (!required.length) return names.length > 0;
    return ordered
      ? names.length === required.length && names.every((name, index) => name === required[index])
      : sameMultiset(names, required);
  },

  describe: (ctx) => {
    const items = itemsOf(ctx.runtime.state);
    return items.length ? items.map((item) => item.name).join(" → ") : "Empty";
  },

  render: (ctx) => {
    const items = itemsOf(ctx.runtime.state);
    const list = items
      .map(
        (item, index) =>
          `<div class="cffm-item" data-idx="${index}">${item.img ? `<img src="${escapeAttr(item.img)}" alt=""/>` : ""}<span>${escapeHtml(item.name)}</span><button type="button" class="cffm-item-remove" data-idx="${index}" title="Remove"><i class="fa-solid fa-xmark"></i></button></div>`,
      )
      .join("");

    return `<div class="cffm-itemdrop">
      <div class="cffm-itemdrop-zone">${items.length ? list : '<span class="cffm-itemdrop-hint">Drag items here…</span>'}</div>
      <button type="button" class="cffm-itemdrop-clear"><i class="fa-solid fa-eraser"></i> Clear</button>
    </div>`;
  },

  hydrate: (root, _ctx, controller) => {
    const zone = root.querySelector<HTMLElement>(".cffm-itemdrop-zone");
    if (!zone) return;

    zone.addEventListener("dragover", (event) => {
      event.preventDefault();
      zone.classList.add("is-over");
    });
    zone.addEventListener("dragleave", () => zone.classList.remove("is-over"));
    zone.addEventListener("drop", async (event) => {
      event.preventDefault();
      zone.classList.remove("is-over");
      const raw = event.dataTransfer?.getData("text/plain");
      if (!raw) return;
      let data: any;
      try {
        data = JSON.parse(raw);
      } catch {
        return;
      }
      if (data?.type !== "Item" || !data.uuid) return;
      try {
        const item = typeof fromUuid === "function" ? await fromUuid(data.uuid) : null;
        controller.commit({
          action: "drop",
          value: { name: item?.name ?? "Item", uuid: data.uuid, img: item?.img },
        });
      } catch (error) {
        console.warn("Cool Feature For Me | Item drop failed", error);
      }
    });

    root.querySelector(".cffm-itemdrop-clear")?.addEventListener("click", () =>
      controller.commit({ action: "clear" }),
    );
    root.querySelectorAll<HTMLElement>(".cffm-item-remove").forEach((button) =>
      button.addEventListener("click", () =>
        controller.commit({ action: "remove", value: Number(button.dataset.idx) }),
      ),
    );
  },
};
