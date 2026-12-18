// Synthesized broadcast audio — no audio files required.
// Web Audio oscillators + filtered noise for fanfare, air horn, crowd roar and a looping musical bed,
// plus a Web Speech stadium-announcer voice for individual sale announcements.

type AudioContextCtor = typeof AudioContext;

let sharedCtx: AudioContext | null = null;
let bedStopper: (() => void) | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (sharedCtx && sharedCtx.state !== "closed") {
      if (sharedCtx.state === "suspended") {
        void sharedCtx.resume().catch(() => {});
      }
      return sharedCtx;
    }
    const Ctor: AudioContextCtor | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
    if (!Ctor) return null;
    sharedCtx = new Ctor();
    return sharedCtx;
  } catch {
    return null;
  }
}

/** Call from a user gesture (click/keydown) so browsers allow audio playback. */
export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
  warmUpVoices();
}

function createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function playTone(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    freq: number;
    start: number;
    duration: number;
    type?: OscillatorType;
    gain?: number;
    attack?: number;
    detune?: number;
    lowpassFrom?: number;
    lowpassTo?: number;
  }
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type ?? "sawtooth";
  osc.frequency.setValueAtTime(opts.freq, opts.start);
  if (opts.detune) osc.detune.setValueAtTime(opts.detune, opts.start);

  const peak = opts.gain ?? 0.08;
  const attack = opts.attack ?? 0.02;
  gain.gain.setValueAtTime(0.0001, opts.start);
  gain.gain.exponentialRampToValueAtTime(peak, opts.start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.duration);

  if (opts.lowpassFrom) {
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(opts.lowpassFrom, opts.start);
    if (opts.lowpassTo) {
      lowpass.frequency.exponentialRampToValueAtTime(
        opts.lowpassTo,
        opts.start + opts.duration
      );
    }
    osc.connect(lowpass);
    lowpass.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(dest);
  osc.start(opts.start);
  osc.stop(opts.start + opts.duration + 0.05);
}

function playNoise(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    start: number;
    duration: number;
    gain: number;
    type?: BiquadFilterType;
    freqFrom: number;
    freqTo?: number;
    q?: number;
  }
) {
  const src = ctx.createBufferSource();
  src.buffer = createNoiseBuffer(ctx, opts.duration + 0.1);
  const filter = ctx.createBiquadFilter();
  filter.type = opts.type ?? "bandpass";
  filter.frequency.setValueAtTime(opts.freqFrom, opts.start);
  if (opts.freqTo) {
    filter.frequency.exponentialRampToValueAtTime(opts.freqTo, opts.start + opts.duration);
  }
  filter.Q.setValueAtTime(opts.q ?? 0.9, opts.start);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, opts.start);
  gain.gain.exponentialRampToValueAtTime(opts.gain, opts.start + Math.min(0.08, opts.duration / 3));
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(opts.start);
  src.stop(opts.start + opts.duration + 0.05);
}

/** Classic bright broadcast sting (whoosh + power chord + sparkle arpeggio + crowd swell). */
export function playSaleSting(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.5, now);
    master.connect(ctx.destination);

    playNoise(ctx, master, {
      start: now,
      duration: 0.45,
      gain: 0.16,
      freqFrom: 500,
      freqTo: 3800,
    });

    [130.81, 261.63, 329.63, 392.0].forEach((freq) =>
      playTone(ctx, master, {
        freq,
        start: now + 0.02,
        duration: 1.15,
        gain: 0.055,
        lowpassFrom: 2600,
        lowpassTo: 700,
      })
    );

    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) =>
      playTone(ctx, master, {
        freq,
        start: now + 0.16 + i * 0.075,
        duration: 0.5,
        type: "triangle",
        gain: 0.09,
      })
    );

    playNoise(ctx, master, {
      start: now + 0.15,
      duration: 1.8,
      gain: 0.07,
      freqFrom: 950,
      freqTo: 1400,
      q: 0.7,
    });
  } catch {
    // Ignore autoplay / WebAudio restrictions
  }
}

