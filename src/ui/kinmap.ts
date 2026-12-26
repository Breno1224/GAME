/** Desenho da árvore da família: cada geração em uma linha, casais lado a lado, filhos sob os pais. Só contas, sem tela. */
export interface Kin { id: string; parents?: [string, string]; partner?: string }
export interface KinNode { id: string; x: number; y: number; gen: number }
export interface KinLink { d: string; hue: number; pair: string }
export interface KinMap { nodes: KinNode[]; links: KinLink[]; couples: { x: number; y: number; w: number; ids: [string, string] }[]; w: number; h: number; gens: number }
export const NODE = { w: 86, h: 96, pair: 6, gap: 20, row: 150 };

export function kinMap(list: Kin[]): KinMap {
  const { w: W, h: H, pair: PG, gap: G, row: ROW } = NODE, by = new Map(list.map((p) => [p.id, p])), near = new Map<string, string[]>(list.map((p) => [p.id, []]));
  const tie = (a: string, b: string) => { if (a === b || !by.has(a) || !by.has(b) || near.get(a)!.includes(b)) return; near.get(a)!.push(b); near.get(b)!.push(a); }; for (const p of list) if (p.partner) tie(p.id, p.partner);
  // Casais (e quem voltou a casar) formam um bloco na ordem em que se ligam.
  const seen = new Set<string>(), units: { m: string[]; gen: number; x: number; k: number }[] = [], own = new Map<string, number>();
  const start = [...list].sort((a, b) => near.get(a.id)!.length - near.get(b.id)!.length || list.indexOf(a) - list.indexOf(b)), chain = (id: string, m: string[]) => { seen.add(id); m.push(id); for (const n of near.get(id)!) if (!seen.has(n)) chain(n, m); return m; };
  for (const p of [...start.filter((q) => near.get(q.id)!.length === 1), ...list]) if (!seen.has(p.id)) { const m = chain(p.id, []); for (const id of m) own.set(id, units.length); units.push({ m, gen: 0, x: 0, k: list.indexOf(by.get(m[0])!) }); }
  const folks = (id: string) => (by.get(id)!.parents ?? []).filter((q) => by.has(q));
  for (let i = 0, go = true; go && i < 24; i++) { go = false; for (const u of units) { const g = Math.max(0, ...u.m.flatMap((id) => folks(id).map((q) => units[own.get(q)!].gen + 1))); if (g > u.gen) { u.gen = g; go = true; } } }
  const wide = (u: { m: string[] }) => u.m.length * W + (u.m.length - 1) * PG, mid = (id: string) => { const u = units[own.get(id)!]; return u.x + u.m.indexOf(id) * (W + PG) + W / 2; }, gens = Math.max(0, ...units.map((u) => u.gen)) + 1, rows = Array.from({ length: gens }, (_, g) => units.filter((u) => u.gen === g).sort((a, b) => a.k - b.k));
  const lay = (row: typeof units, want: Map<(typeof units)[number], number>) => { // posições mais próximas do desejo, sem encostar (regressão isotônica)
    const off: number[] = [], bl: { v: number; n: number }[] = []; let o = 0; for (const u of row) { off.push(o); o += wide(u) + G; } row.forEach((u, i) => { let b = { v: want.get(u)! - wide(u) / 2 - off[i], n: 1 }; while (bl.length && bl[bl.length - 1].v > b.v) { const a = bl.pop()!; b = { v: (a.v * a.n + b.v * b.n) / (a.n + b.n), n: a.n + b.n }; } bl.push(b); }); let i = 0; for (const b of bl) for (let j = 0; j < b.n; j++, i++) row[i].x = b.v + off[i];
  };
  const mean = (l: number[], d: number) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : d), kids = new Map<string, string[]>(); for (const p of list) for (const q of folks(p.id)) (kids.get(q) ?? kids.set(q, []).get(q)!).push(p.id);
  for (const r of rows) { let x = 0; for (const u of r) { u.x = x; x += wide(u) + G; } }
  for (let it = 0; it < 8; it++) {
    for (let g = 1; g < gens; g++) { const want = new Map(rows[g].map((u) => [u, mean(u.m.flatMap((id) => { const f = folks(id).map(mid); return f.length ? [mean(f, 0) - (u.m.indexOf(id) - (u.m.length - 1) / 2) * (W + PG)] : []; }), u.x + wide(u) / 2)] as const)); if (it < 5) rows[g].sort((a, b) => want.get(a)! - want.get(b)! || a.k - b.k); lay(rows[g], want); }
    for (let g = gens - 2; g >= 0; g--) { const want = new Map(rows[g].map((u) => [u, mean([...new Set(u.m.flatMap((id) => kids.get(id) ?? []))].map(mid), u.x + wide(u) / 2)] as const)); if (it > 1 && it < 6) rows[g].sort((a, b) => want.get(a)! - want.get(b)! || a.k - b.k); lay(rows[g], want); }
  }
  const min = Math.min(...units.map((u) => u.x)); for (const u of units) u.x -= min; const nodes: KinNode[] = units.flatMap((u) => u.m.map((id) => ({ id, gen: u.gen, x: Math.round(mid(id) - W / 2), y: u.gen * ROW }))), at = new Map(nodes.map((n) => [n.id, n]));
  const groups = new Map<string, string[]>(); for (const p of list) { const f = folks(p.id); if (f.length) { const k = [...f].sort().join('|'); (groups.get(k) ?? groups.set(k, []).get(k)!).push(p.id); } }
  const lane = new Map<number, number>(), links: KinLink[] = []; [...groups].sort((a, b) => at.get(a[0].split('|')[0])!.x - at.get(b[0].split('|')[0])!.x).forEach(([k, ch], gi) => {
    const f = k.split('|').map((i) => at.get(i)!), g = Math.max(...f.map((q) => q.gen)), n = lane.get(g) ?? 0; lane.set(g, n + 1); const y0 = g * ROW + H, ty = y0 + 14 + (n % 4) * 9, two = f.length === 2 && f[0].gen === f[1].gen && Math.abs(f[0].x - f[1].x) < W + PG + 2, xs = two ? [(f[0].x + f[1].x + W) / 2] : f.map((q) => q.x + W / 2), cx = ch.map((c) => at.get(c)!.x + W / 2); let d = '';
    (two ? [[xs[0], g * ROW + H * 0.42]] : f.map((q, i) => [xs[i], q.y + H])).forEach(([x, y]) => { d += `M${x} ${y}V${ty}`; }); d += `M${Math.min(...xs, ...cx)} ${ty}H${Math.max(...xs, ...cx)}`; for (const c of ch) { const q = at.get(c)!; d += `M${q.x + W / 2} ${ty}V${q.y}`; } links.push({ d, hue: (gi * 67 + 168) % 360, pair: k });
  });
  const couples = units.flatMap((u) => u.m.slice(1).map((b, i) => { const a = at.get(u.m[i])!; return { x: a.x + W - 12, y: a.y + H * 0.42, w: PG + 24, ids: [u.m[i], b] as [string, string] }; }));
  return { nodes, links, couples, w: Math.max(...nodes.map((n) => n.x + W), 0), h: gens * ROW - (ROW - H), gens };
}
