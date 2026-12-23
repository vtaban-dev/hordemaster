/** Collision world: upright boxes and cylinders on a flat floor. Everything a raid needs, nothing more. */
export interface Solid {
  x: number; z: number; y0: number; y1: number;
  /** box: half sizes and rotation; cylinder: hx is the radius and `round` is set */
  hx: number; hz: number; cos: number; sin: number; round: boolean; off: boolean;
  /** What stops a bullet or a look, for a round thing that is not as wide all the way up as it is at the floor. */ rings?: Ring[];
  /** How much further off than its face a body stays: pipes and posts stick out of it, and in first person the eye would go into them. */ pad?: number;
}
interface Ring { y0: number; y1: number; r: number }
/** The outline of a round machine from the floor up, [height, radius], as a stack of thin discs. */
export function outline(...line: [y: number, r: number][]): Ring[] {
  const out: Ring[] = [];
  for (let i = 1; i < line.length; i++) { const [y0, r0] = line[i - 1], [y1, r1] = line[i], n = r0 === r1 ? 1 : Math.ceil((y1 - y0) / 0.2); for (let k = 0; k < n; k++) { const r = r0 + (r1 - r0) * (k + 0.5) / n; if (r > 0) out.push({ y0: y0 + (y1 - y0) * k / n, y1: y0 + (y1 - y0) * (k + 1) / n, r }); } }
  return out;
}
export const boxSolid = (x: number, z: number, rot: number, hx: number, hz: number, y1: number, y0 = 0): Solid =>
  ({ x, z, y0, y1, hx, hz, cos: Math.cos(rot), sin: Math.sin(rot), round: false, off: false });
export const cylSolid = (x: number, z: number, r: number, y1: number): Solid =>
  ({ x, z, y0: 0, y1, hx: r, hz: r, cos: 1, sin: 0, round: true, off: false });

/** Rotation follows three.js: local (x, z) -> world (x cos + z sin, -x sin + z cos). */
const toLocal = (s: Solid, dx: number, dz: number): [number, number] => [dx * s.cos - dz * s.sin, dx * s.sin + dz * s.cos];
const toWorld = (s: Solid, lx: number, lz: number): [number, number] => [lx * s.cos + lz * s.sin, -lx * s.sin + lz * s.cos];

export interface Vec { x: number; y: number; z: number }

/** What a jump gets onto: barriers, barrels and low crates, never a wall. */
const LOW = 1.3, STEP = 0.12, under = (s: Solid, feet: number) => s.y1 <= LOW && s.y1 <= feet + STEP;
/** Height of the ground below a standing circle whose feet are at `feet`. */
export function groundAt(p: { x: number; z: number }, r: number, feet: number, solids: Solid[]): number {
  let y = 0;
  for (const s of solids) {
    if (s.off || s.y1 <= y || !under(s, feet)) continue;
    const [lx, lz] = toLocal(s, p.x - s.x, p.z - s.z), d = s.round ? Math.hypot(lx, lz) - s.hx : Math.hypot(Math.max(0, Math.abs(lx) - s.hx), Math.max(0, Math.abs(lz) - s.hz));
    if (d < r) y = s.y1;
  }
  return y;
}

/** Pushes a standing circle out of everything it touches, except what its feet are above. */
export function pushOut(p: { x: number; z: number }, body: number, solids: Solid[], feet = 0) {
  for (let pass = 0; pass < 2; pass++) for (const s of solids) {
    if (s.off || s.y0 > 1.7 || (feet > 0 && under(s, feet))) continue;
    const r = body + (s.pad ?? 0), dx = p.x - s.x, dz = p.z - s.z, reach = Math.max(s.hx, s.hz) * 1.42 + r;
    if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
    if (s.round) {
      const d = Math.hypot(dx, dz), m = s.hx + r;
      if (d < m && d > 1e-5) { p.x = s.x + dx / d * m; p.z = s.z + dz / d * m; }
      continue;
    }
    const [lx, lz] = toLocal(s, dx, dz), cx = Math.max(-s.hx, Math.min(s.hx, lx)), cz = Math.max(-s.hz, Math.min(s.hz, lz));
    const ox = lx - cx, oz = lz - cz, d = Math.hypot(ox, oz);
    if (d >= r) continue;
    let nx: number, nz: number;
    if (d > 1e-5) { nx = cx + ox / d * r; nz = cz + oz / d * r; }
    else if (s.hx - Math.abs(lx) < s.hz - Math.abs(lz)) { nx = Math.sign(lx || 1) * (s.hx + r); nz = lz; }
    else { nx = lx; nz = Math.sign(lz || 1) * (s.hz + r); }
    const [wx, wz] = toWorld(s, nx, nz);
    p.x = s.x + wx; p.z = s.z + wz;
  }
}