/** Musical brass fanfare + timpani hits + air horn — the "loud" sale announcement opener. */
export function playSaleFanfare(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.62, now);
    master.connect(ctx.destination);

    // Timpani thumps
    playTone(ctx, master, {
      freq: 98,
      start: now,
      duration: 0.35,
      type: "sine",
      gain: 0.22,
      attack: 0.005,
    });
    playTone(ctx, master, {
      freq: 73.42,
      start: now + 0.56,
      duration: 0.9,
      type: "sine",
      gain: 0.26,
      attack: 0.005,
    });

    // Rising brass fanfare (G4 C5 E5 G5 held)
    const melody: Array<{ f: number; t: number; d: number }> = [
      { f: 392.0, t: 0.0, d: 0.14 },
      { f: 523.25, t: 0.14, d: 0.14 },
      { f: 659.25, t: 0.28, d: 0.14 },
      { f: 783.99, t: 0.42, d: 0.16 },
      { f: 1046.5, t: 0.56, d: 1.25 },
    ];
    melody.forEach((n) => {
      playTone(ctx, master, {
        freq: n.f,
        start: now + n.t,
        duration: n.d,
        type: "sawtooth",
        gain: 0.085,
        lowpassFrom: 3400,
        lowpassTo: 1500,
      });
      playTone(ctx, master, {
        freq: n.f / 2,
        start: now + n.t,
        duration: n.d,
        type: "sawtooth",
        gain: 0.05,
        lowpassFrom: 1800,
      });
    });

    // Final harmony chord under the held top note
    [523.25, 659.25, 783.99].forEach((f) =>
      playTone(ctx, master, {
        freq: f,
        start: now + 0.56,
        duration: 1.25,
        type: "sawtooth",
        gain: 0.05,
        lowpassFrom: 2400,
        lowpassTo: 900,
      })
    );

    // Air horn double blast
    [0.0, 0.34].forEach((offset) => {
      playTone(ctx, master, {
        freq: 466.16,
        start: now + 0.85 + offset,
        duration: 0.24,
        type: "sawtooth",
        gain: 0.06,
        lowpassFrom: 2800,
      });
      playTone(ctx, master, {
        freq: 587.33,
        start: now + 0.85 + offset,
        duration: 0.24,
        type: "sawtooth",
        gain: 0.05,
        lowpassFrom: 2800,
      });
    });

    // Crowd roar swell
    playNoise(ctx, master, {
      start: now + 0.3,
      duration: 2.6,
      gain: 0.09,
      freqFrom: 900,
      freqTo: 1500,
      q: 0.6,
    });
  } catch {
    // ignore
  }
}

/** Looping celebratory groove (bass + hats + arpeggio). Returns a stop() function. */
export function startMusicalBed(bpm = 126): () => void {
  const ctx = getAudioContext();
  if (!ctx) return () => {};

  stopMusicalBed();

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(0.26, ctx.currentTime + 0.25);
  master.connect(ctx.destination);

  const beat = 60 / bpm;
  const bassNotes = [130.81, 130.81, 174.61, 196.0];
  const arpNotes = [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25];

  let step = 0;
  let nextTime = ctx.currentTime + 0.05;

  const schedule = () => {
    while (nextTime < ctx.currentTime + 0.25) {
      const s = step % 8;
      // Bass on every beat
      if (s % 2 === 0) {
        playTone(ctx, master, {
          freq: bassNotes[(step / 2) % bassNotes.length],
          start: nextTime,
          duration: beat * 0.9,
          type: "sawtooth",
          gain: 0.1,
          lowpassFrom: 900,
          lowpassTo: 300,
        });
      }
      // Kick on beats
      if (s % 2 === 0) {
        playTone(ctx, master, {
          freq: 110,
          start: nextTime,
          duration: 0.16,
          type: "sine",
          gain: 0.2,
          attack: 0.004,
        });
      }
      // Hi-hat on off-beats
      if (s % 2 === 1) {
        playNoise(ctx, master, {
          start: nextTime,
          duration: 0.08,
          gain: 0.06,
          type: "highpass",
          freqFrom: 6500,
        });
      }
      // Arpeggio eighth notes
      playTone(ctx, master, {
        freq: arpNotes[step % arpNotes.length],
        start: nextTime,
        duration: beat * 0.45,
        type: "triangle",
        gain: 0.06,
      });

      nextTime += beat / 2;
      step++;
    }
  };

  schedule();
  const interval = setInterval(schedule, 80);

  const stop = () => {
    clearInterval(interval);
    try {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
      setTimeout(() => {
        try {
          master.disconnect();
        } catch {
          // ignore
        }
      }, 400);
    } catch {
      // ignore
    }
    if (bedStopper === stop) bedStopper = null;
  };

  bedStopper = stop;
  return stop;
}

