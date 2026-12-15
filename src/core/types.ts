export type PhotoId = string;
export type LayerId = string;
export type TemplateId = string;
export type CompositionId = string;

export type ModeId =
  | 'strip-classic'
  | 'strip-mini'
  | 'duo'
  | 'portrait'
  | 'grid-4'
  | 'grid-6'
  | 'polaroid'
  | 'collage'
  | 'contact'
  | 'burst-pick';

export type FilterId =
  | 'original'
  | 'rose'
  | 'porcelain'
  | 'film'
  | 'vintage'
  | 'mono'
  | 'noir'
  | 'flash'
  | 'dream'
  | 'cool'
  | 'golden'
  | 'fade';

export type ExportPresetId =
  | 'stories'
  | 'feed-portrait'
  | 'square'
  | 'strip'
  | 'original';

export type ExportFormat = 'image/png' | 'image/jpeg';

export type DateFormat = 'DD.MM.YY' | 'MMM DD, YYYY' | 'film-orange';

export type FontChoice =
  | 'instrument-serif'
  | 'geist'
  | 'geist-mono'
  | 'script'
  | 'condensed'
  | 'handwritten';

export interface OriginalPhoto {
  id: PhotoId;
  blobKey: string;
  width: number;
  height: number;
  mirroredAtCapture: boolean;
  capturedAt: number;
  source: 'camera' | 'upload';
}

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PhotoAdjust {
  crop: CropRect;
  rotate: number;
  flipH: boolean;
  flipV: boolean;
  exposure: number;
  brightness: number;
  contrast: number;
  highlights: number;
  shadows: number;
  saturation: number;
  temperature: number;
  tint: number;
  grain: number;
  vignette: number;
  blur: number;
  sharpen: number;
  filterId: FilterId;
  filterIntensity: number;
}

export interface Transform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface TextStyle {
  font: FontChoice;
  size: number;
  weight: 400 | 500 | 600 | 700;
  color: string;
  align: 'left' | 'center' | 'right';
  letterSpacing: number;
  lineHeight: number;
  opacity: number;
  shadow: boolean;
  badge?: 'none' | 'pill' | 'tape' | 'night';
}

export type Layer =
  | {
      id: LayerId;
      type: 'text';
      text: string;
      style: TextStyle;
      transform: Transform;
      locked: boolean;
      hidden: boolean;
    }
  | {
      id: LayerId;
      type: 'sticker';
      assetId: string;
      transform: Transform;
      tint?: string;
      locked: boolean;
      hidden: boolean;
    }
  | {
      id: LayerId;
      type: 'date';
      format: DateFormat;
      style: TextStyle;
      transform: Transform;
      locked: boolean;
      hidden: boolean;
    };

export type Background =
  | { type: 'solid'; color: string }
  | { type: 'gradient'; from: string; to: string; angle: number };

export interface SlotAssignment {
  slotId: string;
  photoId: PhotoId | null;
  adjust: PhotoAdjust;
}

export interface BrandingConfig {
  style: 'corner' | 'footer' | 'off';
  size: 's' | 'm' | 'l';
  position?: 'tl' | 'tr' | 'bl' | 'br';
}

export interface Composition {
  schema: 1;
  id: CompositionId;
  templateId: TemplateId;
  templateOverrides: Record<string, unknown>;
  slots: SlotAssignment[];
  trayPhotoIds: PhotoId[];
  canvas: {
    background: Background;
    border: number;
    gap: number;
    radius: number;
    texture: 'none' | 'grain' | 'linen';
    shadow: boolean;
  };
  layers: Layer[];
  branding: BrandingConfig;
  createdAt: number;
  updatedAt: number;
  name?: string;
}

export type TemplateCategory =
  | 'strip-vertical'
  | 'strip-horizontal'
  | 'duo'
  | 'trio'
  | 'grid-4'
  | 'grid-6'
  | 'polaroid'
  | 'editorial'
  | 'scrapbook'
  | 'minimal'
  | 'occasion';

export interface TemplateSlot {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  radius?: number;
  aspect?: string;
  rotation?: number;
}

export type TemplateDecor =
  | {
      type: 'text';
      id: string;
      text: string;
      x: number;
      y: number;
      font: FontChoice;
      size: number;
      color: string;
      align: 'left' | 'center' | 'right';
      editable?: boolean;
      letterSpacing?: number;
    }
  | {
      type: 'shape';
      id: string;
      shape: 'rect' | 'line' | 'perforation' | 'tape' | 'barcode';
      x: number;
      y: number;
      w: number;
      h: number;
      color: string;
      opacity?: number;
      rotation?: number;
    };

export interface TemplateControl {
  key: string;
  type: 'color' | 'range' | 'text';
  label?: string;
  palette?: string[];
  min?: number;
  max?: number;
  step?: number;
  default?: number;
  maxLength?: number;
}

export interface TemplateV1 {
  $schema?: string;
  schema: 1;
  id: TemplateId;
  name: string;
  category: TemplateCategory;
  tags: string[];
  canvas: {
    w: number;
    h: number;
    unit: 'px';
    safeMargin: number;
  };
  slots: TemplateSlot[];
  background: Background;
  decor: TemplateDecor[];
  controls: TemplateControl[];
  constraints: {
    minShots: number;
    maxShots: number;
  };
  export: {
    presets: ExportPresetId[];
  };
  meta: {
    version: number;
    author: string;
    license: string;
  };
}
