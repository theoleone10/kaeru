import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { saveFile } from '../platform/files';
import { dayKey } from '../stats/dates';
import { buildPackage, readDeckExport, writeCollection } from './export';
import type { ExportResult } from './exporter';

export type { ExportResult } from './exporter';

/**
 * The browser's deck export: the same Anki collection as on the phone, built in an in-memory
 * database and downloaded as an .apkg. Decks imported in the browser have no media to add.
 */
export async function exportDeck(db: SQLiteDatabase, path: string): Promise<ExportResult> {
  const now = Date.now();
  const ex = await readDeckExport(db, path);
  if (ex.cards.length === 0) throw new Error('This deck has no cards to export yet.');
  const colDb = await openDatabaseAsync(':memory:');
  let collection: Uint8Array;
  try {
    await writeCollection(colDb, ex, now);
    collection = await colDb.serializeAsync();
  } finally {
    await colDb.closeAsync();
  }
  const pkg = buildPackage(collection, []);
  const safeName = path.replace(/::/g, ' - ').replace(/[/\\:*?"<>|]/g, '_').slice(0, 80) || 'Deck';
  await saveFile(`${safeName} ${dayKey(now)}.apkg`, pkg, 'application/octet-stream', 'public.data', `Export ${path}`);
  return { cards: ex.cards.length, notes: ex.notes.length, reviews: ex.revlog.length, media: 0 };
}
