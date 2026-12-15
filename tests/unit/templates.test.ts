import { describe, expect, it } from 'vitest';
import { getAllTemplates } from '@/core/templates/registry';
import { TemplateV1Schema } from '@/core/templates/schema';

describe('templates registry', () => {
  it('ships at least 24 valid templates without slot overflow', () => {
    const templates = getAllTemplates();
    expect(templates.length).toBeGreaterThanOrEqual(24);
    for (const tpl of templates) {
      TemplateV1Schema.parse(tpl);
      for (const slot of tpl.slots) {
        expect(slot.x + slot.w).toBeLessThanOrEqual(tpl.canvas.w + 2);
        expect(slot.y + slot.h).toBeLessThanOrEqual(tpl.canvas.h + 2);
      }
    }
  });
});
