import type { CampaignId, Line } from './campaigns/types';
import type { Bag } from './resources';
import type { MultKey } from './techs';

export type LegendId = 'turtle' | 'stag' | 'lion' | 'fox' | 'whale' | 'bird';
export type Realm = 'land' | 'sea' | 'sky';
export interface LegendDef {
  id: LegendId; name: string; title: string; realm: Realm; only?: CampaignId;
  /** O que o planeta precisa ter para ela aparecer, em palavras e em números. */
  need: string; rest: number; hydro?: number; veg?: number;
  desc: string; seen: Line[]; greet: Line[];
  /** Presente do encontro: algo para a despensa e um ritmo melhor por alguns minutos. */
  gift: { bag?: Bag; k: MultKey; v: number; text: string };
  /** Frases de cada degrau de confiança. */
  bond: [string, string, string];
  color: string;
}
/** Segundos que a bênção dura e intervalo entre dois encontros. */
export const BLESS = 480, AGAIN = 420;
/** Alcance do rastro de vida, quantas pegadas ficam e a distância entre elas. */
export const TRAIL = { r: 8, max: 16, step: 15 };
export const BOND_NAMES = ['Desconfiada', 'Curiosa', 'Amiga', 'Companheira'];

export const LEGENDS: LegendDef[] = [
  { id: 'turtle', name: 'Dona Serra', title: 'a tartaruga que carrega um bosque', realm: 'land', only: 'eden', rest: 0.52, veg: 26, need: 'Planeta 52% restaurado e vegetação em 26%', color: '#8fd070',
    desc: 'Todo mundo achava que era um morro. Um dia o morro levantou, olhou em volta com calma e saiu andando, com as árvores nas costas. Onde ela pisa, nasce flor.',
    seen: [{ who: 'iris', text: 'Atenção: uma colina mudou de lugar. Repito: uma colina mudou de lugar.' }, { who: 'maya', text: 'Não é colina, ÍRIS. Está olhando para a gente. Ninguém corre. Ela tem cara de quem já esperou bastante.' }],
    greet: [{ who: 'maya', text: 'Ela abaixou a cabeça até o chão para ficar da minha altura. Eu só consegui dizer "bom dia".' }],
    gift: { bag: { seeds: 24, compost: 12, wood: 16 }, k: 'regen', v: 1.35, text: 'A natureza se regenera 35% mais rápido' },
    bond: ['Fecha um olho quando alguém chega perto. O outro fica de vigia.', 'Diminui o passo ao passar pela vila, para dar tempo de acenar.', 'Dorme virada para a colônia. Os pássaros do bosque dela já conhecem todo mundo pelo nome.'] },
  { id: 'stag', name: 'Galhada-de-Luz', title: 'o cervo que floresce', realm: 'land', only: 'nexus', rest: 0.52, veg: 26, need: 'Planeta 52% restaurado e vegetação em 26%', color: '#a9e6ff',
    desc: 'Um cervo branco do tamanho de uma casa. Na galhada crescem ramos de verdade, e nos ramos se acendem flores. Atravessa as trincheiras sem pressa, e elas param de parecer trincheiras.',
    seen: [{ who: 'alex', text: 'Tem luz andando no campo velho. Não é lanterna. Lanterna não tem quatro patas.' }, { who: 'iris', text: 'Nos dois exércitos havia a mesma lenda: ele só volta quando ninguém mais aponta nada para ninguém.' }],
    greet: [{ who: 'alex', text: 'Encostou o focinho na minha mão. Uma flor da galhada caiu aberta aqui na palma e continua acesa.' }],
    gift: { bag: { fiber: 20, seeds: 16 }, k: 'rest', v: 1.4, text: 'Doentes curados e descanso 40% mais rápido' },
    bond: ['Observa de longe, com uma pata no ar.', 'Já se aproxima sozinho quando ouve crianças rindo.', 'Fica de guarda à noite, na beira da vila. Ninguém pediu. Ninguém dorme mal desde então.'] },
  { id: 'lion', name: 'Juba-de-Sol', title: 'o leão de pétalas douradas', realm: 'land', only: 'helios', rest: 0.52, veg: 18, need: 'Planeta 52% restaurado e vegetação em 18%', color: '#ffc95a',
    desc: 'A juba parece fogo, mas é feita de pétalas compridas que se abrem com o sol e brilham a noite inteira com a luz guardada. Ronrona tão grave que os copos tremem na mesa.',
    seen: [{ who: 'maya', text: 'O sol nasceu do lado errado. Espera. O sol está andando. O sol tem patas.' }, { who: 'iris', text: 'Leitura térmica: morno e agradável. Intenção provável: tirar uma soneca.' }],
    greet: [{ who: 'maya', text: 'Encostei a testa na dele. É quente como parede em fim de tarde.' }],
    gift: { bag: { crystal: 4, glass: 8 }, k: 'speed', v: 1.25, text: 'Máquinas 25% mais rápidas' },
    bond: ['Boceja quando vê gente. É um bocejo muito impressionante.', 'Deita perto dos painéis solares. Eles agradecem.', 'As crianças trançam as pétalas. Ele finge que não percebe.'] },
  { id: 'fox', name: 'Cauda-de-Aurora', title: 'a raposa das nove caudas de luz', realm: 'land', only: 'boreas', rest: 0.52, veg: 18, need: 'Planeta 52% restaurado e vegetação em 18%', color: '#8dffd6',
    desc: 'Branca como neve recém-caída, com nove caudas que são pedaços de aurora boreal. Onde ela deita, o gelo derrete em forma de raposa.',
    seen: [{ who: 'alex', text: 'A aurora desceu. Está ali, sentada no monte, lambendo a pata.' }, { who: 'iris', text: 'Os registros infantis de Boreas citam "a raposa que segura o inverno pelas caudas até ele cansar". Estava arquivado como ficção.' }],
    greet: [{ who: 'alex', text: 'Ela deu uma volta em mim e o frio foi embora. Só foi embora. Não sei explicar no relatório.' }],
    gift: { bag: { fiber: 16, coal: 16 }, k: 'gather', v: 1.3, text: 'Coleta 30% mais rápida e gelo derretido em volta' },
    bond: ['Some atrás de um floco de neve se alguém respira alto.', 'Deixa pegadas mornas até a porta das casas.', 'Enrola as nove caudas em volta da vila nas noites mais frias.'] },
  { id: 'whale', name: 'Velha Maré', title: 'a baleia que canta', realm: 'sea', rest: 0.6, hydro: 30, need: 'Planeta 60% restaurado, hidrosfera em 30% e mar fundo por perto', color: '#6fd6ff',
    desc: 'Dormiu enterrada no fundo do mar seco, guardando a última água dentro de si. Tem constelações na pele. Quando salta, os barcos balançam de alegria.',
    seen: [{ who: 'maya', text: 'O mar acabou de respirar. Olha ali! Aquilo é uma cauda!' }, { who: 'iris', text: 'O canto dela tem dezenove minutos e nunca se repete. Pausei tudo o que não é essencial para escutar.' }],
    greet: [{ who: 'maya', text: 'Pus a mão na água e o canto subiu pelo braço. Ela conhece uma música de quando aqui tinha gente. Agora tem de novo.' }],
    gift: { bag: { food: 30, water: 20 }, k: 'crop', v: 1.3, text: 'Colheitas 30% maiores e água mais limpa' },
    bond: ['Um olho enorme na superfície, por três segundos.', 'Acompanha os barcos até a boca do porto.', 'Canta mais baixo quando tem criança dormindo.'] },
  { id: 'bird', name: 'Arrebol', title: 'a ave do entardecer', realm: 'sky', rest: 0.7, veg: 30, need: 'Planeta 70% restaurado e vegetação em 30%', color: '#ff9d6b',
    desc: 'As penas da cauda têm vinte metros e todas as cores do fim de tarde. Dizem que o planeta só fica pronto quando ela aprova o céu.',
    seen: [{ who: 'alex', text: 'Aquilo não é nuvem. Nuvem não faz curva.' }, { who: 'iris', text: 'Envergadura maior que a da nossa nave. Trajetória: sem pressa nenhuma. Sugestão: olhar.' }],
    greet: [{ who: 'alex', text: 'Pousou na minha frente, abriu a cauda e o dia ficou mais comprido. A ÍRIS confirma: quatro minutos.' }],
    gift: { bag: { seeds: 30 }, k: 'research', v: 1.3, text: 'Pesquisas 30% mais rápidas e um pedaço do mapa revelado' },
    bond: ['Passa alto e confere tudo com um olho só.', 'Baixa a volta dela até quase tocar os telhados.', 'Deixou uma pena na janela de cada casa. Contaram. Não falta nenhuma.'] },
];
export const LEGEND = Object.fromEntries(LEGENDS.map((l) => [l.id, l])) as Record<LegendId, LegendDef>;
