import type { GuardRole, KinRole } from './data';
import { hash } from './rng';

export type BossBody = 'Boss' | 'Chairman' | 'Ohm';
/** How somebody fights: blows on the ground and thrown rocks, long bursts and rockets, or lightning and rings of plasma. */
export type Moves = 'smash' | 'gun' | 'spark';
/** What the later ones can do besides fighting: a dome only shots from the inside get through, a wave of ice along the ground, twenty rockets at once, and the lights out. */
export type PowerId = 'dome' | 'wave' | 'volley' | 'dark';
/** What the three big ones do with the space above them (raid/air.ts). */
export type AirId = 'cage' | 'lift' | 'coils';
export interface BossDef { name: string; body: BossBody | GuardRole | KinRole; line: string; moves: Moves; color: string; /** Runs one base, not a whole faction: smaller and softer. */ champ?: Champion;
  /** How he gets about in a fight: through the ground, or from one place to the next at once. The ones who fight with sparks always jump. */ trick?: 'dig' | 'blink'; /** Falls, and gets up again once. */ rises?: boolean; /** Falls, and this climbs out of what is left. */ inside?: string;
  /** One of these every so often, in turn; two at most. */ powers?: PowerId[]; /** At half his health the rim of the floor starts to glow. */ floor?: boolean; air?: AirId }
export interface Champion {
  id: string; color: string; /** Times the size of an ordinary mutant with this body. */ size: number; /** Turn of the colour wheel, 0 to 1. */ hue: number;
  hat: 'crown' | 'helmet' | 'mohawk' | 'tophat' | 'horns' | 'coil'; tool?: 'hammer' | 'wrench' | 'mace';
}

/** Who waits at the end of each faction's road. The base carries the name of its boss. */
export const BOSSES: Record<string, BossDef> = {
  'Miners Guild': { name: 'The Foreman', body: 'Boss', line: 'Mind the drill', moves: 'smash', color: '#ff6a1e', trick: 'dig', rises: true, powers: ['wave'], floor: true, air: 'cage' },
  'Mecha Corp': { name: 'The Chairman', body: 'Chairman', line: 'You are not on the agenda', moves: 'gun', color: '#e8202e', trick: 'blink', inside: 'The Vice Chairman', powers: ['dome', 'volley'], floor: true, air: 'lift' },
  'Plasma Labs': { name: 'Professor Ohm', body: 'Ohm', line: 'Resistance is his field', moves: 'spark', color: '#7d4dff', rises: true, powers: ['dark', 'wave'], floor: true, air: 'coils' },
};
export const isBossBase = (name: string) => Object.values(BOSSES).some(b => b.name === name);

