// The Mystery Chest: pay, watch the guns (and the Shield, an item) flip past, then take the one it stops on before it sinks back.
// Now and then it stops on the evil mushroom doll instead: no gun, no refund, and the chest is gone to another spot. Nobody is told where.
// The host decides everything (the roll, the timers, who was first); guests ask, and see it through the snapshots.
import * as THREE from '../vendor/three.module.js';
import { sfx } from './audio.js';
import { GUNS } from './weapons.js';
import { ITEMS } from './items.js';
import { shieldItem } from './effects.js';
import { heroInfo } from './classes.js';
import { makeGun, part } from './models.js';
import { hasProps, prop } from './props.js';

const TIME = { roll: 4, ready: 10, close: 1, doll: 4 };   // seconds
const DOLL = { evil: 1.1, dive: 2.3, shut: 2.8, gone: 3.7 };   // seconds into the doll phase: red eyes, back into the chest, lid shut, vanished
const SPORES = [0xa878ee, 0x6f42c4, 0xdcbcff, 0xff4a5a];
const FAST = 14, SLOW = 2.5;                      // flips per second at the start and at the end of a roll
const HIGH = 2.3, LOW = 1.1;                      // where the gun hovers, and where it sinks to
const HINGE = { y: 0.89, z: -0.65 };
const OPEN = -2;                                  // how far the lid turns
const HEAR = 22;

const flips = t => Math.max(0, Math.floor(FAST * t - (FAST - SLOW) / 2 / TIME.roll * t * t));
const LAST = flips(TIME.roll - 0.01);
// each rare gun has its own fixed chance; the normal guns and the Shield share the rest evenly
const NORMAL = ['bramble', 'ironbark', 'thunder', 'longreach', 'shield'];
const prize = id => GUNS[id] || ITEMS[id];
const RARE = { town: { bubble: 0.1 }, mansion: { bubble: 0.06, pinwheel: 0.06 } };
const rares = mapId => RARE[mapId] || RARE.town;
const kinds = mapId => [...NORMAL, ...Object.keys(rares(mapId))];
// the doll is as likely as one rare gun of the map, whatever you carry
const DOLL_CHANCE = { town: 0.1, mansion: 0.06 };
const dollChance = mapId => DOLL_CHANCE[mapId] ?? DOLL_CHANCE.town;
// what you carry never comes up, guns or item: a rare one leaves its chance to the normal guns, never to the other rare one
function pick(mapId, owned) {
  let r = Math.random() - dollChance(mapId);
  if (r < 0) return 'doll';
  for (const [id, chance] of Object.entries(rares(mapId))) if (!owned.includes(id) && (r -= chance) < 0) return id;
  const guns = NORMAL.filter(id => !owned.includes(id));
  return guns[Math.random() * guns.length | 0];
}

