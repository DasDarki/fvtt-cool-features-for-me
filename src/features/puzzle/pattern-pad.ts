import type { ElementType } from "./elements";

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/"/g, "&quot;");
}

function symbolsOf(config: Record<string, unknown>): string[] {
  return Array.isArray(config.symbols) ? config.symbols.map((s) => String(s)) : [];
}

function imagesOf(config: Record<string, unknown>): string[] {
  return Array.isArray(config.images) ? config.images.map((s) => String(s)) : [];
}

function patternOf(config: Record<string, unknown>): number[] {
  return Array.isArray(config.pattern) ? config.pattern.map((v) => Number(v)) : [];
}

function seqOf(state: unknown): number[] {
  return Array.isArray(state) ? (state as any[]).map((v) => Number(v)) : [];
}

function isPrefix(seq: number[], pattern: number[]): boolean {
  return seq.length <= pattern.length && seq.every((v, i) => v === pattern[i]);
}

export const patternPadElement: ElementType = {
  id: "patternPad",
  label: "Pattern pad (sequence)",

  createState: () => [],

  interactions: () => [],

  apply: (ctx, interaction) => {
    const pattern = patternOf(ctx.def.config ?? {});
    const seq = seqOf(ctx.runtime.state);
    if (interaction.action === "clear") return { state: [] };
    if (interaction.action === "tap") {
      const index = Number(interaction.value);
      const next = [...seq, index];
      if (isPrefix(next, pattern)) return { state: next as any, activated: true };
      return { state: (pattern[0] === index ? [index] : []) as any, activated: true };
    }
    return { state: seq as any };
  },

  isCorrect: (ctx) => {
    const pattern = patternOf(ctx.def.config ?? {});
    const seq = seqOf(ctx.runtime.state);
    return pattern.length > 0 && seq.length === pattern.length && seq.every((v, i) => v === pattern[i]);
  },

  describe: (ctx) => {
    const pattern = patternOf(ctx.def.config ?? {});
    const seq = seqOf(ctx.runtime.state);
    return `${seq.length} / ${pattern.length}`;
  },

  render: (ctx) => {
    const config = ctx.def.config ?? {};
    const symbols = symbolsOf(config);
    const images = imagesOf(config);
    const cols = Math.max(1, Number(config.cols ?? 3));
    const seq = seqOf(ctx.runtime.state);

    const pads = symbols
      .map((symbol, index) => {
        const face = images[index]
          ? `<img src="${escapeAttr(images[index])}" alt=""/>`
          : escapeHtml(symbol);
        return `<button type="button" class="cffm-pp-btn ${seq.includes(index) ? "is-on" : ""}" data-idx="${index}">${face}</button>`;
      })
      .join("");

    return `<div class="cffm-patternpad">
      <div class="cffm-pp-grid" style="grid-template-columns: repeat(${cols}, 1fr)">${pads}</div>
      <div class="cffm-pp-progress">${seq.length ? "●".repeat(seq.length) : "—"}</div>
      <button type="button" class="cffm-pp-clear"><i class="fa-solid fa-eraser"></i> Clear</button>
    </div>`;
  },

  hydrate: (root, _ctx, controller) => {
    root.querySelectorAll<HTMLButtonElement>(".cffm-pp-btn").forEach((button) =>
      button.addEventListener("click", () =>
        controller.commit({ action: "tap", value: Number(button.dataset.idx) }),
      ),
    );
    root.querySelector(".cffm-pp-clear")?.addEventListener("click", () =>
      controller.commit({ action: "clear" }),
    );
  },
};
