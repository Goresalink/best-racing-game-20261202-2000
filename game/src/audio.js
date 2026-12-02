// Senja Circuit — all sound is synthesised with WebAudio: an engine
// hum that follows speed, countdown beeps, a scrape when drifting and
// a short finish jingle. No audio files are shipped.

export function makeAudio() {
  const audio = {
    ctx: null,
    muted: false,
    engineOsc: null,
    engineGain: null,
    noise: null,
    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') void this.ctx.resume();
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      // Engine: two detuned sawtooth oscillators through a lowpass.
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 60;
      const second = this.ctx.createOscillator();
      second.type = 'sawtooth';
      second.frequency.value = 90;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter);
      second.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
      second.start();
      this.engineOsc2 = second;
    },
    setEngine(speedRatio, racing) {
      if (!this.ctx || this.muted) return;
      const target = racing ? 0.02 + speedRatio * 0.05 : 0;
      this.engineGain.gain.setTargetAtTime(this.muted ? 0 : target, this.ctx.currentTime, 0.1);
      this.engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, this.ctx.currentTime, 0.08);
      this.engineOsc2.frequency.setTargetAtTime(82 + speedRatio * 248, this.ctx.currentTime, 0.08);
    },
    beep(freq, when, dur = 0.14, vol = 0.16) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    },
    countdown(step) {
      this.ensure();
      if (step < 3) this.beep(440, 0);
      else this.beep(880, 0, 0.35, 0.22);
    },
    scrape() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const len = 0.18;
      const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.1;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
    },
    jingle() {
      this.ensure();
      if (!this.ctx) return;
      [523, 659, 784, 1047].forEach((f, i) => this.beep(f, i * 0.13, 0.22, 0.18));
    },
    toggleMute() {
      this.muted = !this.muted;
      if (this.ctx && this.engineGain) this.engineGain.gain.value = 0;
      return this.muted;
    },
  };
  return audio;
}
