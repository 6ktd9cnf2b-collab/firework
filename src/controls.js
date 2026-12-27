import { catalog } from './catalog.js';
import { bookmarks } from './camera.js';
import { MathUtils, Plane, Raycaster, Vector3 } from 'three';
import { fireworks, cracker, fountain, effectScale } from './flight.js';
import { mouseLook } from './mouseLook.js';

const $ = selector => document.querySelector(selector);
const sizes = ['Klein','Mittel','Groß','Gigantisch'];
const modes = {overview:'Übersicht',follow:'Verfolgung',free:'Frei'};
const pressed = (selector, value) => $(selector).setAttribute('aria-pressed',String(value));

export function controls({camera,rig,flight,sound,placement,reset,settings,finale,reserve}) {
  const aim = $('#aim'), canvas = $('#view'), hud = $('#hud');
  const look=mouseLook(canvas,hud,rig,settings,placement);
  const pad=$('#walkPad');
  function steer(e) {
    const rect=pad.getBoundingClientRect();
    const x=e.clientX-rect.left-rect.width/2, y=e.clientY-rect.top-rect.height/2;
    rig.stick.set(x,y).divideScalar(rect.width*.33).clampLength(0,1);
    pad.firstChild.style.transform='translate('+rig.stick.x*100+'%,'+rig.stick.y*100+'%)';
  }
  function releasePad(){
    rig.stick.set(0,0);
    pad.firstChild.style.transform='';
  }
  pad.onpointerdown=e=>{
    if(settings.paused) return;
    pad.setPointerCapture(e.pointerId);
    steer(e);
  };
  pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId) && !settings.paused) steer(e);};
  pad.onlostpointercapture=releasePad;
  const state = { damage:true,type:0,size:0,salvo:false,target:new Vector3(5,16,1.8) };
  const ray = new Raycaster(), plane=new Plane(new Vector3(0,0,1),-1.8);
  const position = new Vector3();
  const walking=()=>rig.mode==='walk';
  const selection=()=>walking()?placement.selection:state;
  const cursor=e=>({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2});
  function count(){
    const n=placement.placed.length;
    $('#placedCount').textContent=n;
    $('#undo').disabled=!n;
  }
  function place(point,preview=false){
    if(settings.paused || settings.mode!=='free' || !walking()) return;
    const error=placement.place(point,preview);
    if(error) notice(error);
    count();
  }
  let timer, drag, lastShot = -Infinity;
  function notice(text) {
    clearTimeout(timer);
    $('#notice').textContent=text;
    timer=setTimeout(()=>$('#notice').textContent='',1450);
  }
  function refresh(){
    lastShot=-Infinity;
    const {type,size}=selection();
    const inTown=walking();
    if(!inTown || settings.paused) {
      releasePad();
      if(look.active) look.stop();
    }
    hud.classList.toggle('walking',inTown);
    $('#town span').textContent=inTown?'Hafen':'Stadt';
    $('#town').title=inTown?'Zum Hafen (N)':'Stadt zu Fuß erkunden (N)';
    $('#town').disabled=settings.mode!=='free' || !!settings.paused;
    pressed('#town',inTown);
    count();
    showVariant(type,inTown);
    $('#less').disabled=size<=(type===cracker?2:0);
    $('#more').disabled=size===sizes.length-1;
    $('#size strong').textContent=sizes[size];
    const radius=effectScale(type,size).radius;
    $('#size').title=type===fountain?'Fontänenhöhe ca. '+radius.toLocaleString('de-DE')+' m':
      (type===cracker?'Funkendurchmesser':'Blütendurchmesser')+' ca. '+(radius*2).toLocaleString('de-DE')+' m';
    document.querySelectorAll('#size b').forEach((bar,i)=>bar.classList.toggle('lit',i<=size));
    $('#camera span').textContent=inTown?'Zu Fuß':modes[rig.mode];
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
    if(walking()){
      const error=placement.fire();
      if(error) notice(error);
      else sound.unlock();
      count();
      return;
    }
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
    const current=selection();
    current.type=index;
    current.size=fireworks[index].defaultSize;
    refresh();
  }
  const showVariant=catalog($('#choose'),select);
  $('#town').onclick=e=>{
    rig.setMode(walking()?'overview':'walk');
    placement.pointAt(null);
    refresh();
    if(walking() && e.pointerType!=='touch') look.start();
  };
  $('#undo').onclick=()=>{
    if(settings.paused || settings.mode!=='free' || !walking()) return;
    placement.placed.pop();
    count();
  };
  $('#fire').onclick=fire;
  $('#finale').onclick=()=>{
    if(settings.paused || settings.mode!=='free' || walking()) return;
    if(flight.active.length+flight.pending.length+25>40) {notice('Kurz warten …');return;}
    sound.unlock();
    finale();
    lastShot=flight.time;
  };
  $('#less').onclick=()=>{selection().size--;refresh();};
  $('#more').onclick=()=>{selection().size++;refresh();};
  $('#salvo').onclick=()=>{if(!walking()){state.salvo=!state.salvo;refresh();}};
  $('#reset').onclick=()=>{
    const inTown=walking() && settings.mode==='free';
    reset();
    if(inTown) rig.setMode('walk');
    lastShot=-Infinity;
    refresh();
    if(inTown) look.start();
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
    if(walking() && e.pointerType==='mouse'){
      const target=look.down(e);
      if(target) place(target);
      return;
    }
    if(e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,moved:false};
    if(!$('aside').hidden) $('#help').click();
  };
  canvas.onpointermove=e=>{
    if(walking() && e.pointerType==='mouse') return;
    if(!drag || (rig.mode!=='free' && !walking()) || (settings.paused && settings.mode!=='replay')) return;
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
    if(walking()) return place(cursor(e));
    ray.setFromCamera(cursor(e),camera);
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
    if(e.defaultPrevented || e.ctrlKey||e.altKey||e.metaKey || e.target.closest?.('dialog,input,select,textarea')) return;
    if(/^Digit[789]$/.test(e.code) && !e.repeat){
      const index=Number(e.code[5])-7;
      if(e.shiftKey) notice(views.save(index)?'Kameraposition gespeichert':'Speicher im Browser gesperrt');
      else recall(index);
      return;
    }
    if(canAim() && (e.code==='Digit1'||e.code==='Digit2')) {select(Number(e.code.at(-1))-1);return;}
    if(walking() && canAim()){
      if(e.code==='Digit3' || e.code==='Digit4'){select(e.code==='Digit3'?cracker:fountain);return;}
      if(e.code==='KeyE' || e.code==='Backspace'){
        e.preventDefault();
        if(!e.repeat) e.code==='KeyE'?place():$('#undo').click();
        return;
      }
    }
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
  window.addEventListener('blur',()=>{rig.keys.clear();releasePad();});
  refresh();
  return {state,fire,recall,refresh,notice,
    preview(){
      if(walking()) place(undefined,true);
      else flight.launch({...state,intro:true});
    },
    update(){
    if(hud.hidden || walking()) return;
    camera.updateMatrixWorld();
    position.copy(state.target).project(camera);
    aim.style.opacity=position.z>1||position.z<0||flight.time-lastShot<3.6?'0':'1';
    aim.style.left=(position.x+1)*50+'%';
    aim.style.top=(1-position.y)*50+'%';
  }};
}
