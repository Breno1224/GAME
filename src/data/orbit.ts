import type { Bag } from './resources';
import type { CampaignId } from './campaigns/types';

export type CargoId = 'mapper' | 'weather' | 'sunsat' | 'tug' | 'shade' | 'truce' | 'sentinel' | 'crown' | 'core' | 'olab' | 'ogarden' | 'forge' | 'dome' | 'ferry' | 'supply'
  | 'lander' | 'moonhab' | 'moondrill' | 'moongun' | 'moongreen' | 'moonkit' | 'probe' | 'claw' | 'rig' | 'farGiant' | 'farIce' | 'tender';
export type CargoKind = 'far' | 'ark' | 'rock' | 'sat' | 'module' | 'trip' | 'moon' | 'probe';
export interface CargoDef {
  id: CargoId; kind: CargoKind; name: string; short: string; icon: string; color: string;
  desc: string;
  /** O que muda na colônia, em uma frase. */
  effect: string;
  cost: Bag;
  /** Segundos de montagem e de abastecimento a plena energia. */
  time: number; fuel: number;
  /** Quantos podem existir ao mesmo tempo. */
  max: number;
  tech: 'rocketry' | 'station' | 'lunar' | 'astronomy' | 'mooncity' | 'asteroids' | 'deepspace';
  /** Exige a plataforma no nível 2. */
  heavy?: boolean;
  /** Só faz sentido em um dos planetas. */
  only?: CampaignId;
}

