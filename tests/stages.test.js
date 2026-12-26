import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Damage } from '../src/damage.js';

const layouts = [
  { kind: 'hall', rows: 3, cols: 6, width: 8 / 3, x: 7, z: -3 },
  { kind: 'residence', rows: 5, cols: 5, width: 2.36, x: -13, z: -4 },
];

function setup({ kind, rows, cols, width, x, z }) {
  const shape = new T.BoxGeometry(width, 3, 7);
  const material = new T.MeshLambertMaterial();
  const pieces = Array.from({ length: rows * cols }, (_, i) => {
    const row = Math.floor(i / cols), col = i % cols;
    const piece = new T.Group();
    piece.add(new T.Mesh(shape, material));
    piece.userData = { row, col, half: new T.Vector3(width / 2, 1.5, 3.5) };
    piece.position.set(x + (col - (cols - 1) / 2) * width, row * 3 + 1.5, z);
    return piece;
  });
  const drops = [];
  const damage = new Damage({ pieces, kind }, piece => drops.push(piece));
  const target = pieces[2].position.clone();
  target.z += 4;
  const hit = size => damage.hit({ pos: target.clone(), size, seed: 1641 });
  return { damage, hit, drops, material };
}

function step(damage, ticks) {
  for (let i = 0; i < ticks; i++) damage.step(1 / 120);
}

function checkBounds(block) {
  const visible = new T.Box3().setFromObject(block.piece);
  for (const edge of ['min', 'max']) {
    assert.ok(block.collider[edge].distanceTo(visible[edge]) < 1e-5,
      'Collider must follow translation, rotation and crushing');
  }
}

for (const layout of layouts) {
  test(layout.kind + ': local damage, unsupported floors, collapse, sleep and reset', () => {
    const { damage, hit, drops, material } = setup(layout);
    const original = damage.blocks.map(b => b.piece.position.clone());
    assert.equal(damage.state, 'intact');

    hit(0);
    hit(0);
    step(damage, 120);
    assert.equal(damage.state, 'local');
    assert.equal(damage.marked, 1);
    assert.equal(damage.broken, 0);
    assert.equal(damage.blocks[2].cracks.parent, damage.blocks[2].piece);
    assert.equal(damage.blocks.filter(b => b.mesh.material !== material).length, 1);

    hit(1);
    step(damage, 12);
    const first = damage.blocks[2];
    assert.ok(first.moving && !first.piece.position.equals(original[2]));
    checkBounds(first);
    step(damage, 4 * 120 - 12);
    assert.equal(damage.state, 'partial');
    assert.equal(damage.marked, 0);
    const column = damage.blocks.filter(b => b.piece.userData.col === 2);
    assert.equal(column.length, layout.rows);
    assert.ok(column.every(b => b.loose), 'No floor may float above a missing ground-floor bay');
    assert.ok(damage.broken < damage.blocks.length);

    hit(3);
    step(damage, 5 * 120);
    assert.equal(damage.state, 'ruin');
    assert.equal(damage.broken, damage.blocks.length);
    assert.equal(damage.moving, 0);
    assert.equal(drops.length, damage.blocks.length);
    assert.equal(new Set(drops).size, damage.blocks.length);
    const resting = damage.blocks.map(b => b.piece.position.clone());
    step(damage, 120);
    damage.blocks.forEach((b, i) => {
      checkBounds(b);
      assert.ok(Math.abs(b.collider.min.y) < 1e-5);
      assert.ok(b.piece.position.equals(resting[i]));
    });

    damage.reset();
    step(damage, 120);
    assert.equal(damage.state, 'intact');
    assert.equal(damage.broken + damage.marked + damage.moving, 0);
    damage.blocks.forEach((b, i) => {
      assert.ok(b.piece.position.equals(original[i]));
      assert.equal(b.mesh.material, material);
      assert.equal(b.piece.children.length, 1);
      checkBounds(b);
    });
  });
}
