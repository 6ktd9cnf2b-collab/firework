import { withScene } from '../tools/browser.mjs';
import assert from 'node:assert/strict';

await withScene(async page=>{
  const result=await page.evaluate(()=>{
    const f=window.firework,gl=f.renderer.getContext();
    const snapshot=()=>{
      const pixels=new Uint8Array(4*gl.drawingBufferWidth*gl.drawingBufferHeight);
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return pixels;
    };
    const position=()=>{
      f.rig.setMode('free');
      f.camera.position.set(6,5,4);
      f.camera.lookAt(6,5,0);
      f.rig.zoom(-300);
      return f.camera.position.z;
    };
    f.reset();
    f.frame(0);
    const original=snapshot(), before=position();
    f.reset();
    f.flight.launch({size:0}).target.set(-4,6,1.8);
    f.frame(2);
    const marked=f.buildings.reduce((n,b)=>n+b.damage.marked,0);
    for(const x of [9,-13]) f.flight.launch({size:3}).target.set(x,7,1.8);
    f.frame(2.15);
    const moving=f.buildings.map(b=>b.damage.moving);
    f.frame(6);
    const ruins=f.buildings.map(b=>[b.damage.state,b.damage.moving,b.ruins.colliders.length]);
    const after=position();
    f.reset();
    f.frame(0);
    const restored=snapshot();
    let changed=0;
    for(let i=0;i<original.length;i++) if(Math.abs(original[i]-restored[i])>2) changed++;
    return {before,marked,moving,ruins,after,changed,reset:position(),
      residue:f.buildings.map(b=>b.ruins.colliders.length)};
  });
  assert.equal(result.marked,1);
  assert.ok(result.moving.every(n=>n>0));
  for (const [state,moving,boxes] of result.ruins) {
    assert.equal(state,'ruin');
    assert.equal(moving,0);
    assert.ok(boxes>0);
  }
  assert.ok(result.before>.5 && result.after<0);
  assert.equal(result.reset,result.before);
  assert.deepEqual(result.residue,[0,0]);
  assert.equal(result.changed,0);
  console.log('Both buildings, restored lighting and access',result);
},{width:640,height:360});
