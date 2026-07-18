import type { ElementType } from "./elements";

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function asTotal(state: unknown): number | null {
  return typeof state === "number" ? state : null;
}

export const checkElement: ElementType = {
  id: "check",
  label: "Skill check (roll gate)",

  createState: () => null,

  interactions: () => [],

  apply: (_ctx, interaction) => {
    if (interaction.action === "roll") {
      const total = Number(interaction.value);
      return { state: Number.isFinite(total) ? total : null, activated: true };
    }
    return { state: null };
  },

  isCorrect: (ctx) => {
    const total = asTotal(ctx.runtime.state);
    const dc = Number(ctx.def.config?.dc ?? 10);
    return total != null && total >= dc;
  },

  describe: (ctx) => {
    const total = asTotal(ctx.runtime.state);
    const dc = Number(ctx.def.config?.dc ?? 10);
    if (total == null) return "Not rolled";
    return total >= dc ? `Passed (${total})` : `Failed (${total})`;
  },

  render: (ctx) => {
    const config = ctx.def.config ?? {};
    const formula = String(config.formula ?? "1d20");
    const dc = Number(config.dc ?? 10);
    const total = asTotal(ctx.runtime.state);
    const passed = total != null && total >= dc;
    const status =
      total == null
        ? ""
        : `<span class="cffm-check-result ${passed ? "is-pass" : "is-fail"}">${passed ? "✓" : "✗"} ${total}</span>`;

    return `<div class="cffm-check">
      <button type="button" class="cffm-check-roll" ${passed ? "disabled" : ""}><i class="fa-solid fa-dice-d20"></i> Roll ${escapeHtml(formula)} (DC ${dc})</button>
      ${status}
    </div>`;
  },

  hydrate: (root, ctx, controller) => {
    const config = ctx.def.config ?? {};
    const formula = String(config.formula ?? "1d20");
    const flavor = String(config.label || ctx.def.label || "Check");

    root.querySelector<HTMLButtonElement>(".cffm-check-roll")?.addEventListener("click", async (event) => {
      const button = event.currentTarget as HTMLButtonElement;
      if (button.disabled) return;
      button.disabled = true;
      try {
        if (typeof Roll === "undefined") return;
        const roll = new Roll(formula);
        await roll.evaluate();
        await roll.toMessage({ flavor });
        controller.commit({ action: "roll", value: Number(roll.total) });
      } catch (error) {
        button.disabled = false;
        console.warn("Cool Feature For Me | Check roll failed", error);
      }
    });
  },
};
