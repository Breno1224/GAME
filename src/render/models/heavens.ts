import * as THREE from 'three';
import type { Model, Part } from './buildings';
import { rockKit } from './asteroids';
import { Kit, PAL as P } from './kit';

/** Observatório, antena de longo alcance, enfeites do céu e presentes das outras colônias; e tudo o que fica na lua. */
const PI = Math.PI, K = () => new Kit();
const M = (body: Kit, parts: Part[] = [], vent?: Model['vent']): Model => ({ body, parts, vent });
const SEL = '#bfe0ff', LUNA = '#dcd8ce';
const lamp = (k: Kit, x: number, y: number, z: number, c = '#ffd9a0', r = 0.12) => k.ball(r, { x, y, z, d: 1, c, glow: 0.95, night: true });
/** Cristal facetado de selenita. */
const shard = (k: Kit, x: number, z: number, h: number, r: number, tilt = 0, ry = 0, y = 0, c = SEL) => k.at(x, y, z, ry, () => { k.cyl(r * 0.86, r, h * 0.7, 6, { c, glow: 0.42, rough: 0.12, metal: 0.2, rx: tilt, y: h * 0.35 }); k.cone(r * 0.86, h * 0.4, 6, { c: '#e6f4ff', glow: 0.6, rough: 0.1, rx: tilt, y: h * 0.35 + Math.cos(tilt) * h * 0.55, z: Math.sin(tilt) * h * 0.55 }); });

