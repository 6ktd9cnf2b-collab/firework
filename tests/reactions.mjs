import { withScene } from '../tools/browser.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const capture=process.argv.includes('--capture');
const result=await withScene(async page=>{
  await page.keyboard.press('h');
  return page.evaluate(capture=>{
    const f=window.firework, env=f.reactions;
    const cases={};
    const snapshot=()=>env.objects.map(o=>[o.id,o.broken,o.box.min.toArray(),o.box.max.toArray(),
      o.root?.quaternion.toArray(),o.light?.intensity,o.bulbs?.map(m=>m.visible)]);
    const before=snapshot();
    let messages=[];
    f.events.addEventListener('impact',e=>messages.push(e.detail));
    const picture=()=>f.renderer.domElement.toDataURL('image/jpeg',.91).split(',')[1];
    for(const [key,x,size] of [['direct',14,1],['chain',6,3],['off',6,3]]){
      f.reset();
      f.rig.setMode('free');
      f.camera.position.set(...(key==='direct'?[12,3,14]:[-15,2.1,14]));
      f.camera.lookAt(...(key==='direct'?[14,3,1]:[-17,4,0]));
      messages=[];
      f.ui.state.damage=key!=='off';
      f.flight.launch({size}).target.set(x,5,1.8);
      const images=[];
      for(const dt of [0,1.72,1.33,1.35,4.6]){
        f.frame(dt);
        if(capture && key!=='off') images.push(picture());
      }
      cases[key]={events:[...env.history],messages,images,live:env.moving+env.effects.count,
        unchanged:JSON.stringify(snapshot())===JSON.stringify(before),
        lamps:env.objects.filter(o=>o.kind==='lamp' && o.broken).map(o=>[o.light.intensity,o.bulbs.some(b=>b.visible)]),
        buildings:f.buildings.map(b=>b.damage.state)};
    }
    f.reset();
    // Illuminate the same surviving dust twice on the same tick.
    const r=f.camera.position.clone().set(0,7,1);
    env.effects.emit('concrete',r,42);
    env.effects.step(.45);
    const dust=f.scene.getObjectByName('impact-dust').geometry;
    const tint=()=>dust.attributes.tint.getX(0);
    env.draw([]);
    const base=tint();
    const red=f.flight.launch({type:2,size:2});
    red.target.copy(r);
    f.flight.advance(red.variant.flight+.01);
    f.lighting.update(f.flight.active,.01);
    env.draw(f.lighting.lamps);
    const lit=tint();
    f.reset();
    return {cases,base,lit,reset:JSON.stringify(snapshot())===JSON.stringify(before),
      residual:env.effects.count+env.history.length+f.sound.voices.size+env.moving};
  },capture);
},{width:capture?1280:560,height:capture?720:315});
const {direct,chain,off}=result.cases;
for(const c of [direct,chain,off]){
  assert.deepEqual(c.messages,c.events);
  assert.equal(new Set(c.events.map(e=>e.id)).size,c.events.length);
  assert.ok(c.events.every(e=>e.depth<=4));
  assert.equal(c.live,0);
}
for(const c of [direct,chain]){
  assert.ok(c.lamps.length>0 && c.lamps.every(([light,bulb])=>light===0 && !bulb));
  assert.ok(!c.unchanged);
}
for (const kind of ['glass','sign','lamp','tree']){
  assert.ok(direct.events.some(e=>e.kind===kind && e.source==='burst'),kind+' direct');
  assert.ok(chain.events.some(e=>e.kind===kind && /^(hall|residence)-/.test(e.source) && e.id!=='glass-'+e.source),kind+' slab');
}
const linked=chain.events.find(e=>e.depth>=2 && e.kind==='sign' && e.source.startsWith('lamp-'));
assert.ok(linked && chain.events.some(e=>e.id===linked.source && e.tick<linked.tick));
assert.deepEqual(off.buildings,['intact','intact']);
assert.ok(off.unchanged && off.events.length===0 && result.reset && result.residual===0);
assert.ok(result.lit>result.base+.05);
await mkdir('reports',{recursive:true});
for(const [key,c] of Object.entries(result.cases)){
  for(const [i,image] of c.images.entries()) await writeFile('reports/'+key+'-'+i+'.jpg',Buffer.from(image,'base64'));
  delete c.images;
  delete c.messages;
}
await writeFile('reports/reactions.json',JSON.stringify(result,null,2)+'\n');
console.log('Direct and debris hits, dust, reset and propagation passed',linked,result.base,result.lit);
