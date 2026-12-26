import * as THREE from 'three';
import { CARGO, type CargoId } from '../../data/orbit';
import type { Model, Part } from './buildings';
import { Kit, PAL as P } from './kit';

/** Plataforma, foguetes, satélites, lixo e estação espacial; e o museu. */
const PI = Math.PI, K = () => new Kit();
const M = (body: Kit, parts: Part[] = [], vent?: Model['vent']): Model => ({ body, parts, vent });
/** Escala da plataforma: compacta, para caber numa vila cheia. */
export const PAD = 0.84;
const CELL = '#24507e', FOIL = '#d9a441';
/** Asa de painel solar: moldura clara e células azuis nas duas faces. */
const wing = (k: Kit, L: number, w: number, o: { x: number; y?: number; z?: number }) => {
  const s = Math.sign(o.x), n = Math.max(2, Math.round(L / 0.8)), cx = o.x + (s * L) / 2; k.box(L, 0.05, w, { x: cx, y: o.y ?? 0, z: o.z ?? 0, c: P.steel, metal: 0.6, b: 0.01 });
  for (let i = 0; i < n; i++) for (const q of [-0.25, 0.25]) for (const f of [-0.012, 0.045]) k.box(L / n - 0.07, 0.02, w / 2 - 0.08, { x: o.x + s * (i + 0.5) * (L / n), y: (o.y ?? 0) + f, z: (o.z ?? 0) + q * w, c: i % 2 ? CELL : '#2d6296', metal: 0.55, rough: 0.25, b: 0.005 });
};
const nozzle = (k: Kit, r: number, o: { x?: number; y?: number; z?: number } = {}) => k.lathe([[r * 0.42, 0.55 * r * 2], [r * 0.5, 0.35 * r * 2], [r * 0.95, 0], [r * 0.88, 0], [r * 0.4, 0.33 * r * 2]], 14, { ...o, c: '#5b4a44', metal: 0.7, rough: 0.45 });

