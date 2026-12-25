import type { SkillKey } from '../sim/state';

/** Jeito de ser: duas marcas por pessoa. Nomes sem gênero, porque valem para qualquer um. */
export type TraitId = 'calm' | 'curious' | 'brave' | 'cheer' | 'shy' | 'tidy' | 'green' | 'nimble' | 'owl' | 'early' | 'tinker' | 'keen' | 'strong' | 'kind' | 'patient';
export interface TraitDef { id: TraitId; name: string; icon: string; desc: string; /** Bônus por habilidade. */ skill?: Partial<Record<SkillKey, number>>; learn?: number; walk?: number; carry?: number; tire?: number; chat?: number; teach?: number; hurt?: number; nurse?: number; day?: number; night?: number }
export const TRAITS: TraitDef[] = [
  { id: 'calm', name: 'Calma', icon: 'smile', desc: 'Cansa mais devagar.', tire: 0.85 },
  { id: 'curious', name: 'Curiosidade', icon: 'eye', desc: 'Aprende 25% mais rápido.', learn: 1.25 },
  { id: 'brave', name: 'Coragem', icon: 'shield', desc: 'Nas viagens de jipe, se machuca bem menos.', hurt: 0.5 },
  { id: 'cheer', name: 'Bom humor', icon: 'music', desc: 'Faz amizade 40% mais rápido.', chat: 1.4 },
  { id: 'shy', name: 'Timidez', icon: 'moon', desc: 'Demora a fazer amizade, mas trabalha melhor em paz: +4% em tudo.', chat: 0.7, skill: { build: 1.04, craft: 1.04, gather: 1.04, research: 1.04, farm: 1.04 } },
  { id: 'tidy', name: 'Capricho', icon: 'wrench', desc: 'Constrói 8% mais rápido.', skill: { build: 1.08 } },
  { id: 'green', name: 'Mão verde', icon: 'leaf', desc: 'Cultiva 10% mais rápido.', skill: { farm: 1.1 } },
  { id: 'nimble', name: 'Pé ligeiro', icon: 'path', desc: 'Anda 8% mais rápido.', walk: 1.08 },
  { id: 'owl', name: 'Coruja', icon: 'moon', desc: 'Rende 10% mais à noite.', night: 1.1 },
  { id: 'early', name: 'Madruga', icon: 'sun', desc: 'Rende 10% mais pela manhã.', day: 1.1 },
  { id: 'tinker', name: 'Jeito com máquinas', icon: 'gear', desc: 'Opera oficinas 10% mais rápido.', skill: { craft: 1.1 } },
  { id: 'keen', name: 'Olho clínico', icon: 'lab', desc: 'Pesquisa 8% mais rápido.', skill: { research: 1.08 } },
  { id: 'strong', name: 'Força', icon: 'box', desc: 'Carrega 15% mais peso.', carry: 1.15 },
  { id: 'kind', name: 'Cuidado', icon: 'heart', desc: 'Quem adoece ou se machuca por perto sara mais rápido.', nurse: 1.35 },
  { id: 'patient', name: 'Paciência', icon: 'log', desc: 'Ensina 40% mais rápido.', teach: 1.4 },
];
export const TRAIT = Object.fromEntries(TRAITS.map((t) => [t.id, t])) as Record<TraitId, TraitDef>;

