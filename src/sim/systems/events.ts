import { bookK } from './library';
import { centralWarn } from './central';
import { TALL } from '../../data/floors';
import { floorSway, tallest } from './floors';
import { angle, offsetBearing } from '../../core/math';
import { BUILDINGS } from '../../data/buildings';
import type { EventId } from '../../data/campaigns/types';
import type { ActiveEvent } from '../state';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import { SHIELD } from '../../data/shield';
import { RESCUE } from '../../data/rescue';
import { blow } from './life';
import { floodWeight, ignite } from './rescue';
import { leakAt, shieldOver } from './shield';
import { eventWeight, sfx } from './seasons';
import { settle } from './volcano';
import { guard, sky } from './orbit';
import { spared } from './aging';

export const EVENTS: Record<EventId, { name: string; warn: number; dur: number; desc: string; tip: string }> = {
  sandstorm: { name: 'Tempestade de areia', warn: 45, dur: 70, desc: 'Painéis rendem pouco, máquinas se desgastam e quem está fora perde água e energia.', tip: 'Torres de proteção desviam a areia. Turbinas eólicas rendem mais.' },
  heatwave: { name: 'Onda de calor', warn: 40, dur: 85, desc: 'O ar ferve: a equipe consome mais água e as plantações quase param.', tip: 'Controle de temperatura e abrigo aliviam. Estufas não são afetadas.' },
  lightning: { name: 'Tempestade elétrica', warn: 40, dur: 60, desc: 'Raios atingem construções ao acaso.', tip: 'Torres de proteção absorvem os raios e carregam as baterias.' },
  acid: { name: 'Chuva ácida', warn: 40, dur: 65, desc: 'Corrói estruturas e contamina a água.', tip: 'Torres de proteção reduzem a corrosão. Ar limpo acaba com a causa.' },
  meteors: { name: 'Chuva de meteoritos', warn: 50, dur: 42, desc: 'Impactos em torno da base. Alguns trazem minério.', tip: 'Torres de proteção destroem os fragmentos no ar.' },
  flare: { name: 'Atividade solar intensa', warn: 40, dur: 55, desc: 'Radiação elevada ao ar livre. Painéis rendem mais.', tip: 'Recolha a equipe. Um campo magnético forte ou três torres de proteção unidas anulam o efeito.' },
  leak: { name: 'Vazamento tóxico', warn: 20, dur: 50, desc: 'Um reservatório antigo se rompeu. O ar piora e faz mal a quem estiver perto.', tip: 'Purificadores atmosféricos ligados reduzem o impacto pela metade.' },
  blizzard: { name: 'Nevasca', warn: 45, dur: 70, desc: 'Vento e neve: a temperatura despenca, painéis se cobrem e quem está fora congela depressa.', tip: 'Recolha a equipe. Perto de Braseiros e Torres de degelo o frio não alcança.' },
  eruption: { name: 'Erupção vulcânica', warn: 45, dur: 80, desc: 'Cinza cobre o sol, pedras caem e a lava desce a encosta.', tip: 'Afaste a equipe da montanha. Torres de proteção seguram as pedras. Uma Estação sismológica avisa antes e alivia a pressão.' },
  flood: { name: 'Cheia dos rios', warn: 50, dur: 75, desc: 'Chuva sem parar. Rios e lagos sobem, e o que foi construído baixo, perto da água, alaga e para.', tip: 'Terreno alto não alaga: obras de terra resolvem de vez. Uma equipe de resgate bombeia a água bem mais rápido.' },
  blackout: { name: 'Falha de energia', warn: 15, dur: 45, desc: 'Um pico derrubou os geradores para um terço da potência.', tip: 'Bancos de baterias seguram a rede.' },
};

/** Nome e barra de um evento em curso: a erupção muda de nome conforme o tamanho. */
export function eventInfo(e: ActiveEvent) {
  const d = EVENTS[e.id], warn0 = e.warn0 ?? d.warn;
  if (e.id !== 'eruption') return { ...d, warn0 };
  const shown = e.warn <= 0 || e.known; return { ...d, warn0, name: !shown ? 'Tremores no vulcão' : e.strong ? 'Erupção forte' : 'Erupção leve', tip: !shown ? 'Tamanho desconhecido: uma Estação sismológica saberia dizer. Tire todos de perto da montanha.' : e.strong ? 'Lava longe da cratera e pedras até na base. Torres de proteção seguram as pedras.' : 'Fique a mais de 30 m da montanha e está tudo bem.' };
}
/** Com o satélite meteorológico, o aviso chega muito antes. */
export const SKY_WARN = 2, FORECAST = 130;
function draw(sim: Sim): EventId {
  const spec = sim.def.events, pool = spec.pool.map((p) => ({ id: p.id, w: p.w * eventWeight(sim, p.id) })), wet = floodWeight(sim) * eventWeight(sim, 'flood'); if (wet > 0) pool.push({ id: 'flood', w: wet }); const tot = pool.reduce((a, p) => a + p.w, 0); let r = sim.rng.next() * tot;
  return (pool.find((p) => (r -= p.w) <= 0) ?? spec.pool[0]).id;
}
export function trigger(sim: Sim, id: EventId) {
  const def = EVENTS[id], warn = Math.round(def.warn * (sky(sim) ? SKY_WARN : 1) * centralWarn(sim) * bookK(sim, 'warn'));
  const e = { id, t: 0, dur: def.dur, warn, warn0: warn, dir: id === 'leak' ? offsetBearing(sim.planet.base, sim.rng.range(0, 6.28), sim.rng.range(9, 22) / R) : undefined, hit: 3 };
  sim.s.events.active.push(e);
  sim.bus.emit('event', { e, phase: 'warn' });
  sim.toast('warn', `${def.name} em ${warn} s`, e.dir);
  sim.once('first:' + id);
}

