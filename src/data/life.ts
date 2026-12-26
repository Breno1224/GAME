import type { SkillKey } from '../sim/state';
import type { Look } from './people';
/** Envelhecer, partir e ser lembrado. Tempos em segundos de jogo; idades em anos. */
export const LIFE = {
  /** Quanto dura um ano de vida adulta em cada ritmo: ninguém parte, vida longa, vida comum. */
  year: [300, 600, 300],
  elder: 60, /** Quando os primeiros fios brancos aparecem e quando já são todos. */ gray: [44, 70],
  /** Idade em que a vida costuma acabar, antes dos cuidados da vila. */ span: [80, 91],
  /** Faltando estes anos, a pessoa avisa que o tempo dela está perto do fim. */ last: 3,
  /** Com menos gente crescida que isto, ninguém morre: a cápsula ainda dá conta de todo mundo. */ min: 4,
  /** Ferido em estado grave: tempo para alguém chegar, primeiros socorros sem treino e quanto o tempo corre no colo de quem não treinou. */
  bleed: 120, aid: 12, carry: 0.5,
  /** Luto, em dias, e quanto ele tira do ritmo. A despedida corta o que falta pela metade. */ grief: 1.5, sad: 0.92,
  /** Histórias: alcance, duração, quanto cada uma ensina e o máximo que uma criança guarda. */ hear: 46, story: 34, learn: 0.012, learnMax: 0.1,
  /** O que filhos e netos herdam do melhor de quem partiu. */ heir: 0.04, farewell: 30,
  /** Bosque da memória: distância entre as árvores e dias até a árvore ficar adulta. */ tree: 2.1, grow: 6,
};
export const MODES: { name: string; text: string }[] = [
  { name: 'Ninguém parte', text: 'As pessoas envelhecem, mas ninguém morre.' },
  { name: 'Vida longa', text: 'Um ano a cada dez minutos. As gerações demoram a trocar.' },
  { name: 'Vida comum', text: 'Um ano a cada cinco minutos. Avós, pais e netos convivem por horas.' },
];
/** Idade de quem fundou a colônia, para ninguém importante envelhecer cedo demais. */
export const START_AGE: Record<string, number> = { alex: 27, maya: 26, lia: 38, teo: 47 };
/** Cuidados que alongam a vida, em anos. */
export const CARE: { id: string; name: string; years: number }[] = [
  { id: 'medlab', name: 'Laboratório médico funcionando', years: 2 }, { id: 'bath', name: 'Casa de banho nas termas', years: 2 }, { id: 'hive', name: 'Mel das colmeias', years: 1 },
  { id: 'cozy', name: 'Vila aconchegante', years: 2 }, { id: 'loved', name: 'Alguém muito querido por perto', years: 2 }, { id: 'air', name: 'Ar limpo para respirar', years: 1 },
];
export type Why = 'age' | 'hunger' | 'cold' | 'heat' | 'rad' | 'fire' | 'rock' | 'bolt' | 'lava' | 'toxic' | 'ill' | 'hurt';
/** Como o registro conta o que aconteceu, sem detalhe que machuque. */
export const WHY: Record<Why, string> = {
  age: 'partiu dormindo, depois de uma vida inteira', hunger: 'não resistiu à fome e à sede', cold: 'não resistiu ao frio', heat: 'não resistiu ao calor', rad: 'não resistiu à radiação', fire: 'não resistiu ao incêndio',
  rock: 'não resistiu à queda de uma rocha', bolt: 'não resistiu a um raio', lava: 'não resistiu ao calor do vulcão', toxic: 'não resistiu ao vazamento tóxico', ill: 'não resistiu à doença', hurt: 'não resistiu aos ferimentos',
};
export const BEST: Record<SkillKey, string> = { build: 'levantou metade desta vila', craft: 'consertou tudo o que tinha parafuso', gather: 'conhecia cada pedra do caminho', research: 'nunca deixou uma pergunta sem resposta', farm: 'fez brotar o que ninguém acreditava' };
/** Últimas palavras deixadas em um bilhete. {n} é o nome de alguém próximo. */
export const NOTES: string[] = [
  'Não chorem perto dos painéis: a água mancha.', 'Plantem alguma coisa hoje. Amanhã já vai fazer sombra.', '{n}, a caixa de ferramentas agora é sua. O parafuso solto também.', 'Cheguei numa poeira só. Vou embora numa floresta. Fiz bom negócio.',
  'Quem achar meus óculos pode ficar com eles. Já vi o que precisava ver.', '{n}, conte aquela história direito: a rocha era deste tamanho.', 'Escolhi a árvore de flor clara. Dá para ver de longe quando alguém volta tarde.', 'Tomem conta uns dos outros. O planeta a gente já ensinou a se cuidar.',
];
/** Memórias da Terra e dos primeiros tempos, contadas à noite. {a} conta, {k} escuta. */
export const STORIES: { t: string; text: string }[] = [
  { t: 'o mar da Terra', text: '{a} contou como era o mar da Terra. {k} perguntou três vezes se a água era salgada mesmo.' }, { t: 'a chuva', text: '{a} contou da primeira chuva que viu na vida. {k} quis saber quem segurava a água lá em cima.' },
  { t: 'o trem', text: '{a} contou de um trem que atravessava montanhas. {k} passou a noite fazendo o barulho.' }, { t: 'os cachorros', text: '{a} explicou o que era um cachorro. {k} pediu um. Depois pediu dois.' },
  { t: 'as cidades acesas', text: '{a} contou de cidades com tantas luzes que apagavam as estrelas. {k} achou um desperdício de estrelas.' }, { t: 'o inverno', text: '{a} contou de um inverno em que a neve cobriu a porta. {k} planejou uma saída pela janela.' },
  { t: 'a feira', text: '{a} descreveu o cheiro de uma feira de domingo. {k} ficou com fome de coisas que nunca provou.' }, { t: 'a viagem', text: '{a} contou da viagem até aqui, e do silêncio do motor quando desligou. {k} escutou sem piscar.' },
  { t: 'a primeira noite', text: '{a} contou da primeira noite na cápsula, com o vento batendo na lata. {k} chegou mais perto.' }, { t: 'a bisavó', text: '{a} cantou uma música da própria bisavó. {k} decorou o refrão e errou todas as palavras.' },
];
/** Aparência conforme a idade: os fios brancos chegam aos poucos, e os óculos e o casaco vêm com a velhice. */
const memo = new WeakMap<Look, Map<number, Look>>();
const blend = (a: string, b: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
export function aged(look: Look, years: number): Look {
  const step = Math.floor(Math.max(0, Math.min(1, (years - LIFE.gray[0]) / (LIFE.gray[1] - LIFE.gray[0]))) * 6); if (!step) return look; let m = memo.get(look); if (!m) memo.set(look, (m = new Map())); let r = m.get(step);
  if (!r) { const n = parseInt(look.trim.slice(1), 16) + parseInt(look.skin.slice(1), 16); r = { ...look, old: step / 6, hair: blend(look.hair, '#e9e6df', Math.min(0.94, step * 0.17)), fit: look.fit ?? (step >= 4 ? { suit: 'wool', c: [2, 6, 8, 10, 7, 5][n % 6], d: 11, hat: null, h: 0 } : undefined) }; m.set(step, r); } return r;
}
