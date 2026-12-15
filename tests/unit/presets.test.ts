import { describe, expect, it } from 'vitest';
import { formatExportFilename } from '@/core/imaging/export/naming';
import { getExportPreset } from '@/core/imaging/export/presets';
import { createStoreZip, readStoreZip } from '@/core/imaging/export/zip';
import { getTemplateOrDefault } from '@/core/templates/registry';

describe('export presets and zip', () => {
  it('computes exact stories 1080x1920 and formats filenames', () => {
    const tpl = getTemplateOrDefault('strip-v-classic');
    const stories = getExportPreset('stories').getTargetSize(tpl, false);
    expect(stories).toEqual({ w: 1080, h: 1920 });

    const name = formatExportFilename('strip-classic', 'stories', 'image/png', new Date(2026, 11, 15, 10, 5, 30));
    expect(name).toBe('snapin_strip-classic_stories_20261215-100530.png');
  });

  it('round-trips store-only zip archives', () => {
    const data = new TextEncoder().encode('hello snapin');
    const zip = createStoreZip([{ name: 'test.txt', data }]);
    const files = readStoreZip(zip);
    expect(new TextDecoder().decode(files.get('test.txt'))).toBe('hello snapin');
  });
});
