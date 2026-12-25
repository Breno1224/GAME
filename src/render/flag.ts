import * as THREE from 'three';
import { DEFAULT_FLAG, FH, FLAG_COLORS, flagOk, FW } from '../data/flag';
import { patch } from './shared';

const S = 16, cv = document.createElement('canvas'); cv.width = FW * S; cv.height = FH * S;
const env = document.createElement('canvas'); env.width = 1024; env.height = 512;
/** Tecido da bandeira e do balão: uma textura só para tudo, repintada quando o desenho muda. */
export const FLAG_TEX = new THREE.CanvasTexture(cv), BALLOON_TEX = new THREE.CanvasTexture(env);
for (const t of [FLAG_TEX, BALLOON_TEX]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; }
BALLOON_TEX.wrapS = THREE.RepeatWrapping;
let now = '';
/** Cores mais usadas na bandeira, da maior área para a menor. */
export function flagColors(px: string): string[] { const n = new Map<string, number>(); for (const c of px) n.set(c, (n.get(c) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).map(([c]) => FLAG_COLORS[parseInt(c, 36)] ?? '#fff'); }
export function drawFlag(c: CanvasRenderingContext2D, px: string, x: number, y: number, s: number) { for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { c.fillStyle = FLAG_COLORS[parseInt(px[j * FW + i], 36)] ?? '#fff'; c.fillRect(x + i * s, y + j * s, s + 0.5, s + 0.5); } }
export function paintFlag(raw: string) {
  const px = flagOk(raw) ? raw : DEFAULT_FLAG; if (px === now) return; now = px; const c = cv.getContext('2d')!, e = env.getContext('2d')!; drawFlag(c, px, 0, 0, S);
  // Trama do pano, bem de leve.
  c.globalAlpha = 0.05; for (let i = 0; i < cv.width; i += 4) { c.fillStyle = i % 8 ? '#000' : '#fff'; c.fillRect(i, 0, 2, cv.height); } for (let i = 0; i < cv.height; i += 4) { c.fillStyle = i % 8 ? '#000' : '#fff'; c.fillRect(0, i, cv.width, 2); } c.globalAlpha = 1;
  const pal = flagColors(px), W = env.width, H = env.height, a = pal[0], b = pal[1] ?? '#fff6e6', d = pal[2] ?? a, n = 16;
  for (let i = 0; i < n; i++) { e.fillStyle = i % 2 ? b : a; e.fillRect((i * W) / n, 0, W / n + 1, H); }
  e.fillStyle = d; e.fillRect(0, H * 0.13, W, H * 0.045); e.fillRect(0, H * 0.7, W, H * 0.07); e.fillStyle = b; for (let i = 0; i < 32; i++) { e.beginPath(); e.moveTo((i * W) / 32, H * 0.7); e.lineTo(((i + 0.5) * W) / 32, H * 0.64); e.lineTo(((i + 1) * W) / 32, H * 0.7); e.fill(); }
  // A bandeira aparece dos dois lados, em um campo arredondado.
  for (const x of [W * 0.25, W * 0.75]) { const w = 252, h = 168, y = H * 0.4; e.save(); e.beginPath(); e.roundRect(x - w / 2 - 9, y - h / 2 - 9, w + 18, h + 18, 26); e.fillStyle = '#fff8ea'; e.fill(); e.beginPath(); e.roundRect(x - w / 2, y - h / 2, w, h, 18); e.clip(); drawFlag(e, px, x - w / 2, y - h / 2, w / FW); e.restore(); }
  e.globalAlpha = 0.16; e.fillStyle = '#000'; for (let i = 0; i < n; i++) e.fillRect((i * W) / n - 1, 0, 3, H); e.globalAlpha = 1;
  FLAG_TEX.needsUpdate = true; BALLOON_TEX.needsUpdate = true;
}
let mat: THREE.MeshStandardMaterial | null = null;
/** Pano que ondula com o vento, preso pelo lado esquerdo. A origem fica no meio da haste. */
function cloth(): THREE.MeshStandardMaterial {
  if (mat) return mat; mat = new THREE.MeshStandardMaterial({ map: FLAG_TEX, side: THREE.DoubleSide, roughness: 0.9, metalness: 0 });
  const wave = 'float fk = uTime * (3.0 + uWind * 3.2) + modelMatrix[3].x * 1.7; float fx = uv.x, fa = 0.075 * (0.55 + 0.6 * min(uWind, 1.3));';
  return patch(mat, { vPars: 'uniform float uTime, uWind;', vNormal: `{ ${wave} float dz = fa * (sin(fx * 8.5 - fk) + fx * 8.5 * cos(fx * 8.5 - fk)); objectNormal = normalize(vec3(-dz, 0.0, 1.0)); }`, vMain: `{ ${wave} float fw = position.x / max(uv.x, 0.001); transformed.z += fa * fw * fx * sin(fx * 8.5 - fk + uv.y * 0.7); transformed.y -= fx * fx * fw * 0.1 * (1.25 - min(uWind, 1.2)); transformed.x *= 0.97; }`, key: 'flag' }) as THREE.MeshStandardMaterial;
}
export function flagMesh(w: number, h = (w * FH) / FW): THREE.Mesh { const g = new THREE.PlaneGeometry(w, h, 18, 6); g.translate(w / 2, 0, 0); const m = new THREE.Mesh(g, cloth()); m.castShadow = true; return m; }
let dec: THREE.MeshStandardMaterial | null = null;
/** Adesivo da bandeira em um casco redondo de raio r, olhando para +z. */
export function flagDecal(r: number, w: number): THREE.Mesh { const a = w / r, h = (w * FH) / FW, g = new THREE.CylinderGeometry(r, r, h, 12, 1, true, -a / 2, a); dec ??= new THREE.MeshStandardMaterial({ map: FLAG_TEX, roughness: 0.6, metalness: 0.05 }); return new THREE.Mesh(g, dec); }
