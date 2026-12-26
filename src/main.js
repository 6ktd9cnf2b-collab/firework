import { benchmark } from './benchmark.js';
import * as T from 'three';
import { createHarbor } from './harbor.js';
import { createHouse } from './house.js';
import { createPier, createWater } from './pier.js';

function boot() {
  const renderer = new T.WebGLRenderer({ canvas: document.querySelector('#view'), antialias: true, powerPreference: 'high-performance' });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(48, 1, .15, 750);
  const harbor = createHarbor(scene);
  const water = createWater(scene, renderer);
  createPier(scene);
  const house = createHouse(scene);
  let elapsed = 0;
  function reset() {
    elapsed = 0;
    camera.position.set(0,7,48);
    camera.lookAt(0,11,-8);
  }
  function resize() {
    camera.aspect = innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.max(1,1920/innerWidth)));
    renderer.setSize(innerWidth,innerHeight,false);
  }
  function frame(dt) {
    elapsed += dt;
    harbor(elapsed);
    water(camera,elapsed);
    renderer.render(scene,camera);
  }
  resize();
  reset();
  window.addEventListener('resize',resize);
  document.querySelector('#reset').onclick = reset;
  window.addEventListener('keydown', e => { if(e.code === 'KeyR') reset(); });
  if (new URLSearchParams(location.search).has('test')) {
    window.firework = { frame, reset, renderer, scene, camera, house, get time(){return elapsed;} };
    window.firework.benchmark = options => benchmark(window.firework,options);
    frame(0);
  } else {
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
