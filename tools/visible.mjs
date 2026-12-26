import { withScene } from './browser.mjs';
import { execFileSync } from 'node:child_process';
import { writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const report=await withScene(async page=>page.evaluate(()=>{
  const f=window.firework, gl=f.renderer.getContext();
  f.reset();
  f.rig.setMode('free');
  f.camera.position.x=4*Math.sin(2.5*.4);
  f.camera.lookAt(0,11,-8);
  f.finale();
  f.frame(2.5);
  const layers=f.scene.children.filter(c=>c.isGroup && c.visible && c.children[0]?.isPoints);
  const pix=new Uint8Array(gl.drawingBufferHeight*gl.drawingBufferWidth*4);
  const read=()=>gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pix);
  read();
  const original=pix.slice();
  // Remove only one burst's points, keeping smoke, glow, lights and reflections.
  const pixels=layers.map(layer=>{
    const burst=layer.children[0];
    burst.visible=false;
    f.renderer.render(f.scene,f.camera);
    read();
    burst.visible=true;
    let n=0;
    for(let i=0;i<pix.length;i+=4){
      if(Math.max(original[i]-pix[i],original[i+1]-pix[i+1],original[i+2]-pix[i+2])>8) n++;
    }
    return n;
  });
  return {tick:f.flight.tick,pixels,moving:f.buildings.map(b=>b.damage.moving),error:gl.getError()};
}),{width:1920,height:1080});
report.commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
console.log(report);
assert.ok(report.pixels.length===25 && report.pixels.every(n=>n>0));
assert.ok(report.moving.every(n=>n>0) && !report.error);
await mkdir('reports',{recursive:true});
await writeFile('reports/visible.json',JSON.stringify(report,null,2)+'\n');
