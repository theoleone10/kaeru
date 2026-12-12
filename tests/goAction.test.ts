import { cardsGo, lineGo, nextCard, type GoState } from '@/daily/goAction';

const state = (over: Partial<GoState> = {}): GoState => ({
  kanaNext: null,
  kanaToday: false,
  nextStop: { title: '〜ながら' },
  learnToday: true,
  grammarDue: 14,
  cardsDue: 42,
  cardsNewLeft: 30,
  decks: 2,
  ...over,
});

describe('Go on the Line', () => {
  it("learns today's new stop first", () => {
    expect(lineGo(state())).toMatchObject({ kind: 'learn', verb: 'Learn', detail: null, label: 'Learn 〜ながら' });
  });

  it('switches to reviews once the stop is learned', () => {
    expect(lineGo(state({ learnToday: false }))).toMatchObject({ kind: 'review', detail: '14' });
  });

  it('moves on to cards when grammar is done for today', () => {
    expect(lineGo(state({ learnToday: false, grammarDue: 0 }))).toMatchObject({ kind: 'cards', detail: '42' });
  });

  it('offers a new lesson when everything is done', () => {
    expect(lineGo(state({ learnToday: false, grammarDue: 0, cardsDue: 0 }))).toMatchObject({ kind: 'more', verb: 'New lesson', detail: null });
  });

  it('opens study time when the whole curriculum is learned and nothing is due', () => {
    expect(lineGo(state({ nextStop: null, learnToday: false, grammarDue: 0, cardsDue: 0 })).kind).toBe('time');
  });

  it('puts an unfinished kana course before grammar', () => {
    expect(lineGo(state({ kanaNext: { title: 'Vowels' } }))).toMatchObject({ kind: 'kana', verb: 'Learn', detail: null });
  });

  it('goes on to grammar once a kana lesson is passed today, so the day can be done', () => {
    expect(lineGo(state({ kanaNext: { title: 'Vowels' }, kanaToday: true }))).toMatchObject({ kind: 'learn', label: 'Learn 〜ながら' });
    expect(lineGo(state({ kanaNext: { title: 'Vowels' }, kanaToday: true, learnToday: false })).kind).toBe('review');
  });

  it('comes back to kana before an extra grammar lesson', () => {
    expect(lineGo(state({ kanaNext: { title: 'K row' }, kanaToday: true, learnToday: false, grammarDue: 0, cardsDue: 0 }))).toMatchObject({ kind: 'kana', label: 'Learn K row' });
  });

  it('skips the lesson when every stop is learned', () => {
    expect(lineGo(state({ nextStop: null })).kind).toBe('review');
  });
});

describe('Go on Cards', () => {
  it('studies every due card across the decks', () => {
    expect(cardsGo(state())).toMatchObject({ kind: 'cards', verb: 'Study', detail: '42' });
  });

  it('studies cards even before the day’s grammar', () => {
    expect(cardsGo(state({ learnToday: true })).kind).toBe('cards');
  });

  it('adds a deck when there are none', () => {
    expect(cardsGo(state({ decks: 0, cardsDue: 0 })).kind).toBe('addDeck');
  });

  it('offers 10 extra new cards once every due card is done', () => {
    expect(cardsGo(state({ cardsDue: 0 }))).toMatchObject({ kind: 'extraCards', verb: '10 extra', detail: null });
  });

  it('falls back to the Line when no cards are due and no new cards are left', () => {
    expect(cardsGo(state({ cardsDue: 0, cardsNewLeft: 0 })).kind).toBe('learn');
  });
});

describe('the next-stop card', () => {
  it('offers reviews first beside the new stop', () => {
    expect(nextCard({ ...state(), learnedTodayTitle: null })).toEqual({ kind: 'stop', title: '〜ながら', reviewsFirst: 14 });
  });

  it('says what was learned and what is next', () => {
    expect(nextCard({ ...state({ learnToday: false }), learnedTodayTitle: '〜ながら' })).toEqual({ kind: 'reviews', learned: '〜ながら', count: 14 });
  });

  it('follows Go through kana: first today, then after grammar', () => {
    const kana = { kanaNext: { title: 'Vowels' }, learnedTodayTitle: null };
    expect(nextCard({ ...state(), ...kana })).toEqual({ kind: 'kana', title: 'Vowels' });
    expect(nextCard({ ...state({ kanaToday: true }), ...kana }).kind).toBe('stop');
    expect(nextCard({ ...state({ kanaToday: true, learnToday: false, grammarDue: 0, cardsDue: 0 }), ...kana })).toEqual({ kind: 'kana', title: 'Vowels' });
  });

  it('says grammar is done and how many cards are left', () => {
    expect(nextCard({ ...state({ learnToday: false, grammarDue: 0 }), learnedTodayTitle: null })).toEqual({ kind: 'grammarDone', cardsDue: 42 });
  });
});

describe('dailyPlan with the kana course', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { dailyPlan } = require('../src/daily/plan');
  const base = { newGoal: 1, learnedToday: 0, unlearned: 421, nextTitles: ['です'], grammarCards: 0, grammarDue: 0, grammarReviewedToday: 0, decks: 0, cardsDue: 0, cardsReviewedToday: 0, timeGoals: [] };
  it('counts a kana lesson passed today as the day goal', () => {
    expect(dailyPlan(base).goalMet).toBe(false);
    expect(dailyPlan({ ...base, kanaPassedToday: true }).goalMet).toBe(true);
  });
});
