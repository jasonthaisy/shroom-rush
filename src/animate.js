import * as THREE from '../vendor/three.module.js';
import { FUNHOUSE_MODELS } from './funhouse-models.js';
import { funhouseAnimate } from './funhouse.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- monsters ----------
function eyes(rig, closed, height = 1) {
  for (const e of rig.eyes.open) { e.visible = !closed; e.scale.y = height; }
  for (const e of rig.eyes.shut) e.visible = closed;
}
function squeeze(rig) {
  for (const e of [...rig.eyes.open, ...rig.eyes.shut, ...rig.eyes.lips]) e.visible = false;
  for (const e of rig.eyes.ko) e.visible = true;
}

export function animateMonster(m, dt, look) {
  const rig = m.model, body = rig.body;
  m.born += dt;
  m.cool = Math.max(m.cool, -1);
  const heavy = m.kind === 'stump' || m.kind === 'king' || m.kind === 'kingslime' || m.kind === 'tintock' || m.kind === 'gumball' || m.kind === 'ticktock' || m.kind === 'mirage' || m.kind === 'mirageclone';
  const trot = m.kind === 'piglet';
  const rate = heavy || m.kind === 'slime' ? 4.5 : trot ? 8 : 6.5;
  const phase = (m.age * rate) % Math.PI;          // one hop per half turn
  const lift = Math.sin(phase);
  const height = heavy ? 0.12 : trot ? 0.2 : 0.42;
  // squash on landing, stretch on the way up
  const land = Math.pow(1 - lift, 4);
  let sy = 1 + lift * 0.1 - land * 0.2 - m.squash * 0.25;
  body.position.y = lift * height;
  if (m.kind === 'jelly') {                         // the real hop does the work: stretch up, squash on landing
    const up = m.hopY > 0.15;
    if (m.wasUp && !up) m.landT = 0.12;
    m.wasUp = up;
    m.landT = Math.max(0, (m.landT || 0) - dt);
    body.position.y = 0;
    sy = up ? 1.15 : m.landT > 0 ? 0.78 : 1 - m.squash * 0.25;
  }
  body.rotation.set(0, 0, Math.sin(m.age * rate) * (heavy ? 0.12 : 0.05));

  if (m.state === 'charge') {                       // king winding up his stomp
    const k = 1 - m.stateT / 1.3;
    body.position.y = k < 0.3 ? 0 : Math.sin((k - 0.3) / 0.7 * Math.PI) * 1.2;
    sy = k < 0.3 ? 1 - k : 1.15;
  }
  if (m.cool > 0.8) body.rotation.x = Math.sin((1.1 - m.cool) / 0.3 * Math.PI) * 0.45;   // playful bonk
  if (m.fly) {                                      // hovering, wings a blur
    body.position.y = Math.sin(m.age * 5) * 0.12;
    sy = 1 - m.squash * 0.2;
  }
  if (m.state === 'crouch') sy = 0.62 + Math.sin(m.age * 40) * 0.03;
  if (m.airborne) { sy = 1.2; body.position.y = 0; }
  body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
  rig.wings?.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * (0.35 + Math.sin(m.age * 42) * 0.55));
  if (rig.mound) {                                  // digging, tunnelling and popping up
    const dig = m.state === 'dig' ? 1 - m.stateT / 0.5 : 0;
    body.position.y -= dig * 1.1;
    body.visible = !m.hidden;
    for (const f of rig.feet) f.visible = !m.hidden;
    rig.mound.visible = m.hidden || dig > 0;
    const shake = m.state === 'rise' ? Math.sin(m.age * 45) * 0.12 : 0;
    rig.mound.position.x = shake;
    rig.mound.scale.setScalar(m.state === 'rise' ? 1.3 : 1);
  }
  if (m.type.includes('slime')) {                 // extra jelly wobble
    const w = Math.sin(m.age * 9) * 0.06;
    body.scale.x *= 1 + w;
    body.scale.z *= 1 - w;
  }

  // pop into the world with a little overshoot
  const k = clamp(m.born / 0.45, 0, 1);
  rig.root.scale.setScalar(rig.scale * (1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2));

  if (rig.cap) {                                    // caps and sprouts trail behind the hop
    const lag = Math.sin(phase - 0.7);
    rig.cap.scale.set(1 + land * 0.12, 1 - land * 0.14 + Math.max(0, lag) * 0.06, 1 + land * 0.12);
    rig.cap.rotation.z = Math.sin(m.age * rate - 0.8) * 0.09;
  }
  rig.ears.forEach((e, i) => {
    const s = i % 2 ? 1 : -1;
    e.rotation.z = -s * (0.15 + land * 0.55 - lift * 0.1);
    e.rotation.x = Math.sin(phase - 0.9) * 0.3;
  });
  rig.feet.forEach((f, i) => {
    f.userData.y ??= f.position.y;
    const step = Math.sin(m.age * rate + (i % 2 ? Math.PI : 0));
    f.position.y = f.userData.y + (trot || heavy ? Math.max(0, step) * 0.16 : lift * height * 0.75);
    f.rotation.x = trot || heavy ? step * 0.4 : lift * 0.35;
    if (m.state === 'charge') {                     // the stomp: feet leave the ground with him, toes dangling
      f.position.y = f.userData.y + body.position.y;
      f.rotation.x = body.position.y * 0.35;
    }
  });
  rig.arms.forEach((a, i) => a.rotation.z = (i % 2 ? 1 : -1) * (0.35 + Math.sin(m.age * rate + i * Math.PI) * 0.45));
  if (rig.tail) rig.tail.rotation.y = Math.sin(m.age * 11) * 0.5;

  // blink now and then; squeeze shut happily when bumped
  m.blink -= dt;
  if (m.blink < -0.14) m.blink = 1.5 + Math.random() * 3.5;
  eyes(rig, m.squash > 0.55, m.blink < 0 ? 0.12 : 1);
  rig.root.rotation.y = Math.atan2(look.x - m.pos.x, look.z - m.pos.z);
  if (FUNHOUSE_MODELS.has(m.kind)) funhouseAnimate(m, dt, look);
}

// Goodbye: a >w< face held towards the player, then a spinning poof.
// glide: shot while it was sliding, so it slides on
export function farewell(fx, m, at, time = 0.9, glide) {
  const rig = m.model, start = rig.root.rotation.y, from = m.pos.clone();
  squeeze(rig);
  rig.root.scale.setScalar(rig.scale);
  fx.play(rig.root, time, (it, dt) => {
    glide?.(dt);
    const t = 1 - it.life / it.max;
    const hop = Math.sin(Math.min(1, t / 0.7) * Math.PI);
    rig.body.position.y = hop * 0.55;
    for (const f of rig.feet) f.position.y = (f.userData.y ??= f.position.y) + hop * 0.55;
    const sy = t < 0.14 ? 1 - Math.sin(t / 0.14 * Math.PI) * 0.35 : 1 + hop * 0.08;
    rig.body.scale.set(2 - sy, sy, 2 - sy);
    rig.body.rotation.set(0, 0, Math.sin(t * 30) * 0.08);
    const end = Math.max(0, (t - 0.72) / 0.28);
    rig.root.rotation.y = start + end * end * 8;
    rig.root.scale.setScalar(rig.scale * Math.max(0.05, 1 - end));
  }, () => fx.poof(at.clone().add(m.pos).sub(from).add(V(0, 0.5, 0)), m.color, !!m.boss));
}

