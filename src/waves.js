import { sfx } from './audio.js';
import { N, toCell } from './map.js';
import { TYPES } from './monsters.js';
import { DEBUT, NAMES } from './grumpy.js';

const MAX_ALIVE = 40, ALIVE_PER_MATE = 15;   // monsters out at once: solo, and how many more per extra player
// Co-op scaling by team size (1 to 5 players): multiplies monster count, spawn rate and boss health.
// Solo is the baseline. Each value is a bit under the team size, so co-op stays slightly easier than solo.
const TEAM_SCALE = [1, 1.8, 2.5, 3.2, 3.8];

// A map's roster says who turns up when. A map brings its own as `map.roster`; this is Shroom Town's.
//   pool: [firstWave, [types]] steps, added up as the waves go on
//   debut: wave -> type that always shows up four times on its first wave
//   big / bigFrom / bigMax: a big monster that joins from wave bigFrom, one more each wave, up to bigMax
//   bosses: [type on 5, 15, 25..., type on 10, 20, 30...] (grumpy after wave 10)
//   grumpDebut / names: wave each grumpy variant debuts on, and how the wave message names it
//   bossNames: how the wave message names each boss
export const TOWN_ROSTER = {
  pool: [
    [1, ['puffcap', 'puffcap', 'puffcap']],
    [2, ['piglet', 'piglet']],
    [3, ['jelly']],
    [4, ['bramble', 'bramble']],
    [7, ['puffbee', 'puffbee']],
    [8, ['snowdrop']],
    [9, ['peekamole', 'peekamole']],
  ],
  debut: { 7: 'puffbee', 8: 'snowdrop', 9: 'peekamole' },
  big: 'slime', bigFrom: 6, bigMax: 4,
  bosses: ['king', 'kingslime'],
  grumpDebut: DEBUT, names: NAMES,
  bossNames: { king: 'King Truffle', kingslime: 'King Slime' },
};