const champ = (name: string, line: string, body: GuardRole | KinRole, moves: Moves, color: string, size: number, hue: number, hat: Champion['hat'], tool?: Champion['tool'], more: Pick<BossDef, 'trick' | 'rises' | 'inside' | 'powers' | 'floor'> = {}): BossDef => ({ name, line, body, moves, color, ...more, champ: { id: name, color, size, hue, hat, tool } });
/** Who runs the bases in between. */
export const CHAMPIONS: Record<string, BossDef> = {
  'Miners 1': champ('Big Rivet', 'Hits first. Never asks', 'Grunt', 'smash', '#ffa21a', 1.6, 0, 'helmet', 'hammer', { trick: 'dig' }),
  'Miners 2': champ('Auntie Anvil', 'Dinner is served flat', 'Splitter', 'smash', '#e0457a', 1.5, 0.52, 'horns', 'mace', { inside: 'Baby Anvil' }),
  'Miners 3': champ('Lead Belly', 'Full magazine, empty head', 'Flusher', 'gun', '#d9542a', 1.5, 0.12, 'horns', undefined, { rises: true, powers: ['dome'] }),
  'Miners 4': champ('Sergeant Slag', 'Your break is over', 'Grunt', 'smash', '#4f9dff', 1.7, 0.4, 'mohawk', 'wrench', { trick: 'dig', powers: ['wave'] }),
  'Miners 5': champ('Overtime Ned', 'Never clocks out', 'Sniper', 'gun', '#f2c21c', 1.6, 0.55, 'helmet', undefined, { trick: 'blink', rises: true, powers: ['volley'] }),
  'Mecha 1': champ('Warranty Void', 'No returns, no refunds', 'Flusher', 'smash', '#e8364a', 1.5, 0.58, 'crown', 'wrench', { trick: 'dig', inside: 'The Fine Print', powers: ['dark'] }),
  'Mecha 2': champ('Madame Volt', 'Shockingly polite', 'Support', 'spark', '#38b6ff', 1.6, 0.6, 'coil', undefined, { rises: true, powers: ['dome'] }),
  'Mecha 3': champ('The Auditor', 'Every bullet accounted for', 'Sniper', 'gun', '#c2334d', 1.65, 0.85, 'tophat', undefined, { trick: 'blink', powers: ['volley'], floor: true }),
  'Mecha 4': champ('Scrap Baron', 'All of this junk is his', 'Splitter', 'smash', '#ffb52e', 1.5, 0.3, 'crown', 'hammer', { trick: 'dig', inside: 'The Real Baron', powers: ['wave'], floor: true }),
  'Mecha 5': champ('Miss Management', 'You are being let go', 'Grunt', 'gun', '#ff5ca8', 1.75, 0.68, 'mohawk', undefined, { trick: 'blink', rises: true, powers: ['dome', 'volley'] }),
  'Plasma 1': champ('Side Effect', 'May cause explosions', 'Support', 'spark', '#6fe04a', 1.7, 0.28, 'horns', undefined, { inside: 'Rare Side Effect', powers: ['dark', 'wave'] }),
};
const BODIES: [GuardRole | KinRole, number][] = [['Grunt', 1.65], ['Flusher', 1.5], ['Splitter', 1.5], ['Support', 1.65], ['Sniper', 1.65]], HATS: Champion['hat'][] = ['crown', 'mohawk', 'horns', 'tophat', 'coil', 'helmet'], TOOLS: Champion['tool'][] = ['hammer', 'mace', 'wrench'], PAINTS = ['#e8364a', '#ffb52e', '#38b6ff', '#ff5ca8', '#6fe04a', '#b06cff'], LINES = ['Get off my land', 'My base, my rules', 'You came to the wrong house', 'Your ship is mine now'];
const POWERS: PowerId[] = ['wave', 'dome', 'volley', 'dark'];
/** A rival horde master defends the base in person, and always looks the same. Further on they learn a power, then a second one, then what to do with the floor. */
export function rivalBoss(name: string, level = 1): BossDef {
  const h = hash(name), of = <X>(a: X[], n: number) => a[(h >>> n) % a.length], [body, size] = of(BODIES, 2), moves: Moves = body === 'Support' ? 'spark' : of(['smash', 'gun'] as Moves[], 5);
  return champ(name, of(LINES, 7), body, moves, of(PAINTS, 9), size, ((h >>> 11) % 10) / 10, of(HATS, 14), moves === 'smash' ? of(TOOLS, 17) : undefined,
    { powers: Array.from({ length: level < 4 ? 0 : level < 8 ? 1 : 2 }, (_, i) => POWERS[((h >>> 4) + i) % 4]), floor: level > 5 && h % 3 > 0, trick: moves === 'spark' ? undefined : of(['dig', 'blink'] as const, 19), ...of([{}, { rises: true }, { inside: `The Real ${name}` }], 22) });
}
/** What was sitting in a boss all along: small, quick and very cross. */
export const insider = (b: BossDef): BossDef => ({ name: b.inside!, line: '', body: 'Imp', moves: 'smash', color: b.color, trick: 'blink', champ: { id: b.inside!, color: b.color, size: 1.9, hue: b.champ?.hue ?? 0.5, hat: b.champ?.hat ?? 'tophat' } });
