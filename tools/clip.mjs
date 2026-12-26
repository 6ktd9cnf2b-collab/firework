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
    window.firework.sound.now=()=>window.movieTime;
    window.AudioContext=class {constructor(){return ctx;}};
  },seconds);
  for(let i=0;i<fps*seconds;i++) {
    await page.evaluate(({i,fps})=>{
      const click=selector=>document.querySelector(selector).click();
      window.movieTime=i/fps;
      function launch(type,x,y,larger=false) {
        click('[data-type="'+type+'"]');
        if(larger) click('#more');
        window.firework.ui.state.target.set(x,y,1.8);
        click('#fire');
      }
      switch(i) {
        case 6: launch(0,5,16); break;
        case 38: launch(2,-13,22); break;
        case 63: launch(3,10,20); break;
        case 105: launch(1,6,12,true); break;
        case 182: click('#reset'); break;
        case 190: click('#damage'); break;
        case 197: launch(8,1,20); break;
        case 204: launch(5,14,14); break;
        case 207: launch(0,-13,17,true); break;
        case 214: window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyH'})); break;
        case 260: launch(10,-12,16,true); break;
        case 275: launch(9,12,16,true); break;
        case 304: click('#salvo'); launch(7,0,20); break;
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
  '-crf','24','-pix_fmt','yuv420p','-c:a','aac','-b:a','112k','-movflags','+faststart','-t',String(seconds),'reports/Firework.mp4']);
