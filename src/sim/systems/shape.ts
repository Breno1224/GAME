import { angle, lerp, moveAlong, offsetBearing, slerp, smoothstep, tangentTo, type V3 } from '../../core/math';
import { BUILDINGS } from '../../data/buildings';
import { SHAPES, SHAPING as K, type ShapeKind } from '../../data/shape';
import type { Bag, ResId } from '../../data/resources';
import { VAULT_R } from '../../data/vaults';
import { VOLCANO } from '../../data/volcano';
import { R, type Planet } from '../planet/planet';
import type { Sim } from '../sim';
import type { Colonist, ShapeOp, Task } from '../state';
import { face, walk, type Res } from './colonists';

export interface ShapePlan { /** O rio que alimenta a obra ainda está seco. */ dry?: boolean; why: string | null; op: ShapeOp | null; cost: Bag; gain: Bag; line: V3[] }
const wet = (P: Planet, c: number) => P.wKind[c] > 0 && P.finalDepth(c) > 0.15;
/** Célula com água (hoje ou no futuro) mais perto deste ponto. */
function source(P: Planet, d: V3, r: number, rivers = false): number { let best = -1, bd = 1e9; for (const c of P.grid.within(d, r / R)) { if (!wet(P, c) || (rivers && P.wKind[c] < 2)) continue; const L = angle(P.grid.dir(c), d); if (L < bd) { bd = L; best = c; } } return best; }
/** Células de um traçado em linha reta. */
function trace(P: Planet, a: V3, b: V3): number[] { const n = Math.max(2, Math.ceil((angle(a, b) * R) / 0.9)), out: number[] = []; for (let i = 0; i <= n; i++) { const c = P.grid.cellAt(slerp(a, b, i / n)); if (out[out.length - 1] !== c) out.push(c); } return out; }
/** Leito de cada trecho do canal: nunca sobe. */
function beds(P: Planet, pts: number[], src: number): number[] { const sea = P.wKind[src] === 1; let bed = sea ? -0.95 : Math.min(P.h[src] + 0.1, P.wHigh[src] - 0.7); return pts.map((c) => { if (wet(P, c)) { bed = Math.min(bed, P.wHigh[c] - 0.7); return bed; } bed = sea ? -0.95 : Math.min(bed, P.h[c] - 0.95); return bed; }); }
/** Rio abaixo: segue a água até o nível descer, ou até o lago ou mar onde o rio acaba, e devolve um ponto do caminho perto daqui. Num trecho plano que acaba em degrau seco, vale o lado oposto à nascente. */
function downstream(P: Planet, c: number): V3 | null {
  const g = P.grid, at = g.dir(c), from = new Map<number, number>([[c, -1]]), q = [c]; let mouth = -1, spring = -1;
  const back = (x: number) => { let y = x, z = x; while (z >= 0 && angle(g.dir(z), at) * R >= 3.6) { y = z; z = from.get(z)!; } return g.dir(y); };
  for (let i = 0; i < q.length; i++) {
    const x = q[i], far = angle(g.dir(x), at) * R >= 4; if (far && P.wHigh[x] < P.wHigh[c] - 0.02) return back(x); if (far && mouth < 0 && P.wKind[x] !== 3) mouth = x;
    for (let k = 0; k < 6; k++) { const n = g.nbr[x * 6 + k]; if (n >= 0 && P.wKind[n] > 0 && P.wHigh[n] > P.wHigh[x] + 0.01 && spring < 0) spring = x; if (n >= 0 && !from.has(n) && P.wKind[n] > 0 && P.wHigh[n] <= P.wHigh[x] + 0.01 && angle(g.dir(n), at) * R < 110) { from.set(n, x); q.push(n); } }
  } if (mouth >= 0) return back(mouth); if (spring < 0 || angle(g.dir(spring), at) * R < 4) return null;
  const u = back(spring), k = 2 * (at.x * u.x + at.y * u.y + at.z * u.z); return { x: at.x * k - u.x, y: at.y * k - u.y, z: at.z * k - u.z };
}
const cut = (d: V3, to: V3) => { const t = tangentTo(d, to), s = { x: d.y * t.z - d.z * t.y, y: d.z * t.x - d.x * t.z, z: d.x * t.y - d.y * t.x }, dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z; return { s, fwd: (e: V3) => dot(e, t) * R, side: (e: V3) => dot(e, s) * R }; };
/** Até onde o muro vai, para cada lado, antes de encostar no morro (m). */
export function damSpan(P: Planet, d: V3, to: V3, lv: number): [number, number] { const { s } = cut(d, to), go = (k: number) => { let i = 1; while (i < 15 && P.heightAt(moveAlong(d, { x: s.x * k, y: s.y * k, z: s.z * k }, i / R)) < lv + 0.55) i++; return i; }; return [go(-1), go(1)]; }
/** Tudo o que a represa alaga: células ligadas ao rio, do lado de cima, abaixo do novo nível. */
function flood(P: Planet, at: number, down: V3, lv: number, r: number): number[] {
  const g = P.grid, d0 = g.dir(at), C = cut(d0, down), up = (q: V3) => C.fwd(q) < 0.4, seen = new Set([at]), q = [at]; for (let i = 0; i < q.length && q.length < 420; i++) for (let k = 0; k < 6; k++) { const n = g.nbr[q[i] * 6 + k]; if (n < 0 || seen.has(n) || P.h[n] > lv - 0.05) continue; const e = g.dir(n); if (angle(e, d0) * R > r || !up(e)) continue; seen.add(n); q.push(n); } return q;
}
const clash = (sim: Sim, cells: number[], pad: number, dry = false): string | null => {
  const g = sim.planet.grid, ds = cells.filter((_, i) => i % 3 === 0 || cells.length < 40).map((c) => g.dir(c)), hit = (d: V3, r: number) => ds.some((q) => Math.abs(q.x - d.x) < (r + 1) / R * 1.5 && angle(q, d) * R < r); if (ds.some((d) => !sim.explored[g.cellAt(d)])) return 'Território desconhecido';
  for (const b of sim.s.buildings) if (hit(b.dir, BUILDINGS[b.type].radius + pad)) return `Perto demais: ${BUILDINGS[b.type].name}`; for (const p of sim.planet.pois) if (hit(p.dir, (p.def.radius ?? 5) + pad + 1)) return 'Área de um local histórico'; for (const v of sim.s.vaults) if (hit(v.d, VAULT_R + pad)) return 'Área de uma sala selada'; for (const v of sim.s.volcanoes) if (hit(v.d, VOLCANO.radius + 1)) return 'Encosta do vulcão';
  for (const q of sim.s.springs) if (hit(q.d, 3.2 + pad)) return 'Perto de uma fonte termal'; for (const q of sim.s.fossils.sites) if (q.left > 0 && q.known && hit(q.d, 2 + pad)) return 'Há fósseis aqui: escave antes'; for (const n of sim.s.nodes) if (n.amount > 0 && n.type !== 'puddle' && hit(n.dir, pad + 0.4)) return 'Há um recurso no caminho'; for (const l of sim.s.links) if (!dry && l.pts.some((p) => hit(p, pad))) return 'Há uma ligação no caminho'; if (cells.some((c) => sim.paved.has(c))) return 'Há um caminho de pedra aqui'; return null;
};
/** A água que alimenta a obra ainda não voltou? */
export const thirsty = (sim: Sim, o: ShapeOp) => o.src !== undefined && sim.planet.depth(o.src, sim.s.env.hydro / 100) < 0.1;
/** Planeja uma obra de terra sem mexer em nada. No canal, `from` é a tomada de água. */
export function planShape(sim: Sim, k: ShapeKind, d: V3, from?: V3 | null): ShapePlan {
  const P = sim.planet, g = P.grid, D = SHAPES[k], c0 = g.cellAt(d), bad = (why: string, line: V3[] = []): ShapePlan => ({ why, op: null, cost: {}, gain: {}, line }), base: ShapeOp = { id: 0, k, d: { x: d.x, y: d.y, z: d.z }, r: D.r, h: P.heightAt(d), p: 0, work: D.work, done: false, fill: 0, at: 0 };
  if (!sim.tech('earthworks')) return bad('Pesquise Obras de terra'); if (sim.s.shapes.length >= K.max) return bad('Limite de obras de terra atingido'); if (sim.s.shapes.some((s) => !s.done) && sim.s.shapes.filter((s) => !s.done).length >= 4) return bad('Termine as obras de terra em andamento');
  const end = (op: ShapeOp, cost: Bag, gain: Bag, why: string | null, line: V3[]): ShapePlan => ({ why: why ?? (sim.has(cost) ? null : 'Falta material'), op, cost, gain, line, dry: thirsty(sim, op) });
  if (k === 'canal') {
    if (!from) { const s = source(P, d, 4.5); return s < 0 ? bad('Comece na beira de um rio, lago ou mar') : { why: null, op: null, cost: {}, gain: {}, line: [g.dir(s)] }; } const src = source(P, from, 4.5); if (src < 0) return bad('Comece na beira de um rio, lago ou mar'); const a = g.dir(src), L = angle(a, d) * R, pts = trace(P, a, d), line = pts.map((c) => g.dir(c)); if (L < 6) return bad('Curto demais: leve a água mais longe', line); if (L > K.canal) return bad(`Longo demais: até ${K.canal} m por trecho`, line);
    const b = beds(P, pts, src), dry = pts.filter((c) => !wet(P, c)); if (dry.length < 3) return bad('Aqui já tem água', line); for (let i = 0; i < pts.length; i++) if (!wet(P, pts[i]) && P.h[pts[i]] - b[i] > K.cut) return bad('Morro alto demais: a água não sobe', line); const last = P.h[pts[pts.length - 1]]; if (last < -0.4) return bad('Termine em terra firme', line);
    return end({ ...base, pts, bed: b.map((x) => Math.round(x * 100) / 100), src, work: Math.max(16, L * D.work) }, {}, { soil: Math.round(L * D.gain.soil!) }, clash(sim, dry, D.r + 0.8), line);
  }
  const ring = [...Array(28).keys()].map((i) => offsetBearing(d, (i / 27) * 6.283, D.r / R));
  if (k === 'dam') {
    const at = source(P, d, 3.4, true); if (at < 0 || P.wKind[at] !== 3) return bad('Coloque no meio de um rio', ring); const down = downstream(P, at); if (!down) return bad('Aqui o rio já está no nível mais baixo', ring); const lv = P.wHigh[at] + K.dam, cells = flood(P, at, down, lv, D.r), fresh = cells.filter((c) => P.finalDepth(c) < 0.1); if (cells.length < 13 || fresh.length < 8) return bad('O vale é estreito demais para guardar água', ring);
    return end({ ...base, d: { ...g.dir(at) }, to: { ...down }, lv: Math.round(lv * 100) / 100, pts: cells, src: at }, D.cost, {}, sim.s.shapes.some((s) => s.k === 'dam' && angle(s.d, d) * R < 24) ? 'Perto demais de outra represa' : clash(sim, fresh, 1.2), cells.filter((c) => [0, 1, 2, 3, 4, 5].some((q) => { const n = g.nbr[c * 6 + q]; return n >= 0 && !cells.includes(n); })).map((c) => g.dir(c)));
  }
  const cells = [...g.within(d, D.r / R)];
  if (k === 'lake') {
    const s = source(P, d, D.r + 4, true); if (s < 0) return bad('Precisa encostar em um rio, lago ou canal', ring); let rim = 1e9; for (const q of ring) if (!wet(P, g.cellAt(q))) rim = Math.min(rim, P.heightAt(q)); const lv = Math.min(P.wHigh[s], rim - 0.12); if (P.wHigh[s] - rim > 1.6) return bad('O terreno é baixo demais: a água escorreria', ring); if (rim - P.wHigh[s] > 3.2) return bad('O terreno é alto demais para a água chegar', ring); if (P.finalDepth(c0) > 0.4) return bad('Aqui já tem água', ring);
    return end({ ...base, lv: Math.round(lv * 100) / 100, src: s }, {}, D.gain, clash(sim, cells, 1.2), ring);
  }
  if (cells.some((c) => P.finalDepth(c) > -0.15)) return bad('Perto demais da água', ring); if (k === 'raise' && P.h[c0] > 13) return bad('Já é alto o bastante', ring); if (k === 'dig' && P.h[c0] < 1.5) return bad('Mais fundo que isso vira mar', ring); if (k === 'level' && P.slopeIn(d, D.r) < 0.35) return bad('Já está plano', ring);
  let H = P.heightAt(d); if (k === 'dig') H -= K.step; if (k === 'raise') H += K.step; if (k === 'level') H = cells.reduce((s, c) => s + P.h[c], 0) / cells.length;
  return end({ ...base, h: Math.round(H * 100) / 100 }, D.cost, D.gain, clash(sim, cells, 0.6), ring);
}
export function startShape(sim: Sim, p: ShapePlan): ShapeOp | null { if (p.why || !p.op) return null; sim.pay(p.cost); const op = { ...p.op, id: sim.s.nextId++, gain: p.gain, cost: p.cost }; sim.s.shapes.push(op); return op; }
export function cancelShape(sim: Sim, id: number) { const o = sim.s.shapes.find((s) => s.id === id); if (!o || o.done) return; if (o.cost) sim.give(o.cost); sim.s.shapes = sim.s.shapes.filter((s) => s !== o); }

