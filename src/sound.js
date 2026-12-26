// Render each effect once. Playback needs a single source and stereo panner per voice.
function synthesize(context, burst, type) {
  const rate = 24000, duration = burst ? 2.4 : 1.5;
  const buffer = context.createBuffer(1, rate * duration, rate);
  const samples = buffer.getChannelData(0);
  let seed = 8917 + type, bass = 0, mid = 0, crackle = 0, phase = 0;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  }
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate, n = noise();
    bass += .024 * (n - bass);
    mid += .23 * (n - mid);
    if (t > .14 && noise() > .997) crackle = .15 + .35 * Math.abs(noise());
    crackle *= .989;
    let v;
    if (burst) {
      // Short bright snap, downward pressure sweep, rolling rumble and scattered sparks.
      phase += (57 + 122 * Math.exp(-t * 29)) * 2 * Math.PI / rate;
      v = (n * .58 + mid) * Math.exp(-t * 36) + .58 * Math.sin(phase) * Math.exp(-t * 14)
        + (4.4 * bass + .38 * mid) * Math.exp(-t * 2.55)
        + crackle * (n - mid) * Math.exp(-t * (type ? 2.6 : 1.1));
      for (const delay of [2381, 4799]) {
        if (i >= delay) v += .17 * samples[i - delay];
      }
    } else {
      phase += (760 + type * 125 + 640 * t + 14 * Math.sin(47 * t)) * 2 * Math.PI / rate;
      v = (3.3 * bass + mid) * Math.exp(-t * 22)
        + (.56 * mid + .074 * n + .045 * Math.sin(phase) + crackle * n) * Math.exp(-t * 1.4);
    }
    samples[i] = Math.tanh(v) * Math.min(1, t * 850, (duration - t) * 8);
  }
  return buffer;
}

export class Sound {
  voices = new Set();

  unlock() {
    if (!globalThis.AudioContext || this.disabled) return;
    try {
      if (!this.context) {
        const ctx = this.context = new AudioContext();
        const limiter = this.limiter = ctx.createWaveShaper();
        limiter.curve = Float32Array.from({ length: 2049 }, (_, i) => .7 * Math.tanh((i - 1024) / 720));
        limiter.connect(ctx.destination);
        this.buffers = [0, 1, 2, 3].map(i => synthesize(ctx, i >= 2, i % 2));
      }
      if (this.context.state === 'suspended') this.context.resume().catch(() => this.reset());
    } catch {
      this.disabled = true;
      this.context?.close().catch(() => {});
    }
  }

  launch(rocket) { this.play(rocket, false); }
  burst(rocket) { this.play(rocket, true); }

  play({ size, type, variant, pos, seed }, burst) {
    const ctx = this.context;
    if (!ctx || this.disabled || this.muted || ctx.state === 'closed') return;
    if (this.voices.size >= 12) {
      const oldest = this.voices.values().next().value;
      oldest.stop();
      this.voices.delete(oldest);
    }
    const source = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
    source.buffer = this.buffers[(burst ? 2 : 0) + (type%2)];
    source.playbackRate.value = burst ? 1.16 - size * .12 + (seed & 31) / 420
      : source.buffer.duration / variant.flight;
    gain.gain.value = burst ? .2 + size * .055 : .12 + size * .018;
    pan.pan.value = Math.max(-.55, Math.min(.55, pos.x / 44));
    source.connect(gain).connect(pan).connect(this.limiter);
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      gain.disconnect();
      pan.disconnect();
    };
    source.start();
  }

  reset() {
    for (const source of this.voices) source.stop();
    this.voices.clear();
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) this.reset();
  }
}
