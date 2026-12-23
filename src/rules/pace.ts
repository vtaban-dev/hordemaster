import type { BuildingType, Mood, NpcBase, NpcRoom, Role, WaveUnit } from './data';
import { hash, pick, rng, type Rng } from './rng';

const ROOMS: Record<Mood, BuildingType[]> = { patrol: ['junk', 'mineral', 'silo', 'chem'], maze: ['workshop', 'lab', 'mutantlab'], yard: ['silo', 'mineral', 'junk'], quiet: ['armory', 'lab', 'workshop'] };

/** The rhythm of a raid: never straight into a wide hall. From the ship it goes into corridors with a patrol in them, sometimes through a second calm place, and only then to the first fight behind locked doors. Between the fights of the tables comes something calmer, the quiet room right before the last one. A base that sets its own moods keeps them. */
export function pace(b: NpcBase, nth: number): NpcRoom[] {
  if (b.rooms.some(r => r.mood)) return b.rooms;
  const r: Rng = rng(hash(`${b.name}${b.level} pace`)), fights = b.rooms.slice(0, -1), hq = b.rooms[b.rooms.length - 1], used = new Set(b.rooms.map(x => x.type));
  const level = Math.max(1, ...fights.flatMap(x => x.waves.flat()).filter(u => u.role === 'Grunt').map(u => u.level)), hard = Math.min(3, Math.floor(b.level / 2)), u = (role: Role, count: number): WaveUnit => ({ role, level, count });
  const calm = (mood: Mood, ...crew: WaveUnit[]): NpcRoom => { const free = ROOMS[mood].filter(t => !used.has(t)), type = pick(r, free.length ? free : ROOMS[mood]); used.add(type); return { type, mood, waves: crew.length ? [crew] : [] }; };
  const way = calm('maze', u('Grunt', (nth ? 4 : 3) + hard));
  if (!nth) return [way, ...fights, hq]; // the very first raid stays short
  const yard = () => calm('yard', u('Grunt', 2 + (hard >> 1)), { ...u('Sniper', b.level > 3 ? 2 : 1), level: Math.max(1, level - 1) }), hall = () => calm('patrol', u('Grunt', 3 + (hard >> 1))), more = () => calm('maze', u('Grunt', 3 + hard)); let k = nth; const between = () => [yard, hall, more][k++ % 3]();
  // some bases have more on the way in: corridors of another kind, or a hall with a patrol; what comes later is shorter then
  const first = nth % 3 === 1 ? [more()] : nth % 3 === 2 ? [hall()] : [], calmer = first.length && fights.length > 2 ? 2 : 3;
  return [way, ...first, ...fights.flatMap((f, i) => i && i < calmer ? [between(), f] : [f]), ...(fights.length < 2 ? [between()] : []), calm('quiet'), hq];
}
