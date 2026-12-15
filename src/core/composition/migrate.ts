import type { Composition } from '../types';

export function migrateComposition(raw: unknown): Composition {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid composition object');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schema !== 1) {
    throw new Error(`Unsupported composition schema: ${String(obj.schema)}`);
  }
  const comp = obj as unknown as Composition;
  if (!Array.isArray(comp.trayPhotoIds)) {
    comp.trayPhotoIds = [];
  }
  if (!comp.branding) {
    comp.branding = { style: 'corner', size: 'm', position: 'br' };
  }
  return comp;
}
