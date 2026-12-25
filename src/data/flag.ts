/** Bandeira: grade de quadradinhos, cada um com uma das cores da paleta (letra em base 36). */
export const FW = 24, FH = 16;
export const FLAG_COLORS = ['#fff6e6', '#1d2a33', '#e8503a', '#f08a2c', '#f7c948', '#7cc95a', '#2f9a86', '#3fb6d8', '#2d5fb8', '#6a4bb8', '#e06aa8', '#8a5f3e', '#c9d3d6', '#7d8a92', '#b52a4a', '#bdf0dc'];
const code = (i: number) => i.toString(36);
const make = (f: (x: number, y: number) => number) => { let s = ''; for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) s += code(f(x + 0.5, y + 0.5)); return s; };
const disc = (x: number, y: number, cx: number, cy: number, r: number) => (x - cx) ** 2 + (y - cy) ** 2 < r * r;
export interface FlagTpl { id: string; name: string; px: string }
export const FLAG_TPL: FlagTpl[] = [
  { id: 'colony', name: 'Pouso', px: make((x, y) => (disc(x, y, 12, 8, 3.7) ? (disc(x, y, 13.4, 6.8, 1.5) ? 0 : 5) : y < 5.3 ? 2 : y < 10.7 ? 0 : 6)) },
  { id: 'sprout', name: 'Broto', px: make((x, y) => (Math.abs(x - 12) < 0.9 && y > 6 && y < 13 ? 0 : (disc(x, y, 9.2, 6.2, 2.7) && y > 4.2 && x + y > 13.4) || (disc(x, y, 14.8, 4.9, 2.7) && y > 3 && y - x < -7.2) ? 5 : y >= 13 ? 11 : 6)) },
  { id: 'sun', name: 'Manhã', px: make((x, y) => { if (y > 11) return y > 13 ? 8 : 7; if (disc(x, y, 12, 11, 4.6)) return 4; const a = Math.atan2(11 - y, x - 12); return Math.floor((a / Math.PI) * 11) % 2 ? 3 : 2; }) },
  { id: 'wave', name: 'Maré', px: make((x, y) => { const k = y + Math.sin(x * 0.75) * 1.1; return k < 6 ? 0 : k < 9 ? 7 : k < 12 ? 8 : 1; }) },
  { id: 'peak', name: 'Montanha', px: make((x, y) => { const m = Math.abs(x - 9) * 1.15 + 3.5, n = Math.abs(x - 17) * 1.2 + 6.5; return y > m ? (y < m + 0.1 || (y < 7 && y > m) ? 0 : 13) : y > n ? 12 : disc(x, y, 19.5, 3.6, 2) ? 4 : 7; }) },
  { id: 'star', name: 'Rota', px: make((x, y) => { if (x < 8) return 8; const dx = x - 16, dy = y - 8, r = Math.hypot(dx, dy), a = Math.atan2(dx, -dy), k = 5.6 * (0.45 + 0.55 * Math.pow(Math.abs(Math.cos(a * 2.5)), 1.6)); return r < k ? 4 : 0; }) },
  { id: 'cross', name: 'Quadrantes', px: make((x, y) => (Math.abs(x - 12) < 1.6 || Math.abs(y - 8) < 1.6 ? 0 : (x < 12) === (y < 8) ? 14 : 1)) },
  { id: 'heart', name: 'Casa', px: make((x, y) => { const u = (x - 12) / 5.4, v = (8.6 - y) / 5.2, q = u * u + v * v - 0.62; return q * q * q - u * u * v * v * v < 0 ? 2 : (Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? 0 : 15; }) },
];
export const DEFAULT_FLAG = FLAG_TPL[0].px;
export const flagOk = (s: unknown): s is string => typeof s === 'string' && s.length === FW * FH && /^[0-9a-f]+$/.test(s);
