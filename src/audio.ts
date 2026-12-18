type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

/**
 * Tiny synthesized score. No audio files — everything is an oscillator,
 * a noise buffer, or a filter envelope.
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private rumbleGain: GainNode | null = null;
  private rumbleNodes: AudioNode[] = [];
  muted = false;

  unlock(): void {
    const Ctx = window.AudioContext || (window as AudioWindow).webkitAudioContext;
    if (!Ctx) return;
    if (!this.ctx) {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.8;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.8;
    if (muted) this.stopRumble();
  }

  /** Soft countdown boop. The last three seconds sit a little higher. */
  countdown(secondsLeft: number): void {
    if (secondsLeft <= 0 || secondsLeft > 20) return;
    if (secondsLeft <= 3) this.tone(640 + (3 - secondsLeft) * 70, 0, 0.1, "sine", 0.08);
    else this.tone(494, 0, 0.055, "sine", 0.028);
  }

  chime(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.tone(freq, i * 0.065, 0.24, "triangle", 0.05);
    });
  }

  pop(): void {
    this.tone(880, 0, 0.06, "sine", 0.04, 200);
    this.tone(1320, 0.045, 0.09, "sine", 0.03);
  }

  startRumble(): void {
    if (!this.ctx || !this.master || this.muted || this.rumbleGain) return;
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 0.25);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 140;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer();
    noise.loop = true;
    noise.connect(filter);
    filter.connect(gain);
    const body = ctx.createOscillator();
    body.type = "sine";
    body.frequency.value = 48;
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.18;
    body.connect(bodyGain);
    bodyGain.connect(gain);
    gain.connect(this.master);
    noise.start();
    body.start();
    this.rumbleGain = gain;
    this.rumbleNodes = [noise, body];
  }

  stopRumble(): void {
    if (!this.ctx || !this.rumbleGain) return;
    const gain = this.rumbleGain;
    const nodes = this.rumbleNodes;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    window.setTimeout(() => {
      for (const node of nodes) {
        const stoppable = node as AudioBufferSourceNode;
        try {
          stoppable.stop?.();
          stoppable.disconnect();
        } catch {
          /* already stopped */
        }
      }
      gain.disconnect();
    }, 220);
    this.rumbleGain = null;
    this.rumbleNodes = [];
  }

  fanfare(): void {
    this.stopRumble();
    this.impact();
    const notes: [number, number, number][] = [
      [392, 0, 0.15],
      [523.25, 0.11, 0.16],
      [659.25, 0.22, 0.18],
      [783.99, 0.34, 0.22],
      [1046.5, 0.48, 0.55],
    ];
    for (const [freq, when, dur] of notes) {
      this.tone(freq, when, dur, "sawtooth", 0.04);
      this.tone(freq * 2, when, dur * 0.75, "triangle", 0.018);
    }
    this.tone(1568, 0.5, 0.42, "sine", 0.03);
  }

  private impact(): void {
    if (!this.ctx || !this.master || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.25);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.3);
    this.tone(196, 0, 0.28, "sine", 0.06, -80);
  }

  private tone(
    freq: number,
    when: number,
    dur: number,
    type: OscillatorType,
    gainValue: number,
    slide = 0,
  ): void {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime + Math.max(0, when);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(type === "sawtooth" ? 680 : 2400, t);
    if (type === "sawtooth") filter.frequency.exponentialRampToValueAtTime(1800, t + 0.08);
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue), t + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  private noiseBuffer(): AudioBuffer {
    const ctx = this.ctx!;
    const length = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
}
