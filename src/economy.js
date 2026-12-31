// How players earn coins and what ammo costs. A run uses one of these from start to end (game.economy); in co-op the host's counts for everyone.
// To go back to the old economy, set DEFAULT_ECONOMY to 'classic'. To try one: ?economy=classic or ?economy=experimental in the address.
export const DEFAULT_ECONOMY = 'experimental';

// guns from behind the gates that open after wave 10
const STRONG = new Set(['honey', 'spark', 'drill', 'comet', 'popper', 'seltzer']);

//   start: coins at the start of a run     hit: coins per hit      board: coins per repaired board
//   defeat: times a monster's own coins    grumpy: times that again for a grumpy one
//   headshot: extra if the last hit is a headshot
//   split: true shares a monster's coins by damage dealt, false gives them all to the last hit
//   refill: price of ammo at a shop that sells the gun for `cost`
export const ECONOMIES = {
  classic: { start: 500, hit: 10, board: 10, defeat: 1, grumpy: 1.5, headshot: 40, split: false, refill: (gun, cost) => cost / 2 },
  experimental: { start: 500, hit: 0, board: 10, defeat: 1.25, grumpy: 1, headshot: 40, split: true, refill: gun => STRONG.has(gun) ? 1000 : 500 },
};
for (const id in ECONOMIES) ECONOMIES[id].id = id;

const known = id => Object.hasOwn(ECONOMIES, id);
export const economy = id => ECONOMIES[known(id) ? id : DEFAULT_ECONOMY];
export const chosenEconomy = () => economy(new URLSearchParams(location.search).get('economy'));

export const defeatCoins = (eco, m) => Math.round(m.coins * eco.defeat * (m.grumpy ? eco.grumpy : 1));

// Shares `coins` by the damage in `dealt` (player id -> damage). Whoever landed the last hit gets what rounding leaves over.
export function splitCoins(coins, dealt, last) {
  const total = Object.values(dealt).reduce((s, d) => s + d, 0), parts = {};
  let left = coins;
  for (const id in dealt) if (id !== last) left -= parts[id] = Math.floor(coins * dealt[id] / total) || 0;
  parts[last] = left;
  return parts;
}
