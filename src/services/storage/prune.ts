import { getDb } from './db';
import { deleteComposition } from './compositions';

const DRAFT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export async function pruneOldDrafts(): Promise<number> {
  const db = await getDb();
  const drafts = await db.getAllFromIndex('compositions', 'by-status', 'draft');
  const cutoff = Date.now() - DRAFT_MAX_AGE_MS;
  let count = 0;
  for (const d of drafts) {
    if (d.updatedAt < cutoff) {
      await deleteComposition(d.id);
      count++;
    }
  }
  await db.put('meta', Date.now(), 'lastPrune');
  return count;
}

export async function clearThumbCache(): Promise<void> {
  const db = await getDb();
  await db.clear('thumbs');
}
