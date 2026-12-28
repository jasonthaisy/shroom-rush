import * as THREE from '../vendor/three.module.js';
import { mat } from './models.js';
import { simpleBits, bitLook, flashMesh, tracerMesh, dropletMesh, cloudMesh, poofStar, discard } from './effects.js';

const CRUMBS = new Set([0x8a5a30, 0x6a4426, 0xc8c0a8, 0xd8c8a0, 0xc8b080, 0xe8dcc0, 0xbfe8ff]);   // earth, dust and foam: a burst with one of these has no stars

// floorAt: the height of the floor at a spot, where bits bounce
export function createFx(scene, floorAt) {
  let items = [];
  const MAX = 700, bits = simpleBits.map(g => { const m = new THREE.InstancedMesh(g, mat(0xffffff), MAX); m.frustumCulled = false; m.count = 0; m.setColorAt(0, new THREE.Color()); scene.add(m); return { m, list: [] }; });
  const d = new THREE.Object3D(), tint = new THREE.Color();
  let painted = false;
  // the sculpted shapes arrive after this is made, so put them on at the start of a game
  function dress() {
    bits.forEach(({ m }, k) => Object.assign(m, bitLook(k)));
    painted = !!bitLook(0);
  }
  function moveBits(dt) {
    for (const { m, list } of bits) {
      let n = 0;
      for (const p of list) {
        if ((p.life -= dt) <= 0) continue;
        p.vy -= (p.g || 12) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 8;
        if (p.y < p.low) { p.y = p.low; p.vy *= -0.4; p.vx *= 0.8; p.vz *= 0.8; }
        d.position.set(p.x, p.y, p.z); d.rotation.x = p.r; d.scale.setScalar(p.s * Math.min(1, p.life * (p.g ? 12 : 3))); d.updateMatrix();
        m.setMatrixAt(n, d.matrix); m.setColorAt(n, tint.setHex(p.c)); list[n++] = p;
      }
      list.length = m.count = n;
      if (n) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  }
  const add = (mesh, life, update) => {
    scene.add(mesh);
    items.push({ mesh, life, max: life, update });
    return mesh;
  };
  const burst = (pos, colors, count, speed = 5, size = 0.18) => {
    const round = painted && colors.some(c => CRUMBS.has(c));
    const floor = floorAt(pos.x, pos.z), low = floor > pos.y ? -Infinity : floor + 0.05;   // inside a wall there is no floor to land on
    for (let k = 0; k < count; k++) {
      const { list } = bits[k % 2 && !(round && bits[1].list.length < MAX) ? 0 : 1];
      if (list.length >= MAX) return;
      const f = speed * 1.6;
      list.push({ low, x: pos.x, y: pos.y, z: pos.z, vx: (Math.random() - 0.5) * f, vy: Math.random() * 0.8 * f, vz: (Math.random() - 0.5) * f, r: 0, s: size * (0.6 + Math.random() * 0.8), life: 0.5 + Math.random() * 0.5, c: colors[k % colors.length] });
    }
  };
  // damage numbers: up to 64 pictures are kept for reuse; past that, the oldest ones not on screen are freed
  const texts = new Map(), MAX_TEXTS = 64;
  function textFor(value, color) {
    const key = value + color, known = texts.get(key) || { map: paintText(value, color), users: 0 };
    texts.delete(key);   // put back at the end, so the map stays in order of last use
    for (const [k, t] of texts) {
      if (texts.size < MAX_TEXTS) break;
      if (!t.users) { t.map.dispose(); texts.delete(k); }
    }
    texts.set(key, known);
    known.users++;
    return known;
  }
  function paintText(value, color) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 64;
    const x = c.getContext('2d');
    x.font = 'bold 40px Verdana';
    x.textAlign = 'center';
    x.lineWidth = 7; x.strokeStyle = '#1a1208';
    x.strokeText(value, 64, 46);
    x.fillStyle = color;
    x.fillText(value, 64, 46);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  function retire(it) {
    scene.remove(it.mesh);
    discard(it.mesh.material);
    if (it.text) it.text.users--;
  }

  return {
    burst,
    // one snowflake drifting down to `low`; it flies with the other bits, so snow costs no draw calls of its own
    flake(x, y, z, low, c, size) {
      const { list } = bits[Math.random() * 2 | 0];
      if (list.length < MAX) list.push({ low: low + 0.05, x, y, z, vx: (Math.random() - 0.5) * 0.5, vy: -0.9, vz: (Math.random() - 0.5) * 0.5, r: 0, s: size * (0.7 + Math.random() * 0.6), life: Math.min(1.6, Math.max(0.5, (y - low) / 1.6)), c, g: 1 });
    },
    // animate an existing object for a while, then remove it
    play(object, life, update, done) { add(object, life, update); items.at(-1).done = done; },
    flash(pos, color) {
      const m = flashMesh(color);
      m.position.copy(pos);
      m.scale.setScalar(0.25 + Math.random() * 0.15);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      add(m, 0.05, () => {});
    },
    // floating damage number
    number(pos, value, strong) {
      if (items.length > 450) return;
      const text = textFor(value, strong ? '#ffd83d' : '#ffffff');
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: text.map, transparent: true, depthTest: false }));
      s.position.copy(pos);
      s.position.x += Math.random() - 0.5;
      s.position.y += 0.4;
      s.scale.set(1.1, 0.55, 1);
      add(s, 0.7, (it, dt) => { s.position.y += dt * 1.5; s.material.opacity = Math.min(1, it.life * 3); });
      items.at(-1).text = text;
    },
    tracer(a, b, color) {
      const len = a.distanceTo(b);
      if (len < 0.5) return;
      const m = tracerMesh(color);
      m.position.copy(a).lerp(b, 0.5);
      m.scale.z = len;
      m.lookAt(b);
      add(m, 0.06, () => {});
    },
    // seltzer: a stream of small white and pale-blue droplets and bubbles flying from a to b
    spray(a, b) {
      const dir = b.clone().sub(a), len = dir.length();
      if (len < 0.3) return;
      dir.divideScalar(len);
      const count = items.length > 400 ? 2 : 6;
      for (let k = 0; k < count; k++) {
        const bubble = k % 3 === 0, color = [0xffffff, 0xbfe8ff, 0xdff6ff][k % 3];
        const speed = 20 + Math.random() * 12, size = (bubble ? 0.17 : 0.09) * (0.7 + Math.random() * 0.6);
        const at = a.clone().addScaledVector(dir, Math.random() * 0.8);
        const v = dir.clone().multiplyScalar(speed);
        v.x += (Math.random() - 0.5) * 2; v.y += (Math.random() - 0.5) * 2; v.z += (Math.random() - 0.5) * 2;
        const life = Math.max(0.05, len / speed);
        // the sculpted droplets fly with the other bits (g: they fall slower, and through the floor), so a stream costs no draw calls of its own
        if (painted && bits[1].list.length < MAX) { bits[1].list.push({ low: -Infinity, x: at.x, y: at.y, z: at.z, vx: v.x, vy: v.y, vz: v.z, r: 0, s: size, life, c: bubble ? 0xcdefff : color, g: 3 }); continue; }
        const m = dropletMesh(color, bubble);
        m.position.copy(at);
        m.scale.setScalar(size);
        add(m, life, (it, dt) => { v.y -= 3 * dt; m.position.addScaledVector(v, dt); m.scale.setScalar(size * Math.min(1, it.life * 12)); });
      }
    },
    // squash, then a puff of spores and a little star floating up
    poof(pos, color, big) {
      burst(pos, [color, 0xffffff, 0xffe070, 0xff9ac0], big ? 70 : 18, big ? 9 : 5, big ? 0.4 : 0.18);
      const cloud = cloudMesh();
      cloud.position.copy(pos);
      add(cloud, 0.4, it => {
        const t = 1 - it.life / it.max;
        cloud.scale.setScalar((big ? 6 : 1.6) * (0.4 + t));
        cloud.material.opacity = 0.7 * (1 - t);
      });
      const star = poofStar();
      star.position.copy(pos);
      add(star, 0.9, (it, dt) => { star.position.y += dt * 2.2; star.rotation.y += dt * 9; star.scale.setScalar(Math.min(1, it.life * 2)); });
    },
    update(dt) {
      moveBits(dt);
      // effects can start new effects as they end, so collect into a fresh list
      const current = items;
      items = [];
      for (const it of current) {
        it.life -= dt;
        if (it.life > 0) {
          it.update(it, dt);
          items.push(it);
          continue;
        }
        retire(it);
        it.done?.();
      }
    },
    clear() { items.forEach(retire); items = []; for (const b of bits) b.list.length = b.m.count = 0; dress(); },
  };
}
