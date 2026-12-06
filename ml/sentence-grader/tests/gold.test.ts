import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, readGrade, recheckReasons, sameSentence, toCsv, type GoldKey } from '../src/gold';

const blank = { verdict: '', error_type: '', natural: '', comment: '' };
const key = (label: GoldKey['label']): GoldKey =>
  ({ sheet_id: 'a1', part: 'pipeline', kind: 'C3', point_id: 'n5-desu', text: '学生です。', label, error_type: null });

test('CSV round-trips quotes, commas, newlines and Japanese, and defuses formulas', () => {
  const rows = [['id', 'sentence'], ['x', '「はい」, "そう"と言った。\n次'], ['y', '=1+1']];
  const back = parseCsv(toCsv(rows));
  assert.deepEqual(back.slice(0, 2), rows.slice(0, 2));
  assert.equal(back[2][1], "'=1+1");
});

test('parses a Sheets export with LF line ends and no BOM', () => {
  assert.deepEqual(parseCsv('id,verdict\na1,correct\n\n'), [['id', 'verdict'], ['a1', 'correct']]);
});

test('reads a grade and rejects incomplete or inconsistent ones', () => {
  assert.deepEqual(readGrade({ ...blank, verdict: 'Incorrect', error_type: 'particle', natural: '2' }),
    { verdict: 'incorrect', error_type: 'particle', natural: 2, comment: '' });
  assert.equal(readGrade(blank), 'not graded');
  assert.equal(readGrade({ ...blank, comment: '分からない' }), 'filled in but no verdict');
  assert.equal(readGrade({ ...blank, verdict: 'incorrect' }), 'incorrect without an error_type');
  assert.equal(readGrade({ ...blank, verdict: 'correct', error_type: 'meaning' }), 'correct with an error_type');
  assert.match(readGrade({ ...blank, verdict: 'incorrect', error_type: 'typo' }) as string, /not one of/);
  assert.match(readGrade({ ...blank, verdict: 'correct', natural: '5' }) as string, /not 1, 2 or 3/);
});

test('flags rows to recheck: unsure, unnatural but correct, or against the pipeline label', () => {
  const g = (o: object) => ({ verdict: 'correct' as const, error_type: null, natural: 3, comment: '', ...o });
  assert.deepEqual(recheckReasons(key('correct'), g({})), []);
  assert.deepEqual(recheckReasons(key('correct'), g({ comment: 'ちょっと微妙' })), ['grader unsure']);
  assert.deepEqual(recheckReasons(key('correct'), g({ natural: 1 })), ['correct but marked unnatural']);
  assert.deepEqual(recheckReasons(key('incorrect'), g({})), ['disagrees with the pipeline label']);
  assert.deepEqual(recheckReasons(key(null), g({})), []); // learner sentences have no label to disagree with
});

test("matches a sentence read back from Sheets, with or without the ' added before = + - @", () => {
  assert.ok(sameSentence(' 学生です。 ', '学生です。'));
  assert.ok(sameSentence("'=です", '=です'));
  assert.ok(sameSentence('=です', '=です'));
  assert.ok(!sameSentence("'学生です。", '学生です。'));
});
