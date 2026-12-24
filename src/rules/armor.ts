import { ARMOR_MARKS, ARMORS, armor, price, T } from './data';
import { rollRarity } from './loot';
import { pick, type Rng } from './rng';

/** Suits come apart into four pieces. A full set of level 1 commons is worth exactly the suit in the 2014 sheet; levels 5 and 9 are its Mk2 and Mk3. */
export type PartSlot = 'helmet' | 'chest' | 'arms' | 'legs';
export const PART_SLOTS: PartSlot[] = ['helmet', 'chest', 'arms', 'legs'];
export const PART_NAME: Record<PartSlot, string> = { helmet: 'Helmet', chest: 'Chestplate', arms: 'Gauntlets', legs: 'Greaves' };
export interface ArmorPart { uid: number; slot: PartSlot; suit: string; level: number; rarity: number }
export type Mark = 1 | 2 | 3;
/** What the figure needs to know to dress up. */
export type Look = Record<PartSlot, { suit: string; level: number }>;

export const MAX_PART_LEVEL = 9;
const A = T.armor;
export const markOf = (level: number): Mark => level >= 9 ? 3 : level >= 5 ? 2 : 1;
export const partName = (p: ArmorPart) => `${armor(p.suit).name.replace(/ Armor$/, '')} ${PART_NAME[p.slot]}${p.level >= 5 ? ` Mk${markOf(p.level)}` : ''}`;

export interface Gear { defense: number; healthBonus: number; healthRegen: number; staminaBonus: number; staminaRegen: number; gunDamage: number; skillDamage: number; weaponSlots: number }
export function partStats(p: ArmorPart): Gear {
  const a = armor(p.suit), marks = ARMOR_MARKS[p.suit], share = A.share[p.slot], i = p.level < 5 ? 0 : 1, t = (p.level - 1 - i * 4) / 4, power = A.powerPerPoint * share * (1 + (p.level - 1) / (MAX_PART_LEVEL - 1));
  return {
    defense: (marks[i] + (marks[i + 1] - marks[i]) * t) * share * (1 + T.rarity[p.rarity].bonus),
    // every level is felt: thicker plates also mean more health
    healthBonus: (a.healthBonus + A.healthPerLevel * (p.level - 1)) * share, healthRegen: a.healthRegen * share, staminaBonus: a.staminaBonus * share, staminaRegen: a.staminaRegen * share,
    gunDamage: a.gunPower * power, skillDamage: a.skillPower * power,
    // the chestplate carries the holsters
    weaponSlots: p.slot === 'chest' ? Math.min(4, a.weaponSlots + (p.level >= 9 ? 2 : 1)) : 0,
  };
}
export function gearOf(parts: ArmorPart[]): Gear {
  const g: Gear = { defense: 0, healthBonus: 0, healthRegen: 0, staminaBonus: 0, staminaRegen: 0, gunDamage: 0, skillDamage: 0, weaponSlots: 0 };
  for (const p of parts) { const x = partStats(p); for (const k of Object.keys(g) as (keyof Gear)[]) g[k] += x[k]; }
  return g;
}

const worth = (p: ArmorPart) => A.upgradeCost * A.share[p.slot] * Math.pow(armor(p.suit).meta / 10, A.upgradeMeta);
export const partUpgrade = (p: ArmorPart) => ({ cost: price(Math.round(worth(p) * Math.pow(A.upgradeGrowth, p.level - 1))), time: A.upgradeTime * (armor(p.suit).meta / 10) * Math.pow(A.timeGrowth, p.level - 1), workshop: Math.max(1, p.level) });
export const partCost = (suit: string, slot: PartSlot) => ({ cost: Math.round(armor(suit).cost * A.share[slot]), time: armor(suit).time * A.share[slot] });
/** Most of what the gunsmith got comes back, as with the guns. */
export const partScrap = (p: ArmorPart) => Math.round(worth(p) * 0.25 * (1 + p.rarity) + Array.from({ length: p.level - 1 }, (_, i) => partUpgrade({ ...p, level: i + 1 }).cost).reduce((a, b) => a + b, 0) * T.guns.refund);

/** Raid spoils: always better than common, from a suit the lab knows. */
export function rollPart(r: Rng, uid: number, playerLevel: number, minRarity = 1, techs?: string[]): ArmorPart {
  const pool = ARMORS.filter(a => a.playerLevel <= playerLevel + 1 && (!techs || techs.includes(a.tech) || a === ARMORS[0])).sort((a, b) => a.meta - b.meta);
  return { uid, slot: pick(r, PART_SLOTS), suit: pool[Math.floor(Math.sqrt(r()) * pool.length)].alias, level: Math.min(A.dropLevel, 1 + Math.floor((playerLevel - 1) / 3)), rarity: rollRarity(r, minRarity) };
}
