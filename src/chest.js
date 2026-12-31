// The Mystery Chest: pay, watch the guns flip past, then take the one it stops on before it sinks back.
// The host decides everything (the roll, the timers, who was first); guests ask, and see it through the snapshots.
import * as THREE from '../vendor/three.module.js';
import { sfx } from './audio.js';
import { GUNS } from './weapons.js';
import { heroInfo } from './classes.js';
import { makeGun, part } from './models.js';
import { hasProps, prop } from './props.js';

const TIME = { roll: 4, ready: 10, close: 1 };   // seconds
const FAST = 14, SLOW = 2.5;                      // flips per second at the start and at the end of a roll
const HIGH = 2.3, LOW = 1.1;                      // where the gun hovers, and where it sinks to
const HINGE = { y: 0.89, z: -0.65 };
const OPEN = -2;                                  // how far the lid turns
const HEAR = 22;

const flips = t => Math.max(0, Math.floor(FAST * t - (FAST - SLOW) / 2 / TIME.roll * t * t));
const LAST = flips(TIME.roll - 0.01);
// each rare gun has its own fixed chance; the normal guns share the rest evenly
const NORMAL = ['bramble', 'ironbark', 'thunder', 'longreach'];
const RARE = { town: { bubble: 0.1 }, mansion: { bubble: 0.06, pinwheel: 0.06 } };
const rares = mapId => RARE[mapId] || RARE.town;
const kinds = mapId => [...NORMAL, ...Object.keys(rares(mapId))];
// a gun you carry never comes up: a rare one leaves its chance to the normal guns, never to the other rare one
function pick(mapId, owned) {
  let r = Math.random();
  for (const [id, chance] of Object.entries(rares(mapId))) if (!owned.includes(id) && (r -= chance) < 0) return id;
  const guns = NORMAL.filter(id => !owned.includes(id));
  return guns[Math.random() * guns.length | 0];
}

