// Which parts of the mansion can be seen from which, gates open or shut. A part is a room (its number in mansion.js) within a map block.
// Worked out by tools/bench/pages/sight.js, which also checks it in pictures, and written by tools/bench/sight.py: run both again when floors, walls or ceilings move.
// Each row lists the parts in view as letters, in the order of the rows: 0-9, then a-z, then A-Z.
const SIGHT = {
  '0|-1,0': '0123456789abcdefghiklmnpqrtuzDEF',
  '0|-1,1': '0123456789abcdefghiklmopqtuxzDEF',
  '0|0,0': '0123456789abcdefghijklmnopqrtuzD',
  '0|0,1': '012345789abcdefghiklmnopqtuzADE',
  '1|-1,1': '0123456789acegiklmoprstuvzDE',
  '1|-1,2': '012345678kostwxyzADE',
  '1|-2,2': '01245678kopqrstuvwxyzABDE',
  '1|0,1': '0123456789abcefghijklmnopqstuyzADEF',
  '1|0,2': '012345678eghijklmnostyzADEF',
  '2|-1,-1': '0123479abcdefghilmnpqruvw',
  '2|-1,-2': '0123479abcdefghilmnpqrsuvwx',
  '2|-2,-1': '0123679abcdefghilmpqrstuvwxy',
  '2|-2,-2': '0123479abcdefghilmnpqrstuvwxyA',
  '3|-1,-1': '01239abcdefghilmnpqrv',
  '3|0,-1': '01234789abcdefghijklmnopqrvDEF',
  '3|0,-2': '012379abcdefghijklmnopqrvDEF',
  '3|1,-1': '01234789abcdefghijklmnopqvDEF',
  '3|1,-2': '0123789abcdefghijklmnopqvDEF',
  '4|0,0': '01234789abcdefghijklmnopqtDEF',
  '4|0,1': '278efghijklmnoDEF',
  '4|0,2': '012345678efghijklmnotyzDEF',
  '4|1,-1': '01234789abcdefghijklmnopqvDEF',
  '4|1,0': '01234789abcdefghijklmnopqDEF',
  '4|1,1': '0123789acdefghijklmnoptzDEF',
  '4|1,2': '12345678efghijklmnostyzABDEF',
  '5|-2,-1': '01234679abcdefghilmnpqrstuvwxyABC',
  '5|-2,-2': '0123679abcdefghilmpqrstuvwxyAB',
  '5|-2,0': '024569abcdefpqrstuvwxyABC',
  '5|-2,1': '45678abcopqrstuvwxyzABCDE',
  '5|-2,2': '012345678bcdefghiknopqrstuvwxyzABCDEF',
  '5|-3,-1': '01234679abcpqrstuvwxyAB',
  '5|-3,-2': '469abcdefghlpqrstuvwxyAB',
  '5|-3,0': '02569abcepqrstuvwxyzAB',
  '5|-3,1': '145678abcijklmnopqrstuvwxyzABD',
  '5|-3,2': '5678bckopqrstuvwxyzABD',
  '6|-1,3': '012345678kostwxyzABCDEF',
  '6|-2,2': '35678cpqrstuvwxyzABCD',
  '6|-2,3': '6opqrstuvwxyzABCDF',
  '6|-3,3': 'prstzABCDF',
  '6|0,3': '012345678efghijklmnostxyzABCDEF',
  '6|1,2': '01345678efghijklmnostzDEF',
  '6|1,3': '078efghijklmnotzBCDEF',
};
const LETTERS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', parts = Object.keys(SIGHT);
const views = new Map(parts.map(part => [part, new Set([...SIGHT[part]].map(c => parts[LETTERS.indexOf(c)]))]));
// the strip west of x = -80 is drawn with the blocks beside it
for (const set of views.values()) for (const part of [...set]) if (part.includes('|-3,')) set.add(part.replace('|-3,', '|-2,'));
// The Big Top (5) is tall and open: checks kept finding one more small gap to look through, so near its ends nothing is hidden.
// Between z = -42 and 88, though, its east wall is closed up to the tent. The ways out lie at z < -46 and z > 96, and what is seen
// through them lies further out still, so the rest of the house between z = -40 and 80 is out of sight for certain.
const tent = new Set(parts.filter(part => part[0] === '5' || !['-1', '0', '1'].includes(part.split(',')[1])));
// the parts in view from a spot, or null if it is not known (then draw everything)
export const roomSight = (room, block, x, z) => (room !== 5 ? views.get(`${room}|${block}`) : x < -58 && z > -42 && z < 88 ? tent : null) || null;
export const isPart = part => views.has(part);
