import test from 'node:test';
import assert from 'node:assert/strict';
import { dedupe, splitGroups, groupKey } from '../src/lib';

test('dedupe drops exact and near duplicates within a point only', () => {
  const long = '昨日友達と一緒に新しいレストランへ行って、とてもおいしい料理を食べました。';
  const rows = [
    { text: long, point_id: 'a' },
    { text: long, point_id: 'a' },                  // exact
    { text: long + 'ね', point_id: 'a' },          // near: one extra character
    { text: 'まったく違う短い文です。', point_id: 'a' },
    { text: long, point_id: 'b' },                  // same text, other point: kept
  ];
  const { kept, dropped } = dedupe(rows, 0.9, 5);
  assert.equal(dropped, 2);
  assert.equal(kept.length, 3);
});

test('a positive, its kana copy and its corruptions never land in different splits', () => {
  const rows: { id: string; source_id: string; level: string }[] = [];
  for (let i = 0; i < 300; i++) {
    const pos = `k-${i}`;
    const level = i % 2 ? 'N5' : 'N2';
    rows.push({ id: pos, source_id: pos, level }, { id: `kana-${i}`, source_id: pos, level });
    for (let j = 0; j < 3; j++) rows.push({ id: `c-${i}-${j}`, source_id: pos, level });
    // one Tatoeba sentence matched to two points: two positives, one group
    rows.push({ id: `t${i}#p1`, source_id: `t${i}#p1`, level }, { id: `t${i}#p2`, source_id: `t${i}#p2`, level });
  }
  const val = splitGroups(rows, 0.1);
  const side = new Map<string, boolean>();
  for (const r of rows) {
    const k = groupKey(r);
    assert.equal(side.has(k) ? side.get(k) : val.has(r), val.has(r), `group ${k} split`);
    side.set(k, val.has(r));
  }
  assert.ok(val.size > rows.length * 0.07 && val.size < rows.length * 0.15, `val size ${val.size}`);
  for (const level of ['N5', 'N2']) assert.ok(rows.some((r) => r.level === level && val.has(r)), `${level} in val`);
});
