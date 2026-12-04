import test from 'node:test';
import assert from 'node:assert/strict';
import { byHash, fairSample } from '../src/lib';

test('a rare point keeps all its rows even after big pools were capped by hash', () => {
  const pool = (pt: string, size: number, cap: number) =>
    Array.from({ length: size }, (_, i) => ({ id: `${pt}${i}`, point_id: pt })).sort(byHash((r) => r.id)).slice(0, cap);
  const got = fairSample([...pool('big', 5000, 400), ...pool('mid', 400, 400), ...pool('rare', 20, 20)], 220);
  const n = (pt: string) => got.filter((r) => r.point_id === pt).length;
  assert.deepEqual([n('big'), n('mid'), n('rare')], [100, 100, 20]);
});
