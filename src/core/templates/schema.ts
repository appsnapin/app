import { z } from 'zod';

const FontChoiceSchema = z.enum([
  'instrument-serif',
  'geist',
  'geist-mono',
  'script',
  'condensed',
  'handwritten',
]);

const BackgroundSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('solid'),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  }),
  z.object({
    type: z.literal('gradient'),
    from: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    to: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    angle: z.number().min(0).max(360),
  }),
]);

const SlotSchema = z.object({
  id: z.string().min(1),
  x: z.number().min(0),
  y: z.number().min(0),
  w: z.number().positive(),
  h: z.number().positive(),
  radius: z.number().min(0).optional(),
  aspect: z.string().optional(),
  rotation: z.number().min(-45).max(45).optional(),
});

const DecorSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('text'),
    id: z.string().min(1),
    text: z.string().max(120),
    x: z.number(),
    y: z.number(),
    font: FontChoiceSchema,
    size: z.number().positive(),
    color: z.string(),
    align: z.enum(['left', 'center', 'right']),
    editable: z.boolean().optional(),
    letterSpacing: z.number().optional(),
  }),
  z.object({
    type: z.literal('shape'),
    id: z.string().min(1),
    shape: z.enum(['rect', 'line', 'perforation', 'tape', 'barcode']),
    x: z.number(),
    y: z.number(),
    w: z.number().min(0),
    h: z.number().min(0),
    color: z.string(),
    opacity: z.number().min(0).max(1).optional(),
    rotation: z.number().optional(),
  }),
]);

const ControlSchema = z.object({
  key: z.string().min(1),
  type: z.enum(['color', 'range', 'text']),
  label: z.string().optional(),
  palette: z.array(z.string()).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
  default: z.number().optional(),
  maxLength: z.number().int().positive().optional(),
});

export const TemplateV1Schema = z.object({
  $schema: z.string().optional(),
  schema: z.literal(1),
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(64),
  category: z.enum([
    'strip-vertical',
    'strip-horizontal',
    'duo',
    'trio',
    'grid-4',
    'grid-6',
    'polaroid',
    'editorial',
    'scrapbook',
    'minimal',
    'occasion',
  ]),
  tags: z.array(z.string()).min(1),
  canvas: z.object({
    w: z.number().int().positive(),
    h: z.number().int().positive(),
    unit: z.literal('px'),
    safeMargin: z.number().min(0),
  }),
  slots: z.array(SlotSchema).min(1).max(12),
  background: BackgroundSchema,
  decor: z.array(DecorSchema),
  controls: z.array(ControlSchema),
  constraints: z.object({
    minShots: z.number().int().min(1),
    maxShots: z.number().int().max(12),
  }),
  export: z.object({
    presets: z.array(z.enum(['stories', 'feed-portrait', 'square', 'strip', 'original'])).min(1),
  }),
  meta: z.object({
    version: z.number().int().min(1),
    author: z.string().min(1),
    license: z.string().min(1),
  }),
});

export type ValidatedTemplateV1 = z.infer<typeof TemplateV1Schema>;
