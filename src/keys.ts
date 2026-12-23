import type { SkillId } from './rules/data';

/** As in popular shooters: Q and E for the skills used most, G throws a grenade, X is the big one, F picks up. Every skill is one step from W A S D and stands here in the order of the keyboard, the upper row and then the lower one. */
export const SKILL_KEYS: Record<SkillId, string> = { heal: 'KeyQ', shield: 'KeyE', frost: 'KeyT', grenade: 'KeyG', dive: 'KeyZ', rage: 'KeyX', fire: 'KeyV', mine: 'KeyB' };
/** Picks up, takes down, buys. */ export const USE = 'KeyF';
