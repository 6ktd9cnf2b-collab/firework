import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { Flight } from '../src/flight.js';
import { createSmoke } from '../src/smoke.js';

test('Flight, drifting smoke, illumination and expiry use one simulation clock',()=>{
  const results=[];
  for(const wind of [-1,0,1]){
    const scene=new Scene(),settings={wind,smoke:true};
    const smoke=createSmoke(scene,settings);
    const flight=new Flight({wind:()=>wind,onStep:smoke.step,onBurst:smoke.emit});
    const r=flight.launch({type:2,size:2});
    flight.advance(.75);
    const mid=r.pos.x;
    flight.advance(3.75);
    smoke.update([]);
    assert.equal(smoke.count,1);
    results.push([mid,smoke.centers[0][0]]);
    smoke.update([{intensity:500,position:r.pos,color:{r:0,g:0,b:1}}]);
    assert.ok(scene.children[0].material.uniforms.light.value.b>0);
    flight.advance(60);
    assert.equal(smoke.count,0);
    assert.equal(flight.active.length,0);
    flight.launch();
    flight.advance(2);
    assert.equal(scene.children.length,1);
    smoke.reset();
    assert.equal(smoke.count,0);
  }
  assert.ok(results[0][0]>results[1][0] && results[1][0]>results[2][0]);
  assert.ok(results[0][1]<5 && results[1][1]===5 && results[2][1]>5);
});
