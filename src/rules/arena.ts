import { pick, type Rng } from './rng';

/** Where cover stands in a fighting room. `wall` is taller than anybody, `low` is there to shoot over, `stack` and `gear` are the odd pieces. */
export interface Piece { kind: 'wall' | 'low' | 'stack' | 'gear'; x: number; z: number; rot: number; w: number }
export type Plan = 'ring' | 'spokes' | 'lanes' | 'bars' | 'courts' | 'pinwheel' | 'blocks';
export const PLANS: Plan[] = ['ring', 'spokes', 'lanes', 'bars', 'courts', 'pinwheel', 'blocks'];
/** How the two halves answer each other: turned by half a turn, by a third, or mirrored along the way in. */
type Balance = 'half' | 'third' | 'mirror';

/** Lays out one room. Angles follow the way in, side `from`. Nobody gets the better half: every piece has its twin. The caller drops what would stand in something's way. */
export function arena(r: Rng, plan: Plan, from: number, inner = 5.4, /** For two teams at opposite ends: always turned by half a turn. */ ends = false): Piece[] {
  const own: Piece[] = [], put = (kind: Piece['kind'], x: number, z: number, rot: number, w: number) => own.push({ kind, x, z, rot, w }), u = (a: number, b: number) => a + r() * (b - a), polar = (a: number, d: number) => [Math.cos(a) * d, Math.sin(a) * d] as const;
  const balance: Balance = ends ? 'half' : plan === 'pinwheel' || plan === 'spokes' ? pick(r, ['third', 'half']) : plan === 'lanes' || plan === 'bars' ? pick(r, ['half', 'mirror']) : pick(r, ['half', 'third', 'mirror']), odd = () => pick(r, ['stack', 'gear', 'low'] as const);
  switch (plan) {
    case 'spokes': { const a = u(0.2, 0.8); for (const k of balance === 'third' ? [0, 1] : [0, 1, 2]) { const at = a + k * Math.PI / 3, [x, z] = polar(at, u(9, 10.5)); put(k % 2 ? 'low' : 'wall', x, z, -at, u(3.4, 4.6)); const [p, q] = polar(at + 0.52, u(9, 12)); put(odd(), p, q, -at, 2.8); } break; }
    case 'lanes': { const z = u(5.8, 7.2); for (const x of [-7.4, 0, 7.4]) put(r() < 0.6 ? 'wall' : 'low', x + u(-0.8, 0.8), z, 0, u(3.6, 5)); for (const x of [-4, 4]) put(odd(), x, z + 5, 0, 2.8); put('low', 9.5, 0, Math.PI / 2, 3); break; }
    case 'bars': { for (const [x, shift] of [[-9.4, u(-3, 3)], [-4.6, u(-2, 2)]] as const) for (const z of [-8.6, 0, 8.6]) put(z ? r() < 0.55 ? 'wall' : 'low' : 'low', x, z + shift, Math.PI / 2, u(3, 4.6)); break; }
    case 'courts': { const a = u(0, 1), n = balance === 'third' ? 1 : 2; for (let k = 0; k < n; k++) { const at = a + k * Math.PI / 2, [x, z] = polar(at, u(9, 10)), turn = -at + u(-0.4, 0.4), L = u(3, 4), c = Math.cos(turn), s = Math.sin(turn); put('wall', x, z, turn, L); put('wall', x + c * L / 2 + s * L / 2, z - s * L / 2 + c * L / 2, turn + Math.PI / 2, L); const [p, q] = polar(at + 0.9, u(8, 12)); put(odd(), p, q, -at, 2.8); } break; }
    case 'pinwheel': { const lean = u(0.5, 1) * (r() < 0.5 ? 1 : -1), a = u(0, 1); for (const [off, d, kind] of [[0, 7.6, 'wall'], [0.6, 11.6, 'low'], [1.15, 8.6, odd()]] as const) { const [x, z] = polar(a + off, d); put(kind, x, z, -(a + off) + lean, u(3, 4.6)); } break; }
    case 'blocks': for (let i = 0; i < 7; i++) { const [x, z] = polar(u(0, Math.PI * 2), u(inner + 1, 13.5)); put(i < 3 ? 'wall' : odd(), x, z, Math.round(r() * 6) * Math.PI / 6, i < 3 ? u(2.4, 4.2) : 2.8); } break;
    default: { const a = u(0, 0.6); for (let i = 0; i < 3; i++) { const at = a + i * Math.PI / 3, d = i % 2 ? 11 : 8.4, [x, z] = polar(at, d); put(i === 1 ? odd() : 'low', x, z, -at + Math.PI / 2, u(2.6, 3.6)); } }
  }
  const turned = (p: Piece, a: number): Piece => ({ ...p, x: p.x * Math.cos(a) - p.z * Math.sin(a), z: p.x * Math.sin(a) + p.z * Math.cos(a), rot: p.rot - a });
  const all = own.flatMap(p => balance === 'mirror' ? plan === 'bars' ? [p, { ...p, x: -p.x, rot: -p.rot }] : [p, { ...p, z: -p.z, rot: -p.rot }] : Array.from({ length: balance === 'half' ? 2 : 3 }, (_, i) => turned(p, i * Math.PI * 2 / (balance === 'half' ? 2 : 3))));
  return all.map(p => turned(p, from * Math.PI / 3));
}
