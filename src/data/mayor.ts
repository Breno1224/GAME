import type { Colonist } from '../sim/state';
import type { MultKey } from './techs';
import type { LikeId, TraitId } from './traits';

/** Prefeitura: a vila elege quem lidera, e cada jeito de liderar muda o dia a dia. */
export const MAYOR = {
  /** Adultos necessários, duração da campanha (s) e do mandato (dias), mandatos seguidos permitidos. */ min: 3, race: 170, term: 6, row: 2, slate: 3,
  /** Peso do seu apoio, em fração da vila. */ push: 0.2,
  /** Aprovação: começo, quanto anda por dia em direção ao que a vila sente, e onde a vila pede outra eleição. */ start: 58, drift: 0.9, recall: 18,
  /** Força dos bônus e das desvantagens com aprovação zero e cheia. */ up: [0.45, 1.2], down: [1.25, 0.75],
  /** Dias entre um decreto e outro; promessa cumprida ou esquecida. */ every: 2, kept: 16, broken: -14,
  /** Costume do dia: duração em segundos. */ habit: 34,
};
export type LeadId = 'build' | 'green' | 'study' | 'cozy' | 'roam' | 'thrift' | 'guard' | 'merry';
export interface LeadDef {
  id: LeadId; name: string; icon: string; c: string; say: string;
  up: Partial<Record<MultKey, number>>; down: Partial<Record<MultKey, number>>;
  /** Velocidade com que as amizades crescem, e intervalo entre as brigas. */ friend?: number; peace?: number;
  /** Os prédios recuperam um pouco sozinhos, em pontos por minuto. */ care?: number;
  pro: (TraitId | LikeId)[];
  decree: { name: string; text: string; secs: number; fx?: Partial<Record<MultKey, number>>; joy?: number; bond?: number; fix?: number; find?: boolean; plant?: number };
  /** O costume: todo dia, nesta hora, a vila para e faz isto. */ habit: { name: string; at: number; anims: Colonist['anim'][]; lead: Colonist['anim'] };
}
export const LEADS: LeadDef[] = [
  { id: 'build', name: 'Mãos à obra', icon: 'build', c: '#ffb648', say: 'Parede em pé, telhado seco e ferramenta no lugar. O resto a gente conversa depois do expediente.', up: { build: 1.25, speed: 1.08 }, down: { rest: 0.9, research: 0.94 }, pro: ['tidy', 'tinker', 'strong', 'gears', 'heights'],
    decree: { name: 'Dia de mutirão', text: 'Obras 60% mais rápidas por meio dia', secs: 240, fx: { build: 1.6 } }, habit: { name: 'Roda de tarefas', at: 0.06, anims: ['idle', 'clap', 'jump'], lead: 'talk' } },
  { id: 'green', name: 'Planeta primeiro', icon: 'leaf', c: '#7fd66a', say: 'A gente não está em cima do planeta. A gente faz parte dele. Quem discordar, plante uma árvore enquanto pensa.', up: { regen: 1.25, crop: 1.12 }, down: { speed: 0.93, gather: 0.95 }, pro: ['green', 'kind', 'flowers', 'beasts', 'rain'],
    decree: { name: 'Dia do plantio', text: 'Vinte mudas em volta da vila e natureza 50% mais rápida por meio dia', secs: 240, fx: { regen: 1.5 }, plant: 20 }, habit: { name: 'Hora da rega', at: 0.12, anims: ['plant', 'plant', 'pick'], lead: 'plant' } },
  { id: 'study', name: 'Vila que estuda', icon: 'lab', c: '#8fb4ff', say: 'Toda pergunta boba merece uma resposta inteligente. Vou manter o laboratório de luz acesa.', up: { research: 1.25, rocket: 1.1 }, down: { gather: 0.93, build: 0.95 }, pro: ['curious', 'keen', 'stars', 'stories', 'patient'],
    decree: { name: 'Noite de estudos', text: 'Pesquisa 60% mais rápida por meio dia', secs: 240, fx: { research: 1.6 } }, habit: { name: 'Leitura na praça', at: 0.56, anims: ['sit', 'inspect', 'sit'], lead: 'tell' } },
  { id: 'cozy', name: 'Vida boa', icon: 'heart', c: '#ff9bb0', say: 'Ninguém salva um planeta com sono. Quero sesta, sopa quente e menos cara feia.', up: { rest: 1.25, cold: 0.88 }, down: { speed: 0.94, build: 0.95 }, friend: 1.3, peace: 1.7, pro: ['calm', 'kind', 'shy', 'food', 'quiet'],
    decree: { name: 'Folga geral', text: 'Todo mundo descansa na hora e ganha um dia de alegria', secs: 60, joy: 1 }, habit: { name: 'Chá da tarde', at: 0.5, anims: ['sit', 'talk', 'sit'], lead: 'sit' } },
  { id: 'roam', name: 'Pé na estrada', icon: 'path', c: '#6fd0e8', say: 'Tem um planeta inteiro lá fora e a gente olhando para a mesma pedra. Botas, água e curiosidade!', up: { boat: 1.25, carry: 1.12 }, down: { crop: 0.93, rest: 0.95 }, pro: ['brave', 'nimble', 'sea', 'heights', 'snow'],
    decree: { name: 'Busca relâmpago', text: 'Batedores voltam na hora com materiais, e todos carregam 25% mais por meio dia', secs: 240, fx: { carry: 1.25 }, find: true }, habit: { name: 'Aquecimento', at: 0.05, anims: ['jump', 'wave', 'jump'], lead: 'jump' } },
  { id: 'thrift', name: 'Casa arrumada', icon: 'box', c: '#e0b27a', say: 'Contei os parafusos. Faltam três. Enquanto eu estiver aqui, não vai faltar o quarto.', up: { gather: 1.15, speed: 1.06 }, down: { regen: 0.92, research: 0.95 }, pro: ['early', 'tidy', 'strong', 'gears', 'patient'],
    decree: { name: 'Grande colheita', text: 'Coleta 60% mais rápida por meio dia', secs: 240, fx: { gather: 1.6 } }, habit: { name: 'Conferência do estoque', at: 0.08, anims: ['inspect', 'work', 'inspect'], lead: 'inspect' } },
  { id: 'guard', name: 'Vila segura', icon: 'shield', c: '#9fe0c8', say: 'Não quero assustar ninguém. Quero que, quando a sirene tocar, todo mundo já saiba para onde correr.', up: { cold: 0.9, rest: 1.08 }, down: { gather: 0.95, speed: 0.95 }, care: 2.2, pro: ['brave', 'owl', 'calm', 'patient', 'quiet'],
    decree: { name: 'Vistoria geral', text: 'Conserta 35% de todas as construções na hora', secs: 60, fix: 35 }, habit: { name: 'Treino de sirene', at: 0.1, anims: ['jump', 'clap', 'wave'], lead: 'wave' } },
  { id: 'merry', name: 'Praça cheia', icon: 'music', c: '#d79bff', say: 'Prometo música, comida na mesa e nenhuma reunião depois do pôr do sol. Está bem: quase nenhuma.', up: { rest: 1.1, carry: 1.06 }, down: { research: 0.93, gather: 0.96 }, friend: 1.6, peace: 1.3, pro: ['cheer', 'music', 'stories', 'food', 'sea'],
    decree: { name: 'Festa surpresa', text: 'Um dia de alegria e amizades mais fortes para todos', secs: 60, joy: 1, bond: 5 }, habit: { name: 'Baile do fim do dia', at: 0.6, anims: ['dance', 'dance', 'clap'], lead: 'dance' } },
];
export const LEAD = Object.fromEntries(LEADS.map((l) => [l.id, l])) as Record<LeadId, LeadDef>;

