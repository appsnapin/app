import type { PhotoAdjust } from '../../types';
import { clamp } from '../../clamp';
import { getFilterById } from './definitions';
import { bakeFilterLut } from './gl/lut';

function srgbToLin(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linToSrgb(c: number): number {
  const clamped = clamp(c, 0, 1);
  return clamped <= 0.0031308
    ? clamped * 12.92
    : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash12(x: number, y: number): number {
  let p3x = (x * 0.1031) % 1;
  let p3y = (y * 0.1031) % 1;
  let p3z = (x * 0.1031) % 1;
  const d = p3x * (p3y + 33.33) + p3y * (p3z + 33.33) + p3z * (p3x + 33.33);
  p3x += d;
  p3y += d;
  p3z += d;
  return ((p3x + p3y) * p3z) % 1;
}

export function applyFilterCpu(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  adjust: PhotoAdjust,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data.length);
  const filter = getFilterById(adjust.filterId);
  const lut = bakeFilterLut(filter);
  const intensity = adjust.filterIntensity / 100;

  const exposureMul = Math.pow(2, adjust.exposure + filter.base.exposure * intensity);
  const temp = (adjust.temperature + filter.base.temperature * intensity) / 100;
  const tint = (adjust.tint + filter.base.tint * intensity) / 100;
  const shadows = (adjust.shadows + filter.base.shadows * intensity) / 100;
  const highlights = (adjust.highlights + filter.base.highlights * intensity) / 100;
  const contrast = 1 + ((adjust.contrast + filter.base.contrast * intensity) / 100) * 0.85;
  const brightness = (adjust.brightness / 100) * 0.18;
  const sat = Math.max(0, 1 + (adjust.saturation + filter.base.saturation * intensity) / 100);
  const grain = clamp(adjust.grain + filter.base.grain * intensity, 0, 100) / 100;
  const vignette = clamp(adjust.vignette + filter.base.vignette * intensity, 0, 100) / 100;
  const fade = filter.base.fade * intensity;
  const centerPop = (filter.base.centerPop ?? 0) * intensity;
  const bloomAmt = (filter.bloom?.amount ?? 0) * intensity;
  const bloomThresh = filter.bloom?.threshold ?? 0.75;
  const m = filter.matrix3x3;
  const aspect = width / Math.max(height, 1);
  const grainScale = Math.max(1, Math.min(width, height) / 540);

  for (let y = 0; y < height; y++) {
    const ny = y / Math.max(height, 1) - 0.5;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      let r = srgbToLin(data[idx]! / 255) * exposureMul;
      let g = srgbToLin(data[idx + 1]! / 255) * exposureMul;
      let b = srgbToLin(data[idx + 2]! / 255) * exposureMul;

      r *= 1 + temp * 0.18 + tint * 0.06;
      g *= 1 - tint * 0.1;
      b *= 1 - temp * 0.18 + tint * 0.06;

      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const shMask = 1 - smoothstep(0, 0.45, luma);
      const hiMask = smoothstep(0.45, 1, luma);
      const shFactor = 1 + shadows * shMask * 0.65 + highlights * hiMask * 0.45;
      r *= shFactor;
      g *= shFactor;
      b *= shFactor;

      r = Math.max(0, (r - 0.18) * contrast + 0.18) + brightness;
      g = Math.max(0, (g - 0.18) * contrast + 0.18) + brightness;
      b = Math.max(0, (b - 0.18) * contrast + 0.18) + brightness;

      const l2 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = clamp(l2 + (r - l2) * sat, 0, 1.5);
      g = clamp(l2 + (g - l2) * sat, 0, 1.5);
      b = clamp(l2 + (b - l2) * sat, 0, 1.5);

      // Filter branch
      const gr = m[0] * r + m[1] * g + m[2] * b;
      const gg = m[3] * r + m[4] * g + m[5] * b;
      const gb = m[6] * r + m[7] * g + m[8] * b;

      const lr = lut[Math.round(linToSrgb(gr) * 255) * 4 + 0]! / 255;
      const lg = lut[Math.round(linToSrgb(gg) * 255) * 4 + 1]! / 255;
      const lb = lut[Math.round(linToSrgb(gb) * 255) * 4 + 2]! / 255;

      let flR = srgbToLin(lr);
      let flG = srgbToLin(lg);
      let flB = srgbToLin(lb);

      if (filter.splitTone.amount > 0.001) {
        const lum = 0.2126 * flR + 0.7152 * flG + 0.0722 * flB;
        const bal = smoothstep(0, 1, clamp(lum + (filter.splitTone.balance - 0.5), 0, 1));
        const stR = filter.splitTone.shadowRGB[0] + (filter.splitTone.highlightRGB[0] - filter.splitTone.shadowRGB[0]) * bal;
        const stG = filter.splitTone.shadowRGB[1] + (filter.splitTone.highlightRGB[1] - filter.splitTone.shadowRGB[1]) * bal;
        const stB = filter.splitTone.shadowRGB[2] + (filter.splitTone.highlightRGB[2] - filter.splitTone.shadowRGB[2]) * bal;
        flR = flR + (flR * (0.5 + stR) - flR) * filter.splitTone.amount;
        flG = flG + (flG * (0.5 + stG) - flG) * filter.splitTone.amount;
        flB = flB + (flB * (0.5 + stB) - flB) * filter.splitTone.amount;
      }

      if (fade > 0.001) {
        const fAmt = fade * 0.45;
        flR = flR + (0.18 - flR) * fAmt;
        flG = flG + (0.18 - flG) * fAmt;
        flB = flB + (0.18 - flB) * fAmt;
      }

      if (bloomAmt > 0.001) {
        const l = 0.2126 * flR + 0.7152 * flG + 0.0722 * flB;
        const bl = Math.max(0, l - bloomThresh) * bloomAmt * 0.5;
        flR += bl;
        flG += bl;
        flB += bl;
      }

      let outR = r + (flR - r) * intensity;
      let outG = g + (flG - g) * intensity;
      let outB = b + (flB - b) * intensity;

      const nx = (x / Math.max(width, 1) - 0.5) * aspect;
      const dist = Math.hypot(nx, ny);

      if (centerPop > 0.001) {
        const pop = 1 + centerPop * (1 - smoothstep(0, 0.75, dist));
        outR *= pop;
        outG *= pop;
        outB *= pop;
      }

      if (vignette > 0.001) {
        const v = smoothstep(0.35, 0.95, dist);
        const vm = 1 - v * vignette * 0.65;
        outR *= vm;
        outG *= vm;
        outB *= vm;
      }

      if (grain > 0.001) {
        const gx = Math.floor(x / grainScale);
        const gy = Math.floor(y / grainScale);
        const n = Math.abs(hash12(gx, gy)) - 0.5;
        const l = 0.2126 * outR + 0.7152 * outG + 0.0722 * outB;
        const w = Math.max(0.2, 1 - Math.abs(l - 0.35));
        const gOff = n * grain * 0.14 * w;
        outR += gOff;
        outG += gOff;
        outB += gOff;
      }

      out[idx] = Math.round(clamp(linToSrgb(outR) * 255, 0, 255));
      out[idx + 1] = Math.round(clamp(linToSrgb(outG) * 255, 0, 255));
      out[idx + 2] = Math.round(clamp(linToSrgb(outB) * 255, 0, 255));
      out[idx + 3] = data[idx + 3]!;
    }
  }

  return out;
}
