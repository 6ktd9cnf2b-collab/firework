import * as T from 'three';

const range = [8.8, 10, 12, 16];
const bounds = new T.Box3();

// A shared jagged fracture pattern catches the light on blackened glass.
function crackedGlass() {
  const edges = [];
  for (let i = 0; i < 13; i++) {
    const angle = i * 2.4;
    const x = .91 * Math.cos(angle), y = .88 * Math.sin(angle);
    const bend = [.56 * x + .08 * Math.cos(9 * angle), .48 * y, 0];
    edges.push(0, .1, 0, ...bend, ...bend, x, y, 0,
      ...bend, .85 * x - .12 * y, .65 * y + .17 * x, 0);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(edges, 3));
  return new T.LineSegments(geometry, new T.LineBasicMaterial({ color: 0x8798ab }));
}

export class Damage {
  geometryVersion = 0;
  constructor(house, onBreak = () => {}) {
    this.onBreak = onBreak;
    const glass = crackedGlass();
    const scorched = house.pieces[0].children[0].material.clone();
    scorched.color.setRGB(.18, .16, .15);
    scorched.emissiveIntensity = .015;
    this.blocks = house.pieces.map(piece => {
      const { half } = piece.userData;
      const origin = piece.position.clone();
      const mesh = piece.children[0];
      const cracks = glass.clone();
      cracks.position.z = half.z + .015;
      const collider = new T.Box3(origin.clone().sub(half), origin.clone().add(half));
      // Include overhangs (doors, roof) in the ground-contact calculation.
      const local = new T.Box3().setFromObject(piece).translate(origin.clone().negate());
      return { piece, origin, mesh, cracks, local, collider, scorched,
        original: mesh.material, velocity: new T.Vector3() };
    });
    this.reset();
  }

  get moving() { return this.blocks.filter(b => b.moving).length; }
  get broken() { return this.blocks.filter(b => b.loose).length; }
  get marked() { return this.blocks.filter(b => b.cracks.parent).length; }

  reset() {
    this.geometryVersion++;
    for (const b of this.blocks) {
      b.piece.position.copy(b.origin);
      b.piece.rotation.set(0, 0, 0);
      b.piece.scale.setScalar(1);
      b.mesh.material = b.original;
      b.cracks.removeFromParent();
      b.delay = null;
      b.moving = b.loose = false;
      b.piece.updateMatrixWorld(true);
    }
  }

  hit({ pos, size, seed }) {
    const candidates = this.blocks.filter(b => !b.loose && b.delay === null);
    for (const b of candidates) b.distance = b.collider.distanceToPoint(pos);
    candidates.sort((a, b) => a.distance - b.distance);
    const first = candidates[0];
    if (!first || first.distance > range[size]) return;
    if (size === 0) {
      first.mesh.material = first.scorched;
      first.piece.add(first.cracks);
      return;
    }
    // A giant hit propagates from one struck bay through connected floors.
    const impact = first.piece.userData;
    for (const b of candidates) {
      const { col, row } = b.piece.userData;
      const dx = Math.abs(col - impact.col), dy = Math.abs(row - impact.row);
      if (size === 1 && b !== first) break;
      if (size === 2 && (dx > 1 || dy > 1 || b.distance > range[size])) continue;
      b.delay = dx * .09 + dy * .11;
      b.seed = (seed ^ Math.imul(31 * row + col + 1, 0x9e3779b9)) >>> 0;
      if (!b.delay) this.release(b);
    }
  }

  release(b) {
    b.loose = b.moving = true;
    b.cracks.removeFromParent();
    b.mesh.material = b.scorched;
    b.age = 0;
    b.bounces = 0;
    b.spin = (b.seed & 255) / 255 - .5;
    b.velocity.set(2.5 * b.spin, 1.4 + (b.seed >>> 24) / 220, 1 + (b.seed >>> 8 & 255) / 225);
    this.onBreak(b.piece);
  }

  step(dt) {
    for (const b of this.blocks) {
      if (!b.loose && b.delay !== null) {
        b.delay -= dt;
        if (b.delay <= 0) this.release(b);
      }
      if (!b.moving) continue;
      this.geometryVersion++;
      const p = b.piece;
      b.age += dt;
      // Break away the front of the bay as the interior crumples behind it.
      const crush = T.MathUtils.smoothstep(b.age, 0, .35);
      const oldDepth = p.scale.z;
      p.scale.set(1 - .13 * crush, 1 - .35 * crush, 1 - .84 * crush);
      p.position.z += (oldDepth - p.scale.z) * p.userData.half.z;
      const tilt = Math.min(1, b.age * (1.3 + b.spin * .55));
      p.rotation.set(tilt * (1.27 + .42 * b.spin), b.spin * tilt, .6 * b.spin * tilt);
      b.velocity.y -= 9.81 * dt;
      p.position.addScaledVector(b.velocity, dt);
      p.updateMatrix();
      const floor = bounds.copy(b.local).applyMatrix4(p.matrix).min.y;
      if (floor <= 0) {
        p.position.y -= floor;
        // Rotation can put a corner on the floor while its centre still rises.
        if (b.velocity.y > 0 || b.age < .35) continue;
        if (b.bounces++ || b.velocity.y > -2) b.moving = false;
        b.velocity.multiplyScalar(.32);
        b.velocity.y *= -.5;
      }
    }
  }
}
