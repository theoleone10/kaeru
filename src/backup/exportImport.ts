import type { SQLiteDatabase } from 'expo-sqlite';
import { pickFile, saveFile } from '../platform/files';
import { readAllForBackup, replaceAllFromBackup } from '../db/repo';
import { dayKey } from '../stats/dates';
import { buildBackup, parseBackup, type BackupFile } from './format';

/** Save a backup JSON: the share sheet on the phone, a download in the browser. */
export async function exportBackup(db: SQLiteDatabase): Promise<void> {
  const now = Date.now();
  const backup = buildBackup(await readAllForBackup(db), now);
  await saveFile(`kaeru-backup-${dayKey(now)}.json`, JSON.stringify(backup), 'application/json', 'public.json', 'Save Kaeru backup');
}

/** Let the user pick a backup file and parse it. Returns null if they cancel. */
export async function pickBackup(): Promise<BackupFile | null> {
  const picked = await pickFile(['application/json', 'text/plain', 'application/octet-stream']);
  if (!picked) return null;
  return parseBackup(await picked.text());
}

export async function restoreBackup(db: SQLiteDatabase, backup: BackupFile): Promise<void> {
  await replaceAllFromBackup(db, backup, Date.parse(backup.exported_at));
}
