import { ANKI_TABLES, type AnkiBackup, type AnkiTable } from '../anki/backup';
import type { BackupData, ExampleSeenRow } from '../backup/format';
import type { KanaBackup } from '../kana/repo';
import type { SentenceAttempt } from '../sentence/repo';
import type { StoredCard, StoredLog } from '../srs/scheduler';
import type { Activity, TimeEntry } from '../time/model';

/**
 * Combine two copies of the progress when both devices changed since they last synced.
 *
 * Nothing studied on either device is lost: history (reviews, time, sentences, goal days)
 * is the union of both, and for each card or kana the copy that has been studied more
 * recently wins. Rows are matched by what they are, not by their database ids, because two
 * devices number new rows independently. Where both changed the same thing with no way to
 * tell which is newer (settings, a note's text), this device's copy wins.
 *
 * Something deleted on one device while the other also changed comes back; deletes only
 * carry over when the other device had no changes of its own.
 */
export function mergeBackups(local: BackupData, remote: BackupData): BackupData {
  const { activities, time_entries } = mergeTime(local.activities, local.time_entries, remote.activities, remote.time_entries);
  return {
    cards: byKey(local.cards, remote.cards, (c) => c.grammar_id, newerCard),
    review_logs: byKey(local.review_logs, remote.review_logs, logKey).sort((a, b) => a.reviewed_at - b.reviewed_at),
    example_seen: byKey(local.example_seen, remote.example_seen, (e) => e.example_id, moreSeen),
    settings: { ...remote.settings, ...local.settings },
    activities,
    time_entries,
    anki: either(local.anki, remote.anki, mergeAnki),
    goal_days: either(local.goal_days, remote.goal_days, (l, r) => [...new Set([...l, ...r])].sort()),
    kana: either(local.kana, remote.kana, mergeKana),
    sentence_attempts: either(local.sentence_attempts, remote.sentence_attempts, (l, r) =>
      byKey(l, r, sentenceKey).sort((a, b) => a.created_at - b.created_at),
    ),
  };
}

/** Sections missing from one copy (older format) come from the other. */
function either<T>(l: T | undefined, r: T | undefined, merge: (l: T, r: T) => T): T | undefined {
  if (l === undefined) return r;
  if (r === undefined) return l;
  return merge(l, r);
}

/**
 * Union of two lists by key. On a clash `pick` chooses (default: the local row). Local rows
 * keep their order; rows only in the remote list follow.
 */
function byKey<T>(local: readonly T[], remote: readonly T[], key: (row: T) => string, pick: (l: T, r: T) => T = (l) => l): T[] {
  const out = new Map<string, T>();
  for (const row of local) out.set(key(row), row);
  for (const row of remote) {
    const k = key(row);
    const mine = out.get(k);
    out.set(k, mine === undefined ? row : pick(mine, row));
  }
  return [...out.values()];
}

/** The card reviewed last is the one whose schedule is current. */
function studiedLater(l: { last_review: unknown; reps: unknown }, r: { last_review: unknown; reps: unknown }): 'local' | 'remote' {
  const lr = typeof l.last_review === 'number' ? l.last_review : -1;
  const rr = typeof r.last_review === 'number' ? r.last_review : -1;
  if (rr !== lr) return rr > lr ? 'remote' : 'local';
  return Number(r.reps) > Number(l.reps) ? 'remote' : 'local';
}

const newerCard = (l: StoredCard, r: StoredCard) => (studiedLater(l, r) === 'remote' ? r : l);

const logKey = (l: StoredLog) => `${l.grammar_id}\u0000${l.example_id}\u0000${l.reviewed_at}`;

const moreSeen = (l: ExampleSeenRow, r: ExampleSeenRow) =>
  r.times_shown > l.times_shown || (r.times_shown === l.times_shown && (r.last_shown_at ?? 0) > (l.last_shown_at ?? 0)) ? r : l;

const sentenceKey = (s: SentenceAttempt) => `${s.grammar_id}\u0000${s.created_at}\u0000${s.sentence}`;

function mergeKana(l: KanaBackup, r: KanaBackup): KanaBackup {
  return {
    lessons: byKey(l.lessons, r.lessons, (x) => x.lesson, (a, b) => (b.passed_at < a.passed_at ? b : a)),
    progress: byKey(l.progress, r.progress, (x) => x.kana, (a, b) => (b.last_at > a.last_at ? b : a)),
  };
}

/** Hands out ids that are free in the merged table: the remote id when it's free, else a new one. */
function idAllocator(taken: Iterable<number>) {
  const used = new Set(taken);
  let next = Math.max(0, ...used) + 1;
  return (wanted: number): number => {
    if (!used.has(wanted)) {
      used.add(wanted);
      next = Math.max(next, wanted + 1);
      return wanted;
    }
    while (used.has(next)) next += 1;
    used.add(next);
    return next++;
  };
}

