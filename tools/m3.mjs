import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const run=(file,...args)=>execFileSync(process.execPath,['tools/'+file+'.mjs',...args],{stdio:'inherit'});
for(const [index,name] of ['collapse','collapse','collapse','single','finale'].entries()){
  run('bench',name);
  const json=await readFile('reports/'+name+'.json','utf8');
  const r=JSON.parse(json);
  if(name==='collapse') await writeFile('reports/collapse-'+(index+1)+'.json',json);
  assert.deepEqual(r.resolution,[1920,1080]);
  assert.ok(r.warmup===15 && r.seconds===60 && r.profile==='Hoch' && !r.placeholders.length);
  assert.ok(r.audio==='running' && r.reflections && r.peaks.voices>0);
  assert.ok(r.cpuSubmissionMs && r.gpuMs && r.peakJSHeapBytes);
  for(const key of ['bodies','fragments','collisions']) assert.ok(r.peaks[key]<=r.physicsLimits[key]);
  if(name==='collapse'){
    assert.equal(r.overlap.length,10);
    assert.ok(r.overlap.every(c=>c?.frames>0 && c.example.visible===25 && c.example.concurrentCollapses===2));
    assert.ok(r.passed,JSON.stringify(r.frameMs));
  }
}
run('finale-reset');
run('visible');
