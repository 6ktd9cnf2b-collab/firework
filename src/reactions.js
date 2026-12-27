import { physicsLimits } from './quality.js';
import * as T from 'three';
import { createImpacts } from './impacts.js';

// A jagged dark recess masks the lit pane after it shatters. The intact
// window is part of the building atlas and is revealed again on reset.
function brokenPane(){
  const vertices=[];
  const shape=new T.Shape();
  shape.moveTo(-.92,-.94);
  for(let i=0;i<14;i++){
    const x=-.92+i*1.84/14, y=-.94;
    shape.lineTo(x+.064,y+.025+(i*7%5)*.045);
    shape.lineTo(x+.13,y);
  }
  shape.lineTo(.92,.94);
  for(let i=0;i<14;i++){
    const x=.92-i*1.84/14;
    const h=(i*17%7)*.043;
    shape.lineTo(x-.045,.92-h);
    shape.lineTo(x-.13,.94);
    vertices.push(x,.94,.003,x-.045,.92-h,.003,x-.045,.92-h,.003,x-.13,.94,.003);
  }
  shape.closePath();
  const hole=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshStandardMaterial({color:0x101521,roughness:.89}));
  const edge=new T.BufferGeometry();
  edge.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  hole.add(new T.LineSegments(edge,new T.LineBasicMaterial({color:0x91b3c9})));
  return hole;
}

export const maxDepth=4;
const reach=[1.6,3,5,7];
const centre=new T.Vector3(), size=new T.Vector3(1.84,1.88,.08);

