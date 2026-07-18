import type { ElementType } from "./elements";

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function cardsOf(config: Record<string, unknown>): string[] {
  return Array.isArray(config.cards) ? config.cards.map((c) => String(c)) : [];
}

function imagesOf(config: Record<string, unknown>): string[] {
  return Array.isArray(config.images) ? config.images.map((c) => String(c)) : [];
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, "&quot;");
}

function faceHtml(symbol: string, image: string | undefined): string {
  if (image) return `<img class="cffm-mem-face" src="${escapeAttr(image)}" alt=""/>`;
  return escapeHtml(symbol);
}

function stateOf(runtimeState: unknown): { flipped: number[]; matched: number[] } {
  const state =
    runtimeState && typeof runtimeState === "object" && !Array.isArray(runtimeState)
      ? (runtimeState as Record<string, unknown>)
      : {};
  return {
    flipped: Array.isArray(state.flipped) ? state.flipped.map(Number) : [],
    matched: Array.isArray(state.matched) ? state.matched.map(Number) : [],
  };
}

export const memoryElement: ElementType = {
  id: "memory",
  label: "Memory (match pairs)",

  createState: () => ({ flipped: [], matched: [] }),

  interactions: () => [],

  apply: (ctx, interaction) => {
    const cards = cardsOf(ctx.def.config ?? {});
    const { flipped, matched } = stateOf(ctx.runtime.state);
    if (interaction.action !== "flip") return { state: { flipped, matched } };

    const index = Number(interaction.value);
    if (Number.isNaN(index) || matched.includes(index)) return { state: { flipped, matched } };

    let nextFlipped = flipped.length === 2 ? [] : flipped;
    if (nextFlipped.includes(index)) return { state: { flipped: nextFlipped, matched } };
    nextFlipped = [...nextFlipped, index];

    let nextMatched = matched;
    if (nextFlipped.length === 2 && cards[nextFlipped[0]] === cards[nextFlipped[1]]) {
      nextMatched = [...matched, ...nextFlipped];
      nextFlipped = [];
    }

    return { state: { flipped: nextFlipped, matched: nextMatched }, activated: true };
  },

  isCorrect: (ctx) => {
    const cards = cardsOf(ctx.def.config ?? {});
    const { matched } = stateOf(ctx.runtime.state);
    return cards.length > 0 && matched.length >= cards.length;
  },

  describe: (ctx) => {
    const cards = cardsOf(ctx.def.config ?? {});
    const { matched } = stateOf(ctx.runtime.state);
    return `${matched.length / 2} / ${Math.floor(cards.length / 2)} pairs`;
  },

  render: (ctx) => {
    const config = ctx.def.config ?? {};
    const cards = cardsOf(config);
    const images = imagesOf(config);
    const cols = Math.max(1, Number(config.cols ?? 4));
    const { flipped, matched } = stateOf(ctx.runtime.state);

    const cells = cards
      .map((symbol, index) => {
        const isMatched = matched.includes(index);
        const isFlipped = flipped.includes(index);
        const revealed = isMatched || isFlipped;
        return `<button type="button" class="cffm-mem-card ${isMatched ? "is-matched" : ""} ${isFlipped ? "is-flipped" : ""}" data-idx="${index}" ${isMatched ? "disabled" : ""}>${revealed ? faceHtml(symbol, images[index]) : ""}</button>`;
      })
      .join("");

    return `<div class="cffm-memory" style="grid-template-columns: repeat(${cols}, 1fr)">${cells}</div>`;
  },

  hydrate: (root, _ctx, controller) => {
    root.querySelectorAll<HTMLButtonElement>(".cffm-mem-card").forEach((button) => {
      button.addEventListener("click", () => {
        if (button.disabled) return;
        controller.commit({ action: "flip", value: Number(button.dataset.idx) });
      });
    });
  },
};