export function stopMusicalBed(): void {
  if (bedStopper) {
    bedStopper();
    bedStopper = null;
  }
}

// ---------------------------------------------------------------------------
// Stadium announcer voice (Web Speech API)
// ---------------------------------------------------------------------------

let voicesWarmed = false;

function warmUpVoices(): void {
  if (voicesWarmed || typeof window === "undefined") return;
  if (!("speechSynthesis" in window)) return;
  voicesWarmed = true;
  try {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", () => {
      window.speechSynthesis.getVoices();
    });
  } catch {
    // ignore
  }
}

function pickAnnouncerVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;
  const preferred = voices.find(
    (v) =>
      /^en[-_](US|GB)/i.test(v.lang) &&
      /Google US English|Microsoft (David|Guy|Mark|Aria|Jenny|Ryan)|Samantha|Daniel|Alex/i.test(v.name)
  );
  if (preferred) return preferred;
  return voices.find((v) => /^en/i.test(v.lang)) ?? voices[0] ?? null;
}

export interface SaleAnnouncement {
  name: string;
  team: string;
  campaign: string;
  sales: number;
  rank: number;
  ext?: string;
  delta?: number;
}

/** Fills {name} {team} {campaign} {sales} {rank} {ext} {delta} placeholders. */
export function renderScript(template: string, info: SaleAnnouncement): string {
  return template
    .replace(/\{name\}/gi, info.name)
    .replace(/\{team\}/gi, info.team.replace(/[_-]+/g, " "))
    .replace(/\{campaign\}/gi, info.campaign.replace(/[_-]+/g, " "))
    .replace(/\{sales\}/gi, String(info.sales))
    .replace(/\{rank\}/gi, String(info.rank))
    .replace(/\{ext\}/gi, info.ext ?? "")
    .replace(/\{delta\}/gi, String(info.delta ?? 1));
}

