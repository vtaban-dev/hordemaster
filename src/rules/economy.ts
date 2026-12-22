import {
  ARMORS, armor, BUILDINGS, BUILDING_INFO, GUARD_ROLES, guardCapacity, healthAt, levelOf, MUTANTS, mutant, QUESTS, RES, SKILLS, SKILL_INFO,
  staminaAt, T, TECHS, weapon, type BuildingType, type Cost, type GuardRole, type Res, type SkillId,
} from './data';
import { fits, makeTerrain, type Placed } from './layout';
import { makeWeapon, stats, type WeaponItem } from './loot';
import { rng } from './rng';

export interface Building extends Placed { level: number; since: number; guards: Partial<Record<GuardRole, number>> }
export type JobKind = 'build' | 'research' | 'workshop' | 'mutant';
export interface Job { kind: JobKind; target: string; label: string; start: number; end: number }

export interface GameState {
  v: 1; seed: number; nextId: number; xp: number;
  res: Record<Res | 'gold', number>;
  buildings: Building[];
  weapons: WeaponItem[]; equipped: (number | null)[];
  armors: string[]; armor: string;
  skills: Partial<Record<SkillId, number>>;
  techs: string[]; mutants: Partial<Record<GuardRole, number>>;
  jobs: Partial<Record<JobKind, Job>>;
  quest: number; progress: number; cleared: Record<string, number>; rivalSeed: number;
  settings: { music: number; sfx: number; sensitivity: number; quality: 'high' | 'low' };
}

export function newGame(now: number, seed = 20140925): GameState {
  const b = (id: number, type: BuildingType, q: number, r: number, rot: number): Building => ({ id, type, q, r, rot, level: 1, since: now, guards: {} });
  const r = rng(seed);
  return {
    v: 1, seed, nextId: 20, xp: 0, res: { ...T.economy.startResources },
    // pad -> forge -> HQ, with the workshop and the lab hanging off the sides
    buildings: [b(1, 'pad', -1, 0, 0), b(2, 'forge', 0, 0, 1), b(3, 'hq', 0, 1, 0), b(4, 'workshop', -1, 1, 0), b(5, 'lab', 1, -1, 2)],
    weapons: [makeWeapon(r, 10, 'BalancedSMG_Mk1', 0), makeWeapon(r, 11, 'BalancedPistol_Mk1', 1)], equipped: [10, 11, null, null],
    armors: ['BalancedProtection_Mk1'], armor: 'BalancedProtection_Mk1',
    skills: { heal: 1, grenade: 1, frost: 1, shield: 1 }, techs: ['Research_1', 'Research_A'], mutants: {}, jobs: {},
    quest: 0, progress: 0, cleared: {}, rivalSeed: 1,
    settings: { music: 0.5, sfx: 0.8, sensitivity: 1, quality: 'high' },
  };
}

export const serialize = (s: GameState) => JSON.stringify(s);
export function deserialize(text: string | null): GameState | null {
  if (!text) return null;
  try {
    const s = JSON.parse(text) as Partial<GameState>;
    // bases saved before the shield and the mines existed get them too
    if (s?.skills) { s.skills.shield ??= 1; if ((s.quest ?? 0) >= 4) s.skills.mine ??= 1; }
    return s?.v === 1 && Array.isArray(s.buildings) && s.res && Array.isArray(s.weapons) ? s as GameState : null;
  } catch { return null; }
}

/* ---------- reading ---------- */
export const playerLevel = (s: GameState) => levelOf(s.xp).level;
export const ofType = (s: GameState, t: BuildingType) => s.buildings.find(b => b.type === t);
export const levelOfType = (s: GameState, t: BuildingType) => ofType(s, t)?.level ?? 0;
export const storageCap = (s: GameState) =>
  s.buildings.reduce((a, b) => a + (b.type === 'silo' ? BUILDINGS.silo[b.level - 1].storage : 0), T.economy.baseStorage);
export const maxHealth = (s: GameState) => Math.round(healthAt(playerLevel(s)) * (1 + armor(s.armor).healthBonus));
export const maxStamina = (s: GameState) => Math.round(staminaAt(playerLevel(s)) * (1 + armor(s.armor).staminaBonus));
export const weaponSlots = (s: GameState) => Math.min(4, armor(s.armor).weaponSlots + 1);
export const bagSize = (s: GameState) => 8 + (levelOfType(s, 'armory') ? BUILDINGS.armory[levelOfType(s, 'armory') - 1].weaponSlots : 0);
export const seconds = (dataSeconds: number) => Math.max(1, dataSeconds * T.economy.timeScale);
export const terrainOf = (s: GameState) => makeTerrain(s.seed, newGame(0, s.seed).buildings);

