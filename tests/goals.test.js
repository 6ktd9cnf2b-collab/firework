import test from 'node:test';
import assert from 'node:assert/strict';
import { attempt, goals } from '../src/goals.js';

const rocket = (id, shape = 'willow') => ({ id, variant: { shape } });

test('Shot budgets are atomic, including salvos, and each attempt starts fresh', () => {
  assert.deepEqual(goals.map(g => [g.name, g.budget]), [['Gleichklang', 5], ['Farbenmeer', 8], ['Domino', 2]]);
  for (const [i, goal] of goals.entries()) {
    const run = attempt(i);
    for (const n of [0, -1, 1.5, NaN, goal.budget + 1]) assert.equal(run.reserve(n), false);
    assert.equal(run.used, 0);
    assert.ok(run.reserve(goal.budget));
    assert.equal(run.reserve(1), false);
    assert.equal(run.used, goal.budget);
    const fresh = attempt(i);
    assert.equal(fresh.used, 0);
    assert.equal(fresh.won, false);
    assert.match(fresh.progress, /^0/);
  }
});

test('Gleichklang counts unique bursts in a sliding, inclusive 30-tick interval', () => {
  const run = attempt(0);
  assert.ok(run.reserve(5));
  run.burst(rocket(1), 0);
  run.burst(rocket(2), 15);
  run.burst(rocket(2), 20);
  run.burst(rocket(3), 31);
  assert.equal(run.won, false);
  assert.match(run.progress, /^2/);
  assert.match(run.summary, /schnell/);
  run.burst(rocket(4), 45);
  assert.equal(run.won, true);
  run.burst(rocket(5), 500);
  assert.equal(run.won, true);
  assert.equal(attempt(0).won, false);
});

test('Gleichklang reports the best near miss even if the last burst is isolated', () => {
  const run = attempt(0);
  run.reserve(5);
  [12, 27, 43, 74, 105].forEach((tick, id) => run.burst(rocket(id), tick));
  assert.equal(run.won, false);
  assert.match(run.progress, /^2/);
});

test('Farbenmeer deduplicates rocket IDs and shapes, and names the missing family', () => {
  const run = attempt(1);
  run.reserve(7);
  ['sphere', 'willow', 'comet', 'spiral', 'cascade', 'sphere', 'willow']
    .forEach((shape, id) => run.burst(rocket(id, shape), id * 20));
  run.reserve(1);
  run.burst(rocket(0, 'ring'), 156);
  assert.equal(run.won, false);
  assert.match(run.progress, /^5/);
  assert.match(run.summary, /Ring/);
  assert.doesNotMatch(run.summary, /Kugel/);
  run.burst(rocket(7, 'ring'), 170);
  assert.equal(run.won, true);
  assert.match(run.summary, /alle sechs/);
});

test('Domino counts unique direct and indirect hits, including delayed reactions after the final shot', () => {
  const run = attempt(2);
  assert.equal(run.reserve(5), false);
  assert.ok(run.reserve(2));
  for (const id of ['lamp-0', 'tree-1', 'glass-2', 'glass-3', 'sign-4']) {
    run.impact({ id, source: 'burst' });
    run.impact({ id, source: 'hall-7' });
  }
  run.burst(rocket(0), 0);
  assert.equal(run.won, false);
  assert.match(run.progress, /^5/);
  assert.match(run.summary, /Trümmer/);
  run.impact({ id: 'glass-5', source: 'lamp-0' });
  assert.equal(run.won, true);
  const retry = attempt(2);
  assert.ok(retry.reserve(1));
  retry.impact({ id: 'glass-5' });
  assert.match(retry.progress, /^1/);
  assert.equal(retry.won, false);
});
