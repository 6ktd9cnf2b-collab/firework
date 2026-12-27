import { Vector3 } from 'three';
import { launchPad } from './pier.js';

function variant(id,name,shape,color,secondary,flight,duration,trail,defaultSize,hint,alternate=false) {
  return {id,name,shape,color,secondary,flight,duration,trail,defaultSize,hint,alternate};
}

export const shapes = ['willow','sphere','ring','spiral','comet','cascade'];
export const variants = [
  variant('willow','Goldweide','willow','#ffad41','#ffeac0',1.55,3.65,1.05,0,'Lange, fallende Bögen'),
  variant('sphere','Blaue Kugel','sphere','#368aff','#aaddff',1.42,2.9,.76,2,'Rundum in alle Richtungen'),
  variant('ruby','Rubinring','ring','#ff2143','#ff7283',1.52,2.65,.21,1,'Ein scharfer roter Kreis'),
  variant('helix','Polarspirale','spiral','#42fbe0','#b3f7ff',1.35,3.25,.42,2,'Zwei gewundene Arme'),
  variant('comet','Sternenwind','comet','#ff6f35','#ffde79',1.48,3.2,.93,2,'Strahlen mit langem Schweif'),
  variant('blossom','Kirschblüte','cascade','#ff4595','#ffe1ec',1.5,3.55,.48,2,'Fünf kleine Folgeblüten'),
  variant('silver','Silberregen','willow','#e2f5ff','#b3adff',1.6,3.75,1.13,1,'Weide in zwei Wellen',true),
  variant('emerald','Smaragd','sphere','#2ee7a1','#ffff94',1.65,3.16,.54,2,'Zwei leuchtende Schalen',true),
  variant('twin','Doppelorbit','ring','#ae66ff','#38d4ff',1.47,2.95,.26,2,'Gekreuzte Ringe',true),
  variant('swirl','Sonnenwirbel','spiral','#ff9938','#ff424b',1.43,3.38,.42,1,'Drei gegenläufige Arme',true),
  variant('fan','Eisfächer','comet','#59c4ff','#f2faff',1.52,3.39,1.02,1,'Kometen steigen im Fächer',true),
  variant('orchard','Blütentanz','cascade','#a683ff','#ffb8ff',1.62,3.62,.39,2,'Neun versetzte Blüten',true),
];
// Only rockets belong in the harbour show editor. Ground effects share their
// clock, wind, replay and particle budget but open exactly where they stand.
export const cracker = variants.length, fountain = cracker + 1;
export const fireworks = [
  ...variants,
  variant('cracker','Großer Böller','cracker','#ff6534','#ffeac2',0,1.42,.145,2,'Druckwelle und tiefer Knall'),
  variant('fountain','Goldvulkan','fountain','#ffb43d','#fff8dd',0,4.6,.24,1,'Goldene Funkenfontäne'),
];
// The full spatial trajectory, including bending, is expressed in units of
// the main radius. Temporal controls do not change the outer envelope.
export const scales = [
  { radius:1.15, expansion:.65, trail:.52, afterglow:.75 },
  { radius:5.2, expansion:.84, trail:.81, afterglow:.90 },
  { radius:9.2, expansion:1, trail:1, afterglow:1 },
  { radius:24.5, expansion:1.28, trail:1.19, afterglow:1.14 }
];
export const radii = scales.map(s=>s.radius);
export function effectScale(type, size) {
  if (type < cracker) return scales[size];
  const radius = type === cracker ? [1.2, 2.8, 5, 9][size] : [1.6, 2.6, 4, 6][size];
  return { radius, expansion:1, trail:1, afterglow:1 };
}
export function patternAge(rocket) {
  const age = rocket.age-rocket.variant.flight;
  const scale = rocket.scale;
  const transition = rocket.variant.duration*.36;
  const time = age / scale.expansion;
  if(time<=transition) return time;
  return transition+(age-transition*scale.expansion)*(1-.36)/(scale.afterglow-.36*scale.expansion);
}
const hz = 120;
export const drift = 1.35;
const acceleration = new Vector3(0, -9.81, 0); // crosswind and gravity

// Solve the starting velocity for a fixed arrival point. The same trajectory
// drives the preview, the rocket and samples along the fading trail.
export function flightPoint(rocket, t, out = new Vector3()) {
  const end = rocket.variant.flight;
  if (t <= 0) return out.copy(rocket.origin);
  if (t >= end) return out.copy(rocket.target);
  acceleration.x=drift*rocket.wind;
  acceleration.z=-.55*rocket.wind;
  return out.lerpVectors(rocket.origin, rocket.target, t / end)
    .addScaledVector(acceleration, .5 * t * (t - end));
}

export class Flight {
  constructor({ onBurst, onLaunch, onStep, wind = () => 1, seed = 1641 } = {}) {
    this.onBurst = onBurst;
    this.onLaunch = onLaunch;
    this.onStep = onStep;
    this.wind = wind;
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

  launch({ type = 0, size = 0, target = new Vector3(5, 16, 1.8), delay = 0, delayTicks, origin=launchPad, seed, intro=false, launchWind, fuseTicks=0 } = {}) {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    const startTick = this.tick + Math.max(0, delayTicks ?? Math.ceil(delay * hz));
    const rocket = {
      intro, id: ++this.nextId, wind:this.wind(), launchWind, type, variant: fireworks[type], size, seed: seed ?? this.state, scale:effectScale(type,size), fuseTicks,
      startTick, start: startTick / hz, age: 0, opened: false,
      origin:origin.clone(), pos:origin.clone(), target: (fireworks[type].flight ? target : origin).clone(),
    };
    this.onSchedule?.(rocket);
    if (startTick === this.tick) this.start(rocket);
    else {
      this.pending.push(rocket);
      this.pending.sort((a, b) => a.startTick - b.startTick);
    }
    return rocket;
  }

  start(rocket) {
    rocket.wind=rocket.launchWind ?? this.wind();
    this.active.push(rocket);
    this.onLaunch?.(rocket);
    if (!rocket.variant.flight) this.open(rocket);
  }

  open(rocket) {
    rocket.burstWind=this.wind();
    rocket.opened = true;
    this.onBurst?.(rocket);
  }

  advance(dt) {
    this.remainder += dt * hz;
    const steps = Math.floor(this.remainder + 1e-9);
    this.remainder -= steps;
    for (let step = 0; step < steps; step++) {
      this.beforeStep?.();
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
            // Applying today's wind to an entire existing arc would teleport it.
            this.open(r);
          }
        }
        if (r.age >= r.variant.flight + r.variant.duration*r.scale.afterglow) this.active.splice(i--, 1);
      }
      this.onStep?.(1 / hz);
    }
  }
}
