import * as T from 'three';
import { cracker } from './flight.js';

const { clamp, smoothstep, lerp }=T.MathUtils;
const hidden=new T.Matrix4().makeScale(0,0,0);
const unit=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5));
const transform=new T.Object3D(), pivot=new T.Matrix4(), scratch=new T.Matrix4();
const tint=new T.Color();
const offsets=[0,.36,.68,1];
const sides=[[0,1],[1,0],[0,-1],[-1,0]];

function write(piece,matrix) {
  piece.mesh.setMatrixAt(piece.index,matrix);
  piece.mesh.instanceMatrix.needsUpdate=true;
}

// Keep undamaged houses in their shared static batches. On impact the four
// walls split into independently moving panels with the original shop UVs.
function panelGeometry(col,row) {
  const box=new T.BoxGeometry();
  const {uv,normal}=box.attributes;
  const colors=[];
  for(let i=0;i<uv.count;i++){
    const front=normal.getZ(i)>.5;
    const c=front ? .82 : .19;
    colors.push(c,c,c);
    uv.setXY(i,front ? (col+uv.getX(i))/3 : .025,
      front ? lerp(offsets[row],offsets[row+1],uv.getY(i)) : .42);
  }
  box.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return box;
}

function fracture(root,house,panels,stone) {
  const surface=new T.MeshStandardMaterial({map:house.material.map,vertexColors:true,roughness:.94});
  const walls=new T.BatchedMesh(36,9*24,9*36,surface);
  const ids=panels.map(panel=>walls.addGeometry(panel));
  for(let i=0;i<36;i++) walls.addInstance(ids[i%9]);
  walls.sortObjects=walls.perObjectFrustumCulled=false;
  const rubble=new T.InstancedMesh(stone,new T.MeshStandardMaterial({roughness:.87}),72);
  for(const mesh of [walls,rubble]){
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.boundingSphere=new T.Sphere(new T.Vector3(house.x,5,house.z),16);
    root.add(mesh);
  }
  return {walls,rubble,boxes:Array.from({length:36},()=>new T.Box3())};
}

