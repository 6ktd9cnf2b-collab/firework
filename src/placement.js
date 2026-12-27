import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cracker, fountain, fireworks, effectScale } from './flight.js';
import { halo } from './pier.js';

const capacity=40;
const ground=new T.Plane(new T.Vector3(0,1,0),0);
const up=new T.Vector3(0,1,0);

function model(type) {
  const parts=[];
  function tube(bottom,top,height,y,color,angle=0,x=0) {
    const geometry=new T.CylinderGeometry(top,bottom,height,20).rotateZ(angle).translate(x,y,0);
    const tint=new T.Color(color), rgb=[];
    for(let i=0;i<geometry.attributes.position.count;i++) rgb.push(tint.r,tint.g,tint.b);
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    parts.push(geometry);
  }
  const gold=0xffc364, dark=0x26202e, white=0xffefd0;
  tube(.25,.23,.065,.033,dark);
  if(type===cracker){
    tube(.18,.18,.55,.34,0xfd2626);
    for(const y of [.12,.21,.49,.58]) tube(.185,.185,.032,y,gold);
    tube(.176,.176,.025,.624,white);
    tube(.016,.01,.17,.703,dark,-.5,.04);
    tube(.022,.022,.038,.775,0xff5322,-.5,.08);
  } else if(type===fountain){
    tube(.24,.044,.54,.33,0xff8616);
    for(const y of [.15,.3,.45]) tube(.282-y*.36,.26-y*.36,.055,y,dark);
  } else {
    tube(.033,.033,.52,.3,gold);
    tube(.124,.124,.43,.65,fireworks[type].color);
    for(const y of [.48,.75,.81]) tube(.127,.127,.039,y,white);
    tube(.184,0,.305,1.015,0xeb3442);
  }
  // Bake the colours into a single draw per device.
  const geometry=mergeGeometries(parts);
  for(const g of parts) g.dispose();
  return geometry;
}

export function createPlacement(town,camera,flight,reactions,settings) {
  const placed=[], pool=[], models=new Map();
  const group=new T.Group();
  town.root.add(group);
  const marker=new T.Mesh(new T.RingGeometry(.36,.405,48),
    new T.MeshBasicMaterial({color:0xffcc79,toneMapped:false}));
  marker.rotation.x=-Math.PI/2;
  group.add(marker);
  const base=new T.Mesh(new T.CircleGeometry(.33,32),
    new T.MeshBasicMaterial({color:0x0b0b17,transparent:true,opacity:.73}));
  base.rotation.x=-Math.PI/2;
  base.position.y=.018;
  const paper=new T.MeshStandardMaterial({vertexColors:true,emissive:0x341506,roughness:.65});
  const raycaster=new T.Raycaster(), point=new T.Vector3(), hit=new T.Vector3();
  const props=reactions.objects.filter(o=>o.inTown);
  const trunk=new T.Box3(), trunkSize=new T.Vector3(.5,3,.5);
  let hover;
  const selection={type:cracker,size:2};

  function locate(cursor) {
    if(cursor){
      camera.updateMatrixWorld();
      raycaster.setFromCamera(cursor,camera);
      if(!raycaster.ray.intersectPlane(ground,point)) return false;
    } else {
      point.set(0,0,-4).applyAxisAngle(up,camera.rotation.y).add(camera.position);
      point.y=0;
      raycaster.ray.origin.copy(camera.position);
      raycaster.ray.direction.subVectors(point,camera.position).normalize();
    }
    const distance=camera.position.distanceToSquared(point);
    if(distance<3.4 || distance>18**2 || town.blocked(point) || town.occluded(camera.position,point)) return false;
    for(const obj of props){
      // The tree crown overhangs the walkable pavement.
      const box=obj.kind==='tree' && !obj.broken ? trunk.setFromCenterAndSize(obj.origin,trunkSize) : obj.box;
      if(box.distanceToPoint(point)<.44 ||
         (raycaster.ray.intersectBox(box,hit) && hit.distanceToSquared(camera.position)<distance)) return false;
    }
    const near=r=>(r.origin.x-point.x)**2+(r.origin.z-point.z)**2<1;
    return !placed.some(near) && !flight.pending.some(near) &&
      !flight.active.some(r=>r.type===fountain && near(r));
  }

  function place(cursor,preview=false) {
    if(!preview && placed.length>=capacity) return 'Bis zu 40 Stück gleichzeitig';
    if(!locate(cursor)) return 'Wähle eine freie Stelle auf dem Boden in deiner Nähe';
    const {type,size}=selection;
    const origin=point.clone();
    origin.y=(type===cracker ? .3 : .61)*(.78+size*.16);
    const target=origin.clone();
    if(fireworks[type].flight) target.y=12+effectScale(type,size).radius;
    const shot={type,size,origin,target};
    if(preview) flight.launch({...shot,intro:true,delayTicks:144,fuseTicks:144});
    else placed.push(shot);
  }

  function fire() {
    if(!placed.length) return 'Zuerst auf den Boden klicken oder E drücken';
    if(placed.length+flight.pending.length+flight.active.length>capacity) return 'Kurz warten …';
    for(const [i,shot] of placed.entries()){
      const fuseTicks=144+i*18;
      flight.launch({...shot,fuseTicks,delayTicks:fuseTicks});
    }
    placed.length=0;
  }

  function display(shot,index,burning) {
    const {type,size,origin}=shot;
    if(!models.has(type)) models.set(type,model(type));
    if(index>=pool.length) {
      const body=new T.Mesh(models.get(type),paper);
      const spark=halo(.72,0xffaa40);
      body.add(base.clone(),spark);
      group.add(body);
      pool.push({body,spark});
    }
    const {body,spark}=pool[index];
    body.geometry=models.get(type);
    body.visible=true;
    body.position.set(origin.x,.012,origin.z);
    body.scale.setScalar(.78+size*.16);
    spark.visible=burning;
    if(burning){
      spark.position.set(type===cracker ? .08 : 0,type===cracker ? .79 : type===fountain ? .62 : .44,0);
      spark.material.uniforms.strength.value=(settings.flash ? .3 : 1)*(1.6+.5*Math.sin(43*flight.time+index));
    }
  }
  function update(showMarker) {
    marker.visible=!!(showMarker && hover && locate(hover));
    if(marker.visible) marker.position.set(point.x,.034,point.z);
    let count=0;
    for(const shot of placed) display(shot,count++,false);
    for(const shot of flight.pending) {
      if(shot.fuseTicks && shot.startTick-flight.tick<=shot.fuseTicks) display(shot,count++,true);
    }
    for(const shot of flight.active) if(shot.type===fountain) display(shot,count++,false);
    for(let i=count;i<pool.length;i++) pool[i].body.visible=false;
  }
  return {placed,selection,place,fire,update,
    pointAt(cursor){hover=cursor;},
    reset(){placed.length=0;hover=null;update(false);},
  };
}
