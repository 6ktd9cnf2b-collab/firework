import assert from 'node:assert/strict';
import { withScene } from '../tools/browser.mjs';
import { cracker, fountain } from '../src/flight.js';

await withScene(async page=>{
  const press=key=>page.keyboard.press(key);
  const advance=dt=>page.evaluate(seconds=>window.firework.frame(seconds),dt);
  const move=async(key,dt)=>{
    await page.keyboard.down(key);
    await advance(dt);
    await page.keyboard.up(key);
  };
  const pose=()=>page.evaluate(()=>{
    const {rig,camera}=window.firework;
    return [rig.mode,...camera.position.toArray()];
  });
  const placed=()=>page.evaluate(()=>window.firework.placement.placed.map(p=>[p.type,p.size,...p.origin.toArray()]));
  const locked=()=>page.evaluate(()=>document.pointerLockElement===document.querySelector('#view'));
  const click=async(button='left')=>{
    await page.mouse.down({button});
    await page.mouse.up({button});
  };
  await page.click('#town');
  await advance(0);
  const start=await pose();
  assert.equal(start[0],'walk');
  assert.match(await page.innerText('#choose'),/Großer Böller/);
  assert.equal(await page.locator('#catalog [data-type]').count(),14);
  assert.ok(await locked());
  await page.mouse.move(60,0);
  assert.ok(await page.evaluate(()=>window.firework.camera.rotation.x>0),'Blick nach oben ohne gedrückte Taste');
  await click();
  assert.deepEqual(await placed(),[],'Keine Platzierung am Himmel');
  await page.mouse.move(20,120);
  await move('w',.5);
  const turned=await pose();
  assert.ok(turned[1]<0 && turned[3]<start[3]);
  assert.equal(turned[2],start[2],'Augenhöhe beim Blick nach unten');
  assert.deepEqual(await placed(),[],'Umsehen setzt kein Feuerwerk');
  await click('right');
  assert.equal(await locked(),false);
  await page.mouse.click(400,270);
  assert.ok(await locked());
  assert.deepEqual(await placed(),[],'Maus aktivieren setzt kein Feuerwerk');
  await press('Escape');
  assert.equal(await locked(),false);
  await press('r');
  await move('w',2.6);
  await move('d',10);
  const wall=await pose();
  assert.ok(wall[1]>10 && wall[1]<11.5,'Fassade begrenzt Bewegung');
  await page.mouse.move(400,270);
  await page.mouse.move(640,380,{steps:4});
  assert.ok(await page.evaluate(()=>window.firework.camera.rotation.y<-.3));
  await click();
  assert.deepEqual(await placed(),[],'Keine Platzierung in einem Gebäude');
  await page.mouse.move(400,270);
  await move('a',1.25);
  await press('e');
  assert.equal((await placed()).length,1);
  await press('Backspace');
  assert.deepEqual(await placed(),[]);
  await press('r');
  await move('w',.31);
  await move('a',12);
  await move('s',12);
  const edge=await pose();
  assert.ok(edge[1]>=-55.6 && edge[1]<-55 && edge[3]>121 && edge[3]<=121.6);
  await move('w',16);
  const shore=await pose();
  assert.ok(shore[3]>50 && shore[3]<51);
  await press('e');
  assert.deepEqual(await placed(),[],'Keine Platzierung im Wasser');
  await press('r');
  assert.deepEqual(await pose(),start);

  await page.evaluate(()=>{
    const f=window.firework;
    window.bursts=[];
    f.events.addEventListener('burst',({detail:r})=>window.bursts.push([r.type,r.pos.toArray(),f.flight.tick-window.startTick,r.seed]));
  });
  await press('NumpadAdd');
  await click();
  await click();
  assert.equal((await placed()).length,1,'Kein Stapeln');
  assert.ok((await placed())[0][4]<87,'Linksklick zielt durch die Bildmitte');
  await press('t');
  assert.equal(await locked(),false);
  await page.click('[data-type="'+fountain+'"]');
  await press('e');
  await press('2');
  await move('a',.6);
  await press('e');
  const queue=await placed();
  assert.deepEqual(queue.map(row=>row.slice(0,2)),[[cracker,3],[fountain,1],[1,2]]);
  await page.click('#undo');
  assert.equal((await placed()).length,2);
  await press('e');
  const launchPose=await pose();
  await page.evaluate(()=>window.startTick=window.firework.flight.tick);
  assert.equal(await page.innerText('#placedCount'),'3');
  await press('Space');
  await advance(.8);
  assert.deepEqual(await placed(),[]);
  await press('p');
  await page.mouse.click(540,370);
  await advance(3);
  assert.deepEqual(await placed(),[]);
  assert.deepEqual(await page.evaluate(()=>window.bursts),[]);
  await press('p');
  await advance(.55);
  const effects=await page.evaluate(()=>{
    const f=window.firework;
    return {bursts:window.bursts,smoke:f.smoke.count,light:f.lighting.lamps[0].intensity,
      particles:f.sparks.stats.particles,voices:[...f.sound.voices].map(v=>v.key)};
  });
  assert.deepEqual(effects.bursts.map(row=>row.slice(0,3)),[
    [cracker,queue[0].slice(2),144],[fountain,queue[1].slice(2),162],
  ]);
  assert.ok(effects.smoke===2 && effects.light>0 && effects.particles>0);
  assert.ok(effects.voices.includes('burst') && !effects.voices.includes('flight'));
  await advance(1.9);
  const trace=await page.evaluate(()=>window.bursts);
  assert.equal(trace[2][0],1);
  assert.ok(trace[2][1][1]>12);
  assert.equal(await page.evaluate(()=>window.firework.camera.rotation.x),-.115,'Manuelle Sicht bleibt beim Start erhalten');
  await advance(8);
  await page.evaluate(()=>{window.bursts=[];window.startTick=0;});
  await press('j');
  assert.deepEqual(await pose(),launchPose);
  await advance(11);
  assert.deepEqual(await page.evaluate(()=>window.bursts),trace,'Identische Zündungen in der Wiederholung');
  await page.click('#stopShow');
  assert.equal((await pose())[0],'overview');
  assert.equal(await page.locator('#catalog [data-type]').count(),12);

  // The same ground burst can put out a lantern or be a light-only effect.
  await press('n');
  await press('3');
  const lamps=()=>page.evaluate(()=>window.firework.reactions.objects.filter(o=>o.kind==='lamp' && o.broken).length);
  for(const damage of [false,true]){
    await press('x');
    await move('d',1.25);
    await press('e');
    assert.equal((await placed()).length,1);
    await press('Space');
    await advance(2.5);
    assert.equal((await lamps())>0,damage);
    await press('r');
    assert.equal(await lamps(),0);
  }
  await press('e');
  await press('Space');
  await press('r');
  await advance(9);
  assert.deepEqual(await page.evaluate(()=>{
    const f=window.firework;
    return [f.placement.placed.length,f.flight.pending.length,f.flight.active.length,f.smoke.count,
      f.sparks.stats.particles,f.renderer.getContext().getError()];
  }),[0,0,0,0,0,0]);
  await press('n');
  assert.equal((await pose())[0],'overview');
  console.log('Stadtrundgang, Bodenplatzierung, Böller, Fontäne, Rakete, Schäden und Wiederholung geprüft');
},{width:960,height:540});

