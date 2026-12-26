import type { CampaignId, Who } from './campaigns/types';
import type { Bag, ResId } from './resources';
import type { Look } from './people';

/** Comércio entre as quatro colônias: tudo se compra e se vende em créditos, e tudo viaja de cargueiro. */
export const TRADE = {
  start: 60,
  /** Segundos com a antena ligada para achar um sinal sozinha; pelo Observatório é na hora. */
  scan: 260,
  /** Viagem de ida (na fila de pouso) e tempo no chão carregando. */
  trip: [46, 74], stay: 16, ships: 2, kg: [40, 60, 90],
  /** O que cada compra e venda mexe no preço, por unidade, e quanto ele volta ao normal por dia. */
  push: 0.012, ease: 0.5, limit: [0.6, 1.7],
  /** Quem vende cobra um pouco mais; quem compra paga um pouco menos. */
  ask: 1.18, bid: 0.92, want: 1.25,
  /** Amizade por crédito negociado e por pedido atendido; faixas que mudam o trato. */
  rep: { perCr: 0.05, help: 14, miss: 0, max: 100 }, tiers: [0, 25, 60],
  off: [1, 0.94, 0.86],
  /** Pedidos de ajuda: intervalo e prazo, em segundos. */
  help: { every: [420, 760], time: 720, pay: 1.5 },
  /** Estoque que cada colônia repõe por dia, em créditos por item. */
  stock: 70,
};
export const TIER_NAMES = ['Conhecidos', 'Amigos', 'Aliados'];

/** Valor de referência de cada recurso, em créditos. Quem não está aqui não se negocia. */
export const VALUE: Partial<Record<ResId, number>> = {
  wood: 1, stone: 1, sand: 1, soil: 1, fiber: 1.2, seeds: 1.6, rawWater: 0.6, water: 1.2, food: 2, honey: 6,
  iron: 1.6, copper: 1.8, aluminum: 2, silicon: 2.2, coal: 1.6, crystal: 14,
  planks: 2.6, bricks: 3, plates: 4.2, glass: 4, parts: 6, pipes: 5, electronics: 8, battery: 12,
  polymer: 10, alloy: 15, solarcell: 16, magnet: 22, filter: 14, compost: 3, core: 120, selenite: 26, stardust: 40, iridium: 32,
};

