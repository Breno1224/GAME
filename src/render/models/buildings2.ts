import { Kit, PAL as P } from './kit';
import type { Model, Part } from './buildings';

/** Construções da atualização das estações: porto, robôs, vulcões, degelo e decoração. */
const PI = Math.PI, K = () => new Kit();
const M = (body: Kit, parts: Part[] = [], vent?: Model['vent']): Model => ({ body, parts, vent });
const pad = (k: Kit, r: number, c = P.concrete, trim = P.panel, n = 8) => { k.cyl(r * 0.99, r * 1.06, 1.16, n, { y: -0.9, ry: PI / n, c, rough: 0.85 }); k.cyl(r * 0.9, r * 0.94, 0.07, n, { y: 0.26, ry: PI / n, c: trim, rough: 0.7, metal: 0.3 }); };
const win = (k: Kit, w: number, h: number, o: { x?: number; y?: number; z?: number; ry?: number }) => k.box(w, h, 0.08, { c: '#ffd9a0', glow: 0.8, night: true, rough: 0.1, metal: 0.2, ...o });
const flowers = (k: Kit, n: number, r: number, y: number, cs: string[]) => { for (let i = 0; i < n; i++) { const a = i * 2.399, d = r * Math.sqrt((i + 0.5) / n), x = Math.cos(a) * d, z = Math.sin(a) * d, H = 0.2 + ((i * 37) % 11) / 50; k.cyl(0.016, 0.02, H, 4, { x, z, y, c: '#4f8a3a', rough: 1 }); k.ball(0.075 + ((i * 13) % 5) / 90, { x, z, y: y + H + 0.03, s: [1, 0.7, 1], d: 0, c: cs[i % cs.length], rough: 0.8 }); if (i % 2) k.ball(0.09, { x: x + 0.06, z: z - 0.05, y: y + 0.05, s: [1.2, 0.6, 1], d: 0, c: i % 4 === 1 ? '#5f9a3a' : '#79b04a', rough: 1 }); } };

