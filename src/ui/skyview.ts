import type { Sim } from '../sim/sim';
import { clamp, cross, dot, frame, norm, type V3 } from '../core/math';
import { cometName, cometNow, heaven, starName, starry, sunDir } from '../sim/systems/heavens';
import { moonDirAt, moonName } from '../sim/systems/moon';

export type SkySel = { k: 'star'; i: number } | { k: 'moon' } | { k: 'comet' } | null;
/** O que a tela pede para desenhar por cima do céu. */
export interface SkyMarks { sel: SkySel; /** Estrelas escolhidas para uma figura antiga. */ pick: number[]; /** Traços do desenho em andamento e a ponta solta. */ lines: [number, number][]; end: number | null; /** Região apontada pela ÍRIS. */ hint: V3 | null; /** Figura recém-encontrada: quando começou a brilhar. */ flash: { id: string; at: number } | null }

const TINT = ['#cfdfff', '#ffffff', '#fff0cc', '#ffd4a8', '#ffb9a0', '#9dffe2'];
const FOV = { min: 0.34, max: 1.5 };
const sprite = (c: string) => { const e = document.createElement('canvas'); e.width = e.height = 64; const g = e.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.13, c); r.addColorStop(0.3, c + '66'); r.addColorStop(1, c + '00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return e; };

// ------------------------------------------------------------ disco da lua
const N = 168; let ground: { n: Float32Array; a: Float32Array } | null = null;
/** Relevo e manchas da face que olha para nós: feitos uma vez, iluminados quantas vezes for preciso. */
function moonGround() {
  if (ground) return ground; const n = new Float32Array(N * N * 3), a = new Float32Array(N * N), cr: { x: number; y: number; r: number }[] = []; let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) { const t = rnd() * 6.283, q = Math.sqrt(rnd()) * 0.93; cr.push({ x: Math.cos(t) * q, y: Math.sin(t) * q, r: 0.025 + rnd() ** 3 * 0.17 }); }
  const sea = [[-0.35, -0.3, 0.42], [0.2, -0.42, 0.26], [0.42, -0.05, 0.24], [-0.1, 0.1, 0.24], [-0.55, 0.25, 0.2]];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N) * 2 - 1, y = ((j + 0.5) / N) * 2 - 1, q = x * x + y * y, k = j * N + i; if (q > 1) { a[k] = -1; continue; } const z = Math.sqrt(1 - q); let gx = 0, gy = 0, v = 0.86 + 0.05 * Math.sin(x * 21 + y * 8) * Math.sin(y * 17 - x * 5);
    for (const [sx, sy, sr] of sea) { const d = Math.hypot(x - sx + 0.05 * Math.sin(y * 13), y - sy + 0.05 * Math.sin(x * 11)) / sr; v -= 0.24 * clamp(1.25 - d * 1.1); }
    for (const c of cr) { const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy) / c.r; if (d > 1.5) continue; const slope = d < 1 ? d * 0.75 : -(1.5 - d) * 1.5, l = d * c.r || 1; gx += (dx / l) * slope; gy += (dy / l) * slope; v += d < 1 ? -0.05 : 0.07 * (1.5 - d) * 2; }
    const nx = x - gx * 0.42, ny = y - gy * 0.42, l = Math.hypot(nx, ny, z); n[k * 3] = nx / l; n[k * 3 + 1] = ny / l; n[k * 3 + 2] = z / l; a[k] = clamp(v, 0.3, 1);
  }
  return (ground = { n, a });
}
/** Pinta a lua iluminada por `l` (x para a direita, y para baixo, z para quem olha). */
export function paintMoon(c: HTMLCanvasElement, l: { x: number; y: number; z: number }) {
  c.width = c.height = N; const g = c.getContext('2d')!, im = g.createImageData(N, N), { n, a } = moonGround();
  for (let k = 0; k < N * N; k++) { if (a[k] < 0) continue; const x = k % N, y = (k / N) | 0, X = ((x + 0.5) / N) * 2 - 1, Y = ((y + 0.5) / N) * 2 - 1, q = Math.sqrt(X * X + Y * Y), e = clamp((1 - q) * N * 0.4), s = clamp(n[k * 3] * l.x + n[k * 3 + 1] * l.y + n[k * 3 + 2] * l.z), v = a[k] * (0.055 + Math.pow(s, 0.72) * 0.98); im.data[k * 4] = 246 * v + 4; im.data[k * 4 + 1] = 240 * v + 6; im.data[k * 4 + 2] = 228 * v + 14; im.data[k * 4 + 3] = 255 * e; }
  g.putImageData(im, 0, 0);
}
/** Luz do sol na lua, vista do planeta, a partir da fase. */
export const phaseLight = (p: number) => { const a = p * 6.28318; return { x: Math.sin(a), y: -0.08, z: -Math.cos(a) }; };

