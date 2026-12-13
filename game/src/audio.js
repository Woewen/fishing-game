// Dawn Catch — every sound is synthesised with WebAudio: the cast
// whoosh, the bobber's splash, nibble plips, the bite alarm, reel
// clicks under tension, the line snap, the catch jingle, shop coins
// and a soft dawn pad with birdsong underneath. No audio files, so the
// game stays fully offline. The context is created on the first user
// gesture, as browsers require.

export class DawnAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.padNodes = null;
    this.birdTimer = 0;
  }

  // Create (or resume) the context. Safe to call on every gesture.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);
      this.startPad();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.55;
  }

  // A slow two-oscillator dawn pad, barely there under the water sounds.
  startPad() {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    for (const freq of [196, 294, 392]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    filter.connect(gain);
    gain.connect(this.master);
    this.padNodes = { gain };
  }

  // Occasional distant birdsong, driven from the main loop.
  update(dt, rng) {
    if (!this.ctx || this.muted) return;
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = 4 + rng() * 9;
      if (rng() < 0.75) this.chirp(2100 + rng() * 1400);
    }
  }

  tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, { gain = 0.2, freq = 1200, q = 0.8, delay = 0, slideTo = null } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t0);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  chirp(base) {
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      this.tone(base, 0.09, { gain: 0.028, slideTo: base * 1.35, delay: i * 0.14 });
    }
  }

  castWhoosh() {
    this.noise(0.45, { gain: 0.16, freq: 500, slideTo: 2400, q: 1.6 });
  }

  splash(big = false) {
    this.noise(big ? 0.5 : 0.28, { gain: big ? 0.3 : 0.16, freq: 900, slideTo: 320, q: 0.7 });
    this.tone(big ? 220 : 330, 0.18, { gain: 0.08, slideTo: 110 });
  }

  plip() {
    this.tone(760, 0.09, { gain: 0.1, slideTo: 420 });
  }

  biteAlarm() {
    this.tone(1180, 0.12, { type: 'triangle', gain: 0.22 });
    this.tone(1560, 0.16, { type: 'triangle', gain: 0.22, delay: 0.1 });
  }

  hookSet(perfect) {
    this.noise(0.16, { gain: 0.2, freq: 1800, slideTo: 700 });
    if (perfect) {
      this.tone(880, 0.14, { type: 'triangle', gain: 0.18 });
      this.tone(1320, 0.2, { type: 'triangle', gain: 0.18, delay: 0.09 });
    }
  }

  reelClick() {
    this.noise(0.03, { gain: 0.07, freq: 3200, q: 3 });
  }

  creak(tension) {
    this.tone(90 + tension * 160, 0.14, { type: 'sawtooth', gain: 0.03 + tension * 0.05 });
  }

  snap() {
    this.noise(0.1, { gain: 0.3, freq: 2600, slideTo: 500, q: 2 });
    this.tone(1400, 0.3, { gain: 0.12, slideTo: 300 });
  }

  escape() {
    this.splash(true);
    this.tone(520, 0.35, { gain: 0.12, slideTo: 240 });
  }

  catchJingle(rarity) {
    const base = [523, 587, 659, 784, 880][Math.min(4, rarity)];
    const notes = [0, 4, 7, 12];
    notes.forEach((semi, i) => {
      this.tone(base * Math.pow(2, semi / 12), 0.34, {
        type: 'triangle', gain: 0.16, delay: i * 0.11,
      });
    });
    if (rarity >= 3) {
      this.tone(base * 2, 0.6, { type: 'triangle', gain: 0.14, delay: 0.46 });
    }
  }

  coins() {
    for (let i = 0; i < 3; i++) {
      this.tone(1560 + i * 240, 0.1, { type: 'square', gain: 0.045, delay: i * 0.06 });
    }
  }

  questDone() {
    [659, 784, 988].forEach((f, i) => {
      this.tone(f, 0.3, { type: 'triangle', gain: 0.15, delay: i * 0.1 });
    });
  }

  uiClick() {
    this.tone(660, 0.06, { type: 'triangle', gain: 0.08 });
  }

  denied() {
    this.tone(220, 0.16, { type: 'square', gain: 0.06, slideTo: 180 });
  }
}
