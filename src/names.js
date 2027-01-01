// The players' names in a room: a random one to start with, or one you type yourself.
const MOODS = ['Happy', 'Sleepy', 'Bouncy', 'Angry', 'Giggly', 'Fuzzy', 'Brave', 'Dizzy', 'Hungry', 'Sneaky', 'Jolly', 'Wobbly', 'Shy', 'Speedy', 'Silly', 'Cosy'];   // at least MAX_PLAYERS of both
const CRITTERS = ['Mushroom', 'Caterpillar', 'Acorn', 'Snail', 'Hedgehog', 'Beetle', 'Ladybug', 'Toad', 'Squirrel', 'Bumblebee', 'Pumpkin', 'Firefly', 'Radish', 'Bunny', 'Pinecone', 'Otter'];
export const NAME_LENGTH = 16;
const KEY = 'shroomrush.name';

// Names come over the network, so the host cleans every one: letters, numbers and a few signs, and not too long
export const cleanName = raw => [...(typeof raw === 'string' ? raw.slice(0, 200) : '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} '._-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_LENGTH).join('').trim();

// Fuzzy Mushroom: FM, Mike: MI
export function initials(name) {
  const words = name.split(' ').filter(Boolean);
  return (words.length > 1 ? [...words[0]][0] + [...words[words.length - 1]][0] : [...(words[0] || '?')].slice(0, 2).join('')).toUpperCase();
}

// no word twice in a room, and no initials either: the hero pictures show those
export function randomName(taken) {
  const used = new Set(taken.flatMap(n => n.split(' '))), short = new Set(taken.map(initials));
  const free = MOODS.flatMap(a => CRITTERS.map(b => [a, b])).filter(([a, b]) => !used.has(a) && !used.has(b) && !short.has(a[0] + b[0]));
  return free[Math.random() * free.length | 0].join(' ');
}

// the name someone asked for, with a number behind it if another player has it; nothing asked for: a random one
export function freeName(wish, taken) {
  const name = cleanName(wish), has = new Set(taken.map(n => n.toLowerCase()));
  if (!name) return randomName(taken);
  let got = name;
  for (let n = 2; has.has(got.toLowerCase()); n++) got = `${[...name].slice(0, NAME_LENGTH - 2).join('').trim()} ${n}`;
  return got;
}

// the name you chose, kept in this browser; empty: a random one in every room
export const savedName = () => { try { return cleanName(localStorage.getItem(KEY)); } catch { return ''; } };
export const saveName = name => { try { name ? localStorage.setItem(KEY, name) : localStorage.removeItem(KEY); } catch { /* not kept then */ } };
