import { Kit, PAL as P } from './kit';
import type { Model } from './buildings';

const PI = Math.PI, K = () => new Kit();
const slab = (k: Kit, r: number, n: number, c: string, trim: string) => { k.cyl(r * 0.99, r * 1.06, 1.16, n, { y: -0.9, ry: PI / n, c, rough: 0.85 }); k.cyl(r * 0.9, r * 0.94, 0.07, n, { y: 0.26, ry: PI / n, c: trim, rough: 0.7 }); };
const lit = (k: Kit, w: number, h: number, o: { x?: number; y?: number; z?: number; ry?: number }) => k.box(w, h, 0.08, { c: '#ffd9a0', glow: 0.8, night: true, rough: 0.1, metal: 0.2, ...o });
/** Telhado de duas águas, com a cumeeira no eixo x. */
const roof = (k: Kit, w: number, d: number, y: number, c: string, z = 0, slope = 0.62) => { for (const s of [-1, 1]) k.box(w, 0.1, d * 0.62, { z: z + s * d * 0.25, y, rx: s * slope, c, rough: 0.85 }); };

/** Campos de vento, água, abelhas, cabos, balões e rádio. */
export const MAKE4 = {
  windBig: (): Model => {
    const k = K(); k.cyl(2.2, 2.4, 1.1, 12, { y: -0.85, c: P.concrete, rough: 0.85 }); k.cyl(1.15, 1.15, 7.2, 16, { y: -7, c: '#f2b63d', rough: 0.6 }); k.cyl(1.3, 1.3, 0.22, 16, { y: 0.24, c: '#f2b63d', rough: 0.6 });
    k.ring(12, 2.1, () => k.cyl(0.03, 0.03, 0.75, 5, { y: 0.24, c: '#f2b63d' }), 0.13); k.torus(2.1, 0.035, { y: 0.98, seg: 36, c: '#f2b63d' });
    k.cyl(0.42, 0.85, 14.6, 20, { y: 0.4, c: '#f2f4f2', rough: 0.38 }); k.cyl(0.79, 0.81, 0.5, 20, { y: 1.6, c: P.teal, rough: 0.5 }); k.box(0.62, 1.35, 0.1, { y: 0.45, z: 0.8, c: P.dark });
    k.box(1.15, 1.2, 3.1, { y: 14.9, z: -0.35, b: 0.28, c: '#f6f8f6', rough: 0.35 }); k.box(1.18, 0.22, 2.2, { y: 15.35, z: -0.45, c: P.teal, rough: 0.5 }); k.ball(0.1, { y: 16.2, z: -1.6, c: P.red, glow: 0.98, night: true }); k.cyl(0.03, 0.03, 0.5, 5, { y: 16.05, z: -1.2, c: P.steel });
    const r = K(); r.lathe([[0.62, -0.2], [0.6, 0.25], [0.36, 0.72], [0, 0.95]], 18, { rx: PI / 2, c: '#f6f8f6', rough: 0.35 });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; r.plate([[-0.2, 0.3], [0.2, 0.3], [0.62, 1.7], [0.42, 4.2], [0.16, 8.3], [0.02, 8.5], [-0.08, 8.2], [-0.2, 3.5], [-0.26, 1.4]], 0.09, { rx: 0, rz: a, z: 0.1, c: '#f8faf8', rough: 0.32 }); r.plate([[0.02, 7.1], [0.25, 7.1], [0.16, 8.3], [0.02, 8.5], [-0.08, 8.2]], 0.1, { rx: 0, rz: a, z: 0.105, c: '#e8503a', rough: 0.4 }); }
    return { body: k, parts: [{ kit: r, at: [0, 15.5, 1.35], anim: 'wind', speed: 0.42, always: true }] };
  },
  waterWheel: (): Model => {
    const k = K(); k.box(2.7, 1.4, 2.5, { z: -0.55, y: -0.7, c: '#8f8a80', rough: 0.95 }); for (let i = 0; i < 9; i++) k.ball(0.26 + (i % 3) * 0.07, { d: 0, x: -1.3 + (i % 5) * 0.65, z: i < 5 ? 0.66 : -1.72, y: 0.1, ry: i, c: i % 2 ? '#a39d92' : '#7f7a71', rough: 1 });
    k.box(2.3, 1.7, 2, { z: -0.6, y: 0.68, b: 0.05, c: '#cdb48a', rough: 0.9 }); for (const x of [-1.14, 1.14]) for (const z of [-1.58, 0.38]) k.box(0.16, 1.75, 0.16, { x, z, y: 0.68, c: P.wood, rough: 0.9 }); k.box(2.42, 0.14, 0.14, { z: 0.41, y: 1.45, c: P.wood }); roof(k, 2.9, 2.6, 2.62, '#7c4a34', -0.6); k.box(3, 0.12, 0.14, { z: -0.6, y: 3.02, c: P.wood2 });
    lit(k, 0.55, 0.5, { x: -0.62, z: 0.42, y: 0.98 }); k.box(0.6, 1.15, 0.08, { x: 0.72, z: -1.62, y: 0.68, c: P.wood }); for (const x of [-1.05, 1.05]) { k.box(0.2, 2.2, 0.2, { x: x * 0.12, z: 0.62, y: -0.6, c: P.wood }); } k.box(0.26, 1.9, 0.26, { z: 2.5, y: -1, c: P.wood, rough: 0.95 }); k.cyl(0.11, 0.11, 2.4, 10, { rx: PI / 2, z: 1.45, y: 0.92, c: P.dark, metal: 0.6 });
    k.box(0.5, 0.55, 0.4, { x: 1.35, z: -0.6, y: 1.2, c: P.dark, metal: 0.3 }); k.box(0.2, 0.08, 0.42, { x: 1.35, z: -0.6, y: 1.6, c: P.teal, glow: 0.9 });
    const w = K(); for (const z of [-0.42, 0.42]) { w.torus(1.62, 0.075, { rx: 0, z, seg: 28, c: P.wood, rough: 0.9 }); w.torus(1.12, 0.05, { rx: 0, z, seg: 24, c: P.wood2, rough: 0.9 }); for (let i = 0; i < 6; i++) w.box(0.12, 3.2, 0.09, { y: 0, z, rz: (i / 6) * PI, c: P.wood2, rough: 0.9 }); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; w.box(0.5, 0.07, 0.94, { x: Math.sin(a) * 1.56, y: Math.cos(a) * 1.56, rz: -a + PI / 2, c: i % 2 ? '#9a6b42' : P.wood, rough: 0.95 }); } w.cyl(0.2, 0.2, 1, 12, { rx: PI / 2, c: P.dark, metal: 0.5 });
    // As pás ficam centradas no eixo.
    return { body: k, parts: [{ kit: w, at: [0, 0.92, 1.85], anim: 'spinZ', speed: 1.1 }], vent: [0, -0.3, 1.9] };
  },
  hydro: (): Model => {
    const k = K(); k.box(4.6, 1.3, 4.2, { y: -0.85, c: '#a39d92', rough: 0.95, b: 0.1 }); k.box(3.5, 2.2, 2.7, { y: 0.44, z: -0.55, c: '#e4dccb', rough: 0.8, b: 0.08 }); for (const x of [-1.8, -0.6, 0.6, 1.8]) k.box(0.22, 2.3, 0.22, { x, z: 0.84, y: 0.44, c: '#b98f63', rough: 0.85 });
    for (const x of [-1.2, 0, 1.2]) { k.cyl(0.4, 0.4, 0.07, 18, { rx: PI / 2, x, z: 0.82, y: 1.72, c: '#ffd9a0', glow: 0.8, night: true, rough: 0.1 }); lit(k, 0.8, 0.95, { x, z: 0.82, y: 0.78 }); } roof(k, 3.9, 3.3, 3.12, '#3f7f86', -0.55, 0.42); k.box(4, 0.12, 0.2, { z: -0.55, y: 3.5, c: '#2f5f66' });
    k.cyl(1.05, 1.15, 0.6, 20, { x: -1.05, z: 1.5, y: 0.4, c: P.dark, metal: 0.5, rough: 0.4 }); k.torus(0.98, 0.09, { x: -1.05, z: 1.5, y: 1.02, seg: 28, c: P.teal, glow: 0.7 }); k.pipe([[1.9, 1.5, 1.7], [1.2, 1.25, 1.75], [0, 0.85, 1.6]], 0.34, { c: '#5f8f99', metal: 0.5, rough: 0.35, seg: 12 }); k.torus(0.36, 0.08, { x: 1.9, y: 1.5, z: 1.7, rx: 0, ry: PI / 2, c: P.brass, metal: 0.8 });
    k.pipe([[-1.05, 0.5, 2.1], [-1.05, 0.2, 2.7], [-1.05, -0.4, 3.1]], 0.4, { c: '#5f8f99', metal: 0.5, rough: 0.35, seg: 12 }); k.box(0.6, 0.9, 0.5, { x: 1.7, z: -2.05, y: 0.44, c: P.panel }); for (let i = 0; i < 3; i++) k.cyl(0.07, 0.09, 0.42, 7, { x: 1.5 + i * 0.2, z: -2.05, y: 1.32, c: P.teal, rough: 0.2 });
    const r = K(); r.cyl(0.18, 0.18, 0.8, 12, { y: -0.2, c: P.brass, metal: 0.8 }); for (let i = 0; i < 7; i++) r.box(0.72, 0.4, 0.05, { x: Math.cos((i / 7) * PI * 2) * 0.45, z: Math.sin((i / 7) * PI * 2) * 0.45, y: 0.02, ry: -(i / 7) * PI * 2 + 0.5, c: '#cfe7ea', metal: 0.8, rough: 0.2 });
    return { body: k, parts: [{ kit: r, at: [-1.05, 1.05, 1.5], anim: 'spin', speed: 7 }], vent: [-1.05, -0.2, 3.1] };
  },
  hive: (): Model => {
    const k = K(); k.cyl(1.72, 1.8, 0.34, 12, { y: -0.26, c: '#7f6a4c', rough: 1 }); const tint = ['#f7d774', '#f3ead8', '#8fcdbf', '#f0a35c', '#f3ead8'];
    for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2 + 0.3, n = 2 + (i % 2); k.at(Math.sin(a) * 1.02, 0, Math.cos(a) * 1.02, a, () => { for (const [x, z] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.2], [0.24, 0.2]]) k.box(0.06, 0.4, 0.06, { x, z, y: 0, c: P.wood }); for (let j = 0; j < n; j++) { k.box(0.66, 0.3, 0.56, { y: 0.36 + j * 0.31, b: 0.02, c: tint[(i + j) % 5], rough: 0.85 }); k.box(0.2, 0.04, 0.03, { y: 0.52 + j * 0.31, z: 0.29, c: P.wood }); } k.box(0.34, 0.045, 0.05, { y: 0.41, z: 0.29, c: '#2a211a' }); k.box(0.46, 0.03, 0.16, { y: 0.36, z: 0.34, c: P.wood2 }); k.box(0.76, 0.06, 0.68, { y: 0.36 + n * 0.31, rx: 0.08, c: '#c9ced0', metal: 0.4, rough: 0.5 }); }); }
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.25 + (i % 6) * 0.28; if (r > 0.7 && r < 1.4) continue; const x = Math.sin(a) * r, z = Math.cos(a) * r, h = 0.22 + (i % 3) * 0.08; k.cyl(0.012, 0.016, h, 4, { x, z, y: 0.06, c: P.leaf }); k.ball(0.075, { d: 1, x, z, y: 0.09 + h, s: [1, 0.6, 1], c: ['#ff8fb0', '#ffd257', '#b48cff', '#ffffff'][i % 4], rough: 0.8 }); }
    // Colmeia de palha no centro, a primeira de todas.
    k.lathe([[0.3, 0.1], [0.36, 0.22], [0.37, 0.4], [0.3, 0.6], [0.17, 0.74], [0, 0.8]], 14, { c: '#d9a441', rough: 1 }); for (let i = 0; i < 4; i++) k.torus(0.355 - i * i * 0.021, 0.035, { y: 0.2 + i * 0.15, seg: 18, c: '#c08a30', rough: 1 }); return { body: k, parts: [], vent: [0, 1.1, 0] };
  },
  balloonPad: (): Model => {
    const k = K(); slab(k, 3.3, 14, '#b9ada0', '#cfc4b4'); k.torus(2.45, 0.07, { y: 0.33, seg: 44, c: '#e8503a', rough: 0.8 }); k.torus(1.35, 0.06, { y: 0.33, seg: 32, c: '#fff6e6', rough: 0.8 });
    k.ring(4, 2.8, (i) => { k.cyl(0.07, 0.09, 0.62, 8, { y: 0.3, c: P.wood }); k.torus(0.12, 0.03, { y: 0.78, rx: 0, c: P.brass, metal: 0.7, seg: 12 }); k.ball(0.2, { d: 1, x: 0.36, y: 0.42, s: [1, 0.72, 1], c: i % 2 ? '#c7a878' : '#b8976a', rough: 1 }); k.ball(0.2, { d: 1, x: 0.24, z: -0.28, y: 0.42, s: [1, 0.72, 1], c: '#c7a878', rough: 1 }); }, 0.78);
    for (let i = 0; i < 7; i++) k.cyl(0.11, 0.11, 0.9, 7, { x: -2.35 + (i % 4) * 0.02, z: -1.5 + (i < 4 ? i * 0.24 : (i - 4) * 0.24 + 0.12), y: i < 4 ? 0.42 : 0.62, rz: PI / 2, c: i % 2 ? P.wood : P.wood2, rough: 0.95 }); k.box(0.62, 0.5, 0.62, { x: 2.3, z: -1.35, y: 0.3, ry: 0.4, c: P.wood2 }); k.box(0.5, 0.4, 0.5, { x: 2.2, z: -1.4, y: 0.8, ry: 0.1, c: '#4d8f86' });
    k.cyl(0.05, 0.07, 3.6, 7, { x: -2.55, z: 1.75, y: 0.2, c: P.wood }); const s = K(); for (let i = 0; i < 4; i++) s.cyl(0.24 - i * 0.045, 0.28 - i * 0.045, 0.34, 12, { x: 0.2 + i * 0.33, y: -i * 0.03, rz: -PI / 2, open: true, c: i % 2 ? '#fff6e6' : '#e8503a', rough: 0.9 }); s.torus(0.28, 0.02, { rx: 0, ry: PI / 2, x: 0.02, c: P.steel });
    return { body: k, parts: [{ kit: s, at: [-2.55, 3.66, 1.75], anim: 'sway', speed: 0.9, amp: 0.7, always: true }] };
  },
  cableStation: (): Model => {
    const k = K(); slab(k, 2.35, 12, P.concrete, '#c9b28c'); k.torus(2.12, 0.05, { y: 0.34, seg: 36, c: P.amber, glow: 0.5 }); k.cyl(0.24, 0.32, 5, 14, { y: 0.3, c: '#e8e2d4', rough: 0.5 }); k.cyl(0.36, 0.36, 0.3, 14, { y: 1.1, c: '#e8503a', rough: 0.6 });
    k.cyl(0.5, 0.42, 0.26, 16, { y: 2.76, c: P.dark, metal: 0.5 }); k.lathe([[0.2, 5.55], [0.9, 5.2], [2.1, 4.62], [2.3, 4.42], [2.28, 4.34], [1.2, 4.72], [0.2, 4.8]], 28, { c: '#3f7f86', rough: 0.55 }); k.torus(2.3, 0.06, { y: 4.4, seg: 44, c: '#fff6e6', rough: 0.6 }); k.ring(6, 1.25, () => k.box(0.07, 0.07, 2.1, { y: 4.56, rx: 0.24, c: P.wood2 }), 0.26); k.ring(4, 1.45, () => k.ball(0.1, { y: 4.35, c: '#ffe0a6', glow: 0.98, night: true, d: 1 }), 0.8); k.cyl(0.03, 0.03, 1.3, 5, { y: 5.5, c: P.steel });
    k.at(-1.5, 0, -1.2, 0.9, () => { k.box(0.95, 0.09, 0.36, { y: 0.66, c: P.wood2 }); for (const x of [-0.38, 0.38]) k.box(0.07, 0.36, 0.3, { x, y: 0.32, c: P.dark }); }); k.box(0.5, 0.8, 0.4, { x: 0.05, z: -1.72, y: 0.3, c: P.hull2 }); k.box(0.34, 0.2, 0.05, { z: -1.5, x: 0.05, y: 0.76, c: P.teal, glow: 0.9 });
    const w = K(); w.torus(1.15, 0.075, { seg: 36, c: '#e8503a', metal: 0.3, rough: 0.5 }); w.torus(1.02, 0.03, { seg: 30, c: P.dark }); for (let i = 0; i < 5; i++) w.box(2.16, 0.06, 0.1, { ry: (i / 5) * PI, c: P.dark, metal: 0.5 }); w.cyl(0.26, 0.26, 0.24, 14, { y: -0.12, c: P.steel, metal: 0.7 });
    return { body: k, parts: [{ kit: w, at: [0, 3.16, 0], anim: 'spin', speed: 2.4 }] };
  },
  antenna: (): Model => {
    const k = K(); k.box(1.9, 0.9, 1.7, { y: -0.62, c: '#a39d92', rough: 0.95 }); k.box(1.15, 1.15, 0.95, { x: -0.28, z: -0.3, y: 0.26, c: '#cdb48a', rough: 0.9 }); k.box(1.35, 0.1, 1.2, { x: -0.28, z: -0.3, y: 1.42, rx: 0.12, c: '#7c4a34' }); lit(k, 0.46, 0.4, { x: -0.28, z: 0.2, y: 0.76 });
    const leg = (x: number, z: number) => k.pipe([[0.42 + x * 0.3, 0.2, -0.28 + z * 0.3], [0.42 + x * 0.05, 7.4, -0.28 + z * 0.05]], 0.035, { c: '#e8503a', metal: 0.3, len: 2 }); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) leg(x, z);
    for (let i = 0; i < 9; i++) { const y = 0.6 + i * 0.78, s = 0.6 - i * 0.056; for (const [rx, rz] of [[0, 0.62], [0, -0.62]]) { k.box(s * 1.25, 0.03, 0.03, { x: 0.42, z: -0.28 + s / 2, y, rz, rx, c: i % 2 ? '#fff6e6' : '#e8503a' }); k.box(s * 1.25, 0.03, 0.03, { x: 0.42, z: -0.28 - s / 2, y, rz, c: i % 2 ? '#fff6e6' : '#e8503a' }); } k.box(s, 0.03, 0.03, { x: 0.42, z: -0.28 + s / 2, y, c: P.steel }); k.box(0.03, 0.03, s, { x: 0.42 + s / 2, z: -0.28, y, c: P.steel }); k.box(0.03, 0.03, s, { x: 0.42 - s / 2, z: -0.28, y, c: P.steel }); }
    k.cyl(0.03, 0.04, 1.2, 6, { x: 0.42, z: -0.28, y: 7.3, c: P.steel, metal: 0.7 }); for (const y of [5.4, 6.3]) k.box(1.5, 0.035, 0.035, { x: 0.42, z: -0.28, y, ry: y, c: P.steel, metal: 0.7 }); k.ball(0.11, { x: 0.42, z: -0.28, y: 8.52, c: P.red, glow: 0.99, night: true });
    // Um banquinho, um caixote e o rádio.
    k.box(0.44, 0.36, 0.34, { x: -0.62, z: 0.62, y: 0.26, c: P.wood2 }); k.box(0.4, 0.26, 0.2, { x: -0.62, z: 0.62, y: 0.63, b: 0.04, c: '#b5533c' }); k.box(0.17, 0.1, 0.03, { x: -0.55, z: 0.735, y: 0.72, c: '#ffd57a', glow: 0.9 }); k.cyl(0.06, 0.06, 0.03, 10, { rx: PI / 2, x: -0.74, z: 0.73, y: 0.76, c: P.dark }); k.cyl(0.17, 0.15, 0.3, 9, { x: 0.05, z: 0.68, y: 0.26, c: P.wood }); k.torus(0.13, 0.03, { x: 0.05, z: 0.68, y: 0.57, c: '#3f7f86', seg: 12 });
    const r = K(); r.torus(0.34, 0.025, { seg: 20, c: '#ffd57a', glow: 0.7, night: true }); r.torus(0.56, 0.02, { seg: 26, c: '#ffd57a', glow: 0.5, night: true }); return { body: k, parts: [{ kit: r, at: [0.42, 8.1, -0.28], anim: 'pulse', speed: 2.2 }], vent: [0.42, 8.5, -0.28] };
  },
};

