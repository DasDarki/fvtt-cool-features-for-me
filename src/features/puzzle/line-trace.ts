import type {
  ElementType,
  ElementContext,
  ElementRenderContext,
  ElementController,
} from "./elements";

interface Point {
  x: number;
  y: number;
}

const SVG_NS = "http://www.w3.org/2000/svg";

function gridPoints(config: Record<string, unknown>): Point[] {
  if (Array.isArray(config.points)) {
    return config.points.map((p: any) => ({ x: Number(p.x) || 0, y: Number(p.y) || 0 }));
  }
  const rows = Math.max(1, Number(config.rows ?? 3));
  const cols = Math.max(1, Number(config.cols ?? 3));
  const points: Point[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      points.push({ x: (c + 1) / (cols + 1), y: (r + 1) / (rows + 1) });
    }
  }
  return points;
}

function correctPath(config: Record<string, unknown>): number[] {
  return Array.isArray(config.path) ? config.path.map((v: unknown) => Number(v)) : [];
}

function isFreehand(config: Record<string, unknown>): boolean {
  return Boolean(config.freehand);
}

function asIndices(state: unknown): number[] {
  return Array.isArray(state) ? (state as any[]).map((v) => Number(v)).filter((v) => !Number.isNaN(v)) : [];
}

function asStroke(state: unknown): Point[] {
  return Array.isArray(state)
    ? (state as any[])
        .filter((p) => p && typeof p === "object")
        .map((p) => ({ x: Number(p.x) || 0, y: Number(p.y) || 0 }))
    : [];
}

