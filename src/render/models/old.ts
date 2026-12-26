import { hash01 } from '../../core/rng';
import { DIAL } from '../../data/sundial';
import { Kit, PAL } from './kit';


const PI = Math.PI, STONE = { c: '#b9ab8f', rough: 0.96 }, DARK = { c: '#8b7f69', rough: 0.98 }, BRASS = { c: PAL.brass, metal: 0.75, rough: 0.36 };
/** Baú meio enterrado; aberto, sobra a tampa caída e um pouco de palha. */
export function chest(open: boolean): Kit {
  const k = new Kit(); k.ball(1.0, { y: -0.18, s: [1.25, 0.32, 1.0], d: 2, c: '#8a6a4a', rough: 1 }); for (let i = 0; i < 7; i++) { const a = i * 0.9; k.ball(0.09 + hash01(i, 3) * 0.12, { x: Math.sin(a) * (0.95 + hash01(i, 4) * 0.3), y: 0.02, z: Math.cos(a) * (0.75 + hash01(i, 5) * 0.3), d: 0, c: i % 2 ? '#7d6a55' : '#9a8f80', rough: 1 }); }
  k.at(0, 0, 0, 0.35, () => { k.box(1.05, 0.42, 0.62, { y: 0.04, rz: 0.12, c: '#7a5236', rough: 0.85 }); for (const x of [-0.36, 0.36]) k.box(0.08, 0.46, 0.66, { x, y: 0.04 + x * 0.12, rz: 0.12, ...BRASS }); k.box(0.14, 0.16, 0.05, { y: 0.28, z: 0.33, rz: 0.12, ...BRASS });
    if (open) { k.box(0.92, 0.03, 0.5, { y: 0.43, rz: 0.12, c: '#2c2019' }).box(1.05, 0.12, 0.64, { y: 0.02, z: -0.72, rx: 1.15, c: '#8a5f3e' }); for (let i = 0; i < 6; i++) k.box(0.3, 0.02, 0.03, { x: -0.3 + i * 0.12, y: 0.47, z: hash01(i, 8) * 0.3 - 0.15, ry: i, c: '#d9c27a' }); }
    else { k.cyl(0.31, 0.31, 1.04, 14, { x: -0.03, y: 0.5, rz: PI / 2 + 0.12, c: '#8a5f3e', rough: 0.85 }); for (const x of [-0.36, 0.36]) k.cyl(0.325, 0.325, 0.08, 14, { x: x - 0.03, y: 0.5 + x * 0.12, rz: PI / 2 + 0.12, ...BRASS }); k.box(0.24, 0.05, 0.16, { x: 0.1, y: 0.83, ry: 0.5, c: '#b5493a' }).box(0.22, 0.03, 0.14, { x: 0.1, y: 0.84, ry: 0.5, c: '#efe6d2' }); } }); return k;
}
/** Disco de pedra em pé, virado para +z, com o centro na origem. */
export function dialDisc(): Kit {
  const k = new Kit(), r = DIAL.r, up = { rx: PI / 2 }; k.cyl(r, r, 0.42, 48, { ...up, z: -0.5, ...DARK }).cyl(r - 0.16, r - 0.12, 0.1, 48, { ...up, z: -0.1, ...STONE }); k.torus(r - 0.3, 0.045, { rx: 0, ...BRASS, seg: 60 }).torus(1.28, 0.04, { rx: 0, ...BRASS, seg: 40 });
  for (let i = 0; i < 60; i++) { const a = (i / 60) * PI * 2; k.at(0, 0, 0, 0, () => k.box(i % 5 ? 0.03 : 0.07, i % 5 ? 0.1 : 0.2, 0.03, { x: Math.sin(a) * (r - 0.44), y: Math.cos(a) * (r - 0.44) - (i % 5 ? 0.05 : 0.1), rz: -a, c: '#6f6455', rough: 1 })); }
  for (let i = 0; i < 9; i++) { const a = hash01(i, 31) * 6.28, q = r - 0.02; k.ball(0.12 + hash01(i, 32) * 0.13, { x: Math.sin(a) * q, y: Math.cos(a) * q, z: -0.28, s: [1.2, 0.7, 1], d: 1, c: i % 2 ? '#6f8a4a' : '#5f7a44', rough: 1 }); } k.box(0.05, 0.9, 0.02, { x: 1.62, y: 0.7, z: 0.005, rz: 0.5, c: '#6a604f' }).box(0.04, 0.5, 0.02, { x: 1.86, y: 0.52, z: 0.005, rz: -0.4, c: '#6a604f' }); return k;
}
/** Chão: degraus, dois apoios de pedra e o piso em frente. `h` é a altura do centro do disco. */
export function dialBase(h: number): Kit {
  const k = new Kit(); k.box(5.6, 0.34, 2.1, { y: -0.1, z: -0.3, ...DARK }).box(4.4, 0.3, 1.5, { y: 0.22, z: -0.3, ...STONE }); for (const s of [-1, 1]) k.box(0.62, h * 0.72, 0.95, { x: s * 1.75, y: 0.3, z: -0.42, rz: s * 0.1, ...DARK }).box(0.76, 0.16, 1.1, { x: s * 1.66, y: 0.3 + h * 0.7, z: -0.42, rz: s * 0.1, ...STONE });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) if (hash01(i * 5 + j, 41) > 0.16) k.box(0.92, 0.1, 0.72, { x: (i - 2) * 0.98 + (hash01(i + j * 7, 42) - 0.5) * 0.1, y: -0.05 + hash01(i, j + 43) * 0.03, z: 1.2 + j * 0.78, ry: (hash01(i, j + 44) - 0.5) * 0.09, c: (i + j) % 2 ? '#a89a80' : '#9b8d74', rough: 1 }); for (let i = 0; i < 6; i++) k.ball(0.16 + hash01(i, 21) * 0.2, { x: (i % 2 ? 1 : -1) * (2.7 + hash01(i, 22) * 0.5), y: 0, z: -0.8 + i * 0.6, d: 0, c: i % 2 ? '#8b7f69' : '#7d7a74', rough: 1 }); return k;
}
/** Anel móvel no centro do disco e haste que faz a sombra. */
export function dialRing(): Kit { const k = new Kit(); k.cyl(0.98, 0.98, 0.09, 36, { rx: PI / 2, z: -0.01, c: '#9b8d74', rough: 0.9 }).torus(0.94, 0.055, { rx: 0, z: 0.1, ...BRASS, seg: 40 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; k.box(0.1, 0.2, 0.08, { x: Math.sin(a) * 0.74, y: Math.cos(a) * 0.74 - 0.1, z: 0.1, rz: -a, ...BRASS }); } return k; }
export function gnomon(): Kit { const k = new Kit(); return k.cyl(0.06, 0.12, 1.3, 10, { rx: PI / 2, ...STONE }).ball(0.1, { z: 1.3, ...BRASS, d: 2 }).cyl(0.2, 0.26, 0.1, 14, { rx: PI / 2, z: 0.08, ...BRASS }); }
/** Coroa de girar, presa no piso. */
export function dialCrown(): Kit { const k = new Kit(); k.torus(0.62, 0.05, { y: 0.92, ...BRASS, seg: 32 }).cyl(0.1, 0.1, 0.2, 12, { y: 0.82, ...BRASS }); k.ring(6, 0, () => k.box(0.05, 0.05, 0.6, { y: 0.9, z: 0.32, ...BRASS }).ball(0.075, { y: 0.92, z: 0.68, c: '#b5493a', d: 1 })); return k; }
export const dialPost = (): Kit => new Kit().cyl(0.17, 0.3, 0.86, 10, { ...STONE }).cyl(0.36, 0.4, 0.1, 12, { ...DARK });
/** Luz de uma trava: gota de âmbar presa no anel. */
export function dialLamp(): Kit { const k = new Kit(); return k.cyl(0.13, 0.13, 0.06, 14, { rx: PI / 2, z: 0.05, ...BRASS }).ball(0.095, { z: 0.12, s: [1, 1, 0.7], d: 2, c: '#ffb14a', glow: 0.55, rough: 0.3 }); }
/** O que sai do centro quando tudo se abre: uma esfera armilar devagar. */
export function armillary(): Kit { const k = new Kit(); k.ball(0.2, { c: '#5f86a8', rough: 0.4, d: 2 }).torus(0.62, 0.025, { ...BRASS, seg: 40 }).torus(0.52, 0.02, { rx: PI / 2 + 0.7, ry: 0.4, ...BRASS, seg: 40 }).torus(0.42, 0.018, { rx: 0.5, ry: 0.9, c: '#c9d6dc', metal: 0.7, rough: 0.3, seg: 36 }).ball(0.05, { x: 0.62, c: '#ffcf7a', glow: 0.5, d: 1 }); return k; }