/** Assuntos preferidos: aparecem no balão das conversas. Quem gosta da mesma coisa vira amigo mais rápido. */
export type LikeId = 'rain' | 'sea' | 'stars' | 'gears' | 'beasts' | 'music' | 'quiet' | 'heights' | 'food' | 'snow' | 'stories' | 'flowers';
export interface LikeDef { id: LikeId; name: string; icon: string; /** Uma frase do que conversaram, com os dois nomes na frente. */ chat: string }
export const LIKES: LikeDef[] = [
  { id: 'rain', name: 'barulho de chuva', icon: 'drop', chat: 'apostaram em que dia volta a chover' },
  { id: 'sea', name: 'o mar', icon: 'boat', chat: 'imaginaram o que há do outro lado do mar' },
  { id: 'stars', name: 'olhar estrelas', icon: 'telescope', chat: 'procuraram desenhos entre as estrelas' },
  { id: 'gears', name: 'máquinas antigas', icon: 'gear', chat: 'discutiram qual parafuso é o melhor parafuso' },
  { id: 'beasts', name: 'bichos', icon: 'legend', chat: 'deram nome a um bicho que passou' },
  { id: 'music', name: 'música', icon: 'music', chat: 'lembraram uma canção pela metade e inventaram o resto' },
  { id: 'quiet', name: 'silêncio', icon: 'moon', chat: 'ficaram sem dizer nada, e foi bom' },
  { id: 'heights', name: 'lugares altos', icon: 'volcano', chat: 'escolheram a montanha mais bonita do horizonte' },
  { id: 'food', name: 'comida boa', icon: 'hive', chat: 'trocaram uma receita que ainda não testaram' },
  { id: 'snow', name: 'neve', icon: 'snow', chat: 'planejaram uma viagem até os polos' },
  { id: 'stories', name: 'histórias', icon: 'log', chat: 'contaram a mesma história de dois jeitos' },
  { id: 'flowers', name: 'flores', icon: 'leafy', chat: 'compararam as flores que nasceram perto de casa' },
];
export const LIKE = Object.fromEntries(LIKES.map((t) => [t.id, t])) as Record<LikeId, LikeDef>;

/** Sonhos: cada um se realiza de verdade no jogo. A checagem mora em `social.ts`. */
export type DreamId = 'fly' | 'dive' | 'space' | 'moon' | 'legend' | 'dance' | 'forest' | 'teach' | 'trip' | 'pole' | 'friend' | 'family' | 'harvest' | 'field' | 'cozy' | 'museum';
export interface DreamDef { id: DreamId; name: string; how: string; done: string; need?: number }
export const DREAMS: DreamDef[] = [
  { id: 'fly', name: 'Voar de balão', how: 'Leve em uma viagem de balão.', done: 'viu a vila do alto e não quis mais descer' },
  { id: 'dive', name: 'Conhecer o fundo do mar', how: 'Leve em uma viagem de submarino.', done: 'encostou a mão no vidro, e um peixe encostou do outro lado' },
  { id: 'space', name: 'Ver o planeta de cima', how: 'Leve até a estação espacial ou a lua.', done: 'viu o planeta inteiro caber em uma janela' },
  { id: 'moon', name: 'Pisar na lua', how: 'Mande em uma viagem até a lua.', done: 'deixou uma pegada que vai durar um milhão de anos' },
  { id: 'legend', name: 'Chegar perto de um animal lendário', how: 'Mande ao encontro de um deles.', done: 'ficou frente a frente com uma lenda, e ela respirou devagar' },
  { id: 'dance', name: 'Dançar em uma festa da vila', how: 'A festa das estações começa com metade do planeta curada.', done: 'dançou até perder a conta das músicas' },
  { id: 'forest', name: 'Plantar o próprio bosque', how: 'Mande plantar 6 mudas.', need: 6, done: 'deitou à sombra que ainda vai existir' },
  { id: 'teach', name: 'Ensinar o que sabe', how: 'Acompanhe um aprendiz até a formatura.', done: 'viu alguém fazer melhor, e sorriu' },
  { id: 'trip', name: 'Viajar sem mapa', how: 'Leve em uma expedição de jipe.', done: 'dormiu onde ninguém tinha dormido antes' },
  { id: 'pole', name: 'Tocar a neve dos polos', how: 'Leve em uma expedição até um dos polos.', done: 'trouxe uma bola de neve que derreteu no caminho' },
  { id: 'friend', name: 'Ter alguém para a vida toda', how: 'Chegue a uma amizade inseparável com alguém.', done: 'percebeu que já não estava só fazia tempo' },
  { id: 'family', name: 'Casar com festa', how: 'Forme uma família e celebre o casamento.', done: 'ouviu a vila inteira bater palmas' },
  { id: 'harvest', name: 'Colher o que plantou', how: 'Faça 8 colheitas em um campo.', need: 8, done: 'comeu pão do próprio trigo' },
  { id: 'field', name: 'Morar perto de um campo florido', how: 'Deixe as flores voltarem a metade do planeta.', done: 'abriu a porta e o mundo estava colorido' },
  { id: 'cozy', name: 'Uma vila bonita de se viver', how: 'Enfeite a vila até o aconchego chegar a 60%.', done: 'parou na rua sem motivo, só para olhar' },
  { id: 'museum', name: 'Encher o museu', how: 'Junte 12 peças para o museu.', done: 'leu todas as plaquinhas duas vezes' },
];
export const DREAM = Object.fromEntries(DREAMS.map((d) => [d.id, d])) as Record<DreamId, DreamDef>;
/** O que quem chega pronto já traz na bagagem. */
export const SOULS: Record<string, { traits: [TraitId, TraitId]; like: LikeId; not: LikeId; dream: DreamId }> = {
  alex: { traits: ['tinker', 'cheer'], like: 'gears', not: 'quiet', dream: 'fly' }, maya: { traits: ['green', 'curious'], like: 'flowers', not: 'heights', dream: 'field' },
  lia: { traits: ['keen', 'kind'], like: 'quiet', not: 'food', dream: 'teach' }, teo: { traits: ['strong', 'brave'], like: 'music', not: 'snow', dream: 'trip' },
};

