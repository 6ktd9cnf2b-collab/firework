import { Vector3 } from 'three';

export function workload({camera,buildings,reactions,flight,sparks,smoke,ui}, scenario, seed) {
  const collapse = scenario === 'collapse';
  const count = scenario === 'single' ? 1 : 25;
  ui.state.damage=collapse;
  let round = -1;
  return {
    placeholders: [],
    update(time){
      camera.position.x=4*Math.sin(time*.4);
      camera.lookAt(0,11,-8);
      if(Math.floor(time/6)!==round || time===0){
        round=Math.floor(time/6);
        for(const b of buildings) b.reset();
        reactions.reset();
        flight.reset();
        flight.state=seed;
        for(let i=0;i<count;i++){
          flight.launch({type:i%12,size:count===1?0:i%4,delay:i*.018,
            target:count===1 ? new Vector3(5,16,1.8) : new Vector3((i%5-2)*8,13+Math.floor(i/5)*2,1.8)});
        }
      }
    },
    counts(){
      const bodies=buildings.reduce((n,b)=>n+b.damage.moving,0);
      const moving=buildings.filter(b=>b.damage.moving>0).length;
      return {...sparks.stats,lights:5+sparks.stats.lights,bodies:bodies+reactions.moving,
        collisions:reactions.maxContacts,fragments:buildings.reduce((n,b)=>n+b.fragments,reactions.effects.count),
        impacts:reactions.history.length,smoke:smoke.count,dust:buildings.reduce((n,b)=>n+b.motes,0),
        concurrentCollapses:sparks.stats.blooms===25 ? moving : 0};
    }
  };
}
