import { clamp } from '../../core/math';
import { CONTACTS, CONTACT_IDS, HELP_LINES, TIER_NAMES, TRADE as K, VALUE, type ContactDef } from '../../data/trade';
import { RESOURCES, type Bag, type ResId } from '../../data/resources';
import type { CampaignId } from '../../data/campaigns/types';
import type { Sim } from '../sim';
import type { Building, ContactS, ShipS, TradeS } from '../state';
import { doorstep } from './population';
import { addRelic } from './museum';

const DAY = 480;
export const blankTrade = (): TradeS => ({ cr: K.start, who: {}, ships: [], deals: 0, scan: 0 });
const blank = (sim: Sim): ContactS => ({ known: false, rep: 0, drift: {}, sold: {}, ask: null, next: sim.s.time + sim.rng.range(180, 420), helped: 0, gift: false });
export const contactsOf = (sim: Sim): ContactDef[] => CONTACT_IDS.filter((id) => id !== sim.def.id).map((id) => CONTACTS[id]);
export const contact = (sim: Sim, id: CampaignId): ContactS => (sim.s.trade.who[id] ??= blank(sim));
export const knows = (sim: Sim, id: CampaignId) => !!sim.s.trade.who[id]?.known;
export const relay = (sim: Sim): Building | undefined => sim.s.buildings.find((b) => b.type === 'relay' && b.state === 'active');
export const tier = (rep: number) => (rep >= K.tiers[2] ? 2 : rep >= K.tiers[1] ? 1 : 0);
export const tierName = (rep: number) => TIER_NAMES[tier(rep)];
export function whyNoTalk(sim: Sim): string | null { const b = relay(sim); return !b ? 'Construa a Antena interplanetária' : b.paused ? 'Antena pausada' : b.hp <= 0 ? 'Antena danificada' : b.pw < 0.2 ? 'Antena sem energia' : null; }

