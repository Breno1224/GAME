import type { PartId } from '../../data/glyphs';
import { Kit, PAL } from './kit';

/** Baobá: casca de cerâmica clara, juntas de cobre, musgo nos ombros e uma árvore nas costas. Frente em +z. */
const SHELL = { c: '#e9e2d0', rough: 0.5, metal: 0.12 }, IRON = { c: '#4a555c', rough: 0.5, metal: 0.6 }, COP = { c: '#c98352', rough: 0.35, metal: 0.8 }, DARK = { c: '#252c31', rough: 0.6, metal: 0.4 }, MOSS = { c: '#6d9a45', rough: 1 }, MOSS2 = { c: '#8fb85a', rough: 1 };
export const LEG = { a: 2.35, b: 2.5, foot: 0.62, x: 1.15 }, ARM = { a: 2.35, b: 2.7, x: 2.75, y: 4.05 }, HIP = 5.15, NECK = 5.1;
const moss = (k: Kit, x: number, y: number, z: number, s: number) => k.ball(s, { ...MOSS, d: 1, x, y, z, s: [1.2, 0.42, 1] }).ball(s * 0.6, { ...MOSS2, d: 1, x: x + s * 0.7, y: y - 0.04, z: z + s * 0.5, s: [1, 0.5, 1] }).ball(s * 0.45, { ...MOSS2, d: 1, x: x - s * 0.6, y: y + 0.03, z: z - s * 0.4, s: [1, 0.6, 1] });
export function giantTorso(): Kit {
  const k = new Kit(); k.box(2.9, 1.15, 2.1, { ...IRON, y: -0.55, b: 0.4 }).box(1.5, 0.9, 2.3, { ...SHELL, y: -0.45, b: 0.35 }).cyl(1.0, 1.15, 0.8, 18, { ...DARK, y: 0.5 }); for (let i = 0; i < 3; i++) k.torus(1.12, 0.09, { ...COP, y: 0.7 + i * 0.24 });
  k.lathe([[0.95, 1.15], [1.7, 1.35], [2.12, 2.1], [2.32, 3.1], [2.2, 4.0], [1.62, 4.65], [0.86, 4.9], [0, 4.94]], 30, { ...SHELL, s: [1.1, 1, 0.84] });
  k.torus(2.13, 0.06, { ...COP, y: 2.1, s: [1.1, 0.84, 1], seg: 44 }).torus(1.74, 0.07, { ...IRON, y: 4.55, s: [1.1, 0.84, 1], seg: 40 });
  k.torus(0.78, 0.15, { ...COP, rx: 0, y: 3.15, z: 1.9 }).cyl(0.76, 0.76, 0.12, 24, { ...DARK, rx: Math.PI / 2, y: 3.15, z: 1.9 }); for (const x of [-1, 1]) { k.box(0.5, 0.1, 0.08, { ...DARK, x: x * 1.35, y: 2.45, z: 1.62, ry: x * 0.5 }).box(0.5, 0.1, 0.08, { ...DARK, x: x * 1.38, y: 2.25, z: 1.6, ry: x * 0.5 }).ball(0.7, { ...IRON, x: x * 2.3, y: ARM.y }).torus(0.74, 0.11, { ...COP, rx: 0, ry: Math.PI / 2, x: x * 2.42, y: ARM.y }); }
  k.box(0.9, 0.34, 0.06, { ...COP, y: 1.62, z: 1.66, rx: -0.42 }).cyl(0.62, 0.72, 0.36, 18, { ...IRON, y: 4.86 }); moss(k, 1.15, 4.64, -0.35, 0.62); moss(k, -1.3, 4.56, 0.2, 0.5); moss(k, 0.5, 4.86, -0.75, 0.35); return k;
}
export function giantHead(): Kit {
  const k = new Kit(); k.cyl(0.5, 0.56, 0.5, 16, { ...DARK, y: -0.1 }).torus(0.56, 0.07, { ...COP, y: 0.2 }); k.lathe([[0, 0.28], [0.8, 0.32], [1.26, 0.68], [1.36, 1.15], [1.18, 1.72], [0.72, 2.08], [0, 2.18]], 30, { ...SHELL, s: [1.06, 1, 0.98] });
  k.torus(1.34, 0.05, { ...COP, y: 1.6 - 0.36, s: [1.06, 0.98, 1], seg: 40 }).ball(0.92, { ...DARK, y: 1.13, z: 0.66, s: [1.02, 0.66, 0.76] }).torus(0.53, 0.085, { ...COP, rx: 0, y: 1.14, z: 1.3 }).cyl(0.52, 0.52, 0.08, 26, { c: '#12171b', rough: 0.25, metal: 0.4, rx: Math.PI / 2, y: 1.14, z: 1.29 });
  for (const x of [-1, 1]) k.cyl(0.42, 0.48, 0.24, 18, { ...COP, rz: Math.PI / 2, x: x * 1.42, y: 1.12 }).cyl(0.2, 0.2, 0.3, 12, { ...IRON, rz: Math.PI / 2, x: x * 1.48, y: 1.12 });
  k.pipe([[0.15, 2.1, 0], [0.18, 2.45, 0.02], [0.1, 2.75, 0.06]], 0.045, { ...MOSS2 }).ball(0.26, { ...MOSS2, d: 1, x: 0.36, y: 2.82, z: 0.05, rz: 0.5, s: [1.1, 0.22, 0.6] }).ball(0.24, { c: '#a7cf6c', rough: 1, d: 1, x: -0.16, y: 2.86, z: 0.09, rz: -0.6, s: [1.1, 0.22, 0.6] }); moss(k, -0.5, 2.0, -0.4, 0.34); return k;
}
/** Ombro no zero, braço para baixo. `m` espelha. */
export function giantArm(m: 1 | -1): Kit { const k = new Kit(); k.lathe([[0.98, -0.5], [1.12, -0.18], [1.04, 0.38], [0.6, 0.86], [0, 0.98]], 22, { ...SHELL, x: m * 0.12 }).torus(1.06, 0.06, { ...COP, x: m * 0.12, y: -0.44 }).cyl(0.5, 0.46, ARM.a - 0.3, 14, { ...IRON, y: -ARM.a + 0.15 }).torus(0.52, 0.07, { ...COP, y: -1.2 }).pipe([[m * 0.35, -0.5, -0.35], [m * 0.62, -1.3, -0.3], [m * 0.3, -2.2, -0.35]], 0.08, DARK).ball(0.6, { ...COP, y: -ARM.a }); if (m > 0) moss(k, 0.2, 0.92, 0, 0.5); else moss(k, -0.1, 0.94, -0.2, 0.36); return k; }
export function giantHand(m: 1 | -1): Kit {
  const k = new Kit(); k.lathe([[0.42, -0.2], [0.62, -0.42], [0.84, -1.3], [0.9, -2.0], [0.72, -2.3]].reverse() as [number, number][], 20, { ...SHELL }).torus(0.86, 0.06, { ...COP, y: -1.55 }).torus(0.75, 0.06, { ...COP, y: -2.26 }).box(0.36, 0.7, 0.12, { ...DARK, y: -1.3, z: 0.76, rx: -0.1 });
  k.box(1.12, 0.72, 0.62, { ...IRON, y: -3.05, b: 0.2 }); for (const i of [-1, 0, 1]) k.box(0.3, 0.62, 0.36, { ...IRON, x: i * 0.37, y: -3.6, b: 0.1 }).ball(0.17, { ...COP, x: i * 0.37, y: -3.62, d: 1 }).box(0.27, 0.46, 0.32, { ...DARK, x: i * 0.37, y: -4.02, z: 0.1, rx: -0.35, b: 0.1 }); k.box(0.3, 0.62, 0.32, { ...IRON, x: m * -0.72, y: -3.2, rz: m * -0.55, z: 0.1, b: 0.1 }); return k;
}
export function giantThigh(): Kit { const k = new Kit(); return k.ball(0.8, COP).cyl(0.6, 0.52, LEG.a - 0.3, 16, { ...IRON, y: -LEG.a + 0.15 }).lathe([[0.55, -2.0], [0.82, -1.8], [0.9, -0.8], [0.72, -0.4]], 20, { ...SHELL }).torus(0.85, 0.06, { ...COP, y: -1.72 }).ball(0.62, { ...COP, y: -LEG.a }); }
export function giantShin(): Kit { const k = new Kit(); return k.lathe([[0.9, -LEG.b + 0.1], [1.06, -LEG.b + 0.32], [0.98, -1.3], [0.68, -0.42], [0.4, -0.3]], 22, { ...SHELL }).torus(1.02, 0.07, { ...COP, y: -1.95 }).ball(0.42, { ...SHELL, y: 0.02, z: 0.4, s: [1, 1.15, 0.7] }).cyl(0.5, 0.6, 0.4, 14, { ...DARK, y: -LEG.b - 0.18 }); }
export function giantFoot(): Kit { const k = new Kit(); return k.box(1.75, 0.55, 2.5, { ...IRON, y: -LEG.foot, z: 0.25, b: 0.22 }).box(1.5, 0.3, 1.5, { ...SHELL, y: -0.2, z: 0.1, b: 0.14 }).box(1.6, 0.34, 0.5, { ...COP, y: -LEG.foot + 0.06, z: 1.35, b: 0.14 }); }
export function giantPack(): Kit {
  const k = new Kit(); k.box(2.7, 2.7, 1.2, { ...IRON, y: -1.3, z: -0.55, b: 0.3 }).box(2.1, 1.5, 0.3, { ...SHELL, y: -0.9, z: -1.18, b: 0.12 }); for (const x of [-1, 1]) k.cyl(0.42, 0.42, 1.9, 16, { ...COP, x: x * 1.55, y: -1.0, z: -0.6 }).ball(0.42, { ...COP, x: x * 1.55, y: 0.9, z: -0.6 }).ball(0.42, { ...COP, x: x * 1.55, y: -1.0, z: -0.6 }).pipe([[x * 1.55, -1.2, -0.5], [x * 1.4, -1.6, 0], [x * 0.9, -1.3, 0.2]], 0.09, DARK);
  k.cyl(1.05, 0.86, 0.62, 12, { ...SHELL, y: 1.3, z: -0.6 }).cyl(0.92, 0.92, 0.08, 12, { c: '#5a4030', rough: 1, y: 1.88, z: -0.6 }); k.cyl(0.24, 0.42, 1.35, 9, { c: '#8a6a4a', rough: 1, y: 1.9, z: -0.6 }); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.pipe([[0, 3.1, -0.6], [Math.sin(a) * 0.5, 3.5, -0.6 + Math.cos(a) * 0.5], [Math.sin(a) * 0.95, 3.8, -0.6 + Math.cos(a) * 0.95]], 0.09, { c: '#8a6a4a', rough: 1 }).ball(0.55, { ...(i % 2 ? MOSS : MOSS2), d: 1, x: Math.sin(a) * 0.98, y: 3.98, z: -0.6 + Math.cos(a) * 0.98, s: [1.15, 0.62, 1.15] }); } k.ball(0.66, { ...MOSS, d: 1, y: 4.15, z: -0.6, s: [1.2, 0.66, 1.2] });
  for (const [x, z, c] of [[0.62, -0.2, '#ff9cc2'], [-0.6, -0.95, '#ffd76a'], [0.35, -1.15, '#ffffff']] as const) k.cyl(0.02, 0.02, 0.3, 5, { ...MOSS2, x, y: 1.9, z }).ball(0.1, { c, rough: 0.9, d: 1, x, y: 2.24, z }); return k;
}
/** Folha solar, presa pela base. */
export function giantLeaf(): Kit { const k = new Kit(); return k.box(1.2, 2.5, 0.07, { c: '#1f3a5c', rough: 0.22, metal: 0.5, b: 0.03 }).box(1.32, 0.12, 0.12, { ...COP, y: -0.06 }).box(0.06, 2.5, 0.1, { ...COP }).box(1.2, 0.05, 0.1, { ...COP, y: 0.8 }).box(1.2, 0.05, 0.1, { ...COP, y: 1.65 }); }
export function giantHeart(): Kit { const k = new Kit(); k.ball(0.46, { c: '#ffcf7a', rough: 0.3, glow: 0.95, d: 3 }); for (let i = 0; i < 4; i++) k.torus(0.6, 0.05, { ...COP, rx: 0, ry: i * 0.785 }); return k.cyl(0.2, 0.26, 0.16, 12, { ...IRON, y: 0.56 }).cyl(0.26, 0.2, 0.16, 12, { ...IRON, y: -0.72 }); }
/** Terra e pedras em volta do corpo adormecido. */
export function giantMound(c: string): Kit { const k = new Kit(); for (let i = 0; i < 15; i++) { const a = i * 0.419, r = 2.9 + ((i * 7) % 5) * 0.26; k.ball(1.45 + ((i * 3) % 4) * 0.22, { c, rough: 1, d: 2, x: Math.sin(a) * r, y: -0.3, z: Math.cos(a) * r, s: [1.25, 0.62, 1] }); if (i % 3 === 0) k.ball(0.42, { c: '#8d8a84', rough: 1, d: 0, x: Math.sin(a) * (r + 1.2), y: 0.1, z: Math.cos(a) * (r + 1.2) }); } return k; }
/** Cada parte deitada, como sai da terra. */
export function giantPiece(id: PartId): Kit {
  const k = new Kit(); if (id === 'heart') return k.torus(0.95, 0.16, { ...COP, y: 0.16 }).cyl(0.8, 0.95, 0.3, 14, { ...IRON });
  if (id === 'legs') for (const x of [-1, 1]) { k.at(x * 1.15, 0.8, x * 0.4, x * 0.12, () => k.cyl(0.6, 0.6, 1.5, 16, { ...IRON, rx: Math.PI / 2, z: 1.3 }).ball(0.72, { ...COP, z: 2.1 }).ball(0.62, { ...COP, z: 0.4 }).add(giantShin().geo(), { rx: 1.57, z: 0.3 }).box(1.7, 2.2, 0.55, { ...IRON, z: -2.6, y: -0.7, b: 0.2 })); }
  if (id === 'arms') for (const x of [-1, 1]) k.at(x * 1.1, 0.75, x * 0.5, x * 0.2, () => k.ball(0.95, { ...SHELL, z: 2.1 }).cyl(0.48, 0.48, 1.8, 14, { ...IRON, rx: Math.PI / 2, z: 1.0 }).ball(0.6, { ...COP, z: 0 }).cyl(0.6, 0.88, 2, 18, { ...SHELL, rx: Math.PI / 2, z: -1.2 }).box(1.1, 0.6, 0.8, { ...IRON, z: -2.6, y: -0.4, b: 0.2 }).box(0.3, 0.32, 0.8, { ...DARK, x: 0.35, z: -3.3, y: -0.4 }).box(0.3, 0.32, 0.8, { ...DARK, x: -0.05, z: -3.35, y: -0.4 }).box(0.3, 0.32, 0.8, { ...DARK, x: -0.42, z: -3.28, y: -0.4 }));
  return k;
}
/** Placa de levitar do trenó. */
export function giantSled(): Kit { const k = new Kit(); return k.box(3.6, 0.22, 4.4, { ...IRON, y: 0.35, b: 0.1 }).box(3.3, 0.08, 4.1, { c: PAL.teal, rough: 0.4, glow: 0.7, y: 0.27 }).cyl(0.05, 0.05, 1.2, 6, { ...COP, x: -1.6, y: 0.5, z: 2 }).cyl(0.05, 0.05, 1.2, 6, { ...COP, x: 1.6, y: 0.5, z: 2 }); }
/** Pedra escrita: laje de pé, com musgo e pedras na base. A frente fica em +z. */
export function writtenStone(kind: number, twin: boolean): Kit {
  const k = new Kit(), h = twin ? 3.1 : 2.5 + (kind % 3) * 0.25, w = twin ? 2.2 : 1.6 + (kind % 2) * 0.2, c = ['#8f8b84', '#9a8f80', '#7f8790', '#968a92'][kind % 4], s = (u: number) => ((kind * 13 + u * 7) % 5) * 0.045;
  k.plate([[-w / 2, 0], [w / 2, 0], [w / 2 - 0.04 - s(1), h * 0.72], [w * 0.3 - s(2), h], [-w * 0.22 + s(3), h * 0.97], [-w / 2 + 0.05 + s(4), h * 0.76]], 0.5, { c, rough: 0.96, z: -0.25, rx: 0 }); for (let i = 0; i < 6; i++) { const a = i * 1.05 + kind; k.ball(0.26 + s(i) * 1.6, { c: i % 2 ? '#7d7a74' : c, rough: 1, d: 0, x: Math.sin(a) * w * 0.7, y: 0.05, z: Math.cos(a) * 0.62 }); }
  k.ball(0.32, { ...MOSS, d: 1, x: -w * 0.32, y: h * 0.8, z: -0.05, s: [1, 0.5, 0.9] }).ball(0.2, { ...MOSS2, d: 1, x: w * 0.4, y: 0.35, z: 0.18, s: [0.7, 1.2, 0.5] }).ball(0.26, { ...MOSS2, d: 1, x: 0, y: h * 0.98, z: -0.05, s: [1.4, 0.35, 0.9] }); return k;
}
/** Fardo de carga entre as mãos. */
export function giantLoad(): Kit { const k = new Kit(); return k.box(2.6, 1.5, 1.7, { c: '#a97a50', rough: 0.9, b: 0.1 }).box(2.7, 0.14, 1.8, { ...IRON, y: 0.2 }).box(2.7, 0.14, 1.8, { ...IRON, y: 1.1 }).box(1.1, 0.5, 0.9, { ...SHELL, x: -0.6, y: 1.5 }).cyl(0.22, 0.22, 1.9, 10, { ...COP, rz: Math.PI / 2, x: 0.3, y: 1.72, z: 0.4 }).cyl(0.22, 0.22, 1.9, 10, { ...COP, rz: Math.PI / 2, x: 0.3, y: 1.72, z: -0.05 }); }