function draw(house) {
  const {x,z,w,d,h,parts,breach,level,age,seed}=house;
  const {walls,rubble,boxes}=house.fracture;
  const full=level===2;
  let state=seed;
  const rand=()=> (state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  const fall=full ? smoothstep(age,.42,2.1) : 0;
  // A falling section rotates out of its frame. Its lowest edge stays
  // above the pavement after contact, even on a tilted landing.
  for(let face=0;face<4;face++){
    const [nx,nz]=sides[face];
    const width=(nx?d:w)/3, depth=(nx?w:d)/2;
    for(let i=0;i<9;i++){
      const index=face*9+i, row=Math.floor(i/3), col=i%3;
      const height=h*(offsets[row+1]-offsets[row]);
      const y=h*offsets[row]+height/2;
      const first=index===breach;
      const delay=first ? 0 : .15+row*.21+rand()*.32;
      const t=first ? house.prior+age : full ? Math.max(0,age-delay) : 0;
      const duration=Math.sqrt(2*y/9.81)+.24;
      const travel=smoothstep(t,0,duration);
      const outward=first || rand()>.66;
      const pitch=(outward?1:-1)*(.84+.86*rand())*travel;
      const yaw=face*Math.PI/2+(rand()-.5)*.81*travel;
      const span=(col-1)*width+(rand()-.5)*travel;
      const distance=depth-.13+(outward ? .32 : -1.6)*travel;
      const floor=(Math.abs(Math.cos(pitch))*height+.26*Math.abs(Math.sin(pitch)))/2
        +row*travel*.19;
      const bounce=Math.max(0,.15-7*(t-duration-.145)**2);
      const lift=Math.max(floor,y-4.905*t*t)+bounce;
      transform.position.set(x+nx*distance+nz*span,lift,z+nz*distance-nx*span);
      transform.rotation.set(pitch,yaw,0,'YXZ');
      transform.scale.set(width*(1-.2*travel),height,.26);
      transform.updateMatrix();
      walls.setMatrixAt(index,transform.matrix);
      boxes[index].copy(unit).applyMatrix4(transform.matrix);
    }
  }

  // The cornices, awnings and chimney settle with the roof. The clock
  // tower tips on a separate hinge so that its faces stay attached.
  for(let i=1;i<parts.length;i++){
    const piece=parts[i];
    const tower=house.towerStart!==undefined && i>=house.towerStart;
    const t=tower && full ? smoothstep(age,.88,2.6) : fall;
    const anchor=tower ? h : 0;
    transform.position.set(x+.36*t,anchor*(1-.8*fall)+t*.16,z-.35*t);
    transform.rotation.set(t*(tower ? 1.12 : .062),t*.17,t*(tower ? .29 : -.085));
    transform.scale.set(1-.24*t,1-t*(tower ? .56 : .80),1-.24*t);
    transform.updateMatrix();
    pivot.makeTranslation(-x,-anchor,-z);
    scratch.multiplyMatrices(transform.matrix,pivot).multiply(piece.matrix);
    write(piece,scratch);
  }

  let count=0;
  function chunk(dx,y,dz,width,height,depth,color,tilt=0,yaw=0) {
    transform.position.set(x+dx,y,z+dz);
    transform.rotation.set(0,yaw,tilt,'YXZ');
    transform.scale.set(width,height,depth);
    transform.updateMatrix();
    rubble.setMatrixAt(count,transform.matrix);
    rubble.setColorAt(count++,tint.setHex(color));
  }
  // Dark interior behind a broken bay, split floor slabs and exposed beams.
  const core=h*(1-.86*fall);
  chunk(0,core/2,0,w*.72,core,d*.72,0x282432);
  for(let row=1;row<=3;row++){
    for(const s of [-1,1]){
      const tilt=(rand()-.5)*.53*fall;
      chunk(s*w*.235,core*offsets[row],0,w*.47,.19,d*(.97-.16*fall),0x897972,tilt,s*.12*fall);
    }
  }
  const [nx,nz]=sides[Math.floor(breach/9)];
  const bay=(breach%3-1)*(nx?d:w)/3;
  for(let i=0;i<60;i++){
    const size=.14+rand()*.58, tilt=(rand()-.5)*1.9;
    const scatter=bay+(rand()-.5)*3.1;
    const dist=(nx?w:d)/2+rand()*.83;
    const dx=lerp(nx*dist+nz*scatter,(rand()-.5)*(w+1.6),fall);
    const dz=lerp(nz*dist-nx*scatter,(rand()-.5)*(d+1.6),fall);
    const height=.15+rand()*.24;
    const lift=(Math.abs(Math.cos(tilt))*height+Math.abs(Math.sin(tilt))*size)/2;
    const yaw=rand()*6;
    if(i<14 || fall>.01)
      chunk(dx,lift,dz,size,height,.26,[0x9d6450,0x786f68,0xb6acab,0x434554][i%4],tilt,yaw);
  }
  rubble.count=count;
  rubble.instanceMatrix.needsUpdate=rubble.instanceColor.needsUpdate=true;
}

function impactPanel(house,point) {
  const dx=point.x-house.x, dz=point.z-house.z;
  const face=Math.abs(dx)/house.w>Math.abs(dz)/house.d ? (dx>0?1:3) : (dz>0?0:2);
  const [nx,nz]=sides[face];
  const u=(dx*nz-dz*nx)/(nx?house.d:house.w);
  return face*9+clamp(Math.floor((u+.5)*3),0,2);
}

export function createTownDamage(root,houses) {
  const panels=Array.from({length:9},(_,i)=>panelGeometry(i%3,Math.floor(i/3)));
  const stone=new T.BoxGeometry();
  const colliders=[];
  const active=new Set(), dirty=new Set();
  for(const house of houses){
    house.intact=house.box.clone();
    house.level=0;
    house.state='intact';
  }
  let version=0;

  function apply(house,data,settled) {
    house.fracture??=fracture(root,house,panels,stone);
    if(!house.level) colliders.push(...house.fracture.boxes);
    Object.assign(house,data);
    house.fracture.walls.visible=house.fracture.rubble.visible=true;
    write(house.parts[0],hidden);
    house.duration=house.level===2 ? 3 : 1.25;
    house.age=settled ? house.duration : 0;
    house.state=house.level===1 ? 'damaged' : settled ? 'ruin' : 'collapsing';
    if(!settled) active.add(house);
    dirty.add(house);
  }

  function hit(shot,impact) {
    if(shot.type!==cracker || shot.size<2) return;
    const giant=shot.size===3;
    for(const house of houses){
      if(house.level===2) continue;
      const distance=house.intact.distanceToPoint(shot.pos);
      if(distance>(giant?9:6)) continue;
      const point=house.intact.clampPoint(shot.pos,new T.Vector3());
      point.y=1.36;
      const damaged=house.level===1;
      const level=damaged || distance<=(giant?5:2.5) ? 2 : 1;
      const breach=damaged ? house.breach : impactPanel(house,point);
      const prior=damaged ? house.age : 0;
      const seed=damaged ? house.seed : shot.seed;
      apply(house,{level,breach,prior,seed},false);
      impact('glass',point,shot.seed);
    }
  }

  function step(dt,impact) {
    for(const house of active){
      const before=house.age;
      house.age=Math.min(before+dt,house.duration);
      if(house.level===2){
        for(const t of [.18,1.12,1.87]) if(before<t && house.age>=t){
          const [nx,nz]=sides[Math.floor(house.breach/9)];
          const pos=new T.Vector3(house.x+nx*house.w/2,.7,house.z+nz*house.d/2);
          impact('concrete',pos,house.seed);
        }
      }
      dirty.add(house);
      if(house.age>=house.duration){
        active.delete(house);
        if(house.level===2) house.state='ruin';
      }
    }
  }
  function update() {
    if(!dirty.size) return;
    version++;
    for(const house of dirty){
      draw(house);
      const fall=house.level===2 ? smoothstep(house.age,.42,2.1) : 0;
      house.box.max.y=lerp(house.intact.max.y,house.towerStart?5.8:3.1,fall);
      const inset=fall*.38;
      house.box.min.x=house.intact.min.x+inset;
      house.box.min.z=house.intact.min.z+inset;
      house.box.max.x=house.intact.max.x-inset;
      house.box.max.z=house.intact.max.z-inset;
    }
    dirty.clear();
  }
  function reset() {
    active.clear();
    dirty.clear();
    colliders.length=0;
    for(const house of houses){
      if(!house.level) continue;
      for(const piece of house.parts) write(piece,piece.matrix);
      house.fracture.walls.visible=house.fracture.rubble.visible=false;
      house.box.copy(house.intact);
      house.level=0;
      house.state='intact';
      version++;
    }
  }
  return {houses,hit,step,update,reset,panels:colliders,
    blocked(point,walking){
      if(!walking) return colliders.some(box=>box.distanceToPoint(point)<.2);
      const {x,z}=point;
      return colliders.some(b=>b.min.y<1.9 && x>b.min.x-.3 && x<b.max.x+.3 && z>b.min.z-.3 && z<b.max.z+.3);
    },
    get moving(){return active.size;},
    get geometryVersion(){return version;},
    snapshot(){
      return houses.map(({level,breach,prior,seed})=>level?{level,breach,prior,seed}:null);
    },
    restore(snapshot){
      reset();
      snapshot.forEach((data,i)=>{if(data) apply(houses[i],data,true);});
      update();
    }
  };
}
