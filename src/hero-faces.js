// The heroes' painted faces: big anime eyes, drawn once per hero in three moods side by side. The skin of the head carries the
// places (`face`, 0 to 1), so a face is part of the hero's own mesh and costs no draw call. Lengths are in game units, like in heroes.py.
import * as THREE from '../vendor/three.module.js';

export const NEUTRAL = 0, DETERMINED = 1, SLEEPY = 2;
const LEFT = -0.45, LOW = 0.78, WIDE = 0.9, HIGH = 0.66, SIZE = 768;   // the piece of the head that is painted; pixels per mood
const EYE = { y: 1.115, gap: 0.168, w: 0.098, h: 0.092 };
const LOOKS = {
  rogue: { iris: ['#6b2410', '#d9731a', '#ffd25a'], ink: '#3a1626', brow: '#8e3416', brows: 1, blush: '255,105,120', mouth: '#5e1f2a', slit: true, wing: 1.35, freckles: true, fang: true },
  ranger: { iris: ['#0c4a34', '#25a85c', '#b6f56a'], ink: '#1d1428', brow: '#241d33', brows: 1.45, blush: '240,90,60', mouth: '#3d1420', raised: 0.022, smirk: true },
  guard: { iris: ['#1c3270', '#4a86dc', '#b4e6ff'], ink: '#241a34', brow: '#6a3a2c', brows: 1.75, blush: '255,110,100', mouth: '#5e1f2a', calm: true, mouthAt: 0.972 },
  // half-closed lids, stars in her eyes, and a third eye that only opens when she means it
  mage: { iris: ['#8a3c0c', '#f0a020', '#fff0a0'], ink: '#1e0f30', brow: '#2a1c48', brows: 0.8, blush: '255,90,210', mouth: '#36105a', wing: 1.15, dreamy: true, stars: true, third: 1.345 },
  tinker: { lights: true, glow: 0.75 },   // a screen: see screen()
};
export const hasFace = id => id in LOOKS;

// where on the picture a point of the head lies; points that are not skin get a place in the empty corner
export function facePlaces(position, tint, scale) {
  const out = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    if (!(tint?.getX(i) > 0.5)) continue;
    out[i * 2] = (position.getX(i) * scale - LEFT) / WIDE;
    out[i * 2 + 1] = (position.getY(i) * scale - LOW) / HIGH;
  }
  return new THREE.BufferAttribute(out, 2);
}

// ---------- brushes ----------
function line(g, p, width, color) {
  g.strokeStyle = color; g.lineWidth = width;
  g.beginPath(); g.moveTo(p[0], p[1]);
  if (p.length === 6) g.quadraticCurveTo(...p.slice(2)); else g.bezierCurveTo(...p.slice(2));
  g.stroke();
}
const oval = (g, x, y, rx, ry, fill, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } };

function star(g, x, y, r, fill) {   // four points, like a twinkle
  g.beginPath(); g.moveTo(x, y - r);
  for (const [a, b] of [[r, 0], [0, r], [-r, 0], [0, -r]]) g.quadraticCurveTo(x, y, x + a, y + b);
  g.fillStyle = fill; g.fill();
  oval(g, x, y, r * 0.4, r * 0.4, fill);
}

