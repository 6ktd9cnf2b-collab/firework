import { bookmarks } from './camera.js';
import { MathUtils, Plane, Raycaster, Vector3 } from 'three';
import { variants } from './flight.js';

const $ = selector => document.querySelector(selector);
const sizes = ['Klein','Mittel','Groß','Gigantisch'];
const modes = {overview:'Übersicht',follow:'Verfolgung',free:'Frei'};
const pressed = (selector, value) => $(selector).setAttribute('aria-pressed',String(value));

function swatch(type) {
  let d='';
  for(let i=0;i<24;i++) {
    const a=2*Math.PI*i/24;
    const r=i%2===0?19:13;
    const x=Math.sin(a), y=Math.cos(a);
    const start=type?24:19;
    const end=type?24+y*r:start+y*r*.7+11;
    d+='M'+(24+4*x)+' '+(start+y*4)+' Q'+(24+x*r*.8)+' '+(start+y*r*.85)+' '+(24+x*r)+' '+end;
  }
  return '<path d="'+d+'"/>';
}

export function controls({camera,rig,flight,sound,reset}) {
  const aim = $('#aim'), canvas = $('#view'), hud = $('#hud');
  const state = { damage:true,type:0,size:0,salvo:false,target:new Vector3(5,16,1.8) };
  const ray = new Raycaster(), plane=new Plane(new Vector3(0,0,1),-1.8);
  const position = new Vector3();
  let timer, drag, lastShot = -Infinity;
  function notice(text) {
    clearTimeout(timer);
    $('#notice').textContent=text;
    timer=setTimeout(()=>$('#notice').textContent='',1450);
  }
  function refresh(){
    lastShot=-Infinity;
    document.querySelectorAll('[data-type]').forEach((el,i)=>el.setAttribute('aria-pressed',String(state.type===i)));
    $('#less').disabled=state.size===0;
    $('#more').disabled=state.size===sizes.length-1;
    $('#size strong').textContent=sizes[state.size];
    document.querySelectorAll('#size b').forEach((bar,i)=>bar.classList.toggle('lit',i<=state.size));
    $('#camera span').textContent=modes[rig.mode];
    $('#tip span').textContent=rig.mode==='free'?'Ziehen zum Umsehen · WASD zum Fliegen':'Klick zum Zielen';
    pressed('#salvo',state.salvo);
    pressed('#mute',!sound.muted);
  }
  function fire(){
    const n=state.salvo?5:1;
    if(flight.active.length+flight.pending.length+n>40) { notice('Kurz warten …'); return; }
    sound.unlock();
    for(let i=0;i<n;i++) {
      const target=state.target.clone();
      if(i) {
        target.x+=Math.ceil(i/2)*(i%2===0?1:-1)*4.5;
        target.y+=i%2===0?2:-1;
      }
      flight.launch({...state,target,delay:i*.19});
    }
    lastShot=flight.time;
  }
  function select(index){
    state.type=index;
    state.size=variants[index].defaultSize;
    refresh();
  }
  document.querySelectorAll('[data-type]').forEach((el,i)=>{
    el.querySelector('svg').innerHTML=swatch(i);
    el.onclick=()=>select(i);
  });
  $('#fire').onclick=fire;
  $('#less').onclick=()=>{state.size--;refresh();};
  $('#more').onclick=()=>{state.size++;refresh();};
  $('#salvo').onclick=()=>{state.salvo=!state.salvo;refresh();};
  $('#reset').onclick=()=>{
    reset();
    lastShot=-Infinity;
    refresh();
    notice('Szene zurückgesetzt');
  };
  $('#damage').onclick=()=>{
    state.damage=!state.damage;
    pressed('#damage',state.damage);
    notice(state.damage?'Gebäudeschäden aktiviert':'Lichtshow ohne neue Schäden');
  };
  $('#mute').onclick=()=>{sound.setMuted(!sound.muted);refresh();};
  $('#camera').onclick=()=>{
    const names=Object.keys(modes);
    rig.setMode(names[(names.indexOf(rig.mode)+1)%names.length]);
    if(rig.mode==='follow') rig.track(flight.active.find(r=>!r.opened) || null);
    refresh();
  };
  $('#help').onclick=()=>{
    $('aside').hidden=!$('aside').hidden;
    $('#help').setAttribute('aria-expanded',String(!$('aside').hidden));
  };
  $('#full').onclick=async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { notice('Vollbild im Browser nicht verfügbar'); }
  };
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,moved:false};
    if(!$('aside').hidden) $('#help').click();
  };
  canvas.onpointermove=e=>{
    if(!drag||rig.mode!=='free') return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if(drag.moved||Math.hypot(dx,dy)>3){
      rig.rotate(dx,dy);
      drag={x:e.clientX,y:e.clientY,moved:true};
    }
  };
  canvas.onpointercancel=()=>{drag=null;};
  canvas.onpointerup=e=>{
    if(!drag) return;
    const moved=drag.moved;
    drag=null;
    if(moved) return;
    ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera);
    if(!ray.ray.intersectPlane(plane,position)) {notice('Zum Hafen blicken, um zu zielen');return;}
    state.target.set(MathUtils.clamp(position.x,-24,24),MathUtils.clamp(position.y,3,27),1.8);
    lastShot=-Infinity;
  };
  canvas.onwheel=e=>rig.zoom(e.deltaY);
  const views=bookmarks(rig,()=>localStorage);
  function recall(index,original=false) {
    views.recall(index,original);
    refresh();
  }
  const actions={Space:'#fire',KeyB:'#salvo',KeyC:'#camera',KeyF:'#full',KeyM:'#mute',KeyX:'#damage',
    KeyR:'#reset',Digit1:'[data-type="0"]',Digit2:'[data-type="1"]',NumpadAdd:'#more',NumpadSubtract:'#less'};
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey) return;
    if(/^Digit[789]$/.test(e.code) && !e.repeat){
      const index=Number(e.code[5])-7;
      if(e.shiftKey) notice(views.save(index)?'Kameraposition gespeichert':'Speicher im Browser gesperrt');
      else recall(index);
      return;
    }
    rig.keys.add(e.code);
    const action=actions[e.code]||({'+':'#more','=':'#more','-':'#less','?':'#help'})[e.key];
    if(action) {
      e.preventDefault();
      if(!e.repeat) $(action).click();
    }
    if(e.repeat) return;
    if(e.code==='KeyH'||(e.key==='Escape'&&hud.hidden)) {
      hud.hidden=!hud.hidden;
      document.body.classList.toggle('clean',hud.hidden);
    }
    if(e.key==='Escape'&&!$('aside').hidden) $('#help').click();
  });
  window.addEventListener('keyup',e=>rig.keys.delete(e.code));
  window.addEventListener('blur',()=>rig.keys.clear());
  refresh();
  return {state,fire,recall,update(){
    if(hud.hidden) return;
    camera.updateMatrixWorld();
    position.copy(state.target).project(camera);
    aim.style.opacity=position.z>1||position.z<0||flight.time-lastShot<3.6?'0':'1';
    aim.style.left=(position.x+1)*50+'%';
    aim.style.top=(1-position.y)*50+'%';
  }};
}