/** Walks (dx, dz) in steps shorter than any wall is thick: a dodge in a slow frame covers most of a metre and would come out on the other side.
 *  Between two things closer than it is wide, one may push it into the other or through it: then that step does not happen. */
export function stride(p: { x: number; z: number }, dx: number, dz: number, r: number, solids: Solid[], feet = 0) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
  for (let i = 0; i < n; i++) {
    const was = { x: p.x, z: p.z }, tx = p.x += dx / n, tz = p.z += dz / n; pushOut(p, r, solids, feet);
    if ((p.x !== tx || p.z !== tz) && (through(was, p, feet, solids) || squeezed(p, r, solids, feet) > Math.max(0.08, squeezed(was, r, solids, feet)))) { p.x = was.x; p.z = was.z; }
  }
}
/** How far something still pushes at somebody who has just been pushed out of everything. */
function squeezed(p: { x: number; z: number }, r: number, solids: Solid[], feet: number) { const q = { x: p.x, z: p.z }; let most = 0; for (const s of solids) { pushOut(q, r, [s], feet); most = Math.max(most, Math.hypot(q.x - p.x, q.z - p.z)); q.x = p.x; q.z = p.z; } return most; }
/** Whether the way from `was` to `to` leads into something, for somebody who was not inside it before. */
function through(was: { x: number; z: number }, to: { x: number; z: number }, feet: number, solids: Solid[]) {
  const dx = to.x - was.x, dz = to.z - was.z, l = Math.hypot(dx, dz); if (l < 1e-6) return false;
  const hit = rayWorld({ x: was.x, y: feet + STEP + 0.03, z: was.z }, { x: dx / l, y: 0, z: dz / l }, l, solids, false); return hit > 0 && hit < l;
}

