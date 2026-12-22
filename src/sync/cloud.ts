import type { SQLiteDatabase } from 'expo-sqlite';
import { supabase } from '../auth/supabase';
import { backupCounts, buildBackup, isEmptyProgress, parseBackup, type BackupData, type BackupFile } from '../backup/format';
import { getKv, readAllForBackup, replaceAllFromBackup, setKv } from '../db/repo';
import { mergeBackups } from './merge';
import { gunzipText, gzipText } from './pack';

/**
 * Cloud sync. The progress copy is the backup file's JSON, gzipped, in the Storage bucket
 * "progress" (one file per upload, under the user's id). The `user_progress` row points to the
 * current file and carries a revision that every upload bumps. An upload only lands if the row
 * still has the revision this phone last saw, so when two devices both changed, the later one
 * merges first (see `syncProgress`) instead of overwriting the other.
 *
 * Builds from before sync kept the whole copy in the row's `data` column; that still loads, and
 * a non-null `data` (an older build uploaded) counts as a change from another device.
 */
const TABLE = 'user_progress';
const BUCKET = 'progress';

/** Shown after restoring flashcards: media files stay on the phone they were imported on. */
export const ANKI_MEDIA_NOTE =
  "Images and audio from your Anki decks aren't in the backup. Import the decks' .apkg files again to bring them back; your progress is kept.";

export interface CloudSnapshot {
  backup: BackupFile;
  updatedAt: number;
}

/** The account's row without the copy itself. */
export interface CloudHead {
  revision: number;
  path: string | null;
  /** An older build saved its copy in the row. */
  hasData: boolean;
  updatedAt: number;
}

function client() {
  if (!supabase) throw new Error('Accounts are not set up for this build.');
  return supabase;
}

/** Bumped by a trigger on every change to backed-up data (see migrations). */
export async function localVersion(db: Pick<SQLiteDatabase, 'getFirstAsync'>): Promise<number> {
  return (await db.getFirstAsync<{ version: number }>('SELECT version FROM sync_state'))?.version ?? 0;
}

/** True when there are changes the cloud copy doesn't have yet. */
export async function hasUnsyncedChanges(db: SQLiteDatabase): Promise<boolean> {
  const meta = await getKv(db, 'meta');
  return meta.syncedVersion !== (await localVersion(db));
}

export async function fetchHead(userId: string): Promise<CloudHead | null> {
  const { data, error } = await client().from(TABLE).select('revision, path, has_data, updated_at').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { revision: Number(data.revision ?? 0), path: data.path ?? null, hasData: data.has_data === true, updatedAt: Date.parse(data.updated_at) };
}

export async function downloadProgress(userId: string, head?: CloudHead | null): Promise<CloudSnapshot | null> {
  const h = head === undefined ? await fetchHead(userId) : head;
  if (!h) return null;
  if (h.hasData || !h.path) {
    const { data, error } = await client().from(TABLE).select('data').eq('user_id', userId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data?.data) return null;
    return { backup: parseBackup(JSON.stringify(data.data)), updatedAt: h.updatedAt };
  }
  const signed = await client().storage.from(BUCKET).createSignedUrl(h.path, 300);
  if (signed.error) throw new Error(signed.error.message);
  const res = await fetch(signed.data.signedUrl);
  if (!res.ok) throw new Error(`Download failed (${res.status}).`);
  const json = await gunzipText(new Uint8Array(await res.arrayBuffer()));
  return { backup: parseBackup(json), updatedAt: h.updatedAt };
}

/** Thrown when another device uploaded since this phone last looked. */
export class SyncConflict extends Error {
  constructor() {
    super('Another device saved progress at the same time. Try again.');
  }
}

/**
 * Save `data` as the account's copy, replacing the copy `expected` describes (null: the account
 * has none yet). Throws SyncConflict if the account's copy has changed since. Returns the new head.
 */
async function putCopy(userId: string, data: BackupData, expected: CloudHead | null, now: number): Promise<CloudHead> {
  const revision = (expected?.revision ?? 0) + 1;
  // Unique per upload, so a device that loses a race only ever removes its own file.
  const path = `${userId}/${revision}-${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}.json.gz`;
  const bytes = await gzipText(JSON.stringify(buildBackup(data, now)));
  const store = client().storage.from(BUCKET);
  const up = await store.upload(path, bytes, { contentType: 'application/gzip', upsert: false });
  if (up.error) throw new Error(up.error.message);
  const row = { revision, path, data: null, updated_at: new Date(now).toISOString() };
  let landed: boolean;
  if (!expected) {
    const { error } = await client().from(TABLE).insert({ user_id: userId, ...row });
    // 23505: a row appeared meanwhile (another device's first upload).
    if (error && error.code !== '23505') throw new Error(error.message);
    landed = !error;
  } else {
    const { data: updated, error } = await client()
      .from(TABLE)
      .update(row)
      .eq('user_id', userId)
      .eq('revision', expected.revision)
      .eq('has_data', expected.hasData)
      .select('revision');
    if (error) throw new Error(error.message);
    landed = (updated?.length ?? 0) > 0;
  }
  if (!landed) {
    await store.remove([path]).catch(() => undefined);
    throw new SyncConflict();
  }
  // The copy it replaced is no longer needed.
  if (expected?.path) await store.remove([expected.path]).catch(() => undefined);
  return { revision, path, hasData: false, updatedAt: now };
}

async function markSynced(db: SQLiteDatabase, head: CloudHead, version: number, now: number): Promise<void> {
  await setKv(db, 'meta', 'lastCloudSync', now);
  await setKv(db, 'meta', 'syncedVersion', version);
  await setKv(db, 'meta', 'syncedRevision', head.revision);
}

