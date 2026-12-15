import type { DateFormat, FontChoice, Layer, TemplateDecor, TextStyle } from '../types';
import { resolveDecorText } from '../templates/layout';

export interface StickerDef {
  id: string;
  label: string;
}

export const STICKER_CATALOG: StickerDef[] = [
  { id: 'tape', label: 'Washi Tape' },
  { id: 'heart', label: 'Blush Heart' },
  { id: 'star', label: 'Sparkle' },
  { id: 'stamp', label: 'Booth Stamp' },
  { id: 'barcode', label: 'Film 400TX' },
  { id: 'bow', label: 'Ribbon Bow' },
  { id: 'smile', label: 'Smiley' },
  { id: 'lens', label: 'Lens Mark' },
];

export function resolveFontFamily(font: FontChoice): string {
  switch (font) {
    case 'instrument-serif':
      return "'Instrument Serif', Georgia, serif";
    case 'geist-mono':
      return "'Geist Mono Variable', 'Geist Mono', ui-monospace, monospace";
    case 'script':
      return "'Snell Roundhand', 'Brush Script MT', cursive";
    case 'condensed':
      return "'Geist Variable', 'Geist', 'Arial Narrow', sans-serif";
    case 'handwritten':
      return "'Bradley Hand', 'Segoe Print', cursive";
    case 'geist':
    default:
      return "'Geist Variable', 'Geist', ui-sans-serif, system-ui, sans-serif";
  }
}

export function formatDateStamp(date: Date, format: DateFormat): string {
  if (format === 'DD.MM.YY') {
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = String(date.getFullYear()).slice(-2);
    return `${d}.${m}.${y}`;
  }
  if (format === 'film-orange') {
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = String(date.getFullYear()).slice(-2);
    return `'${y} ${m} ${d}`;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function drawTemplateDecor(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  decor: TemplateDecor[],
  scaleX: number,
  scaleY: number,
  overrides: Record<string, unknown>,
  now: Date,
  name?: string,
): void {
  const minScale = Math.min(scaleX, scaleY);
  for (const item of decor) {
    ctx.save();
    if (item.type === 'shape') {
      ctx.globalAlpha = item.opacity ?? 1;
      ctx.fillStyle = item.color;
      ctx.strokeStyle = item.color;
      const x = item.x * scaleX;
      const y = item.y * scaleY;
      const w = item.w * scaleX;
      const h = item.h * scaleY;
      if (item.rotation) {
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate((item.rotation * Math.PI) / 180);
        ctx.translate(-(x + w / 2), -(y + h / 2));
      }
      if (item.shape === 'perforation') {
        const holeH = 18 * minScale;
        const step = 38 * minScale;
        for (let py = y; py < y + h - holeH; py += step) {
          ctx.beginPath();
          ctx.roundRect(x, py, w, holeH, 4 * minScale);
          ctx.fill();
        }
      } else if (item.shape === 'line') {
        ctx.fillRect(x, y, w, Math.max(1, h));
      } else {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 3 * minScale);
        ctx.fill();
      }
    } else if (item.type === 'text') {
      const overrideKey = `decor.${item.id}.text`;
      const rawText =
        typeof overrides[overrideKey] === 'string'
          ? (overrides[overrideKey] as string)
          : item.text;
      const text = resolveDecorText(rawText, { date: now, ...(name ? { name } : {}) });
      const fontSize = Math.round(item.size * minScale);
      ctx.font = `500 ${fontSize}px ${resolveFontFamily(item.font)}`;
      ctx.fillStyle = item.color;
      ctx.textAlign = item.align;
      ctx.textBaseline = 'middle';
      ctx.fillText(text, item.x * scaleX, item.y * scaleY);
    }
    ctx.restore();
  }
}

function drawTextStyle(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  style: TextStyle,
  text: string,
  x: number,
  y: number,
  scale: number,
): void {
  ctx.globalAlpha = style.opacity;
  const fontSize = Math.max(10, Math.round(style.size * scale));
  ctx.font = `${style.weight} ${fontSize}px ${resolveFontFamily(style.font)}`;
  if ('letterSpacing' in ctx && style.letterSpacing) {
    (ctx as CanvasRenderingContext2D).letterSpacing = `${style.letterSpacing * scale}px`;
  }
  ctx.textAlign = style.align;
  ctx.textBaseline = 'middle';

  const lines = text.split('\n');
  const lineH = fontSize * style.lineHeight;
  const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width), fontSize);
  const totalH = lines.length * lineH;

  if (style.badge && style.badge !== 'none') {
    const padX = fontSize * 0.65;
    const padY = fontSize * 0.32;
    const boxW = maxW + padX * 2;
    const boxH = totalH + padY * 2;
    const boxX =
      style.align === 'left' ? x - padX : style.align === 'right' ? x - maxW - padX : x - boxW / 2;
    const boxY = y - boxH / 2;

    ctx.save();
    if (style.badge === 'pill') {
      ctx.fillStyle = 'rgba(251, 248, 245, 0.92)';
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, boxH / 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 143, 152, 0.5)';
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      ctx.stroke();
    } else if (style.badge === 'tape') {
      ctx.fillStyle = 'rgba(232, 201, 203, 0.85)';
      ctx.fillRect(boxX, boxY, boxW, boxH);
    } else if (style.badge === 'night') {
      ctx.fillStyle = 'rgba(30, 24, 27, 0.88)';
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 10 * scale);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.fillStyle = style.badge === 'night' ? '#FBF8F5' : style.color;
  if (style.shadow) {
    ctx.shadowColor = 'rgba(30,24,27,0.28)';
    ctx.shadowBlur = 8 * scale;
    ctx.shadowOffsetY = 2 * scale;
  }

  const startY = y - ((lines.length - 1) * lineH) / 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, x, startY + i * lineH);
  });
}

