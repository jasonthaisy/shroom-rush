// Friendly-fire effects. Guns with a `prank` never hurt a teammate; they only change how that teammate moves.
import * as THREE from '../vendor/three.module.js';
import { sfx } from './audio.js';

// dur: seconds the effect lasts. verb/icon/color give the victim a message, a badge and a screen tint.
// knock: push speed away from the shot (glide: it carries through the whole airborne arc). hop: upward kick. shake: camera shake.
export const PRANKS = {
  honey: { dur: 2, verb: 'honeyed', icon: '🍯', color: '#ffb020', sound: 'honey', shake: 0.15 },
  chill: { dur: 3, verb: 'chilled', icon: '❄️', color: '#7fd8ff', sound: 'frost', shake: 0.1 },
  bubble: { dur: 3, verb: 'bubbled', icon: '🫧', color: '#a8e4ff', sound: 'bubble', shake: 0.1 },
  zap: { dur: 0.8, verb: 'zapped', icon: '⚡', color: '#fff27a', sound: 'zap', shake: 0.5 },
  slip: { dur: 2.5, verb: 'soaked', icon: '💦', color: '#8fd8ff', sound: 'slip', shake: 0 },
  shove: { dur: 0.4, knock: 14, sound: 'thump', shake: 0.6 },
  // scaled: the shot's direction is as long as its wind (0..1), and knock and hop shrink with it
  cork: { dur: 0.5, knock: 20, hop: 4, verb: 'corked', icon: '🍾', color: '#e0a060', sound: 'cork', shake: 0.5, scaled: true },
  launch: { dur: 1.6, knock: 26, hop: 12, glide: true, sound: 'boom', shake: 1 },
};
export const IMMUNE = 5;

const ball = new THREE.SphereGeometry(1, 16, 12);
const chip = new THREE.OctahedronGeometry(1);
const puddle = new THREE.CircleGeometry(1.1, 20);
const glass = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
const solid = color => new THREE.MeshBasicMaterial({ color });

