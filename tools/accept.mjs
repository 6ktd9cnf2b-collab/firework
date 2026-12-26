import { withScene } from './browser.mjs';
import { strict as assert } from 'node:assert';
import { writeFile, mkdir } from 'node:fs/promises';

// Exercise the real controls, render the restored image and wait for GPU completion.
const cycles = await withScene(async page=>page.evaluate(()=>{
  const f=window.firework, gl=f.renderer.getContext(), d=f.buildings[0].damage;
  const click=selector=>document.querySelector(selector).click();
  const original=f.house.pieces.map(piece=>piece.matrixWorld.clone());
  const colliders=d.blocks.map(b=>b.collider.clone());
  const runs=[];
  for(let i=0;i<10;i++) {
    click('[data-type="0"]');
    click('#fire');
    f.frame(2.2);
    const local=d.marked;
    click('[data-type="1"]');
    click('#more');
    click('#fire');
    f.frame(4.5);
    const collapsed=d.broken;
    click('#salvo');
    click('#fire');
    f.frame(.1);
    const pending=f.flight.pending.length;
    const start=performance.now();
    click('#reset');
    f.frame(1/60);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    const resetMs=+(performance.now()-start).toFixed(2);
    f.frame(1);
    const residual=f.flight.active.length+f.flight.pending.length+f.sparks.stats.particles+
      f.sound.voices.size+f.buildings[0].motes+d.broken+d.moving+d.marked;
    const geometry=f.house.pieces.every((p,i)=>p.matrixWorld.equals(original[i]) &&
      d.blocks[i].collider.equals(colliders[i]) && p.children.length===1);
    click('#fire');
    f.frame(2.5);
    runs.push({local,collapsed,pending,resetMs,residual,geometry,blooms:f.sparks.stats.blooms});
    click('#salvo');
    click('#reset');
  }
  return runs;
}),{width:1920,height:1080});
for(const run of cycles){
  assert.ok(run.resetMs<2000);
  assert.deepEqual({...run,resetMs:0},{local:1,collapsed:18,pending:4,resetMs:0,residual:0,geometry:true,blooms:5});
}
await mkdir('reports',{recursive:true});
await writeFile('reports/reset.json',JSON.stringify(cycles,null,2)+'\n');
console.log('10 cycles passed, max reset time (ms):',Math.max(...cycles.map(r=>r.resetMs)));
