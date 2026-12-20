// The grumpy >:3 variants that arrive ten waves after their originals.
import * as THREE from '../vendor/three.module.js';
import { part } from './models.js';
import { sfx } from './audio.js';

export const DEBUT = { 'g-puffcap': 11, 'g-bramble': 12, 'g-piglet': 12, 'g-jelly': 13, 'g-stump': 14, 'g-king': 15, 'g-slime': 16, 'g-puffbee': 17, 'g-snowdrop': 18, 'g-peekamole': 19, 'g-kingslime': 20 };
export const NAMES = { 'g-puffcap': 'Puffcaps', 'g-bramble': 'Bramblecaps and Snuffles', 'g-piglet': 'Bramblecaps and Snuffles', 'g-jelly': 'Jellybuns', 'g-stump': 'Stumplings', 'g-king': 'King Truffle', 'g-slime': 'Big Slimes', 'g-puffbee': 'Puffbees', 'g-snowdrop': 'Snowdrops', 'g-peekamole': 'Peekamoles', 'g-kingslime': 'King Slime' };

export function addGrumpTypes(TYPES) {
  const tint = new THREE.Color(), shade = new THREE.Color(0xa890c8);
  for (const base of Object.keys(TYPES)) {
    const t = TYPES[base];
    TYPES[`g-${base}`] = { ...t, base, grumpy: true, hp: t.hp * 2, speed: t.speed * 1.15, coins: Math.round(t.coins * 1.5), color: tint.setHex(t.color).multiply(shade).getHex() };
  }
}

// New tricks. `w` is the small toolbox the monster system hands over.
export function grumpyTrick(m, dt, player, dist, onHit, w) {
  let speed = 1;
  m.trick = (m.trick ?? 2 + Math.random() * 2) - dt;
  const ready = m.trick <= 0 && !m.stun && !m.hidden;
  const toward = () => new THREE.Vector3(player.pos.x - m.pos.x, 0, player.pos.z - m.pos.z).normalize();

  if (m.kind === 'bramble' && ready && dist < 11) {
    m.trick = 4;
    m.squash = 1;
    for (let i = 0; i < 10; i++) w.thorn(m.pos, i / 10 * 6.283, m.dmg * 0.6);
  }
  if (m.kind === 'piglet') {
    if (ready && dist > 3 && dist < 11 && w.clearLine(m.pos, player.pos)) { m.trick = 4.5; m.rush = 0.8; m.aim = toward(); }
    if (m.rush > 0) {
      m.rush -= dt;
      m.pos.x += m.aim.x * 11 * dt;
      m.pos.z += m.aim.z * 11 * dt;
      speed = 0;
      if (dist < m.r + 0.7 && !m.shoved) { m.shoved = true; onHit(m.dmg, 0, m.aim.clone().multiplyScalar(4)); }
    } else m.shoved = false;
  }
  // hops sideways when shot
  if (m.kind === 'jelly' && ready && m.squash > 0.7) {
    m.trick = 2.2;
    const side = toward(), flip = Math.random() < 0.5 ? 3 : -3;
    w.fx.burst(m.pos.clone().setY(m.pos.y + 0.3), [m.color, 0xffffff], 8, 3, 0.15);
    m.pos.x += side.z * flip;
    m.pos.z -= side.x * flip;
  }
  if (m.kind === 'snowdrop' && ready && m.squash > 0.5) { m.trick = 8; w.snowWall(m.pos, toward()); }
  // two medium halves join back together if both survive
  if (m.kind === 'slimemid' && m.twin) {
    m.merge = (m.merge ?? 8) - dt;
    if (m.merge <= 0 && w.list.includes(m.twin)) w.rejoin(m, m.twin);
  }
  // King Slime pulls you in between splashes
  if (m.kind === 'kingslime' && m.state === 'walk') {
    if (ready && dist < 16) { m.trick = 9; m.gulp = 2.5; sfx.no(); }
    if (m.gulp > 0) {
      m.gulp -= dt;
      speed = 0;
      m.squash = 0.5 + Math.sin(m.gulp * 20) * 0.3;
      if (dist > 3) onHit(0, 0, toward().multiplyScalar(-4.5 * dt));
      w.fx.burst(player.pos.clone().setY(1).lerp(m.pos.clone().setY(1.5), Math.random()), [0xb8ffe0], 1, 1, 0.2);
    }
  }
  return speed;
}

export function snowWallMesh(at, dir) {
  const g = new THREE.Group();
  g.position.set(at.x + dir.x * 1.4, at.y || 0, at.z + dir.z * 1.4);   // at.y is the floor it stands on
  g.rotation.y = Math.atan2(dir.x, dir.z);
  const spots = [];
  for (const x of [-1, 0, 1]) {
    part(g, 'round', 0xf4f8ff, 1.3, 1.6, 0.7, x, 0.7, 0);
    spots.push(new THREE.Vector3(x, 0.8, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y).add(g.position));
  }
  return { mesh: g, spots, life: 5 };
}
