import { curriculum } from '@/content/loader';
import { parseMistake, splitExplanation, splitStructure } from '@/content/lessonLayout';

describe('splitStructure', () => {
  test('labelled forms become table rows, the rest stay formula lines', () => {
    const { formula, forms } = splitStructure(['Verb (ます-stem) + たい', 'Polite: 〜たいです', 'Negative: 〜たくない(です)']);
    expect(formula).toEqual(['Verb (ます-stem) + たい']);
    expect(forms).toEqual([
      { label: 'Polite', form: '〜たいです' },
      { label: 'Negative', form: '〜たくない(です)' },
    ]);
  });

  test('a line with a + is never a labelled form', () => {
    expect(splitStructure(['Noun + に越したことはない']).forms).toEqual([]);
  });
});

describe('parseMistake', () => {
  test('splits "what: bad ✗ → good."', () => {
    expect(parseMistake('Using the dictionary form: 行くたい ✗ → 行きたい.')).toEqual({ bad: '行くたい', good: '行きたい', note: 'Using the dictionary form' });
  });

  test('keeps the note after a dash when there is no right form', () => {
    expect(parseMistake('Adding だ: 行きたいだ ✗ — like any い-adjective it doesn’t take だ.')).toEqual({
      bad: '行きたいだ',
      note: 'Adding だ — like any い-adjective it doesn’t take だ',
    });
  });

  test('moves a trailing aside into the note', () => {
    expect(parseMistake('Mixing up ちゃう and じゃう: 読んちゃった ✗ → 読んじゃった (from 読んで).')).toEqual({
      bad: '読んちゃった',
      good: '読んじゃった',
      note: 'Mixing up ちゃう and じゃう — from 読んで',
    });
  });

  test('leaves lines it cannot split whole', () => {
    expect(parseMistake('Confusing it with までに (by).')).toEqual({ note: 'Confusing it with までに (by).' });
    expect(parseMistake('Using たがる about yourself ✗.')).toEqual({ note: 'Using たがる about yourself ✗.' });
    expect(parseMistake('来って ✗, くて ✗ → 来て (きて).')).toEqual({ note: '来って ✗, くて ✗ → 来て (きて).' });
  });

  test('every split mistake in the curriculum keeps its Japanese', () => {
    for (const p of curriculum) {
      for (const line of p.common_mistakes) {
        const m = parseMistake(line);
        if (!m.bad) {
          expect(m.note).toBe(line);
          continue;
        }
        expect(line).toContain(m.bad);
        if (m.good) expect(line).toContain(m.good);
      }
    }
  });
});

test('splitExplanation shows the first paragraph and folds the rest', () => {
  expect(splitExplanation('One.\n\nTwo.\n\n  \n\nThree.')).toEqual({ lead: 'One.', more: ['Two.', 'Three.'] });
});
