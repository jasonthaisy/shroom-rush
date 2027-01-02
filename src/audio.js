let ctx, master, musicBus, sfxBus, musicTimer;
let track = 'town';   // which tune plays: 'town' or 'mansion'
let muted = false;
let lastFizz = 0, noise = null;   // the seltzer's hiss: when it last played, and a cached burst of noise
const KEY = 'shroomrush.sound';
export const volumes = { all: 1, music: 1, sfx: 1 };
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  for (const k in volumes) if (saved?.[k] >= 0 && saved[k] <= 1) volumes[k] = saved[k];
} catch { /* nothing saved yet */ }

function applyVolumes() {
  if (!ctx) return;
  master.gain.value = muted ? 0 : 0.35 * volumes.all;
  musicBus.gain.value = volumes.music;
  sfxBus.gain.value = volumes.sfx;
}
export function setVolume(kind, value) {
  volumes[kind] = value;
  applyVolumes();
  try { localStorage.setItem(KEY, JSON.stringify(volumes)); } catch { /* private window */ }
}

export function initAudio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    musicBus.connect(master);
    sfxBus.connect(master);
    applyVolumes();
    let step = 0, last = track, tick = 0;
    const tune = [0, 4, 7, 9, 7, 4, 2, 4, 0, 4, 7, 12, 9, 7, 4, 2];
    // Funhouse Mansion: a wobbly music-box waltz in A minor, six eighth notes to a bar (semitones from A4)
    const waltz = [
      7, null, 12, null, 10, 7,    8, null, 11, null, 14, 11,
      12, null, 9, null, 12, 16,   14, null, 11, null, 8, 11,
      12, null, 17, null, 16, 12,  14, null, 11, null, 14, 17,
      16, null, 12, null, 9, 12,   12, null, null, 7, 9, 12,
    ];
    const bass = [-24, -29, -24, -24, -26, -29, -24, -24];   // A, E, A, A, D(ish), E, A, A  (one per bar)
    musicTimer = setInterval(() => {
      if (ctx.state !== 'running') return;
      if (track !== last) { last = track; step = 0; tick = 0; }
      // one 100 ms clock: the town tune steps every 3 ticks, the waltz every 2
      if (tick++ % (track === 'mansion' ? 2 : 3)) return;
      if (track === 'mansion') {
        const n = waltz[step % 48], bar = Math.floor(step / 6) % 8, beat = step % 6;
        if (n !== null) {
          const f = 440 * 2 ** (n / 12);
          tone(f, 0.5, 'sine', 0.1, 0, 0, musicBus);          // music-box bell
          tone(f * 2.005, 0.16, 'triangle', 0.035, 0, 0, musicBus);
        }
        if (beat === 0) tone(440 * 2 ** (bass[bar] / 12), 0.42, 'triangle', 0.2, 0, 0, musicBus);
        if (beat === 2 || beat === 4) for (const o of [bass[bar] === -29 ? 4 : 3, 7]) tone(440 * 2 ** ((bass[bar] + 12 + o) / 12), 0.2, 'sine', 0.035, 0, 0, musicBus);
        step++;
        return;
      }
      tone(262 * 2 ** (tune[step % 16] / 12), 0.25, 'triangle', 0.07, 0, 0, musicBus);
      if (step % 4 === 0) tone(65.4 * 2 ** ([0, 5, 7, 5][(step / 4) % 4] / 12), 0.6, 'sine', 0.18, 0, 0, musicBus);
      step++;
    }, 100);
  }
  ctx.resume();
}
export function setTrack(name) { track = name; }
export function toggleMute() {
  muted = !muted;
  applyVolumes();
  return muted;
}
export function suspendAudio() { ctx?.suspend(); }

function tone(freq, dur, type = 'square', vol = 0.3, slide = 0, delay = 0, bus = sfxBus) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + dur);
}

