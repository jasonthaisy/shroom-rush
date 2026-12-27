// The mansion's hand-painted wallpapers, floors, ceilings and bookshelves. Each picture is painted once, in game units
// with y upwards, and kept for the next time the mansion is built. A whole wall then needs only a few triangles.
import * as THREE from '../vendor/three.module.js';
import { groundTex, GROUND_TONE, tex } from './textures.js';

const TAU = Math.PI * 2;
let seed = 5;
const rnd = (lo = 0, hi = 1) => lo + (seed = (seed * 16807) % 2147483647) / 2147483647 * (hi - lo);
const pick = list => list[rnd(0, list.length) | 0];
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

// ---------- brushes ----------
function shape(c, points, fill) {
  c.beginPath();
  points.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath(); c.fillStyle = fill; c.fill();
}
const dot = (c, x, y, r, fill, flat = 1) => { c.beginPath(); c.ellipse(x, y, r, r * flat, 0, 0, TAU); c.fillStyle = fill; c.fill(); };
const block = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
// a gradient from the bottom y0 to the top y1
const rise = (c, y0, y1, ...tones) => { const g = c.createLinearGradient(0, y0, 0, y1); tones.forEach((t, k) => g.addColorStop(k / (tones.length - 1), t)); return g; };
const line = (c, points, width, stroke) => { c.beginPath(); points.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = stroke; c.stroke(); };
// Something drawn near an edge comes back in on the other side.
const wrapped = (c, w, h, draw) => { for (const x of [-w, 0, w]) for (const y of h ? [-h, 0, h] : [0]) { c.save(); c.translate(x, y); draw(); c.restore(); } };
// long, faint brush marks over everything
function strokes(c, w, h, count, length, wide, upright = false, strength = 0.07) {
  for (let k = 0; k < count; k++) {
    const x = rnd(0, w), y = rnd(0, h), l = rnd(length * 0.5, length), b = rnd(-0.06, 0.06) * length, tone = k % 2 ? `rgba(255,250,235,${strength * 1.3})` : `rgba(90,40,90,${strength})`, t = rnd(wide * 0.5, wide);
    wrapped(c, w, h, () => { c.beginPath(); c.moveTo(x, y); if (upright) c.quadraticCurveTo(x + b, y + l / 2, x, y + l); else c.quadraticCurveTo(x + l / 2, y + b, x + l, y); c.lineWidth = t; c.lineCap = 'round'; c.strokeStyle = tone; c.stroke(); });
  }
}
const star = (c, x, y, r, fill, turn = 0) => shape(c, Array.from({ length: 10 }, (_, k) => { const a = turn + k / 10 * TAU, d = k % 2 ? r * 0.5 : r; return [x + Math.sin(a) * d, y + Math.cos(a) * d]; }), fill);
const heart = (c, x, y, r, fill) => { c.beginPath(); c.moveTo(x, y - r); c.bezierCurveTo(x - r * 1.7, y + r * 0.2, x - r * 0.8, y + r * 1.3, x, y + r * 0.45); c.bezierCurveTo(x + r * 0.8, y + r * 1.3, x + r * 1.7, y + r * 0.2, x, y - r); c.fillStyle = fill; c.fill(); };
// a friendly little ghost
function ghost(c, x, y, r, fill, ink) {
  c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x - r, y + r * 0.2); c.bezierCurveTo(x - r, y + r * 1.6, x + r, y + r * 1.6, x + r, y + r * 0.2); c.lineTo(x + r, y - r);
  for (let k = 0; k < 3; k++) { const a = x + r - (k + 0.5) * r * 2 / 3; c.quadraticCurveTo(a, y - r * 0.35, a - r / 3, y - r); }
  c.fillStyle = fill; c.fill();
  for (const s of [-1, 1]) { dot(c, x + s * r * 0.36, y + r * 0.35, r * 0.13, ink, 1.4); dot(c, x + s * r * 0.62, y + r * 0.08, r * 0.14, 'rgba(255,120,150,.55)', 0.6); }
  c.beginPath(); c.arc(x, y + r * 0.16, r * 0.16, Math.PI, TAU); c.lineWidth = r * 0.09; c.strokeStyle = ink; c.stroke();
}
function lollipop(c, x, y, r, fill, line_) {
  line(c, [[x, y - r * 2.4], [x, y]], r * 0.2, line_);
  dot(c, x, y, r, fill);
  line(c, Array.from({ length: 28 }, (_, k) => { const a = k / 27 * TAU * 1.8, d = r * 0.85 * k / 27; return [x + Math.sin(a) * d, y + Math.cos(a) * d]; }), r * 0.17, line_);
}
const leaf = (c, x, y, r, turn, fill) => { c.save(); c.translate(x, y); c.rotate(turn); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r * 0.8, r * 0.5, 0, r * 1.7); c.quadraticCurveTo(-r * 0.8, r * 0.5, 0, 0); c.fillStyle = fill; c.fill(); c.restore(); };
// a raised panel: dark below, light above
function panel(c, x, y, w, h, r, base, dark, light) {
  block(c, x, y - 0.03, w, h, r, dark);
  block(c, x, y + 0.03, w, h, r, light);
  block(c, x, y, w, h, r, base);
}
// rounded stones in rows, two units wide or so
function stones(c, w, h, rows, tones, joint) {
  c.fillStyle = joint; c.fillRect(0, 0, w, h);
  const high = h / rows;
  for (let j = 0; j < rows; j++) for (let x = j % 2 ? -0.6 : 0, end = x + w; x < end - 0.2;) {
    const wide = Math.min(end - x, rnd(1.0, 1.9)), last = end - x - wide < 0.7 ? end - x : wide, tone = pick(tones);
    wrapped(c, w, 0, () => {
      block(c, x + 0.05, j * high + 0.05, last - 0.1, high - 0.1, 0.24, rise(c, j * high, (j + 1) * high, mix(tone, '#2c2040', 0.32), tone, mix(tone, '#fff4e0', 0.22)));
      block(c, x + 0.2, (j + 1) * high - 0.22, Math.max(0.1, last * 0.45), 0.07, 0.035, 'rgba(255,255,255,.2)');
    });
    x += last;
  }
}
// boards lying along x, `rows` of them over the height
function boards(c, w, h, rows, tones, dark) {
  const high = h / rows;
  for (let j = 0; j < rows; j++) for (let k = 0, off = (j * 0.37 % 1) * w; k < 2; k++) {
    const tone = pick(tones);
    wrapped(c, w, 0, () => {
      const x = off + k * w / 2 - w / 2;
      c.fillStyle = dark; c.fillRect(x, j * high, w / 2, high);
      block(c, x + 0.02, j * high + 0.022, w / 2 - 0.04, high - 0.044, 0.05, rise(c, j * high, (j + 1) * high, mix(tone, dark, 0.25), tone, mix(tone, '#ffe8c0', 0.16)));
      for (let g = 0; g < 3; g++) { const y = (j + 0.25 + g * 0.25) * high; line(c, [[x + 0.3, y], [x + w / 6, y + 0.04], [x + w / 3, y - 0.03], [x + w / 2 - 0.3, y]], 0.018, mix(tone, dark, 0.4)); }
    });
  }
}

