import { describe, expect, it } from 'vitest';
import { createComposition } from '@/core/composition/create';
import { decodeRecipe, encodeRecipe } from '@/core/share/recipe';
import { getAllTemplates, getTemplateOrDefault } from '@/core/templates/registry';

describe('recipe share link', () => {
  it('round-trips a composition recipe', async () => {
    const tpl = getTemplateOrDefault('strip-v-classic');
    const comp = createComposition(tpl, ['p1', 'p2', 'p3', 'p4'], { filterId: 'rose' });
    const { payload } = await encodeRecipe(comp);
    expect(payload.startsWith('1')).toBe(true);
    expect(payload.length).toBeLessThanOrEqual(1800);

    const known = new Set(getAllTemplates().map((t) => t.id));
    const decoded = await decodeRecipe(payload, known);
    expect(decoded.t).toBe('strip-v-classic');
    expect(decoded.f).toBe('rose');
  });

  it('rejects oversized or malformed payloads', async () => {
    const known = new Set(['strip-v-classic']);
    await expect(decodeRecipe('1' + 'A'.repeat(2000), known)).rejects.toThrow();
    await expect(decodeRecipe('invalid', known)).rejects.toThrow();
  });
});
