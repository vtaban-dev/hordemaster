import { BUILDING_INFO, MUTANTS, NPC_BASES, TECHS, weapon, GUARD_ROLES, type BuildingType, type Quest } from '../rules/data';
import { defence, yardShort, levelOfType, ofType, questDone, questOf, questProgress, weaponSlots, type GameState } from '../rules/economy';

/** One thing to press: the first of a list that is on the screen is the next step. */
export interface Step { at: string; text: string }
const step = (at: string, text: string): Step => ({ at, text });
const shelf: Record<string, string> = { Pistol: 'pistol', SMG: 'smg', Shotgun: 'shotgun' };

/** Something the player asked the way to: the current quest, or a first guard. With a `goal`, it is over once that is reached, whichever press did it. */
export type Errand = Pick<Quest, 'type' | 'target'> & { goal?: number };
/** Teaches the base by doing: the way to what the current quest asks for, the last press first. Every kind of quest is shown once; `taught` is saved with the game. */
export function guide(s: GameState, errand: Errand | null = null): Step[] {
  if (errand) return errand.goal !== undefined && questProgress(s, errand) >= errand.goal ? [] : way(s, errand.type, errand.target);
  const q = questOf(s), taught = s.taught ?? []; if (!q || s.revenge) return [];
  if (questDone(s)) return taught.includes('claim') ? [] : [step('.quest [data-act=claim]', 'Take your reward'), step('.modal .x', 'Close this')];
  return taught.includes(`base-${q.type}`) ? [] : way(s, q.type, q.target);
}
/** What is missing for the first guard in the first room: the lab, a mutant, or only the order. */
export function firstGuard(s: GameState): Errand {
  return GUARD_ROLES.some(r => s.mutants[r]) ? { type: 'guard', target: '' } : levelOfType(s, 'mutantlab') ? { type: 'mutant', target: GUARD_ROLES[0], goal: 1 } : { type: 'build', target: 'mutantlab', goal: 1 };
}
function way(s: GameState, type: Quest['type'], t: string): Step[] {
  if (t === 'Drill' && !defence(s)) { const n = firstGuard(s); return way(s, n.type, n.target); }
  const b = ofType(s, t as BuildingType); if (Object.values(s.jobs).some(j => j && (j.target === t || j.target === String(b?.id)))) return [];
  const sign = (x = b) => step(`.sign[data-sign="${x?.id}"]`, `Open the ${BUILDING_INFO[x!.type].name}`), tile = (id: string | number, name: string) => step(`.tile[data-arg="${id}"]`, name), tab = (id: string, name: string) => step(`.dock [data-arg=${id}]`, name);
  switch (type) {
    case 'raid': { const at = NPC_BASES.findIndex(x => x.name === t), id = t === 'Drill' ? 'home' : `n${at}`; if (at >= 0 && yardShort(s, at)) return way(s, 'upgrade', 'hq'); return [step(t === 'Drill' ? '.poster [data-act=drill]' : `.poster [data-act=attack][data-arg=${id}]`, 'Go get them'), step(`.pin[data-pin=${id}]`, `Pick ${t === 'Drill' ? 'your base' : t}`), tab('map', 'Go on a raid')]; }
    case 'collect': return [step(`.side [data-act=collect][data-arg="${b!.id}"]`, 'Collect it'), sign()];
    case 'build': return [step(`.pick [data-act=place][data-arg=${t}]`, 'Place it'), tile(t, BUILDING_INFO[t as BuildingType].name), step('.hintbar [data-act=drop]', 'Put it here'), tab('build', 'Open Build')];
    case 'upgrade': return [step(`.side [data-act=upgrade][data-arg="${b!.id}"]`, 'Upgrade it'), sign()];
    case 'equip': {
      const w = weapon(t), own = s.weapons.find(x => x.alias === t);
      if (!own) return [step(`.pick [data-act=produce][data-arg=${t}]`, 'Make it'), tile(t, w.name), step(`.shelf nav [data-arg=${shelf[w.cls] ?? 'rifle'}]:not(.on)`, w.cls), tab('workshop', 'Open the Workshop')];
      const free = s.equipped.findIndex((x, i) => x === null && i < weaponSlots(s));
      return [step(`.slot[data-act=slot][data-arg="${free}"]:not(.on)`, 'Pick the free slot'), step(`.now [data-act=equip][data-arg="${own.uid}"]`, 'Equip it'), tile(own.uid, w.name), step('.modal .shelf .x', 'It is ready. Close this'), tab('loadout', 'Open the Loadout')];
    }
    case 'research': { const goal = TECHS.find(x => x.alias === t)!, next = goal.needs && !s.techs.includes(goal.needs) ? TECHS.find(x => x.alias === goal.needs)! : goal; return s.jobs.research ? [] : [step(`.pick [data-act=research][data-arg=${next.alias}]`, 'Research it'), tile(next.alias, next.name), step(`.shelf nav [data-arg=${next.kind}]:not(.on)`, next.kind === 'armor' ? 'Armor tech' : 'Weapon tech'), tab('research', 'Open Research')]; }
    case 'mutant': return [step(`.pick [data-act=grow][data-arg=${t}]`, 'Grow it'), tile(t, MUTANTS.find(x => x.role === t)!.name), tab('mutants', 'Open Mutants')];
    case 'guard': return levelOfType(s, 'hq') ? [step('.side [data-act="guard+"]', 'Station guards here'), sign(ofType(s, 'hq'))] : [];
  }
}
/** What was just done by hand needs no showing again. The first raid starts from the title, so it teaches nothing about the map. */
export function learn(s: GameState) { const q = questOf(s)!, t = s.taught ??= []; if (s.quest > 0 && !t.includes(`base-${q.type}`)) t.push(`base-${q.type}`); if (s.quest > 1 && !t.includes('claim')) t.push('claim'); }
