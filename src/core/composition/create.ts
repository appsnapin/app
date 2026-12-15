import { createId } from '../ids';
import { createDefaultAdjust } from '../imaging/filters/definitions';
import type { Composition, FilterId, PhotoId, TemplateV1 } from '../types';

export function createComposition(
  template: TemplateV1,
  photoIds: PhotoId[],
  opts?: {
    filterId?: FilterId;
    name?: string;
  },
): Composition {
  const now = Date.now();
  const filterId = opts?.filterId ?? 'original';

  const slots = template.slots.map((slot, i) => ({
    slotId: slot.id,
    photoId: photoIds[i] ?? null,
    adjust: createDefaultAdjust(filterId),
  }));

  const trayPhotoIds = photoIds.slice(template.slots.length);

  return {
    schema: 1,
    id: createId('comp'),
    templateId: template.id,
    templateOverrides: {},
    slots,
    trayPhotoIds,
    canvas: {
      background: structuredClone(template.background),
      border: template.canvas.safeMargin,
      gap: 16,
      radius: template.slots[0]?.radius ?? 8,
      texture: 'none',
      shadow: false,
    },
    layers: [],
    branding: {
      style: 'corner',
      size: 'm',
      position: 'br',
    },
    createdAt: now,
    updatedAt: now,
    ...(opts?.name ? { name: opts.name } : {}),
  };
}

export function applyTemplateToComposition(
  comp: Composition,
  nextTemplate: TemplateV1,
): Composition {
  const allPhotos: PhotoId[] = [
    ...comp.slots.map((s) => s.photoId).filter((id): id is PhotoId => id !== null),
    ...comp.trayPhotoIds,
  ];

  const nextSlots = nextTemplate.slots.map((tplSlot, idx) => {
    const prevSlot = comp.slots[idx];
    return {
      slotId: tplSlot.id,
      photoId: allPhotos[idx] ?? null,
      adjust: prevSlot ? structuredClone(prevSlot.adjust) : createDefaultAdjust('original'),
    };
  });

  const nextTray = allPhotos.slice(nextTemplate.slots.length);

  return {
    ...comp,
    templateId: nextTemplate.id,
    templateOverrides: {},
    slots: nextSlots,
    trayPhotoIds: nextTray,
    canvas: {
      ...comp.canvas,
      background: structuredClone(nextTemplate.background),
      border: nextTemplate.canvas.safeMargin,
      radius: nextTemplate.slots[0]?.radius ?? comp.canvas.radius,
    },
    updatedAt: Date.now(),
  };
}