// ---------- the pictures: size in units, then in pixels ----------
const PICTURES = {
  // the Grand Foyer: pastel stripes with ghosts and lollipops over cream panels
  foyerWall: [8, 12, 1024, 1024, c => {
    const tones = ['#ffaacb', '#fff0bd', '#a8defc', '#c0efc4'];
    tones.forEach((t, k) => {
      const g = c.createLinearGradient(k * 2, 0, k * 2 + 2, 0);
      g.addColorStop(0, mix(t, '#c070a0', 0.16)); g.addColorStop(0.16, t); g.addColorStop(0.5, mix(t, '#ffffff', 0.32)); g.addColorStop(0.84, t); g.addColorStop(1, mix(t, '#c070a0', 0.16));
      c.fillStyle = g; c.fillRect(k * 2, 0, 2, 12);
    });
    strokes(c, 8, 12, 90, 2.4, 0.16, true, 0.035);
    for (let k = 0; k < 4; k++) {
      line(c, [[k * 2, 0], [k * 2, 12]], 0.13, '#fffaf0');
      line(c, [[k * 2, 0], [k * 2, 12]], 0.04, '#f0b64c');
      const deep = mix(tones[k], ['#e0508a', '#eba03c', '#4a96d8', '#58b878'][k], 0.5);
      for (let n = 0; n < 3; n++) {
        const y = 4 + n * 2.8 + (k % 2) * 1.4;
        if (y > 11) continue;
        if ((n + k) % 2) ghost(c, k * 2 + 1, y, 0.36, 'rgba(255,255,255,.88)', '#8a5a80'); else lollipop(c, k * 2 + 1, y + 0.2, 0.34, deep, '#fffaf0');
        for (const [dx, dy] of [[-0.6, 1.4], [0.6, 1.4]]) star(c, k * 2 + 1 + dx, y + dy, 0.11, 'rgba(255,255,255,.75)');
      }
    }
    c.fillStyle = rise(c, 9.6, 12, 'rgba(120,50,120,0)', 'rgba(120,50,120,.32)'); c.fillRect(0, 9.6, 8, 2.4);
    // cream panels below
    c.fillStyle = rise(c, 0, 2.6, '#e9bda6', '#fdeccf', '#fff8e8'); c.fillRect(0, 0, 8, 2.5);
    for (let k = 0; k < 4; k++) {
      panel(c, k * 2 + 0.22, 0.62, 1.56, 1.42, 0.22, rise(c, 0.6, 2.1, '#ffb9cc', '#ffd9de'), '#c98a92', '#ffffff');
      heart(c, k * 2 + 1, 1.3, 0.3, '#fff6ea');
      heart(c, k * 2 + 1, 1.32, 0.17, '#f27a9c');
    }
    c.fillStyle = rise(c, 0, 0.42, '#8e2f58', '#d8527c'); c.fillRect(0, 0, 8, 0.38);
    line(c, [[0, 0.4], [8, 0.4]], 0.07, '#ffb0c4');
    c.fillStyle = 'rgba(120,50,100,.22)'; c.fillRect(0, 2.5, 8, 0.32);
    c.fillStyle = 'rgba(140,60,80,.25)'; c.fillRect(0, 2.12, 8, 0.12);
  }],
  // the Courtyard: warm plaster on a gingerbread footing, with ivy and roses
  courtWall: [16, 7, 1024, 512, c => {
    c.fillStyle = rise(c, 0, 7, '#f2bf94', '#ffe0b4', '#ffe9c8', '#fff0d8'); c.fillRect(0, 0, 16, 7);
    for (let k = 0; k < 26; k++) { const x = rnd(0, 16), y = rnd(1.5, 7), r = rnd(0.5, 1.5); wrapped(c, 16, 0, () => { c.globalAlpha = 0.16; dot(c, x, y, r, k % 2 ? '#ffc2c8' : '#fffbe8', 0.55); c.globalAlpha = 1; }); }
    strokes(c, 16, 7, 110, 1.6, 0.13, false, 0.045);
    for (const [x, y] of [[2.2, 4.2], [6.9, 2.9], [10.6, 4.8], [14.2, 3.2]]) for (const [dx, dy, w] of [[-0.5, 0.36, 0.74], [0.32, 0.36, 0.6], [-0.8, 0, 0.62], [-0.1, 0, 0.8], [0.76, 0, 0.44], [-0.36, -0.36, 0.7]])   // where the plaster fell off
      wrapped(c, 16, 0, () => { block(c, x + dx, y + dy, w, 0.31, 0.08, '#c9736c'); block(c, x + dx, y + dy + 0.05, w, 0.26, 0.08, pick(['#f29a92', '#f7aca0', '#ec8c8c'])); });
    // footing
    c.fillStyle = '#8c5034'; c.fillRect(0, 0, 16, 1.25);
    for (let j = 0; j < 2; j++) for (let k = 0; k < 13; k++) {
      const x = (k + j * 0.5) * 16 / 13, tone = pick(['#cf8650', '#d9935c', '#c47a48', '#e0a068']);
      wrapped(c, 16, 0, () => { block(c, x + 0.05, j * 0.6 + 0.06, 16 / 13 - 0.1, 0.52, 0.17, rise(c, j * 0.6, j * 0.6 + 0.6, mix(tone, '#7a3f2c', 0.4), tone, mix(tone, '#fff0d0', 0.3))); });
    }
    line(c, Array.from({ length: 65 }, (_, k) => [k / 4, 1.3 + Math.abs(Math.sin(k * Math.PI / 4)) * -0.12]), 0.17, '#fffaf0');   // a line of icing
    // ivy
    const greens = ['#4f9a48', '#6cb858', '#8fd070', '#3f8444'];
    for (const [x0, y0, dir, len] of [[0.6, 7, -1, 3.6], [4.6, 7, -1, 2.3], [5.3, 7, -1, 3.4], [8.7, 1, 1, 3.6], [9.3, 1, 1, 2.4], [12.4, 7, -1, 3.1], [13, 7, -1, 1.9], [15.6, 1, 1, 2.7]]) {
      const stem = Array.from({ length: 22 }, (_, k) => [x0 + Math.sin(k * 0.55 + x0 * 3) * 0.24, y0 + dir * len * k / 21]);
      wrapped(c, 16, 0, () => line(c, stem, 0.05, '#5a7a3a'));
      for (const [k, [x, y]] of stem.entries()) for (const s of [-1, 1]) {
        const r = rnd(0.16, 0.27) * (1 - k / 40), turn = s * rnd(0.9, 2.1) + (dir < 0 ? Math.PI : 0), fill = pick(greens);
        wrapped(c, 16, 0, () => leaf(c, x, y, r, turn, fill));
      }
      for (let k = 4; k < 21; k += 6) { const [x, y] = stem[k], a = rnd(-0.2, 0.2); wrapped(c, 16, 0, () => { dot(c, x + a, y, 0.17, '#e25a80'); dot(c, x + a - 0.02, y + 0.02, 0.12, '#ff9ab2'); dot(c, x + a, y + 0.03, 0.05, '#fff0d8'); }); }
    }
  }],
  // the Library: moons and sleepy ghosts over dark panels
  libraryWall: [8, 7, 1024, 512, c => {
    c.fillStyle = rise(c, 0, 7, '#a0563c', '#b9694a', '#8a4636'); c.fillRect(0, 0, 8, 7);
    for (let k = 0; k < 8; k++) if (k % 2) { c.fillStyle = 'rgba(80,24,40,.13)'; c.fillRect(k, 0, 1, 7); }
    strokes(c, 8, 7, 60, 1.6, 0.1, true, 0.05);
    for (let k = 0; k < 4; k++) for (const [n, y] of [3.5, 5.1].entries()) {
      const x = k * 2 + 1 + (n ? 1 : 0), gold = '#e8b45c';
      wrapped(c, 8, 0, () => {
        if ((k + n) % 2) ghost(c, x, y, 0.27, 'rgba(255,232,200,.55)', '#6a2f34');
        else { dot(c, x, y, 0.32, gold); dot(c, x + 0.15, y + 0.08, 0.27, '#ab5e44'); star(c, x + 0.2, y + 0.06, 0.11, gold); }
        star(c, x, y + 0.82, 0.08, 'rgba(240,190,110,.8)');
      });
    }
    c.fillStyle = rise(c, 5.4, 7, 'rgba(40,10,30,0)', 'rgba(40,10,30,.45)'); c.fillRect(0, 5.4, 8, 1.6);
    c.fillStyle = rise(c, 0, 2.7, '#4c2a1e', '#7c492e', '#8c5636'); c.fillRect(0, 0, 8, 2.6);
    for (let k = 0; k < 4; k++) { panel(c, k * 2 + 0.24, 0.55, 1.52, 1.6, 0.18, rise(c, 0.5, 2.2, '#6a3a26', '#96603c'), '#3a1c18', '#c48c58'); star(c, k * 2 + 1, 1.35, 0.26, '#7a4830'); star(c, k * 2 + 1, 1.38, 0.2, '#b07a48'); }
    c.fillStyle = '#3c2018'; c.fillRect(0, 0, 8, 0.32);
    line(c, [[0, 0.34], [8, 0.34]], 0.05, '#a87048');
    c.fillStyle = rise(c, 2.45, 2.75, '#5a3020', '#c89058'); c.fillRect(0, 2.45, 8, 0.28);
    c.fillStyle = 'rgba(40,10,20,.3)'; c.fillRect(0, 2.73, 8, 0.2);
  }],
  // full bookshelves. The boards in front are sculpted (see SHELVES in mansion-shell.js)
  books: [8, 5.2, 1024, 640, c => {
    c.fillStyle = '#3a1f1a'; c.fillRect(0, 0, 8, 5.2);
    const spines = ['#e0506a', '#5a8ae0', '#f0c040', '#6ac07a', '#b070e0', '#f08a40', '#58c0c4', '#f2e2c0'];
    for (const [row, y] of [0.42, 1.98, 3.54].entries()) {
      const high = 1.4;
      c.fillStyle = rise(c, y, y + high, '#5a3226', '#28141a'); c.fillRect(0, y, 8, high);
      for (let bay = 0; bay < 4; bay++) {
        let x = bay * 2 + 0.16; const end = bay * 2 + 1.84, odd = (row * 3 + bay * 5) % 7;
        while (x < end - 0.13) {
          const w = Math.min(end - x, rnd(0.15, 0.3)), h = rnd(0.86, 1.24), tone = pick(spines);
          if (odd < 4 && x > bay * 2 + 0.75 && x < bay * 2 + 0.95) {   // something other than books
            const m = x + 0.3;
            if (odd === 0) { ghost(c, m, y + 0.4, 0.27, '#fff6ea', '#5a3a50'); }
            else if (odd === 1) { block(c, m - 0.22, y, 0.44, 0.62, 0.17, '#5cc8b0'); block(c, m - 0.12, y + 0.6, 0.24, 0.16, 0.04, '#d8a860'); block(c, m - 0.15, y + 0.12, 0.09, 0.4, 0.04, 'rgba(255,255,255,.6)'); star(c, m + 0.05, y + 0.3, 0.12, '#fff2b0'); }
            else if (odd === 2) { block(c, m - 0.09, y, 0.18, 0.5, 0.06, '#fff0d8'); dot(c, m, y + 0.68, 0.24, 'rgba(255,200,90,.35)'); dot(c, m, y + 0.66, 0.08, '#ffe27a', 1.6); }
            else { block(c, m - 0.1, y, 0.2, 0.42, 0.08, '#fff0dc'); c.beginPath(); c.ellipse(m, y + 0.4, 0.3, 0.32, 0, 0, Math.PI); c.fillStyle = '#e8506a'; c.fill(); for (const [a, b, r] of [[-0.14, 0.52, 0.05], [0.04, 0.6, 0.06], [0.18, 0.48, 0.04]]) dot(c, m + a, y + b, r, '#fff6ea'); }
            x += 0.62; continue;
          }
          const g = c.createLinearGradient(x, 0, x + w, 0);
          g.addColorStop(0, mix(tone, '#401838', 0.35)); g.addColorStop(0.35, mix(tone, '#fff4e0', 0.2)); g.addColorStop(1, mix(tone, '#401838', 0.28));
          block(c, x + 0.008, y, w - 0.016, h, 0.035, g);
          const band = tone === '#f0c040' || tone === '#f2e2c0' ? '#b0503c' : '#ffe09a';
          for (const at of [0.16, 0.24, h - 0.2]) { c.fillStyle = band; c.fillRect(x + 0.015, y + at, w - 0.03, 0.035); }
          if (w > 0.22) star(c, x + w / 2, y + h * 0.56, 0.06, band);
          x += w;
        }
      }
      c.fillStyle = rise(c, y + high - 0.45, y + high, 'rgba(20,6,20,0)', 'rgba(20,6,20,.7)'); c.fillRect(0, y + high - 0.45, 8, 0.45);
    }
  }],
  // the Basement: plum stones, and a few glowing mushrooms in the cracks
  cellarWall: [8, 6, 512, 512, c => {
    stones(c, 8, 6, 6, ['#8a84b8', '#7d77a8', '#9790c2', '#8780b0', '#8f7fb4'], '#4a4468');
    strokes(c, 8, 6, 40, 1.2, 0.1, false, 0.05);
    for (const [x, y, s, tone] of [[1.9, 1, 1, '#8ff0d0'], [2.25, 1, 0.65, '#8ff0d0'], [5.9, 3, 0.9, '#ffb0e4'], [6.25, 3, 0.6, '#ffb0e4']]) {
      c.globalAlpha = 0.22; dot(c, x, y + 0.3 * s, 0.6 * s, tone); c.globalAlpha = 1;
      block(c, x - 0.05 * s, y - 0.02, 0.1 * s, 0.32 * s, 0.03, '#f4ecff'); c.beginPath(); c.ellipse(x, y + 0.27 * s, 0.23 * s, 0.24 * s, 0, 0, Math.PI); c.fillStyle = tone; c.fill();
    }
    c.fillStyle = rise(c, 0, 1.4, 'rgba(30,16,50,.45)', 'rgba(30,16,50,0)'); c.fillRect(0, 0, 8, 1.4);
    c.fillStyle = rise(c, 4.8, 6, 'rgba(30,16,50,0)', 'rgba(30,16,50,.4)'); c.fillRect(0, 4.8, 8, 1.2);
  }],
  // the Pendulum Shaft: tall honey-coloured boards between beams with brass studs
  shaftWall: [8, 8, 512, 512, c => {
    const tones = ['#d09a60', '#c08a52', '#dcac70', '#c99458'];
    for (let k = 0; k < 8; k++) {
      const g = c.createLinearGradient(k, 0, k + 1, 0), t = tones[(k * 3) % 4];
      g.addColorStop(0, '#6a4228'); g.addColorStop(0.06, mix(t, '#fff0c8', 0.18)); g.addColorStop(0.5, t); g.addColorStop(0.95, mix(t, '#7a4a2a', 0.35)); g.addColorStop(1, '#6a4228');
      c.fillStyle = g; c.fillRect(k, 0, 1, 8);
    }
    strokes(c, 8, 8, 70, 2, 0.05, true, 0.12);
    c.fillStyle = 'rgba(70,30,20,.3)'; c.fillRect(0, 6.95, 8, 0.2);
    c.fillStyle = rise(c, 7.1, 7.9, '#6a4024', '#a06a3c', '#c08850'); c.fillRect(0, 7.12, 8, 0.76);
    for (let k = 0; k < 4; k++) { dot(c, k * 2 + 1, 7.48, 0.16, '#7a5220'); dot(c, k * 2 + 1, 7.51, 0.14, '#e8b850'); dot(c, k * 2 + 0.95, 7.56, 0.05, '#fff0b8'); }
  }],
  // the Big Top: striped canvas hanging in folds
  tentWall: [4, 8, 256, 512, c => {
    for (const [k, t] of ['#dc3448', '#fff0d8'].entries()) {
      const g = c.createLinearGradient(k * 2, 0, k * 2 + 2, 0), dark = k ? '#d8a890' : '#961c3c';
      g.addColorStop(0, mix(t, dark, 0.7)); g.addColorStop(0.2, t); g.addColorStop(0.45, mix(t, '#ffffff', 0.2)); g.addColorStop(0.62, mix(t, dark, 0.35)); g.addColorStop(0.75, t); g.addColorStop(1, mix(t, dark, 0.75));
      c.fillStyle = g; c.fillRect(k * 2, 0, 2, 8);
    }
    star(c, 1, 6, 0.34, '#ffd566'); star(c, 3, 2, 0.34, '#f0a83c');
    strokes(c, 4, 8, 24, 2, 0.07, true, 0.06);
  }],
  // the Bunker: packed earth with stones in it
  caveWall: [8, 7, 512, 512, c => {
    c.fillStyle = rise(c, 0, 7, '#5e402c', '#86603e', '#7a5538', '#5e4230'); c.fillRect(0, 0, 8, 7);
    for (let k = 0; k < 24; k++) { const x = rnd(0, 8), y = rnd(0, 7), r = rnd(0.4, 1.2); wrapped(c, 8, 0, () => { c.globalAlpha = 0.25; dot(c, x, y, r, k % 2 ? '#a87c4c' : '#54382a', 0.45); c.globalAlpha = 1; }); }
    for (let k = 0; k < 17; k++) { const x = (k * 2.9) % 8, y = 0.5 + (k * 1.7) % 6, r = rnd(0.16, 0.42), t = pick(['#8c7c68', '#7c6e60', '#a08c70']); wrapped(c, 8, 0, () => { dot(c, x, y - 0.05, r * 1.08, '#44302a', 0.75); dot(c, x, y, r, t, 0.72); dot(c, x - r * 0.2, y + r * 0.25, r * 0.55, mix(t, '#fff0d8', 0.25), 0.55); }); }
    strokes(c, 8, 7, 60, 1.6, 0.08, false, 0.09);
  }],
  // floors
  foyerFloor: [8, 8, 512, 512, c => {
    c.fillStyle = '#d99a9c'; c.fillRect(0, 0, 8, 8);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const pink = (i + j) % 2, t = pink ? '#fab4cc' : '#fff1dc', x = i * 4, y = j * 4;
      block(c, x + 0.05, y + 0.05, 3.9, 3.9, 0.2, mix(t, '#b05a80', 0.22));
      block(c, x + 0.05, y + 0.12, 3.86, 3.83, 0.2, mix(t, '#ffffff', 0.5));
      block(c, x + 0.12, y + 0.12, 3.76, 3.76, 0.18, t);
      c.globalAlpha = 0.35; shape(c, [[x + 0.5, y + 1.7], [x + 2.3, y + 3.5], [x + 2.8, y + 3.5], [x + 0.5, y + 1.2]], '#ffffff'); shape(c, [[x + 0.5, y + 0.95], [x + 3.05, y + 3.5], [x + 3.2, y + 3.5], [x + 0.5, y + 0.8]], '#ffffff'); c.globalAlpha = 1;
    }
    for (const x of [0, 4]) for (const y of [0, 4]) wrapped(c, 8, 8, () => { shape(c, [[x - 0.52, y], [x, y - 0.52], [x + 0.52, y], [x, y + 0.52]], '#b8486e'); shape(c, [[x - 0.4, y], [x, y - 0.4], [x + 0.4, y], [x, y + 0.4]], '#ef7f9e'); heart(c, x, y - 0.01, 0.16, '#fff2e0'); });
    strokes(c, 8, 8, 40, 1.8, 0.14, false, 0.035);
  }],
  carpet: [12, 12, 512, 512, c => {
    c.fillStyle = '#d2486c'; c.fillRect(0, 0, 12, 12);
    for (let k = 0; k < 12; k += 3) for (let i = 0; i < 3; i++) {   // diamonds with lollipops and stars
      const x = 3 + i * 3, y = k + 1.5;
      shape(c, [[x - 1.42, y], [x, y - 1.42], [x + 1.42, y], [x, y + 1.42]], '#bd3a62');
      shape(c, [[x - 1.2, y], [x, y - 1.2], [x + 1.2, y], [x, y + 1.2]], '#de5a7c');
      if ((k / 3 + i) % 2) star(c, x, y, 0.5, '#ffc766'); else heart(c, x, y, 0.42, '#ffa8b8');
    }
    for (const s of [0, 1]) {
      const at = x => s ? 12 - x : x, bar = (a, b, fill) => { c.fillStyle = fill; c.fillRect(Math.min(at(a), at(b)), 0, b - a, 12); };
      bar(0, 1.25, '#a42c56'); bar(0, 0.16, '#7e1f48'); bar(0.24, 0.42, '#f6c050'); bar(1.08, 1.25, '#f6c050');
      for (let k = 0; k < 12; k++) dot(c, at(0.75), k + 0.5, 0.2, '#ffd98a');
    }
    for (let k = 0; k < 900; k++) { c.fillStyle = k % 2 ? 'rgba(255,220,220,.08)' : 'rgba(90,10,50,.09)'; c.fillRect(rnd(0, 12), rnd(0, 12), 0.06, 0.3); }
  }],
  // the Library's round-cornered rug, all of it
  rug: [18, 22, 512, 640, c => {
    c.fillStyle = '#8c5636'; c.fillRect(0, 0, 18, 22);
    boards(c, 18, 22, 22, ['#b0784a', '#a87044', '#bb8454'], '#6a3e26');
    block(c, 0.3, 0.25, 17.4, 21.4, 1.6, 'rgba(50,20,20,.4)');
    for (const [d, fill] of [[0.35, '#f0bc58'], [0.6, '#8e2c54'], [1.7, '#f0bc58'], [1.9, '#c04a70']]) block(c, d, d, 18 - d * 2, 22 - d * 2, 1.7 - d * 0.4, fill);
    for (let k = 0; k < 15; k++) for (const x of [1.15, 16.85]) dot(c, x, 1.9 + k * 1.3, 0.24, k % 2 ? '#ffd98a' : '#f58ca4');
    for (let k = 0; k < 11; k++) for (const y of [1.15, 20.85]) dot(c, 2.5 + k * 1.3, y, 0.24, k % 2 ? '#ffd98a' : '#f58ca4');
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; c.save(); c.translate(9, 11); c.rotate(a); shape(c, [[-1.1, 3.2], [0, 6.4], [1.1, 3.2]], k % 2 ? '#d86486' : '#a83c64'); c.restore(); }
    dot(c, 9, 11, 4, '#f0bc58'); dot(c, 9, 11, 3.75, '#a83c64'); dot(c, 9, 11, 2.6, '#ffdf9a'); dot(c, 10, 11.5, 2.15, '#a83c64'); star(c, 10.4, 11.3, 0.9, '#ffdf9a');
    for (const x of [3.8, 14.2]) for (const y of [3.8, 18.2]) star(c, x, y, 0.9, '#f0bc58');
    for (let k = 0; k < 900; k++) { c.fillStyle = k % 2 ? 'rgba(255,220,220,.07)' : 'rgba(60,10,40,.09)'; c.fillRect(rnd(0.6, 17), rnd(0.6, 21), 0.08, 0.35); }
  }],
  parquet: [8, 8, 512, 512, c => { boards(c, 8, 8, 8, ['#c48c58', '#b87e4c', '#cf9a64', '#bd8450'], '#7a4a2c'); strokes(c, 8, 8, 40, 1.6, 0.06, false, 0.07); }],
  ringFloor: [8, 8, 512, 512, c => {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const t = (i + j) % 2 ? '#dc3a4c' : '#fff0d8'; c.fillStyle = mix(t, '#702038', 0.3); c.fillRect(i * 4, j * 4, 4, 4); block(c, i * 4 + 0.07, j * 4 + 0.09, 3.86, 3.86, 0.16, t); star(c, i * 4 + 2, j * 4 + 2, 0.8, (i + j) % 2 ? '#ea5c66' : '#f8dcb4'); }
    strokes(c, 8, 8, 50, 1.8, 0.12, false, 0.05);
  }],
  // ceilings
  foyerCeiling: [14, 14, 1024, 1024, c => {   // big peppermint swirls between cream ribs
    c.fillStyle = '#fff4dc'; c.fillRect(0, 0, 14, 14);
    const tones = ['#ffb0cc', '#fff6da', '#a9dcf8', '#fff6da', '#c2efc6', '#fff6da', '#ffdc94', '#fff6da'];
    for (const [cx, cy] of [[7, 7], [0, 0]]) wrapped(c, 14, 14, () => {
      dot(c, cx, cy, 4.75, '#e8a0b0'); dot(c, cx, cy, 4.6, '#fffaf0');
      for (let k = 0; k < 16; k++) {
        const side = a => Array.from({ length: 9 }, (_, n) => { const r = n / 8 * 4.35, t = a + r * 0.26; return [cx + Math.sin(t) * r, cy + Math.cos(t) * r]; });
        shape(c, [...side(k / 16 * TAU), ...side((k + 1) / 16 * TAU + 0.004).reverse()], tones[k % 8]);
      }
      dot(c, cx, cy, 0.95, '#f0b850'); dot(c, cx, cy, 0.78, '#ffe49a'); star(c, cx, cy, 0.5, '#fffaf0');
    });
    for (const [x, y] of [[7, 0], [0, 7]]) wrapped(c, 14, 14, () => { star(c, x, y, 1.15, '#f5c05c'); star(c, x, y, 0.85, '#ffe6a0'); });
    strokes(c, 14, 14, 60, 3, 0.2, false, 0.03);
  }],
  libraryCeiling: [8, 8, 512, 512, c => {   // coffers with a painted night sky
    c.fillStyle = '#8a5636'; c.fillRect(0, 0, 8, 8);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const x = i * 4, y = j * 4;
      block(c, x + 0.4, y + 0.4, 3.2, 3.2, 0.25, '#4a2820'); block(c, x + 0.52, y + 0.4, 2.96, 3.08, 0.22, '#d09a5c'); block(c, x + 0.62, y + 0.62, 2.76, 2.76, 0.2, rise(c, y, y + 4, '#5a4a80', '#46386c'));
      if ((i + j) % 2) { dot(c, x + 2, y + 2, 0.75, '#f0c878'); dot(c, x + 2.32, y + 2.2, 0.62, '#50427a'); } else star(c, x + 2, y + 2, 0.72, '#f0c878');
      for (const [a, b] of [[0.95, 1.1], [3, 0.95], [3.05, 3.05], [1, 2.95]]) star(c, x + a, y + b, 0.13, '#ffe8b0');
    }
    for (const x of [0, 4]) for (const y of [0, 4]) wrapped(c, 8, 8, () => { dot(c, x, y, 0.24, '#5a3222'); dot(c, x, y, 0.18, '#e0ac58'); });
    strokes(c, 8, 8, 40, 1.8, 0.1, false, 0.05);
  }],
};

