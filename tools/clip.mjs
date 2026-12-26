// Capture the bundled game at fixed simulation steps. FFmpeg is optional for play.
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { withScene } from './browser.mjs';

const fps=30, seconds=14;
await mkdir('.build/movie',{recursive:true});
await withScene(async page=>{
  await page.evaluate(seconds=>{
    // Schedule the game's original audio on the same timeline as the captured frames.
    const ctx = new OfflineAudioContext(2,seconds*24000,24000);
    window.movieAudio=ctx;
    window.movieTime=0;
    const source=ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource=()=>{
      const s=source(), start=s.start.bind(s), stop=s.stop.bind(s);
      s.start=()=>start(window.movieTime);
      s.stop=()=>stop(window.movieTime);
      return s;
    };
    window.AudioContext=class {constructor(){return ctx;}};
  },seconds);
  for(let i=0;i<fps*seconds;i++) {
    await page.evaluate(({i,fps})=>{
      const click=selector=>document.querySelector(selector).click();
      window.movieTime=i/fps;
      switch(i) {
        case 6: click('#fire'); break;
        case 90: click('[data-type="1"]'); break;
        case 99: click('#more'); break;
        case 110: click('#fire'); break;
        case 241: click('#reset'); break;
        case 250: click('#damage'); break;
        case 257: click('[data-type="0"]'); click('#more'); click('#salvo'); break;
        case 270: click('#fire'); break;
        case 291: click('[data-type="1"]'); click('#salvo'); click('#fire'); break;
        case 302: window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyH'})); break;
      }
      window.firework.frame(1/fps);
    },{i,fps});
    await page.screenshot({path:'.build/movie/'+String(i).padStart(4,'0')+'.jpg',quality:94});
  }
  const audio=await page.evaluate(async()=>{
    const mix=await window.movieAudio.startRendering();
    const pcm=new Float32Array(mix.length*2);
    for(let n=0;n<2;n++){
      const channel=mix.getChannelData(n);
      for(let i=0;i<channel.length;i++) pcm[2*i+n]=channel[i];
    }
    const bytes=new Uint8Array(pcm.buffer);
    let s='';
    for(let i=0;i<bytes.length;i+=32000) s+=String.fromCharCode(...bytes.subarray(i,i+32000));
    return btoa(s);
  });
  await writeFile('.build/movie/audio.pcm',Buffer.from(audio,'base64'));
});
await mkdir('reports',{recursive:true});
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate',String(fps),'-i','.build/movie/%04d.jpg',
  '-f','f32le','-ar','24000','-ac','2','-i','.build/movie/audio.pcm','-c:v','libx264','-preset','fast',
  '-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','112k','-movflags','+faststart','-t',String(seconds),'reports/Firework.mp4']);
