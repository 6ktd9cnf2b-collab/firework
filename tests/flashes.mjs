import { withScene } from '../tools/browser.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const capture=await withScene(async page=>{
  await page.click('#settings');
  assert.equal(await page.evaluate(()=>window.firework.flight.nextId),0);
  await page.click('#preview');
  assert.equal(await page.evaluate(()=>{
    const f=window.firework;
    f.frame(8);
    return f.flight.nextId===1 && f.buildings.every(b=>b.damage.state==='intact');
  }),true);
  await page.click('#pause');
  await page.click('#configure');
  assert.ok(await page.isVisible('#flash'));
  await page.keyboard.press('Escape');
  await page.click('#resume');
  return page.evaluate(()=>{
    const f=window.firework, gl=f.renderer.getContext();
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const rgba=new Uint8Array(w*h*4), last=new Float32Array(w*h);
    function run(reduced){
      f.reset();
      f.settings.flash=reduced;
      f.ui.recall(1,true);
      f.ui.state.damage=false;
      f.finale();
      const samples=[];
      for(let t=0;t<=30;t++){
        f.frame(t ? 1/30 : 1.3);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
        let sum=0,diff=0;
        for(let i=0;i<last.length;i++){
          const y=.2126*rgba[4*i]+.7152*rgba[4*i+1]+.0722*rgba[4*i+2];
          sum+=y;
          diff+=Math.abs(y-last[i]);
          last[i]=y;
        }
        samples.push({tick:f.flight.tick,mean:sum/last.length,change:t?diff/last.length:0});
      }
      return {peak:Math.max(...samples.map(s=>s.mean)),maxChange:Math.max(...samples.map(s=>s.change)),samples};
    }
    return {w,h,full:run(false),reduced:run(true)};
  });
},{width:480,height:270});
for(const k of ['peak','maxChange']){
  console.log(k,capture.full[k],capture.reduced[k]);
  assert.ok(capture.reduced[k]<capture.full[k]*.9);
}
await mkdir('reports',{recursive:true});
await writeFile('reports/flashes.json',JSON.stringify(capture,null,2)+'\n');
