import { Kit, PAL as P } from './kit';

/** Submarino, cidade afundada, naufrágios, recifes e salas seladas. */
const PI = Math.PI, K = () => new Kit();
const STONE = '#8fa39a', STONE2 = '#75897f', WEED = ['#4f8a5e', '#3f7a6a', '#6aa06a'];

export function subKits(): { hull: Kit; prop: Kit; lamp: Kit } {
  const k = K(), Y = '#f2b63d', D = '#d9922a'; k.ball(0.78, { d: 3, s: [1, 0.98, 1.95], c: Y, rough: 0.4, metal: 0.15 }); k.torus(0.79, 0.05, { rx: 0, c: D, seg: 30 }); k.torus(0.7, 0.045, { rx: 0, z: 0.75, c: D, seg: 28 }); k.torus(0.7, 0.045, { rx: 0, z: -0.75, c: D, seg: 28 });
  // Bolha da frente, torre e periscópio.
  k.ball(0.56, { d: 3, z: 1.12, y: 0.06, c: '#aee6f5', rough: 0.05, metal: 0.3, glow: 0.5 }); k.torus(0.56, 0.07, { rx: 0.05, z: 1.05, y: 0.04, c: P.steel, metal: 0.7, seg: 26 }); k.box(0.5, 0.5, 0.95, { y: 0.62, z: -0.1, b: 0.16, c: Y, rough: 0.4 }); k.box(0.42, 0.18, 0.5, { y: 1.0, z: 0.05, b: 0.07, c: D }); k.pipe([[0, 1.1, -0.25], [0, 1.75, -0.25], [0, 1.82, -0.1], [0, 1.82, 0.08]], 0.045, { c: P.steel, metal: 0.7 }); k.box(0.12, 0.1, 0.05, { y: 1.77, z: 0.1, c: '#9fe4ff', glow: 0.9 });
  for (const s of [-1, 1]) { for (const z of [-0.45, 0.2]) { k.cyl(0.17, 0.17, 0.07, 14, { x: s * 0.74, z, y: 0.12, rz: PI / 2, c: P.steel, metal: 0.6 }); k.cyl(0.125, 0.125, 0.09, 14, { x: s * 0.745, z, y: 0.12, rz: PI / 2, c: '#ffe2b0', glow: 0.95 }); } k.box(0.6, 0.07, 0.42, { x: s * 0.85, z: -0.85, y: -0.06, rz: s * -0.12, c: D }); k.cyl(0.15, 0.17, 2.1, 10, { x: s * 0.5, y: -0.72, rx: PI / 2, c: P.dark, metal: 0.4 }); k.pipe([[s * 0.45, -0.3, 0.95], [s * 0.62, -0.45, 1.5], [s * 0.38, -0.55, 1.95]], 0.055, { c: P.steel, metal: 0.7 }); k.box(0.05, 0.16, 0.16, { x: s * 0.36, y: -0.63, z: 2.0, rx: 0.4, c: P.dark }); }
  k.box(0.07, 0.75, 0.45, { z: -1.45, y: -0.36, c: D }); k.torus(0.42, 0.055, { rx: 0, z: -1.72, c: P.steel, metal: 0.6, seg: 22 }); k.cyl(0.13, 0.2, 0.4, 10, { rx: PI / 2, z: -1.6, c: P.dark }); for (const s of [-1, 1]) k.cyl(0.14, 0.1, 0.2, 12, { x: s * 0.42, y: 0.5, z: 0.95, rx: PI / 2, c: P.dark });
  const p = K(); for (let i = 0; i < 4; i++) p.at(0, 0, 0, 0, () => p.box(0.1, 0.36, 0.03, { rz: (i * PI) / 2, x: -Math.sin((i * PI) / 2) * 0.02, c: P.brass, metal: 0.7 })); p.ball(0.08, { d: 1, c: P.brass });
  const l = K(); for (const s of [-1, 1]) l.cyl(0.11, 0.11, 0.04, 12, { x: s * 0.42, y: 0.5, z: 1.07, rx: PI / 2, c: '#fff6da', glow: 0.99 }); return { hull: k, prop: p, lamp: l };
}
const weeds = (k: Kit, n: number, r: number, a = 0) => { for (let i = 0; i < n; i++) { const q = a + i * 2.399, d = r * (0.75 + ((i * 7) % 5) * 0.08), x = Math.sin(q) * d, z = Math.cos(q) * d, h = 0.5 + ((i * 3) % 4) * 0.28; k.pipe([[x, 0, z], [x + 0.1, h * 0.5, z - 0.05], [x - 0.06, h, z + 0.08]], 0.05, { c: WEED[i % 3], rough: 0.9, seg: 4, len: 4 }); } };
const column = (k: Kit, x: number, z: number, h: number, c = STONE) => { k.box(0.46, 0.14, 0.46, { x, z, c: STONE2 }); k.cyl(0.16, 0.19, h, 9, { x, z, y: 0.14, c, rough: 0.9 }); k.box(0.42, 0.13, 0.42, { x, z, y: h + 0.14, c: STONE2 }); };