export function updateEvents(sim: Sim, dt: number) {
  const s = sim.s, ev = s.events, spec = sim.def.events;
  const quiet = s.ended || s.core.on;
  if (!quiet && !ev.pick && sky(sim) && ev.next - s.time < FORECAST) { ev.pick = draw(sim); sim.toast('info', `Previsão do satélite: ${EVENTS[ev.pick].name.toLowerCase()} se formando`, undefined, 'storm'); }
  if (!quiet && s.time >= ev.next && !ev.active.length) {
    const id = ev.pick ?? draw(sim); ev.pick = undefined; trigger(sim, id);
    ev.next = s.time + sim.rng.range(spec.every[0], spec.every[1]) * sfx(sim, 'calm');
  }
  for (const e of [...ev.active]) {
    if (e.warn > 0) { e.warn -= dt; if (e.warn <= 0) sim.bus.emit('event', { e, phase: 'start' }); continue; }
    e.t += dt;
    const P = sim.eventPower(e.id);
    if (e.id === 'sandstorm' || e.id === 'acid' || e.id === 'blizzard') for (const b of s.buildings) if (b.state === 'active' && b.type !== 'capsule' && b.type !== 'shieldTower') hurt(sim, b, dt * P * (e.id === 'acid' ? 0.42 : e.id === 'blizzard' ? 0.16 : 0.3) * leakAt(sim, b.dir));
    if (e.id === 'leak' && e.dir) for (const c of s.colonists) if (c.inside <= 0 && angle(c.pos, e.dir) * R < 13) blow(sim, c, 'toxic', dt * 1.4 * (sim.hasRunning('airPurifier') ? 0.5 : 1));
    if (e.id === 'lightning' || e.id === 'meteors') {
      e.hit = (e.hit ?? 0) - dt;
      if (e.hit <= 0) { e.hit = sim.rng.range(3, 6.5) / Math.max(0.5, spec.power); strike(sim, e.id === 'lightning' ? 'lightning' : 'meteor'); }
    }
    if (e.t >= e.dur) { ev.active = ev.active.filter((x) => x !== e); sim.bus.emit('event', { e, phase: 'end' }); if (e.id === 'eruption') settle(sim, e); else sim.toast('info', `${EVENTS[e.id].name}: encerrada`); }
  }
}
export function hurt(sim: Sim, b: import('../state').Building, n: number) {
  const was = b.hp; b.hp = Math.max(b.type === 'capsule' ? 30 : 0, b.hp - n * spared(b) * floorSway(b));
  if (was >= 40 && b.hp < 40) sim.toast('warn', `${BUILDINGS[b.type].name} está danificada`, b.dir, b.type);
  if (was > 0 && b.hp <= 0) { sim.toast('bad', `${BUILDINGS[b.type].name} parou de funcionar. Mande alguém reparar.`, b.dir, b.type); sim.netDirty = true; }
}
function strike(sim: Sim, kind: 'lightning' | 'meteor') {
  const bs = sim.s.buildings.filter((b) => b.state === 'active');
  const direct = kind === 'lightning' ? sim.rng.chance(0.75) : sim.rng.chance(0.4);
  const rod = kind === 'lightning' && direct ? tallest(sim) : null, tgt = direct ? (rod && sim.rng.chance(TALL.rod) ? rod : sim.rng.pick(bs)) : null;
  const dir = tgt ? tgt.dir : offsetBearing(sim.planet.base, sim.rng.range(0, 6.28), sim.rng.range(6, 40) / R);
  const high = guard(sim, kind), field = shieldOver(sim, dir), blocked = (high > 0 && sim.rng.chance(high)) || !!field;
  sim.bus.emit('strike', { dir, kind, blocked, field: !!field });
  if (blocked) { if (kind === 'lightning') for (const n of sim.nets) n.stored = Math.min(n.cap, n.stored + SHIELD.bolt * (field?.towers.length ?? 1)); return; }
  if (tgt) { hurt(sim, tgt, kind === 'lightning' ? 24 : 40); if (kind === 'lightning' && sim.rng.chance(RESCUE.fire.bolt)) ignite(sim, tgt, 'um raio acertou em cheio'); }
  for (const c of sim.s.colonists) if (c.inside <= 0 && angle(c.pos, dir) * R < 3.5) blow(sim, c, kind === 'lightning' ? 'bolt' : 'rock', 25);
}
