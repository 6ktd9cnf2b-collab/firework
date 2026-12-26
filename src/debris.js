import { createRuins } from './ruins.js';
import * as T from 'three';
import { Damage } from './damage.js';
import { budget } from './quality.js';
import { waterline } from './pier.js';

// Small chips and dust are visual only. Large sections and their collisions live in Damage.
export function structure(scene, house, settings = {}, camera) {
  const capacity = house.pieces.length * 24;
  const chips = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), capacity);
  chips.frustumCulled = false;
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage);
  chips.instanceColor = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
    .setUsage(T.DynamicDrawUsage);
  chips.count = 0;
  const dustPositions = new T.BufferAttribute(new Float32Array(capacity), 3).setUsage(T.DynamicDrawUsage);
  const dustAges = new T.BufferAttribute(new Float32Array(capacity / 3), 1).setUsage(T.DynamicDrawUsage);
  const dustGeo = new T.BufferGeometry();
  dustGeo.setAttribute('position', dustPositions);
  dustGeo.setAttribute('age', dustAges);
  dustGeo.setDrawRange(0, 0);
  const dust = new T.Points(dustGeo, new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute float age;
      varying float fade;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp((.55+age*2.)*1200./max(4.,-p.z),1.,200.);
        fade=.22*(1.-smoothstep(.15,2.4,age));
      }`,
    fragmentShader: `
      varying float fade;
      void main(){
        vec2 d=gl_PointCoord-.5;
        float r=dot(d,d);
        gl_FragColor=vec4(.54,.46,.41,fade*exp(-r*19.));
      }`
  }));
  dust.frustumCulled = false;
  scene.add(chips, dust);

  // Each block breaks at most once per reset. Only moving chips enter the
  // dense physics list. Settled transforms stay in their GPU slots.
  const pool = Array.from({ length: capacity }, () => ({
    p: new T.Vector3(), origin: new T.Vector3(), v: new T.Vector3(),
  }));
  const moving = new Array(capacity);
  const transform = new T.Object3D();
  const colors = [0xa75a37, 0x76504b, 0x929098, 0x3c393c, 0xff9834].map(c => new T.Color(c));
  let used = 0, active = 0, visible = 0, limit = 24;
  let time = 0, dirty = false, seed;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  function applyProfile() {
    const next = budget(settings).chipsPerBlock;
    if (next < limit) {
      // Remove excess chips from each burst, including already settled ones.
      active = visible = 0;
      for (let i = 0; i < used; i++) {
        const f = pool[i];
        if (f.rank > next) f.visible = f.dust = false;
        if (!f.visible) continue;
        visible++;
        if (f.moving) moving[active++] = f;
      }
      dirty = true;
    }
    limit = next;
  }

  function burst(piece, block) {
    applyProfile();
    const stride = camera && camera.position.distanceToSquared(piece.position) > 42 ** 2 ? 2 : 1;
    seed = block.seed;
    for (let i = 0; i < limit / stride; i++) {
      const f = pool[used++];
      f.rank = (i + 1) * stride;
      f.p.set(rand() * 2.6 - 1.3, rand() * 2 - 1, piece.userData.half.z + .3).add(piece.position);
      f.origin.copy(f.p);
      f.size = .05 + rand() ** 2 * .42;
      f.v.set((rand() - .5) * 8, rand() * 6, rand() * 3);
      f.spin = (rand() - .5) * 12;
      f.color = colors[i % colors.length];
      f.birth = time;
      f.dust = i % 3 === 0;
      f.bounces = 0;
      f.slot = -1;
      f.moving = f.visible = true;
      moving[active++] = f;
      visible++;
    }
    dirty = true;
  }

  const damage = new Damage(house, burst);
  const ruins = createRuins(scene, damage);

  function step(dt) {
    applyProfile();
    damage.step(dt);
    if (!active && !dustGeo.drawRange.count && !dirty) return;
    time += dt;
    dirty = true;
    let survivors = 0;
    for (let i = 0; i < active; i++) {
      const f = moving[i], { p, v } = f;
      v.y -= 9.81 * dt;
      p.addScaledVector(v, dt);
      if (Math.abs(p.x) > 28 || p.z > 5 || p.z < -13) {
        if (p.y < waterline - f.size) {
          f.moving = f.visible = false;
          visible--;
          continue;
        }
      } else if (p.y <= f.size * .275 && v.y < 0) {
        p.y = f.size * .275;
        if (f.bounces++ || v.y > -2) {
          v.set(0, 0, 0);
          f.moving = false;
          f.slot = -1; // One final upload with a flat face on the quay.
          continue;
        }
        v.x *= .55;
        v.z *= .55;
        v.y *= -.23;
      }
      moving[survivors++] = f;
    }
    active = survivors;
  }

  function draw() {
    ruins.update();
    applyProfile();
    if (!dirty) return;
    let count = 0, motes = 0, changed = false, tinted = false;
    for (let i = 0; i < used; i++) {
      const f = pool[i];
      const age = time - f.birth;
      if (f.dust && age < 2.4) {
        const { origin, spin } = f;
        dustPositions.setXYZ(motes, origin.x + .7 * age * spin,
          Math.max(1, origin.y - age * age) + age * .35, origin.z + .42 * age);
        dustAges.setX(motes++, age);
      }
      if (!f.visible) continue;
      if (f.moving || f.slot !== count) {
        const angle = f.moving ? age * f.spin : 0;
        transform.position.copy(f.p);
        transform.rotation.set(angle, f.spin, angle * .7);
        transform.scale.set(f.size, .55 * f.size, .68 * f.size);
        transform.updateMatrix();
        chips.setMatrixAt(count, transform.matrix);
        if (f.slot !== count) {
          chips.setColorAt(count, f.color);
          tinted = true;
          f.slot = count;
        }
        changed = true;
      }
      count++;
    }
    chips.count = count;
    if (tinted) chips.instanceColor.needsUpdate = true;
    if (changed) chips.instanceMatrix.needsUpdate = true;
    dustGeo.setDrawRange(0, motes);
    if (motes) dustPositions.needsUpdate = dustAges.needsUpdate = true;
    dirty = false;
  }

  return { damage, ruins, capacity, step, draw,
    contains(point) {
      return damage.blocks.some(b => b.collider.distanceToPoint(point) < .16) ||
        ruins.colliders.some(c => c.distanceToPoint(point) < .16);
    },
    get fragments() { applyProfile(); return visible; },
    get movingFragments() { applyProfile(); return active; },
    get motes() { return dustGeo.drawRange.count; },
    reset() {
      damage.reset();
      ruins.reset();
      used = visible = active = chips.count = time = 0;
      dustGeo.setDrawRange(0, 0);
      dirty = false;
    },
  };
}
