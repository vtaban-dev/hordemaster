import type { BossDef } from './bosses';

/** A mutant with a name: rare, tougher than the rest, and worth the trouble. */
export type SpecialId = 'split' | 'fast' | 'lead';
export interface Special { name: string; tip: string; /** Times the usual speed. */ speed: number; look: BossDef }
const make = (name: string, tip: string, color: string, speed: number, hue: number, hat: NonNullable<BossDef['champ']>['hat']): Special => ({ name, tip, speed, look: { name, line: '', body: 'Grunt', moves: 'gun', color, champ: { id: name, color, size: 1.18, hue, hat } } });
export const SPECIALS: Record<SpecialId, Special> = {
  split: make('Second Opinion', 'Second Opinion: there are two more in there', '#ff4fb0', 1, 0.55, 'horns'),
  fast: make('Redline', 'Redline: very fast. Let it come, then hit it', '#38d6ff', 1.7, 0.22, 'mohawk'),
  lead: make('Hype Man', 'Hype Man: everybody near him is faster and hits harder', '#ffc21a', 1, 0.8, 'crown'),
};
export const SPECIAL_IDS = Object.keys(SPECIALS) as SpecialId[];