/** Cesto, queimador e cordas do balão. O piso do cesto fica em y = 0. */
export const BASKET = { mouth: 3.1, top: 11.4, r: 3.9 };
export function basketKit(): Kit {
  const k = K(); k.box(1.7, 0.1, 1.3, { y: -0.05, c: P.wood2, b: 0.02 }); for (const [x, z, w, r] of [[0, 0.64, 1.72, 0], [0, -0.64, 1.72, 0], [0.85, 0, 1.3, PI / 2], [-0.85, 0, 1.3, PI / 2]]) { for (let i = 0; i < 6; i++) k.box(w, 0.13, 0.09, { x, z, ry: r, y: 0.03 + i * 0.135, c: i % 2 ? '#b98452' : '#a2703f', rough: 1, b: 0.03 }); k.cyl(0.065, 0.065, w + 0.05, 8, { x, z, y: 0.88, rz: r ? 0 : PI / 2, rx: r ? PI / 2 : 0, c: '#6d3f2a', rough: 0.7 }); }
  for (const [x, z] of [[-0.8, -0.6], [0.8, -0.6], [0.8, 0.6], [-0.8, 0.6]]) { k.pipe([[x, 0.85, z], [x * 0.75, 2.2, z * 0.8]], 0.028, { c: P.steel, metal: 0.6, len: 3 }); k.pipe([[x * 0.75, 2.2, z * 0.8], [x * 1.1, 3.3, z * 1.45]], 0.014, { c: '#3a2f28', len: 3 }); k.ball(0.17, { d: 1, x: x * 1.16, z: z * 0.5, y: 0.45, s: [0.8, 1.15, 1], c: '#c7a878', rough: 1 }); }
  k.box(1.1, 0.06, 0.85, { y: 2.2, c: P.dark, metal: 0.5 }); k.cyl(0.16, 0.2, 0.32, 12, { y: 2.24, x: -0.22, c: P.copper, metal: 0.8, rough: 0.3 }); k.cyl(0.16, 0.2, 0.32, 12, { y: 2.24, x: 0.22, c: P.copper, metal: 0.8, rough: 0.3 }); k.ball(0.07, { x: 0.85, z: 0.66, y: 0.98, c: '#ffe0a6', glow: 0.95, night: true, d: 1 }); return k;
}
/** Perfil do balão, da boca ao topo: [raio, altura]. */
export const ENVELOPE: [number, number][] = [[0.72, 3.1], [0.95, 3.45], [1.55, 4.15], [2.35, 5.05], [3.15, 6.1], [3.7, 7.25], [3.9, 8.35], [3.72, 9.5], [3.15, 10.5], [2.15, 11.2], [1.05, 11.55], [0.001, 11.66]];
/** Cabine do teleférico, pendurada: o cabo passa em y = 0 e o piso fica em y = -2.55. */
export function cabinKit(): { body: Kit; trim: Kit } {
  const k = K(), t = K(); k.pipe([[0, 0.05, 0], [0.16, -0.18, 0], [0.16, -0.42, 0], [0, -0.6, 0]], 0.045, { c: P.dark, metal: 0.6 }); k.box(0.16, 0.14, 0.6, { y: -0.05, c: P.dark, metal: 0.6 }); for (const z of [-0.2, 0.2]) k.cyl(0.08, 0.08, 0.1, 10, { rz: PI / 2, y: 0.07, z, c: P.steel, metal: 0.7 });
  k.box(1.3, 0.1, 1.9, { y: -2.63, c: P.dark, b: 0.04 }); for (const x of [-0.6, 0.6]) for (const z of [-0.88, 0, 0.88]) k.box(0.07, 1.8, 0.07, { x, z, y: -2.5, c: '#fff6e6' }); for (const s of [-1, 1]) { k.box(0.05, 0.74, 1.72, { x: s * 0.6, y: -1.62, c: '#bfe6ee', rough: 0.05, metal: 0.35, glow: 0.35, night: true, b: 0.01 }); k.box(1.12, 0.74, 0.05, { z: s * 0.9, y: -1.62, c: '#bfe6ee', rough: 0.05, metal: 0.35, glow: 0.35, night: true, b: 0.01 }); }
  t.box(1.42, 0.2, 2.02, { y: -0.78, b: 0.09, c: '#ffffff', rough: 0.45 }); for (const s of [-1, 1]) { t.box(0.07, 0.84, 1.84, { x: s * 0.62, y: -2.5, c: '#ffffff', rough: 0.45, b: 0.03 }); t.box(1.24, 0.84, 0.07, { z: s * 0.92, y: -2.5, c: '#ffffff', rough: 0.45, b: 0.03 }); } return { body: k, trim: t };
}
/** Torre de apoio com altura h, do chão até o cabo; a travessa fica atravessada em x. */
export function towerKit(h: number): Kit {
  const k = K(), w = 0.62 + h * 0.05; k.cyl(1, 1.15, 1, 8, { y: -0.75, c: P.concrete, rough: 0.9 }); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.pipe([[x * w, 0, z * w], [x * 0.2, h - 0.35, z * 0.2]], 0.075, { c: '#dfe4e2', metal: 0.4, rough: 0.5, len: 2 });
  const n = Math.max(2, Math.round(h / 1.7)); for (let i = 1; i < n; i++) { const t = i / n, s = (w * (1 - t) + 0.2 * t) * 2, y = t * (h - 0.35); for (const z of [-1, 1]) { k.box(s, 0.06, 0.06, { y, z: (z * s) / 2, c: '#dfe4e2', metal: 0.4 }); k.box(0.06, 0.06, s, { y, x: (z * s) / 2, c: '#dfe4e2', metal: 0.4 }); } }
  k.box(3, 0.2, 0.3, { y: h - 0.42, c: '#e8503a', rough: 0.55 }); for (const x of [-1.15, 1.15]) { k.box(0.1, 0.32, 1.1, { x, y: h - 0.3, c: P.dark, metal: 0.5 }); for (const z of [-0.42, -0.14, 0.14, 0.42]) k.cyl(0.13, 0.13, 0.09, 12, { rz: PI / 2, x, z, y: h - 0.12, c: P.steel, metal: 0.7 }); } k.ball(0.09, { y: h + 0.02, c: P.red, glow: 0.95, night: true }); return k;
}
