import type { FilterId, PhotoAdjust } from '../../types';

export interface SplitTone {
  shadowRGB: [number, number, number];
  highlightRGB: [number, number, number];
  balance: number;
  amount: number;
}

export interface FilterDefinition {
  id: FilterId;
  name: string;
  matrix3x3: [
    number, number, number,
    number, number, number,
    number, number, number,
  ];
  curves: {
    r: [number, number, number, number, number];
    g: [number, number, number, number, number];
    b: [number, number, number, number, number];
  };
  splitTone: SplitTone;
  base: {
    exposure: number;
    contrast: number;
    saturation: number;
    temperature: number;
    tint: number;
    highlights: number;
    shadows: number;
    fade: number;
    grain: number;
    vignette: number;
    centerPop?: number;
  };
  bloom?: {
    amount: number;
    threshold: number;
  };
}

const IDENTITY_MATRIX: FilterDefinition['matrix3x3'] = [
  1, 0, 0,
  0, 1, 0,
  0, 0, 1,
];

const LINEAR_CURVE: [number, number, number, number, number] = [0, 0.25, 0.5, 0.75, 1];

const NO_SPLIT: SplitTone = {
  shadowRGB: [0.5, 0.5, 0.5],
  highlightRGB: [0.5, 0.5, 0.5],
  balance: 0.5,
  amount: 0,
};

