import type { V3 } from '../core/math';
import type { Bag, ResId } from '../data/resources';
import type { BId } from '../data/buildings';
import type { CampaignId, EventId, Line } from '../data/campaigns/types';
import type { Look } from '../data/people';
import type { Wild, WildId } from '../data/wild';
import type { BoatRole } from '../data/sea';
import type { RobotRole } from '../data/robots';
import type { Vitality } from '../data/seasons';
import type { CargoId } from '../data/orbit';
import type { AutoS } from '../data/auto';
import type { LegendId } from '../data/legends';
import type { LivingSeason } from '../data/seasons';
import type { MenuId, ShowId } from '../data/feasts';
import type { MoonMod } from '../data/moon';
import type { PuzzleS } from './puzzles';
import type { DreamId, LikeId, TraitId } from '../data/traits';
import type { Fit } from '../data/clothes';
import type { PlaceId } from '../data/family';
import type { NestKey, SpId } from '../data/fossils';
import type { KitId, RegionId } from '../data/jeep';
import type { DomeId } from '../data/mooncity';
import type { ShapeKind } from '../data/shape';
import type { MultKey } from '../data/techs';
import type { Why } from '../data/life';
import type { CallKind } from '../data/rescue';

export type JobCat = 'build' | 'haul' | 'craft' | 'research' | 'farm' | 'gather' | 'repair' | 'health';
export const JOB_NAMES: Record<JobCat, string> = {
  build: 'Construir', haul: 'Transportar', craft: 'Operar oficina', research: 'Pesquisar', farm: 'Cultivar', gather: 'Coletar', repair: 'Reparar', health: 'Cuidar da saúde',
};
export type TaskKind = 'move' | 'gather' | 'build' | 'haul' | 'collect' | 'operate' | 'research' | 'repair' | 'explore' | 'plant' | 'care' | 'deposit' | 'study' | 'vaccine' | 'play' | 'pickup' | 'stroll' | 'charge' | 'fly' | 'greet' | 'party' | 'dive' | 'enter' | 'chat' | 'lesson' | 'attend' | 'sew' | 'dress' | 'excavate' | 'fossil' | 'shape' | 'trip' | 'soak' | 'aid' | 'douse' | 'pump' | 'seek' | 'drill' | 'story' | 'listen' | 'meet' | 'follow' | 'copy' | 'decode' | 'unearth' | 'mend' | 'tend' | 'skate' | 'paddle' | 'gaze' | 'lens' | 'raise' | 'chest' | 'book' | 'read' | 'dial';

export interface Task {
  kind: TaskKind;
  /** Construção, jazida ou local alvo (id numérico) ou ponto de interesse (texto). */
  b?: number; node?: number; poi?: string; dir?: V3;
  bag?: Bag;
  /** Duração e jeito de brincar. */
  dur?: number; how?: Colonist['anim'];
  /** Com quem é a conversa ou a aula, e o assunto. */
  who?: string; topic?: string;
  phase: number; t: number;
  /** Ordem direta do jogador: tem precedência e repete até o fim. */
  order?: boolean;
}
export type NeedKey = 'food' | 'water' | 'energy' | 'rest' | 'temp';
export const NEED_NAMES: Record<NeedKey, string> = { food: 'Alimentação', water: 'Água', energy: 'Energia', rest: 'Descanso', temp: 'Temperatura corporal' };
export type SkillKey = 'build' | 'craft' | 'gather' | 'research' | 'farm';
export const SKILL_NAMES: Record<SkillKey, string> = { build: 'Construção', craft: 'Engenharia', gather: 'Coleta', research: 'Pesquisa', farm: 'Biologia' };