/** O céu visto da colônia, em projeção que não deforma as figuras. Arrastar gira, pinça aproxima. */
export class SkyView {
  az = 0.6; alt = 0.95; fov = 1.15; private W = 1; private H = 1; private K = 1; private g: CanvasRenderingContext2D; private look: V3 = { x: 0, y: 0, z: 1 }; private rt: V3 = { x: 1, y: 0, z: 0 }; private up: V3 = { x: 0, y: 1, z: 0 }; private f; private spr = TINT.map(sprite); private moon = document.createElement('canvas'); private lit = ''; private goal: { az: number; alt: number; fov: number } | null = null; private spots: { x: number; y: number; r: number; s: SkySel }[] = []; private hills: number[] = [];
  constructor(private cv: HTMLCanvasElement, private sim: Sim) { this.g = cv.getContext('2d')!; this.f = frame(sim.planet.base); for (let i = 0; i < 240; i++) { const a = (i / 240) * 6.283; this.hills.push(0.02 + 0.03 * (1 + Math.sin(a * 3 + 1)) + 0.016 * (1 + Math.sin(a * 11 + 2)) + 0.006 * Math.sin(a * 37)); } }
  private dir(az: number, alt: number): V3 { const { up, east, north } = this.f, c = Math.cos(alt), a = Math.cos(az) * c, b = Math.sin(az) * c, s = Math.sin(alt); return { x: up.x * s + north.x * a + east.x * b, y: up.y * s + north.y * a + east.y * b, z: up.z * s + north.z * a + east.z * b }; }
  private angles(d: V3) { const { up, east, north } = this.f; return { az: Math.atan2(dot(d, east), dot(d, north)), alt: Math.asin(clamp(dot(d, up), -1, 1)) }; }
  /** Vira o céu até um ponto. */
  aim(d: V3, fov = Math.min(this.fov, 0.8)) { const a = this.angles(d); let z = a.az; while (z - this.az > Math.PI) z -= 6.28318; while (z - this.az < -Math.PI) z += 6.28318; this.goal = { az: z, alt: clamp(a.alt, 0.12, 1.5), fov }; }
  pan(dx: number, dy: number) { this.goal = null; const k = 1 / this.K; this.alt = clamp(this.alt + dy * k, 0.1, 1.5); this.az -= (dx * k) / Math.max(0.22, Math.cos(this.alt)); }
  zoom(f: number) { this.goal = null; this.fov = clamp(this.fov * f, FOV.min, FOV.max); }
  private at(d: V3): { x: number; y: number; z: number } { const z = dot(d, this.look), k = (2 / Math.max(0.12, 1 + z)) * this.K; return { x: this.W / 2 + dot(d, this.rt) * k, y: this.H / 2 - dot(d, this.up) * k, z }; }
  /** O que está sob o dedo. */
  hit(x: number, y: number, stars = false): SkySel { let best = 26, out: SkySel = null; for (const s of this.spots) { if (stars && s.s!.k !== 'star') continue; const d = Math.hypot(s.x - x, s.y - y) - s.r; if (d < best) { best = d; out = s.s; } } return out; }

