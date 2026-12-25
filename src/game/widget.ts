import type { Sim } from '../sim/sim';
import { restoration } from '../sim/systems/environment';
import { takeSnap } from '../sim/systems/evolution';
import { away } from '../sim/systems/orbit';
import { isNight, newPart, whyNoRadio } from '../sim/systems/radio';
import { LEGEND } from '../data/legends';
import { drawFlag } from '../render/flag';
import { DEFAULT_FLAG, FH, flagOk, FW } from '../data/flag';
import { Globe, frameOf, TILT } from '../ui/globe';
import { clamp } from '../core/math';

/** Planeta na tela inicial do Android: a cada salvamento, o jogo manda um retrato pequeno e uma frase para a casca. */
interface Shell { saveWidget?: (png: string, json: string) => boolean; addWidget?: () => boolean }
const shell = () => (window as unknown as { PlanetShell?: Shell }).PlanetShell;
const SIZE = 264; let globe: { sim: Sim; g: Globe } | null = null, last = '';

/** O planeta de agora, com a vila de frente e a bandeira fincada ao lado. */
export function portrait(sim: Sim): HTMLCanvasElement {
  if (globe?.sim !== sim) globe = { sim, g: new Globe(sim, SIZE) }; const cv = document.createElement('canvas'), x = cv.getContext('2d')!, b = sim.planet.base, f = frameOf(takeSnap(sim)); cv.width = cv.height = SIZE;
  const t = globe.g.texture(f); globe.g.paint(x, Math.atan2(b.z, b.x) / (2 * Math.PI), t, t, f.rest, f.rest, 1);
  const px = flagOk(sim.s.flag) ? sim.s.flag : DEFAULT_FLAG, s = 2.6, h = 62, fx = SIZE * 0.5, foot = SIZE * 0.5 - Math.sin(Math.asin(clamp(b.y, -1, 1)) - TILT) * (SIZE / 2 - 2), fy = clamp(foot, SIZE * 0.3, SIZE * 0.8) - h; // finca onde a vila está
  x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(fx, fy + h + 2, 9, 3.5, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(fx - 1, fy + 3, FW * s + 3, FH * s); x.fillStyle = '#f3e3c6'; x.fillRect(fx - 4, fy - 4, 4, h + 6); drawFlag(x, px, fx, fy, s); return cv;
}
/** Uma frase curta que dá vontade de voltar. */
export function line(sim: Sim): string {
  const s = sim.s, n = s.colonists.length + away(sim).length, who = `Dia ${sim.day}, ${n} ${n === 1 ? 'pessoa' : 'pessoas'}`, m = sim.def.missions[s.mission];
  if (s.bless && s.bless.until > s.time) return `${who}. ${LEGEND[s.bless.id].name} está por perto`; if (newPart(sim) && (isNight(sim) ? !whyNoRadio(sim) : s.radio.part > 0)) return `${who}. Capítulo novo no rádio à noite`;
  return s.ended || !m ? `${who}. Planeta vivo` : `${who}. Missão: ${m.title}`;
}
export function sendWidget(sim: Sim) {
  const w = shell(); if (!w?.saveWidget) return;
  try { const j = JSON.stringify({ name: sim.def.name, rest: Math.round(restoration(sim) * 100), line: line(sim) }), key = `${sim.def.id}:${j}:${sim.s.flag}`; if (key === last) return; const u = portrait(sim).toDataURL('image/png'); if (w.saveWidget(u.slice(u.indexOf(',') + 1), j)) last = key; } catch (e) { console.warn('widget', e); }
}
/** Só no aplicativo: pede ao Android para colocar o widget na tela inicial. */
export const canWidget = () => !!shell()?.addWidget;
export const addWidget = (): string => (shell()?.addWidget?.() ? 'Confirme no aviso do Android para colocar o planeta na tela inicial' : 'Segure o dedo na tela inicial do aparelho, toque em Widgets e escolha Planet Reborn');
