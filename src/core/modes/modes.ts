import type { ModeId, TemplateId } from '../types';

export interface CaptureModeSpec {
  id: ModeId;
  name: string;
  description: string;
  defaultShots: number;
  minShots: number;
  maxShots: number;
  defaultTemplateId: TemplateId;
  aspectLabel: string;
  baseSizeLabel: string;
  burstIntervalMs?: number;
  pickCount?: number;
}

export const CAPTURE_MODES: CaptureModeSpec[] = [
  {
    id: 'strip-classic',
    name: 'Classic Strip',
    description: 'Four vertical frames with a crisp paper margin.',
    defaultShots: 4,
    minShots: 4,
    maxShots: 4,
    defaultTemplateId: 'strip-v-classic',
    aspectLabel: '1:3',
    baseSizeLabel: '600×1800',
  },
  {
    id: 'strip-mini',
    name: 'Mini Strip',
    description: 'Three quick frames for compact stories.',
    defaultShots: 3,
    minShots: 3,
    maxShots: 3,
    defaultTemplateId: 'strip-v-mini3',
    aspectLabel: '2:5',
    baseSizeLabel: '600×1500',
  },
  {
    id: 'duo',
    name: 'Duo',
    description: 'Two frames side-by-side or stacked.',
    defaultShots: 2,
    minShots: 2,
    maxShots: 2,
    defaultTemplateId: 'duo-side',
    aspectLabel: '16:10',
    baseSizeLabel: '1600×1000',
  },
  {
    id: 'portrait',
    name: 'Single Portrait',
    description: 'One editorial 4:5 frame with clean margins.',
    defaultShots: 1,
    minShots: 1,
    maxShots: 1,
    defaultTemplateId: 'portrait-clean',
    aspectLabel: '4:5',
    baseSizeLabel: '1080×1350',
  },
  {
    id: 'grid-4',
    name: 'Grid 2×2',
    description: 'Four square-ish frames in a balanced grid.',
    defaultShots: 4,
    minShots: 4,
    maxShots: 4,
    defaultTemplateId: 'grid-2x2',
    aspectLabel: '1:1',
    baseSizeLabel: '1600×1600',
  },
  {
    id: 'grid-6',
    name: 'Grid 2×3',
    description: 'Six portrait frames for group sessions.',
    defaultShots: 6,
    minShots: 6,
    maxShots: 6,
    defaultTemplateId: 'grid-2x3',
    aspectLabel: '2:3',
    baseSizeLabel: '1200×1800',
  },
  {
    id: 'polaroid',
    name: 'Polaroid',
    description: 'Classic instant print with a caption margin.',
    defaultShots: 1,
    minShots: 1,
    maxShots: 3,
    defaultTemplateId: 'polaroid-classic',
    aspectLabel: '5:6',
    baseSizeLabel: '1080×1296',
  },
  {
    id: 'collage',
    name: 'Custom Collage',
    description: 'Flexible multi-frame layout on a snap grid.',
    defaultShots: 4,
    minShots: 2,
    maxShots: 9,
    defaultTemplateId: 'scrap-tape',
    aspectLabel: '4:5',
    baseSizeLabel: '1080×1350',
  },
  {
    id: 'contact',
    name: 'Contact Sheet',
    description: 'Rapid 6–9 shot roll with film frame numbers.',
    defaultShots: 6,
    minShots: 6,
    maxShots: 9,
    defaultTemplateId: 'grid-3x2',
    aspectLabel: '1:1',
    baseSizeLabel: '1500×1500',
  },
  {
    id: 'burst-pick',
    name: 'Burst Pick',
    description: 'Rapid 8-frame burst — pick your best four.',
    defaultShots: 8,
    minShots: 8,
    maxShots: 8,
    defaultTemplateId: 'strip-v-classic',
    aspectLabel: '1:3',
    baseSizeLabel: '600×1800',
    burstIntervalMs: 400,
    pickCount: 4,
  },
];

export function getModeSpec(modeId: string | null | undefined): CaptureModeSpec {
  const found = CAPTURE_MODES.find((m) => m.id === modeId);
  return found ?? CAPTURE_MODES[0]!;
}
