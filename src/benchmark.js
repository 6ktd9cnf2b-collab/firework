import { physicsLimits } from './quality.js';
import { distribution, verdict } from './metrics.js';
import { workload } from './workload.js';

const nextFrame = () => new Promise(requestAnimationFrame);
const now = () => performance.now();

export async function benchmark(app, {scenario, warmup, seconds, slowMs, quality='high'}) {
  app.settings.quality=quality;
  const gl = app.renderer.getContext();
  const seed = 1641;
  const job = workload(app,scenario,seed);
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const frame = [], cpu = [], gpu = [];
  const bins = () => ({launch:[], burst:[], tail:[]});
  const summarize = bins => Object.fromEntries(Object.entries(bins).map(([k,v])=>[k,distribution(v)]));
  const phases = bins(), phaseCPU = bins(), phaseGPU = bins(), sections = {};
  let markTime;
  const mark = key => {
    const t = now();
    (sections[key] ??= []).push(t-markTime);
    markTime = t;
  };
  const peaks = {}, pending = [], overlap=[];
  const pixel = new Uint8Array(4);
  let heap = 0, disjoint = false;
  for (const [measure,duration] of [[false,warmup],[true,seconds]]) {
    app.reset();
    let start = now(), last = start, t = 0;
    while (t < duration) {
      await nextFrame();
      const begin = now();
      const query = measure && timer && gl.createQuery();
      if (query) gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
      const phase=t%6<1.6?'launch':t%6<3.6?'burst':'tail';
      markTime = begin;
      const dt=job.update(t);
      app.frame(dt,measure?mark:null);
      if (query) { gl.endQuery(timer.TIME_ELAPSED_EXT); pending.push({query,phase}); }
      // Diagnostic fault injection, never enabled in the ordinary run.
      if (slowMs) { const until = now()+slowMs; while(now()<until) {} }
      const submitted = now();
      // Force GPU completion even when Chromium runs with no visible compositor.
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      const end = now();
      if (gl.isContextLost() || gl.getError()!==gl.NO_ERROR) throw Error('WebGL-Messung fehlgeschlagen');
      if (measure) {
        const counts = job.counts();
        if(counts.concurrentCollapses===2 && counts.voices && counts.smoke && counts.impacts &&
            app.sound.context?.state==='running'){
          const slot=Math.floor(t/6);
          const interval=overlap[slot]??={first:t,frames:0,example:counts};
          interval.frames++;
          interval.last=t;
        }
        const interval=end-last;
        frame.push(interval);
        cpu.push(submitted-begin);
        phases[phase].push(interval);
        phaseCPU[phase].push(submitted-begin);
        for (const key of Object.keys(counts)) peaks[key]=Math.max(peaks[key]||0,counts[key]);
        heap=Math.max(heap,performance.memory?.usedJSHeapSize||0);
      }
      if (query) {
        disjoint ||= gl.getParameter(timer.GPU_DISJOINT_EXT);
        while (pending.length && gl.getQueryParameter(pending[0].query,gl.QUERY_RESULT_AVAILABLE)) {
          const ready = pending.shift();
          const ms=gl.getQueryParameter(ready.query,gl.QUERY_RESULT)/1e6;
          gpu.push(ms);
          phaseGPU[ready.phase].push(ms);
          gl.deleteQuery(ready.query);
        }
      }
      last=end;
      t=(end-start)/1000;
    }
  }
  for (const {query} of pending) gl.deleteQuery(query);
  const frameMs=distribution(frame);
  return {
    physicsLimits:physicsLimits(app.settings),overlap,
    audio:app.sound.context?.state??'off', reflections:app.settings.reflections,
    profile:quality==='balanced'?'Ausgewogen':'Hoch',resolution:[gl.drawingBufferWidth,gl.drawingBufferHeight],
    renderer:gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),
    placeholders:job.placeholders, seed, samples:frame.length, frameMs, ...verdict(frameMs),
    cpuSubmissionMs:distribution(cpu), gpuMs:disjoint?null:distribution(gpu),
    gpuSamples:disjoint?0:gpu.length, peakJSHeapBytes:heap||null, peaks,
    phaseMs:summarize(phases), phaseCpuMs:summarize(phaseCPU),
    phaseGpuMs:disjoint?null:summarize(phaseGPU), cpuSectionsMs:summarize(sections),
    method:'Uncapped Chromium, 1px synchronized readback. CPU = JS wall time through submission. null = unavailable.'
  };
}
