export function colorToRgb(
  color: number | string | undefined,
  fallback: [number, number, number] = [1, 1, 1],
): [number, number, number] {
  if (color == null) return fallback;
  let value: number;
  if (typeof color === "number") {
    value = color;
  } else {
    const foundryColor = foundry?.utils?.Color?.from?.(color);
    if (foundryColor != null) {
      value = Number(foundryColor.valueOf?.() ?? foundryColor);
    } else {
      const hex = String(color).replace(/^#/, "");
      const expanded = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
      value = Number.parseInt(expanded, 16);
    }
  }
  if (!Number.isFinite(value)) return fallback;
  return [((value >> 16) & 0xff) / 255, ((value >> 8) & 0xff) / 255, (value & 0xff) / 255];
}

export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  const m = ((i % 6) + 6) % 6;
  const r = [v, q, p, p, t, v][m];
  const g = [t, v, v, q, p, p][m];
  const b = [p, p, t, v, v, q][m];
  return [r, g, b];
}