export function createWaves(game) {
  const w = { wave: 0, queue: [], timer: 0, rest: 3, active: false, team: 1, maxAlive: MAX_ALIVE };

  const hpScale = () => 1 + 0.14 * (w.wave - 1);
  const speedScale = () => Math.min(1.6, 1 + 0.03 * (w.wave - 1));

  w.start = () => {
    w.wave++;
    // team size is read once per wave, so joining or leaving counts from the next one
    const players = game.coop?.host() ? game.coop.players().length : 1;
    w.team = TEAM_SCALE[Math.min(players, TEAM_SCALE.length) - 1];
    w.maxAlive = MAX_ALIVE + ALIVE_PER_MATE * (Math.min(players, TEAM_SCALE.length) - 1);
    const count = Math.round((5 + w.wave * 3) * w.team);
    const some = n => Math.round(n * w.team);   // guaranteed monsters keep their share of a bigger wave
    const R = game.map.roster || TOWN_ROSTER;
    const known = t => !!TYPES[t];   // a roster may name monsters that don't exist yet: they are skipped
    const pool = [];
    for (const [from, types] of R.pool) if (w.wave >= from) pool.push(...types.filter(known));
    w.queue = Array.from({ length: count }, () => pool[Math.random() * pool.length | 0]);
    // a newcomer's first wave always features a few of them
    const debut = R.debut[w.wave];
    if (debut && known(debut)) for (let i = 0; i < some(4); i++) w.queue[(i * 5 + 1) % w.queue.length] = debut;
    // big ones join from a given wave, one more each wave up to a limit
    if (known(R.big)) for (let i = 0; i < some(Math.max(0, Math.min(R.bigMax, w.wave - R.bigFrom + 1))); i++) w.queue[(i * 5 + 3) % w.queue.length] = R.big;
    // from wave 11 only grumpy variants appear (those that have debuted), newest ones guaranteed
    if (w.wave >= 11) {
      const out = Object.keys(R.grumpDebut).filter(k => R.grumpDebut[k] <= w.wave && known(k) && !TYPES[k].boss);
      w.queue = w.queue.map(() => out[Math.random() * out.length | 0]);
      const fresh = Object.keys(R.grumpDebut).filter(k => R.grumpDebut[k] === w.wave && known(k) && !TYPES[k].boss);
      fresh.forEach((k, f) => { for (let i = 0; i < some(4); i++) w.queue[(i * 5 + f * 2) % w.queue.length] = k; });
    }
    // bosses take turns: R.bosses[0] on 5, 15, 25 and R.bosses[1] on 10, 20, 30, grumpy after wave 10
    const base = w.wave % 10 === 0 ? R.bosses[1] : w.wave % 5 === 0 ? R.bosses[0] : null;
    let boss = base;
    if (boss && w.wave > 10) boss = `g-${boss}`;
    if (boss && !known(boss)) boss = null;
    if (boss) w.queue.unshift(boss);
    if (w.bossOnly) w.queue = boss ? [boss] : [];   // dev mode: just the boss
    if (w.empty) w.queue = [];                      // dev mode: no monsters at all
    w.active = true;
    const news = Object.keys(R.grumpDebut).find(k => R.grumpDebut[k] === w.wave && known(k));
    game.ui.message(news ? `Wave ${w.wave}: Grumpy ${R.names[news]}! >:3` : boss ? `Wave ${w.wave}: ${R.bossNames[base]}!` : `Wave ${w.wave}`);
    sfx.wave();
  };

  // one of the five entrances closest to a random awake player, and not on top of anyone
  function entrance() {
    const all = game.coop?.host() ? game.coop.players() : [game.player];
    const awake = all.filter(p => !p.down && p.flow), first = Math.random() * awake.length | 0;
    const steps = (p, s) => p.flow[toCell(s.z) * N + toCell(s.x)];   // -1: no way from there to this player
    for (let i = 0; i < awake.length; i++) {
      const p = awake[(first + i) % awake.length];   // nobody can be reached near this one: try the next
      const open = game.map.spawns.map(s => ({ s, d: steps(p, s) })).filter(e => e.d > 4 && awake.every(o => { const d = steps(o, e.s); return d < 0 || d > 4; }));
      if (!open.length) continue;
      open.sort((a, b) => a.d - b.d);
      return open[Math.random() * Math.min(5, open.length) | 0].s;
    }
    return null;
  }

  w.update = dt => {
    if (!w.active) {
      if (game.devRun) { w.rest = Infinity; return; }   // dev mode: the next wave waits for the . key (see main.js)
      w.rest -= dt;
      if (w.rest <= 0) w.start();
      return;
    }
    w.timer -= dt;
    if (w.queue.length && w.timer <= 0 && game.monsters.list.length < w.maxAlive) {
      const s = entrance();
      if (s) {
        const type = w.queue.shift();
        const boss = TYPES[type].boss;
        const m = game.monsters.spawn(type, s.x, s.z, hpScale() * (boss ? w.wave / 5 * w.team : 1), speedScale(), boss ? null : s);
        m.hpScale = hpScale();
        game.monsters.comeOut(m, s);
        w.timer = Math.max(0.3, 1.8 - w.wave * 0.12) / w.team;
      }
    }
    if (!w.empty && !w.queue.length && !game.monsters.list.length) {
      w.active = false;
      w.rest = 8;
      game.ui.message('All sent home! Catch your breath.');
    }
  };
  w.left = () => w.queue.length + game.monsters.list.length;
  return w;
}

export const POWERUPS = {
  double: { name: 'Double coins', color: 0xffd83d, time: 20, weight: 40 },
  instant: { name: 'Instant poof', color: 0xff70b0, time: 15, weight: 20 },
  ammo: { name: 'Full ammo', color: 0x70e070, time: 0, weight: 40 },
};
export { TYPES };