export function stored(b: Building, now: number): number {
  const l = BUILDINGS[b.type as 'forge']?.[b.level - 1];
  if (!l?.perHour) return 0;
  return Math.min(l.capacity, (l.perHour * T.economy.productionScale / 3600) * Math.max(0, now - b.since) / 1000);
}

export function missing(s: GameState, cost: Cost): string | null {
  for (const k of [...RES, 'gold'] as const) if ((cost[k] ?? 0) > s.res[k]) return `Not enough ${k}`;
  return null;
}
const pay = (s: GameState, cost: Cost) => { for (const k of [...RES, 'gold'] as const) s.res[k] -= cost[k] ?? 0; };
export const grant = (s: GameState, gain: Cost) => { for (const k of [...RES, 'gold'] as const) s.res[k] += Math.round(gain[k] ?? 0); };

/* ---------- jobs ---------- */
function startJob(s: GameState, kind: JobKind, target: string, label: string, dataSeconds: number, cost: Cost, now: number): string | null {
  const busy = s.jobs[kind];
  if (busy) return `Busy: ${busy.label}`;
  const no = missing(s, cost);
  if (no) return no;
  pay(s, cost);
  s.jobs[kind] = { kind, target, label, start: now, end: now + seconds(dataSeconds) * 1000 };
  return null;
}

function finish(s: GameState, j: Job): void {
  if (j.kind === 'build') { const b = s.buildings.find(x => x.id === +j.target); if (b) b.level++; }
  if (j.kind === 'research') {
    if (j.target.startsWith('skill:')) { const id = j.target.slice(6) as SkillId; s.skills[id] = (s.skills[id] ?? 0) + 1; }
    else s.techs.push(j.target);
  }
  if (j.kind === 'workshop') {
    if (ARMORS.some(a => a.alias === j.target)) s.armors.push(j.target);
    else {
      const uid = s.nextId++;
      s.weapons.push(makeWeapon(rng(uid * 7919 + s.seed), uid, j.target, T.economy.producedRarity));
    }
    notify(s, 'produce', j.target);
  }
  if (j.kind === 'mutant') { const r = j.target as GuardRole; s.mutants[r] = (s.mutants[r] ?? 0) + 1; }
}

/** Finishes everything that is due. Returns the finished jobs, for messages. */
export function tick(s: GameState, now: number): Job[] {
  const done = Object.values(s.jobs).filter(j => j.end <= now);
  for (const j of done) { delete s.jobs[j.kind]; finish(s, j); }
  return done;
}
export const speedUpCost = (j: Job, now: number) => Math.max(1, Math.ceil((j.end - now) / 60000 * T.economy.goldPerMinute));
export function speedUp(s: GameState, kind: JobKind, now: number): string | null {
  const j = s.jobs[kind];
  if (!j) return 'Nothing to speed up';
  const cost = { gold: speedUpCost(j, now) };
  const no = missing(s, cost);
  if (no) return no;
  pay(s, cost);
  j.end = now;
  return null;
}

/* ---------- base ---------- */
export function collect(s: GameState, b: Building, now: number): number {
  const kind = BUILDING_INFO[b.type].makes;
  if (!kind) return 0;
  const have = stored(b, now), room = Math.max(0, storageCap(s) - s.res[kind]);
  const take = Math.floor(Math.min(have, room));
  if (take <= 0) return 0;
  s.res[kind] += take;
  const l = BUILDINGS[b.type as 'forge'][b.level - 1];
  b.since = now - ((have - take) / (l.perHour * T.economy.productionScale / 3600)) * 1000;
  notify(s, 'collect', b.type);
  return take;
}

const SAME_LEVEL_AS_HQ: BuildingType[] = ['lab', 'workshop', 'armory', 'mutantlab', 'silo'];
export function canBuild(s: GameState, t: BuildingType): string | null {
  if (t === 'pad' || t === 'hq' || ofType(s, t)) return 'Already built';
  const l = BUILDINGS[t][0];
  if (levelOfType(s, 'hq') < l.hq) return `Needs Construction Yard level ${l.hq}`;
  return missing(s, l.cost);
}
export function construct(s: GameState, t: BuildingType, q: number, r: number, rot: number, now: number): string | null {
  const no = canBuild(s, t);
  if (no) return no;
  const b: Building = { id: s.nextId, type: t, q, r, rot, level: 1, since: now, guards: {} };
  if (!fits(s.buildings, b, terrainOf(s))) return 'Buildings are not connected';
  pay(s, BUILDINGS[t][0].cost);
  s.nextId++;
  s.buildings.push(b);
  return null;
}
export function move(s: GameState, id: number, q: number, r: number, rot: number): string | null {
  const b = s.buildings.find(x => x.id === id)!;
  if (!fits(s.buildings, { ...b, q, r, rot }, terrainOf(s))) return 'Buildings are not connected';
  Object.assign(b, { q, r, rot });
  return null;
}

