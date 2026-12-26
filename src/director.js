import { scheduleShow, validateShow } from './show.js';
import { createEditor } from './editor.js';

export function createDirector({flight,sound,settings,ui,reset}){
  const $=selector=>document.querySelector(selector);
  const hud=$('#hud');
  const label=$('#playing');
  let show, saved, mode='free', lastLabel='';
  const editor=createEditor({play});
  function setMode(next){
    mode=next;
    settings.mode=mode;
    hud.dataset.mode=mode;
    $('#damage').disabled=mode!=='free';
    ui.refresh();
    update();
  }
  function stop(){
    reset();
    if(saved){
      settings.wind=saved.wind;
      ui.state.damage=saved.damage;
      saved=null;
    }
    setMode('free');
  }
  function play(input){
    const checked=validateShow(input);
    if(!checked.events.length) throw Error('Bitte zuerst einen Start einfügen.');
    show=checked;
    saved??={wind:settings.wind,damage:ui.state.damage};
    reset();
    settings.wind=show.wind;
    ui.state.damage=show.damage;
    sound.unlock();
    scheduleShow(flight,show);
    setMode('show');
  }
  function update(){
    if(mode==='free') return;
    const seconds=Math.floor(flight.time);
    const text=flight.pending.length+flight.active.length ?
      'Show · '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0') : 'Show beendet';
    if(lastLabel!==text) label.textContent=lastLabel=text;
  }
  $('#editor').onclick=()=>{
    if(mode!=='free') stop();
    editor.open();
  };
  $('#restartShow').onclick=()=>play(show);
  $('#stopShow').onclick=stop;
  setMode('free');
  return {editor,play,stop,update,get mode(){return mode;}};
}
