import * as THREE from '../vendor/three.module.js';
import { buildMap, AREA_NAMES, areaAt } from './map.js';
import { buildMansion } from './mansion.js';
import { createAbility } from './abilities.js';
import { loadCharacters } from './characters.js';
import { loadSculpted } from './sculpted.js';
import { loadProps, hasProps, prop } from './props.js';
import { createCoop, MAX_PLAYERS } from './coop.js';
import { HEROES } from './classes.js';
import { createPlayer, SPRINT } from './player.js';
import { createMonsters, damageScale, TYPES } from './monsters.js';
import { createWaves, POWERUPS } from './waves.js';
import { GLARE_BACK, REFLECT_CAP } from './funhouse.js';
import { createRewind } from './rewind.js';
import { GUNS, newGun, fire } from './weapons.js';
import { createFx } from './fx.js';
import { freezeLook } from './frost.js';
import { PRANKS, IMMUNE, createPrankLooks } from './pranks.js';
import { makeSky } from './scenery.js';
import { ITEMS, createItems } from './items.js';
import { ECONOMIES, economy, chosenEconomy, defeatCoins, splitCoins } from './economy.js';
import { createChests } from './chest.js';
import { dropShape } from './effects.js';
import { createUI, PERKS } from './ui.js';
import { createStage } from './stage.js';
import { createNames } from './mates.js';
import { part, makeGun, makeMonster, label } from './models.js';
import { FUNHOUSE_MODELS } from './funhouse-models.js';
import { initAudio, suspendAudio, toggleMute, sfx, volumes, setVolume, setTrack } from './audio.js';

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc3d6cf, 32, 85);
const camera = new THREE.PerspectiveCamera(70, 1, 0.2, 220);
const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x6a5232, 1.75);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2b0, 2.3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 120 });
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
let shadowTick = 0;
renderer.shadowMap.type = THREE.PCFShadowMap;
const sky = makeSky();
scene.add(sky);
const skyColors = new Map();
sky.traverse(o => { if (o.material && !skyColors.has(o.material)) skyColors.set(o.material, o.material.color.clone()); });
const dayFog = scene.fog.color.clone(), nightFog = new THREE.Color(0x2a2a50), tint = new THREE.Color();
let dusk = 0;
// how each map is lit: the town is a sunny village, the mansion a pastel indoor haze
const TOWN_LOOK = { fog: 0xc3d6cf, near: 32, far: 85, sky: true, hemi: 1.75, sun: 2.3, dusk: true, hemiSky: 0xcfe0ff, hemiGround: 0x6a5232 };
const shown = { near: 32, far: 85, hemi: 1.75, sun: 2.3 }, mix = new THREE.Color();
// set a look at once (a new game)...
function applyLook(look) {
  dayFog.set(look.fog);
  Object.assign(shown, { near: look.near, far: look.far, hemi: look.hemi, sun: look.sun });
  scene.fog.near = look.near; scene.fog.far = look.far;
  hemi.color.set(look.hemiSky); hemi.groundColor.set(look.hemiGround);
  sky.visible = look.sky;
  scene.background = new THREE.Color(look.fog);
}
// ...or glide to it, as when walking from the indoor rooms out into the courtyard
function easeLook(look, dt) {
  const k = Math.min(1, dt * 3);
  dayFog.lerp(mix.set(look.fog), k);
  hemi.color.lerp(mix.set(look.hemiSky), k);
  hemi.groundColor.lerp(mix.set(look.hemiGround), k);
  for (const key of ['near', 'far', 'hemi', 'sun']) shown[key] += (look[key] - shown[key]) * k;
  scene.fog.near = shown.near; scene.fog.far = shown.far;
  sky.visible = look.sky;
}

