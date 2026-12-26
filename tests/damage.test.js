import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Damage } from '../src/damage.js';

function setup() {
  const shape = new T.BoxGeometry(8 / 3, 3, 7);
  const material = new T.MeshLambertMaterial();
  const pieces = Array.from({ length: 18 }, (_, i) => {
    const row = Math.floor(i / 6), col = i % 6;
    const piece = new T.Group();
    piece.add(new T.Mesh(shape, material));
    piece.userData = { col, row, half: new T.Vector3(4 / 3, 1.5, 3.5) };
    piece.position.set(7 + (col - 2.5) * 8 / 3, 1.5 + row * 3, -3);
    return piece;
  });
  const drops = [];
  const damage = new Damage({ pieces }, p => drops.push(p));
  return { pieces, material, drops, damage };
}

const hit = size => ({ pos: new T.Vector3(5, 16, 1.8), size, seed: 1641 });
function run(damage, seconds) {
  for (let i = 0; i < 120 * seconds; i++) damage.step(1 / 120);
}

test('AABB distance rejects remote events and allows a glancing strike at a corner', () => {
  const { damage } = setup();
  damage.hit({ ...hit(3), pos: new T.Vector3(-17.1, 8, 0) });
  run(damage, 3);
  assert.equal(damage.broken, 0);
  damage.hit({ ...hit(0), pos: new T.Vector3(-9.8, 9, .5) });
  assert.equal(damage.marked, 1);
});

test('Local scorch persists, darkens one material, then releases that exact section', () => {
  const { damage, pieces, material, drops } = setup();
  damage.hit(hit(0));
  damage.hit(hit(0));
  run(damage, 6);
  assert.equal(damage.marked, 1);
  assert.equal(damage.broken, 0);
  assert.equal(pieces.filter(p => p.children[0].material === material).length, 17);
  const target = pieces[14];
  assert.ok(target.children[0].material.emissiveIntensity < .05);
  damage.hit(hit(1));
  assert.equal(damage.marked, 0);
  assert.equal(drops.length, 1);
  assert.equal(drops[0], target);
  run(damage, 3);
  assert.equal(damage.broken, 1);
  assert.equal(damage.moving, 0);
  assert.ok(target.position.y < 2);
});

test('Large hits break an adjacent subset, giant hits propagate in stages, no duplicates', () => {
  const { damage, drops } = setup();
  damage.hit(hit(2));
  assert.equal(damage.broken, 1);
  run(damage, .5);
  assert.equal(damage.broken, 6);
  damage.hit(hit(3));
  assert.ok(damage.broken > 6 && damage.broken < 18);
  damage.hit(hit(3));
  run(damage, 3);
  damage.hit(hit(3));
  assert.equal(damage.broken, 18);
  assert.equal(new Set(drops).size, 18);
  assert.equal(drops.length, 18);
});

test('Every section lands above the floor, sleeps, and resets without residue ten times', () => {
  const { damage, pieces, material } = setup();
  const original = pieces.map(p => p.position.clone());
  const box = new T.Box3();
  for (let cycle = 0; cycle < 10; cycle++) {
    damage.hit(hit(0));
    damage.hit({ ...hit(3), seed: 4401 * cycle });
    for (let tick = 0; tick < 360; tick++) {
      damage.step(1 / 120);
      for (const p of pieces) assert.ok(box.setFromObject(p).min.y >= -1e-6);
    }
    assert.equal(damage.broken, 18);
    assert.equal(damage.moving, 0);
    const rest = pieces.map(p => p.position.clone());
    run(damage, 1);
    pieces.forEach((p, i) => {
      assert.ok(Math.abs(box.setFromObject(p).min.y) < 1e-6);
      assert.ok(p.position.y < 2 && p.scale.z < .25);
      assert.ok(p.position.equals(rest[i]));
    });
    damage.reset();
    assert.equal(damage.broken + damage.marked + damage.moving, 0);
    pieces.forEach((p, i) => {
      assert.ok(p.position.equals(original[i]));
      assert.equal(p.rotation.x + p.rotation.y + p.rotation.z, 0);
      assert.deepEqual(p.scale.toArray(), [1, 1, 1]);
      assert.equal(p.children.length, 1);
      assert.equal(p.children[0].material, material);
    });
  }
});

test('Reset during cascade cancels pending falls and restores hit boxes', () => {
  const { damage, drops, pieces } = setup();
  damage.hit(hit(3));
  damage.reset();
  run(damage, 3);
  assert.equal(drops.length, 1);
  assert.equal(damage.broken, 0);
  damage.hit(hit(1));
  assert.equal(drops[1], pieces[14]);
});
