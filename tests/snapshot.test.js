import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Damage } from '../src/damage.js';
import { createReactions } from '../src/reactions.js';

function setup() {
  const scene = new T.Scene();
  const geometry = new T.BoxGeometry(2, 3, 5);
  const material = new T.MeshLambertMaterial();
  const pieces = [0, 1].map(col => {
    const piece = new T.Group();
    piece.position.set(6 * col, 1.5, 0);
    piece.add(new T.Mesh(geometry, material));
    piece.userData = { col, row: 0, half: new T.Vector3(1, 1.5, 2.5) };
    scene.add(piece);
    return piece;
  });
  const lamp = new T.Group();
  lamp.position.set(-2, 0, 3);
  const light = new T.PointLight(0xffcc88, 42);
  const bulb = new T.Mesh(new T.BoxGeometry(.2, .2, .2), material);
  bulb.position.y = 3;
  lamp.add(light, bulb);
  scene.add(lamp);
  const signals = [];
  const damage = new Damage({ pieces }, () => signals.push('break'));
  const sound = { impact: kind => signals.push(kind) };
  const events = new EventTarget();
  events.addEventListener('impact', () => signals.push('impact'));
  const env = createReactions(scene, {}, [{ damage }],
    [{ kind: 'lamp', root: lamp, bulbs: [bulb], light }], sound, events);
  function step(enabled) {
    for (let i = 0; i < 6 * 120; i++) {
      damage.step(1 / 120);
      env.step(1 / 120, enabled);
    }
  }
  function restore(blocks, props) {
    damage.reset();
    env.reset();
    damage.restore(blocks);
    env.restore(props);
  }
  return { damage, env, lamp, bulb, light, step, restore, signals };
}

test('Settled pose, collision boxes, cracks, glass and lighting survive silent replay restores', () => {
  const { damage, env, lamp, bulb, light, step, restore, signals } = setup();
  const hit = { pos: new T.Vector3(0, 2.9, 2.5), size: 1, seed: 457 };
  damage.hit(hit);
  env.hit(hit);
  assert.throws(() => damage.snapshot());
  assert.throws(() => env.snapshot());
  step(true);
  damage.hit({ ...hit, pos: new T.Vector3(6, 2, 2.5), size: 0 });
  const blocks = JSON.parse(JSON.stringify(damage.snapshot()));
  const props = JSON.parse(JSON.stringify(env.snapshot()));
  const orientation = lamp.quaternion.clone();
  assert.ok(env.objects.some(obj => obj.kind === 'glass' && obj.broken));
  assert.equal(light.intensity, 0);
  assert.equal(bulb.visible, false);
  signals.length = 0;
  for (let i = 0; i < 3; i++) {
    restore(blocks, props);
    step(true);
    assert.deepEqual(damage.snapshot(), blocks);
    assert.deepEqual(env.snapshot(), props);
    assert.equal(damage.marked, 1);
    assert.equal(damage.broken, 1);
    assert.equal(damage.blocks[1].cracks.parent, damage.blocks[1].piece);
    assert.equal(damage.blocks[0].mesh.material, damage.blocks[0].scorched);
    assert.ok(lamp.quaternion.equals(orientation));
    for (const o of env.objects.filter(o => o.block)) assert.equal(!!o.hole.parent, o.broken);
    assert.equal(env.history.length + env.moving + damage.awake + env.effects.count, 0);
    assert.deepEqual(signals, []);
  }
  env.hit(hit);
  assert.deepEqual(signals, []);
  env.hit({ ...hit, pos: new T.Vector3(6, 1, 2.5) });
  assert.equal(env.history.length, 1);
  assert.equal(env.history[0].kind, 'glass');
});

test('A pane that already landed with reactions off cannot shatter later on restore', () => {
  const { damage, env, step, restore } = setup();
  damage.hit({ pos: new T.Vector3(0, 2, 2.5), size: 1, seed: 128 });
  step(false);
  const pane = env.objects.find(o => o.id === 'glass-hall-0');
  assert.ok(pane.landed && !pane.broken);
  restore(damage.snapshot(), env.snapshot());
  damage.hit({ pos: new T.Vector3(6, 2, 2.5), size: 1, seed: 837 });
  step(true);
  assert.ok(pane.landed && !pane.broken);
});
