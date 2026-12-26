import test from 'node:test';
import assert from 'node:assert/strict';
import { Flight, variants, scales } from '../src/flight.js';
import { exampleShow, emptyShow, validateShow, parseShow, pads, scheduleShow } from '../src/show.js';

const hz = 120;
const cue = (tick, fields = {}) => ({ tick, type: 0, size: 2, pad: 0, x: 5, y: 16, salvo: false, ...fields });
const show = (...events) => ({ version: 1, wind: 1, damage: true, seed: 1641, events });

function play(data, fps) {
  const starts = [], bursts = [];
  function record(r) {
    return { tick: flight.tick, id: r.id, seed: r.seed, type: r.type, shape: r.variant.shape,
      size: r.size, origin: r.origin.toArray(), target: r.target.toArray(), wind: r.wind };
  }
  const flight = new Flight({
    seed: 42, wind: () => data.wind,
    onLaunch(r) {
      assert.deepEqual(r.pos, r.origin);
      assert.equal(r.startTick, flight.tick);
      starts.push(record(r));
    },
    onBurst(r) {
      assert.deepEqual(r.pos, r.target);
      assert.ok(Math.abs(flight.tick - r.startTick - hz * r.variant.flight) <= 1);
      bursts.push(record(r));
    },
  });
  flight.reset();
  scheduleShow(flight, data);
  while (flight.active.length + flight.pending.length) {
    assert.ok(flight.time < 190, 'Show did not finish');
    flight.advance(1 / fps);
  }
  assert.equal(starts.length, data.events.reduce((n, e) => n + (e.salvo ? 5 : 1), 0));
  assert.equal(bursts.length, starts.length);
  assert.equal(new Set(bursts.map(e => e.id)).size, starts.length);
  return { starts, bursts };
}

test('Example has three launch sites, simultaneous starts, a pause and reproducible bursts after load', () => {
  const original = exampleShow();
  const saved = JSON.stringify(original);
  const reference = play(original, 120);
  const { starts } = reference;
  assert.ok(starts.length >= 30);
  assert.equal(pads.length, 3);
  assert.equal(new Set(starts.map(e => e.origin.join(','))).size, 3);
  for (const pad of pads) {
    assert.ok(pad.name && starts.some(e => e.origin[0] === pad.x && e.origin[2] === pad.z));
  }
  assert.ok(starts.some((e, i) => i && e.tick === starts[i - 1].tick));
  assert.ok(starts.some((e, i) => i && e.tick - starts[i - 1].tick >= 2 * hz));
  for (const fps of [30, 59, 144]) assert.deepEqual(play(parseShow(saved), fps), reference);
  assert.equal(JSON.stringify(original), saved, 'Playback changed the editor data');
});

test('Serialization keeps independent copies, input order and settings, scheduling respects ticks and seed', () => {
  const data = { ...show(cue(121, { type: 11, pad: 2, size: 3, x: -8, y: 12 }), cue(0), cue(37, { pad: 1 })),
    damage: false, wind: -1, seed: 4294967295 };
  const expected = structuredClone(data);
  const copy = validateShow(data);
  assert.deepEqual(copy, expected);
  copy.events[0].x = 0;
  copy.events.pop();
  assert.deepEqual(data, expected);
  const loaded = parseShow(JSON.stringify(data));
  assert.deepEqual(loaded, expected);
  const { starts } = play(loaded, 30);
  assert.deepEqual(starts.map(e => e.tick), [0, 37, 121]);
  for (const e of starts) {
    const event = data.events.find(c => c.tick === e.tick);
    assert.deepEqual([e.type, e.size, ...e.target.slice(0, 2)], [event.type, event.size, event.x, event.y]);
    assert.deepEqual([e.origin[0], e.origin[2]], [pads[event.pad].x, pads[event.pad].z]);
    assert.equal(e.wind, -1);
  }
  assert.notDeepEqual(play({ ...loaded, seed: 0 }, 30).starts.map(e => e.seed), starts.map(e => e.seed));
  assert.deepEqual(loaded, expected);
});

test('Empty shows and inclusive timeline, target, type and seed limits survive validation', () => {
  const blank = emptyShow();
  assert.deepEqual(blank.events, []);
  assert.deepEqual(play(blank, 60), { starts: [], bursts: [] });
  const data = { ...show(cue(0, { x: -24, y: 3, size: 0 }),
    cue(180 * hz, { x: 24, y: 27, type: variants.length - 1, size: scales.length - 1, pad: 2 })),
    seed: 0, wind: 0 };
  assert.deepEqual(validateShow(data), data);
  assert.deepEqual(parseShow(JSON.stringify(data)), data);
});

test('Bad files, unknown versions and invalid fields are rejected without changing the source', () => {
  for (const text of ['', '{', '[1,2]', 'null', '{"version":1,"events":[']) {
    assert.throws(() => parseShow(text), Error);
  }
  const bad = [
    null, {}, { ...show(), version: 2 }, { ...show(), version: '1' }, { ...show(), damage: 1 },
    { ...show(), wind: 2 }, { ...show(), seed: -1 }, { ...show(), seed: 2 ** 32 },
    { ...show(), seed: .5 }, { ...show(), events: {} }, show(null), show({}),
  ];
  for (const patch of [
    { tick: -1 }, { tick: .5 }, { tick: 180 * hz + 1 }, { tick: '1' },
    { type: -1 }, { type: variants.length }, { type: 1.5 }, { size: -1 }, { size: scales.length },
    { pad: -1 }, { pad: pads.length }, { pad: .5 }, { salvo: 'false' },
    { x: -25 }, { x: 25 }, { x: NaN }, { y: Infinity }, { y: 2 }, { y: 28 },
  ]) bad.push(show(cue(0), cue(12, patch)));
  for (const data of bad) {
    const saved = JSON.stringify(data);
    assert.throws(() => validateShow(data), Error, saved);
    assert.throws(() => parseShow(saved), Error, saved);
    assert.equal(JSON.stringify(data), saved);
  }
});

test('Concurrent limit counts overlapping lifetimes and all five members of each salvo', () => {
  const forty = Array.from({ length: 40 }, () => cue(0));
  const spaced = show(...forty, ...forty.map(() => cue(10 * hz)));
  assert.equal(play(validateShow(spaced), 60).starts.length, 80);
  const salvos = Array.from({ length: 8 }, () => cue(0, { salvo: true }));
  assert.equal(play(validateShow(show(...salvos)), 60).starts.length, 40);
  for (const events of [forty, salvos]) {
    const over = show(cue(hz), ...events);
    assert.throws(() => validateShow(over), Error);
    assert.throws(() => parseShow(JSON.stringify(over)), Error);
  }
});
