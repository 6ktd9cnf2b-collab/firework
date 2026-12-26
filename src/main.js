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
  const residence = createResidence(scene);
  const settings={quality:'high',lighting:true,shadows:true,reflections:true,smoke:true,wind:1};
  const buildings = [structure(scene,house,settings,camera),structure(scene,residence,settings,camera)];
  const smoke = createSmoke(scene,settings);
  const lighting=lightRig(scene,renderer,buildings,settings);
  const sparks = createSparks(scene,renderer,settings);
  const sound = new Sound(camera);
  const events = new EventTarget();
  const reactions=createReactions(scene,settings,buildings,fixtures,sound,events);
  rig.blocked=point=>buildings.some(b=>b.contains(point)) || reactions.contains(point);
  const flight = new Flight({
    wind:()=>settings.wind,
    onLaunch: r => { rig.track(r); sound.launch(r); },
    onStep: dt => { smoke.step(dt); for(const b of buildings) b.step(dt); reactions.step(dt,ui.state.damage); },
    onBurst: r => {
      sound.burst(r);
      smoke.emit(r);
      events.dispatchEvent(new CustomEvent('burst',{detail:r}));
    },
  });
  events.addEventListener('burst',({detail})=>{
    if(!detail.intro && ui.state.damage) {
      strike(buildings,detail);
      reactions.hit(detail);
    }
  });
  let elapsed = 0;
  function reset() {
    settings.paused=false;
    sound.setPaused(false);
    elapsed = 0;
    for (const b of buildings) b.reset();
    reactions.reset();
    sound.reset();
    lighting.reset();
    smoke.reset();
    flight.reset();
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
  function frame(dt,mark) {
    if(settings.paused) return;
    elapsed += dt;
    flight.advance(dt);
    for (const b of buildings) b.draw();
    mark?.('simulation');
    sparks.update(flight.active);
    mark?.('sparks');
    sparks.stats.lights=lighting.update(flight.active,dt);
    smoke.update(lighting.lamps);
    reactions.draw(lighting.lamps);
    if(!benchmarking) {rig.update(dt,flight.active,innerHeight); ui.update(); director.update();}
    sound.update();
    harbor(elapsed);
    mark?.('lightingSmokeAndSky');
    water(camera,elapsed,settings.reflections,budget(settings).reflection);
    mark?.('reflections');
    renderer.render(scene,camera);
    mark?.('mainPass');
  }
  resize();
  reset();
  window.addEventListener('resize',resize);
  const finale=()=>launchFinale(flight);
  const ui = controls({camera,rig,flight,sound,reset:()=>director.stop(),settings,finale});
  const director=createDirector({flight,sound,settings,ui,reset});
  preferences(sound,settings);
  if (new URLSearchParams(location.search).has('test')) {
    window.firework = { director,editor:director.editor,finale, reactions, settings, smoke, lighting, ui, rig, buildings, flight, sound, sparks, events, frame, reset:director.stop, renderer, scene, camera, house, get time(){return elapsed;} };
    window.firework.benchmark = options => {
      benchmarking = true;
      return benchmark(window.firework,options);
    };
    frame(0);
  } else {
    // A silent opening pair shows both silhouettes before the first player launch.
    flight.launch({size:2,target:new T.Vector3(-10,19,1)}).intro=true;
    flight.launch({size:1,type:1,target:new T.Vector3(11,18,1)}).intro=true;
    frame(2.24);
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
