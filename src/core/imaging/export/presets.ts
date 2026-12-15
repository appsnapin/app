import type { ExportPresetId, TemplateV1 } from '../../types';

export interface ExportPresetSpec {
  id: ExportPresetId;
  label: string;
  aspectLabel: string;
  getTargetSize: (template: TemplateV1, hires: boolean) => { w: number; h: number };
  marginPx: number;
  storiesSafeTop?: number;
  storiesSafeBottom?: number;
}

const MAX_LONG_EDGE = 4320;

function capSize(w: number, h: number, maxEdge = MAX_LONG_EDGE): { w: number; h: number } {
  const longest = Math.max(w, h);
  if (longest <= maxEdge) return { w: Math.round(w), h: Math.round(h) };
  const s = maxEdge / longest;
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) };
}

export const EXPORT_PRESETS: ExportPresetSpec[] = [
  {
    id: 'stories',
    label: 'Stories',
    aspectLabel: '9:16',
    marginPx: 48,
    storiesSafeTop: 250,
    storiesSafeBottom: 340,
    getTargetSize: (_tpl, hires) => {
      const m = hires ? 2 : 1;
      return capSize(1080 * m, 1920 * m);
    },
  },
  {
    id: 'feed-portrait',
    label: 'Portrait Feed',
    aspectLabel: '4:5',
    marginPx: 48,
    getTargetSize: (_tpl, hires) => {
      const m = hires ? 2 : 1;
      return capSize(1080 * m, 1350 * m);
    },
  },
  {
    id: 'square',
    label: 'Square',
    aspectLabel: '1:1',
    marginPx: 40,
    getTargetSize: (_tpl, hires) => {
      const m = hires ? 2 : 1;
      return capSize(1080 * m, 1080 * m);
    },
  },
  {
    id: 'strip',
    label: 'Strip Native',
    aspectLabel: 'Native',
    marginPx: 0,
    getTargetSize: (tpl, hires) => {
      const m = hires ? 2 : 2; // Strip native is ×2 by default (§20.2)
      return capSize(tpl.canvas.w * m, tpl.canvas.h * m);
    },
  },
  {
    id: 'original',
    label: 'Original',
    aspectLabel: '1×',
    marginPx: 0,
    getTargetSize: (tpl, hires) => {
      const m = hires ? 2 : 1;
      return capSize(tpl.canvas.w * m, tpl.canvas.h * m);
    },
  },
];

export function getExportPreset(id: ExportPresetId): ExportPresetSpec {
  return EXPORT_PRESETS.find((p) => p.id === id) ?? EXPORT_PRESETS[0]!;
}
