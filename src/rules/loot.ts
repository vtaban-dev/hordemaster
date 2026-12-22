import { T, WEAPONS, weapon, type Weapon } from './data';
import { pick, type Rng } from './rng';

export type Mod = 'damage' | 'rate' | 'magazine' | 'accuracy' | 'reload';
export interface WeaponItem { uid: number; alias: string; rarity: number; mods: Partial<Record<Mod, number>>; /** What it does that no other gun does. */ power?: Power }

export type Power = 'bounce' | 'cryo' | 'toss';
export const POWERS: Record<Power, { name: string; text: string; alias: string; color: string }> = {
  bounce: { name: 'The Rumor', text: 'Bullets bounce on to the next mutant', alias: 'HeavySMG_Mk1', color: '#ffe14a' },
  cryo: { name: 'Cold Shoulder', text: 'Freezes. Frozen mutants shatter', alias: 'LightShotgun_Mk1', color: '#7fe0ff' },
  toss: { name: 'Hot Potato', text: 'Reload throws it like a grenade', alias: 'BurstPistol_Mk1', color: '#ff7a2a' },
};
export const POWER_IDS = Object.keys(POWERS) as Power[];
export const specialWeapon = (power: Power): WeaponItem => ({ uid: 0, alias: POWERS[power].alias, rarity: 3, mods: { damage: 0.2 }, power });

const MODS: Mod[] = ['damage', 'rate', 'magazine', 'accuracy', 'reload'];
const PREFIX: Record<Mod, string> = { damage: 'Angry', rate: 'Twitchy', magazine: 'Greedy', accuracy: 'Honest', reload: 'Slippery' };

export function rollRarity(r: Rng, min = 0): number {
  const pool = T.rarity.map((x, i) => (i < min ? 0 : x.weight));
  let t = r() * pool.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) if ((t -= pool[i]) < 0) return i;
  return min;
}

export function makeWeapon(r: Rng, uid: number, alias: string, rarity: number): WeaponItem {
  const { bonus, rolls } = T.rarity[rarity];
  const mods: WeaponItem['mods'] = bonus ? { damage: bonus } : {};
  for (let i = 0; i < rolls; i++) {
    const m = pick(r, MODS);
    mods[m] = +((mods[m] ?? 0) + (0.08 + r() * 0.1)).toFixed(2);
  }
  return { uid, alias, rarity, mods };
}

/** A drop is something the player's level can already use, leaning towards the better half. */
export function rollWeapon(r: Rng, uid: number, playerLevel: number, minRarity = 0): WeaponItem {
  const pool = WEAPONS.filter(w => w.playerLevel <= playerLevel + 1).sort((a, b) => a.meta - b.meta);
  const w = pool[Math.floor(Math.sqrt(r()) * pool.length)];
  return makeWeapon(r, uid, w.alias, rollRarity(r, minRarity));
}

export function stats(item: WeaponItem): Weapon {
  const w = weapon(item.alias), m = item.mods;
  return {
    ...w, damage: w.damage * (1 + (m.damage ?? 0)), rate: w.rate * (1 + (m.rate ?? 0)),
    magazine: Math.round(w.magazine * (1 + (m.magazine ?? 0))),
    accuracy: Math.min(0.99, w.accuracy + (1 - w.accuracy) * (m.accuracy ?? 0) * 2),
    reload: w.reload * (1 - Math.min(0.6, (m.reload ?? 0) * 1.5)),
  };
}
export function dps(item: WeaponItem) {
  const s = stats(item);
  // Shotgun accuracy in the sheet is 10% on purpose; count half the pellets instead.
  return s.damage * s.pellets * s.burst * s.rate * (s.pellets > 1 ? 0.5 : s.accuracy);
}
export function itemName(item: WeaponItem) {
  if (item.power) return POWERS[item.power].name;
  const top = MODS.filter(m => m !== 'damage' && item.mods[m]).sort((a, b) => item.mods[b]! - item.mods[a]!)[0];
  return (item.rarity > 1 ? `${PREFIX[top ?? 'damage']} ` : '') + weapon(item.alias).name;
}
export const rarityColor = (i: number) => T.rarity[i].color;
