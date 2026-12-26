// Keep one take, independent of render cadence. A new group begins only
// after the previous shells and the gameplay-relevant bodies have settled.
export function createRecorder({buildings,reactions,settings,flight,ui}){
  let take, recording=false, cursor=0;
  const button=document.querySelector('#replay');
  const idle=()=>!flight.pending.length && flight.active.every(r=>r.intro) &&
    !buildings.some(b=>b.damage.awake) && !reactions.moving;
  function replace(next){
    recording=false;
    take=next;
    button.disabled=!take;
  }
  function change(){
    const prev=take.changes.at(-1);
    if(prev?.wind===settings.wind && prev.damage===ui.state.damage) return;
    if(take.changes.length>=4096) return overflow();
    take.changes.push({tick:flight.tick-take.start,wind:settings.wind,damage:ui.state.damage});
  }
  function overflow(){
    replace(null);
    ui.notice('Aufnahmelimit erreicht. Für die nächste Aufnahme ausklingen lassen.');
  }
  flight.onSchedule=r=>{
    if(r.intro || settings.mode!=='free') return;
    if(idle()){
      replace({start:flight.tick,buildings:buildings.map(b=>b.damage.snapshot()),
        props:reactions.snapshot(),shots:[],changes:[]});
      recording=true;
      change();
    }
    if(!recording) return;
    if(take.shots.length>=1280) return overflow();
    const {type,size,origin,target,seed}=r;
    // A manual launch can follow a wind change within the same simulation tick.
    const launchWind=r.startTick===flight.tick ? r.wind : undefined;
    take.shots.push({type,size,origin,target,seed,launchWind,delayTicks:r.startTick-take.start});
  };
  function apply(change){
    settings.wind=change.wind;
    ui.state.damage=change.damage;
    document.querySelector('#damage').setAttribute('aria-pressed',String(change.damage));
  }
  flight.beforeStep=()=>{
    if(recording){
      if(idle()) recording=false;
      else change();
    } else if(settings.mode==='replay' && take.changes){
      while(cursor<take.changes.length && take.changes[cursor].tick<=flight.tick)
        apply(take.changes[cursor++]);
    }
  };
  return {
    get take(){return take;},
    remember(show){ replace({show}); },
    finish(){ recording=false; },
    restore(){
      take.buildings.forEach((state,i)=>buildings[i].damage.restore(state));
      reactions.restore(take.props);
      for(const b of buildings) b.draw();
      cursor=1;
      apply(take.changes[0]);
      for(const shot of take.shots) flight.launch(shot);
    }
  };
}