export interface Colonist {
  id: string; name: string; role: string;
  pos: V3; fwd: V3;
  look: Look;
  /** Aptidão natural por habilidade; os filhos herdam a média dos pais. */
  apt: Record<SkillKey, number>;
  /** Segundos de crescimento, até GROW (vida adulta). */
  grow: number;
  /** Quem nasceu aqui guarda os pais; `partner` é o par com quem forma família. */
  parents?: [string, string]; partner?: string; restUntil?: number;
  sick: { id: string; t: number; dur: number } | null;
  /** Imunidade permanente: por vacina ou de nascença. */
  immune: Record<string, 'vac' | 'born'>;
  /** Defesa passageira de quem já teve a doença: vale até este instante. */
  resist: Record<string, number>;
  needs: Record<NeedKey, number>;
  health: number;
  inv: Bag;
  task: Task | null; queue: Task[];
  prio: Record<JobCat, number>;
  xp: Record<SkillKey, number>;
  /** Animação corrente, lida pelo visual. */
  /** Último dia em que foi patinar. */ skated?: number; /** Último fenômeno que parou para ver. */ gazed?: number; /** Quando volta a querer ler. */ readAt?: number; /** Casa onde mora. */ home?: number;
  anim: 'idle' | 'walk' | 'chop' | 'mine' | 'dig' | 'build' | 'work' | 'plant' | 'carry' | 'rest' | 'down' | 'inspect' | 'jump' | 'ball' | 'sit' | 'crawl' | 'pick' | 'wave' | 'dance' | 'talk' | 'clap' | 'soak' | 'bear' | 'spray' | 'tell' | 'skate' | 'spin' | 'paddle';
  inside: number;
  down: number;
  idle: number;
  /** Altura acima do chão, no balão ou na cabine do teleférico. */
  up?: number;
  /** Viagem de teleférico: 0 = a caminho da estação, 1 = esperando a cabine, 2 = no cabo. */
  via?: { line: number; from: number; to: number; ph: 0 | 1 | 2; cab: 0 | 1; key: string };
  /** Balão ou submarino em que está. */
  aboard?: number;
  /** Linhas de teleférico já usadas na viagem atual, para não ir e voltar. */
  rode?: { key: string; lines: number[] };
  /** Até quando dura a energia de uma refeição com mel. */
  sweet?: number;
  /** Quantas vezes já voltou do espaço. */
  flights?: number;
  /** Jeito de ser, gostos e sonho; o que já fez na vida (para os sonhos) e a hora da última conversa. */
  soul?: Soul; did?: Partial<Record<DreamId, number>>; talk?: number;
  /** Quanto rende agora por estar perto de quem gosta. */
  pal?: number;
  /** Aprendiz: com quem aprende, o quê e quando foi a última aula. `near` diz se o mestre está por perto. */
  mentor?: { id: string; k: SkillKey; t: number; near?: boolean };
  /** Aprendizes que já formou. */
  taught?: number;
  /** Idade em anos e dia do próximo aniversário; até quando dura a alegria de uma comemoração. */
  years?: number; bday?: number; joy?: number;
  /** Dia do último presente e hora em que aceita outro banho nas termas. */
  gift?: number; bath?: number;
  /** Casou com festa; nasceu na lua. */
  wed?: boolean; moonborn?: boolean;
  /** Machucado de viagem: atrapalha até sarar. */
  hurt?: { id: string; t: number; dur: number } | null;
  /** Estado grave: tempo que passou, quanto dá para esperar, causa e quem está socorrendo (`held` é o ritmo do tempo nas mãos dele). */
  crit?: { t: number; dur: number; why: Why; by?: string; held?: number }; blow?: { k: Why; t: number };
  /** Sem rumo na tempestade. */ lost?: { t: number; to: V3 | null; after?: number };
  /** Treino de resgate, de 0 a 1. */ resq?: number;
  /** Luto: até quando. Últimos anos: desde quando. Dia da última história contada e o que já aprendeu ouvindo. */ grief?: number; last?: number; tell?: number; wise?: number;
  // transitório
  path?: V3[] | null; pathKey?: string; navV?: number; retry?: number;
}
/** Robô ajudante: trabalha com as mesmas tarefas da equipe, mas vive de bateria. */
export interface Robot extends Colonist { hub: number; mode: RobotRole; bat: number }
export interface Boat {
  id: number; hub: number; name: string; role: BoatRole;
  pos: V3; fwd: V3;
  phase: 'dock' | 'out' | 'work' | 'back'; t: number;
  to: V3 | null; isle?: number; cargo: Bag;
  /** Por que está parado no porto. */
  why?: string;
  path?: V3[] | null;
}
export type BalloonPhase = 'dock' | 'board' | 'rise' | 'fly' | 'hover' | 'land' | 'work' | 'down';
/** Balão tripulado: `goal` diz o que fazer ao chegar em `to`. */
export interface Balloon {
  id: number; hub: number; name: string; pos: V3; fwd: V3; alt: number;
  phase: BalloonPhase; t: number; fuel: number;
  to: V3 | null; goal: 'look' | 'land' | 'tour' | 'home' | 'eye'; alt0?: number;
  crew: string[]; hold: Bag; why?: string;
  /** Células reveladas na viagem em curso, para o resumo da volta. */
  seen?: number;
}
/** Teleférico entre duas estações: a cabine 0 está em `p` (0 = estação a, 1 = estação b) e a outra, no lado oposto. */
export interface CableLine { id: number; a: number; b: number; len: number; p: number; dir: 1 | -1; wait: number; hold: [Bag, Bag] }
/** Animal lendário: aparece com o planeta quase curado e nunca vai embora. */
export interface LegendS {
  id: LegendId; t: number; pos: V3; fwd: V3; alt: number;
  phase: 'roam' | 'rest' | 'come' | 'greet'; wait: number; to: V3 | null;
  /** Quantas vezes já recebeu alguém em paz, e quando aceita de novo. */
  bond: number; next: number; who?: string;
  /** Pegadas onde a vida brotou. */
  trail: V3[];
  path?: V3[] | null;
}
/** Órbita circular: inclinação, giro do plano, fase e altitude. */
export interface Orb { inc: number; node: number; ph: number; alt: number }
export interface SatS {
  id: number; k: CargoId; n: number; hp: number; o: Orb; t: number;
  /** Rebocador: viagens que restam, peça ou satélite da vez, carga e quantas peças já juntou. */
  left?: number; job?: number; fix?: number; hold?: Bag; got?: number;
}
export interface JunkS { id: number; kind: number; big: boolean; o: Orb }
export interface StationS { name: string; o: Orb; mods: CargoId[]; crew: Colonist[]; sup: number; hold: Bag; tf: number; tg: number; low?: boolean }
export interface PassS { id: number; kind: import('../data/asteroids').RockKind; name: string; size: number; seed: number; /** Quanto gira (0 a 1): dificulta a captura. */ spin: number; far: number; /** Instante em que sai do alcance. */ gone: number; d: V3 }
export interface RockS { id: number; kind: import('../data/asteroids').RockKind; name: string; size: number; seed: number; left: number; max: number; o: Orb; acc: number; /** Gelo indo para a atmosfera em vez de virar água no depósito. */ melt?: boolean }
export interface ClawS { ph: 'home' | 'out' | 'grab' | 'back'; t: number; dur: number; fuel: number; o: Orb; fill: number; to?: PassS; risk?: number; push?: boolean; lost?: boolean }
/** Mineração de asteroides: quem passa, a nave, o que está estacionado e o que o irídio já melhorou. */
export interface AsterS { pass: PassS[]; next: number; claw: ClawS | null; rigs: number; held: RockS[]; bag: Bag; perks: import('../data/asteroids').PerkId[]; got: number; told: boolean; threat: (PassS & { at: number }) | null; hunt: number; used: string[] }
export interface OrbitS {
  rocket: { cargo: CargoId; phase: 'build' | 'fuel' | 'ready' | 'board' | 'count' | 'fly'; fuel: number; t: number; who?: string[]; aboard?: Colonist[]; from?: V3 } | null;
  sats: SatS[]; junk: JunkS[]; junk0: number; station: StationS | null;
  /** Cápsulas descendo com carga ou gente. */
  pods: { eta: number; dir: V3; bag: Bag; crew?: Colonist[]; /** A descida já apareceu no céu. */ told?: boolean }[];
  launches: number; lost: number;
  /** Lança sozinho assim que o foguete fica pronto e o tempo abre. */
  auto: boolean;
  /** Fração do mapa que o cartógrafo já viu e o lixo escolhido para ser o próximo. */
  map: number; mark?: number;
}
/** Festas da vila: dia da próxima, quantas já houve, escolhas de quem joga e a que está acontecendo. */
export interface FeastS {
  next: number; k0: number; n: number; menu: MenuId; show: ShowId;
  on: { k: LivingSeason; t: number; menu: MenuId | null; show: ShowId; at: V3; r: number; seats: V3[]; who: string[] } | null;
  /** Até quando dura a boa lembrança, e o que o espetáculo inspirou. */
  until: number; boost: ShowId | null; told: number;
}
/** Tudo o que a colônia batizou ou descobriu no céu. `pet` guarda a última olhada pelo telescópio. */
export interface HeavenS { stars: Record<number, string>; found: string[]; own: { id: number; name: string; lines: [number, number][] }[]; moon: string; comet: string; pet: number }
export interface CometS { n: number; at: number; got: number; told: number; probe: { t: number; q: number } | null }
/** Alguém andando na lua: direção no referencial dela, lugar escolhido e o que leva na mochila. */
export interface MoonMan { id: string; d: V3; fwd: V3; ph: 'idle' | 'go' | 'work' | 'back'; site: string | null; t: number; bag: Bag; /** Passeio e obra na cidade lunar. */ walk?: boolean; act?: 'build'; wait?: number; to?: V3 }
/** Cidade na lua: kits de cúpula à espera e o que há em cada terreno (`p` de 0 a 1). */
export interface CityS { kits: number; slots: ({ k: DomeId; p: number } | null)[]; t: number; lit: number; babies: number; rank: number }
export interface MoonS {
  crew: Colonist[]; men: MoonMan[]; mods: MoonMod[]; air: number; hold: Bag;
  /** Selenita que resta em cada veio e lugares já visitados. */
  left: Record<string, number>; done: string[];
  ship: { t: number; crew: Colonist[]; mod?: MoonMod | 'moonkit' } | null; city: CityS; landed: boolean; low?: boolean; td: number; tg: number;
}
/** O que sabemos de outra colônia: amizade, variação de preço, vendas do dia e o pedido em aberto. */
export interface ContactS { known: boolean; rep: number; drift: Bag; sold: Bag; ask: { res: ResId; n: number; until: number; cr: number; line: number } | null; next: number; helped: number; gift: boolean }
export interface ShipS { id: number; who: CampaignId; ph: 'come' | 'here' | 'go'; t: number; buy: Bag; sell: Bag; dir: V3 | null; gift?: boolean }
export interface TradeS { cr: number; who: Partial<Record<CampaignId, ContactS>>; ships: ShipS[]; deals: number; scan: number }
/** Submarino: `deep` é a distância da superfície; `site`, o lugar da missão. */
export interface SubS {
  id: number; hub: number; name: string; pos: V3; fwd: V3; deep: number;
  ph: 'build' | 'dock' | 'board' | 'out' | 'down' | 'look' | 'ask' | 'up' | 'back'; t: number; prog?: number;
  air: number; site: string | null; crew: string[]; hold: Bag; dives: number;
  /** Ar que a sala atual vai gastar e o que acabou de ser encontrado. */
  cost?: number; found?: { text: string; gain: Bag }; path?: V3[] | null;
}
/** Sala selada: portas abertas (0 a 2) e o enigma da porta atual, do jeito que ficou. */
export interface VaultS { id: string; d: V3; open: number; p: PuzzleS | null; known: boolean }
/** Ilha: some no mapa até um barco chegar; com posto, junta recursos sozinha. */
export interface IsleS { done: boolean; post: 0 | 1 | 2; store: number; t: number }
/** Rio de lava: células do caminho, quantas já cobriu e quanto calor resta (1 a 0). */
export interface Flow { c: number[]; n: number; heat: number }
export interface VolcanoS {
  d: V3; name: string;
  /** Pressão atual e a pressão em que a próxima erupção acontece. */
  p: number; at: number;
  /** Calor que sobra em volta depois de uma erupção (derrete o gelo). */
  warm: number;
  flows: Flow[]; count: number; last?: { t: number; strong: boolean };
}
/** Retrato do planeta em um instante, para comparar depois. */
/** Foto da vila (JPEG pequeno). `auto` = tirada pelo jogo, sempre do mesmo ângulo. */
export interface Photo { t: number; label: string; img: string; auto?: boolean }
export interface Snap { t: number; env: Record<string, number>; green: number; rest: number; pop: number; blds: number; thaw?: number; life: string }