// hooks = { pay(cost), give(gun id) }
export function createChests(game, hooks) {
  const coop = () => game.coop;
  const me = () => coop().myId();
  const chestAt = i => { const s = game.map.stations[i]; return s?.type === 'chest' ? s : null; };
  const near = s => Math.hypot(s.x - game.player.pos.x, s.z - game.player.pos.z) < HEAR;
  const mayTake = (box, id) => box.owner === id || coop().grief;

  // ---------- rules (host, or solo) ----------
  // who: { id, hero, owned: gun ids, side: 1 or -1, where they stand }
  function open(i, who) {
    const s = chestAt(i);
    if (!s || s.box) return false;
    const all = kinds(game.mapId), gun = pick(game.mapId, who.owned);
    // the last gun to flip past is never the prize, so the stop is always a change
    let from = Math.random() * all.length | 0;
    if (all[(from + LAST) % all.length] === gun) from++;
    s.box = { phase: 'roll', t: 0, gun, from, owner: who.id, hero: who.hero, side: who.side };
    return true;
  }
  function take(i, id, hero) {
    const s = chestAt(i), box = s?.box;
    if (box?.phase !== 'ready' || !mayTake(box, id)) return;
    Object.assign(box, { phase: 'close', t: 0 });
    const d = { t: 'taken', gun: box.gun, who: id, hero, owner: box.owner, from: box.hero };
    coop().event(d);
    taken(d);
  }
  function advance(box, dt) {
    box.t += dt;
    const gone = box.owner !== 'host' && !coop().mates.has(box.owner);
    if (box.phase !== 'close' && gone && !coop().grief) Object.assign(box, { phase: 'close', t: 0 });   // nobody left who may take it
    if (box.t < TIME[box.phase]) return box;
    if (box.phase === 'close') return null;
    return Object.assign(box, { phase: box.phase === 'roll' ? 'ready' : 'close', t: 0 });
  }

  // ---------- everyone ----------
  function taken(d) {
    const name = GUNS[d.gun].name, mine = d.who === me();
    if (mine) {
      const own = game.guns.find(g => g.id === d.gun);
      if (own) { own.ammo = own.reserve; own.clip = own.mag; } else hooks.give(d.gun);
      sfx.buy();
    }
    if (d.who === d.owner) { if (mine) game.ui.message(`You got the ${name}!`); return; }
    const thief = mine ? 'You' : heroInfo(d.hero).name, victim = d.owner === me() ? 'your' : `${heroInfo(d.from).name}'s`;
    game.ui.message(`${thief} stole ${victim} ${name}!`, 3);
  }

  // what E does at this chest
  function prompt(s) {
    const i = game.map.stations.indexOf(s), box = s.box, hero = game.player.info.id;
    if (!box) return {
      text: `[E] Open the Mystery Chest (${s.cost})`,
      act() {
        if (s.asked > 0 || !hooks.pay(s.cost)) return;
        const who = { owned: game.guns.map(g => g.id), side: game.player.pos.z < s.z ? -1 : 1 };
        if (coop().guest()) { s.asked = 1; coop().askChest({ i, ...who }); }   // paid now, and paid back if someone was faster
        else open(i, { ...who, id: 'host', hero });
      },
    };
    const wait = text => ({ text, act() {} });
    if (box.phase === 'roll') return wait('Rolling…');
    if (box.phase === 'close') return wait('The chest is closing…');
    const name = GUNS[box.gun].name, mine = box.owner === me(), whose = `${heroInfo(box.hero).name}'s`;
    if (!mine && !mayTake(box, me())) return wait(`${whose} ${name}`);
    const ammo = game.guns.some(g => g.id === box.gun) ? ' (ammo)' : '';
    return {
      text: mine ? `[E] Take the ${name}${ammo}` : `[E] Steal ${whose} ${name}${ammo}`,
      act() { if (coop().guest()) coop().askChest({ i, take: 1 }); else take(i, 'host', hero); },
    };
  }

  // ---------- looks ----------
  function build(s) {
    const root = new THREE.Group(), lid = new THREE.Group(), hover = new THREE.Group(), guns = {};
    lid.position.set(0, HINGE.y, HINGE.z);
    if (hasProps('chest_open') && hasProps('chest_lid')) {
      prop(root, 'chest_open', 0, 0, 0);
      prop(lid, 'chest_lid', 0, 0, 0);
    } else {
      part(root, 'box', 0x7a4a22, 2.2, 0.86, 1.3, 0, 0.43, 0);
      part(root, 'box', 0xfff0a0, 2.0, 0.06, 1.1, 0, 0.87, 0, { emissive: 0xc09030 });
      part(lid, 'box', 0x8c5a2a, 2.2, 0.55, 1.3, 0, 0.275, -HINGE.z);
      for (const x of [-0.8, 0.8]) {
        part(root, 'box', 0xe0b840, 0.2, 0.88, 1.4, x, 0.44, 0);
        part(lid, 'box', 0xe0b840, 0.2, 0.6, 1.4, x, 0.3, -HINGE.z);
      }
    }
    for (const id of kinds(game.mapId)) {
      const gun = guns[id] = makeGun(id);
      gun.scale.setScalar(1.8);
      gun.rotation.y = Math.PI / 2;
      gun.position.x = -0.3;
      gun.traverse(o => { o.castShadow = false; });
      hover.add(gun);
    }
    root.add(lid, hover);
    s.mesh.add(root);
    return { root, lid, hover, guns, phase: null, flip: -1 };
  }

  function draw(s) {
    const box = s.box;
    if (s.closed.visible === !!box) s.closed.visible = !box;
    if (!box) {
      if (s.view) { s.view.root.visible = false; s.view.phase = null; }
      return;
    }
    const v = s.view ||= build(s), { phase, t } = box, at = () => v.hover.getWorldPosition(new THREE.Vector3());
    v.root.visible = true;
    v.root.rotation.y = box.side < 0 ? Math.PI : 0;   // the lid opens away from the buyer
    const swing = phase === 'roll' ? Math.min(1, t / 0.5) : phase === 'ready' ? 1 : Math.max(0, 1 - t / 0.6);
    v.lid.rotation.x = OPEN * swing * (2 - swing);
    const rise = Math.min(1, t / 1.2);
    v.hover.position.y = phase === 'roll' ? LOW + (HIGH - LOW) * rise * (2 - rise) : HIGH + (LOW - HIGH) * Math.min(1, t / TIME.ready);
    const left = TIME.ready - t;
    v.hover.visible = phase === 'roll' ? t > 0.25 : phase === 'ready' && (left > 3 || (left * 5 % 1) > 0.3);
    // the last flip waits for the host to say what was won
    const all = kinds(game.mapId), flip = Math.min(LAST, flips(t));
    const shown = phase === 'roll' ? all[(box.from + flip) % all.length] : box.gun;
    for (const id in v.guns) v.guns[id].visible = id === shown;
    const changed = v.phase !== phase;
    if (changed && near(s)) {
      if (phase === 'roll') { sfx.chestOpen(); v.root.updateWorldMatrix(true, true); game.fx.burst(at(), [0xfff0a0, 0xffd050, 0xffffff], 14, 3, 0.14); }
      if (phase === 'ready') { sfx.chestReady(); v.root.updateWorldMatrix(true, true); game.fx.burst(at(), [GUNS[box.gun].color, 0xffffff, 0xffe070], 20, 4, 0.16); }
      if (phase === 'close') sfx.thump();
    } else if (phase === 'roll' && flip !== v.flip && near(s)) sfx.flip(t / TIME.roll);
    v.phase = phase;
    v.flip = flip;
  }

  return {
    open, take, taken, prompt,
    refund(i) {
      const s = chestAt(i);
      if (!s) return;
      game.coins += s.cost;
      s.asked = 0;
      game.ui.message('Someone else was faster. You got your coins back.', 2);
    },
    update(dt) {
      for (const s of game.map.stations) {
        if (s.type !== 'chest') continue;
        if (s.asked > 0) s.asked -= dt;
        if (s.box) { if (coop().guest()) s.box.t += dt; else s.box = advance(s.box, dt); }
        draw(s);
      }
    },
    // only chests in use; the prize stays secret until the roll stops
    snap: () => game.map.stations.flatMap((s, i) => s.box ? [[i, s.box.phase, Math.round(s.box.t * 100) / 100, s.box.phase === 'roll' ? null : s.box.gun, s.box.from, s.box.owner, s.box.hero, s.box.side]] : []),
    apply(list = []) {
      const busy = new Set();
      for (const [i, phase, t, gun, from, owner, hero, side] of list) {
        const s = chestAt(i);
        if (!s) continue;
        busy.add(s);
        const old = s.box;
        // the clock runs here as well; it only jumps when it is clearly off
        s.box = { phase, gun, from, owner, hero, side, t: old?.phase === phase && Math.abs(old.t - t) < 0.3 ? old.t : t };
      }
      for (const s of game.map.stations) if (s.box && !busy.has(s)) s.box = null;
    },
  };
}
