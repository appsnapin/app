import type { TemplateSlot, TemplateV1 } from '../types';

export interface ScaledSlot {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
  rotation: number;
}

export function scaleSlot(
  slot: TemplateSlot,
  scaleX: number,
  scaleY: number,
  defaultRadius: number,
): ScaledSlot {
  return {
    id: slot.id,
    x: slot.x * scaleX,
    y: slot.y * scaleY,
    w: slot.w * scaleX,
    h: slot.h * scaleY,
    radius: (slot.radius ?? defaultRadius) * Math.min(scaleX, scaleY),
    rotation: slot.rotation ?? 0,
  };
}

export function getSlotAspect(slot: TemplateSlot): number {
  return slot.w / slot.h;
}

export function resolveDecorText(
  raw: string,
  ctx: { date: Date; name?: string },
): string {
  const dateStr = new Intl.DateTimeFormat(undefined, {
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).format(ctx.date);
  const timeStr = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(ctx.date);

  return raw
    .replaceAll('{{date}}', dateStr)
    .replaceAll('{{time}}', timeStr)
    .replaceAll('{{name}}', ctx.name ?? '');
}

export function getTemplateAspect(template: TemplateV1): number {
  return template.canvas.w / template.canvas.h;
}