/** Speaks the individual sale details like a stadium announcer. */
export function announceSaleSpeech(info: SaleAnnouncement): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const cleanTeam = info.team.replace(/[_-]+/g, " ");
    const text =
      `Sale closed by ${info.name}! ` +
      `Team ${cleanTeam}, campaign ${info.campaign.replace(/[_-]+/g, " ")}. ` +
      `${info.sales} ${info.sales === 1 ? "sale" : "sales"} today, ranked number ${info.rank} on the floor.`;

    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.04;
    utter.pitch = 0.92;
    utter.volume = 1;
    const voice = pickAnnouncerVoice();
    if (voice) utter.voice = voice;
    synth.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeech(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function stopAllBroadcastAudio(): void {
  stopMusicalBed();
  stopSpeech();
  stopCustomAudio();
  if (entranceStopper) {
    entranceStopper();
    entranceStopper = null;
  }
}

// ---------------------------------------------------------------------------
// Multi-style "entrance" audio — WWE superstar / stadium / neon / royal
// Each style has its own music groove, opening SFX and announcer script.
// ---------------------------------------------------------------------------

import type { EntranceStyleId, SoundPack } from "./types";

let entranceStopper: (() => void) | null = null;
const activeElements: HTMLAudioElement[] = [];

function playAudioElement(
  url: string,
  opts: { loop: boolean; volume: number }
): HTMLAudioElement | null {
  if (typeof window === "undefined" || !url) return null;
  try {
    const el = new Audio(url);
    el.crossOrigin = "anonymous";
    el.loop = opts.loop;
    el.volume = Math.max(0, Math.min(1, opts.volume));
    activeElements.push(el);
    void el.play().catch(() => {});
    return el;
  } catch {
    return null;
  }
}

function stopCustomAudio(): void {
  activeElements.forEach((el) => {
    try {
      el.pause();
      el.currentTime = 0;
    } catch {
      // ignore
    }
  });
  activeElements.length = 0;
}

/** Lists browser TTS voices available for the Sound Studio picker. */
export function listBrowserVoices(): Array<{ name: string; lang: string; voiceURI: string }> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  try {
    return window.speechSynthesis
      .getVoices()
      .map((v) => ({ name: v.name, lang: v.lang, voiceURI: v.voiceURI }));
  } catch {
    return [];
  }
}

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function createGuitarChain(ctx: AudioContext, master: AudioNode): AudioNode {
  const shaper = ctx.createWaveShaper();
  shaper.curve = makeDistortionCurve(70);
  const post = ctx.createBiquadFilter();
  post.type = "lowpass";
  post.frequency.value = 3000;
  const out = ctx.createGain();
  out.gain.value = 0.13;
  shaper.connect(post);
  post.connect(out);
  out.connect(master);
  return shaper;
}

function startSequencer(
  ctx: AudioContext,
  bpm: number,
  stepFn: (time: number, step: number, stepDur: number) => void
): () => void {
  const stepDur = 60 / bpm / 4; // 16th notes
  let step = 0;
  let nextTime = ctx.currentTime + 0.08;

  const schedule = () => {
    while (nextTime < ctx.currentTime + 0.3) {
      stepFn(nextTime, step, stepDur);
      nextTime += stepDur;
      step++;
    }
  };
  schedule();
  const interval = setInterval(schedule, 90);
  return () => clearInterval(interval);
}

function kick(ctx: AudioContext, dest: AudioNode, t: number, gain = 0.28) {
  playTone(ctx, dest, { freq: 120, start: t, duration: 0.2, type: "sine", gain, attack: 0.004 });
  playTone(ctx, dest, { freq: 55, start: t, duration: 0.26, type: "sine", gain: gain * 0.8, attack: 0.004 });
}

function snare(ctx: AudioContext, dest: AudioNode, t: number, gain = 0.14) {
  playNoise(ctx, dest, { start: t, duration: 0.16, gain, type: "highpass", freqFrom: 1800 });
  playTone(ctx, dest, { freq: 190, start: t, duration: 0.1, type: "triangle", gain: gain * 0.7, attack: 0.003 });
}

function hat(ctx: AudioContext, dest: AudioNode, t: number, gain = 0.05) {
  playNoise(ctx, dest, { start: t, duration: 0.05, gain, type: "highpass", freqFrom: 7000 });
}

function clap(ctx: AudioContext, dest: AudioNode, t: number, gain = 0.12) {
  playNoise(ctx, dest, { start: t, duration: 0.09, gain, type: "bandpass", freqFrom: 1500, q: 1.4 });
}

function pyroBoom(ctx: AudioContext, dest: AudioNode, t: number, gain = 0.24) {
  playNoise(ctx, dest, { start: t, duration: 0.9, gain, type: "lowpass", freqFrom: 900, freqTo: 140, q: 0.6 });
  playTone(ctx, dest, { freq: 62, start: t, duration: 0.7, type: "sine", gain: gain * 1.1, attack: 0.004 });
}

function bell(ctx: AudioContext, dest: AudioNode, t: number, gain = 0.12) {
  [1318.5, 1975.5, 2637].forEach((f, i) =>
    playTone(ctx, dest, { freq: f, start: t, duration: 1.4, type: "sine", gain: gain / (i + 1), attack: 0.003 })
  );
}

