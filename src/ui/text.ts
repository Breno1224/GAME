import { PART, type PartId } from '../data/giant';
import type { Who } from '../data/campaigns/types';
import type { Sim } from '../sim/sim';
import type { Building, BStatus, Colonist, Task } from '../sim/state';
import { BUILDINGS, RECIPES, type EnvFx } from '../data/buildings';
import { RESOURCES, type Bag, type ResId } from '../data/resources';
import { TECHS } from '../data/techs';
import { NODE_NAME } from '../sim/systems/jobs';
import { IND } from '../data/indicators';
import { DISEASE } from '../data/diseases';
import { studyTarget } from '../sim/systems/health';
import { CARGO } from '../data/orbit';
import { BALLOON } from '../data/balloon';
import { CABLE } from '../data/cable';
import { LEGEND, type LegendId } from '../data/legends';
import { ROBOT } from '../data/robots';
import { VOLCANO } from '../data/volcano';
import type { SeasonDef } from '../data/seasons';
import { game } from '../game/game';
import { LIKE, type LikeId } from '../data/traits';
import { SHAPES } from '../data/shape';
import { SKILL_NAMES } from '../sim/state';
import { person } from '../sim/systems/population';

export const num = (n: number, d = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
/** Uma casa decimal, só quando faz falta. */
export const one = (n: number) => num(n, Math.abs(n - Math.round(n)) < 0.05 ? 0 : 1);
/** Nome de quem fala nos diálogos. */
export const WHO: Record<Who, string> = { alex: 'Alex', maya: 'Maya', lia: 'Lia', teo: 'Téo', iris: 'ÍRIS', log: 'Gravação', jacira: 'Jacira', baltazar: 'Baltazar', sefa: 'Doutora Sefa', runa: 'Vó Runa' };
export const clock = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`;
export const span = (s: number) => { s = Math.max(0, Math.round(s)); return s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : s >= 60 ? `${Math.floor(s / 60)} min${s % 60 && s < 600 ? ` ${s % 60} s` : ''}` : `${s} s`; };
export const bagText = (b?: Bag) => (Object.entries(b ?? {}) as [ResId, number][]).filter(([, n]) => n > 0).map(([r, n]) => `${num(n)} ${RESOURCES[r].name.toLowerCase()}`).join(', ');

export const STATUS: Record<BStatus, { t: string; c: 'ok' | 'idle' | 'warn' | 'bad' | 'build'; icon: string; help: string }> = {
  fire: { t: 'Em chamas', c: 'bad', icon: 'fire', help: 'Tudo parou lá dentro. Cada pessoa com água apaga um pouco; a equipe de resgate apaga muito mais.' }, wet: { t: 'Alagada', c: 'warn', icon: 'drop', help: 'Alguém precisa bombear a água. Terreno mais alto não alaga.' },
  site: { t: 'Em construção', c: 'build', icon: 'wrench', help: 'Aguardando materiais e trabalho.' }, ok: { t: 'Funcionando', c: 'ok', icon: 'check', help: '' }, idle: { t: 'Em espera', c: 'idle', icon: 'pause', help: '' },
  paused: { t: 'Pausada', c: 'idle', icon: 'pause', help: 'Você pausou esta máquina.' }, noPower: { t: 'Sem energia', c: 'bad', icon: 'bolt', help: 'A rede não tem energia. Construa ou abasteça geradores, ou aproxime com um poste.' },
  noInput: { t: 'Faltam insumos', c: 'warn', icon: 'box', help: 'Esperando matéria-prima.' }, full: { t: 'Saída cheia', c: 'warn', icon: 'box', help: 'Ninguém retirou a produção. Ligue uma esteira ou amplie o armazém.' },
  limit: { t: 'Limite atingido', c: 'idle', icon: 'check', help: 'O estoque chegou ao limite definido. Ela volta quando o estoque baixar.' }, noDeposit: { t: 'Sem jazida', c: 'bad', icon: 'warn', help: 'A jazida acabou ou está longe demais.' },
  noStaff: { t: 'Aguardando operador', c: 'warn', icon: 'users', help: 'Precisa de uma pessoa.' }, cond: { t: 'Condição não atendida', c: 'warn', icon: 'warn', help: 'O ambiente ainda não permite.' }, broken: { t: 'Quebrada', c: 'bad', icon: 'wrench', help: 'Precisa de reparo para voltar a funcionar.' }, done: { t: 'Concluído', c: 'ok', icon: 'check', help: '' },
};
const bn = (sim: Sim, id?: number) => { const b = sim.b(id); return b ? BUILDINGS[b.type].name : 'construção'; };
export function taskText(sim: Sim, c: Colonist): string {
  if (c.down > 0) return 'Inconsciente, em recuperação'; if (c.aboard !== undefined && c.aboard === sim.s.sub?.id) return `No submarino ${sim.s.sub.name}`; if (c.aboard !== undefined) return `No balão ${sim.s.balloons.find((b) => b.id === c.aboard)?.name ?? ''}`.trim(); if (c.via) return 'Viajando de teleférico'; const t = c.task; return t ? describe(sim, t, c) : 'À disposição';
}
export function describe(sim: Sim, t: Task, c?: Colonist): string {
  switch (t.kind) {
    case 'move': return 'Caminhando até o ponto'; case 'deposit': return 'Guardando materiais no depósito';
    case 'gather': { const n = sim.s.nodes[t.node!]; return `Coletando: ${NODE_NAME[n.type].toLowerCase()}`; }
    case 'build': { const b = sim.b(t.b); return c?.anim === 'carry' ? `Levando material: ${bn(sim, t.b)}` : b?.up?.cargo ? `Montando: ${CARGO[b.up.cargo].name}` : `${b?.up ? 'Melhorando' : 'Construindo'}: ${bn(sim, t.b)}`; }
    case 'haul': return `Abastecendo: ${bn(sim, t.b)}`; case 'collect': return `Recolhendo produção: ${bn(sim, t.b)}`;
    case 'operate': { const b = sim.b(t.b); return b?.type === 'field' ? (b.stage === 'ready' ? 'Colhendo o campo' : 'Semeando o campo') : `Operando: ${bn(sim, t.b)}`; }
    case 'research': return `Pesquisando: ${sim.s.research ? TECHS[sim.s.research.id].name : 'laboratório'}`; case 'repair': return `Reparando: ${bn(sim, t.b)}`;
    case 'explore': return `Explorando: ${sim.def.pois.find((p) => p.id === t.poi)?.name ?? 'local'}`; case 'plant': return 'Plantando uma muda'; case 'care': return c?.anim === 'rest' ? (c.sick ? 'Em repouso, recebendo cuidados' : 'Descansando, comendo e bebendo') : c?.sick ? 'Indo se tratar' : 'Indo descansar';
    case 'study': { const id = studyTarget(sim); return `Estudando: ${id ? DISEASE[id].name : 'amostras'}`; } case 'vaccine': return `Tomando vacina: ${DISEASE[t.poi!].name}`;
    case 'play': return { ball: 'Jogando bola', jump: 'Pulando', sit: 'Brincando no chão', wave: 'Acenando', crawl: 'Engatinhando' }[t.how as string] ?? 'Brincando'; case 'pickup': return t.phase === 2 ? 'Levando o que achou para casa' : 'Catando coisinhas'; case 'stroll': return 'Dando uma volta';
    case 'party': return t.phase ? { dance: 'Dançando na festa', stories: 'Ouvindo histórias na fogueira', sparks: 'Vendo os fogos' }[sim.s.feast.on?.show ?? 'dance'] : 'Indo para a festa'; case 'dive': return 'Embarcando no submarino'; case 'enter': return 'Indo entrar na ruína';
    case 'chat': return `Conversando com ${person(sim, t.who)?.name ?? 'alguém'}${t.phase && t.topic ? ` sobre ${LIKE[t.topic as LikeId].name}` : ''}`;
    case 'lesson': { const o = person(sim, t.who)?.name ?? 'alguém', k = SKILL_NAMES[t.topic as keyof typeof SKILL_NAMES].toLowerCase(); return t.how === 'inspect' ? `Aula de ${k} com ${o}` : `Ensinando ${k} a ${o}`; }
    case 'attend': return { wed: 'No casamento', bday: 'Na festa de aniversário', council: 'Na assembleia', bye: 'Em uma despedida', habit: 'Na praça, com quem lidera' }[sim.s.family.on?.k ?? 'bday']; case 'sew': return 'Costurando no ateliê'; case 'dress': return 'Indo buscar a roupa nova';
    case 'excavate': return t.phase ? 'Escavando fósseis' : 'Indo ao sítio de fósseis'; case 'fossil': return 'Estudando fósseis no viveiro'; case 'shape': { const o = sim.s.shapes.find((x) => x.id === t.node); return `Obra de terra: ${o ? SHAPES[o.k].name.toLowerCase() : 'terreno'}`; }
    case 'meet': return 'Conversando'; case 'follow': return 'Passeando com você';
    case 'copy': return 'Copiando uma pedra escrita'; case 'decode': return 'Comparando sinais antigos'; case 'unearth': return `Trazendo ${PART[t.poi as PartId].the} do gigante`; case 'mend': return `Instalando ${PART[t.poi as PartId].the} do gigante`;
    case 'aid': return `Socorrendo ${person(sim, t.who)?.name ?? 'alguém'}`; case 'douse': return `Apagando o fogo: ${BUILDINGS[sim.b(t.b)?.type ?? 'depot'].name}`; case 'pump': return `Bombeando água: ${BUILDINGS[sim.b(t.b)?.type ?? 'depot'].name}`; case 'seek': return `Procurando ${person(sim, t.who)?.name ?? 'alguém'}`; case 'drill': return 'Treinando resgate'; case 'story': return t.phase ? 'Contando uma história' : 'Reunindo as crianças'; case 'listen': return `Ouvindo uma história de ${person(sim, t.who)?.name ?? 'alguém'}`;
    case 'trip': return 'Embarcando no jipe'; case 'skate': return t.phase ? 'Patinando no lago' : 'Indo patinar'; case 'paddle': return 'Indo para a canoa'; case 'gaze': return 'Olhando o céu'; case 'chest': return t.phase ? 'Desenterrando um baú' : 'Indo buscar um baú enterrado'; case 'book': return 'Restaurando um livro'; case 'read': return t.phase ? 'Lendo na Biblioteca' : 'Indo à Biblioteca'; case 'dial': return t.phase === 2 ? 'Girando a coroa do relógio' : t.phase ? 'Esperando a hora no Relógio de sol' : 'Indo ao Relógio de sol'; case 'lens': return t.phase ? 'Olhando o passado' : 'Levando os óculos do passado'; case 'raise': return 'Reerguendo uma ruína'; case 'tend': return 'Cuidando da terra'; case 'soak': return t.phase ? 'De molho na água quente' : 'Indo às termas';
    case 'fly': return 'Embarcando no balão'; case 'greet': return `Indo ao encontro de ${LEGEND[t.poi as LegendId]?.name ?? 'um animal lendário'}`; case 'charge': return 'Recarregando a bateria';
  }
}
const FX: Record<keyof EnvFx, string> = { air: 'ar', o2: 'oxigênio', press: 'pressão', mag: 'campo magnético', waterQ: 'qualidade da água', hydro: 'hidrosfera', soil: 'solo', bio: 'biodiversidade', cool: 'regulação térmica' };
export const envFx = (fx?: EnvFx, k = 1) => (Object.entries(fx ?? {}) as [keyof EnvFx, number][]).filter(([, v]) => v).map(([key, v]) => ({ key, text: `${v > 0 ? '+' : '−'}${num(Math.abs(v * k), Math.abs(v * k) < 10 ? 1 : 0)} ${FX[key]}${key === 'cool' ? '' : '/min'}`, good: v > 0 }));
/** Resumo do que uma construção faz, para o menu e o painel. */
export function effects(type: Building['type']): string[] {
  const d = BUILDINGS[type], o: string[] = [];
  if (d.gen) o.push(`Gera ${d.gen} kW`); if (d.storeKJ) o.push(`Guarda ${num(d.storeKJ)} kJ`); if (d.cap) o.push(`+${d.cap} de armazém`); if (d.capFluid) o.push(`+${d.capFluid} de líquidos`); if (d.shield) o.push(`Cúpula de ${d.shield} m, que se une às vizinhas`); if (d.drones) o.push(`${d.drones} drones`); if (d.cooling) o.push(`${d.warm ? 'Aquece quem está a' : 'Refresca'} ${d.cooling} m`); if (d.heal) o.push(`Recupera solo em ${d.heal} m`); if (d.beds) o.push(`${d.beds} camas`); if (d.research) o.push('Pesquisa');
  if (d.warm) o.push(`${game.sim?.ice ? 'Derrete' : 'Aquece'} ${d.warm} m`); if (d.boats) o.push(`${d.boats} ${d.boats > 1 ? 'barcos' : 'barco'}, mais um por nível`); if (type === 'robotBay') o.push(`${ROBOT.cap} robôs, mais ${ROBOT.capLevel} por nível`); if (d.decor && type !== 'path') o.push(`+${num(d.decor)} de aconchego`); if (type === 'launchPad') o.push('Lança satélites', 'Nível 2: estação espacial'); if (type === 'museum') o.push('Coleções completas dão bônus'); if (type === 'seismo') o.push(`Vigia ${VOLCANO.station} m`);
  if (d.pollen) o.push(`Poliniza ${d.pollen} m`); if (type === 'balloonPad') o.push(`${BALLOON.seats} lugares, mais um por nível`); if (type === 'cableStation') o.push(`Cabos de até ${CABLE.max} m`); if (d.offshore) o.push('Cabe no mar raso');
  const e = d.recipes?.find((r) => r.env)?.env; for (const x of envFx(e)) o.push(x.text); return o;
}
/** O que uma estação muda, em frases curtas. */
export function seasonFx(sim: Sim, d: SeasonDef): { text: string; good: boolean }[] {
  const f = d.fx, o: { text: string; good: boolean }[] = [], pc = (n: string, v?: number, inv = false) => { if (v !== undefined && Math.abs(v - 1) > 0.005) o.push({ text: `${n} ${v > 1 ? '+' : '−'}${num(Math.abs(v - 1) * 100)}%`, good: v > 1 !== inv }); };
  pc('Plantação', f.crop); pc('Colheita', f.yield); pc('Sol', f.sun); pc('Vento', f.wind); pc('Reflorestamento', f.regen); if (f.temp) o.push({ text: `${f.temp > 0 ? '+' : '−'}${num(Math.abs(f.temp))} °C`, good: f.temp > 0 === sim.def.env.init.temp < sim.def.env.tIdeal }); pc('Sede', f.thirst, true); if (f.hydro) o.push({ text: `Rios +${num(f.hydro, 1)}/min`, good: true }); pc('Calmaria', f.calm);
  return o;
}
export const envVal = (k: keyof typeof IND, v: number) => `${num(v, IND[k].dec)}${IND[k].unit === '%' ? '%' : ' °C'}`;
export const recipeOf = (b: Building) => (b.recipe ? RECIPES[b.recipe] : null);

/** Nomes digitados pelo jogador entram nos rótulos como texto, nunca como HTML. */
export const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export { listed } from '../core/text';
