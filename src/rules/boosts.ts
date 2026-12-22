import type { Rng } from './rng';

/** Powers picked between rooms. They last for one raid and pile up. */
export type BoostId = 'pop' | 'roll' | 'chill' | 'drain' | 'tough' | 'hands' | 'rapid' | 'heavy' | 'bounce' | 'burn' | 'mind' | 'spikes' | 'grit' | 'runner' | 'fury';
export interface Boost { id: BoostId; name: string; text: string; icon: 'skull' | 'dodge' | 'frost' | 'heal' | 'shield' | 'machinery' | 'ammo' | 'gun' | 'aim' | 'fire' | 'lab' | 'mine' | 'star' | 'arrow' | 'rage'; color: string; /** How often it can be taken in one raid. */ max: number }
export const BOOSTS: Boost[] = [
  { id: 'pop', name: 'Loose Heads', text: 'Headshot kills explode', icon: 'skull', color: '#ffb02e', max: 1 },
  { id: 'roll', name: 'Roll and Load', text: 'Dodging reloads your gun', icon: 'dodge', color: '#45d8ff', max: 1 },
  { id: 'chill', name: 'Cold Front', text: 'Every 10th kill freezes everybody near you', icon: 'frost', color: '#5fd4ff', max: 1 },
  { id: 'drain', name: 'House Red', text: 'Each kill gives back 6% health', icon: 'heal', color: '#ff5a6c', max: 2 },
  { id: 'tough', name: 'Second Breakfast', text: '+30% health, and a full heal now', icon: 'shield', color: '#5fe07a', max: 3 },
  { id: 'hands', name: 'Greasy Hands', text: 'Reload 40% faster', icon: 'machinery', color: '#ffd23c', max: 2 },
  { id: 'rapid', name: 'Itchy Finger', text: 'Shoot 25% faster', icon: 'ammo', color: '#ff8a1f', max: 3 },
  { id: 'heavy', name: 'Fat Bullets', text: '+30% gun damage', icon: 'gun', color: '#ff6a4c', max: 3 },
  { id: 'bounce', name: 'Gossip', text: 'A third of your bullets bounce to the next mutant', icon: 'aim', color: '#ffe14a', max: 2 },
  { id: 'burn', name: 'Hot Sauce', text: 'Bullets can set mutants on fire', icon: 'fire', color: '#ff6a2a', max: 1 },
  { id: 'mind', name: 'Short Memory', text: 'Skills come back 35% sooner', icon: 'lab', color: '#b98cff', max: 2 },
  { id: 'spikes', name: 'Bad Company', text: 'Whoever hurts you sets off a shock around you', icon: 'mine', color: '#c98cff', max: 1 },
  { id: 'grit', name: 'Not Today', text: 'Once in every room, a deadly hit leaves you standing', icon: 'star', color: '#fff0a0', max: 1 },
  { id: 'runner', name: 'Late for Dinner', text: 'Run 15% faster and dodge twice as often', icon: 'arrow', color: '#7dffa0', max: 1 },
  { id: 'fury', name: 'Sore Loser', text: '+70% damage while your health is under 40%', icon: 'rage', color: '#ff3b4e', max: 1 },
];
export const boost = (id: BoostId) => BOOSTS.find(b => b.id === id)!;
export const count = (own: BoostId[], id: BoostId) => own.reduce((a, x) => a + +(x === id), 0);
/** Three different ones out of those that can still be taken. */
export function offer(r: Rng, own: BoostId[], n = 3): Boost[] {
  const pool = BOOSTS.filter(b => count(own, b.id) < b.max), out: Boost[] = [];
  while (out.length < n && pool.length) out.push(...pool.splice(Math.floor(r() * pool.length), 1));
  return out;
}

/** Kills in a row: each step needs this many, with no longer than `gap` seconds between two of them. */
export const STREAK = { gap: 4.5, steps: [3, 6, 10, 15, 22], names: ['Rude', 'Brutal', 'Savage', 'Menace', 'Hordemaster'], xp: 0.15 };
export const streakStep = (kills: number) => STREAK.steps.filter(n => kills >= n).length;