  draw(now: number, dt: number, m: SkyMarks) {
    const cv = this.cv, sim = this.sim, S = sim.s, g = this.g, dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); } g.setTransform(dpr, 0, 0, dpr, 0, 0); this.W = W; this.H = H;
    if (this.goal) { const k = 1 - Math.exp(-dt * 4.5), q = this.goal; this.az += (q.az - this.az) * k; this.alt += (q.alt - this.alt) * k; this.fov += (q.fov - this.fov) * k; if (Math.abs(q.az - this.az) + Math.abs(q.alt - this.alt) + Math.abs(q.fov - this.fov) < 0.004) this.goal = null; }
    this.K = Math.min(W, H * 1.25) / 2 / (2 * Math.tan(this.fov / 4)); this.look = this.dir(this.az, this.alt); this.rt = norm(cross(this.look, this.f.up)); this.up = cross(this.rt, this.look); this.spots = [];
    const h = heaven(sim), night = starry(sim) ? 1 : 0, cloud = clamp((sim.storm + sim.eventPower('blizzard') + sim.eventPower('acid') + sim.ash) * 1.2), vis = night ? 1 - cloud * 0.7 : 0.55, bg = g.createLinearGradient(0, 0, 0, H);
    for (const [p, c] of night ? [[0, '#050a1c'], [0.6, '#0b1734'], [1, '#1a2c4c']] : [[0, '#16324f'], [0.6, '#24506f'], [1, '#4a7f93']]) bg.addColorStop(p as number, c as string); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (night) this.haze(g);
    const line = (a: number, b: number, k = 1) => { const p = this.at(h.stars[a].d), q = this.at(h.stars[b].d); if (p.z < 0 || q.z < 0) return; const L = Math.hypot(q.x - p.x, q.y - p.y), o = Math.min(0.3, 7 / L), x = (q.x - p.x) * k, y = (q.y - p.y) * k; g.beginPath(); g.moveTo(p.x + (q.x - p.x) * o * k, p.y + (q.y - p.y) * o * k); g.lineTo(p.x + x * (1 - o), p.y + y * (1 - o)); g.stroke(); };
    // Figuras já encontradas e desenhos da colônia.
    g.lineCap = 'round'; for (const f of h.figs) { if (!S.sky.found.includes(f.def.id)) continue; const fl = m.flash?.id === f.def.id ? clamp((now - m.flash.at) / 1600) : 1; g.strokeStyle = `rgba(255,214,120,${0.5 + 0.4 * (1 - fl)})`; g.lineWidth = 1.4 + 2.2 * (1 - fl); f.def.lines.forEach(([a, b], i) => line(f.s[a], f.s[b], clamp(fl * f.def.lines.length - i + (fl === 1 ? 1 : 0)))); this.tag(g, this.low(f.s), f.def.name, '#ffd98a', 15); }
    g.strokeStyle = 'rgba(140,240,216,.72)'; g.lineWidth = 1.5; for (const o of S.sky.own) { for (const [a, b] of o.lines) line(a, b); this.tag(g, this.low(o.lines.flat()), o.name, '#9af2dd', 15); }
    if (m.lines.length || m.end !== null) { g.strokeStyle = '#7dffe4'; g.lineWidth = 2; for (const [a, b] of m.lines) line(a, b); }
    // Estrelas.
    for (const s of h.stars) {
      const p = this.at(s.d); if (p.z < 0.05 || p.x < -30 || p.y < -30 || p.x > W + 30 || p.y > H + 30 || dot(s.d, this.f.up) < 0.02) continue; const known = s.home && S.trade.who[s.home]?.known, pulse = s.home && !known ? ([0.05, 0.28, 0.5].some((q) => { const u = ((now / 1900) % 1) - q; return u > 0 && u < 0.11; }) ? 1 : 0.28) : 0.86 + 0.14 * Math.sin(now * 0.0021 * (1 + (s.i % 7) * 0.23) + s.i * 2.4), r = (3.4 + s.m * 8.5) * (0.82 + 0.3 / this.fov) * (0.75 + 0.25 * pulse);
      g.globalAlpha = clamp((0.34 + s.m * 0.8) * vis * (s.home && !known ? 0.35 + pulse * 0.65 : pulse)); g.drawImage(this.spr[s.c] ?? this.spr[1], p.x - r, p.y - r, r * 2, r * 2); if (s.home && !known && pulse > 0.9 && night) { g.globalAlpha = 0.35; g.strokeStyle = '#9dffe2'; g.lineWidth = 1; g.beginPath(); g.arc(p.x, p.y, r * 0.95, 0, 6.29); g.stroke(); } g.globalAlpha = 1;
      this.spots.push({ x: p.x, y: p.y, r: 2 + s.m * 3, s: { k: 'star', i: s.i } }); const nm = S.sky.stars[s.i] || known, on = m.sel?.k === 'star' && m.sel.i === s.i, pk = m.pick.includes(s.i), end = m.end === s.i;
      if (nm && (this.fov < 1.35 || on)) this.tag(g, { x: p.x, y: p.y }, starName(sim, s.i), s.home ? '#9dffe2' : '#dfe9ff', 13); if (on || pk || end) { g.strokeStyle = pk ? '#ffd166' : end ? '#7dffe4' : '#fff'; g.lineWidth = 1.8; g.beginPath(); g.arc(p.x, p.y, 10 + Math.sin(now * 0.005) * 1.2, 0, 6.29); g.stroke(); }
    }
    this.moonAt(g, m); this.cometAt(g, now, m, vis);
    if (m.hint) { const p = this.at(m.hint), r = this.K * 0.42 * (1 + 0.04 * Math.sin(now * 0.004)); if (p.z > 0) { g.strokeStyle = 'rgba(111,240,216,.75)'; g.setLineDash([5, 8]); g.lineDashOffset = -now * 0.012; g.lineWidth = 1.6; g.beginPath(); g.arc(p.x, p.y, r / 2, 0, 6.29); g.stroke(); g.setLineDash([]); } }
    if (cloud > 0.05 && night) { g.fillStyle = `rgba(70,84,100,${0.62 * cloud})`; g.fillRect(0, 0, W, H); } this.land(g, night > 0);
  }
  /** Ponto mais baixo de um grupo de estrelas, para pôr o nome embaixo. */
  private low(ids: number[]) { const h = heaven(this.sim); let x = 0, y = -1e9, n = 0; for (const i of ids) { const p = this.at(h.stars[i].d); if (p.z < 0) return null; x += p.x; y = Math.max(y, p.y); n++; } return n ? { x: x / n, y: y + 4 } : null; }
  private tag(g: CanvasRenderingContext2D, p: { x: number; y: number } | null, t: string, c: string, s: number) { if (!p || p.x < -80 || p.x > this.W + 80 || p.y < -20 || p.y > this.H + 20) return; g.font = `600 ${s}px Barlow, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineWidth = 3; g.strokeStyle = 'rgba(5,10,24,.75)'; g.strokeText(t, p.x, p.y + 9); g.fillStyle = c; g.fillText(t, p.x, p.y + 9); }
  /** Uma faixa de poeira luminosa atravessando o céu. */
  private haze(g: CanvasRenderingContext2D) { const n = norm({ x: this.f.east.x + this.f.up.x * 0.35, y: this.f.east.y + this.f.up.y * 0.35, z: this.f.east.z + this.f.up.z * 0.35 }), a = norm(cross(n, this.f.up)), b = cross(n, a); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const t = (i / 26) * 6.283, d = { x: a.x * Math.cos(t) + b.x * Math.sin(t), y: a.y * Math.cos(t) + b.y * Math.sin(t), z: a.z * Math.cos(t) + b.z * Math.sin(t) }, p = this.at(d); if (p.z < -0.1) continue; const r = this.K * (0.34 + 0.1 * Math.sin(i * 2.7)), q = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); q.addColorStop(0, i % 3 ? 'rgba(96,120,190,.1)' : 'rgba(150,110,170,.1)'); q.addColorStop(1, 'rgba(80,100,170,0)'); g.fillStyle = q; g.fillRect(p.x - r, p.y - r, r * 2, r * 2); } g.globalCompositeOperation = 'source-over'; }
  private moonAt(g: CanvasRenderingContext2D, m: SkyMarks) {
    const d = moonDirAt(this.sim, this.sim.clock), p = this.at(d); if (dot(d, this.f.up) < -0.05 || p.z < 0.05) return; const r = this.K * 0.1, s = sunDir(this.sim), l = { x: dot(s, this.rt), y: -dot(s, this.up), z: -dot(s, this.look) }, key = `${l.x.toFixed(2)},${l.y.toFixed(2)},${l.z.toFixed(2)}`; if (key !== this.lit) { this.lit = key; paintMoon(this.moon, l); }
    const q = g.createRadialGradient(p.x, p.y, r * 0.9, p.x, p.y, r * 3); q.addColorStop(0, `rgba(214,224,255,${0.05 + 0.2 * clamp((1 + l.z) / 2)})`); q.addColorStop(1, 'rgba(214,224,255,0)'); g.fillStyle = q; g.fillRect(p.x - r * 3, p.y - r * 3, r * 6, r * 6); g.fillStyle = '#0a1226'; g.beginPath(); g.arc(p.x, p.y, r * 0.985, 0, 6.29); g.fill(); g.imageSmoothingQuality = 'high'; g.drawImage(this.moon, p.x - r, p.y - r, r * 2, r * 2);
    this.spots.push({ x: p.x, y: p.y, r: r - 14, s: { k: 'moon' } }); this.tag(g, { x: p.x, y: p.y + r - 4 }, moonName(this.sim), '#f2ead9', 15); if (m.sel?.k === 'moon') { g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.arc(p.x, p.y, r + 6, 0, 6.29); g.stroke(); }
  }
  private cometAt(g: CanvasRenderingContext2D, now: number, m: SkyMarks, vis: number) {
    const c = cometNow(this.sim); if (!c || dot(c.d, this.f.up) < -0.02) return; const p = this.at(c.d); if (p.z < 0.05) return; const s = sunDir(this.sim), sx = -dot(s, this.rt), sy = dot(s, this.up), l = Math.hypot(sx, sy) || 1, near = clamp(1.25 - Math.abs(c.u - 0.5) * 2), L = this.K * (0.35 + 0.55 * near), a = clamp(Math.min(c.u, 1 - c.u) * 14) * vis;
    g.globalCompositeOperation = 'lighter'; for (const [off, w, col] of [[0, 0.1, '120,190,255'], [0.22, 0.2, '255,226,170']] as const) { const cs = Math.cos(off), sn = Math.sin(off), x = (sx * cs - sy * sn) / l, y = (sx * sn + sy * cs) / l, q = g.createLinearGradient(p.x, p.y, p.x + x * L, p.y + y * L); q.addColorStop(0, `rgba(${col},${0.62 * a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.beginPath(); g.moveTo(p.x - y * 3, p.y + x * 3); g.lineTo(p.x + x * L - y * L * w, p.y + y * L + x * L * w); g.lineTo(p.x + x * L + y * L * w, p.y + y * L - x * L * w); g.lineTo(p.x + y * 3, p.y - x * 3); g.fill(); } g.globalAlpha = a; const r = 20 + 14 * near + Math.sin(now * 0.004); g.drawImage(this.spr[1], p.x - r, p.y - r, r * 2, r * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    this.spots.push({ x: p.x, y: p.y, r: 14, s: { k: 'comet' } }); this.tag(g, { x: p.x, y: p.y + 14 }, cometName(this.sim), '#bfe6ff', 15); if (m.sel?.k === 'comet') { g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.arc(p.x, p.y, 20, 0, 6.29); g.stroke(); }
  }
  /** Horizonte: morros e os pontos cardeais. */
  private land(g: CanvasRenderingContext2D, night: boolean) {
    if (this.alt > 1.25) return; const pts: { x: number; y: number }[] = []; for (let k = -46; k <= 46; k++) { const a = this.az + (k / 46) * 1.75, i = (((a / 6.28318) * 240) % 240 + 240) % 240, h = this.hills[Math.floor(i)] + (this.hills[(Math.floor(i) + 1) % 240] - this.hills[Math.floor(i)]) * (i % 1), p = this.at(this.dir(a, h)); if (p.z > -0.55) pts.push(p); } if (pts.length < 2) return;
    const B = Math.max(this.H, ...pts.map((p) => p.y)) + 40; g.beginPath(); g.moveTo(Math.min(pts[0].x, -20), B); g.lineTo(Math.min(pts[0].x, -20), pts[0].y); for (const p of pts) g.lineTo(p.x, p.y); const e = pts[pts.length - 1]; g.lineTo(Math.max(e.x, this.W + 20), e.y); g.lineTo(Math.max(e.x, this.W + 20), B); g.closePath(); g.fillStyle = night ? '#04080f' : '#0d2430'; g.fill();
    g.font = '600 13px "Chakra Petch", Barlow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(190,215,225,.8)'; ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'].forEach((t, i) => { const p = this.at(this.dir((i / 8) * 6.28318, -0.035)); if (p.z > 0.1 && p.y < this.H + 10) g.fillText(t, p.x, Math.min(p.y, this.H - 12)); });
  }
}
