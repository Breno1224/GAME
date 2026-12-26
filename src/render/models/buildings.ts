import { TALL } from '../../data/floors';
import type { BId } from '../../data/buildings';
import { Kit, PAL as P } from './kit';
import { MAKE2 } from './buildings2';
import { MAKE3 } from './space';
import { MAKE4 } from './skyworks';
import { MAKE5 } from './heavens';
import { MAKE6, MAKE7 } from './village';
import { MAKE8 } from './town';

export type Anim = 'spin' | 'spinX' | 'spinZ' | 'pump' | 'bob' | 'sun' | 'wind' | 'swing' | 'pulse' | 'rock' | 'sway' | 'flame';
export interface Part { kit: Kit; at: [number, number, number]; anim: Anim; speed?: number; amp?: number; ry?: number; always?: boolean }
export interface Model { body: Kit; parts: Part[]; /** Boca de onde saem partículas. */ vent?: [number, number, number] }
/** `n` é o número de andares acima do térreo. */
type Make = (n?: number) => Model;
const PI = Math.PI;

const pad = (k: Kit, r: number, o: { c?: string; trim?: string; sides?: number; h?: number; lights?: string } = {}) => {
  const n = o.sides ?? 8, h = o.h ?? 0.26;
  k.cyl(r * 0.99, r * 1.06, h + 0.9, n, { y: -0.9, ry: PI / n, c: o.c ?? P.concrete, rough: 0.85 });
  k.cyl(r * 0.9, r * 0.94, 0.07, n, { y: h, ry: PI / n, c: o.trim ?? P.panel, rough: 0.7, metal: 0.3 });
  if (o.lights) k.ring(n, r * 0.965, () => k.box(0.16, 0.1, 0.16, { y: h - 0.02, c: o.lights, glow: 0.8 }), PI / n);
};
const door = (k: Kit, r: number, a: number, c = P.dark) => k.at(Math.sin(a) * r, 0, Math.cos(a) * r, a, () => { k.box(1.1, 1.75, 0.24, { y: 0.26, c, metal: 0.4, rough: 0.5 }); k.box(0.78, 1.42, 0.3, { y: 0.28, c: P.steel, metal: 0.5, rough: 0.4 }); k.box(0.5, 0.16, 0.32, { y: 1.42, c: P.amber, glow: 0.7 }); });
/** Prédio alto tem muita janela: cada uma brilha menos. */ let dim = 1; /** Cor da fachada escolhida na decoração. */ let front = '';
const win = (k: Kit, w: number, h: number, o: { x?: number; y?: number; z?: number; ry?: number; c?: string }) => k.box(w, h, 0.08, { c: '#ffd9a0', glow: 0.8 * dim, night: true, rough: 0.1, metal: 0.2, ...o });
const tank = (k: Kit, x: number, z: number, r: number, h: number, c: string, band = P.dark) => { k.cyl(r, r, h, 16, { x, z, y: 0.3, c, rough: 0.4, metal: 0.35 }); k.dome(r, { x, z, y: 0.3 + h, s: [1, 0.45, 1], c, rough: 0.4, metal: 0.35 }); for (const t of [0.2, 0.75]) k.torus(r * 1.02, 0.045, { x, z, y: 0.3 + h * t, c: band, metal: 0.6, seg: 18 }); };
const stack = (k: Kit, x: number, z: number, r: number, h: number, c: string, top = P.dark) => { k.cyl(r * 0.8, r, h, 12, { x, z, y: 0.2, c, rough: 0.8 }); k.torus(r * 0.84, r * 0.17, { x, z, y: 0.2 + h, c: top, metal: 0.5, seg: 14 }); };
const vents = (k: Kit, x: number, y: number, z: number, ry: number, n = 4) => k.at(x, y, z, ry, () => { for (let i = 0; i < n; i++) k.box(0.9, 0.07, 0.12, { y: i * 0.16, c: P.darker, metal: 0.4 }); });
const K = () => new Kit();
const M = (body: Kit, parts: Part[] = [], vent?: Model['vent']): Model => ({ body, parts, vent });

