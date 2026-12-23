import { T, type GuardRole } from './data';
import { LOOK_IDS, LOOKS, type LookId } from './looks';
import { fitting, type RaidSpec } from './raidspec';
import { pick, rng } from './rng';

/** Team Fight: the hero and three mutants against four, on a field that is different every time. */
export interface Unit { role: GuardRole; level: number }
export interface Match { look: LookId; us: Unit[]; them: Unit[] }
export const MATCH = T.raid.match;
/** The field is out in the open, so it takes a look that brings its own land. */
const FIELDS = LOOK_IDS.filter(id => LOOKS[id].land), CLANS = ['Miners Guild', 'Mecha Corp', 'Plasma Labs', 'The House'];

export function matchSpec(level: number, roll: number): RaidSpec {
  const r = rng(roll), unit = (role: GuardRole): Unit => ({ role, level: fitting(level, role) }), look = pick(r, FIELDS);
  // the hero stands against their fourth, so the other three are the same on both sides
  const crew: GuardRole[] = ['Grunt', pick(r, ['Grunt', 'Flusher'] as const), pick(r, ['Flusher', 'Support', 'Sniper'] as const)];
  return { name: 'Team Fight', faction: `First to ${MATCH.goal}`, clan: pick(r, CLANS), level: Math.min(5, level), seed: roll, drill: false, rival: false, match: { look, us: crew.map(unit), them: [...crew, 'Grunt' as const].map(unit) }, rooms: [
    { type: 'pad', q: 0, r: 0, links: [{ side: 0, to: 1 }], waves: [], loot: {} }, { type: 'silo', q: 1, r: 0, links: [{ side: 3, to: 0 }], waves: [], loot: {}, court: true },
  ] };
}
