import * as THREE from 'three';
import { touch } from '../mobile';
import type { Foot } from './shade';

export type V3 = [number, number, number];
export interface Paint {
  color?: THREE.ColorRepresentation;
  /** 0 = lit surface, above 0 = glows (feeds bloom). */
  glow?: number;
  /** 0 = grunge only, 1 = inked sci-fi panels as well. */
  panel?: number;
  /** 0 = matte skin and cloth, 1 = lacquered armor. Boxes and plates shine by default. */
  gloss?: number;
  at?: V3; rot?: V3; scale?: number | V3;
}
export type Ring = [y: number, rx: number, rz: number, ox?: number, oz?: number];

const C = new THREE.Color(), A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();

/** Collects painted parts into one mesh. Everything solid in the game is made here, so it all shares one material. */
export class Kit {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private fx: number[] = [];
  private stack = [new THREE.Matrix4()];
  /** Where parts touch the ground, for `footShade`. */ readonly feet: (Foot & { top: number })[] = [];
  constructor(/** Height of the ground to look for feet on. */ private ground?: number) {}

  push(at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: number | V3 = 1) {
    this.stack.push(this.top.clone().multiply(compose(at, rot, scale)));
    return this;
  }
  pop() { this.stack.pop(); return this; }
  private get top() { return this.stack[this.stack.length - 1]; }

