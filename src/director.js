import { challenges } from './challenges.js';
import { scheduleShow, validateShow } from './show.js';
import { createEditor } from './editor.js';
import { createRecorder } from './replay.js';

export function createDirector(context){
  const {flight,sound,settings,ui,reset,town}=context;
  const $=selector=>document.querySelector(selector);
  const hud=$('#hud');
  const label=$('#playing');
  const recorder=createRecorder(context);
  let savedDamage, mode='free', lastLabel='';
  const editor=createEditor({play});
  const tasks=challenges(context,()=>{
    stop();
    saveFreeState();
    setMode('challenge');
  },stop);
  function speed(value){
    settings.speed=value;
    $('#speed').textContent=value===1?'Zeitlupe · 1×':'Zeitlupe · 0,25×';
    $('#speed').setAttribute('aria-pressed', String(value!==1));
  }
  function setMode(next){
    mode=next;
    settings.mode=mode;
    hud.dataset.mode=mode;
    $('#damage').disabled=mode!=='free';
    if($('#choose').getAttribute('aria-expanded')==='true') $('#choose').click();
    $('#choose').disabled=mode==='replay' || mode==='show';
    document.querySelectorAll('[data-wind]').forEach(b=>b.disabled=mode!=='free');
    $('#speed').hidden=mode!=='replay';
    speed(1);
    ui.refresh();
    update();
  }
  function saveFreeState(){
    if(mode!=='free') return;
    settings.freeWind=settings.wind;
    savedDamage=ui.state.damage;
  }
  function stop(){
    tasks.leave();
    recorder.finish();
    reset();
    if(mode!=='free'){
      settings.wind=settings.freeWind;
      ui.state.damage=savedDamage;
    }
    setMode('free');
  }
  function begin(next){
    if(mode==='challenge') stop();
    saveFreeState();
    recorder.finish();
    reset();
    setMode(next);
    sound.unlock();
    const {show}=recorder.take;
    if(show){
      settings.wind=show.wind;
      ui.state.damage=show.damage;
      scheduleShow(flight,show);
    } else recorder.restore();
    ui.refresh();
    update();
  }
  function play(input){
    const checked=validateShow(input);
    if(!checked.events.length) throw Error('Bitte zuerst einen Start einfügen.');
    recorder.remember(checked);
    begin('show');
  }
  function update(){
    if(mode==='free') return;
    if(mode==='challenge') return tasks.update();
    const seconds=Math.floor(flight.time);
    const text=(mode==='show'?'Show':'Wiederholung')+(flight.pending.length+flight.active.length+town.damage.moving ?
      ' · '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0') : ' beendet');
    if(lastLabel!==text) label.textContent=lastLabel=text;
  }
  $('#editor').onclick=()=>{
    if(mode!=='free') stop();
    editor.open();
  };
  $('#replay').onclick=()=>begin('replay');
  $('#speed').onclick=()=>speed(settings.speed===1?.25:1);
  $('#restartShow').onclick=()=>begin(mode);
  $('#stopShow').onclick=stop;
  setMode('free');
  return {editor,play,stop,update,reserve:tasks.reserve,get mode(){return mode;}};
}