type StepFn = (
  ctx: AudioContext,
  master: AudioNode,
  aux: AudioNode | null,
  t: number,
  step: number,
  sd: number
) => void;

const STYLE_AUDIO: Record<
  EntranceStyleId,
  { bpm: number; step: StepFn; sfx: (ctx: AudioContext, m: AudioNode, now: number) => void; voiceDelayMs: number }
> = {
  // WAVE 2.0 brand anthem: ocean swell + uplifting I-V-vi-IV chord groove
  wave: {
    bpm: 124,
    voiceDelayMs: 800,
    sfx: (ctx, m, now) => {
      playNoise(ctx, m, {
        start: now,
        duration: 1.8,
        gain: 0.13,
        type: "bandpass",
        freqFrom: 600,
        freqTo: 2600,
        q: 0.5,
      });
      playTone(ctx, m, { freq: 110, start: now, duration: 0.5, type: "sine", gain: 0.2, attack: 0.005 });
      bell(ctx, m, now + 0.18, 0.08);
    },
    step: (ctx, master, _aux, t, step, sd) => {
      const bar = step % 16;
      const chordIdx = Math.floor(step / 16) % 4;
      const roots = [261.63, 196.0, 220.0, 174.61]; // C – G – Am – F
      if (bar === 0 || bar === 8) kick(ctx, master, t, 0.24);
      if (bar === 4 || bar === 12) clap(ctx, master, t, 0.12);
      if (bar % 2 === 1) hat(ctx, master, t, 0.045);
      if (bar === 0 || bar === 6 || bar === 10) {
        const root = roots[chordIdx];
        [root, root * 1.26, root * 1.4983].forEach((f) =>
          playTone(ctx, master, {
            freq: f,
            start: t,
            duration: sd * 3,
            type: "sawtooth",
            gain: 0.05,
            lowpassFrom: 2400,
            lowpassTo: 900,
          })
        );
      }
      if (bar % 2 === 0) {
        const arp = [523.25, 659.25, 783.99, 1046.5];
        playTone(ctx, master, {
          freq: arp[(step / 2) % arp.length],
          start: t,
          duration: sd * 1.5,
          type: "triangle",
          gain: 0.05,
        });
      }
    },
  },
  // Heavy distorted rock entrance theme + pyro + crowd
  wwe: {
    bpm: 132,
    voiceDelayMs: 900,
    sfx: (ctx, m, now) => {
      pyroBoom(ctx, m, now + 0.02);
      pyroBoom(ctx, m, now + 0.42, 0.2);
      bell(ctx, m, now + 0.2, 0.1);
      playNoise(ctx, m, { start: now + 0.1, duration: 4.5, gain: 0.07, freqFrom: 900, freqTo: 1500, q: 0.6 });
    },
    step: (ctx, master, aux, t, step) => {
      const bar = step % 16;
      const barIndex = Math.floor(step / 16) % 4;
      if (bar === 0 || bar === 8 || bar === 10) kick(ctx, master, t, 0.26);
      if (bar === 4 || bar === 12) snare(ctx, master, t, 0.15);
      if (bar % 2 === 0) hat(ctx, master, t, 0.045);
      const roots = [82.41, 82.41, 98.0, 110.0];
      if (aux && (bar === 0 || bar === 6 || bar === 10)) {
        const root = roots[barIndex];
        [root, root * 1.4983, root * 2].forEach((f) =>
          playTone(ctx, aux, { freq: f, start: t, duration: 0.34, type: "sawtooth", gain: 0.5, attack: 0.006 })
        );
      }
      if (bar === 14) {
        playTone(ctx, master, {
          freq: 659.25,
          start: t,
          duration: 0.22,
          type: "square",
          gain: 0.05,
          lowpassFrom: 2600,
        });
      }
    },
  },

  // Marching drums + brass stabs + crowd claps
  stadium: {
    bpm: 112,
    voiceDelayMs: 800,
    sfx: (ctx, m, now) => {
      [0, 0.32].forEach((off) => {
        playTone(ctx, m, { freq: 466.16, start: now + off, duration: 0.26, type: "sawtooth", gain: 0.07, lowpassFrom: 2800 });
        playTone(ctx, m, { freq: 587.33, start: now + off, duration: 0.26, type: "sawtooth", gain: 0.06, lowpassFrom: 2800 });
      });
      playNoise(ctx, m, { start: now + 0.1, duration: 4.5, gain: 0.08, freqFrom: 1000, freqTo: 1600, q: 0.6 });
    },
    step: (ctx, master, _aux, t, step) => {
      const bar = step % 16;
      const accent = bar % 4 === 0;
      snare(ctx, master, t, accent ? 0.12 : 0.06);
      if (bar === 4 || bar === 12) clap(ctx, master, t, 0.13);
      if (bar === 0 || bar === 6 || bar === 8) {
        [261.63, 329.63, 392.0, 523.25].forEach((f) =>
          playTone(ctx, master, {
            freq: f,
            start: t,
            duration: 0.3,
            type: "sawtooth",
            gain: 0.05,
            lowpassFrom: 2600,
            lowpassTo: 1200,
          })
        );
      }
      if (bar === 0 || bar === 8) kick(ctx, master, t, 0.22);
    },
  },

  // Synthwave: 808s, sub bass, saw arpeggio, riser
  neon: {
    bpm: 118,
    voiceDelayMs: 750,
    sfx: (ctx, m, now) => {
      playNoise(ctx, m, { start: now, duration: 0.9, gain: 0.14, type: "bandpass", freqFrom: 400, freqTo: 6000, q: 1.2 });
      playTone(ctx, m, { freq: 1760, start: now + 0.05, duration: 0.25, type: "sawtooth", gain: 0.05, lowpassFrom: 5000 });
      playTone(ctx, m, { freq: 55, start: now + 0.9, duration: 0.8, type: "sine", gain: 0.26, attack: 0.005 });
    },
    step: (ctx, master, _aux, t, step, sd) => {
      const bar = step % 16;
      if (bar === 0 || bar === 8) kick(ctx, master, t, 0.28);
      if (bar % 2 === 1) hat(ctx, master, t, 0.04);
      if (bar === 4 || bar === 12) clap(ctx, master, t, 0.11);
      if (bar % 4 === 0) {
        playTone(ctx, master, { freq: 65.41, start: t, duration: sd * 3.5, type: "sine", gain: 0.2, attack: 0.01 });
      }
      const arp = [220, 261.63, 329.63, 440, 329.63, 261.63, 392, 329.63];
      playTone(ctx, master, {
        freq: arp[step % arp.length],
        start: t,
        duration: sd * 0.9,
        type: "sawtooth",
        gain: 0.045,
        lowpassFrom: 1800 + ((step % 16) * 140),
        lowpassTo: 700,
      });
    },
  },

  // Royal fanfare: timpani, trumpet motif, bells
  royal: {
    bpm: 96,
    voiceDelayMs: 850,
    sfx: (ctx, m, now) => {
      playNoise(ctx, m, { start: now, duration: 1.4, gain: 0.1, type: "highpass", freqFrom: 5200 });
      bell(ctx, m, now + 0.15, 0.12);
      playNoise(ctx, m, { start: now + 0.1, duration: 4.5, gain: 0.05, freqFrom: 1100, freqTo: 1500, q: 0.7 });
    },
    step: (ctx, master, _aux, t, step) => {
      const bar = step % 32;
      if (bar === 0 || bar === 16) {
        playTone(ctx, master, { freq: 98, start: t, duration: 0.5, type: "sine", gain: 0.24, attack: 0.004 });
      }
      const motif: Record<number, { f: number; d: number }> = {
        0: { f: 392.0, d: 0.16 },
        4: { f: 523.25, d: 0.16 },
        8: { f: 659.25, d: 0.16 },
        12: { f: 783.99, d: 0.32 },
        16: { f: 659.25, d: 0.16 },
        20: { f: 783.99, d: 0.16 },
        24: { f: 1046.5, d: 0.9 },
      };
      const note = motif[bar];
      if (note) {
        playTone(ctx, master, {
          freq: note.f,
          start: t,
          duration: note.d,
          type: "sawtooth",
          gain: 0.08,
          lowpassFrom: 3200,
          lowpassTo: 1500,
        });
        playTone(ctx, master, { freq: note.f / 2, start: t, duration: note.d, type: "sawtooth", gain: 0.05, lowpassFrom: 1800 });
      }
      if (bar === 24) {
        [523.25, 659.25, 783.99].forEach((f) =>
          playTone(ctx, master, { freq: f, start: t, duration: 0.9, type: "sawtooth", gain: 0.045, lowpassFrom: 2400, lowpassTo: 900 })
        );
      }
    },
  },
};