const rayRing = (o: Vec, d: Vec, at: { x: number; z: number }, { y0, y1, r }: Ring, max: number) => {
  let t0 = 0, t1 = max; const x = o.x - at.x, z = o.z - at.z, a = d.x * d.x + d.z * d.z, b = x * d.x + z * d.z, c = x * x + z * z - r * r;
  if (Math.abs(d.y) < 1e-7) { if (o.y < y0 || o.y > y1) return max; } else { const p = (y0 - o.y) / d.y, q = (y1 - o.y) / d.y; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
  if (a < 1e-9) return c > 0 || t0 > t1 ? max : t0; const q = b * b - a * c; if (q < 0) return max; const w = Math.sqrt(q);
  t0 = Math.max(t0, (-b - w) / a); return t0 <= Math.min(t1, (-b + w) / a) ? t0 : max;
};
/** Distance along a ray to the first solid or the floor, or `max`. */
export function rayWorld(o: Vec, d: Vec, max: number, solids: Solid[], floor = true): number {
  let best = max;
  if (floor && d.y < -1e-4) best = Math.min(best, -o.y / d.y);
  for (const s of solids) {
    if (s.off) continue;
    if (s.rings) { const x = o.x - s.x, z = o.z - s.z, a = d.x * d.x + d.z * d.z, b = x * d.x + z * d.z; if (x * x + z * z - (a > 1e-9 ? b * b / a : 0) > 16) continue; for (const q of s.rings) best = rayRing(o, d, s, q, best); continue; }
    const [ox, oz] = toLocal(s, o.x - s.x, o.z - s.z), [dx, dz] = toLocal(s, d.x, d.z);
    let t0 = 0, t1 = best;
    const slab = (p: number, v: number, lo: number, hi: number) => {
      if (Math.abs(v) < 1e-7) { if (p < lo || p > hi) t1 = -1; return; }
      const a = (lo - p) / v, b = (hi - p) / v;
      t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    };
    slab(o.y, d.y, s.y0, s.y1);
    if (t0 > t1) continue;
    if (s.round) {
      const a = dx * dx + dz * dz, b = ox * dx + oz * dz, c = ox * ox + oz * oz - s.hx * s.hx;
      if (a < 1e-9) { if (c > 0) continue; }
      else {
        const q = b * b - a * c;
        if (q < 0) continue;
        const w = Math.sqrt(q); t0 = Math.max(t0, (-b - w) / a); t1 = Math.min(t1, (-b + w) / a);
      }
    } else { slab(ox, dx, -s.hx, s.hx); slab(oz, dz, -s.hz, s.hz); }
    if (t0 <= t1 && t0 < best) best = t0;
  }
  return best;
}
export function sees(a: Vec, b: Vec, solids: Solid[]): boolean {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz);
  return L < 1e-4 || rayWorld(a, { x: dx / L, y: dy / L, z: dz / L }, L, solids, false) >= L - 1e-3;
}
/** Distance to an upright capsule (feet at y0, top at y1), or Infinity. */
export function rayCapsule(o: Vec, d: Vec, x: number, z: number, y0: number, y1: number, r: number): number {
  const ox = o.x - x, oz = o.z - z, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r, q = b * b - a * c;
  if (a < 1e-9 || q < 0) return Infinity;
  const t = (-b - Math.sqrt(q)) / a, y = o.y + d.y * t;
  return t > 0 && y >= y0 && y <= y1 ? t : Infinity;
}
export function raySphere(o: Vec, d: Vec, c: Vec, r: number): number {
  const x = o.x - c.x, y = o.y - c.y, z = o.z - c.z, b = x * d.x + y * d.y + z * d.z, q = b * b - (x * x + y * y + z * z - r * r);
  if (q < 0) return Infinity;
  const t = -b - Math.sqrt(q);
  return t > 0 ? t : Infinity;
}

