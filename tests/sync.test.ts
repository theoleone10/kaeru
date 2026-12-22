/// <reference types="node" />
import { mkdtempSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { AnkiBackup } from '@/anki/backup';
import { readCollection } from '@/anki/collection';
import { unpackPackage } from '@/anki/package';
import { saveCollection } from '@/anki/store';
import { buildBackup, type BackupData } from '@/backup/format';
import { migrate } from '@/db/migrations';
import { markKnown, readAllForBackup, setKv } from '@/db/repo';
import { deleteCloudFiles, fetchHead, localVersion, syncProgress, uploadProgress } from '@/sync/cloud';
import { mergeBackups } from '@/sync/merge';
import { gunzipText, gzipText } from '@/sync/pack';
import { addEntry, getRunning, startTimer } from '@/time/repo';
import { cloud, installFakeFetch } from './helpers/fakeCloud';
import { openNodeDb } from './helpers/nodeDb';

jest.mock('@/auth/supabase', () => require('./helpers/fakeCloud').supabaseModule);

const NOW = +new Date(2026, 11, 20, 12);
const HOUR = 3600_000;
const USER = 'u1';

async function freshDb(): Promise<SQLiteDatabase> {
  const db = openNodeDb();
  await migrate(db);
  return db;
}

/** A device signed in and linked to the account (the first-time check already done). */
async function device(): Promise<SQLiteDatabase> {
  const db = await freshDb();
  await setKv(db, 'meta', 'syncedUserId', USER);
  await setKv(db, 'meta', 'syncedVersion', await localVersion(db));
  return db;
}

async function importFixture(db: SQLiteDatabase, name: string) {
  const bytes = new Uint8Array(readFileSync(join(__dirname, 'fixtures', name)));
  let pos = 0;
  const read = (n: number) => {
    const chunk = bytes.subarray(pos, pos + n);
    pos += chunk.length;
    return chunk;
  };
  const entries = new Map<string, Uint8Array>();
  const { collection } = await unpackPackage(read, bytes.length, { entry: (n, b) => void entries.set(n, b) });
  const path = join(mkdtempSync(join(tmpdir(), 'anki-')), 'c.db');
  writeFileSync(path, entries.get(collection)!);
  const src = openNodeDb(path);
  const col = await readCollection(src);
  await src.closeAsync();
  await saveCollection(db, col, name, NOW);
}

const entries = async (db: SQLiteDatabase) =>
  (await db.getAllAsync<{ note: string }>("SELECT note FROM time_entries WHERE source != 'auto' ORDER BY started_at")).map((e) => e.note);

beforeEach(() => {
  cloud.reset();
  installFakeFetch();
});

describe('pack', () => {
  it('round-trips large text with non-Latin characters', async () => {
    const text = JSON.stringify(Array.from({ length: 60_000 }, (_, i) => ({ i, s: `食べる🐸${i}` })));
    const packed = await gzipText(text);
    expect(packed.length).toBeLessThan(text.length / 4);
    expect(await gunzipText(packed)).toBe(text);
  });
});

describe('syncProgress', () => {
  it("brings one device's changes to the other", async () => {
    const a = await device();
    const b = await device();
    await addEntry(a, { activity_id: 1, started_at: NOW - 2 * HOUR, ended_at: NOW - HOUR, note: 'from A' });
    expect(await syncProgress(a, USER, NOW)).toBe('uploaded');
    expect(await syncProgress(b, USER, NOW)).toBe('restored');
    expect(await entries(b)).toEqual(['from A']);
    // Nothing new on either side.
    expect(await syncProgress(a, USER, NOW)).toBe('none');
    expect(await syncProgress(b, USER, NOW)).toBe('none');
  });

  it('merges when both devices changed, and the merge reaches the first device', async () => {
    const a = await device();
    const b = await device();
    await markKnown(a, [{ id: 'n5-desu', level: 'N5' }], NOW);
    expect(await syncProgress(a, USER, NOW)).toBe('uploaded');
    expect(await syncProgress(b, USER, NOW)).toBe('restored');

    await addEntry(a, { activity_id: 1, started_at: NOW + HOUR, ended_at: NOW + 2 * HOUR, note: 'A' });
    await addEntry(b, { activity_id: 1, started_at: NOW + 3 * HOUR, ended_at: NOW + 4 * HOUR, note: 'B' });
    expect(await syncProgress(a, USER, NOW)).toBe('uploaded');
    expect(await syncProgress(b, USER, NOW)).toBe('merged');
    expect(await entries(b)).toEqual(['A', 'B']);
    expect(await syncProgress(a, USER, NOW)).toBe('restored');
    expect(await entries(a)).toEqual(['A', 'B']);
    expect((await readAllForBackup(a)).cards.map((c) => c.grammar_id)).toEqual(['n5-desu']);
  });

  it('never overwrites an upload that lands while it is syncing', async () => {
    const a = await device();
    const b = await device();
    await addEntry(a, { activity_id: 1, started_at: NOW, ended_at: NOW + HOUR, note: 'A' });
    await syncProgress(a, USER, NOW);
    await syncProgress(b, USER, NOW);
    await addEntry(b, { activity_id: 1, started_at: NOW + 2 * HOUR, ended_at: NOW + 3 * HOUR, note: 'B' });
    // Another device (C) uploads between B's look at the account and B's upload.
    const c = await device();
    await syncProgress(c, USER, NOW);
    await addEntry(c, { activity_id: 1, started_at: NOW + 4 * HOUR, ended_at: NOW + 5 * HOUR, note: 'C' });
    const save = () => ({ rows: new Map([...cloud.rows].map(([k, v]) => [k, { ...v }])), files: new Map(cloud.files) });
    const put = (s: ReturnType<typeof save>) => {
      cloud.rows = s.rows;
      cloud.files = s.files;
    };
    const before = save();
    await syncProgress(c, USER, NOW);
    const withC = save();
    put(before);
    cloud.beforeUpdate = () => {
      cloud.beforeUpdate = null;
      put(withC);
    };
    // B's first upload loses the race, so it merges again with C's copy.
    expect(await syncProgress(b, USER, NOW)).toBe('merged');
    expect(await entries(b)).toEqual(['A', 'B', 'C']);
    expect(await syncProgress(a, USER, NOW)).toBe('restored');
    expect(await entries(a)).toEqual(['A', 'B', 'C']);
  });

  it('keeps a timer running when its device syncs to another', async () => {
    const a = await device();
    const b = await device();
    await startTimer(a, 'Study', NOW - HOUR);
    await syncProgress(a, USER, NOW);
    await syncProgress(b, USER, NOW);
    expect((await getRunning(b))?.started_at).toBe(NOW - HOUR);
  });

  it('picks up a copy an older build saved in the row, and moves it to a file', async () => {
    const old = await freshDb();
    await addEntry(old, { activity_id: 1, started_at: NOW, ended_at: NOW + HOUR, note: 'old build' });
    cloud.rows.set(USER, { user_id: USER, revision: 0, path: null, data: buildBackup(await readAllForBackup(old), NOW), updated_at: new Date(NOW).toISOString() });
    const a = await device();
    await addEntry(a, { activity_id: 1, started_at: NOW + 2 * HOUR, ended_at: NOW + 3 * HOUR, note: 'new build' });
    expect(await syncProgress(a, USER, NOW)).toBe('merged');
    expect(await entries(a)).toEqual(['old build', 'new build']);
    const head = await fetchHead(USER);
    expect(head).toMatchObject({ revision: 1, hasData: false });
    expect(cloud.rows.get(USER)?.data).toBeNull();
  });

  it('merges Anki reviews made on each device', async () => {
    const a = await device();
    await importFixture(a, 'modern.apkg');
    await syncProgress(a, USER, NOW);
    const b = await device();
    expect(await syncProgress(b, USER, NOW)).toBe('restored');
    const ids = (await a.getAllAsync<{ id: number }>('SELECT id FROM anki_cards ORDER BY id LIMIT 2')).map((r) => r.id);
    await a.runAsync('UPDATE anki_cards SET reps = reps + 1, last_review = ? WHERE id = ?', NOW + HOUR, ids[0]);
    await b.runAsync('UPDATE anki_cards SET reps = reps + 1, last_review = ? WHERE id = ?', NOW + HOUR, ids[1]);
    await syncProgress(a, USER, NOW);
    expect(await syncProgress(b, USER, NOW)).toBe('merged');
    const reviewed = await b.getAllAsync<{ id: number }>('SELECT id FROM anki_cards WHERE last_review = ? ORDER BY id', NOW + HOUR);
    expect(reviewed.map((r) => r.id)).toEqual(ids);
  });

  it('removes the account files', async () => {
    const a = await device();
    await addEntry(a, { activity_id: 1, started_at: NOW, ended_at: NOW + HOUR });
    await uploadProgress(a, USER, { now: NOW });
    expect(cloud.files.size).toBe(1);
    await deleteCloudFiles(USER);
    expect(cloud.files.size).toBe(0);
  });
});

function emptyAnki(): AnkiBackup {
  return { anki_imports: [], anki_decks: [], anki_notetypes: [], anki_notes: [], anki_cards: [], anki_revlog: [], anki_deck_limits: [] };
}

function data(over: Partial<BackupData>): BackupData {
  return { cards: [], review_logs: [], example_seen: [], settings: {}, activities: [], time_entries: [], ...over };
}

describe('mergeBackups', () => {
  it('keeps the card studied last and every review', () => {
    const card = (last: number, reps: number) => ({ grammar_id: 'g', level: 'N5', due: 0, stability: 1, difficulty: 1, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps, lapses: 0, state: 2, last_review: last, learned_at: 0, suspended: 0 }) as never;
    const log = (at: number) => ({ grammar_id: 'g', example_id: 'e', reviewed_at: at }) as never;
    const m = mergeBackups(data({ cards: [card(10, 3)], review_logs: [log(1), log(10)] }), data({ cards: [card(20, 2)], review_logs: [log(1), log(20)] }));
    expect(m.cards[0]).toMatchObject({ last_review: 20 });
    expect(m.review_logs.map((l) => l.reviewed_at)).toEqual([1, 10, 20]);
  });

  it('gives rows numbered the same on both devices their own ids', () => {
    const local = data({
      activities: [{ id: 1, name: 'Study', color: '#000', position: 0, archived: 0 }],
      time_entries: [{ id: 5, activity_id: 1, started_at: 100, ended_at: 200, note: 'here', source: 'timer' }],
    });
    const remote = data({
      activities: [
        { id: 1, name: 'Anime', color: '#111', position: 0, archived: 0 },
        { id: 2, name: 'study', color: '#000', position: 1, archived: 0 },
      ],
      time_entries: [
        { id: 5, activity_id: 1, started_at: 300, ended_at: 400, note: 'anime', source: 'timer' },
        { id: 6, activity_id: 2, started_at: 100, ended_at: 250, note: 'there', source: 'timer' },
      ],
    });
    const m = mergeBackups(local, remote);
    expect(m.activities.map((a) => [a.id, a.name])).toEqual([
      [1, 'Study'],
      [2, 'Anime'],
    ]);
    // Same stretch on both (Study at 100): the longer one, under the local id.
    expect(m.time_entries.map((e) => [e.id, e.activity_id, e.started_at, e.ended_at])).toEqual([
      [5, 1, 100, 250],
      [6, 2, 300, 400],
    ]);
  });

  it('matches Anki rows by their Anki ids and remaps the rest', () => {
    const nt = (id: number, anki: number) => ({ id, anki_id: anki, name: 'Basic', is_cloze: 0, css: '', fields: '[]', templates: '[]' });
    const deck = (id: number, anki: number) => ({ id, anki_id: anki, name: `D${anki}` });
    const note = (id: number, guid: string) => ({ id, notetype_id: 1, guid, fields: guid, tags: '' });
    const card = (id: number, noteId: number, last: number | null) => ({ id, note_id: noteId, deck_id: 1, ord: 0, new_position: 0, due: 0, stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: last ? 1 : 0, lapses: 0, state: last ? 2 : 0, last_review: last, suspended: 0 });
    const local = { ...emptyAnki(), anki_notetypes: [nt(1, 77)], anki_decks: [deck(1, 9)], anki_notes: [note(1, 'shared'), note(2, 'only-here')], anki_cards: [card(1, 1, null), card(2, 2, 5)] };
    // The other device imported the same deck plus another note, numbered differently.
    const remote = {
      ...emptyAnki(),
      anki_notetypes: [nt(1, 77)],
      anki_decks: [deck(1, 9)],
      anki_notes: [note(1, 'only-there'), note(2, 'shared')],
      anki_cards: [card(1, 1, null), card(2, 2, 50)],
      anki_revlog: [{ id: 1, card_id: 2, reviewed_at: 50, rating: 3, prev_state: 0, duration_ms: null, imported: 0, prev_card: null }],
    };
    const m = mergeBackups(data({ anki: local }), data({ anki: remote })).anki!;
    expect(m.anki_notes.map((n) => [n.id, n.guid])).toEqual([
      [1, 'shared'],
      [2, 'only-here'],
      [3, 'only-there'],
    ]);
    // "shared" was reviewed on the other device: its card takes that schedule under the local ids.
    expect(m.anki_cards.map((c) => [c.id, c.note_id, c.last_review])).toEqual([
      [1, 1, 50],
      [2, 2, 5],
      [3, 3, null],
    ]);
    expect(m.anki_revlog).toEqual([expect.objectContaining({ card_id: 1, reviewed_at: 50 })]);
  });
});
