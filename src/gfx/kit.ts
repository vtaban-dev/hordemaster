import * as THREE from 'three';

type V3 = [number, number, number];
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

  push(at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: number | V3 = 1) {
    this.stack.push(this.top.clone().multiply(compose(at, rot, scale)));
    return this;
  }
  pop() { this.stack.pop(); return this; }
  private get top() { return this.stack[this.stack.length - 1]; }

  /** pos and nor are flat triangle lists. */
  raw(pos: ArrayLike<number>, nor: ArrayLike<number> | null, p: Paint = {}, shade?: ArrayLike<number>) {
    const m = this.top.clone().multiply(compose(p.at, p.rot, p.scale)), nm = new THREE.Matrix3().getNormalMatrix(m), flip = m.determinant() < 0;
    C.set(p.color ?? '#ffffff');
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
    return this;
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

  /** Pipe between two points. */
  pipe(a: V3, b: V3, r: number, p: Paint = {}, r2 = r, sides = 8) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q), m = va.add(vb).multiplyScalar(0.5);
    return this.tube([[-len / 2, r, r], [len / 2, r2, r2]], { ...p, at: [m.x, m.y, m.z], rot: [e.x, e.y, e.z] }, sides, true);
  }

  get empty() { return !this.pos.length; }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.fx, 3));
    g.computeBoundingSphere();
    return g;
  }
}

function compose(at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: number | V3 = 1) {
  const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), s);
}
