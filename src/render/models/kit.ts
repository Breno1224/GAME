import * as THREE from 'three';

export interface Paint { c?: string; rough?: number; metal?: number; glow?: number; /** 1 = aceso só à noite (janelas) */ night?: boolean; flat?: boolean }
export interface Put extends Paint { /** Cor por ponto, no espaço da peça: ajusta `col` no lugar. */ tint?: (p: THREE.Vector3, col: THREE.Color) => void; x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number | [number, number, number] }
/** Paleta das máquinas: painéis claros, estrutura grafite, acentos verde-água e âmbar. */
export const PAL = {
  hull: '#e3e7e6', hull2: '#c3cbcc', panel: '#9aa6aa', dark: '#3c454c', darker: '#262d33', steel: '#8b959c', rust: '#9c5b38', brass: '#c8964a', copper: '#c97a4a',
  teal: '#4fe3cf', cyan: '#59c8ff', amber: '#ffb648', red: '#ff5b4a', green: '#7ee06a', violet: '#a58bff', white: '#f6fbff', glass: '#9fd9e6', wood: '#8a5f3e', wood2: '#a97a50', canvas: '#d7c7a3', brick: '#b06a4c', concrete: '#a8a7a0', leaf: '#5f9a3a', soil: '#5a3d28', sand: '#d2b27c',
};

const e = new THREE.Euler(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), pv = new THREE.Vector3(), sv = new THREE.Vector3(), col = new THREE.Color(), n3 = new THREE.Matrix3(), v = new THREE.Vector3();

