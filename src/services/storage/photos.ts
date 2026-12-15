import { getDb, type PhotoRecord } from './db';

export async function savePhoto(record: PhotoRecord): Promise<void> {
  const db = await getDb();
  await db.put('photos', record);
}

export async function getPhoto(id: string): Promise<PhotoRecord | undefined> {
  const db = await getDb();
  return db.get('photos', id);
}

export async function getPhotosMap(ids: string[]): Promise<Map<string, PhotoRecord>> {
  const db = await getDb();
  const map = new Map<string, PhotoRecord>();
  await Promise.all(
    ids.map(async (id) => {
      const rec = await db.get('photos', id);
      if (rec) map.set(id, rec);
    }),
  );
  return map;
}

export async function detachCompositionFromPhotos(compositionId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('photos', 'readwrite');
  const all = await tx.store.getAll();
  for (const photo of all) {
    if (photo.compositionIds.includes(compositionId)) {
      const nextIds = photo.compositionIds.filter((id) => id !== compositionId);
      if (nextIds.length === 0) {
        await tx.store.delete(photo.id);
      } else {
        await tx.store.put({ ...photo, compositionIds: nextIds });
      }
    }
  }
  await tx.done;
}