await withScene(async page=>{
  await page.tap('#town');
  const pad=await page.locator('#walkPad').boundingBox();
  assert.ok(pad);
  const position=()=>page.evaluate(()=>{
    const f=window.firework;
    f.frame(.3);
    return f.camera.position.z;
  });
  const start=await position();
  await page.mouse.move(pad.x+pad.width*.5,pad.y+pad.height*.15);
  await page.mouse.down();
  const after=await position();
  await page.mouse.up();
  assert.ok(after<start);
  assert.equal(await position(),after);
  await page.touchscreen.tap(195,520);
  assert.equal(await page.innerText('#placedCount'),'1');
  await page.tap('#fire');
  await page.evaluate(()=>window.firework.frame(1.4));
  assert.equal(await page.evaluate(()=>window.firework.sparks.stats.blooms),1);
  console.log('Touch-Steuerung und Platzierung im Hochformat geprüft');
},{width:390,height:844,hasTouch:true});

await withScene(async page=>{
  const press=key=>page.keyboard.press(key);
  const advance=dt=>page.evaluate(seconds=>window.firework.frame(seconds),dt);
  const hall=()=>page.evaluate(()=>{
    const f=window.firework;
    const h=f.town.damage.houses.find(h=>h.towerStart);
    const tower=h.parts[h.towerStart];
    const pose=f.camera.matrix.clone();
    tower.mesh.getMatrixAt(tower.index,pose);
    return {state:h.state,bounds:h.box.max.y,panels:f.town.damage.panels.length,
      visible:h.fracture?.walls.visible??false,tower:pose.toArray(),
      walls:h.level?f.town.damage.panels.map(b=>[...b.min.toArray(),...b.max.toArray()]):[]};
  });
  const ignite=async()=>{
    await press('e');
    assert.equal(await page.innerText('#placedCount'),'1');
    await press('Space');
  };
  await press('n');
  await page.keyboard.down('w');
  await advance(5.4);
  await page.keyboard.up('w');
  const intact=await hall();
  assert.equal(intact.state,'intact');
  await press('x');
  await ignite();
  await advance(5);
  assert.deepEqual(await hall(),intact,'X schützt das Rathaus');
  await press('x');
  await press('4');
  await ignite();
  await advance(7);
  assert.deepEqual(await hall(),intact,'Fontäne richtet keinen Gebäudeschaden an');
  await press('3');
  await ignite();
  await advance(5);
  const damaged=await hall();
  assert.equal(damaged.state,'damaged');
  assert.ok(damaged.visible && damaged.panels===36);
  await ignite();
  await advance(2.4);
  const falling=await hall();
  assert.equal(falling.state,'collapsing');
  assert.ok(falling.bounds<damaged.bounds);
  assert.notDeepEqual(falling.tower,damaged.tower);
  await press('p');
  await advance(5);
  assert.deepEqual(await hall(),falling);
  await press('p');
  await advance(6);
  const ruin=await hall();
  assert.equal(ruin.state,'ruin');
  assert.ok(ruin.bounds<6);
  await press('j');
  assert.deepEqual(await hall(),damaged,'Wiederholung beginnt mit beschädigter Front');
  await advance(2.4);
  assert.deepEqual(await hall(),falling,'Gleiche Fallbewegung');
  await advance(6);
  assert.deepEqual(await hall(),ruin,'Identische Trümmer nach der Wiederholung');
  await press('r');
  assert.deepEqual(await hall(),intact,'Alle Teile des Rathauses wiederhergestellt');

  await press('n');
  const result=await page.evaluate(type=>{
    const f=window.firework, {houses}=f.town.damage;
    // One close hit per house, on a walkable side of each footprint.
    for(const h of houses){
      const sites=[[0,h.d/2+1],[0,-h.d/2-1],[h.w/2+1,0],[-h.w/2-1,0]];
      const origin=sites.map(([dx,dz])=>f.camera.position.clone().set(h.x+dx,.33,h.z+dz))
        .find(p=>!f.town.blocked(p));
      if(!origin) throw Error('Kein freier Zugang bei '+h.x+', '+h.z);
      f.flight.launch({type,size:2,origin,delay:.1});
    }
    f.frame(.3);
    const falling=houses.filter(h=>h.state==='collapsing').length;
    f.frame(8);
    const destroyed=houses.filter(h=>h.state==='ruin' && h.fracture.rubble.visible).length;
    const rubble=f.town.damage.panels.some(box=>{
      const point=box.getCenter(f.camera.position.clone());
      return box.min.y<1.5 && !f.town.blocks.some(b=>b.distanceToPoint(point)<.4) &&
        f.town.blocked(point);
    });
    f.reset();
    f.frame(0);
    const restored=houses.every(h=>h.state==='intact' && h.box.equals(h.intact) &&
      !h.fracture.walls.visible && !h.fracture.rubble.visible);
    return [falling,destroyed,rubble,restored,f.town.damage.panels.length,f.renderer.getContext().getError()];
  },cracker);
  assert.deepEqual(result,[35,35,true,true,0,0]);
  console.log('35 Stadthäuser mit Nahschaden, Einsturz, Trümmern, Reset und Rathaus-Wiederholung geprüft');
},{width:800,height:500});
