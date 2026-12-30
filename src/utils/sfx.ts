/**
 * Labhamilla 0-KB Web Audio micro-SFX engine (DESIGN.md v3.0 §8).
 * Pure oscillator/noise synthesis — zero downloaded audio assets.
 * Master GainNode is hard-capped at 0.25 (~ -12 dBFS). AudioContext is created lazily
 * on the first user gesture; every call is wrapped so restricted/headless browsers no-op.
 */

export type SfxName =
  | 'pop-bubble'
  | 'tactile-clack'
  | 'whoosh-snap'
  | 'ding-sparkle'
  | 'alla-thud'
  | 'coconut-bonk'
  | 'water-plop'
  | 'sizzle-warn';

export const SFX_NAMES: readonly SfxName[] = [
  'pop-bubble',
  'tactile-clack',
  'whoosh-snap',
  'ding-sparkle',
  'alla-thud',
  'coconut-bonk',
  'water-plop',
  'sizzle-warn',
] as const;

/** Master ceiling: 0.25 linear ≈ -12 dBFS. Never raise above this. */
export const SFX_MASTER_GAIN = 0.25;

let context: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let muted = false;

export function setSfxMuted(next: boolean): void {
  muted = next;
}

export function isSfxMuted(): boolean {
  return muted;
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (context) {
    if (context.state === 'suspended') {
      void context.resume().catch(() => undefined);
    }
    return context;
  }
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    const created = new Ctor();
    const gain = created.createGain();
    gain.gain.value = Math.min(SFX_MASTER_GAIN, 0.25);
    gain.connect(created.destination);
    context = created;
    master = gain;
    if (created.state === 'suspended') {
      void created.resume().catch(() => undefined);
    }
    return created;
  } catch {
    return null;
  }
}

function getNoise(ctx: AudioContext): AudioBuffer | null {
  try {
    if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    noiseBuffer = buffer;
    return buffer;
  } catch {
    return null;
  }
}

interface ToneOptions {
  type?: OscillatorType;
  from: number;
  to?: number;
  start: number;
  duration: number;
  peak: number;
  attack?: number;
}

function tone(ctx: AudioContext, out: GainNode, options: ToneOptions): void {
  const { type = 'sine', from, to, start, duration, peak, attack } = options;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(1, from), start);
  if (typeof to === 'number' && to !== from) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
  }
  const rise = Math.max(0.004, Math.min(attack ?? 0.008, duration * 0.4));
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + rise);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(out);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

function noise(
  ctx: AudioContext,
  out: GainNode,
  options: {
    filter: BiquadFilterType;
    freqFrom: number;
    freqTo?: number;
    q?: number;
    start: number;
    duration: number;
    peak: number;
  },
): void {
  const buffer = getNoise(ctx);
  if (!buffer) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = options.filter;
  filter.frequency.setValueAtTime(options.freqFrom, options.start);
  if (typeof options.freqTo === 'number') {
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, options.freqTo), options.start + options.duration);
  }
  filter.Q.value = options.q ?? 0.9;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, options.start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, options.peak), options.start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, options.start + options.duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  source.start(options.start);
  source.stop(options.start + options.duration + 0.03);
}

function render(ctx: AudioContext, out: GainNode, name: SfxName): void {
  const t = ctx.currentTime + 0.012;
  switch (name) {
    case 'pop-bubble': {
      // 55ms sine sweep 380 Hz -> 880 Hz
      tone(ctx, out, { type: 'sine', from: 380, to: 880, start: t, duration: 0.055, peak: 0.9, attack: 0.006 });
      break;
    }
    case 'tactile-clack': {
      // 35ms click + 220 Hz wood transient
      noise(ctx, out, { filter: 'highpass', freqFrom: 1800, start: t, duration: 0.022, peak: 0.5 });
      tone(ctx, out, { type: 'triangle', from: 240, to: 180, start: t, duration: 0.035, peak: 0.9, attack: 0.004 });
      break;
    }
    case 'whoosh-snap': {
      // 140ms bandpass-filtered white noise sweep
      noise(ctx, out, { filter: 'bandpass', freqFrom: 420, freqTo: 2600, q: 1.4, start: t, duration: 0.14, peak: 0.8 });
      break;
    }
    case 'ding-sparkle': {
      // 260ms C6-E6-G6 bright bell triad (1046.5 / 1318.5 / 1568 Hz)
      tone(ctx, out, { type: 'sine', from: 1046.5, start: t, duration: 0.24, peak: 0.55, attack: 0.006 });
      tone(ctx, out, { type: 'sine', from: 1318.5, start: t + 0.05, duration: 0.2, peak: 0.5, attack: 0.006 });
      tone(ctx, out, { type: 'sine', from: 1568, start: t + 0.1, duration: 0.16, peak: 0.5, attack: 0.006 });
      break;
    }
    case 'alla-thud': {
      // 130ms tight 75 Hz thud + muted wood buzz
      tone(ctx, out, { type: 'sine', from: 120, to: 62, start: t, duration: 0.13, peak: 0.95, attack: 0.005 });
      tone(ctx, out, { type: 'sawtooth', from: 92, to: 70, start: t + 0.01, duration: 0.09, peak: 0.22, attack: 0.006 });
      break;
    }
    case 'coconut-bonk': {
      // 95ms hollow pitched woodblock knock
      tone(ctx, out, { type: 'triangle', from: 560, to: 300, start: t, duration: 0.095, peak: 0.95, attack: 0.004 });
      noise(ctx, out, { filter: 'lowpass', freqFrom: 1400, start: t, duration: 0.02, peak: 0.35 });
      break;
    }
    case 'water-plop': {
      // 120ms dual pitch-modulated bloop
      tone(ctx, out, { type: 'sine', from: 300, to: 720, start: t, duration: 0.07, peak: 0.8, attack: 0.006 });
      tone(ctx, out, { type: 'sine', from: 680, to: 420, start: t + 0.06, duration: 0.06, peak: 0.65, attack: 0.006 });
      break;
    }
    case 'sizzle-warn': {
      // 180ms soft high-pass hiss
      noise(ctx, out, { filter: 'highpass', freqFrom: 3200, start: t, duration: 0.18, peak: 0.45 });
      break;
    }
  }
}

/** Play one comic micro-SFX. No-ops silently when muted or when Web Audio is unavailable. */
export function playSfx(name: SfxName): void {
  if (muted) return;
  try {
    const ctx = ensureContext();
    if (!ctx || !master) return;
    render(ctx, master, name);
  } catch {
    /* Audio is a bonus, never a blocker. */
  }
}
