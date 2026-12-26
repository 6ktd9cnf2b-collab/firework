import assert from 'node:assert/strict';
import { withScene } from '../tools/browser.mjs';

const limits = {
  high: { particles: 300000, lights: 4, smoke: 18, shadows: 1 },
  balanced: { particles: 150000, lights: 2, smoke: 8, shadows: 0 },
};

await withScene(async page => {
  await page.click('#settings');
  for (const count of [25, 40]) {
    const damage = count === 40;
    let reference;
    for (const profiles of [['high'], ['balanced'], ['high', 'balanced', 'high']]) {
      const result = await page.evaluate(({ count, damage, profiles }) => {
        const f = window.firework;
        const events = [], samples = [];
        function select(profile) {
          document.querySelector('[data-quality="' + profile + '"]').click();
          if (f.settings.quality !== profile) throw Error('Profilwechsel fehlgeschlagen: ' + profile);
        }
        function record({ detail: r }) {
          events.push({
            tick: f.flight.tick, id: r.id, shape: r.variant.shape, type: r.type,
            size: r.size, seed: r.seed, position: r.pos.toArray(),
          });
        }
        function snapshot() {
          return f.buildings.map(({ damage }) => damage.blocks.map(b => ({
            loose: b.loose, marked: !!b.cracks.parent, moving: b.moving,
            position: b.piece.position.toArray(), rotation: b.piece.quaternion.toArray(),
          })));
        }

        select(profiles[0]);
        f.reset();
        f.ui.state.damage = damage;
        f.events.addEventListener('burst', record);
        for (let i = 0; i < count; i++) {
          const rocket = f.flight.launch({ type: i % 12, size: i % 4 });
          rocket.target.set((i % 9 - 4) * 4, 9 + i % 5, 1.8);
        }
        for (const [i, profile] of profiles.entries()) {
          if (i) select(profile);
          f.frame(i ? 1 / 120 : 1.8);
          samples.push({
            profile: f.settings.quality, ...f.sparks.stats, smoke: f.smoke.count,
            shadows: f.lighting.lamps.filter(light => light.castShadow).length,
            lit: f.lighting.lamps.filter(light => light.intensity > 0).length,
          });
        }
        // Compare geometry at exactly the same simulation tick, including after switches.
        f.frame(2.8 - f.flight.time);
        const state = { events, tick: f.flight.tick, buildings: snapshot() };
        f.frame(7);
        f.events.removeEventListener('burst', record);
        const gl = f.renderer.getContext();
        return { samples, state, idle: [f.flight.active.length, f.flight.pending.length,
          f.smoke.count, f.sparks.stats.blooms, f.sparks.stats.particles, f.sparks.stats.lights,
          gl.getError(), Number(gl.isContextLost())] };
      }, { count, damage, profiles });

      const { state, samples, idle } = result;
      assert.deepEqual(samples.map(s => s.profile), profiles);
      for (const s of samples) {
        const budget = limits[s.profile];
        assert.equal(s.blooms, count, 'Blüte beim Profilwechsel verloren');
        assert.equal(s.lights, s.lit);
        assert.equal(s.shadows, budget.shadows);
        for (const key of ['particles', 'lights', 'smoke']) {
          assert.ok(s[key] > 0 && s[key] <= budget[key], s.profile + ' ' + key + ': ' + s[key]);
        }
      }
      assert.equal(state.tick, 336);
      assert.equal(state.events.length, count);
      assert.equal(new Set(state.events.map(e => e.id)).size, count);
      assert.equal(new Set(state.events.map(e => e.shape)).size, 6);
      for (const building of state.buildings) {
        assert.equal(building.some(b => b.loose || b.marked), damage);
      }
      reference ??= state;
      assert.deepEqual(state, reference, 'Grafikprofil verändert Ereignisse oder Gebäudeschäden');
      assert.deepEqual(idle, Array(8).fill(0), 'Rückstände oder WebGL-Fehler');
    }
    console.log(count, 'Blüten mit identischen Ereignissen, Schäden und eingehaltenen Profilgrenzen');
  }
  // Keep the very same bloom on screen and isolate its particles from the lit background.
  const check=await page.evaluate(()=>{
    const f=window.firework, gl=f.renderer.getContext();
    const w=gl.drawingBufferWidth, h=gl.drawingBufferHeight;
    function pixels(){
      const rgba=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
      return rgba;
    }
    const shadows=[], visible=[];
    let draws=0;
    for(const building of f.buildings) {
      for(const block of building.damage.blocks) block.mesh.onBeforeShadow=()=>draws++;
    }
    function render(dt){
      draws=0;
      f.frame(dt);
      shadows.push(draws);
    }
    f.reset();
    f.ui.state.damage=false;
    const ring=f.flight.launch({type:8,size:2});
    ring.target.set(5,16,1.8);
    render(2.4);
    for(const profile of ['high','balanced','high']){
      document.querySelector('[data-quality="'+profile+'"]').click();
      render(0);
      const full=pixels();
      f.sparks.update([]);
      f.renderer.render(f.scene,f.camera);
      const background=pixels();
      let count=0;
      for(let i=0;i<full.length;i+=4) {
        if(Math.max(full[i]-background[i],full[i+1]-background[i+1],full[i+2]-background[i+2])>50) count++;
      }
      visible.push(count);
    }
    // Force movement of the building while keeping the burst at the same location.
    f.buildings[0].damage.hit({pos:ring.pos.clone().set(7,6,1),size:2,seed:123});
    render(1/60);
    render(1/60);
    return {visible,shadows};
  });
  const [first,still,balanced,restored,moving,next]=check.shadows;
  assert.ok(first>0 && still===0 && balanced===0 && restored>0 && moving>0 && next>0, JSON.stringify(check));
  assert.ok(check.visible.every(n=>n>80),JSON.stringify(check));
  assert.equal(check.visible[0],check.visible[2]);
  console.log('Sichtbare Pixel und Schattenaufrufe beim Profilwechsel',check);
}, { width: 480, height: 270 });
