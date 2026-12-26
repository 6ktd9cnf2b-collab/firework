import { Vector3 } from 'three';
import { launchPad } from './pier.js';

export const variants = [
  { name: 'Goldweide', id: 'willow', color: '#ffad41', secondary: '#ffeac0', shape: 'willow',
    flight: 1.55, duration: 3.65, trail: 1.05, defaultSize: 0 },
  { name: 'Blaue Kugel', id: 'sphere', color: '#368aff', secondary: '#aaddff', shape: 'sphere',
    flight: 1.42, duration: 2.9, trail: .76, defaultSize: 2 },
];
export const radii = [4.2, 7, 11, 16];
const hz = 120;
const acceleration = new Vector3(1.35, -9.81, -.55); // crosswind and gravity

// Solve the starting velocity for a fixed arrival point. The same trajectory
// drives the preview, the rocket and samples along the fading trail.
export function flightPoint(rocket, t, out = new Vector3()) {
  const end = rocket.variant.flight;
  if (t <= 0) return out.copy(launchPad);
  if (t >= end) return out.copy(rocket.target);
  return out.lerpVectors(launchPad, rocket.target, t / end)
    .addScaledVector(acceleration, .5 * t * (t - end));
}

export class Flight {
  constructor({ onBurst, onLaunch, onStep, seed = 1641 } = {}) {
    this.onBurst = onBurst;
    this.onLaunch = onLaunch;
    this.onStep = onStep;
    this.seed = seed;
    this.active = [];
    this.pending = [];
    this.reset();
  }

  get time() { return this.tick / hz; }

  reset() {
    this.tick = this.remainder = this.nextId = 0;
    this.state = this.seed;
    this.active.length = this.pending.length = 0;
  }

  launch({ type = 0, size = 0, target = new Vector3(5, 16, 1.8), delay = 0 } = {}) {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    const startTick = this.tick + Math.max(0, Math.ceil(delay * hz));
    const rocket = {
      id: ++this.nextId, type, variant: variants[type], size, seed: this.state,
      startTick, start: startTick / hz, age: 0, opened: false,
      pos: launchPad.clone(), target: target.clone(),
    };
    if (startTick === this.tick) this.start(rocket);
    else {
      this.pending.push(rocket);
      this.pending.sort((a, b) => a.startTick - b.startTick);
    }
    return rocket;
  }

  start(rocket) {
    this.active.push(rocket);
    this.onLaunch?.(rocket);
  }

  advance(dt) {
    this.remainder += dt * hz;
    const steps = Math.floor(this.remainder + 1e-9);
    this.remainder -= steps;
    for (let step = 0; step < steps; step++) {
      this.tick++;
      while (this.pending.length && this.pending[0].startTick <= this.tick) {
        this.start(this.pending.shift());
      }
      for (let i = 0; i < this.active.length; i++) {
        const r = this.active[i];
        r.age = (this.tick - r.startTick) / hz;
        if (!r.opened) {
          flightPoint(r, r.age, r.pos);
          if (r.age >= r.variant.flight) {
            r.opened = true;
            this.onBurst?.(r);
          }
        }
        if (r.age >= r.variant.flight + r.variant.duration) this.active.splice(i--, 1);
      }
      this.onStep?.(1 / hz);
    }
  }
}