/** Lugares do fundo do mar. Janelas acesas: alguém deixou a luz ligada. */
export const DEEP_KITS: Record<string, () => Kit> = {
  plaza: () => {
    const k = K(); k.cyl(4.2, 4.5, 0.5, 14, { y: -0.4, c: '#84968e', rough: 1 }); k.cyl(1.9, 2.0, 0.42, 8, { c: STONE, rough: 0.9 }); k.ring(8, 1.68, () => { k.cyl(0.08, 0.1, 1.7, 7, { y: 0.42, c: '#b6c4ba' }); }, PI / 8); k.cone(2.15, 0.95, 8, { y: 2.1, c: '#4f8a86', flat: true }); k.ball(0.16, { y: 3.12, d: 1, c: '#ffd9a0', glow: 0.75 });
    for (let i = 0; i < 5; i++) k.at(Math.sin(i * 1.257 + 0.4) * 3.1, 0, Math.cos(i * 1.257 + 0.4) * 3.1, i * 1.257 + 0.4 + PI, () => { k.box(1.1, 0.1, 0.36, { y: 0.32, c: '#7f6d55' }); k.box(1.1, 0.4, 0.08, { y: 0.42, z: -0.16, c: '#7f6d55' }); }); for (const [x, z, h] of [[-3.7, -1.2, 2.1], [3.6, 1.4, 1.5], [-2.9, 2.8, 2.4]]) { k.cyl(0.06, 0.08, h, 6, { x, z, c: '#56665f' }); k.ball(0.17, { x, z, y: h + 0.12, d: 1, c: '#ffe2b0', glow: 0.8 }); } weeds(k, 14, 4.2); return k;
  },
  library: () => {
    const k = K(); k.box(6.2, 0.5, 4.6, { y: -0.3, c: STONE2 }); k.box(5.8, 0.18, 4.2, { y: 0.2, c: STONE }); k.box(4.8, 2.5, 3, { y: 0.36, z: -0.45, c: '#a3b5aa', rough: 0.9 }); for (const x of [-2.1, -1.05, 1.05, 2.1]) column(k, x, 1.55, 2.2); k.box(5.2, 0.36, 4.3, { y: 2.75, c: STONE }); k.plate([[-2.6, 0], [2.6, 0], [0, 1.05]], 0.35, { rx: 0, y: 3.1, z: 1.5, c: STONE, rough: 0.9 }); k.box(1.1, 1.7, 0.2, { z: 1.08, y: 0.36, c: '#4f7f74', metal: 0.5 }); k.box(0.05, 1.7, 0.24, { z: 1.08, y: 0.36, c: '#2f5a52' });
    for (const x of [-1.65, 1.65]) k.box(0.6, 1.1, 0.12, { x, z: 1.08, y: 0.8, c: '#ffe2b0', glow: 0.8 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.box(0.12, 1.1, 0.55, { x: s * 2.42, z: -1.4 + i * 0.95, y: 0.9, c: '#ffe2b0', glow: 0.6 }); k.box(0.5, 0.12, 0.7, { x: 2.7, z: 2.1, y: 0.35, ry: 0.6, c: '#c98a5a' }); weeds(k, 12, 3.4, 1); return k;
  },
  station: () => {
    const k = K(); k.box(6.4, 0.45, 5, { y: -0.3, c: STONE2 }); for (const z of [-2.1, 2.1]) k.box(6.2, 0.3, 0.9, { z, y: 0.12, c: STONE }); for (const z of [-0.35, 0.35]) k.box(6.4, 0.1, 0.1, { z, y: 0.16, c: '#8a5a44', metal: 0.4 }); for (let i = 0; i < 9; i++) k.box(0.2, 0.08, 1.2, { x: -2.9 + i * 0.72, y: 0.1, c: '#5e5146' });
    for (let i = 0; i < 5; i++) { const x = -2.6 + i * 1.3; if (i === 3) { k.pipe([[x, 0.3, -2.1], [x, 1.8, -2.05], [x, 2.6, -1.4]], 0.09, { c: '#6f8f8a', metal: 0.4 }); continue; } k.pipe([[x, 0.3, -2.1], [x, 1.8, -2.05], [x, 3.0, -1.1], [x, 3.35, 0], [x, 3.0, 1.1], [x, 1.8, 2.05], [x, 0.3, 2.1]], 0.09, { c: '#6f8f8a', metal: 0.4, len: 18 }); } for (const z of [-1.1, 0, 1.1]) k.box(5.4, 0.08, 0.1, { y: 3.32 - Math.abs(z) * 0.32, z, c: '#6f8f8a' });
    // Último vagão e o relógio parado às seis e doze.
    k.box(2.6, 1.15, 1.0, { x: -1.4, y: 0.42, b: 0.16, c: '#b5604a', rough: 0.8 }); k.box(2.7, 0.14, 1.06, { x: -1.4, y: 1.55, c: '#d8cdb4' }); for (let i = 0; i < 4; i++) k.box(0.4, 0.42, 1.04, { x: -2.35 + i * 0.63, y: 0.9, c: '#ffe2b0', glow: 0.7 }); for (const x of [-2.2, -0.6]) for (const z of [-0.36, 0.36]) k.cyl(0.24, 0.24, 0.12, 12, { x, z, y: 0.36, rx: PI / 2, c: P.dark });
    k.cyl(0.08, 0.1, 1.9, 7, { x: 2.3, z: 2.1, y: 0.4, c: '#56665f' }); k.cyl(0.52, 0.52, 0.2, 20, { x: 2.3, z: 2.1, y: 2.5, rx: PI / 2, c: '#f2ead6', glow: 0.55 }); k.torus(0.53, 0.06, { x: 2.3, z: 2.2, y: 2.5, rx: 0, c: '#56665f', seg: 22 }); k.box(0.05, 0.3, 0.03, { x: 2.3, z: 2.22, y: 2.22, c: P.darker }); k.box(0.05, 0.4, 0.03, { x: 2.43, z: 2.22, y: 2.34, rz: -1.25, c: P.darker }); weeds(k, 12, 3.6, 2); return k;
  },
  garden: () => {
    const k = K(); k.cyl(3.1, 3.4, 0.55, 18, { y: -0.35, c: STONE2 }); k.torus(2.75, 0.22, { y: 0.25, c: STONE, seg: 40 }); k.dome(2.65, { y: 0.25, seg: 26, c: '#bff0e2', glow: 0.55, rough: 0.05, metal: 0.3 }); for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; k.pipe([0, 0.4, 0.8, 1.2, 1.55].map((t) => [Math.sin(a) * Math.cos(t) * 2.68, 0.25 + Math.sin(t) * 2.68, Math.cos(a) * Math.cos(t) * 2.68] as [number, number, number]), 0.055, { c: '#5f8a80', metal: 0.4, seg: 5 }); } k.torus(2.1, 0.05, { y: 1.9, c: '#5f8a80', seg: 36 });
    for (let i = 0; i < 14; i++) { const a = i * 2.399, r = Math.sqrt(i / 14) * 2.2; k.ball(0.34, { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 0.5 + Math.sqrt(Math.max(0, 7 - r * r)) * 0.86, d: 0, c: i % 2 ? '#7cc95a' : '#a5e078', glow: 0.3 }); } k.box(0.9, 1.3, 0.5, { z: 2.75, y: 0, c: STONE }); k.box(0.62, 1.1, 0.54, { z: 2.76, y: 0, c: '#4f7f74' }); weeds(k, 14, 3.5, 3); return k;
  },
  wreck1: () => {
    const k = K(); k.at(0, 0.5, 0, 0.3, () => { const o = { rz: 1.02 }; void o; k.plate([[-0.95, -3.1], [0.95, -3.1], [1.05, 1.4], [0.5, 3.1], [0, 3.6], [-0.5, 3.1], [-1.05, 1.4]], 1.25, { rx: -PI / 2 + 0.0, ry: PI, y: -0.3, c: '#8a5a48', rough: 0.95 }); k.plate([[-1.02, -3.1], [1.02, -3.1], [1.1, 1.4], [0.55, 3.1], [0, 3.7], [-0.55, 3.1], [-1.1, 1.4]], 0.2, { rx: -PI / 2, ry: PI, y: 0.95, c: '#6f7f78', rough: 0.9 }); k.box(1.5, 1.2, 1.1, { z: 2.1, y: 1.1, rz: 0.08, c: '#a9b5aa' }); for (let i = 0; i < 3; i++) k.box(0.3, 0.28, 0.08, { x: -0.45 + i * 0.45, z: 1.53, y: 1.7, c: '#1d2b2b' }); k.cyl(0.24, 0.28, 0.9, 10, { z: 2.2, y: 2.25, rz: 0.2, c: '#a5604a' }); k.box(1.3, 0.14, 1.2, { z: -0.9, y: 1.12, c: '#2a3a38' }); k.box(1.0, 0.12, 0.5, { z: 0.4, y: 1.15, rz: 0.3, c: '#6f7f78' }); k.cyl(0.07, 0.07, 2.2, 6, { z: 0.3, x: 0.3, y: 1.1, rz: 0.55, c: '#6f6a5a' }); }); for (let i = 0; i < 5; i++) k.box(0.6, 0.5, 0.6, { x: 1.9 + (i % 2) * 0.5, z: -1.5 + i * 0.7, y: 0, ry: i, c: i % 2 ? '#a5604a' : '#7f8f86' }); weeds(k, 12, 2.6); return k;
  },
  wreck2: () => {
    const k = K(); k.at(0, 0.35, 0, -0.5, () => { k.plate([[-0.7, -2.1], [0.7, -2.1], [0.78, 0.9], [0.35, 2.1], [0, 2.4], [-0.35, 2.1], [-0.78, 0.9]], 0.85, { rx: -PI / 2, ry: PI, y: -0.2, c: '#4f7f99', rough: 0.9 }); k.box(1.05, 0.95, 1.3, { z: 0.5, y: 0.65, c: '#d8d2bc' }); k.box(0.7, 0.34, 0.1, { z: -0.16, y: 1.05, c: '#ffe2b0', glow: 0.6 }); k.pipe([[0, 0.7, -1.5], [0, 2.1, -1.7], [0, 2.2, -2.6]], 0.06, { c: P.steel, metal: 0.5 }); k.ball(0.32, { y: 1.55, z: -2.6, c: '#e8b04e' }); k.cyl(0.03, 0.03, 0.55, 4, { y: 1.75, z: -2.6, c: P.steel }); for (let i = 0; i < 3; i++) k.cyl(0.12, 0.12, 0.34, 8, { x: -0.35 + i * 0.35, z: -0.8, y: 0.68, c: ['#7fd6ec', '#a5e078', '#ff9ad8'][i], glow: 0.4 }); }); weeds(k, 10, 2.2, 1); return k;
  },
  vent: () => {
    const k = K(); for (const [x, z, h, r] of [[0, 0, 2.6, 0.55], [1.2, 0.5, 1.7, 0.42], [-1.0, 0.8, 2.0, 0.45], [-0.3, -1.3, 1.4, 0.38], [1.0, -1.1, 1.1, 0.32]]) { k.lathe([[r * 1.6, 0], [r * 1.05, h * 0.3], [r * 0.85, h * 0.7], [r * 0.6, h], [r * 0.3, h * 0.96], [0, h * 0.8]], 9, { x, z, y: -0.1, c: '#5b5048', rough: 1, flat: true }); k.cyl(r * 0.4, r * 0.4, 0.05, 9, { x, z, y: h * 0.88, c: '#ff8a4a', glow: 0.95 }); }
    for (let i = 0; i < 30; i++) { const a = i * 2.399, d = 1.7 + ((i * 5) % 7) * 0.2, x = Math.sin(a) * d, z = Math.cos(a) * d, h = 0.6 + ((i * 3) % 5) * 0.17; k.pipe([[x, 0, z], [x + 0.05, h * 0.6, z + 0.04], [x - 0.03, h, z]], 0.055, { c: '#f1ece0', seg: 5, len: 3 }); k.ball(0.11, { x: x - 0.03, z, y: h + 0.05, d: 0, c: '#e0483c', glow: 0.25 }); } return k;
  },
};
/** Recife: o esqueleto branco e, por cima, o coral vivo que cresce de 0 a 1. */
export function reefKits(seed: number): { bone: Kit; live: Kit } {
  const b = K(), l = K(), C = ['#ff7f6a', '#ff9ad0', '#ffc04f', '#b58bff', '#5fe0c8', '#ff6f91', '#8fe06a']; b.ball(2.1, { d: 1, s: [1.5, 0.28, 1.3], c: '#b7b3a4', rough: 1, flat: true });
  const branch = (k: Kit, x: number, z: number, h: number, r: number, c: string, g: number, a0: number) => { for (let i = 0; i < 5; i++) { const a = a0 + i * 1.257, w = h * 0.42; k.pipe([[x, 0.25, z], [x + Math.sin(a) * w * 0.35, 0.25 + h * 0.5, z + Math.cos(a) * w * 0.35], [x + Math.sin(a) * w, 0.25 + h * (0.8 + (i % 2) * 0.2), z + Math.cos(a) * w]], r, { c, glow: g, seg: 5, len: 5, rough: 0.8 }); } };
  for (let i = 0; i < 15; i++) {
    const a = seed + i * 2.399, d = 0.35 + Math.sqrt(i / 15) * 2.4, x = Math.sin(a) * d, z = Math.cos(a) * d * 0.88, h = 0.55 + ((i * 7 + seed) % 5) * 0.13, c = C[(i + Math.floor(seed)) % 7], kind = i % 4;
    if (kind === 0) { branch(b, x, z, h * 0.8, 0.055, '#e6e0d0', 0, i); branch(l, x, z, h * 1.25, 0.085, c, 0.14, i); }
    else if (kind === 1) { b.ball(0.3, { x, z, y: 0.32, s: [1, 0.75, 1], d: 1, c: '#dcd6c6', rough: 1 }); l.ball(0.42, { x, z, y: 0.38, s: [1, 0.8, 1], d: 1, c, rough: 0.9, glow: 0.1 }); for (let q = 0; q < 7; q++) l.torus(0.12, 0.028, { x: x + Math.sin(q * 0.9) * 0.24, z: z + Math.cos(q * 0.9) * 0.24, y: 0.62, seg: 8, c: '#fff1d8' }); }
    else if (kind === 2) { b.cyl(0.42, 0.12, 0.3, 9, { x, z, y: 0.25, c: '#e0dac8', rough: 1 }); l.cyl(0.7, 0.16, 0.4, 11, { x, z, y: 0.3, c, rough: 0.85, glow: 0.12 }); l.cyl(0.5, 0.12, 0.3, 10, { x: x + 0.12, z, y: 0.66, c, rough: 0.85, glow: 0.12 }); }
    else { for (let q = 0; q < 3; q++) l.cyl(0.1, 0.13, 0.5 + q * 0.2, 8, { x: x + Math.sin(q * 2.1) * 0.16, z: z + Math.cos(q * 2.1) * 0.16, y: 0.2, c, glow: 0.16 }); b.cyl(0.08, 0.12, 0.4, 8, { x, z, y: 0.2, c: '#e0dac8' }); }
  }
  return { bone: b, live: l };
}

/** Salas seladas: meia cúpula de pedra encostada no chão, com porta. `open` 0 a 2 muda porta, luz e mato. */
export function vaultKit(kind: number, open: number): Kit {
  const k = K(), S = ['#a89a86', '#8f9a92', '#a8937c', '#8d93a3'][kind], S2 = ['#867a69', '#6f7a72', '#856f5c', '#6c7284'][kind], G = open >= 2 ? '#ffe08a' : open ? '#7ef5d0' : '#6fb8e0', lit = open >= 2 ? 0.95 : 0.6;
  k.cyl(4.0, 4.3, 1.1, 14, { y: -0.95, c: S2, rough: 1 }); k.cyl(3.7, 3.85, 0.12, 14, { y: 0.12, c: S, rough: 0.95 });
  if (kind === 0) { k.cyl(2.3, 2.6, 1.9, 12, { y: 0.2, z: -0.7, c: S, rough: 0.95, flat: true }); k.dome(2.3, { y: 2.1, z: -0.7, s: [1, 0.55, 1], seg: 12, c: S2, rough: 0.95, flat: true }); }
  else if (kind === 1) { for (let i = 0; i < 4; i++) k.box(5 - i * 1.05, 0.8, 4.2 - i * 0.95, { y: 0.2 + i * 0.78, z: -0.75, c: i % 2 ? S2 : S, rough: 0.95 }); }
  else if (kind === 2) { k.box(4.6, 2.3, 3.4, { y: 0.2, z: -0.8, c: S, rough: 0.95 }); k.plate([[-2.6, 0], [2.6, 0], [1.6, 1.0], [-1.6, 1.0]], 3.5, { rx: 0, y: 2.45, z: -2.55, c: S2, rough: 0.95 }); }
  else { for (let i = 0; i < 7; i++) { const a = PI * 0.55 + (i / 6) * PI * 0.9; k.box(0.95, 2.4 + (i % 3) * 0.65, 0.75, { x: Math.sin(a) * 2.5, z: Math.cos(a) * 2.5 - 0.3, y: 0.1, ry: a, rx: -0.05, c: i % 2 ? S : S2, rough: 1 }); } k.cyl(1.9, 2.1, 2.1, 9, { y: 0.2, z: -0.7, c: S, rough: 0.95, flat: true }); k.cone(2.1, 0.9, 9, { y: 2.3, z: -0.7, c: S2, flat: true }); }
  // Portal com runas; a folha desce quando a porta abre.
  const z = kind === 1 ? 1.5 : kind === 3 ? 1.35 : kind === 0 ? 1.75 : 1.1; k.box(0.55, 2.5, 0.8, { x: -1.15, z, y: 0.15, c: S2 }); k.box(0.55, 2.5, 0.8, { x: 1.15, z, y: 0.15, c: S2 }); k.box(3.1, 0.6, 0.95, { z, y: 2.6, c: S }); k.box(1.85, 2.45, 0.2, { z: z - 0.18, y: 0.15, c: open ? '#ffd9a0' : '#20262c', glow: open >= 2 ? 0.7 : open ? 0.28 : 0 });
  if (!open) { k.box(1.8, 2.4, 0.26, { z: z + 0.06, y: 0.15, c: '#566068', metal: 0.4, rough: 0.6 }); k.torus(0.56, 0.055, { z: z + 0.22, y: 1.4, rx: 0, c: G, glow: 0.75, seg: 28 }); for (let i = 0; i < 6; i++) k.ball(0.085, { x: Math.sin(i * 1.047) * 0.56, y: 1.4 + Math.cos(i * 1.047) * 0.56, z: z + 0.24, d: 1, c: '#dff6ff', glow: 0.9 }); k.box(0.05, 2.35, 0.3, { z: z + 0.07, y: 0.17, c: '#2c343a' }); }
  else { k.box(1.8, 0.5, 0.26, { z: z + 0.06, y: 0.1, c: '#566068', metal: 0.4 }); if (open === 1) { k.box(1.1, 1.6, 0.1, { z: z - 0.06, y: 0.35, c: '#3e474e', metal: 0.4 }); k.torus(0.32, 0.04, { z: z + 0.02, y: 1.25, rx: 0, c: G, glow: 0.8, seg: 20 }); } }
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) k.box(0.2, 0.2, 0.06, { x: s * 1.15, z: z + 0.42, y: 0.55 + i * 0.5, rz: PI / 4, c: G, glow: i < open * 2 || open >= 2 ? 0.95 : lit * 0.6 }); k.cyl(0.32, 0.4, 0.55, 8, { x: s * 2.4, z: z + 0.7, y: 0.15, c: S }); if (open) { k.cone(0.22, 0.5, 7, { x: s * 2.4, z: z + 0.7, y: 0.72, c: '#ffb648', glow: 0.98 }); } }
  for (let i = 0; i < 3; i++) k.box(2 + i * 0.3, 0.12, 0.42, { z: z + 0.7 + i * 0.4, y: 0.14 - i * 0.05, c: S }); for (let i = 0; i < 11; i++) { const a = i * 2.399; if (Math.cos(a) > 0.4) continue; k.ball(0.3 + (i % 3) * 0.12, { x: Math.sin(a) * 3.5, z: Math.cos(a) * 3.3 - 0.3, y: 0.15, d: 0, ry: i, c: i % 2 ? S : S2, rough: 1 }); } return k;
}
