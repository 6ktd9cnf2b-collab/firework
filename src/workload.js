import * as T from 'three';
import { createHouse } from './house.js';

// Stand-ins for #4 and #6; benchmark reports explicitly record the missing systems.
export function workload({scene,camera,house}, scenario, seed) {
  const collapse = scenario === 'collapse';
  const count = scenario === 'single' ? 1 : 25;
  const pieces = collapse ? [...house.pieces, ...createHouse(scene,-10).pieces] : [];
  const start = pieces.map(p=>p.position.clone());
  const random = () => (seed = Math.imul(1664525, seed)+1013904223>>>0)/4294967296;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(Float32Array.from({length:3*600},()=>random()-.5),3));
  const clouds = Array.from({length:count},(_,i)=>{
    const cloud = new T.Points(geometry,new T.PointsMaterial({color: i%2?0x55abff:0xffbb33,size:.08}));
    cloud.position.set(random()*30-15,11+random()*11,0);
    scene.add(cloud);
    return cloud;
  });
  return {
    placeholders: ['Blüten',...(collapse?['Einstürze']:[])],
    update(time){
      const t=time%6;
      camera.position.x=4*Math.sin(time*.4);
      camera.lookAt(0,11,-8);
      clouds.forEach(c=>c.scale.setScalar(Math.min(t*5,10)));
      pieces.forEach((p,i)=>{p.position.y=Math.max(1.5,start[i].y-4.9*t*t);});
      return {particles:600*count, lights:4, bodies:pieces.length, blooms:count};
    }
  };
}
