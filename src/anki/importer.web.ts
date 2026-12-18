import { deserializeDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { pickFile } from '../platform/files';
import { readCollection, type AnkiCollection } from './collection';
import type { ImportPhase, ImportResult } from './importer';
import { unpackPackage, type UnpackResult } from './package';
import { saveCollection } from './store';

export type { ImportPhase, ImportResult } from './importer';

/**
 * The browser's Anki import: the same package reader and the same save as on the phone, with the
 * collection opened from memory instead of a file. Notes, cards, scheduling and history come
 * across; pictures and audio don't (the browser has no folder to keep them in).
 */
export async function pickAndImportAnki(db: SQLiteDatabase, onProgress: (phase: ImportPhase, fraction: number) => void): Promise<ImportResult | null> {
  const source = await pickFile(['.apkg', '.colpkg']);
  if (!source) return null;
  const fileName = source.name;
  if (!/\.(apkg|colpkg)$/i.test(fileName)) {
    throw new Error('Choose an Anki package (.apkg or .colpkg). In Anki: File → Export → “Anki Deck Package”.');
  }
  const now = Date.now();
  const all = await source.bytes();

  // 1. Unpack, keeping only the collection.
  const collections = new Map<string, Uint8Array>();
  let offset = 0;
  const result: UnpackResult = await unpackPackage(
    (n) => {
      const chunk = all.subarray(offset, offset + n);
      offset += chunk.length;
      return chunk;
    },
    all.length,
    {
      entry(name, bytes) {
        if (name.startsWith('collection.')) collections.set(name, bytes);
      },
    },
    (f) => onProgress('unpacking', f),
  );
  const colBytes = collections.get(result.collection);
  if (!colBytes) throw new Error('This package has no collection in it.');

  // 2. Read the collection.
  onProgress('reading', 0);
  const colDb = await deserializeDatabaseAsync(colBytes);
  let collection: AnkiCollection;
  try {
    collection = await readCollection(colDb);
  } finally {
    await colDb.closeAsync();
  }
  if (collection.cards.length === 0) throw new Error('This package has no cards.');

  // 3. Save notes, cards and progress.
  const summary = await saveCollection(db, collection, fileName, now, (f) => onProgress('saving', f));
  return { ...summary, fileName, media: 0 };
}
