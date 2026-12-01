// Tiny WebAudio sounds, synthesized with oscillators: no audio files, no network. Every
// function is safe to call before any user gesture (the context is created lazily and any
// failure is swallowed, so headless play-tests never break on sound).

let context = null;
let master = null;
let muted = false;

function audio() {
  if (context !== null) return context;
  try {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.16;
    master.connect(context.destination);
  } catch {
    context = null;
  }
  return context;
}

function tone(freq, dur, type, slideTo, when = 0) {
  const ctx = audio();
  if (ctx === null || master === null || muted) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.9, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Sound is decoration: never let it break the game.
  }
}

function noise(dur, when = 0) {
  const ctx = audio();
  if (ctx === null || master === null || muted) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(gain);
    gain.connect(master);
    src.start(t0);
  } catch {
    // Sound is decoration: never let it break the game.
  }
}

export function setMuted(value) {
  muted = value;
  if (master !== null) master.gain.value = value ? 0 : 0.16;
}

export function isMuted() {
  return muted;
}

export const sfx = {
  chop() {
    noise(0.09);
    tone(180, 0.08, 'square', 90);
  },
  pickup() {
    tone(660, 0.09, 'sine', 990);
  },
  eat() {
    tone(320, 0.1, 'sine', 240);
    tone(420, 0.1, 'sine', 300, 0.09);
  },
  hurt() {
    tone(220, 0.18, 'sawtooth', 70);
  },
  swing() {
    noise(0.07);
  },
  wolfDie() {
    tone(300, 0.25, 'sawtooth', 60);
  },
  howl() {
    tone(520, 0.7, 'sine', 780);
    tone(520, 0.7, 'sine', 700, 0.15);
  },
  build() {
    tone(240, 0.08, 'square', 180);
    tone(320, 0.08, 'square', 240, 0.08);
    tone(420, 0.12, 'square', 320, 0.16);
  },
  cook() {
    tone(500, 0.12, 'sine', 700);
    tone(700, 0.12, 'sine', 900, 0.1);
  },
  click() {
    tone(700, 0.05, 'sine', 500);
  },
  dawn() {
    tone(392, 0.15, 'sine');
    tone(523, 0.15, 'sine', undefined, 0.12);
    tone(659, 0.22, 'sine', undefined, 0.24);
  },
  dusk() {
    tone(330, 0.2, 'sine', 220);
    tone(220, 0.3, 'sine', 160, 0.15);
  },
  gameover() {
    tone(392, 0.25, 'triangle', 370);
    tone(311, 0.25, 'triangle', 290, 0.22);
    tone(233, 0.5, 'triangle', 200, 0.44);
  },
};
