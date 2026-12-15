import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Composition, TemplateV1 } from '@/core/types';

export interface PhotoRecord {
  id: string;
  blob: Blob;
  w: number;
  h: number;
  mirrored: boolean;
  capturedAt: number;
  source: 'camera' | 'upload';
  compositionIds: string[];
}

export interface CompositionRecord {
  id: string;
  json: Composition;
  status: 'draft' | 'saved';
  updatedAt: number;
  name?: string;
}

export interface ThumbRecord {
  id: string;
  blob: Blob;
  rendered: number;
}

export interface UserTemplateRecord {
  id: string;
  json: TemplateV1;
  createdAt: number;
}

export interface SnapinDB extends DBSchema {
  photos: {
    key: string;
    value: PhotoRecord;
    indexes: { 'by-date': number };
  };
  compositions: {
    key: string;
    value: CompositionRecord;
    indexes: { 'by-status': string; 'by-updated': number };
  };
  thumbs: {
    key: string;
    value: ThumbRecord;
  };
  userTemplates: {
    key: string;
    value: UserTemplateRecord;
  };
  meta: {
    key: string;
    value: unknown;
  };
}

let dbPromise: Promise<IDBPDatabase<SnapinDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<SnapinDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SnapinDB>('snapin', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('photos')) {
          const photos = db.createObjectStore('photos', { keyPath: 'id' });
          photos.createIndex('by-date', 'capturedAt');
        }
        if (!db.objectStoreNames.contains('compositions')) {
          const comps = db.createObjectStore('compositions', { keyPath: 'id' });
          comps.createIndex('by-status', 'status');
          comps.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('thumbs')) {
          db.createObjectStore('thumbs', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('userTemplates')) {
          db.createObjectStore('userTemplates', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      },
    });
  }
  return dbPromise;
}

export async function clearAllLocalData(): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    ['photos', 'compositions', 'thumbs', 'userTemplates', 'meta'],
    'readwrite',
  );
  await Promise.all([
    tx.objectStore('photos').clear(),
    tx.objectStore('compositions').clear(),
    tx.objectStore('thumbs').clear(),
    tx.objectStore('userTemplates').clear(),
    tx.objectStore('meta').clear(),
  ]);
  await tx.done;

  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('snapin:settings:v1');
  }

  if (typeof caches !== 'undefined') {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  }
}
