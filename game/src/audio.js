// Sound, synthesised: no audio files, no fetches. A dust-laden wind bed, a low
// drone that rises with the decay, and short WebAudio gestures for mining,
// placing, finding star-gold, sealing a build, lighting the beacon and dying.

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.windGain = null;
    this.droneGain = null;
    this.muted = false;
    this.lastMine = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.buildBed();
  }

  buildBed() {
    const ctx = this.ctx;
    // Wind: looped noise through a slowly breathing bandpass.
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
      data[i] = last;
    }
    const wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.7;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.16;
    wind.connect(filter).connect(this.windGain).connect(this.master);
    wind.start();
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();

    // Drone: two detuned low oscillators under the world.
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.05;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 300;
    this.droneGain.connect(droneFilter).connect(this.master);
    for (const [freq, detune] of [[55, -8], [82.4, 6], [110, 2]]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = 0.33;
      osc.connect(g).connect(this.droneGain);
      osc.start();
    }
  }

  setTension(t) {
    if (!this.ctx || !this.droneGain) return;
    const target = 0.05 + Math.min(1, t) * 0.07;
    this.droneGain.gain.setTargetAtTime(target, this.ctx.currentTime, 1.5);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  blip(freq, duration, type = 'sine', volume = 0.12, slide = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + duration);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  noise(duration, volume = 0.2, freq = 900, type = 'bandpass') {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  play(name) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    switch (name) {
      case 'tick':
        if (now - this.lastMine < 0.12) return;
        this.lastMine = now;
        this.noise(0.05, 0.05, 1800);
        break;
      case 'break':
        this.noise(0.22, 0.2, 700);
        this.blip(120, 0.12, 'square', 0.05, -40);
        break;
      case 'place':
        this.noise(0.12, 0.14, 320);
        this.blip(90, 0.1, 'sine', 0.1, -20);
        break;
      case 'jump':
        this.blip(260, 0.12, 'triangle', 0.05, 90);
        break;
      case 'ore':
        this.blip(880, 0.5, 'sine', 0.12);
        this.blip(1320, 0.7, 'sine', 0.08);
        this.blip(1760, 0.9, 'triangle', 0.04);
        break;
      case 'seal':
        this.blip(392, 0.6, 'sine', 0.09);
        this.blip(587, 0.8, 'sine', 0.07);
        this.noise(0.3, 0.05, 2400, 'highpass');
        break;
      case 'weather':
        this.noise(0.18, 0.06, 500);
        break;
      case 'beacon':
        for (const [i, f] of [261.6, 329.6, 392, 523.2, 659.3].entries()) {
          setTimeout(() => this.blip(f, 1.6, 'sine', 0.11), i * 110);
        }
        break;
      case 'win':
        for (const [i, f] of [392, 523.2, 659.3, 784, 1046.5].entries()) {
          setTimeout(() => this.blip(f, 2.2, 'triangle', 0.1), i * 130);
        }
        break;
      case 'lose':
        this.blip(180, 1.8, 'sawtooth', 0.12, -140);
        this.blip(90, 2.4, 'sine', 0.1, -60);
        this.noise(1.2, 0.12, 300);
        break;
      case 'warn':
        this.noise(0.5, 0.05, 260);
        break;
      default:
        break;
    }
  }
}
