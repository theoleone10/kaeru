import type { SQLiteDatabase } from 'expo-sqlite';
import { autoTrackActivity, getRunning } from './repo';

const MIN_MS = 60 * 1000;
/** A single stretch never counts more than this, in case the phone sat on a screen. */
export const MAX_SEGMENT_MS = 2 * 60 * 60 * 1000;

/**
 * Logs time with Kaeru open to the "Study" activity (source 'auto'; the same activity even if you
 * rename or hide it), quietly: it's saved as a finished entry that grows while you use the app,
 * never as a running timer. Each stretch in the foreground becomes one entry once it passes a minute. Nothing is logged while a timer of your
 * own is running (that time is already tracked).
 */
export function createAppTimeTracker(db: SQLiteDatabase) {
  let start: number | null = null;
  let entryId: number | null = null;

  /** Returns whether anything was written. */
  const save = async (end: number): Promise<boolean> => {
    if (start === null) return false;
    const until = Math.min(end, start + MAX_SEGMENT_MS);
    if (until - start < MIN_MS) return false;
    // Only grow our own row: a backup restored (or synced) meanwhile may have put another entry
    // under this id. Then this stretch goes in a new row.
    const grown =
      entryId !== null && (await db.runAsync("UPDATE time_entries SET ended_at = ? WHERE id = ? AND source = 'auto' AND started_at = ?", until, entryId, start)).changes > 0;
    if (!grown) {
      const activityId = await autoTrackActivity(db);
      const r = await db.runAsync("INSERT INTO time_entries (activity_id, started_at, ended_at, note, source) VALUES (?, ?, ?, '', 'auto')", activityId, start, until);
      entryId = r.lastInsertRowId;
    }
    // Past the cap: start a fresh stretch from now.
    if (end - start >= MAX_SEGMENT_MS) {
      start = end;
      entryId = null;
    }
    return true;
  };

  return {
    /** The app came to the foreground (or tracking was switched on). */
    begin(now: number) {
      start = now;
      entryId = null;
    },
    /** Save progress so far. Returns whether anything was written (so the screens can refresh). */
    async check(now: number): Promise<boolean> {
      if (start === null) return false;
      const running = await getRunning(db);
      if (running) {
        // Count up to when your own timer took over, then stop until it ends.
        const saved = await save(Math.max(start, Math.min(now, running.started_at)));
        start = null;
        entryId = null;
        return saved;
      }
      return save(now);
    },
    /** The app went to the background: save and stop counting. */
    async end(now: number): Promise<boolean> {
      const saved = await this.check(now);
      start = null;
      entryId = null;
      return saved;
    },
    /** For the next check after a timer stops: count again from now. */
    resumeIfIdle(now: number) {
      if (start === null) start = now;
    },
  };
}