/** Primeiro contato: pela varredura da antena ou por uma estrela que pisca no Observatório. */
export function discover(sim: Sim, id: CampaignId, how: 'star' | 'scan'): boolean {
  const c = contact(sim, id), d = CONTACTS[id]; if (c.known || id === sim.def.id) return false; c.known = true; c.next = sim.s.time + sim.rng.range(120, 260);
  sim.toast('find', how === 'star' ? `A estrela que pisca é ${sim.homeName(id)}: tem gente lá!` : `Sinal de ${sim.homeName(id)}: tem gente lá!`, undefined, 'dish');
  const net = sim.net[id]; sim.say([{ who: 'iris', text: `Transmissão recebida. Origem: ${sim.homeName(id)}.` }, { who: d.key, text: d.hello[0] }, { who: d.key, text: net ? (net.ended ? d.saved : d.linked.replace('{pop}', String(net.pop)).replace('{rest}', String(Math.round(net.rest * 100)))) : d.hello[1] }]);
  sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `falou com ${sim.homeName(id)} pela primeira vez` }); sim.once('contact'); sim.bus.emit('trade', { what: 'contact', id }); return true;
}
// ------------------------------------------------------------ preços
const swing = (sim: Sim, id: CampaignId, r: ResId) => clamp(1 + (contact(sim, id).drift[r] ?? 0), ...(K.limit as [number, number])) * (1 + 0.12 * Math.sin(sim.day * 1.7 + r.length * 2.3 + r.charCodeAt(0) + id.length));
/** Preço para comprar uma unidade deles. */
export const buyPrice = (sim: Sim, id: CampaignId, r: ResId) => Math.max(0.5, (VALUE[r] ?? 0) * K.ask * swing(sim, id, r) * K.off[tier(contact(sim, id).rep)] * (sim.net[id]?.ended ? 0.9 : 1));
/** Quanto pagam por uma unidade nossa. */
export const sellPrice = (sim: Sim, id: CampaignId, r: ResId) => (VALUE[r] ?? 0) * K.bid * (CONTACTS[id].wants.includes(r) ? K.want : CONTACTS[id].sells.includes(r) ? 0.6 : 0.85) * swing(sim, id, r) * (2 - K.off[tier(contact(sim, id).rep)]);
export const stockOf = (sim: Sim, id: CampaignId, r: ResId) => Math.max(0, Math.round((K.stock * (1 + tier(contact(sim, id).rep) * 0.5)) / (VALUE[r] ?? 1)) - (contact(sim, id).sold[r] ?? 0));
export const kgMax = (sim: Sim, id: CampaignId) => K.kg[tier(contact(sim, id).rep)];
const kg = (b: Bag) => (Object.entries(b) as [ResId, number][]).reduce((a, [r, n]) => a + RESOURCES[r].kg * n, 0);
export function dealOf(sim: Sim, id: CampaignId, buy: Bag, sell: Bag) {
  let pay = 0, get = 0; for (const [r, n] of Object.entries(buy) as [ResId, number][]) pay += buyPrice(sim, id, r) * n; for (const [r, n] of Object.entries(sell) as [ResId, number][]) get += sellPrice(sim, id, r) * n * (1 - Math.min(0.35, n * K.push * 0.5));
  return { pay: Math.ceil(pay), get: Math.floor(get), kg: Math.max(kg(buy), kg(sell)) };
}
export function whyNoDeal(sim: Sim, id: CampaignId, buy: Bag, sell: Bag): string | null {
  const w = whyNoTalk(sim); if (w) return w; const any = Object.values(buy).some((n) => n! > 0) || Object.values(sell).some((n) => n! > 0); if (!any) return 'Escolha o que comprar ou vender';
  if (sim.s.trade.ships.length >= K.ships) return 'Os dois cargueiros já estão em viagem'; const d = dealOf(sim, id, buy, sell);
  if (d.kg > kgMax(sim, id)) return `O cargueiro leva até ${kgMax(sim, id)} kg em cada sentido`;
  for (const [r, n] of Object.entries(sell) as [ResId, number][]) if (Math.floor(sim.s.stock[r]) < n) return `Faltam ${RESOURCES[r].name.toLowerCase()} no depósito`;
  for (const [r, n] of Object.entries(buy) as [ResId, number][]) if (stockOf(sim, id, r) < n) return `${CONTACTS[id].who} não tem tanto assim hoje`;
  return d.pay - d.get > sim.s.trade.cr ? 'Créditos insuficientes' : null;
}
/** Fecha negócio: o que vendemos sai do depósito agora; o que compramos chega de cargueiro. */
export function deal(sim: Sim, id: CampaignId, buy: Bag, sell: Bag): boolean {
  if (whyNoDeal(sim, id, buy, sell)) return false; const T = sim.s.trade, c = contact(sim, id), d = dealOf(sim, id, buy, sell), clean = (b: Bag) => Object.fromEntries(Object.entries(b).filter(([, n]) => n! > 0)) as Bag;
  sim.pay(sell); T.cr += d.get - d.pay; for (const [r, n] of Object.entries(clean(buy)) as [ResId, number][]) { c.drift[r] = (c.drift[r] ?? 0) + n * K.push * Math.min(2, (VALUE[r] ?? 1) / 6); c.sold[r] = (c.sold[r] ?? 0) + n; } for (const [r, n] of Object.entries(clean(sell)) as [ResId, number][]) c.drift[r] = (c.drift[r] ?? 0) - n * K.push * Math.min(2, (VALUE[r] ?? 1) / 6);
  befriend(sim, id, (d.get + d.pay) * K.rep.perCr); ship(sim, id, clean(buy), clean(sell)); T.deals++; if (T.deals === 1) { sim.once('deal'); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `fechou o primeiro negócio com ${sim.homeName(id)}` }); } sim.bus.emit('trade', { what: 'deal', id }); return true;
}
function ship(sim: Sim, id: CampaignId, buy: Bag, sell: Bag, gift = false) { const T = sim.s.trade; T.ships.push({ id: sim.s.nextId++, who: id, ph: 'come', t: Math.round(sim.rng.range(K.trip[0], K.trip[1])), buy, sell, dir: null, gift }); }
export function befriend(sim: Sim, id: CampaignId, n: number) {
  const c = contact(sim, id), was = tier(c.rep); c.rep = clamp(c.rep + n, 0, K.rep.max); const now = tier(c.rep); if (now <= was) return; const d = CONTACTS[id];
  sim.toast('good', `${sim.homeName(id)}: agora vocês são ${TIER_NAMES[now].toLowerCase()}. Preços melhores e cargueiro maior.`, undefined, 'dish');
  if (now === 2 && !c.gift) { c.gift = true; sim.say([{ who: d.key, text: d.ally }]); ship(sim, id, d.gift.bag, {}, true); sim.s.stats.timeline.push({ t: Math.round(sim.s.time), what: `virou aliada de ${sim.homeName(id)}` }); sim.once('ally'); }
}
/** Os fogos de uma festa são vistos pelas colônias que já nos conhecem. */
export function wave(sim: Sim, n: number) { for (const d of contactsOf(sim)) if (knows(sim, d.id)) befriend(sim, d.id, n); }

