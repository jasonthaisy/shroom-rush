import { N, CELL, HALF, FLOOR, GATE, PROP } from './map.js';
import { HEROES } from './classes.js';
import { POWERUPS } from './waves.js';
import { portraits } from './characters.js';
import { PRANKS } from './pranks.js';
import { ITEMS } from './items.js';
import { SPRINT } from './player.js';
import { initials, NAME_LENGTH } from './names.js';
import { arrow, zz, mateColor } from './mates.js';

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
const BLOCK = 25;   // health in one block of the bar
const FILL = 0.6;   // seconds the blue takes to fill up after putting a shield on
const BAR = { perPoint: 2.84, widest: 560, blocks: 40 };   // widths in HUD units, see --u in style.css; with more blocks than that each stands for more

// the list of keys, on the pause screen and behind Controls
const CONTROLS = [['W A S D', 'Move'], ['Shift', 'Sprint'], ['Space', 'Jump'], ['Mouse', 'Aim'], ['Click', 'Fire'], ['Right-click', 'Zoom'], ['R', 'Reload'], ['Q', 'Special'], ['F', 'Use item'],
  ['E', 'Buy, repair, wake'], ['1 2 / wheel', 'Swap gun'], ['M', 'Mute'], ['Esc', 'Pause']];

export function createUI() {
  let panel = null, msgTime = 0, hitTime = 0, shownItem = null, shownPerks = null, shownBar = '', shownGuns = '', blocks = [], purse = {}, blue = {};
  const tiles = { c: document.createElement('canvas') };
  const mini = $('minimap').getContext('2d');
  const text = (id, v) => { const el = $(id); if (el.textContent !== String(v)) el.textContent = v; };

  const style = (el, k, v) => { if (el.style[k] !== v) el.style[k] = v; };
  // without the pictures the HUD shows names instead
  for (const name of ['guns', 'icons']) {
    const img = new Image();
    img.onload = () => { for (const id of ['hud', 'menu']) $(id).classList.add(name + '-ok'); };
    img.src = `assets/hud/${name}.png`;
  }
  const cell = (el, list, id) => { el.style.setProperty('--cell', `${list.indexOf(id) / (list.length - 1) * 100}%`); };
  cell($('coin').firstChild, HUD_ICONS, 'coin');

  // One slanted block per 25 health. The shield (player.shield) lies over them in blue from the left;
  // as it is used up, the health under it comes out again. It lets a little through: brighter over health, darker where health is missing.
  // A shield longer than the health gets blocks of its own at the end, until it is down to the length of the health.
  function healthBar(dt, p) {
    const shield = Math.max(0, p.shield || 0), box = $('hpbar');
    const long = shield > p.maxHp ? Math.ceil(shield / BLOCK) * BLOCK : p.maxHp;
    if (`${p.maxHp} ${long}` !== shownBar) {
      shownBar = `${p.maxHp} ${long}`;
      box.textContent = '';
      blocks = [];
      const block = Math.max(BLOCK, long / BAR.blocks), per = Math.min(BAR.perPoint, BAR.widest / long);
      for (let from = 0, size; from < long; from += size) {
        const el = document.createElement('div'), fill = document.createElement('i'), over = document.createElement('i'), spare = from >= p.maxHp;
        size = Math.min(block, (spare ? long : p.maxHp) - from);
        el.className = spare ? 'spare' : '';
        over.className = 'shield';
        el.style.width = `calc(var(--u) * ${(size * per).toFixed(2)})`;
        el.append(fill, over);
        box.append(el);
        blocks.push({ fill, over, from, size });
      }
    }
    // putting one on fills the blue up quickly; a hit shows at once (the shield itself counts in full from the start)
    if (blue.player !== p) blue = { player: p, had: shield, shown: shield, from: shield, to: shield, time: FILL };   // a new run
    const struck = shield < blue.had;
    if (shield > blue.had) Object.assign(blue, { from: blue.shown, to: shield, time: 0 });
    blue.had = shield;
    blue.time = Math.min(FILL, blue.time + dt);
    blue.shown = Math.min(shield, blue.from + (blue.to - blue.from) * (1 - (1 - blue.time / FILL) ** 3));
    const share = (v, b) => `${(Math.max(0, Math.min(1, (v - b.from) / b.size)) * 100).toFixed(1)}%`;
    for (const b of blocks) { style(b.fill, 'width', share(p.hp, b)); style(b.over, 'width', share(blue.shown, b)); }
    if (struck) { box.classList.remove('struck'); void box.offsetWidth; box.classList.add('struck'); }   // the shield took a hit
    text('hptext', Math.ceil(p.hp));
    text('hpmax', `/ ${p.maxHp}`);
    text('shieldtext', shield ? `+${Math.ceil(blue.shown)}` : '');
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
    box.classList.toggle('active', !!(ab.active || ab.aiming));
    text('abstate', ready || ab.active ? '' : Math.ceil(ab.wait));
    style($('abfill'), 'height', `${(ab.active ? 100 : 100 - ab.wait / ab.cooldown * 100).toFixed(1)}%`);
  }

  // my name turns into a text field: Enter or a click elsewhere keeps it, Escape does not
  function typeName(el) {
    if (el.querySelector('input')) return;
    const word = el.querySelector('.name'), field = document.createElement('span'), input = document.createElement('input');
    field.className = 'field';
    Object.assign(input, { id: 'myname', value: word.textContent, maxLength: NAME_LENGTH, autocomplete: 'off', spellcheck: false });
    input.setAttribute('aria-label', 'Your name');
    let done = false;
    const close = keep => {
      if (done) return;
      done = true;
      field.remove();
      word.classList.remove('hidden');
      if (keep && input.value.trim() !== word.textContent) ui.rename(input.value);
    };
    input.onkeydown = e => { if (e.code === 'Enter' || e.code === 'NumpadEnter') close(true); if (e.code === 'Escape') close(false); };
    input.onblur = () => close(true);
    word.classList.add('hidden');
    field.append(input);
    el.prepend(field);
    input.select();
    input.focus();
  }

  // The lists of what you can do. One item is always chosen, by mouse, Tab or the arrow keys, and Enter does it. At first it is the
  // top one; where that is hidden (a guest cannot start) none is, so that the bar does not point at leaving.
  const shown = list => [...list.children].filter(x => !x.classList.contains('hidden'));
  const button = item => item.matches('button') ? item : item.querySelector('button');
  function choose(list, item) {
    for (const x of list.children) x.classList.toggle('on', x === item);
    list.classList.toggle('none', !item);
    list.classList.toggle('off', !!item && button(item).disabled);
    if (item) list.style.setProperty('--n', shown(list).indexOf(item));
  }
  const first = list => list.children[0].classList.contains('hidden') ? null : list.children[0];
  for (const list of document.querySelectorAll('.list')) {
    for (const item of list.children) {
      item.addEventListener('pointerenter', () => {
        const at = document.activeElement;
        if (at.matches('button') && list.contains(at) && !item.contains(at)) at.blur();   // or Enter would do the one from before
        choose(list, item);
      });
      item.addEventListener('focusin', () => choose(list, item));
    }
    const back = () => { const at = [...list.children].find(x => x.contains(document.activeElement)); if (at || !first(list)) choose(list, at || null); };
    list.addEventListener('pointerleave', back);
    list.addEventListener('focusout', () => setTimeout(() => { if (!list.matches(':hover')) back(); }));
  }
  addEventListener('keydown', e => {
    const list = [...document.querySelectorAll('.list')].find(x => x.checkVisibility({ visibilityProperty: true })), at = document.activeElement;
    if (!list || e.defaultPrevented || e.target.id === 'myname' || !$('dev').classList.contains('hidden')) return;
    const chosen = list.querySelector('.on');
    if (e.key === 'Enter' && !e.repeat && (at === document.body || at.id === 'code')) {
      const item = at.id === 'code' ? $('joinrow') : chosen;
      if (item) { e.preventDefault(); button(item).click(); }
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], all = shown(list).filter(x => !button(x).disabled);
    if (!step || !all.length) return;
    e.preventDefault();
    const now = all.indexOf(chosen);
    button(all[now < 0 ? (step > 0 ? 0 : all.length - 1) : (now + step + all.length) % all.length]).focus();
  });

  // a mouse click leaves no focus on a button, or Enter would press that one again instead of the chosen item
  addEventListener('click', e => {
    const b = e.target.closest?.('.screen button');
    if (e.detail && b && b === document.activeElement) b.blur();
  });

  const ui = {
    hero: 'guard',
    // after items came or went: what was chosen stays, if it is still there
    lists(fresh) {
      for (const list of document.querySelectorAll('.list')) {
        const on = list.querySelector('.on');
        choose(list, !fresh && on && !on.classList.contains('hidden') ? on : first(list));
      }
    },
    show(state) {
      $('menu').classList.toggle('hidden', state !== 'menu');
      $('pause').classList.toggle('hidden', state !== 'paused');
      $('over').classList.toggle('hidden', state !== 'over');
      $('hud').classList.toggle('hidden', state === 'menu');
      $('hud').classList.toggle('dim', state !== 'playing');
      ui.lists(true);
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
      $('result').textContent = '';
      for (const [n, words] of [[wave, 'Wave'], [poofs, 'Sent home'], [best, 'Best wave']]) {
        const box = document.createElement('div'), b = document.createElement('b');
        b.textContent = n.toLocaleString('en-US');
        box.append(b, words);
        $('result').append(box);
      }
    },
    // sound or controls, in place of the screen they were opened from; no argument: which one is open
    panel(id) {
      if (id === undefined) return panel;
      panel = id;
      for (const p of ['sound', 'controls']) $(p).classList.toggle('hidden', p !== id);
      document.body.classList.toggle('panel', !!id);
    },
    heroes() {
      for (const list of document.querySelectorAll('.keylist')) for (const [key, what] of CONTROLS) {
        const b = document.createElement('b'), span = document.createElement('span');
        b.textContent = key; span.textContent = what;
        list.append(b, span);
      }
      const box = $('heroes');
      const pictures = portraits();
      for (const h of HEROES) {
        const b = document.createElement('button');
        b.className = 'hero';
        b.dataset.hero = h.id;
        b.title = h.name;
        b.innerHTML = `<span class="pane"><img src="${pictures[h.id]}" alt="${h.name}"></span><span class="who"></span>`;
        b.onclick = () => ui.pick(h.id);
        box.appendChild(b);
      }
      const best = localStorage.getItem('sporefall.best');
      text('best', best ? `Best wave ${best}` : '');
    },
    // mark the chosen hero and say what they do, and badge everyone who has a hero: You, then teammates' initials (others(hero) gives their names); clashes: heroes that several players have
    cards(others, inRoom, clashes) {
      for (const b of $('heroes').children) {
        const hero = b.dataset.hero, mine = hero === ui.hero, who = b.querySelector('.who');
        b.classList.toggle('sel', mine);
        b.classList.toggle('clash', clashes.some(c => c.hero === hero));
        b.setAttribute('aria-pressed', mine);
        who.textContent = '';
        const badge = (words, title) => { const el = who.appendChild(document.createElement('span')); el.textContent = words; el.title = title; return el; };
        if (mine && inRoom) badge('You', '').className = 'you';
        for (const name of others(hero)) badge(initials(name), name);
      }
      const h = HEROES.find(x => x.id === ui.hero);
      text('heroname', h.name); text('herorole', h.role); text('heroability', h.ability.name); text('herodoes', h.ability.text); text('heroperk', h.perk);
      cell($('heroicon'), HUD_ICONS, h.id);
      const line = $('clash'), and = names => `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
      line.classList.toggle('hidden', !clashes.length);
      line.textContent = clashes.map(c => `${and(c.names)} ${c.names.length > 2 ? 'all' : 'both'} picked ${HEROES.find(h => h.id === c.hero).name}. ${['One of you needs', 'Two of you need', 'Three of you need', 'Four of you need'][c.names.length - 2]} to switch.`).join('\n');
    },
    // A name over everybody in the room; textContent, since names come over the network. The labels stay when others come
    // and go, so that what I am typing is not lost. ui.place puts them where the heroes stand.
    players(seats, me, clashes) {
      const box = $('players');
      for (const el of [...box.children]) if (!seats[el.dataset.id] || (el.dataset.id === me) !== el.classList.contains('me')) el.remove();
      for (const [id, { name, hero }] of Object.entries(seats)) {
        let el = [...box.children].find(x => x.dataset.id === id);
        if (!el) {
          el = box.appendChild(document.createElement('div'));
          el.dataset.id = id;
          const word = document.createElement(id === me ? 'button' : 'span');
          word.className = 'name';
          if (id === me) { el.className = 'me'; word.title = 'Change your name'; word.onclick = () => typeName(el); }
          el.append(word, document.createElement('small'));
        }
        el.querySelector('.name').textContent = name;
        el.querySelector('small').textContent = [id === me && 'you', id === 'host' && 'host'].filter(Boolean).join(' · ');
        el.classList.toggle('clash', clashes.some(c => c.hero === hero));
      }
    },
    place(id, x, y, n) {
      const el = [...$('players').children].find(e => e.dataset.id === id);
      if (!el) return;
      el.classList.toggle('inner', n === 1 || n === 2);
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
    },
    update(dt, g) {
      msgTime -= dt; hitTime -= dt;
      $('msg').style.opacity = Math.max(0, Math.min(1, msgTime));
      $('hitmark').style.opacity = hitTime > 0 ? 1 : 0;
      const p = g.player, gun = g.guns[g.slot];
      text('wave', Math.max(1, g.waves.wave));
      text('left', g.waves.active ? `${g.waves.left()} left` : Number.isFinite(g.waves.rest) ? `Next in ${Math.ceil(g.waves.rest)}` : g.coop.guest() ? 'Waiting for host' : 'Press . to start');   // no end: a dev run (a guest gets null)
      healthBar(dt, p);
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
      const { map, player, monsters } = g, W = 480, span = 70, k = W / span;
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
      for (const m of monsters.list) dot(m.pos.x, m.pos.z, '#ff4a3a', m.boss || m.fake ? 2.6 : 1);   // Mirage's clones look like her here too
      // teammates: an arrow in their colour that shows where they look, pinned to the edge when far; a pulsing Zz, always upright, when asleep
      const coop = g.coop?.on();
      if (coop) for (const t of g.coop.mates.values()) {
        let dx = t.pos.x - player.pos.x, dz = t.pos.z - player.pos.z;
        const d = Math.hypot(dx, dz), lim = span / 2 - 4, far = d > lim;
        if (far) { dx *= lim / d; dz *= lim / d; }
        mini.save();
        mini.translate(player.pos.x + dx, player.pos.z + dz);
        mini.rotate(Math.PI - (t.down ? player.yaw : t.yaw));
        if (t.down) zz(mini, mateColor(t.hero), (far ? 2.1 : 2.55) * (1 + Math.sin(performance.now() / 300) * 0.1));
        else arrow(mini, mateColor(t.hero), far ? 2 : 2.5);
        mini.restore();
      }
      mini.restore();
      // me: always in the middle, in my colour with a white edge; alone just white
      mini.save();
      mini.translate(W / 2, W / 2);
      mini.scale(k, k);
      if (coop) arrow(mini, mateColor(player.info.id), 2.95, '#fff');
      else arrow(mini, '#fff', 2.65);
      mini.restore();
    },
  };
  return ui;
}
