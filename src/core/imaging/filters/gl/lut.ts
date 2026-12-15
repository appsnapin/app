import type { FilterDefinition } from '../definitions';

function eval5PointCurve(pts: [number, number, number, number, number], t: number): number {
  const scaled = Math.max(0, Math.min(4, t * 4));
  const idx = Math.min(3, Math.floor(scaled));
  const frac = scaled - idx;
  const p0 = pts[idx]!;
  const p1 = pts[idx + 1]!;
  // Smoothstep-weighted interpolation for gentle curves
  const s = frac * frac * (3 - 2 * frac);
  return Math.max(0, Math.min(1, p0 + (p1 - p0) * (frac * 0.65 + s * 0.35)));
}

export function bakeFilterLut(filter: FilterDefinition): Uint8Array {
  // 256 x 1 RGBA texture (R, G, B curves stored in RGB channels)
  const data = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    data[i * 4 + 0] = Math.round(eval5PointCurve(filter.curves.r, t) * 255);
    data[i * 4 + 1] = Math.round(eval5PointCurve(filter.curves.g, t) * 255);
    data[i * 4 + 2] = Math.round(eval5PointCurve(filter.curves.b, t) * 255);
    data[i * 4 + 3] = 255;
  }
  return data;
}
