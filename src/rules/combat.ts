import { T } from './data';

/** Damage reduction from the July 2014 "Attack Test" sheet (HANDOFF section 9). */
const band = (d: number) => { const a = Math.abs(d); return a < 2 ? 2 : a < 5 ? 4 : 5; };
export const reduction = (d: number) => (50 + d * band(d)) / 100;

export const mutantDR = (mutantMeta: number, playerLevel: number) => reduction((mutantMeta - playerLevel * 10) / 10);
export const playerDR = (defense: number, mutantMeta: number) => reduction((defense - mutantMeta) / 10);

/** The sheet has no limits, so a big level gap would make somebody invulnerable. */
export const clampDR = (dr: number) => Math.min(T.player.drMax, Math.max(T.player.drMin, dr));
export const damageTaken = (damage: number, dr: number) => damage * (1 - clampDR(dr));
