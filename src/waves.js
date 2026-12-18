import { sfx } from './audio.js';
import { N, toCell } from './map.js';
import { TYPES } from './monsters.js';
import { DEBUT, NAMES } from './grumpy.js';

const MAX_ALIVE = 40;

export function createWaves(game) {
  const w = { wave: 0, queue: [], timer: 0, rest: 3, active: false };

  const hpScale = () => 1 + 0.14 * (w.wave - 1);
  const speedScale = () => Math.min(1.6, 1 + 0.03 * (w.wave - 1));

  w.start = () => {
    w.wave++;
    const count = 5 + w.wave * 3;
    // a map can run on a single monster (the Funhouse Mansion test map: cotton candy sheep)
    if (game.map.onlyMonster) {
      w.queue = w.empty ? [] : Array.from({ length: count }, () => game.map.onlyMonster);
      w.active = true;
      game.ui.message(`Wave ${w.wave}`);
      sfx.wave();
      return;
    }
    const pool = ['puffcap', 'puffcap', 'puffcap'];
    if (w.wave >= 2) pool.push('bramble', 'bramble', 'piglet', 'piglet');
    if (w.wave >= 3) pool.push('jelly');
    if (w.wave >= 4) pool.push('stump');
    if (w.wave >= 7) pool.push('puffbee', 'puffbee');
    if (w.wave >= 8) pool.push('snowdrop');
    if (w.wave >= 9) pool.push('peekamole', 'peekamole');
    w.queue = Array.from({ length: count }, () => pool[Math.random() * pool.length | 0]);
    // a newcomer's first wave always features a few of them
    const debut = { 7: 'puffbee', 8: 'snowdrop', 9: 'peekamole' }[w.wave];
    if (debut) for (let i = 0; i < 4; i++) w.queue[(i * 5 + 1) % w.queue.length] = debut;
    // big slimes join from wave 6, one more each wave up to four
    for (let i = 0; i < Math.min(4, w.wave - 5); i++) w.queue[(i * 5 + 3) % w.queue.length] = 'slime';
    // from wave 11 only grumpy variants appear (those that have debuted), newest ones guaranteed
    if (w.wave >= 11) {
      const out = Object.keys(DEBUT).filter(k => DEBUT[k] <= w.wave && !TYPES[k].boss);
      w.queue = w.queue.map(() => out[Math.random() * out.length | 0]);
      const fresh = Object.keys(DEBUT).filter(k => DEBUT[k] === w.wave && !TYPES[k].boss);
      fresh.forEach((k, f) => { for (let i = 0; i < 4; i++) w.queue[(i * 5 + f * 2) % w.queue.length] = k; });
    }
    // bosses take turns: Truffle on 5, 15, 25 and Slime on 10, 20, 30, grumpy after wave 10
    let boss = w.wave % 10 === 0 ? 'kingslime' : w.wave % 5 === 0 ? 'king' : null;
    if (boss && w.wave > 10) boss = `g-${boss}`;
    if (boss) w.queue.unshift(boss);
    if (w.bossOnly) w.queue = boss ? [boss] : [];   // dev mode: just the boss
    if (w.empty) w.queue = [];                      // dev mode: no monsters at all
    w.active = true;
    const news = Object.keys(DEBUT).find(k => DEBUT[k] === w.wave);
    game.ui.message(news ? `Wave ${w.wave}: Grumpy ${NAMES[news]}! >:3` : boss ? `Wave ${w.wave}: ${boss.includes('slime') ? 'King Slime' : 'King Truffle'}!` : `Wave ${w.wave}`);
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
