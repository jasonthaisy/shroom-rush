// Grandpa Tick-Tock's rewind. While his backwards ticking sounds, everyone's own game remembers eight places; then it
// takes them back there one hop at a time, the last place first. Nothing is sent: the host's state 'rewindcue' starts it
// on every screen. If he is sent home during the cue, nothing happens.
import { sfx } from './audio.js';

export const REWIND = { spots: 8, every: 0.3, hop: 0.1, safe: 0.5 };
export const REWIND_CUE = REWIND.spots * REWIND.every;

export function createRewind(game) {
  const r = {};
  let boss = null, spots = [], wait = 0, going = false;
  r.clear = () => { boss = null; spots = []; wait = 0; going = false; };
  r.active = () => going;   // no walking and no abilities for that moment; aiming and shooting are fine

  r.update = dt => {
    const p = game.player;
    if (p.down) return r.clear();
    wait -= dt;
    if (going) { if (wait <= 0) hop(p); return; }
    const list = game.monsters.list;
    if (!boss) {
      boss = list.find(m => m.kind === 'ticktock' && m.state === 'rewindcue');
      if (!boss) return;
      spots = []; wait = 0;
    }
    if (!list.includes(boss)) return r.clear();
    if (boss.state === 'rewindcue') {
      if (wait <= 0 && spots.length < REWIND.spots) { spots.push(p.pos.clone()); wait += REWIND.every; }
      return;
    }
    boss = null;
    // behind Thornguard's raised shield, or only just joined: not this time
    if (game.ability.shield || spots.length < REWIND.spots / 2) return r.clear();
    going = true;
    p.safe = Math.max(p.safe || 0, spots.length * REWIND.hop + REWIND.safe);
    hop(p);
  };

  function hop(p) {
    wait = REWIND.hop;
    if (!spots.length) { going = false; game.flowTimer = 0; return; }
    const glitter = () => game.fx.burst(p.pos.clone().setY(p.pos.y + 1), [0xffd860, 0xffffff, 0xf0c040], 7, 3, 0.14);
    glitter();
    p.pos.copy(spots.pop());
    game.map.collide(p.pos, 0.45);
    p.vy = 0;
    p.knock = p.dash = p.slide = null;
    p.eyeY = p.pos.y;
    p.camK = undefined;
    sfx.rewindHop(REWIND.spots - 1 - spots.length);
    if (!spots.length) glitter();
  }
  return r;
}