const MAKE: Record<BId, Make> = {
  ...MAKE2, ...MAKE3, ...MAKE4, ...MAKE5, ...MAKE6, ...MAKE7, ...MAKE8,
  capsule: () => {
    const k = K(); k.cyl(2.6, 3, 0.5, 20, { y: -0.35, c: '#4b3a30', rough: 1 });
    k.lathe([[0, 0.25], [1.75, 0.25], [2.15, 0.75], [1.95, 1.4], [1.25, 3.1], [0.72, 3.75], [0, 3.95]], 22, { c: P.hull, rough: 0.45, metal: 0.25 });
    k.lathe([[1.6, 0.05], [2.22, 0.35], [2.2, 0.85], [1.7, 0.7]], 22, { c: '#4a3f3a', rough: 0.95 });
    k.torus(1.72, 0.07, { y: 1.95, c: P.teal, glow: 0.7, seg: 30 }); k.torus(1.02, 0.09, { y: 3.42, c: P.amber, metal: 0.3, seg: 22 });
    k.ring(4, 1.75, () => { k.box(0.2, 0.16, 1.25, { z: 0.55, y: 0.72, rx: 0.55, c: P.steel, metal: 0.7 }); k.cyl(0.42, 0.5, 0.13, 10, { z: 1.15, y: 0, c: P.dark, metal: 0.5 }); }, PI / 4);
    k.ring(3, 1.52, () => { k.cyl(0.36, 0.36, 0.12, 14, { y: 2.25, rx: 1.18, c: P.dark, metal: 0.6 }); k.cyl(0.27, 0.27, 0.16, 14, { y: 2.26, rx: 1.18, c: '#ffe2b0', glow: 0.8, night: true, rough: 0.08 }); }, PI);
    k.box(1.15, 1.7, 0.4, { z: 1.7, y: 0.45, rx: -0.2, c: P.dark, metal: 0.4 }); k.box(0.85, 1.4, 0.46, { z: 1.7, y: 0.52, rx: -0.2, c: P.steel, metal: 0.5 }); k.box(1, 0.1, 1.5, { z: 2.6, y: 0.18, rx: 0.36, c: P.steel, metal: 0.6 });
    k.cyl(0.025, 0.025, 1.7, 5, { x: 0.3, y: 3.8, c: P.steel, metal: 0.8 }); k.ball(0.09, { x: 0.3, y: 5.5, c: P.red, glow: 0.9 });
    k.box(0.9, 0.7, 0.7, { x: -2.5, z: 0.9, y: 0, ry: 0.4, c: P.amber, rough: 0.6 }); k.box(0.7, 0.55, 0.7, { x: -2.7, z: -0.1, y: 0, ry: 1, c: P.hull2 });
    const d = K(); d.dome(0.5, { rx: PI * 0.72, c: P.hull, metal: 0.3 }); d.cyl(0.02, 0.02, 0.5, 5, { rx: 0.9, y: 0.12, z: 0.2, c: P.dark });
    return M(k, [{ kit: d, at: [-0.45, 4, 0], anim: 'spin', speed: 0.25, always: true }], [0, 4, 0]);
  },
  shelter: () => {
    const k = K(); pad(k, 2.95, { c: '#8a7a68', sides: 10 });
    k.cyl(2.35, 2.5, 1.35, 10, { y: 0.28, c: P.hull, rough: 0.7 }); k.dome(2.38, { y: 1.62, s: [1, 0.55, 1], seg: 10, c: P.canvas, rough: 0.9 });
    k.ring(10, 2.42, () => k.box(0.13, 1.5, 0.16, { y: 0.28, c: P.wood, rough: 0.9 }), PI / 10); k.torus(2.42, 0.09, { y: 1.62, seg: 20, c: P.wood2, rough: 0.9 });
    k.ring(5, 2.28, (i) => { if (i) win(k, 0.85, 0.5, { y: 0.95 }); }, 0); door(k, 2.38, 0, P.wood);
    k.box(1.7, 0.08, 1.2, { z: 2.85, y: 2, rx: 0.16, c: '#c96f4a', rough: 0.95 }); for (const x of [-0.75, 0.75]) k.cyl(0.05, 0.05, 1.9, 6, { x, z: 3.3, y: 0.1, c: P.wood });
    stack(k, -1, -0.8, 0.22, 2.7, P.steel); k.cyl(0.7, 0.75, 0.3, 10, { y: 2.8, c: P.teal, glow: 0.35, rough: 0.2 });
    k.box(0.6, 0.5, 0.6, { x: 2.2, z: 1.9, y: 0.25, ry: 0.7, c: P.wood2 }); k.cyl(0.26, 0.26, 0.6, 12, { x: 2.6, z: 1.2, y: 0.25, c: P.cyan, rough: 0.5 });
    return M(k, [], [-1, 3.1, -0.8]);
  },
  home: (n = 0) => {
    const u = n * TALL.h, k = K(); pad(k, 3.45, { c: '#8a7a68', sides: 10, trim: '#7d8f63' });
    // Casa de dois volumes, telhado de duas águas, varanda e quintal.
    k.box(3.5, 1.9 + u, 2.7, { x: -0.35, z: -0.55, y: 0.3, c: front || '#f1ead9', rough: 0.85 }); k.box(3.6, 0.32, 2.8, { x: -0.35, z: -0.55, y: 0.28, c: P.brick, rough: 0.95 });
    for (const s of [-1, 1]) k.box(4.1, 0.14, 1.95, { x: -0.35, z: -0.55 + s * 0.8, y: 2.6 + u, rx: s * 0.62, c: '#b9563f', rough: 0.8 });
    k.cyl(0.09, 0.09, 4.15, 8, { x: -0.35, z: -0.55, y: 3.21 + u, rz: PI / 2, c: '#8f4130' });
    for (const s of [-1, 1]) k.plate([[-1.32, 0], [1.32, 0], [0, 0.95]], 0.08, { x: -0.35 + s * 1.7, z: -0.55, y: 2.18 + u, ry: PI / 2, c: front || '#f1ead9', rough: 0.85 });
    k.box(1.7, 1.45, 1.4, { x: 1.55, z: 0.75, y: 0.3, c: '#dfe7df', rough: 0.85 }); k.box(1.95, 0.12, 1.65, { x: 1.55, z: 0.75, y: 1.78, rx: 0.12, c: P.wood, rough: 0.9 }); k.box(1.3, 0.05, 0.95, { x: 1.55, z: 0.75, y: 1.9, rx: 0.12, c: '#24405c', rough: 0.2, metal: 0.5 });
    k.at(-0.9, 0, 0.82, 0, () => { k.box(0.86, 1.45, 0.12, { y: 0.3, c: P.wood, rough: 0.8 }); k.box(0.68, 1.3, 0.16, { y: 0.32, c: '#4d8f86', rough: 0.6 }); k.ball(0.045, { x: 0.24, y: 0.95, z: 0.1, c: P.brass, metal: 0.8, d: 1 }); k.box(1.5, 0.08, 1.0, { y: 1.85, z: 0.42, rx: 0.2, c: '#e8b04e', rough: 0.9 }); for (const x of [-0.66, 0.66]) k.cyl(0.04, 0.04, 1.62, 6, { x, z: 0.86, y: 0.22, c: P.wood2 }); k.box(1.3, 0.08, 0.6, { y: 0.26, z: 0.35, c: P.wood2 }); });
    win(k, 0.85, 0.62, { x: 0.42, z: 0.83, y: 1.05 }); win(k, 0.7, 0.55, { x: 1.55, z: 1.47, y: 0.85 }); for (const z of [-1.1, 0]) win(k, 0.6, 0.6, { x: -2.13, z, y: 1.05, ry: PI / 2 }); win(k, 0.85, 0.6, { x: -0.9, z: -1.93, y: 1.05 }); win(k, 0.85, 0.6, { x: 0.5, z: -1.93, y: 1.05 });
    k.box(0.95, 0.12, 0.2, { x: 0.42, z: 0.93, y: 0.88, c: P.wood }); for (let i = 0; i < 5; i++) k.ball(0.09, { x: 0.06 + i * 0.18, z: 0.95, y: 1.04, c: ['#ff8fb1', '#ffd86b', '#fff3f0'][i % 3], d: 1 });
    k.box(0.42, 1.1, 0.42, { x: -1.35, z: -1.1, y: 2.75 + u, c: P.brick, rough: 0.95 }); k.box(0.52, 0.1, 0.52, { x: -1.35, z: -1.1, y: 3.85 + u, c: P.dark });
    // Andares: varanda na frente, escada do lado e floreira em cada janela.
    for (let f = 1; f <= n; f++) { const y = 0.3 + f * TALL.h, cx = f % 2 ? 0.45 : -1.05, ox = f % 2 ? -1.15 : 0.55;
      k.box(3.64, 0.14, 2.84, { x: -0.35, z: -0.55, y: y - 0.1, c: P.wood2, rough: 0.9 }); k.box(0.78, 1.35, 0.08, { x: cx, z: 0.83, y: y + 0.08, c: '#9fd9e6', rough: 0.1, metal: 0.3 }); win(k, 0.62, 1.1, { x: cx, z: 0.86, y: y + 0.16 }); win(k, 0.8, 0.62, { x: ox, z: 0.83, y: y + 0.6 }); for (const z of [-1.1, 0]) { win(k, 0.6, 0.6, { x: -2.13, z, y: y + 0.6, ry: PI / 2 }); win(k, 0.6, 0.6, { x: 1.43, z, y: y + 0.6, ry: PI / 2 }); } for (const x of [-0.9, 0.5]) win(k, 0.85, 0.6, { x, z: -1.93, y: y + 0.6 });
      k.box(1.5, 0.1, 0.85, { x: cx, z: 1.2, y: y - 0.02, c: P.wood, rough: 0.9 }); for (const s of [-1, 1]) { k.box(0.06, 0.55, 0.06, { x: cx + s * 0.7, z: 1.58, y: y + 0.08, c: P.wood2 }); k.box(0.05, 0.05, 0.8, { x: cx + s * 0.7, z: 1.2, y: y + 0.6, c: P.wood2 }); k.pipe([[cx + s * 0.6, y - 0.05, 1.5], [cx + s * 0.6, y - 0.55, 0.84]], 0.035, { c: P.wood2, len: 2, seg: 5 }); } k.box(1.46, 0.06, 0.06, { x: cx, z: 1.58, y: y + 0.6, c: P.wood2 }); for (let i = 0; i < 6; i++) k.box(0.05, 0.5, 0.04, { x: cx - 0.55 + i * 0.22, z: 1.58, y: y + 0.09, c: '#e9e0cc' });
      k.box(0.85, 0.14, 0.2, { x: ox, z: 0.94, y: y + 0.42, c: P.brick }); for (let i = 0; i < 4; i++) k.ball(0.1, { x: ox - 0.3 + i * 0.2, z: 0.96, y: y + 0.62, c: ['#ff8fb1', '#ffd86b', '#8fd0ff'][(i + f) % 3], d: 1 });
      for (let i = 0; i < 7; i++) k.box(0.55, 0.06, 0.3, { x: -2.46, z: f % 2 ? 0.75 - i * 0.36 : -1.45 + i * 0.36, y: y - TALL.h + 0.18 + i * 0.27, c: P.wood, rough: 0.9 }); k.pipe([[-2.72, y - TALL.h + 0.75, f % 2 ? 0.85 : -1.55], [-2.72, y + 0.62, f % 2 ? -1.45 : 0.75]], 0.035, { c: P.steel, len: 2, seg: 5, metal: 0.6 }); for (const z of [0.85, -1.5]) k.cyl(0.04, 0.04, TALL.h + 0.5, 6, { x: -2.72, z, y: y - TALL.h, c: P.steel, metal: 0.6 }); }
    // Balanço das crianças.
    k.at(-1.55, 0, 2.15, 0.35, () => { for (const x of [-0.7, 0.7]) for (const z of [-0.32, 0.32]) k.pipe([[x, 0.25, z], [x, 1.5, 0]], 0.035, { c: P.wood, len: 4, seg: 6 }); k.cyl(0.04, 0.04, 1.6, 6, { y: 1.5, rz: PI / 2, c: P.wood }); });
    k.ring(9, 3.2, (i) => { if (i !== 0 && i !== 8 && i !== 1) k.box(2.0, 0.09, 0.05, { y: 0.62, c: '#e9e0cc' }); if (i > 1) for (const x of [-0.5, 0, 0.5]) k.box(0.1, 0.5, 0.05, { x, y: 0.26, c: '#e9e0cc' }); }, 0.0);
    k.cyl(0.24, 0.2, 0.3, 10, { x: 0.35, z: 2.3, y: 0.26, c: P.brick }); k.ball(0.32, { x: 0.35, z: 2.3, y: 0.78, c: P.leaf, d: 1 });
    const g = K(); for (const x of [-0.16, 0.16]) g.cyl(0.012, 0.012, 1.0, 4, { x, y: -1.0, c: P.canvas }); g.box(0.42, 0.04, 0.2, { y: -1.02, c: '#e8b04e' });
    return M(k, [{ kit: g, at: [-1.55, 1.5, 2.15], anim: 'swing', speed: 1.6, amp: 0.35, ry: 0.35, always: true }], [-1.35, 3.95 + u, -1.1]);
  },
  medlab: (n = 0) => {
    const u = n * TALL.h, k = K(), red = '#ff6f7d', mint = '#bfe9df'; pad(k, 3.25, { lights: red, sides: 8 });
    k.cyl(2.2, 2.3, 1.7 + u, 20, { x: -0.4, y: 0.3, c: '#f4f7f6', rough: 0.4, metal: 0.1 }); k.torus(2.24, 0.07, { x: -0.4, y: 1.18, c: red, glow: 0.35, seg: 36 }); k.torus(2.24, 0.1, { x: -0.4, y: 2.0 + u, c: P.hull2, seg: 36 });
    k.dome(2.2, { x: -0.4, y: 2.0 + u, s: [1, 0.52, 1], seg: 24, c: mint, rough: 0.12, metal: 0.4, glow: 0.1 }); k.ring(6, 0, () => k.pipe([[0, 3.14 + u, 0], [0, 2.92 + u, 1.1], [0, 2.02 + u, 2.2]], 0.045, { x: -0.4, c: P.hull, len: 8, seg: 6 }));
    // Cruz no alto, visível de qualquer lado.
    for (const ry of [0, PI / 2]) { k.box(0.26, 0.86, 0.14, { x: -0.4, y: 3.25 + u, ry, c: red, glow: 0.75 }); k.box(0.86, 0.26, 0.14, { x: -0.4, y: 3.55 + u, ry, c: red, glow: 0.75 }); }
    k.box(1.7, 1.55, 1.9, { x: 2.0, z: -0.3, y: 0.3, c: P.hull, rough: 0.45 }); k.box(1.8, 0.12, 2.0, { x: 2.0, z: -0.3, y: 1.85, c: P.hull2 }); k.box(0.5, 0.3, 1.2, { x: 2.0, z: -0.3, y: 1.97, c: P.panel, metal: 0.4 }); vents(k, 2.86, 0.7, -0.3, PI / 2, 5);
    k.at(-0.4, 0, 2.22, 0, () => { k.box(1.35, 1.65, 0.3, { y: 0.28, c: P.hull2 }); for (const x of [-0.29, 0.29]) k.box(0.54, 1.4, 0.36, { x, y: 0.3, c: '#9fd9e6', rough: 0.08, metal: 0.4, glow: 0.12 }); k.box(1.55, 0.1, 0.9, { y: 1.95, z: 0.32, c: red, rough: 0.6 }); });
    for (const a of [-1.15, -0.72, 0.72, 1.15, 2.2, 2.75, 3.5, 4.1]) k.at(-0.4 + Math.sin(a) * 2.22, 0, Math.cos(a) * 2.22, a, () => win(k, 0.66, 0.5, { y: 1.35 }));
    for (let f = 1; f <= n; f++) { const y = f * TALL.h; k.torus(2.27, 0.09, { x: -0.4, y: 0.2 + y, c: P.hull2, seg: 36 }); k.torus(2.25, 0.06, { x: -0.4, y: 1.18 + y - 0.35, c: mint, glow: 0.3, seg: 36 }); for (const a of [-1.8, -1.15, -0.55, 0, 0.55, 1.15, 1.8, 2.4, 3.1, 3.8]) k.at(-0.4 + Math.sin(a) * 2.24, 0, Math.cos(a) * 2.24, a, () => win(k, 0.72, 0.62, { y: 1.05 + y })); }
    if (n) { k.box(0.95, u + 1.7, 0.95, { x: 1.95, z: -1.3, y: 0.3, c: '#9fd9e6', rough: 0.08, metal: 0.4 }); k.box(1.05, 0.12, 1.05, { x: 1.95, z: -1.3, y: 2.0 + u, c: P.hull2 }); for (const [x, z] of [[1.45, -0.8], [2.45, -0.8], [1.45, -1.8], [2.45, -1.8]]) k.box(0.08, u + 1.75, 0.08, { x, z, y: 0.3, c: P.hull2 }); k.box(0.7, 0.95, 0.7, { x: 1.95, z: -1.3, y: 0.4 + u * 0.6, c: red, rough: 0.6 }); }
    // Reservatórios de cultura das vacinas.
    [[1.45, '#7fe0c8'], [2.0, '#ffd27a'], [2.55, '#ff9aa6']].forEach(([x, c]) => { k.cyl(0.21, 0.21, 0.85, 14, { x: x as number, z: 1.05, y: 0.42, c: c as string, rough: 0.12, metal: 0.2, glow: 0.4 }); k.cyl(0.24, 0.24, 0.13, 14, { x: x as number, z: 1.05, y: 0.28, c: P.dark }); k.cyl(0.24, 0.24, 0.12, 14, { x: x as number, z: 1.05, y: 1.27, c: P.dark }); }); k.pipe([[1.45, 1.4, 1.05], [2, 1.62, 1.0], [2.55, 1.4, 1.05]], 0.035, { c: P.steel, metal: 0.7 });
    const r = K(); r.torus(0.62, 0.05, { rx: 0, c: P.white, metal: 0.5, seg: 26 }); r.ball(0.1, { x: 0.62, c: red, glow: 0.8, d: 1 }); r.ball(0.1, { x: -0.62, c: mint, glow: 0.8, d: 1 });
    return M(k, [{ kit: r, at: [2.0, 2.95, -0.3], anim: 'spin', speed: 1.1 }], [2.0, 2.3, -0.3]);
  },
  depot: (n = 0) => {
    const u = n * TALL.h, k = K(); pad(k, 2.95, { c: '#8f8577', sides: 4 });
    k.box(4.3, 1.7 + u, 3.1, { y: 0.28, c: P.hull2, rough: 0.7 });
    for (let i = 0; i < 6; i++) k.box(0.12, 1.75 + u, 3.2, { x: -2 + i * 0.8, y: 0.27, c: P.steel, metal: 0.4 });
    k.cyl(1.72, 1.72, 4.45, 14, { rz: PI / 2, y: 1.85 + u, s: [0.62, 1, 1], c: '#c96f4a', rough: 0.75 }); 
    k.box(1.9, 1.5, 0.2, { z: 1.52, y: 0.28, c: P.dark, metal: 0.5 }); for (let i = 0; i < 4; i++) k.box(1.7, 0.09, 0.26, { z: 1.52, y: 0.5 + i * 0.32, c: P.steel, metal: 0.5 });
    k.box(0.5, 0.12, 0.25, { z: 1.62, y: 1.86, c: P.amber, glow: 0.8 });
    for (let f = 1; f <= n; f++) { const y = 0.28 + f * TALL.h; k.box(4.42, 0.14, 3.24, { y: y - 0.16, c: P.dark, metal: 0.4 }); k.box(1.5, 1.2, 0.16, { z: 1.56, y: y + 0.12, c: P.dark, metal: 0.5 }); for (let i = 0; i < 3; i++) k.box(1.34, 0.08, 0.22, { z: 1.56, y: y + 0.3 + i * 0.34, c: P.steel, metal: 0.5 }); k.box(1.7, 0.08, 0.5, { z: 1.8, y: y, c: P.wood2 }); for (const x of [-1.5, 1.5]) win(k, 0.7, 0.42, { x, z: 1.6, y: y + 0.6 }); }
    if (n) { const y = 1.95 + u; k.box(0.2, 0.2, 2.3, { z: 1.7, y: y + 0.5, c: P.amber, metal: 0.4 }); k.pipe([[0, y + 0.5, 1.5], [0, y - 0.15, 1.5]], 0.05, { c: P.amber, len: 2, seg: 5 }); k.cyl(0.02, 0.02, 1.3, 4, { z: 2.7, y: y - 0.8, c: P.dark }); k.box(0.62, 0.55, 0.62, { z: 2.7, y: y - 1.35, c: P.wood, rough: 0.9 }); for (const z of [-0.5, 0.5]) k.box(0.1, 2.1 + u, 0.1, { x: 2.75, z, y: 0.26, c: P.steel, metal: 0.6 }); k.box(0.8, 0.1, 1.2, { x: 2.62, y: 0.3 + u * 0.55, c: P.amber, metal: 0.4 }); k.box(0.6, 0.6, 0.7, { x: 2.62, y: 0.4 + u * 0.55, c: P.wood2 }); k.box(0.3, 0.14, 1.2, { x: 2.7, y: 2.3 + u, c: P.dark }); }
    [[1.7, 2.35, 0.75, P.wood2], [0.95, 2.45, 0.55, P.wood], [-1.8, 2.3, 0.7, P.amber], [-1.1, 2.4, 0.5, P.hull]].forEach(([x, z, s, c], i) => k.box(s as number, s as number, s as number, { x: x as number, z: z as number, y: 0.26, ry: i * 0.4, c: c as string, rough: 0.8 }));
    k.box(0.5, 0.5, 0.5, { x: 1.6, z: 2.35, y: 1.02, ry: 0.3, c: P.wood });
    return M(k);
  },
  workshop: (n = 0) => {
    const u = n * TALL.h, k = K(); pad(k, 3.1, { c: '#8f8577', sides: 6 });
    k.box(3.5, 1.9 + u, 2.5, { z: -0.7, y: 0.28, c: P.brick, rough: 0.9 }); k.box(3.9, 0.18, 3.1, { z: -0.6, y: 2.2 + u, rx: 0.1, c: P.steel, metal: 0.55, rough: 0.55 });
    for (const x of [-1.75, 1.75]) k.box(0.18, 2.1, 0.18, { x, z: 1.6, y: 0.26, c: P.wood }); k.box(3.9, 0.12, 1.7, { z: 1.25, y: 2.25, rx: 0.12, c: P.canvas, rough: 0.95 });
    k.box(2.3, 0.14, 0.8, { z: 1.1, y: 1.0, c: P.wood2 }); for (const x of [-1, 1]) k.box(0.14, 0.75, 0.6, { x, z: 1.1, y: 0.27, c: P.wood });
    k.cyl(0.18, 0.18, 0.3, 10, { x: -0.6, z: 1.1, y: 1.13, c: P.steel, metal: 0.8 }); k.box(0.4, 0.2, 0.26, { x: 0.5, z: 1.1, y: 1.13, c: P.red, rough: 0.5 }); win(k, 1.0, 0.6, { x: -0.8, z: 0.57, y: 1.15 }); win(k, 1.0, 0.6, { x: 0.9, z: 0.57, y: 1.15 });
    stack(k, 1.2, -1.4, 0.3, 3.1 + u, P.brick); for (let f = 1; f <= n; f++) { const y = 0.28 + f * TALL.h; k.box(3.62, 0.14, 2.62, { z: -0.7, y: y - 0.14, c: P.wood2, rough: 0.9 }); for (const x of [-1.15, 0, 1.15]) win(k, 0.85, 0.72, { x, z: 0.57, y: y + 0.5 }); for (const z of [-1.4, -0.3]) for (const s of [-1, 1]) win(k, 0.7, 0.6, { x: s * 1.77, z, y: y + 0.55, ry: PI / 2 }); for (const x of [-0.8, 0.8]) win(k, 0.9, 0.6, { x, z: -1.97, y: y + 0.55 }); k.box(3.4, 0.08, 0.12, { z: 0.62, y: y + 0.36, c: P.steel, metal: 0.5 }); } if (n) { for (const x of [-1.95, -2.3]) k.box(0.06, u + 2.3, 0.06, { x, z: 0.45, y: 0.26, c: P.steel, metal: 0.6 }); for (let i = 0; i < (u + 2.1) / 0.32; i++) k.box(0.35, 0.05, 0.05, { x: -2.12, z: 0.45, y: 0.5 + i * 0.32, c: P.steel, metal: 0.6 }); k.box(0.16, 0.16, 1.6, { x: 0, z: 1.0, y: 2.05 + u, c: P.dark, metal: 0.5 }); k.cyl(0.02, 0.02, 1.1, 4, { x: 0, z: 1.7, y: 1.0 + u, c: P.dark }); k.torus(0.3, 0.07, { x: 0, z: 1.7, y: 0.75 + u, rx: 0, c: P.brass, metal: 0.8, seg: 14 }); } k.box(0.8, 0.7, 0.8, { x: -2.35, z: 0.4, y: 0.26, c: P.wood, ry: 0.3 });
    const g = K(); g.cyl(0.42, 0.42, 0.12, 12, { rx: PI / 2, c: P.brass, metal: 0.8, rough: 0.35 }); g.ring(8, 0.44, () => g.box(0.12, 0.12, 0.12, { c: P.brass, metal: 0.8 })); 
    const g2 = K(); g2.cyl(0.44, 0.44, 0.12, 12, { rx: PI / 2, y: 0, c: P.brass, metal: 0.8, rough: 0.35 }); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; g2.box(0.13, 0.13, 0.12, { x: Math.cos(a) * 0.48, y: Math.sin(a) * 0.48 - 0.065, rz: 0, c: P.brass, metal: 0.8 }); }
    return M(k, [{ kit: g2, at: [0, 1.75, 0.66], anim: 'spinZ', speed: 1.4 }], [1.2, 3.4 + u, -1.4]);
  },
  collector: () => {
    const k = K(); pad(k, 2.0, { c: '#8f8577', sides: 6 });
    k.ring(3, 1.35, () => k.pipe([[0, 0.2, 0], [0, 1.8, -0.1], [0, 3.2, 0.25]], 0.07, { c: P.wood, rough: 0.9 }));
    k.lathe([[0.3, 1.9], [0.75, 2.35], [1.5, 3.3], [1.56, 3.32], [0.8, 2.3], [0.34, 1.82]], 12, { c: P.canvas, rough: 0.8 }); k.torus(1.55, 0.06, { y: 3.32, seg: 18, c: P.wood2 });
    k.cyl(0.06, 0.06, 1.2, 8, { y: 0.9, c: P.steel, metal: 0.7 }); tank(k, 0, 0, 0.62, 0.8, P.cyan); k.pipe([[0.55, 0.6, 0.2], [1.1, 0.5, 0.6], [1.35, 0.3, 0.9]], 0.06, { c: P.steel, metal: 0.7 });
    return M(k, [], [0, 3, 0]);
  },
  field: () => {
    const k = K(); k.cyl(3.15, 3.2, 1, 6, { y: -0.86, c: P.soil, rough: 1 });
    k.ring(6, 2.74, () => { k.box(3.2, 0.28, 0.16, { y: 0.02, c: P.wood, rough: 0.95 }); }, 0); k.ring(6, 3.16, () => k.box(0.2, 0.5, 0.2, { y: -0.05, c: P.wood2, rough: 0.95 }), PI / 6);
    for (let i = -3; i <= 3; i++) k.box(Math.sqrt(7.8 - (i * 0.72) ** 2) * 1.75, 0.13, 0.34, { z: i * 0.72, y: 0.12, c: '#4a3020', rough: 1 });
    k.cyl(0.045, 0.045, 1.4, 6, { x: 2.6, y: 0.1, c: P.steel, metal: 0.6 }); k.ball(0.12, { x: 2.6, y: 1.55, c: P.amber, glow: 0.8, night: true });
    return M(k);
  },
  lab: (n = 0) => {
    const u = n * TALL.h, k = K(); pad(k, 3.3, { lights: P.teal });
    k.cyl(2.45, 2.65, 1.75 + u, 8, { y: 0.3, ry: PI / 8, c: P.hull, rough: 0.45, metal: 0.15 }); k.cyl(2.72, 2.72, 0.2, 8, { y: 1.98 + u, ry: PI / 8, c: P.dark, metal: 0.4 }); k.cyl(1.75, 2.3, 0.6, 8, { y: 2.18 + u, ry: PI / 8, c: P.hull2, metal: 0.2, rough: 0.5 });
    k.dome(1.45, { y: 2.75 + u, c: P.glass, rough: 0.06, metal: 0.55, glow: 0.12, s: [1, 0.85, 1] }); k.torus(1.48, 0.09, { y: 2.78 + u, c: P.dark, metal: 0.6 });
    k.ring(8, 2.5, (i) => { if (i % 2) win(k, 1.1, 0.55, { y: 1.1 }); else k.box(1.2, 0.1, 0.1, { y: 0.75, c: P.teal, glow: 0.6 }); }); door(k, 2.48, 0);
    k.box(0.9, 0.6, 0.7, { x: -2.3, z: -1.5, y: 0.3, ry: 0.9, c: P.panel, metal: 0.4 }); k.cyl(0.05, 0.05, 1.6, 6, { x: 1.6, z: -1.2, y: 2.1 + u, c: P.steel, metal: 0.7 });
    for (let f = 1; f <= n; f++) { const y = f * TALL.h; k.cyl(2.7, 2.7, 0.14, 8, { y: y + 0.14, ry: PI / 8, c: P.dark, metal: 0.4 }); k.ring(8, 2.47, (i) => { if ((i + f) % 2) win(k, 1.15, 0.62, { y: 0.95 + y }); else { k.box(1.2, 0.1, 0.1, { y: 0.62 + y, c: P.teal, glow: 0.6 }); win(k, 0.5, 0.5, { y: 1.0 + y }); } }); if (f === n) k.at(-2.3, 0, 1.2, -1.1, () => { k.box(1.1, 0.1, 0.9, { y: y + 0.24, c: P.hull2 }); k.cyl(0.07, 0.07, 0.6, 8, { y: y + 0.3, z: 0.15, c: P.dark }); k.cyl(0.13, 0.09, 0.8, 12, { y: y + 0.8, z: 0.15, rx: -0.9, c: P.brass, metal: 0.7 }); }); }
    const d = K(); d.dome(0.75, { rx: 2.15, c: P.hull, rough: 0.4 }); d.cyl(0.03, 0.03, 0.8, 5, { rx: 0.6, z: 0.18, y: 0.2, c: P.dark }); d.ball(0.08, { z: 0.42, y: 0.55, c: P.amber, glow: 0.9 }); d.cyl(0.09, 0.09, 0.5, 8, { y: -0.6, c: P.dark });
    const h = K(); h.torus(0.62, 0.035, { c: P.teal, glow: 0.9 }); h.torus(0.42, 0.03, { rx: 1.1, c: P.cyan, glow: 0.9 }); h.ball(0.2, { c: P.white, glow: 0.8 });
    return M(k, [{ kit: d, at: [1.6, 4 + u, -1.2], anim: 'spin', speed: 0.35, always: true }, { kit: h, at: [0, 3.25 + u, 0], anim: 'spin', speed: 1.6 }], [0, 4 + u, 0]);
  },
  sawmill: () => {
    const k = K(); pad(k, 3.1, { c: '#8f8577', sides: 6 });
    for (const [x, z] of [[-1.8, -1.2], [1.8, -1.2], [-1.8, 1.2], [1.8, 1.2]]) k.box(0.22, 2.2, 0.22, { x, z, y: 0.27, c: P.wood }); k.box(4.4, 0.14, 1.7, { z: -0.78, y: 2.6, rx: -0.42, c: '#c96f4a', rough: 0.85 }); k.box(4.4, 0.14, 1.7, { z: 0.78, y: 2.6, rx: 0.42, c: '#b9613f', rough: 0.85 }); k.box(4.5, 0.18, 0.24, { y: 2.98, c: P.dark });
    k.box(3.6, 0.55, 0.9, { y: 0.5, c: P.steel, metal: 0.6, rough: 0.5 }); k.box(3.7, 0.08, 1.0, { y: 1.04, c: P.dark, metal: 0.5 });
    for (let i = 0; i < 4; i++) k.cyl(0.2, 0.2, 1.7, 8, { x: -1.95 + (i % 2) * 0.42, z: 2.05, y: 0.5 + Math.floor(i / 2) * 0.34, rz: PI / 2, c: P.wood }); for (let i = 0; i < 5; i++) k.box(1.7, 0.09, 0.32, { x: 1.4, z: 2.05 + (i % 2) * 0.36, y: 0.28 + Math.floor(i / 2) * 0.1, c: P.wood2 });
    k.cyl(0.17, 0.17, 1.4, 8, { x: -0.8, y: 1.26, rz: PI / 2, c: P.wood2 });
    const s = K(); s.cyl(0.62, 0.62, 0.05, 20, { rx: PI / 2, c: P.hull, metal: 0.9, rough: 0.25 }); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; s.box(0.1, 0.1, 0.05, { x: Math.cos(a) * 0.63, y: Math.sin(a) * 0.63 - 0.05, c: P.hull, metal: 0.9 }); }
    return M(k, [{ kit: s, at: [0.3, 1.2, 0], anim: 'spinZ', speed: 9 }], [0.3, 1.5, 0.3]);
  },
  drill: () => {
    const k = K(); pad(k, 2.2, { c: '#7d756a', sides: 6 });
    k.ring(4, 1.45, () => k.pipe([[0, 0.2, 0.15], [0, 2, -0.45], [0, 3.8, -1.05]], 0.1, { c: P.amber, metal: 0.4, rough: 0.5 }), PI / 4); for (const y of [1.25, 2.4]) k.torus(1.55 - y * 0.32, 0.055, { y, seg: 4, rz: 0, ry: 0, c: P.amber, metal: 0.4 });
    k.box(0.95, 0.85, 0.95, { y: 3.5, c: P.dark, metal: 0.6, rough: 0.45 }); k.box(0.5, 0.14, 1, { y: 4.3, c: P.amber }); k.ball(0.1, { y: 4.55, c: P.red, glow: 0.9 });
    k.box(1.1, 0.9, 0.9, { x: 1.55, z: -0.7, y: 0.27, ry: 0.4, c: P.steel, metal: 0.55 }); vents(k, 1.75, 0.45, -0.2, 0.4, 3); k.pipe([[1.3, 0.9, -0.5], [0.9, 1.8, -0.3], [0.35, 3.6, 0]], 0.06, { c: P.dark }); k.box(1.0, 0.55, 1.1, { x: -1.5, z: 0.9, y: 0.27, c: '#7a5444', rough: 0.9 }); k.cyl(0.75, 0.85, 0.2, 12, { y: 0.28, c: P.dark, metal: 0.5 });
    const d = K(); d.cyl(0.14, 0.14, 3, 8, { y: 0, c: P.steel, metal: 0.9, rough: 0.25 }); for (let i = 0; i < 9; i++) d.box(0.62 - i * 0.02, 0.07, 0.2, { y: 0.15 + i * 0.22, ry: i * 0.85, rx: 0.3, c: P.hull2, metal: 0.85, rough: 0.3 }); 
    return M(k, [{ kit: d, at: [0, 0.3, 0], anim: 'pump', speed: 5, amp: 0.32 }], [0, 0.5, 0.6]);
  },
  smelter: () => {
    const k = K(); pad(k, 3.25, { c: '#7d756a' });
    k.lathe([[0, 0.3], [1.65, 0.3], [1.75, 1.6], [1.35, 2.6], [0.95, 3.2], [0.9, 4.3], [1.05, 4.5], [0.75, 4.5], [0.7, 3.8]], 14, { c: P.brick, rough: 0.92 }); for (const [y, r] of [[0.9, 1.75], [1.75, 1.75], [2.7, 1.33], [3.6, 0.95]]) k.torus(r, 0.075, { y, seg: 22, c: P.dark, metal: 0.7 });
    k.box(1.2, 1.0, 0.6, { z: 1.6, y: 0.35, c: P.dark, metal: 0.4 }); k.box(0.8, 0.62, 0.66, { z: 1.62, y: 0.45, c: '#ff7a2a', glow: 0.99 }); k.box(0.5, 0.1, 1.5, { z: 2.4, y: 0.36, rx: 0.06, c: '#ff8f3a', glow: 0.85 }); k.box(0.75, 0.16, 1.6, { z: 2.4, y: 0.24, rx: 0.06, c: P.dark });
    k.cyl(0.62, 0.62, 0.1, 14, { y: 4.36, c: '#ff8a3a', glow: 0.95 }); k.box(1.4, 1.5, 1.3, { x: -2.05, z: -0.9, y: 0.3, c: P.steel, metal: 0.5 }); k.pipe([[-2, 1.7, -0.9], [-1.9, 2.6, -0.8], [-1.0, 3.1, -0.3]], 0.2, { c: P.copper, metal: 0.8, rough: 0.35 });
    for (let i = 0; i < 6; i++) k.box(0.7, 0.16, 0.3, { x: 2.1, z: 0.9 + (i % 3) * 0.34, y: 0.3 + Math.floor(i / 3) * 0.17, c: P.hull2, metal: 0.8, rough: 0.35 }); k.ball(0.5, { d: 0, x: 2.1, z: -1, y: 0.4, c: '#222026' }); k.ball(0.4, { d: 0, x: 2.4, z: -0.4, y: 0.35, c: '#2c2a2c' });
    return M(k, [], [0, 4.6, 0]);
  },
  factory: () => {
    const k = K(); pad(k, 3.65, { sides: 4, c: '#8b8a84', lights: P.amber });
    k.box(4.9, 2.1, 3.4, { y: 0.3, c: P.hull2, rough: 0.55, metal: 0.2 }); for (let i = 0; i < 3; i++) { k.box(1.55, 0.75, 3.3, { x: -1.6 + i * 1.6, y: 2.35, rz: 0, c: P.dark, metal: 0.4 }); k.box(0.12, 0.62, 3.0, { x: -0.86 + i * 1.6, y: 2.42, c: '#ffd9a0', glow: 0.8, night: true }); k.box(1.7, 0.1, 3.4, { x: -1.62 + i * 1.6, y: 2.95, rz: -0.24, c: P.steel, metal: 0.6 }); }
    k.box(5.0, 0.16, 3.5, { y: 0.95, c: P.amber, rough: 0.6 }); k.box(1.5, 1.4, 0.2, { x: 1.4, z: 1.72, y: 0.3, c: P.dark }); vents(k, -1.2, 1.35, 1.74, 0, 4); win(k, 1.2, 0.5, { x: -1.3, z: 1.72, y: 1.7 }); win(k, 1.2, 0.5, { x: 0.4, z: 1.72, y: 1.7 });
    stack(k, -2.0, -1.1, 0.3, 4.1, P.steel); stack(k, -1.2, -1.2, 0.24, 3.7, P.steel); k.pipe([[2.4, 0.7, -1], [2.95, 0.8, -0.6], [2.95, 0.8, 0.8], [2.45, 0.7, 1.1]], 0.15, { c: P.copper, metal: 0.8, rough: 0.35 });
    k.box(2.3, 0.4, 0.85, { x: 1.4, z: 2.35, y: 0.3, c: P.dark, metal: 0.5 }); k.box(0.36, 0.3, 0.36, { x: 0.8, z: 2.35, y: 0.7, c: P.teal }); k.box(0.36, 0.3, 0.36, { x: 1.9, z: 2.35, y: 0.7, c: P.hull });
    const f = K(); f.cyl(0.6, 0.6, 0.12, 14, { c: P.dark }); for (let i = 0; i < 5; i++) f.box(0.52, 0.05, 0.2, { x: Math.cos(i * 1.257) * 0.3, z: Math.sin(i * 1.257) * 0.3, ry: -i * 1.257, y: 0.13, rx: 0.4, c: P.hull, metal: 0.6 });
    return M(k, [{ kit: f, at: [2.0, 3.32, -1.0], anim: 'spin', speed: 5 }], [-2.0, 4.4, -1.1]);
  },
  refinery: () => {
    const k = K(); pad(k, 3.3, { c: '#7d756a' });
    const col = (x: number, z: number, r: number, h: number) => { k.cyl(r, r, h, 14, { x, z, y: 0.3, c: P.hull2, metal: 0.6, rough: 0.35 }); k.dome(r, { x, z, y: 0.3 + h, s: [1, 0.6, 1], c: P.hull2, metal: 0.6, rough: 0.35 }); for (let y = 0.9; y < h; y += 0.95) k.torus(r * 1.06, 0.06, { x, z, y, seg: 16, c: P.dark, metal: 0.6 }); };
    col(-0.9, -0.9, 0.62, 4.1); col(0.55, -1.25, 0.48, 3.2); col(1.65, -0.5, 0.42, 2.4); tank(k, -1.55, 1.05, 0.85, 1.05, '#e58fb5'); tank(k, 0.55, 1.35, 0.72, 0.85, P.hull);
    k.pipe([[-0.9, 4.6, -0.9], [-0.2, 4.9, -1], [0.5, 4.4, -1.2], [0.55, 3.6, -1.25]], 0.09, { c: P.copper, metal: 0.8, rough: 0.3 }); k.pipe([[0.55, 1.6, -1.25], [1.3, 1.8, -0.9], [1.65, 1.3, -0.5]], 0.09, { c: P.copper, metal: 0.8 }); k.pipe([[-1.5, 1.7, 1.05], [-1.1, 2.4, 0.3], [-0.9, 2.0, -0.4]], 0.09, { c: P.amber, metal: 0.4 }); k.pipe([[0.55, 1.4, 1.35], [1.5, 1.6, 0.9], [1.65, 1, -0.1]], 0.08, { c: P.amber, metal: 0.4 });
    k.cyl(0.07, 0.09, 4.6, 8, { x: 2.3, z: 1.0, y: 0.3, c: P.steel, metal: 0.7 }); k.cone(0.16, 0.5, 8, { x: 2.3, z: 1.0, y: 4.95, c: '#ff9a4a', glow: 0.99 }); k.box(0.9, 0.8, 0.6, { x: -2.5, z: -0.5, y: 0.3, ry: 0.9, c: P.panel, metal: 0.4 }); k.box(0.5, 0.2, 0.1, { x: -2.25, z: -0.3, y: 0.75, ry: 0.9, c: P.teal, glow: 0.8 });
    return M(k, [], [-0.9, 4.8, -0.9]);
  },
  batteryPlant: () => {
    const k = K(); pad(k, 3.1, { lights: P.amber }); k.box(3.8, 1.6, 2.6, { y: 0.3, c: P.dark, metal: 0.4, rough: 0.5 }); k.box(4.0, 0.2, 2.8, { y: 1.85, c: P.panel, metal: 0.4 });
    for (let i = 0; i < 4; i++) { const x = -1.4 + i * 0.93; k.cyl(0.34, 0.34, 1.15, 14, { x, y: 2.05, c: P.hull, rough: 0.35, metal: 0.3 }); k.cyl(0.36, 0.36, 0.28, 14, { x, y: 2.35, c: P.amber, glow: 0.7 }); k.cyl(0.13, 0.13, 0.16, 10, { x, y: 3.2, c: P.copper, metal: 0.9 }); k.box(0.62, 0.95, 0.1, { x, z: 1.32, y: 0.55, c: P.panel, metal: 0.4 }); k.box(0.4, 0.1, 0.12, { x, z: 1.34, y: 1.2, c: i % 2 ? P.green : P.amber, glow: 0.9 }); }
    k.pipe([[-1.4, 3.35, 0], [-0.4, 3.5, 0], [0.5, 3.5, 0], [1.4, 3.35, 0]], 0.05, { c: P.copper, metal: 0.9 }); door(k, 1.35, PI, P.steel);
    return M(k, [], [0, 3.3, 0]);
  },
  powerPlant: () => {
    const k = K(); pad(k, 3.9, { c: '#7d756a', lights: P.red });
    k.lathe([[0, 0.3], [1.9, 0.3], [1.35, 2.2], [1.25, 3.4], [1.6, 5.1], [1.45, 5.1], [1.1, 3.4]], 18, { x: -1.1, z: -0.8, c: P.hull2, rough: 0.8 }); k.torus(1.55, 0.09, { x: -1.1, z: -0.8, y: 5.1, c: P.red, rough: 0.5 }); k.cyl(1.2, 1.2, 0.05, 16, { x: -1.1, z: -0.8, y: 3.9, c: '#ff8a4a', glow: 0.5 });
    k.cyl(1.0, 1.0, 3.2, 16, { x: 1.5, z: 0.9, y: 1.3, rx: PI / 2, ry: 0, c: P.steel, metal: 0.7, rough: 0.35 }); for (const z of [-0.3, 0.7, 1.7]) k.torus(1.05, 0.09, { x: 1.5, z: z + 0.2, y: 1.3, rx: 0, c: P.copper, metal: 0.8 }); k.box(1.9, 0.6, 2.9, { x: 1.5, z: 0.9, y: 0.28, c: P.dark, metal: 0.4 });
    k.pipe([[0.4, 0.9, -1], [1.1, 1.1, -1.3], [1.5, 1.3, -0.7]], 0.3, { c: P.copper, metal: 0.8, rough: 0.35 }); k.cyl(0.55, 0.65, 0.5, 12, { x: -0.6, z: 2.3, y: 0.2, c: P.dark, metal: 0.5 }); k.cyl(0.42, 0.42, 0.1, 12, { x: -0.6, z: 2.3, y: 0.68, c: '#ff6a2a', glow: 0.99 }); k.box(1.2, 1.4, 0.7, { x: -2.6, z: 1.6, y: 0.3, ry: 0.7, c: P.panel, metal: 0.4 }); k.box(0.7, 0.14, 0.1, { x: -2.35, z: 1.85, y: 1.2, ry: 0.7, c: P.amber, glow: 0.9 });
    const f = K(); f.cyl(0.2, 0.2, 0.3, 10, { rx: PI / 2, c: P.dark }); for (let i = 0; i < 8; i++) f.box(0.85, 0.2, 0.05, { x: Math.cos(i * 0.785) * 0.45, y: Math.sin(i * 0.785) * 0.45 - 0.1, rz: 0, c: P.hull, metal: 0.8 });
    return M(k, [{ kit: f, at: [1.5, 1.3, 2.62], anim: 'spinZ', speed: 7 }], [-1.1, 5.2, -0.8]);
  },
  purifier: () => {
    const k = K(); pad(k, 3.1, { lights: P.cyan });
    k.cyl(1.35, 1.45, 0.8, 18, { x: -1.15, z: 0.5, y: 0.3, c: P.hull, rough: 0.5 }); k.cyl(1.15, 1.15, 0.06, 18, { x: -1.15, z: 0.5, y: 1.06, c: '#6b6a35', rough: 0.08, metal: 0.3 }); k.torus(1.28, 0.1, { x: -1.15, z: 0.5, y: 1.1, c: P.dark, metal: 0.5 });
    for (let i = 0; i < 3; i++) { const x = 0.35 + i * 0.78, z = -1.25 + i * 0.3; k.cyl(0.33, 0.33, 2.3, 14, { x, z, y: 0.5, c: ['#8a8a42', '#58a59a', '#4cc8ff'][i], rough: 0.06, metal: 0.3, glow: 0.18 + i * 0.16 }); for (const y of [0.35, 2.75]) k.cyl(0.4, 0.4, 0.26, 14, { x, z, y, c: P.dark, metal: 0.6 }); if (i < 2) k.pipe([[x, 3.0, z], [x + 0.39, 3.3, z + 0.15], [x + 0.78, 3.0, z + 0.3]], 0.08, { c: P.steel, metal: 0.8 }); }
    tank(k, 1.5, 1.15, 0.85, 1.2, '#4cc8ff', P.hull); k.pipe([[-0.2, 0.9, 0], [0.2, 0.8, -0.7], [0.35, 0.8, -1.2]], 0.12, { c: P.steel, metal: 0.7 }); k.pipe([[1.9, 0.9, -0.6], [2.1, 1.1, 0.2], [1.7, 1.2, 0.7]], 0.12, { c: P.cyan, metal: 0.4 }); k.box(0.7, 0.9, 0.5, { x: -0.2, z: 2.1, y: 0.3, c: P.panel }); k.box(0.45, 0.2, 0.1, { x: -0.2, z: 2.36, y: 0.85, c: P.cyan, glow: 0.9 });
    const a = K(); a.box(2.3, 0.1, 0.16, { c: P.steel, metal: 0.7 }); a.cyl(0.14, 0.14, 0.5, 10, { c: P.dark }); a.box(0.1, 0.4, 0.3, { x: 1, y: -0.25, c: P.hull2 }); a.box(0.1, 0.4, 0.3, { x: -1, y: -0.25, c: P.hull2 });
    return M(k, [{ kit: a, at: [-1.15, 1.25, 0.5], anim: 'spin', speed: 0.9 }], [1.5, 2, 1.15]);
  },
  airPurifier: () => {
    const k = K(); pad(k, 3.1, { lights: P.teal });
    k.lathe([[0, 0.3], [2.2, 0.3], [2.3, 0.8], [1.5, 1.7], [1.05, 2.8], [1.1, 4.2], [1.75, 6.2], [1.85, 6.8], [1.6, 6.8], [1.4, 6.1], [0.9, 4.2], [0.8, 3]], 20, { c: P.hull, rough: 0.4, metal: 0.15 });
    for (const [y, r] of [[1.0, 2.1], [2.9, 1.08], [4.3, 1.14]]) k.torus(r, 0.09, { y, seg: 26, c: P.teal, glow: 0.75 }); k.torus(1.85, 0.12, { y: 6.78, seg: 28, c: P.dark, metal: 0.5 });
    k.ring(8, 1.98, () => { k.box(0.95, 0.7, 0.36, { y: 0.42, c: P.dark, metal: 0.4 }); for (let i = 0; i < 3; i++) k.box(0.8, 0.07, 0.42, { y: 0.52 + i * 0.19, rx: 0.4, c: P.panel, metal: 0.4 }); });
    k.ring(4, 1.25, () => k.box(0.2, 2.6, 0.5, { y: 2.6, rx: -0.02, c: P.hull2, metal: 0.3 }), PI / 4); k.cyl(1.42, 1.42, 0.08, 20, { y: 6.05, c: P.teal, glow: 0.5 });
    const f = K(); f.cyl(0.24, 0.3, 0.32, 12, { c: P.dark, metal: 0.6 }); for (let i = 0; i < 7; i++) f.box(1.05, 0.06, 0.36, { x: Math.cos(i * 0.8976) * 0.72, z: Math.sin(i * 0.8976) * 0.72, ry: -i * 0.8976, rx: 0.5, y: 0.14, c: P.hull, metal: 0.4 });
    return M(k, [{ kit: f, at: [0, 6.25, 0], anim: 'spin', speed: 5 }], [0, 6.9, 0]);
  },
  o2gen: () => {
    const k = K(); pad(k, 3.1, { lights: P.cyan }); k.cyl(1.0, 1.2, 0.9, 16, { y: 0.3, c: P.dark, metal: 0.5 });
    k.cyl(0.72, 0.72, 3.0, 18, { y: 1.15, c: '#8fe6ff', rough: 0.05, metal: 0.35, glow: 0.35 }); k.cyl(0.9, 0.9, 0.3, 18, { y: 4.1, c: P.hull, metal: 0.3 }); k.dome(0.85, { y: 4.38, s: [1, 0.7, 1], c: P.hull, rough: 0.35 }); k.ring(6, 0.8, () => k.box(0.1, 3, 0.1, { y: 1.15, c: P.hull, metal: 0.4 }));
    k.ring(3, 2.0, () => { k.ball(0.72, { y: 1.35, c: P.hull, rough: 0.3, metal: 0.25 }); k.cyl(0.3, 0.42, 0.6, 10, { y: 0.28, c: P.dark }); k.torus(0.74, 0.05, { y: 1.35, c: P.cyan, glow: 0.8 }); k.pipe([[0, 1.9, -0.2], [0, 2.5, -0.8], [0, 2.3, -1.3]], 0.1, { c: P.steel, metal: 0.8 }); }, PI / 3);
    const b = K(); b.ball(0.11, { x: 0.3, c: P.white, glow: 0.9 }); b.ball(0.08, { x: -0.25, z: 0.2, y: 0.5, c: P.white, glow: 0.9 }); b.ball(0.13, { x: -0.1, z: -0.3, y: 1, c: P.white, glow: 0.9 }); b.torus(0.8, 0.05, { y: 0.5, c: P.teal, glow: 0.9 });
    return M(k, [{ kit: b, at: [0, 2, 0], anim: 'bob', speed: 1.4, amp: 0.8 }], [0, 5, 0]);
  },
  soilStation: () => {
    const k = K(); pad(k, 2.9, { lights: P.green }); k.cyl(1.2, 1.5, 1.2, 8, { y: 0.3, c: P.hull, rough: 0.45 }); k.dome(1.05, { y: 1.48, c: P.glass, rough: 0.06, metal: 0.45, glow: 0.12 }); k.ball(0.55, { d: 1, y: 1.65, c: P.leaf, rough: 0.9 }); k.ball(0.3, { d: 1, x: 0.4, z: 0.2, y: 1.55, c: '#86b14a', rough: 0.9 }); k.torus(1.1, 0.09, { y: 1.5, c: P.dark, metal: 0.5 });
    k.ring(4, 2.05, () => { k.cyl(0.24, 0.32, 1.0, 10, { y: 0.3, c: P.dark, metal: 0.5 }); k.cyl(0.12, 0.05, 0.9, 8, { y: -0.3, c: P.steel, metal: 0.8 }); k.ball(0.2, { y: 1.42, c: P.green, glow: 0.7 }); k.pipe([[0, 1.0, -0.2], [0, 1.3, -0.6], [0, 1.0, -0.95]], 0.08, { c: P.steel, metal: 0.8 }); }, PI / 4);
    const a = K(); a.cyl(0.12, 0.12, 0.9, 8, { c: P.dark }); for (const s of [0, PI]) a.at(0, 0, 0, s, () => { a.box(0.1, 0.1, 2.6, { z: 1.3, y: 0.8, c: P.steel, metal: 0.7 }); for (const z of [0.9, 1.7, 2.5]) a.cone(0.1, 0.22, 8, { z, y: 0.56, c: P.cyan, glow: 0.5 }); });
    return M(k, [{ kit: a, at: [0, 2.45, 0], anim: 'spin', speed: 0.7 }], [0, 3, 0]);
  },
  composter: () => {
    const k = K(); pad(k, 1.9, { c: '#8f8577', sides: 6 }); for (const x of [-0.8, 0.8]) { for (const s of [-1, 1]) k.box(0.14, 1.5, 0.14, { x, z: s * 0.42, y: 0.26, rx: -s * 0.3, c: P.wood }); }
    k.box(0.7, 0.45, 0.6, { x: -1.0, z: 1.05, y: 0.26, c: P.wood2 }); k.dome(0.32, { x: -1.0, z: 1.05, y: 0.66, c: P.soil, rough: 1 }); k.ball(0.28, { d: 1, x: 1.0, z: 1.0, y: 0.35, c: '#86803a', rough: 1 });
    const d = K(); d.cyl(0.68, 0.68, 1.4, 10, { rz: PI / 2, c: P.leaf, rough: 0.7 }); for (const x of [-0.6, 0, 0.6]) d.cyl(0.71, 0.71, 0.09, 10, { rz: PI / 2, x, c: P.dark, metal: 0.4 }); d.box(0.6, 0.1, 0.5, { y: 0.62, c: P.dark });
    return M(k, [{ kit: d, at: [0, 1.3, 0], anim: 'spinX', speed: 0.6 }], [0, 1.9, 0]);
  },
  greenhouse: (n = 0) => {
    const u = n * TALL.h, k = K(); pad(k, 3.3, { c: '#8f8577', sides: 8 }); k.box(3.4, 0.5, 4.5, { y: 0.28, c: P.hull, rough: 0.6 });
    k.add(new Kit().cyl(1.62, 1.62, 4.3, 18, { rx: PI / 2 }).geo(), { y: 0.75 + u, s: [1, 1.15, 1], c: '#bff0ea', rough: 0.05, metal: 0.5, glow: 0.1 }); for (let i = 0; i < 6; i++) k.add(new Kit().torus(1.66, 0.055, { rx: 0, seg: 22 }).geo(), { z: -2.1 + i * 0.84, y: 0.75 + u, s: [1, 1.15, 1], c: P.hull, metal: 0.4 }); for (let f = 0; f < n; f++) { const y = 0.78 + f * TALL.h; k.box(3.1, TALL.h - 0.14, 4.2, { y, c: '#bff0ea', rough: 0.05, metal: 0.5, glow: 0.1 }); k.box(3.4, 0.14, 4.5, { y: y + TALL.h - 0.14, c: P.hull, rough: 0.6 }); for (const x of [-1.6, 1.6]) { for (let i = 0; i < 6; i++) k.box(0.09, TALL.h - 0.1, 0.09, { x, z: -2.1 + i * 0.84, y, c: P.hull, metal: 0.4 }); k.box(0.34, 0.2, 4.1, { x: x * 1.09, y: y + 0.12, c: P.wood2 }); for (let i = 0; i < 6; i++) k.ball(0.27, { d: 1, x: x * 1.1, z: -1.85 + i * 0.74, y: y + 0.46, c: (i + f) % 2 ? P.leaf : '#9cc25a', rough: 0.9 }); } for (const x of [-0.8, 0.8]) k.ball(0.3, { d: 1, x, z: 2.2, y: y + 0.9 + (f ? 0 : 0.5), c: P.leaf, rough: 0.9 }); } k.box(0.09, 0.09, 4.4, { y: 2.58 + u, c: P.hull });
    k.box(0.95, 1.6, 0.16, { z: 2.24, y: 0.35, c: P.dark, metal: 0.4 }); for (let i = 0; i < 5; i++) for (const x of [-1.55, 1.55]) k.ball(0.34, { d: 1, x, z: -1.8 + i * 0.9, y: 0.95, c: i % 2 ? P.leaf : '#86b14a', rough: 0.9 }); tank(k, -2.5, -0.6, 0.42, 0.9, P.cyan); k.pipe([[-2.4, 0.9, -0.3], [-2.1, 0.7, 0.2], [-1.7, 0.6, 0.3]], 0.06, { c: P.steel });
    return M(k, [], [0, 3, 0]);
  },
  reforest: () => {
    const k = K(); pad(k, 3.3, { lights: P.green }); k.cyl(1.9, 2.1, 1.3, 8, { y: 0.3, c: P.hull, rough: 0.45 }); k.cyl(2.45, 2.2, 0.28, 8, { y: 1.6, c: P.dark, metal: 0.45 }); k.cyl(2.3, 2.3, 0.05, 8, { y: 1.88, c: P.leaf, rough: 0.9 }); k.torus(1.7, 0.05, { y: 1.95, c: P.green, glow: 0.85 }); k.box(1.1, 0.03, 0.22, { y: 1.93, c: P.white }); k.box(0.22, 0.03, 1.1, { y: 1.94, c: P.white });
    k.ring(4, 2.35, (i) => { k.cyl(0.5, 0.42, 0.55, 10, { y: 0.28, c: P.dark }); if (i % 2) { k.cone(0.45, 1.2, 8, { y: 0.8, c: '#2f6b34', rough: 0.9 }); k.cone(0.34, 0.9, 8, { y: 1.4, c: '#3c7a3c', rough: 0.9 }); } else k.ball(0.5, { d: 1, y: 1.15, c: P.leaf, rough: 0.9 }); }, PI / 4); door(k, 1.98, 0); k.cyl(0.05, 0.05, 1.9, 6, { x: 1.7, z: -1.2, y: 1.9, c: P.steel }); k.ball(0.1, { x: 1.7, z: -1.2, y: 3.85, c: P.green, glow: 0.95 });
    const d = K(); d.box(0.55, 0.2, 0.55, { c: P.hull }); d.ball(0.14, { y: -0.02, c: P.green, glow: 0.9 }); for (const [x, z] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) { d.cyl(0.24, 0.24, 0.04, 12, { x, z, y: 0.16, c: P.dark }); } d.box(1.2, 0.05, 0.08, { ry: PI / 4, y: 0.1, c: P.steel }); d.box(1.2, 0.05, 0.08, { ry: -PI / 4, y: 0.1, c: P.steel });
    return M(k, [{ kit: d, at: [0, 3.5, 0], anim: 'swing', speed: 0.55, amp: 9 }], [0, 3, 0]);
  },
  tempControl: () => {
    const k = K(); pad(k, 2.9, { lights: P.cyan }); k.cyl(1.1, 1.35, 0.9, 12, { y: 0.3, c: P.dark, metal: 0.4 }); k.cyl(0.55, 0.65, 3.9, 14, { y: 1.1, c: P.hull, rough: 0.35, metal: 0.3 });
    for (let i = 0; i < 6; i++) k.cyl(1.55 - i * 0.05, 1.55 - i * 0.05, 0.09, 20, { y: 1.6 + i * 0.52, c: i % 2 ? P.hull2 : P.cyan, metal: 0.6, rough: 0.25, glow: i % 2 ? 0 : 0.35 }); k.ball(0.62, { y: 5.1, c: P.cyan, glow: 0.7, rough: 0.1 }); k.ring(3, 2.0, () => { tank(k, 0, 0, 0.5, 0.85, P.hull, P.cyan); k.pipe([[0, 1.2, -0.3], [0, 1.6, -0.8], [0, 1.3, -1.2]], 0.1, { c: P.cyan, metal: 0.5 }); });
    const r = K(); r.torus(1.1, 0.07, { c: P.cyan, glow: 0.9 }); r.ring(3, 1.1, () => r.box(0.2, 0.2, 0.2, { y: -0.1, c: P.hull }));
    return M(k, [{ kit: r, at: [0, 5.1, 0], anim: 'spin', speed: 1.1 }], [0, 5.4, 0]);
  },
  carbon: () => {
    const k = K(); pad(k, 3.3, { c: '#7d756a' }); k.box(4.4, 0.6, 1.5, { z: -0.6, y: 0.3, c: P.dark, metal: 0.4 });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = -1.45 + i * 1.45, y = 0.9 + j * 1.45; k.box(1.38, 1.38, 1.2, { x, z: -0.6, y, c: P.hull2, rough: 0.5 }); k.cyl(0.56, 0.56, 0.1, 18, { x, z: 0.02, y: y + 0.69, rx: PI / 2, c: P.darker }); }
    tank(k, -1.5, 1.6, 0.7, 1.0, P.hull); k.cone(0.7, 0.8, 12, { x: 1.2, z: 1.7, y: 0.28, c: '#1d1c20', rough: 0.6 }); k.pipe([[-0.8, 1.2, 1.5], [0, 1.6, 1.3], [0.9, 1.7, 1.5], [1.2, 1.5, 1.7]], 0.12, { c: P.copper, metal: 0.8 }); stack(k, 2.1, -1.4, 0.24, 4.6, P.steel);
    const fan = () => { const f = K(); f.cyl(0.12, 0.12, 0.16, 10, { rx: PI / 2, c: P.amber }); for (let i = 0; i < 4; i++) f.box(0.42, 0.15, 0.04, { x: Math.cos(i * 1.571) * 0.28, y: Math.sin(i * 1.571) * 0.28 - 0.07, rz: 0, c: P.hull, metal: 0.4 }); return f; };
    return M(k, [0, 1, 2, 3, 4, 5].map((n) => ({ kit: fan(), at: [-1.45 + (n % 3) * 1.45, 1.59 + Math.floor(n / 3) * 1.45, 0.12] as [number, number, number], anim: 'spinZ' as Anim, speed: 7 + (n % 3) })), [2.1, 4.8, -1.4]);
  },
  condenser: () => {
    const k = K(); pad(k, 3.3, { lights: P.cyan }); k.ring(4, 1.75, () => { k.box(1.7, 3.2, 0.18, { y: 0.9, rx: -0.2, c: '#9fc4d0', metal: 0.7, rough: 0.2 }); for (let i = 0; i < 6; i++) k.box(1.75, 0.05, 0.3, { y: 1.1 + i * 0.5, z: 0.32 - i * 0.1, c: P.hull, metal: 0.5 }); k.box(1.85, 0.2, 0.3, { y: 4.05, z: -0.35, c: P.dark }); }, PI / 4);
    k.cyl(0.8, 1.0, 4.6, 14, { y: 0.3, c: P.hull, rough: 0.4 }); k.lathe([[0.9, 4.9], [1.45, 5.5], [1.4, 5.55], [0.82, 4.95]], 18, { c: P.cyan, glow: 0.45 }); tank(k, 2.4, 0, 0.55, 0.8, P.cyan); tank(k, -2.4, 0, 0.55, 0.8, P.cyan); k.pipe([[2.2, 1.1, 0], [1.6, 0.9, 0], [0.9, 0.9, 0]], 0.1, { c: P.steel, metal: 0.8 });
    const f = K(); for (let i = 0; i < 5; i++) f.box(0.8, 0.05, 0.28, { x: Math.cos(i * 1.257) * 0.5, z: Math.sin(i * 1.257) * 0.5, ry: -i * 1.257, rx: 0.45, c: P.hull }); f.ball(0.2, { c: P.dark });
    return M(k, [{ kit: f, at: [0, 5.2, 0], anim: 'spin', speed: 3.4 }], [0, 5.6, 0]);
  },
  tank: () => { const k = K(); pad(k, 2.1, { c: '#8f8577' }); tank(k, 0, 0, 1.6, 2.1, P.hull, P.cyan); k.box(0.2, 1.5, 0.1, { z: 1.62, y: 0.6, c: P.cyan, glow: 0.7 }); k.box(0.08, 2.3, 0.08, { x: 1.62, z: 0.35, y: 0.3, c: P.steel }); k.box(0.08, 2.3, 0.08, { x: 1.62, z: -0.05, y: 0.3, c: P.steel }); for (let i = 0; i < 6; i++) k.box(0.07, 0.06, 0.4, { x: 1.62, z: 0.15, y: 0.5 + i * 0.36, c: P.steel }); k.cyl(0.25, 0.25, 0.3, 10, { y: 3.05, c: P.dark }); return M(k); },
  magGen: () => {
    const k = K(); pad(k, 4.3, { lights: P.violet, sides: 12 }); k.cyl(2.3, 2.6, 0.7, 24, { y: 0.3, c: P.hull, rough: 0.35, metal: 0.3 }); k.torus(2.35, 0.12, { y: 1.0, c: P.violet, glow: 0.85, seg: 34 });
    k.lathe([[0, 1], [1.05, 1], [0.75, 1.9], [0.62, 3.6], [0.85, 4.8], [1.0, 5.2], [0, 5.3]], 18, { c: P.hull, rough: 0.3, metal: 0.35 }); k.ring(6, 0.72, () => k.box(0.16, 2.7, 0.16, { y: 1.7, c: P.violet, glow: 0.7 }));
    k.ring(4, 3.1, () => { k.cyl(0.62, 0.75, 0.6, 14, { y: 0.28, c: P.dark, metal: 0.5 }); k.cyl(0.4, 0.45, 1.5, 12, { y: 0.8, c: P.hull, metal: 0.3, rough: 0.35 }); k.lathe([[0.3, 2.3], [0.85, 2.75], [0.9, 2.85], [0.3, 2.5]], 14, { c: P.hull2, metal: 0.5 }); k.torus(0.62, 0.06, { y: 2.62, c: P.violet, glow: 0.8, seg: 18 }); k.cyl(0.3, 0.3, 1.5, 12, { z: -0.75, y: 1.2, rx: PI / 2, c: P.copper, metal: 0.85, rough: 0.3 }); }, PI / 4);
    const ring = (r: number, t: number) => { const a = K(); a.torus(r, t, { c: P.hull, metal: 0.5, rough: 0.25, seg: 34 }); a.torus(r * 0.93, t * 0.45, { c: P.violet, glow: 0.99, seg: 34 }); a.ring(4, r, () => a.box(0.35, 0.3, 0.3, { y: -0.15, c: P.dark, metal: 0.5 })); return a; };
    const core = K(); core.ball(0.62, { c: '#cdbbff', glow: 0.95 });
    return M(k, [{ kit: ring(2.1, 0.14), at: [0, 6.1, 0], anim: 'spin', speed: 1.3 }, { kit: ring(1.45, 0.11), at: [0, 6.1, 0], anim: 'spinX', speed: 1.9 }, { kit: core, at: [0, 6.1, 0], anim: 'pulse', speed: 3 }], [0, 6.1, 0]);
  },
  atmoCore: () => {
    const k = K(); pad(k, 4.3, { lights: P.teal, sides: 12 }); k.cyl(3.0, 3.2, 0.6, 24, { y: 0.3, c: P.dark, metal: 0.4 }); k.ring(6, 2.7, () => { k.pipe([[0, 0.6, 0], [0, 3, 0.35], [0, 5.4, -0.4], [0, 6.8, -1.7]], 0.2, { c: P.hull, rough: 0.35, metal: 0.3 }); k.box(0.5, 0.9, 0.6, { y: 0.6, c: P.hull2 }); });
    k.ball(1.75, { y: 3.4, c: '#8fe9e0', rough: 0.05, metal: 0.4, glow: 0.38 }); k.torus(1.95, 0.12, { y: 3.4, c: P.hull, metal: 0.4, seg: 32 }); k.lathe([[0.9, 6.6], [1.4, 7.7], [1.3, 7.75], [0.7, 6.7]], 20, { c: P.hull, metal: 0.3 }); k.torus(1.36, 0.08, { y: 7.7, c: P.teal, glow: 0.95 }); k.cyl(0.9, 1.3, 0.9, 16, { y: 0.8, c: P.panel, metal: 0.4 });
    const a = K(); a.torus(2.35, 0.09, { rx: 1.1, c: P.teal, glow: 0.9, seg: 40 }); const b = K(); b.torus(2.15, 0.07, { rx: 0.4, c: P.cyan, glow: 0.9, seg: 40 });
    return M(k, [{ kit: a, at: [0, 3.4, 0], anim: 'spin', speed: 0.9 }, { kit: b, at: [0, 3.4, 0], anim: 'spin', speed: -1.3 }], [0, 7.8, 0]);
  },
  terraTower: () => {
    const k = K(); pad(k, 3.9, { lights: P.green, sides: 8 }); k.lathe([[0, 0.3], [3.0, 0.3], [3.1, 1.0], [2.6, 1.3], [2.5, 1.6]], 20, { c: P.hull, rough: 0.4 }); k.cyl(2.55, 2.55, 0.05, 20, { y: 1.55, c: P.leaf, rough: 0.9 }); k.lathe([[1.6, 1.4], [1.35, 3.6], [1.9, 3.85], [1.95, 4.2], [1.7, 4.3]], 20, { c: P.hull, rough: 0.4 }); k.cyl(1.8, 1.8, 0.05, 20, { y: 4.25, c: '#86b14a', rough: 0.9 });
    k.lathe([[0.95, 4.2], [0.75, 6.6], [1.1, 7.4], [1.7, 9.4], [1.78, 9.9], [1.5, 9.9], [0.9, 7.6]], 20, { c: P.hull, rough: 0.35, metal: 0.2 }); k.cyl(1.38, 1.0, 1.2, 18, { y: 8.4, c: P.teal, glow: 0.85 }); k.ring(6, 1.05, () => k.box(0.16, 2.2, 0.12, { y: 7.3, rx: 0.3, c: P.teal, glow: 0.7 })); k.torus(1.75, 0.1, { y: 9.85, c: P.dark, metal: 0.5 });
    k.ring(7, 2.05, (i) => k.ball(0.42 + (i % 3) * 0.1, { d: 1, y: 1.75, c: i % 2 ? P.leaf : '#2f6b34', rough: 0.9 })); k.ring(5, 1.45, (i) => k.ball(0.32, { d: 1, y: 4.45, c: i % 2 ? '#86b14a' : P.leaf, rough: 0.9 })); k.ring(8, 2.95, (i) => { if (i % 2) win(k, 0.8, 0.4, { y: 0.6 }); }); door(k, 2.95, 0);
    const r = K(); r.torus(2.5, 0.07, { c: P.green, glow: 0.9, seg: 40 }); r.ring(3, 2.5, () => r.box(0.4, 0.18, 0.28, { y: -0.09, c: P.hull }));
    return M(k, [{ kit: r, at: [0, 6.2, 0], anim: 'bob', speed: 0.9, amp: 1.2 }], [0, 10, 0]);
  },
  fusion: () => {
    const k = K(); pad(k, 4.3, { lights: P.amber, sides: 12 }); k.cyl(3.2, 3.4, 0.8, 24, { y: 0.3, c: P.dark, metal: 0.45 }); k.torus(2.15, 0.92, { y: 2.35, c: P.hull, metal: 0.4, rough: 0.3, seg: 32 }); k.ring(8, 2.15, () => { k.add(new Kit().torus(1.08, 0.17, { rx: 0, seg: 16 }).geo(), { y: 2.35, ry: PI / 2, c: P.copper, metal: 0.85, rough: 0.3 }); k.box(0.4, 1.0, 0.9, { y: 0.9, z: 0.5, c: P.panel, metal: 0.4 }); });
    k.cyl(0.42, 0.55, 4.6, 14, { y: 0.8, c: P.hull, metal: 0.3 }); k.cyl(0.5, 0.5, 1.0, 14, { y: 1.9, c: '#ffd98a', glow: 0.99 }); k.torus(1.25, 0.09, { y: 2.35, c: '#ffcf7a', glow: 0.95, seg: 34 }); k.dome(0.75, { y: 5.35, s: [1, 0.6, 1], c: P.hull, metal: 0.4 });
    const p = K(); p.torus(1.0, 0.06, { rx: 1.2, c: '#fff0b8', glow: 0.99, seg: 30 }); p.torus(0.85, 0.05, { rx: 1.9, c: '#ffd070', glow: 0.99, seg: 30 });
    return M(k, [{ kit: p, at: [0, 2.35, 0], anim: 'spin', speed: 5 }], [0, 6, 0]);
  },
  climate: () => {
    const k = K(); pad(k, 3.9, { lights: P.cyan }); k.cyl(2.0, 2.4, 1.6, 8, { y: 0.3, c: P.hull, rough: 0.4 }); door(k, 2.2, 0); k.ring(4, 2.1, (i) => { if (i) win(k, 1.1, 0.5, { y: 1.1 }); }); k.cyl(0.45, 0.8, 6.2, 12, { y: 1.8, c: P.hull2, metal: 0.4 }); for (const y of [3.3, 4.8, 6.3]) { k.torus(0.95, 0.08, { y, c: P.cyan, glow: 0.8 }); k.ring(3, 0.65, () => k.box(0.1, 0.1, 0.5, { y: y - 0.05, c: P.dark })); }
    k.ring(3, 2.9, () => { k.cyl(0.35, 0.45, 2.0, 10, { y: 0.28, c: P.dark, metal: 0.5 }); k.lathe([[0.2, 2.2], [0.75, 2.9], [0.7, 2.95], [0.15, 2.35]], 12, { c: P.hull }); k.ball(0.18, { y: 2.8, c: P.cyan, glow: 0.95 }); }, PI / 3);
    const d = K(); d.torus(1.9, 0.11, { c: P.hull, metal: 0.4, seg: 30 }); d.torus(1.3, 0.08, { y: 0.35, c: P.cyan, glow: 0.9, seg: 28 }); d.ring(6, 0.95, () => d.box(0.1, 0.08, 1.9, { c: P.steel, rx: -0.1 })); d.ball(0.4, { y: 0.4, c: P.white, glow: 0.8 });
    return M(k, [{ kit: d, at: [0, 8.2, 0], anim: 'spin', speed: 0.8 }], [0, 8.8, 0]);
  },
  bioCenter: () => {
    const k = K(); pad(k, 4.3, { lights: P.green, sides: 12 }); k.dome(2.5, { y: 0.35, c: '#c6f3e6', rough: 0.05, metal: 0.45, glow: 0.14, seg: 14 }); k.ring(7, 2.5, () => k.pipe([[0, 0.3, 0], [0, 1.9, -0.55], [0, 2.75, -2.4]], 0.07, { c: P.hull, metal: 0.4 })); k.torus(2.52, 0.16, { y: 0.4, c: P.hull, seg: 34 });
    k.ball(0.8, { d: 1, y: 1.2, c: P.leaf, rough: 0.9 }); k.ball(0.55, { d: 1, x: 0.8, z: 0.6, y: 0.8, c: '#2f6b34', rough: 0.9 }); k.ring(3, 3.35, () => { k.dome(0.85, { y: 0.8, c: P.glass, rough: 0.05, metal: 0.5, glow: 0.2 }); k.cyl(0.95, 1.0, 0.55, 14, { y: 0.28, c: P.hull }); k.torus(0.9, 0.06, { y: 0.82, c: P.green, glow: 0.8 }); }, PI / 3); k.cyl(0.3, 0.35, 1.2, 12, { y: 2.7, c: P.hull }); k.box(1.2, 1.5, 0.5, { z: 2.6, y: 0.3, c: P.dark });
    const h = K(); for (let i = 0; i < 12; i++) { const a = i * 0.52; h.ball(0.12, { x: Math.cos(a) * 0.42, z: Math.sin(a) * 0.42, y: i * 0.14, c: P.green, glow: 0.9 }); h.ball(0.12, { x: -Math.cos(a) * 0.42, z: -Math.sin(a) * 0.42, y: i * 0.14, c: P.cyan, glow: 0.9 }); h.cyl(0.025, 0.025, 0.84, 4, { rz: PI / 2, ry: -a, y: i * 0.14, c: P.white }); }
    return M(k, [{ kit: h, at: [0, 3.95, 0], anim: 'spin', speed: 1 }], [0, 5.4, 0]);
  },
  planetCore: () => {
    const k = K(); pad(k, 5.5, { lights: P.teal, sides: 16 }); k.cyl(4.3, 4.6, 0.6, 32, { y: 0.3, c: P.dark, metal: 0.5 }); k.torus(4.35, 0.12, { y: 0.92, c: P.teal, glow: 0.9, seg: 48 });
    k.ring(6, 3.7, () => { k.pipe([[0, 0.7, 0], [0, 3.2, 0.9], [0, 6.6, 0.55], [0, 9.2, -1.4]], 0.3, { c: P.hull, rough: 0.3, metal: 0.35 }); k.box(1.0, 1.5, 1.0, { y: 0.6, c: P.hull2, metal: 0.3 }); k.box(0.12, 1.1, 0.1, { z: 0.52, y: 0.8, c: P.teal, glow: 0.9 }); k.ball(0.26, { y: 9.2, z: -1.4, c: P.teal, glow: 0.99 }); });
    k.lathe([[0, 0.9], [2.0, 0.9], [1.2, 2.0], [0.9, 2.9], [1.3, 3.4], [0, 3.4]], 24, { c: P.hull, metal: 0.35, rough: 0.3 }); k.torus(1.35, 0.1, { y: 3.4, c: P.teal, glow: 0.95 }); k.ring(12, 4.0, (i) => { if (i % 2) k.box(0.7, 0.2, 0.9, { y: 0.9, c: P.panel, metal: 0.4 }); });
    const g = K(); g.ball(1.55, { d: 3, c: '#7ef0d2', glow: 0.8 }); const r = (R: number, rx: number) => { const a = K(); a.torus(R, 0.13, { rx, c: P.hull, metal: 0.5, rough: 0.25, seg: 46 }); a.torus(R * 0.96, 0.05, { rx, c: P.teal, glow: 0.99, seg: 46 }); return a; };
    return M(k, [{ kit: g, at: [0, 5.9, 0], anim: 'pulse', speed: 2.2 }, { kit: r(2.3, 1.35), at: [0, 5.9, 0], anim: 'spin', speed: 0.9 }, { kit: r(2.7, 0.7), at: [0, 5.9, 0], anim: 'spin', speed: -0.7 }, { kit: r(3.1, 1.9), at: [0, 5.9, 0], anim: 'spin', speed: 0.5 }], [0, 9, 0]);
  },
  generator: () => {
    const k = K(); pad(k, 2.0, { c: '#7d756a', sides: 6 }); k.box(1.9, 1.15, 1.3, { y: 0.28, c: P.rust, rough: 0.7, metal: 0.3 }); k.box(0.65, 0.55, 0.1, { z: 0.68, y: 0.45, c: '#ff8a3a', glow: 0.95 }); k.box(0.85, 0.75, 0.08, { z: 0.65, y: 0.36, c: P.dark }); k.cyl(0.5, 0.5, 1.5, 14, { y: 1.75, rz: PI / 2, c: P.steel, metal: 0.7, rough: 0.4 }); stack(k, -0.75, -0.3, 0.2, 2.7, P.dark); k.pipe([[0.9, 1.5, 0], [1.3, 1.2, 0.3], [1.35, 0.5, 0.7]], 0.05, { c: P.copper }); for (let i = 0; i < 4; i++) k.cyl(0.13, 0.13, 0.8, 7, { x: 1.35, z: -0.6 + (i % 2) * 0.27, y: 0.42 + Math.floor(i / 2) * 0.24, rz: PI / 2, c: P.wood });
    const w = K(); w.cyl(0.62, 0.62, 0.14, 18, { rz: PI / 2, c: P.dark, metal: 0.7 }); for (let i = 0; i < 3; i++) w.box(0.12, 1.1, 0.12, { y: -0.55, rx: i * 1.047, c: P.steel }); w.box(0.18, 0.2, 0.2, { y: 0.32, c: P.amber });
    return M(k, [{ kit: w, at: [0.95, 1.75, 0], anim: 'spinX', speed: 6 }], [-0.75, 3, -0.3]);
  },
  solar: () => {
    const k = K(); k.cyl(1.0, 1.15, 1.1, 8, { y: -0.85, c: P.concrete, rough: 0.85 }); k.cyl(0.2, 0.32, 1.35, 10, { y: 0.24, c: P.hull, metal: 0.4 }); k.box(0.5, 0.6, 0.4, { x: 0.75, y: 0.24, c: P.dark }); k.box(0.2, 0.1, 0.42, { x: 0.75, y: 0.6, c: P.green, glow: 0.9 });
    const p = K(); p.box(3.9, 0.1, 2.5, { y: 0.1, c: P.hull, metal: 0.4, rough: 0.35 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) p.box(0.88, 0.04, 0.74, { x: -1.41 + i * 0.94, z: -0.8 + j * 0.8, y: 0.2, b: 0.01, c: (i + j) % 2 ? '#1c3f8f' : '#234da6', rough: 0.08, metal: 0.65 }); p.cyl(0.12, 0.12, 2.6, 8, { rz: PI / 2, c: P.dark });
    return M(k, [{ kit: p, at: [0, 1.75, 0], anim: 'sun', always: true }]);
  },
  wind: () => {
    const k = K(); k.cyl(1.2, 1.4, 1.1, 8, { y: -0.85, c: P.concrete, rough: 0.85 }); k.cyl(0.13, 0.3, 8.6, 12, { y: 0.2, c: P.hull, rough: 0.4 }); k.box(0.5, 0.5, 1.2, { y: 8.6, z: -0.1, c: P.hull }); k.box(0.52, 0.12, 0.3, { y: 8.8, z: -0.55, c: P.amber });
    const r = K(); r.cone(0.26, 0.5, 12, { rx: PI / 2, z: 0.25, c: P.hull }); for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283; r.plate([[-0.11, 0.1], [0.11, 0.1], [0.24, 0.9], [0.05, 3.6], [-0.06, 3.6]], 0.05, { rx: 0, rz: a, c: P.white, rough: 0.35 }); }
    return M(k, [{ kit: r, at: [0, 8.86, 0.62], anim: 'wind', speed: 3.2, always: true }]);
  },
  bank: () => { const k = K(); pad(k, 1.85, { c: '#8f8577', lights: P.green }); for (let i = 0; i < 4; i++) { const x = (i % 2 ? 1 : -1) * 0.62, z = (i < 2 ? 1 : -1) * 0.62; k.box(1.05, 1.75, 1.05, { x, z, y: 0.3, c: P.dark, metal: 0.4, rough: 0.45 }); for (let j = 0; j < 4; j++) k.box(0.7, 0.13, 1.1, { x, z, y: 0.55 + j * 0.34, c: j < 3 ? P.green : P.panel, glow: j < 3 ? 0.7 : 0 }); k.cyl(0.14, 0.14, 0.24, 10, { x, z, y: 2.05, c: P.copper, metal: 0.9 }); } return M(k); },
  pylon: () => { const k = K(); k.cyl(0.55, 0.7, 0.9, 6, { y: -0.7, c: P.concrete }); k.ring(4, 0.42, () => k.pipe([[0, 0.1, 0], [0, 3, -0.2], [0, 5.7, -0.36]], 0.05, { c: P.wood, rough: 0.9 }), PI / 4); for (const y of [1.4, 2.8, 4.2]) k.box(0.75 - y * 0.08, 0.06, 0.75 - y * 0.08, { y, c: P.wood2 }); k.box(1.9, 0.12, 0.14, { y: 5.2, c: P.wood }); for (const x of [-0.85, 0, 0.85]) k.cyl(0.08, 0.1, 0.32, 8, { x, y: 5.3, c: P.teal, rough: 0.2 }); k.ball(0.09, { y: 6.0, c: P.amber, glow: 0.95 }); return M(k); },
  droneHub: () => {
    const k = K(); pad(k, 2.9, { lights: P.amber }); k.cyl(2.3, 2.5, 1.2, 8, { y: 0.3, c: P.dark, metal: 0.4 }); k.cyl(2.6, 2.6, 0.16, 8, { y: 1.5, c: P.hull }); k.ring(3, 1.4, () => { k.cyl(0.72, 0.72, 0.07, 20, { y: 1.66, c: P.dark }); k.torus(0.62, 0.045, { y: 1.74, c: P.amber, glow: 0.85, seg: 22 }); }); k.box(1.1, 1.1, 1.1, { y: 1.65, c: P.hull2 }); win(k, 0.8, 0.4, { z: 0.57, y: 2.15 }); k.cyl(0.04, 0.04, 1.2, 6, { y: 2.7, c: P.steel }); k.ball(0.09, { y: 3.95, c: P.red, glow: 0.9 }); door(k, 2.38, 0);
    const d = K(); d.dome(0.42, { rx: 1.9, c: P.hull }); return M(k, [{ kit: d, at: [0.3, 3.0, 0], anim: 'spin', speed: 1.2 }]);
  },
  shieldTower: () => {
    const k = K(); pad(k, 1.75, { lights: P.cyan }); k.cyl(0.7, 0.95, 0.8, 8, { y: 0.3, c: P.dark, metal: 0.45 }); k.cyl(0.26, 0.42, 4.2, 10, { y: 1.0, c: P.hull, metal: 0.3 }); for (const y of [2.2, 3.4, 4.6]) k.torus(0.55, 0.07, { y, c: P.cyan, glow: 0.75, seg: 18 }); k.ring(3, 0.5, () => k.pipe([[0, 4.8, 0], [0, 5.5, 0.45], [0, 6.3, 0.2]], 0.07, { c: P.hull, metal: 0.4 }));
    const b = K(); b.ball(0.36, { c: P.cyan, glow: 0.9 }); return M(k, [{ kit: b, at: [0, 5.75, 0], anim: 'pulse', speed: 2.6 }], [0, 5.75, 0]);
  },
};
const cache = new Map<BId, Model>();
export function buildingModel(id: BId, n = 0, face = ''): Model { const key = `${id}+${n}${face}` as BId; let m = cache.get(key); if (!m) { dim = n ? 0.5 : 1; front = face; cache.set(key, (m = MAKE[id](n))); } return m; }
