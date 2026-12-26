import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Flight, flightPoint, variants } from '../src/flight.js';

test('Trajectory bends in gravity and crosswind, then reaches the preview point exactly', () => {
  const target = new Vector3(4, 17, -1);
  const r = new Flight().launch({ target });
  target.set(1, 2, 3);
  assert.deepEqual(r.pos, new Vector3(-8, .24, 2.8));
  const mid = flightPoint(r, r.variant.flight / 2);
  const straight = r.pos.clone().lerp(r.target, .5);
  assert.ok(mid.y > straight.y && mid.x < straight.x && mid.z > straight.z);
  assert.deepEqual(flightPoint(r, r.variant.flight), new Vector3(4, 17, -1));
});

function run(fps, seed = 1641) {
  const events = [];
  let steps = 0;
  const f = new Flight({
    seed,
    onStep(dt) { assert.equal(dt, 1 / 120); steps++; },
    onBurst(r) {
      assert.ok(r.opened && r.age >= r.variant.flight && r.age - r.variant.flight < 1 / 120);
      assert.deepEqual(r.pos, r.target);
      events.push([r.id, r.variant.id, r.size, r.seed, r.pos.toArray(), f.time]);
    },
  });
  f.launch({ type: 0, size: 0 });
  f.launch({ type: 1, size: 2, target: new Vector3(-2, 13, 1), delay: .22 });
  for (let i = 0; i < fps * 6; i++) f.advance(1 / fps);
  assert.equal(steps, 720);
  assert.equal(events.length, 2);
  assert.deepEqual(events.map(e => e.slice(0, 3)), [[1, 'willow', 0], [2, 'sphere', 2]]);
  return events;
}

test('Burst times, seeds and event data match at 30, 60 and 120 fps', () => {
  assert.deepEqual(run(30), run(60));
  assert.deepEqual(run(30), run(120));
  assert.notDeepEqual(run(30), run(30, 42));
});

test('Salvos keep chronological order and reset cancels outstanding launches', () => {
  const starts = [];
  const f = new Flight({ onLaunch(r) { starts.push([r.id, f.time]); } });
  const first = f.launch({ delay: .5 });
  f.launch({ delay: .25 });
  f.launch({ delay: 2 });
  f.advance(.5);
  assert.deepEqual(starts, [[2, .25], [1, .5]]);
  assert.equal(first.age, 0);
  f.reset();
  assert.equal(f.time, 0);
  f.advance(3);
  assert.equal(starts.length, 2);
  assert.equal(f.active.length + f.pending.length, 0);
  assert.equal(f.launch().seed, first.seed);
});

test('100 consecutive launches each open once and leave no expired objects', () => {
  const bursts = [];
  const f = new Flight({ onBurst(r) { bursts.push(r.id); } });
  for (let i = 0; i < 100; i++) {
    f.launch({ type: i % variants.length, size: i % 4 });
    f.advance(.125);
  }
  f.advance(6);
  assert.deepEqual(bursts.sort((a, b) => a - b), Array.from({ length: 100 }, (_, i) => i + 1));
  assert.equal(f.active.length + f.pending.length, 0);
});

test('Twelve variants form six pairs with complete render and timing data',()=>{
  assert.equal(variants.length,12);
  assert.equal(new Set(variants.map(v=>v.id)).size,12);
  const families=Map.groupBy(variants,v=>v.shape);
  assert.equal(families.size,6);
  for(const pair of families.values()) {
    assert.equal(pair.length,2);
    assert.notEqual(pair[0].alternate,pair[1].alternate);
    for(const v of pair) {
      assert.ok(v.name && v.hint && v.flight>0 && v.duration>0 && v.trail>0);
      assert.match(v.color,/^#[0-9a-f]{6}$/i);
      assert.match(v.secondary,/^#[0-9a-f]{6}$/i);
    }
  }
});

test('All 48 combinations scale the same geometry and terminate at their own duration', async()=>{
  const { patternAge, scales } = await import('../src/flight.js');
  const times=[];
  for(const [type,variant] of variants.entries()){
    const dimensions=[];
    for(const [size,s] of scales.entries()){
      const f = new Flight();
      const r = f.launch({type,size});
      f.advance(variant.flight+variant.duration*.36*s.expansion);
      assert.ok(Math.abs(patternAge(r)-variant.duration*.36)<.02);
      dimensions.push(2*r.scale.radius);
      assert.ok(r.opened);
      const ttl=variant.flight+variant.duration*s.afterglow;
      f.advance(ttl-f.time+.01);
      assert.equal(f.active.length,0);
      times.push(ttl);
    }
    assert.ok(dimensions.every((d,i)=>!i||d>dimensions[i-1]));
    assert.ok(dimensions.at(-1)/dimensions[0]>=20);
  }
  assert.equal(times.length,48);
});

test('Wind changes do not move existing trajectories and trails retroactively', () => {
  let wind=1;
  const f=new Flight({wind:()=>wind});
  const first=f.launch({size:3});
  const second=f.launch({delay:1});
  f.advance(.75);
  const point=flightPoint(first,.75);
  wind=-1;
  f.advance(.35);
  assert.deepEqual(flightPoint(first,.75),point);
  assert.equal(second.wind,-1);
  f.advance(1);
  assert.equal(first.burstWind,-1);
  wind=1;
  f.advance(.1);
  assert.equal(first.burstWind,-1);
  assert.deepEqual(flightPoint(first,.75),point);
});
