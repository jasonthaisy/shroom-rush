// Who is who in co-op: a colour per hero, the arrows on the map and the names over the heads. Nobody shares a hero during a run, so everyone sees the same colours.
import * as THREE from '../vendor/three.module.js';

// clear of what the map already uses: red monsters, light blue shops, gold
const COLORS = { guard: '#5aa9ff', ranger: '#5fe07a', mage: '#c08cff', rogue: '#ff9a4a', tinker: '#ff8fd0' };
const EDGE = '#10141c';
export const mateColor = hero => COLORS[hero] || '#ffffff';

// The marks are drawn round 0, 0 and point up; sizes are in map units (metres).
export function arrow(x, color, size, edge = EDGE) {
  x.beginPath();
  x.moveTo(0, -size);
  x.lineTo(size * 0.78, size * 0.85);
  x.lineTo(0, size * 0.42);
  x.lineTo(-size * 0.78, size * 0.85);
  x.closePath();
  x.lineJoin = 'round';
  x.lineWidth = size * 0.42; x.strokeStyle = edge; x.stroke();
  x.fillStyle = color; x.fill();
}
// asleep: a big and a small z
export function zz(x, color, size) {
  x.lineJoin = x.lineCap = 'round';
  for (const [left, top, s] of [[-0.97, -0.2, 1], [0.43, -1.07, 0.63]]) {
    x.beginPath();
    x.moveTo(left * size, top * size);
    x.lineTo((left + s) * size, top * size);
    x.lineTo(left * size, (top + s * 1.1) * size);
    x.lineTo((left + s) * size, (top + s * 1.1) * size);
    x.lineWidth = (s * 0.36 + 0.37) * size; x.strokeStyle = EDGE; x.stroke();
    x.lineWidth = s * 0.36 * size; x.strokeStyle = color; x.stroke();
  }
}

// The names are letters of the page, not of the 3D picture: that one is drawn small and scaled up, which makes text fuzzy.
export function createNames(game) {
  const box = document.getElementById('mates'), tags = new Map(), v = new THREE.Vector3();
  // after the camera has its place for this frame
  return () => {
    const mates = game.coop.lobby ? new Map() : game.coop.mates;
    for (const [id, el] of tags) if (!mates.has(id)) { el.remove(); tags.delete(id); }
    for (const [id, m] of mates) {
      let el = tags.get(id);
      if (!el) {
        el = document.createElement('div');
        el.append(document.createElement('b'), document.createElement('i'));
        box.append(el);
        tags.set(id, el);
      }
      const far = game.camera.position.distanceTo(m.pos);
      v.set(m.pos.x, m.pos.y + (m.down ? 1.7 : 2.35), m.pos.z).project(game.camera);
      const seen = !!m.model && v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
      el.classList.toggle('hidden', !seen);
      if (!seen) continue;
      const name = game.coop.nameOf(m.hero);   // it can come after the hero
      if (el.firstChild.textContent !== name) el.firstChild.textContent = name;
      el.style.color = mateColor(m.hero);
      el.style.setProperty('--k', Math.max(0.72, Math.min(1, 12 / far)).toFixed(2));   // a little smaller far away
      el.style.transform = `translate(${((v.x + 1) * 50).toFixed(2)}vw,${((1 - v.y) * 50).toFixed(2)}vh) translate(-50%,-100%)`;
    }
  };
}