export function drawStickerVector(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  assetId: string,
  size: number,
  tint?: string,
): void {
  const half = size / 2;
  const color = tint ?? '#C88F98';
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, size * 0.035);

  if (assetId === 'heart') {
    ctx.beginPath();
    ctx.moveTo(0, half * 0.62);
    ctx.bezierCurveTo(-half * 0.92, -half * 0.12, -half * 0.52, -half * 0.86, 0, -half * 0.34);
    ctx.bezierCurveTo(half * 0.52, -half * 0.86, half * 0.92, -half * 0.12, 0, half * 0.62);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = Math.max(1, size * 0.025);
    ctx.beginPath();
    ctx.arc(-half * 0.25, -half * 0.28, half * 0.12, Math.PI, Math.PI * 1.6);
    ctx.stroke();
  } else if (assetId === 'star') {
    // 4-point editorial sparkle
    ctx.beginPath();
    ctx.moveTo(0, -half * 0.9);
    ctx.quadraticCurveTo(0, 0, half * 0.9, 0);
    ctx.quadraticCurveTo(0, 0, 0, half * 0.9);
    ctx.quadraticCurveTo(0, 0, -half * 0.9, 0);
    ctx.quadraticCurveTo(0, 0, 0, -half * 0.9);
    ctx.closePath();
    ctx.fill();
  } else if (assetId === 'tape') {
    // Washi tape with serrated edges
    ctx.save();
    ctx.globalAlpha *= 0.82;
    const w = size * 1.15;
    const h = size * 0.34;
    const x0 = -w / 2;
    const y0 = -h / 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + w, y0);
    for (let i = 0; i <= 4; i++) {
      ctx.lineTo(x0 + w - (i % 2 === 0 ? 4 : 0), y0 + (i * h) / 4);
    }
    ctx.lineTo(x0, y0 + h);
    for (let i = 4; i >= 0; i--) {
      ctx.lineTo(x0 + (i % 2 === 0 ? 4 : 0), y0 + (i * h) / 4);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (assetId === 'stamp') {
    // Circular postmark stamp
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.62, 0, Math.PI * 2);
    ctx.setLineDash([size * 0.04, size * 0.04]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `600 ${Math.round(size * 0.14)}px 'Geist Mono Variable', monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SNAPIN', 0, -size * 0.08);
    ctx.fillText('BOOTH', 0, size * 0.09);
  } else if (assetId === 'barcode') {
    const w = size * 1.05;
    const h = size * 0.42;
    const bars = [2, 1, 3, 1, 2, 2, 1, 3, 1, 2, 1, 2];
    let bx = -w / 2;
    bars.forEach((bw, idx) => {
      const px = (bw / 21) * w;
      if (idx % 2 === 0) {
        ctx.fillRect(bx, -h / 2, px, h * 0.72);
      }
      bx += px;
    });
    ctx.font = `500 ${Math.round(size * 0.13)}px 'Geist Mono Variable', monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('400TX · SNAPIN', 0, h * 0.28);
  } else if (assetId === 'bow') {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-half * 0.85, -half * 0.65, -half * 0.85, half * 0.45, 0, 0);
    ctx.bezierCurveTo(half * 0.85, -half * 0.65, half * 0.85, half * 0.45, 0, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-half * 0.38, half * 0.65);
    ctx.moveTo(0, 0);
    ctx.lineTo(half * 0.38, half * 0.65);
    ctx.stroke();
  } else if (assetId === 'smile') {
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-half * 0.24, -half * 0.16, half * 0.07, 0, Math.PI * 2);
    ctx.arc(half * 0.24, -half * 0.16, half * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, half * 0.04, half * 0.34, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawLayers(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  layers: Layer[],
  canvasW: number,
  canvasH: number,
  baseW: number,
  now: Date,
): void {
  const scale = canvasW / baseW;
  for (const layer of layers) {
    if (layer.hidden) continue;
    ctx.save();
    const px = layer.transform.x * canvasW;
    const py = layer.transform.y * canvasH;
    ctx.translate(px, py);
    ctx.rotate((layer.transform.rotation * Math.PI) / 180);
    ctx.scale(layer.transform.scale, layer.transform.scale);

    if (layer.type === 'text') {
      drawTextStyle(ctx, layer.style, layer.text, 0, 0, scale);
    } else if (layer.type === 'date') {
      const txt = formatDateStamp(now, layer.format);
      drawTextStyle(ctx, layer.style, txt, 0, 0, scale);
    } else if (layer.type === 'sticker') {
      drawStickerVector(ctx, layer.assetId, 96 * scale, layer.tint);
    }
    ctx.restore();
  }
}