/** One walkable grid per room, one-metre cells, searched with A*. */
export class NavGrid {
  private n: number; private blocked: Uint8Array;
  constructor(private cx: number, private cz: number, private solids: Solid[], apothem: number, radius = 0.55, /** Metres per cell. */ private step = 1) {
    const N = this.n = Math.round(40 / step); this.blocked = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const p = this.at(i), dx = p.x - cx, dz = p.z - cz;
      for (let k = 0; k < 6; k++) if (dx * Math.cos(k * Math.PI / 3) + dz * Math.sin(k * Math.PI / 3) > apothem - radius - 0.3) this.blocked[i] = 1;
      if (this.blocked[i]) continue;
      const q = { ...p }; pushOut(q, radius, solids);
      if (Math.hypot(q.x - p.x, q.z - p.z) > 0.12) this.blocked[i] = 1;
    }
    // only the largest stretch of floor counts: who touches a pocket between two obstacles still finds the way out
    const part = new Int32Array(N * N), size = [0]; for (let i = 0; i < N * N; i++) { if (this.blocked[i] || part[i]) continue; const q = [i], id = size.length; part[i] = id; for (const c of q) for (const n of [c % N ? c - 1 : -1, c % N < N - 1 ? c + 1 : -1, c - N, c + N]) if (n >= 0 && n < N * N && !this.blocked[n] && !part[n]) { part[n] = id; q.push(n); } size.push(q.length); }
    const main = size.indexOf(Math.max(...size)); for (let i = 0; i < N * N; i++) if (part[i] !== main) this.blocked[i] = 1;
  }
  private at(i: number) { const N = this.n; return { x: this.cx + ((i % N) - N / 2 + 0.5) * this.step, z: this.cz + (Math.floor(i / N) - N / 2 + 0.5) * this.step }; }
  private cell(x: number, z: number) {
    const N = this.n, c = Math.max(0, Math.min(N - 1, Math.floor((x - this.cx) / this.step + N / 2))), r = Math.max(0, Math.min(N - 1, Math.floor((z - this.cz) / this.step + N / 2)));
    return r * N + c;
  }
  free(x: number, z: number) { return !this.blocked[this.cell(x, z)]; }
  /** Somebody at (ax, az) can walk straight to the middle of cell `i`: no thin wall in between. */
  private straight(ax: number, az: number, i: number) {
    const to = this.at(i), d = Math.hypot(to.x - ax, to.z - az);
    for (let t = 0.2; t < d; t += 0.2) { const p = { x: ax + (to.x - ax) * t / d, z: az + (to.z - az) * t / d }, q = { ...p }; pushOut(q, 0.2, this.solids); if (Math.hypot(q.x - p.x, q.z - p.z) > 0.02) return false; } return true;
  }
  /** Nearest walkable cell to a cell; `ok` may turn some down. */
  private snap(i: number, ok: (cell: number) => boolean = () => true): number {
    if (!this.blocked[i]) return i;
    const N = this.n, c = i % N, r = Math.floor(i / N);
    for (let R = 1; R < 8 / this.step; R++) for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      if (Math.max(Math.abs(x), Math.abs(y)) !== R) continue;
      const cc = c + x, rr = r + y;
      if (cc >= 0 && rr >= 0 && cc < N && rr < N && !this.blocked[rr * N + cc] && ok(rr * N + cc)) return rr * N + cc;
    }
    return i;
  }
  get freeCells() { const out: { x: number; z: number }[] = []; for (let i = 0; i < this.blocked.length; i++) if (!this.blocked[i]) out.push(this.at(i)); return out; }

  path(ax: number, az: number, bx: number, bz: number): { x: number; z: number }[] {
    const N = this.n, here = this.cell(ax, az), near = this.snap(here, i => this.straight(ax, az, i)), start = this.blocked[near] ? this.snap(here) : near, goal = this.snap(this.cell(bx, bz));
    if (start === goal) return [{ x: bx, z: bz }];
    const /** In full precision: rounded costs look cheaper every time they are met again, and the search never ends. */ g = new Float64Array(N * N).fill(Infinity), from = new Int32Array(N * N).fill(-1), heap: [number, number][] = [[0, start]];
    const gx = goal % N, gz = Math.floor(goal / N);
    g[start] = 0;
    while (heap.length) {
      const top = heap[0], last = heap.pop()!;
      if (heap.length) { heap[0] = last; for (let i = 0; ;) { const l = i * 2 + 1; if (l >= heap.length) break; const m = l + 1 < heap.length && heap[l + 1][0] < heap[l][0] ? l + 1 : l; if (heap[i][0] <= heap[m][0]) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } }
      const cur = top[1];
      if (cur === goal) break;
      const c = cur % N, r = Math.floor(cur / N);
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        if (!x && !y) continue;
        const cc = c + x, rr = r + y, n = rr * N + cc;
        if (cc < 0 || rr < 0 || cc >= N || rr >= N || this.blocked[n]) continue;
        if (x && y && (this.blocked[r * N + cc] || this.blocked[rr * N + c])) continue;
        const cost = g[cur] + (x && y ? 1.414 : 1);
        if (cost >= g[n]) continue;
        g[n] = cost; from[n] = cur;
        heap.push([cost + Math.hypot(cc - gx, rr - gz), n]);
        for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
      }
    }
    if (from[goal] < 0) return [];
    const out: { x: number; z: number }[] = [];
    for (let i = goal; i !== start; i = from[i]) out.push(this.at(i));
    out.reverse();
    if (start !== here && !this.straight(ax, az, this.cell(out[0].x, out[0].z))) out.unshift(this.at(start)); // out of the corner first
    if (this.free(bx, bz)) out[out.length - 1] = { x: bx, z: bz };
    return out;
  }
}
