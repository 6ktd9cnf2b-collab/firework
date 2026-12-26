import { Vector3 } from 'three';
import { patternAge } from './flight.js';

export function launchFinale(flight){
  for(let i=0;i<25;i++){
    flight.launch({type:i%12,size:i%4,delay:i*.018,
      target:new Vector3((i%5-2)*8,13+Math.floor(i/5)*2,1.8)});
  }
}

export function workload(app,scenario,seed){
  const {camera,buildings,reactions,flight,sparks,smoke,ui,sound}=app;
  ui.state.damage=scenario==='collapse';
  let round=-1;
  return {
    placeholders: [],
    update(time){
      // Each cycle has its own simulation clock. Keep sub-frame overshoot
      // when the frame crossing the six-second boundary arrives late.
      if(Math.floor(time/6)!==round || time===0){
        round=Math.floor(time/6);
        app.reset();
        flight.state=seed;
        if(scenario==='single') flight.launch();
        else launchFinale(flight);
      }
      camera.position.x=4*Math.sin(time*.4);
      camera.lookAt(0,11,-8);
      return time%6-app.time;
    },
    counts(){
      const hall=buildings[0].damage.moving, house=buildings[1].damage.moving;
      const moving=Number(hall>0)+Number(house>0);
      // Count only opened shells that have begun visible expansion and
      // have not yet reached the early end of their shader's fade interval.
      let visible=0;
      for(const r of flight.active) if(r.opened){
        const age=patternAge(r);
        if(age>.08 && age<.7*r.variant.duration) visible++;
      }
      return {...sparks.stats,visible,hall,house,lights:5+sparks.stats.lights,
        bodies:hall+house+reactions.moving,collisions:reactions.maxContacts,
        fragments:buildings.reduce((n,b)=>n+b.fragments,reactions.effects.count),
        impacts:reactions.history.length,smoke:smoke.count,voices:sound.voices.size,
        dust:buildings.reduce((n,b)=>n+b.motes,0),
        concurrentCollapses:visible===25 ? moving : 0};
    }
  };
}
