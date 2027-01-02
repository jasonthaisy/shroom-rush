// The five playable classes. Everyone uses the same guns; perks and Q abilities set them apart.
export const HEROES = [
  { id: 'guard', name: 'Thornguard', role: 'Tank', model: 'character-knight', perk: 'More health, a bit slower', hp: 125, speed: 0.9,
    ability: { name: 'Bulwark Charge', text: 'Raise the shield, then click to push monsters', cooldown: 16 } },
  { id: 'ranger', name: 'Arrowleaf', role: 'Sharpshooter', model: 'character-male-f', perk: 'Extra damage from far away', far: 1.35,
    ability: { name: 'Arrow Rain', text: 'Aim the circle, then click to shower arrows', cooldown: 20 } },
  { id: 'mage', name: 'Starcaller', role: 'Crowd control', model: 'character-alien', perk: 'Special recharges fastest',
    ability: { name: 'Frost Nova', text: 'See the reach, then click to freeze', cooldown: 10 } },
  { id: 'rogue', name: 'Quickfinger', role: 'Speedster', model: 'character-female-f', perk: 'Faster, less health', hp: 75, size: 0.87, speed: 1.08,
    ability: { name: 'Shadow Dash', text: 'Aim, then click: decoy marks, 1.1x damage', cooldown: 18 } },
  { id: 'tinker', name: 'Tinker', role: 'Support', model: 'character-robot', perk: 'Wakes teammates faster, at full health', wake: { time: 1.5, share: 1 },
    ability: { name: 'Buddy Turret', text: 'Aim, then click to place a helper', cooldown: 28 } },
];
export const heroInfo = id => HEROES.find(h => h.id === id) || HEROES[0];