/** Promessas de campanha: todas medidas no estado real da vila. */
export type VowId = 'beds' | 'air' | 'soil' | 'water' | 'bio' | 'tech' | 'food' | 'works' | 'relics' | 'peace';
export const VOWS: Record<VowId, { name: (n: number) => string; n: number; icon: string; by: LeadId[] }> = {
  beds: { name: (n) => `Abrir mais ${n} camas`, n: 2, icon: 'bed', by: ['cozy', 'build', 'guard'] },
  air: { name: (n) => `Melhorar o ar em ${n} pontos`, n: 4, icon: 'wind', by: ['green', 'guard'] },
  soil: { name: (n) => `Melhorar o solo em ${n} pontos`, n: 4, icon: 'leaf', by: ['green', 'thrift'] },
  water: { name: (n) => `Limpar a água em ${n} pontos`, n: 4, icon: 'drop', by: ['green', 'cozy', 'roam'] },
  bio: { name: (n) => `Trazer mais vida: ${n} pontos`, n: 3, icon: 'leafy', by: ['green', 'merry'] },
  tech: { name: (n) => `Descobrir ${n} tecnologias`, n: 2, icon: 'lab', by: ['study', 'roam'] },
  food: { name: (n) => `Guardar mais ${n} de alimento`, n: 80, icon: 'food', by: ['thrift', 'merry', 'cozy'] },
  works: { name: (n) => `Terminar ${n} construções`, n: 4, icon: 'build', by: ['build', 'thrift', 'guard'] },
  relics: { name: (n) => `Levar ${n} peças ao museu`, n: 2, icon: 'museum', by: ['roam', 'study'] },
  peace: { name: (n) => `Resolver ${n} brigas`, n: 2, icon: 'heart', by: ['cozy', 'merry', 'guard'] },
};