export type BStatus = 'site' | 'ok' | 'idle' | 'paused' | 'noPower' | 'noInput' | 'full' | 'limit' | 'noDeposit' | 'noStaff' | 'cond' | 'broken' | 'done' | 'fire' | 'wet';
export interface Building {
  id: number; type: BId; dir: V3; rot: number; level: number;
  state: 'site' | 'active';
  progress: number;
  got: Bag; cost: Bag;
  /** Melhoria em andamento: a construção segue funcionando. */
  up?: { got: Bag; cost: Bag; progress: number; /** Na plataforma, o foguete em montagem e o tempo que ele pede. */ cargo?: CargoId; time?: number; /** Obra de mais um andar. */ floor?: boolean };
  /** Cores, móveis e quadros de dentro. */
  decor?: HomeDecor;
  /** Andares acima do térreo. */
  floors?: number;
  hp: number;
  recipe: string | null; paused: boolean; prio: 1 | 2 | 3;
  limit: number;
  in: Bag; out: Bag;
  cycle: number; busy: boolean;
  stage?: 'empty' | 'growing' | 'ready'; /** Vida do solo de um campo. */ land?: Land; /** Densidade do manguezal. */ grove?: number;
  node?: number;
  fuel?: number;
  heal: number; healMax: number;
  status: BStatus;
  pw: number; net: number;
  run: number;
  /** Degelo em volta, de 0 a 1. */
  warm?: number;
  /** Porto: ponto de água onde os barcos encostam. */
  dock?: V3;
  /** Quanto fica acima do fundo, quando a base é uma plataforma na água. */
  lift?: number;
  /** Aparência, de 0 (poeira e ferrugem) a 1 (coberto de verde), horta do telhado e cor escolhida. */
  look?: number; roof?: number; paint?: number;
  /** Fogo e água dentro, de 0 a 1, e de onde veio o fogo. */ fire?: number; wet?: number; why?: string;
}
export interface Link { id: number; kind: 'belt' | 'pipe'; from: number; to: number; pts: V3[]; len: number; acc: number; items: { res: ResId; s: number }[] }
export interface Drone { id: number; hub: number; pos: V3; alt: number; job: { kind: 'haul' | 'collect'; b: number; bag: Bag } | null; phase: number; t: number; cargo: Bag }
export interface NodeS { type: import('../data/campaigns/types').NodeType; dir: V3; cell: number; amount: number; max: number; marked: boolean; k: number }
export interface EnvState { temp: number; air: number; o2: number; press: number; mag: number; waterQ: number; hydro: number; soil: number; bio: number; rad: number; veg: number; cool: number }
export interface ActiveEvent { id: EventId; t: number; dur: number; warn: number; dir?: V3; hit?: number; warn0?: number; vol?: number; strong?: boolean; known?: boolean }
export interface DiseaseS { seen: boolean; study: number; doses: number; cases: number }
export interface Scene { poi: string; step: number; who: string; result?: { text: string; gain?: Bag; hurt?: number } }
export interface Soul { traits: TraitId[]; like: LikeId; not: LikeId; dream: DreamId; /** Quando o sonho se realizou. */ done?: number }
/** Pequena história de uma ou mais pessoas. */
export interface Tale { t: number; who: string[]; text: string; icon: string }
/** Amizades por par ("a|b", de 0 a 100), histórias e se os jovens procuram mestre sozinhos. */
export interface SocialS { bonds: Record<string, number>; tales: Tale[]; auto: boolean }
/** Cerimônia em curso: `at` é o altar ou a mesa do bolo, `to` o começo do corredor. */
export interface Ceremony { k: 'wed' | 'bday' | 'council' | 'bye' | 'habit'; t: number; at: V3; to: V3; who: string[]; seats: V3[]; a: string; b?: string; n?: number; rich: boolean; /** Segundos esperando quem ainda está a caminho. */ wait?: number }
export interface AlbumPage { t: number; k: 'wed' | 'bday' | 'born' | 'grad' | 'dream' | 'moon' | 'bye'; who: string[]; text: string; img?: string }
export interface FamilyS { auto: boolean; on: Ceremony | null; plan: { a: string; b: string; place: PlaceId; rich: boolean; t: number } | null; album: AlbumPage[]; day: number }
/** Encomendas do ateliê: `t` vai de 0 a 1; pronta, a peça espera o dono. */
export interface WearS { orders: { id: string; fit: Fit; t: number; by?: string; bag: Bag }[]; made: number }
/** Conselho: próxima assembleia, a que está aberta, leis em vigor, confiança e promessa de obra. */
export interface CouncilS {
  next: number; n: number; open: { id: string; by: string; t: number; votes: Record<string, number> } | null;
  laws: { name: string; fx: Partial<Record<MultKey, number>>; until: number }[]; trust: number;
  quest: { id: string; by: string; until: number; n0: number } | null; log: { t: number; text: string }[]; used: string[];
}
/** Fósseis: sítios, ossos por espécie, estudo (0 a 1), ovo, filhotes, população solta e tentativas de ninho. */
export interface FossilS {
  sites: { id: number; d: V3; sp: SpId; left: number; known: boolean }[]; bones: Partial<Record<SpId, number>>; study: Partial<Record<SpId, number>>; focus?: SpId;
  egg: { sp: SpId; t: number; nest: Record<NestKey, number> } | null; pups: { sp: SpId; t: number }[]; live: Partial<Record<SpId, number>>;
  tries: Partial<Record<SpId, { nest: Record<NestKey, number>; n: number }[]>>; knows: Record<string, number>;
}
export interface SpringS { id: number; k: 'geyser' | 'pool'; d: V3; name: string; known: boolean }
/** Obra de terra. `pts` e `bed` são o traçado do canal ou a área alagada; `at` diz depois de quantos aplainamentos ela aconteceu. */
export interface ShapeOp { id: number; k: ShapeKind; d: V3; to?: V3; r: number; h: number; p: number; work: number; done: boolean; fill: number; at: number; pts?: number[]; bed?: number[]; src?: number; lv?: number; cost?: Bag; gain?: Bag; /** Refeito ao carregar: células com água nova e o nível cheio de cada uma. */ wet?: number[]; full?: Record<number, number>; /** Comprimento do muro da represa para cada lado (m). */ span?: [number, number] }
/** Jipe: `left` são os segundos que faltam de viagem; `k`, a fração do caminho até o destino. */
export interface JeepS {
  hub: number; name: string; ph: 'build' | 'dock' | 'board' | 'go' | 'camp' | 'ask'; prog: number; t: number; pos: V3; fwd: V3; home?: V3; k?: number; cut?: boolean;
  crew: Colonist[]; want: string[]; region: RegionId | null; days: number; left: number; kits: KitId[]; evs: string[]; hold: Bag; ill: { id: string; d: string }[]; trips: number; seen: Record<string, number>;
  ask: { ev: string; who: string } | null; log: TripLog[]; report: { region: RegionId; who: string[]; days: number; bag: Bag; hurt: { id: string; h: string }[]; ill: { id: string; d: string }[]; log: TripLog[] } | null;
}
export interface TripLog { day: number; text: string; who?: string; gain?: Bag; hurt?: string; sick?: string; bone?: string; relic?: string; at?: boolean; alone?: boolean }
/** Quem já partiu: a ficha que alimenta a árvore da família, o bosque e as histórias. `born` e `at` em segundos de jogo. */
export interface Gone { id: string; name: string; role: string; look: Look; apt: Record<SkillKey, number>; immune: Record<string, 'vac' | 'born'>; parents?: [string, string]; partner?: string; soul?: Soul; born: number; at: number; age: number; why: Why; best: SkillKey; dir: V3; pal?: string; taught?: number; note: string; bye?: number }
/** `mode`: 0 ninguém parte, 1 vida longa, 2 vida comum. `wake`: despedidas por fazer. */
export interface LifeS { mode: 0 | 1 | 2; gone: Gone[]; wood: V3 | null; wake: string[]; told: number }
export interface CallS { id: number; k: CallKind; who?: string; b?: number; dir: V3; lv: number; t: number }
export interface RescueS { team: string[]; calls: CallS[]; drill: { t: number; b: number } | null; last: number; auto: boolean; saved: number; fires: number; pumped: number; found: number }
/** `key` liga cada sinal à sua letra; `sure` são os sinais já confirmados. */
/** Óculos do passado: lembranças guardadas por ruína, lugares reerguidos e obras em andamento (0 a 1). */
/** Nave-mãe abandonada: viagem, tripulação a bordo, salas vistas e ligadas, células de energia, anotações e a escolha final. */
/** Nave-mãe: `at` é a sala de agora; `open`, `lit` e `took` guardam portas abertas, luzes ligadas e o que já foi pego ou lido. `hold` desce com a tripulação. */
export interface ArkS { known: boolean; ph: 'none' | 'go' | 'in'; t: number; crew: Colonist[]; trips: number; at: string; seen: string[]; open: string[]; lit: string[]; took: string[]; cells: number; puz: PuzzleS | null; main: boolean; end: 'farol' | 'oficina' | 'viagem' | null; hold: Bag; /** Tempo com gente na cúpula da estação, notícias já recebidas e tempo desde a última. */ spot: number; news: number; nt: number }
export interface LensS { found: Record<string, number[]>; up: string[]; work: Record<string, number> }
/** Biblioteca perdida: baús (o `id` é o do livro), livros rasgados, prateleira e restauros em andamento. */
export interface LibraryS { chests: { id: string; d: V3; known: boolean; open: boolean }[]; torn: string[]; read: string[]; work: Record<string, number> }
/** Relógio de sol: desenhos em volta (índices de `SIGNS`), travas abertas e até quando a coroa fica emperrada. `want` são as posições certas da manhã e da tarde. */
export interface SundialS { d: V3 | null; known: boolean; signs: number[]; want?: [number, number]; locks: number; jam: number; tries: number }
export interface LangS { key: string; guess: Record<number, string>; sure: number[]; stones: { id: string; d: V3; known: boolean }[]; copied: string[]; read: string[]; study: number }
/** Parte do gigante: 0 escondida, 1 localizada, 2 desenterrada, 3 junto do corpo, 4 instalada. */
export interface GiantPart { d: V3; st: 0 | 1 | 2 | 3 | 4; w: number; go?: boolean; paid?: boolean; by?: string }
export interface GiantTask { k: 'build' | 'shape' | 'clear' | 'help' | 'sow' | 'move'; b?: number; id?: number; node?: number; d?: V3; ph?: number; t?: number; w?: number; ask?: boolean }
export interface GiantS { d: V3 | null; known: boolean; ph: 'lost' | 'parts' | 'waking' | 'awake'; t: number; parts: Partial<Record<import('../data/glyphs').PartId, GiantPart>>; name: string; pos: V3; fwd: V3; home: V3 | null; q: number; task: GiantTask | null; queue: GiantTask[]; act: import('../data/giant').GiantAct; load: Bag; auto: boolean; stuck?: number; near?: number; odo?: number; did: { built: number; moved: number; dug: number; sown: number; fires: number } }
export type PoiState = 'hidden' | 'signal' | 'known' | 'done';
export interface LogEntry { poi: string; place: string; title: string; author: string; text: string; t: number }