/** Activities are matched by name (names are unique); entries by activity, start and kind. */
function mergeTime(lActs: Activity[], lEntries: TimeEntry[], rActs: Activity[], rEntries: TimeEntry[]): { activities: Activity[]; time_entries: TimeEntry[] } {
  const activities = [...lActs];
  const byName = new Map(lActs.map((a) => [a.name.toLowerCase(), a.id]));
  const actId = idAllocator(lActs.map((a) => a.id));
  const actMap = new Map<number, number>();
  for (const a of rActs) {
    const existing = byName.get(a.name.toLowerCase());
    if (existing !== undefined) {
      actMap.set(a.id, existing);
      continue;
    }
    const id = actId(a.id);
    actMap.set(a.id, id);
    byName.set(a.name.toLowerCase(), id);
    activities.push({ ...a, id });
  }

  const key = (e: TimeEntry) => `${e.activity_id}\u0000${e.started_at}\u0000${e.source}`;
  const out = new Map<string, TimeEntry>();
  for (const e of lEntries) out.set(key(e), e);
  const entryId = idAllocator(lEntries.map((e) => e.id));
  for (const raw of rEntries) {
    const activity = actMap.get(raw.activity_id);
    if (activity === undefined) continue; // An entry for an activity the copy doesn't have.
    const e = { ...raw, activity_id: activity };
    const mine = out.get(key(e));
    if (!mine) {
      out.set(key(e), { ...e, id: entryId(e.id) });
      continue;
    }
    // The same stretch on both: a stopped timer beats a running one, and a longer stretch
    // (the time-in-app entry grows while the app is open) beats a shorter one.
    const theirsNewer = mine.ended_at !== null && e.ended_at !== null ? e.ended_at > mine.ended_at : mine.ended_at === null && e.ended_at !== null;
    if (theirsNewer) out.set(key(e), { ...e, id: mine.id });
  }
  return { activities, time_entries: [...out.values()].sort((a, b) => a.started_at - b.started_at) };
}

type Row = Record<string, unknown>;

interface AnkiSpec {
  table: Exclude<AnkiTable, 'anki_deck_limits'>;
  /** Columns holding ids of rows in earlier tables. */
  parents: Partial<Record<string, AnkiTable>>;
  /** What the row is, in the merged id space (after its parent ids are mapped). */
  key: (row: Row) => string;
  /** Which copy's values to keep when both have the row (default: local). */
  pick?: (l: Row, r: Row) => 'local' | 'remote';
}

/** Parents before children, as in the backup. Matching follows Anki's own stable ids. */
const ANKI_SPECS: AnkiSpec[] = [
  { table: 'anki_imports', parents: {}, key: (r) => `${r.file_name}\u0000${r.imported_at}` },
  { table: 'anki_decks', parents: {}, key: (r) => String(r.anki_id) },
  { table: 'anki_notetypes', parents: {}, key: (r) => String(r.anki_id) },
  { table: 'anki_notes', parents: { notetype_id: 'anki_notetypes' }, key: (r) => String(r.guid) },
  {
    table: 'anki_cards',
    parents: { note_id: 'anki_notes', deck_id: 'anki_decks' },
    key: (r) => `${r.note_id}\u0000${r.ord}`,
    pick: (l, r) => studiedLater(l as never, r as never),
  },
  { table: 'anki_revlog', parents: { card_id: 'anki_cards' }, key: (r) => `${r.card_id}\u0000${r.reviewed_at}` },
];

function mergeAnki(local: AnkiBackup, remote: AnkiBackup): AnkiBackup {
  const out = {} as AnkiBackup;
  /** Per table: remote id -> id in the merged copy. */
  const maps = new Map<AnkiTable, Map<number, number>>();
  for (const spec of ANKI_SPECS) {
    const { table } = spec;
    const rows = local[table].map((r) => ({ ...r }));
    const index = new Map(rows.map((r, i) => [spec.key(r), i]));
    const alloc = idAllocator(rows.map((r) => Number(r.id)));
    const map = new Map<number, number>();
    maps.set(table, map);
    for (const raw of remote[table]) {
      const row: Row = { ...raw };
      let orphan = false;
      for (const [col, parent] of Object.entries(spec.parents)) {
        const mapped = maps.get(parent!)?.get(Number(row[col]));
        if (mapped === undefined) orphan = true;
        else row[col] = mapped;
      }
      if (orphan) continue;
      const at = index.get(spec.key(row));
      if (at !== undefined) {
        const mine = rows[at];
        map.set(Number(raw.id), Number(mine.id));
        if (spec.pick?.(mine, row) === 'remote') rows[at] = { ...row, id: mine.id };
        continue;
      }
      const id = alloc(Number(raw.id));
      map.set(Number(raw.id), id);
      index.set(spec.key(row), rows.length);
      rows.push({ ...row, id });
    }
    out[table] = rows;
  }
  out.anki_deck_limits = byKey(local.anki_deck_limits, remote.anki_deck_limits, (r) => String(r.path));
  // Every table in the backup is covered above.
  for (const t of Object.keys(ANKI_TABLES) as AnkiTable[]) if (!out[t]) out[t] = local[t];
  return out;
}
