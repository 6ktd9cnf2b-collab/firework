import { withScene } from './browser.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { distribution } from '../src/metrics.js';

const quick=process.argv.includes('--quick');
const duration=quick ? 1 : 1800;
const file='reports/m4/'+(quick?'quick':'soak')+'.json';
await mkdir('reports/m4',{recursive:true});
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const report={commit:git('rev-parse','HEAD'),dirty:!!git('status','--porcelain'),
  start:new Date().toISOString(),duration,cycles:[],passed:false};
await withScene(async (page,browser)=>{
  report.chromium=browser.version();
  const client=await page.context().newCDPSession(page);
  await page.click('#fire');
  await page.evaluate(()=>{
    const f=window.firework;
    f.reset();
    const click=id=>document.getElementById(id).click();
    click('editor');
    click('showExample');
    click('showSave');
    click('showClose');
    window.expected=JSON.stringify(f.editor.show);
    window.start=performance.now();
  });
  do {
    const row=await page.evaluate(async ()=>{
      const f=window.firework;
      const gl=f.renderer.getContext(),pixel=new Uint8Array(4);
      const click=id=>document.getElementById(id).click();
      const timings=[],intervals=[];
      const check=(v,description)=>{if(!v) throw Error(description);};
      let peak=0,prev;
      // Use elapsed wall time and never simulate ahead. Leave time for the OS
      // between frames. This test tracks lifecycle and memory, not throughput.
      async function render(seconds){
        const begin=performance.now();
        let last=begin;
        while(last-begin<seconds*1000){
          await new Promise(resolve=>setTimeout(resolve,58));
          const t=performance.now();
          if(prev) intervals.push(t-prev);
          prev=t;
          f.frame((t-last)/1000);
          last=t;
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
          check(!gl.isContextLost() && !gl.getError(),'WebGL');
          timings.push(performance.now()-t);
          peak=Math.max(peak,performance.memory.usedJSHeapSize);
        }
      }
      click('editor');
      click('showNew');
      click('showLoad');
      check(JSON.stringify(f.editor.show)===window.expected,'Show laden');
      click('showPlay');
      check(f.director.mode==='show','Show starten');
      await render(24);
      check(f.flight.nextId===38 && !f.flight.pending.length && !f.flight.active.length,'38 Starts');
      click('stopShow');
      click('finale');
      await render(6.5);
      check(f.buildings.every(b=>b.damage.state==='ruin'),'Einsturz');
      click('replay');
      click('speed');
      await render(2);
      check(f.director.mode==='replay' && f.settings.speed===.25,'Zeitlupe');
      click('speed');
      await render(6);
      check(f.buildings.every(b=>b.damage.state==='ruin'),'Wiederholung');
      click('restartShow');
      check(f.flight.nextId===25 && f.flight.tick===0,'Neustart');
      click('reset');
      f.frame(0);
      check(f.director.mode==='free' && !f.flight.pending.length && !f.flight.active.length &&
        !f.smoke.count && !f.reactions.effects.count && !f.reactions.history.length && !f.sound.voices.size &&
        !f.sparks.stats.blooms && f.buildings.every(b=>!b.fragments && !b.damage.awake && b.damage.state==='intact'),'Reset');
      check(localStorage.getItem('firework.show.v1')===window.expected &&
        JSON.stringify(f.editor.show)===window.expected,'Spielstand');
      let objects=0;
      f.scene.traverse(()=>objects++);
      const {geometries,textures}=f.renderer.info.memory;
      return {elapsed:(performance.now()-window.start)/1000,frames:timings.length,peak,
        timing:timings,intervals,objects,geometries,textures,programs:f.renderer.info.programs.length,
        dom:document.getElementsByTagName('*').length,audio:f.sound.context?.state};
    });
    row.frameMs=distribution(row.timing);
    row.intervalMs=distribution(row.intervals);
    delete row.timing;
    delete row.intervals;
    await client.send('HeapProfiler.collectGarbage');
    row.liveBytes=(await client.send('Runtime.getHeapUsage')).usedSize;
    report.cycles.push(row);
    report.elapsed=row.elapsed;
    await writeFile(file,JSON.stringify(report,null,2)+'\n');
    console.log(report.cycles.length,Math.floor(row.elapsed)+'s',row.frameMs,row.liveBytes,row.objects);
    assert.equal(row.audio,'running');
  } while(report.elapsed<duration);
  for(const name of ['objects','geometries','textures','programs','dom']){
    const series=report.cycles.slice(1).map(row=>row[name]);
    if(series.length>1) assert.ok(Math.max(...series)-Math.min(...series)<=2,name);
  }
  if(!quick){
    const live=report.cycles.slice(2).map(row=>row.liveBytes);
    const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
    report.heapChange=median(live.slice(-5))-median(live.slice(0,5));
    assert.ok(report.heapChange<2*1024*1024,'Mehr als 2 MiB Wachstum nach GC');
  }
  await page.reload();
  await page.click('#editor');
  await page.click('#showLoad');
  assert.ok(await page.evaluate(()=>window.firework.editor.show.events.length===14 &&
    JSON.stringify(window.firework.editor.show)===localStorage.getItem('firework.show.v1')));
  report.reload=true;
},{width:800,height:450,uncapped:true});
report.passed=true;
await writeFile(file,JSON.stringify(report,null,2)+'\n');
console.log(file,report.elapsed,'s OK');