export const MAKE5 = {
  observatory: () => {
    const k = K(); k.cyl(2.95, 3.15, 1.2, 10, { y: -0.92, c: '#a8a7a0', rough: 0.9 }); k.cyl(2.7, 2.8, 0.08, 10, { y: 0.27, c: '#c4c1b6', rough: 0.85 });
    k.cyl(1.85, 2.05, 2.1, 18, { y: 0.32, c: '#efeae0', rough: 0.75 }); k.torus(2.0, 0.09, { y: 0.55, c: '#33507a', seg: 40 }); k.torus(1.93, 0.13, { y: 2.42, c: '#33507a', metal: 0.3, seg: 40 }); k.cyl(1.86, 1.86, 0.12, 24, { y: 2.42, c: P.dark, metal: 0.4 });
    for (let i = 0; i < 7; i++) { const a = PI * 0.34 + (i / 7) * PI * 1.55; k.box(0.34, 0.7, 0.1, { x: Math.sin(a) * 1.94, z: Math.cos(a) * 1.94, y: 1.05, ry: a, c: '#bfe0ff', glow: 0.75, night: true, rough: 0.1 }); }
    k.box(0.95, 1.5, 0.3, { z: 1.9, y: 0.3, c: '#33507a' }); k.box(0.7, 1.25, 0.34, { z: 1.9, y: 0.32, c: '#8a5f3e', rough: 0.8 }); k.box(1.2, 0.12, 0.9, { z: 2.25, y: 1.85, c: '#33507a' }); k.box(1.3, 0.13, 0.5, { z: 2.55, y: 0.28, c: '#c4c1b6' }); lamp(k, 0.68, 1.55, 2.2); lamp(k, -0.68, 1.55, 2.2);
    // Terraço com luneta pequena e escada para as crianças.
    k.box(1.3, 0.55, 1.1, { x: -2.0, z: -1.0, y: 0.28, ry: 0.5, c: '#d6cfbf', rough: 0.85 }); k.at(-2.05, 0.83, -1.05, 0.5, () => { for (let i = 0; i < 3; i++) k.cyl(0.02, 0.025, 0.72, 4, { x: Math.sin(i * 2.09) * 0.14, z: Math.cos(i * 2.09) * 0.14, y: 0.0, c: P.wood }); k.cyl(0.075, 0.1, 0.85, 10, { y: 0.86, rx: 0.95, c: P.brass, metal: 0.75, rough: 0.3 }); });
    const d = K(); d.dome(1.84, { seg: 26, c: '#f4f1ea', rough: 0.4, metal: 0.25 }); for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2 + 0.31; d.pipe([0, 0.4, 0.8, 1.15, 1.45].map((t) => [Math.sin(a) * Math.cos(t) * 1.855, Math.sin(t) * 1.855, Math.cos(a) * Math.cos(t) * 1.855] as [number, number, number]), 0.022, { c: '#b9bdbd', metal: 0.5, seg: 4 }); }
    // Fenda aberta: um arco escuro com trilhos, e o telescópio saindo dela.
    for (let i = 0; i < 9; i++) { const t = 0.12 + i * 0.18; d.box(0.74, 0.34, 0.06, { y: Math.sin(t) * 1.86 - 0.17 * Math.cos(t), z: Math.cos(t) * 1.86 + 0.02, rx: -t, c: '#141c2c', rough: 0.9, b: 0.01 }); for (const s of [-1, 1]) d.box(0.07, 0.36, 0.12, { x: s * 0.4, y: Math.sin(t) * 1.88 - 0.17 * Math.cos(t), z: Math.cos(t) * 1.88 + 0.02, rx: -t, c: '#33507a', b: 0.01 }); }
    d.at(0, 0.5, 0.35, 0, () => { d.cyl(0.3, 0.34, 2.35, 14, { rx: 0.72, y: 0.95, z: 0.88, c: '#dfe4e6', rough: 0.35, metal: 0.4 }); d.cyl(0.36, 0.36, 0.22, 14, { rx: 0.72, y: 1.76, z: 1.6, c: '#33507a', metal: 0.4 }); d.cyl(0.27, 0.27, 0.05, 14, { rx: 0.72, y: 1.855, z: 1.685, c: '#8fd0ff', glow: 0.75, rough: 0.05 }); d.cyl(0.09, 0.1, 0.9, 8, { rx: 0.72, x: 0.36, y: 0.8, z: 0.74, c: P.brass, metal: 0.8, rough: 0.3 }); });
    return M(k, [{ kit: d, at: [0, 2.5, 0], anim: 'sway', speed: 0.11, amp: 1.5, always: true }], [0, 4, 0]);
  },
  relay: () => {
    const k = K(); k.cyl(2.95, 3.15, 1.2, 8, { y: -0.92, ry: PI / 8, c: '#9d9b95', rough: 0.92 }); k.cyl(2.7, 2.8, 0.08, 8, { y: 0.27, ry: PI / 8, c: '#b8b5ac', rough: 0.85 });
    // Torre de treliça em três pés.
    k.ring(3, 0, () => { k.pipe([[0, 0.25, 1.75], [0, 2.7, 0.95], [0, 4.7, 0.35]], 0.11, { c: '#e6e2d8', metal: 0.25, rough: 0.5 }); k.box(0.7, 0.28, 0.7, { z: 1.8, y: 0.28, c: P.dark, metal: 0.4 }); });
    for (const [y, r] of [[1.3, 1.42], [2.5, 1.02], [3.7, 0.65]]) { for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2, b = ((i + 1) / 3) * PI * 2; k.pipe([[Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(b) * r, y, Math.cos(b) * r]], 0.055, { c: '#c8503c', len: 1 }); } }
    k.cyl(0.42, 0.5, 0.5, 12, { y: 4.55, c: P.dark, metal: 0.5 }); k.torus(0.47, 0.05, { y: 4.85, c: P.violet, glow: 0.8, seg: 24 });
    k.box(1.5, 1.15, 1.2, { x: 0.15, z: -0.15, y: 0.3, c: '#dfe3e4', rough: 0.6 }); k.box(1.65, 0.12, 1.35, { x: 0.15, z: -0.15, y: 1.45, c: '#5a4b8a' }); k.box(1.0, 0.4, 0.08, { x: 0.15, z: 0.47, y: 0.85, c: '#d6c8ff', glow: 0.75, night: true, rough: 0.1 });
    for (let i = 0; i < 4; i++) lamp(k, Math.sin(i * PI / 2 + PI / 4) * 2.45, 0.5, Math.cos(i * PI / 2 + PI / 4) * 2.45, P.violet, 0.09);
    const d = K(); d.cyl(0.2, 0.26, 0.7, 10, { c: P.dark, metal: 0.5 }); d.at(0, 0.85, 0, 0, () => {
      const g = new THREE.LatheGeometry([[0, 0], [0.7, 0.1], [1.35, 0.42], [1.85, 0.95], [1.92, 0.98], [1.86, 1.06], [1.3, 0.54], [0.66, 0.2], [0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 26); d.add(g, { rx: 0.72, c: '#f4f1ea', rough: 0.45, metal: 0.1 });
      const f = (r: number, h: number, a: number): [number, number, number] => { const x = Math.sin(a) * r, z = Math.cos(a) * r, c = Math.cos(0.72), s = Math.sin(0.72); return [x, h * c - z * s, h * s + z * c]; };
      for (let i = 0; i < 3; i++) d.pipe([f(1.5, 0.62, i * 2.09), f(0.12, 2.05, i * 2.09)], 0.03, { c: P.steel, metal: 0.6, len: 1 }); const t = f(0, 2.05, 0); d.ball(0.17, { x: t[0], y: t[1], z: t[2], c: P.violet, glow: 0.98, d: 1 }); d.torus(1.88, 0.045, { rx: PI / 2 + 0.72, y: f(0, 1.0, 0)[1], z: f(0, 1.0, 0)[2], c: P.violet, glow: 0.45, seg: 40 });
    });
    return M(k, [{ kit: d, at: [0, 5, 0], anim: 'sway', speed: 0.16, amp: 0.9 }], [0, 5.6, 0]);
  },
  moonLamp: () => {
    const k = K(); k.cyl(0.42, 0.52, 0.55, 8, { y: -0.35, c: '#8f8a96', rough: 0.85 }); k.lathe([[0.3, 0.2], [0.12, 0.42], [0.075, 0.9], [0.06, 1.55]], 10, { c: '#4d5670', metal: 0.5, rough: 0.4 });
    k.pipe([[0, 1.5, 0], [0.05, 2.0, 0], [0.32, 2.28, 0], [0.58, 2.12, 0]], 0.045, { c: '#4d5670', metal: 0.5 }); k.torus(0.3, 0.04, { x: 0.02, y: 1.98, rx: 0, arc: PI * 1.25, rz: PI * 0.62, c: '#d9c98f', metal: 0.7, seg: 24 });
    const l = K(); l.cyl(0.014, 0.014, 0.16, 4, { y: -0.16, c: '#d9c98f' }); l.at(0, -0.44, 0, 0, () => { l.cone(0.17, 0.26, 6, { y: 0.02, c: '#eaf5ff', glow: 0.98, night: true, rough: 0.1 }); l.cyl(0.17, 0.02, 0.26, 6, { y: -0.24, c: SEL, glow: 0.98, night: true, rough: 0.1 }); l.torus(0.19, 0.018, { y: 0.02, c: '#d9c98f', metal: 0.8, seg: 18 }); });
    return M(k, [{ kit: l, at: [0.58, 2.12, 0], anim: 'rock', speed: 1.1, amp: 0.09, always: true }], [0.5, 1.8, 0]);
  },
  skyStone: () => {
    const k = K(); k.cyl(1.4, 1.5, 0.55, 8, { y: -0.35, c: '#7d7682', rough: 0.95 }); k.cyl(1.12, 1.2, 0.2, 8, { y: 0.2, c: '#a59daa', rough: 0.85 }); k.cyl(0.42, 0.58, 0.75, 8, { y: 0.38, c: '#8d8593', rough: 0.8 }); k.torus(0.5, 0.05, { y: 1.12, c: '#d9c98f', metal: 0.8, seg: 24 });
    k.at(0, 1.78, 0, 0.6, () => rockKit('noble', 4102, k, 8), 0.72);
    k.box(0.62, 0.26, 0.05, { y: 0.66, z: 0.53, c: '#d9c98f', metal: 0.7 }); return M(k, [], [0, 1.8, 0]);
  },
  starGarden: () => {
    const k = K(); k.cyl(1.8, 1.9, 0.6, 14, { y: -0.36, c: '#6f6a80', rough: 0.95 }); k.ring(14, 1.74, () => k.box(0.72, 0.26, 0.24, { y: 0.05, c: '#a7a1b8', rough: 0.85 })); k.cyl(1.62, 1.62, 0.06, 20, { y: 0.24, c: '#33304a', rough: 1 });
    // Caminho em estrela de cinco pontas, com poeira que brilha no escuro.
    for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2, b = ((i + 2) / 5) * PI * 2; k.pipe([[Math.sin(a) * 1.42, 0.31, Math.cos(a) * 1.42], [Math.sin(b) * 1.42, 0.31, Math.cos(b) * 1.42]], 0.035, { c: '#ffd9f2', glow: 0.9, night: true, len: 1, seg: 5 }); k.ball(0.11, { x: Math.sin(a) * 1.42, y: 0.38, z: Math.cos(a) * 1.42, d: 1, c: '#fff3fb', glow: 0.98, night: true }); }
    const C = ['#ff9ad8', '#b79bff', '#8fd6ff', '#ffe08a']; for (let i = 0; i < 26; i++) { const a = i * 2.399, r = 0.28 + Math.sqrt(i / 26) * 1.18, h = 0.28 + ((i * 7) % 5) * 0.08, x = Math.sin(a) * r, z = Math.cos(a) * r; k.cyl(0.014, 0.02, h, 4, { x, z, y: 0.28, c: '#4f8a5a' }); for (let j = 0; j < 5; j++) k.ball(0.055, { x: x + Math.sin(j * 1.257) * 0.07, z: z + Math.cos(j * 1.257) * 0.07, y: 0.3 + h, d: 0, c: C[i % 4], glow: 0.55, night: true }); k.ball(0.04, { x, z, y: 0.32 + h, d: 0, c: '#fff6d0', glow: 0.9, night: true }); }
    k.cyl(0.16, 0.22, 0.4, 8, { y: 0.28, c: '#a7a1b8' });
    const s = K(); for (let i = 0; i < 5; i++) s.at(0, 0, 0, 0, () => s.cone(0.13, 0.42, 4, { rz: (-i / 5) * PI * 2, x: Math.sin((i / 5) * PI * 2) * 0.27, y: Math.cos((i / 5) * PI * 2) * 0.27, c: '#ffeefa', glow: 0.9, night: true, s: [1, 1, 0.55] })); s.ball(0.2, { d: 1, s: [1, 1, 0.6], c: '#ffeefa', glow: 0.9, night: true });
    return M(k, [{ kit: s, at: [0, 1.15, 0], anim: 'spin', speed: 0.5, always: true }], [0, 1, 0]);
  },
  // ------------------------------------------------------------ presentes
  pergola: () => {
    const k = K(); k.cyl(2.0, 2.1, 0.55, 12, { y: -0.36, c: '#c2ab88', rough: 0.95 }); k.cyl(1.8, 1.82, 0.05, 12, { y: 0.19, c: P.wood2, rough: 0.95 });
    for (const x of [-1.35, 1.35]) for (const z of [-1, 1]) { k.box(0.17, 2.35, 0.17, { x, z, y: 0.2, c: '#a5733f', rough: 0.85 }); k.box(0.1, 0.1, 0.75, { x, z: z * 0.78, y: 2.1, rx: z * 0.78, c: '#a5733f' }); }
    for (const z of [-1, 1]) k.box(3.5, 0.16, 0.14, { z, y: 2.5, c: '#a5733f' }); for (let i = 0; i < 8; i++) k.box(0.1, 0.13, 2.75, { x: -1.55 + i * 0.443, y: 2.64, c: i % 2 ? '#b98650' : '#a5733f' });
    // Trepadeira de maracujá, com flor roxa e fruto amarelo.
    for (const [x, z] of [[-1.35, -1], [1.35, 1], [-1.35, 1]]) k.pipe([[x + 0.12, 0.2, z], [x - 0.12, 0.8, z + 0.1], [x + 0.13, 1.4, z - 0.08], [x - 0.08, 2.0, z + 0.1], [x, 2.75, z * 0.8]], 0.035, { c: '#5e7a3a' });
    for (let i = 0; i < 46; i++) { const a = i * 2.399, r = Math.sqrt(i / 46), x = Math.sin(a) * r * 1.68, z = Math.cos(a) * r * 1.28; k.ball(0.2 + (i % 4) * 0.035, { x, z, y: 2.82 + (i % 3) * 0.05, d: 0, s: [1, 0.6, 1], ry: i, c: ['#4f8f3a', '#69ab48', '#83c25a', '#3f7a34'][i % 4], rough: 0.9 }); if (i % 6 === 1) k.ball(0.1, { x, z, y: 2.52 - (i % 5) * 0.05, d: 1, c: '#f2c53d', rough: 0.5 }); if (i % 5 === 2) { k.torus(0.1, 0.04, { x, z, y: 2.98, c: '#9a6ad0', seg: 8, glow: 0.12 }); k.ball(0.05, { x, z, y: 3.0, d: 0, c: '#fff1f8' }); } }
    k.box(1.7, 0.09, 0.45, { z: -0.72, y: 0.55, c: '#b98650' }); k.box(1.7, 0.42, 0.07, { z: -0.95, y: 0.72, rx: -0.12, c: '#b98650' }); for (const x of [-0.7, 0.7]) k.box(0.1, 0.38, 0.4, { x, z: -0.72, y: 0.2, c: '#a5733f' });
    const l = K(); l.cyl(0.012, 0.012, 0.4, 4, { y: -0.4, c: P.dark }); l.cyl(0.11, 0.13, 0.24, 8, { y: -0.66, c: '#ffd9a0', glow: 0.95, night: true }); l.cone(0.17, 0.11, 8, { y: -0.42, c: '#8a4a3a' }); return M(k, [{ kit: l, at: [0, 2.6, 0.1], anim: 'rock', speed: 1.2, amp: 0.1, always: true }], [0, 2.9, 0]);
  },
  teapot: () => {
    const k = K(), C = '#4f8ea8', G = '#e8c46a'; k.cyl(1.9, 2, 0.55, 14, { y: -0.36, c: '#b7ab9c', rough: 0.95 }); k.cyl(1.7, 1.72, 0.05, 14, { y: 0.19, c: '#d8cdbb', rough: 0.9 });
    // Bule do tamanho de um armário, sempre com água quente.
    k.ring(3, 0.55, () => k.cyl(0.07, 0.1, 0.4, 7, { y: 0.2, c: G, metal: 0.7, rough: 0.35 })); k.lathe([[0, 0.5], [0.55, 0.52], [0.88, 0.85], [0.92, 1.2], [0.72, 1.62], [0.46, 1.8], [0, 1.82]], 24, { c: C, rough: 0.25, metal: 0.15 }); k.torus(0.92, 0.035, { y: 1.05, c: G, metal: 0.7, seg: 36 }); k.torus(0.74, 0.03, { y: 1.6, c: G, metal: 0.7, seg: 30 });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; k.ball(0.075, { x: Math.sin(a) * 0.9, z: Math.cos(a) * 0.9, y: 1.32, d: 0, c: '#f3ead8' }); }
    k.pipe([[0.8, 0.95, 0], [1.2, 1.05, 0], [1.35, 1.5, 0], [1.6, 1.78, 0]], 0.13, { c: C, rough: 0.25, seg: 9 }); k.torus(0.13, 0.035, { x: 1.62, y: 1.8, rx: 1.1, ry: PI / 2, c: G, metal: 0.7, seg: 14 }); k.torus(0.42, 0.075, { x: -1.0, y: 1.25, rx: 0, c: C, rough: 0.25, seg: 22 });
    k.box(1.5, 0.08, 0.6, { z: 1.15, y: 0.62, c: P.wood2 }); for (const x of [-0.6, 0.6]) k.box(0.09, 0.45, 0.5, { x, z: 1.15, y: 0.2, c: P.wood }); for (let i = 0; i < 4; i++) { k.cyl(0.09, 0.06, 0.12, 10, { x: -0.5 + i * 0.33, z: 1.1 + (i % 2) * 0.14, y: 0.7, c: i % 2 ? C : '#e0704a', rough: 0.3 }); k.cyl(0.075, 0.075, 0.015, 10, { x: -0.5 + i * 0.33, z: 1.1 + (i % 2) * 0.14, y: 0.805, c: '#a8622c' }); }
    const l = K(); l.dome(0.46, { s: [1, 0.55, 1], c: C, rough: 0.25 }); l.ball(0.1, { y: 0.3, c: G, metal: 0.7, d: 1 }); return M(k, [{ kit: l, at: [0, 1.81, 0], anim: 'bob', speed: 2.6, amp: 0.03, always: true }], [1.65, 1.95, 0]);
  },
  chime: () => {
    const k = K(); k.cyl(1.35, 1.45, 0.5, 12, { y: -0.34, c: '#c9a06a', rough: 0.95 }); k.ring(9, 1.28, (i) => k.ball(0.14 + (i % 3) * 0.03, { y: 0.16, d: 0, ry: i, c: i % 2 ? '#d9b98a' : '#b98a5a', rough: 1 }));
    k.cyl(0.09, 0.15, 3.3, 8, { y: 0.1, c: '#8d5a3a', rough: 0.85 }); k.ring(3, 0, () => k.pipe([[0, 3.05, 0], [0, 3.3, 0.5], [0, 3.15, 1.0]], 0.05, { c: '#8d5a3a' })); k.torus(0.98, 0.045, { y: 3.12, c: '#c98a4a', metal: 0.5, seg: 34 });
    // Vela de areia fundida no alto: gira quando o vento sopra.
    const v = K(); v.cyl(0.03, 0.03, 0.5, 5, { c: '#5a4a40' }); for (const s of [-1, 1]) v.plate([[0, 0], [0.52, 0.12], [0.4, 0.4], [0, 0.42]], 0.02, { rx: 0, ry: s > 0 ? 0 : PI, y: 0.12, c: s > 0 ? '#ffc06a' : '#5fd0c8', glow: 0.25, rough: 0.1 });
    const c = K(); for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2, L = 0.75 + ((i * 4) % 9) * 0.12, x = Math.sin(a) * 0.96, z = Math.cos(a) * 0.96; c.cyl(0.009, 0.009, 0.28, 3, { x, z, y: -0.28, c: '#e8dcc0' }); c.cyl(0.055, 0.055, L, 8, { x, z, y: -0.28 - L, c: ['#e0b060', '#c98a4a', '#8fd8d0'][i % 3], metal: 0.8, rough: 0.22 }); } c.cyl(0.01, 0.01, 1.0, 3, { y: -1.0, c: '#e8dcc0' }); c.cyl(0.24, 0.24, 0.05, 14, { y: -1.04, c: P.wood2 });
    return M(k, [{ kit: v, at: [0, 3.35, 0], anim: 'wind', speed: 1.6, always: true }, { kit: c, at: [0, 3.12, 0], anim: 'rock', speed: 1.4, amp: 0.07, always: true }], [0, 3, 0]);
  },
  sauna: () => {
    const k = K(); k.cyl(1.95, 2.05, 0.55, 10, { y: -0.36, c: '#8f8a84', rough: 0.95 }); k.cyl(1.78, 1.8, 0.05, 10, { y: 0.19, c: '#b8b0a4', rough: 0.95 });
    // Barril de toras com telhado de grama e chaminé.
    k.at(0, 0, -0.15, 0, () => { for (let i = 0; i < 7; i++) { const y = 0.22 + i * 0.235; for (const x of [-1.05, 1.05]) k.cyl(0.125, 0.125, 2.35, 8, { x, y: y + 0.12, rx: PI / 2, c: i % 2 ? '#9a6238' : '#aa7042', rough: 0.9 }); for (const z of [-1.0, 1.0]) k.cyl(0.125, 0.125, 2.4, 8, { z, y: y + 0.24 - 0.12, rz: PI / 2, c: i % 2 ? '#aa7042' : '#9a6238', rough: 0.9 }); }
      for (const s of [-1, 1]) { k.box(1.65, 0.14, 2.75, { x: s * 0.68, y: 2.02, rz: -s * 0.5, c: '#6d4a30' }); k.box(1.6, 0.12, 2.6, { x: s * 0.7, y: 2.13, rz: -s * 0.5, c: '#6f9a4a', rough: 1 }); } k.plate([[-1.1, 0], [1.1, 0], [0, 0.62]], 0.1, { rx: 0, y: 1.85, z: 1.0, c: '#aa7042' }); k.plate([[-1.1, 0], [1.1, 0], [0, 0.62]], 0.1, { rx: 0, y: 1.85, z: -1.08, c: '#aa7042' });
      k.box(0.72, 1.3, 0.14, { z: 1.1, y: 0.24, c: '#5e3c26' }); k.box(0.24, 0.24, 0.17, { z: 1.1, y: 1.05, ry: 0, c: '#ffb35c', glow: 0.95, night: true }); k.box(0.4, 0.36, 0.1, { x: 0.74, z: 1.1, y: 0.95, c: '#ffb35c', glow: 0.9, night: true }); k.cyl(0.16, 0.19, 1.15, 8, { x: -0.55, z: -0.5, y: 2.05, c: '#7a7672', rough: 0.9 }); });
    k.cyl(0.36, 0.32, 0.5, 12, { x: 1.25, z: 1.35, y: 0.2, c: '#9a6238' }); k.torus(0.36, 0.03, { x: 1.25, z: 1.35, y: 0.55, c: P.dark, metal: 0.6, seg: 18 }); k.cyl(0.32, 0.32, 0.03, 12, { x: 1.25, z: 1.35, y: 0.62, c: '#bfeaff', glow: 0.2, rough: 0.05 }); k.box(1.0, 0.1, 0.34, { x: -1.1, z: 1.4, y: 0.42, ry: 0.35, c: P.wood2 }); for (const s of [-1, 1]) k.box(0.09, 0.24, 0.3, { x: -1.1 + s * 0.36, z: 1.4 - s * 0.13, y: 0.2, ry: 0.35, c: P.wood }); lamp(k, 0.55, 1.75, 1.05);
    return M(k, [], [-0.55, 3.3, -0.65]);
  },
} satisfies Record<string, () => Model>;

