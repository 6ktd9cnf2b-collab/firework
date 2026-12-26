import { Vector3 } from 'three';
import { variants, scales } from './flight.js';
import { launchPads } from './pier.js';

export const pads=launchPads;
export const emptyShow=()=>({version:1,wind:1,damage:true,seed:1641,events:[]});

export function exampleShow(){
  const show=emptyShow();
  const cue=(time,type,pad,x,y,size=2,salvo=false)=>
    show.events.push({tick:Math.round(time*120),type,pad,x,y,size,salvo});
  for(let i=0;i<5;i++) cue(i*.65,0,i%3,-16+i*8,18,1);
  cue(4,8,0,-12,21);
  cue(4,3,2,12,21);
  cue(6,5,1,0,19,2,true);
  // A quiet interval separates the falling trails from the next phrase.
  for(let i=0;i<3;i++) cue(12,6+i,i,(i-1)*11,19,1,true);
  cue(15,10,0,-13,15,2,true);
  cue(15,9,2,13,16,2,true);
  cue(17,11,1,0,15,3);
  return show;
}

function integer(n,min,max){return Number.isInteger(n) && n>=min && n<=max;}
function inRange(n,min,max){return Number.isFinite(n) && n>=min && n<=max;}
function shots(events){
  const launches=[];
  for(const e of events) for(let i=0;i<(e.salvo?5:1);i++){
    const dx=Math.ceil(i/2)*(i%2===0?1:-1)*4.5;
    launches.push({type:e.type,size:e.size,pad:e.pad,tick:e.tick+i*23,
      x:Math.max(-24,Math.min(24,e.x+dx)),y:Math.min(27,Math.max(3,e.y+(i?(i%2?-1:2):0)))});
  }
  return launches.sort((a,b)=>a.tick-b.tick);
}

export function validateShow(value){
  if(value?.version!==1) throw Error('Unbekannte Show-Version. Bitte eine Datei der Version 1 wählen.');
  const {version,wind,damage,seed,events}=value;
  if(!integer(wind,-1,1) || typeof damage!=='boolean' || !integer(seed,0,4294967295))
    throw Error('Wind, Schäden oder Startwert der Show sind ungültig.');
  if(!Array.isArray(events) || events.length>256) throw Error('Eine Show kann bis zu 256 Einträge enthalten.');
  const checked=events.map((event,index)=>{
    const {tick,type,size,pad,x,y,salvo}=event??{};
    if(!integer(tick,0,180*120) || !integer(type,0,variants.length-1) || !integer(size,0,3) ||
       !integer(pad,0,pads.length-1) || !inRange(x,-24,24) || !inRange(y,3,27) || typeof salvo!=='boolean')
      throw Error('Bitte Zeit, Rakete, Startort und Ziel von Eintrag '+(index+1)+' prüfen.');
    return {tick,type,size,pad,x,y,salvo};
  });
  let active=[];
  for(const e of shots(checked)){
    active=active.filter(end=>end>e.tick);
    if(active.length>=40) throw Error('Mehr als 40 gleichzeitige Raketen. Bitte Starts zeitlich versetzen.');
    const v=variants[e.type];
    active.push(e.tick+Math.ceil((v.flight+v.duration*scales[e.size].afterglow)*120));
  }
  return {version,wind,damage,seed,events:checked};
}

export function parseShow(text){
  if(typeof text!=='string' || text.length>512000) throw Error('Die Showdatei fehlt oder ist zu groß.');
  let value;
  try { value=JSON.parse(text); }
  catch { throw Error('Die Datei ist beschädigt. Bitte eine gültige JSON-Show wählen.'); }
  return validateShow(value);
}

export function scheduleShow(flight,show){
  const checked=validateShow(show);
  flight.state=checked.seed;
  for(const e of shots(checked.events)){
    const pad=pads[e.pad];
    flight.launch({type:e.type,size:e.size,delayTicks:e.tick,
      origin:new Vector3(pad.x,.24,pad.z),target:new Vector3(e.x,e.y,1.8)});
  }
}
