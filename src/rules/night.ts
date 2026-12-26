import { T, type Role, type WaveUnit } from './data';
import type { RaidSpec } from './raidspec';
import { rng } from './rng';
import { lang, locale } from '../lang';

/** Night Shift: once a day, one room, one life and waves without end. The day decides the waves and the rule, so everybody gets the same night. */
export type RuleId = 'heads' | 'chain' | 'moon' | 'glass' | 'swarm' | 'dark';
export interface Rule { id: RuleId; name: string; text: string }
export const RULES: Rule[] = [
  { id: 'heads', name: 'Mind the Head', text: 'Headshots hurt more, body shots only half' },
  { id: 'chain', name: 'Chain Reaction', text: 'Every mutant explodes when it dies. Keep away' },
  { id: 'moon', name: 'Moon Boots', text: 'Low gravity. Your guns hit much harder in the air' },
  { id: 'glass', name: 'Glass Jaw', text: 'Your guns hit twice as hard. You have half the health' },
  { id: 'swarm', name: 'Two for the Price', text: 'Twice as many mutants, each half as tough' },
  { id: 'dark', name: 'Power Cut', text: 'Lights out. Every kill pays more scrap' },
];
export type MachineKind = 'crate' | 'power' | 'shock' | 'turret';
export interface Night { day: number; rule: Rule }
/** What is kept of it: the last night that counted, the wave it reached, nights in a row and the best wave ever. */
export interface NightLog { day: number; wave: number; kills: number; row: number; best: number }

/** Days since 1970 on the player's own calendar. */
export const dayOf = (now: number) => Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / 864e5);
export const dayName = (day: number) => new Date(day * 864e5).toLocaleDateString(lang === 'tr' ? locale : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const ruleOf = (day: number) => RULES[((day % RULES.length) + RULES.length) % RULES.length];
export const tonight = (now: number): Night => { const day = dayOf(now); return { day, rule: ruleOf(day) }; };

/** Nobody is meant to see the last one. */
export const LAST_WAVE = 40, BOSS_EVERY = 5;
const FROM: [Role, number, number][] = [['Flusher', 2, 0.2], ['Bomber', 3, 0.2], ['Shield', 4, 0.13], ['Support', 6, 0.08], ['Splitter', 7, 0.14], ['Sniper', 8, 0.1]];
export function nightWaves(n: Night): WaveUnit[][] {
  const r = rng(n.day * 7919 + 13);
  return Array.from({ length: LAST_WAVE }, (_, i) => {
    const wave = i + 1, boss = wave % BOSS_EVERY === 0, level = Math.min(5, 1 + Math.floor(i / 4)); let left = Math.round(Math.min(26, 4 + wave * 1.3) * (boss ? 0.5 : 1) * (n.rule.id === 'swarm' ? 1.8 : 1)); const out: WaveUnit[] = [];
    // somebody new always comes along in the first wave they can
    for (const [role, from, share] of FROM) { if (wave < from) continue; const count = Math.min(left - 1, Math.round(left * share * (0.4 + r() * 1.2)) || +(wave === from)); if (count > 0) { out.push({ role, level, count }); left -= count; } }
    out.unshift({ role: 'Grunt', level, count: Math.max(1, left) }); if (boss) out.push({ role: 'Boss', level: Math.min(5, wave / BOSS_EVERY), count: 1 }); return out;
  });
}
/** With a single life the first waves bite softly. */
export const bite = (wave: number) => Math.min(1.8, 0.4 + wave * 0.05);
/** How many are in the room at once: a handful at first. */
export const crowd = (n: Night, wave: number) => Math.min(9, 3 + Math.floor(wave / 2) + (n.rule.id === 'swarm' ? 2 : 0));
/** Health beyond what the tables of the mutants go up to. */
export const toughness = (n: Night, wave: number) => (1 + Math.max(0, wave - 6) * 0.11) * (n.rule.id === 'swarm' ? 0.5 : 1);
export const NIGHT_BOSSES = ['The Foreman', 'The Chairman', 'Professor Ohm'];

export const SCRAP: Record<Role, number> = { Grunt: 8, Flusher: 14, Bomber: 12, Shield: 16, Support: 16, Splitter: 14, Tanker: 16, Dealer: 16, Sniper: 18, Imp: 3, Shark: 14, Canary: 10, Intern: 12, Jelly: 14, Coil: 4, Cage: 4, Boss: 120 };
export const MACHINES: Record<MachineKind, { name: string; text: string; cost: number; more: number; seconds: number }> = {
  crate: { name: 'Lucky Crate', text: 'A gun. Most of the time', cost: 90, more: 20, seconds: 0 },
  power: { name: 'Power Machine', text: 'Pick one of three powers', cost: 120, more: 40, seconds: 0 },
  shock: { name: 'Shock Floor', text: 'Burns every mutant in the room', cost: 100, more: 30, seconds: 8 },
  turret: { name: 'Turret', text: 'Shoots for you for a while', cost: 120, more: 30, seconds: 30 },
};
export const priceOf = (k: MachineKind, bought: number) => MACHINES[k].cost + MACHINES[k].more * bought;

export const PRIZE_WAVE = 10;
/** Gold for the waves survived, a tenth more for every night in a row up to half again. */
export const nightGold = (survived: number, row: number) => Math.round(Math.min(20, survived) * T.economy.goldPerWave * (1 + 0.1 * Math.min(5, Math.max(0, row - 1))));
export const rowAfter = (log: NightLog | undefined, day: number) => log?.day === day ? log.row : log?.day === day - 1 ? log.row + 1 : 1;

export function nightSpec(n: Night): RaidSpec {
  return { name: 'Night Shift', faction: n.rule.name, level: 3, seed: n.day, drill: false, rival: false, night: n, rooms: [
    { type: 'pad', q: 0, r: 0, links: [{ side: 0, to: 1 }], waves: [], loot: {} }, { type: 'mutantlab', q: 1, r: 0, links: [{ side: 3, to: 0 }], waves: nightWaves(n), loot: {}, machines: ['power', 'turret', 'shock'] },
  ] };
}