export const MAKE3 = {
  launchPad: () => {
    const k = K(); k.at(0, 0, 0, 0, () => {
    k.cyl(4.85, 5.2, 1.3, 12, { y: -1.02, c: '#9d9b95', rough: 0.92 }); k.cyl(4.55, 4.7, 0.07, 12, { y: 0.27, c: '#b3b1aa', rough: 0.85 });
    // Vala de chamas e mesa de lançamento.
    k.box(2.1, 0.06, 9, { y: 0.31, z: 0, c: '#3a3634', rough: 1, b: 0.01 }); k.box(1.5, 0.05, 8.6, { y: 0.35, c: '#241f1e', rough: 1, b: 0.01 });
    k.ring(4, 1.25, () => { k.box(0.5, 0.85, 0.6, { y: 0.3, c: P.dark, metal: 0.5 }); k.box(0.3, 0.28, 0.5, { y: 1.12, z: -0.2, c: P.amber, rough: 0.5 }); }, PI / 4); k.torus(1.15, 0.16, { y: 1.06, c: P.steel, metal: 0.65, seg: 28 });
    for (const [a, r] of [[0.6, 3.9], [2.5, 3.9], [3.8, 4], [5.6, 4]]) { const x = Math.sin(a) * r, z = Math.cos(a) * r; k.cyl(0.05, 0.07, 2.3, 6, { x, z, y: 0.3, c: P.steel, metal: 0.6 }); k.box(0.55, 0.32, 0.16, { x, z, y: 2.55, ry: a + PI, rx: 0.4, c: '#fff1cf', glow: 0.95, night: true }); }
    // Torre de serviço com elevador.
    k.at(-2.35, 0.3, -0.1, 0, () => {
      for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) k.box(0.14, 8.4, 0.14, { x, z, c: '#c8503c', rough: 0.6, metal: 0.25 });
      for (let i = 0; i < 7; i++) { const y = 0.5 + i * 1.18, c = i % 2 ? '#e9e4da' : '#c8503c'; for (const z of [-0.55, 0.55]) { k.box(1.1, 0.1, 0.08, { z, y, c }); k.box(1.55, 0.07, 0.05, { z, y: y + 0.55, rz: i % 2 ? 0.8 : -0.8, c: P.steel, metal: 0.5 }); } for (const x of [-0.55, 0.55]) { k.box(0.08, 0.1, 1.1, { x, y, c }); k.box(0.05, 0.07, 1.55, { x, y: y + 0.55, rx: i % 2 ? 0.8 : -0.8, c: P.steel, metal: 0.5 }); } }
      k.box(0.75, 1, 0.75, { y: 3.4, c: P.hull2 }); k.box(1.45, 0.14, 1.45, { y: 8.35, c: P.dark, metal: 0.4 }); k.cyl(0.03, 0.03, 1.1, 5, { y: 8.45, c: P.steel }); k.ball(0.13, { y: 9.6, c: P.red, glow: 0.95 });
    });
    // Tanques, tubos e casa de controle.
    for (const [z, c] of [[1.5, '#dfe9ee'], [3.0, '#e8d7b0']] as [number, string][]) { k.ball(0.78, { x: 3.1, z: z - 0.9, y: 1.25, c, rough: 0.4, metal: 0.2 }); k.cyl(0.5, 0.6, 0.6, 10, { x: 3.1, z: z - 0.9, y: 0.28, c: P.dark }); k.torus(0.79, 0.045, { x: 3.1, z: z - 0.9, y: 1.25, c: P.teal, glow: 0.5, seg: 24 }); }
    k.pipe([[2.6, 0.5, 0.6], [1.8, 0.45, 0.4], [1.1, 0.7, 0.2]], 0.1, { c: P.copper, metal: 0.6 }); k.pipe([[2.6, 0.5, 2.1], [1.7, 0.45, 1.5], [0.9, 0.7, 0.7]], 0.1, { c: P.brass, metal: 0.6 });
    k.box(2.1, 1.35, 1.5, { x: 2.6, z: -2.3, y: 0.3, ry: 0.35, c: P.hull, rough: 0.6 }); k.box(2.25, 0.14, 1.65, { x: 2.6, z: -2.3, y: 1.64, ry: 0.35, c: '#c8503c' }); k.box(1.6, 0.42, 0.08, { x: 2.27, z: -1.52, y: 0.95, ry: 0.35, c: '#bfeaff', glow: 0.75, night: true, rough: 0.1 });
    // Antena que recebe a energia dos satélites solares.
    k.cyl(0.12, 0.2, 0.9, 8, { x: -2.7, z: 2.9, y: 0.3, c: P.dark, metal: 0.5 });
    }, PAD);
    const d = K(); d.at(0, 0, 0, 0, () => { d.lathe([[0, 0.02], [0.5, 0.1], [0.95, 0.36], [1, 0.4], [0.94, 0.44], [0.5, 0.2], [0, 0.12]], 20, { c: '#eef3f3', rough: 0.4 }); d.cyl(0.02, 0.02, 0.75, 4, { y: 0.08, c: P.steel }); d.ball(0.08, { y: 0.86, c: P.amber, glow: 0.9 }); }, PAD);
    return M(k, [{ kit: d, at: [-2.7 * PAD, 1.2 * PAD, 2.9 * PAD], anim: 'sway', speed: 0.25, amp: 0.5, always: true }], [0, 1, 0]);
  },
  museum: () => {
    const k = K(); k.at(0, 0, 0, 0, () => {
    k.cyl(3.95, 4.15, 1.2, 10, { y: -0.92, c: '#b8a98e', rough: 0.95 }); k.cyl(3.7, 3.8, 0.08, 10, { y: 0.27, c: '#cdbfa2', rough: 0.9 });
    // Salão redondo com cúpula de vidro e pórtico de colunas.
    k.cyl(2.35, 2.45, 2.1, 16, { y: 0.33, z: -0.7, c: '#e9dfc9', rough: 0.85 }); k.torus(2.42, 0.13, { y: 2.45, z: -0.7, c: '#b06a4c', seg: 40 }); k.torus(2.46, 0.08, { y: 0.55, z: -0.7, c: '#b06a4c', seg: 40 });
    k.dome(1.75, { y: 2.45, z: -0.7, s: [1, 0.78, 1], c: '#bfe6ee', rough: 0.12, metal: 0.35, glow: 0.35, night: true, seg: 20 }); for (let i = 0; i < 8; i++) k.pipe([[Math.sin(i * PI / 4) * 1.8, 2.45, -0.7 + Math.cos(i * PI / 4) * 1.8], [Math.sin(i * PI / 4) * 1.32, 3.42, -0.7 + Math.cos(i * PI / 4) * 1.32], [0, 3.86, -0.7]], 0.05, { c: '#8a5a3c', metal: 0.3 }); k.ball(0.17, { y: 3.95, z: -0.7, c: P.amber, metal: 0.5, rough: 0.3 });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 1.25 + PI * 0.375; k.box(0.62, 1.05, 0.1, { x: Math.sin(a) * 2.4, z: -0.7 + Math.cos(a) * 2.4, y: 0.95, ry: a, c: '#ffd9a0', glow: 0.8, night: true, rough: 0.1 }); }
    k.box(3.5, 0.16, 1.7, { y: 0.31, z: 2.1, c: '#d9cdb2' }); k.box(3, 0.14, 0.5, { y: 0.2, z: 3.1, c: '#d9cdb2' });
    for (const x of [-1.4, -0.52, 0.52, 1.4]) { k.cyl(0.15, 0.18, 1.85, 12, { x, z: 2.35, y: 0.46, c: '#f3ead6', rough: 0.8 }); k.box(0.44, 0.12, 0.44, { x, z: 2.35, y: 2.28, c: '#f3ead6' }); k.box(0.44, 0.1, 0.44, { x, z: 2.35, y: 0.44, c: '#f3ead6' }); }
    k.box(3.6, 0.26, 1.5, { y: 2.4, z: 1.95, c: '#e9dfc9' }); k.plate([[-1.85, 0], [1.85, 0], [0, 0.85]], 0.3, { y: 2.66, z: 2.35, c: '#b06a4c', rough: 0.8 }); k.torus(0.2, 0.05, { y: 2.98, z: 2.7, rx: 0, c: P.amber, glow: 0.6, seg: 18 }); k.ball(0.1, { y: 2.98, z: 2.7, c: P.teal, glow: 0.8, d: 1 });
    k.box(1, 1.5, 0.12, { y: 0.45, z: 1.62, c: '#6d4a30' }); k.box(0.1, 0.2, 0.06, { x: 0.3, y: 1.1, z: 1.7, c: P.brass, metal: 0.8 });
    for (const s of [-1, 1]) { k.box(0.5, 1.45, 0.03, { x: s * 2.05, z: 2.35, y: 0.75, c: s > 0 ? '#3f7f99' : '#c9543f', rough: 0.95 }); k.cyl(0.03, 0.03, 2, 5, { x: s * 2.05, z: 2.32, y: 0.3, c: P.dark }); }
    }, 0.85);
    return M(k, [], [0, 3.4, -0.6]);
  },
};

