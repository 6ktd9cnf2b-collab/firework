import { Vector3 } from 'three';

const channels = {
  launch:  {seconds:.4, priority:2, gain:.34},
  flight:  {seconds:1.55, priority:1, gain:.23},
  burst:   {seconds:1.8, priority:4, gain:.51},
  crackle: {seconds:2.5, priority:2, gain:.38},
  echo:    {seconds:3.3, priority:1, gain:.27}
};

// Impacts share the master bus. Individual breakages take precedence over a
// continuous avalanche of masonry, but never displace a firework's main attack.
const impacts = {
  glass:    { seconds: .72, priority: 3, gain: .43 },
  lamp:     { seconds: 1.15, priority: 3, gain: .47 },
  sign:     { seconds: .93, priority: 3, gain: .41 },
  tree:     { seconds: 1.28, priority: 3, gain: .48 },
  concrete: { seconds: 1.54, priority: 2, gain: .32 },
};

function synthesizeImpact(ctx, kind) {
  const rate = 24000;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * impacts[kind].seconds), rate);
  const samples = buffer.getChannelData(0);
  let seed = 1931;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  // A damped material resonance and a noisy attack, both with a short fade-in.
  function strike(time, frequency, decay, gain, grit, bend = 0) {
    let mid = 0, bass = 0;
    const start = Math.round(time * rate);
    const end = Math.min(samples.length, start + Math.ceil(6 * rate / decay));
    for (let i = start; i < end; i++) {
      const t = (i - start) / rate;
      const noise = random() * 2 - 1;
      mid += .23 * (noise - mid);
      bass += .03 * (noise - bass);
      const texture = frequency > 1200 ? noise - mid : frequency > 125 ? 2 * mid : 5 * bass;
      const phase = 2 * Math.PI * frequency * t * (1 + bend * t);
      const ring = Math.sin(phase) + .38 * Math.sin(phase * 1.573);
      samples[i] += gain * Math.min(1, t * 1600) * Math.exp(-t * decay)
        * (ring * (1 - grit) + texture * grit);
    }
  }
  switch (kind) {
    case 'glass':
      strike(0, 3400, 41, 1.3, .89);
      for (let i = 0; i < 34; i++)
        strike(.01 + .49 * random() ** 2, 1450 + 4070 * random(), 19 + 40 * random(), .19, .23);
      break;
    case 'lamp':
      strike(0, 207, 7, .56, .57, -.53); // bending pole, followed by ground contact
      strike(.31, 93, 18, 1.3, .8);
      strike(.31, 398, 5, .47, .28);
      strike(.51, 620, 12, .29, .42);
      break;
    case 'sign':
      for (const t of [0, .14, .22, .28]) {
        const gain = .65 * Math.exp(-t * 5);
        strike(t, 529, 9, gain, .38, -.11);
        strike(t, 1374, 14, gain * .74, .36);
        strike(t, 821, 6, gain * .59, .25);
      }
      break;
    case 'tree':
      strike(0, 184, 32, 1.2, .75);
      for (let i = 0; i < 23; i++)
        strike(.56 * random(), 190 + 530 * random(), 66, .53, .84);
      strike(.48, 77, 12, .98, .87);
      strike(.50, 1800, 4, .18, 1);
      break;
    case 'concrete':
      strike(0, 62, 3.2, 1.17, .87, -.22);
      for (let i = 0; i < 28; i++)
        strike(.91 * random() ** 2, 84 + 220 * random(), 33, .38, .95);
      break;
  }
  for (let i = 0; i < samples.length; i++)
    samples[i] = Math.tanh(samples[i]) * Math.min(1, (samples.length - i) / 420);
  return buffer;
}

// Generate a reproducible bank of one-shot sounds locally. No samples are loaded.
function synthesize(ctx, key, family) {
  const rate=24000;
  const buffer=ctx.createBuffer(1,Math.ceil(rate*channels[key].seconds),rate);
  const samples=buffer.getChannelData(0);
  let seed=8917+family, bass=0, mid=0, crackle=0, phase=0;
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(let i=0;i<samples.length;i++){
    const t=i/rate,n=rand()*2-1;
    bass+=.024*(n-bass);
    mid+=.23*(n-mid);
    let v;
    switch(key) {
      case 'launch':
        v=(4.6*bass+mid+n*.24)*Math.exp(-t*18);
        break;
      case 'flight':
        phase+=(670+family*76+685*t+14*Math.sin(47*t))*2*Math.PI/rate;
        v=(.51*mid+.083*n+.049*Math.sin(phase))*Math.exp(-t*.87);
        break;
      case 'burst':
        phase+=(56+110*Math.exp(-t*27))*2*Math.PI/rate;
        v=(n*.73+mid)*Math.exp(-t*36)+.64*Math.sin(phase)*Math.exp(-t*14)
          +(4.8*bass+.47*mid)*Math.exp(-t*3.1);
        break;
      case 'crackle':
        if(rand()> .9985-family*.00031) crackle=.24+rand()*.67;
        crackle*=.986;
        v=crackle*(n-mid)*Math.exp(-t*(.86+family*.14));
        break;
      case 'echo':
        v=bass*4.4*Math.exp(-t*1.25)*(.6+.25*Math.sin(t*21)+.16*Math.sin(t*7));
        if(i>3921) v+=.29*samples[i-3921];
        break;
    }
    samples[i]=Math.tanh(v)*Math.min(1,t*900,(samples.length-i)/420);
  }
  return buffer;
}

