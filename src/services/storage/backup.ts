import { createStoreZip, readStoreZip, type ZipEntryInput } from '@/core/imaging/export/zip';
import { migrateComposition } from '@/core/composition/migrate';
import { getDb, type CompositionRecord, type PhotoRecord } from './db';

const MAX_BACKUP_BYTES = 500 * 1024 * 1024;
const MAX_BACKUP_FILES = 2000;

interface BackupManifest {
  version: 1;
  exportedAt: number;
  compositions: number;
  photos: number;
}

export async function exportBackupZip(): Promise<Blob> {
  const db = await getDb();
  const comps = await db.getAll('compositions');
  const photos = await db.getAll('photos');
  const encoder = new TextEncoder();

  const manifest: BackupManifest = {
    version: 1,
    exportedAt: Date.now(),
    compositions: comps.length,
    photos: photos.length,
  };

  const entries: ZipEntryInput[] = [
    { name: 'manifest.json', data: encoder.encode(JSON.stringify(manifest, null, 2)) },
  ];

  for (const c of comps) {
    entries.push({
      name: `compositions/${c.id}.json`,
      data: encoder.encode(JSON.stringify(c)),
    });
  }

  for (const p of photos) {
    const buf = new Uint8Array(await p.blob.arrayBuffer());
    entries.push({
      name: `photos/${p.id}.meta.json`,
      data: encoder.encode(
        JSON.stringify({
          id: p.id,
          w: p.w,
          h: p.h,
          mirrored: p.mirrored,
          capturedAt: p.capturedAt,
          source: p.source,
          compositionIds: p.compositionIds,
        }),
      ),
    });
    entries.push({
      name: `photos/${p.id}.jpg`,
      data: buf,
    });
  }

  const zipBytes = createStoreZip(entries);
  return new Blob([zipBytes as unknown as BlobPart], { type: 'application/zip' });
}

export async function importBackupZip(
  file: File,
): Promise<{ importedCompositions: number; failed: number }> {
  if (file.size > MAX_BACKUP_BYTES) {
    throw new Error('Backup file exceeds 500 MB limit');
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const files = readStoreZip(bytes);
  if (files.size > MAX_BACKUP_FILES) {
    throw new Error('Backup contains too many files');
  }

  const decoder = new TextDecoder();
  const db = await getDb();
  let importedCompositions = 0;
  let failed = 0;

  for (const [name, data] of files.entries()) {
    if (name.startsWith('photos/') && name.endsWith('.meta.json')) {
      try {
        const meta = JSON.parse(decoder.decode(data)) as Omit<PhotoRecord, 'blob'>;
        const imgBytes = files.get(`photos/${meta.id}.jpg`);
        if (!imgBytes) continue;
        const blob = new Blob([imgBytes as unknown as BlobPart], { type: 'image/jpeg' });
        await db.put('photos', { ...meta, blob });
      } catch {
        failed++;
      }
    }
  }

  for (const [name, data] of files.entries()) {
    if (name.startsWith('compositions/') && name.endsWith('.json')) {
      try {
        const rec = JSON.parse(decoder.decode(data)) as CompositionRecord;
        rec.json = migrateComposition(rec.json);
        await db.put('compositions', rec);
        importedCompositions++;
      } catch {
        failed++;
      }
    }
  }

  return { importedCompositions, failed };
}
