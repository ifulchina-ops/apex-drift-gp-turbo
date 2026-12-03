// Synthesized WebAudio: engine pitch follows revs, tyre noise follows slip,
// boost pads chime, pit stops beep, countdown and finish jingles. No files.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.tyreGain = null;
    this.rainGain = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(ctx.destination);
    this.engineOsc.start();

    const noiseLen = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
    const makeNoise = (freq, q) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer; src.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass'; band.frequency.value = freq; band.Q.value = q;
      const gain = ctx.createGain(); gain.gain.value = 0;
      src.connect(band).connect(gain).connect(ctx.destination);
      src.start();
      return gain;
    };
    this.tyreGain = makeNoise(1400, 0.8);
    this.rainGain = makeNoise(2600, 0.4);
  }

  setEngine(rev01, load01) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(55 + rev01 * 210, t, 0.05);
    this.engineGain.gain.setTargetAtTime(0.015 + load01 * 0.05, t, 0.08);
  }

  setTyre(slip01) {
    if (!this.ctx || this.muted) return;
    this.tyreGain.gain.setTargetAtTime(Math.min(0.14, slip01 * 0.16), this.ctx.currentTime, 0.05);
  }

  setRain(on) {
    if (!this.ctx || this.muted) return;
    this.rainGain.gain.setTargetAtTime(on ? 0.045 : 0, this.ctx.currentTime, 0.4);
  }

  stopEngine() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(0, t, 0.1);
    this.tyreGain.gain.setTargetAtTime(0, t, 0.1);
    this.rainGain.gain.setTargetAtTime(0, t, 0.2);
  }

  beep(freq, dur = 0.12, gain = 0.08, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  padChime() { this.beep(880, 0.09, 0.07); this.beep(1320, 0.12, 0.06, 0.06); }
  driftBoost() { this.beep(520, 0.14, 0.07); this.beep(780, 0.16, 0.06, 0.07); }
  pitDone() { this.beep(660, 0.1, 0.08); this.beep(990, 0.14, 0.08, 0.11); }
  countdown(final) { this.beep(final ? 880 : 440, final ? 0.3 : 0.14, 0.09); }
  jingle(win) {
    const notes = win ? [523, 659, 784, 1046] : [392, 330, 262];
    notes.forEach((n, i) => this.beep(n, 0.18, 0.08, i * 0.13));
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopEngine();
    return this.muted;
  }
}