const ENTRANCE_SCRIPTS: Record<EntranceStyleId, (i: SaleAnnouncement) => string> = {
  wave: (i) =>
    `Ride the wave! ${i.name} just closed a sale for team ${i.team.replace(/[_-]+/g, " ")}. ` +
    `${i.sales} ${i.sales === 1 ? "sale" : "sales"} today, ranked number ${i.rank}!`,
  wwe: (i) =>
    `Ladies and gentlemen! The following sale has been closed by... ` +
    `representing team ${i.team.replace(/[_-]+/g, " ")}... ${i.name}! ` +
    `${i.sales} ${i.sales === 1 ? "sale" : "sales"} today!`,
  stadium: (i) =>
    `Please welcome to the floor... number ${i.rank}... ${i.name}! ` +
    `Campaign ${i.campaign.replace(/[_-]+/g, " ")}, with ${i.sales} ${i.sales === 1 ? "sale" : "sales"} today!`,
  neon: (i) =>
    `${i.name} just dropped a sale! Team ${i.team.replace(/[_-]+/g, " ")}. ` +
    `${i.sales} sales today, ranked number ${i.rank}.`,
  royal: (i) =>
    `Presenting... the closer of the moment... ${i.name}, of team ${i.team.replace(/[_-]+/g, " ")}. ` +
    `${i.sales} ${i.sales === 1 ? "sale" : "sales"} today.`,
};