/** Terra de um campo: nutrientes, minhocas e fungos (0 a 1), as últimas culturas, a de agora e a escolhida. */
export interface Land { n: number; w: number; f: number; past: import('../data/soil').CropId[]; crop: import('../data/soil').CropId; next: import('../data/soil').CropId | null; straw: number; todo: import('../data/soil').CareId | null }
/** Fenômeno raro acontecendo, próximo horário, quantas vezes cada um veio e o pedido à estrela. */
export interface WonderS { on: { id: import('../data/wonders').WonderId; t: number; k: number } | null; next: number; n: number; seen: Partial<Record<import('../data/wonders').WonderId, number>>; wish: { id: import('../data/wonders').WishId; until: number } | null; bow: number }
/** Balão no olho da tempestade: altura no canal (0 a 1), carga, lona e a garrafa que alimenta a rede, em segundos. */
export interface EyeS { b: number | null; ph: 'off' | 'go' | 'in' | 'back'; at: V3 | null; y: number; vy: number; push: -1 | 0 | 1; own: number; t: number; q: number; cloth: number; storm: EventId | null; n: number; best: number; jar: number; crew?: string[] }
/** Sonda distante: energia que resta e o sinal a caminho. */
export interface FarS { to: import('../data/far').FarId; ph: 'cruise' | 'there' | 'end'; t: number; stage: number; e: number; sig: { k: import('../data/far').ToolId; t: number } | null }
/** A canoa e a balsa de carga: `x` é a distância da nascente, em metros. */
export interface CanoeS {
  hub: number; name: string; ph: 'dock' | 'board' | 'up' | 'run' | 'rapid' | 'home'; x: number; t: number; hull: number; crew: string[]; rap: number; lanes: import('../data/waters').LaneKind[]; pick: number | null; loot: Bag; hits: number; runs: number; clean: number; best: number | null; took: number; say: string[];
  raft: { on: boolean; x: number; ph: 'dock' | 'go' | 'load' | 'home'; t: number; hold: Bag; node: number; trips: number; got: number };
}
/** Prefeitura: candidaturas, mandato em curso e quem já passou por lá. */
export interface RunnerS { id: string; k: import('../data/mayor').LeadId; vow: import('../data/mayor').VowId }
export interface TermS { id: string; k: import('../data/mayor').LeadId; since: number; until: number; app: number; row: number; vow: { k: import('../data/mayor').VowId; from: number; done: boolean }; /** A partir de quando cabe outro decreto. */ decree: number; share: number }
export interface MayorS { n: number; on: TermS | null; race: { t: number; list: RunnerS[]; back: number | null } | null; past: { id: string; name: string; k: import('../data/mayor').LeadId; from: number; to: number; app: number; kept: boolean; sad: boolean }[]; fx: { k: import('../data/mayor').LeadId; until: number } | null; next: number; habit: number }
/** Brigas em aberto e as últimas que terminaram. */
/** Uma casa por dentro. `own` guarda o que já foi feito, para trocar sem pagar de novo. */
export interface HomeDecor { wall: string; front: string; floor: string; rug: string; lamp: string; a: import('../data/homes').FurnId | null; b: import('../data/homes').FurnId | null; art: (string | null)[]; own: string[] }
export interface HomesS { list: { who: string; b: number; s: import('./systems/homes').Slot; id: string; t: number }[]; next: number; /** Pedidos atendidos. */ n: number; made: number }
export interface FightS { a: string; b: string; k: string; t: number }
export interface PeaceS { list: FightS[]; next: number; n: number; solved: number; log: { k: string; a: string; b: string; t: number; how: 'fair' | 'fine' | 'unfair' | 'cold'; end: string }[] }
export interface GameState {
  v: 1; campaign: CampaignId; time: number; nextId: number; rng: number;
  stock: Record<ResId, number>;
  targets: Bag;
  colonists: Colonist[];
  buildings: Building[];
  links: Link[];
  drones: Drone[];
  nodes: NodeS[];
  flat: { d: V3; r: number; h: number }[];
  plants: { d: V3; r: number; s: number }[];
  env: EnvState;
  techs: string[]; research: { id: string; done: number; paid: boolean } | null; techQueue: string[];
  finds: string[];
  pois: Record<string, PoiState>;
  scene: Scene | null;
  logs: LogEntry[];
  mission: number; missionDone: boolean; goals: number[]; missionT: number;
  species: Record<string, number>;
  /** Fauna e flores que voltam por conta própria. */
  wild: Wild;
  pop: { arrivals: { id: string; eta: number; dir: V3 | null }[]; expecting: { a: string; b: string; t: number }[]; born: number; auto: boolean };
  health: { dis: Record<string, DiseaseS>; next: number; auto: boolean; focus: string | null };
  /** Passo do tutorial inicial; -1 = concluído ou dispensado. */
  tutorial: number;
  events: { active: ActiveEvent[]; next: number; /** Próximo desastre, já sorteado quando há satélite meteorológico. */ pick?: EventId };
  orbit: OrbitS;
  /** Peças achadas para o museu. */
  relics: { id: string; t: number }[];
  /** Estação corrente: contagem desde o pouso e a fase do planeta quando ela começou. */
  season: { n: number; v: Vitality };
  volcanoes: VolcanoS[];
  boats: Boat[]; isles: IsleS[];
  robots: Robot[];
  /** Coleta automática: ligada ou não, tamanho da reserva e ajustes por recurso. */
  auto: AutoS;
  balloons: Balloon[]; lines: CableLine[];
  /** Cachoeiras que a equipe já viu correr. */
  falls: number[];
  /** Construções de partidas antigas em cima de onde nasceria uma cachoeira: ali o leito fica como era. */
  dry: V3[];
  legends: LegendS[]; bless: { id: LegendId; until: number } | null;
  /** Rádio noturno: capítulos ouvidos, último dia em que houve capítulo e recado, e estações já sintonizadas. */
  radio: { part: number; day: number; tip: number; found: string[]; /** Até quando a música embala o descanso. */ lull: number };
  feast: FeastS; sky: HeavenS; comet: CometS; moon: MoonS; trade: TradeS; sub: SubS | null;
  /** Fundo do mar: salas já vistas e coral crescido (0 a 1) em cada lugar. */
  deep: Record<string, { rooms: number; coral: number; d: V3; rot: number }>;
  mayor: MayorS; peace: PeaceS; homes: HomesS; lens: LensS; library: LibraryS; sundial: SundialS; ark: ArkS; central: { cams: string[]; /** Pessoas mandadas pela Central. */ helped: number }; /** Rodízio automático nos campos. */ turns: boolean; frost: { k: number; firm: boolean; n: number; skated: number }; canoe: CanoeS | null; wonder: WonderS; eye: EyeS; far: { list: FarS[]; found: string[]; n: number; last: string | null };
  life: LifeS; rescue: RescueS; lang: LangS; giant: GiantS; asters: AsterS;
  social: SocialS; family: FamilyS; wear: WearS; council: CouncilS;
  fossils: FossilS; springs: SpringS[]; shapes: ShapeOp[]; jeep: JeepS | null;
  /** Quando cada polo foi alcançado, e as páginas do guia de espécies. */
  poles: { n?: number; s?: number }; guide: Record<string, { t: number; n: number; img?: string }>;
  vaults: VaultS[]; /** Porta em que alguém está agora: o tempo espera. */ vaultAt: { id: string; who: string; hints: number } | null;
  /** Desenho da bandeira, uma cor por quadradinho; vazio = a de fábrica. */
  flag: string;
  /** Lajes de caminho: célula da grade de cada uma. */
  paths: { c: number; d: V3 }[];
  past: Snap[];
  /** Fotos da base em momentos marcantes (imagem pequena, feita pela tela). */
  photos: Photo[];
  seen: string[];
  stats: {
    gathered: Bag; produced: Bag; built: Partial<Record<BId, number>>; run: Partial<Record<BId, number>>;
    walked: number; maxKw: number; orbit: boolean; timeline: { t: number; what: string }[];
  };
  core: { on: boolean; wave: number };
  ended: boolean;
  history: Line[];
}

