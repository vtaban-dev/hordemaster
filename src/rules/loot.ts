import { price, T, WEAPONS, weapon, type Weapon, type WeaponClass } from './data';
import { pick, type Rng } from './rng';

export type Mod = 'damage' | 'rate' | 'magazine' | 'accuracy' | 'reload';
export interface WeaponItem { uid: number; alias: string; rarity: number; mods: Partial<Record<Mod, number>>; /** What the gunsmith has made of it; fresh from a crate it has none, which is level 1. */ level?: number; /** Levels it was made with; nobody paid for them. */ given?: number; /** What it does that no other gun does. */ power?: Power }

export type Power = 'bounce' | 'cryo' | 'toss';
export const POWERS: Record<Power, { name: string; text: string; cls: WeaponClass[]; color: string }> = {
  bounce: { name: 'The Rumor', text: 'Bullets bounce on to the next mutant', cls: ['SMG', 'Assault Rifle', 'Machine Gun'], color: '#ffe14a' },
  cryo: { name: 'Cold Shoulder', text: 'Freezes. Frozen mutants shatter', cls: ['Shotgun'], color: '#7fe0ff' },
  toss: { name: 'Hot Potato', text: 'Reload throws it like a grenade', cls: ['Pistol'], color: '#ff7a2a' },
};
export const POWER_IDS = Object.keys(POWERS) as Power[];
/** The best gun of the right kind for this level, or the first of its kind when the level is too low for any. */
export function specialWeapon(power: Power, playerLevel: number, techs?: string[]): WeaponItem {
  const kinds = WEAPONS.filter(w => POWERS[power].cls.includes(w.cls)).sort((a, b) => a.meta - b.meta), able = kinds.filter(w => w.playerLevel <= playerLevel && known(w, techs));
  return { uid: 0, alias: (able.at(-1) ?? kinds[0]).alias, rarity: 3, mods: { damage: 0.2 }, power };
}
/** What a chest guarded by a job holds: the powers not owned yet (all of them in the first base, else one), later a newer gun with one of them. */
export function prizes(r: Rng, owned: WeaponItem[], playerLevel: number, first: boolean, techs?: string[]): WeaponItem[] {
  const fresh = POWER_IDS.filter(p => !owned.some(w => w.power === p)), pool = fresh.length ? fresh : POWER_IDS;
  return (first && fresh.length ? fresh : [pick(r, pool)]).map(p => specialWeapon(p, playerLevel, techs));
}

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

/** What the lab knows, and with it everything a raid can turn up: whoever only fights stays behind whoever builds. Every lab knows the first gun. */
const known = (w: Weapon, techs?: string[]) => !techs || techs.includes(w.tech) || w.tech === WEAPONS[0].tech;
/** A drop is something the player's level can already use, leaning towards the better half. */
export function rollWeapon(r: Rng, uid: number, playerLevel: number, minRarity = 0, techs?: string[]): WeaponItem {
  const pool = WEAPONS.filter(w => w.playerLevel <= playerLevel + 1 && known(w, techs)).sort((a, b) => a.meta - b.meta);
  const w = pool[Math.floor(Math.sqrt(r()) * pool.length)];
  return makeWeapon(r, uid, w.alias, rollRarity(r, minRarity));
}

const G = T.guns;
export const MAX_GUN_LEVEL = 9;
export const gunLevel = (item: WeaponItem) => item.level ?? 1;
/** What the levels alone add to the damage. */
export const forged = (item: WeaponItem) => 1 + G.damagePerLevel * (gunLevel(item) - 1);
const step = (item: WeaponItem, level: number) => price(Math.round(G.upgradeCost * (weapon(item.alias).meta / 10) ** G.upgradeMeta * G.upgradeGrowth ** (level - 1)));
/** The next level of a gun; the workshop has to be as far along as the gun is. */
export const gunUpgrade = (item: WeaponItem) => { const l = gunLevel(item); return { cost: step(item, l), time: G.upgradeTime * (weapon(item.alias).meta / 10) ** 0.5 * G.timeGrowth ** (l - 1), workshop: l }; };
/** What went into it so far. */
export const invested = (item: WeaponItem) => Array.from({ length: gunLevel(item) - 1 }, (_, i) => i + 1 > (item.given ?? 0) ? step(item, i + 1) : 0).reduce((a, b) => a + b, 0);
/** A gun as the workshop makes it, before the small extras. */
export const plain = (alias: string, level = 1): WeaponItem => ({ uid: 0, alias, rarity: T.economy.producedRarity, mods: { damage: T.rarity[T.economy.producedRarity].bonus }, level });

export function stats(item: WeaponItem): Weapon {
  const w = weapon(item.alias), m = item.mods;
  return {
    ...w, damage: w.damage * (1 + (m.damage ?? 0)) * forged(item), rate: w.rate * (1 + (m.rate ?? 0)),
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
/** The number on the card. Guns are compared by it, so that one is never called better than another with the same number. */
export const power = (item: WeaponItem) => Math.floor(dps(item));
export function itemName(item: WeaponItem) {
  if (item.power) return POWERS[item.power].name;
  const top = MODS.filter(m => m !== 'damage' && item.mods[m]).sort((a, b) => item.mods[b]! - item.mods[a]!)[0];
  return (item.rarity > 1 ? `${PREFIX[top ?? 'damage']} ` : '') + weapon(item.alias).name;
}
export const rarityColor = (i: number) => T.rarity[i].color;
