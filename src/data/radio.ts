import type { CampaignId } from './campaigns/types';
import type { Bag } from './resources';

export interface Chapter { title: string; text: string[]; /** Achado do capítulo: algo para a despensa, com a frase que conta de onde veio. */ gain?: Bag; note?: string }
export interface StoryDef { name: string; who: string; freq: number; intro: string; parts: Chapter[]; end: string }
/** Faixa do botão de sintonia e quanto o sinal se espalha em volta da frequência certa. */
export const DIAL = { min: 87, max: 108, width: 0.55 };
/** Segundos de sinal limpo para ouvir um capítulo e para pegar um recado. */
export const LISTEN = { part: 2.4, tip: 1.6, lull: 240 };

export const STORIES: Record<CampaignId, StoryDef> = {
  eden: {
    name: 'A Voz do Farol', who: 'Nara', freq: 96.3, intro: 'Uma mulher fala devagar, com o mar ao fundo. A gravação tem mais de cem anos e dá a volta no planeta todas as noites.', end: 'A frequência 96,3 agora repete a mensagem de vocês.',
    parts: [
      { title: 'Alguém aí?', text: ['Aqui é Nara, do Farol Nove. São nove da noite e o mar baixou mais um metro hoje.', 'Meu irmão Bento saiu de barco para buscar água boa. Combinamos que eu falaria no rádio todas as noites, para ele saber para que lado fica a casa.', 'Então é isso. A casa fica para cá, Bento.'] },
      { title: 'Latas', text: ['Plantei feijão em latas de tinta. Catorze latas. Nasceram três, e uma eu pisei sem querer.', 'Pedi desculpa em voz alta. Quando a gente fica sozinha, descobre que é muito educada.', 'Se alguém precisar de sementes: enterrei um pote debaixo da terceira pedra branca. Bento sabe qual é.'], gain: { seeds: 14 }, note: 'A equipe achou uma pedra branca. O pote ainda estava lá.' },
      { title: 'O barulho', text: ['Hoje ouvi um barulho no rádio. Durou quatro segundos. Pode ter sido estática.', 'Mas estática não assobia. E o Bento assobia quando está com medo, sempre a mesma música, sempre errando a mesma nota.', 'Eu assobiei de volta. Errei a nota de propósito.'] },
      { title: 'A conta da lâmpada', text: ['A lâmpada do farol gasta dezoito baterias por semana e eu tenho onze.', 'Fiz a conta três vezes. Depois desmontei a geladeira, o ventilador e a campainha. A campainha doeu um pouco.', 'Agora tenho trinta. A lâmpada fica acesa. Quem precisa de campainha quando a visita vem do mar?'], gain: { battery: 4, copper: 10 }, note: 'Seguindo a descrição, a equipe achou o resto da oficina dela.' },
      { title: 'Outra voz', text: ['"Nara? Aqui é o Bento. O barco secou, mas eu não. Estou a pé."', '"Achei gente. São nove pessoas e uma cabra. A cabra manda em todo mundo."', '"Continua falando. De dia eu ando para o lado do sol. De noite eu ando para o lado da tua voz."'] },
      { title: 'Nove e a cabra', text: ['Dá para ver uma fila de lanternas na praia. Contei nove. A décima é baixinha e não para quieta: deve ser a cabra com uma lanterna no pescoço.', 'Bento está na frente. Está assobiando.', 'Vou desligar o rádio por alguns minutos. Tenho um portão para abrir.'] },
      { title: 'Para quem vier depois', text: ['Aqui é Nara, do Farol Nove. Somos onze agora, com a cabra, e cabemos todos.', 'Deixei esta gravação ligada à placa solar. Ela vai repetir enquanto houver sol. Se você está ouvindo, então ainda há.', 'Não sei quem você é. Mas acende uma luz aí, por favor. De noite, alguém pode estar andando para o lado dela.'], gain: { glass: 10, crystal: 4 }, note: 'Naquela noite, ninguém apagou as luzes da vila.' },
    ],
  },
  nexus: {
    name: 'Cozinha da Meia-Noite', who: 'Dália', freq: 101.7, intro: 'Um programa de receitas que nunca saiu do ar. Durante a guerra, quem sabia ouvir entendia outra coisa.', end: 'Na frequência 101,7 toca a lista de convidados. O nome de vocês entrou no fim.',
    parts: [
      { title: 'Sopa de pedra', text: ['Boa noite, ouvintes. Aqui é Dália, e hoje vamos fazer sopa de pedra.', 'Pegue uma pedra lisa. Caminhe dois quilômetros para o norte com ela no bolso. Se ninguém atirar, ponha água para ferver.', 'O segredo da sopa, queridos, é chegar vivo na cozinha.'] },
      { title: 'Pão dos dois lados', text: ['Ingredientes: farinha de um lado do rio, fermento do outro. Ninguém tem os dois. Azar da guerra.', 'Deixe a farinha na ponte quebrada às onze. Deixe o fermento na ponte quebrada às onze e dez. Não olhe para trás.', 'Às seis da manhã haverá pão. Metade para cada lado. A migalha é minha.'], gain: { food: 16 }, note: 'Debaixo da ponte havia uma caixa de latas, ainda fechada.' },
      { title: 'Carta de ouvinte', text: ['O ouvinte K. pergunta se pode servir a um amigo que usa uniforme diferente. Querido K., tire o uniforme e veja se ainda sobra diferença.', 'Se sobrar, ponha mais sal.', 'O ouvinte K. deve ir à receita de número doze, página do poço. Leve cobertores.'] },
      { title: 'Fogo baixo', text: ['Hoje a cozinha tremeu. Caiu reboco dentro do arroz. Chamamos de arroz crocante.', 'Temos quarenta e uma pessoas no porão. Os da esquerda chegaram com medo dos da direita. Depois da louça, ninguém lembrava quem era de onde.', 'Fogo baixo, ouvintes. Tudo o que presta demora.'], gain: { coal: 14, plates: 8 }, note: 'O porão existe. O fogão também, e o carvão ao lado dele.' },
      { title: 'O General', text: ['Um general ligou para o programa. Achei que era o fim.', 'Ele perguntou como se faz o bolo de laranja que a mãe dele fazia. Falei para ele largar o que estivesse fazendo e bater os ovos.', 'Ouvi os ovos sendo batidos. Durante vinte minutos, nada foi bombardeado naquele setor.'] },
      { title: 'Última receita', text: ['As antenas estão caindo. Esta pode ser a última receita, então anotem direito.', 'Pegue tudo o que sobrou. Tudo mesmo. Ponha em uma panela só. Chame quem estiver perto, sem perguntar o nome.', 'Tempo de preparo: o que for preciso. Rendimento: todo mundo.'] },
      { title: 'A mesa', text: ['Boa noite. Aqui é a Dália, bem mais velha. A guerra acabou por falta de quem quisesse continuar.', 'Pus uma mesa comprida onde era a trincheira. Tem sempre um prato a mais. Quem senta nele lava a louça, é a regra.', 'Se a minha voz ainda está no ar, a mesa também está. Venham com fome.'], gain: { food: 30, planks: 12 }, note: 'Alguém da equipe pôs um prato a mais no jantar. Ninguém comentou. Ninguém tirou.' },
    ],
  },
  helios: {
    name: 'O Colecionador de Sombras', who: 'Ivo', freq: 92.1, intro: 'Um menino de dez anos, um gravador e o último verão antes de o escudo cair. A voz engrossa de um capítulo para outro.', end: 'A frequência 92,1 ficou em silêncio. É um silêncio bom, de fim de tarde.',
    parts: [
      { title: 'Sombra número um', text: ['Oi. Eu sou o Ivo e coleciono sombras. Hoje guardei a do poste da minha rua, ao meio-dia. Ela é bem pequena.', 'Meu avô diz que cada sombra é um pedaço de sol que alguém segurou por você.', 'Vou gravar todas. A professora falou que daqui a pouco não vai mais dar para ficar no sol.'] },
      { title: 'A sombra do caminhão', text: ['Meu pai dirige um caminhão de gelo. A sombra dele é a maior da coleção, e é geladinha.', 'Hoje ele deixou eu ir junto. Paramos no quilômetro quarenta para dar água a um cachorro que não era de ninguém.', 'Agora ele é nosso. O nome é Quarenta.'], gain: { water: 20, plates: 6 }, note: 'No quilômetro quarenta havia um tanque enterrado. E uma tigela.' },
      { title: 'Aviso', text: ['Tocou a sirene. Disseram que o céu ia ficar bonito e que ninguém podia olhar.', 'Eu olhei um pouquinho. Era verde e roxo e parecia uma cortina.', 'A sombra do Quarenta ficou com duas cores. Essa vale por duas.'] },
      { title: 'Embaixo', text: ['Agora a gente mora embaixo da terra. Aqui não tem sombra direito, só tem escuro.', 'A diferença é que sombra tem borda. O vô explicou.', 'Eu mostro a coleção para as crianças pequenas. Ponho a mão na frente da lanterna e faço o poste, o caminhão, o cachorro. Elas nunca viram um poste.'], gain: { electronics: 6, aluminum: 10 }, note: 'O abrigo do Ivo ainda tinha lanternas na parede, uma por criança.' },
      { title: 'Dezesseis anos', text: ['Oi. É o Ivo. Faz tempo que não gravo. O Quarenta morreu dormindo, bem velhinho, encostado em mim.', 'Guardei a sombra dele hoje, com a lanterna, na parede do quarto. Não faz diferença que ele já não estava ali. A parede lembra.', 'Estou estudando campo magnético. Alguém tem que segurar esse sol.'] },
      { title: 'A conta', text: ['Doutor Ivo falando, se é que isso ainda vale. Terminei a conta. O escudo pode voltar. Precisa de uns cento e vinte anos e de gente com muita paciência.', 'Eu tenho cinquenta e um. Não vou ver.', 'Então mandei a conta para o laboratório, assinei embaixo e fui ensinar as crianças a fazer coelho com a mão.'] },
      { title: 'Meio-dia', text: ['Este recado é para você, que está ouvindo depois.', 'Se o escudo voltou, espera o meio-dia e sai. Olha para o chão, do lado dos seus pés. Está vendo? É pequena, mas tem borda.', 'Essa é a última da coleção. Fica com ela. Cuida bem.'], gain: { crystal: 6, electronics: 8 }, note: 'No dia seguinte, ao meio-dia, a colônia inteira saiu para olhar o chão.' },
    ],
  },
  boreas: {
    name: 'O Trem das Seis', who: 'Condutora Alba', freq: 104.5, intro: 'O sistema de som de um trem que não circula há mais de um século. Mesmo assim, ele continua anunciando as estações.', end: 'O anúncio da frequência 104,5 mudou. Agora ele diz: "Estação terminal. Bem-vindos."',
    parts: [
      { title: 'Estação Degrau', text: ['Atenção, passageiros. Aqui é Alba, sua condutora. São seis horas e lá fora faz menos quarenta e quatro. Aqui dentro faz dezenove.', 'Próxima parada: Degrau. Desembarque pelo lado esquerdo.', 'Desceu uma senhora com um violoncelo. Ela disse que ia tocar para as árvores não dormirem.'] },
      { title: 'Estação Lanternas', text: ['Próxima parada: Lanternas. Quem for descer, por favor, leve um pouco do chá.', 'Desceram três estudantes. Foram contar quantas janelas ainda acendem na cidade. Prometeram me dizer o número.', 'Deixei combustível no depósito da plataforma, para o caso de o próximo trem precisar.'], gain: { coal: 18, wood: 12 }, note: 'O depósito da plataforma estava debaixo de dois metros de neve, cheio.' },
      { title: 'Parada não prevista', text: ['Atenção, passageiros. Paramos no meio da linha. Não é defeito.', 'Tem uma raposa branca sentada no trilho. Já buzinei. Ela olhou para o trem como quem olha para uma visita que chegou cedo.', 'Vamos esperar. O horário é das seis. Não diz de que dia.'] },
      { title: 'Estação Duzentas Janelas', text: ['Os estudantes voltaram a embarcar. São duzentas e doze janelas acesas. Na semana passada eram duzentas e onze.', 'Alguém acendeu uma. Mudei o nome da estação em homenagem.', 'O violoncelo da senhora já se ouve daqui. As árvores estão acordadas.'], gain: { glass: 12, fiber: 14 }, note: 'Uma das janelas ainda tinha uma manta dobrada no parapeito.' },
      { title: 'Vagão três', text: ['O aquecimento do vagão dois parou. Todos para o vagão três, por favor.', 'Estamos apertados. Uma criança dormiu no colo de um senhor que ela não conhece. Ele está há duas horas sem mexer o braço.', 'Perguntei se queria ajuda. Ele disse que nunca esteve tão bem acomodado.'] },
      { title: 'Fim da linha', text: ['O trilho acabou no gelo. Desliguei a caldeira e ninguém reclamou.', 'Vamos a pé até o Dormitório. Contei todo mundo duas vezes: trinta e quatro. Conferi embaixo dos bancos. Trinta e quatro.', 'Vou deixar o som ligado. Um trem sem anúncio é só uma caixa fria.'] },
      { title: 'Próxima parada', text: ['Atenção, passageiros. Aqui é Alba. Se alguém embarcou depois de nós, preciso avisar o nome da próxima estação, e eu não sei qual é.', 'Fica perto de onde vocês estão. Tem luz na janela. Se não tiver placa, façam uma.', 'Foi um prazer conduzir vocês. Cuidado com o vão entre o trem e a plataforma. Podem descer. Já é primavera.'], gain: { seeds: 20, food: 20 }, note: 'Alguém pregou uma placa na entrada da vila. Diz só: "Estação".' },
    ],
  },
};
/** Outras vozes da noite, iguais em todos os planetas. */
export const TIP_STATION = { name: 'Boletim da Madrugada', freq: 89.4, desc: 'Previsão do tempo por alguém que claramente está de pantufas.' };
export const MAP_STATION = { name: 'Estação dos Números', freq: 98.9, desc: 'Uma voz lê coordenadas. Uma vez por noite, elas mostram um pedaço do mapa.' };
export const SONG_STATION = { name: 'Rádio Concha', freq: 106.8, desc: 'Música para dormir. Quem descansa ouvindo se recupera 15% mais rápido.' };
