import { describe, expect, it } from 'vitest';
import words from '../src/data/tr.json';
import { translator } from '../src/lang';
import { BOOSTS, STREAK } from '../src/rules/boosts';
import { BOSSES, CHAMPIONS } from '../src/rules/bosses';
import { ARMORS, BUILDING_INFO, GUARD_ROLES, mutant, NPC_BASES, QUESTS, SKILL_INFO, T, TECHS } from '../src/rules/data';
import { POWERS } from '../src/rules/loot';
import { MACHINES, RULES } from '../src/rules/night';
import { rivalBases, WELCOME } from '../src/rules/raidspec';
import { SPECIALS } from '../src/rules/specials';
import { aims } from '../src/rules/stars';
import { LESSONS } from '../src/raid/coach';

const tr = translator(words), flat = (o: object, ...keys: string[]) => Object.values(o).flatMap(x => keys.map(k => x[k] as string)).filter(Boolean);
describe('Turkish', () => {
  it('has a word for everything in the tables', () => {
    const all = [...flat(QUESTS, 'name', 'text', 'hint'), ...flat(BUILDING_INFO, 'name', 'job', 'host', 'line'), ...flat(SKILL_INFO, 'name', 'blurb'), ...flat(TECHS, 'name'), ...flat(ARMORS, 'name'), ...GUARD_ROLES.flatMap(r => [mutant(r, 1).name, mutant(r, 1).blurb]),
      ...flat(BOSSES, 'name', 'line', 'inside', 'aloft'), ...flat(CHAMPIONS, 'name', 'line', 'inside'), ...flat(BOOSTS, 'name', 'text'), ...STREAK.names, ...flat(RULES, 'name', 'text'), ...flat(MACHINES, 'name', 'text'), ...flat(POWERS, 'name', 'text'), ...flat(SPECIALS, 'name', 'tip'), ...LESSONS.flatMap(l => [l.text, l.touch]),
      ...flat(T.rarity, 'name'), ...flat(T.mutants.fly, 'name', 'tip'), ...flat(T.mutants.kin, 'name', 'tip'), ...WELCOME, ...NPC_BASES.flatMap(b => [b.name, b.faction, `${b.name}, ${b.faction}`, ...aims(b).map(a => a.text)]), ...Array.from({ length: 40 }, (_, i) => rivalBases(8, i).map(b => b.name)).flat()];
    expect([...new Set(all)].filter(x => x !== 'Hordemaster' && tr(x) === undefined)).toEqual([]);
  });
  it('fills the gaps of a sentence, names included', () => {
    expect(tr('Wave 2 of 5')).toBe('Dalga 2/5'); expect(tr('Forge is ready')).toBe('Dökümhane hazır'); expect(tr('Beat the Foreman')).toBe('Yen: Ustabaşı'); expect(tr('Forge 3')).toBe('Dökümhane 3'); expect(tr('Power Machine 120')).toBe('Güç Makinesi 120'); expect(tr('Clear Miners 2 first')).toBe('Önce temizle: Madenciler 2');
    expect(tr('+10% health, heals over time')).toBe('+%10 can, zamanla iyileştirir'); expect(tr('Rare armor, level 2')).toBe('Nadir zırh, seviye 2'); expect(tr('Coach Gun')).toBeUndefined();
    expect(tr('Hordemaster Night Shift, 26 Ara. Power Cut: I got to wave 7 with 80 kills. Beat that.')).toBe('Hordemaster Gece Vardiyası, 26 Ara. Elektrik Kesintisi: 7. dalgaya çıktım, 80 leş indirdim. Geç de görelim.');
  });
  it('keeps as many gaps, and leaves alone what it has already said', () => {
    for (const [k, v] of Object.entries(words)) { expect(v.split('{}').length, k).toBe(k.split('{}').length); const said = v.replaceAll('{}', '7'), again = tr(said); expect(again ?? said, k).toBe(said); }
  });
});