function equal(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return dist(p, a);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function distToPolyline(p: Point, poly: Point[]): number {
  let best = Infinity;
  for (let i = 1; i < poly.length; i += 1) best = Math.min(best, distToSegment(p, poly[i - 1], poly[i]));
  return best;
}

function samplePolyline(poly: Point[], count: number): Point[] {
  const segs: Array<{ a: Point; b: Point; len: number; acc: number }> = [];
  let total = 0;
  for (let i = 1; i < poly.length; i += 1) {
    const len = dist(poly[i - 1], poly[i]);
    segs.push({ a: poly[i - 1], b: poly[i], len, acc: total });
    total += len;
  }
  if (total === 0 || !segs.length) return poly.slice(0, 1);
  const out: Point[] = [];
  for (let k = 0; k < count; k += 1) {
    const target = (k / (count - 1)) * total;
    const seg = segs.find((s) => target <= s.acc + s.len) ?? segs[segs.length - 1];
    const t = seg.len ? (target - seg.acc) / seg.len : 0;
    out.push({ x: seg.a.x + (seg.b.x - seg.a.x) * t, y: seg.a.y + (seg.b.y - seg.a.y) * t });
  }
  return out;
}

function freehandCorrect(stroke: Point[], target: Point[], threshold: number): boolean {
  if (stroke.length < 2 || target.length < 2) return false;
  const samples = samplePolyline(target, 48);
  const covered = samples.filter((tp) => stroke.some((sp) => dist(tp, sp) < threshold)).length / samples.length;
  const accurate = stroke.filter((sp) => distToPolyline(sp, target) < threshold).length / stroke.length;
  return covered >= 0.9 && accurate >= 0.8;
}

function attrFromIndices(points: Point[], path: number[]): string {
  return path
    .filter((index) => points[index])
    .map((index) => `${(points[index].x * 100).toFixed(2)},${(points[index].y * 100).toFixed(2)}`)
    .join(" ");
}

function attrFromStroke(stroke: Point[]): string {
  return stroke.map((p) => `${(p.x * 100).toFixed(2)},${(p.y * 100).toFixed(2)}`).join(" ");
}

function normalizedPos(svg: SVGSVGElement, clientX: number, clientY: number): Point {
  const rect = svg.getBoundingClientRect();
  return { x: (clientX - rect.left) / rect.width, y: (clientY - rect.top) / rect.height };
}

function nearestNode(points: Point[], p: Point): number {
  let best = -1;
  let bestDist = 0.09;
  for (let i = 0; i < points.length; i += 1) {
    const d = dist(points[i], p);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

function isCorrect(ctx: ElementContext): boolean {
  const config = ctx.def.config ?? {};
  const points = gridPoints(config);
  const target = correctPath(config).map((i) => points[i]).filter(Boolean);
  if (isFreehand(config)) {
    const threshold = Number(config.threshold ?? 0.08);
    return freehandCorrect(asStroke(ctx.runtime.state), target, threshold);
  }
  const state = asIndices(ctx.runtime.state);
  const path = correctPath(config);
  if (!path.length) return false;
  return equal(state, path) || equal(state, [...path].reverse());
}

export const lineTraceElement: ElementType = {
  id: "lineTrace",
  label: "Line trace (path)",

  createState: () => [],

  interactions: () => [],

  apply: (_ctx, interaction) => {
    if (interaction.action === "clear") return { state: [] };
    if (interaction.action === "draw") {
      const stroke = Array.isArray(interaction.value) ? (interaction.value as Point[]) : [];
      return { state: stroke as any, activated: stroke.length > 0 };
    }
    const path = Array.isArray(interaction.value) ? (interaction.value as number[]) : [];
    return { state: path, activated: path.length > 0 };
  },

  isCorrect: (ctx) => isCorrect(ctx),

  describe: (ctx) => {
    const config = ctx.def.config ?? {};
    if (isFreehand(config)) {
      const stroke = asStroke(ctx.runtime.state);
      return stroke.length ? (isCorrect(ctx) ? "Traced" : "Drawn") : "Not traced";
    }
    const state = asIndices(ctx.runtime.state);
    return state.length ? `${state.length} nodes traced` : "Not traced";
  },

  render: (ctx: ElementRenderContext) => {
    const config = ctx.def.config ?? {};
    const points = gridPoints(config);
    const freehand = isFreehand(config);
    const correct = isCorrect(ctx);

    if (freehand) {
      const showGuide = config.showGuide == null ? true : Boolean(config.showGuide);
      const guide =
        showGuide && correctPath(config).length > 1
          ? `<polyline class="lt-guide" points="${attrFromIndices(points, correctPath(config))}"/>`
          : "";
      const stroke = asStroke(ctx.runtime.state);
      const committed =
        stroke.length > 1
          ? `<polyline class="lt-committed ${correct ? "is-correct" : ""}" points="${attrFromStroke(stroke)}"/>`
          : "";
      return `<div class="cffm-lt-wrap">
        <svg class="cffm-lt" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
          <g class="lt-ghosts"></g>
          ${guide}
          ${committed}
          <polyline class="lt-progress" points=""/>
        </svg>
        <button type="button" class="lt-clear"><i class="fa-solid fa-eraser"></i> Clear</button>
      </div>`;
    }

    const committed = asIndices(ctx.runtime.state);
    const nodes = points
      .map(
        (p, index) =>
          `<circle class="lt-node ${committed.includes(index) ? "is-active" : ""}" data-idx="${index}" cx="${(p.x * 100).toFixed(2)}" cy="${(p.y * 100).toFixed(2)}" r="3.5"/>`,
      )
      .join("");
    const committedLine =
      committed.length > 1
        ? `<polyline class="lt-committed ${correct ? "is-correct" : ""}" points="${attrFromIndices(points, committed)}"/>`
        : "";

    return `<div class="cffm-lt-wrap">
      <svg class="cffm-lt" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
        <g class="lt-ghosts"></g>
        ${committedLine}
        <polyline class="lt-progress" points=""/>
        ${nodes}
      </svg>
      <button type="button" class="lt-clear"><i class="fa-solid fa-eraser"></i> Clear</button>
    </div>`;
  },

  hydrate: (root: HTMLElement, ctx: ElementRenderContext, controller: ElementController) => {
    const svg = root.querySelector<SVGSVGElement>(".cffm-lt");
    const progress = root.querySelector<SVGPolylineElement>(".lt-progress");
    const ghosts = root.querySelector<SVGGElement>(".lt-ghosts");
    if (!svg || !progress || !ghosts) return;

    const config = ctx.def.config ?? {};
    const points = gridPoints(config);
    const freehand = isFreehand(config);
    const ghostLines = new Map<string, SVGPolylineElement>();
    let drawing = false;

    root.querySelector(".lt-clear")?.addEventListener("click", () => controller.commit({ action: "clear" }));

    const upsertGhost = (userId: string | undefined, attr: string): void => {
      const key = userId ?? "unknown";
      let line = ghostLines.get(key);
      if (!line) {
        line = document.createElementNS(SVG_NS, "polyline");
        line.setAttribute("class", "lt-ghost");
        ghosts.appendChild(line);
        ghostLines.set(key, line);
      }
      line.setAttribute("points", attr);
    };

    if (freehand) {
      let stroke: Point[] = [];
      svg.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        svg.setPointerCapture(event.pointerId);
        drawing = true;
        stroke = [normalizedPos(svg, event.clientX, event.clientY)];
        progress.setAttribute("points", attrFromStroke(stroke));
        controller.emitLive({ stroke });
      });
      svg.addEventListener("pointermove", (event) => {
        if (!drawing) return;
        const p = normalizedPos(svg, event.clientX, event.clientY);
        if (!stroke.length || dist(stroke[stroke.length - 1], p) > 0.008) {
          stroke.push(p);
          progress.setAttribute("points", attrFromStroke(stroke));
          controller.emitLive({ stroke });
        }
      });
      const finish = (): void => {
        if (!drawing) return;
        drawing = false;
        if (stroke.length > 1) controller.commit({ action: "draw", value: [...stroke] });
        controller.emitLive({ stroke: [] });
        stroke = [];
      };
      svg.addEventListener("pointerup", finish);
      svg.addEventListener("pointercancel", finish);

      controller.onLive((payload, userId) => upsertGhost(userId, attrFromStroke(asStroke(payload?.stroke))));
      return;
    }

    let path: number[] = [];
    const redraw = (): void => {
      progress.setAttribute("points", attrFromIndices(points, path));
      svg.querySelectorAll<SVGCircleElement>(".lt-node").forEach((node) => {
        node.classList.toggle("is-active", path.includes(Number(node.dataset.idx)));
      });
    };
    svg.addEventListener("pointerdown", (event) => {
      const index = nearestNode(points, normalizedPos(svg, event.clientX, event.clientY));
      if (index < 0) return;
      event.preventDefault();
      svg.setPointerCapture(event.pointerId);
      drawing = true;
      path = [index];
      redraw();
      controller.emitLive({ path });
    });
    svg.addEventListener("pointermove", (event) => {
      if (!drawing) return;
      const index = nearestNode(points, normalizedPos(svg, event.clientX, event.clientY));
      if (index >= 0 && path[path.length - 1] !== index) {
        path.push(index);
        redraw();
        controller.emitLive({ path });
      }
    });
    const finish = (): void => {
      if (!drawing) return;
      drawing = false;
      if (path.length) controller.commit({ action: "trace", value: [...path] });
      controller.emitLive({ path: [] });
      path = [];
    };
    svg.addEventListener("pointerup", finish);
    svg.addEventListener("pointercancel", finish);

    controller.onLive((payload, userId) => upsertGhost(userId, attrFromIndices(points, asIndices(payload?.path))));
  },
};
