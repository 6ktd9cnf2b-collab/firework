import test from 'node:test';
import assert from 'node:assert/strict';
import { distribution, verdict } from '../src/metrics.js';

test('Nearest-rank percentiles and missing GPU values', () => {
  assert.deepEqual(distribution(Array.from({length:100}, (_,i)=>100-i)),{median:50,p95:95,p99:99});
  assert.equal(distribution([]),null);
});
test('Frame overruns are failures, exact thresholds pass', () => {
  assert.ok(verdict({p95:16.7,p99:33.3}).passed);
  assert.deepEqual(verdict(distribution(Array(50).fill(38))).failures,['p95','p99']);
});
