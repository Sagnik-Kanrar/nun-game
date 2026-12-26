/**
 * Self-contained procedural horror audio for Cursed Santa:
 * heavy boots, tarnished belt bells, labored breathing, axe scrape, and demonic scream.
 */
export class CursedSantaAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  private getCtx(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private atten(distance: number, maxDist: number): number {
    if (distance >= maxDist) return 0;
    const t = 1 - distance / maxDist;
    return t * t;
  }

  /** Heavy slow boot thud + optional iron chain clink */
  playHeavyFootstep(distance: number): void {
    const vol = this.atten(distance, 26) * 0.28;
    if (vol < 0.01) return;
    const ctx = this.getCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(66 + Math.random() * 10, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.16);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Disturbing detuned brass jingle bell chime from his belt */
  playCorruptedBell(distance: number): void {
    const vol = this.atten(distance, 24) * 0.055;
    if (vol < 0.004) return;
    const ctx = this.getCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Slightly detuned metallic partials for eerie dead-bell tone
    [1385, 2060, 2790].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 45, now);
      gain.gain.setValueAtTime(vol / (i + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.48 - i * 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.52);
    });
  }

  /** Heavy raspy supernatural breathing */
  playHeavyBreath(distance: number): void {
    const vol = this.atten(distance, 15) * 0.08;
    if (vol < 0.006) return;
    const ctx = this.getCtx();
    if (!ctx) return;

    const dur = 0.72;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, ctx.currentTime);
    filter.frequency.linearRampToValueAtTime(210, ctx.currentTime + dur);
    filter.Q.value = 3.2;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  /** Dissonant deep howl/scream on player detection */
  playScream(distance: number): void {
    const vol = this.atten(distance, 30) * 0.14;
    if (vol < 0.008) return;
    const ctx = this.getCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    [98, 104.5, 192, 311].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.48, now + 0.28);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.62, now + 0.92);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1100;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.98);
    });
  }

  /** Metallic axe cleave / scrape */
  playAxeSwing(distance: number): void {
    const vol = this.atten(distance, 20) * 0.16;
    if (vol < 0.008) return;
    const ctx = this.getCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.26);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
