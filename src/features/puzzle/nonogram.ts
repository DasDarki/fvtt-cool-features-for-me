import type { ElementType } from "./elements";

function dimsOf(config: Record<string, unknown>): [number, number] {
  return [Math.max(1, Number(config.rows ?? 5)), Math.max(1, Number(config.cols ?? 5))];
}

function solutionOf(config: Record<string, unknown>, rows: number, cols: number): number[] {
  const chars = String(config.solution ?? "").replace(/[^01]/g, "").split("").map((c) => Number(c));
  const grid = new Array(rows * cols).fill(0);
  for (let i = 0; i < rows * cols && i < chars.length; i += 1) grid[i] = chars[i] ? 1 : 0;
  return grid;
}

function stateGrid(state: unknown, n: number): number[] {
  return Array.isArray(state) && state.length === n
    ? (state as any[]).map((v) => (v ? 1 : 0))
    : new Array(n).fill(0);
}

function rowClues(grid: number[], rows: number, cols: number): number[][] {
  const out: number[][] = [];
  for (let r = 0; r < rows; r += 1) {
    const clue: number[] = [];
    let run = 0;
    for (let c = 0; c < cols; c += 1) {
      if (grid[r * cols + c]) run += 1;
      else if (run) {
        clue.push(run);
        run = 0;
      }
    }
    if (run) clue.push(run);
    out.push(clue.length ? clue : [0]);
  }
  return out;
}

function colClues(grid: number[], rows: number, cols: number): number[][] {
  const out: number[][] = [];
  for (let c = 0; c < cols; c += 1) {
    const clue: number[] = [];
    let run = 0;
    for (let r = 0; r < rows; r += 1) {
      if (grid[r * cols + c]) run += 1;
      else if (run) {
        clue.push(run);
        run = 0;
      }
    }
    if (run) clue.push(run);
    out.push(clue.length ? clue : [0]);
  }
  return out;
}

export const nonogramElement: ElementType = {
  id: "nonogram",
  label: "Nonogram (picross)",

  createState: (def) => {
    const [rows, cols] = dimsOf(def.config ?? {});
    return new Array(rows * cols).fill(0);
  },

  interactions: () => [],

  apply: (ctx, interaction) => {
    const [rows, cols] = dimsOf(ctx.def.config ?? {});
    const grid = stateGrid(ctx.runtime.state, rows * cols);
    if (interaction.action === "clear") return { state: new Array(rows * cols).fill(0) as any };
    if (interaction.action === "toggle") {
      const index = Number(interaction.value);
      const next = grid.slice();
      next[index] = next[index] ? 0 : 1;
      return { state: next as any, activated: true };
    }
    return { state: grid as any };
  },

  isCorrect: (ctx) => {
    const [rows, cols] = dimsOf(ctx.def.config ?? {});
    const solution = solutionOf(ctx.def.config ?? {}, rows, cols);
    const grid = stateGrid(ctx.runtime.state, rows * cols);
    return grid.every((v, i) => v === solution[i]);
  },

  describe: (ctx) => {
    const [rows, cols] = dimsOf(ctx.def.config ?? {});
    return `${stateGrid(ctx.runtime.state, rows * cols).filter((v) => v).length} filled`;
  },

  render: (ctx) => {
    const config = ctx.def.config ?? {};
    const [rows, cols] = dimsOf(config);
    const solution = solutionOf(config, rows, cols);
    const grid = stateGrid(ctx.runtime.state, rows * cols);
    const rClues = rowClues(solution, rows, cols);
    const cClues = colClues(solution, rows, cols);

    let html = `<div class="cffm-nono" style="grid-template-columns: auto repeat(${cols}, 1fr)">`;
    html += `<div class="cffm-nono-corner"></div>`;
    for (let c = 0; c < cols; c += 1) html += `<div class="cffm-nono-cluecol">${cClues[c].join("<br>")}</div>`;
    for (let r = 0; r < rows; r += 1) {
      html += `<div class="cffm-nono-cluerow">${rClues[r].join(" ")}</div>`;
      for (let c = 0; c < cols; c += 1) {
        const i = r * cols + c;
        html += `<div class="cffm-nono-cell ${grid[i] ? "is-filled" : ""}" data-idx="${i}"></div>`;
      }
    }
    html += `</div><button type="button" class="cffm-nono-clear"><i class="fa-solid fa-eraser"></i> Clear</button>`;
    return html;
  },

  hydrate: (root, _ctx, controller) => {
    root.querySelectorAll<HTMLElement>(".cffm-nono-cell").forEach((cell) =>
      cell.addEventListener("click", () =>
        controller.commit({ action: "toggle", value: Number(cell.dataset.idx) }),
      ),
    );
    root.querySelector(".cffm-nono-clear")?.addEventListener("click", () =>
      controller.commit({ action: "clear" }),
    );
  },
};
