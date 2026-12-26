import { goals, attempt } from './goals.js';

export function challenges({events,settings,ui,flight,buildings,reactions},enter,exit){
  const $=selector=>document.querySelector(selector);
  const dialog=$('#goalDialog'), panel=$('#goalStatus'), result=$('#goalResult');
  let round, index, done, previous, changed;
  goals.forEach(({name,goal,budget},i)=>{
    const card=document.createElement('button');
    card.dataset.goal=i;
    card.innerHTML='<strong>'+name+'</strong><span>'+goal+'</span><small>'+
      attempt(i).progress+' · '+budget+' Starts</small>';
    card.onclick=()=>{
      dialog.close();
      start(i);
    };
    dialog.append(card);
  });
  $('#challenges').onclick=()=>dialog.showModal();
  $('#goalClose').onclick=()=>dialog.close();
  $('#goalRetry').onclick=()=>start(index);
  $('#goalExit').onclick=exit;
  $('#goalFinish').onclick=()=>{if(round && !busy()) finish();};
  function start(i){
    enter();
    index=i;
    round=attempt(i);
    done=false;
    changed=true;
    previous={...ui.state,target:ui.state.target.clone()};
    settings.wind=1;
    Object.assign(ui.state,{damage:i===2,type:0,size:0,salvo:false});
    ui.state.target.set(5,16,1.8);
    ui.refresh();
    $('#goalName').textContent=goals[i].name;
    $('#goalText').textContent=goals[i].goal;
    $('#finale').disabled=true;
    result.textContent='';
    result.hidden=true;
    panel.hidden=false;
    update();
  }
  function finish(){
    done=true;
    result.textContent=(round.won?'Geschafft! ':'Noch nicht geschafft. ')+round.summary;
    result.dataset.won=String(round.won);
    result.hidden=false;
    $('#fire').disabled=true;
    $('#goalFinish').hidden=true;
  }
  function busy(){
    return flight.active.length || flight.pending.length || reactions.moving || buildings.some(b=>b.damage.awake);
  }
  function update(){
    if(!round || done) return;
    const goal=goals[index];
    if(changed){
      $('#goalProgress').textContent=round.progress+' · '+round.used+'/'+goal.budget+' Starts';
      changed=false;
    }
    const waiting=busy();
    const hidden=!!waiting || !round.used;
    if($('#goalFinish').hidden!==hidden) $('#goalFinish').hidden=hidden;
    if(round.won || (round.used===goal.budget && !waiting)) finish();
  }
  events.addEventListener('burst',({detail})=>{
    if(round && !done){round.burst(detail,flight.tick);changed=true;}
  });
  events.addEventListener('impact',({detail})=>{
    if(round && !done){round.impact(detail);changed=true;}
  });
  return {update,
    reserve(n){
      if(done || !round.reserve(n)){
        ui.notice(done?'Neuer Versuch oder freies Spiel':
          n>1?'Zu wenige Starts für eine Salve. Bitte einzeln zünden.':'Alle Starts verbraucht');
        return false;
      }
      changed=true;
      return true;
    },
    leave(){
      if(!round) return;
      round=null;
      panel.hidden=true;
      $('#fire').disabled=$('#finale').disabled=false;
      Object.assign(ui.state,previous);
    },
  };
}
