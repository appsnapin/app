import type { Composition, PhotoAdjust, PhotoId, TemplateV1 } from '../types';
import { scaleSlot } from '../templates/layout';
import { applyFilterCpu } from './filters/cpu';
import { WebGLFilterPipeline } from './filters/gl/pipeline';
import { drawLayers, drawTemplateDecor } from './overlays';

let sharedGlPipeline: WebGLFilterPipeline | null = null;
let sharedGlCanvas: OffscreenCanvas | HTMLCanvasElement | null = null;

function createOffscreenOrDomCanvas(w: number, h: number): OffscreenCanvas | HTMLCanvasElement {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h);
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function getGlPipeline(): WebGLFilterPipeline | null {
  try {
    if (!sharedGlCanvas) {
      sharedGlCanvas = createOffscreenOrDomCanvas(64, 64);
    }
    if (!sharedGlPipeline || sharedGlPipeline.isLost()) {
      sharedGlPipeline = new WebGLFilterPipeline(sharedGlCanvas);
    }
    return sharedGlPipeline;
  } catch {
    return null;
  }
}

function renderFilteredSlotBitmap(
  source: ImageBitmap,
  targetW: number,
  targetH: number,
  adjust: PhotoAdjust,
): OffscreenCanvas | HTMLCanvasElement {
  const outCanvas = createOffscreenOrDomCanvas(targetW, targetH);
  const outCtx = outCanvas.getContext('2d', { colorSpace: 'srgb' }) as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!outCtx) return outCanvas;

  // Draw cropped + rotated/flipped source into outCanvas first
  outCtx.save();
  outCtx.translate(targetW / 2, targetH / 2);
  if (adjust.rotate !== 0) {
    outCtx.rotate((adjust.rotate * Math.PI) / 180);
  }
  outCtx.scale(adjust.flipH ? -1 : 1, adjust.flipV ? -1 : 1);

  const sx = adjust.crop.x * source.width;
  const sy = adjust.crop.y * source.height;
  const sw = Math.max(1, adjust.crop.w * source.width);
  const sh = Math.max(1, adjust.crop.h * source.height);

  // Cover-fit inside targetW x targetH
  const srcRatio = sw / sh;
  const dstRatio = targetW / targetH;
  let drawW = targetW;
  let drawH = targetH;
  if (srcRatio > dstRatio) {
    drawW = targetH * srcRatio;
  } else {
    drawH = targetW / srcRatio;
  }
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(source, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
  outCtx.restore();

  // Apply GPU filter pipeline (or CPU fallback)
  const gl = getGlPipeline();
  if (gl && sharedGlCanvas) {
    try {
      const maxTex = gl.getMaxTextureSize();
      if (targetW <= maxTex && targetH <= maxTex) {
        gl.render(outCanvas as TexImageSource, targetW, targetH, adjust);
        outCtx.clearRect(0, 0, targetW, targetH);
        outCtx.drawImage(sharedGlCanvas as CanvasImageSource, 0, 0);
        return outCanvas;
      }
    } catch {
      // Fall through to CPU path
    }
  }

  const imgData = outCtx.getImageData(0, 0, targetW, targetH);
  const filtered = applyFilterCpu(imgData.data, targetW, targetH, adjust);
  imgData.data.set(filtered);
  outCtx.putImageData(imgData, 0, 0);
  return outCanvas;
}

export interface RenderOptions {
  targetWidth: number;
  targetHeight: number;
  now?: Date;
}

export function renderCompositionToCanvas(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  composition: Composition,
  template: TemplateV1,
  photos: Map<PhotoId, ImageBitmap>,
  opts: RenderOptions,
): void {
  const { targetWidth, targetHeight } = opts;
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d', { colorSpace: 'srgb' }) as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!ctx) return;

  const scaleX = targetWidth / template.canvas.w;
  const scaleY = targetHeight / template.canvas.h;

  // 1. Background
  ctx.save();
  const bg = composition.canvas.background;
  if (bg.type === 'solid') {
    ctx.fillStyle = bg.color;
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  } else {
    const rad = (bg.angle * Math.PI) / 180;
    const cx = targetWidth / 2;
    const cy = targetHeight / 2;
    const len = Math.hypot(targetWidth, targetHeight) / 2;
    const grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * len,
      cy - Math.sin(rad) * len,
      cx + Math.cos(rad) * len,
      cy + Math.sin(rad) * len,
    );
    grad.addColorStop(0, bg.from);
    grad.addColorStop(1, bg.to);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }
  if (composition.canvas.texture === 'grain') {
    const step = Math.max(4, Math.round(5 * Math.min(scaleX, scaleY)));
    const dot = Math.max(1.5, Math.round(2 * Math.min(scaleX, scaleY)));
    ctx.fillStyle = 'rgba(52, 44, 48, 0.08)';
    for (let y = 0; y < targetHeight; y += step) {
      for (let x = ((y / step) % 2 === 0 ? 0 : Math.floor(step / 2)); x < targetWidth; x += step) {
        ctx.fillRect(x, y, dot, dot);
      }
    }
  } else if (composition.canvas.texture === 'linen') {
    const step = Math.max(6, Math.round(8 * Math.min(scaleX, scaleY)));
    ctx.strokeStyle = 'rgba(52, 44, 48, 0.085)';
    ctx.lineWidth = Math.max(1, Math.min(scaleX, scaleY));
    for (let y = 0; y < targetHeight; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(targetWidth, y);
      ctx.stroke();
    }
    for (let x = 0; x < targetWidth; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, targetHeight);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 2. Slots
  for (const tplSlot of template.slots) {
    const slotState = composition.slots.find((s) => s.slotId === tplSlot.id);
    const scaled = scaleSlot(tplSlot, scaleX, scaleY, composition.canvas.radius);
    const rx = Math.round(scaled.x);
    const ry = Math.round(scaled.y);
    const rw = Math.max(1, Math.round(scaled.w));
    const rh = Math.max(1, Math.round(scaled.h));

    ctx.save();
    if (scaled.rotation !== 0) {
      ctx.translate(rx + rw / 2, ry + rh / 2);
      ctx.rotate((scaled.rotation * Math.PI) / 180);
      ctx.translate(-(rx + rw / 2), -(ry + rh / 2));
    }

    if (composition.canvas.shadow) {
      ctx.shadowColor = 'rgba(52, 44, 48, 0.14)';
      ctx.shadowBlur = 12 * Math.min(scaleX, scaleY);
      ctx.shadowOffsetY = 4 * Math.min(scaleX, scaleY);
    }

    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, scaled.radius);
    ctx.fillStyle = '#E8C9CB';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.clip();

    const photo = slotState?.photoId ? photos.get(slotState.photoId) : undefined;
    if (photo && slotState) {
      const slotCanvas = renderFilteredSlotBitmap(photo, rw, rh, slotState.adjust);
      ctx.drawImage(slotCanvas as CanvasImageSource, rx, ry, rw, rh);
    } else {
      // Empty slot placeholder
      ctx.fillStyle = '#F2DEDF';
      ctx.fillRect(rx, ry, rw, rh);
    }

    // Subtle 1px hairline
    ctx.strokeStyle = 'rgba(0,0,0,0.06)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // 3. Template decor
  const now = opts.now ?? new Date(composition.createdAt);
  drawTemplateDecor(
    ctx,
    template.decor,
    scaleX,
    scaleY,
    composition.templateOverrides,
    now,
    composition.name,
  );

  // 4. User overlay layers
  drawLayers(ctx, composition.layers, targetWidth, targetHeight, template.canvas.w, now);
}