// ------------------------------------------------------------ pedidos de ajuda
export const askText = (c: ContactS) => (c.ask ? HELP_LINES[c.ask.line].text.replace('{n}', String(c.ask.n)).replace('{r}', RESOURCES[c.ask.res].name.toLowerCase()) : '');
export function help(sim: Sim, id: CampaignId): boolean {
  const c = contact(sim, id), a = c.ask; if (!a || whyNoTalk(sim) || Math.floor(sim.s.stock[a.res]) < a.n || sim.s.trade.ships.length >= K.ships) return false;
  sim.pay({ [a.res]: a.n }); sim.s.trade.cr += a.cr; c.ask = null; c.helped++; ship(sim, id, {}, { [a.res]: a.n }); befriend(sim, id, K.rep.help); c.next = sim.s.time + sim.rng.range(K.help.every[0], K.help.every[1]);
  sim.say([{ who: CONTACTS[id].key, text: CONTACTS[id].thanks[c.helped % CONTACTS[id].thanks.length] }]); sim.bus.emit('trade', { what: 'help', id }); return true;
}
function newAsk(sim: Sim, id: CampaignId) {
  const c = contact(sim, id), d = CONTACTS[id], g = sim.rng, res = g.pick(d.wants.filter((r) => sim.s.stats.gathered[r] || sim.s.stats.produced[r] || sim.s.stock[r] > 0)) ?? 'wood', line = Math.max(0, HELP_LINES.findIndex((h) => h.of.includes(res))), n = Math.max(2, Math.round(g.range(34, 70) / (VALUE[res] ?? 2)));
  c.ask = { res, n, until: sim.s.time + K.help.time, cr: Math.round(n * (VALUE[res] ?? 2) * K.help.pay), line }; sim.toast('info', `${d.who}, de ${sim.homeName(id)}, pede ajuda: ${n} de ${RESOURCES[res].name.toLowerCase()}`, undefined, 'dish'); sim.bus.emit('trade', { what: 'ask', id });
}
function fly(sim: Sim, x: ShipS, dt: number) {
  const T = sim.s.trade; x.t -= dt; if (x.t > 0) return;
  if (x.ph === 'come') { const b = relay(sim), at = b?.dir ?? sim.planet.base; x.dir = doorstep(sim, at, b ? 7.5 : 11); x.ph = 'here'; x.t = K.stay; sim.bus.emit('trade', { what: 'land', id: x.who }); return; }
  if (x.ph === 'here') {
    const list = (Object.entries(x.buy) as [ResId, number][]), d = CONTACTS[x.who]; if (list.length) { sim.give(x.buy); sim.toast('good', `Cargueiro de ${sim.homeName(x.who)}: ${list.map(([r, n]) => `${n} ${RESOURCES[r].name.toLowerCase()}`).join(', ')}`, x.dir ?? undefined, 'dish'); }
    if (x.gift) { addRelic(sim, d.gift.relic); sim.toast('find', `Presente de ${d.who}: ${d.gift.text}`, x.dir ?? undefined, 'heart'); } x.ph = 'go'; x.t = 9; sim.bus.emit('trade', { what: 'leave', id: x.who }); return;
  }
  T.ships = T.ships.filter((q) => q !== x);
}
/** Uma vez por segundo. */
export function updateTrade(sim: Sim, dt: number) {
  const T = sim.s.trade; for (const x of [...T.ships]) fly(sim, x, dt); const on = !whyNoTalk(sim);
  if (on) { const lost = contactsOf(sim).filter((d) => !knows(sim, d.id)); if (lost.length && (T.scan += dt) >= K.scan) { T.scan = 0; discover(sim, lost[0].id, 'scan'); } }
  if (!Object.keys(T.who).length) return; const day = Math.floor((sim.s.time + 40) / DAY) !== Math.floor((sim.s.time + 40 - dt) / DAY);
  for (const d of contactsOf(sim)) {
    const c = T.who[d.id]; if (!c?.known) continue;
    if (day) { c.sold = {}; for (const r of Object.keys(c.drift) as ResId[]) { c.drift[r]! *= 1 - K.ease; if (Math.abs(c.drift[r]!) < 0.01) delete c.drift[r]; } }
    if (c.ask && sim.s.time > c.ask.until) { c.ask = null; c.next = sim.s.time + sim.rng.range(K.help.every[0], K.help.every[1]); } if (!c.ask && on && sim.s.time >= c.next) newAsk(sim, d.id);
  }
}