// one eye around (0, 0), y downwards, the temple at +x. side: -1 or 1, to keep the sparkles on the same side in both eyes
function openEye(g, L, side, determined) {
  const { w, h } = EYE, lash = 0.027, flick = 0.04 * (L.wing || 1);
  const inner = determined ? 0.43 : L.dreamy ? 0.62 : 1.02, outer = determined ? 1.39 : L.dreamy ? 0.98 : 1.42, a = determined ? 0.018 : 0.022, b = determined ? -0.058 : -0.04;
  const lid = () => { g.moveTo(-w, a); g.bezierCurveTo(-w * 0.86, -h * inner, w * 0.62, -h * outer, w, b); };
  g.save();
  g.beginPath(); lid(); g.bezierCurveTo(w * 0.98, h * 1.28, -w * 0.8, h * 1.3, -w, a); g.closePath(); g.clip();
  const white = g.createLinearGradient(0, -h, 0, h);
  white.addColorStop(0, '#c9c3e0'); white.addColorStop(0.45, '#fff');
  g.fillStyle = white; g.fillRect(-w * 1.2, -h * 1.2, w * 2.4, h * 2.4);
  // the iris: dark on top, light at the bottom, with a pale pool of light
  const x = -0.007, y = -0.004, rx = 0.058, ry = 0.092, iris = g.createLinearGradient(0, y - ry, 0, y + ry);
  [L.ink, ...L.iris].forEach((c, k) => iris.addColorStop([0, 0.3, 0.62, 1][k], c));
  g.save(); oval(g, x, y, rx, ry, iris); g.clip();
  g.globalAlpha = 0.75; oval(g, x, y + ry * 0.78, rx * 0.68, ry * 0.3, L.iris[2]);
  g.restore();
  oval(g, x, y - ry * 0.04, rx * (L.slit ? 0.4 : 0.46), ry * 0.52, L.ink);
  oval(g, x, y, rx, ry); g.strokeStyle = L.ink; g.lineWidth = 0.009; g.stroke();
  g.beginPath(); lid(); g.strokeStyle = 'rgba(40,16,60,.35)'; g.lineWidth = lash * 2.1; g.stroke();   // the lid's shadow
  g.scale(side, 1);
  const low = determined ? 0.028 : L.dreamy ? 0.03 : 0;
  if (L.stars) star(g, side * x - rx * 0.3, y - ry * 0.34 + low, 0.03, '#fff');
  else oval(g, side * x - rx * 0.36, y - ry * 0.38 + low, 0.02, determined ? 0.019 : 0.024, '#fff', -0.15);
  oval(g, side * x + rx * 0.42, y + ry * 0.42, 0.0092, 0.0096, '#fff');
  g.restore();
  // lashes: thin at the nose, thick outside, ending in a wing
  g.fillStyle = L.ink;
  g.beginPath(); g.moveTo(-w - 0.004, a + 0.004);
  g.bezierCurveTo(-w * 0.9, -h * inner - lash * 0.9, w * 0.6, -h * outer - lash * 1.5, w + flick, b - flick * 0.55);
  g.quadraticCurveTo(w + flick * 0.3, b + 0.004, w - 0.002, b + lash * 0.75);
  g.bezierCurveTo(w * 0.62, -h * outer + lash * 0.25, -w * 0.82, -h * inner + lash * 0.2, -w - 0.004, a + 0.004); g.fill();
  if (L.wing) {
    g.beginPath(); g.moveTo(w * 0.86, b - 0.03); g.quadraticCurveTo(w + flick * 0.5, b - 0.045, w + flick * 0.95, b - 0.062);
    g.quadraticCurveTo(w + flick * 0.45, b - 0.018, w * 0.93, b); g.fill();
  }
  g.globalAlpha = 0.75; line(g, [w * 0.2, h * 0.955, w * 0.62, h * 0.9, w * 0.86, h * 0.5], 0.008, L.ink); g.globalAlpha = 1;
}
function shutEye(g, L) {
  const { w, h } = EYE, y = h * 0.32, t = 0.021;
  line(g, [-w * 0.95, y - 0.012, -w * 0.4, y + h * 0.36, w * 0.45, y + h * 0.36, w * 1.02, y - 0.018], t, L.ink);
  line(g, [w * 0.72, y + 0.008, w * 0.95, y + 0.02, w * 1.18, y + 0.018], t * 0.7, L.ink);
  if (L.wing) line(g, [w * 0.42, y + 0.024, w * 0.55, y + 0.045, w * 0.74, y + 0.05], t * 0.6, L.ink);
}
function brow(g, L, mood, side) {
  const { w } = EYE, up = side > 0 && L.raised || 0, t = 0.024 * L.brows, y = -0.135 + (mood === SLEEPY ? 0.045 : mood === DETERMINED ? 0.022 : 0);
  const p = mood === DETERMINED ? [-w * 0.72, y + 0.034, 0, y - 0.004, w * 0.92, y - 0.03] : mood === SLEEPY ? [-w * 0.5, y - 0.006, w * 0.2, y - 0.02, w * 0.85, y + 0.012]
    : L.calm ? [-w * 0.62, y + 0.012, w * 0.1, y - 0.004, w * 0.86, y + 0.004] : [-w * 0.6, y + 0.004 - up, w * 0.15, y - 0.02 - up, w * 0.88, y - 0.012 - up];
  g.fillStyle = L.brow;
  g.beginPath(); g.moveTo(p[0], p[1] - t * 0.5); g.quadraticCurveTo(p[2], p[3] - t * 0.75, p[4], p[5]);
  g.quadraticCurveTo(p[2], p[3] + t * 0.6, p[0] + 0.004, p[1] + t * 0.5); g.quadraticCurveTo(p[0] - t * 0.4, p[1], p[0], p[1] - t * 0.5); g.fill();
}
// around the middle of the mouth
function mouth(g, L, mood) {
  if (mood === SLEEPY) { oval(g, 0, 0.004, 0.02, 0.024, '#8a2438'); g.strokeStyle = L.mouth; g.lineWidth = 0.009; g.stroke(); return; }
  if (mood === DETERMINED && L.fang) {   // a bold grin
    const w = 0.057, h = 0.061;
    const lips = new Path2D();
    lips.moveTo(-w, -h * 0.25); lips.quadraticCurveTo(0, h * 0.05, w, -h * 0.25); lips.bezierCurveTo(w * 0.85, h, -w * 0.85, h, -w, -h * 0.25); lips.closePath();
    g.fillStyle = '#8a2438'; g.fill(lips);
    g.save(); g.clip(lips); oval(g, 0, h * 0.78, w * 0.6, h * 0.42, '#ff8a8e');
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * 0.22, -h * 0.4); g.lineTo(w * 0.8, -h * 0.4); g.lineTo(w * 0.5, h * 0.4); g.fill(); g.restore();
    g.strokeStyle = L.mouth; g.lineWidth = 0.0115; g.stroke(lips);
    return;
  }
  line(g, mood === DETERMINED ? [-0.049, 0.005, 0.007, 0.014, 0.057, -0.016] : L.smirk ? [-0.046, 0.008, 0.016, 0.027, 0.059, -0.024] : L.calm ? [-0.046, -0.006, 0, 0.028, 0.046, -0.006]
    : L.dreamy ? [-0.036, -0.003, 0, 0.024, 0.036, -0.003] : [-0.049, -0.005, 0, 0.03, 0.057, -0.019], 0.0135, L.mouth);
  if (L.fang && mood === NEUTRAL) {
    g.fillStyle = '#fff'; g.strokeStyle = L.mouth; g.lineWidth = 0.0054;
    g.beginPath(); g.moveTo(0.014, 0.012); g.lineTo(0.04, 0); g.lineTo(0.031, 0.036); g.closePath(); g.fill(); g.stroke();
  }
}