const list: CargoDef[] = [
  { id: 'mapper', kind: 'sat', name: 'Satélite cartógrafo', short: 'Cartógrafo', icon: 'map', color: '#7fd0ff', desc: 'Fotografa uma faixa do planeta a cada volta, até não sobrar área escura no mapa.',
    effect: 'Revela o mapa inteiro aos poucos: ruínas, ilhas e jazidas. Com o mapa completo, a coleta rende 10% mais.', cost: { plates: 14, electronics: 8, glass: 4, water: 16 }, time: 34, fuel: 26, max: 1, tech: 'rocketry' },
  { id: 'weather', kind: 'sat', name: 'Satélite meteorológico', short: 'Previsão', icon: 'storm', color: '#ffd57a', desc: 'Acompanha nuvens, cinza e a estrela. Diz qual é o próximo desastre antes de ele se formar.',
    effect: 'Mostra a previsão, dobra o tempo de aviso dos desastres e enxerga a pressão de todos os vulcões.', cost: { plates: 14, electronics: 10, solarcell: 4, water: 16 }, time: 34, fuel: 26, max: 1, tech: 'rocketry' },
  { id: 'tug', kind: 'sat', name: 'Rebocador de sucata', short: 'Rebocador', icon: 'magnet', color: '#7ef5a2', desc: 'Um motor, um gancho e paciência. Recolhe o lixo que a civilização antiga largou em órbita.',
    effect: 'Limpa a órbita, conserta satélites e manda para baixo peças, ligas e objetos para o museu. Leva combustível para dez viagens.', cost: { plates: 14, parts: 10, pipes: 6, water: 18 }, time: 34, fuel: 28, max: 2, tech: 'rocketry' },
  { id: 'sunsat', kind: 'sat', name: 'Satélite solar', short: 'Solar', icon: 'sun', color: '#ffb648', desc: 'Lá em cima não existe noite nem poeira. A energia desce para a antena da plataforma.',
    effect: '+16 kW na rede da plataforma, dia e noite.', cost: { plates: 16, solarcell: 12, electronics: 6, water: 18 }, time: 36, fuel: 28, max: 3, tech: 'rocketry' },
  { id: 'shade', kind: 'sat', only: 'eden', name: 'Guarda-sol orbital', short: 'Guarda-sol', icon: 'temp', color: '#ff9c7a', desc: 'Uma vela fina entre a estrela e o deserto. A sombra é pequena vista daqui. Vista do termômetro, não.',
    effect: 'Ajuda a resfriar o planeta e corta 35% da força das ondas de calor.', cost: { plates: 14, glass: 14, polymer: 8, water: 18 }, time: 40, fuel: 30, max: 2, tech: 'rocketry' },
  { id: 'truce', kind: 'sat', only: 'nexus', name: 'Satélite de trégua', short: 'Trégua', icon: 'shield', color: '#b79bff', desc: 'Repete, em todas as frequências, a única ordem que a guerra nunca recebeu: parar.',
    effect: 'Desarma no ar 40% dos raios do sistema autônomo.', cost: { plates: 14, electronics: 14, crystal: 6, water: 18 }, time: 40, fuel: 30, max: 2, tech: 'rocketry' },
  { id: 'sentinel', kind: 'sat', only: 'helios', name: 'Sentinela 5', short: 'Sentinela', icon: 'target', color: '#ff8fa3', desc: 'A Sentinela 4 tinha sete segundos de combustível e precisava de onze. Esta leva sobra.',
    effect: 'Desvia 40% dos meteoritos antes que cheguem à base.', cost: { plates: 16, alloy: 6, electronics: 10, water: 24 }, time: 40, fuel: 34, max: 2, tech: 'rocketry' },
  { id: 'crown', kind: 'sat', only: 'boreas', name: 'Reparo da Coroa', short: 'Coroa', icon: 'temp', color: '#8fe0ff', desc: 'Um mecânico robótico com uma lista de espelhos e a instrução "devagar" escrita na lateral.',
    effect: 'Cada nave desvira espelhos da Coroa: aquece o planeta e acelera o degelo.', cost: { plates: 14, glass: 14, electronics: 8, water: 18 }, time: 40, fuel: 30, max: 2, tech: 'rocketry' },

  { id: 'core', kind: 'module', name: 'Módulo central', short: 'Módulo central', icon: 'station', color: '#ece7dc', heavy: true, desc: 'O primeiro cômodo da estação: ar, duas camas e uma janela.',
    effect: 'Abre a estação espacial, com lugar para duas pessoas. A tripulação conserta os satélites.', cost: { alloy: 16, plates: 20, electronics: 12, glass: 6, water: 24 }, time: 56, fuel: 40, max: 1, tech: 'station' },
  { id: 'olab', kind: 'module', name: 'Laboratório orbital', short: 'Laboratório', icon: 'lab', color: '#59c8ff', heavy: true, desc: 'Sem peso, os cristais crescem retos e as ideias também.',
    effect: 'Cada tripulante faz a pesquisa avançar sozinha. Mais um lugar a bordo.', cost: { alloy: 12, electronics: 16, glass: 10, water: 24 }, time: 48, fuel: 40, max: 1, tech: 'station' },
  { id: 'ogarden', kind: 'module', name: 'Estufa orbital', short: 'Estufa', icon: 'leaf', color: '#7cc95a', heavy: true, desc: 'Alface em gravidade zero. As raízes não sabem para onde ir e dão certo mesmo assim.',
    effect: 'Os mantimentos duram 2,5 vezes mais e a estação manda sementes. Mais um lugar a bordo.', cost: { alloy: 10, glass: 16, pipes: 10, seeds: 12, water: 30 }, time: 48, fuel: 40, max: 1, tech: 'station' },
  { id: 'forge', kind: 'module', name: 'Oficina sem peso', short: 'Oficina', icon: 'gear', color: '#ffb648', heavy: true, desc: 'Ligas que na superfície se separam aqui se misturam como café com leite.',
    effect: 'A tripulação produz cristais, ligas, eletrônicos e peças magnéticas, que descem em cápsulas. Mais um lugar a bordo.', cost: { alloy: 16, parts: 16, battery: 6, water: 24 }, time: 48, fuel: 40, max: 1, tech: 'station' },
  { id: 'dome', kind: 'module', name: 'Cúpula de observação', short: 'Cúpula', icon: 'eye', color: '#ff9cc2', heavy: true, desc: 'Vidro para todos os lados. Não serve para nada além de olhar, e por isso fica sempre cheia.',
    effect: 'As imagens de casa animam a vila inteira: mais aconchego para todos. Mais um lugar a bordo.', cost: { alloy: 8, glass: 24, polymer: 8, water: 24 }, time: 48, fuel: 40, max: 1, tech: 'station' },

  { id: 'ferry', kind: 'trip', name: 'Nave de tripulação', short: 'Tripulação', icon: 'users', color: '#ffe08a', desc: 'Leva até três pessoas adultas e a bagagem de mão. A volta é de cápsula, quando você quiser.',
    effect: 'Leva gente para a estação, com mantimentos para a chegada.', cost: { plates: 12, polymer: 4, food: 18, water: 28 }, time: 30, fuel: 26, max: 1, tech: 'station' },
  { id: 'probe', kind: 'probe', name: 'Sonda do cometa', short: 'Sonda', icon: 'comet', color: '#8ff0e0', desc: 'Leve, rápida e com um pote vazio na ponta. Só pode partir quando o cometa está perto.',
    effect: 'Volta com poeira estelar, gelo e cristais. Quanto mais perto do meio da passagem for o lançamento, mais cheio vem o pote.', cost: { plates: 10, electronics: 8, battery: 3, water: 14 }, time: 30, fuel: 22, max: 1, tech: 'astronomy' },
  { id: 'farGiant', kind: 'far', name: 'Sonda do gigante', short: 'Gigante', icon: 'planet', color: '#e8b07a', heavy: true, desc: 'Vai até Ourém, o gigante gasoso, passa rente aos anéis e termina mergulhando nas nuvens.',
    effect: 'Nove descobertas possíveis, cada uma com pesquisa e um bônus que fica. A energia não dá para todas de uma vez.', cost: { alloy: 8, electronics: 14, battery: 5, water: 26 }, time: 46, fuel: 36, max: 1, tech: 'deepspace' },
  { id: 'farIce', kind: 'far', name: 'Sonda da lua de gelo', short: 'Alva', icon: 'moonhab', color: '#8fd8ff', heavy: true, desc: 'Vai até Alva, atravessa os jatos de vapor, pousa e derrete um caminho até o mar escondido.',
    effect: 'Nove descobertas possíveis. Alguma delas pode estar olhando de volta.', cost: { alloy: 10, electronics: 12, battery: 6, glass: 6, water: 26 }, time: 46, fuel: 36, max: 1, tech: 'deepspace' },
  { id: 'tender', kind: 'ark', name: 'Nave de abordagem', short: 'Abordagem', icon: 'ark', color: '#e7c9ff', heavy: true, desc: 'Três assentos, um braço de encaixe e lanternas de sobra. A volta é de cápsula, com o que vocês acharem.',
    effect: 'Leva até três pessoas à nave-mãe, para explorar a pé. Tudo o que for aberto continua aberto na próxima visita.', cost: { alloy: 8, electronics: 8, polymer: 6, water: 24, food: 8 }, time: 40, fuel: 32, max: 1, tech: 'station' },
  { id: 'claw', kind: 'rock', name: 'Nave Garra', short: 'Garra', icon: 'claw', color: '#ffb35c', desc: 'Quatro dedos de liga, um motor paciente e uma rede. Vai buscar pedra longe para não faltar aqui.',
    effect: 'Captura asteroides e estaciona em órbita, onde minera sozinha. Leva combustível para seis viagens.', cost: { plates: 14, alloy: 8, electronics: 8, pipes: 6, water: 22 }, time: 42, fuel: 32, max: 1, tech: 'asteroids' },
  { id: 'rig', kind: 'rock', name: 'Broca orbital', short: 'Broca', icon: 'drill', color: '#cfe6ff', desc: 'Finca os pés no asteroide e não larga até ele virar poeira.',
    effect: 'Minera asteroides estacionados bem mais rápido que a Garra. Até duas.', cost: { alloy: 6, parts: 14, battery: 4, water: 18 }, time: 36, fuel: 28, max: 2, tech: 'asteroids' },
  { id: 'lander', kind: 'moon', name: 'Nave lunar', short: 'Ida à lua', icon: 'moon', color: '#dfe8ff', heavy: true, desc: 'Duas pessoas, quatro pernas compridas e uma bandeira dobrada. A volta é de cápsula, quando você quiser.',
    effect: 'Leva gente à lua. Na primeira viagem, a própria nave vira a base.', cost: { alloy: 10, electronics: 10, polymer: 6, water: 24, food: 10 }, time: 44, fuel: 36, max: 1, tech: 'lunar' },
  { id: 'moonhab', kind: 'moon', name: 'Casa lunar', short: 'Casa', icon: 'moonhab', color: '#ffe2b0', heavy: true, desc: 'Cúpula enterrada até a metade, com beliches e uma janela para o planeta.',
    effect: 'A base recebe até cinco pessoas e gasta 45% menos ar.', cost: { alloy: 14, glass: 8, polymer: 8, water: 20 }, time: 44, fuel: 34, max: 1, tech: 'lunar' },
  { id: 'moondrill', kind: 'moon', name: 'Perfuratriz lunar', short: 'Perfuratriz', icon: 'drill', color: '#cfe6ff', heavy: true, desc: 'Trabalha em silêncio. Lá em cima, tudo trabalha em silêncio.',
    effect: 'Junta uma selenita a cada 34 segundos, mesmo sem ninguém na lua.', cost: { alloy: 10, parts: 14, battery: 6, water: 18 }, time: 40, fuel: 32, max: 1, tech: 'lunar' },
  { id: 'moongun', kind: 'moon', name: 'Catapulta lunar', short: 'Catapulta', icon: 'magnet', color: '#b79bff', heavy: true, desc: 'Com a gravidade de lá, um bom empurrão chega em casa.',
    effect: 'Manda para o planeta o que houver no depósito da base, sozinha, a cada 14 unidades.', cost: { alloy: 10, magnet: 6, copper: 12, water: 18 }, time: 40, fuel: 32, max: 1, tech: 'lunar' },
  { id: 'moongreen', kind: 'moon', name: 'Estufa lunar', short: 'Estufa', icon: 'leaf', color: '#8fe07a', heavy: true, desc: 'Um canteiro sob vidro grosso. As plantas crescem altas demais e ninguém reclama.',
    effect: 'A base produz o próprio ar: ninguém mais precisa voltar por falta dele.', cost: { alloy: 8, glass: 12, seeds: 12, water: 24 }, time: 40, fuel: 32, max: 1, tech: 'lunar' },
  { id: 'moonkit', kind: 'moon', name: 'Nave de cúpulas', short: 'Cúpulas', icon: 'dome', color: '#ffd9a0', heavy: true, desc: 'Duas cúpulas dobradas como guarda-chuvas, com as instruções em três línguas e nenhum parafuso sobrando.',
    effect: 'Leva dois kits de cúpula. Na lua, você escolhe o que cada uma vai ser, e a equipe monta com selenita.', cost: { alloy: 10, glass: 12, polymer: 6, water: 20 }, time: 40, fuel: 34, max: 1, tech: 'mooncity' },
  { id: 'supply', kind: 'trip', name: 'Nave de carga', short: 'Carga', icon: 'box', color: '#c9a06a', desc: 'Água, comida e um pacote de cartas de quem ficou.',
    effect: 'Enche a despensa da estação.', cost: { plates: 10, food: 36, water: 40 }, time: 28, fuel: 26, max: 1, tech: 'station' },
];
export const CARGO = Object.fromEntries(list.map((c) => [c.id, c])) as Record<CargoId, CargoDef>;
export const CARGO_IDS = list.map((c) => c.id);

