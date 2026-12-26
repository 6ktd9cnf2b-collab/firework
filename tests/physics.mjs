import { withScene } from '../tools/browser.mjs';
import { physicsLimits } from '../src/quality.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const results=await withScene(async page=>page.evaluate(()=>{
  const f=window.firework, env=f.reactions;
  const pools=()=>[...f.buildings.flatMap(b=>[b.capacity,b.ruins.capacity]),env.effects.capacity];
  const active=()=>[f.flight.active.length,f.flight.pending.length,f.smoke.count,
    env.moving,env.effects.count,env.history.length,f.sound.voices.size,
    ...f.buildings.flatMap(b=>[b.damage.broken,b.damage.moving,b.damage.awake,b.fragments,
      b.movingFragments,b.motes,b.ruins.instances,b.ruins.colliders.length])];
  const baseline=active();
  const run=quality=>{
    const rounds=[];
    f.settings.quality=quality;
    let reference;
    for(let i=0;i<11;i++){
      f.reset();
      for(let j=0;j<25;j++){
        f.flight.launch({type:j%12,size:j%4,delay:j*.018}).target.set((j%5-2)*8,13+Math.floor(j/5)*2,1.8);
      }
      const peaks={bodies:0,fragments:0,collisions:0,overlap:0};
      for(let j=0;j<8*120;j++){
        f.flight.advance(1/120);
        const [a,b]=f.buildings;
        peaks.bodies=Math.max(peaks.bodies,a.damage.moving+b.damage.moving+env.moving);
        peaks.fragments=Math.max(peaks.fragments,a.fragments+b.fragments+env.effects.count);
        peaks.collisions=Math.max(peaks.collisions,env.contacts);
        if(a.damage.moving&&b.damage.moving) peaks.overlap++;
        if(j%8===0) for(const b of f.buildings) b.draw();
      }
      const state={
        damage:f.buildings.map(b=>b.damage.state), events:env.history.map(e=>[e.id,e.source,e.tick]),
        boxes:f.buildings.flatMap(b=>b.damage.blocks.map(x=>[...x.collider.min.toArray(),...x.collider.max.toArray()])),
        ruins:f.buildings.map(b=>[b.ruins.instances,b.ruins.colliders.length])
      };
      reference??=state;
      if(JSON.stringify(state)!==JSON.stringify(reference)) throw Error('Abweichender Schaden');
      const moving=env.effects.count+env.moving+f.buildings.reduce((n,b)=>n+b.movingFragments+b.damage.awake,0);
      f.reset();
      rounds.push({peaks,moving,pools:pools(),reset:JSON.stringify(active())===JSON.stringify(baseline)});
    }
    return {quality,reference,rounds};
  };
  const runs=[run('high'),run('balanced')];
  for(const near of [true,false]){
    f.reset();
    f.settings.quality='high';
    f.camera.position.set(6,5,near?10:60);
    const hall=f.buildings[0];
    hall.damage.hit({pos:f.camera.position.clone().set(6,6,1),size:1,seed:42});
    if(hall.fragments!==(near?24:12)) throw Error('Entfernungsstufe');
    f.settings.quality='balanced';
    hall.draw();
    if(hall.fragments!==(near?12:6)) throw Error('Wechsel bei fliegenden Splittern');
  }
  return runs;
}),{width:480,height:270});
assert.deepEqual(results[0].reference,results[1].reference);
for(const run of results){
  run.limits=physicsLimits({quality:run.quality});
  assert.deepEqual(run.reference.damage,['ruin','ruin']);
  assert.ok(run.reference.ruins.flat().every(n=>n>0));
  for(const round of run.rounds){
    assert.ok(round.reset && round.moving===0);
    assert.deepEqual(round.pools,run.rounds[0].pools);
    for(const key of ['bodies','fragments','collisions']) assert.ok(round.peaks[key]>0 && round.peaks[key]<=run.limits[key]);
    assert.ok(round.peaks.overlap>0);
  }
  console.log(run.quality,run.rounds.at(-1),run.limits);
}
await mkdir('reports',{recursive:true});
await writeFile('reports/physics-pools.json',JSON.stringify({
  commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),results
},null,2)+'\n');
