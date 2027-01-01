import { N, CELL, HALF, FLOOR, GATE, PROP } from './map.js';
import { HEROES } from './classes.js';
import { POWERUPS } from './waves.js';
import { portraits } from './characters.js';
import { PRANKS } from './pranks.js';
import { ITEMS } from './items.js';
import { SPRINT } from './player.js';

const $ = id => document.getElementById(id);

// perk names and station colours: the shops (main.js) and the perks panel share this
export const PERKS = {
  hearty: { name: 'Hearty', color: 0xd85040 },
  quick: { name: 'Nimble', color: 0x50b0e0 },
  swift: { name: 'Breeze', color: 0x70c850 },
  fizz: { name: 'Fizz', color: 0xff7ab8 },
};

// the cells of assets/hud/guns.png and icons.png, in the order of tools/blender/hud.py; a gun that is not listed shows only its name
const HUD_GUNS = ['acorn', 'bramble', 'ironbark', 'thunder', 'longreach', 'bubble', 'honey', 'spark', 'drill', 'comet', 'popper', 'pinwheel', 'tripop', 'seltzer'];
const HUD_ICONS = ['guard', 'ranger', 'mage', 'rogue', 'tinker', 'coin'];
const BLOCK = 25;   // health or shield in one block of the bar
const BAR = { perPoint: 2.84, widest: 560, blocks: 40 };   // widths in HUD units, see --u in style.css; with more blocks than that each stands for more

const initials = name => name.split(' ').map(w => w[0]).join('');   // Fuzzy Mushroom: FM

