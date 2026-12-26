import { MathUtils, Vector3 } from 'three';
import { radii } from './flight.js';

const { clamp, smoothstep } = MathUtils;
const home = new Vector3(0, 11, -8);
const movement = new Vector3();
const aim = new Vector3();

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.keys = new Set();
    this.reset();
  }

  reset() {
    this.setMode('overview');
  }

  setMode(mode) {
    this.mode = mode;
    this.keys.clear();
    this.rocket = null;
    this.transition = null;
    if (mode === 'free') this.camera.rotation.reorder('YXZ');
    else this.update(0);
  }

  track(rocket) {
    // Stay with the first rocket of a salvo rather than jumping back to the pad.
    if (this.mode !== 'follow' || !rocket || (this.rocket && !this.rocket.opened)) return;
    if (this.rocket || rocket.age>0) {
      this.transition = { start:rocket.age, from:this.camera.position.clone(), rotation:this.camera.quaternion.clone() };
    }
    this.rocket = rocket;
  }

  rotate(dx, dy) {
    if (this.mode !== 'free') return;
    const { rotation } = this.camera;
    rotation.y -= dx * .003;
    rotation.x = clamp(rotation.x - dy * .003, -1.52, 1.52);
  }

  zoom(deltaY) {
    if (this.mode !== 'free') return;
    this.camera.translateZ(clamp(deltaY * .025, -8, 8));
    this.camera.position.y = Math.max(1, this.camera.position.y);
  }

  update(dt) {
    const { camera, keys, rocket } = this;
    if (this.mode === 'free') {
      const speed = keys.has('ShiftLeft') ? 30 : 10;
      movement.set(keys.has('KeyD') - keys.has('KeyA'), 0, keys.has('KeyS') - keys.has('KeyW'));
      movement.applyQuaternion(camera.quaternion);
      movement.y += keys.has('KeyE') - keys.has('KeyQ');
      camera.position.addScaledVector(movement.normalize(), speed * dt);
      camera.position.y = Math.max(1, camera.position.y);
      return;
    }

    // At least 18 m of horizontal space on either side of the launch area.
    const halfWidth = Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    camera.position.set(0, 7, Math.max(48, 3 + 18 / halfWidth));
    aim.copy(home);
    if (rocket) {
      const afterBurst = rocket.age - rocket.variant.flight;
      const weight = smoothstep(rocket.age, 0, .85) * (1 - smoothstep(afterBurst, .18, 1.95));
      const distance = Math.max(22, radii[rocket.size] * 2.8 / Math.min(1, camera.aspect));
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