export const FILTERS: FilterDefinition[] = [
  {
    id: 'original',
    name: 'Original',
    matrix3x3: IDENTITY_MATRIX,
    curves: { r: LINEAR_CURVE, g: LINEAR_CURVE, b: LINEAR_CURVE },
    splitTone: NO_SPLIT,
    base: {
      exposure: 0,
      contrast: 0,
      saturation: 0,
      temperature: 0,
      tint: 0,
      highlights: 0,
      shadows: 0,
      fade: 0,
      grain: 0,
      vignette: 0,
    },
  },
  {
    id: 'rose',
    name: 'Rose',
    matrix3x3: [
      1.03, 0.01, -0.01,
      0.01, 0.99, 0.01,
      0.0, 0.02, 0.98,
    ],
    curves: {
      r: [0.02, 0.26, 0.52, 0.77, 1.0],
      g: [0.01, 0.24, 0.49, 0.74, 0.99],
      b: [0.02, 0.24, 0.48, 0.73, 0.97],
    },
    splitTone: {
      shadowRGB: [0.48, 0.24, 0.29], // #7A3E4A
      highlightRGB: [1.0, 0.89, 0.88], // #FFE3E1
      balance: 0.5,
      amount: 0.18,
    },
    base: {
      exposure: 0.05,
      contrast: 0,
      saturation: -4,
      temperature: 10,
      tint: 8,
      highlights: 0,
      shadows: 8,
      fade: 0.06,
      grain: 8,
      vignette: 8,
    },
    bloom: { amount: 0.15, threshold: 0.75 },
  },
  {
    id: 'porcelain',
    name: 'Porcelain',
    matrix3x3: [
      1.01, 0.01, 0.0,
      0.0, 1.01, 0.01,
      0.01, 0.01, 1.0,
    ],
    curves: {
      r: [0.0, 0.26, 0.53, 0.78, 1.0],
      g: [0.0, 0.26, 0.53, 0.78, 1.0],
      b: [0.01, 0.27, 0.54, 0.78, 1.0],
    },
    splitTone: NO_SPLIT,
    base: {
      exposure: 0.25,
      contrast: -8,
      saturation: -10,
      temperature: -4,
      tint: 0,
      highlights: -10,
      shadows: 12,
      fade: 0.02,
      grain: 0,
      vignette: 0,
    },
  },
  {
    id: 'film',
    name: 'Film',
    matrix3x3: [
      1.04, 0.02, -0.02,
      -0.01, 1.02, 0.0,
      -0.02, 0.02, 0.96,
    ],
    curves: {
      r: [0.01, 0.24, 0.51, 0.77, 0.99],
      g: [0.02, 0.25, 0.51, 0.76, 0.98],
      b: [0.02, 0.24, 0.48, 0.73, 0.96],
    },
    splitTone: {
      shadowRGB: [0.18, 0.29, 0.25], // #2E4A3F
      highlightRGB: [1.0, 0.95, 0.88],
      balance: 0.45,
      amount: 0.1,
    },
    base: {
      exposure: 0,
      contrast: 10,
      saturation: 4,
      temperature: 8,
      tint: 0,
      highlights: -4,
      shadows: 4,
      fade: 0.03,
      grain: 28,
      vignette: 12,
    },
  },
  {
    id: 'vintage',
    name: 'Vintage',
    matrix3x3: [
      1.02, 0.06, 0.02,
      0.02, 0.98, 0.02,
      -0.02, 0.04, 0.88,
    ],
    curves: {
      r: [0.05, 0.26, 0.51, 0.76, 0.97],
      g: [0.04, 0.25, 0.49, 0.74, 0.95],
      b: [0.06, 0.24, 0.46, 0.69, 0.9],
    },
    splitTone: {
      shadowRGB: [0.28, 0.21, 0.16],
      highlightRGB: [1.0, 0.9, 0.74],
      balance: 0.5,
      amount: 0.16,
    },
    base: {
      exposure: 0,
      contrast: 4,
      saturation: -14,
      temperature: 18,
      tint: 4,
      highlights: -8,
      shadows: 6,
      fade: 0.14,
      grain: 35,
      vignette: 20,
    },
  },
  {
    id: 'mono',
    name: 'Mono',
    matrix3x3: [
      0.2126, 0.7152, 0.0722,
      0.2126, 0.7152, 0.0722,
      0.2126, 0.7152, 0.0722,
    ],
    curves: {
      r: [0.01, 0.24, 0.51, 0.77, 0.99],
      g: [0.01, 0.24, 0.51, 0.77, 0.99],
      b: [0.01, 0.24, 0.51, 0.77, 0.99],
    },
    splitTone: NO_SPLIT,
    base: {
      exposure: 0.05,
      contrast: 8,
      saturation: -100,
      temperature: 0,
      tint: 0,
      highlights: 0,
      shadows: 6,
      fade: 0.03,
      grain: 18,
      vignette: 10,
    },
  },
  {
    id: 'noir',
    name: 'Noir',
    matrix3x3: [
      0.25, 0.68, 0.07,
      0.25, 0.68, 0.07,
      0.25, 0.68, 0.07,
    ],
    curves: {
      r: [0.0, 0.18, 0.48, 0.82, 1.0],
      g: [0.0, 0.18, 0.48, 0.82, 1.0],
      b: [0.0, 0.18, 0.48, 0.82, 1.0],
    },
    splitTone: NO_SPLIT,
    base: {
      exposure: -0.1,
      contrast: 30,
      saturation: -100,
      temperature: 0,
      tint: 0,
      highlights: 10,
      shadows: -16,
      fade: 0,
      grain: 30,
      vignette: 35,
    },
  },
  {
    id: 'flash',
    name: 'Flash',
    matrix3x3: [
      1.02, 0.0, 0.0,
      0.0, 1.01, 0.01,
      0.01, 0.01, 1.03,
    ],
    curves: {
      r: [0.0, 0.23, 0.52, 0.8, 1.0],
      g: [0.0, 0.23, 0.52, 0.8, 1.0],
      b: [0.0, 0.24, 0.53, 0.81, 1.0],
    },
    splitTone: NO_SPLIT,
    base: {
      exposure: 0.35,
      contrast: 14,
      saturation: -4,
      temperature: -6,
      tint: 0,
      highlights: 8,
      shadows: -20,
      fade: 0,
      grain: 14,
      vignette: 26,
      centerPop: 0.25,
    },
  },
  {
    id: 'dream',
    name: 'Dream',
    matrix3x3: [
      1.02, 0.02, 0.02,
      0.01, 1.0, 0.02,
      0.02, 0.01, 1.02,
    ],
    curves: {
      r: [0.04, 0.28, 0.54, 0.78, 0.99],
      g: [0.04, 0.28, 0.53, 0.77, 0.99],
      b: [0.05, 0.29, 0.55, 0.79, 1.0],
    },
    splitTone: {
      shadowRGB: [0.44, 0.35, 0.48],
      highlightRGB: [1.0, 0.92, 0.94],
      balance: 0.55,
      amount: 0.14,
    },
    base: {
      exposure: 0.1,
      contrast: -6,
      saturation: -6,
      temperature: 4,
      tint: 4,
      highlights: 6,
      shadows: 14,
      fade: 0.1,
      grain: 8,
      vignette: 8,
    },
    bloom: { amount: 0.45, threshold: 0.7 },
  },
  {
    id: 'cool',
    name: 'Cool',
    matrix3x3: [
      0.95, 0.0, 0.02,
      0.0, 1.0, 0.02,
      0.02, 0.03, 1.05,
    ],
    curves: {
      r: [0.0, 0.24, 0.49, 0.75, 0.99],
      g: [0.0, 0.25, 0.5, 0.76, 1.0],
      b: [0.02, 0.27, 0.53, 0.78, 1.0],
    },
    splitTone: {
      shadowRGB: [0.15, 0.27, 0.43], // #25456E
      highlightRGB: [0.94, 0.97, 1.0],
      balance: 0.5,
      amount: 0.15,
    },
    base: {
      exposure: 0,
      contrast: 4,
      saturation: -4,
      temperature: -22,
      tint: -4,
      highlights: 0,
      shadows: 0,
      fade: 0.02,
      grain: 10,
      vignette: 8,
    },
  },
  {
    id: 'golden',
    name: 'Golden',
    matrix3x3: [
      1.06, 0.03, -0.02,
      0.01, 1.01, -0.01,
      -0.03, 0.0, 0.9,
    ],
    curves: {
      r: [0.01, 0.27, 0.54, 0.79, 1.0],
      g: [0.0, 0.25, 0.51, 0.76, 0.99],
      b: [0.0, 0.22, 0.45, 0.7, 0.93],
    },
    splitTone: {
      shadowRGB: [0.35, 0.24, 0.16],
      highlightRGB: [1.0, 0.78, 0.48], // #FFC77A
      balance: 0.55,
      amount: 0.2,
    },
    base: {
      exposure: 0.1,
      contrast: 6,
      saturation: 6,
      temperature: 26,
      tint: 2,
      highlights: 4,
      shadows: 4,
      fade: 0.02,
      grain: 14,
      vignette: 10,
    },
  },
  {
    id: 'fade',
    name: 'Fade',
    matrix3x3: IDENTITY_MATRIX,
    curves: {
      r: [0.08, 0.29, 0.51, 0.74, 0.94],
      g: [0.08, 0.29, 0.51, 0.74, 0.94],
      b: [0.08, 0.29, 0.51, 0.74, 0.94],
    },
    splitTone: NO_SPLIT,
    base: {
      exposure: 0.05,
      contrast: -16,
      saturation: -8,
      temperature: 2,
      tint: 0,
      highlights: -8,
      shadows: 16,
      fade: 0.08,
      grain: 16,
      vignette: 6,
    },
  },
];

export const FILTER_MAP = new Map<FilterId, FilterDefinition>(
  FILTERS.map((f) => [f.id, f]),
);

export function getFilterById(id: FilterId | string | undefined): FilterDefinition {
  return FILTER_MAP.get(id as FilterId) ?? FILTERS[0]!;
}

export function createDefaultAdjust(filterId: FilterId = 'original'): PhotoAdjust {
  return {
    crop: { x: 0, y: 0, w: 1, h: 1 },
    rotate: 0,
    flipH: false,
    flipV: false,
    exposure: 0,
    brightness: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    saturation: 0,
    temperature: 0,
    tint: 0,
    grain: 0,
    vignette: 0,
    blur: 0,
    sharpen: 0,
    filterId,
    filterIntensity: 100,
  };
}
