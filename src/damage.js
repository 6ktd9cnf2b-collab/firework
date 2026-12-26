import * as T from 'three';

const range = [8.8, 10, 12, 16];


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
    this.kind = house.kind ?? 'hall';
    this.top = Math.max(...house.pieces.map(p => p.userData.row));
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
      return { piece, origin, mesh, cracks, local, collider, intact:collider.clone(), scorched,
        original: mesh.material, velocity: new T.Vector3() };
    });
    this.reset();
  }

  get state() {
    const n=this.broken;
    if(n===this.blocks.length) return 'ruin';
    if(n) return 'partial';
    return this.marked ? 'local' : 'intact';
  }
  distance(pos) {
    let nearest=Infinity;
    for(const b of this.blocks) if(!b.loose && b.delay===null)
      nearest=Math.min(nearest,b.collider.distanceToPoint(pos));
    return nearest;
  }
  get moving() { return this.inMotion; }
  get broken() { return this.blocks.filter(b => b.loose).length; }
  get marked() { return this.blocks.filter(b => b.cracks.parent).length; }

  snapshot() {
    if (this.awake) throw Error('Der Einsturz ist noch nicht abgeschlossen.');
    return this.blocks.map(b => ({
      position: b.piece.position.toArray(), rotation: b.piece.rotation.toArray(),
      scale: b.piece.scale.toArray(), visible: b.piece.visible,
      min: b.collider.min.toArray(), max: b.collider.max.toArray(),
      loose: b.loose, marked: !!b.cracks.parent,
      bounces: b.loose ? b.bounces : 0, seed: b.loose ? b.seed : 0,
    }));
  }

  // Restore the settled geometry after reset without triggering another burst.
  restore(snapshot) {
    this.geometryVersion++;
    this.blocks.forEach((b, i) => {
      const state = snapshot[i];
      b.piece.position.fromArray(state.position);
      b.piece.rotation.fromArray(state.rotation);
      b.piece.scale.fromArray(state.scale);
      b.piece.visible = state.visible;
      b.collider.min.fromArray(state.min);
      b.collider.max.fromArray(state.max);
      b.loose = state.loose;
      b.bounces = state.bounces;
      b.seed = state.seed;
      b.mesh.material = state.loose || state.marked ? b.scorched : b.original;
      if (state.marked) b.piece.add(b.cracks);
      b.piece.updateMatrixWorld(true);
    });
  }

  reset() {
    this.awake=this.contacts=this.inMotion=0;
    this.geometryVersion++;
    for (const b of this.blocks) {
      b.piece.position.copy(b.origin);
      b.piece.rotation.set(0, 0, 0);
      b.piece.scale.setScalar(1);
      b.mesh.material = b.original;
      b.cracks.removeFromParent();
      b.collider.copy(b.intact);
      b.velocity.set(0,0,0);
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
    const impact = first.piece.userData;
    // A missing support also releases the floors above it. Damage from
    // earlier shots stays in place, including a collapse already in progress.
    const bottom = new Map();
    for(const b of candidates){
      const {col,row}=b.piece.userData;
      if(size===1 && b!==first) continue;
      if(size===2 && (Math.abs(col-impact.col)>1 || Math.abs(row-impact.row)>1 || b.distance>range[size])) continue;
      bottom.set(col,Math.min(row,bottom.get(col) ?? Infinity));
    }
    for (const b of candidates) {
      const { col, row } = b.piece.userData;
      if(!bottom.has(col) || row<bottom.get(col)) continue;
      const dx=Math.abs(col-impact.col), dy=Math.abs(row-impact.row);
      // The hall roof folds from bay to bay. Apartments fail floor by floor.
      if(b===first) b.delay=0;
      else if(this.kind==='hall') b.delay=dx*.105+(this.top-row)*.094+.04;
      else b.delay=dx*.075+dy*.16+.055;
      this.awake++;
      b.seed = (seed ^ Math.imul(31 * row + col + 1, 0x9e3779b9)) >>> 0;
      if (!b.delay) this.release(b);
    }
  }

  release(b) {
    b.loose = b.moving = true;
    this.inMotion++;
    b.cracks.removeFromParent();
    b.mesh.material = b.scorched;
    b.age = b.bounces = 0;
    b.spin = (b.seed & 255) / 255 - .5;
    const {row,col}=b.piece.userData;
    b.roof=this.kind==='hall' && row===this.top;
    b.fold=col%2 ? 1 : -1;
    const forward=(b.seed >>> 8 & 255)/255;
    if(b.roof) b.velocity.set(.5*b.spin,-.55,-.4+.6*forward);
    else if(this.kind==='residence') b.velocity.set(2*b.spin,.7+forward, .46+row*.21+forward*.47);
    else b.velocity.set(2.4*b.spin,1.3+forward, .88+forward*.93);
    this.onBreak(b.piece,b);
  }

  step(dt) {
    this.contacts=0;
    if(!this.awake) return;
    for (const b of this.blocks) {
      if (!b.loose && b.delay !== null) {
        b.delay -= dt;
        if (b.delay <= 0) this.release(b);
      }
      if (!b.moving) continue;
      this.contacts++;
      this.geometryVersion++;
      const p = b.piece;
      b.age += dt;
      const crush=T.MathUtils.smoothstep(b.age,0,b.roof ? .55 : .35);
      const oldDepth=p.scale.z;
      // The rear shell stays on the foundation. The front shears away.
      p.scale.set(1-.12*crush,1-(b.roof ? .22 : .35)*crush,1-(b.roof ? .78 : .86)*crush);
      p.position.z+=(oldDepth-p.scale.z)*p.userData.half.z;
      if (b.roof) {
        const hinge=T.MathUtils.smoothstep(b.age,0,1.12);
        p.rotation.set(1.48*hinge,b.spin*.38*hinge,b.fold*(Math.sin(hinge*Math.PI)*.79+.16*hinge));
      } else {
        const flat=this.kind==='hall';
        const tilt=T.MathUtils.smoothstep(b.age,flat?0:.19,flat ? .72 : .98);
        p.rotation.set(tilt*(1.34+.42*b.spin),b.spin*tilt,(flat ? .6 : 1.04)*b.spin*tilt);
      }
      b.velocity.y-=9.81*dt;
      p.position.addScaledVector(b.velocity,dt);
      p.updateMatrix();
      b.collider.copy(b.local).applyMatrix4(p.matrix);
      const floor=b.collider.min.y;
      if(floor<=0){
        p.position.y-=floor;
        b.collider.max.y-=floor;
        b.collider.min.y=0;
        if(b.velocity.y>0 || b.age<.35) continue;
        if(b.bounces++ || b.velocity.y>-2){
          b.moving=false;
          this.awake--;
          this.inMotion--;
          b.velocity.set(0,0,0);
        } else {
          b.velocity.multiplyScalar(.23);
          b.velocity.y*=-.65;
        }
      }
    }
  }
}

export function strike(buildings,rocket){
  if(rocket.size===0){
    // A small opening reaches just one facade even between two buildings.
    const closest=buildings.reduce((a,b)=>a.damage.distance(rocket.pos)<=b.damage.distance(rocket.pos)?a:b);
    closest.damage.hit(rocket);
  } else {
    for(const b of buildings) b.damage.hit(rocket);
  }
}