/** Speaks a style-specific (or custom pack) announcer script using the browser TTS engine. */
export function announceEntrance(
  style: EntranceStyleId,
  info: SaleAnnouncement,
  pack?: SoundPack | null
): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  if (pack?.voiceMode === "none") return false;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const text = pack?.script?.trim()
      ? renderScript(pack.script, info)
      : ENTRANCE_SCRIPTS[style](info);

    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = pack?.rate ?? (style === "wwe" ? 0.98 : 1.04);
    utter.pitch = pack?.pitch ?? (style === "wwe" ? 0.82 : style === "neon" ? 1.08 : 0.94);
    utter.volume = pack?.volume ?? 1;

    let voice: SpeechSynthesisVoice | null = null;
    if (pack?.voiceName) {
      const voices = window.speechSynthesis.getVoices();
      voice =
        voices.find((v) => v.voiceURI === pack.voiceName || v.name === pack.voiceName) ?? null;
    }
    if (!voice) voice = pickAnnouncerVoice();
    if (voice) utter.voice = voice;

    synth.speak(utter);
    return true;
  } catch {
    return false;
  }
}

/** Plays a pre-rendered / API-generated announcement audio clip for a pack. */
async function playPackApiVoice(pack: SoundPack, info: SaleAnnouncement): Promise<boolean> {
  if (typeof window === "undefined" || !pack.apiVoiceId) return false;
  const text = pack.script?.trim()
    ? renderScript(pack.script, info)
    : ENTRANCE_SCRIPTS[pack.displayStyle](info);
  try {
    const res = await fetch("/api/wallboard/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        provider: pack.apiProvider,
        voiceId: pack.apiVoiceId,
      }),
    });
    if (!res.ok) return false;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    playAudioElement(url, { loop: false, volume: pack.volume ?? 1 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Plays the full entrance: opening SFX + looping style music + spoken announcement.
 * When a custom SoundPack is supplied, its music/SFX links and voice settings take priority,
 * falling back to the built-in synthesized theme when a field is blank.
 * Returns a stop() function that fades everything out and cancels speech.
 */
export function playEntrance(
  style: EntranceStyleId,
  info: SaleAnnouncement,
  pack?: SoundPack | null
): () => void {
  stopAllBroadcastAudio();

  const ctx = getAudioContext();
  let stopSeq = () => {};
  let master: GainNode | null = null;
  const hasCustomMusic = Boolean(pack?.musicUrl);
  const hasCustomSfx = Boolean(pack?.sfxUrl);

  // Custom audio links (direct mp3/wav/ogg/m4a or CDN URLs)
  if (hasCustomMusic) {
    playAudioElement(pack!.musicUrl, { loop: true, volume: pack?.volume ?? 0.85 });
  }
  if (hasCustomSfx) {
    playAudioElement(pack!.sfxUrl, { loop: false, volume: Math.min(1, (pack?.volume ?? 0.85) + 0.1) });
  }

  // Built-in synthesized theme (only for whichever layer the pack does not override)
  if (ctx && !(hasCustomMusic && hasCustomSfx)) {
    const cfg = STYLE_AUDIO[style];
    master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(hasCustomMusic ? 0.35 : 0.5, ctx.currentTime + 0.12);
    master.connect(ctx.destination);

    try {
      if (!hasCustomSfx) cfg.sfx(ctx, master, ctx.currentTime);
      if (!hasCustomMusic) {
        const aux = style === "wwe" ? createGuitarChain(ctx, master) : null;
        stopSeq = startSequencer(ctx, cfg.bpm, (t, step, sd) =>
          cfg.step(ctx, master as GainNode, aux, t, step, sd)
        );
      }
    } catch {
      // ignore audio scheduling errors
    }
  }

  const speechTimer = setTimeout(() => {
    if (pack?.voiceMode === "api" && pack.apiVoiceId) {
      void playPackApiVoice(pack, info).then((ok) => {
        if (!ok) announceEntrance(style, info, pack);
      });
      return;
    }
    announceEntrance(style, info, pack);
  }, STYLE_AUDIO[style].voiceDelayMs);

  const stop = () => {
    clearTimeout(speechTimer);
    stopSeq();
    stopSpeech();
    stopCustomAudio();
    if (master && ctx) {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), ctx.currentTime);
        master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.3);
        setTimeout(() => {
          try {
            master?.disconnect();
          } catch {
            // ignore
          }
        }, 450);
      } catch {
        // ignore
      }
    }
    if (entranceStopper === stop) entranceStopper = null;
  };

  entranceStopper = stop;
  return stop;
}

/** Test helpers used by the Sound Studio. */
export function previewPackAudio(pack: SoundPack, info: SaleAnnouncement): () => void {
  return playEntrance(pack.displayStyle, info, pack);
}

export function playPackLayer(pack: SoundPack, layer: "music" | "sfx"): void {
  stopAllBroadcastAudio();
  const url = layer === "music" ? pack.musicUrl : pack.sfxUrl;
  if (!url) return;
  playAudioElement(url, { loop: layer === "music", volume: pack.volume ?? 0.85 });
}

export function speakPackScript(pack: SoundPack, info: SaleAnnouncement): void {
  stopAllBroadcastAudio();
  if (pack.voiceMode === "api" && pack.apiVoiceId) {
    void playPackApiVoice(pack, info).then((ok) => {
      if (!ok) announceEntrance(pack.displayStyle, info, pack);
    });
    return;
  }
  announceEntrance(pack.displayStyle, info, pack);
}
