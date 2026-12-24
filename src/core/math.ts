/** Vetores simples, sem dependência do Three.js: a simulação roda também fora do navegador. */
export interface V3 { x: number; y: number; z: number }

export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const copy = (a: V3): V3 => ({ x: a.x, y: a.y, z: a.z });
export const add = (a: V3, b: V3): V3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: V3, s: number): V3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const addScaled = (a: V3, b: V3, s: number): V3 => ({ x: a.x + b.x * s, y: a.y + b.y * s, z: a.z + b.z * s });
export const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: V3, b: V3): V3 => ({
  x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x,
});
export const len = (a: V3): number => Math.hypot(a.x, a.y, a.z);
export const norm = (a: V3): V3 => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };

export const clamp = (v: number, lo = 0, hi = 1): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/** Ângulo (rad) entre dois vetores unitários, estável para distâncias pequenas. */
export const angle = (a: V3, b: V3): number => {
  const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) * 0.5;
  return 2 * Math.asin(d > 1 ? 1 : d);
};

/** Interpolação esférica entre direções unitárias. */
export const slerp = (a: V3, b: V3, t: number): V3 => {
  const w = angle(a, b);
  if (w < 1e-6) return norm({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) });
  const s = Math.sin(w);
  const ka = Math.sin((1 - t) * w) / s, kb = Math.sin(t * w) / s;
  return norm({ x: a.x * ka + b.x * kb, y: a.y * ka + b.y * kb, z: a.z * ka + b.z * kb });
};

/** Base tangente local: norte, leste e "para cima" em um ponto da esfera. */
export const frame = (up: V3): { up: V3; north: V3; east: V3 } => {
  const ref: V3 = Math.abs(up.y) > 0.98 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const east = norm(cross(ref, up));
  return { up, east, north: cross(up, east) };
};

/** Direção tangente em `from` apontando para `to`. */
export const tangentTo = (from: V3, to: V3): V3 => {
  const d = dot(from, to);
  return norm({ x: to.x - from.x * d, y: to.y - from.y * d, z: to.z - from.z * d });
};

/** Anda `ang` radianos a partir de `p` na direção tangente `t`. */
export const moveAlong = (p: V3, t: V3, ang: number): V3 => {
  const c = Math.cos(ang), s = Math.sin(ang);
  return norm({ x: p.x * c + t.x * s, y: p.y * c + t.y * s, z: p.z * c + t.z * s });
};

/** Desloca `p` por um rumo (rad, 0 = norte, horário) e uma distância angular. */
export const offsetBearing = (p: V3, bearing: number, ang: number): V3 => {
  const f = frame(p);
  const t = add(scale(f.north, Math.cos(bearing)), scale(f.east, Math.sin(bearing)));
  return moveAlong(p, t, ang);
};

/** Projeta `v` no plano tangente de `up` e normaliza. */
export const tangentialize = (v: V3, up: V3): V3 => {
  const d = dot(v, up);
  return norm({ x: v.x - up.x * d, y: v.y - up.y * d, z: v.z - up.z * d });
};