export const sfx = {
  shot: f => tone(f, 0.09, 'square', 0.22, -f * 0.7),
  hit: () => tone(700, 0.05, 'triangle', 0.25, -200),
  poof: () => { tone(300, 0.18, 'sine', 0.4, 600); tone(988, 0.15, 'triangle', 0.18, 0, 0.08); tone(1319, 0.2, 'triangle', 0.15, 0, 0.15); },
  coin: () => { tone(988, 0.07, 'square', 0.15); tone(1319, 0.16, 'square', 0.15, 0, 0.06); },
  buy: () => [523, 659, 784].forEach((f, i) => tone(f, 0.15, 'triangle', 0.3, 0, i * 0.08)),
  chestOpen: () => { tone(180, 0.3, 'triangle', 0.3, 160); [659, 784, 988].forEach((f, i) => tone(f, 0.18, 'sine', 0.16, 0, 0.12 + i * 0.07)); },
  flip: p => tone(1100 - p * 350, 0.04, 'triangle', 0.16, -200),   // a gun flipping past, lower as the roll slows
  chestReady: () => [784, 988, 1319, 1568].forEach((f, i) => tone(f, 0.3, 'triangle', 0.24, 0, i * 0.07)),
  dollStop: () => { tone(784, 0.18, 'triangle', 0.24); tone(740, 0.5, 'triangle', 0.22, -30, 0.18); },   // the chest stops on the doll: something is off
  giggle: () => [1175, 988, 1245, 1047, 1319, 1109, 1480].forEach((f, i) => tone(f, 0.09, 'square', 0.11, -f * 0.25, i * 0.1)),
  chestGone: () => { tone(200, 0.8, 'sine', 0.35, 1400); tone(300, 0.7, 'triangle', 0.18, 1700, 0.08); },
  no: () => tone(150, 0.18, 'sawtooth', 0.2),
  reload: () => { tone(220, 0.05, 'square', 0.2); tone(330, 0.05, 'square', 0.2, 0, 0.12); },
  bong: () => { tone(110, 0.9, 'sine', 0.6, -30); tone(165, 0.7, 'triangle', 0.25, -40); tone(55, 1.0, 'sine', 0.4); },
  tick: () => tone(900, 0.04, 'triangle', 0.07, -300),
  hurt: () => tone(330, 0.2, 'sine', 0.5, -200),
  shieldOn: () => [392, 587, 784, 1175].forEach((f, i) => tone(f, 0.22, 'triangle', 0.26, f * 0.15, i * 0.06)),
  // the Wake-up Feather: a light harp run with a sparkle at the end
  feather: () => {
    [523, 587, 698, 784, 880, 1047, 1175, 1397].forEach((f, i) => tone(f, 0.4, 'triangle', 0.17, 0, i * 0.05));
    [2093, 2794, 3520].forEach((f, i) => tone(f, 0.5, 'sine', 0.1, 0, 0.42 + i * 0.08));
  },
  shieldHit: () => { tone(620, 0.12, 'triangle', 0.35, -180); tone(1240, 0.08, 'sine', 0.16, -300); },
  shieldBreak: () => [1400, 1050, 760, 480].forEach((f, i) => tone(f, 0.14, 'triangle', 0.3, -f * 0.4, i * 0.05)),
  wave: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.3, 'triangle', 0.3, 0, i * 0.14)),
  sleepy: () => [523, 440, 349, 262].forEach((f, i) => tone(f, 0.5, 'sine', 0.3, 0, i * 0.3)),
  honey: () => { tone(220, 0.4, 'sine', 0.4, -140); tone(150, 0.35, 'triangle', 0.3, -60, 0.1); },
  frost: () => [1200, 1500, 1800].forEach((f, i) => tone(f, 0.25, 'triangle', 0.2, -300, i * 0.05)),
  bubble: () => { tone(400, 0.25, 'sine', 0.4, 500); tone(700, 0.2, 'sine', 0.25, 500, 0.1); },
  pop: () => tone(900, 0.08, 'square', 0.2, -700),
  slip: () => { tone(900, 0.18, 'sine', 0.3, -600); tone(500, 0.25, 'triangle', 0.25, 400, 0.08); },
  // a short fizzing hiss, rate limited so a held spray runs together instead of stacking
  fizz: () => {
    if (!ctx || ctx.currentTime - lastFizz < 0.1) return;
    lastFizz = ctx.currentTime;
    noise ||= (() => { const b = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
    const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 3500;
    g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    s.connect(hp).connect(g).connect(sfxBus);
    s.start(t); s.stop(t + 0.14);
  },
  zap: () => { tone(1500, 0.15, 'sawtooth', 0.3, -1200); tone(800, 0.1, 'square', 0.25, 300, 0.05); },
  thump: () => tone(130, 0.15, 'sine', 0.6, -70),
  beep: () => tone(1800, 0.06, 'square', 0.16),
  squeak: () => { tone(1400, 0.07, 'triangle', 0.25, 400); tone(1500, 0.08, 'triangle', 0.25, 500, 0.09); },
  // Funhouse sounds
  honk: () => { tone(230, 0.4, 'sawtooth', 0.38, -40); tone(245, 0.4, 'square', 0.22, -40); },
  crack: () => { tone(1300, 0.05, 'square', 0.3, -1000); tone(320, 0.1, 'triangle', 0.4, -160, 0.02); },
  splat: () => { tone(260, 0.16, 'sawtooth', 0.4, -190); tone(120, 0.22, 'sine', 0.55, -60, 0.03); tone(800, 0.06, 'square', 0.15, -600, 0.01); },
  chime: (k = 1) => [[110, 1.6, 0.5], [165, 1.4, 0.25], [277, 1.1, 0.18], [452, 0.7, 0.1]].forEach(([f, d, v]) => tone(f, d, 'sine', v * k)),   // k: quieter from far away
  // warning cues: no text goes with them, so they must stand out from every other sound
  rewindCue: () => {   // 2.4 s: eight ticks played backwards (swell into a click), one for each place it remembers, under a falling sweep
    tone(1500, 2.4, 'sawtooth', 0.12, -1350);
    for (let i = 0; i < 8; i++) {
      const t = i * 0.3;
      tone(700, 0.07, 'triangle', 0.3, 1500, t);
      tone(2400, 0.02, 'square', 0.2, 0, t + 0.07);
      if (i > 3) tone(700, 0.06, 'triangle', 0.18, 1500, t + 0.15);
    }
  },
  rewindHop: i => {    // one of the eight hops back, each lower, and a thud after the last
    tone(1900 - i * 165, 0.09, 'triangle', 0.34, -700);
    tone(2600, 0.02, 'square', 0.16);
    if (i === 7) tone(150, 0.3, 'sine', 0.6, -70, 0.1);
  },
  shuffleCue: () => {  // 1.8 s: a music box that runs faster and out of tune, breaks, and everybody lands elsewhere
    let t = 0, gap = 0.21;
    [7, 12, 16, 12, 8, 14, 17, 14, 9, 16, 21, 16, 11, 17, 23, 19, 24].forEach((n, i) => {
      const f = 440 * 2 ** (n / 12), bend = 1 + (i % 2 ? -1 : 1) * i * 0.0045;
      tone(f * bend, 0.3, 'sine', 0.26, -i * 9, t);
      tone(f * 2.01 / bend, 0.14, 'triangle', 0.11, i * 12, t);
      if (i % 3 === 0) tone(f / 4, 0.16, 'triangle', 0.2, -i * 4, t);
      t += gap;
      gap *= 0.915;
    });
    tone(620, 0.35, 'sawtooth', 0.16, -420, 1.8);
    tone(300, 0.3, 'triangle', 0.4, 500, 1.8);
    tone(1400, 0.25, 'sine', 0.2, 900, 1.8);
  },
  swapCue: () => {     // about 1.5 s: glassy shimmer climbing upward
    [[900, 1700], [1350, 2100], [1800, 2400]].forEach(([f, s], i) => tone(f, 1.5, 'sine', 0.1, s, i * 0.12));
    for (let i = 0; i < 9; i++) tone(1100 + i * 260, 0.22, 'triangle', 0.13, 0, i * 0.16);
  },
  shine: () => [2000, 2700, 3400, 4200].forEach((f, i) => tone(f, 0.35, 'sine', 0.12, 600, i * 0.07)),   // Mirage's glare: a bright glassy sparkle
  ping: () => { tone(3300, 0.22, 'sine', 0.3, -200); tone(4950, 0.15, 'triangle', 0.16, 0, 0.02); },      // a shot bouncing off the glare
  shatter: () => { tone(900, 0.25, 'square', 0.18, -650); for (let i = 0; i < 9; i++) tone(2200 + Math.random() * 3000, 0.09, 'triangle', 0.17, -1200, Math.random() * 0.14); },
  paper: () => { tone(1500, 0.24, 'triangle', 0.14, -1100); tone(900, 0.2, 'sine', 0.1, -500, 0.04); },
  tink: () => { tone(2600, 0.12, 'triangle', 0.25, -500); tone(3900, 0.07, 'sine', 0.14, 0, 0.02); },
  wind: up => { for (let i = 0; i < 5; i++) tone(up ? 500 + i * 160 : 1100 - i * 170, 0.04, 'square', 0.14, 0, i * (up ? 0.035 : 0.07)); },
  inflate: () => tone(170, 0.5, 'sine', 0.3, 330),
  rattle: () => { for (let i = 0; i < 7; i++) tone(180 + (i % 2) * 90, 0.04, 'square', 0.2, 0, i * 0.055); },
  twang: () => { tone(300, 0.25, 'triangle', 0.38, 480); tone(640, 0.2, 'sine', 0.2, 420, 0.03); tone(520, 0.1, 'sine', 0.14, -80, 0.14); },   // Rubber Band Fizz: a short, clear elastic twang
  spring: () => { tone(260, 0.35, 'sine', 0.35, 700); tone(520, 0.3, 'triangle', 0.2, -260, 0.12); },
  clink: () => { [2400, 3100, 2700].forEach((f, i) => tone(f, 0.12, 'triangle', 0.16, -300, i * 0.045)); tone(700, 0.1, 'sine', 0.2, -300); },
  ratchet: p => tone(600 + p * 1400, 0.025, 'square', 0.12),   // a wind-up click, higher as the spring tightens
  cork: (c = 1) => { tone(700 - c * 400, 0.09, 'sine', 0.3 + c * 0.3, -450); tone(1500, 0.04, 'square', 0.12 + c * 0.1, -900); tone(160 - c * 70, 0.18, 'sine', 0.15 + c * 0.4, -60, 0.02); },
  boom: () => { tone(90, 0.4, 'sawtooth', 0.5, -50); tone(60, 0.5, 'sine', 0.6, -20); },
};
