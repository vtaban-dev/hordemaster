import { NPC_BASES } from './data';
import { gear, levelOfType, playerLevel, starsOf, wornPart, type GameState, type Job, type RaidOutcome, type RaidResult } from './economy';
import { gunLevel, power } from './loot';
import { PART_SLOTS, type PartSlot } from './armor';
import type { RaidSpec } from './raidspec';

/** The game in plain words and numbers, for the reports (src/tell.ts). Nothing in here changes how it plays. */

/** How far a player has come: on their card, and along with everything told. */
export function progress(s: GameState) {
  const guns = s.equipped.flatMap(id => s.weapons.find(w => w.uid === id) ?? []).sort((a, b) => power(b) - power(a)), parts = PART_SLOTS.map(x => wornPart(s, x)), won = NPC_BASES.filter(b => s.cleared[b.name]);
  return {
    level: playerLevel(s), bases: won.length, last_base: won.at(-1)?.name ?? 'none', yard: levelOfType(s, 'hq'), gold: Math.floor(s.res.gold),
    gun: guns[0]?.alias ?? 'none', gun_level: guns[0] ? gunLevel(guns[0]) : 0, gun_power: guns[0] ? power(guns[0]) : 0, armor: Math.round(gear(s).defense * 10) / 10, armor_levels: parts.reduce((a, p) => a + p.level, 0),
    skills: Object.values(s.skills).reduce((a, n) => a + n, 0), techs: s.techs.length,
  };
}
export const purse = (s: GameState) => ({ metal: Math.floor(s.res.metal), machinery: Math.floor(s.res.machinery), chemical: Math.floor(s.res.chemical), mineral: Math.floor(s.res.mineral) });

export const modeOf = (r: RaidSpec) => r.match ? 'team_fight' : r.night ? 'night_shift' : r.defend ? 'defend' : r.drill ? 'drill' : r.rival ? 'rival' : 'base';
/** Notes one more attack on a base, and says what brings them: new, lost before, or won before and back for more. */
export function setOut(s: GameState, r: RaidSpec) {
  const mode = modeOf(r), i = NPC_BASES.findIndex(b => b.name === r.name); if (mode !== 'base') return { mode, base: mode === 'rival' ? 'rival' : mode };
  const { gun_power, armor, skills } = progress(s), might = `${gun_power} ${armor} ${skills}`, had = s.tries?.[r.name], wins = s.cleared[r.name] ?? 0; (s.tries ??= {})[r.name] = { n: (had?.n ?? 0) + 1, might };
  return { mode, base: r.name, base_number: i + 1, reason: wins ? 'replay' : had ? 'retry' : 'first', attempt: (had?.n ?? 0) + 1, wins_before: wins, ...(had && { upgraded_since: had.might !== might }) };
}
export function cameBack(s: GameState, r: RaidResult, o: RaidOutcome, quit: boolean) {
  const bits = (n: number) => n.toString(2).replaceAll('0', '').length;
  return { result: r.win ? 'won' : quit ? 'gave_up' : 'lost', seconds: r.seconds, deaths: r.deaths, kills: r.kills, headshots: r.headshots, rooms: r.rooms, stars: starsOf(s, r.name), new_star: !!o.stars?.fresh, new_goals: bits(o.goals?.fresh ?? 0), guns_found: o.guns.length, parts_found: o.parts.length, leveled_up: o.levelAfter > o.levelBefore,
    ...Object.fromEntries(Object.entries(r.loot).map(([k, v]) => [`loot_${k}`, v])), ...(r.night && { wave: r.night.wave }), ...(r.match && { us: r.match.us, them: r.match.them }) };
}

/** What a job works on, by the names of the data, and the level it leads to. `done`: it is finished, so that level is there already. */
export function jobFacts(s: GameState, j: Job, done = false): { type: string; item: string; to_level?: number } {
  const [what, rest] = j.target.split(':'), up = (n = 0) => n + (done ? 0 : 1);
  if (j.kind === 'build') { const b = s.buildings.find(x => x.id === +j.target); return { type: 'building', item: b?.type ?? '?', to_level: up(b?.level) }; }
  if (j.kind === 'mutant') return { type: 'mutant', item: j.target, to_level: up(s.mutants[j.target as 'Grunt']) };
  if (j.kind === 'research') return what === 'skill' ? { type: 'skill', item: rest, to_level: up(s.skills[rest as keyof GameState['skills']]) } : { type: 'research', item: j.target };
  if (what === 'gun') { const w = s.weapons.find(x => x.uid === +rest); return { type: 'gun', item: w?.alias ?? '?', to_level: up(w && gunLevel(w)) }; }
  if (what === 'part') { const p = s.parts.find(x => x.uid === +rest); return { type: 'armor', item: p ? `${p.suit} ${p.slot}` : '?', to_level: up(p?.level) }; }
  return rest ? { type: 'make_armor', item: `${what} ${rest as PartSlot}` } : { type: 'make_gun', item: j.target };
}