/** Objeto em exposição do lado de fora do museu: aparece conforme o acervo cresce. */
export const EXHIBITS = 8;
export const exhibitKit = (i: number): Kit => {
  const k = K(); k.cyl(0.3, 0.36, 0.55, 8, { c: '#efe6d2', rough: 0.85 }); k.box(0.3, 0.14, 0.03, { y: 0.24, z: 0.34, rx: -0.2, c: P.brass, metal: 0.7 }); const y = 0.55;
  switch (i % 8) {
    case 0: for (const s of [-1, 1]) { k.cyl(0.07, 0.08, 0.3, 8, { x: s * 0.11, y, c: '#8a5f3e' }); k.box(0.14, 0.1, 0.28, { x: s * 0.11, y, z: 0.06, c: '#6d4a30' }); } break;
    case 1: k.ball(0.24, { y: y + 0.28, c: '#5fb0d8', rough: 0.4 }); k.torus(0.34, 0.02, { y: y + 0.28, rx: 1.2, c: P.brass, metal: 0.8, seg: 24 }); break;
    case 2: k.lathe([[0, 0], [0.2, 0.05], [0.24, 0.2], [0.1, 0.42], [0.13, 0.5], [0.08, 0.5]], 12, { y, c: '#4f9b90', rough: 0.4 }); break;
    case 3: k.ball(0.26, { y: y + 0.22, d: 0, c: '#3a3040', rough: 0.2, metal: 0.4 }); k.ball(0.14, { x: 0.16, y: y + 0.12, d: 0, c: '#ff7b3a', glow: 0.6 }); break;
    case 4: k.box(0.4, 0.3, 0.2, { y, c: '#8fa3ad', metal: 0.3 }); k.cyl(0.02, 0.02, 0.5, 4, { x: 0.12, y: y + 0.3, c: P.steel }); k.cyl(0.08, 0.08, 0.04, 12, { x: -0.08, y: y + 0.16, z: 0.11, rx: PI / 2, c: P.amber }); break;
    case 5: k.ball(0.24, { y: y + 0.24, c: '#f2ede2', rough: 0.35 }); k.ball(0.19, { y: y + 0.25, z: 0.09, c: '#e0a548', metal: 0.7, rough: 0.2 }); break;
    case 6: k.cone(0.28, 0.16, 12, { y: y + 0.2, rx: PI, c: '#ffe0c0', rough: 0.5 }); k.ball(0.2, { y: y + 0.2, s: [1, 0.5, 1], c: '#ffd2a8', rough: 0.5 }); break;
    default: k.cone(0.09, 0.5, 8, { y, c: '#ece7dc' }); k.cyl(0.09, 0.09, 0.14, 8, { y, c: '#c8503c' }); for (let a = 0; a < 3; a++) k.box(0.02, 0.16, 0.12, { y, x: Math.sin(a * 2.09) * 0.12, z: Math.cos(a * 2.09) * 0.12, ry: a * 2.09, c: '#c8503c' });
  }
  return k;
};
/** Onde cada peça fica, no pátio do museu. */
export const exhibitAt = (i: number): [number, number, number, number] => { const a = 0.95 + (i % 2 ? 1 : 0) * (2 * PI - 1.9) + (i % 2 ? -1 : 1) * Math.floor(i / 2) * 0.42, r = 2.66; return [Math.sin(a) * r, 0.29, Math.cos(a) * r, a]; };

