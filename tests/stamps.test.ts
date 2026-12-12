import { curriculum } from '@/content/loader';
import { State, type StoredCard } from '@/srs/scheduler';
import { goldSince, recentStamps, stampBook, stampCode, stampState, stampTitle } from '@/stamps/stamps';

const at = (d: number, h = 12) => +new Date(2026, 10, d, h);

function card(over: Partial<StoredCard> = {}): StoredCard {
  return {
    grammar_id: curriculum[0].id,
    level: curriculum[0].level,
    due: at(20),
    stability: 12,
    difficulty: 5,
    elapsed_days: 0,
    scheduled_days: 9,
    learning_steps: 0,
    reps: 4,
    lapses: 0,
    state: State.Review,
    last_review: at(4),
    learned_at: at(2),
    suspended: 0,
    ...over,
  };
}

const log = (c: StoredCard, t: number, answer = 'x') => ({ prev_card: JSON.stringify(c), reviewed_at: t, answer });

describe('stampState', () => {
  const now = at(10);
  it('is ahead with no card', () => expect(stampState(undefined, now)).toBe('ahead'));
  it('is stamped once learned', () => expect(stampState(card(), now)).toBe('stamped'));
  it('turns gold when mastered', () => expect(stampState(card({ scheduled_days: 30 }), now)).toBe('gold'));
  it('fades when due, even if mastered', () => expect(stampState(card({ scheduled_days: 30, due: at(9) }), now)).toBe('fading'));
  it('never fades while out of reviews', () => expect(stampState(card({ due: at(9), suspended: 1 }), now)).toBe('stamped'));
});

describe('stampBook', () => {
  const level = curriculum[0].level;
  const inLevel = curriculum.filter((p) => p.level === level);
  const now = at(10);

  it('counts stamps, gold and fading on one line', () => {
    const cards = new Map<string, StoredCard>([
      [inLevel[0].id, card({ grammar_id: inLevel[0].id, scheduled_days: 30 })],
      [inLevel[1].id, card({ grammar_id: inLevel[1].id, due: at(9) })],
      [inLevel[2].id, card({ grammar_id: inLevel[2].id })],
    ]);
    const book = stampBook(level, cards, now);
    expect(book.total).toBe(inLevel.length);
    expect(book.stamped).toBe(3);
    expect(book.gold).toBe(1);
    expect(book.fading).toBe(1);
    expect(book.complete).toBe(false);
    expect(book.units[0].entries[3].state).toBe('ahead');
  });

  it('is complete once every stop is stamped, skipped ones included', () => {
    const cards = new Map(inLevel.map((p) => [p.id, card({ grammar_id: p.id, learned_at: 0, suspended: 1 })] as const));
    const book = stampBook(level, cards, now);
    expect(book.complete).toBe(true);
    expect(book.units[0].entries[0].stampedAt).toBeNull();
  });

  it('prints the line and stop number', () => {
    expect(stampCode(stampBook(level, new Map(), now).units[0].entries[4].station)).toBe(`${level} 5`);
  });
});

describe('recentStamps', () => {
  it('puts the newest first and leaves out stops skipped as known', () => {
    const [a, b, c] = curriculum;
    const cards = [card({ grammar_id: a.id, learned_at: at(2) }), card({ grammar_id: b.id, learned_at: at(5) }), card({ grammar_id: c.id, learned_at: 0 })];
    expect(recentStamps(cards, at(10)).map((e) => e.station.point.id)).toEqual([b.id, a.id]);
  });
});

describe('goldSince', () => {
  const learning = card({ state: State.Learning, scheduled_days: 0 });
  const review = card({ scheduled_days: 9 });
  const mastered = card({ scheduled_days: 30 });

  it('finds the review that made it gold, not counting the quiz', () => {
    // quiz (→ learning), review (→ review), review (→ mastered), review (→ mastered)
    const logs = [log(card({ state: State.New }), at(2), 'quiz'), log(learning, at(4)), log(review, at(9)), log(mastered, at(20))];
    expect(goldSince(logs, mastered)).toEqual({ at: at(9), reviews: 2 });
  });

  it('starts again after a lapse', () => {
    const logs = [log(card({ state: State.New }), at(2), 'quiz'), log(review, at(4)), log(mastered, at(9)), log(learning, at(20)), log(review, at(22))];
    expect(goldSince(logs, mastered)).toEqual({ at: at(22), reviews: 4 });
  });

  it('is null when not mastered or never reviewed', () => {
    expect(goldSince([log(learning, at(2))], review)).toBeNull();
    expect(goldSince([], mastered)).toBeNull();
  });
});

describe('stampTitle', () => {
  it.each([
    ['〜ながら', '〜ながら'],
    ['あまり／全然 + negative', 'あまり'],
    ['ごろ／ぐらい', 'ごろ'],
    ['〜中 (ちゅう／じゅう)', '〜中'],
    ['Embedded questions (〜か)', '〜か'],
    ['Potential form (〜られる／〜える)', '〜られる'],
    ['て-form: す → して', 'す → して'],
    ['〜をおいて(ほかに)〜ない', '〜をおいて(ほかに)〜ない'],
    ['〜はともかく(として)／〜はさておき', '〜はともかく(として)'],
  ])('%s → %s', (title, short) => expect(stampTitle(title)).toBe(short));

  it('gives every stop a name', () => {
    for (const p of curriculum) expect(stampTitle(p.title).length).toBeGreaterThan(0);
  });
});