export function upgradeBlock(s: GameState, b: Building): string | null {
  if (b.type === 'pad') return 'The Landing Pad has no upgrades';
  const next = BUILDINGS[b.type][b.level];
  if (!next) return 'Fully upgraded';
  const hq = levelOfType(s, 'hq'), needs = SAME_LEVEL_AS_HQ.includes(b.type) ? Math.max(next.hq, b.level + 1) : next.hq;
  return b.type !== 'hq' && hq < needs ? `Needs Construction Yard level ${needs}` : null;
}
export function startUpgrade(s: GameState, b: Building, now: number): string | null {
  const no = upgradeBlock(s, b);
  if (no) return no;
  const next = BUILDINGS[b.type as 'hq'][b.level];
  return startJob(s, 'build', String(b.id), `${BUILDING_INFO[b.type].name} ${b.level + 1}`, next.time, next.cost, now);
}

/* ---------- research and production ---------- */
export function techBlock(s: GameState, alias: string): string | null {
  const t = TECHS.find(x => x.alias === alias)!;
  if (s.techs.includes(alias)) return 'Researched';
  if (t.needs && TECHS.some(x => x.alias === t.needs) && !s.techs.includes(t.needs)) return `Needs ${TECHS.find(x => x.alias === t.needs)!.name}`;
  return levelOfType(s, 'lab') < t.labLevel ? `Needs Research Lab level ${t.labLevel}` : null;
}
export function research(s: GameState, alias: string, now: number) {
  const t = TECHS.find(x => x.alias === alias)!;
  return techBlock(s, alias) ?? startJob(s, 'research', alias, t.name, t.time, { machinery: t.cost }, now);
}
export function skillBlock(s: GameState, id: SkillId): string | null {
  const next = SKILLS[id][s.skills[id] ?? 0];
  if (!next) return 'Mastered';
  return levelOfType(s, 'lab') < next.labLevel ? `Needs Research Lab level ${next.labLevel}` : null;
}
export function researchSkill(s: GameState, id: SkillId, now: number) {
  const no = skillBlock(s, id);
  if (no) return no;
  const next = SKILLS[id][s.skills[id] ?? 0];
  return startJob(s, 'research', `skill:${id}`, `${SKILL_INFO[id].name} ${next.level}`, next.time, { mineral: next.cost }, now);
}
export function mutantBlock(s: GameState, role: GuardRole): string | null {
  const next = MUTANTS.find(m => m.role === role && m.level === (s.mutants[role] ?? 0) + 1);
  if (!next) return 'Fully grown';
  const lab = levelOfType(s, 'mutantlab');
  return lab < next.labLevel ? (lab ? `Needs Mutant Lab level ${next.labLevel}` : 'Build a Mutant Lab first') : null;
}
export function researchMutant(s: GameState, role: GuardRole, now: number) {
  const no = mutantBlock(s, role);
  if (no) return no;
  const next = mutant(role, (s.mutants[role] ?? 0) + 1);
  return startJob(s, 'mutant', role, `${next.name} ${next.level}`, next.time, { chemical: next.cost }, now);
}
export function produceBlock(s: GameState, alias: string): string | null {
  const a = ARMORS.find(x => x.alias === alias), item = a ?? weapon(alias);
  if (!s.techs.includes(item.tech)) return `Needs ${TECHS.find(t => t.alias === item.tech)?.name ?? 'research'}`;
  if (playerLevel(s) < item.playerLevel) return `Needs player level ${item.playerLevel}`;
  if (a) return s.armors.includes(alias) ? 'Owned' : null;
  return s.weapons.length >= bagSize(s) ? 'Weapon racks are full: scrap something' : null;
}
export function produce(s: GameState, alias: string, now: number) {
  const item = ARMORS.find(x => x.alias === alias) ?? weapon(alias);
  return produceBlock(s, alias) ?? startJob(s, 'workshop', alias, item.name, item.time, { machinery: item.cost }, now);
}