// the third eye, upright on the brow: a sleeping lid, or wide open
function thirdEye(g, L, open) {
  if (!open) {
    line(g, [-0.04, -0.004, 0, 0.026, 0.04, -0.004], 0.013, L.ink);
    for (const x of [-0.022, 0, 0.022]) line(g, [x, 0.01, x * 1.2, 0.02, x * 1.45, 0.028 - Math.abs(x) * 0.25], 0.007, L.ink);
    return;
  }
  const almond = new Path2D();
  almond.moveTo(0, -0.056); almond.quadraticCurveTo(0.056, 0, 0, 0.056); almond.quadraticCurveTo(-0.056, 0, 0, -0.056); almond.closePath();
  const iris = g.createLinearGradient(0, -0.05, 0, 0.05);
  [L.ink, ...L.iris].forEach((c, k) => iris.addColorStop([0, 0.25, 0.6, 1][k], c));
  g.fillStyle = iris; g.fill(almond);
  oval(g, 0, 0, 0.007, 0.03, L.ink);
  g.strokeStyle = L.ink; g.lineWidth = 0.011; g.stroke(almond);
  star(g, -0.008, -0.018, 0.018, '#fff');
}

// Tinker's screen: everything is light. The eyes keep the others' cut, but are lamps
function screen(g, mood) {
  const AMBER = '#ffc838', w = 0.07, h = 0.088;
  g.shadowColor = 'rgba(255,160,40,.85)'; g.shadowBlur = 14;
  for (const side of [-1, 1]) {
    g.save(); g.translate(side * 0.142, -1.135); g.scale(side, 1);
    if (mood === SLEEPY) line(g, [-w * 0.9, 0.012, -w * 0.4, 0.05, w * 0.4, 0.05, w * 0.95, 0.006], 0.02, AMBER);
    else {
      const determined = mood === DETERMINED, eye = new Path2D();
      eye.moveTo(-w, determined ? 0.012 : 0);
      if (determined) eye.quadraticCurveTo(0, -h * 0.72, w, -h * 0.9); else eye.bezierCurveTo(-w, -h * 1.3, w, -h * 1.3, w, 0);
      eye.bezierCurveTo(w * 1.02, h * 1.25, -w * 0.96, h * 1.25, -w, determined ? 0.012 : 0); eye.closePath();
      const lamp = g.createLinearGradient(0, -h, 0, h);
      lamp.addColorStop(0, '#ff8a1c'); lamp.addColorStop(0.55, AMBER); lamp.addColorStop(1, '#fff2a0');
      g.fillStyle = lamp; g.fill(eye);
      g.shadowBlur = 0;
      oval(g, -0.004, 0.012, w * 0.36, h * 0.46, '#8a3410');
      g.scale(side, 1);
      oval(g, -0.02, determined ? -0.006 : -0.026, 0.017, 0.02, '#fff'); oval(g, 0.02, 0.036, 0.009, 0.009, '#fff');
      g.shadowBlur = 14;
    }
    g.restore();
    if (mood === DETERMINED) { g.save(); g.translate(side * 0.142, -1.135); g.scale(side, 1); line(g, [-w * 0.75, -0.066, 0, -0.098, w, -0.118], 0.015, AMBER); g.restore(); }
    g.save(); g.shadowBlur = 0; g.globalAlpha = 0.85; oval(g, side * 0.232, -1.032, 0.032, 0.017, '#ff6a8c'); g.restore();
  }
  if (mood === SLEEPY) {
    oval(g, 0, -1.005, 0.015, 0.017); g.strokeStyle = AMBER; g.lineWidth = 0.011; g.stroke();
    for (const [x, y, r] of [[0.13, 1.225, 0.016], [0.178, 1.262, 0.022]]) {   // z z
      g.beginPath(); g.moveTo(x - r, -y - r); g.lineTo(x + r, -y - r); g.lineTo(x - r, -y + r); g.lineTo(x + r, -y + r); g.lineWidth = 0.009; g.stroke();
    }
  } else line(g, mood === DETERMINED ? [-0.04, -1.006, 0.006, -0.996, 0.05, -1.024] : [-0.05, -1.024, 0, -0.972, 0.05, -1.024], 0.0165, AMBER);
  g.shadowBlur = 0;
}

