// Sound and haptics (M8). Every sound is made in code with the Web Audio API: no sound files, so
// nothing to license (SPEC 3.6: original or CC0). Quiet by design: soft paper, wet pulp, brush
// whisper, light plucked strings. The context starts on the first tap (browsers require a gesture).

export type Sfx = 'tear' | 'soak' | 'pound' | 'press' | 'saw' | 'smooth' | 'brush' | 'bloom' | 'stamp' | 'gold' | 'varnish' | 'polish' | 'reveal' | 'coin' | 'page' | 'tap';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let soundOn = true;
let hapticsOn = true;
let noise: AudioBuffer | null = null;
const last = new Map<Sfx, number>();

// Minimum gap between two plays of the same sound, so a fast drag is a whisper, not a buzz.
const GAP_MS: Partial<Record<Sfx, number>> = { tear: 90, soak: 160, saw: 110, smooth: 140, brush: 110, bloom: 85, varnish: 160, polish: 120, pound: 60, press: 120 };

export function configure(opts: { sound: boolean; haptics: boolean }) {
  soundOn = opts.sound;
  hapticsOn = opts.haptics;
  if (!soundOn && ctx && ctx.state === 'running') void ctx.suspend();
  if (soundOn && ctx && ctx.state === 'suspended') void ctx.resume();
}

function audio(): AudioContext | null {
  if (!soundOn) return null;
  if (!ctx) {
    const AC = (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ??
      (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function noiseBuffer(c: AudioContext): AudioBuffer {
  if (noise) return noise;
  const len = Math.floor(c.sampleRate * 1.2);
  noise = c.createBuffer(1, len, c.sampleRate);
  const d = noise.getChannelData(0);
  let seed = 22222;
  for (let i = 0; i < len; i++) {
    seed = (seed * 16807) % 2147483647;
    d[i] = (seed / 2147483647) * 2 - 1;
  }
  return noise;
}

// Filtered noise with an attack and decay envelope: paper, pulp, brush, saw.
function hiss(c: AudioContext, o: { type: BiquadFilterType; freq: number; q?: number; gain: number; attack: number; decay: number; sweep?: number }) {
  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter();
  f.type = o.type;
  f.frequency.setValueAtTime(o.freq, t);
  if (o.sweep) f.frequency.exponentialRampToValueAtTime(o.sweep, t + o.attack + o.decay);
  f.Q.value = o.q ?? 1;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.gain, t + o.attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.attack + o.decay);
  src.connect(f).connect(g).connect(master!);
  src.start(t, Math.random() * 0.8);
  src.stop(t + o.attack + o.decay + 0.05);
}

// A plucked string: a few harmonics with fast attack and a long soft decay (a light santoor feel).
function pluck(c: AudioContext, freq: number, at: number, gain = 0.18, decay = 1.4) {
  const t = c.currentTime + at;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  g.connect(master!);
  [1, 2, 3].forEach((h, i) => {
    const osc = c.createOscillator();
    osc.type = i === 0 ? 'triangle' : 'sine';
    osc.frequency.value = freq * h;
    const hg = c.createGain();
    hg.gain.value = [1, 0.35, 0.12][i];
    osc.connect(hg).connect(g);
    osc.start(t);
    osc.stop(t + decay + 0.05);
  });
}

function thump(c: AudioContext, freq: number, gain: number, decay: number) {
  const t = c.currentTime;
  const osc = c.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * 1.8, t);
  osc.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  osc.connect(g).connect(master!);
  osc.start(t);
  osc.stop(t + decay + 0.05);
}

// A pentatonic scale on D (D E F# A B), a calm and familiar sound for the reveal phrase.
const SCALE = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33];

// Ground work plays a wandering tune: small steps up and down the scale, never the same note twice.
let note = 2;
export function bloomNote(rnd = Math.random): number {
  const step = rnd() < 0.72 ? 1 : 2;
  const up = note <= 1 || (note < SCALE.length - 2 && rnd() < 0.5);
  note = Math.max(0, Math.min(SCALE.length - 1, note + (up ? step : -step)));
  return note;
}

export function play(s: Sfx) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const gap = GAP_MS[s];
  if (gap && now - (last.get(s) ?? -1e9) < gap) return;
  last.set(s, now);
  const c = audio();
  if (!c) return;
  switch (s) {
    case 'tear': return hiss(c, { type: 'highpass', freq: 2500, gain: 0.25, attack: 0.005, decay: 0.12, sweep: 5000 });
    case 'soak': return hiss(c, { type: 'lowpass', freq: 700, gain: 0.18, attack: 0.03, decay: 0.3, sweep: 300 });
    case 'pound': thump(c, 70, 0.5, 0.18); return hiss(c, { type: 'lowpass', freq: 500, gain: 0.12, attack: 0.004, decay: 0.12 });
    case 'press': return hiss(c, { type: 'lowpass', freq: 400, q: 2, gain: 0.16, attack: 0.02, decay: 0.25 });
    case 'saw': return hiss(c, { type: 'bandpass', freq: 1800, q: 3, gain: 0.2, attack: 0.02, decay: 0.12, sweep: 1200 });
    case 'smooth': return hiss(c, { type: 'bandpass', freq: 3000, q: 0.7, gain: 0.08, attack: 0.04, decay: 0.2 });
    // Every whisper is pitched a little differently, so a long line never sounds like a machine.
    case 'brush': return hiss(c, { type: 'bandpass', freq: 4300 + Math.random() * 1700, q: 0.8, gain: 0.05, attack: 0.03, decay: 0.18 });
    case 'bloom': return pluck(c, SCALE[bloomNote()] * 2, 0, 0.035, 0.7);
    case 'stamp': return pluck(c, SCALE[3], 0, 0.1, 0.5);
    case 'gold': [0, 1, 2, 3, 4].forEach((k) => pluck(c, SCALE[k] * 2, k * 0.06, 0.06, 0.9)); return;
    case 'varnish': return hiss(c, { type: 'lowpass', freq: 1200, gain: 0.06, attack: 0.05, decay: 0.25 });
    case 'polish': return hiss(c, { type: 'bandpass', freq: 4200, q: 4, gain: 0.05, attack: 0.02, decay: 0.12 });
    case 'reveal': [0, 2, 4, 3, 5].forEach((k, i) => pluck(c, SCALE[k], i * 0.18, 0.16, 1.8)); return;
    case 'coin': pluck(c, SCALE[5] * 2, 0, 0.08, 0.4); pluck(c, SCALE[3] * 2, 0.07, 0.07, 0.5); return;
    case 'page': return hiss(c, { type: 'bandpass', freq: 2200, q: 0.6, gain: 0.12, attack: 0.03, decay: 0.35, sweep: 3500 });
    case 'tap': return pluck(c, SCALE[0], 0, 0.05, 0.25);
  }
}

// Short buzz on phones that have it. Never on a desktop, never when the player turned it off.
export function haptic(pattern: number | number[] = 12) {
  if (!hapticsOn) return;
  const nav = globalThis.navigator as Navigator | undefined;
  if (nav && typeof nav.vibrate === 'function') {
    try {
      nav.vibrate(pattern);
    } catch {
      /* some browsers throw when the page has no user gesture yet */
    }
  }
}

export function osPrefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Test hook: forget throttling state.
export function _reset() {
  last.clear();
}