export interface SimEvents {
  toast: { kind: 'info' | 'good' | 'warn' | 'bad' | 'find'; text: string; dir?: V3; icon?: string };
  dialogue: { lines: Line[] };
  gained: { res: ResId; n: number; dir: V3 };
  hit: { dir: V3; kind: string };
  built: { b: Building };
  placed: { b: Building };
  removed: { b: Building };
  upgraded: { b: Building };
  linked: { l: Link };
  unlinked: { l: Link };
  nodeGone: { i: number };
  nodeBack: { i: number };
  tech: { id: string };
  find: { id: string };
  poi: { id: string; state: PoiState };
  scene: { scene: Scene | null };
  mission: { index: number; phase: 'start' | 'done' };
  event: { e: ActiveEvent; phase: 'warn' | 'start' | 'end' };
  strike: { dir: V3; kind: 'lightning' | 'meteor'; blocked: boolean; /** Barrado por uma cúpula. */ field?: boolean };
  /** Pedra vulcânica, começo de lava e mudança de estação. */
  bomb: { from: V3; dir: V3; blocked: boolean; big: boolean };
  lava: { v: number };
  season: { n: number };
  boat: { id: number; what: 'out' | 'back' };
  isle: { i: number };
  robot: { id: string };
  balloon: { id: number; what: 'up' | 'down' | 'back' };
  cable: { id: number };
  fall: { i: number };
  legend: { id: LegendId; what: 'seen' | 'greet' };
  flag: object;
  feast: { phase: 'set' | 'open' | 'show' | 'close' };
  sky: { what: 'comet' | 'name' | 'figure' };
  moon: { what: 'ship' | 'land' | 'home' | 'shot' | 'mod' | 'tale' | 'dig' | 'dome'; id?: string };
  family: { what: 'wed' | 'vows' | 'petals' | 'close' | 'bday' | 'cake'; at: V3; page?: AlbumPage };
  life: { what: 'gone' | 'story' | 'bye'; id: string; why?: Why }; rescue: { what: 'fire' | 'out' | 'lost'; dir: V3 }; lens: { what: 'there' | 'keep' | 'up'; id: string }; book: { id: string; what: 'find' | 'read' }; dial: { ok: boolean }; ark: { what: 'go' | 'in' | 'door' | 'light' | 'cell' | 'main' | 'end' | 'home' }; pilot: { what: 'fail' }; rock: { what: 'go' | 'grab' | 'miss' | 'push' | 'park' | 'spent' | 'free' | 'threat' | 'impact' | 'broken'; id: number; dir?: V3 }; lang: { what: 'copy' | 'word' | 'read'; id?: string }; giant: { what: 'part' | 'fit' | 'wake' | 'awake' | 'sow' | 'step'; dir: V3 };
  wonder: { id: import('../data/wonders').WonderId }; eye: { what: 'in' | 'hit' | 'back' }; far: { to: import('../data/far').FarId; what: 'there' | 'move' | 'found' | 'end' };
  soil: { b: Building }; canoe: { what: 'hit' | 'loot' | 'clean' | 'rapid' };
  mayor: { what: 'race' | 'win' | 'decree' | 'fight' | 'peace' };
  wear: { id: string }; council: { what: 'open' | 'done' }; fossil: { what: 'bone' | 'egg' | 'born' | 'fail' | 'free'; sp: SpId };
  jeep: { what: 'built' | 'out' | 'ask' | 'answer' | 'home' }; pole: { k: 'n' | 's' }; guide: { id: string };
  trade: { what: 'contact' | 'deal' | 'ask' | 'help' | 'land' | 'leave'; id: CampaignId };
  sub: { what: 'built' | 'out' | 'deep' | 'room' | 'coral' | 'home' };
  vault: { id: string; what: 'known' | 'open' | 'door' | 'leave' };
  auto: { on: boolean };
  paths: object;
  species: { id: string };
  wild: { id: WildId };
  /** Cápsula de reforço a caminho do solo: o visual anima a descida. */
  landing: { id: string; dir: V3; secs: number };
  person: { id: string; how: 'arrived' | 'born' | 'grown' | 'left' | 'home' };
  /** Amizade que mudou de nome, sonho realizado ou formatura. */
  social: { what: 'bond' | 'dream' | 'grad'; who: string[] };
  /** Foguete: montado, pronto, contagem, partida, suspenso, em órbita ou perdido. */
  launch: { cargo: CargoId; phase: 'built' | 'ready' | 'count' | 'hold' | 'go' | 'up' | 'lost' };
  orbit: { what: 'sat' | 'junk' | 'station' | 'hit' | 'far'; id?: number };
  relic: { id: string };
  /** Um prédio mudou de aparência. */
  look: { b: Building; stage: 0 | 1 | 2 };
  sick: { id: string; disease: string };
  studied: { disease: string };
  coreOn: { dir: V3 };
  ended: object;
  cycle: { b: Building };
  terrain: object;
}