const pictures = {};
function picture(id) {
  if (pictures[id]) return pictures[id];
  const L = LOOKS[id], c = document.createElement('canvas'), k = SIZE / WIDE;
  c.width = SIZE * 3; c.height = Math.round(HIGH * k);
  const g = c.getContext('2d');
  for (const mood of [NEUTRAL, DETERMINED, SLEEPY]) {
    g.setTransform(k, 0, 0, k, SIZE * mood - LEFT * k, (LOW + HIGH) * k);   // now x as on the head, and y = -height
    g.lineCap = g.lineJoin = 'round';
    if (L.lights) { screen(g, mood); continue; }
    if (L.third) { g.save(); g.translate(0, -L.third); thirdEye(g, L, mood === DETERMINED); g.restore(); }
    for (const side of [-1, 1]) {
      g.save(); g.translate(side * 0.285, -0.985); g.scale(1, 0.62);
      const blush = g.createRadialGradient(0, 0, 0, 0, 0, 0.06);
      blush.addColorStop(0, `rgba(${L.blush},.5)`); blush.addColorStop(0.55, `rgba(${L.blush},.37)`); blush.addColorStop(1, `rgba(${L.blush},0)`);
      oval(g, 0, 0, 0.06, 0.06, blush); g.restore();
      if (L.freckles) for (const [x, y] of [[0.235, 0.972], [0.268, 0.957], [0.3, 0.975]]) oval(g, side * x, -y, 0.0065, 0.0065, 'rgba(176,84,48,.75)');
      g.save(); g.translate(side * EYE.gap, -EYE.y); g.scale(side, 1);
      if (mood === SLEEPY) shutEye(g, L); else openEye(g, L, side, mood === DETERMINED);
      brow(g, L, mood, side); g.restore();
    }
    g.save(); g.translate(0, -(L.mouthAt || 0.952)); mouth(g, L, mood); g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return pictures[id] = t;
}

// Puts the face on a material: call it from onBeforeCompile, after every other change of the colour. mood: { value }, shared with the hero.
export function addFace(s, id, mood) {
  s.uniforms.facePicture = { value: picture(id) };
  s.uniforms.mood = mood;
  s.uniforms.faceGlow = { value: LOOKS[id].glow || 0.3 };
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 face; varying vec2 vFace;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = face;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D facePicture; uniform float mood; uniform float faceGlow; varying vec2 vFace;')
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec4 drawn = texture2D(facePicture, vec2((clamp(vFace.x, 0.004, 0.996) + mood) / 3.0, vFace.y));
      diffuseColor.rgb = mix(diffuseColor.rgb, drawn.rgb, drawn.a);`)
    .replace('#include <lights_lambert_fragment>', 'totalEmissiveRadiance = mix(totalEmissiveRadiance, drawn.rgb * faceGlow, drawn.a);\n#include <lights_lambert_fragment>');
}