const pictures = {};
export const SIZE = Object.fromEntries(Object.entries(PICTURES).map(([kind, [w, h]]) => [kind, [w, h]]));
export function picture(kind) {
  if (pictures[kind]) return pictures[kind];
  const [w, h, wide, high, paint] = PICTURES[kind], cv = document.createElement('canvas');
  cv.width = wide; cv.height = high;
  const c = cv.getContext('2d');
  c.setTransform(wide / w, 0, 0, -high / h, 0, high);
  paint(c);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return pictures[kind] = t;
}

const paints = {};
// the material of a wall or floor; `color` tints one of the plain patterns from textures.js
export const painted = (kind, color = 0xffffff) => paints[kind + color] ||= new THREE.MeshLambertMaterial({ vertexColors: true, color, map: PICTURES[kind] ? picture(kind) : tex(kind) });
export const ceilingPaint = (kind, color) => paints[`${kind}^${color}`] ||= new THREE.MeshBasicMaterial({ map: PICTURES[kind] ? picture(kind) : tex(kind), color });

// The Courtyard's ground: paths of cobbles crossing at the fountain (x, z) with a ring round it, and grass that grows over their edges.
// Worked out per pixel, so the whole garden is a few big squares.
export function gardenPaint(x, z) {
  if (paints.garden) return paints.garden;
  const m = paints.garden = new THREE.MeshLambertMaterial({ vertexColors: true, map: groundTex() });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '').replace('#include <color_fragment>', `
      vec2 at = abs(vMapUv * 8.0 - vec2(${x.toFixed(1)}, ${(-z).toFixed(1)}));   // the picture is 8 units wide
      vec4 marks = texture2D(map, vMapUv) - TONE, broad = texture2D(map, vMapUv * 0.13) - TONE;
      float ring = length(at), path = min(min(at.x, at.y) - 2.5, abs(ring - 12.5) - 1.6);   // below 0 on a path
      float over = clamp(path * 0.45, -0.5, 0.5) - marks.r * 0.35 + broad.r * 0.5, grass = smoothstep(-0.012, 0.012, over);
      float tone = mix(marks.b, marks.r, grass);
      diffuseColor.rgb = mix(vec3(0.74, 0.62, 0.50), vec3(0.24, 0.55, 0.16), grass) * 1.36 * (TONE + tone) * (1.0 + broad.g * 1.6);
      diffuseColor.rgb *= vec3(1.0 + tone * 0.25, 1.0, 1.0 - tone * 0.35);
      diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(-0.1, 0.0, over) * (1.0 - grass) + 0.12 * grass * (1.0 - smoothstep(0.012, 0.06, over));`)
      .replaceAll('TONE', GROUND_TONE.toFixed(2));
  };
  m.customProgramCacheKey = () => 'garden';
  return m;
}
