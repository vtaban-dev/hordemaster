import { expect, test } from 'vitest';
import { LOOPS, SFX } from '../src/sounds';

test('public/audio holds exactly the recordings the game asks for', () => {
  const want = [...Object.entries(SFX).flatMap(([name, [takes]]) => Array.from({ length: takes }, (_, i) => `${name}-${i}.mp3`)), ...Object.keys(LOOPS).map(n => `${n}.mp3`)];
  expect(Object.keys(import.meta.glob('../public/audio/*.mp3')).map(f => f.split('/').pop()).sort()).toEqual(want.sort());
});
