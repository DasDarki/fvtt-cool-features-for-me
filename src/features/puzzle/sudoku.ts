import type { ElementType } from "./elements";

function sizeOf(config: Record<string, unknown>): number {
  const s = Number(config.size ?? 9);
  return [4, 6, 9].includes(s) ? s : 9;
}

function boxDims(size: number): [number, number] {
  if (size === 4) return [2, 2];
  if (size === 6) return [2, 3];
  return [3, 3];
}

function givenOf(config: Record<string, unknown>, size: number): number[] {
  const raw = config.given;
  let chars: string[];
  if (Array.isArray(raw)) chars = raw.map((v) => String(v));
  else chars = String(raw ?? "").replace(/[^0-9.]/g, "").split("").map((c) => (c === "." ? "0" : c));
  const grid = new Array(size * size).fill(0);
  for (let i = 0; i < size * size && i < chars.length; i += 1) grid[i] = Number(chars[i]) || 0;
  return grid;
}

function stateGrid(state: unknown, size: number): number[] {
  return Array.isArray(state) && state.length === size * size
    ? (state as any[]).map((v) => Number(v) || 0)
    : new Array(size * size).fill(0);
}

function merged(given: number[], state: unknown, size: number): number[] {
  const grid = stateGrid(state, size);
  for (let i = 0; i < size * size; i += 1) if (given[i]) grid[i] = given[i];
  return grid;
}

function validSudoku(grid: number[], size: number, boxR: number, boxC: number): boolean {
  if (grid.some((v) => !v || v < 1 || v > size)) return false;
  const unique = (indexes: number[]): boolean => {
    const seen = new Set<number>();
    for (const i of indexes) {
      if (seen.has(grid[i])) return false;
      seen.add(grid[i]);
    }
    return true;
  };
  for (let r = 0; r < size; r += 1) {
    const idx: number[] = [];
    for (let c = 0; c < size; c += 1) idx.push(r * size + c);
    if (!unique(idx)) return false;
  }
  for (let c = 0; c < size; c += 1) {
    const idx: number[] = [];
    for (let r = 0; r < size; r += 1) idx.push(r * size + c);
    if (!unique(idx)) return false;
  }
  for (let br = 0; br < size; br += boxR) {
    for (let bc = 0; bc < size; bc += boxC) {
      const idx: number[] = [];
      for (let r = 0; r < boxR; r += 1) for (let c = 0; c < boxC; c += 1) idx.push((br + r) * size + (bc + c));
      if (!unique(idx)) return false;
    }
  }
  return true;
}

export const sudokuElement: ElementType = {
  id: "sudoku",
  label: "Sudoku",

  createState: (def) => givenOf(def.config ?? {}, sizeOf(def.config ?? {})),

  interactions: () => [],

  apply: (ctx, interaction) => {
    const size = sizeOf(ctx.def.config ?? {});
    const given = givenOf(ctx.def.config ?? {}, size);
    const grid = stateGrid(ctx.runtime.state, size);
    if (interaction.action === "clear") return { state: given.slice() as any };
    if (interaction.action === "set") {
      const value = interaction.value as any;
      const index = Number(value?.index);
      const digit = Number(value?.value) || 0;
      if (given[index]) return { state: grid as any };
      const next = grid.slice();
      next[index] = digit >= 1 && digit <= size ? digit : 0;
      return { state: next as any, activated: true };
    }
    return { state: grid as any };
  },

  isCorrect: (ctx) => {
    const size = sizeOf(ctx.def.config ?? {});
    const [boxR, boxC] = boxDims(size);
    const given = givenOf(ctx.def.config ?? {}, size);
    return validSudoku(merged(given, ctx.runtime.state, size), size, boxR, boxC);
  },

  describe: (ctx) => {
    const size = sizeOf(ctx.def.config ?? {});
    const filled = stateGrid(ctx.runtime.state, size).filter((v) => v > 0).length;
    return `${filled} / ${size * size}`;
  },

  render: (ctx) => {
    const config = ctx.def.config ?? {};
    const size = sizeOf(config);
    const [boxR, boxC] = boxDims(size);
    const given = givenOf(config, size);
    const grid = stateGrid(ctx.runtime.state, size);

    const cells = grid
      .map((value, i) => {
        const r = Math.floor(i / size);
        const c = i % size;
        const edges = `${r % boxR === 0 ? " box-top" : ""}${c % boxC === 0 ? " box-left" : ""}`;
        if (given[i]) return `<div class="cffm-sudoku-cell is-given${edges}">${given[i]}</div>`;
        return `<div class="cffm-sudoku-cell${edges}"><input type="number" min="1" max="${size}" data-idx="${i}" value="${value || ""}"/></div>`;
      })
      .join("");

    return `<div class="cffm-sudoku" style="grid-template-columns: repeat(${size}, 1fr)">${cells}</div>
      <button type="button" class="cffm-sudoku-clear"><i class="fa-solid fa-eraser"></i> Clear</button>`;
  },

  hydrate: (root, _ctx, controller) => {
    root.querySelectorAll<HTMLInputElement>(".cffm-sudoku-cell input").forEach((input) =>
      input.addEventListener("change", () =>
        controller.commit({
          action: "set",
          value: { index: Number(input.dataset.idx), value: Number(input.value) || 0 },
        }),
      ),
    );
    root.querySelector(".cffm-sudoku-clear")?.addEventListener("click", () =>
      controller.commit({ action: "clear" }),
    );
  },
};