// ------------------------------------------------------------ brigas e pazes
export const FIGHT = {
  /** Pessoas crescidas, primeiro dia, dias entre uma briga e outra, abertas ao mesmo tempo e até esfriar sozinha. */ min: 4, from: 5, every: [1.8, 3.4], max: 2, cool: 1.4,
  /** Amizade perdida no começo, ganha com uma solução justa, com uma razoável, e perdida com uma injusta ou sem resposta. */ hit: -7, fair: 16, fine: 5, unfair: -10, cold: -5,
  /** Trabalho de quem está de cara fechada. */ work: 0.93,
  /** Depois de resolver: dias de alegria. */ joy: 0.5,
};
/** `fair` é a saída justa: as duas versões dão a pista. `mid` é sempre o meio-termo. */
export interface FightDef { id: string; title: string; icon: string; a: string; b: string; fair: 'a' | 'b' | 'mid'; opts: { a: string; b: string; mid: string }; end: { a: string; b: string; mid: string } }
export const FIGHTS: FightDef[] = [
  { id: 'mug', title: 'A caneca trocada', icon: 'drop', a: 'É a minha caneca. Tem um lascado do lado esquerdo e eu sei exatamente quando aconteceu.', b: 'Peguei sem olhar. Achei que caneca de prateleira fosse de todo mundo. Devolvo agora, se quiserem.', fair: 'a', opts: { a: 'A caneca tem dono. Devolva', b: 'Prateleira comum é comum', mid: 'Pintar o nome em cada caneca' }, end: { a: 'A caneca voltou, lavada, com chá dentro.', b: 'A caneca continuou na prateleira. O silêncio também.', mid: 'Agora todas têm nome. Uma delas diz “não é sua”.' } },
  { id: 'snore', title: 'O ronco da madrugada', icon: 'moon', a: 'São três noites sem dormir. Três. Eu conto os roncos no lugar de carneirinhos.', b: 'Eu também não durmo direito! Acordo com alguém me cutucando a cada dez minutos.', fair: 'mid', opts: { a: 'Quem ronca dorme no depósito', b: 'Pare de cutucar e pronto', mid: 'Trocar as camas de lugar' }, end: { a: 'O depósito é frio. A desculpa de manhã também foi.', b: 'Ninguém cutucou. Ninguém dormiu.', mid: 'Cama junto à parede, travesseiro alto. Os dois acordaram tarde pela primeira vez.' } },
  { id: 'tool', title: 'A chave que sumiu', icon: 'wrench', a: 'Emprestei a chave de boca ontem. Hoje ninguém sabe dela. Eu não estou acusando, estou perguntando alto.', b: 'Devolvi no lugar certo, na caixa azul, segunda gaveta. Pode olhar. Eu espero.', fair: 'b', opts: { a: 'Quem pegou por último paga', b: 'Abrir a segunda gaveta', mid: 'Fazer uma chave nova' }, end: { a: 'Pagou com três parafusos e um olhar comprido.', b: 'Estava lá, na segunda gaveta. Seguiu-se um pedido de desculpas bem baixinho.', mid: 'Agora há duas chaves e a mesma dúvida.' } },
  { id: 'song', title: 'A mesma música', icon: 'music', a: 'A mesma música. Oito vezes. Eu já sei a letra, e ela não tem letra.', b: 'Eu canto quando estou com saudade de casa. Não percebi que era tão alto.', fair: 'mid', opts: { a: 'Nada de cantar no trabalho', b: 'Deixe a pessoa cantar', mid: 'Ensinar uma música nova, a dois' }, end: { a: 'O silêncio durou o dia inteiro. Ninguém gostou.', b: 'Nona vez. Décima. A porta bateu.', mid: 'Hoje cantaram outra, em duas vozes. Desafinado, mas em duas vozes.' } },
  { id: 'row', title: 'A fileira pisada', icon: 'leaf', a: 'Pisaram na minha fileira de mudas. Eu tinha posto uma cordinha! Com um lacinho!', b: 'Eu estava correndo para buscar a maca. Vi a cordinha tarde demais. Sinto muito mesmo.', fair: 'b', opts: { a: 'Quem pisou replanta sozinho', b: 'Era uma emergência', mid: 'Trocar a cordinha por uma cerca' }, end: { a: 'Replantou tudo, sem dizer uma palavra.', b: 'Replantaram a fileira a quatro mãos. O lacinho agora é vermelho.', mid: 'A cerca ficou bonita. Ninguém falou da maca.' } },
  { id: 'credit', title: 'De quem foi a ideia', icon: 'star', a: 'Contaram a ideia do filtro na roda como se fosse deles. Fui eu que desenhei, tenho até o papel.', b: 'Eu disse “tivemos uma ideia”. Tivemos! Está bem: o desenho não era meu.', fair: 'a', opts: { a: 'Contar de novo, com o nome certo', b: 'Uma ideia é de todo mundo', mid: 'Batizar o filtro com os dois nomes' }, end: { a: 'Na roda seguinte, o nome certo foi dito duas vezes. Teve palmas.', b: 'O papel foi rasgado em quatro.', mid: 'O filtro ganhou um nome comprido. Metade dele incomoda alguém.' } },
  { id: 'shift', title: 'O turno da noite', icon: 'moon', a: 'Fiquei com o turno da noite quatro vezes seguidas. Quatro! Tem gente que nunca viu a lua.', b: 'Eu troco. Só achei que alguém gostasse da noite, porque nunca reclamou até hoje.', fair: 'mid', opts: { a: 'A outra pessoa faz as próximas quatro', b: 'Quem gosta da noite continua', mid: 'Fazer uma escala na parede' }, end: { a: 'Trocou o dono da olheira.', b: 'Quinta noite seguida. A porta da caldeira fechou com força.', mid: 'A escala tem cores. As noites agora se dividem, e a lua também.' } },
  { id: 'dog', title: 'O bicho na cozinha', icon: 'legend', a: 'Tem um bicho dormindo no saco de farinha. Bicho de pena. E alguém deu nome para ele!', b: 'Estava com a asa machucada. É só até sarar. E o nome é Almofada.', fair: 'b', opts: { a: 'Bicho fora da cozinha, hoje', b: 'Almofada fica até sarar', mid: 'Uma caixa perto do fogão' }, end: { a: 'Almofada foi embora mancando. Ninguém jantou direito.', b: 'Três dias depois, Almofada voou. Quem reclamava foi quem abriu a janela.', mid: 'Almofada não entrou na caixa. Entrou no outro saco de farinha.' } },
  { id: 'map', title: 'Esquerda ou direita', icon: 'map', a: 'Eu disse esquerda. Andamos quatro horas para a direita. Achamos o mesmo pedregulho três vezes.', b: 'O mapa estava de cabeça para baixo. O pedregulho era bonito, pelo menos.', fair: 'a', opts: { a: 'Da próxima vez, ouvir quem lê o mapa', b: 'Perder-se faz parte', mid: 'Batizar o pedregulho' }, end: { a: 'Quem errou o caminho desenhou uma seta enorme no mapa. Para cima.', b: 'Da próxima vez vão separados.', mid: 'O Pedregulho Três Vezes está no mapa. De cabeça para baixo.' } },
  { id: 'joke', title: 'A piada que não teve graça', icon: 'smile', a: 'Fizeram uma piada com o meu sotaque na frente de todo mundo. Todo mundo riu. Eu não.', b: 'Foi sem pensar. Quando vi a cara, a piada já tinha saído. Queria poder engolir de volta.', fair: 'a', opts: { a: 'Pedir desculpas na frente de todos', b: 'Era só uma piada', mid: 'Fingir que não aconteceu' }, end: { a: 'Foi na roda, em voz alta e com a mão tremendo. O abraço veio no meio da frase.', b: 'Ninguém riu desta vez.', mid: 'Fingiram muito bem. Foi pior.' } },
  { id: 'water', title: 'O banho mais comprido', icon: 'drop', a: 'Quinze minutos de banho! Eu fiquei com o balde. O balde, entende?', b: 'Passei o dia limpando a fossa. O dia. Quinze minutos foi pouco.', fair: 'b', opts: { a: 'Cinco minutos para todos', b: 'Quem limpou a fossa merece', mid: 'Dobrar a caixa de água' }, end: { a: 'Cinco minutos não bastaram. O cheiro votou contra.', b: 'O balde virou presente, com sabonete e um pedido de desculpas dentro.', mid: 'Mais água, a mesma fila.' } },
  { id: 'tree', title: 'A sombra da árvore', icon: 'tree', a: 'Quero cortar aquele galho. Ele faz sombra na minha janela desde que cresceu.', b: 'Plantei aquela árvore no dia em que cheguei. O galho é a parte que mais cresceu.', fair: 'mid', opts: { a: 'Cortar o galho', b: 'Ninguém toca na árvore', mid: 'Amarrar o galho para o outro lado' }, end: { a: 'O galho virou lenha. A lenha não esquentou ninguém.', b: 'A janela ganhou uma cortina, fechada.', mid: 'Com uma corda e paciência, o galho mudou de ideia. Agora há sol na janela e um balanço.' } },
];
export const FIGHT_OF = Object.fromEntries(FIGHTS.map((f) => [f.id, f])) as Record<string, FightDef>;
