/** Every sound effect: how many recordings of it `public/audio` holds (`name-0.mp3`, `name-1.mp3`, …), how loud it plays and how much of it reaches the echo. */
export const SFX = {
  /* guns */
  pistol: [4, 0.88, 0.18], smg: [4, 0.76, 0.14], ar: [4, 0.9, 0.17], mg: [3, 0.92, 0.16], shotgun: [4, 1.2, 0.24], rifle: [4, 1.2, 0.3], enemy: [4, 0.75, 0.24], laser: [4, 0.6, 0.27], casing: [4, 0.07, 0.21], /* the turret of the buggy and the gunship: a shot, the echo when the trigger is let go, a rocket leaving, what it does, and rounds that hit or just miss us */ cannon: [5, 1.05, 0.2], cannonend: [3, 0.62, 0.3], launch: [4, 1.1, 0.24], blast: [4, 1.15, 0.24], armor: [4, 0.85, 0.12], flyby: [4, 0.6, 0.12], empty: [1, 0.3, 0.06], reload: [3, 0.45, 0.07], loaded: [3, 0.52, 0.1], swap: [2, 0.38, 0.07],
  /* hits */
  heart: [2, 1, 0.05],   hit: [4, 0.3, 0.04], head: [4, 0.4, 0.08], hurt: [4, 0.6, 0.07], kill: [4, 0.65, 0.18], spawn: [4, 0.46, 0.24], roar: [3, 0.95, 0.36], ping: [4, 0.34, 0.18],
  /* explosions and skills */
  fuse: [2, 0.48, 0.14], zap: [2, 0.62, 0.24],   boom: [4, 1.05, 0.27], slam: [3, 0.9, 0.24], throw: [3, 0.42, 0.07], dodge: [4, 0.42, 0.06], frost: [3, 0.72, 0.27], fire: [4, 0.72, 0.21], heal: [2, 0.42, 0.24], rage: [2, 0.8, 0.21], shield: [4, 0.62, 0.21],
  /* what bosses do: into the ground, out of it, from here to there at once, and a shell that breaks open */
  dig: [4, 0.8, 0.22], erupt: [3, 1, 0.27], warp: [4, 0.6, 0.27], crack: [4, 1, 0.24],
  /* and the powers of the later ones: a wave of ice and the hero thawing out of it, twenty rockets at once, the power failing, the reactor on the back opening, and the blow that finishes a dazed mutant */
  icewave: [2, 1, 0.27], thaw: [2, 1.1, 0.12], volley: [2, 1, 0.27], lights: [2, 1.5, 0.3], vent: [2, 0.6, 0.21], finish: [2, 0.95, 0.15],
  /* what flies: the bird, the drone and its bomb, the jellyfish, and what the big bosses bring from above */
  screech: [2, 0.6, 0.27], flutter: [2, 0.4, 0.18], plop: [2, 0.8, 0.21], rotor: [2, 0.5, 0.21], whistle: [2, 0.6, 0.21], jelly: [2, 0.6, 0.27], cage: [2, 1, 0.27], hoist: [2, 0.9, 0.27],
  /* The House: the ball in the wheel, half the floor going up, reels, one of them stopping, three sevens, a shower of coins, cards, and what leaks and what bites */
  wheel: [2, 0.8, 0.21], blow: [2, 1.05, 0.27], reels: [2, 0.7, 0.18], ding: [2, 0.55, 0.21], jackpot: [2, 0.95, 0.24], coins: [2, 0.8, 0.21], card: [4, 0.5, 0.15], spill: [3, 0.4, 0.15], growl: [2, 0.7, 0.24],
  /* the ship and the doors */
  splash: [4, 0.6, 0.24], whoosh: [3, 0.7, 0.24], touchdown: [3, 0.95, 0.24], ramp: [2, 0.72, 0.21], rampup: [1, 0.72, 0.21], ignite: [2, 0.9, 0.27], gate: [3, 0.85, 0.3], lock: [3, 0.55, 0.21], door: [3, 0.52, 0.21], clank: [3, 0.36, 0.15], step: [4, 0.25, 0.08], alarm: [1, 0.34, 0.36], beam: [2, 0.6, 0.27],
  /* loot and menus */
  coin: [4, 0.16, 0.07], collect: [4, 0.34, 0.09], loot: [3, 0.4, 0.15], rare: [2, 0.55, 0.27], chest: [3, 0.6, 0.21], click: [2, 0.26, 0.02], ok: [2, 0.34, 0.07], no: [2, 0.36, 0.05], build: [3, 0.65, 0.15], tick: [1, 0.36, 0.06], level: [2, 0.72, 0.18], clear: [2, 0.7, 0.18], fail: [2, 0.65, 0.21],
} satisfies Record<string, [takes: number, gain: number, wet: number]>;
export type Sfx = keyof typeof SFX;

/** Sounds that keep going, with the seconds after which they repeat. Each file has 0.1 s more at both ends, so no encoder gap falls inside the loop. The first two are the ship, then the buggy, the boat and the alarm; the last two are the music. */
export const LOOPS = { rumble: 7, roar: 7, buggy: 8, boat: 7.8, siren: 8, wind: 13, room: 13, 'music-base': 60.46041, 'music-raid': 96 };
export type Loop = keyof typeof LOOPS;
