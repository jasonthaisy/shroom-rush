let ctx, master, musicTimer;
let muted = false;

export function initAudio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.35;
    master.connect(ctx.destination);
    let step = 0;
    const tune = [0, 4, 7, 9, 7, 4, 2, 4, 0, 4, 7, 12, 9, 7, 4, 2];
    musicTimer = setInterval(() => {
      if (ctx.state !== 'running') return;
      tone(262 * 2 ** (tune[step % 16] / 12), 0.25, 'triangle', 0.07);
      if (step % 4 === 0) tone(65.4 * 2 ** ([0, 5, 7, 5][(step / 4) % 4] / 12), 0.6, 'sine', 0.18);
      step++;
    }, 300);
  }
  ctx.resume();
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.35;
  return muted;
}
export function suspendAudio() { ctx?.suspend(); }

function tone(freq, dur, type = 'square', vol = 0.3, slide = 0, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur);
}

export const sfx = {
  shot: f => tone(f, 0.09, 'square', 0.22, -f * 0.7),
  hit: () => tone(700, 0.05, 'triangle', 0.25, -200),
  poof: () => { tone(300, 0.18, 'sine', 0.4, 600); tone(988, 0.15, 'triangle', 0.18, 0, 0.08); tone(1319, 0.2, 'triangle', 0.15, 0, 0.15); },
  coin: () => { tone(988, 0.07, 'square', 0.15); tone(1319, 0.16, 'square', 0.15, 0, 0.06); },
  buy: () => [523, 659, 784].forEach((f, i) => tone(f, 0.15, 'triangle', 0.3, 0, i * 0.08)),
  no: () => tone(150, 0.18, 'sawtooth', 0.2),
  reload: () => { tone(220, 0.05, 'square', 0.2); tone(330, 0.05, 'square', 0.2, 0, 0.12); },
  hurt: () => tone(330, 0.2, 'sine', 0.5, -200),
  wave: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.3, 'triangle', 0.3, 0, i * 0.14)),
  sleepy: () => [523, 440, 349, 262].forEach((f, i) => tone(f, 0.5, 'sine', 0.3, 0, i * 0.3)),
};