/**
 * Upload this phone's progress over the account's copy, whatever it holds (the first-sign-in
 * choice "keep this phone's"). Skipped when nothing changed since the last sync, unless `force`.
 * Returns whether it uploaded.
 */
export async function uploadProgress(db: SQLiteDatabase, userId: string, opts: { force?: boolean; now?: number } = {}): Promise<boolean> {
  const now = opts.now ?? Date.now();
  // Read the version first: anything written during the upload counts as a later change.
  const version = await localVersion(db);
  if (!opts.force && (await getKv(db, 'meta')).syncedVersion === version) return false;
  const data = await readAllForBackup(db);
  for (let tries = 0; ; tries++) {
    try {
      const head = await putCopy(userId, data, await fetchHead(userId), now);
      await markSynced(db, head, version, now);
      return true;
    } catch (e) {
      if (!(e instanceof SyncConflict) || tries >= 2) throw e;
    }
  }
}

/** Replace this phone's progress with the account's copy. Running timers keep running. */
export async function restoreFromCloud(db: SQLiteDatabase, snapshot: CloudSnapshot, head: CloudHead | null, now = Date.now()): Promise<void> {
  await replaceAllFromBackup(db, snapshot.backup, null);
  await setKv(db, 'meta', 'lastCloudSync', now);
  // The phone now matches the cloud copy.
  await setKv(db, 'meta', 'syncedVersion', await localVersion(db));
  await setKv(db, 'meta', 'syncedRevision', head?.revision ?? null);
}

/** Merge the account's copy into this phone's progress and upload the result. */
export async function combineWithCloud(db: SQLiteDatabase, userId: string, now = Date.now()): Promise<void> {
  for (let tries = 0; ; tries++) {
    const head = await fetchHead(userId);
    const remote = await downloadProgress(userId, head);
    const local = await readAllForBackup(db);
    const merged = remote ? mergeBackups(local, remote.backup) : local;
    if (remote) await replaceAllFromBackup(db, merged, null);
    const version = await localVersion(db);
    try {
      const next = await putCopy(userId, merged, head, now);
      await markSynced(db, next, version, now);
      return;
    } catch (e) {
      if (!(e instanceof SyncConflict) || tries >= 2) throw e;
    }
  }
}

/** What a sync did: `restored` and `merged` changed this phone's progress, so screens should reload. */
export type SyncResult = 'none' | 'uploaded' | 'restored' | 'merged';

/**
 * Bring this phone and the account's copy in step:
 * - only this phone changed: upload;
 * - only the account changed (another device uploaded): take its copy;
 * - both changed: merge them (`mergeBackups`), keep the result here and upload it.
 * The phone must already be linked to the account (see useCloudSync).
 */
export async function syncProgress(db: SQLiteDatabase, userId: string, now = Date.now()): Promise<SyncResult> {
  for (let tries = 0; ; tries++) {
    const head = await fetchHead(userId);
    const meta = await getKv(db, 'meta');
    const version = await localVersion(db);
    const localChanged = meta.syncedVersion !== version;
    const remoteChanged = head !== null && (head.hasData || head.revision !== meta.syncedRevision);
    if (!localChanged && !remoteChanged) return 'none';
    try {
      if (!remoteChanged) {
        const next = await putCopy(userId, await readAllForBackup(db), head, now);
        await markSynced(db, next, version, now);
        return 'uploaded';
      }
      const remote = await downloadProgress(userId, head);
      if (!remote) return 'none';
      // Something may have been saved here while the copy downloaded: then merge instead.
      if (!localChanged && (await localVersion(db)) === version) {
        await restoreFromCloud(db, remote, head, now);
        return 'restored';
      }
      const merged = mergeBackups(await readAllForBackup(db), remote.backup);
      await replaceAllFromBackup(db, merged, null);
      const mergedVersion = await localVersion(db);
      const next = await putCopy(userId, merged, head, now);
      await markSynced(db, next, mergedVersion, now);
      return 'merged';
    } catch (e) {
      if (!(e instanceof SyncConflict) || tries >= 2) throw e;
    }
  }
}

/** Remove the account's progress files (before deleting the account; the row goes with it). */
export async function deleteCloudFiles(userId: string): Promise<void> {
  const store = client().storage.from(BUCKET);
  const { data, error } = await store.list(userId, { limit: 1000 });
  if (error) throw new Error(error.message);
  if (data.length > 0) {
    const removed = await store.remove(data.map((f) => `${userId}/${f.name}`));
    if (removed.error) throw new Error(removed.error.message);
  }
}

export type Reconcile = 'upload' | 'restore' | 'ask' | 'none';

/**
 * What to do right after signing in, given what's on the phone and in the cloud.
 * An empty side never overwrites a non-empty one; two non-empty copies ask the user.
 * Grammar, flashcards and time entries you made all count as progress.
 */
export function reconcileAction(local: BackupData, remote: BackupData | null): Reconcile {
  const localEmpty = isEmptyProgress(backupCounts(local));
  const remoteEmpty = !remote || isEmptyProgress(backupCounts(remote));
  if (remoteEmpty) return localEmpty ? 'none' : 'upload';
  if (localEmpty) return 'restore';
  return 'ask';
}

/** True only on a signed-in -> signed-out transition (no-op on app start before a session loads). */
export function shouldClearLink(prevUserId: string | null, userId: string | null): boolean {
  return prevUserId !== null && userId === null;
}