/* ---------- loadout ---------- */
export function equip(s: GameState, slot: number, uid: number | null): string | null {
  if (slot >= weaponSlots(s)) return 'Better armor opens this slot';
  const from = uid === null ? -1 : s.equipped.indexOf(uid);
  const old = s.equipped[slot];
  if (uid === null && s.equipped.filter(x => x !== null).length <= 1) return 'Keep at least one weapon';
  if (from >= 0) s.equipped[from] = old;
  s.equipped[slot] = uid;
  return null;
}
export function wear(s: GameState, alias: string) {
  s.armor = alias;
  for (let i = weaponSlots(s); i < 4; i++) s.equipped[i] = null;
  if (!s.equipped.some(e => e !== null)) s.equipped[0] = s.weapons[0].uid;
}
export const scrapValue = (w: WeaponItem) => Math.round(60 * Math.pow(weapon(w.alias).meta / 10, 1.6) * (1 + w.rarity));
export function scrap(s: GameState, uid: number): string | null {
  if (s.equipped.includes(uid)) return 'Unequip it first';
  const i = s.weapons.findIndex(w => w.uid === uid);
  if (i < 0) return 'Not found';
  s.res.machinery += scrapValue(s.weapons[i]);
  s.weapons.splice(i, 1);
  return null;
}

/* ---------- guards ---------- */
export const guardLoad = (b: Building) => GUARD_ROLES.reduce((a, r) => a + (b.guards[r] ?? 0) * mutant(r, 1).size, 0);
export const defence = (s: GameState) => s.buildings.reduce((a, b) => a + guardLoad(b), 0);
export function setGuards(s: GameState, b: Building, role: GuardRole, count: number): string | null {
  if (!s.mutants[role]) return 'Research this mutant first';
  if (count < 0) return null;
  const old = b.guards[role] ?? 0;
  b.guards[role] = count;
  if (count > old && guardLoad(b) > guardCapacity(b.type, b.level)) { b.guards[role] = old; return 'This room is full'; }
  return null;
}

/* ---------- raids and quests ---------- */
export interface RaidResult { name: string; win: boolean; drill: boolean; rival: boolean; xp: number; loot: Cost; weapons: WeaponItem[]; kills: number; headshots: number; seconds: number; rooms: number }
export interface RaidOutcome { levelBefore: number; levelAfter: number; scrapped: number }
export function applyRaid(s: GameState, r: RaidResult): RaidOutcome {
  const levelBefore = playerLevel(s);
  let scrapped = 0;
  if (!r.drill) {
    s.xp += Math.round(r.xp);
    grant(s, r.loot);
    for (const w of r.weapons) {
      const item = { ...w, uid: s.nextId++ };
      if (s.weapons.length < bagSize(s)) s.weapons.push(item);
      else { s.res.machinery += scrapValue(item); scrapped++; }
    }
    if (r.win && r.rival) s.rivalSeed++;
  }
  if (r.win) s.cleared[r.name] = (s.cleared[r.name] ?? 0) + 1;
  return { levelBefore, levelAfter: playerLevel(s), scrapped };
}

export function notify(s: GameState, type: 'collect' | 'produce', target: string) {
  const q = QUESTS[s.quest];
  if (q?.type === type && q.target === target) s.progress++;
}
export function questProgress(s: GameState): number {
  const q = QUESTS[s.quest];
  if (!q) return 0;
  switch (q.type) {
    case 'raid': return s.cleared[q.target] ?? 0;
    case 'build': return levelOfType(s, q.target as BuildingType) ? 1 : 0;
    case 'upgrade': return levelOfType(s, q.target as BuildingType);
    case 'research': return s.techs.includes(q.target) ? 1 : 0;
    case 'mutant': return s.mutants[q.target as GuardRole] ?? 0;
    case 'equip': return s.weapons.some(w => s.equipped.includes(w.uid) && stats(w).cls === q.target) ? 1 : 0;
    case 'guard': return s.buildings.reduce((a, b) => a + GUARD_ROLES.reduce((x, r) => x + (b.guards[r] ?? 0), 0), 0);
    case 'produce': return Math.max(s.progress, s.weapons.some(w => w.alias === q.target) ? 1 : 0);
    default: return s.progress;
  }
}
export const questDone = (s: GameState) => !!QUESTS[s.quest] && questProgress(s) >= QUESTS[s.quest].goal;
export function claimQuest(s: GameState) {
  if (!questDone(s)) return null;
  const q = QUESTS[s.quest];
  grant(s, q.reward);
  s.xp += q.reward.xp ?? 0;
  s.quest++;
  s.progress = 0;
  // Mines, Fireball and Rage arrive as rewards, so the seven shipped skills open one by one.
  if (q.id === 4) s.skills.mine ??= 1;
  if (q.id === 7) s.skills.fire ??= 1;
  if (q.id === 11) s.skills.rage ??= 1;
  return q;
}
