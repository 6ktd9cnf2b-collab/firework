import { catalog } from './catalog.js';
import { bookmarks } from './camera.js';
import { MathUtils, Plane, Raycaster, Vector3 } from 'three';
import { variants, radii } from './flight.js';

const $ = selector => document.querySelector(selector);
const sizes = ['Klein','Mittel','Groß','Gigantisch'];
const modes = {overview:'Übersicht',follow:'Verfolgung',free:'Frei'};
const pressed = (selector, value) => $(selector).setAttribute('aria-pressed',String(value));

export function controls({camera,rig,flight,sound,reset,settings,finale,reserve}) {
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
    showVariant(state.type);
    $('#less').disabled=state.size===0;
    $('#more').disabled=state.size===sizes.length-1;
    $('#size strong').textContent=sizes[state.size];
    $('#size').title='Blütendurchmesser ca. '+(radii[state.size]*2).toLocaleString('de-DE')+' m';
    document.querySelectorAll('#size b').forEach((bar,i)=>bar.classList.toggle('lit',i<=state.size));
    $('#camera span').textContent=modes[rig.mode];
    $('#tip span').textContent=rig.mode==='free'?'Ziehen zum Umsehen · WASD zum Fliegen':'Klick zum Zielen';
    pressed('#damage',state.damage);
    pressed('#salvo',state.salvo);
    pressed('#pause',!!settings.paused);
    pressed('#mute',!sound.muted);
    $('#pauseMenu').hidden=!settings.paused;
    settings.bindings?.refresh();
  }
  const canAim=()=>settings.mode==='free' || settings.mode==='challenge';
  function fire(){
    if(settings.paused || !canAim()) return;
    const n=state.salvo?5:1;
    if(settings.mode==='challenge' && !reserve(n)) return;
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
  const showVariant=catalog($('#choose'),select);
  $('#fire').onclick=fire;
  $('#finale').onclick=()=>{
    if(settings.paused || settings.mode!=='free') return;
    if(flight.active.length+flight.pending.length+25>40) {notice('Kurz warten …');return;}
    sound.unlock();
    finale();
    lastShot=flight.time;
  };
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
  $('#pause').onclick=()=>{
    settings.paused=!settings.paused;
    sound.setPaused(settings.paused);
    refresh();
    if(!settings.paused){
      if(flight.active.length || flight.pending.length) sound.unlock();
      notice('Weiter');
    }
  };
  $('#resume').onclick=()=>$('#pause').click();
  $('#configure').onclick=()=>$('#settings').click();
  $('#mute').onclick=()=>{sound.setMuted(!sound.muted); if(!sound.muted) sound.unlock(); refresh(); settings.persist();};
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
    if(moved || !canAim()) return;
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
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey || e.target.closest?.('dialog,input,select,textarea')) return;
    if(/^Digit[789]$/.test(e.code) && !e.repeat){
      const index=Number(e.code[5])-7;
      if(e.shiftKey) notice(views.save(index)?'Kameraposition gespeichert':'Speicher im Browser gesperrt');
      else recall(index);
      return;
    }
    if(canAim() && (e.code==='Digit1'||e.code==='Digit2')) {select(Number(e.code.at(-1))-1);return;}
    if(e.code==='KeyV'&&!e.repeat && settings.mode==='free'){
      settings.wind=settings.wind===1?-1:settings.wind+1;
      settings.persist();
      notice(['Wind nach links','Windstill','Wind nach rechts'][settings.wind+1]);
      return;
    }

    rig.keys.add(e.code);
    const action=settings.bindings.action(e);
    if(action) {
      e.preventDefault();
      if(!canAim() && ['#more','#less','#salvo','#choose'].includes(action)) return;
      if(hud.hidden && ['#editor','#challenges','#choose','#help'].includes(action)){
        hud.hidden=false;
        document.body.classList.remove('clean');
      }
      if(!e.repeat) $(action).click();
    }
    if(e.repeat) return;
    if(e.code==='KeyH'||(e.key==='Escape'&&hud.hidden)) {
      hud.hidden=!hud.hidden;
      document.body.classList.toggle('clean',hud.hidden);
    }
    if(e.key==='Escape'&&!$('aside').hidden) $('#help').click();
  });
  window.addEventListener('keyup',e=>rig.keys.delete(e.code),true);
  document.addEventListener('focusin',e=>{
    if(e.target.closest?.('dialog,#preferences')) rig.keys.clear();
  });
  window.addEventListener('blur',()=>rig.keys.clear());
  refresh();
  return {state,fire,recall,refresh,notice,update(){
    if(hud.hidden) return;
    camera.updateMatrixWorld();
    position.copy(state.target).project(camera);
    aim.style.opacity=position.z>1||position.z<0||flight.time-lastShot<3.6?'0':'1';
    aim.style.left=(position.x+1)*50+'%';
    aim.style.top=(1-position.y)*50+'%';
  }};
}
