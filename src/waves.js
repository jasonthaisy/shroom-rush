import { sfx } from './audio.js';
import { N, toCell } from './map.js';
import { TYPES } from './monsters.js';
import { DEBUT, NAMES } from './grumpy.js';

const MAX_ALIVE = 40;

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
    [2, ['bramble', 'bramble', 'piglet', 'piglet']],
    [3, ['jelly']],
    [4, ['stump']],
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
  const w = { wave: 0, queue: [], timer: 0, rest: 3, active: false };

  const hpScale = () => 1 + 0.14 * (w.wave - 1);
  const speedScale = () => Math.min(1.6, 1 + 0.03 * (w.wave - 1));

  w.start = () => {
    w.wave++;
    const count = 5 + w.wave * 3;
    const R = game.map.roster || TOWN_ROSTER;
    const known = t => !!TYPES[t];   // a roster may name monsters that don't exist yet: they are skipped
    const pool = [];
    for (const [from, types] of R.pool) if (w.wave >= from) pool.push(...types.filter(known));
    w.queue = Array.from({ length: count }, () => pool[Math.random() * pool.length | 0]);
    // a newcomer's first wave always features a few of them
    const debut = R.debut[w.wave];
    if (debut && known(debut)) for (let i = 0; i < 4; i++) w.queue[(i * 5 + 1) % w.queue.length] = debut;
    // big ones join from a given wave, one more each wave up to a limit
    if (known(R.big)) for (let i = 0; i < Math.min(R.bigMax, w.wave - R.bigFrom + 1); i++) w.queue[(i * 5 + 3) % w.queue.length] = R.big;
    // from wave 11 only grumpy variants appear (those that have debuted), newest ones guaranteed
    if (w.wave >= 11) {
      const out = Object.keys(R.grumpDebut).filter(k => R.grumpDebut[k] <= w.wave && known(k) && !TYPES[k].boss);
      w.queue = w.queue.map(() => out[Math.random() * out.length | 0]);
      const fresh = Object.keys(R.grumpDebut).filter(k => R.grumpDebut[k] === w.wave && known(k) && !TYPES[k].boss);
      fresh.forEach((k, f) => { for (let i = 0; i < 4; i++) w.queue[(i * 5 + f * 2) % w.queue.length] = k; });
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

  // entrances the player can be reached from, not on top of them
  function entrance() {
    const { map, player } = game;
    const open = map.spawns.map(s => ({ s, d: map.flow[toCell(s.z) * N + toCell(s.x)] })).filter(e => e.d > 4);
    if (!open.length) return null;
    open.sort((a, b) => a.d - b.d);
    return open[Math.random() * Math.min(5, open.length) | 0].s;
  }

  w.update = dt => {
    if (!w.active) {
      w.rest -= dt;
      if (w.rest <= 0) w.start();
      return;
    }
    w.timer -= dt;
    if (w.queue.length && w.timer <= 0 && game.monsters.list.length < MAX_ALIVE) {
      const s = entrance();
      if (s) {
        const type = w.queue.shift();
        const boss = TYPES[type].boss;
        const m = game.monsters.spawn(type, s.x, s.z, hpScale() * (boss ? w.wave / 5 : 1), speedScale(), boss ? null : s);
        m.hpScale = hpScale();
        w.timer = Math.max(0.3, 1.8 - w.wave * 0.12);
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
  double: { name: 'Double coins', color: 0xffd83d, time: 20 },
  instant: { name: 'Instant poof', color: 0xff70b0, time: 15 },
  ammo: { name: 'Full ammo', color: 0x70e070, time: 0 },
};
export { TYPES };