  /** pos and nor are flat triangle lists. */
  raw(pos: ArrayLike<number>, nor: ArrayLike<number> | null, p: Paint = {}, shade?: ArrayLike<number>) {
    const m = this.top.clone().multiply(compose(p.at, p.rot, p.scale)), nm = new THREE.Matrix3().getNormalMatrix(m), flip = m.determinant() < 0;
    C.set(p.color ?? '#ffffff'); const from = this.pos.length;
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], w = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < pos.length; i += 9) {
      for (let k = 0; k < 3; k++) v[k].fromArray(pos, i + k * 3).applyMatrix4(m);
      if (nor) for (let k = 0; k < 3; k++) w[k].fromArray(nor, i + k * 3).applyMatrix3(nm).normalize();
      else {
        N.crossVectors(A.subVectors(v[1], v[0]), B.subVectors(v[2], v[0])).normalize();
        if (flip) N.negate();
        for (const x of w) x.copy(N);
      }
      for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
        this.pos.push(v[k].x, v[k].y, v[k].z); this.nor.push(w[k].x, w[k].y, w[k].z);
        const q = p.glow ? 1 : shade?.[i / 3 + k] ?? 1;
        this.col.push(C.r * q, C.g * q, C.b * q); this.fx.push(p.glow ?? 0, p.panel ?? 0, p.gloss ?? 0.22);
      }
    }
    if (this.ground !== undefined) this.foot(from, this.ground);
    return this;
  }

  /** Notes what the part that starts at `from` covers of the ground. Sheets of land and small stuff do not count. */
  private foot(from: number, ground: number) {
    const p = this.pos; let low = Infinity, top = -Infinity, n = 0, x = 0, z = 0, xx = 0, xz = 0, zz = 0; for (let i = from + 1; i < p.length; i += 3) { low = Math.min(low, p[i]); top = Math.max(top, p[i]); } if (low > ground + 0.35 || top < ground + 0.6) return;
    const each = (fn: (x: number, z: number) => void) => { for (let i = from; i < p.length; i += 3) if (p[i + 1] < Math.max(low, ground) + 0.5) fn(p[i], p[i + 2]); }; each((a, b) => { n++; x += a; z += b; }); if (!n) return; x /= n; z /= n; each((a, b) => { a -= x; b -= z; xx += a * a; xz += a * b; zz += b * b; });
    const turn = -0.5 * Math.atan2(2 * xz, xx - zz), cos = Math.cos(turn), sin = Math.sin(turn); let hx = 0, hz = 0; each((a, b) => { a -= x; b -= z; hx = Math.max(hx, Math.abs(a * cos - b * sin)); hz = Math.max(hz, Math.abs(a * sin + b * cos)); });
    if (Math.max(hx, hz) > 0.1 && Math.max(hx, hz) < 24) this.feet.push({ x, z, hx, hz, cos, sin, round: true, top });
  }

  geo(g: THREE.BufferGeometry, p: Paint = {}, flat = false) {
    const x = g.index ? g.toNonIndexed() : g;
    return this.raw(x.attributes.position.array, flat ? null : x.attributes.normal.array, p);
  }

  /** Stacks polygon cross-sections. `rings[i]` is a list of [x, z] at height y. */
  private skin(rings: { y: number; pts: [number, number][]; lit?: number }[], smooth: boolean, p: Paint) {
    const pos: number[] = [], nor: number[] = [], lit: number[] = [], n = rings[0].pts.length;
    // painted light: every part fades darker towards its bottom, the way the 2014 textures were painted
    const y0 = rings[0].y, y1 = rings[rings.length - 1].y, L = (i: number) => (0.74 + 0.4 * (rings[i].y - y0) / Math.max(1e-6, y1 - y0));
    const P = (i: number, j: number) => { const r = rings[i], q = r.pts[(j + n) % n]; return new THREE.Vector3(q[0], r.y, q[1]); };
    const normal = (i: number, j: number) => {
      const side = P(i, j - 1).sub(P(i, j + 1)), up = P(Math.min(rings.length - 1, i + 1), j).sub(P(Math.max(0, i - 1), j));
      const v = up.cross(side).negate();
      return v.lengthSq() < 1e-10 ? new THREE.Vector3(0, i ? 1 : -1, 0) : v.normalize();
    };
    const tri = (a: [number, number], b: [number, number], c: [number, number]) => {
      for (const [i, j] of [a, b, c]) { pos.push(...P(i, j).toArray()); lit.push(L(i) * edge); if (smooth) nor.push(...normal(i, j).toArray()); }
    };
    let edge = 1;
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
      // chamfers catch the light on top and hold dirt below; flat box corners get a worn edge
      edge = rings[i].lit ?? 1;
      if (rings[i].lit === 1 && n === 8 && j % 2 === 0) edge = 1; else if (rings[i].lit === 1 && n === 8) edge = 1.4;
      tri([i, j], [i + 1, j], [i + 1, j + 1]); tri([i, j], [i + 1, j + 1], [i, j + 1]);
    }
    this.raw(pos, smooth ? nor : null, p, lit);
    // caps
    const cap: number[] = [], capLit: number[] = [];
    for (const [i, up] of [[0, false], [rings.length - 1, true]] as const) {
      const c = new THREE.Vector3(); for (let j = 0; j < n; j++) c.add(P(i, j)); c.divideScalar(n);
      for (let j = 0; j < n; j++) { const a = P(i, j), b = P(i, j + 1); cap.push(...c.toArray(), ...(up ? b : a).toArray(), ...(up ? a : b).toArray()); const q = up ? 1.18 : 0.6; capLit.push(q, q, q); }
    }
    return this.raw(cap, null, p, capLit);
  }

  /** Box with chamfered edges: the armor-plate shape. `taper` scales the top. */
  box(w: number, h: number, d: number, p: Paint = {}, cut = Math.min(w, h, d) * 0.18, taper: number | [number, number] = 1) {
    const [tx, tz] = typeof taper === 'number' ? [taper, taper] : taper;
    const ring = (y: number, inset: number, lit = 1) => {
      const t = y / h + 0.5, hw = (w / 2) * (1 + (tx - 1) * t) - inset, hd = (d / 2) * (1 + (tz - 1) * t) - inset, c = Math.min(cut, hw * 0.9, hd * 0.9);
      return { y, lit, pts: [[hw, -hd + c], [hw, hd - c], [hw - c, hd], [-hw + c, hd], [-hw, hd - c], [-hw, -hd + c], [-hw + c, -hd], [hw - c, -hd]] as [number, number][] };
    };
    return this.skin([ring(-h / 2, cut * 0.7, 0.62), ring(-h / 2 + cut * 0.7, 0), ring(h / 2 - cut * 0.7, 0, 1.5), ring(h / 2, cut * 0.7)], false, { gloss: 0.85, ...p });
  }

  /** Limb, torso or barrel: elliptical rings from bottom to top. */
  tube(rings: Ring[], p: Paint = {}, sides = 10, smooth = true) {
    return this.skin(rings.map(([y, rx, rz, ox = 0, oz = 0]) => ({
      y, pts: Array.from({ length: sides }, (_, j): [number, number] => { const a = (j / sides) * Math.PI * 2; return [ox + Math.cos(a) * rx, oz + Math.sin(a) * rz]; }),
    })), smooth, p);
  }
  cyl(r: number, h: number, p: Paint = {}, sides = 12, top = r) { return this.tube([[-h / 2, r, r], [h / 2, top, top]], { gloss: 0.9, ...p }, sides, sides > 8); }
  ball(r: number, p: Paint = {}, w = 12, h = 9) { return this.geo(new THREE.SphereGeometry(r, w, h), { gloss: 1, ...p }); }
  cone(r: number, h: number, p: Paint = {}, sides = 6) { return this.tube([[-h / 2, r, r], [h / 2, 0.001, 0.001]], p, sides, false); }

  /** Muscle: a swollen strand between two points. `bias` moves the belly towards the end. */
  bulge(a: V3, b: V3, r: number, p: Paint = {}, flat = 1, bias = 0.45) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va), len = d.length();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())), m = va.add(vb).multiplyScalar(0.5);
    const R = [0, 0.12, bias * 0.6, bias, bias + (1 - bias) * 0.5, 0.9, 1].map((t): Ring => { const w = r * [0.12, 0.55, 0.9, 1, 0.86, 0.5, 0.12][[0, 0.12, bias * 0.6, bias, bias + (1 - bias) * 0.5, 0.9, 1].indexOf(t)]; return [(t - 0.5) * len, w, w * flat]; });
    return this.tube(R, { ...p, at: [m.x, m.y, m.z], rot: [e.x, e.y, e.z] }, 14);
  }
  /** Armor plate facing +Z: chamfered slab, inked groove, raised inner panel, bolts. */
  plate(w: number, h: number, d: number, p: Paint & { inner?: THREE.ColorRepresentation; line?: THREE.ColorRepresentation } = {}, taper: number | [number, number] = 1, bolts = true) {
    const cut = Math.min(w, h) * 0.2, tx = typeof taper === 'number' ? taper : taper[0];
    this.push(p.at, p.rot, p.scale); const q = { color: p.color, panel: p.panel, gloss: 1 };
    this.box(w, h, d, q, cut, taper);
    this.box(w * 0.78, h * 0.74, d * 0.3, { color: p.line ?? '#14131b', at: [0, 0, d * 0.42] }, cut * 0.8, tx);
    this.box(w * 0.7, h * 0.64, d * 0.4, { color: p.inner ?? p.color, at: [0, 0, d * 0.46] }, cut * 0.7, tx);
    if (bolts) for (const x of [-1, 1]) this.box(w * 0.07, w * 0.07, d * 0.25, { color: '#c9ced8', at: [x * w * 0.23 * tx, h * 0.2, d * 0.62] }, w * 0.02);
    return this.pop();
  }

  /**
   * Forged armor plate wrapped around the part's Y axis, facing +Z. The outline is drawn flat: x runs along the curve, y is height.
   * `R` is the radius it hugs, `q` flattens it front to back, `flare` widens it per metre downwards, `prof` pushes it out by height ([y, metres], crisp at each step).
   */
  shell(outline: [number, number][], t: number, p: Paint & { R: number; q?: number; flare?: number; prof?: [number, number][]; bevel?: number; rim?: THREE.ColorRepresentation }) {
    const { R, q = 1, flare = 0, prof = [], bevel = Math.min(0.012, t * 0.6), rim } = p, n = outline.length, pt = outline.map(o => new THREE.Vector2(...o));
    if (THREE.ShapeUtils.area(pt) < 0) pt.reverse();
    if (rim) this.shell(grow(pt, 0.009).map((v): [number, number] => [v.x, v.y]), t * 0.6, { ...p, color: rim, rim: undefined });
    const inner = grow(pt, -bevel), ys = pt.map(v => v.y), y0 = Math.min(...ys), y1 = Math.max(...ys), xs = pt.map(v => v.x), step = R * 0.46;
    const out = (y: number) => { if (!prof.length) return 0; if (y <= prof[0][0]) return prof[0][1]; for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) { const [a, u] = prof[i - 1], [b, v] = prof[i]; return u + (v - u) * (y - a) / (b - a); } return prof[prof.length - 1][1]; };
    // flat facets with hard folds between them, like bent sheet
    const on = (x: number, y: number, h: number) => { const r = R - flare * y + out(y) + h, i = Math.round(x / step), a = (i - 0.5) * step / R, b = (i + 0.5) * step / R, k = x / step - i + 0.5; return new THREE.Vector3((Math.sin(a) + (Math.sin(b) - Math.sin(a)) * k) * r, y, (Math.cos(a) + (Math.cos(b) - Math.cos(a)) * k) * r * q); };
    const pos: number[] = [], nor: number[] = [], lit: number[] = [], E = 0.0002;
    const tri = (v: THREE.Vector3[], m: THREE.Vector3[], l: number[]) => {
      N.crossVectors(A.subVectors(v[1], v[0]), B.subVectors(v[2], v[0])); if (N.lengthSq() < 1e-16) return;
      for (const i of N.dot(m[0]) < 0 ? [0, 2, 1] : [0, 1, 2]) { pos.push(v[i].x, v[i].y, v[i].z); nor.push(m[i].x, m[i].y, m[i].z); lit.push(l[i]); }
    };
    const cx: number[] = [], cy = prof.map(v => v[0]).filter(y => y > y0 && y < y1); for (let x = (Math.ceil(Math.min(...xs) / step - 0.5) + 0.5) * step; x < Math.max(...xs); x += step) cx.push(x);
    // the face: cut into cells along the curve and at every step of the profile
    const cut = (poly: THREE.Vector2[], axis: 'x' | 'y', at: number, keep: number) => { const o: THREE.Vector2[] = []; poly.forEach((c, i) => { const d = poly[(i + 1) % poly.length], a = (c[axis] - at) * keep, b = (d[axis] - at) * keep; if (a >= 0) o.push(c); if (a * b < 0) o.push(c.clone().lerp(d, a / (a - b))); }); return o; };
    const shade = (y: number) => 0.8 + 0.36 * (y - y0) / (y1 - y0), ex = [-9, ...cx, 9], ey = [-9, ...cy, 9];
    for (const f of THREE.ShapeUtils.triangulateShape(inner, [])) for (let i = 1; i < ex.length; i++) for (let j = 1; j < ey.length; j++) {
      let c = f.map(k => inner[k]); for (const [ax, at, s] of [['x', ex[i - 1], 1], ['x', ex[i], -1], ['y', ey[j - 1], 1], ['y', ey[j], -1]] as const) if (c.length) c = cut(c, ax, at, s);
      if (c.length < 3) continue; const mx = c.reduce((s, v) => s + v.x, 0) / c.length, my = c.reduce((s, v) => s + v.y, 0) / c.length, b = on(mx, my, t), norm = on(mx + E, my, t).sub(b).cross(on(mx, my + E, t).sub(b)).normalize(), back = norm.clone().negate();
      for (let k = 1; k < c.length - 1; k++) { const w = [c[0], c[k], c[k + 1]]; tri(w.map(v => on(v.x, v.y, t)), [norm, norm, norm], w.map(v => shade(v.y))); tri(w.map(v => on(v.x, v.y, -0.004)), [back, back, back], [0.3, 0.3, 0.3]); }
    }
    // bevel and wall: bright where the edge looks up, dark where it looks down
    for (let i = 0; i < n; i++) {
      const a = pt[i], b = pt[(i + 1) % n], c = inner[i], d = inner[(i + 1) % n], ts = [0, 1];
      for (const [u, v] of [[a, b], [c, d]]) { for (const x of cx) { const k = (x - u.x) / (v.x - u.x); if (k > 0 && k < 1) ts.push(k); } for (const y of cy) { const k = (y - u.y) / (v.y - u.y); if (k > 0 && k < 1) ts.push(k); } }
      ts.sort((x, y) => x - y); const up = (a.x - b.x) / Math.max(1e-6, a.distanceTo(b)), l = up > 0.3 ? 1.55 : up < -0.3 ? 0.7 : 1.25;
      for (let k = 1; k < ts.length; k++) {
        const [s0, s1] = [ts[k - 1], ts[k]]; if (s1 - s0 < 1e-5) continue;
        const row = (u: THREE.Vector2, v: THREE.Vector2, h: number) => [s0, s1].map(s => on(u.x + (v.x - u.x) * s, u.y + (v.y - u.y) * s, h)), r0 = row(a, b, -0.004), r1 = row(a, b, t - bevel), r2 = row(c, d, t);
        for (const [lo, hi, g] of [[r0, r1, l * 0.62], [r1, r2, l]] as const) {
          const m = hi[0].clone().sub(lo[0]).cross(lo[1].clone().sub(lo[0])).normalize(), mid = lo[0].clone().add(lo[1]).multiplyScalar(0.5), core = on((a.x + b.x) / 2 + (b.y - a.y), (a.y + b.y) / 2 - (b.x - a.x), t).sub(mid); if (m.dot(core) < 0) m.negate();
          tri([lo[0], lo[1], hi[1]], [m, m, m], [g, g, g]); tri([lo[0], hi[1], hi[0]], [m, m, m], [g, g, g]);
        }
      }
    }
    return this.raw(pos, nor, { gloss: 0.8, ...p }, lit);
  }

  /** Hard-edged hull through closed rings of points, counter-clockwise seen from the end it runs to. Faces that look up catch the light. */
  loft(rings: V3[][], p: Paint = {}) {
    const pos: number[] = [], lit: number[] = [], n = rings[0].length, mid = (r: V3[]): V3 => [0, 1, 2].map(k => r.reduce((s, v) => s + v[k], 0) / n) as V3;
    const tri = (a: V3, b: V3, c: V3) => { N.crossVectors(A.set(...b).sub(B.set(...a)), new THREE.Vector3(...c).sub(B)).normalize(); const l = 0.92 + 0.3 * N.y; pos.push(...a, ...b, ...c); lit.push(l, l, l); };
    for (let i = 1; i < rings.length; i++) for (let j = 0; j < n; j++) { const a = rings[i - 1], b = rings[i], k = (j + 1) % n; tri(a[j], a[k], b[k]); tri(a[j], b[k], b[j]); }
    const first = rings[0], last = rings[rings.length - 1], f = mid(first), l = mid(last);
    for (let j = 0; j < n; j++) { const k = (j + 1) % n; tri(f, first[k], first[j]); tri(l, last[j], last[k]); }
    return this.raw(pos, null, { gloss: 0.8, ...p }, lit);
  }

  /** Pipe between two points. */
  pipe(a: V3, b: V3, r: number, p: Paint = {}, r2 = r, sides = 8) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q), m = va.add(vb).multiplyScalar(0.5);
    return this.tube([[-len / 2, r, r], [len / 2, r2, r2]], { ...p, at: [m.x, m.y, m.z], rot: [e.x, e.y, e.z] }, sides, true);
  }

  /** Corners that are the same in every way are kept once and pointed at: a phone works out every corner it is sent, and half of them were repeats. */
  get empty() { return !this.pos.length; }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), { pos, nor, col, fx } = this, n = pos.length / 3, index = new Uint32Array(n), first = new Uint32Array(n), q = new Int32Array(12); let size = 16, kept = 0; while (size < n * 2) size *= 2;
    const slots = new Int32Array(size).fill(-1), keys = new Int32Array(n * 12);
    for (let i = 0; i < n; i++) {
      let h = 0; for (let k = 0; k < 3; k++) { const a = i * 3 + k; q[k] = Math.round(pos[a] * 1e5); q[k + 3] = Math.round(nor[a] * 4096); q[k + 6] = Math.round(col[a] * 8192); q[k + 9] = Math.round(fx[a] * 8192); }
      for (let k = 0; k < 12; k++) { h = Math.imul(h ^ q[k], 0x9e3779b1); h ^= h >>> 15; }
      for (let at = h & (size - 1); ; at = (at + 1) & (size - 1)) {
        const v = slots[at]; if (v < 0) { slots[at] = kept; first[kept] = i; keys.set(q, kept * 12); index[i] = kept++; break; }
        let same = true; for (let k = 0; k < 12; k++) if (keys[v * 12 + k] !== q[k]) { same = false; break; } if (same) { index[i] = v; break; }
      }
    }
    for (const [name, from] of [['position', pos], ['normal', nor], ['color', col], ['aFx', fx]] as const) { const to = new Float32Array(kept * 3); for (let v = 0; v < kept; v++) for (let k = 0; k < 3; k++) to[v * 3 + k] = from[first[v] * 3 + k]; g.setAttribute(name, new THREE.BufferAttribute(to, 3)); }
    g.setIndex(new THREE.BufferAttribute(kept < 65536 ? new Uint16Array(index) : index, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** The same triangles with every corner moved to the first one in its cell, `cell` metres wide; those that fall flat are dropped. `paint` keeps folds and colours apart. */
function coarse(g: THREE.BufferGeometry, cell: number, paint: boolean): number[] {
  const [p, n, c, f] = ['position', 'normal', 'color', 'aFx'].map(k => g.attributes[k].array), index = g.index!.array, count = p.length / 3, out: number[] = [];
  const cells = new Map<number, number>(), first = new Map<number, number>(), spot = new Uint32Array(count), to = new Uint32Array(count), at = (v: number) => Math.round(v / cell) + 32768;
  const known = (m: Map<number, number>, key: number, fresh: number) => { const v = m.get(key); if (v !== undefined) return v; m.set(key, fresh); return fresh; };
  for (let i = 0; i < count; i++) {
    const k = i * 3; let key = spot[i] = known(cells, (at(p[k]) * 65536 + at(p[k + 1])) * 65536 + at(p[k + 2]), i);
    if (paint) { for (let a = k; a < k + 3; a++) key = (key * 5 + Math.round(n[a] * 1.5) + 2) * 16 + Math.min(15, Math.round(c[a] * 6)); key = key * 2 + (f[k] > 0 ? 1 : 0); }
    to[i] = known(first, key, i);
  }
  for (let i = 0; i < index.length; i += 3) { const a = index[i], b = index[i + 1], d = index[i + 2]; if (spot[a] !== spot[b] && spot[b] !== spot[d] && spot[d] !== spot[a]) out.push(to[a], to[b], to[d]); }
  return out;
}

/**
 * On a phone a mesh drops what is finer than the dots it is drawn with: always in its shadow, and with `far` in the picture as well,
 * by how far away it is. The coarser triangles use the same corners and wait behind the full ones in the index.
 */
export function thrifty<T extends THREE.Mesh>(mesh: T, far = false): T {
  const g = mesh.geometry; if (!touch || !g.index || !g.attributes.aFx) return mesh;
  let lod = g.userData.lod as [start: number, count: number][] | undefined;
  if (!lod) {
    const all = [...g.index.array]; lod = [[0, all.length]];
    for (const part of [coarse(g, 0.04, false), ...(far ? [coarse(g, 0.018, true), coarse(g, 0.036, true)] : [])]) { lod.push([all.length, part.length]); for (const i of part) all.push(i); }
    g.setIndex(all); g.userData.lod = lod; g.setDrawRange(...lod[0]);
  }
  const [full, shade, mid, low] = lod, draw = (part: [number, number]) => mesh.geometry.setDrawRange(...part), back = () => draw(full);
  mesh.onBeforeShadow = () => { draw(shade); }; mesh.onAfterShadow = back;
  if (far) {
    mesh.onBeforeRender = (_r, _s, camera) => {
      if (!(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return;
      const away = A.setFromMatrixPosition(mesh.matrixWorld).distanceTo(B.setFromMatrixPosition(camera.matrixWorld)) / camera.projectionMatrix.elements[5] / mesh.matrixWorld.getMaxScaleOnAxis();
      if (away > 7) draw(away > 14 ? low : mid); // a dot is as wide as the cell there
    };
    mesh.onAfterRender = back;
  }
  return mesh;
}

/** Moves every edge of a counter-clockwise outline outwards by `d`. */
function grow(p: THREE.Vector2[], d: number) {
  return p.map((b, i) => {
    const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], u = b.clone().sub(a).normalize(), v = c.clone().sub(b).normalize(), m = new THREE.Vector2(u.y + v.y, -u.x - v.x).normalize();
    return b.clone().addScaledVector(m, d / Math.max(0.45, m.x * u.y - m.y * u.x));
  });
}
function compose(at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: number | V3 = 1) {
  const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), s);
}