// hooks = { pay(cost), give(gun id), takeItem(item) }
export function createChests(game, hooks) {
  const coop = () => game.coop;
  const me = () => coop().myId();
  const chestAt = i => { const s = game.map.stations[i]; return s?.type === 'chest' ? s : null; };
  const near = s => Math.hypot(s.x - game.player.pos.x, s.z - game.player.pos.z) < HEAR;
  const mayTake = (box, id) => box.owner === id || coop().grief;

  function moveTo(s, spot) {
    if ((s.spot || 0) === spot || !s.spots[spot]) return;
    const { x, z, h = 0 } = s.spots[spot];
    Object.assign(s, { spot, x, z });
    s.mesh.position.set(x, h, z);
    s.mesh.updateMatrixWorld(true);
  }

  // ---------- rules (host, or solo) ----------
  // any other spot, also behind a gate nobody has bought yet, but not in a part of the map that is still sealed
  function nextSpot(s) {
    const sealed = game.map.gates.some(g => g.sealed);
    const free = s.spots.map((_, k) => k).filter(k => k !== (s.spot || 0) && !(sealed && s.spots[k].late));
    return free[Math.random() * free.length | 0];
  }
  // who: { id, hero, owned: ids of the guns and the item they carry, side: 1 or -1, where they stand }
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
    if (ITEMS[box.gun] && id !== 'host') coop().mates.get(id).item = box.gun;   // so that the drop they put down stays there
    const d = { t: 'taken', gun: box.gun, who: id, hero, owner: box.owner, from: box.hero };
    coop().event(d);
    taken(d);
  }
  function advance(s, dt) {
    const box = s.box;
    box.t += dt;
    const gone = box.owner !== 'host' && !coop().mates.has(box.owner);
    if (box.phase !== 'close' && box.gun !== 'doll' && gone && !coop().grief) Object.assign(box, { phase: 'close', t: 0 });   // nobody left who may take it
    if (box.t < TIME[box.phase]) return box;
    if (box.phase === 'doll') moveTo(s, nextSpot(s));
    if (box.phase === 'close' || box.phase === 'doll') return null;
    return Object.assign(box, { phase: box.phase === 'ready' ? 'close' : box.gun === 'doll' ? 'doll' : 'ready', t: 0 });
  }

  // ---------- everyone ----------
  function taken(d) {
    const name = prize(d.gun).name, item = !!ITEMS[d.gun], mine = d.who === me();
    if (mine) {
      const own = game.guns.find(g => g.id === d.gun);
      if (item) hooks.takeItem(d.gun);
      else {
        if (own) { own.ammo = own.reserve; own.clip = own.mag; } else hooks.give(d.gun);
        sfx.buy();
      }
    }
    if (d.who === d.owner) { if (mine) game.ui.message(`You got the ${name}!${item ? ' [F] to use' : ''}`); return; }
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
        const who = { owned: [...game.guns.map(g => g.id), ...(game.items.held ? [game.items.held] : [])], side: game.player.pos.z < s.z ? -1 : 1 };
        if (coop().guest()) { s.asked = 1; coop().askChest({ i, ...who }); }   // paid now, and paid back if someone was faster
        else open(i, { ...who, id: 'host', hero });
      },
    };
    const wait = text => ({ text, act() {} });
    if (box.phase === 'roll') return wait('Rolling…');
    if (box.phase === 'close') return wait('The chest is closing…');
    if (box.phase === 'doll') return wait(box.t < DOLL.evil ? 'A mushroom doll?' : 'Hee hee hee!');
    const name = prize(box.gun).name, mine = box.owner === me(), whose = `${heroInfo(box.hero).name}'s`;
    if (!mine && !mayTake(box, me())) return wait(`${whose} ${name}`);
    const ammo = game.guns.some(g => g.id === box.gun) ? ' (ammo)' : '';
    return {
      text: mine ? `[E] Take the ${name}${ammo}` : `[E] Steal ${whose} ${name}${ammo}`,
      act() { if (coop().guest()) coop().askChest({ i, take: 1 }); else take(i, 'host', hero); },
    };
  }

  // ---------- looks ----------
  // a tiny mushroom monster, smaller than a gun; its middle is where a gun hovers
  function makeDoll(evil) {
    const g = new THREE.Group(), piece = evil ? 'doll_evil' : 'doll', at = new THREE.Group();
    at.position.y = -0.34;
    if (hasProps(piece)) prop(at, piece, 0, 0, 0).castShadow = false;
    else {
      at.scale.setScalar(0.68);
      part(at, 'ball', 0xfbe4c4, 0.62, 0.7, 0.58, 0, 0.36, 0);
      part(at, 'dome', 0xa878ee, 1.05, 0.9, 1.05, 0, 0.56, 0);
      for (const x of [-0.13, 0.13]) part(at, 'ball', evil ? 0xff2030 : 0x120c12, 0.12, 0.16, 0.08, x, 0.38, 0.27, evil ? { emissive: 0xc00010 } : {});
    }
    g.add(at);
    return g;
  }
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
      if (ITEMS[id]) { hover.add(guns[id] = shieldItem()); continue; }
      const gun = guns[id] = makeGun(id);
      gun.scale.setScalar(1.8);
      gun.rotation.y = Math.PI / 2;
      gun.position.x = -0.3;
      gun.traverse(o => { o.castShadow = false; });
      hover.add(gun);
    }
    const doll = {};
    for (const mood of ['calm', 'evil']) hover.add(doll[mood] = makeDoll(mood === 'evil'));
    root.add(lid, hover);
    s.mesh.add(root);
    return { root, lid, hover, guns, doll, phase: null, flip: -1, beat: 0 };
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
    v.root.position.y = 0;
    v.root.scale.setScalar(1);
    v.hover.rotation.z = 0;
    v.hover.scale.setScalar(1);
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
    v.doll.calm.visible = phase === 'doll' && t < DOLL.evil;
    v.doll.evil.visible = phase === 'doll' && t >= DOLL.evil;
    const changed = v.phase !== phase;
    if (changed) v.beat = 0;
    if (phase === 'doll') drawDoll(s, v, t, at);
    if (changed && near(s)) {
      if (phase === 'roll') { sfx.chestOpen(); v.root.updateWorldMatrix(true, true); game.fx.burst(at(), [0xfff0a0, 0xffd050, 0xffffff], 14, 3, 0.14); }
      if (phase === 'ready') { sfx.chestReady(); v.root.updateWorldMatrix(true, true); game.fx.burst(at(), [prize(box.gun).color, 0xffffff, 0xffe070], 20, 4, 0.16); }
      if (phase === 'close') sfx.thump();
    } else if (phase === 'roll' && flip !== v.flip && near(s)) sfx.flip(t / TIME.roll);
    v.phase = phase;
    v.flip = flip;
  }

  // It looks harmless, its eyes turn red and it giggles, it drops into the chest, and the chest whirls up and is gone.
  function drawDoll(s, v, t, at) {
    const { evil, dive, shut, gone } = DOLL, k = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
    const drop = k(dive, shut), fly = k(shut + 0.15, gone), slam = k(shut - 0.12, shut);
    v.hover.position.y = HIGH + Math.sin(t * 3) * 0.05 + Math.sin(Math.min(1, drop * 2.5) * Math.PI) * 0.25 - drop * drop * (HIGH - 0.6);
    v.hover.rotation.z = t > evil && t < dive ? Math.sin(t * 26) * 0.14 : 0;
    v.hover.scale.setScalar(t < evil ? Math.min(1, 0.4 + t * 4) : 1 + 0.2 * k(evil, evil + 0.15) - drop * 0.6);
    v.hover.visible = t < shut;
    v.lid.rotation.x = OPEN * (1 - slam * slam);
    v.root.rotation.y += fly * fly * 16;
    v.root.position.y = fly * fly * 2.2;
    v.root.scale.setScalar(Math.max(0.001, 1 - Math.max(0, fly - 0.6) / 0.4));
    v.root.visible = t < gone;
    const beat = t < evil ? 1 : t < shut ? 2 : t < gone ? 3 : 4;
    if (beat === v.beat) return;
    v.beat = beat;
    if (!near(s)) return;
    v.root.updateWorldMatrix(true, true);
    if (beat === 1) sfx.dollStop();
    if (beat === 2) { sfx.giggle(); game.fx.burst(at(), SPORES, 12, 3, 0.14); }
    if (beat === 3) { sfx.thump(); sfx.chestGone(); }
    if (beat === 4) { sfx.pop(); game.fx.burst(s.mesh.position.clone().setY(s.mesh.position.y + 3), SPORES, 34, 5, 0.22); }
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
        if (s.box) { if (coop().guest()) s.box.t += dt; else s.box = advance(s, dt); }
        draw(s);
      }
    },
    // where each chest is, and what it does if it is in use; the prize stays secret until the roll stops
    snap: () => game.map.stations.flatMap((s, i) => s.type !== 'chest' ? [] : !s.box ? [[i, s.spot || 0]] : [[i, s.spot || 0, s.box.phase, Math.round(s.box.t * 100) / 100, s.box.phase === 'roll' ? null : s.box.gun, s.box.from, s.box.owner, s.box.hero, s.box.side]]),
    apply(list = []) {
      const busy = new Set();
      for (const [i, spot, phase, t, gun, from, owner, hero, side] of list) {
        const s = chestAt(i);
        if (!s) continue;
        moveTo(s, spot);
        if (!phase) continue;
        busy.add(s);
        const old = s.box;
        // the clock runs here as well; it only jumps when it is clearly off
        s.box = { phase, gun, from, owner, hero, side, t: old?.phase === phase && Math.abs(old.t - t) < 0.3 ? old.t : t };
      }
      for (const s of game.map.stations) if (s.box && !busy.has(s)) s.box = null;
    },
  };
}