const right=new Vector3(), relative=new Vector3();
function spatial(camera,position){
  const distance=relative.subVectors(position,camera.position).length();
  right.set(1,0,0).applyQuaternion(camera.quaternion);
  return {distance, pan:.94*relative.normalize().dot(right), level:1/(1+distance/48)};
}

export class Sound {
  voices=new Set();
  levels={master:1,launch:1,flight:1,burst:1,crackle:1,echo:1};
  maxVoices=32;
  constructor(camera){ this.camera=camera; }

  init(ctx){
    this.context=ctx;
    this.master=ctx.createGain();
    const limiter=ctx.createWaveShaper();
    limiter.curve=Float32Array.from({length:4097},(_,i)=>.85*Math.tanh((i-2048)/1740));
    this.master.connect(limiter).connect(ctx.destination);
    this.buses={master:this.master};
    this.buffers={};
    this.impactBuffers={};
    for(const key of Object.keys(channels)){
      const bus=this.buses[key]=ctx.createGain();
      bus.connect(this.master);
      this.buffers[key]=[0,1,2].map(n=>synthesize(ctx,key,n));
    }
    for(const [key,value] of Object.entries(this.levels)) this.setLevel(key,value);
  }

  unlock(){
    if(!globalThis.AudioContext||this.disabled||this.muted||this.paused) return;
    try {
      if(!this.context) this.init(new AudioContext());
      if(this.context.state==='suspended' && !this.context.startRendering) {
        this.context.resume().catch(()=>this.reset());
      }
    } catch {
      this.disabled=true;
      this.context?.close?.().catch(()=>{});
    }
  }

  setLevel(key,value){
    this.levels[key]=Math.max(0,Math.min(value,1));
    if(this.buses) this.buses[key].gain.value=this.levels[key];
  }
  setReduced(reduced){
    this.reduced=reduced;
    this.update();
  }
  setMuted(muted){this.muted=muted; if(muted) this.reset();}
  setPaused(paused){this.paused=paused; if(paused) this.reset();}
  now(){return this.context.currentTime;}
  stop(voice){
    voice.source.stop(this.now());
    this.voices.delete(voice);
  }
  reset(){for(const v of this.voices) this.stop(v);}

  launch(rocket){
    if(!rocket.variant.flight) return;
    this.play(rocket,'launch');
    this.play(rocket,'flight',.035);
  }
  burst(rocket){
    if(rocket.variant.shape==='fountain'){
      this.play(rocket,'crackle');
      this.play(rocket,'crackle',1.8);
      return;
    }
    this.play(rocket,'burst');
    if(rocket.variant.shape!=='cracker') this.play(rocket,'crackle',.085);
    this.play(rocket,'echo',.22);
  }
  impact(kind, pos, seed) {
    if (!Object.hasOwn(impacts, kind)) return;
    return this.play({ pos, seed }, kind);
  }
  position(voice) {
    const {pan,level,distance}=spatial(this.camera,voice.pos);
    const at=this.now();
    voice.pan.pan.setValueAtTime(pan,at);
    const dynamics=this.reduced ? (voice.key==='burst' ? .32 : .70) : 1;
    voice.gain.gain.setValueAtTime(voice.gainBase*level*dynamics,at);
    voice.filter.frequency.setValueAtTime(Math.max(1100,15000/(1+distance/38)),at);
    return distance;
  }
  update(){
    for(const v of this.voices) this.position(v);
  }
  play(r,key,offset=0){
    const ctx=this.context;
    if(!ctx||this.disabled||this.muted||this.paused||ctx.state==='closed') return;
    const impact=impacts[key];
    const def=impact || channels[key];
    // Reserve room for attacks. Echoes and tails are the first voices to retire.
    if(this.voices.size>=this.maxVoices){
      let victim;
      for(const v of this.voices) if(!victim || v.priority<victim.priority) victim=v;
      if(victim.priority>def.priority) return;
      this.stop(victim);
    }
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    const filter=ctx.createBiquadFilter(), pan=ctx.createStereoPanner();
    filter.type='lowpass';
    if (impact) {
      source.buffer=this.impactBuffers[key] ??= synthesizeImpact(ctx,key);
      source.playbackRate.value=.91 + (r.seed & 255) * .18 / 255;
    } else {
      source.buffer=this.buffers[key][r.type%3];
      source.playbackRate.value=key==='flight'?source.buffer.duration/r.variant.flight:
        1.17-.116*r.size+(r.seed&31)/570+(r.type%6)*.021-(r.variant.alternate?.062:0);
      if(r.variant.shape==='cracker') source.playbackRate.value*=.74;
    }
    const voice={source,gain,filter,pan,key,priority:def.priority,
      pos:key==='flight'?r.pos:r.pos.clone(),gainBase:impact?def.gain:def.gain*(.64+r.size*.16)};
    source.connect(filter).connect(gain).connect(pan).connect(impact ? this.master : this.buses[key]);
    const distance=this.position(voice);
    voice.start=this.now()+distance/343+offset;
    this.voices.add(voice);
    source.onended=()=>{
      this.voices.delete(voice);
      for(const node of [source,gain,filter,pan]) node.disconnect();
    };
    source.start(voice.start);
    return voice;
  }
}
