import { withScene } from './browser.mjs';
import { execFileSync } from 'node:child_process';
import { writeFile, mkdir } from 'node:fs/promises';
import { distribution } from '../src/metrics.js';
import assert from 'node:assert/strict';

const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const data=await withScene(async(page,browser)=>{
  const runs=await page.evaluate(()=>{
    const f=window.firework;
    const run=quality=>{
      f.settings.quality=quality;
      const samples=[];
      for(let n=0;n<26;n++){
        f.reset();
        for(let i=0;i<25;i++){
          f.flight.launch({type:i%12,size:i%4,delay:i*.018}).target.set((i%5-2)*8,13+Math.floor(i/5)*2,1.8);
        }
        // Exactly 720 ticks, including impact dispatch, excluding drawing and reset.
        const start=performance.now();
        f.flight.advance(6);
        const ms=performance.now()-start;
        if(n>=6) samples.push(ms);
      }
      return {quality,samples,states:f.buildings.map(b=>b.damage.state),
        history:f.reactions.history.map(e=>[e.id,e.source,e.tick])};
    };
    return [run('high'),run('balanced')];
  });
  return {chromium:browser.version(),runs};
},{width:640,height:360});
for(const run of data.runs){
  assert.deepEqual(run.states,['ruin','ruin']);
  run.cycleMs=distribution(run.samples);
  console.log(run.quality,run.cycleMs,run.history.length);
}
assert.deepEqual(data.runs[0].history,data.runs[1].history);
await mkdir('reports',{recursive:true});
await writeFile('reports/physics.json',JSON.stringify({commit:git('rev-parse','HEAD'),
  method:'Six warm-up cycles, 20 measured. Wall time for 720 simulation ticks per cycle. No graphics or sound.',
  ...data},null,2)+'\n');
