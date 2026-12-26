import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { Flight, radii } from '../src/flight.js';
import { CameraRig } from '../src/camera.js';

function inView(camera, point) {
  camera.updateMatrixWorld();
  const p = point.clone().project(camera);
  return Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) <= 1;
}

test('Overview fits the house and launch pad even after resizing to portrait', () => {
  const camera = new PerspectiveCamera(48, 16 / 9, .15, 750);
  const rig = new CameraRig(camera);
  assert.deepEqual(camera.position.toArray(), [0, 7, 48]);
  camera.aspect = 9 / 16;
  camera.updateProjectionMatrix();
  rig.update(0);
  for (const point of [[-8, .24, 2.8], [-1, 0, .5], [15, 10, .5]]) {
    assert.ok(inView(camera, new Vector3(...point)));
  }
});

test('Follow keeps the first rocket in frame and eases back to the overview', () => {
  for (const aspect of [16 / 9, 9 / 16]) {
    const camera = new PerspectiveCamera(48, aspect, .15, 750);
    const rig = new CameraRig(camera);
    const flight = new Flight({ onLaunch: r => rig.track(r) });
    rig.setMode('follow');
    const start = camera.position.clone();
    const orientation = camera.quaternion.clone();
    for (const [type, size, x, y] of [[0, 0, 24, 27], [1, 3, -24, 3]]) {
      const rocket = flight.launch({ type, size, target: new Vector3(x, y, 1.8) });
      flight.launch({ delay: .33 });
      const previous = camera.position.clone();
      for (let frame = 0; frame < 4 * 60; frame++) {
        flight.advance(1 / 60);
        rig.update(1 / 60);
        if (!rocket.opened) assert.ok(inView(camera, rocket.pos));
        if (frame === 60) assert.ok(camera.position.distanceTo(start) > 5);
        assert.ok(camera.position.distanceTo(previous) < 3);
        previous.copy(camera.position);
      }
      assert.equal(rig.mode, 'follow');
      assert.deepEqual(camera.position, start);
      assert.ok(camera.quaternion.equals(orientation));
    }
  }
});

test('Free camera uses local movement, zoom and altitude limits; reset clears held keys', () => {
  const camera = new PerspectiveCamera(48, 16 / 9, .15, 750);
  const rig = new CameraRig(camera);
  rig.setMode('free');
  rig.rotate(Math.PI / .006, 0);
  rig.keys.add('KeyW');
  rig.update(.2);
  assert.ok(camera.position.x > 1);
  rig.zoom(-120);
  assert.ok(camera.position.x > 4);
  rig.keys.clear();
  rig.keys.add('KeyQ');
  rig.keys.add('ShiftLeft');
  rig.update(.3);
  assert.equal(camera.position.y, 1);
  rig.reset();
  assert.equal(rig.mode, 'overview');
  assert.equal(rig.keys.size, 0);
  assert.deepEqual(camera.position.toArray(), [0, 7, 48]);
});

test('Another launch during the return takes over without a camera jump',()=>{
  const camera = new PerspectiveCamera(48,16/9,.15,750);
  const rig = new CameraRig(camera);
  rig.setMode('follow');
  const flight = new Flight({onLaunch:r=>rig.track(r)});
  flight.launch();
  flight.advance(1.7);
  rig.update(1.7);
  const before = camera.position.clone();
  const second = flight.launch({type:1,target:new Vector3(-12,18,1.8)});
  rig.update(0);
  assert.ok(before.distanceTo(camera.position)<1e-6);
  flight.advance(1.43);
  rig.update(1.43);
  assert.equal(rig.rocket,second);
  assert.ok(inView(camera,second.pos));
});

test('All three camera slots restore independent positions and viewing directions',async()=>{
  const { bookmarks } = await import('../src/camera.js');
  const camera = new PerspectiveCamera(48,16/9,.15,750);
  const rig = new CameraRig(camera);
  const cache=new Map();
  const views=bookmarks(rig,()=>({getItem:key=>cache.get(key),setItem:(k,v)=>cache.set(k,v)}));
  for(let i=0;i<3;i++){
    views.recall(i);
    camera.position.y+=2;
    const pos=camera.position.clone(),q=camera.quaternion.clone();
    assert.ok(views.save(i));
    rig.reset();
    views.recall(i);
    assert.ok(camera.position.equals(pos)&&camera.quaternion.angleTo(q)<1e-6);
  }
  assert.equal(cache.size,3);
  assert.equal(bookmarks(rig,()=>{throw Error()}).save(1),false);
});

test('Oversized salvos fit between the HUD and dock during overlapping blooms', () => {
  for (const [width, height] of [[1920, 1080], [1280, 720], [390, 844]]) {
    const camera = new PerspectiveCamera(48, width / height, .15, 750);
    const rig = new CameraRig(camera);
    const flight = new Flight();
    const start = camera.position.clone();
    for (const size of [0, 1, 2]) flight.launch({ size });
    flight.advance(2);
    rig.update(2, flight.active, height);
    assert.ok(camera.position.equals(start));
    flight.launch({ size: 3, type: 2, target: new Vector3(-24, 27, 1.8) });
    flight.launch({ size: 3, type: 0, target: new Vector3(24, 3, 1.8), delay: .38 });
    const previous = camera.position.clone();
    let previousZoom = 1, overlap = false;
    for (let frame = 0; frame < 8 * 60; frame++) {
      flight.advance(1 / 60);
      rig.update(1 / 60, flight.active, height);
      assert.ok(previous.equals(camera.position));
      assert.ok(Math.abs(camera.zoom - previousZoom) < .06, [frame, camera.zoom, previousZoom].join(', '));
      previousZoom = camera.zoom;
      if (frame === 45) assert.ok(camera.zoom < .9);
      if (frame % 6) continue;
      camera.updateMatrixWorld();
      const blooms = flight.active.filter(r => r.size === 3 && r.opened);
      if (blooms.length === 2) overlap = true;
      for (const r of blooms) {
        for (let i = 0; i < 144; i++) {
          const point = new Vector3().setFromSphericalCoords(1.12 * radii[3], Math.acos(i / 72 - 1), i * 2.4);
          const p = point.add(r.target).project(camera);
          assert.ok(Math.abs(p.x) < 1 && Math.abs(p.z) < 1);
          const y = (1 - p.y) * height / 2;
          assert.ok(y > 60 && y < height - (width <= 670 ? 170 : 115));
        }
      }
    }
    assert.ok(overlap);
    assert.ok(camera.position.equals(start));
    assert.equal(camera.zoom, 1);
    flight.launch({ size: 3 });
    flight.advance(2);
    rig.update(2, flight.active, height);
    rig.reset();
    assert.ok(camera.position.equals(start));
    assert.equal(camera.zoom, 1);
  }
});

test('Close follow keeps the smallest opening large enough to see the individual trails', () => {
  const camera = new PerspectiveCamera(48, 16 / 9, .15, 750);
  const rig = new CameraRig(camera);
  rig.setMode('follow');
  const flight = new Flight({ onLaunch: r => rig.track(r) });
  const rocket = flight.launch({ size: 0 });
  flight.advance(rocket.variant.flight + .75);
  rig.update(rocket.age, flight.active);
  camera.updateMatrixWorld();
  const top = rocket.pos.clone().add(new Vector3(0, radii[0], 0)).project(camera);
  const bottom = rocket.pos.clone().sub(new Vector3(0, radii[0], 0)).project(camera);
  assert.ok(top.y < .8 && bottom.y > -.7);
  assert.ok((top.y - bottom.y) / 2 > .35);
});
