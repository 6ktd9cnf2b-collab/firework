import { withScene } from '../tools/browser.mjs';
import assert from 'node:assert/strict';

await withScene(async page=>{
  const sample=await page.evaluate(()=>{
    const f=window.firework;
    f.ui.state.damage=false;
    f.rig.setMode('free');
    f.camera.position.set(6,5,-12);
    f.camera.lookAt(6,.01,-9.4);
    const gl=f.renderer.getContext(), pixels=new Uint8Array(4*16*16);
    function intensity(){
      gl.readPixels(gl.drawingBufferWidth/2-8,gl.drawingBufferHeight/2-8,16,16,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return pixels.reduce((v,n,i)=>v+(i%4===0?n:0),0)/256;
    }
    const r=f.flight.launch({type:2,size:2});
    r.target.set(6,5.5,5);
    f.frame(r.variant.flight-.02);
    const ascent=f.lighting.lamps[0].intensity;
    f.frame(.03);
    const first=f.lighting.lamps[0].intensity;
    const shade=intensity();
    f.settings.shadows=false;
    f.frame(0);
    const lit=intensity();
    f.frame(2);
    const fade=f.lighting.lamps[0].intensity;
    f.frame(6);
    return {ascent,first,shade,lit,fade,after:f.lighting.lamps[0].intensity,exposure:f.renderer.toneMappingExposure};
  });
  console.log('Red channel on the quay behind Pier 07',sample);
  assert.ok(sample.lit>sample.shade+5);
  assert.ok(sample.ascent>0 && sample.first>sample.ascent && sample.first>sample.fade && sample.after===0);
  assert.ok(Math.abs(sample.exposure-1.05)<.001);
},{width:640,height:360});