// ------------------------------------------------------------ lua
/** Peças da base lunar, na escala das pessoas. */
const landerKit = (): Kit => {
  const k = K(); k.cyl(0.95, 1.05, 0.55, 8, { y: 0.75, c: '#d9a441', metal: 0.6, rough: 0.4 }); k.lathe([[0.85, 1.3], [0.98, 1.6], [0.9, 2.2], [0.5, 2.7], [0, 2.8]], 14, { c: '#f1eee6', rough: 0.45, metal: 0.2 }); k.ring(4, 0, () => { k.pipe([[0, 1.15, 0.8], [0, 0.75, 1.45], [0, 0.1, 1.75]], 0.06, { c: P.steel, metal: 0.6 }); k.cyl(0.24, 0.28, 0.07, 10, { z: 1.76, y: 0, c: '#d9a441', metal: 0.5 }); }, PI / 4); k.lathe([[0.18, 0.75], [0.24, 0.5], [0.42, 0.22], [0.36, 0.22], [0.16, 0.6]], 12, { c: '#5b4a44', metal: 0.7 });
  k.ring(3, 0.86, () => k.cyl(0.16, 0.16, 0.08, 12, { y: 1.85, rx: 1.35, c: '#ffe2b0', glow: 0.95 })); for (const x of [-0.17, 0.17]) k.box(0.04, 1.4, 0.04, { x, z: 1.2, y: 0.02, rx: -0.32, c: P.steel }); for (let i = 0; i < 5; i++) k.box(0.34, 0.03, 0.05, { z: 1.36 - i * 0.085, y: 0.18 + i * 0.25, c: P.steel }); k.cyl(0.02, 0.02, 0.7, 4, { x: 0.35, y: 2.6, c: P.steel }); k.ball(0.07, { x: 0.35, y: 3.34, d: 1, c: P.red, glow: 0.95 }); return k;
};
export const moonKits = {
  /** Módulo de pouso: quatro pernas, escada e a bandeira ao lado. */
  lander: landerKit,
  /** Barraca inflável dos primeiros dias, com antena. */
  camp: () => {
    const k = K(); k.dome(1.15, { s: [1, 0.85, 1.25], c: '#e8e2d2', rough: 0.7 }); for (const z of [-0.8, 0, 0.8]) k.torus(1.0 - Math.abs(z) * 0.12, 0.05, { z, rx: 0, arc: PI, c: P.amber, seg: 20 }); k.box(0.6, 0.85, 0.3, { z: 1.35, y: 0, c: P.dark }); k.box(0.42, 0.68, 0.34, { z: 1.35, y: 0.04, c: '#ffe2b0', glow: 0.85 });
    k.cyl(0.03, 0.04, 1.6, 5, { x: 1.5, z: -0.6, c: P.steel }); k.dome(0.36, { x: 1.5, z: -0.6, y: 1.7, rx: PI * 0.78, s: [1, 0.5, 1], c: P.hull }); for (let i = 0; i < 3; i++) k.box(0.45, 0.36, 0.4, { x: -1.5, z: -0.6 + i * 0.5, ry: i * 0.3, c: i % 2 ? '#8fb0c0' : '#d9a441' }); return k;
  },
  moonhab: () => {
    const k = K(); for (const [x, z, r] of [[0, 0, 1.55], [2.3, 0.7, 1.05], [-1.9, 1.3, 0.95]]) { k.cyl(r * 1.05, r * 1.1, 0.24, 18, { x, z, y: -0.05, c: P.panel, metal: 0.3 }); k.dome(r, { x, z, y: 0.18, seg: 22, c: '#f1eee6', rough: 0.45, metal: 0.15 }); k.torus(r * 1.01, 0.05, { x, z, y: 0.3, c: P.teal, glow: 0.8, seg: 34 }); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.cyl(r * 0.15, r * 0.15, 0.06, 12, { x: x + Math.sin(a) * r * 0.86, z: z + Math.cos(a) * r * 0.86, y: 0.18 + r * 0.52, rx: 1.02 * Math.cos(a), rz: -1.02 * Math.sin(a), c: '#ffe2b0', glow: 0.95 }); } }
    k.cyl(0.38, 0.38, 1.0, 12, { x: 1.35, z: 0.42, y: 0.45, rz: PI / 2, ry: -0.3, c: P.hull2 }); k.cyl(0.38, 0.38, 0.9, 12, { x: -1.1, z: 0.75, y: 0.45, rz: PI / 2, ry: 0.6, c: P.hull2 }); k.box(0.7, 1.05, 0.4, { z: 1.55, y: 0, c: P.dark }); k.box(0.5, 0.85, 0.44, { z: 1.55, y: 0.04, c: '#9fe4ff', glow: 0.7 }); return k;
  },
  moondrill: () => {
    const k = K(); k.box(2, 0.3, 1.6, { y: 0.35, c: P.amber, rough: 0.6 }); for (const s of [-1, 1]) { k.box(2.3, 0.5, 0.34, { z: s * 0.85, y: 0, b: 0.2, c: P.darker, rough: 0.9 }); for (let i = -2; i <= 2; i++) k.cyl(0.18, 0.18, 0.38, 10, { x: i * 0.45, z: s * 0.85, y: 0.25, rx: PI / 2, c: P.steel, metal: 0.6 }); } k.box(0.9, 0.75, 0.9, { x: -0.5, y: 0.62, c: P.hull }); k.box(0.7, 0.3, 0.94, { x: -0.42, y: 0.95, c: '#9fe4ff', glow: 0.7 });
    for (const z of [-0.28, 0.28]) k.box(0.12, 2.4, 0.12, { x: 0.75, z, y: 0.6, c: P.steel, metal: 0.6 }); k.box(0.24, 0.18, 0.8, { x: 0.75, y: 2.95, c: P.dark }); k.cyl(0.1, 0.1, 2.3, 8, { x: 0.75, y: 0.6, c: P.steel, metal: 0.8 }); k.cone(0.2, 0.5, 8, { x: 0.75, y: 0.5, rx: PI, c: P.dark, metal: 0.8 }); shard(k, -1.4, 0.5, 0.6, 0.12, 0.3, 1); return k;
  },
  /** Catapulta magnética: trilho inclinado com anéis. */
  moongun: () => {
    const k = K(); for (const s of [-1, 1]) k.pipe([[s * 0.26, 0.3, -2.4], [s * 0.26, 0.55, 0], [s * 0.26, 1.7, 2.6], [s * 0.26, 2.5, 3.6]], 0.07, { c: P.steel, metal: 0.7 }); for (let i = 0; i < 6; i++) { const u = i / 5, z = -2.1 + u * 5.4, y = 0.35 + u * u * 1.95; k.torus(0.46, 0.09, { y: y + 0.12, z, rx: -u * 0.65, c: i % 2 ? '#8fd6ff' : P.hull, glow: i % 2 ? 0.75 : 0, seg: 20 }); if (y > 0.5) k.cyl(0.06, 0.09, y - 0.25, 6, { y: 0, z, c: P.dark }); } k.box(1, 0.7, 1, { x: -0.95, z: -1.8, c: P.hull }); k.box(0.7, 0.3, 0.1, { x: -0.95, z: -1.26, y: 0.3, c: '#8fd6ff', glow: 0.8 }); k.box(0.36, 0.3, 0.5, { z: -2.1, y: 0.35, c: P.amber }); return k;
  },
  moongreen: () => {
    const k = K(); k.cyl(1.35, 1.45, 0.4, 16, { y: -0.05, c: P.hull2 }); k.dome(1.3, { y: 0.35, seg: 22, c: '#d3f5e2', glow: 0.5, rough: 0.08, metal: 0.25 }); for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.pipe([0, 0.5, 1, 1.5].map((t) => [Math.sin(a) * Math.cos(t) * 1.32, 0.35 + Math.sin(t) * 1.32, Math.cos(a) * Math.cos(t) * 1.32] as [number, number, number]), 0.04, { c: P.hull }); } for (let i = 0; i < 16; i++) { const a = i * 2.399, r = Math.sqrt(i / 16) * 1.12; k.ball(0.2, { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 0.42 + (1.12 - r) * 0.55, d: 0, c: ['#5fae45', '#7cc95a', '#a5e078'][i % 3], glow: 0.12 }); } return k;
  },
  /** Veios, gelo, módulo antigo, pedra riscada e mirante. */
  ore: () => { const k = K(); k.ball(0.8, { d: 0, s: [1.5, 0.35, 1.2], c: '#a9a6a0', rough: 1 }); for (let i = 0; i < 9; i++) shard(k, Math.sin(i * 2.4) * (0.3 + i * 0.12), Math.cos(i * 2.4) * (0.3 + i * 0.11), 0.7 + ((i * 5) % 4) * 0.36, 0.13 + (i % 3) * 0.05, 0.15 + (i % 4) * 0.16, i * 2.4, 0.05); return k; },
  ice: () => { const k = K(); k.cyl(1.7, 1.8, 0.12, 18, { y: -0.06, c: '#bfe6f5', rough: 0.05, metal: 0.3, glow: 0.12 }); for (let i = 0; i < 8; i++) k.ball(0.3 + (i % 3) * 0.12, { x: Math.sin(i * 2.4) * 1.3, z: Math.cos(i * 2.4) * 1.3, y: 0.12, d: 0, ry: i, c: i % 2 ? '#e6f7ff' : '#a9dcf0', rough: 0.15, glow: 0.12 }); return k; },
  old: () => { const k = landerKit(); k.box(0.5, 0.35, 0.4, { x: 1.9, z: 0.7, c: '#8b7f6a', rough: 0.9 }); k.cyl(0.025, 0.03, 1.9, 5, { x: -1.7, z: 1.2, rz: 0.14, c: P.steel }); k.box(0.75, 0.45, 0.02, { x: -1.45, z: 1.2, y: 1.42, rz: 0.14, c: '#8b7f6a' }); return k; },
  mark: () => { const k = K(); k.plate([[-0.6, 0], [0.62, 0], [0.5, 1.9], [0.12, 2.35], [-0.42, 2.1]], 0.42, { rx: 0, z: -0.2, c: '#8d8984', rough: 1 }); for (let i = 0; i < 7; i++) k.box(0.05, 0.3 + (i % 3) * 0.08, 0.03, { x: -0.36 + i * 0.12, y: 0.95, z: 0.27, c: SEL, glow: 0.85 }); k.torus(0.18, 0.025, { y: 1.72, z: 0.27, rx: 0, c: SEL, glow: 0.85, seg: 20 }); for (let i = 0; i < 6; i++) k.ball(0.2, { x: Math.sin(i * 1.05) * 1.1, z: Math.cos(i * 1.05) * 1.1, y: 0.05, d: 0, c: '#a9a6a0', rough: 1 }); return k; },
  view: () => { const k = K(); k.ball(1, { d: 0, s: [1.7, 0.5, 1.3], c: '#b5b1aa', rough: 1 }); k.box(1.1, 0.12, 0.4, { y: 0.52, c: P.wood2 }); for (const s of [-1, 1]) k.box(0.1, 0.25, 0.34, { x: s * 0.42, y: 0.35, c: P.wood }); return k; },
  /** Quem anda na lua: boneco simples, visto de longe. */
  man: () => { const k = K(); for (const s of [-1, 1]) { k.box(0.2, 0.52, 0.24, { x: s * 0.13, c: '#eceae4' }); k.box(0.22, 0.12, 0.32, { x: s * 0.13, z: 0.03, c: '#5a6068' }); k.box(0.16, 0.5, 0.18, { x: s * 0.36, y: 0.58, rz: s * 0.22, c: '#eceae4' }); } k.box(0.54, 0.62, 0.36, { y: 0.5, b: 0.1, c: '#f4f2ec' }); k.box(0.46, 0.56, 0.22, { y: 0.55, z: -0.27, c: '#c9c5ba' }); k.ball(0.27, { y: 1.34, c: '#f4f2ec', rough: 0.4 }); k.ball(0.22, { y: 1.35, z: 0.09, c: '#e0a548', metal: 0.8, rough: 0.12 }); return k; },
} satisfies Record<string, () => Kit>;

