// Co-op rules. The host runs monsters and waves. Each player keeps their own health, coins and guns.
import * as THREE from '../vendor/three.module.js';
import { hostRoom, joinRoom, roomCode } from './net.js';
import { makeHero, createHeroAnimator } from './characters.js';
import { heroInfo, HEROES } from './classes.js';
import { makeGun, part } from './models.js';
import { snowWallMesh } from './grumpy.js';
import { lookMesh } from './funhouse.js';
import { poolMaterial, poolMesh, warnRing } from './hazards.js';
import { hasProps } from './props.js';
import { TYPES } from './monsters.js';
import { wideShield, shoved, shoveCame, canShove } from './bulwark.js';
import { castLook, showBlast, BLASTS } from './casts.js';
import { sfx } from './audio.js';
import { GUNS, launchVolley } from './weapons.js';
import { freeName, savedName, saveName, cleanName } from './names.js';

export const MAX_PLAYERS = 5;
const RATE = 1 / 15;
const round = v => Math.round(v * 100) / 100;
const heading = v => { const n = v.length() || 1; return [round(v.x / n), round(v.y / n), round(v.z / n)]; };

export function createCoop(game, hooks) {
  const c = { role: null, code: '', mates: new Map(), lobby: false, grief: false, seats: {}, why: '' };
  let link = null, timer = 0, reviving = 0, ghosts = [], myName = '', myWish = '', asked = null;   // myWish: the name I typed, if any; asked: the hero a guest came with, until the host answers
  const drops = new Map();   // a guest's copies of the host's drops, by kind and place, so they keep spinning between messages

  c.on = () => c.role !== null;
  c.guest = () => c.role === 'guest';
  c.host = () => c.role === 'host';

  // ---------- the other players as you see them ----------
  function mate(id, hero) {
    let m = c.mates.get(id);
    if (m) return m;
    m = { id, hero, pos: new THREE.Vector3(0, 0, 7), want: new THREE.Vector3(0, 0, 7), yaw: 0, pitch: 0, down: false, gun: 'acorn', lure: null, fx: null, flow: new Int16Array(game.map.flow.length), isMate: true };
    c.mates.set(id, m);
    return m;
  }
  function dress(m) {
    if (m.model && m.model.world === game.map) return;
    undress(m);
    const hero = makeHero(m.hero, true);
    hero.hand.add(makeGun(m.gun));
    game.scene.add(hero.root);
    m.model = { hero, anim: createHeroAnimator(hero), shown: m.gun, world: game.map, wide: wideShield(hero.root) };
  }
  function undress(m) {
    if (!m.model) return;
    m.model.anim.stop();
    endCast(m);
    game.scene.remove(m.model.hero.root);
    m.model = null;
  }
  function endCast(m) {
    m.model?.cast?.end();
    if (m.model) m.model.cast = null;
  }
  // m.cast too, or the one from the last run would show until the next message
  c.clearCasts = () => c.mates.forEach(m => { endCast(m); m.cast = null; });
  c.undressAll = () => { c.clearCasts(); c.mates.forEach(undress); };
  // the arrow rain, decoy or turret of a teammate
  function showCast(m, dt) {
    const at = m.cast, model = m.model;
    if (model.cast && (!at || at[0] !== model.castAt[0] || at[1] !== model.castAt[1])) endCast(m);
    if (!at) return;
    if (!model.cast) { model.cast = castLook[m.hero]?.(game.scene, game.map, ...at); model.castAt = at; }
    model.cast?.turn(at[2]);
    model.cast?.update(dt);
  }
  function animateMates(dt) {
    for (const m of c.mates.values()) {
      dress(m);
      const { hero, anim } = m.model;
      const moved = Math.hypot(m.want.x - m.pos.x, m.want.z - m.pos.z);
      if (moved > 6) m.pos.copy(m.want);   // a swap: not through everything in between
      else m.pos.lerp(m.want, Math.min(1, dt * 12));
      if (m.model.shown !== m.gun) { hero.hand.clear(); hero.hand.add(makeGun(m.gun)); m.model.shown = m.gun; }
      hero.root.position.copy(m.pos);
      hero.root.rotation.y = m.yaw;
      game.looks.show(hero.root, m.down ? null : m.fx, dt);
      const bulwark = m.down ? 0 : m.bulwark || 0;
      showCast(m, dt);
      m.model.wide.update(dt, bulwark, game.map, m.pos, m.yaw);
      if (m.down) anim.sleep(dt);
      else anim.update(dt, { speed: moved > 0.05 ? 6 : 0, forward: 1, side: 0, pitch: m.pitch, air: m.pos.y - game.map.heightAt(m.pos.x, m.pos.z), vy: m.want.y - m.pos.y, reload: 0, brave: m.brave, bulwark, charge: bulwark === 2 });
    }
  }

  // ---------- shared helpers ----------
  const me = () => {
    const p = game.player;
    return { hero: p.info.id, x: round(p.pos.x), y: round(p.pos.y), z: round(p.pos.z), yaw: round(p.yaw), pitch: round(p.pitch), down: !!p.down, brave: p.sprint || p.dash || p.brave > 0 ? 1 : 0, bulwark: p.bulwark || 0, cast: game.ability.cast()?.map(round) || null, gun: game.guns[game.slot].id, lure: (game.ability.lure || game.items?.lure) ? [(game.ability.lure || game.items.lure).x, (game.ability.lure || game.items.lure).z] : null, item: game.items?.held || null, fx: p.prank?.fx || null, fz: p.perks?.fizz ? 1 : 0 };
  };
  function apply(m, s) {
    if (m.hero !== s.hero) { m.hero = s.hero; undress(m); }
    m.want.set(s.x, s.y, s.z);
    Object.assign(m, { yaw: s.yaw, pitch: s.pitch, down: s.down, brave: !!s.brave, bulwark: s.bulwark || 0, cast: s.cast || null, gun: s.gun, fx: s.fx || null, fizz: !!s.fz, item: s.item || null, lure: s.lure ? new THREE.Vector3(s.lure[0], 0, s.lure[1]) : null });
  }

  // ---------- who is who: a name, and one hero per player ----------
  // The host decides and tells everyone. c.seats: player id -> { name, hero, own }. A mate has no seat until their hello.
  // own: they typed the name themselves, so it is also shown during a run; a random one is only for the lobby.
  // In the lobby two players may hold one hero, so that they can swap, but no run starts like that.
  c.others = hero => Object.entries(c.seats).filter(([id, s]) => s.hero === hero && id !== c.myId()).map(([, s]) => s.name);   // the teammates who have it
  c.nameOf = hero => Object.values(c.seats).find(s => s.hero === hero && s.own)?.name || heroInfo(hero).name;   // during a run: nobody shares a hero then
  c.clashes = () => HEROES.map(h => ({ hero: h.id, names: Object.values(c.seats).filter(s => s.hero === h.id).map(s => s.name) })).filter(x => x.names.length > 1);
  const namesWithout = id => [id !== 'host' && myName, ...[...c.mates].filter(([other]) => other !== id).map(([, m]) => m.name)].filter(Boolean);
  function shareSeats() {
    c.seats = { host: { name: myName, hero: game.ui.hero, own: !!myWish } };
    for (const [id, m] of c.mates) if (m.pick) c.seats[id] = { name: m.name, hero: m.pick, own: !!cleanName(m.wish) };
    link?.all({ t: 'seats', seats: c.seats });
    hooks.lobbyChanged();
  }
  function grant(id, m, wish) {
    const held = Object.entries(c.seats).filter(([other]) => other !== id).map(([, s]) => s.hero);
    const got = HEROES.find(h => h.id === wish && (c.lobby || !held.includes(wish)));   // joining a run: only a free one
    if (got || !m.pick) m.pick = (got || HEROES.find(h => !held.includes(h.id))).id;
    m.name ||= freeName(m.wish, namesWithout(id));
    shareSeats();
  }
  // a click on a card: the host changes at once, a guest asks the host
  c.pick = hero => {
    if (c.guest()) { if (c.lobby) link.send({ t: 'pick', hero }); return; }
    game.ui.hero = hero;
    if (c.host()) shareSeats(); else hooks.lobbyChanged();
  };
  // a new name for me; an empty one brings a random name back. The host changes at once, a guest asks the host
  c.rename = raw => {
    const name = cleanName(raw);
    saveName(name);
    if (c.guest()) link.send({ t: 'name', name });
    else if (c.host()) { myName = freeName(myWish = name, namesWithout('host')); shareSeats(); }
  };
  function seatsCame(d) {
    c.seats = d.seats;
    const mine = c.seats[link.id]?.hero;
    if (mine) game.ui.hero = mine;
    if (mine && asked) {   // the answer to my hello
      if (mine !== asked) c.why = `${heroInfo(asked).name} is taken, so you are ${heroInfo(mine).name}.`;
      asked = null;
    }
    hooks.lobbyChanged();
  }

  function clearDrops() {
    for (const { mesh } of drops.values()) game.scene.remove(mesh);
    drops.clear();
    for (const g of ghosts) game.scene.remove(g);
    ghosts = [];
  }

  c.leave = () => {
    clearDrops();
    link?.close();
    link = null;
    c.role = null;
    c.lobby = false;
    c.seats = {};
    c.why = myName = myWish = '';
    asked = null;
    c.mates.forEach(undress);
    c.mates.clear();
  };

  // ---------- host ----------
  c.create = async () => {
    c.leave();
    c.code = roomCode();
    link = await hostRoom(c.code, {
      join(id) {
        if (c.mates.size >= MAX_PLAYERS - 1) { link.send(id, { t: 'full' }); return; }
        mate(id, 'guard');
        hooks.lobbyChanged();
      },
      leave(id) {
        const m = c.mates.get(id);
        if (!m) return;
        undress(m);
        c.mates.delete(id);
        game.ui.message('A teammate left');
        shareSeats();
      },
      message(id, d) {
        const m = c.mates.get(id);
        if (!m) return;
        if (d.t === 'hello' && !m.pick) { m.wish = d.name; grant(id, m, d.s.hero); if (!c.lobby) link.send(id, welcome()); }   // their hero first: the start builds their game
        if (d.t === 'pick' && m.pick && c.lobby) grant(id, m, d.hero);   // never during a run
        if (d.t === 'name' && m.pick && c.lobby) { m.wish = d.name; m.name = freeName(d.name, namesWithout(id)); shareSeats(); }
        if ((d.t === 'me' || d.t === 'hello') && m.pick) apply(m, { ...d.s, hero: m.pick });
        if (game.state === 'menu') return;
        const mon = d.id && game.monsters.list.find(x => x.id === d.id);
        if (d.t === 'hit' && mon) {
          if (d.stun) mon.stun = Math.max(mon.stun || 0, d.stun);   // the longer one wins
          if (d.push) game.pushMonster(mon, d.push[0], d.push[1], 0);   // a guest's wind-up shot: the host moves it
          game.credit = id;
          game.hitMonster(mon, d.dmg, d.cap, true, d.drill ? { drill: true } : d.gun ? {} : undefined, true);
          game.credit = null;
        }
        if (d.t === 'stun' && mon) mon.stun = Math.max(mon.stun || 0, d.stun);
        if (d.t === 'affect' && mon && !mon.hidden) {   // a guest's ability without damage: stun, freeze, mark
          if (d.mark) game.markMonster(mon, d.stun, d.mark);
          else if (d.stun) game.stunMonster(mon, d.stun, d.ice);
        }
        if (d.t === 'shove') shoveCame(game.monsters.list, d.list);   // a guest's Bulwark Charge
        if (d.t === 'shothit') { const s = game.monsters.shots.find(x => x.id === d.id && x.shootable); if (s) game.monsters.onShotHit(s); }
        if (d.t === 'volley') { drawVolley(d); for (const other of c.mates.keys()) if (other !== id) link.send(other, d); }
        if (d.t === 'shot') { drawShot(d); for (const other of c.mates.keys()) if (other !== id) link.send(other, d); }
        if (d.t === 'blast') { drawBlast(d); for (const other of c.mates.keys()) if (other !== id) link.send(other, d); }
        if (d.t === 'itemfx') { hooks.itemFx(d); for (const other of c.mates.keys()) if (other !== id) link.send(other, d); }
        if (d.t === 'swap' && !m.down) hooks.swap(m, d.kind);
        if (d.t === 'toss') hooks.tossed(m.want, d.kind);
        if (d.t === 'wake') c.wake(d.who, d.share);
        if (d.t === 'feather') sendFeather(d.who, id, m.hero);
        if (d.t === 'woken') { m.down = false; tellRevived(d.by, d.hero, id, m.hero); }
        if (d.t === 'prank') { if (d.who === 'host') hooks.prank(d.fx, d.from, d.dir); else link.send(d.who, d); }
        if (d.t === 'chest' && !m.down) {
          if (d.take) game.chests.take(d.i, id, m.hero);
          else if (!game.chests.open(d.i, { id, hero: m.hero, owned: d.owned, side: d.side })) link.send(id, { t: 'chestno', i: d.i });
        }
        if (d.t === 'gate') { const g = game.map.gates[d.i]; if (g && !g.open && !g.sealed) { game.map.openGate(g); link.all({ t: 'gate', i: d.i }); } }
        if (d.t === 'repair') { const s = game.map.spawns[d.i]; if (s && s.boards < 4) game.map.setBoards(s, s.boards + 1); }
      },
    });
    c.role = 'host';
    c.lobby = true;
    myName = freeName(myWish = savedName(), []);
    shareSeats();
  };
  const welcome = () => ({ t: 'start', map: game.mapId, economy: game.economy.id, grief: c.grief, scrub: !!game.monsters.rules.scrub, gates: game.map.gates.map(g => g.open), sealed: game.map.gates.some(g => g.sealed) });
  c.start = () => { c.lobby = false; link.all(welcome()); };
  c.players = () => [game.player, ...c.mates.values()];
  c.tellKill = (m, coins, loot) => link.send(m.by, { t: 'kill', coins, loot, at: [m.pos.x, m.pos.z] });
  c.tellShare = (id, coins) => link.send(id, { t: 'share', coins });   // hurt it, but someone else had the last hit
  c.hurt = (player, dmg, chill, push, steal, fx) => link.send(player.id, { t: 'hurt', dmg, chill, push: push && [push.x, push.z], steal, fx });
  c.event = data => link?.all(data);
  c.allDown = () => c.players().every(p => p.down);

  // 0 nothing, 1 dizzy, [x, z] sliding at this speed, -1 cannot be shoved now (in a tunnel or at the boards, which a guest does not know)
  const shoveState = m => m.slide ? [round(m.slide.x), round(m.slide.z)] : m.dizzy ? 1 : !m.boss && !canShove(m) ? -1 : 0;
  function snapshot() {
    const w = game.waves, list = game.monsters.list;
    return {
      t: 'snap',
      mon: list.map(m => [m.id, m.type, round(m.pos.x), round(m.pos.y), round(m.pos.z), round(m.hp), m.state, m.hidden ? 1 : 0, round(m.stateT), round(m.stun || 0), m.airborne ? 1 : 0, round(m.squash), m.maxHp, m.out ? [game.map.spawns.indexOf(m.out.s), round(m.out.d), round(m.out.side)] : 0, round(m.ice || 0), round(m.mark || 0), shoveState(m)]),
      wave: w.wave, active: w.active, rest: round(w.rest), left: w.left(),
      players: [['host', me()], ...[...c.mates].map(([id, m]) => [id, { hero: m.hero, x: m.want.x, y: m.want.y, z: m.want.z, yaw: m.yaw, pitch: m.pitch, down: m.down, brave: m.brave ? 1 : 0, bulwark: m.bulwark || 0, cast: m.cast || null, gun: m.gun, lure: null, item: m.item || null, fx: m.fx }])],
      boards: game.map.spawns.map(s => s.boards),
      chests: game.chests.snap(),
      // [x, y, z, look, id, shootable, heading]: heading (unit vector) only for shots that point somewhere (planes, shards)
      shots: game.monsters.shots.map(s => [round(s.mesh.position.x), round(s.mesh.position.y), round(s.mesh.position.z), s.look, s.id, s.shootable ? 1 : 0, s.look === 'plane' || s.look === 'planeHoming' || s.look === 'shard' || s.look === 'cork' ? heading(s.v) : 0]),
      shock: game.monsters.shock.snap(),
      rings: game.monsters.rings.filter(r => r.parent).map(r => [round(r.position.x), round(r.position.z), r.userData.radius, round(r.position.y)]),
      walls: game.monsters.walls.map(w => [w.mesh.position.x, w.mesh.position.z, w.mesh.rotation.y, w.mesh.position.y]),
      drops: game.drops.map(d => [d.type, round(d.mesh.position.x), round(d.mesh.position.z), round(d.mesh.position.y), round(d.life)]),
      pools: game.monsters.puddles.map(u => [round(u.mesh.position.x), round(u.mesh.position.z), u.r, u.mesh.material.color.getHex(), round(u.mesh.position.y)]),
    };
  }

  // ---------- guest ----------
  c.join = async code => {
    c.leave();
    c.code = code.toUpperCase().trim();
    link = await joinRoom(c.code, {
      message: (_, d) => receive(d),
      closed: reason => hooks.closed(reason),
    });
    c.role = 'guest';
    c.lobby = true;
    link.send({ t: 'hello', name: savedName(), s: { hero: asked = game.ui.hero, x: 0, y: 0, z: 7, yaw: 0, pitch: 0, down: false, gun: 'acorn', lure: null } });
  };

  function receive(d) {
    if (d.t === 'full') return hooks.closed(`That room already has ${MAX_PLAYERS} players.`);
    if (d.t === 'seats') return seatsCame(d);
    if (d.t === 'start') { c.lobby = false; c.grief = !!d.grief; hooks.guestStart(d); asked = null; c.why = ''; return; }
    if (game.state === 'menu' || c.lobby) return;
    const mons = game.monsters;
    if (d.t === 'snap') {
      const seen = new Set();
      const known = new Map(mons.list.map(m => [m.id, m]));
      for (const [id, type, x, y, z, hp, state, hidden, stateT, stun, airborne, squash, maxHp, out, ice, mark, shove] of d.mon) {
        if (!TYPES[type]) continue;
        let m = known.get(id);
        if (!m) { m = mons.spawn(type, x, z, 1, 1, null); m.id = id; m.pos.y = y; m.want = new THREE.Vector3(x, y, z); }
        m.want.set(x, y, z);
        Object.assign(m, { hp, maxHp, state, hidden: !!hidden, stateT, stun, netStun: stun, ice: ice || 0, mark: mark || 0, airborne: !!airborne, squash: Math.max(m.squash, squash) });
        m.stuck = shove === -1;
        if (!m.slide) { m.dizzy = shove === 1 || !!shove.length; m.drift = shove.length ? { x: shove[0], z: shove[1] } : null; }   // my own charge is ahead of the host
        const s = out && game.map.spawns[out[0]];
        m.out = s ? { s, d: out[1], side: out[2] } : null;
        seen.add(id);
      }
      for (const m of [...mons.list]) if (!seen.has(m.id)) mons.vanish(m);
      const w = game.waves;
      if (d.wave > w.wave) { game.ui.message(`Wave ${d.wave}`); sfx.wave(); if (game.player.down) hooks.revive(); }
      Object.assign(w, { wave: d.wave, active: d.active, rest: d.rest });
      w.left = () => d.left;
      const here = new Set();
      for (const [id, s] of d.players) if (id !== link.id) { here.add(id); apply(mate(id, s.hero), s); }
      for (const [id, m] of c.mates) if (!here.has(id)) { undress(m); c.mates.delete(id); }
      d.boards.forEach((n, i) => { if (game.map.spawns[i].boards !== n) game.map.setBoards(game.map.spawns[i], n); });
      game.chests.apply(d.chests);
      mons.shock.apply(d.shock);
      drawHazards(d);
    }
    if (d.t === 'shot') drawShot(d);
    if (d.t === 'volley') drawVolley(d);
    if (d.t === 'prank') hooks.prank(d.fx, d.from, d.dir);
    if (d.t === 'fizz') {
      const m = game.monsters.list.find(x => x.id === d.id);
      if (m) game.monsters.fizzShow(m, d.at[0], d.at[1], d.at[2]);
      if (d.who === link.id) sfx.twang();
    }
    if (d.t === 'gate') { const g = game.map.gates[d.i]; if (!g.open) game.map.openGate(g); }
    if (d.t === 'reveal' && game.map.reveal()) game.ui.message(game.map.revealText || 'The trees past the Old Mill are parting…', 5);
    if (d.t === 'hurt') hooks.hurt(d.dmg, d.chill, d.push && new THREE.Vector3(d.push[0], 0, d.push[1]), d.steal, d.fx);
    if (d.t === 'kill') hooks.killReward(d.coins, d.at, d.loot);
    if (d.t === 'share') hooks.share(d.coins);
    if (d.t === 'revive') hooks.revive(d.share);
    if (d.t === 'feather' && hooks.revive(undefined, true)) link.send({ t: 'woken', by: d.by, hero: d.hero });
    if (d.t === 'revived') game.items.revived(d);
    if (d.t === 'over') hooks.over(d.wave);
    if (d.t === 'power') hooks.power(d.type);
    if (d.t === 'item') hooks.gotItem(d.kind);
    if (d.t === 'taken') game.chests.taken(d);
    if (d.t === 'chestno') game.chests.refund(d.i);
    if (d.t === 'blast') drawBlast(d);
    if (d.t === 'itemfx') hooks.itemFx(d);
    if (d.t === 'menu') { c.lobby = true; clearDrops(); hooks.toMenu(); }
  }

  function drawHazards({ shots, pools, rings, walls, drops: list }) {
    for (const g of ghosts) game.scene.remove(g);
    ghosts = [];
    const add = (color, x, y, z, sx, sy, sz) => {
      const holder = new THREE.Group();
      part(holder, 'round', color, sx, sy, sz, x, y, z);
      game.scene.add(holder);
      ghosts.push(holder);
    };
    // shootable shots are also kept as targets, so this guest's bullets can claim them
    game.monsters.ghostShots.length = 0;
    for (const [x, y, z, look, id, shootable, dir] of shots) {
      const mesh = lookMesh(look);
      mesh.position.set(x, y, z);
      if (dir) mesh.lookAt(x + dir[0], y + dir[1], z + dir[2]);
      mesh.traverse(o => { o.castShadow = false; });
      game.scene.add(mesh);
      ghosts.push(mesh);
      if (shootable) game.monsters.ghostShots.push({ id, shootable: true, mesh: { position: new THREE.Vector3(x, y, z) } });
    }
    // everything on the ground sits at the floor height the host sent (y), not at 0
    const lay = (mesh, x, y, z, size) => { mesh.position.set(x, y, z); mesh.scale.setScalar(size); game.scene.add(mesh); ghosts.push(mesh); };
    for (const [x, z, r, color, y = 0.06] of pools) {
      if (hasProps('puddle') && poolMaterial(color)) lay(poolMesh(poolMaterial(color)), x, y, z, r);
      else add(color, x, y - 0.01, z, r * 2, 0.1, r * 2);
    }
    for (const [x, z, radius, y = 0.06] of rings) if (hasProps('warnmark')) lay(warnRing(radius), x, y, z, 1); else for (let k = 0; k < 28; k++) add(0xff5030, x + Math.cos(k / 28 * 6.283) * radius, y + 0.04, z + Math.sin(k / 28 * 6.283) * radius, 0.45, 0.12, 0.45);
    const gone = new Set(drops.keys());
    for (const [type, x, z, y, life = 20] of list) {
      const key = `${type} ${x} ${y} ${z}`;
      gone.delete(key);
      if (!drops.has(key)) {
        const mesh = hooks.dropMesh(type);
        mesh.position.set(x, y, z);
        game.scene.add(mesh);
        drops.set(key, { type, mesh });
      }
      drops.get(key).life = life;
    }
    for (const key of gone) { game.scene.remove(drops.get(key).mesh); drops.delete(key); }
    // snow walls also stop a guest's own shots
    game.monsters.walls.length = 0;
    for (const [x, z, turn, y = 0] of walls) {
      const dir = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn));
      const wall = snowWallMesh(new THREE.Vector3(x - dir.x * 1.4, y, z - dir.z * 1.4), dir);
      game.scene.add(wall.mesh);
      ghosts.push(wall.mesh);
      game.monsters.walls.push(wall);
    }
  }

  // bullet trails: everyone's shots are drawn on everyone's screen, relayed through the host
  const drawShot = d => d.c === -1 ? game.fx.spray(new THREE.Vector3(...d.a), new THREE.Vector3(...d.b), true) : game.fx.tracer(new THREE.Vector3(...d.a), new THREE.Vector3(...d.b), d.c, true);   // c = -1: a seltzer spray
  c.shot = (a, b, color) => {
    if (!c.on() || c.lobby || !link) return;
    const d = { t: 'shot', a: [round(a.x), round(a.y), round(a.z)], b: [round(b.x), round(b.y), round(b.z)], c: color };
    if (c.host()) link.all(d); else link.send(d);
  };

  // Starcaller's ice and the decoy's burst: only the look, the user's own game freezes and marks
  const drawBlast = d => { if (BLASTS[d.k] && game.map && game.state !== 'over') showBlast(game, d.k, d.x, d.z); };
  c.blast = (kind, x, z) => {
    if (!c.on() || c.lobby || !link) return;
    const d = { t: 'blast', k: kind, x: round(x), z: round(z) };
    if (c.host()) link.all(d); else link.send(d);
  };

  // a Pinwheel Barrage volley: others only see the rockets fly (the shooter's own game does the damage)
  const drawVolley = d => {
    const gun = GUNS[d.g];
    if (!gun || !game.map) return;
    const aims = d.d.map((v, i) => ({ dir: new THREE.Vector3(...v), target: game.monsters.list.find(m => m.id === d.t2[i]) || null }));
    launchVolley(game, gun, new THREE.Vector3(...d.a), aims, false);
  };
  c.volley = (from, dirs, ids, gunId) => {
    if (!c.on() || c.lobby || !link) return;
    const d = { t: 'volley', g: gunId, a: [round(from.x), round(from.y), round(from.z)], d: dirs.map(v => [round(v.x), round(v.y), round(v.z)]), t2: ids };
    if (c.host()) link.all(d); else link.send(d);
  };

  // hit claims from a guest's own shots and abilities
  // a guest shot one of the host's shootable shots (not the tracer message, which is t:'shot')
  c.claimShot = id => link.send({ t: 'shothit', id });
  c.claim = (m, dmg, cap, gun, push) => link.send({ t: 'hit', id: m.id, dmg: round(dmg), cap, stun: m.stun > (m.netStun || 0) ? m.stun : 0, gun: !!gun, drill: !!gun?.drill, ...(push && { push: [round(push[0]), round(push[1])] }) });
  // held items: the host hands a pickup to a guest; effects are shown on every screen
  c.giveItem = (id, kind) => link.send(id, { t: 'item', kind });
  c.floor = () => [...drops.values()];   // what a guest sees on the floor
  c.askSwap = kind => link.send({ t: 'swap', kind });   // a guest wants this item; the host gives it, and then the old one is put down
  c.tellToss = kind => link.send({ t: 'toss', kind });   // a guest put an item down: the host makes the drop
  c.itemFx = d => {
    if (!c.on() || c.lobby || !link) return;
    if (c.host()) link.all(d); else link.send(d);
  };
  // sent at once: the next snapshot would undo a stun that is only set here
  c.affect = (m, { stun, ice, mark }) => link.send({ t: 'affect', id: m.id, stun: stun || 0, ice: ice ? 1 : 0, ...(mark && { mark }) });
  // share: how much of their health they wake with (half if not given)
  c.wakeMate = (id, share) => c.host() ? c.wake(id, share) : link.send({ t: 'wake', who: id, share });
  // the Wake-up Feather: user -> host -> sleeper, and back once they are awake; then the host tells everyone
  c.featherWake = id => c.host() ? sendFeather(id, 'host', game.player.info.id) : link.send({ t: 'feather', who: id });
  function sendFeather(who, by, hero) {
    if (who !== 'host') link.send(who, { t: 'feather', by, hero });
    else if (hooks.revive(undefined, true)) tellRevived(by, hero, 'host', game.player.info.id);
  }
  function tellRevived(by, hero, who, whoHero) {
    const d = { t: 'revived', by, hero, who, whoHero };
    link.all(d);
    game.items.revived(d);
  }
  c.prank = (who, fx, dir) => {
    const d = { t: 'prank', who, fx, from: game.player.info.id, dir: [round(dir.x), round(dir.z)] };
    if (c.host()) link.send(who, d); else link.send(d);
  };
  // the Mystery Chest: a guest asks to open it or to take the gun, and the host decides (see chest.js)
  c.myId = () => (c.guest() ? link.id : 'host');
  c.askChest = d => link.send({ t: 'chest', ...d });
  c.tellGate = i => (c.guest() ? link.send({ t: 'gate', i }) : link?.all({ t: 'gate', i }));
  c.tellRepair = i => { if (c.guest()) link.send({ t: 'repair', i }); };

  c.sleepy = () => [...c.mates.values()].find(m => m.down && m.pos.distanceTo(game.player.pos) < 2.5);   // a teammate close enough to wake

  // ---------- every frame ----------
  c.update = dt => {
    if (!c.on() || c.lobby) return;
    animateMates(dt);
    for (const d of drops.values()) hooks.animateDrop(d.mesh, d.life -= dt, dt);
    // hold E beside a sleepy teammate to wake them
    const p = game.player;
    const near = c.sleepy();
    const { time, share } = p.info.wake || { time: 2.5 };   // Tinker is quicker, and wakes them with full health
    if (near && !p.down) {
      reviving = game.keys.KeyE ? reviving + dt : 0;
      game.prompt = reviving ? `Waking ${c.nameOf(near.hero)}… ${Math.round(reviving / time * 100)}%` : `[Hold E] Wake ${c.nameOf(near.hero)}`;
      if (reviving >= time) {
        reviving = 0;
        c.wakeMate(near.id, share);
      }
    } else reviving = 0;
    if ((timer -= dt) > 0) return;
    timer = RATE;
    if (c.host()) link.all(snapshot());
    else {
      for (const m of game.monsters.list) if (m.stun > (m.netStun || 0)) { link.send({ t: 'stun', id: m.id, stun: m.stun }); m.netStun = m.stun; }
      const list = shoved(game.monsters.list);
      if (list.length) link.send({ t: 'shove', list });
      link.send({ t: 'me', s: me() });
    }
  };
  // a guest waking someone goes through the host
  c.wake = (who, share) => { if (who === 'host') hooks.revive(share); else link.send(who, { t: 'revive', share }); };
  return c;
}