export interface ContactDef {
  id: CampaignId; key: Who; who: string; role: string; about: string; look: Look; color: string;
  /** O que vende e o que mais precisa (paga melhor). */
  sells: ResId[]; wants: ResId[];
  hello: string[]; idle: string[]; thanks: string[]; ally: string;
  /** Presente que chega quando a amizade vira aliança. */
  gift: { bag: Bag; relic: string; text: string };
  /** Falas quando você também cuida daquele planeta em outro salvamento. */
  linked: string; saved: string;
}
/** Quem atende do outro lado. */
export const CONTACTS: Record<CampaignId, ContactDef> = {
  eden: {
    id: 'eden', key: 'jacira', who: 'Jacira', role: 'Horta comunitária de EDEN-01', about: 'Fala com as plantas pelo rádio. Às vezes esquece de desligar e a gente ouve.', color: '#7cc95a',
    look: { skin: '#a9683f', hair: '#2a2320', style: 'braid', trim: '#7cc95a', eyes: '#3a2415' },
    sells: ['seeds', 'food', 'fiber', 'wood', 'compost', 'honey'], wants: ['glass', 'pipes', 'parts', 'battery', 'selenite'],
    hello: ['Alô? Alô! Espera, vou baixar o regador. Vocês são de verdade?', 'Aqui é a Jacira, de EDEN-01. A gente planta. Se precisarem de semente, eu tenho mais do que juízo.'],
    idle: ['Hoje um pepino nasceu torto. Demos nome.', 'O segredo da abóbora é ignorar a abóbora.', 'Choveu. Fiquei do lado de fora de propósito.', 'Mandei um bilhete dentro do saco de sementes. Lê antes de plantar.'],
    thanks: ['Chegou! A horta inteira agradece, e olha que ela é exigente.', 'Vocês salvaram uma estufa e o meu sono.'],
    ally: 'Vocês já são de casa. Se um dia aparecerem, a porta é a verde. As outras também são verdes, mas vocês vão saber.',
    gift: { bag: { seeds: 30, honey: 8, food: 20 }, relic: 'w_eden', text: 'Uma caixa com sementes, mel e um vaso embrulhado em jornal.' },
    linked: 'Espera, EDEN-01? Então são vocês que mandam a outra equipe para cá! Aqui já somos {pop}, com {rest}% do planeta de volta.', saved: 'EDEN-01 inteiro verde, e foi a equipe de vocês. Vou cobrar mais barato e ainda vou me sentir mal.',
  },
  nexus: {
    id: 'nexus', key: 'baltazar', who: 'Baltazar', role: 'Oficina de sucata de NEXUS-07', about: 'Desmonta tanques de guerra e vende como cafeteira. A cafeteira ainda anda.', color: '#b79bff',
    look: { skin: '#d8a27a', hair: '#8a8a88', style: 'buzz', trim: '#b79bff', eyes: '#356a8a' },
    sells: ['parts', 'plates', 'electronics', 'battery', 'alloy', 'magnet'], wants: ['food', 'seeds', 'filter', 'water', 'honey'],
    hello: ['Identifique-se! Brincadeira. A guerra acabou, eu é que ainda falo assim.', 'Baltazar, NEXUS-07. Transformo arma em coisa útil. Tenho um tanque virando cafeteira bem agora.'],
    idle: ['Achei um míssil que era só um vaso. Ficou ótimo na janela.', 'Parafuso não tem lado. Já reparou?', 'Se fizer barulho de relógio, não é da minha oficina.', 'Troquei vinte capacetes por vinte panelas. São os mesmos vinte.'],
    thanks: ['Recebido. A oficina hoje para uma hora mais cedo, por ordem minha.', 'Isso aqui valeu mais que qualquer medalha. E eu tenho uma gaveta delas.'],
    ally: 'Pus o nome de vocês na porta da oficina, embaixo do meu. É a parte que pega sol.',
    gift: { bag: { alloy: 14, magnet: 6, battery: 8 }, relic: 'w_nexus', text: 'Ligas, bobinas e uma coisa enrolada em flanela, com um bilhete: "não aperte o botão".' },
    linked: 'NEXUS-07 com {pop} pessoas e {rest}% recuperado. Está no meu mural. Está no mural de todo mundo.', saved: 'Vocês fecharam a conta desta guerra. Para vocês, preço de família.',
  },
  helios: {
    id: 'helios', key: 'sefa', who: 'Doutora Sefa', role: 'Mina de cristais de HELIOS-09', about: 'Mede tudo, inclusive silêncios. O mais longo durou onze segundos e foi seu.', color: '#ffb648',
    look: { skin: '#6a4430', hair: '#ece7dc', style: 'bun', trim: '#ffb648', eyes: '#6a4a24' },
    sells: ['crystal', 'silicon', 'glass', 'solarcell', 'sand', 'aluminum'], wants: ['water', 'fiber', 'wood', 'polymer', 'food'],
    hello: ['Sinal confirmado às cinco e onze. Alguém anote: temos vizinhos.', 'Sefa, HELIOS-09. Temos cristais e sol de sobra. O que falta aqui é sombra, água e conversa.'],
    idle: ['Hoje o ar pesou dois gramas a mais. Fizemos bolo.', 'Aqui o cristal canta quando esfria. Desafinado, mas canta.', 'Estatisticamente, esta é a melhor ligação da semana.', 'Vi uma nuvem. Uma. Tirei quarenta fotos.'],
    thanks: ['Entrega conferida. Conferida de novo. Está perfeita. Obrigada.', 'Com isso temos vinte dias de folga. A palavra é nova para nós.'],
    ally: 'Refiz os cálculos. Em todos os cenários em que dá certo, vocês estão neles.',
    gift: { bag: { crystal: 10, solarcell: 8, glass: 10 }, relic: 'w_helios', text: 'Cristais, painéis e uma garrafa vazia com uma etiqueta: "ar de HELIOS-09, primeiro litro respirável".' },
    linked: 'Os registros de HELIOS-09 mostram {pop} pessoas e {rest}% de recuperação. A letra no relatório é de vocês.', saved: 'Respiramos sem capacete por causa de vocês. Não existe preço para isso, mas existe desconto.',
  },
  boreas: {
    id: 'boreas', key: 'runa', who: 'Vó Runa', role: 'Porto do degelo de BOREAS-12', about: 'Dormiu vinte e quatro anos e acordou perguntando pela chaleira.', color: '#8fe0ff',
    look: { skin: '#f0cdb4', hair: '#f4f4f2', style: 'curly', trim: '#8fe0ff', eyes: '#3d5a4a' },
    sells: ['water', 'pipes', 'polymer', 'filter', 'coal', 'planks'], wants: ['wood', 'honey', 'fiber', 'bricks', 'crystal'],
    hello: ['Quem fala? Mais alto, meu bem, que aqui o vento também quer conversar.', 'É a Runa, do porto de BOREAS-12. Tenho água da mais limpa. Antes ela era montanha.'],
    idle: ['Ponha meia. Não me interessa em que planeta vocês estão.', 'Hoje pescaram uma bota. Do meu número!', 'O mar quebrou um pedaço grande esta noite. Parece aplauso.', 'Fiz sopa para seis e vieram onze. Sobrou. Sopa sabe contar.'],
    thanks: ['Ô, coisa boa. Vou acender o fogão com calma, do jeito que ele gosta.', 'Vocês são uns amores. Magrinhos, aposto, mas uns amores.'],
    ally: 'Tricotei um cachecol para cada um. Não sei quantos são, então fiz um só, bem comprido.',
    gift: { bag: { water: 40, polymer: 10, filter: 8 }, relic: 'w_boreas', text: 'Água de geleira, filtros e um embrulho macio que não acaba nunca.' },
    linked: 'Aqui em BOREAS-12 já acordaram {pop}, e {rest}% do gelo virou primavera. São vocês, não são? Reconheci o jeito.', saved: 'O mar voltou a fazer barulho por causa de vocês. Para vocês o frete é por minha conta, e nem discutam.',
  },
};
export const CONTACT_IDS: CampaignId[] = ['eden', 'nexus', 'helios', 'boreas'];
/** Motivo de cada pedido, por tipo de recurso. {n} e {r} viram quantidade e nome. */
export const HELP_LINES: { of: ResId[]; text: string }[] = [
  { of: ['food', 'honey'], text: 'A colheita atrasou e temos gente nova na mesa. {n} de {r} resolveriam a semana.' },
  { of: ['water', 'filter'], text: 'O reservatório rachou de madrugada. Precisamos de {n} de {r} até consertar.' },
  { of: ['seeds', 'fiber', 'wood', 'compost'], text: 'Um vendaval levou metade da estufa. Com {n} de {r} a gente recomeça amanhã.' },
  { of: ['coal', 'bricks', 'planks'], text: 'A frente fria chegou antes da hora. {n} de {r} mantêm as casas quentes.' },
  { of: ['glass', 'pipes', 'parts', 'battery', 'polymer', 'crystal', 'selenite'], text: 'A máquina grande parou e a peça não existe mais por aqui. {n} de {r} salvariam a obra.' },
];
