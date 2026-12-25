import type { BId } from './buildings';
import type { Bag } from './resources';
import type { MultKey } from './techs';
import type { LikeId, TraitId } from './traits';

/** Conselho dos moradores. */
export const COUNCIL = {
  /** Pessoas necessárias, dias entre as assembleias e horas até o conselho decidir sozinho. */ min: 5, every: 3, wait: 420,
  /** Duração das leis em dias: sem e com a Casa do Conselho; quantas valem ao mesmo tempo. */ days: [3, 6], laws: [1, 3],
  /** Confiança: começo, seguir ou contrariar a maioria, deixar sem resposta, pedido atendido ou esquecido. */ trust: 60, follow: 7, against: -8, silent: -4, kept: 14, broken: -12,
  /** Ritmo de trabalho com confiança zero e cheia. */ pace: [0.95, 1.05],
};
export interface LawDef { name: string; fx: Partial<Record<MultKey, number>> }
export interface OptionDef { label: string; text: string; cost?: Bag; gain?: Bag; law?: LawDef; joy?: number; bond?: number; /** Pedido de obra: vale confiança se ficar pronta a tempo. */ quest?: boolean; pro: (TraitId | LikeId)[] }
export interface MotionDef { id: string; title: string; say: string; options: OptionDef[]; /** Construções que servem para um pedido de obra. */ want?: BId[]; kids?: boolean }
export const MOTIONS: MotionDef[] = [
  { id: 'siesta', title: 'A soneca depois do almoço', say: 'Ninguém rende nada com o sol em cima da cabeça. Proponho uma soneca. Oficial, com ata e tudo.', options: [
    { label: 'Aprovar a soneca', text: 'Todos descansam mais rápido e constroem um pouco menos', law: { name: 'Soneca oficial', fx: { rest: 1.3, build: 0.95 } }, pro: ['calm', 'quiet', 'patient', 'owl'] }, { label: 'Seguir trabalhando', text: 'Obras mais rápidas, descanso mais lento', law: { name: 'Dia corrido', fx: { build: 1.1, rest: 0.92 } }, pro: ['early', 'strong', 'nimble', 'tinker'] }] },
  { id: 'pantry', title: 'A despensa aberta', say: 'Guardar comida é bom. Guardar tanto que a gente esquece o gosto já é mania. Que tal um banquete no meio da semana?', options: [
    { label: 'Abrir a despensa', text: 'Um dia e meio de alegria para todos', cost: { food: 20 }, joy: 1.5, bond: 2, pro: ['food', 'cheer', 'music', 'kind'] }, { label: 'Guardar para plantar', text: 'Colheitas maiores', law: { name: 'Despensa cheia', fx: { crop: 1.12 } }, pro: ['tidy', 'green', 'patient', 'shy'] }] },
  { id: 'night', title: 'Barulho de noite', say: 'A fábrica canta a noite inteira, e canta mal. Ou ela dorme, ou eu não durmo.', options: [
    { label: 'Silêncio depois das dez', text: 'Descanso melhor, máquinas um pouco mais lentas', law: { name: 'Hora do silêncio', fx: { rest: 1.25, speed: 0.96 } }, pro: ['quiet', 'shy', 'calm', 'stars'] }, { label: 'Turno da noite', text: 'Máquinas mais rápidas, descanso pior', law: { name: 'Turno da noite', fx: { speed: 1.1, rest: 0.92 } }, pro: ['gears', 'tinker', 'owl', 'strong'] }] },
  { id: 'trees', title: 'Uma árvore por pessoa', say: 'Cada morador planta uma árvore e escreve o nome numa plaquinha. Daqui a vinte anos a gente discute de quem é a sombra.', options: [
    { label: 'Todo mundo planta', text: 'A natureza se regenera mais rápido', cost: { seeds: 10, water: 10 }, law: { name: 'Uma árvore por pessoa', fx: { regen: 1.18 } }, pro: ['green', 'flowers', 'kind', 'rain', 'beasts'] }, { label: 'Usar as sementes no campo', text: 'Colheitas maiores', law: { name: 'Semente no campo', fx: { crop: 1.12 } }, pro: ['food', 'tidy', 'early'] }] },
  { id: 'classes', title: 'Aulas à tarde', say: 'Temos gente que conserta reator e não sabe contar uma história, e o contrário também. Proponho aulas, com professor escolhido no palitinho.', options: [
    { label: 'Aulas todo dia', text: 'Pesquisa mais rápida, coleta mais lenta', law: { name: 'Aulas à tarde', fx: { research: 1.15, gather: 0.95 } }, pro: ['curious', 'keen', 'stories', 'patient'] }, { label: 'Aprender fazendo', text: 'Coleta mais rápida', law: { name: 'Aprender fazendo', fx: { gather: 1.12 } }, pro: ['strong', 'nimble', 'brave', 'heights'] }] },
  { id: 'toolbox', title: 'A caixa de ferramentas', say: 'Sumiu a chave de boca. De novo. Quero uma caixa comum, com desenho do lugar de cada peça. Quem não devolver lava a louça.', options: [
    { label: 'Montar a caixa', text: 'Obras mais rápidas', cost: { parts: 6, planks: 4 }, law: { name: 'Caixa comum', fx: { build: 1.15 } }, pro: ['tidy', 'tinker', 'gears'] }, { label: 'Cada um cuida da sua', text: 'Carregam um pouco mais', law: { name: 'Bolso próprio', fx: { carry: 1.08 } }, pro: ['shy', 'nimble', 'quiet'] }] },
  { id: 'trails', title: 'Trilhas ou ninhos', say: 'Achei um ninho bem no caminho das pedras. Ou o caminho muda de lugar, ou o passarinho muda. Eu voto no caminho.', options: [
    { label: 'Desviar dos ninhos', text: 'Natureza mais rápida, coleta mais lenta', law: { name: 'Respeito aos ninhos', fx: { regen: 1.18, gather: 0.95 } }, pro: ['beasts', 'kind', 'green', 'quiet'] }, { label: 'Abrir trilhas novas', text: 'Coleta e carga melhores', law: { name: 'Trilhas novas', fx: { gather: 1.08, carry: 1.06 } }, pro: ['nimble', 'strong', 'heights', 'brave'] }] },
  { id: 'bath', title: 'Banho comprido', say: 'Cinco minutos de banho não tiram um dia de poeira. Peço sete. Sete minutos de dignidade.', options: [
    { label: 'Sete minutos', text: 'Descanso melhor', cost: { water: 25 }, law: { name: 'Banho comprido', fx: { rest: 1.2 } }, pro: ['cheer', 'tidy', 'rain', 'sea'] }, { label: 'Economizar água', text: 'Colheitas maiores', law: { name: 'Água contada', fx: { crop: 1.1 } }, pro: ['green', 'patient', 'calm'] }] },
  { id: 'bonfire', title: 'Fogueira de sexta', say: 'Uma fogueira por semana, sem falar de trabalho. Quem falar de parafuso conta uma piada.', options: [
    { label: 'Acender a fogueira', text: 'Um dia de alegria e amizades mais fortes', cost: { wood: 15 }, joy: 1, bond: 5, pro: ['stories', 'cheer', 'music', 'stars', 'kind'] }, { label: 'Guardar a lenha', text: 'Todos sentem menos frio', law: { name: 'Lenha guardada', fx: { cold: 0.85 } }, pro: ['tidy', 'shy', 'snow'] }] },
  { id: 'race', title: 'Corrida de carrinhos', say: 'Rolimã, ladeira e capacete. Já tenho o circuito, a torcida e três voluntários. Falta só a permissão.', options: [
    { label: 'Liberar a corrida', text: 'Um dia de alegria; carregam mais depois do treino', cost: { parts: 4, planks: 4 }, joy: 1, law: { name: 'Pernas de corredor', fx: { carry: 1.12 } }, pro: ['brave', 'nimble', 'cheer', 'gears', 'heights'] }, { label: 'Perigoso demais', text: 'Máquinas mais bem cuidadas', law: { name: 'Peças no lugar', fx: { speed: 1.06 } }, pro: ['calm', 'tidy', 'patient', 'keen'] }] },
  { id: 'mural', title: 'O muro em branco', say: 'Aquele muro perto da base está me encarando há semanas. Deixem que a gente pinte. Prometo não desenhar parafusos.', options: [
    { label: 'Pintar o muro', text: 'Amizades mais fortes e um dia de alegria', cost: { sand: 6, fiber: 4 }, joy: 1, bond: 3, pro: ['music', 'flowers', 'cheer', 'curious'] }, { label: 'Deixar para depois', text: 'Pesquisa um pouco mais rápida', law: { name: 'Foco', fx: { research: 1.08 } }, pro: ['keen', 'quiet', 'early'] }] },
  { id: 'fleet', title: 'Escola de barco', say: 'Metade da vila tem medo de água, e a outra metade não sabe remar. Vamos resolver as duas coisas no mesmo dia.', options: [
    { label: 'Aula de remo', text: 'Barcos e submarino mais rápidos', law: { name: 'Remo para todos', fx: { boat: 1.2 } }, pro: ['sea', 'brave', 'strong', 'curious'] }, { label: 'Pés na terra', text: 'Coleta mais rápida', law: { name: 'Pés na terra', fx: { gather: 1.08 } }, pro: ['green', 'calm', 'beasts'] }] },
  { id: 'askpark', title: 'Um lugar para brincar', say: 'A gente já brincou de tudo o que dá para brincar com pedra. Tem como fazer um parquinho? Por favor, por favor, por favor.', kids: true, want: ['playground'], options: [
    { label: 'Prometer a obra', text: 'Construa um Parquinho em 4 dias', quest: true, pro: ['cheer', 'kind', 'brave', 'music'] }, { label: 'Agora não', text: 'Sem mudança', pro: ['tidy', 'quiet'] }] },
  { id: 'asksquare', title: 'Uma praça de verdade', say: 'Toda vila tem um lugar onde as pessoas ficam sem fazer nada juntas. A nossa tem uma pilha de placas.', want: ['fountain', 'statue', 'pergola', 'starGarden'], options: [
    { label: 'Prometer a obra', text: 'Construa uma fonte, estátua ou outro enfeite grande em 4 dias', quest: true, pro: ['stories', 'flowers', 'calm', 'cheer'] }, { label: 'Agora não', text: 'Sem mudança', pro: ['gears', 'early', 'strong'] }] },
  { id: 'askhome', title: 'Paredes finas', say: 'Eu sei que horas cada um ronca. Precisamos de mais uma casa, de preferência com paredes de verdade.', want: ['home', 'shelter'], options: [
    { label: 'Prometer a obra', text: 'Construa um abrigo ou uma moradia em 4 dias', quest: true, pro: ['quiet', 'shy', 'kind', 'calm'] }, { label: 'Agora não', text: 'Sem mudança', pro: ['strong', 'brave'] }] },
  { id: 'askhall', title: 'Uma casa para discutir', say: 'Assembleia de pé, no vento, ninguém ouve a pauta. O conselho pede uma casa. Com bancos. E uma porta que feche.', want: ['hall'], options: [
    { label: 'Prometer a obra', text: 'Construa a Casa do Conselho em 4 dias', quest: true, pro: ['tidy', 'stories', 'patient', 'keen'] }, { label: 'Agora não', text: 'Sem mudança', pro: ['nimble', 'heights'] }] },
];
export const MOTION = Object.fromEntries(MOTIONS.map((m) => [m.id, m])) as Record<string, MotionDef>;
export const trustName = (v: number) => (v < 25 ? 'Desconfiança' : v < 45 ? 'Pé atrás' : v < 65 ? 'Boa vontade' : v < 85 ? 'Confiança' : 'Uma só voz');
