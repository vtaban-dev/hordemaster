import type { GuardRole, KinRole } from './data';
import { hash } from './rng';

export type BossBody = 'Boss' | 'Chairman' | 'Ohm';
/** How somebody fights: blows on the ground and thrown rocks, long bursts and rockets, or lightning and rings of plasma. */
export type Moves = 'smash' | 'gun' | 'spark';
export interface BossDef { name: string; body: BossBody | GuardRole | KinRole; line: string; moves: Moves; color: string; /** Runs one base, not a whole faction: smaller and softer. */ champ?: Champion }
export interface Champion {
  id: string; color: string; /** Times the size of an ordinary mutant with this body. */ size: number; /** Turn of the colour wheel, 0 to 1. */ hue: number;
  hat: 'crown' | 'helmet' | 'mohawk' | 'tophat' | 'horns' | 'coil'; tool?: 'hammer' | 'wrench' | 'mace';
}

/** Who waits at the end of each faction's road. The base carries the name of its boss. */
export const BOSSES: Record<string, BossDef> = {
  'Miners Guild': { name: 'The Foreman', body: 'Boss', line: 'Mind the drill', moves: 'smash', color: '#ff6a1e' },
  'Mecha Corp': { name: 'The Chairman', body: 'Chairman', line: 'You are not on the agenda', moves: 'gun', color: '#e8202e' },
  'Plasma Labs': { name: 'Professor Ohm', body: 'Ohm', line: 'Resistance is his field', moves: 'spark', color: '#7d4dff' },
};
export const isBossBase = (name: string) => Object.values(BOSSES).some(b => b.name === name);

const champ = (name: string, line: string, body: GuardRole | KinRole, moves: Moves, color: string, size: number, hue: number, hat: Champion['hat'], tool?: Champion['tool']): BossDef => ({ name, line, body, moves, color, champ: { id: name, color, size, hue, hat, tool } });
/** Who runs the bases in between. */
export const CHAMPIONS: Record<string, BossDef> = {
  'Miners 1': champ('Big Rivet', 'Hits first. Never asks', 'Grunt', 'smash', '#ffa21a', 1.6, 0, 'helmet', 'hammer'),
  'Miners 2': champ('Auntie Anvil', 'Dinner is served flat', 'Splitter', 'smash', '#e0457a', 1.5, 0.52, 'horns', 'mace'),
  'Miners 3': champ('Lead Belly', 'Full magazine, empty head', 'Flusher', 'gun', '#d9542a', 1.5, 0.12, 'horns'),
  'Miners 4': champ('Sergeant Slag', 'Your break is over', 'Grunt', 'smash', '#4f9dff', 1.7, 0.4, 'mohawk', 'wrench'),
  'Miners 5': champ('Overtime Ned', 'Never clocks out', 'Sniper', 'gun', '#f2c21c', 1.6, 0.55, 'helmet'),
  'Mecha 1': champ('Warranty Void', 'No returns, no refunds', 'Flusher', 'smash', '#e8364a', 1.5, 0.58, 'crown', 'wrench'),
  'Mecha 2': champ('Madame Volt', 'Shockingly polite', 'Support', 'spark', '#38b6ff', 1.6, 0.6, 'coil'),
  'Mecha 3': champ('The Auditor', 'Every bullet accounted for', 'Sniper', 'gun', '#c2334d', 1.65, 0.85, 'tophat'),
  'Mecha 4': champ('Scrap Baron', 'All of this junk is his', 'Splitter', 'smash', '#ffb52e', 1.5, 0.3, 'crown', 'hammer'),
  'Mecha 5': champ('Miss Management', 'You are being let go', 'Grunt', 'gun', '#ff5ca8', 1.75, 0.68, 'mohawk'),
  'Plasma 1': champ('Side Effect', 'May cause explosions', 'Support', 'spark', '#6fe04a', 1.7, 0.28, 'horns'),
};
const BODIES: [GuardRole | KinRole, number][] = [['Grunt', 1.65], ['Flusher', 1.5], ['Splitter', 1.5], ['Support', 1.65], ['Sniper', 1.65]], HATS: Champion['hat'][] = ['crown', 'mohawk', 'horns', 'tophat', 'coil', 'helmet'], TOOLS: Champion['tool'][] = ['hammer', 'mace', 'wrench'], PAINTS = ['#e8364a', '#ffb52e', '#38b6ff', '#ff5ca8', '#6fe04a', '#b06cff'], LINES = ['Get off my land', 'My base, my rules', 'You came to the wrong house', 'Your ship is mine now'];
/** A rival horde master defends the base in person, and always looks the same. */
export function rivalBoss(name: string): BossDef {
  const h = hash(name), of = <X>(a: X[], n: number) => a[(h >>> n) % a.length], [body, size] = of(BODIES, 2), moves: Moves = body === 'Support' ? 'spark' : of(['smash', 'gun'] as Moves[], 5);
  return champ(name, of(LINES, 7), body, moves, of(PAINTS, 9), size, ((h >>> 11) % 10) / 10, of(HATS, 14), moves === 'smash' ? of(TOOLS, 17) : undefined);
}
