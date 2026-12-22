// Procedural WebAudio: engine hum pitched by speed, item and hit stingers,
// and a small original marimba loop. No audio files, nothing over the wire.
export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicStep = 0;
    this.nextNoteAt = 0;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  engine(speedRatio, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(58 + speedRatio * 165, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(360 + speedRatio * 900, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + speedRatio * 0.05 : 0, t, 0.1);
  }

  tone(freq, seconds, type = 'sine', volume = 0.16, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  pickup() { this.tone(880, 0.12, 'triangle', 0.18); setTimeout(() => this.tone(1318, 0.16, 'triangle', 0.16), 70); }
  boost() { this.tone(320, 0.42, 'sawtooth', 0.10, 980); }
  launch() { this.tone(980, 0.3, 'square', 0.07, 420); }
  hit() { this.tone(220, 0.35, 'square', 0.14, 70); }
  shieldUp() { this.tone(520, 0.3, 'sine', 0.14, 1040); }
  count(final) { this.tone(final ? 1046 : 523, final ? 0.5 : 0.22, 'triangle', 0.22); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.42, 'triangle', 0.18), i * 140)); }

  music(racing) {
    if (!this.ctx || !racing) return;
    const now = this.ctx.currentTime;
    if (now < this.nextNoteAt) return;
    this.nextNoteAt = now + 0.21;
    // Original pentatonic marimba pattern over a soft bass pulse.
    const melody = [659, 0, 784, 880, 0, 784, 659, 587, 659, 0, 880, 1046, 880, 784, 659, 0];
    const bass = [131, 0, 0, 98, 0, 0, 110, 0];
    const note = melody[this.musicStep % melody.length];
    if (note) this.tone(note, 0.19, 'triangle', 0.055);
    const low = bass[this.musicStep % bass.length];
    if (low) this.tone(low, 0.34, 'sine', 0.11);
    this.musicStep++;
  }
}
