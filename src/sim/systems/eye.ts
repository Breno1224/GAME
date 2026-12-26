import { clamp, offsetBearing, type V3 } from '../../core/math';
import { EYE } from '../../data/wonders';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import type { Balloon, Building, EyeS } from '../state';
import { crewOf, flight, flying, inRange } from './balloon';
import { rejoice } from './family';
import { addRelic } from './museum';
import { tale } from './social';
import { listed } from '../../core/text';
import { windBearing } from './wind';

/** Olho da tempestade: o balão entra pelo canal calmo, colhe raios e volta com a garrafa cheia. */
export const blankEye = (): EyeS => ({ b: null, ph: 'off', at: null, y: 0.5, vy: 0, push: 0, own: 0, t: 0, q: 0, cloth: 100, storm: null, n: 0, best: 0, jar: 0 });
export const storm = (sim: Sim) => sim.s.events.active.find((e) => (EYE.storms as readonly string[]).includes(e.id)) ?? null;
/** Meio do canal calmo e a largura dele em um instante da travessia. */
export const calmAt = (n: number, t: number) => ({ c: 0.5 + 0.25 * Math.sin(t * 0.52 + n * 1.7) + 0.11 * Math.sin(t * 1.27 + n * 2.9), w: 0.4 - 0.15 * clamp(t / EYE.time) });
export const eyeSpot = (sim: Sim): V3 => offsetBearing(sim.planet.base, windBearing(sim) + Math.PI, EYE.far / R);
export function whyNoEye(sim: Sim, b: Balloon | undefined): string | null {
  const E = sim.s.eye; if (!b) return 'Construa um Campo de balão'; if (E.ph !== 'off') return 'Um balão já está a caminho'; const s = storm(sim); if (!s) return 'Só durante uma tempestade'; if (flying(b) || b.phase === 'board') return 'O balão já está no ar'; if (s.dur - s.t < 12) return 'A tempestade já está indo embora'; const hub = sim.b(b.hub); if (!hub || hub.state !== 'active' || hub.paused || hub.hp <= 0) return 'O campo não está pronto'; if (b.fuel < 24) return 'Enchendo o tanque'; return inRange(sim, b, eyeSpot(sim)) ? null : 'A lenha não dá para chegar lá';
}
export function chase(sim: Sim, b: Balloon): string | null {
  const w = whyNoEye(sim, b); if (w) return w; const E = sim.s.eye, s = storm(sim)!; const e = flight(sim, b, 'eye', eyeSpot(sim)); if (e) return e; Object.assign(E, { b: b.id, ph: 'go', at: { ...b.to! }, y: 0.5, vy: 0, push: 0, own: 0, t: 0, q: 0, cloth: 100, storm: s.id }); return null;
}
export const steerEye = (sim: Sim, push: -1 | 0 | 1) => { const E = sim.s.eye; if (E.ph === 'in') { E.push = push; E.own = 3; } };
/** Sair agora, com o que já foi colhido. */
export function leaveEye(sim: Sim) { const E = sim.s.eye, b = sim.s.balloons.find((x) => x.id === E.b); if (E.ph !== 'in' || !b) return; E.ph = 'back'; E.push = 0; b.goal = 'home'; b.to = { ...sim.b(b.hub)!.dir }; b.phase = 'fly'; b.t = 0; const s = sim.s.events.active.find((e) => e.id === E.storm); if (s && E.q > 20) { s.dur = Math.max(s.t + 4, s.dur - (s.dur - s.t) * EYE.calm * (E.q / 100)); sim.toast('info', 'A tempestade perdeu força', E.at ?? undefined, 'storm'); } }
/** O balão chegou ao olho. */
export function enterEye(sim: Sim, b: Balloon) { const E = sim.s.eye; if (E.b !== b.id) return; E.ph = 'in'; E.t = 0; E.y = 0.5; E.vy = 0; b.phase = 'hover'; b.t = 0; sim.bus.emit('eye', { what: 'in' }); sim.once('eye'); }
export const bottleKw = (sim: Sim, b: Building) => (b.type === 'capsule' && sim.s.eye.jar > 0 ? EYE.kw * clamp(sim.s.eye.jar / 40, 0.35, 1) : 0);
export function updateEye(sim: Sim, dt: number) {
  const E = sim.s.eye; if (E.jar > 0) E.jar = Math.max(0, E.jar - dt); if (E.ph === 'off') return; const b = sim.s.balloons.find((x) => x.id === E.b); if (!b || (E.ph !== 'back' && b.goal !== 'eye')) { E.ph = 'off'; E.b = null; return; } E.t += dt;
  if (E.ph === 'go') { if (b.phase === 'dock') { E.ph = 'off'; E.b = null; } return; }
  if (E.ph === 'in') {
    const k = calmAt(E.n, E.t); E.own = Math.max(0, E.own - dt); if (E.own <= 0) { const d = calmAt(E.n, E.t + 0.35).c - E.y - E.vy * 0.25; E.push = Math.abs(d) < 0.05 ? 0 : d > 0 ? 1 : -1; }
    E.vy += (E.push * EYE.push - E.vy * EYE.drag + Math.sin(E.t * 2.3 + E.n) * EYE.gust * (E.own > 0 ? 1 : 1.6)) * dt; E.y = clamp(E.y + E.vy * dt * 0.62); if (E.y <= 0 || E.y >= 1) E.vy = 0;
    const d = Math.abs(E.y - k.c) / (k.w / 2), was = E.cloth; if (d <= 1) E.q += EYE.gain * (0.75 + 0.75 * d * d) * dt; else { E.q += EYE.gain * EYE.wall * dt; E.cloth -= EYE.wear * dt; if (Math.floor(was / 20) !== Math.floor(E.cloth / 20)) sim.bus.emit('eye', { what: 'hit' }); } E.q = Math.min(100, E.q); b.alt = b.alt0 !== undefined ? b.alt0 + (E.y - 0.5) * 15 : b.alt; b.alt0 ??= b.alt; b.fuel = Math.max(12, b.fuel);
    if (E.cloth <= 0) { E.q *= 0.4; E.cloth = 0; sim.toast('warn', `A lona da ${b.name} rasgou: metade da carga se perdeu`, b.pos, 'balloon'); leaveEye(sim); } else if (E.t >= EYE.time || E.q >= 100) leaveEye(sim); return;
  }
  // Volta para casa: a garrafa vai para a rede da cápsula.
  b.alt0 = undefined; if (b.phase !== 'dock' && b.phase !== 'down') { const c = crewOf(sim, b); if (c.length) E.crew = c.map((x) => x.id); }
  if (b.phase === 'dock') { E.ph = 'off'; E.b = null; E.n++; E.best = Math.max(E.best, Math.round(E.q)); E.jar += E.q * EYE.secs; const l = (E.crew ?? []).map((id) => sim.s.colonists.find((c) => c.id === id)).filter((c) => !!c); rejoice(sim, l, 0.6); for (const n of sim.nets) n.stored = Math.min(n.cap, n.stored + (n.cap * E.q) / 100); sim.toast('good', `Garrafa de raios com ${Math.round(E.q)}% de carga: baterias cheias e ${EYE.kw} kW a mais na rede`, sim.planet.base, 'bolt'); if (l.length) tale(sim, l.map((c) => c.id), `${listed(l.map((c) => c.name))} ${l.length > 1 ? 'entraram' : 'entrou'} no olho da tempestade e ${l.length > 1 ? 'voltaram' : 'voltou'} com ela numa garrafa.`, 'storm'); addRelic(sim, 'k_bolt'); sim.once('eye:back'); sim.bus.emit('eye', { what: 'back' }); }
}
