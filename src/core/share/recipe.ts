import { z } from 'zod';
import { clamp } from '../clamp';
import { FILTER_MAP } from '../imaging/filters/definitions';
import type { Composition, FilterId, TemplateId } from '../types';

const MAX_PAYLOAD_CHARS = 1800;
const MAX_DECODED_JSON_BYTES = 8192;
const MAX_DECOMPRESS_BYTES = 32768;

const RecipeSchema = z.object({
  v: z.literal(1),
  t: z.string().regex(/^[a-z0-9-]+$/).max(40),
  f: z.string().max(24),
  fi: z.number().min(0).max(100),
  bg: z
    .object({
      type: z.literal('solid'),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    })
    .optional(),
  b: z.number().min(0).max(48).optional(),
  r: z.number().min(0).max(48).optional(),
  adj: z
    .object({
      ex: z.number().min(-2).max(2).optional(),
      co: z.number().min(-100).max(100).optional(),
      sa: z.number().min(-100).max(100).optional(),
      te: z.number().min(-100).max(100).optional(),
      gr: z.number().min(0).max(100).optional(),
      vi: z.number().min(0).max(100).optional(),
    })
    .optional(),
  txt: z.array(z.string().max(40)).max(4).optional(),
});

export type RecipePayload = z.infer<typeof RecipeSchema>;

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]!);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function deflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream === 'undefined') {
    return bytes;
  }
  const cs = new CompressionStream('deflate-raw');
  const writer = cs.writable.getWriter();
  await writer.write(bytes as unknown as BufferSource);
  await writer.close();
  const buf = await new Response(cs.readable).arrayBuffer();
  return new Uint8Array(buf);
}

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    return bytes;
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  await writer.write(bytes as unknown as BufferSource);
  await writer.close();

  const reader = ds.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.length;
      if (total > MAX_DECOMPRESS_BYTES) {
        throw new Error('Recipe payload exceeds decompression limit');
      }
      chunks.push(value);
    }
  }
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

export async function encodeRecipe(
  comp: Composition,
  includeText = true,
): Promise<{ payload: string; simplified: boolean }> {
  const firstAdjust = comp.slots[0]?.adjust;
  const base: RecipePayload = {
    v: 1,
    t: comp.templateId,
    f: firstAdjust?.filterId ?? 'original',
    fi: Math.round(firstAdjust?.filterIntensity ?? 100),
    ...(comp.canvas.background.type === 'solid' ? { bg: comp.canvas.background } : {}),
    b: Math.round(comp.canvas.border),
    r: Math.round(comp.canvas.radius),
    ...(firstAdjust
      ? {
          adj: {
            ex: Number(firstAdjust.exposure.toFixed(2)),
            co: Math.round(firstAdjust.contrast),
            sa: Math.round(firstAdjust.saturation),
            te: Math.round(firstAdjust.temperature),
            gr: Math.round(firstAdjust.grain),
            vi: Math.round(firstAdjust.vignette),
          },
        }
      : {}),
    ...(includeText
      ? {
          txt: comp.layers
            .filter((l) => l.type === 'text')
            .slice(0, 4)
            .map((l) => (l.type === 'text' ? l.text.slice(0, 40) : '')),
        }
      : {}),
  };

  const encoder = new TextEncoder();
  let simplified = false;

  const tryEncode = async (obj: RecipePayload) => {
    const raw = encoder.encode(JSON.stringify(obj));
    const compressed = await deflateRaw(raw);
    return `1${toBase64Url(compressed)}`;
  };

  let payload = await tryEncode(base);
  if (payload.length > MAX_PAYLOAD_CHARS && base.txt) {
    simplified = true;
    delete base.txt;
    payload = await tryEncode(base);
  }
  if (payload.length > MAX_PAYLOAD_CHARS && base.adj) {
    simplified = true;
    delete base.adj;
    payload = await tryEncode(base);
  }
  if (payload.length > MAX_PAYLOAD_CHARS) {
    throw new Error('Recipe too large');
  }
  return { payload, simplified };
}

export async function decodeRecipe(
  payload: string,
  knownTemplateIds: Set<TemplateId>,
): Promise<RecipePayload> {
  if (!payload || payload.length > MAX_PAYLOAD_CHARS || !payload.startsWith('1')) {
    throw new Error('Invalid recipe link');
  }
  const compressed = fromBase64Url(payload.slice(1));
  const raw = await inflateRaw(compressed);
  if (raw.length > MAX_DECODED_JSON_BYTES) {
    throw new Error('Recipe JSON too large');
  }
  const text = new TextDecoder().decode(raw);
  const parsed = RecipeSchema.parse(JSON.parse(text));

  if (!knownTemplateIds.has(parsed.t)) {
    throw new Error('Unknown template in recipe');
  }
  const safeFilter: FilterId = FILTER_MAP.has(parsed.f as FilterId)
    ? (parsed.f as FilterId)
    : 'original';

  return {
    ...parsed,
    f: safeFilter,
    fi: clamp(parsed.fi, 0, 100),
    ...(parsed.txt
      ? {
          txt: parsed.txt.map((s) => s.replace(/[<>]/g, '').slice(0, 40)),
        }
      : {}),
  };
}
