import { Vector3 } from 'three';
import { createHouse } from './house.js';

export function workload({scene,camera,house,flight,sparks}, scenario, seed) {
  const collapse = scenario === 'collapse';
  const count = scenario === 'single' ? 1 : 25;
  const pieces = collapse ? [...house.pieces, ...createHouse(scene,-10).pieces] : [];
  const start = pieces.map(p=>p.position.clone());
  let round = -1;
  return {
    placeholders: collapse?['Einstürze']:[],
    update(time){
      const t=time%6;
      camera.position.x=4*Math.sin(time*.4);
      camera.lookAt(0,11,-8);
      if(Math.floor(time/6)!==round || (time===0 && !flight.active.length)){
        round=Math.floor(time/6);
        flight.reset();
        flight.state=seed;
        for(let i=0;i<count;i++){
          flight.launch({type:i%2,size:count===1?0:i%4,delay:i*.018,
            target:count===1 ? new Vector3(5,16,1.8) : new Vector3((i%5-2)*8,13+Math.floor(i/5)*2,1.8)});
        }
      }
      pieces.forEach((p,i)=>{p.position.y=Math.max(1.5,start[i].y-4.9*Math.max(0,t-1.6)**2);});
    },
    counts(){
      return {...sparks.stats,lights:4+sparks.stats.lights,bodies:pieces.length};
    }
  };
}