export const MAKE2 = {
  harbor: () => {
    const k = K();
    // Frente (+z) para a água: píer sobre estacas, guindaste e casa do porto.
    k.cyl(3.1, 3.3, 1.1, 10, { y: -0.86, c: '#a39a8a', rough: 0.95 });
    for (let i = 0; i < 17; i++) k.box(1.9, 0.09, 0.42, { z: 0.4 + i * 0.47, y: 0.24 + (i % 3) * 0.008, c: i % 2 ? P.wood2 : P.wood, rough: 0.9, b: 0.02 });
    for (const x of [-0.85, 0.85]) { k.box(0.12, 0.14, 8, { x, z: 4.2, y: 0.13, c: '#6d4a30', rough: 0.9 }); for (const z of [2.4, 4.4, 6.4, 8.1]) { k.cyl(0.11, 0.13, 3.4, 8, { x, z, y: -2.7, c: '#5f4430', rough: 1 }); if (z > 4) k.ball(0.14, { x, z, y: 0.72, d: 1, c: '#d8cbb0' }); } }
    for (const z of [5, 7]) k.torus(0.24, 0.075, { x: 0.98, z, y: 0.05, rx: 0, ry: PI / 2, c: P.dark, seg: 14, rough: 0.9 });
    k.box(2.3, 1.7, 1.9, { x: -1.5, z: -1.1, y: 0.24, c: '#e9efe9', rough: 0.85 }); k.box(2.4, 0.34, 2, { x: -1.5, z: -1.1, y: 0.22, c: '#3f7f99', rough: 0.8 });
    for (const s of [-1, 1]) k.box(2.7, 0.11, 1.3, { x: -1.5, z: -1.1 + s * 0.53, y: 2.18, rx: s * 0.55, c: '#c9543f', rough: 0.75 }); k.cyl(0.07, 0.07, 2.75, 6, { x: -1.5, z: -1.1, y: 2.58, rz: PI / 2, c: '#94392b' });
    win(k, 0.6, 0.5, { x: -1.95, z: -0.13, y: 0.98 }); k.box(0.6, 1.2, 0.1, { x: -1.02, z: -0.14, y: 0.26, c: P.wood }); win(k, 0.5, 0.5, { x: -0.33, z: -1.1, y: 1, ry: PI / 2 });
    k.cyl(0.05, 0.07, 3.6, 6, { x: -2.5, z: 0.5, y: 0.2, c: P.steel, metal: 0.6 }); k.ball(0.17, { x: -2.5, z: 0.5, y: 3.88, c: '#ffd9a0', glow: 0.9, night: true, d: 1 });
    for (let i = 0; i < 5; i++) k.box(0.55, 0.42, 0.5, { x: 1.7 + (i % 2) * 0.62, z: -1.4 + Math.floor(i / 2) * 0.6, y: 0.24 + (i === 4 ? 0.42 : 0), ry: i * 0.13, c: [P.wood2, '#4d8f86', P.wood][i % 3], rough: 0.85 });
    k.cyl(0.24, 0.26, 0.6, 12, { x: 2.3, z: 0.4, y: 0.22, c: '#3f7f99', metal: 0.3 }); k.cyl(0.24, 0.26, 0.6, 12, { x: 1.75, z: 0.65, y: 0.22, c: P.amber, metal: 0.3 });
    k.cyl(0.34, 0.42, 1.2, 10, { x: 1.5, z: 1.7, y: 0.2, c: P.dark, metal: 0.4 });
    const c = K(); c.box(0.5, 0.45, 0.6, { y: 0, c: P.amber, rough: 0.5 }); c.box(0.16, 0.16, 3.1, { z: 1.25, y: 0.55, rx: -0.42, c: P.amber, rough: 0.5, metal: 0.2 }); c.cyl(0.02, 0.02, 1.7, 4, { z: 2.62, y: -0.5, c: P.dark }); c.torus(0.1, 0.03, { z: 2.62, y: -0.55, rx: 0, seg: 10, c: P.steel, metal: 0.8 }); c.box(0.4, 0.35, 0.4, { z: -0.5, y: 0.05, c: P.darker });
    return M(k, [{ kit: c, at: [1.5, 1.42, 1.7], anim: 'sway', speed: 0.35, amp: 0.7 }]);
  },
  robotBay: () => {
    const k = K(); pad(k, 3.3, P.concrete, '#8c7fb8', 6);
    k.box(4.2, 2.3, 2.6, { y: 0.3, z: -0.9, c: P.hull, rough: 0.6 }); k.box(4.35, 0.5, 2.75, { y: 0.3, z: -0.9, c: '#6f62a6', rough: 0.6 }); k.box(4.4, 0.16, 3.1, { y: 2.6, z: -0.8, rx: 0.1, c: P.dark, metal: 0.4 });
    // Três baias abertas: em cada uma, um berço de recarga aceso.
    for (let i = -1; i <= 1; i++) { k.box(1.08, 1.55, 0.2, { x: i * 1.32, z: 0.36, y: 0.3, c: P.darker }); k.cyl(0.42, 0.48, 0.1, 12, { x: i * 1.32, z: 0.75, y: 0.3, c: P.dark, metal: 0.5 }); k.torus(0.36, 0.04, { x: i * 1.32, z: 0.75, y: 0.42, c: P.teal, glow: 0.8, seg: 18 }); k.box(0.12, 0.9, 0.08, { x: i * 1.32, z: 0.48, y: 0.7, c: P.teal, glow: 0.5 }); k.box(0.7, 0.14, 0.06, { x: i * 1.32, z: 0.52, y: 2.05, c: P.amber, glow: 0.7 }); }
    k.box(0.9, 0.55, 0.7, { x: -1.3, z: -0.9, y: 2.72, c: P.hull2 }); k.cyl(0.03, 0.03, 1.5, 5, { x: 1.4, z: -1.5, y: 2.7, c: P.steel, metal: 0.7 }); k.ball(0.09, { x: 1.4, z: -1.5, y: 4.25, c: P.violet, glow: 0.95 });
    k.box(1, 0.6, 0.6, { x: 2.35, z: 1.6, y: 0.3, ry: 0.5, c: '#6f62a6' }); k.cyl(0.18, 0.18, 0.5, 10, { x: -2.5, z: 1.4, y: 0.3, c: P.amber, metal: 0.4 }); k.torus(0.2, 0.07, { x: -2.15, z: 1.8, y: 0.36, seg: 12, c: P.dark });
    const a = K(); a.cyl(0.16, 0.2, 0.25, 10, { c: P.amber }); a.box(0.16, 0.95, 0.16, { y: 0.2, rx: 0.4, c: P.amber }); a.box(0.13, 0.8, 0.13, { y: 0.95, z: 0.42, rx: 1.75, c: P.hull2 }); a.box(0.22, 0.12, 0.22, { y: 0.78, z: 1.1, c: P.dark });
    return M(k, [{ kit: a, at: [0.7, 2.75, -0.5], anim: 'sway', speed: 1.1, amp: 0.8 }]);
  },
  seismo: () => {
    const k = K(); pad(k, 2.6, P.concrete, '#a35a3c', 8);
    k.box(1.7, 1.3, 1.5, { x: -1, z: -0.6, y: 0.3, c: P.hull, rough: 0.6 }); k.box(1.85, 0.12, 1.65, { x: -1, z: -0.6, y: 1.6, c: '#a35a3c' }); win(k, 0.7, 0.4, { x: -1, z: 0.17, y: 0.9 });
    for (const [x, z] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) k.pipe([[0.85 + x, 0.25, 0.5 + z], [0.85 + x * 0.35, 3.2, 0.5 + z * 0.35], [0.85, 4.9, 0.5]], 0.055, { c: P.red, metal: 0.4 }); for (const y of [1.2, 2.3, 3.4]) k.box(1.1 - y * 0.24, 0.06, 1.1 - y * 0.24, { x: 0.85, z: 0.5, y, c: P.steel, metal: 0.5 });
    k.ball(0.11, { x: 0.85, z: 0.5, y: 5.02, c: P.red, glow: 0.95 });
    // Poço de alívio, com válvula.
    k.cyl(0.55, 0.62, 0.55, 12, { x: 0.3, z: -1.5, y: 0.25, c: '#7a4a35', metal: 0.4 }); k.torus(0.4, 0.09, { x: 0.3, z: -1.5, y: 0.85, seg: 16, c: P.dark, metal: 0.6 }); k.pipe([[0.3, 0.6, -1.5], [-0.4, 0.75, -1.7], [-0.9, 0.5, -1.35]], 0.12, { c: P.copper, metal: 0.6 });
    k.cyl(0.4, 0.4, 0.75, 14, { x: -1.35, z: 1.2, y: 0.3, c: '#f4efe2', rough: 0.6 }); k.torus(0.41, 0.025, { x: -1.35, z: 1.2, y: 0.55, seg: 20, c: P.red });
    const n = K(); n.box(0.04, 0.04, 0.75, { z: 0.35, c: P.dark }); n.ball(0.05, { z: 0.7, c: P.red, glow: 0.8, d: 1 }); const d = K(); d.cyl(0.09, 0.09, 3.2, 8, { c: P.steel, metal: 0.8 }); d.cone(0.16, 0.4, 8, { y: -0.35, rx: PI, c: P.brass, metal: 0.8 });
    return M(k, [{ kit: n, at: [-1.35, 1.1, 0.75], anim: 'sway', speed: 4, amp: 0.35 }, { kit: d, at: [0.85, 0.5, 0.5], anim: 'pump', speed: 1.2, amp: 0.4 }], [0.3, 1, -1.5]);
  },
  brazier: () => {
    const k = K(); k.cyl(1.55, 1.7, 0.7, 9, { y: -0.55, c: '#8b8f94', rough: 0.95 }); k.ring(9, 1.35, (i) => k.ball(0.3, { d: 0, y: 0.2, ry: i, c: i % 2 ? '#6f757c' : '#878d94', rough: 1, s: [1.1, 0.75, 0.9] }));
    k.ring(3, 0.72, () => k.pipe([[0, 0, 0.35], [0, 0.9, 0], [0, 1.35, -0.12]], 0.06, { c: P.dark, metal: 0.6 })); k.lathe([[0.25, 1], [0.7, 1.1], [0.92, 1.45], [0.86, 1.5], [0.62, 1.2], [0, 1.12]], 14, { c: '#3a3230', metal: 0.6, rough: 0.6 });
    for (let i = 0; i < 6; i++) k.cyl(0.07, 0.08, 0.85, 6, { x: Math.cos(i) * 0.2, z: Math.sin(i * 1.9) * 0.2, y: 1.38, rx: Math.PI / 2 - 0.3, ry: i * 1.05, c: '#4a3222', rough: 1 }); k.dome(0.58, { y: 1.22, s: [1, 0.45, 1], c: '#ff7a2a', glow: 0.95 });
    k.box(0.75, 0.4, 0.5, { x: 1.2, z: 0.95, y: 0.1, ry: 0.6, c: P.wood }); for (let i = 0; i < 3; i++) k.cyl(0.09, 0.09, 0.7, 6, { x: 1.2 + i * 0.07, z: 0.8 + i * 0.16, y: 0.55, rz: PI / 2, ry: 0.6, c: P.wood2, rough: 1 });
    const f = K(); f.cone(0.42, 1.15, 7, { c: '#ff8a2e', glow: 0.97 }); f.cone(0.24, 0.85, 6, { x: 0.18, z: 0.1, y: 0.05, c: '#ffd46a', glow: 0.99 }); f.cone(0.2, 0.7, 6, { x: -0.2, z: -0.12, y: 0.02, c: '#ffb84a', glow: 0.99 });
    return M(k, [{ kit: f, at: [0, 1.32, 0], anim: 'flame', speed: 7, amp: 0.13 }], [0, 2.5, 0]);
  },
  heatTower: () => {
    const k = K(); pad(k, 2.8, '#8f9498', '#c9683c', 10);
    k.cyl(0.85, 1.25, 4.4, 12, { y: 0.3, c: P.hull, rough: 0.5, metal: 0.25 }); for (let i = 0; i < 6; i++) k.torus(1.27 - i * 0.07, 0.1, { y: 0.85 + i * 0.66, seg: 26, c: '#ff8a3d', glow: 0.75 });
    k.ring(4, 1.15, () => { k.box(0.16, 4.3, 0.5, { y: 0.3, z: 0.1, rx: -0.09, c: P.dark, metal: 0.5 }); k.pipe([[0, 0.55, 0.3], [0, 0.42, 1.1], [0, 0.05, 1.7]], 0.13, { c: P.copper, metal: 0.6 }); k.cyl(0.24, 0.28, 0.3, 10, { z: 1.45, y: 0.2, c: P.dark, metal: 0.4 }); }, PI / 4);
    k.cyl(1.25, 0.9, 0.7, 12, { y: 4.7, c: P.dark, metal: 0.4 }); k.cyl(1.1, 1.1, 0.12, 12, { y: 5.4, c: '#ff9a4a', glow: 0.95 }); k.dome(0.75, { y: 5.5, s: [1, 0.6, 1], c: P.steel, metal: 0.6 });
    const r = K(); r.torus(1.65, 0.05, { c: P.amber, glow: 0.6, seg: 30 }); r.ring(3, 1.65, () => r.box(0.26, 0.14, 0.26, { y: -0.07, c: P.dark }));
    return M(k, [{ kit: r, at: [0, 5.1, 0], anim: 'spin', speed: 0.7 }], [0, 6, 0]);
  },
  sunMirror: () => {
    const k = K(); pad(k, 4, '#c9cdd0', '#d9b45a', 12);
    k.cyl(1.1, 1.6, 2.6, 12, { y: 0.3, c: P.hull, rough: 0.45, metal: 0.3 }); k.torus(1.35, 0.1, { y: 1.2, c: P.amber, glow: 0.7, seg: 28 }); k.cyl(1.25, 1.1, 0.4, 12, { y: 2.9, c: P.dark, metal: 0.5 });
    k.ring(6, 3.05, (i) => { k.box(0.7, 0.55, 0.5, { y: 0.3, c: i % 2 ? P.hull2 : P.panel }); k.box(0.4, 0.12, 0.52, { y: 0.62, c: P.cyan, glow: 0.6 }); k.pipe([[0, 0.45, -0.2], [0, 0.6, -1], [0, 0.9, -1.7]], 0.08, { c: P.dark, metal: 0.4 }); });
    k.box(1, 1.5, 0.3, { z: 1.45, y: 0.3, c: P.dark }); win(k, 0.5, 0.35, { z: 1.62, y: 1.2 });
    // Prato dourado de pétalas espelhadas, apontado para o céu.
    const d = K(); d.cyl(0.18, 0.18, 1, 8, { y: -0.3, c: P.steel, metal: 0.7 }); d.at(0, 0.9, 0, 0, () => { d.lathe([[0.3, 0], [1.4, 0.18], [2.5, 0.75], [3, 1.3], [2.95, 1.36], [2.4, 0.86], [1.3, 0.3], [0, 0.12]], 24, { rx: 0.5, c: '#ffe09a', metal: 0.95, rough: 0.12 }); d.torus(3, 0.07, { rx: PI / 2 + 0.5, y: 1.17, z: 0.62, seg: 36, c: P.dark, metal: 0.6 }); d.pipe([[0, 0.3, 0.1], [0, 2.3, 1.25]], 0.05, { c: P.steel, metal: 0.8 }); d.ball(0.26, { y: 2.35, z: 1.28, c: '#fff3c9', glow: 0.98 }); });
    return M(k, [{ kit: d, at: [0, 3.3, 0], anim: 'sun', speed: 0.3 }], [0, 6, 0]);
  },
  path: () => { const k = K(); k.cyl(0.88, 0.95, 0.16, 7, { y: -0.04, c: '#b9ada0', rough: 0.95 }); return M(k); },
  garden: () => {
    const k = K(); k.cyl(1.1, 1.15, 0.5, 14, { y: -0.3, c: P.soil, rough: 1 }); k.ring(13, 1.12, (i) => k.ball(0.21, { d: 0, y: 0.13, rx: i, c: i % 3 ? '#b3a99c' : '#94897c', rough: 1, s: [1.15, 0.8, 0.9] }));
    flowers(k, 34, 0.95, 0.18, ['#ff8fb1', '#ffd45e', '#fff3ea', '#b48cff', '#ff6f5e']); return M(k);
  },
  bench: () => {
    const k = K(); k.cyl(1.08, 1.12, 0.3, 12, { y: -0.24, c: '#b9ada0', rough: 0.95 }); for (let i = 0; i < 3; i++) k.box(1.7, 0.07, 0.17, { z: -0.12 + i * 0.2, y: 0.5, c: i % 2 ? P.wood : P.wood2, rough: 0.85 }); for (let i = 0; i < 2; i++) k.box(1.7, 0.17, 0.06, { z: -0.29 - i * 0.05, y: 0.72 + i * 0.23, rx: -0.18, c: i ? P.wood : P.wood2, rough: 0.85 });
    for (const x of [-0.7, 0.7]) { k.box(0.08, 0.5, 0.5, { x, z: 0.06, y: 0.04, c: P.dark, metal: 0.5 }); k.box(0.07, 0.62, 0.07, { x, z: -0.33, y: 0.5, rx: -0.18, c: P.dark, metal: 0.5 }); } return M(k);
  },
  lamp: () => {
    const k = K(); k.cyl(0.3, 0.38, 0.5, 8, { y: -0.25, c: P.concrete }); k.cyl(0.055, 0.085, 2.75, 8, { y: 0.2, c: P.dark, metal: 0.5 }); k.pipe([[0, 2.9, 0], [0, 3.2, 0.12], [0, 3.22, 0.55]], 0.05, { c: P.dark, metal: 0.5 });
    k.cone(0.3, 0.24, 10, { y: 3.02, z: 0.55, c: P.dark, metal: 0.4 }); k.ball(0.19, { y: 2.98, z: 0.55, c: '#ffe0a6', glow: 0.98, night: true }); k.torus(0.11, 0.025, { y: 0.8, seg: 10, c: P.brass, metal: 0.7 }); return M(k);
  },
  banner: () => {
    const k = K(); k.cyl(0.62, 0.75, 0.55, 8, { y: -0.3, c: '#b9ada0', rough: 0.95 }); k.cyl(0.05, 0.08, 4.8, 8, { y: 0.2, c: P.wood, rough: 0.8 }); k.ball(0.12, { y: 5.05, c: P.brass, metal: 0.8 }); k.ring(5, 0.58, (i) => k.ball(0.16, { d: 0, y: 0.26, ry: i, c: '#94897c', rough: 1 }));
    const f = K(); for (let i = 0; i < 6; i++) { const x = 0.16 + i * 0.31, z = Math.sin(i * 1.1) * 0.12, y = -i * 0.03; f.box(0.33, 0.42, 0.03, { x, z, y: y + 0.72, ry: Math.cos(i * 1.1) * -0.34, c: '#e86a3a', rough: 0.95, b: 0.01 }); f.box(0.33, 0.36, 0.03, { x, z, y: y + 0.36, ry: Math.cos(i * 1.1) * -0.34, c: '#fff4e2', rough: 0.95, b: 0.01 }); f.box(0.33, 0.36, 0.03, { x, z, y, ry: Math.cos(i * 1.1) * -0.34, c: '#2f9a86', rough: 0.95, b: 0.01 }); }
    f.cyl(0.2, 0.2, 0.05, 14, { x: 0.95, y: 0.52, z: 0, rx: PI / 2, c: '#7ec850' });
    return M(k, [{ kit: f, at: [0.02, 3.6, 0], anim: 'sway', speed: 1.5, amp: 0.3, always: true }]);
  },
  statue: () => {
    const k = K(), B = '#8fa39a', B2 = '#7b8f88'; k.cyl(1.7, 1.8, 0.6, 8, { y: -0.35, c: '#b9ada0', rough: 0.9 }); k.box(1.7, 1.15, 1.25, { y: 0.2, c: '#d6cec2', rough: 0.8 }); k.box(1.9, 0.14, 1.42, { y: 1.33, c: '#c2b8aa' }); k.box(0.9, 0.34, 0.06, { y: 0.62, z: 0.64, c: P.brass, metal: 0.8, rough: 0.35 });
    const person = (x: number, s: number, h: number) => { k.cyl(0.13, 0.16, 0.85, 8, { x: x - 0.12, y: 1.45, c: B2, metal: 0.55, rough: 0.5 }); k.cyl(0.13, 0.16, 0.85, 8, { x: x + 0.14, z: 0.1, y: 1.45, c: B2, metal: 0.55, rough: 0.5 }); k.box(0.52, 0.8 * h, 0.34, { x, y: 2.25, b: 0.12, c: B, metal: 0.55, rough: 0.5 }); k.ball(0.24, { x, y: 2.25 + 0.8 * h + 0.24, c: B, metal: 0.55, rough: 0.45 }); k.dome(0.27, { x, y: 2.25 + 0.8 * h + 0.24, c: B2, metal: 0.55, rx: -0.3 }); k.pipe([[x + s * 0.28, 2.25 + 0.7 * h, 0], [x + s * 0.42, 2.45, 0.2], [x + s * 0.36, 2.35, 0.45]], 0.09, { c: B, metal: 0.55, rough: 0.5 }); };
    person(-0.38, -1, 1); person(0.4, 1, 0.92); k.cyl(0.035, 0.035, 1.75, 6, { x: -0.78, z: 0.45, y: 1.45, c: B2, metal: 0.6 }); k.box(0.26, 0.34, 0.05, { x: -0.78, z: 0.45, y: 1.42, c: B2, metal: 0.6 });
    k.cyl(0.12, 0.1, 0.18, 8, { x: 0.76, z: 0.5, y: 2.34, c: P.brass, metal: 0.7 }); k.cyl(0.02, 0.02, 0.3, 4, { x: 0.76, z: 0.5, y: 2.5, c: '#7ec850' }); k.ball(0.13, { x: 0.76, z: 0.5, y: 2.86, d: 1, c: '#7ec850', glow: 0.15 }); k.ring(8, 1.38, (i) => k.ball(0.17, { d: 0, y: 0.28, ry: i, c: i % 2 ? '#79b04a' : '#ffd45e', rough: 1 })); return M(k);
  },
  fountain: () => {
    const k = K(); k.cyl(2, 2.1, 0.6, 16, { y: -0.35, c: '#b9ada0', rough: 0.9 }); k.lathe([[1.55, 0.25], [1.85, 0.25], [1.9, 0.68], [1.78, 0.76], [1.62, 0.68], [1.55, 0.35]], 24, { c: '#d6cec2', rough: 0.7 }); k.cyl(1.62, 1.62, 0.05, 24, { y: 0.5, c: '#5cc3e0', rough: 0.05, metal: 0.3, glow: 0.12 });
    k.lathe([[0.32, 0.3], [0.2, 0.8], [0.16, 1.35], [0.3, 1.45], [0.85, 1.62], [0.8, 1.7], [0, 1.58]], 18, { c: '#e4ddd2', rough: 0.65 }); k.cyl(0.74, 0.74, 0.04, 18, { y: 1.64, c: '#7fd6ec', rough: 0.05, metal: 0.3, glow: 0.15 }); k.cyl(0.09, 0.13, 0.55, 10, { y: 1.6, c: '#e4ddd2' });
    const w = K(); w.cone(0.13, 0.75, 8, { c: '#dff6ff', glow: 0.35, rough: 0.1 }); w.ring(8, 0.42, () => w.pipe([[0, 0.35, -0.38], [0, 0.42, -0.1], [0, -0.45, 0.28]], 0.028, { c: '#c9efff', glow: 0.3, rough: 0.1, seg: 4, len: 6 })); w.ring(8, 0.86, () => w.pipe([[0, -0.5, -0.02], [0, -0.75, 0.14], [0, -1.6, 0.24]], 0.03, { c: '#c9efff', glow: 0.25, rough: 0.1, seg: 4, len: 5 }), 0.4);
    return M(k, [{ kit: w, at: [0, 2.12, 0], anim: 'flame', speed: 5, amp: 0.05 }], [0, 2.7, 0]);
  },
  playground: () => {
    const k = K(); k.cyl(2.2, 2.28, 0.4, 14, { y: -0.3, c: '#d9c089', rough: 1 }); k.ring(14, 2.18, (i) => k.box(0.95, 0.2, 0.14, { y: 0.02, c: ['#e8604a', '#f2b63d', '#49a6d8', '#6fbf5a'][i % 4], rough: 0.7 }));
    for (const x of [-1.75, -0.15]) for (const s of [-1, 1]) k.cyl(0.05, 0.06, 2.35, 6, { x, z: -0.95 + s * 0.45, y: 0.05, rx: -s * 0.19, c: '#e8604a', rough: 0.6 }); k.cyl(0.06, 0.06, 1.8, 8, { x: -0.95, z: -0.95, y: 2.28, rz: PI / 2, c: '#f2b63d' });
    k.box(0.75, 0.12, 0.75, { x: 1.15, z: -1, y: 1.25, c: '#49a6d8' }); for (const [x, z] of [[0.82, -1.33], [1.48, -1.33], [0.82, -0.67], [1.48, -0.67]]) k.cyl(0.05, 0.05, 2.2, 6, { x, z, y: 0.05, c: '#f2b63d' }); k.cone(0.72, 0.55, 4, { x: 1.15, z: -1, y: 2.2, ry: PI / 4, c: '#6fbf5a', flat: true });
    k.box(0.6, 0.06, 1.75, { x: 1.15, z: 0.1, y: 0.68, rx: 0.68, c: '#e8604a', rough: 0.3 }); for (const s of [-1, 1]) k.box(0.05, 0.16, 1.75, { x: 1.15 + s * 0.3, z: 0.1, y: 0.68, rx: 0.68, c: '#f2b63d' }); for (let i = 0; i < 4; i++) k.box(0.6, 0.06, 0.06, { x: 1.15, z: -1.42, y: 0.25 + i * 0.28, c: P.wood2 });
    k.cyl(0.75, 0.8, 0.22, 10, { x: -0.75, z: 1, y: 0.02, c: P.wood }); k.cyl(0.66, 0.66, 0.06, 10, { x: -0.75, z: 1, y: 0.2, c: '#f0dcae', rough: 1 }); k.cone(0.2, 0.26, 7, { x: -0.6, z: 0.95, y: 0.24, c: '#e3c98f', rough: 1 }); k.ball(0.17, { x: 0.5, z: 1.4, y: 0.27, c: '#e8604a' });
    const sw = K(); for (const x of [-0.36, 0.36]) { for (const s of [-1, 1]) sw.cyl(0.014, 0.014, 1.55, 4, { x: x + s * 0.17, y: -1.55, c: P.steel }); sw.box(0.42, 0.05, 0.2, { x, y: -1.6, c: x < 0 ? '#49a6d8' : '#6fbf5a' }); }
    return M(k, [{ kit: sw, at: [-0.95, 2.28, -0.95], anim: 'rock', speed: 1.6, amp: 0.32, always: true }]);
  },
} satisfies Record<string, () => Model>;

