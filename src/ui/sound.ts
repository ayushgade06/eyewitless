/** Every sound is made here, from noise and sine waves. Nothing is sampled. */
export class Sound {
  muted = localStorage.getItem('muted') === '1';
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private night: { nodes: AudioScheduledSourceNode[]; gain: GainNode; timer: ReturnType<typeof setInterval> } | null = null;

  setMuted(m: boolean): void {
    this.muted = m;
    localStorage.setItem('muted', m ? '1' : '0');
    if (this.out && this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }

  /** Must first be called from a click or key press. */
  private audio(): { ctx: AudioContext; out: GainNode } {
    if (!this.ctx || !this.out) {
      this.ctx = new AudioContext();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.muted ? 0 : 0.55;
      this.out.connect(this.ctx.destination);
    }
    void this.ctx.resume();
    return { ctx: this.ctx, out: this.out };
  }

  private noise(ctx: AudioContext, seconds: number): AudioBufferSourceNode {
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource();
    n.buffer = buf;
    return n;
  }

  private hit(to: AudioNode, at: number, freq: number, q: number, level: number, decay: number): void {
    const { ctx } = this.audio();
    const n = this.noise(ctx, decay);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    n.connect(f).connect(g).connect(to);
    n.start(at);
  }

  bell(): void {
    const { ctx, out } = this.audio();
    for (const [f, v, d] of [[880, 0.35, 2.2], [1760, 0.16, 1.4], [2637, 0.1, 0.9], [3729, 0.05, 0.6]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(v, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d);
      o.connect(g).connect(out);
      o.start(); o.stop(ctx.currentTime + d);
    }
  }

  stamp(): void { const { ctx, out } = this.audio(); this.hit(out, ctx.currentTime, 130, 1.2, 1.4, 0.16); }

  /**
   * Rails, rain and a clock that ticks once a second. The tick never marks a change:
   * a sound tied to each blink would tell the player that something had just happened.
   */
  startNight(): void {
    this.stopNight();
    const { ctx, out } = this.audio();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.5);
    gain.connect(out);
    const layer = (type: BiquadFilterType, freq: number, level: number) => {
      const n = this.noise(ctx, 3);
      n.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type; f.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = level;
      n.connect(f).connect(g).connect(gain);
      n.start();
      return n;
    };
    const nodes = [layer('lowpass', 110, 0.5), layer('highpass', 3800, 0.022)];
    let beat = 0;
    const timer = setInterval(() => {
      const t = ctx.currentTime + 0.05;
      this.hit(gain, t, 3200, 9, 0.12, 0.03);
      if (beat++ % 2 === 0) { this.hit(gain, t + 0.2, 95, 2, 0.8, 0.13); this.hit(gain, t + 0.36, 85, 2, 0.7, 0.13); }
    }, 1000);
    this.night = { nodes, gain, timer };
  }

  stopNight(): void {
    const n = this.night;
    if (!n || !this.ctx) return;
    this.night = null;
    clearInterval(n.timer);
    n.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    n.nodes.forEach((x) => x.stop(this.ctx!.currentTime + 1.5));
  }
}
