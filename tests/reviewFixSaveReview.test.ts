/// <reference types="node" />
import { getCard, resetPoint, saveReview, setSuspended, undoReview } from '@/db/repo';
import { migrate } from '@/db/migrations';
import { gradeCard, newCard } from '@/srs/scheduler';
import { openNodeDb } from './helpers/nodeDb';

const NOW = +new Date(2026, 8, 29, 12);
const DAY = 24 * 60 * 60 * 1000;

async function seeded() {
  const db = openNodeDb();
  await migrate(db);
  const card = newCard('n5-desu', 'N5', NOW - 3 * DAY);
  await db.runAsync(
    `INSERT INTO cards (grammar_id, level, due, stability, difficulty, elapsed_days, scheduled_days, learning_steps, reps, lapses, state, last_review, learned_at, suspended)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    card.grammar_id, card.level, card.due, card.stability, card.difficulty, card.elapsed_days, card.scheduled_days,
    card.learning_steps, card.reps, card.lapses, card.state, card.last_review, card.learned_at, card.suspended,
  );
  return { db, card };
}

describe('saveReview / undoReview', () => {
  it('keeps a pause made after the card was read', async () => {
    const { db, card } = await seeded();
    // The session read `card` earlier; the point was paused since.
    await setSuspended(db, card.grammar_id, true);
    const graded = gradeCard({ card, correct: true, now: NOW, exampleId: 'ex1', answer: 'です' });
    const logId = await saveReview(db, graded.card, graded.log, true);
    expect(logId).toBeGreaterThan(0);
    const after = await getCard(db, card.grammar_id);
    expect(after).toMatchObject({ suspended: 1, learned_at: card.learned_at, due: graded.card.due, reps: graded.card.reps });

    const restored = await undoReview(db, logId);
    expect(restored).toMatchObject({ suspended: 1, due: card.due, reps: card.reps });
    expect(await getCard(db, card.grammar_id)).toMatchObject({ suspended: 1, due: card.due });
  });

  it('saves nothing for a point reset since the card was read', async () => {
    const { db, card } = await seeded();
    await resetPoint(db, card.grammar_id);
    const graded = gradeCard({ card, correct: false, now: NOW, exampleId: 'ex1', answer: 'だ' });
    expect(await saveReview(db, graded.card, graded.log, false)).toBe(0);
    expect(await getCard(db, card.grammar_id)).toBeNull();
    expect(await db.getAllAsync('SELECT * FROM review_logs')).toEqual([]);
    expect(await db.getAllAsync('SELECT * FROM example_seen')).toEqual([]);
  });
});