// render small and scale up for a chunky look
function resize() {
  renderer.setSize(Math.round(innerWidth * 0.8), Math.round(innerHeight * 0.8), false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const ui = createUI();
const fx = createFx(scene, (x, z) => game.map.heightAt(x, z));
const keys = {};
const mouse = { fire: false, aim: false, clicked: false };
// dev mode and test keys work only when the game is run on your own computer
const onLocalhost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const debug = onLocalhost && new URLSearchParams(location.search).has('debug');

export const game = { state: 'menu', mapId: 'town', economy: chosenEconomy(), camera, scene, renderer, ui, fx, looks: createPrankLooks(fx, () => game.map), keys, mouse, guns: [], power: {}, drops: [] };
game.items = createItems(game);
game.chests = createChests(game, { pay, give, takeItem });
let world = null;
const stage = createStage(game, ui.place);   // the heroes on the main menu
const mateNames = createNames(game);

// no signs over the shops or gates: name and price are in the prompt
function buildStations(map) {
  for (const s of map.stations) {
    const g = s.mesh;
    if (s.type === 'gun') {
      if (hasProps('counter')) prop(g, 'counter', 0, 0, 0, GUNS[s.gun].color);
      else part(g, 'box', 0x6b4a2a, 2.2, 1.0, 0.8, 0, 0.5, 0);
      const gun = makeGun(s.gun);
      gun.scale.setScalar(1.8);
      gun.rotation.y = Math.PI / 2;
      gun.position.set(-0.3, 1.45, 0);
      g.add(gun);
      if (hasProps('gun_' + s.gun)) s.shade = gun.children[0];
    } else if (s.type === 'chest') {
      s.closed = new THREE.Group();   // hidden while the chest is in use (see chest.js)
      g.add(s.closed);
      if (hasProps('chest')) prop(s.closed, 'chest', 0, 0, 0);
      else {
        part(s.closed, 'box', 0x7a4a22, 2.2, 1.0, 1.3, 0, 0.5, 0);
        part(s.closed, 'cyl', 0x8c5a2a, 1.3, 2.2, 1.3, 0, 1.0, 0).rotation.z = Math.PI / 2;
        for (const x of [-0.8, 0.8]) part(s.closed, 'box', 0xe0b840, 0.2, 1.75, 1.4, x, 0.8, 0);
      }
    } else {
      const c = PERKS[s.perk].color;
      if (hasProps('shrine')) prop(g, 'shrine', 0, 0, 0, c);
      else {
        part(g, 'box', 0x8d877a, 1.8, 0.6, 1.8, 0, 0.3, 0);
        part(g, 'cyl', 0x8d877a, 0.8, 1.0, 0.8, 0, 1.0, 0);
        part(g, 'ball', c, 1.0, 1.0, 1.0, 0, 2.0, 0, { emissive: 0x222222 });
      }
    }
  }
}

// Building and drawing a monster type for the first time takes long enough to feel (Mirage most of all). So each type
// of the chosen map is drawn once, far too small to see, one type per frame while the menu or the first countdown is up.
const warmed = new Set();
let warming = [], warmRig = null, warmPlain = null;
function warmMap() {
  const funhouse = t => FUNHOUSE_MODELS.has(t.replace('g-', '')) || t.endsWith('cottonsheep');
  warming = Object.keys(TYPES).filter(t => !warmed.has(t) && funhouse(t) === (game.mapId === 'mansion'));
}
function warmNext() {
  const plain = warmPlain;
  warmPlain = null;
  if (plain && freezeLook(plain)) return;   // once more in its icy coat, if that is a new one
  if (warmRig) { scene.remove(warmRig); warmRig = null; }
  const type = warming.shift();
  if (!type) return;
  warmed.add(type);
  warmPlain = makeMonster(type);
  warmRig = warmPlain.root;
  warmRig.traverse(o => { o.visible = true; });   // also the pieces that only show now and then
  warmRig.scale.setScalar(1e-4);
  camera.getWorldDirection(warmRig.position).multiplyScalar(3).add(camera.position);
  scene.add(warmRig);
}

function newGame() {
  if (world) {
    // free the old map's graphics memory (shared shapes are simply re-uploaded)
    world.traverse(o => {
      o.geometry?.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    scene.remove(world);
    // three.js uploads a shape at most once per frame number. Without a new number, the shared shapes freed above
    // could count as already uploaded, and gates and shops would stay invisible for the whole game.
    renderer.info.render.frame++;
  }
  fx.clear();
  game.monsters?.clear();
  game.player?.dispose();
  for (const d of game.drops) scene.remove(d.mesh);
  game.items.clear();

  world = new THREE.Group();
  scene.add(world);
  game.map = game.mapId === 'mansion' ? buildMansion(world) : buildMap(world);
  buildStations(game.map);
  game.player = createPlayer(scene, camera, ui.hero);
  game.monsters = createMonsters(scene, game.map, fx);
  game.waves = createWaves(game);
  game.rewind = createRewind(game);
  Object.assign(game, { coins: game.economy.start, guns: [], slot: 0, reloading: 0, cooldown: 0, burstLeft: 0, burstWait: 0, wind: 0, windLock: false, windClick: 0, power: { double: 0, instant: 0 }, drops: [], poofs: 0, devRun: false, prompt: '', flowTimer: 0, area: game.map.firstArea || 'square' });
  game.ability?.clear();
  coop?.undressAll();
  game.ability = createAbility(game, ui.hero);
  game.guns = [newGun('acorn')];
  game.player.equip('acorn');
  const start = game.map.start;
  if (start) { game.player.pos.set(start.x, game.map.heightAt(start.x, start.z), start.z); game.player.yaw = start.yaw; }
  world.updateMatrixWorld(true);
  world.traverse(o => { if (o.userData.block && !o.children.length) o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; });
  applyLook(game.map.look || TOWN_LOOK);
  setTrack(game.mapId === 'mansion' ? 'mansion' : 'town');
  game.map.updateFlow(game.player.pos.x, game.player.pos.z);
  game.player.update(0.001, {}, game.map, false);
  warmMap();
}

// Choosing a map builds it right away (it takes a blink) and shows it behind the menu.
const $ = id => document.getElementById(id);
function loadMap(id) {
  game.mapId = id;
  newGame();
  for (const b of document.querySelectorAll('.map')) b.classList.toggle('sel', b.dataset.map === id);
}

function setState(state) {
  game.state = state;
  ui.show(state);
  ui.panel(null);
  stage.show(state === 'menu');
  for (const k in keys) keys[k] = false;
  mouse.fire = mouse.aim = mouse.clicked = false;
  game.wind = 0;
  if (state !== 'playing') {
    if (game.ability?.aiming) game.ability.clear();
    if (state !== 'paused') { game.ability?.clear(); coop?.clearCasts(); }   // the run is over: no rain, turret or decoy stays behind
    if (state === 'menu') fx.clear();   // nothing moves there, so a dome or a puff would hang in the air
    if (document.pointerLockElement) document.exitPointerLock();
    if (state === 'paused' || state === 'menu') suspendAudio();
  }
}
const lock = () => canvas.requestPointerLock?.()?.catch?.(() => {});

function play() {
  initAudio();
  setState('playing');
  lock();
}

function earn(n) { game.coins += Math.round(n * (game.power.double > 0 ? 2 : 1)); }

const MARKED = 1.1;   // how much more every player's shots hurt a monster that the Shadow Dash decoy marked

// quiet hits come from lingering abilities: no hit coins, sounds or numbers
// `claimed` is a hit a guest already scaled with damageScale before sending it to the host
// `bullet` is a direct gun bullet (not splash, chain, abilities or items): during Madame Mirage's glare it bounces back
game.hitMonster = (m, dmg, cap, quiet, gun, claimed, bullet) => {
  if (!game.monsters.list.includes(m) || (m.hidden && !gun?.drill)) return;
  m.hidden = false;
  let scale = 1;
  if (!claimed) {
    scale = damageScale(m, game.player.pos);
    const glare = m.kind === 'mirage' && m.state === 'glare';   // synced state, so this works on whichever client fired
    if (glare && bullet) hurt(Math.min(REFLECT_CAP, dmg * GLARE_BACK));   // the shooter, here, takes it
    dmg *= scale;
    const { info, pos } = game.player;   // Arrowleaf's bonus: only ever the shooter's own, a claimed hit already has it
    if (info.far && Math.hypot(m.pos.x - pos.x, m.pos.z - pos.z) > 12) dmg *= info.far;
    if (scale < 1 && !quiet) {
      fx.burst(m.bodyPos(), [0xffffff, 0xcfe4ff, 0xffe070], glare ? 10 : 6, 4, 0.1);
      if (glare) sfx.ping(); else sfx.tink();   // armour: tink; glare: a glassy ping
    }
  }
  const pay = !m.fake && scale > 0;   // hit coins: not for clones or for a glare that did nothing
  const marked = gun && m.mark > 0 ? MARKED : 1;   // the host adds it for guests: a claimed hit comes without
  if (coop.guest()) {
    if (!quiet) { ui.hit(cap); sfx.hit(); if (pay) earn(game.economy.hit); fx.number(m.headPos(), Math.round(dmg * marked), cap); }
    coop.claim(m, game.power.instant > 0 && !m.boss ? 1e9 : dmg, cap, gun, m.netPush);
    m.netPush = null;
    return;
  }
  dmg *= marked;
  m.by = game.credit || null;
  if (!quiet) { ui.hit(cap); sfx.hit(); if (pay) earn(game.economy.hit); }
  if (game.power.instant > 0 && !m.boss) dmg = 1e9;
  // grumpy Stumplings wear bark armour: aim for the sprout
  if (gun && !gun.drill && !cap && m.grumpy && m.kind === 'stump') dmg *= 0.2;
  const at = game.monsters.roomSpot(m);
  if (!quiet) fx.number(m.headPos(), dmg > 9999 ? 'POOF' : Math.round(dmg), cap);
  const eco = game.economy, hp = m.hp, gone = game.monsters.damage(m, dmg);
  if (eco.split) { const who = m.by || 'host'; m.dealt ||= {}; m.dealt[who] = (m.dealt[who] || 0) + hp - Math.max(0, m.hp); }   // only health it really lost
  if (gone) {
    if (m.fake) return;   // a clone: no count, no coins, no drop
    game.poofs++;
    const reward = defeatCoins(eco, m), bonus = cap ? eco.headshot : 0, loot = m.loot || 0;
    if (eco.split) shareOut(m, reward, bonus, loot);
    else if (m.by) coop.tellKill(m, reward + bonus + loot);
    else { earn(reward + bonus); game.coins += loot; }
    sfx.coin();
    if (m.boss || Math.random() < 0.03) drop(at);
    else if (Math.random() < 0.02) drop(at, game.items.roll());
  }
};

// everyone who hurt it gets a share; the headshot bonus and stolen coins go to the last hit. Players who left get nothing.
function shareOut(m, reward, bonus, loot) {
  const last = m.by || 'host', dealt = {};
  for (const id in m.dealt) if (id === 'host' || coop.mates.has(id)) dealt[id] = m.dealt[id];
  const parts = splitCoins(reward, dealt, last);
  parts[last] += bonus;
  for (const id in parts) {
    if (id === 'host') earn(parts[id]);
    else if (id === last) coop.tellKill(m, parts[id], loot);
    else if (parts[id]) coop.tellShare(id, parts[id]);
  }
  if (last === 'host') game.coins += loot;
}

const SWAP_REACH = 1.8;   // a little more than walking over it
const dropTags = {};   // one label picture per kind of drop, shared by all of them
function dropMesh(type) {
  const info = ITEMS[type] || POWERUPS[type], mesh = new THREE.Group();
  dropShape(mesh, type, info.color, !!ITEMS[type]);
  const tag = new THREE.Sprite(dropTags[type] ||= label(info.name).material);
  tag.scale.set(2.6, 0.5, 1);
  tag.position.y = 0.9;
  mesh.add(tag);
  return mesh;
}
// spins, and blinks when it is about to go
function animateDrop(mesh, life, dt) {
  mesh.rotation.y += dt * 2;
  mesh.visible = life > 5 || (life * 5 % 1) > 0.3;
}
function rollPower() {
  const kinds = Object.keys(POWERUPS);
  let r = Math.random() * kinds.reduce((s, k) => s + POWERUPS[k].weight, 0);
  for (const k of kinds) if ((r -= POWERUPS[k].weight) < 0) return k;
  return kinds[0];
}
function drop(at, item) {
  const type = item || rollPower();
  const mesh = dropMesh(type);
  mesh.position.set(at.x, 1 + (at.y || 0), at.z);
  scene.add(mesh);
  game.drops.push({ type, mesh, life: item ? 25 : 20, item: !!item });
}

// an item for me: the one I hold goes to the floor
function takeItem(kind) {
  const held = game.items.waking > 0 ? null : game.items.held;   // a feather on its way to a teammate is as good as used
  if (held && coop.guest()) coop.tellToss(held);
  else if (held) drop(game.player.pos, held);
  game.items.give(kind);
}
// the nearest item on the floor in reach of `pos`, other than the kind in hand; of one kind only, if given
function floorItem(pos, held, only) {
  const far = d => Math.hypot(d.mesh.position.x - pos.x, d.mesh.position.z - pos.z);
  const list = coop.guest() ? coop.floor() : game.drops;
  return list.filter(d => ITEMS[d.type] && d.type !== held && (!only || d.type === only) && far(d) < SWAP_REACH && Math.abs(d.mesh.position.y - 1 - pos.y) < 2).sort((a, b) => far(a) - far(b))[0];
}
// the host gives it to whoever asked first
function swapItem(d, mate) {
  scene.remove(d.mesh);
  game.drops = game.drops.filter(x => x !== d);
  if (!mate) return takeItem(d.type);
  mate.item = d.type;   // so that the one they put down stays on the floor
  coop.giveItem(mate.id, d.type);
}

function applyPower(type) {
  const u = POWERUPS[type];
  if (type === 'ammo') for (const g of game.guns) { g.ammo = g.reserve; g.clip = g.mag; }
  else game.power[type] = u.time;
  ui.message(u.name + '!');
  sfx.buy();
}

function updateDrops(dt) {
  game.drops = game.drops.filter(d => {
    d.life -= dt;
    animateDrop(d.mesh, d.life, dt);
    const players = coop.host() ? coop.players() : [game.player];
    const close = x => !x.down && Math.hypot(d.mesh.position.x - x.pos.x, d.mesh.position.z - x.pos.z) < 1.3;
    let near = false;
    if (d.item) {
      // items are personal: the first awake player in reach with empty hands takes it
      const who = players.find(x => close(x) && !(x === game.player ? game.items.held : x.item));
      if (who === game.player) game.items.give(d.type);
      else if (who) { who.item = d.type; coop.giveItem(who.id, d.type); }
      near = !!who;
    } else if ((near = players.some(close))) { applyPower(d.type); coop.event({ t: 'power', type: d.type }); }
    if (near || d.life <= 0) { scene.remove(d.mesh); return false; }
    return true;
  });
}

function give(id) {
  const gun = newGun(id);
  if (game.guns.length < 2) { game.guns.push(gun); game.slot = game.guns.length - 1; }
  else game.guns[game.slot] = gun;
  game.reloading = 0;
  game.wind = 0;
  game.burstLeft = 0;
  game.player.equip(id);
}
function swap(slot) {
  if (slot === game.slot || !game.guns[slot]) return;
  game.slot = slot;
  game.reloading = 0;
  game.wind = 0;
  game.burstLeft = 0;
  game.cooldown = 0.3;
  game.player.equip(game.guns[slot].id);
}
function reload() {
  const g = game.guns[game.slot];
  if (game.reloading > 0 || g.clip >= g.mag || g.ammo <= 0) return;
  game.wind = 0;
  game.reloading = game.reloadTotal = g.reload * (game.player.perks.quick ? 0.6 : 1);
  sfx.reload();
}
function pay(cost) {
  if (game.coins < cost) { sfx.no(); ui.message('Not enough coins', 1.2); return false; }
  game.coins -= cost;
  sfx.buy();
  return true;
}

// the thing E would act on right now
function nearby() {
  const { map, player, guns } = game;
  const p = player.pos;
  for (const g of map.gates) {
    if (g.open || g.sealed) continue;
    const dx = Math.max(g.x0 - p.x, 0, p.x - g.x1), dz = Math.max(g.z0 - p.z, 0, p.z - g.z1);
    if (Math.hypot(dx, dz) < 2) return {
      text: `[E] Open the ${g.name} gate (${g.cost})`,
      act: () => { if (pay(g.cost)) { map.openGate(g); coop.tellGate(map.gates.indexOf(g)); ui.message(`${g.name} is open!`); } },
    };
  }
  for (const s of map.stations) {
    if (Math.hypot(s.x - p.x, s.z - p.z) > 2.6) continue;
    if (s.type === 'gun') {
      const owned = guns.find(g => g.id === s.gun);
      const refill = game.economy.refill(s.gun, s.cost);
      if (owned) return { text: `[E] ${owned.name} ammo (${refill})`, act: () => { if (owned.ammo >= owned.reserve) ui.message('Ammo already full', 1.2); else if (pay(refill)) owned.ammo = owned.reserve; } };
      return { text: `[E] Buy ${GUNS[s.gun].name} (${s.cost})`, act: () => { if (pay(s.cost)) give(s.gun); } };
    }
    if (s.type === 'chest') return game.chests.prompt(s);
    if (player.perks[s.perk]) return { text: 'Already enjoyed', act: () => {} };
    return {
      text: `[E] ${s.name} (${s.cost})`,
      act: () => {
        if (!pay(s.cost)) return;
        player.perks[s.perk] = true;
        if (s.perk === 'hearty') { player.maxHp += 50; player.hp = player.maxHp; }
      },
    };
  }
  // hands full: E swaps with an item on the floor, unless it is needed to wake a teammate (see coop.update)
  const held = game.items.held, floor = held && !coop.sleepy() && floorItem(p, held);
  if (floor) return {
    text: `[E] Swap ${ITEMS[held].name} for ${ITEMS[floor.type].name}`,
    act: () => { if (coop.guest()) coop.askSwap(floor.type); else swapItem(floor); },
  };
  for (const s of map.spawns) {
    if (s.boards >= 4 || Math.hypot(s.x - p.x, s.z - p.z) > 2.8) continue;
    return { text: `[E] Repair the boards (+${game.economy.board})`, act: () => { if (game.repairWait > 0) return; game.repairWait = 0.6; map.setBoards(s, s.boards + 1); s.timer = 0; earn(game.economy.board); sfx.hit(); coop.tellRepair(map.spawns.indexOf(s)); } };
  }
  return null;
}

function step(dt) {
  if (game.state !== 'playing' && !(coop.on() && !coop.lobby && game.state === 'paused')) return;
  const { player, map, monsters, waves } = game;
  const active = !player.down;
  const reloadProgress = game.reloading > 0 ? 1 - game.reloading / game.reloadTotal : 0;
  player.update(dt, active && !game.rewind.active() ? keys : {}, map, active && mouse.aim, reloadProgress);
  if (player.down) { player.hp = 0; player.sleep(dt); }
  if (!player.down && map.hazard?.(player, dt)) { player.shake = Math.max(player.shake || 0, 0.5); sfx.bong(); }

  game.flowTimer -= dt;
  game.ability.update(dt);
  game.items.update(dt);
  player.lure = game.ability.lure || game.items.lure;
  // one path map per player
  const players = coop.host() ? coop.players() : [player];
  if (game.flowTimer <= 0 && !coop.guest()) {
    for (const p of players) {
      p.flow ||= new Int16Array(map.flow.length);
      map.flow = p.flow;
      const goal = p.lure || p.pos;
      map.updateFlow(goal.x, goal.z);
    }
    game.flowTimer = 0.25;
  }

  game.repairWait = Math.max(0, (game.repairWait || 0) - dt);
  for (const k in game.power) game.power[k] = Math.max(0, game.power[k] - dt);

  const gun = game.guns[game.slot], full = game.ability.handsFull();
  if (full) mouse.clicked = false;
  game.cooldown = Math.max(-dt, game.cooldown - dt);
  if (game.reloading > 0) {
    game.reloading -= dt;
    if (game.reloading <= 0) {
      const n = Math.min(gun.mag - gun.clip, gun.ammo);
      gun.clip += n;
      gun.ammo -= n;
    }
  }
  const shoot = charge => {
    gun.clip--;
    game.cooldown += gun.rate + (gun.burst ? (gun.burst - 1) * gun.burstGap : 0);   // a burst's rate is counted from its last bullet
    player.hero.root.updateMatrixWorld(true);
    fire(game, gun, charge);
    player.pitch = Math.min(1, player.pitch + gun.kick * (1 - player.aim * 0.5));
    if (gun.burst) { game.burstLeft = Math.min(gun.burst - 1, gun.clip); game.burstWait = gun.burstGap; }
  };
  // the rest of a burst: each bullet is a normal shot costing 1 ammo; going down, reloading or switching guns cancels it
  if (game.burstLeft > 0) {
    if (!active || game.reloading > 0 || !gun.burst || gun.clip <= 0) game.burstLeft = 0;
    else {
      game.burstWait -= dt;
      if (game.burstWait <= 0) {
        game.burstWait += gun.burstGap;
        game.burstLeft--;
        gun.clip--;
        player.hero.root.updateMatrixWorld(true);
        fire(game, gun, 0);
        player.pitch = Math.min(1, player.pitch + gun.kick * (1 - player.aim * 0.5));
      }
    }
  }
  if (gun.windup) {
    // wind-up guns: hold to wind, release to fire, or it fires itself at full wind (then let go before winding again)
    if (!mouse.fire) game.windLock = false;
    const ready = active && game.reloading <= 0 && !player.sprint && !full;
    if (!ready) game.wind = 0;   // sprinting, reloading or going down lets the spring go
    else if (mouse.fire && !game.windLock && game.cooldown <= 0) {
      if (gun.clip > 0) {
        game.wind = Math.min(gun.windup, game.wind + dt);
        game.windClick -= dt;
        if (game.windClick <= 0) { sfx.ratchet(game.wind / gun.windup); game.windClick = 0.13 - 0.08 * game.wind / gun.windup; }
        if (game.wind >= gun.windup) { shoot(1); game.wind = 0; game.windLock = true; }
      } else if (gun.ammo > 0) reload();
      else if (mouse.clicked) { sfx.no(); game.cooldown = 0.3; ui.message('Out of ammo', 1); }
    } else if (game.wind > 0 && !mouse.fire) { shoot(game.wind / gun.windup); game.wind = 0; }
    mouse.clicked = false;
  } else game.wind = 0;
  // the brass key turns while you wind
  const key = player.gunMesh?.userData.key;
  if (key) key.rotation.z += dt * (game.wind > 0 ? 6 + 10 * game.wind / (gun.windup || 1) : 0);
  const trigger = gun.auto ? mouse.fire : mouse.clicked;
  if (!gun.windup && trigger && active && !full && game.cooldown <= 0 && game.reloading <= 0 && !player.sprint) {
    mouse.clicked = false;
    if (gun.clip > 0) {
      shoot(0);
    } else if (gun.ammo > 0) reload();
    else { sfx.no(); game.cooldown = 0.3; ui.message('Out of ammo', 1); }
  }
  if (gun.clip === 0 && gun.ammo > 0 && game.reloading <= 0) reload();

  if (coop.guest()) monsters.follow(dt, player.pos);
  else {
    const fighting = waves.active;
    map.flow = player.flow;
    waves.update(dt);
    if (fighting && !waves.active) {
      player.cheer();
      if (player.down) revive();
      coop.mates.forEach(x => coop.wake(x.id));
      if (waves.wave >= 10 && map.reveal()) { ui.message(map.revealText || 'The trees past the Old Mill are parting…', 5); coop.event({ t: 'reveal' }); }
    }
    monsters.update(dt, players, (who, dmg, chill, push, steal, fx, from) => {
      if (from && dmg && (who.perks?.fizz || who.fizz) && !(who === player && (game.ability.shield || player.prank?.fx === 'honey'))) {   // Rubber Band Fizz
        const at = game.monsters.fizzHit(from, who);
        if (at) {
          if (who === player) sfx.twang();
          coop.event({ t: 'fizz', id: from.id, who: who === player ? 'host' : who.id, at });
        }
      }
      if (who === player) return hurt(dmg, chill, push, steal, fx);
      coop.hurt(who, dmg, chill, push, steal, fx);
      return steal || 0;
    });
  }
  monsters.shock.update(dt, player, hurt, coop.guest() ? null : players.filter(p => !p.down), monsters.list);
  game.rewind.update(dt);
  updateDrops(dt);
  game.chests.update(dt);
  fx.update(dt);
  game.looks.show(player.hero.root, player.down ? null : player.prank?.fx, dt);

  const near = active ? nearby() : null;
  game.prompt = player.down ? 'You are sleepy. A teammate can wake you.' : near?.text;
  coop.update(dt);

  const p = player.pos;
  const area = (map.areaAt || areaAt)(p.x, p.z) || game.area;
  if (area !== game.area) { game.area = area; ui.message((map.areaNames || AREA_NAMES).find(a => a[0] === area)[1], 1.8); }

  ui.update(dt, game);

  if (player.hp <= 0 && !player.down) {
    if (coop.on()) { player.down = true; game.ability.clear(); sfx.sleepy(); }
    else gameOver(waves.wave);
  }
  // the run ends when everyone is asleep
  if (coop.host() && coop.allDown()) { coop.event({ t: 'over', wave: waves.wave }); gameOver(waves.wave); }
}

// shootable monster shots (homing planes and the like): the host applies it, a guest asks the host to
// shove a monster along the ground (a wind-up shot); bosses and flyers stand firm. A guest only sends it: the host moves the monster.
// Thornguard's charge is something else: see bulwark.js
game.pushMonster = (m, dx, dz, stun = 0) => {
  if (m.boss || m.airborne || m.fly) return;
  if (stun) m.stun = Math.max(m.stun || 0, stun);
  if (coop.guest()) { const q = m.netPush || (m.netPush = [0, 0]); q[0] += dx; q[1] += dz; return; }
  if (m.out || m.tun || m.entry?.boards > 0) return;   // still on its way through a hole: it stays there
  const n = Math.ceil(Math.hypot(dx, dz) / 0.5);   // small steps so a shove can't skip through a wall
  for (let i = 0; i < n; i++) {
    m.pos.x += dx / n; m.pos.z += dz / n;
    game.map.collide(m.pos, Math.min(m.r, 0.9));
  }
};
// stop a monster for a while; ice: it is frozen (m.ice, sent to everyone, is for the look). The longer stun wins.
game.stunMonster = (m, time, ice) => {
  if (coop.guest()) coop.affect(m, { stun: time, ice });
  m.stun = Math.max(m.stun || 0, time);
  if (ice) m.ice = Math.max(m.ice || 0, time);
};
// the Shadow Dash decoy went off next to it: a short stun, and for `time` seconds everyone's shots hurt it more (m.mark, sent to everyone)
game.markMonster = (m, stun, time) => {
  if (coop.guest()) coop.affect(m, { stun, mark: time });
  m.stun = Math.max(m.stun || 0, stun);
  m.mark = Math.max(m.mark || 0, time);
};
game.shotHit = shot => { if (coop.guest()) coop.claimShot(shot.id); else game.monsters.onShotHit(shot); };

game.hurt = (...args) => hurt(...args);   // for tests (window.game is only exposed with ?debug)
// fx: 'splat' | 'flip' | 'launch' | { swap: [x, y, z] } | { shuffle: [x, y, z] }
function hurt(dmg, chill, push, steal, fx) {
  const { player, ability } = game;
  if (ability.shield || player.safe > 0 || player.down || player.prank?.fx === 'honey') return 0;   // stuck in honey: monsters can't touch you
  if (push) player.knock = { x: push.x * 5, z: push.z * 5, glide: false };   // a quick slide about as long as the push; one jump would skip through gates and walls
  if (steal) {
    const taken = Math.min(steal, game.coins);
    game.coins -= taken;
    if (taken) ui.message(`A Puffbee took ${taken} coins!`, 1.5);
    return taken;
  }
  if (dmg) {
    const had = player.shield > 0;
    player.hurt(dmg);
    if (!had) sfx.hurt(); else if (player.shield > 0) sfx.shieldHit(); else sfx.shieldBreak();
  }
  if (fx) playerEffect(fx);
  if (chill) player.chill = Math.max(player.chill || 0, chill);
  return 0;
}
function playerEffect(fx) {
  const { player, map } = game;
  if (fx === 'splat') { ui.splat(); sfx.splat(); }
  else if (fx === 'flip') player.flip = 2;
  else if (fx === 'launch') { player.vy = 9; player.grounded = false; }
  else if (fx.swap || fx.shuffle) {
    const [x, y, z] = fx.swap || fx.shuffle;
    game.fx.burst(player.pos.clone().setY(player.pos.y + 1), [0xdff4ff, 0xffffff, 0xa8ecff], 18, 5, 0.15);
    player.pos.set(x, y, z);
    map.collide(player.pos, 0.45);
    player.vy = 0;
    player.knock = player.dash = null;
    player.eyeY = player.pos.y;
    player.camK = undefined;
    if (fx.shuffle) { player.safe = Math.max(player.safe || 0, 1); game.flowTimer = 0; }   // a teammate's monsters may be all around
  }
}
// a teammate's shot landed on me: it never hurts, it only changes how I move
function prank(kind, from, dir) {
  const { player, ability } = game, P = PRANKS[kind];
  if (!P || !coop.grief || !coop.on() || player.down || ability.shield) return;
  if (kind === 'slip' && player.prank?.fx === 'slip') { player.prank.t = P.dur; player.immune = IMMUNE; return; }   // soaked again: just restart the timer
  if (player.immune > 0) return;
  player.immune = IMMUNE;
  player.prank = { fx: kind, t: P.dur, dur: P.dur };
  if (P.knock && dir) {
    const n = Math.hypot(dir[0], dir[1]) || 1, k = P.scaled ? Math.min(1, n) : 1;   // scaled: a short direction is a weak shot
    player.knock = { x: dir[0] / n * P.knock * k, z: dir[1] / n * P.knock * k, glide: !!P.glide };
  }
  if (P.hop) player.vy = P.hop * (P.scaled ? Math.min(1, Math.hypot(dir?.[0] || 0, dir?.[1] || 0)) : 1);
  if (kind === 'chill') player.chill = Math.max(player.chill || 0, P.dur);
  player.shake = Math.max(player.shake || 0, P.shake);
  sfx[P.sound]();
  if (P.verb) ui.message(`${coop.nameOf(from)} ${P.verb} you!`, 2);
}
// feather: woken by a Wake-up Feather, so nothing hurts for a moment. Gives true if I was asleep.
const FEATHER_SAFE = 3;
function revive(share, feather) {
  const p = game.player;
  if (!p.down) return false;
  p.down = false;
  p.hp = p.maxHp * (share || 0.5);
  p.stamina = SPRINT.max; p.sprintLock = 0;
  p.sinceHurt = 0;
  p.hero.root.rotation.z = 0;
  p.hero.root.position.y = 0;
  p.hero.model.head.rotation.set(0, 0, 0);
  if (feather) p.safe = FEATHER_SAFE;   // the message comes from items.revived
  else ui.message('You are awake again!', 1.5);
  return true;
}
function gameOver(wave) {
  const best = Math.max(wave, +localStorage.getItem('sporefall.best') || 0);
  if (!game.devRun && !game.monsters.rules.scrub) localStorage.setItem('sporefall.best', best);
  ui.result(wave, game.poofs, best);
  document.getElementById('again').classList.toggle('hidden', coop.guest());
  sfx.sleepy();
  setState('over');
}
let clock = 0;
const menuFocus = new THREE.Vector3();
function render(dt = 0) {
  clock += dt;
  const base = game.map.look || TOWN_LOOK;
  const look = game.map.areaLooks?.[game.area] || base;
  easeLook(look, dt);
  const spot = game.state === 'menu' && stage.at(), focus = spot ? menuFocus.set(spot.x, game.map.heightAt(spot.x, spot.z), spot.z) : game.player.pos;
  sun.target.position.copy(focus);
  sun.position.set(focus.x + 24, 36, focus.z + 14);
  sky.position.copy(camera.position);
  // the sleepy pose and farewells keep playing after the last wave
  if (game.state === 'over') { game.player.sleep(dt); fx.update(dt); }
  const eye = game.state === 'menu' ? camera.position : focus;
  if (game.state !== 'menu') game.map.offWall?.(camera.position);
  game.map.cull(eye, scene.fog.far, camera.position);
  for (const s of game.map.stations) {
    const away = Math.hypot(s.x - eye.x, s.z - eye.z);
    s.mesh.visible = away < scene.fog.far + 3 && !game.map.hides?.(s.x, s.z);   // not when lost in the fog, or behind the mansion's walls
    if (s.shade) s.shade.castShadow = away < 20;   // the shadow of a gun on its counter is too small to see from further off
  }
  dusk += ((look.dusk && focus.z < -80 ? 1 : 0) - dusk) * Math.min(1, dt * 2 || 1);
  scene.fog.color.copy(dayFog).lerp(nightFog, dusk);
  if (scene.background) scene.background.copy(scene.fog.color);
  hemi.intensity = shown.hemi - dusk * 0.6;
  sun.intensity = shown.sun - dusk * 1.5;
  if (look.sky) for (const [material, base] of skyColors) material.color.copy(base).multiply(tint.setRGB(1 - dusk * 0.8, 1 - dusk * 0.8, 1 - dusk * 0.55));
  sky.userData.stars(dusk);
  game.map.animate(clock, game.state === 'paused' ? 0 : dt, focus);
  warmNext();
  renderer.shadowMap.needsUpdate = !(shadowTick++ & 1);
  // three.js moves a skeleton at most once per frame number, and the shadow pass already counts as the next number. Without
  // a new one, the frame after each shadow redraw would show the heroes where they were a frame ago: they shake when strafing.
  renderer.info.render.frame++;
  renderer.render(scene, camera);
  mateNames();
}
Object.assign(game, { step, render, newGame, setState, give, swap, reload, nearby, drop, prankMe: prank });

// secret developer panel: Shift + `
const dev = document.getElementById('dev');
function openDev() {
  // in co-op only the host can use it, from the lobby, so a second tab can join and test
  if (!onLocalhost || coop.guest() || (coop.host() && game.state !== 'menu')) return;
  if (game.state === 'playing') setState('paused');
  document.getElementById('devclass').value = ui.hero;
  document.getElementById('deveconomy').value = game.economy.id;
  dev.classList.toggle('hidden');
}
function startAt() {
  const wave = Math.max(1, Math.min(99, +document.getElementById('devwave').value || 1));
  coop.pick(document.getElementById('devclass').value);
  dev.classList.add('hidden');
  if (!mayStart()) return;
  if (coop.host()) { coop.lobby = true; coop.grief = document.getElementById('devgrief').checked; }
  game.economy = economy(document.getElementById('deveconomy').value);
  loadMap(document.getElementById('devmap').value);
  game.monsters.rules.scrub = false;
  play();
  game.devRun = true;
  game.coins = Math.max(0, +document.getElementById('devcoins').value || 0);
  game.waves.wave = wave - 1;
  game.waves.bossOnly = document.getElementById('devboss').checked;
  game.waves.empty = document.getElementById('devempty').checked;   // the wave stays open with nothing in it
  // past the first ten waves the whole first area is already open (the mansion opens fully for testing)
  if (wave >= 11 || game.map.id === 'mansion') {
    for (const g of game.map.gates) if (!g.sealed && !g.open) game.map.openGate(g);
    game.map.reveal();
  }
  game.map.updateFlow(game.player.pos.x, game.player.pos.z);
  if (coop.host()) coop.start();   // tell the guests only after the dev settings are in
}
for (const h of HEROES) document.getElementById('devclass').add(new Option(h.name, h.id));
for (const id in ECONOMIES) document.getElementById('deveconomy').add(new Option(id, id));
document.getElementById('devstart').onclick = startAt;
document.getElementById('devclose').onclick = () => dev.classList.add('hidden');

addEventListener('keydown', e => {
  const typing = e.target.id === 'code' || e.target.id === 'myname';
  if (e.code === 'Backquote' && e.shiftKey && !typing) { openDev(); return; }
  if (e.code === 'KeyM' && !typing) ui.message(toggleMute() ? 'Sound off' : 'Sound on', 1);
  if (game.state !== 'playing') return;
  if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === 'KeyR') reload();
  if (e.code === 'KeyQ' && !game.rewind.active()) {
    game.ability.use();
    if (game.ability.aiming) { mouse.fire = mouse.clicked = false; game.wind = game.burstLeft = 0; }   // the gun rests: the next click is for the ability
  }
  if (e.code === 'KeyE') nearby()?.act();
  if (e.code === 'KeyF') game.items.use();
  if (onLocalhost && game.devRun && e.code === 'KeyI') { const k = Object.keys(ITEMS); game.items.give(k[(k.indexOf(game.items.held) + 1) % k.length]); }
  if (onLocalhost && game.devRun && e.code === 'Period' && !game.waves.active) game.waves.start();
  if (e.code === 'Digit1') swap(0);
  if (e.code === 'Digit2') swap(1);
  if (e.code === 'KeyP') setState('paused');
  if (debug && !coop.on() && e.code === 'KeyK') game.coins += 5000;
  if (debug && !coop.on() && e.code === 'KeyN') { game.waves.queue = []; game.monsters.clear(); }
  if (debug && !coop.on() && e.code === 'KeyV') game.monsters.spawn('slime', game.player.pos.x, game.player.pos.z - 8, 1, 1);
  const summon = { KeyJ: 'puffbee', KeyL: 'snowdrop', KeyO: 'peekamole', KeyC: 'kingslime' }[e.code];
  if (debug && !coop.on() && summon) game.monsters.spawn(summon, game.player.pos.x, game.player.pos.z - 12, 1, 1);
  if (debug && !coop.on() && e.code === 'KeyB') game.monsters.spawn('king', game.player.pos.x, game.player.pos.z - 10, 1, 1);
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('mousedown', e => {
  if (game.state !== 'playing') return;
  if (!document.pointerLockElement) { lock(); return; }
  if (e.button === 0 && game.ability.aiming) { if (!game.rewind.active()) game.ability.fire(); }   // this click does not fire the gun
  else if (e.button === 0) mouse.fire = mouse.clicked = true;
  if (e.button === 2) mouse.aim = true;
});
addEventListener('mouseup', e => {
  if (e.button === 0) mouse.fire = mouse.clicked = false;
  if (e.button === 2) mouse.aim = false;
});
addEventListener('contextmenu', e => e.preventDefault());
// the wheel cycles your weapons; the short pause stops one trackpad swipe flipping back and forth
let wheelWait = 0;
addEventListener('wheel', e => {
  if (game.state !== 'playing' || game.player.down || !e.deltaY || e.timeStamp < wheelWait) return;
  const count = game.guns.length;
  if (count < 2) return;
  wheelWait = e.timeStamp + 250;
  swap((game.slot + (e.deltaY > 0 ? 1 : count - 1)) % count);
}, { passive: true });
addEventListener('mousemove', e => {
  if (game.state !== 'playing' || !document.pointerLockElement) return;
  const s = 0.0024 * (mouse.aim ? 0.6 : 1);
  game.player.yaw -= e.movementX * s;
  game.player.pitch = Math.max(-1.1, Math.min(0.9, game.player.pitch - e.movementY * s));
});
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && game.state === 'playing') setState('paused'); });
addEventListener('blur', () => { if (game.state === 'playing' && !coop.on()) setState('paused'); });

const note = (text, bad) => { $('netnote').textContent = text; $('netnote').classList.toggle('bad', !!bad); };
// back from a game: a fresh village behind the menu, without what was left of the game
function toMenu() {
  const played = game.state !== 'menu';
  setState('menu');
  if (played) newGame();
  lobby();
}
function lobby() {
  const inRoom = coop.on();
  const clashes = coop.clashes();
  ui.cards(coop.others, inRoom, clashes);
  ui.players(coop.seats, coop.myId(), clashes);
  $('start').disabled = coop.host() && clashes.length > 0;
  $('waiting').textContent = clashes.length ? 'The host can start once the heroes differ…' : 'Waiting for the host to start…';
  $('waiting').classList.toggle('hidden', !coop.guest());
  $('joinrow').classList.toggle('hidden', inRoom);
  $('host').classList.toggle('hidden', inRoom);
  $('leave').classList.toggle('hidden', !inRoom);
  $('griefrow').classList.toggle('hidden', !coop.host());
  $('scrubrow').classList.toggle('hidden', coop.guest());   // guests follow the host's setting
  $('start').classList.toggle('hidden', coop.guest());
  $('maps').classList.toggle('hidden', coop.guest());   // the host picks the map
  $('start').firstElementChild.textContent = coop.host() ? (coop.lobby ? 'Start co-op' : 'Restart co-op') : 'Play solo';
  $('room').classList.toggle('hidden', !inRoom);
  if ($('roomcode').textContent !== coop.code) { $('roomcode').textContent = coop.code; copied(''); }
  $('roomcount').textContent = `Room code · ${Math.max(1, Object.keys(coop.seats).length)} of ${MAX_PLAYERS} players`;
  if (inRoom) note(coop.why);
  ui.lists();
}
// no co-op run starts while two players have the same hero; the lobby shows who
function mayStart() {
  if (!coop.host() || !coop.clashes().length) return true;
  if (game.state !== 'menu') $('tomenu').onclick();
  return false;
}
function startRun() {
  if (!mayStart()) return;
  if (coop.host()) { coop.lobby = true; coop.grief = $('grief').checked; }
  game.economy = chosenEconomy();
  loadMap(game.mapId);
  game.monsters.rules.scrub = $('scrub').checked;
  play();
  if (coop.host()) coop.start();
}
const coop = createCoop(game, {
  lobbyChanged: lobby,
  hurt,
  prank,
  revive,
  killReward(coins, at, loot) { game.poofs++; earn(coins); game.coins += loot || 0; sfx.coin(); },
  share(coins) { earn(coins); sfx.coin(); },
  power: applyPower,
  dropMesh,
  animateDrop,
  gotItem: takeItem,
  itemFx: d => game.items.remote(d),
  swap(mate, kind) { const d = ITEMS[kind] && floorItem(mate.want, null, kind); if (d) swapItem(d, mate); },
  tossed: (at, kind) => { if (ITEMS[kind]) drop(at, kind); },
  toMenu,
  over: wave => gameOver(wave),
  closed(reason) { coop.leave(); toMenu(); note(reason, true); },
  guestStart(d) {
    game.economy = economy(d.economy || 'classic');   // the host's
    loadMap(d.map || 'town');
    game.monsters.rules.scrub = !!d.scrub;
    setState('playing');
    initAudio();
    d.gates.forEach((open, i) => { if (open) game.map.openGate(game.map.gates[i]); });
    if (!d.sealed) game.map.reveal();
    ui.message(`${coop.why} Click to take aim`.trim(), 4);
  },
});
game.coop = coop;
ui.pick = coop.pick;
ui.rename = coop.rename;
// share my bullet trails with teammates (trails that arrive from them pass remote = true)
const drawTracer = fx.tracer;
fx.tracer = (a, b, color, remote) => { drawTracer(a, b, color); if (!remote) coop.shot(a, b, color); };
const drawSpray = fx.spray;
fx.spray = (a, b, remote) => { drawSpray(a, b); if (!remote) coop.shot(a, b, -1); };   // color -1 tells teammates to draw a spray
async function connect(action) {
  note('Connecting…');
  try { await action(); lobby(); }
  catch (e) { console.error(e); coop.leave(); lobby(); note(e.message || 'Could not connect.', true); }
}
$('host').onclick = () => connect(() => coop.create());
$('join').onclick = () => { if ($('code').value.trim().length === 5) connect(() => coop.join($('code').value)); else note('Room codes have 5 letters.', true); };
let copiedFor = 0;
function copied(words) {
  clearTimeout(copiedFor);
  $('copycode').classList.toggle('copied', words === 'Copied');
  $('copycode').lastElementChild.textContent = words;
  if (words) copiedFor = setTimeout(copied, 1600, '');
}
$('copycode').onclick = async () => {
  try { await navigator.clipboard.writeText(coop.code); copied('Copied'); }
  catch { getSelection().selectAllChildren($('roomcode')); copied('Could not copy'); }   // not allowed here: at least it is marked
};
$('leave').onclick = () => { coop.leave(); lobby(); note(''); };
$('start').onclick = startRun;
for (const b of document.querySelectorAll('.map')) b.onclick = () => { if (!coop.guest() && b.dataset.map !== game.mapId) loadMap(b.dataset.map); };
$('again').onclick = startRun;
// sound settings and the list of keys, reachable from the menu, and sound from the pause screen
function closePanel() {
  if (!ui.panel()) return;
  ui.panel(null);
  if (game.state === 'paused' || game.state === 'menu') suspendAudio();
}
for (const b of document.querySelectorAll('.soundbtn')) b.onclick = () => {
  initAudio();   // so the music can be heard while adjusting
  ui.panel('sound');
};
$('keysbtn').onclick = () => ui.panel('controls');
for (const slider of document.querySelectorAll('[data-volume]')) {
  const kind = slider.dataset.volume, show = () => { slider.nextElementSibling.textContent = `${slider.value}%`; slider.style.setProperty('--v', `${slider.value}%`); };
  slider.value = Math.round(volumes[kind] * 100);
  show();
  slider.oninput = () => { setVolume(kind, slider.value / 100); show(); };
  if (kind !== 'music') slider.onchange = () => sfx.coin();
}
$('sounddone').onclick = $('keysdone').onclick = closePanel;
addEventListener('keydown', e => { if (e.code === 'Escape') closePanel(); });
// a hidden host tab must keep the world moving; worker timers are not slowed like page timers
const ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' })));
ticker.onmessage = () => { if (document.hidden && coop.host()) step(0.05); };
addEventListener('beforeunload', () => coop.leave());
document.getElementById('resume').onclick = play;
for (const id of ['quit', 'tomenu']) document.getElementById(id).onclick = () => {
  if (coop.guest()) coop.leave();
  if (coop.host()) { coop.lobby = true; coop.event({ t: 'menu' }); }
  toMenu();
};

await Promise.all([loadCharacters(), loadSculpted(), loadProps()]);
ui.heroes();
newGame();
ui.show('menu');
stage.show(true);
lobby();

let frames = 0, since = performance.now(), slow = 0;
function countFrames(now) {
  frames++;
  if (now - since < 500) return;
  const fps = Math.round(frames * 1000 / (now - since));
  document.getElementById('fps').textContent = fps;
  // three slow seconds in a row during play turns shadows off
  slow = game.state === 'playing' && fps < 45 ? slow + 1 : 0;
  if (slow >= 6 && sun.castShadow) { sun.castShadow = false; ui.message('Shadows off to keep things smooth'); }
  frames = 0;
  since = now;
}

let last = performance.now();
renderer.setAnimationLoop(now => {
  countFrames(now);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  try {
    step(dt);
  } catch (error) {
    console.error(error);
    ui.message('Something hiccuped. Press Esc and tell the developer!', 4);
  }
  if (game.state === 'menu') {
    const seated = coop.on() && coop.seats[coop.myId()];
    stage.update(dt, seated ? coop.seats : { me: { hero: ui.hero } }, seated ? coop.myId() : 'me');
  }
  render(dt);
});
if (debug) window.game = game;
window.booted = true;   // see the load-failure screen in index.html
$('loadfail').classList.add('hidden');
