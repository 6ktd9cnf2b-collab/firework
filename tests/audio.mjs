import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { withScene } from '../tools/browser.mjs';

const result = await withScene(async page => {
  const values = await page.evaluate(async () => {
    const f=window.firework, Sound=f.sound.constructor;
    const rate=24000;
    const render=async ({distance=10, reverse=false, salvos=1, cancel, reduced=false, size=2, type=1}={}) => {
      const camera=f.camera.clone();
      camera.quaternion.identity();
      const s=new Sound(camera), ctx=new OfflineAudioContext(2,rate*4,rate);
      s.init(ctx);
      s.setReduced(reduced);
      let voice;
      for(let i=0;i<salvos;i++){
        const rocket=f.flight.launch(salvos===1?{type,size}:{type:i%12,size:i%4});
        rocket.pos.copy(camera.position);
        rocket.pos.x+=distance;
        if(salvos===1) voice=s.play(rocket,'burst');
        else {s.launch(rocket); s.burst(rocket);}
      }
      f.reset();
      if(reverse){camera.rotateY(Math.PI);s.update();}
      if(cancel==='mute') s.setMuted(true);
      if(cancel==='reset') s.reset();
      if(cancel==='pause') s.setPaused(true);
      const voices=s.voices.size;
      const bursts=[...s.voices].filter(v=>v.key==='burst').length;
      const audio=await ctx.startRendering();
      let onset=-1;
      const stereo=[0,1].map(n=>{
        let peak=0, energy=0;
        const samples=audio.getChannelData(n);
        for(let i=0;i<samples.length;i++){
          const a=Math.abs(samples[i]);
          peak=Math.max(peak,a);
          energy+=a*a;
          if(a>1e-5 && (onset<0||i<onset)) onset=i;
        }
        return {peak,rms:Math.sqrt(energy/samples.length)};
      });
      return {voices,bursts,planned:voice?.start,actual:onset<0?null:onset/rate,
        playbackRate:voice?.source.playbackRate.value,peak:Math.max(...stereo.map(ch=>ch.peak)),stereo};
    };
    return {rate,near:await render(),far:await render({distance:100}),reversed:await render({reverse:true}),
      reduced:await render({reduced:true}),tiny:await render({size:0}),giant:await render({size:3}),
      alternate:await render({type:7}),salvo:await render({salvos:25}),
      mute:await render({cancel:'mute'}),reset:await render({cancel:'reset'}),pause:await render({cancel:'pause'})};
  });
  await page.click('#settings');
  assert.equal(await page.locator('[data-level]').count(),6);
  for(const slider of await page.locator('[data-level]').all()) await slider.press('ArrowLeft');
  await page.click('#reduced');
  assert.deepEqual(await page.evaluate(()=>[...Object.values(window.firework.sound.levels),window.firework.sound.reduced]),[.99,.99,.99,.99,.99,.99,true]);
  await page.keyboard.press('Escape');
  for(const wind of [-1,0,1]){
    await page.keyboard.press('v');
    assert.equal(await page.evaluate(()=>window.firework.settings.wind),wind);
  }
  for(const key of ['p','m','r']){
    await page.click('#fire');
    const count=()=>page.evaluate(()=>window.firework.sound.voices.size);
    assert.equal(await count(),2);
    await page.keyboard.press(key);
    assert.equal(await count(),0);
    if(key!=='r') await page.keyboard.press(key);
  }
  return values;
});
const {near,far,reversed,salvo}=result;
for(const [v,distance] of [[near,10],[far,100]]){
  assert.ok(Math.abs(v.planned-distance/343)<1e-6);
  assert.ok(v.actual!==null && Math.abs(v.actual-v.planned)<.001);
}
assert.ok(far.actual>near.actual && far.stereo[1].rms<near.stereo[1].rms);
assert.ok(near.stereo[1].rms>near.stereo[0].rms*5 && reversed.stereo[0].rms>reversed.stereo[1].rms*5);
assert.ok(result.reduced.peak<near.peak && result.giant.playbackRate<result.tiny.playbackRate);
assert.notEqual(result.alternate.playbackRate,near.playbackRate);
assert.ok(salvo.voices<=32 && salvo.bursts===25 && salvo.peak>0 && salvo.peak<1);
for(const v of [result.pause,result.reset,result.mute]) assert.ok(v.peak===0 && v.voices===0);
await mkdir('reports',{recursive:true});
await writeFile('reports/audio.json',JSON.stringify(result,null,2)+'\n');
console.log('Stereo, mixer, distance and cancellation passed',near.actual,far.actual,salvo);
