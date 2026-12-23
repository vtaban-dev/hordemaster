/** The way to a base, on land or on water, comes in stretches this long, and every one can be another kind of place. */
export const PERIOD = 160, K = Math.PI * 2 / PERIOD, STEP = 5, ROWS = PERIOD / STEP;
/** Where the middle of the road is, that many metres down the way, and which way it points there. */
export const roadAt = (z: number) => Math.sin(z * K) * 7 + Math.sin(z * K * 2 + 1) * 2.4;
export const roadYaw = (z: number) => Math.atan(Math.cos(z * K) * 7 * K + Math.cos(z * K * 2 + 1) * 4.8 * K);
export const spot = (z: number, out: number, y = 0): [number, number, number] => [roadAt(z) + out, y, z];
/** A fixed throw of the dice for a corner of the land, 0 to 1. */
export const chance = (i: number, j: number, s: number) => { const x = Math.sin((i % ROWS) * 127.1 + j * 311.7 + s * 74.7) * 43758.5; return x - Math.floor(x); };
