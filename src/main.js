import { study } from './study.js';
import { createDirector } from './director.js';
import { launchFinale } from './workload.js';
import { createReactions } from './reactions.js';
import { strike } from './damage.js';
import { budget } from './quality.js';
import { preferences } from './preferences.js';
import { createSmoke } from './smoke.js';
import { lightRig } from './light.js';
import { createResidence } from './residence.js';
import { createGreenery } from './greenery.js';
import { structure } from './debris.js';
import { CameraRig } from './camera.js';
import { controls } from './controls.js';
import { Flight } from './flight.js';
import { Sound } from './sound.js';
import { createSparks } from './sparks.js';
import { benchmark } from './benchmark.js';
import * as T from 'three';
import { createHarbor } from './harbor.js';
import { createHouse } from './house.js';
import { createPier, createWater } from './pier.js';
import { createTown } from './town.js';
import { createPlacement } from './placement.js';

function boot() {
  const renderer = new T.WebGLRenderer({ canvas: document.querySelector('#view'), antialias: true, powerPreference: 'high-performance' });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(48, 1, .15, 750);
  const rig = new CameraRig(camera);
  const harbor = createHarbor(scene);
  const water = createWater(scene, renderer);
  const fixtures=createPier(scene);
  const house = createHouse(scene);
  fixtures.push(...createGreenery(scene));
  const town=createTown(scene);
  fixtures.push(...town.fixtures);
  const residence = createResidence(scene);
  const settings={quality:'high',lighting:true,shadows:true,reflections:true,smoke:true,wind:1};
  const buildings = [structure(scene,house,settings,camera),structure(scene,residence,settings,camera)];
  const smoke = createSmoke(scene,settings);
  const lighting=lightRig(scene,renderer,buildings,settings,town.damage);
  const sparks = createSparks(scene,renderer,settings);
  const sound = new Sound(camera);
  const events = new EventTarget();
  const reactions=createReactions(scene,settings,buildings,fixtures,sound,events);
  function impact(kind,pos,seed) {
    sound.impact(kind,pos,seed);
    reactions.effects.emit(kind==='concrete'?'masonry':kind,pos,seed);
  }
  rig.blocked=(point,escaping)=>rig.mode==='walk' ? town.blocked(point,escaping) || (!escaping && reactions.contains(point)) :
    buildings.some(b=>b.contains(point)) || reactions.contains(point) ||
      town.blocks.some(box=>box.distanceToPoint(point)<.2) || town.damage.blocked(point,false);
  const flight = new Flight({
    wind:()=>settings.wind,
    onLaunch: r => {
      if(!r.fuseTicks && settings.autoFollow && rig.mode==='overview'){
        rig.setMode('follow');
        rig.automatic=true;
        ui.refresh();
      }
      if(!r.fuseTicks || settings.autoFollow) rig.track(r);
      sound.launch(r);
    },
    onStep: dt => {
      smoke.step(dt);
      for(const b of buildings) b.step(dt);
      town.damage.step(dt,impact);
      reactions.step(dt,ui.state.damage);
    },
    onBurst: r => {
      if(settings.shake && r.variant.shape!=='fountain') shake=Math.max(shake,.018*(r.size+1));
      sound.burst(r);
      smoke.emit(r);
      events.dispatchEvent(new CustomEvent('burst',{detail:r}));
    },
  });
  const placement=createPlacement(town,camera,flight,reactions,settings);
  events.addEventListener('burst',({detail})=>{
    if(!detail.intro && ui.state.damage && detail.variant.shape!=='fountain') {
      strike(buildings,detail);
      town.damage.hit(detail,impact);
      reactions.hit(detail);
    }
  });
  const eye=new T.Vector3();
  let elapsed = 0, shake=0;
  function reset() {
    settings.paused=false;
    sound.setPaused(false);
    shake=elapsed=0;
    for (const b of buildings) b.reset();
    town.damage.reset();
    reactions.reset();
    sound.reset();
    lighting.reset();
    smoke.reset();
    flight.reset();
    placement.reset();
    sparks.update(flight.active);
    rig.reset();
  }
  function resize() {
    camera.aspect = innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(1920*1080/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
  }
  let benchmarking = false;
  function frame(dt,mark,redraw=false) {
    const cameraDt=dt;
    if(settings.paused && settings.mode!=='replay' && !redraw) return;
    dt=settings.paused ? 0 : dt*settings.speed;
    elapsed += dt;
    flight.advance(dt);
    observe?.();
    for (const b of buildings) b.draw();
    town.damage.update();
    mark?.('simulation');
    sparks.update(flight.active);
    mark?.('sparks');
    sparks.stats.lights=lighting.update(flight.active,dt);
    smoke.update(lighting.lamps);
    reactions.draw(lighting.lamps);
    if(!benchmarking) {rig.update(cameraDt,flight.active,innerHeight); ui.update(); director.update();}
    town.root.visible=rig.mode==='walk' || rig.mode==='free';
    if(town.root.visible){
      town.update();
      placement.update(rig.mode==='walk' && settings.mode==='free' && !document.querySelector('#hud').hidden);
    }
    sound.update();
    harbor(elapsed);
    mark?.('lightingSmokeAndSky');
    // Offset only the rendered view. Never accumulate offsets in a saved camera.
    if(!settings.shake) shake=0;
    else if(buildings.some(b=>b.damage.contacts)) shake=Math.max(shake,.035);
    else shake*=Math.exp(-dt*5);
    if(shake>.0001){
      eye.copy(camera.position);
      camera.position.x+=shake*Math.sin(elapsed*53);
      camera.position.y+=shake*Math.cos(elapsed*68);
    }
    water(camera,elapsed,settings.reflections,budget(settings).reflection);
    mark?.('reflections');
    renderer.render(scene,camera);
    if(shake>.0001){ camera.position.copy(eye); camera.updateMatrixWorld(); }
    mark?.('mainPass');
  }
  resize();
  reset();
  window.addEventListener('resize',()=>{
    resize();
    // setSize clears the WebGL framebuffer, even while the clock is paused.
    if(settings.paused) frame(0,undefined,true);
  });
  const finale=()=>launchFinale(flight);
  const ui = controls({camera,rig,flight,sound,placement,reset:()=>director.stop(),settings,finale,reserve:n=>director.reserve(n)});
  const director=createDirector({flight,sound,settings,ui,reset,buildings,reactions,events,rig,town});
  preferences(sound,settings,ui,rig,flight);
  const observe=document.body.hasAttribute('data-study') || location.hash==='#spieltest'
    ? study({events,flight,ui,director,buildings,reactions,rig}) : null;
  if (new URLSearchParams(location.search).has('test')) {
    window.firework = { director,editor:director.editor,finale, reactions, settings, smoke, lighting, ui, rig, buildings, flight, sound, sparks, events, frame, reset:director.stop, renderer, scene, camera, house, town, placement, get time(){return elapsed;} };
    window.firework.benchmark = async options => {
      benchmarking = true;
      try { return await benchmark(window.firework,options); }
      finally { benchmarking=false; }
    };
    frame(0);
  } else {
    frame(0);
    let last = performance.now();
    renderer.setAnimationLoop(now => {
      frame(Math.min(.1,Math.max(0,(now-last)/1000)));
      last = now;
    });
  }
}
try {
  boot();
} catch (error) {
  const message = document.querySelector('#error');
  message.textContent = 'Die 3D-Szene konnte nicht geladen werden. Bitte WebGL 2 und Hardwarebeschleunigung prüfen. ' + error.message;
  message.hidden = false;
  throw error;
}
