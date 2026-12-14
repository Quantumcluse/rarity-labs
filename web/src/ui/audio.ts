import type { Tier } from '../engine/types';

/** Minimal synthesised Web Audio blips. No audio files, no external services. */
class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  enabled = true;
  volume = 0.6;

  private ensure(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const Ctor = (window as unknown as { AudioContext?: typeof AudioContext }).AudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.master!.gain.value = this.volume * 0.35;
    return this.ctx;
  }

  configure(enabled: boolean, volume: number) {
    this.enabled = enabled;
    this.volume = volume;
    if (this.master) this.master.gain.value = volume * 0.35;
  }

  /** Unlock on a user gesture. */
  unlock() {
    this.ensure();
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'square', gain = 0.5, slideTo?: number, delay = 0) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** A placed answer. `streak` (consecutive correct answers) lifts the pitch a semitone per step, up to an octave. */
  place(tier: Tier, depth: number, streak = 1) {
    const base = [523.25, 659.25, 783.99][depth - 1] * Math.pow(2, Math.min(12, Math.max(0, streak - 1)) / 12);
    this.tone(base, 0.09, 'square', 0.35);
    this.tone(base * 1.5, 0.12, 'triangle', 0.3, undefined, 0.05);
    const extra = { common: 0, uncommon: 0, rare: 1, exotic: 2, anomaly: 3 }[tier];
    for (let i = 0; i < extra; i++) this.tone(base * 2 * (1 + i * 0.25), 0.1, 'triangle', 0.22, undefined, 0.1 + i * 0.06);
  }
  /** Streak milestone (every 5 in a row). */
  streak(n: number) {
    const base = 880 * Math.pow(2, Math.min(4, Math.floor(n / 5) - 1) / 12);
    [0, 4, 7, 12].forEach((st, i) => this.tone(base * Math.pow(2, st / 12), 0.09, 'triangle', 0.25, undefined, i * 0.05));
  }
  /** A star earned on the recap. */
  star(i: number) {
    this.tone(1046.5 * Math.pow(2, (i * 4) / 12), 0.16, 'triangle', 0.3);
  }
  decoy() {
    this.tone(180, 0.32, 'sawtooth', 0.4, 70);
  }
  soft() {
    this.tone(320, 0.05, 'sine', 0.18);
  }
  duplicate() {
    this.tone(260, 0.06, 'sine', 0.2);
    this.tone(260, 0.06, 'sine', 0.2, undefined, 0.08);
  }
  nullArm() {
    this.tone(440, 0.15, 'sine', 0.3, 220);
  }
  nullLock() {
    this.tone(220, 0.2, 'triangle', 0.35, 330);
  }
  verdict(ok: boolean | null) {
    if (ok === null) this.tone(300, 0.2, 'sine', 0.2);
    else if (ok) [523, 659, 784].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.3, undefined, i * 0.07));
    else this.tone(200, 0.35, 'sawtooth', 0.3, 90);
  }
  fullSpectrum() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.18, 'square', 0.22, undefined, i * 0.06));
  }
  tick() {
    this.tone(1200, 0.025, 'square', 0.12);
  }
  start() {
    [392, 523, 784].forEach((f, i) => this.tone(f, 0.12, 'square', 0.25, undefined, i * 0.08));
  }
  end() {
    this.tone(660, 0.4, 'triangle', 0.3, 330);
  }

  /* ---- Sort Rush ---- */
  /** A correctly sorted card: pitch climbs a semitone per card in the streak (two octaves max). */
  sortHit(streak: number, depth: number) {
    const base = 440 * Math.pow(2, Math.min(24, Math.max(0, streak - 1)) / 12);
    this.tone(base, 0.07, 'square', 0.28);
    this.tone(base * 1.5, 0.09, 'triangle', 0.26, undefined, 0.04);
    if (depth >= 2) this.tone(base * 2, 0.1, 'triangle', 0.2, undefined, 0.08);
    if (depth >= 3) this.tone(base * 3, 0.12, 'triangle', 0.16, undefined, 0.12);
  }
  /** A wrong card or a burnt fuse. */
  sortMiss() {
    this.tone(220, 0.22, 'sawtooth', 0.35, 90);
    this.tone(110, 0.3, 'square', 0.18, 60, 0.04);
  }
  /** The combo multiplier went up. */
  comboUp(level: number) {
    const base = 523.25 * Math.pow(2, Math.min(7, level - 2) / 12);
    [0, 4, 7, 12, 16].forEach((st, i) => this.tone(base * Math.pow(2, st / 12), 0.1, 'square', 0.2, undefined, i * 0.045));
  }
  /** A fresh set of conditions sweeps in. */
  swoosh() {
    this.tone(180, 0.28, 'sine', 0.3, 900);
    this.tone(360, 0.2, 'triangle', 0.15, 1400, 0.08);
  }
  /** Fuse about to burn out. */
  fuse() {
    this.tone(1400, 0.03, 'square', 0.1);
  }
  /** A heart restored. */
  heart() {
    [659, 880, 1319].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.28, undefined, i * 0.08));
  }
  /** A partly right answer: a half-step that neither cheers nor buzzes. */
  partial() {
    this.tone(523.25, 0.09, 'triangle', 0.28);
    this.tone(587.33, 0.14, 'triangle', 0.22, undefined, 0.07);
  }
  /** A rare specimen card is dealt: a shimmer so the player notices the stakes. */
  rareAppear() {
    [1568, 2093, 1760].forEach((f, i) => this.tone(f, 0.08, 'sine', 0.14, undefined, i * 0.04));
  }
  /** A rare specimen sorted for the first time: a bright arpeggio over the hit. */
  rareFind() {
    [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.22, undefined, i * 0.05));
  }
  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.3, undefined, i * 0.14));
  }
}

export const sfx = new Sfx();
