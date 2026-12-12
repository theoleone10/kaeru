import type { SQLiteDatabase } from 'expo-sqlite';
import { migrate } from '@/db/migrations';
import { createAppTimeTracker } from '@/time/appTime';
import { archiveActivity, getRunning, renameActivity, startTimer } from '@/time/repo';
import { openNodeDb } from './helpers/nodeDb';

const T = +new Date(2026, 9, 11, 9);
const MIN = 60 * 1000;

async function freshDb(): Promise<SQLiteDatabase> {
  const db = openNodeDb();
  await migrate(db);
  return db;
}

const autoEntries = (db: SQLiteDatabase) =>
  db.getAllAsync<{ id: number; started_at: number; ended_at: number | null; name: string; archived: number }>(
    "SELECT e.id, e.started_at, e.ended_at, a.name, a.archived FROM time_entries e JOIN activities a ON a.id = e.activity_id WHERE e.source = 'auto' ORDER BY e.started_at",
  );

describe('app time tracking fixes', () => {
  it('says whether a check saved anything', async () => {
    const db = await freshDb();
    const t = createAppTimeTracker(db);
    t.begin(T);
    expect(await t.check(T + 30 * 1000)).toBe(false);
    expect(await t.check(T + 2 * MIN)).toBe(true);
    expect(await t.end(T + 3 * MIN)).toBe(true);
    expect(await t.check(T + 4 * MIN)).toBe(false);
  });

  it('keeps logging to Study after it is renamed, without making a new one', async () => {
    const db = await freshDb();
    const t = createAppTimeTracker(db);
    t.begin(T);
    await t.end(T + 2 * MIN);
    const studyId = (await db.getFirstAsync<{ id: number }>("SELECT id FROM activities WHERE name = 'Study'"))!.id;
    await renameActivity(db, studyId, 'Kaeru');
    t.begin(T + 10 * MIN);
    await t.end(T + 12 * MIN);
    expect((await autoEntries(db)).map((e) => e.name)).toEqual(['Kaeru', 'Kaeru']);
    expect(await db.getFirstAsync("SELECT id FROM activities WHERE name = 'Study'")).toBeNull();
  });

  it('does not bring a hidden Study back', async () => {
    const db = await freshDb();
    const studyId = (await db.getFirstAsync<{ id: number }>("SELECT id FROM activities WHERE name = 'Study'"))!.id;
    await archiveActivity(db, studyId, T);
    const t = createAppTimeTracker(db);
    t.begin(T);
    await t.end(T + 2 * MIN);
    const [e] = await autoEntries(db);
    expect(e.name).toBe('Study');
    expect(e.archived).toBe(1);
  });

  it('starts a new row when its entry was replaced by a restore', async () => {
    const db = await freshDb();
    const t = createAppTimeTracker(db);
    t.begin(T);
    await t.check(T + 2 * MIN);
    const [ours] = await autoEntries(db);
    // A restore puts someone else's manual entry under the same id.
    await db.runAsync('DELETE FROM time_entries');
    await db.runAsync("INSERT INTO time_entries (id, activity_id, started_at, ended_at, note, source) VALUES (?, 1, ?, ?, 'mine', 'manual')", ours.id, T - 60 * MIN, T - 30 * MIN);
    await t.end(T + 5 * MIN);
    const restored = await db.getFirstAsync<{ ended_at: number }>('SELECT ended_at FROM time_entries WHERE id = ?', ours.id);
    expect(restored!.ended_at).toBe(T - 30 * MIN);
    expect((await autoEntries(db)).map((e) => [e.started_at, e.ended_at])).toEqual([[T, T + 5 * MIN]]);
  });
});

describe('hiding an activity', () => {
  it('stops its running timer', async () => {
    const db = await freshDb();
    await startTimer(db, 'Immersion', T);
    const running = (await getRunning(db))!;
    await archiveActivity(db, running.activity_id, T + 10 * MIN);
    expect(await getRunning(db)).toBeNull();
    const e = await db.getFirstAsync<{ ended_at: number }>('SELECT ended_at FROM time_entries WHERE id = ?', running.id);
    expect(e!.ended_at).toBe(T + 10 * MIN);
  });

  it('leaves another activity’s timer running', async () => {
    const db = await freshDb();
    await startTimer(db, 'Immersion', T);
    const studyId = (await db.getFirstAsync<{ id: number }>("SELECT id FROM activities WHERE name = 'Study'"))!.id;
    await archiveActivity(db, studyId, T + 10 * MIN);
    expect(await getRunning(db)).not.toBeNull();
  });
});
