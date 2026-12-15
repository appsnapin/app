import type { Composition, ExportFormat, ExportPresetId, PhotoId, TemplateV1 } from '../../types';
import { renderCompositionToCanvas } from '../compositor';
import { drawBrandingMark } from './branding';
import { getExportPreset } from './presets';

export async function encodeCanvasToBlob(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  format: ExportFormat,
  quality: number,
): Promise<Blob> {
  if ('convertToBlob' in canvas) {
    return canvas.convertToBlob({ type: format, quality });
  }
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode canvas'));
      },
      format,
      quality,
    );
  });
}

export interface ExportResult {
  blob: Blob;
  width: number;
  height: number;
}

export async function exportCompositionToBlob(
  composition: Composition,
  template: TemplateV1,
  photos: Map<PhotoId, ImageBitmap>,
  opts: {
    preset: ExportPresetId;
    format: ExportFormat;
    quality: number;
    hires: boolean;
    scaleOverride?: number;
  },
): Promise<ExportResult> {
  const presetSpec = getExportPreset(opts.preset);
  const baseTarget = presetSpec.getTargetSize(template, opts.hires);
  const scaleFactor = opts.scaleOverride ?? 1;
  const targetW = Math.max(1, Math.round(baseTarget.w * scaleFactor));
  const targetH = Math.max(1, Math.round(baseTarget.h * scaleFactor));

  const outCanvas =
    typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(targetW, targetH)
      : Object.assign(document.createElement('canvas'), { width: targetW, height: targetH });

  const outCtx = outCanvas.getContext('2d', { colorSpace: 'srgb' }) as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!outCtx) throw new Error('2D context unavailable');

  // Fill background for letterboxed presets (stories, feed-portrait, square)
  const bg = composition.canvas.background;
  if (bg.type === 'solid') {
    outCtx.fillStyle = bg.color;
    outCtx.fillRect(0, 0, targetW, targetH);
  } else {
    const grad = outCtx.createLinearGradient(0, 0, targetW, targetH);
    grad.addColorStop(0, bg.from);
    grad.addColorStop(1, bg.to);
    outCtx.fillStyle = grad;
    outCtx.fillRect(0, 0, targetW, targetH);
  }

  if (opts.preset === 'strip' || opts.preset === 'original') {
    renderCompositionToCanvas(outCanvas, composition, template, photos, {
      targetWidth: targetW,
      targetHeight: targetH,
    });
    if (opts.preset !== 'original') {
      drawBrandingMark(outCtx, targetW, targetH, composition.branding);
    }
  } else {
    // Fit composition inside safe area
    const topSafe = (presetSpec.storiesSafeTop ?? presetSpec.marginPx) * scaleFactor;
    const bottomSafe = (presetSpec.storiesSafeBottom ?? presetSpec.marginPx) * scaleFactor;
    const sideMargin = presetSpec.marginPx * scaleFactor;
    const availW = Math.max(1, targetW - sideMargin * 2);
    const availH = Math.max(1, targetH - topSafe - bottomSafe);

    const tplAspect = template.canvas.w / template.canvas.h;
    let drawW = availW;
    let drawH = availW / tplAspect;
    if (drawH > availH) {
      drawH = availH;
      drawW = availH * tplAspect;
    }
    drawW = Math.max(1, Math.round(drawW));
    drawH = Math.max(1, Math.round(drawH));

    const compCanvas =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(drawW, drawH)
        : Object.assign(document.createElement('canvas'), { width: drawW, height: drawH });

    renderCompositionToCanvas(compCanvas, composition, template, photos, {
      targetWidth: drawW,
      targetHeight: drawH,
    });

    const dx = Math.round((targetW - drawW) / 2);
    const dy = Math.round(topSafe + (availH - drawH) / 2);
    outCtx.save();
    outCtx.shadowColor = 'rgba(90, 47, 56, 0.22)';
    outCtx.shadowBlur = 32 * scaleFactor;
    outCtx.shadowOffsetY = 12 * scaleFactor;
    outCtx.drawImage(compCanvas as CanvasImageSource, dx, dy, drawW, drawH);
    outCtx.restore();

    const safeBottomY = opts.preset === 'stories' ? targetH - bottomSafe + 36 * scaleFactor : undefined;
    drawBrandingMark(outCtx, targetW, targetH, composition.branding, safeBottomY);
  }

  const blob = await encodeCanvasToBlob(outCanvas, opts.format, opts.quality);
  return { blob, width: targetW, height: targetH };
}
