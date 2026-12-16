export class ProceduralAudio {
  rainy = true;
  footAt = 0;

  init() {
    const c = this.context = new AudioContext();
    const gain = (level, output) => {
      const node = c.createGain();
      node.gain.value = level;
      node.connect(output);
      return node;
    };
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.connect(c.destination);
    this.master = gain(0, limiter);
    this.rain = gain(this.rainy ? 1 : 0, this.master);

    const band = (output, low, high, level, seconds) => {
      const source = c.createBufferSource();
      const buffer = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      source.buffer = buffer;
      source.loop = true;
      const hp = c.createBiquadFilter(), lp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = low;
      lp.frequency.value = high;
      hp.Q.value = lp.Q.value = 0.55;
      const volume = gain(level, output);
      source.connect(hp).connect(lp).connect(volume);
      source.start();
      return { cutoff: lp.frequency, level: volume.gain };
    };
    const drift = (param, rate, depth) => {
      const osc = c.createOscillator();
      osc.frequency.value = rate;
      osc.connect(gain(depth, param));
      osc.start();
    };
    const wind = band(this.master, 75, 390, 0.32, 13);
    drift(wind.cutoff, 0.046, 115);
    drift(wind.cutoff, 0.083, 56);
    drift(wind.level, 0.061, 0.09);
    drift(wind.level, 0.017, 0.05);
    const rain = band(this.rain, 370, 1750, 0.135, 11);
    drift(rain.level, 0.12, 0.021);
    const mist = band(this.rain, 1600, 3900, 0.046, 7);
    drift(mist.cutoff, 0.074, 460);
  }

  fade(node, level, seconds) {
    const t = this.context.currentTime;
    node.gain.cancelAndHoldAtTime(t);
    node.gain.linearRampToValueAtTime(level, t + seconds);
  }

  tone(bus, hz, peak, attack, duration, endHz = hz) {
    const c = this.context, t = c.currentTime;
    const osc = c.createOscillator(), env = c.createGain();
    osc.frequency.setValueAtTime(hz, t);
    if (endHz !== hz) osc.frequency.exponentialRampToValueAtTime(endHz, t + duration * 0.48);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(peak, t + attack);
    env.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    env.gain.linearRampToValueAtTime(0, t + duration + 0.02);
    osc.connect(env).connect(bus);
    osc.start(t);
    osc.stop(t + duration + 0.03);
  }

  bell() {
    if (!this.enabled) return;
    for (const [hz, peak, decay] of [
      [118, 0.074, 18], [118.42, 0.028, 16], [237.6, 0.032, 12],
      [316.8, 0.016, 9], [479, 0.009, 6], [684, 0.004, 4],
    ]) this.tone(this.master, hz, peak, 0.095, decay);
    this.bellTimer = setTimeout(() => this.bell(), 32000 + Math.random() * 41000);
  }

  scheduleDrop() {
    clearTimeout(this.dropTimer);
    if (!this.enabled || !this.rainy) return;
    this.dropTimer = setTimeout(() => {
      const hz = 440 + Math.random() * 340;
      this.tone(this.rain, hz, 0.009 + Math.random() * 0.009, 0.007, 0.19, hz * 1.38);
      this.tone(this.rain, hz * 2.1, 0.004, 0.005, 0.085);
      this.scheduleDrop();
    }, 580 + Math.random() ** 2 * 3800);
  }

  async setEnabled(on) {
    if (on && !this.context) this.init();
    if (!this.context) return;
    this.enabled = on;
    clearTimeout(this.bellTimer);
    if (on) this.bellTimer = setTimeout(() => this.bell(), 5000 + Math.random() * 8000);
    this.scheduleDrop();
    this.fade(this.master, on ? 0.72 : 0, on ? 1.6 : 0.65);
    if (on) await this.context.resume();
  }

  setRain(on) {
    this.rainy = on;
    if (!this.context) return;
    this.fade(this.rain, on ? 1 : 0, 1.1);
    this.scheduleDrop();
  }

  footstep(now) {
    if (!this.enabled || now < this.footAt) return;
    this.footAt = now + 0.49;
    this.tone(this.master, 106 + Math.random() * 12, 0.045, 0.014, 0.18, 51);
  }
}