export function createReactions(scene,settings,buildings,props,sound,events){
  const effects=createImpacts(scene,settings);
  const history=[], objects=[], slabs=[];
  for(const [i,p] of props.entries()){
    const origin=p.root.position.clone();
    const local=new T.Box3().setFromObject(p.root).translate(centre.copy(origin).negate());
    objects.push({...p,id:p.kind+'-'+i,origin,local,inTown:origin.z>40,box:local.clone().translate(origin),
      lightLevel:p.light?.intensity});
  }
  const pane=brokenPane();
  for(const {damage} of buildings) for(const [index,b] of damage.blocks.entries()){
    const {row,col,half}=b.piece.userData;
    const id=damage.kind+'-'+index;
    slabs.push({id,b});
    if(damage.kind==='hall' ? !row && (col===2||col===3) : col===2) continue;
    const hole=pane.clone();
    hole.position.set(0,.05,half.z+.024);
    const local=new T.Box3().setFromCenterAndSize(hole.position,size);
    objects.push({kind:'glass',id:'glass-'+id,block:b,hole,local,
      box:local.clone().translate(b.origin)});
  }

  const limits=physicsLimits(settings);
  const bodies=slabs.length+props.length;
  if(bodies>limits.bodies || bodies*(objects.length+1)>limits.collisions)
    throw Error('Kapazität für Hauptteile überschritten');
  const targets=objects.slice();
  let tick=0, contacts=0, moving=0, maxContacts=0, lastBroken=0;
  function snapshot() {
    if (moving) throw Error('Die Umgebung bewegt sich noch.');
    return objects.map(obj => {
      const state = {
        broken: obj.broken, landed: obj.landed,
        min: obj.box.min.toArray(), max: obj.box.max.toArray(),
      };
      if (obj.block) return state;
      const root = obj.root;
      state.position = root.position.toArray();
      state.rotation = root.rotation.toArray();
      state.scale = root.scale.toArray();
      state.visible = root.visible;
      if (obj.light) {
        state.intensity = obj.light.intensity;
        state.lit = obj.light.visible;
      }
      if (obj.bulbs) state.bulbs = obj.bulbs.map(m => m.visible);
      return state;
    });
  }

  // Building pieces have already been restored. Do not replay old impacts.
  function restore(saved) {
    targets.length = 0;
    objects.forEach((obj, i) => {
      const state = saved[i];
      obj.broken = state.broken;
      obj.landed = state.landed;
      obj.box.min.fromArray(state.min);
      obj.box.max.fromArray(state.max);
      if (!obj.broken) targets.push(obj);
      if (obj.block) {
        if (obj.broken) obj.block.piece.add(obj.hole);
        return;
      }
      const root = obj.root;
      root.position.fromArray(state.position);
      root.rotation.fromArray(state.rotation);
      root.scale.fromArray(state.scale);
      root.visible = state.visible;
      if (obj.light) {
        obj.light.intensity = state.intensity;
        obj.light.visible = state.lit;
      }
      obj.bulbs?.forEach((m, j) => { m.visible = state.bulbs[j]; });
      root.updateMatrixWorld(true);
    });
  }

  function reset(){
    tick=contacts=moving=maxContacts=lastBroken=history.length=0;
    for(let i=0;i<objects.length;i++) targets[i]=objects[i];
    effects.reset();
    for(const obj of objects){
      obj.broken=obj.moving=obj.landed=false;
      obj.elapsed=0;
      if(obj.block){
        obj.hole.removeFromParent();
        obj.box.copy(obj.local).translate(obj.block.origin);
        continue;
      }
      obj.root.position.copy(obj.origin);
      obj.root.rotation.set(0,0,0);
      obj.root.updateMatrixWorld(true);
      obj.box.copy(obj.local).translate(obj.origin);
      if(obj.light) obj.light.intensity=obj.lightLevel;
      for(const m of obj.bulbs??[]) m.visible=true;
    }
  }

  function breakObject(obj,source,depth,seed){
    if(obj.broken || depth>maxDepth) return;
    obj.broken=true;
    obj.depth=depth;
    obj.seed=seed;
    const pos=obj.box.getCenter(centre);
    if(obj.block) obj.block.piece.add(obj.hole);
    else {
      obj.moving=true;
      moving++;
      obj.direction=pos.x>0 ? -1 : 1;
      if(obj.light) obj.light.intensity=0;
      for(const m of obj.bulbs??[]) m.visible=false;
      if(obj.kind==='lamp') pos.y=obj.box.max.y-.15;
    }
    const detail={id:obj.id,kind:obj.kind,source,depth,tick};
    history.push(detail);
    sound.impact(obj.kind,pos,seed);
    effects.emit(obj.kind,pos,seed);
    events.dispatchEvent(new CustomEvent('impact',{detail}));
  }

  function hit(rocket){
    let best=Infinity,closest;
    for(const obj of objects){
      if(obj.broken) continue;
      const d=obj.box.distanceToPoint(rocket.pos);
      if(d>reach[rocket.size]) continue;
      if(rocket.size>0) breakObject(obj,'burst',0,rocket.seed);
      else if(d<best){best=d;closest=obj;}
    }
    if(closest) breakObject(closest,'burst',0,rocket.seed);
  }

  function collide(box,id,depth,seed,owner){
    if(depth>maxDepth) return;
    for(let i=0;i<targets.length;i++){
      const obj=targets[i];
      if(obj.broken || (owner && obj.block===owner)) continue;
      contacts++;
      if(box.max.x<obj.box.min.x || box.min.x>obj.box.max.x) continue;
      if(box.intersectsBox(obj.box)) breakObject(obj,id,depth,seed);
    }
  }

  function step(dt,enabled){
    tick++;
    contacts=moving;
    for(const b of buildings) contacts+=b.damage.contacts;
    effects.step(dt);
    if(!contacts && !buildings.some(b=>b.damage.awake) && history.length===lastBroken) return;
    if(lastBroken!==history.length){
      let n=0;
      for(const obj of targets) if(!obj.broken) targets[n++]=obj;
      targets.length=n;
      lastBroken=history.length;
    }
    for(const obj of objects){
      if(obj.block){
        if(!obj.broken && obj.block.loose){
          obj.block.piece.updateMatrix();
          obj.box.copy(obj.local).applyMatrix4(obj.block.piece.matrix);
          if(!obj.landed && obj.block.bounces){
            obj.landed=true;
            if(enabled) breakObject(obj,obj.id.slice(6),1,obj.block.seed);
          }
        }
        continue;
      }
      if(!obj.moving) continue;
      obj.elapsed+=dt;
      const t=Math.min(1,obj.elapsed/(obj.kind==='sign' ? .61 : obj.kind==='lamp' ? .88 : 1.16));
      const angle=Math.PI*.5*(t*t*(2-t));
      if(obj.kind!=='tree'){
        // A loose post rolls onto its face, keeping its base close to the pavement.
        obj.root.rotation.set(0,obj.direction*angle,obj.direction*angle,'ZXY');
        if(obj.kind==='sign') obj.root.position.x=obj.origin.x-obj.direction*.47*t;
      } else obj.root.rotation.z=obj.direction*angle;
      obj.root.position.y=obj.origin.y*(1-t*t);
      obj.root.updateMatrix();
      obj.box.copy(obj.local).applyMatrix4(obj.root.matrix);
      if(obj.box.min.y<0){
        obj.root.position.y-=obj.box.min.y;
        obj.box.max.y-=obj.box.min.y;
        obj.box.min.y=0;
      }
      obj.moving=t<1;
      if(!obj.moving) moving--;
      if(enabled && t>.15) collide(obj.box,obj.id,obj.depth+1,obj.seed);
    }
    if(enabled) for(const {b,id} of slabs) {
      if(!b.moving) continue;
      if(b.age===dt) {
        sound.impact('concrete',b.origin,b.seed);
        effects.emit('concrete',b.origin,b.seed);
      }
      collide(b.collider,id,1,b.seed,b);
    }
    maxContacts=Math.max(maxContacts,contacts);
  }
  reset();
  return {objects,history,hit,step,reset,snapshot,restore,effects,draw:lamps=>effects.draw(lamps),
    get contacts(){return contacts;},
    get maxContacts(){return maxContacts;},
    get moving(){return moving;},
    contains:pos=>objects.some(o=>{
      if(o.block) return false;
      if(o.kind==='tree' && !o.broken && pos.y<2){
        // Below the crown only the trunk and planter obstruct the camera.
        const radius=pos.y<.9 ? .88 : .36;
        return (pos.x-o.origin.x)**2+(pos.z-o.origin.z)**2<radius**2;
      }
      return o.box.distanceToPoint(pos)<.16;
    })};
}
