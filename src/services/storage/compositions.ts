import type { Composition } from '@/core/types';
import { migrateComposition } from '@/core/composition/migrate';
import { getDb, type CompositionRecord, type PhotoRecord } from './db';
import { detachCompositionFromPhotos } from './photos';

export async function saveCompositionWithPhotos(
  composition: Composition,
  status: 'draft' | 'saved',
  photos: PhotoRecord[],
  thumbBlob?: Blob,
): Promise<void> {
  const db = await getDb();
  const stores: Array<'compositions' | 'photos' | 'thumbs'> = ['compositions', 'photos'];
  if (thumbBlob) stores.push('thumbs');

  const tx = db.transaction(stores, 'readwrite');
  const compStore = tx.objectStore('compositions');
  const photoStore = tx.objectStore('photos');

  await compStore.put({
    id: composition.id,
    json: composition,
    status,
    updatedAt: composition.updatedAt,
    ...(composition.name ? { name: composition.name } : {}),
  });

  for (const photo of photos) {
    const existing = await photoStore.get(photo.id);
    const compIds = existing
      ? Array.from(new Set([...existing.compositionIds, composition.id]))
      : Array.from(new Set([...photo.compositionIds, composition.id]));
    await photoStore.put({ ...photo, compositionIds: compIds });
  }

  if (thumbBlob) {
    await tx.objectStore('thumbs').put({
      id: composition.id,
      blob: thumbBlob,
      rendered: Date.now(),
    });
  }

  await tx.done;
}

export async function getComposition(id: string): Promise<CompositionRecord | undefined> {
  const db = await getDb();
  const rec = await db.get('compositions', id);
  if (!rec) return undefined;
  return { ...rec, json: migrateComposition(rec.json) };
}

export async function listCompositions(
  status?: 'draft' | 'saved',
): Promise<CompositionRecord[]> {
  const db = await getDb();
  const all = status
    ? await db.getAllFromIndex('compositions', 'by-status', status)
    : await db.getAll('compositions');
  return all
    .map((r) => ({ ...r, json: migrateComposition(r.json) }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getThumb(id: string): Promise<Blob | undefined> {
  const db = await getDb();
  const rec = await db.get('thumbs', id);
  return rec?.blob;
}

export async function deleteComposition(id: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['compositions', 'thumbs'], 'readwrite');
  await tx.objectStore('compositions').delete(id);
  await tx.objectStore('thumbs').delete(id);
  await tx.done;
  await detachCompositionFromPhotos(id);
}