/** Caixa chanfrada: as quinas pegam luz e a peça deixa de parecer um cubo. */
function bevelBox(w: number, h: number, d: number, b: number): THREE.BufferGeometry {
  const X = w / 2, Y = h / 2, Z = d / 2; b = Math.min(b, X * 0.9, Y * 0.9, Z * 0.9);
  const pos: number[] = [], tri = (...p: number[][]) => { for (const t of p) pos.push(...t); };
  const quad = (a: number[], b1: number[], c: number[], d1: number[]) => tri(a, b1, c, a, c, d1);
  for (const s of [1, -1]) {
    const o = (a: number[], b1: number[], c: number[], d1: number[]) => (s > 0 ? quad(a, b1, c, d1) : quad(d1, c, b1, a));
    o([s * X, -Y + b, Z - b], [s * X, -Y + b, -Z + b], [s * X, Y - b, -Z + b], [s * X, Y - b, Z - b]);
    o([-X + b, s * Y, Z - b], [X - b, s * Y, Z - b], [X - b, s * Y, -Z + b], [-X + b, s * Y, -Z + b]);
    o([-X + b, -Y + b, s * Z], [X - b, -Y + b, s * Z], [X - b, Y - b, s * Z], [-X + b, Y - b, s * Z]);
  }
  const ed = (a: number[], b1: number[], c: number[], d1: number[], n: number[]) => { const u = [b1[0] - a[0], b1[1] - a[1], b1[2] - a[2]], w1 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; const k = (u[1] * w1[2] - u[2] * w1[1]) * n[0] + (u[2] * w1[0] - u[0] * w1[2]) * n[1] + (u[0] * w1[1] - u[1] * w1[0]) * n[2]; if (k > 0) quad(a, b1, c, d1); else quad(d1, c, b1, a); };
  for (const i of [1, -1]) for (const j of [1, -1]) {
    ed([i * X, j * (Y - b), -Z + b], [i * X, j * (Y - b), Z - b], [i * (X - b), j * Y, Z - b], [i * (X - b), j * Y, -Z + b], [i, j, 0]);
    ed([i * X, -Y + b, j * (Z - b)], [i * X, Y - b, j * (Z - b)], [i * (X - b), Y - b, j * Z], [i * (X - b), -Y + b, j * Z], [i, 0, j]);
    ed([-X + b, i * Y, j * (Z - b)], [X - b, i * Y, j * (Z - b)], [X - b, i * (Y - b), j * Z], [-X + b, i * (Y - b), j * Z], [0, i, j]);
    for (const k of [1, -1]) { const a = [i * X, j * (Y - b), k * (Z - b)], b1 = [i * (X - b), j * Y, k * (Z - b)], c = [i * (X - b), j * (Y - b), k * Z]; if (i * j * k > 0) tri(a, b1, c); else tri(c, b1, a); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

const ct = new THREE.Color(), tp = new THREE.Vector3();
/** Junta peças simples em uma malha única, com cor, aspereza, metal e brilho por vértice. */
export class Kit {
  private pos: number[] = []; private nor: number[] = []; private rgb: number[] = []; private pbr: number[] = [];
  private stack: THREE.Matrix4[] = [];
  height = 0;
  add(g: THREE.BufferGeometry, o: Put = {}): this {
    e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0); q.setFromEuler(e);
    const s = o.s ?? 1; if (typeof s === 'number') sv.set(s, s, s); else sv.set(...s);
    m4.compose(pv.set(o.x ?? 0, o.y ?? 0, o.z ?? 0), q, sv); for (let i = this.stack.length - 1; i >= 0; i--) m4.premultiply(this.stack[i]);
    let src = g; if (g.index) src = g.toNonIndexed(); if (o.flat) { src.computeVertexNormals(); }
    const P = src.attributes.position, N = src.attributes.normal; n3.getNormalMatrix(m4);
    col.set(o.c ?? PAL.hull);
    const gl = o.glow ? Math.min(0.999, o.glow) + (o.night ? 1 : 0) : 0, flip = m4.determinant() < 0;
    for (let i = 0; i < P.count; i++) {
      const k = flip ? (i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i) : i;
      v.fromBufferAttribute(P, k).applyMatrix4(m4); this.pos.push(v.x, v.y, v.z); if (v.y > this.height) this.height = v.y;
      v.fromBufferAttribute(N, k).applyMatrix3(n3).normalize(); this.nor.push(v.x, v.y, v.z);
      if (o.tint) { ct.copy(col); o.tint(tp.fromBufferAttribute(P, k), ct); this.rgb.push(ct.r, ct.g, ct.b); } else this.rgb.push(col.r, col.g, col.b); this.pbr.push(o.rough ?? 0.62, o.metal ?? 0.1, gl);
    }
    return this;
  }
  /** Executa `f` em um sistema local deslocado e girado. */
  at(x: number, y: number, z: number, ry: number, f: () => void, s = 1): this { this.stack.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))); f(); this.stack.pop(); return this; }
  /** Repete `f` em círculo. */
  ring(n: number, r: number, f: (i: number) => void, a0 = 0): this { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2; this.at(Math.sin(a) * r, 0, Math.cos(a) * r, a, () => f(i)); } return this; }
  box(w: number, h: number, d: number, o: Put & { b?: number } = {}) { return this.add(bevelBox(w, h, d, o.b ?? Math.min(w, h, d) * 0.14), { ...o, y: (o.y ?? 0) + h / 2 }); }
  /** Cilindro apoiado em y; até 8 lados sai facetado. */
  cyl(rt: number, rb: number, h: number, seg = 16, o: Put & { open?: boolean } = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open), { flat: seg <= 8, ...o, y: (o.y ?? 0) + (o.rx || o.rz ? 0 : h / 2) }); }
  ball(r: number, o: Put & { d?: number } = {}) { return this.add(new THREE.IcosahedronGeometry(r, o.d ?? 2), { flat: (o.d ?? 2) < 1, ...o }); }
  dome(r: number, o: Put & { seg?: number; arc?: number } = {}) { return this.add(new THREE.SphereGeometry(r, o.seg ?? 18, 7, 0, Math.PI * 2, 0, o.arc ?? Math.PI / 2), { flat: (o.seg ?? 18) <= 8, ...o }); }
  torus(r: number, t: number, o: Put & { seg?: number; arc?: number } = {}) { return this.add(new THREE.TorusGeometry(r, t, 7, o.seg ?? 24, o.arc ?? Math.PI * 2), { rx: Math.PI / 2, ...o }); }
  cone(r: number, h: number, seg = 12, o: Put = {}) { return this.cyl(0.001, r, h, seg, o); }
  /** Tubo por pontos, com curvas suaves. */
  pipe(pts: [number, number, number][], r: number, o: Put & { seg?: number; len?: number } = {}) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.12); return this.add(new THREE.TubeGeometry(c, o.len ?? Math.max(6, pts.length * 5), r, o.seg ?? 7), o); }
  lathe(pts: [number, number][], seg = 18, o: Put = {}) { return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg), { flat: seg <= 8, ...o }); }
  plate(shape: [number, number][], h: number, o: Put = {}) { const s = new THREE.Shape(shape.map((p) => new THREE.Vector2(...p))); return this.add(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }), { rx: -Math.PI / 2, flat: true, ...o }); }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3)); g.setAttribute('pbr', new THREE.Float32BufferAttribute(this.pbr, 3));
    g.computeBoundingSphere(); return g;
  }
  get empty() { return !this.pos.length; }
}