/** Foguete em pé, com a base em y = 0. Módulos da estação vão em uma coifa mais larga. */
/** Módulos da estação e peças da lua viajam na coifa larga. */
export const wide = (id: CargoId) => CARGO[id].kind === 'module' || CARGO[id].kind === 'moon' || CARGO[id].kind === 'ark';
export function rocketKit(id: CargoId): Kit {
  const k = K(), c = CARGO[id], big = wide(id), w = big ? 1 : 0.72, H = big ? 5 : 4.3;
  for (const a of [0, 2.09, 4.19]) nozzle(k, 0.26, { x: Math.sin(a) * 0.36, z: Math.cos(a) * 0.36, y: -0.12 });
  k.cyl(0.72, 0.78, H * 0.62, 18, { y: 0.35, c: '#eef0ec', rough: 0.45, metal: 0.15 }); k.cyl(0.73, 0.73, 0.34, 18, { y: 0.35 + H * 0.2, c: c.color, rough: 0.5 }); k.cyl(0.735, 0.735, 0.1, 18, { y: 0.35 + H * 0.31, c: P.dark }); k.cyl(0.79, 0.8, 0.28, 18, { y: 0.32, c: P.dark, metal: 0.4 });
  k.cyl(0.74, 0.74, 0.22, 18, { y: 0.35 + H * 0.6, c: P.dark, metal: 0.4 }); if (w > 0.8) k.cyl(w, 0.74, 0.4, 18, { y: 0.35 + H * 0.64, c: c.color }); const y = 0.35 + H * (w > 0.8 ? 0.72 : 0.65);
  k.lathe([[w, 0], [w, 1.1], [w * 0.9, 1.6], [w * 0.62, 2.15], [w * 0.28, 2.55], [0, 2.7]], 18, { y, c: '#f6f4ee', rough: 0.4 }); k.torus(w + 0.005, 0.035, { y: y + 0.12, c: c.color, glow: 0.35, seg: 28 }); k.cyl(0.02, 0.03, 0.5, 5, { y: y + 2.65, c: P.steel, metal: 0.7 });
  for (let i = 0; i < 3; i++) { const a = i * 2.09 + 1.05; k.at(0, 0, 0, a, () => k.plate([[0, 0], [0.72, -0.15], [0.72, 0.35], [0, 1.25]], 0.07, { x: 0.74, y: 0.3, z: -0.035, c: c.color, rough: 0.5 })); }
  if (big || id === 'sentinel') for (const s of [-1, 1]) { k.cyl(0.32, 0.34, 2.7, 14, { x: s * 1.06, y: 0.35, c: '#e6e3da', rough: 0.45 }); k.cone(0.32, 0.65, 14, { x: s * 1.06, y: 3.05, c: c.color }); nozzle(k, 0.24, { x: s * 1.06, y: 0 }); }
  if (id === 'ferry' || id === 'lander' || id === 'tender') { k.ring(3, w * 0.98, () => k.cyl(0.17, 0.17, 0.08, 12, { y: y + 0.85, rx: PI / 2, c: '#ffe2b0', glow: 0.85, rough: 0.1 }), 0.3); k.box(0.42, 0.75, 0.08, { y: y - 0.05, z: w * 0.96, c: P.dark }); }
  return k;
}
/** Satélites: o lado de baixo (-y) olha para o planeta. */
export function satKit(id: CargoId): Kit {
  const k = K(), c = CARGO[id].color;
  switch (id) {
    case 'mapper': k.box(1, 1.1, 1, { y: -0.55, c: FOIL, metal: 0.6, rough: 0.4 }); k.cyl(0.34, 0.42, 0.8, 16, { y: -1.25, c: P.dark, metal: 0.5 }); k.cyl(0.3, 0.3, 0.06, 16, { y: -1.28, c: '#7fd0ff', glow: 0.8, rough: 0.05 }); wing(k, 2.8, 1.1, { x: 0.55 }); wing(k, 2.8, 1.1, { x: -0.55 }); k.cyl(0.03, 0.03, 1, 5, { y: 0.5, c: P.steel }); k.ball(0.09, { y: 1.55, c, glow: 0.95 }); break;
    case 'weather': k.cyl(0.62, 0.62, 1, 12, { y: -0.5, c: '#eef0ec' }); for (let i = 0; i < 3; i++) k.torus(0.63, 0.05, { y: -0.3 + i * 0.32, c: i === 1 ? c : CELL, glow: i === 1 ? 0.7 : 0, seg: 24 }); k.lathe([[0, 0], [0.55, -0.12], [1, -0.42], [0.94, -0.42], [0.5, -0.18], [0, -0.08]], 20, { y: -0.6, c: '#f2efe6' }); k.ball(0.12, { y: -1.15, c, glow: 0.95 }); wing(k, 2.1, 0.9, { x: 0.65 }); wing(k, 2.1, 0.9, { x: -0.65 }); k.cyl(0.02, 0.02, 1.1, 4, { y: 0.5, rz: 0.3, c: P.steel }); k.cyl(0.02, 0.02, 1.1, 4, { y: 0.5, rz: -0.3, c: P.steel }); break;
    case 'sunsat': k.cyl(0.42, 0.5, 0.8, 12, { y: -0.4, c: P.hull }); k.cone(0.6, 0.7, 16, { y: -1.05, c: P.dark, metal: 0.4 }); k.cyl(0.5, 0.5, 0.05, 16, { y: -1.08, c: '#ffd57a', glow: 0.95 }); k.ring(8, 0, (i) => { k.box(1.05, 0.05, 2.1, { z: 1.65, y: 0.42, c: P.steel, metal: 0.5, b: 0.01 }); for (let j = 0; j < 3; j++) k.box(0.92, 0.03, 0.6, { z: 0.98 + j * 0.67, y: 0.475, c: (i + j) % 2 ? CELL : '#2f6aa2', metal: 0.5, rough: 0.22 }); }); k.torus(2.75, 0.05, { y: 0.44, c: FOIL, metal: 0.7, seg: 40 }); break;
    case 'tug': k.box(1.3, 0.95, 1.7, { y: -0.45, c: '#e6b23c', rough: 0.55 }); k.box(1.34, 0.2, 0.5, { y: -0.05, z: 0.2, c: P.dark }); for (const x of [-0.45, 0.45]) { nozzle(k, 0.26, { x, z: 0, y: 0.52 }); k.cyl(0.2, 0.2, 1.5, 10, { x: x * 1.9, z: 0, y: -0.75, c: '#dfe9ee', metal: 0.3 }); } k.box(0.5, 0.35, 0.06, { z: 0.86, y: 0.02, c: '#bfeaff', glow: 0.8 }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; k.pipe([[Math.sin(a) * 0.3, -0.45, Math.cos(a) * 0.3], [Math.sin(a) * 0.95, -1.1, Math.cos(a) * 0.95], [Math.sin(a) * 0.55, -1.8, Math.cos(a) * 0.55]], 0.07, { c: P.steel, metal: 0.7 }); } wing(k, 1.3, 0.8, { x: 0.9, y: 0.35 }); wing(k, 1.3, 0.8, { x: -0.9, y: 0.35 }); break;
    case 'shade': case 'crown': {
      k.cyl(0.35, 0.4, 0.9, 8, { y: -0.5, c: P.hull }); const m = id === 'crown', n = 6; k.ring(n, 0, () => { k.plate([[-0.18, 0.35], [0.18, 0.35], [1.27, 2.3], [-1.27, 2.3]], 0.02, { rx: PI / 2, y: 0.42, c: m ? '#eaf6ff' : '#e9a06a', metal: m ? 0.95 : 0.5, rough: m ? 0.06 : 0.3 }); k.box(0.06, 0.06, 2.2, { z: 1.25, y: 0.44, c: P.steel, metal: 0.6 }); }); k.torus(2.7, 0.05, { y: 0.45, c, glow: 0.5, seg: 6 }); k.ball(0.14, { y: -0.65, c, glow: 0.95 }); break; }
    case 'truce': k.ball(0.72, { c: '#f1ecf8', rough: 0.35 }); k.torus(0.74, 0.07, { c, glow: 0.8, seg: 32 }); for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { k.pipe([[x * 0.4, 0.3, z * 0.4], [x * 1.1, 1, z * 1.1], [x * 1.7, 1.4, z * 1.7]], 0.03, { c: P.steel, metal: 0.8 }); k.ball(0.08, { x: x * 1.7, z: z * 1.7, y: 1.4, c, glow: 0.95 }); } k.cyl(0.35, 0.5, 0.3, 14, { y: -0.95, c: P.dark }); wing(k, 1.8, 0.8, { x: 0.8 }); wing(k, 1.8, 0.8, { x: -0.8 }); break;
    case 'sentinel': k.cyl(0.55, 0.65, 1.7, 12, { y: -0.6, c: '#ece7dc' }); k.ball(0.55, { y: 1.12, c: P.darker, rough: 0.2, metal: 0.4 }); k.ball(0.3, { y: 1.45, c, glow: 0.95 }); k.cyl(0.67, 0.67, 0.18, 12, { y: 0.3, c }); k.ring(4, 0.72, () => { k.cyl(0.18, 0.2, 1.1, 10, { y: -0.7, c: '#b9c4c8', metal: 0.4 }); nozzle(k, 0.2, { y: -1.05 }); }, PI / 4); wing(k, 1.9, 0.9, { x: 0.65 }); wing(k, 1.9, 0.9, { x: -0.65 }); break;
    default: k.box(1, 1, 1);
  }
  return k;
}
/** Módulos da estação, já na posição de encaixe. O planeta fica para baixo. */
export function moduleKit(id: CargoId): Kit {
  const k = K(), c = CARGO[id].color, tube = (L: number, r: number, col: string) => { k.cyl(r, r, L, 18, { rz: PI / 2, c: col, rough: 0.5, metal: 0.15 }); for (const s of [-1, 1]) { k.cyl(r * 0.72, r * 0.72, 0.3, 14, { x: s * (L / 2 + 0.1), rz: PI / 2, c: P.dark, metal: 0.5 }); k.torus(r + 0.01, 0.06, { x: s * (L / 2 - 0.12), rx: 0, ry: PI / 2, c: P.steel, metal: 0.6, seg: 26 }); } };
  switch (id) {
    case 'core':
      tube(3.4, 1.05, '#f1eee6'); for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) k.cyl(0.24, 0.24, 0.08, 14, { x: i * 0.95, z: s * 1.02, rx: PI / 2, c: '#ffe2b0', glow: 0.9, rough: 0.1 }); k.torus(1.07, 0.09, { rx: 0, ry: PI / 2, c: P.teal, glow: 0.6, seg: 30 });
      // Treliça com as quatro asas de painéis.
      k.box(0.35, 0.35, 11.4, { y: 1.55, c: P.steel, metal: 0.55 }); k.box(0.6, 0.5, 0.6, { y: 1, c: P.dark }); for (const z of [-4.4, 4.4]) for (const s of [-1, 1]) { k.at(s * 0.25, 1.55, z, 0, () => wing(k, 4.2, 1.7, { x: s * 0.001 })); } for (const z of [-2, 2]) k.box(1.2, 0.05, 0.9, { z, y: 1.1, c: '#f7f7f2', rough: 0.3 }); break;
    case 'olab': k.at(3.75, 0, 0, 0, () => { tube(3, 0.95, '#e4edf2'); k.cyl(0.97, 0.97, 0.5, 18, { rz: PI / 2, c }); for (const s of [-1, 1]) for (const x of [-0.95, 0.95]) k.box(0.5, 0.42, 0.08, { x, y: -0.2, z: s * 0.93, c: '#9fe4ff', glow: 0.9 }); k.lathe([[0, 0], [0.4, 0.08], [0.75, 0.3], [0.7, 0.32], [0.35, 0.14], [0, 0.08]], 18, { x: 0.6, y: 1.05, c: '#f2efe6' }); }); break;
    case 'ogarden': k.at(-3.75, 0, 0, 0, () => { k.cyl(1.05, 1.05, 2.7, 20, { rz: PI / 2, c: '#c9f0d8', rough: 0.1, metal: 0.25, glow: 0.35 }); for (const x of [-1.35, -0.45, 0.45, 1.35]) k.torus(1.07, 0.07, { x, rx: 0, ry: PI / 2, c: '#f1eee6', seg: 28 }); for (let i = 0; i < 16; i++) k.ball(0.26 + (i % 3) * 0.06, { x: -1.05 + (i % 8) * 0.3, y: 0.78 + (i % 2) * 0.16, z: (i < 8 ? 1 : -1) * 0.55, d: 0, c: ['#5fae45', '#7cc95a', '#98d86a'][i % 3], rough: 0.9 }); k.cyl(0.7, 0.7, 0.3, 14, { x: 1.6, rz: PI / 2, c: P.dark }); }); break;
    case 'forge': k.at(0, 0, 0, 0, () => { k.cyl(0.55, 0.55, 0.7, 14, { y: -1.7, c: P.dark, metal: 0.5 }); k.box(2.1, 1.5, 2.1, { y: -3.1, c: '#d8c8a8', rough: 0.6 }); k.box(2.2, 0.3, 2.2, { y: -2.45, c }); k.cyl(0.5, 0.62, 0.55, 14, { y: -3.65, c: P.dark }); k.cyl(0.46, 0.46, 0.08, 14, { y: -3.7, c: '#ffb35c', glow: 0.98 }); for (const s of [-1, 1]) k.pipe([[s * 1, -2.6, 0.9], [s * 1.7, -2.9, 1.2], [s * 1.8, -3.6, 1.5]], 0.09, { c: P.steel, metal: 0.7 }); }); break;
    case 'dome': k.at(0, 0, 0, 0, () => { k.cyl(0.6, 0.75, 0.9, 14, { z: 2.0, y: 0, rx: PI / 2, c: P.hull2 }); k.add(k2dome(), { z: 2.35, rx: PI / 2, c: '#bfe6ee', rough: 0.08, metal: 0.3, glow: 0.45 }); k.torus(1.25, 0.1, { z: 2.38, rx: 0, c, glow: 0.5, seg: 30 }); for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.pipe([[Math.sin(a) * 1.25, Math.cos(a) * 1.25, 2.38], [Math.sin(a) * 0.95, Math.cos(a) * 0.95, 3.2], [0, 0, 3.62]], 0.045, { c: P.steel, metal: 0.6 }); } }); break;
    default: k.box(1, 1, 1);
  }
  return k;
}
const k2dome = () => new THREE.SphereGeometry(1.22, 20, 8, 0, PI * 2, 0, PI / 2);

