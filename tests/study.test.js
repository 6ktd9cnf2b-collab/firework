import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../tools/study.mjs';

// Synthetic unit-test fixtures only. No human playtest results are stored here.
const mock = (changes = {}) => ({
  version: 1, phase: 'first', firstLaunch: 12, variant: 25, size: 33, damage: 51,
  collapse: 60, reset: 74, show: 200, large: 48, assisted: false, help: '',
  repeats: 1, fun: 4, clarity: 3, favorite: 'TEST-Lieblingsmoment', friction: 'TEST-Hindernis',
  category: 'none', ...changes,
});

test('Synthetic sample: no verdict for empty, incomplete or follow-up-only groups', () => {
  const empty = summarize([]);
  assert.equal(empty.sample.missingFirst, 5);
  assert.equal(empty.first.funMedian, null);
  assert.deepEqual(empty.first.topProblems, []);
  const reports = Array.from({ length: 4 }, () => mock());
  const partial = summarize([...reports, mock({ phase: 'followup', fun: 1 })]);
  assert.equal(partial.sample.status, 'unvollständig');
  assert.equal(partial.sample.missingFirst, 1);
  assert.equal(partial.sample.timingTargetMet, null);
  assert.equal(partial.sample.funTargetMet, null);
  assert.equal(partial.first.funMedian, 4);
  assert.equal(partial.followup.funMedian, 1);
  assert.equal(summarize([mock({ phase: 'followup' })]).sample.missingFirst, 5);
});

test('Synthetic sample: timing must hold for the same people, with inclusive 30 s and 180 s limits', () => {
  const reports = [mock({ firstLaunch: 30, reset: 180 }), mock(), mock(), mock({ assisted: true }),
    mock({ variant: 180.01 })];
  const { first, sample } = summarize(reports);
  assert.equal(first.startedIn30, 4);
  assert.equal(first.completedIn180, 4);
  assert.equal(first.both, 3);
  assert.equal(sample.timingTargetMet, false);
  assert.equal(sample.funTargetMet, true);
  reports[4] = mock({ size: 180 });
  assert.equal(summarize(reports).sample.timingTargetMet, true);
  assert.equal(summarize([mock({ firstLaunch: 30.001 })]).first.startedIn30, 0);
});

test('Synthetic sample: null timings are missing observations and even medians use the middle pair', () => {
  const result = summarize([mock({ firstLaunch: 0, fun: 1, clarity: 5, repeats: 2 }),
    mock({ firstLaunch: null, damage: null, reset: null, collapse: null, fun: 4, clarity: 2 })]);
  assert.deepEqual(result.first.tasks.firstLaunch, { count: 1, medianSeconds: 0 });
  assert.equal(result.first.both, 1);
  assert.equal(result.first.funMedian, 2.5);
  assert.equal(result.first.clarityMedian, 3.5);
  assert.equal(result.first.repeats, 3);
  assert.equal(summarize(Array(5).fill(mock({ fun: 3 }))).sample.funTargetMet, false);
});

test('Synthetic sample: rank two reported difficulties per phase without leaking raw comments or names', () => {
  const reports = ['editor', 'size', 'editor', 'other', 'size', 'editor', 'none'].map(category =>
    mock({ category, help: 'TEST-private', name: 'TEST-identity' }));
  reports.push(mock({ phase: 'followup', category: 'reset', reset: null }));
  const result = summarize(reports);
  assert.deepEqual(result.first.topProblems.map(p => [p.category, p.count]), [['editor', 3], ['size', 2]]);
  assert.ok(result.first.topProblems.every(p => p.example.length > 0));
  assert.equal(result.followup.topProblems.length, 1);
  assert.match(result.followup.topProblems[0].example, /nicht erfasst/);
  assert.equal(result.followup.problemCounts.editor, 0);
  assert.doesNotMatch(JSON.stringify(result), /TEST-/);
});

test('Synthetic sample: reject malformed data without disclosing any submitted content', () => {
  for (const changes of [{ version: 2 }, { phase: 'TEST-secret' }, { firstLaunch: -1 }, { large: NaN },
    { reset: 40 }, { damage: null }, { repeats: .5 }, { assisted: 1 }, { fun: 6 }, { clarity: 0 },
    { category: 'constructor' }, { friction: null }]) {
    assert.throws(() => summarize([mock(changes)]), { message: 'Ungültiger Spieltestbericht.' });
  }
});