// ------------------------------------------------------------ mudar o relevo
const window_ = (P: Planet, src: number): [number, number] => (P.wKind[src] === 1 ? [0.45, 0.85] : [Math.max(0, P.wT1[src] - 0.06), Math.min(1, P.wT1[src] + 0.05)]);
function pour(P: Planet, c: number, kind: number, bed: number, lv: number, w: [number, number], fill: number) { P.wKind[c] = kind; P.wLow[c] = bed - 0.5; P.wHigh[c] = lerp(bed - 0.1, lv, fill); P.wT0[c] = w[0]; P.wT1[c] = Math.max(w[0] + 0.02, w[1]); }
/** As margens herdam o nível da água vizinha, para a lâmina não acabar no ar. */
function shore(P: Planet, cells: Set<number>) { const g = P.grid; for (const c of [...cells]) for (let k = 0; k < 6; k++) { const n = g.nbr[c * 6 + k]; if (n < 0 || cells.has(n) || P.wKind[n]) continue; P.wLow[n] = P.wLow[c]; P.wHigh[n] = Math.min(P.wHigh[c], P.h[n] - 0.02); P.wT0[n] = P.wT0[c]; P.wT1[n] = P.wT1[c]; } }
/** Aplica uma obra pronta. A mesma sequência, repetida ao carregar, refaz o mesmo relevo. */
export function applyShape(P: Planet, o: ShapeOp) {
  const g = P.grid, touched = new Set<number>(), set = (c: number, h: number) => { P.h[c] = h; touched.add(c); P.dirtyCells.add(c); };
  if (o.k === 'level') { P.flatten(o.d, o.r, o.h); return; }
  if (o.k === 'dig' || o.k === 'raise') { for (const c of g.within(o.d, (o.r * 1.7) / R)) { const t = (angle(g.dir(c), o.d) * R) / o.r, k = 1 - smoothstep(0.45, 1.6, t); if (P.wKind[c] >= 2) continue; const h = lerp(P.h[c], o.h, k); if (o.k === 'dig' ? h < P.h[c] : h > P.h[c]) set(c, h); } }
  if (o.k === 'canal') {
    const w = window_(P, o.src!), sea = P.wKind[o.src!] === 1, water = new Set<number>(); o.pts!.forEach((c, i) => { const bed = o.bed![i], at = g.dir(c); for (const n of g.within(at, (o.r * 2.4) / R)) { const L = angle(g.dir(n), at) * R; if (P.wKind[n] >= 2 && !water.has(n)) continue; const h = lerp(bed, Math.max(bed + 1, P.h[n]), smoothstep(o.r * 0.75, o.r * 2.4, L)); if (h < P.h[n]) set(n, h); if (L < o.r * 0.95 && (!P.wKind[n] || water.has(n)) && (!water.has(n) || bed + 0.72 < P.wHigh[n])) { pour(P, n, 3, bed, sea ? 0 : bed + 0.72, w, 1); water.add(n); touched.add(n); P.dirtyCells.add(n); } } }); o.wet = [...water]; shore(P, water);
  }
  if (o.k === 'lake') {
    const w = window_(P, o.src!), water = new Set<number>(), lv = o.lv!; for (const c of g.within(o.d, (o.r * 1.6) / R)) { if (P.wKind[c] >= 2) continue; const t = (angle(g.dir(c), o.d) * R) / o.r; if (t < 1) { set(c, Math.min(P.h[c], lv - K.deep * (1 - t * t) - 0.12)); pour(P, c, 2, lv - K.deep, lv, w, 1); water.add(c); } else if (P.h[c] < lv + 0.3) set(c, lerp(lv + 0.4, P.h[c], smoothstep(1, 1.6, t))); }
    // Um rego curto liga a lagoa à água que a alimenta.
    const link = trace(P, g.dir(o.src!), o.d); for (const c of link) for (const n of g.within(g.dir(c), 1.5 / R)) if (P.wKind[n] < 2) { set(n, Math.min(P.h[n], lv - 0.75)); pour(P, n, 2, lv - 0.75, lv, w, 1); water.add(n); } o.wet = [...water]; shore(P, water);
  }
  if (o.k === 'dam') {
    const w = window_(P, o.src!), water = new Set<number>(o.pts!), lv = o.lv!; for (const c of o.pts!) { pour(P, c, 2, Math.min(P.h[c], P.wLow[c] + 0.5), lv, w, 1); touched.add(c); P.dirtyCells.add(c); }
    // A parede de terra: uma barra atravessada, um palmo acima da água.
    const d0 = o.d, C = cut(d0, o.to!), [s0, s1] = o.span ?? (o.span = damSpan(P, d0, o.to!, lv)); for (const c of g.within(d0, 17 / R)) { const e = g.dir(c), along = C.fwd(e), z = C.side(e); if (Math.abs(along) > 1.5 || z < -s0 - 1 || z > s1 + 1 || P.h[c] > lv + 0.45) continue; set(c, lerp(lv + 0.5, P.h[c], smoothstep(1, 1.5, Math.abs(along)))); if (Math.abs(along) < 1.2) { P.wKind[c] = 0; P.wHigh[c] = P.h[c] - 0.6; P.wLow[c] = P.h[c] - 1.5; water.delete(c); } } o.wet = [...water]; shore(P, water);
  }
  const all = new Set(touched); for (const c of touched) for (let k = 0; k < 6; k++) { const n = g.nbr[c * 6 + k]; if (n >= 0) all.add(n); } P.computeSteep(all);
}
/** Enche aos poucos. */
function level(P: Planet, o: ShapeOp) { if (!o.wet) return; for (const c of o.wet) { const bed = P.wLow[c] + 0.5, full = o.k === 'canal' ? (o.full ??= {})[c] ?? (o.full[c] = P.wHigh[c]) : o.lv!; P.wHigh[c] = lerp(bed - 0.1, full, o.fill); P.dirtyCells.add(c); } }
export function finishShape(sim: Sim, o: ShapeOp) {
  const P = sim.planet; o.done = true; o.p = 1; o.at = sim.s.flat.length; applyShape(P, o);
  // As prontas ficam em ordem de término: é nessa ordem que o relevo é refeito ao carregar.
  sim.s.shapes = [...sim.s.shapes.filter((x) => x !== o), o];  if (o.gain) for (const [r, n] of Object.entries(o.gain) as [ResId, number][]) sim.addStock(r, n); delete o.gain; delete o.cost;
  if (o.wet && !sim.headless) { o.fill = 0; level(P, o); } else o.fill = 1; sim.navV++; sim.seaV++; sim.life.dirty = true; sim.bus.emit('terrain', {}); const dry = thirsty(sim, o); sim.toast('good', dry ? `${SHAPES[o.k].name}: leito pronto. A água chega quando voltar a correr` : { canal: 'Canal aberto: a água já está vindo', lake: 'Lagoa aberta: a água já está entrando', dam: 'Represa pronta: a água começa a subir', dig: 'Terreno rebaixado', raise: 'Terreno elevado', level: 'Terreno aplainado' }[o.k], o.d, SHAPES[o.k].icon); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: { canal: 'abriu um canal', lake: 'abriu uma lagoa', dam: 'ergueu uma represa', dig: 'cavou o terreno', raise: 'ergueu um morro', level: 'aplainou o terreno' }[o.k] }); if (o.wet) sim.once('shape:water');
}
/** Refaz o relevo de uma partida salva: aplainamentos e obras de terra, na ordem em que aconteceram. */
export function replay(sim: Sim) {
  const P = sim.planet, F = sim.s.flat, l = sim.s.shapes.filter((o) => o.done); let k = 0;
  for (let i = 0; i <= F.length; i++) { while (k < l.length && l[k].at <= i) { applyShape(P, l[k]); if (l[k].fill < 1) level(P, l[k]); k++; } if (i < F.length) P.flatten(F[i].d, F[i].r, F[i].h); }
}
/** Uma vez por segundo. */
export function updateShapes(sim: Sim, dt: number) { for (const o of sim.s.shapes) if (o.done && o.fill < 1) { const was = Math.floor(o.fill * 6); o.fill = Math.min(1, o.fill + dt / K.fill); if (Math.floor(o.fill * 6) !== was) { level(sim.planet, o); sim.seaV++; sim.navV++; sim.bus.emit('terrain', {}); } if (o.fill >= 1) { sim.life.dirty = true; delete o.full; } } }
export const shapeSpot = (sim: Sim, o: ShapeOp): V3 => (o.k === 'canal' ? sim.planet.grid.dir(o.pts![Math.min(o.pts!.length - 1, Math.floor(o.p * o.pts!.length))]) : o.d);
export function shapeStep(sim: Sim, c: Colonist, t: Task, dt: number, eff: number): Res {
  const o = sim.s.shapes.find((x) => x.id === t.node); if (!o || o.done) return 'done'; const at = shapeSpot(sim, o), w = angle(c.pos, at) * R < 4.2 ? 'there' : walk(sim, c, at, o.k === 'canal' || o.k === 'dam' ? 3.6 : 2.6, dt); if (w === 'blocked') { t.t += dt; return t.t > 3 ? 'fail' : 'run'; } if (w === 'moving') return 'run';
  face(c, at); c.anim = o.k === 'raise' || o.k === 'dam' ? 'build' : 'dig'; c.xp.build += dt; o.p += (dt * sim.skill(c, 'build') * sim.mult('build') * eff) / o.work; if (o.p >= 1) { finishShape(sim, o); return 'done'; } return 'run';
}