/** Nave de carga das outras colônias: casco largo, quatro propulsores e a cor de quem manda. */
export function freighterKit(color: string): Kit {
  const k = K(), hull = '#e8e3d6'; k.plate([[-1.5, -2.6], [1.5, -2.6], [1.65, 0.6], [1.0, 2.5], [0.4, 3.0], [-0.4, 3.0], [-1.0, 2.5], [-1.65, 0.6]], 0.75, { y: 1.05, rx: -PI / 2, ry: PI, c: hull, rough: 0.55 }); k.plate([[-1.15, -2.2], [1.15, -2.2], [1.25, 0.5], [0.7, 2.0], [-0.7, 2.0], [-1.25, 0.5]], 0.6, { y: 1.8, rx: -PI / 2, ry: PI, c: '#f6f2e8', rough: 0.5 }); k.plate([[-1.55, -0.5], [1.55, -0.5], [1.6, 0.3], [-1.6, 0.3]], 0.8, { y: 1.03, rx: -PI / 2, ry: PI, c: color, rough: 0.5 });
  k.box(1.3, 0.42, 0.7, { z: -1.75, y: 1.98, rx: 0.3, c: '#9fe4ff', glow: 0.75, rough: 0.05 }); k.box(1.7, 0.95, 0.12, { z: 2.6, y: 0.95, c: P.dark }); k.box(1.4, 0.08, 1.5, { z: 3.2, y: 0.5, rx: 0.42, c: P.steel, metal: 0.5 });
  for (const x of [-1.95, 1.95]) for (const z of [-1.5, 1.5]) { k.cyl(0.42, 0.46, 0.75, 14, { x, z, y: 1.0, c: color, rough: 0.45 }); k.cyl(0.34, 0.4, 0.22, 14, { x, z, y: 0.82, c: P.darker, metal: 0.6 }); k.cyl(0.3, 0.3, 0.04, 14, { x, z, y: 0.8, c: '#9fe4ff', glow: 0.95 }); k.box(0.7, 0.2, 0.35, { x: x * 0.82, z, y: 1.25, c: P.steel, metal: 0.4 }); k.pipe([[x * 0.72, 1.05, z * 0.8], [x * 0.8, 0.5, z * 0.9], [x * 0.85, 0.05, z * 0.95]], 0.07, { c: P.steel, metal: 0.6 }); k.cyl(0.2, 0.26, 0.07, 10, { x: x * 0.85, z: z * 0.95, y: 0, c: P.dark }); }
  for (const x of [-1.52, 1.52]) for (let i = 0; i < 4; i++) k.box(0.06, 0.2, 0.32, { x, z: -1.2 + i * 0.55, y: 1.5, c: '#ffe2b0', glow: 0.9 }); k.cyl(0.03, 0.03, 0.9, 5, { x: 0.6, z: 1.4, y: 2.4, c: P.steel }); k.ball(0.09, { x: 0.6, z: 1.4, y: 3.32, d: 1, c: color, glow: 0.98 }); return k;
}
/** Caixotes que a nave deixa ao lado enquanto está em terra. */
export const cratesKit = (color: string): Kit => { const k = K(); for (let i = 0; i < 5; i++) k.box(0.6, 0.5, 0.55, { x: (i % 3) * 0.7, z: Math.floor(i / 3) * 0.66, y: i === 4 ? 0.52 : 0, ry: i * 0.17, c: i % 2 ? color : P.wood2, rough: 0.8 }); return k; };
/** Sonda do cometa e nave da lua, em voo. */
export const probeKit = (): Kit => { const k = K(); k.cyl(0.5, 0.5, 1.1, 8, { y: -0.5, c: '#d9a441', metal: 0.6, rough: 0.4 }); k.lathe([[0, 0], [0.5, 0.06], [0.95, 0.34], [0.9, 0.38], [0.45, 0.14], [0, 0.1]], 18, { y: 0.62, c: '#f1eee6' }); k.cyl(0.02, 0.02, 0.6, 4, { y: 0.7, c: P.steel }); k.ball(0.09, { y: 1.34, d: 1, c: '#8fe0ff', glow: 0.98 }); for (const s of [-1, 1]) { k.box(1.9, 0.05, 0.8, { x: s * 1.5, c: '#2d6296', metal: 0.5, rough: 0.25 }); k.box(1.95, 0.03, 0.06, { x: s * 1.5, y: 0.03, c: P.steel }); } k.torus(0.75, 0.05, { y: -0.75, rx: PI / 2, c: '#ffd9f2', glow: 0.8, seg: 24 }); for (let i = 0; i < 4; i++) k.pipe([[Math.sin(i * PI / 2) * 0.4, -0.5, Math.cos(i * PI / 2) * 0.4], [Math.sin(i * PI / 2) * 0.75, -0.75, Math.cos(i * PI / 2) * 0.75]], 0.03, { c: P.steel, len: 1 }); return k; };

/** Núcleo irregular do cometa. */
export const cometKit = (): Kit => { const k = K(); k.ball(1, { d: 1, s: [1.35, 0.9, 1], c: '#6f7f8f', rough: 1, glow: 0.12, flat: true }); k.ball(0.55, { x: 0.85, y: 0.3, d: 0, c: '#8aa6bd', rough: 1, glow: 0.14 }); for (let i = 0; i < 7; i++) k.ball(0.24, { x: Math.sin(i * 2.4) * 1.0, y: Math.cos(i * 1.7) * 0.7, z: Math.cos(i * 2.4) * 0.75, d: 0, c: '#9fcdec', glow: 0.22, rough: 0.35 }); return k; };
export { LUNA };
