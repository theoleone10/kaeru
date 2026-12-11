import test from 'node:test';
import assert from 'node:assert/strict';
import { checkFile } from '../scripts/validate_learner_eval';

const POINT = 'n5-ga-but';

function goodRows() {
  return [
    { id: 'L-n5-ga-but-0-ok', point_id: POINT, prompt: 0, text: '駅は近いですが、人が多いです。', label: 'correct', error_type: null },
    { id: 'L-n5-ga-but-0-bad', point_id: POINT, prompt: 0, text: '駅は近いですが、人が多いでした。', label: 'incorrect', error_type: 'ungrammatical', note: 'tense mismatch' },
    { id: 'L-n5-ga-but-1-ok', point_id: POINT, prompt: 1, text: '日本語は難しいですが、楽しいです。', label: 'correct', error_type: null },
    { id: 'L-n5-ga-but-1-bad', point_id: POINT, prompt: 1, text: '日本語は難しいですが、楽しいでした。', label: 'incorrect', error_type: 'ungrammatical', note: 'wrong i-adjective past' },
    { id: 'L-n5-ga-but-2-ok', point_id: POINT, prompt: 2, text: 'すみませんが、トイレはどこですか。', label: 'correct', error_type: null },
    { id: 'L-n5-ga-but-2-bad', point_id: POINT, prompt: 2, text: 'すみませんが、トイレがどこですか。', label: 'incorrect', error_type: 'particle', note: 'ga instead of wa' },
  ];
}

test('good 6-row learner eval file passes', () => {
  assert.deepEqual(checkFile(goodRows(), POINT), []);
});

test('wrong id is reported', () => {
  const rows = goodRows();
  rows[0].id = 'L-n5-ga-but-0-wrong';
  const problems = checkFile(rows, POINT);
  assert.ok(problems.some((m) => m.includes('L-n5-ga-but-0-wrong') && m.includes('L-n5-ga-but-0-ok')), String(problems));
});

test('twin too far from its correct sentence is reported', () => {
  const rows = goodRows();
  rows[1].text = '先週水族館へ行きましたが、雨が強かったです。';
  const problems = checkFile(rows, POINT);
  assert.ok(problems.some((m) => m.includes('L-n5-ga-but-0-bad') && m.includes('distance')), String(problems));
});

test('missing twin is reported by its expected id', () => {
  const rows = goodRows().filter((r) => r.id !== 'L-n5-ga-but-1-bad');
  const problems = checkFile(rows, POINT);
  assert.ok(problems.some((m) => m.includes('L-n5-ga-but-1-bad') && m.includes('missing')), String(problems));
});

test('precheck failure is reported', () => {
  const rows = goodRows();
  rows[0].text = 'この店は高いです。';
  const problems = checkFile(rows, POINT);
  assert.ok(problems.some((m) => m.includes('L-n5-ga-but-0-ok') && m.includes('precheck')), String(problems));
});
