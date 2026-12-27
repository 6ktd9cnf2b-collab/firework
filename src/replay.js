// Keep one take, independent of render cadence. A new group begins only
// after the previous shells and the gameplay-relevant bodies have settled.
export function createRecorder({buildings,reactions,settings,flight,ui,rig,town}){
  let take, recording=false, cursor=0;
  const button=document.querySelector('#replay');
  const idle=()=>flight.pending.every(r=>r.intro) && flight.active.every(r=>r.intro) &&
    !buildings.some(b=>b.damage.awake) && !reactions.moving && !town.damage.moving;
  function replace(next){
    recording=false;
    take=next;
    button.disabled=!take;
  }
  function change(launch=false){
    const prev=take.changes.at(-1);
    const tick=flight.tick-take.start;
    const walking=rig.mode==='walk';
    // Keep scene switches on the simulation clock. A later ignition may be
    // viewed from a different street, even without another mode switch.
    const capture=!prev || prev.walking!==walking || (walking && launch && tick!==prev.tick);
    if(!capture && prev.wind===settings.wind && prev.damage===ui.state.damage) return;
    if(take.changes.length>=4096) return overflow();
    const entry={tick,wind:settings.wind,damage:ui.state.damage,walking};
    if(capture) entry.view=walking
      ? {position:rig.camera.position.clone(),rotation:rig.camera.rotation.clone()}
      : null;
    take.changes.push(entry);
  }
  function overflow(){
    replace(null);
    ui.notice('Aufnahmelimit erreicht. Für die nächste Aufnahme ausklingen lassen.');
  }
  flight.onSchedule=r=>{
    if(r.intro || settings.mode!=='free') return;
    if(idle()){
      replace({start:flight.tick,buildings:buildings.map(b=>b.damage.snapshot()),
        town:town.damage.snapshot(),props:reactions.snapshot(),shots:[],changes:[]});
      recording=true;
    }
    if(!recording) return;
    if(take.shots.length>=1280) return overflow();
    change(true);
    if(!recording) return;
    const {type,size,origin,target,seed,fuseTicks}=r;
    // A manual launch can follow a wind change within the same simulation tick.
    const launchWind=r.startTick===flight.tick ? r.wind : undefined;
    take.shots.push({type,size,origin,target,seed,fuseTicks,launchWind,delayTicks:r.startTick-take.start});
  };
  function apply(change){
    settings.wind=change.wind;
    ui.state.damage=change.damage;
    document.querySelector('#damage').setAttribute('aria-pressed',String(change.damage));
    if(change.view!==undefined){
      rig.setMode(change.walking?'walk':'overview');
      if(change.view){
        rig.camera.position.copy(change.view.position);
        rig.camera.rotation.copy(change.view.rotation);
        rig.camera.updateMatrixWorld();
      }
      ui.refresh();
    }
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
      town.damage.restore(take.town);
      reactions.restore(take.props);
      for(const b of buildings) b.draw();
      cursor=1;
      apply(take.changes[0]);
      for(const shot of take.shots) flight.launch(shot);
    }
  };
}