export function createUI() {
  let msgTime = 0, hitTime = 0, shownItem = null, shownPerks = null, shownBar = '', shownGuns = '', blocks = [], purse = {}, lastShield = 0;
  const tiles = { c: document.createElement('canvas') };
  const mini = $('minimap').getContext('2d');
  const text = (id, v) => { const el = $(id); if (el.textContent !== String(v)) el.textContent = v; };

  const style = (el, k, v) => { if (el.style[k] !== v) el.style[k] = v; };
  // without the pictures the HUD shows names instead
  for (const name of ['guns', 'icons']) {
    const img = new Image();
    img.onload = () => $('hud').classList.add(name + '-ok');
    img.src = `assets/hud/${name}.png`;
  }
  const cell = (el, list, id) => { el.style.setProperty('--cell', `${list.indexOf(id) / (list.length - 1) * 100}%`); };
  cell($('coin').firstChild, HUD_ICONS, 'coin');

  // One slanted block per 25 health, then blue ones for the shield (player.shield, player.maxShield; not every game has them).
  // A long row gets narrower blocks. Used up shield blocks go away, because a shield never grows back.
  function healthBar(p) {
    const shield = Math.max(0, p.shield || 0), most = Math.max(shield, p.maxShield || 0), total = p.maxHp + (shield ? most : 0);
    const block = Math.max(BLOCK, total / BAR.blocks), count = Math.ceil(shield / block);
    const key = `${p.maxHp} ${shield ? most : 0} ${count}`, box = $('hpbar');
    if (key !== shownBar) {
      shownBar = key;
      box.textContent = '';
      blocks = [];
      const per = Math.min(BAR.perPoint, BAR.widest / total);
      const add = (from, size, blue) => {
        const el = document.createElement('div'), fill = document.createElement('i');
        if (blue) el.className = 'shield';
        el.style.width = `calc(var(--u) * ${(size * per).toFixed(2)})`;
        el.append(fill);
        box.append(el);
        blocks.push({ fill, from, size, blue });
      };
      for (let k = 0; k < p.maxHp; k += block) add(k, Math.min(block, p.maxHp - k), false);
      for (let k = 0; k < count; k++) add(k * block, Math.min(block, most - k * block), true);
    }
    for (const b of blocks) style(b.fill, 'width', `${(Math.max(0, Math.min(1, ((b.blue ? shield : p.hp) - b.from) / b.size)) * 100).toFixed(1)}%`);
    if (shield < lastShield) { box.classList.remove('struck'); void box.offsetWidth; box.classList.add('struck'); }   // the shield took a hit
    lastShield = shield;
    text('hptext', Math.ceil(p.hp));
    text('hpmax', `/ ${p.maxHp}`);
    text('shieldtext', shield ? `+${Math.ceil(shield)}` : '');
  }

  // the coins, and for a moment what was just earned
  function coins(dt, g) {
    if (purse.player !== g.player) purse = { player: g.player, had: g.coins, gain: 0, time: 0 };   // a new run
    if (g.coins > purse.had) { purse.gain = (purse.time > 0 ? purse.gain : 0) + g.coins - purse.had; purse.time = 2; }
    purse.had = g.coins;
    purse.time = Math.max(0, purse.time - dt);
    text('coins', Math.floor(g.coins).toLocaleString('en-US'));
    if (purse.time > 0) text('gain', `+${Math.round(purse.gain).toLocaleString('en-US')}`);
    style($('gain'), 'opacity', String(Math.min(1, purse.time * 2)));
  }

  function guns(g) {
    const gun = g.guns[g.slot], other = g.guns[1 - g.slot], key = `${g.slot} ${gun.id} ${other?.id}`;
    if (key !== shownGuns) {   // the silhouettes change only with the guns
      shownGuns = key;
      for (const [id, el] of [[gun.id, $('gun1')], [other?.id, $('gun2')]]) { el.classList.toggle('unknown', !HUD_GUNS.includes(id)); cell(el, HUD_GUNS, id); }
      $('slot2').classList.toggle('hidden', !other);
      text('gunname', gun.name);
      text('slot2key', 2 - g.slot);
      text('gun2name', other ? other.name : '');
    }
    const busy = g.reloading > 0;
    $('ammo').classList.toggle('busy', busy);
    text('clip', busy ? 'Reloading' : gun.clip);
    text('reserve', busy ? '' : `/ ${gun.ammo}`);
  }

  function ability(g) {
    const ab = g.ability, box = $('ability'), ready = !ab.active && !(ab.wait > 0);
    if (box.dataset.hero !== g.player.info.id) { box.dataset.hero = g.player.info.id; cell($('abicon'), HUD_ICONS, g.player.info.id); text('abname', ab.name); }
    box.classList.toggle('ready', ready);
    box.classList.toggle('active', !!ab.active);
    text('abstate', ready || ab.active ? '' : Math.ceil(ab.wait));
    style($('abfill'), 'height', `${(ab.active ? 100 : 100 - ab.wait / ab.cooldown * 100).toFixed(1)}%`);
  }

  const ui = {
    hero: 'guard',
    show(state) {
      $('menu').classList.toggle('hidden', state !== 'menu');
      $('pause').classList.toggle('hidden', state !== 'paused');
      $('over').classList.toggle('hidden', state !== 'over');
      $('hud').classList.toggle('hidden', state === 'menu');
      if (state === 'menu') { $('splat').classList.remove('go'); $('splat').textContent = ''; }
    },
    message(t, time = 2.5) { $('msg').textContent = t; msgTime = time; },
    // cream blobs cover the screen and fade over 2.5 s
    splat() {
      const box = $('splat');
      box.classList.remove('go');
      box.textContent = '';
      for (let i = 0; i < 9; i++) {
        const b = document.createElement('i'), size = 18 + Math.random() * 22;
        b.style.cssText = `left:${8 + Math.random() * 84}%;top:${8 + Math.random() * 84}%;width:${size}vmin;height:${size * 0.9}vmin;background:${['#fff3d6', '#ffe6f0', '#fff9e8'][i % 3]}`;
        box.appendChild(b);
      }
      void box.offsetWidth;
      box.classList.add('go');
      // clear it once faded, or re-showing the HUD replays the animation and the cream comes back
      box.onanimationend = () => { box.classList.remove('go'); box.textContent = ''; };
    },
    hit(cap) { hitTime = 0.12; $('hitmark').style.color = cap ? '#ffd83d' : '#fff'; },
    result(wave, poofs, best) {
      $('result').textContent = `You reached wave ${wave} and sent ${poofs} monsters home. Best wave: ${best}.`;
    },
    heroes() {
      const box = $('heroes');
      const pictures = portraits();
      for (const h of HEROES) {
        const b = document.createElement('button');
        b.className = 'hero';
        b.dataset.hero = h.id;
        b.innerHTML = `<span class="who"></span><img src="${pictures[h.id]}" alt=""><b>${h.name}</b><u>${h.role}</u>${h.perk}<em>Q: ${h.ability.name}</em>${h.ability.text}`;
        b.onclick = () => ui.pick(h.id);
        box.appendChild(b);
      }
      ui.cards(() => [], false, []);
      const best = localStorage.getItem('sporefall.best');
      text('best', best ? `Best wave: ${best}` : '');
    },
    // mark the chosen card, and badge everyone who has a hero: You, then teammates' initials (others(hero) gives their names); clashes: heroes that several players have
    cards(others, inRoom, clashes) {
      for (const b of $('heroes').children) {
        const hero = b.dataset.hero, mine = hero === ui.hero, who = b.querySelector('.who');
        b.classList.toggle('sel', mine);
        b.classList.toggle('clash', clashes.some(c => c.hero === hero));
        who.textContent = '';
        const badge = (words, title) => { const el = who.appendChild(document.createElement('span')); el.textContent = words; el.title = title; return el; };
        if (mine && inRoom) badge('You', '').className = 'you';
        for (const name of others(hero)) badge(initials(name), name);
      }
      // the line is always there in a room, so the cards don't jump when a clash comes or goes
      const line = $('clash'), and = names => `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
      line.classList.toggle('hidden', !inRoom);
      line.classList.toggle('bad', clashes.length > 0);
      line.textContent = clashes.map(c => `${and(c.names)} ${c.names.length > 2 ? 'all' : 'both'} picked ${HEROES.find(h => h.id === c.hero).name}. ${['One of you needs', 'Two of you need', 'Three of you need', 'Four of you need'][c.names.length - 2]} to switch.`).join('\n') || 'Pick any hero. Everyone needs a different one.';
    },
    // everybody in the room; textContent, since names come over the network
    players(seats, me, clashes) {
      const box = $('players');
      box.textContent = '';
      for (const [id, { name, hero }] of Object.entries(seats)) {
        const row = document.createElement('div');
        const add = (tag, words) => { const el = document.createElement(tag); el.textContent = words; row.appendChild(el); };
        if (id === me) { row.className = 'me'; add('i', 'YOU'); } else add('u', initials(name));   // the same badges as on the cards
        row.classList.toggle('clash', clashes.some(c => c.hero === hero));
        add('b', name);
        add('span', HEROES.find(h => h.id === hero)?.name || '');
        if (id === 'host') add('em', 'HOST');
        box.appendChild(row);
      }
    },
    update(dt, g) {
      msgTime -= dt; hitTime -= dt;
      $('msg').style.opacity = Math.max(0, Math.min(1, msgTime));
      $('hitmark').style.opacity = hitTime > 0 ? 1 : 0;
      const p = g.player, gun = g.guns[g.slot];
      text('wave', Math.max(1, g.waves.wave));
      text('left', g.waves.active ? `${g.waves.left()} left` : `Next in ${Math.ceil(g.waves.rest)}`);
      healthBar(p);
      coins(dt, g);
      guns(g);
      ability(g);
      const run = $('sprintbar');   // shown only while the sprint meter is not full; red while locked
      run.classList.toggle('hidden', p.down || p.stamina >= SPRINT.max);
      run.classList.toggle('locked', p.sprintLock > 0);
      $('sprintfill').style.width = `${p.stamina / SPRINT.max * 100}%`;
    const owned = Object.keys(p.perks).filter(k => PERKS[k]), key = owned.join();
      if (key !== shownPerks) {   // rebuild the chips only when the set changes; a new perk pops
        const box = $('perks'), grew = owned.length > (shownPerks || '').split(',').filter(Boolean).length;
        box.textContent = '';
        for (const k of owned) {
          const chip = document.createElement('span'), dot = document.createElement('i');
          dot.style.background = '#' + PERKS[k].color.toString(16).padStart(6, '0');
          chip.append(dot, PERKS[k].name);
          box.append(chip);
        }
        box.classList.toggle('hidden', !owned.length);
        if (grew && shownPerks !== null) { box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash'); }
        shownPerks = key;
      }
      const meter = $('windmeter'), wound = gun.windup && g.wind > 0;   // wind-up guns: a brass ring fills while winding
      meter.classList.toggle('hidden', !wound);
      if (wound) { meter.style.setProperty('--w', `${g.wind / gun.windup * 360}deg`); meter.classList.toggle('full', g.wind >= gun.windup * 0.98); }
      text('prompt', g.prompt || (p.chill > 0 ? 'Slowed!' : ''));
      text('power', Object.entries(g.power).filter(([, t]) => t > 0).map(([k, t]) => `${POWERUPS[k].name} ${Math.ceil(t)}s`).join('   '));
      $('hurt').style.opacity = Math.max(0, 1 - p.hp / p.maxHp) * (p.sinceHurt < 0.3 ? 1 : 0.7);
      // a screen tint and a timer badge while a teammate's prank is on me
      const pr = p.prank, look = pr && PRANKS[pr.fx], badge = $('prankbadge');
      const tint = look?.verb ? `inset 0 0 110px 30px ${look.color}` : '';
      if ($('prank').style.boxShadow !== tint && tint) $('prank').style.boxShadow = tint;
      $('prank').style.opacity = tint ? Math.min(1, pr.t * 2) * 0.55 : 0;
      $('slipdrips').classList.toggle('on', pr?.fx === 'slip');   // pale-blue drips run down the screen edges
      badge.classList.toggle('hidden', !look?.verb);
      if (look?.verb) {
        if (badge.dataset.fx !== pr.fx) { badge.dataset.fx = pr.fx; badge.innerHTML = `<span>${look.icon}</span>`; }
        badge.style.setProperty('--p', `${pr.t / pr.dur * 360}deg`);
      }
      const held = g.items?.held || null, box = $('itembox');
      box.classList.toggle('hidden', !held);
      if (held !== shownItem) {
        shownItem = held;
        if (held) {
          text('itemicon', ITEMS[held].icon);
          text('itemname', ITEMS[held].name);
          box.classList.remove('flash');
          void box.offsetWidth;
          box.classList.add('flash');
        }
      }
      ui.minimap(g);
    },
    minimap(g) {
      const { map, player, monsters } = g, W = 160, span = 70, k = W / span;
      mini.fillStyle = '#1d2a18';
      mini.fillRect(0, 0, W, W);
      mini.save();
      // rotate so the way you face is up
      mini.translate(W / 2, W / 2);
      mini.rotate(player.yaw - Math.PI);
      mini.scale(k, k);
      mini.translate(-player.pos.x, -player.pos.z);
      let open = 0; for (const x of map.gates) if (x.open) open++;
      if (tiles.map !== map || tiles.open !== open) {   // repaint only for a new map or an opened gate
        Object.assign(tiles, { map, open }); tiles.c.width = tiles.c.height = N;
        const x = tiles.c.getContext('2d');
        for (let k = 0; k < N * N; k++) { const t = map.grid[k]; if (t !== FLOOR && t !== GATE && t !== PROP) continue; x.fillStyle = t === FLOOR ? '#9a8c68' : t === GATE ? '#e0902c' : '#5c5240'; x.fillRect(k % N, k / N | 0, 1, 1); }
      }
      mini.imageSmoothingEnabled = false;
      mini.drawImage(tiles.c, -HALF, -HALF, N * CELL, N * CELL);
      const dot = (x, z, c, r) => { mini.fillStyle = c; mini.beginPath(); mini.arc(x, z, r, 0, 7); mini.fill(); };
      for (const s of map.stations) if (s.type !== 'chest' && (s.z > -80 || !map.gates[0].sealed)) dot(s.x, s.z, '#7ae0ff', 1.3);   // the chest has to be found
      for (const d of g.drops) dot(d.mesh.position.x, d.mesh.position.z, d.item ? '#' + ITEMS[d.type].color.toString(16).padStart(6, '0') : '#70ff70', d.item ? 1.7 : 1.2);
      for (const m of monsters.list) dot(m.pos.x, m.pos.z, '#ff4a3a', m.boss ? 2.6 : 1);
      // teammates: pinned to the edge when far, gold and pulsing when asleep
      if (g.coop?.on()) for (const t of g.coop.mates.values()) {
        let dx = t.pos.x - player.pos.x, dz = t.pos.z - player.pos.z;
        const d = Math.hypot(dx, dz), lim = span / 2 - 4, far = d > lim;
        if (far) { dx *= lim / d; dz *= lim / d; }
        mini.lineWidth = 0.6;
        mini.strokeStyle = '#0b2a33';
        mini.fillStyle = t.down ? '#ffd040' : '#8ff0ff';
        mini.beginPath();
        mini.arc(player.pos.x + dx, player.pos.z + dz, (far ? 1.8 : 2.2) + (t.down ? Math.sin(performance.now() / 150) * 0.6 : 0), 0, 7);
        mini.fill();
        mini.stroke();
      }
      mini.restore();
      mini.fillStyle = '#fff';
      mini.beginPath();
      mini.moveTo(W / 2, W / 2 - 7);
      mini.lineTo(W / 2 + 5, W / 2 + 5);
      mini.lineTo(W / 2 - 5, W / 2 + 5);
      mini.fill();
    },
  };
  return ui;
}