/** Ritmo de tudo o que acontece lá em cima. Tempos em segundos de jogo. */
export const ORBIT = {
  /** Contagem regressiva, subida até soltar a carga e espera pela tripulação na plataforma. */
  count: 10, flight: 18, board: 120,
  /** Altitudes e quanto o plano da órbita gira por segundo, para as faixas não se repetirem. */
  alt: { sat: 44, module: 58, junk: [34, 74] as [number, number] }, drift: 0.0031,
  /** Largura da faixa que o cartógrafo vê e quanto do mapa basta para ele dar o trabalho por feito. */
  swath: 40, mapDone: 0.96,
  /** Risco de cada pedaço de lixo: no lançamento e, por satélite, a cada segundo. */
  launchRisk: 0.011, maxRisk: 0.32, hitRisk: 0.000018, hit: 34,
  tug: { trips: 10, work: 32, fix: 22, drop: 3 },
  sun: 16, shade: 8, crown: 11, guard: 0.4,
  crew: { base: 2, perModule: 1, seats: 3, stay: 2 },
  /** Mantimentos: capacidade, consumo de uma pessoa por segundo, o que cada nave leva e o alerta. */
  supply: { max: 100, use: 1 / 38, garden: 0.4, ferry: 45, ship: 100, warn: 22 },
  forge: 74, garden: 95, hold: 8, research: 0.13, repair: 0.09, dome: 9,
};
/** Lixo que cada civilização deixou para trás. */
export const JUNK: Record<CampaignId, { n: number; from: string }> = {
  eden: { n: 22, from: 'Restos da frota de vigilância da Hélice' }, nexus: { n: 32, from: 'Destroços de uma guerra que também foi travada aqui em cima' },
  helios: { n: 26, from: 'Sentinelas partidas e pedras do último impacto' }, boreas: { n: 16, from: 'Sobras da montagem da Coroa' },
};
export const JUNK_NAMES = ['Painel solto', 'Tanque vazio', 'Satélite morto', 'Fragmento de casco', 'Estágio de foguete antigo'];
export const STATION_NAMES: Record<CampaignId, string> = { eden: 'Estação Andorinha', nexus: 'Estação Mesa Posta', helios: 'Estação Oitenta e Um', boreas: 'Estação Primavera' };