/** Amizade de 0 a 100. */
export const BONDS = [{ at: 0, name: 'Conhecidos', icon: 'users' }, { at: 25, name: 'Colegas', icon: 'smile' }, { at: 50, name: 'Amizade', icon: 'heart' }, { at: 80, name: 'Inseparáveis', icon: 'star' }];
export const SOCIAL = {
  /** Pontos por segundo: perto, no mesmo trabalho e na festa. */ near: 0.012, work: 0.03, party: 0.1, range: 7,
  /** Conversa: duração, pontos, bônus do mesmo gosto e desconto de um assunto que a outra pessoa detesta. */ chat: 9, gain: 3.2, same: 1.8, bad: 0.25,
  /** Render ao lado de quem se gosta, e até onde vale. */ pal: [1, 1, 1.05, 1.1], reach: 16,
  /** Quem realizou o sonho rende mais para sempre. */ dream: 1.04,
  tales: 70,
};
/** Histórias de quando a amizade muda de nome. {a} e {b} são as duas pessoas. */
export const BOND_TALES: string[][] = [[], [
  '{a} guardou o melhor pedaço do lanche para {b}.', '{a} e {b} já sabem quem carrega o lado pesado.', '{b} riu de uma piada que {a} contou ontem. Só entendeu hoje.', '{a} aprendeu a assobiar com {b}. Mal, mas aprendeu.',
], [
  '{a} e {b} inventaram um cumprimento que ninguém mais consegue repetir.', '{a} deixou um bilhete na ferramenta de {b}: “cuidado, está torta. Consertei”.', 'Faltou luz, e {a} e {b} contaram histórias até ela voltar.', '{b} contou a {a} o que sonha à noite. O segredo ficou ali.',
], [
  'Quando {a} começa uma frase, {b} termina. Às vezes erra, e fica melhor.', 'Perguntaram a {a} onde é a sua casa. A resposta foi: “onde {b} estiver”.', '{a} e {b} plantaram uma semente e não disseram onde a ninguém.', '{b} esperou {a} voltar com a comida ainda quente.',
]];

/** Mestres e aprendizes. */
export const MENTOR = {
  /** Nível mínimo de quem ensina e quantos aprendizes cabem. */ level: 3, max: 2,
  /** Quanto o aprendiz ganha a mais trabalhando: perto e longe do mestre. */ near: 3, far: 1.4, reach: 16,
  /** Aula: duração, prática que ela vale e intervalo. */ secs: 15, xp: 95, every: 200,
  /** O que fica para sempre na formatura. */ apt: 0.08, aptMax: 1.7,
};
export const MASTER_NAME: Record<SkillKey, string> = { build: 'Mestre de obras', craft: 'Mestre de oficina', gather: 'Mestre de campo', research: 'Mestre de laboratório', farm: 'Mestre das plantas' };
export const LESSONS: Record<SkillKey, string> = { build: 'a prumar uma parede', craft: 'a ouvir quando o motor reclama', gather: 'a achar o veio pela cor da pedra', research: 'a duvidar da própria resposta', farm: 'a sentir a terra com a mão' };
