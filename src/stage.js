// The heroes on the main menu: yours in front, in a room your teammates beside you, and the camera that looks at them.
import * as THREE from '../vendor/three.module.js';
import { makeHero, createHeroAnimator } from './characters.js';
import { makeGun } from './models.js';

const PLACES = [[0, 0], [-1.5, -0.5], [1.5, -0.5], [-2.95, -1.2], [2.95, -1.2]];   // you, then the others in the order they came
const ALONE = { up: 1.5, back: 3.7, at: 1.02, ahead: 0 }, ROOM = { up: 1.7, back: 5.2, at: 1.3, ahead: -4.2 };
const STAND = { speed: 0, forward: 0, side: 0, sprint: false, reload: 0, pitch: 0, air: 0, vy: 0 };
const TOWN = { x: 0, z: 12.2 };

// world: gives the map's group. place(id, x, y, n): where on the screen, in pixels, a player's name goes, and at which place they stand
export function createStage(game, world, place) {
  const actors = new Map(), view = { ...ALONE }, v = new THREE.Vector3();
  let on = false, dressed = null, signs = [], settled = false;

  function leave(id) {
    const a = actors.get(id);
    a.anim.stop();
    game.scene.remove(a.hero.root);
    actors.delete(id);
  }
  // no prices in the picture
  function hideSigns() {
    dressed = world();
    signs = [];
    dressed.traverse(o => { if (o.isSprite && o.visible) { o.visible = false; signs.push(o); } });
  }

  const stage = {
    at: () => game.map.stage || TOWN,
    show(yes) {
      if (yes === on) return;
      on = yes;
      settled = false;
      if (on) return;
      for (const id of [...actors.keys()]) leave(id);
      for (const s of signs) s.visible = true;
      dressed = null;
      game.player.hero.root.visible = true;
    },
    // seats: id -> { hero }, me: my id
    update(dt, seats, me) {
      if (!on) return;
      if (dressed !== world()) hideSigns();
      game.player.hero.root.visible = false;
      const ids = [me, ...Object.keys(seats).filter(id => id !== me)].filter(id => seats[id]).slice(0, PLACES.length);
      for (const id of [...actors.keys()]) if (!ids.includes(id)) leave(id);
      const { x, z } = stage.at(), floor = game.map.heightAt(x, z), to = ids.length > 1 ? ROOM : ALONE, k = settled ? Math.min(1, dt * 7) : 1;
      for (const key in view) view[key] += (to[key] - view[key]) * k;
      settled = true;
      const cam = game.camera, far = Math.max(1, 1.7 / cam.aspect);   // a narrow window needs more distance
      cam.fov = 70;
      cam.position.set(x, floor + view.up, z + view.back * far);
      cam.lookAt(x, floor + view.at, z + view.ahead);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      ids.forEach((id, i) => {
        let a = actors.get(id);
        const kind = seats[id].hero, changed = a && a.kind !== kind;
        if (changed) leave(id);
        if (!a || changed) {
          const hero = makeHero(kind, true);
          a = { kind, hero, anim: createHeroAnimator(hero) };
          hero.hand.add(makeGun('acorn'));
          game.scene.add(hero.root);
          actors.set(id, a);
          if (changed) a.anim.cheer();
        }
        const [side, behind] = PLACES[i], root = a.hero.root;
        root.position.set(x + side, floor, z + behind);
        root.rotation.y = Math.atan2(cam.position.x - root.position.x, cam.position.z - root.position.z) * 0.8;
        a.anim.update(dt, STAND);
        v.set(root.position.x, floor + (i ? 2.32 : 2.45), root.position.z).project(cam);
        place(id, (v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, i);
      });
    },
  };
  return stage;
}