/** Barco de madeira com casa do leme; a peça de função fica na proa. */
export function boatKits(): Record<'hull' | 'fish' | 'isle' | 'clean', Kit> {
  const k = K(), row = (y: number, w: number, L: number, c: string) => k.plate([[-w, -L * 0.75], [w, -L * 0.75], [w * 1.04, L * 0.2], [w * 0.6, L * 0.72], [0, L], [-w * 0.6, L * 0.72], [-w * 1.04, L * 0.2]], 0.22, { y, rx: -PI / 2, ry: PI, c, rough: 0.7 });
  row(-0.42, 0.5, 1.55, '#7c3a2c'); row(-0.2, 0.68, 1.85, '#c9543f'); row(0.02, 0.8, 2.05, '#f3ead8'); row(0.24, 0.86, 2.15, '#3f7f99'); k.plate([[-0.7, -1.45], [0.7, -1.45], [0.72, 0.4], [0.4, 1.4], [-0.4, 1.4], [-0.72, 0.4]], 0.04, { y: 0.47, rx: -PI / 2, ry: PI, c: P.wood2, rough: 0.9 });
  k.box(0.95, 0.85, 0.95, { z: 0.55, y: 0.48, c: '#f3ead8', rough: 0.7 }); k.box(1.15, 0.1, 1.2, { z: 0.55, y: 1.33, c: '#c9543f' }); win(k, 0.7, 0.34, { z: 0.06, y: 0.86 }); for (const s of [-1, 1]) win(k, 0.55, 0.32, { x: s * 0.48, z: 0.55, y: 0.87, ry: PI / 2 });
  k.cyl(0.035, 0.045, 1.6, 6, { z: 0.75, y: 1.4, c: P.steel, metal: 0.6 }); k.ball(0.07, { z: 0.75, y: 3.02, c: P.amber, glow: 0.95 }); for (const s of [-1, 1]) k.torus(0.17, 0.05, { x: s * 0.86, z: -0.2, y: 0.42, rx: 0, ry: PI / 2, seg: 12, c: '#f2b63d' });
  const f = K(); f.pipe([[0, 0.5, -0.9], [0, 1.9, -1.3], [0, 1.75, -2]], 0.045, { c: P.steel, metal: 0.6 }); f.lathe([[0.05, 0.9], [0.3, 0.55], [0.4, 0.1], [0, -0.05]], 9, { z: -2, y: 0.8, c: '#d9cba4', rough: 1 }); for (let i = 0; i < 3; i++) f.box(0.34, 0.24, 0.3, { x: -0.36 + i * 0.36, z: -0.55, y: 0.5, c: i === 1 ? '#9fb8c4' : P.wood });
  const q = K(); for (let i = 0; i < 4; i++) q.box(0.42, 0.34, 0.4, { x: i % 2 ? 0.24 : -0.24, z: -0.35 - Math.floor(i / 2) * 0.45, y: 0.5, ry: i * 0.1, c: [P.wood2, '#4d8f86', P.amber, P.wood][i] }); q.cyl(0.03, 0.03, 1.3, 5, { z: -1.3, y: 0.5, c: P.wood }); q.box(0.5, 0.3, 0.02, { x: 0.26, z: -1.3, y: 1.5, c: '#2f9a86' });
  const c = K(); for (const s of [-1, 1]) c.pipe([[s * 0.6, 0.6, -0.9], [s * 1.25, 0.35, -1.5], [s * 1.05, 0.02, -2.2]], 0.1, { c: '#ffb648', rough: 0.6 }); c.cyl(0.24, 0.26, 0.6, 10, { x: -0.25, z: -0.6, y: 0.5, c: P.dark, metal: 0.4 }); c.cyl(0.24, 0.26, 0.6, 10, { x: 0.3, z: -0.7, y: 0.5, c: '#4fe3cf', metal: 0.2 });
  return { hull: k, fish: f, isle: q, clean: c };
}
/** Robô ajudante: corpo arredondado sobre esteiras, com cabeça, braços e a ferramenta da função. */
export interface RobotKits { body: Kit; head: Kit; arm: Kit; tool: Record<'carry' | 'plant' | 'repair' | 'build' | 'gather', Kit> }
export function robotKits(): RobotKits {
  const b = K(); for (const s of [-1, 1]) { b.box(0.2, 0.26, 0.72, { x: s * 0.27, y: 0.02, b: 0.1, c: P.darker, rough: 0.9 }); for (const z of [-0.2, 0, 0.2]) b.cyl(0.075, 0.075, 0.23, 8, { x: s * 0.27, z, y: 0.14, rz: PI / 2, c: P.steel, metal: 0.6 }); }
  b.cyl(0.33, 0.29, 0.5, 14, { y: 0.28, c: P.hull, rough: 0.45, metal: 0.2 }); b.dome(0.33, { y: 0.78, s: [1, 0.35, 1], c: P.hull, rough: 0.45, metal: 0.2 }); b.torus(0.33, 0.028, { y: 0.42, seg: 20, c: P.dark }); b.box(0.24, 0.16, 0.05, { y: 0.52, z: 0.31, c: P.teal, glow: 0.8 }); b.box(0.34, 0.34, 0.16, { y: 0.4, z: -0.33, c: P.panel, metal: 0.3 });
  const h = K(); h.cyl(0.07, 0.09, 0.1, 8, { y: 0, c: P.dark }); h.box(0.46, 0.3, 0.34, { y: 0.08, b: 0.1, c: P.hull, rough: 0.4, metal: 0.2 }); h.box(0.36, 0.17, 0.05, { y: 0.14, z: 0.165, c: '#16202a', rough: 0.1 }); for (const s of [-1, 1]) h.ball(0.042, { x: s * 0.085, y: 0.225, z: 0.19, c: P.teal, glow: 0.99, d: 1 }); h.cyl(0.012, 0.012, 0.2, 4, { x: 0.14, y: 0.36, c: P.steel }); h.ball(0.035, { x: 0.14, y: 0.58, c: P.amber, glow: 0.95, d: 1 });
  const a = K(); a.ball(0.085, { c: P.dark, d: 1 }); a.pipe([[0, 0, 0], [0, -0.2, 0.05], [0, -0.3, 0.2]], 0.045, { c: P.steel, metal: 0.6 }); a.box(0.12, 0.06, 0.12, { y: -0.35, z: 0.23, c: P.dark });
  const carry = K(); carry.box(0.5, 0.34, 0.36, { y: 0.92, z: -0.3, c: P.wood2 }); carry.box(0.54, 0.05, 0.4, { y: 1.05, z: -0.3, c: P.amber });
  const plant = K(); plant.cyl(0.17, 0.13, 0.2, 10, { y: 0.88, z: -0.22, c: '#b5653f' }); plant.ball(0.17, { y: 1.2, z: -0.22, d: 1, c: '#6fbf5a' }); plant.ball(0.12, { x: 0.12, y: 1.3, z: -0.2, d: 1, c: '#8fd06a' });
  const repair = K(); repair.box(0.08, 0.46, 0.06, { x: 0.2, y: 0.75, z: -0.36, rz: 0.4, c: P.steel, metal: 0.8 }); repair.torus(0.1, 0.035, { x: 0.04, y: 1.24, z: -0.36, rx: 0, seg: 10, arc: 4.6, c: P.steel, metal: 0.8 }); repair.box(0.36, 0.1, 0.12, { y: 0.8, z: -0.36, c: P.red });
  const build = K(); build.dome(0.29, { y: 1.28, s: [1, 0.75, 1.1], c: P.amber, rough: 0.5 }); build.box(0.6, 0.03, 0.66, { y: 1.27, z: 0.03, b: 0.01, c: P.amber });
  const gather = K(); gather.cone(0.13, 0.4, 8, { y: 0.55, z: 0.62, rx: PI / 2, c: P.steel, metal: 0.8 }); gather.cyl(0.14, 0.14, 0.14, 10, { y: 0.55, z: 0.42, rx: PI / 2, c: P.amber });
  return { body: b, head: h, arm: a, tool: { carry, plant, repair, build, gather } };
}
/** Posto de ilha: tenda, caixotes e bandeira. */
export function postKit(): Kit {
  const k = K(); k.cyl(1.7, 1.85, 0.5, 9, { y: -0.36, c: P.wood, rough: 0.95 }); for (const s of [-1, 1]) k.box(2, 0.07, 1.25, { z: s * 0.45, y: 0.72, rx: s * 0.95, c: '#e8b04e', rough: 0.95 }); k.cyl(0.05, 0.05, 2.1, 6, { y: 1.22, rz: PI / 2, c: P.wood2 });
  for (let i = 0; i < 4; i++) k.box(0.45, 0.36, 0.42, { x: 1.2 - (i % 2) * 0.1, z: -0.7 + i * 0.45, y: 0.14, ry: i * 0.3, c: i % 2 ? '#4d8f86' : P.wood2 }); k.cyl(0.04, 0.05, 2.9, 6, { x: -1.2, z: 0.6, y: 0.1, c: P.wood }); k.box(0.8, 0.45, 0.03, { x: -0.78, z: 0.6, y: 2.45, c: '#2f9a86' }); k.ball(0.13, { x: -1.2, z: 0.6, y: 3.05, c: '#ffd9a0', glow: 0.9, night: true, d: 1 }); return k;
}
