import { describe, expect, it } from 'vitest';
import { applyFilterCpu } from '@/core/imaging/filters/cpu';
import { FILTERS, createDefaultAdjust } from '@/core/imaging/filters/definitions';

describe('CPU filter pipeline', () => {
  it('renders all 12 filters and preserves original at intensity 0', () => {
    const input = new Uint8ClampedArray([
      120, 90, 80, 255,
      200, 180, 170, 255,
      40, 35, 30, 255,
      240, 230, 220, 255,
    ]);

    for (const f of FILTERS) {
      const adjZero = { ...createDefaultAdjust(f.id), filterIntensity: 0 };
      const outZero = applyFilterCpu(input, 2, 2, adjZero);
      for (let i = 0; i < input.length; i++) {
        expect(Math.abs(outZero[i]! - input[i]!)).toBeLessThanOrEqual(1);
      }

      const adjFull = { ...createDefaultAdjust(f.id), filterIntensity: 100 };
      const outFull = applyFilterCpu(input, 2, 2, adjFull);
      expect(outFull.length).toBe(input.length);
    }
  });
});