// ------------------------------------------------------------ rega
const memo = new WeakMap<Sim, { k: string; m: Map<number, boolean> }>();
/** Há água correndo ao alcance deste campo? */
export function watered(sim: Sim, id: number, d: V3): boolean { const k = `${sim.seaV}:${Math.round(sim.s.env.hydro)}`; let m = memo.get(sim); if (m?.k !== k) memo.set(sim, (m = { k, m: new Map() })); let v = m.m.get(id); if (v === undefined) { const P = sim.planet, f = sim.s.env.hydro / 100; v = P.grid.within(d, K.wet / R).some((c) => P.wKind[c] > 0 && P.depth(c, f) > 0.06 && (!sim.ice || sim.ice.melted(c))); m.m.set(id, v); } return v; }
export const damCount = (sim: Sim) => { let n = 0; for (const o of sim.s.shapes) if (o.k === 'dam' && o.done) n++; return n; };
/** Pontos ao longo da água nova, para o verde acompanhar. */
export function* greenways(sim: Sim): Generator<V3> { const P = sim.planet, f = sim.s.env.hydro / 100; for (const o of sim.s.shapes) if (o.done && o.wet) for (let i = 0; i < o.wet.length; i += 7) if (P.depth(o.wet[i], f) > 0.05) yield P.grid.dir(o.wet[i]); }
