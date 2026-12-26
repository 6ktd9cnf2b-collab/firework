import { withScene } from './browser.mjs';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

await mkdir('docs/m2/harbor',{recursive:true});
await withScene(async page=>{
  await page.keyboard.press('h');
  const models=await page.evaluate(()=>{
    const f=window.firework;
    return f.buildings.map(b=>b.damage.blocks.map(({collider,piece})=>({
      origin:piece.position.toArray(),dimensions:piece.userData.half.clone().multiplyScalar(2).toArray(),
      min:collider.min.toArray(),max:collider.max.toArray()
    })));
  });
  assert.deepEqual(models.map(m=>m.length),[18,25]);
  for(const block of models.flat()) {
    for(let i=0;i<3;i++) {
      assert.ok(Math.abs(block.min[i]+block.max[i]-block.origin[i]*2)<1e-5);
      assert.ok(Math.abs(block.max[i]-block.min[i]-block.dimensions[i])<1e-5);
    }
    assert.ok(block.min[1]>=0);
  }
  for(const [i,name] of ['kai','ufer','daecher'].entries()){
    await page.evaluate(i=>{
      const f=window.firework;
      f.ui.recall(i,true);
      f.frame(0);
    },i);
    await page.screenshot({path:'docs/m2/harbor/'+name+'.jpg',quality:94});
  }
});
