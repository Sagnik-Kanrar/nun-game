/**
 * Subtle procedural Web Audio for:
 * - Burning kerosene oil flame crackling
 * - Faster nervous breathing loop as Evil Nun approaches
 * - Subtle metallic bail handle ticks & glass rattle from trembling / sprinting
 */
export class LanternAudio {
  private ctx: AudioContext | null = null;
  private crackleGain: GainNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  private breathGain: GainNode | null = null;
  private breathFilter: BiquadFilterNode | null = null;
  private breathSource: AudioBufferSourceNode | null = null;
  private active = false;
  private clinkCooldown = 0;
  private breathPhase = 0;

  private ensureAudio(): boolean {
    if (this.ctx) return true;
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      // 1. Filtered crackling noise simulating quiet burning kerosene wick
      const bufferSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const spark = Math.random() > 0.996 ? (Math.random() - 0.5) * 0.9 : 0;
        data[i] = (Math.random() * 2 - 1) * 0.06 + spark;
      }
      this.source = this.ctx.createBufferSource();
      this.source.buffer = buffer;
      this.source.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1150;
      filter.Q.value = 1.6;

      this.crackleGain = this.ctx.createGain();
      this.crackleGain.gain.value = 0;

      this.source.connect(filter);
      filter.connect(this.crackleGain);
      this.crackleGain.connect(this.ctx.destination);
      this.source.start();

      // 2. Soft filtered breath noise modulated by fear level
      const breathBuf = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const bData = breathBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        bData[i] = (Math.random() * 2 - 1) * 0.35;
      }
      this.breathSource = this.ctx.createBufferSource();
      this.breathSource.buffer = breathBuf;
      this.breathSource.loop = true;

      this.breathFilter = this.ctx.createBiquadFilter();
      this.breathFilter.type = 'bandpass';
      this.breathFilter.frequency.value = 420;
      this.breathFilter.Q.value = 1.1;

      this.breathGain = this.ctx.createGain();
      this.breathGain.gain.value = 0;

      this.breathSource.connect(this.breathFilter);
      this.breathFilter.connect(this.breathGain);
      this.breathGain.connect(this.ctx.destination);
      this.breathSource.start();

      this.active = true;
      return true;
    } catch {
      return false;
    }
  }

  update(
    dt: number,
    lit: boolean,
    speed: number,
    sprinting: boolean,
    fuelRatio: number,
    fearLevel = 0
  ): void {
    const fear = Math.max(0, Math.min(1, fearLevel));
    if (!this.active && !lit && fear < 0.1) return;
    if (!this.ensureAudio() || !this.ctx || !this.crackleGain) return;
    if (this.ctx.state === 'suspended') return;

    // Flame crackle grows slightly more frantic with low fuel or fear
    const targetGain = lit ? 0.018 + (1 - fuelRatio) * 0.012 + fear * 0.016 : 0;
    this.crackleGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.12);

    // Faster breathing loop when Evil Nun comes close
    if (this.breathGain && this.breathFilter) {
      const rate = 1.45 + fear * 2.8 + (sprinting ? 1.1 : 0);
      this.breathPhase += dt * rate;
      const inhale = Math.max(0, Math.sin(this.breathPhase));
      const amp = fear > 0.12 || sprinting ? (0.012 + fear * 0.048) * inhale * inhale : 0;
      this.breathGain.gain.setTargetAtTime(amp, this.ctx.currentTime, 0.08);
      this.breathFilter.frequency.setTargetAtTime(340 + inhale * 260 + fear * 140, this.ctx.currentTime, 0.1);
    }

    // Subtle brass bail handle creak/rattle ticks when trembling or sprinting
    this.clinkCooldown = Math.max(0, this.clinkCooldown - dt);
    const shouldRattle = (sprinting && speed > 3.2) || fear > 0.35;
    if (shouldRattle && this.clinkCooldown <= 0) {
      this.clinkCooldown =
        fear > 0.65 ? 0.24 + Math.random() * 0.28 : 0.55 + Math.random() * 0.5;
      this.playMetalTick(0.01 + fear * 0.014);
    }
  }

  private playMetalTick(volume: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2150 + Math.random() * 550, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.028);
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  dispose(): void {
    try {
      this.source?.stop();
      this.source?.disconnect();
      this.crackleGain?.disconnect();
      this.breathSource?.stop();
      this.breathSource?.disconnect();
      this.breathFilter?.disconnect();
      this.breathGain?.disconnect();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.source = null;
    this.crackleGain = null;
    this.breathSource = null;
    this.breathFilter = null;
    this.breathGain = null;
    this.active = false;
  }
}
