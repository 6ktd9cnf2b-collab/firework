import { MathUtils, Vector2, Vector3 } from 'three';
import { radii } from './flight.js';

const { clamp, smoothstep } = MathUtils;
const home = new Vector3(0, 11, -8);
const harborDistance = 48, launchLine = 3;
const movement = new Vector3();
const aim = new Vector3();

// Largest slope from the camera to a sphere, accounting for its depth.
// Widen the lens at the quay instead of pulling back through the shoreline.
function slope(offset, distance, radius) {
  const d = distance * distance - radius * radius;
  return (offset * distance + radius * Math.sqrt(d + offset * offset)) / d;
}

function fitGiant(active, aspect, tangent, height, base) {
  const width = height * aspect;
  const top = width <= 670 || height <= 520 ? 60 : 70;
  const dock = width <= 670 ? 176 : 100 + Math.max(22, height * .04);
  const x = tangent * aspect * .93;
  const up = tangent * Math.max(.43, 1 - 2 * top / height);
  const down = tangent * Math.max(.28, 1 - 2 * dock / height);
  const radius = radii[3] * 1.12;
  let extra = 0;
  for (const r of active) {
    if (r.size !== 3 || r.fuseTicks) continue;
    const dy = r.target.y - 7;
    const distance = base - r.target.z;
    const lens = Math.max(
      slope(Math.abs(r.target.x), distance, radius) / x,
      slope(dy, distance, radius) / up,
      slope(-dy, distance, radius) / down,
    );
    extra = Math.max(extra, (lens - 1) * smoothstep(r.age, 0, r.variant.flight * .94));
  }
  return extra;
}

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.keys = new Set();
    this.stick = new Vector2();
    this.reset();
  }

  reset() {
    this.setMode('overview');
  }

  setMode(mode) {
    const fromHarbor = this.mode === 'overview' || this.mode === 'follow';
    this.automatic = false;
    this.mode = mode;
    this.pullback = this.returnTime = 0;
    this.setZoom(mode==='walk' ? .56 : 1);
    this.keys.clear();
    this.stick.set(0,0);
    this.rocket = null;
    this.transition = null;
    this.watch = null;
    if (mode === 'walk') {
      this.camera.position.set(0,1.68,100);
      this.camera.rotation.set(-.115,0,0,'YXZ');
    } else if (mode === 'free') {
      this.camera.rotation.reorder('YXZ');
      // The hidden town becomes solid in free flight. Move along the sightline
      // to the water and preserve the width of the view at the launch pads.
      const { position } = this.camera;
      if (fromHarbor && position.z > harborDistance) {
        this.camera.getWorldDirection(movement);
        this.setZoom((harborDistance - launchLine) / (position.z - launchLine));
        position.addScaledVector(movement, (harborDistance - position.z) / movement.z);
      }
    } else this.update(0);
    this.camera.updateMatrixWorld();
  }

  track(rocket) {
    if (rocket?.fuseTicks) {
      // Let the player see a nearby rocket open overhead. Mouse input takes over
      // immediately and the horizontal walking direction never changes.
      if (this.mode==='walk' && rocket.variant.flight && !this.watch) {
        this.watch={rocket,pitch:this.camera.rotation.x};
      }
      return;
    }
    // Stay with the first rocket of a salvo rather than jumping back to the pad.
    if (this.mode !== 'follow' || !rocket || (this.rocket && !this.rocket.opened)) return;
    if (this.rocket || rocket.age>0) {
      this.transition = { start:rocket.age, from:this.camera.position.clone(), rotation:this.camera.quaternion.clone() };
    }
    this.rocket = rocket;
  }

  stopAutoFollow() {
    if (this.automatic) this.setMode('overview');
    if (this.watch) {
      this.camera.rotation.x = this.watch.pitch;
      this.watch = null;
    }
  }

  rotate(dx, dy) {
    if (this.mode !== 'free' && this.mode !== 'walk') return;
    this.watch=null;
    const { rotation } = this.camera;
    rotation.y -= dx * .003;
    rotation.x = clamp(rotation.x - dy * .003, -1.52, 1.52);
  }

  travel(delta) {
    // Subdivide fast movement and slide along each obstructed axis.
    const pos=this.camera.position;
    if(!this.blocked || (this.mode!=='walk' && this.blocked(pos))) pos.add(delta);
    else {
      const n=Math.ceil(delta.length()/.14);
      for(let i=0;i<n;i++){
        // A falling tree can overlap the player. Permit escape while still
        // checking the solid town geometry and the water's edge.
        const escaping=this.mode==='walk' && this.blocked(pos);
        for(const axis of ['x','y','z']){
          if(!delta[axis]) continue;
          const start=pos[axis];
          pos[axis]+=delta[axis]/n;
          if(this.blocked(pos,escaping)) pos[axis]=start;
        }
      }
    }
    pos.y=Math.max(1,pos.y);
  }

  zoom(deltaY) {
    if (this.mode !== 'free') return;
    this.travel(movement.set(0,0,clamp(deltaY*.025,-8,8)).applyQuaternion(this.camera.quaternion));
  }

  setZoom(value) {
    if (this.camera.zoom === value) return;
    this.camera.zoom = value;
    this.camera.updateProjectionMatrix();
  }

  update(dt, active = [], height = 720) {
    const { camera, keys, rocket } = this;
    if (this.mode === 'walk') {
      const {rotation,position}=camera;
      const speed=keys.has('ShiftLeft') || keys.has('ShiftRight') ? 9 : 4.8;
      movement.set(keys.has('KeyD')-keys.has('KeyA')+this.stick.x,0,
        keys.has('KeyS')-keys.has('KeyW')+this.stick.y);
      movement.applyAxisAngle(camera.up,rotation.y);
      if(movement.lengthSq()) this.travel(movement.clampLength(0,1).multiplyScalar(speed*dt));
      if(this.watch){
        const {rocket:r,pitch}=this.watch;
        const dx=r.pos.x-position.x, dz=r.pos.z-position.z;
        const tilt=Math.atan2(r.pos.y-position.y,Math.hypot(dx,dz));
        const untilEnd=r.variant.flight+r.variant.duration*r.scale.afterglow-r.age;
        const blend=smoothstep(r.age,0,1)*smoothstep(untilEnd,.05,1.45);
        rotation.x=MathUtils.lerp(pitch,clamp(tilt,-.35,1.48),blend);
        if(!active.includes(r)) {rotation.x=pitch;this.watch=null;}
      }
      return;
    }
    if (this.mode === 'free') {
      const speed = keys.has('ShiftLeft') ? 30 : 10;
      movement.set(keys.has('KeyD') - keys.has('KeyA'), 0, keys.has('KeyS') - keys.has('KeyW'));
      movement.applyQuaternion(camera.quaternion);
      movement.y += keys.has('KeyE') - keys.has('KeyQ');
      if(movement.lengthSq()) this.travel(movement.normalize().multiplyScalar(speed*dt));
      return;
    }

    // At least 18 m of horizontal space on either side of the launch area.
    const tangent = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const base = Math.max(harborDistance, launchLine + 18 / (tangent * camera.aspect));
    camera.position.set(0, 7, base);
    aim.copy(home);
    if (this.mode === 'overview') {
      let extra = fitGiant(active, camera.aspect, tangent, height, base);
      if (extra < this.pullback) {
        if (!this.returnTime) this.returnFrom = this.pullback;
        this.returnTime += dt;
        extra = MathUtils.lerp(this.returnFrom, extra, smoothstep(this.returnTime, 0, 1.35));
      } else this.returnTime = 0;
      this.pullback = extra;
      aim.y -= 4 * smoothstep(extra, 0, .8);
      this.setZoom(1 / (1 + extra));
    }
    if (rocket) {
      const afterBurst = rocket.age - rocket.variant.flight;
      const hold = rocket.size === 0 ? .9 : .4;
      const weight = smoothstep(rocket.age, 0, .85) * (1 - smoothstep(afterBurst, hold, 1.95));
      const distance = Math.max(5.5, radii[rocket.size] * 3.65 / Math.min(1, camera.aspect));
      movement.copy(rocket.pos);
      movement.y += 1;
      movement.z += distance;
      camera.position.lerp(movement, weight);
      aim.lerp(rocket.pos, weight);
      if (afterBurst >= 1.95) this.rocket = null;
    }
    camera.lookAt(aim);
    if(this.transition && this.rocket){
      const blend = smoothstep(rocket.age - this.transition.start,0,.58);
      camera.position.lerp(this.transition.from,1-blend);
      camera.quaternion.slerp(this.transition.rotation,1-blend);
      if(blend>=1) this.transition=null;
    } else this.transition=null;
  }
}

// Slots contain a position and quaternion. Saving never overwrites the factory views.
const views = [
  [[-2.8,1.65,4.85],[2.5,5.9,-2]],
  [[-6,1.85,50.7],[0,11,-4]],
  [[22,24,34],[-2,7,-4]]
];
export function bookmarks(rig,storage) {
  return {
    save(index) {
      const cam=rig.camera;
      try {
        storage().setItem('pier07-view-'+index, JSON.stringify([...cam.position.toArray(),...cam.quaternion.toArray()]));
        return true;
      } catch {return false;}
    },
    recall(index,original=false) {
      const cam=rig.camera;
      rig.setMode('free');
      rig.setZoom(1);
      let saved;
      try { if(!original) saved=JSON.parse(storage().getItem('pier07-view-'+index)); } catch {}
      if(Array.isArray(saved)&&saved.length===7&&saved.every(Number.isFinite)) {
        cam.position.fromArray(saved);
        cam.quaternion.fromArray(saved,3).normalize();
      } else {
        const [eye,target]=views[index];
        cam.position.fromArray(eye);
        cam.lookAt(...target);
      }
      cam.updateMatrixWorld();
    }
  };
}
