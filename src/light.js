import { budget } from './quality.js';
import * as T from 'three';
import { patternAge } from './flight.js';

// Give the strongest source the single shadow cube. Other lights add local fill.
export function lightRig(scene, renderer, buildings, settings, townDamage) {
  const lamps=Array.from({length:4},()=>{
    const source=new T.PointLight(0xffcc88,0,60,2);
    scene.add(source);
    return source;
  });
  const primary=lamps[0];
  primary.shadow.mapSize.set(256,256);
  primary.shadow.camera.near=.35;
  primary.shadow.camera.far=60;
  primary.shadow.bias=-.001;
  primary.shadow.normalBias=.045;
  primary.shadow.autoUpdate=false;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  for(const building of buildings) {
    for(const block of building.damage.blocks) block.mesh.castShadow=true;
  }
  scene.traverse(obj=>{
    if(obj.isMesh && obj.material.isMeshStandardMaterial) obj.receiveShadow=true;
  });
  const selection=[];
  const shadowPosition=new T.Vector3();
  const sources=[...buildings.map(b=>b.damage),townDamage];
  const versions=sources.map(()=>-1);
  let exposure=1.05;
  function update(active,dt) {
    selection.length=0;
    for(const r of active) {
      const t=patternAge(r);
      const envelope=r.opened ?
        (1.7*Math.exp(-t*5)+.6*Math.exp(-t*1.1))*Math.max(0,1-t/r.variant.duration) :
        .05+.035*Math.sin(r.age*7)**2;
      const brightness=r.variant.shape==='fountain' ?
        (42+14*Math.sin(t*37))*Math.min(1,r.variant.duration-t) :
        r.opened?Math.min(3900,(180+150*r.scale.radius)*envelope):envelope*390;
      r.brightness=settings.flash ? brightness*.14 : brightness;
      selection.push(r);
    }
    selection.sort((a,b)=>b.brightness-a.brightness);
    let total=0;
    const limits=budget(settings);
    const count=settings.lighting?Math.min(limits.lights,selection.length):0;
    for(let i=0;i<lamps.length;i++){
      const light=lamps[i];
      light.visible=i<limits.lights;
      if(i>=count) {light.intensity=0;continue;}
      const r=selection[i];
      light.color.set(r.variant.color);
      light.position.copy(r.pos);
      light.intensity=r.brightness/Math.sqrt(Math.max(1,count*.61));
      total+=light.intensity;
    }
    // Cube depth is independent of intensity, colour and the viewing camera.
    // Rebuild it on a moving source, a displaced building or a profile change.
    const enabled=limits.shadows && settings.shadows && settings.lighting;
    const dirty=primary.shadow.needsUpdate || !primary.castShadow || !primary.shadow.map || !shadowPosition.equals(primary.position) ||
      sources.some((source,i)=>versions[i]!==source.geometryVersion);
    primary.castShadow=enabled;
    primary.shadow.needsUpdate=enabled && dirty;
    if(primary.shadow.needsUpdate){
      shadowPosition.copy(primary.position);
      for(let i=0;i<sources.length;i++) versions[i]=sources[i].geometryVersion;
    }
    const target=1.05/(1+Math.min(.33,total/14000));
    exposure+=(target-exposure)*(1-Math.exp(-dt*(target<exposure?9:3)));
    renderer.toneMappingExposure=exposure;
    return count;
  }
  return {lamps,update,reset(){exposure=1.05;update([],0);}};
}
