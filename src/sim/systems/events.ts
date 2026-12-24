import { angle, offsetBearing } from '../../core/math';
import { BUILDINGS } from '../../data/buildings';
import type { EventId } from '../../data/campaigns/types';
import { R } from '../planet/planet';
import type { Sim } from '../sim';
import { shielded } from './colonists';

export const EVENTS: Record<EventId, { name: string; warn: number; dur: number; desc: string; tip: string }> = {
  sandstorm: { name: 'Tempestade de areia', warn: 45, dur: 70, desc: 'Painéis rendem pouco, máquinas se desgastam e quem está fora perde água e energia.', tip: 'Torres de proteção desviam a areia. Turbinas eólicas rendem mais.' },
  heatwave: { name: 'Onda de calor', warn: 40, dur: 85, desc: 'O ar ferve: a equipe consome mais água e as plantações quase param.', tip: 'Controle de temperatura e abrigo aliviam. Estufas não são afetadas.' },
  lightning: { name: 'Tempestade elétrica', warn: 40, dur: 60, desc: 'Raios atingem construções ao acaso.', tip: 'Torres de proteção absorvem os raios e carregam as baterias.' },
  acid: { name: 'Chuva ácida', warn: 40, dur: 65, desc: 'Corrói estruturas e contamina a água.', tip: 'Torres de proteção reduzem a corrosão. Ar limpo acaba com a causa.' },
  meteors: { name: 'Chuva de meteoritos', warn: 50, dur: 42, desc: 'Impactos em torno da base. Alguns trazem minério.', tip: 'Torres de proteção destroem os fragmentos no ar.' },
  flare: { name: 'Atividade solar intensa', warn: 40, dur: 55, desc: 'Radiação elevada ao ar livre. Painéis rendem mais.', tip: 'Recolha a equipe. Um campo magnético forte anula o efeito.' },
  leak: { name: 'Vazamento tóxico', warn: 20, dur: 50, desc: 'Um reservatório antigo se rompeu. O ar piora e faz mal a quem estiver perto.', tip: 'Purificadores atmosféricos ligados reduzem o impacto pela metade.' },
  blackout: { name: 'Falha de energia', warn: 15, dur: 45, desc: 'Um pico derrubou os geradores para um terço da potência.', tip: 'Bancos de baterias seguram a rede.' },
};

export function trigger(sim: Sim, id: EventId) {
  const def = EVENTS[id];
  const e = { id, t: 0, dur: def.dur, warn: def.warn, dir: id === 'leak' ? offsetBearing(sim.planet.base, sim.rng.range(0, 6.28), sim.rng.range(9, 22) / R) : undefined, hit: 3 };
  sim.s.events.active.push(e);
  sim.bus.emit('event', { e, phase: 'warn' });
  sim.toast('warn', `${def.name} em ${def.warn} s`, e.dir);
  sim.once('first:' + id);
}

export function updateEvents(sim: Sim, dt: number) {
  const s = sim.s, ev = s.events, spec = sim.def.events;
  if (!s.ended && !s.core.on && s.time >= ev.next && !ev.active.length) {
    const tot = spec.pool.reduce((a, p) => a + p.w, 0); let r = sim.rng.next() * tot;
    const pick = spec.pool.find((p) => (r -= p.w) <= 0) ?? spec.pool[0];
    trigger(sim, pick.id);
    ev.next = s.time + sim.rng.range(spec.every[0], spec.every[1]);
  }
  for (const e of [...ev.active]) {
    if (e.warn > 0) { e.warn -= dt; if (e.warn <= 0) sim.bus.emit('event', { e, phase: 'start' }); continue; }
    e.t += dt;
    const P = sim.eventPower(e.id);
    if (e.id === 'sandstorm' || e.id === 'acid') for (const b of s.buildings) if (b.state === 'active' && b.type !== 'capsule' && b.type !== 'shieldTower') hurt(sim, b, dt * P * (e.id === 'acid' ? 0.42 : 0.3) * (shielded(sim, b.dir) ? 0.12 : 1));
    if (e.id === 'leak' && e.dir) for (const c of s.colonists) if (c.inside <= 0 && angle(c.pos, e.dir) * R < 13) c.health = Math.max(0, c.health - dt * 1.4 * (sim.hasRunning('airPurifier') ? 0.5 : 1));
    if (e.id === 'lightning' || e.id === 'meteors') {
      e.hit = (e.hit ?? 0) - dt;
      if (e.hit <= 0) { e.hit = sim.rng.range(3, 6.5) / Math.max(0.5, spec.power); strike(sim, e.id === 'lightning' ? 'lightning' : 'meteor'); }
    }
    if (e.t >= e.dur) { ev.active = ev.active.filter((x) => x !== e); sim.bus.emit('event', { e, phase: 'end' }); sim.toast('info', `${EVENTS[e.id].name}: encerrada`); }
  }
}
function hurt(sim: Sim, b: import('../state').Building, n: number) {
  const was = b.hp; b.hp = Math.max(b.type === 'capsule' ? 30 : 0, b.hp - n);
  if (was >= 40 && b.hp < 40) sim.toast('warn', `${BUILDINGS[b.type].name} está danificada`, b.dir, b.type);
  if (was > 0 && b.hp <= 0) { sim.toast('bad', `${BUILDINGS[b.type].name} parou de funcionar. Mande alguém reparar.`, b.dir, b.type); sim.netDirty = true; }
}
function strike(sim: Sim, kind: 'lightning' | 'meteor') {
  const bs = sim.s.buildings.filter((b) => b.state === 'active');
  const direct = kind === 'lightning' ? sim.rng.chance(0.75) : sim.rng.chance(0.4);
  const tgt = direct ? sim.rng.pick(bs) : null;
  const dir = tgt ? tgt.dir : offsetBearing(sim.planet.base, sim.rng.range(0, 6.28), sim.rng.range(6, 40) / R);
  const blocked = shielded(sim, dir);
  sim.bus.emit('strike', { dir, kind, blocked });
  if (blocked) { if (kind === 'lightning') for (const n of sim.nets) n.stored = Math.min(n.cap, n.stored + 220); return; }
  if (tgt) hurt(sim, tgt, kind === 'lightning' ? 24 : 40);
  for (const c of sim.s.colonists) if (c.inside <= 0 && angle(c.pos, dir) * R < 3.5) c.health = Math.max(0, c.health - 25);
}
