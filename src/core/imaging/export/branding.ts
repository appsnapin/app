import type { BrandingConfig } from '../../types';

export function drawBrandingMark(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  branding: BrandingConfig,
  safeBottomY?: number,
): void {
  if (branding.style === 'off') return;

  const shortSide = Math.min(width, height);
  const sizeScale = branding.size === 's' ? 0.8 : branding.size === 'l' ? 1.25 : 1;
  const markH = Math.max(18, Math.round(shortSide * 0.04 * sizeScale));
  const inset = Math.round(shortSide * 0.025);

  ctx.save();
  if (branding.style === 'footer') {
    const y = safeBottomY ?? height - inset - markH * 0.5;
    ctx.font = `500 ${Math.round(markH * 0.65)}px 'Geist Mono', ui-monospace, monospace`;
    ctx.fillStyle = 'rgba(92, 79, 85, 0.72)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('snapin-web-teal.vercel.app', width / 2, y);
    ctx.restore();
    return;
  }

  // Corner mark: lens-dot + wordmark
  const pos = branding.position ?? 'br';
  const fontSize = Math.round(markH * 0.85);
  ctx.font = `italic 400 ${fontSize}px 'Instrument Serif', Georgia, serif`;
  const text = 'snapin';
  const textW = ctx.measureText(text).width;
  const dotR = Math.max(3, Math.round(fontSize * 0.16));
  const chipW = textW + dotR * 3 + 20;
  const chipH = markH + 10;

  let x = width - inset - chipW;
  let y = (safeBottomY ?? height - inset) - chipH;
  if (pos === 'tl') {
    x = inset;
    y = inset;
  } else if (pos === 'tr') {
    x = width - inset - chipW;
    y = inset;
  } else if (pos === 'bl') {
    x = inset;
    y = (safeBottomY ?? height - inset) - chipH;
  }

  ctx.fillStyle = 'rgba(242, 222, 223, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, chipW, chipH, chipH / 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(90, 47, 56, 0.88)';
  ctx.beginPath();
  ctx.arc(x + 10 + dotR, y + chipH / 2, dotR, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 10 + dotR * 2.8, y + chipH / 2 + 1);
  ctx.restore();
}