// What each effect looks like on a character, so everyone can see it. build() makes the parts,
// tick() animates them, and start/end are one-off bursts.
const LOOKS = {
  honey: {
    build(g) {
      const pool = new THREE.Mesh(ball, glass(0xffb020, 0.85));
      pool.scale.set(1.2, 0.1, 1.2);
      pool.position.y = 0.07;
      g.add(pool);
      g.userData.pool = pool;
      g.userData.drips = [0, 1, 2].map(k => {
        const d = new THREE.Mesh(ball, solid(0xffc83a));
        d.scale.setScalar(0.14);
        g.add(d);
        return d;
      });
    },
    tick(g, t) {
      g.userData.pool.scale.set(1.2 + Math.sin(t * 9) * 0.1, 0.1, 1.2 + Math.cos(t * 7) * 0.1);
      g.userData.drips.forEach((d, k) => {
        const a = k * 2.1 + t * 1.5;
        d.position.set(Math.cos(a) * 0.55, 0.9 - ((t * 1.2 + k / 3) % 1) * 0.85, Math.sin(a) * 0.55);
      });
    },
  },
  chill: {
    build(g) {
      const shell = new THREE.Mesh(ball, glass(0x9fe8ff, 0.22));
      shell.scale.set(0.95, 1.3, 0.95);
      shell.position.y = 1;
      g.add(shell);
      g.userData.flakes = [0, 1, 2, 3, 4].map(() => {
        const f = new THREE.Mesh(chip, solid(0xe8fbff));
        f.scale.setScalar(0.12);
        g.add(f);
        return f;
      });
    },
    tick(g, t, fx, at, dt) {
      g.userData.flakes.forEach((f, k) => {
        const a = t * 2.2 + k * 1.26;
        f.position.set(Math.cos(a) * 0.95, 0.4 + ((k * 0.31 + t * 0.4) % 1.4), Math.sin(a) * 0.95);
        f.rotation.y += dt * 4;
      });
      if (Math.random() < dt * 8) fx.burst(at, [0xdff6ff, 0xaee8ff], 1, 1.5, 0.12);
    },
  },
  bubble: {
    build(g) {
      const shell = new THREE.Mesh(ball, glass(0xbfeaff, 0.3));
      shell.scale.setScalar(1.45);
      shell.position.y = 1;
      const shine = new THREE.Mesh(ball, glass(0xffffff, 0.85));
      shine.scale.setScalar(0.2);
      shine.position.set(-0.6, 1.8, 0.7);
      g.add(shell, shine);
      g.userData.shell = shell;
    },
    tick(g, t) { g.userData.shell.scale.setScalar(1.45 + Math.sin(t * 5) * 0.05); },
    end(fx, at) { fx.burst(at.clone().setY(at.y + 1), [0xbfeaff, 0xffffff, 0x8fe4ff], 30, 5, 0.2); sfx.pop(); },
  },
  zap: {
    build(g) {
      g.userData.sparks = [0, 1, 2, 3, 4, 5, 6, 7].map(() => {
        const s = new THREE.Mesh(chip, solid(0xfff27a));
        s.scale.setScalar(0.17);
        g.add(s);
        return s;
      });
    },
    tick(g) {
      for (const s of g.userData.sparks) {
        s.position.set((Math.random() - 0.5) * 1.6, 0.2 + Math.random() * 1.8, (Math.random() - 0.5) * 1.6);
        s.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      }
    },
  },
  // a fizzy seltzer puddle on the floor under the character (its height follows the ground, not the jump), with bubbles that pop and refresh
  slip: {
    build(g) {
      const disc = new THREE.Mesh(puddle, new THREE.MeshBasicMaterial({ color: 0xa8e0ff, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      disc.rotation.x = -Math.PI / 2;
      g.add(disc);
      g.userData.disc = disc;
      g.userData.specks = [0, 1, 2, 3, 4].map(k => {
        const s = new THREE.Mesh(ball, solid(0xffffff));
        g.add(s);
        return { s, phase: k * 0.21, last: 1 };
      });
    },
    tick(g, t, fx, at, dt, map) {
      const y = (map ? map.heightAt(at.x, at.z) : at.y) - at.y + 0.04;   // the group is a child of the character, so this is relative to their feet
      g.userData.disc.position.y = y;
      g.userData.disc.scale.setScalar(1 + Math.sin(t * 6) * 0.03);
      for (const sp of g.userData.specks) {
        const u = (t * 1.5 + sp.phase) % 1;
        if (u < sp.last) sp.s.position.set((Math.random() - 0.5) * 1.5, 0, (Math.random() - 0.5) * 1.5);   // popped: a new bubble elsewhere
        sp.last = u;
        sp.s.position.y = y + 0.03;
        sp.s.scale.set(0.12 * Math.sin(u * Math.PI) ** 0.5 + 0.001, 0.05, 0.12 * Math.sin(u * Math.PI) ** 0.5 + 0.001);
      }
    },
    // the puddle stays behind and fades over 0.3 s
    end(fx, at, map) {
      const disc = new THREE.Mesh(puddle, new THREE.MeshBasicMaterial({ color: 0xa8e0ff, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(at.x, (map ? map.heightAt(at.x, at.z) : at.y) + 0.04, at.z);
      fx.play(disc, 0.3, it => { disc.material.opacity = 0.5 * it.life / it.max; });
    },
  },
  shove: { start(fx, at) { fx.burst(at.clone().setY(at.y + 0.3), [0xe8dcc0, 0xffffff], 14, 4, 0.2); } },
  launch: {
    start(fx, at) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.1, 6, 24), new THREE.MeshBasicMaterial({ color: 0xff70d0, transparent: true }));
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(at).setY(0.15);
      fx.play(ring, 0.5, it => {
        const k = 1 - it.life / it.max;
        ring.scale.setScalar(0.5 + k * 5);
        ring.material.opacity = 1 - k;
      });
      fx.burst(at.clone().setY(at.y + 0.3), [0xff70d0, 0xffffff, 0xffe070], 22, 6, 0.25);
    },
    tick(g, t, fx, at, dt) { if (Math.random() < dt * 30) fx.burst(at.clone().setY(at.y + 1), [0xff70d0, 0xffffff], 1, 1, 0.22); },
  },
};

// One manager for everyone's characters: show(root, name, dt) keeps the right effect on that character.
export function createPrankLooks(fx, getMap = () => null) {
  const world = new THREE.Vector3();
  return {
    show(root, name, dt) {
      let s = root.userData.prank;
      if (s && s.name !== (name || null)) {
        LOOKS[s.name]?.end?.(fx, root.position, getMap());
        if (s.group) { root.remove(s.group); s.group.traverse(o => o.material?.dispose()); }
        s = root.userData.prank = null;
      }
      if (!name || !LOOKS[name]) return;
      const look = LOOKS[name];
      if (!s) {
        s = root.userData.prank = { name, t: 0, group: null };
        if (look.build) { s.group = new THREE.Group(); look.build(s.group); root.add(s.group); }
        look.start?.(fx, root.position);
      }
      s.t += dt;
      world.copy(root.position);
      if (look.tick && s.group) look.tick(s.group, s.t, fx, world, dt, getMap());
      else if (look.tick) look.tick(null, s.t, fx, world, dt);
    },
  };
}