/** Lixo antigo, em cinco formas. `o.y` não importa: ele gira solto. */
export function junkKit(kind: number, big: boolean): Kit {
  const k = K(), r = P.rust, s = big ? 1.55 : 1;
  k.at(0, 0, 0, 0, () => {
    switch (kind) {
      case 0: k.box(2.2, 0.06, 1, { c: '#4a4f58', metal: 0.5, rough: 0.6 }); for (let i = 0; i < 4; i++) if (i !== 2) k.box(0.46, 0.03, 0.85, { x: -0.8 + i * 0.54, y: 0.05, c: '#27405c', metal: 0.4, rough: 0.4 }); k.box(0.3, 0.1, 0.1, { x: 1.2, rz: 0.6, c: r }); break;
      case 1: k.cyl(0.42, 0.42, 1.3, 12, { y: -0.65, c: '#a59a8c', metal: 0.4, rough: 0.7 }); k.ball(0.42, { y: 0.65, s: [1, 0.5, 1], c: '#8d8274', metal: 0.4 }); k.cyl(0.43, 0.43, 0.14, 12, { y: 0, c: r }); break;
      case 2: k.box(0.9, 0.9, 0.9, { y: -0.45, c: '#a88b4a', metal: 0.5 }); k.box(1.3, 0.05, 0.8, { x: 1.1, rz: 0.25, c: '#33475c', metal: 0.4 }); k.box(0.5, 0.05, 0.8, { x: -0.7, rz: -0.6, c: '#33475c', metal: 0.4 }); k.pipe([[0, 0.4, 0], [0.2, 0.9, 0.1], [0.6, 1.1, 0]], 0.03, { c: P.steel }); break;
      case 3: k.plate([[-0.7, -0.3], [0.2, -0.55], [0.8, 0], [0.4, 0.6], [-0.2, 0.3], [-0.6, 0.5]], 0.08, { c: '#8f8a84', metal: 0.4, rough: 0.7 }); k.box(0.7, 0.1, 0.1, { z: 0.1, rz: 0.5, c: r }); break;
      default: k.cyl(0.55, 0.6, 1.8, 12, { y: -0.9, c: '#c8c1b2', rough: 0.7 }); k.cyl(0.61, 0.61, 0.3, 12, { y: -0.5, c: '#8a4a3a' }); nozzle(k, 0.4, { y: -1.35 }); k.box(0.5, 0.7, 0.05, { x: 0.45, z: 0.4, y: 0.4, rz: 0.4, c: r });
    }
  }, s);
  return k;
}
/** Nave-mãe vista de fora, com a proa em +x. As janelas acendem quando a força volta. */
export function arkKit(lit: boolean): Kit {
  const k = K(), g = lit ? 0.95 : 0.04, w = lit ? '#ffe2b0' : '#5b666c', hull = '#e4e2d8'; k.cyl(1.15, 1.35, 15, 22, { rz: PI / 2, x: 0, c: hull, rough: 0.55, metal: 0.15 }); k.at(8.4, 0, 0, 0, () => k.lathe([[0, 0], [0.7, 0.12], [1.1, 0.55], [1.18, 1.2]], 22, { rz: PI / 2, x: 1.15, c: hull }).box(0.5, 0.42, 1.5, { x: 0.35, y: 0.42, c: w, glow: g }));
  for (const x of [-5.4, -1.8, 1.8, 5.4]) k.torus(1.36, 0.12, { rx: 0, ry: PI / 2, x, c: P.dark, seg: 34 }); for (const s of [-1, 1]) for (let i = 0; i < 17; i++) k.cyl(0.13, 0.13, 0.08, 10, { rx: PI / 2, x: -6 + i * 0.74, y: 0.34, z: s * 1.18, c: w, glow: g }).cyl(0.1, 0.1, 0.08, 10, { rx: PI / 2, x: -5.7 + i * 0.74, y: -0.4, z: s * 1.19, c: w, glow: g * 0.8 });
  // Anel onde se morava, com quatro braços, e o jardim de vidro em cima.
  k.torus(4.4, 0.62, { rx: 0, ry: PI / 2, x: 1.2, c: '#d6d8d2', seg: 60, rough: 0.55 }); for (let i = 0; i < 4; i++) k.cyl(0.26, 0.26, 4, 12, { rx: (i * PI) / 2, x: 1.2, y: Math.cos((i * PI) / 2) * 2.4, z: Math.sin((i * PI) / 2) * 2.4, c: STEELY, metal: 0.4 }); for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2; k.box(0.5, 0.26, 0.3, { x: 1.2, y: Math.cos(a) * 5.0 - 0.13, z: Math.sin(a) * 5.0, rx: a, c: w, glow: g }); }
  k.dome(1.25, { x: -3.4, y: 1.0, s: [1.5, 0.9, 0.85], c: '#8fcf9a', rough: 0.15, glow: lit ? 0.5 : 0.12, seg: 26 }).torus(1.25, 0.09, { x: -3.4, y: 1.08, s: [1.5, 0.85, 1], c: P.dark, seg: 34 });
  // Doze berços de cápsula embaixo: onze vazios e um com a porta aberta.
  for (let i = 0; i < 12; i++) k.cyl(0.3, 0.34, 0.24, 14, { x: -5.6 + i * 0.98, y: -1.5, c: P.darker }).torus(0.32, 0.05, { x: -5.6 + i * 0.98, y: -1.42, c: i === 11 ? '#ffb04a' : STEELY, glow: i === 11 ? 0.8 : 0, seg: 16 });
  for (const [y, z] of [[0.7, 0], [-0.45, 0.7], [-0.45, -0.7]]) k.cyl(0.55, 0.42, 1.3, 16, { rz: PI / 2, x: -8, y, z, c: P.dark, metal: 0.5 }).cyl(0.5, 0.86, 0.9, 18, { rz: -PI / 2, x: -9, y, z, c: STEELY, metal: 0.5, open: true }); k.pipe([[4.6, 1.2, 0], [5, 2.6, 0], [4.4, 3.4, 0]], 0.06, { c: STEELY }).dome(0.6, { x: 4.4, y: 3.5, rz: 2.6, c: '#f1eee6', seg: 18 }); return k;
}
const STEELY = '#9aa6aa';
