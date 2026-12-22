import type { BuildingType, Mood, NpcBase, NpcRoom, Role, WaveUnit } from './data';
import { hash, pick, rng, type Rng } from './rng';

const NOTES = [
  'Reminder: the vending machine is not a prisoner. Stop interrogating it.',
  'Shift report: nothing happened. Shift report: nothing happened. Shift report: heard a ship. Probably nothing.',
  'To whoever eats in the armory: grenades are not paperweights and paperweights are not lunch.',
  'Lost: one arm, left, slightly used. Finder may keep the glove.',
  'New rule: no more naming the Bombers. It makes Fridays too sad.',
  'If you can read this, you are ahead of most of the crew. Ask about a promotion.',
  'The corridors were my idea. Nobody has found the canteen since. Tell my family I am near the pipes.',
  'Overtime is voluntary. Volunteers are chosen on Mondays.',
  'Day 9 without an accident. Day 1 without an accident. Day 1 without an accident.',
  'They say a horde master is on the way. They also said the coffee would get better.',
  'Do not lean on the big machine. Do not shoot at the big machine. Do not look at it for long.',
  'My plan: hide here until the shooting stops. So far it is a good plan.',
];
const ROOMS: Record<Mood, BuildingType[]> = { patrol: ['junk', 'mineral', 'silo', 'chem'], maze: ['workshop', 'lab', 'mutantlab'], yard: ['silo', 'mineral', 'junk'], quiet: ['armory', 'lab', 'workshop'] };

/** The rhythm of a raid: never straight into a wide hall. From the ship it goes into corridors with a patrol in them, and only then to the first fight behind locked doors. Between the fights of the tables comes something calmer, the quiet room right before the last one. A base that sets its own moods keeps them. */
export function pace(b: NpcBase, nth: number): NpcRoom[] {
  if (b.rooms.some(r => r.mood)) return b.rooms;
  const r: Rng = rng(hash(`${b.name}${b.level} pace`)), fights = b.rooms.slice(0, -1), hq = b.rooms[b.rooms.length - 1], used = new Set(b.rooms.map(x => x.type));
  const level = Math.max(1, ...fights.flatMap(x => x.waves.flat()).filter(u => u.role === 'Grunt').map(u => u.level)), hard = Math.min(3, Math.floor(b.level / 2)), u = (role: Role, count: number): WaveUnit => ({ role, level, count });
  const calm = (mood: Mood, ...crew: WaveUnit[]): NpcRoom => { const free = ROOMS[mood].filter(t => !used.has(t)), type = pick(r, free.length ? free : ROOMS[mood]); used.add(type); return { type, mood, waves: crew.length ? [crew] : [], ...(mood === 'quiet' ? { note: NOTES[(nth * 5 + b.level) % NOTES.length] } : {}) }; };
  const way = calm('maze', u('Grunt', (nth ? 4 : 3) + hard));
  if (!nth) return [way, ...fights, hq]; // the very first raid stays short
  const yard = () => calm('yard', u('Grunt', 2 + (hard >> 1)), { ...u('Sniper', b.level > 3 ? 2 : 1), level: Math.max(1, level - 1) }), hall = () => calm('patrol', u('Grunt', 3 + (hard >> 1))), more = () => calm('maze', u('Grunt', 3 + hard)); let k = nth; const between = () => [yard, hall, more][k++ % 3]();
  return [way, ...fights.flatMap((f, i) => i && i < 3 ? [between(), f] : [f]), ...(fights.length < 2 ? [between()] : []), calm('quiet'), hq];
}
