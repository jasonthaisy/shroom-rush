// Grandpa Tick-Tock's shockwaves: three rings on the floor that run out from him without end, through walls and on
// every floor, faster than anyone can sprint. Jump as each one passes. Grumpy: once all have passed, they come back.
// The host starts and ends a set and sends it (see snapshot in coop.js); everybody draws the rings from its age, and
// judges only their own jump, so a slow connection never costs anyone a hit.
import { chimeRing } from './hazards.js';
import { sfx } from './audio.js';

// wind: he braces before the first. clear: feet this high are over it. beyond: how far past the last player a set ends.
// gapBack: wider, since one may be running towards them. backFrom: how far behind the last player the rings turn round
export const WAVE = { wind: 0.5, gap: 0.9, gapBack: 1.2, count: 3, speed: 14, clear: 0.3, beyond: 8, backFrom: 20 };
export const WAVE_TIME = WAVE.wind + WAVE.count * WAVE.gap;   // how long he stands still for it

// the radius of ring i, or 0 when it is not out
export function ringAt(s, i) {
  const t = since(s, i);
  return t <= 0 ? 0 : s.back === null ? t * WAVE.speed : Math.max(0, s.far - t * WAVE.speed);
}
// seconds since ring i set out, or since it turned back
const since = (s, i) => s.back === null ? s.age - i * WAVE.gap : s.age - s.back - i * WAVE.gapBack;

export function createShockwaves(scene, map) {
  const sets = [];
  let nextId = 0;

  // seen, rung: one bit per ring and direction, so each passes a player once and rings its bell once
  function add(set) {
    sets.push({ seen: 0, rung: 0, rings: Array.from({ length: WAVE.count }, () => {
      const mesh = chimeRing();
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    }), ...set });
  }
  function drop(s) {
    for (const mesh of s.rings) scene.remove(mesh);
    sets.splice(sets.indexOf(s), 1);
  }

  const w = { sets };
  w.start = (m, dmg) => add({ id: ++nextId, owner: m, x: m.pos.x, z: m.pos.z, age: -WAVE.wind, back: null, far: 0, dmg, again: !!m.grumpy });
  w.of = m => sets.some(s => s.owner === m);
  w.clear = () => { while (sets.length) drop(sets[0]); };

  // awake: everyone still up, on the host only; list: the monsters; hurt: for my own player
  w.update = (dt, player, hurt, awake, list) => {
    for (const s of [...sets]) {
      s.age += dt;
      const d = Math.hypot(player.pos.x - s.x, player.pos.z - s.z), floor = map.heightAt(player.pos.x, player.pos.z);
      s.rings.forEach((mesh, i) => {
        const r = ringAt(s, i), bit = 1 << (s.back === null ? i : i + WAVE.count);
        mesh.visible = r > 0;
        if (!r) return;
        mesh.scale.setScalar(r);
        mesh.position.set(s.x, floor + 0.1, s.z);   // on my own floor, whichever it is
        if (!(s.rung & bit)) { s.rung |= bit; sfx.chime(s.back === null ? Math.max(0.45, 1 - Math.max(0, d - 20) / 80) : 0.7); }
      });
      for (let i = 0; i < WAVE.count; i++) {
        const t = since(s, i), bit = 1 << (s.back === null ? i : i + WAVE.count), r = ringAt(s, i);
        if (t <= 0 || s.seen & bit || (s.back === null ? r < d : r > d)) continue;
        s.seen |= bit;
        if (!player.down && player.pos.y - floor <= WAVE.clear) hurt(s.dmg);
      }
      if (awake) ending(s, awake, list);
    }
  };

  function ending(s, awake, list) {
    if (!awake.length || !list.includes(s.owner)) return drop(s);
    const last = ringAt(s, WAVE.count - 1);
    if (s.back !== null) { if (since(s, WAVE.count - 1) > 0 && !last) drop(s); return; }
    const farthest = Math.max(...awake.map(p => Math.hypot(p.pos.x - s.x, p.pos.z - s.z)));
    if (last < farthest + WAVE.beyond) return;
    if (!s.again) return drop(s);
    s.back = s.age;
    s.far = farthest + WAVE.backFrom;
  }

  // ---------- co-op ----------
  const round = v => Math.round(v * 100) / 100;
  w.snap = () => sets.map(s => [s.id, round(s.x), round(s.z), round(s.age), s.back === null ? null : round(s.back), round(s.far), round(s.dmg)]);
  w.apply = (rows = []) => {
    for (const s of [...sets]) if (!rows.some(r => r[0] === s.id)) drop(s);
    for (const [id, x, z, age, back, far, dmg] of rows) {
      const s = sets.find(q => q.id === id);
      if (!s) {   // one that was out before I came does not count for me
        const late = age > 0.5 ? 63 : 0;
        add({ id, x, z, age, back, far, dmg, seen: late, rung: late });
      } else {
        Object.assign(s, { back, far });
        if (Math.abs(s.age - age) > 0.25) s.age = age;
      }
    }
  };
  return w;
}
