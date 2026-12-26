import type { CampaignId } from './campaigns/types';
import type { Bag } from './resources';

/** Jipe anfíbio: uma garagem, até quatro lugares e o mundo inteiro. */
export const JEEP = {
  cost: { plates: 10, parts: 12, electronics: 3, planks: 6 } as Bag, time: 50, seats: 4, stay: 2,
  /** Dias de viagem que se pode escolher, e provisões por pessoa e por dia. */ days: [1, 2, 4], food: 5, water: 5,
  /** Acontecimentos por dia e quanto a equipe espera a sua decisão. */ events: 2, wait: 100,
  /** Kits: preço por viagem. */
  names: { eden: 'Formiga', nexus: 'Trégua', helios: 'Escaravelho', boreas: 'Tatu-Bola' } as Record<CampaignId, string>,
};
export type KitId = 'med' | 'tools' | 'warm';
export const KITS: Record<KitId, { name: string; icon: string; text: string; cost: Bag }> = {
  med: { name: 'Maleta médica', icon: 'cross', text: 'Metade dos machucados e das doenças', cost: { fiber: 6, honey: 1, glass: 1 } },
  tools: { name: 'Ferramentas de campo', icon: 'wrench', text: 'Um terço a mais de achados', cost: { parts: 4, planks: 3 } },
  warm: { name: 'Barraca reforçada', icon: 'fire', text: 'Noites sem susto: ninguém volta com frio ou exausto', cost: { fiber: 10, coal: 4 } },
};
export type RegionId = 'npole' | 'spole' | 'peak' | 'coast' | 'crater' | 'forest' | 'far' | 'fire';
export interface RegionDef { id: RegionId; name: string; /** Com artigo, para o meio da frase. */ to: string; icon: string; desc: string; /** Risco de 0 a 1. */ risk: number; min: number; loot: Bag; sick: string[] }
export const REGIONS: Record<RegionId, RegionDef> = {
  npole: { id: 'npole', name: 'Polo Norte', to: 'o Polo Norte', icon: 'snow', desc: 'Neve até onde a vista alcança. O frio é o dono da casa.', risk: 0.55, min: 2, loot: { crystal: 3, rawWater: 24 }, sick: ['dust'] },
  spole: { id: 'spole', name: 'Polo Sul', to: 'o Polo Sul', icon: 'snow', desc: 'O outro branco do mundo. O vento conversa sozinho.', risk: 0.6, min: 2, loot: { crystal: 4, rawWater: 20 }, sick: ['dust'] },
  peak: { id: 'peak', name: 'Montanhas altas', to: 'as montanhas altas', icon: 'volcano', desc: 'O ponto mais alto do planeta. Minério à flor da pedra.', risk: 0.6, min: 1, loot: { iron: 22, copper: 16, crystal: 2 }, sick: ['dust'] },
  coast: { id: 'coast', name: 'Costa distante', to: 'a costa distante', icon: 'boat', desc: 'Uma praia que nenhum mapa mostra. O mar devolve coisas.', risk: 0.3, min: 1, loot: { sand: 24, glass: 6, copper: 8 }, sick: ['lagoon', 'swamp'] },
  crater: { id: 'crater', name: 'Terras contaminadas', to: 'as terras contaminadas', icon: 'rad', desc: 'Ninguém entra há cem anos. Por isso ninguém levou nada.', risk: 0.75, min: 1, loot: { electronics: 8, battery: 5, plates: 10 }, sick: ['dust', 'swamp'] },
  forest: { id: 'forest', name: 'Floresta adormecida', to: 'a floresta adormecida', icon: 'tree', desc: 'Troncos em pé, esperando. Debaixo deles, sementes.', risk: 0.35, min: 1, loot: { seeds: 14, fiber: 20, wood: 22 }, sick: ['spore', 'lagoon'] },
  far: { id: 'far', name: 'O outro lado do mundo', to: 'o outro lado do mundo', icon: 'globe', desc: 'Quando aqui é dia, lá é noite. Mais longe que isso, já se está voltando.', risk: 0.65, min: 2, loot: { alloy: 5, crystal: 3, electronics: 6 }, sick: ['spore', 'swamp', 'dust'] },
  fire: { id: 'fire', name: 'Pés do vulcão', to: 'os pés do vulcão', icon: 'fire', desc: 'Pedra morna, cheiro de fósforo e metais que o fogo trouxe.', risk: 0.55, min: 1, loot: { coal: 20, copper: 14, crystal: 2 }, sick: ['dust'] },
};
export const REGION_IDS = Object.keys(REGIONS) as RegionId[];

/** Machucados: o que atrapalham e quanto levam para sarar sozinhos. Repouso cura três vezes mais rápido. */
export interface HurtDef { id: string; name: string; work: number; walk: number; dur: number; desc: string }
export const HURTS: HurtDef[] = [
  { id: 'ankle', name: 'Tornozelo torcido', work: 0.95, walk: 0.6, dur: 420, desc: 'Anda devagar até desinchar.' }, { id: 'cut', name: 'Corte na mão', work: 0.7, walk: 1, dur: 360, desc: 'Trabalha com uma mão só.' },
  { id: 'burn', name: 'Queimadura leve', work: 0.8, walk: 0.95, dur: 400, desc: 'Arde, mas passa.' }, { id: 'frost', name: 'Frieira', work: 0.85, walk: 0.8, dur: 380, desc: 'Os dedos ainda não voltaram da viagem.' },
  { id: 'back', name: 'Mau jeito nas costas', work: 0.75, walk: 0.85, dur: 440, desc: 'Nada de carregar geladeira.' }, { id: 'tired', name: 'Exaustão', work: 0.8, walk: 0.85, dur: 260, desc: 'Dormiria em pé, se deixassem.' },
];
/** Só depois de um resgate: não aparecem em viagens. */
const GRAVE: HurtDef[] = [{ id: 'wound', name: 'Recuperação do resgate', work: 0.6, walk: 0.7, dur: 560, desc: 'Fora de perigo, mas ainda precisa de cama e paciência.' }, { id: 'smoke', name: 'Fumaça nos pulmões', work: 0.75, walk: 0.8, dur: 420, desc: 'Respira fundo e tosse. Ar limpo resolve.' }];
export const HURT = Object.fromEntries([...HURTS, ...GRAVE].map((h) => [h.id, h])) as Record<string, HurtDef>;

/** Um resultado possível, com peso. `{x}` é quem agiu. */
export interface OutDef { w: number; text: string; gain?: Bag; hurt?: string; sick?: true; bone?: true; relic?: true; lose?: Bag; joy?: true; late?: true; spot?: true; /** Fica mais provável com coragem, curiosidade ou equipamento. */ good?: true }
export interface TripOpt { label: string; out: OutDef[] }
export interface TripEv { id: string; at?: RegionId[]; night?: boolean; text: string; opts: [TripOpt, TripOpt] }
export const TRIP_EVENTS: TripEv[] = [
  { id: 'truck', text: 'Um caminhão antigo atravessado na estrada, com a carga ainda amarrada.', opts: [
    { label: 'Soltar a carga', out: [{ w: 5, good: true, text: '{x} desfez cada nó. Dentro, peças embrulhadas uma a uma em papel de presente.', gain: { parts: 10, electronics: 4 } }, { w: 3, text: 'A última corda arrebentou e chicoteou a mão de {x}.', gain: { parts: 6 }, hurt: 'cut' }] },
    { label: 'Contornar', out: [{ w: 1, text: 'Contornaram devagar. No espelho, o caminhão parecia acenar.', gain: { iron: 6 } }] }] },
  { id: 'cave', at: ['peak', 'fire', 'crater'], text: 'Uma caverna respira ar morno. Lá no fundo, alguma coisa brilha.', opts: [
    { label: 'Entrar com lanterna', out: [{ w: 4, good: true, text: 'O brilho eram cristais, e o ar morno era só a montanha dormindo.', gain: { crystal: 4 } }, { w: 3, good: true, text: 'No chão da caverna, {x} quase pisou em um osso maior que o próprio braço.', bone: true }, { w: 3, text: 'O chão cedeu um palmo. Foi o bastante para o tornozelo de {x}.', hurt: 'ankle', gain: { crystal: 1 } }] },
    { label: 'Marcar no mapa e seguir', out: [{ w: 1, text: 'Anotaram o lugar. {x} jurou que ouviu a caverna suspirar.' }] }] },
  { id: 'river', at: ['forest', 'coast', 'far'], text: 'Um rio largo corta o caminho. O jipe boia, em teoria.', opts: [
    { label: 'Testar a teoria', out: [{ w: 5, good: true, text: 'Boiou! Com a dignidade de um pato, mas boiou. Do outro lado havia madeira seca e boa.', gain: { wood: 16 } }, { w: 3, text: 'Boiou de lado. Metade da comida foi conhecer o mar.', lose: { food: 6 } }, { w: 2, text: 'Boiou, mas {x} engoliu metade do rio.', sick: true }] },
    { label: 'Procurar a ponte', out: [{ w: 3, text: 'Acharam a ponte e, embaixo dela, um acampamento vazio com caixas cheias.', gain: { fiber: 10, planks: 8 }, late: true }, { w: 2, text: 'Não havia ponte. Havia uma placa: “ponte em breve”.', late: true }] }] },
  { id: 'storm', text: 'O horizonte ficou marrom. A poeira chega em dez minutos.', opts: [
    { label: 'Correr na frente dela', out: [{ w: 4, good: true, text: '{x} dirigiu como nunca. A tempestade desistiu no terceiro morro.' }, { w: 4, text: 'A poeira ganhou a corrida. {x} saiu tossindo.', sick: true }] },
    { label: 'Esperar atrás das pedras', out: [{ w: 4, text: 'Esperaram jogando baralho no escuro. Quando abriu, o vento tinha descoberto uma chapa de metal enterrada.', gain: { plates: 8 }, late: true }, { w: 1, text: 'Esperaram tanto que decoraram as cartas marcadas.', late: true }] }] },
  { id: 'signal', at: ['crater', 'far', 'peak'], text: 'O rádio do jipe pegou três toques curtos. Vêm de trás daquele morro.', opts: [
    { label: 'Seguir o sinal', out: [{ w: 4, good: true, text: 'Um posto automático, sozinho há um século, pedindo troca de bateria. {x} trocou. Ele agradeceu abrindo o armário.', gain: { electronics: 8, battery: 3 } }, { w: 3, good: true, text: 'O sinal vinha de uma maleta com alça de couro. Dentro, uma lembrança para o museu.', relic: true }, { w: 2, text: 'Era uma cerca elétrica. Ainda funciona. {x} confirmou.', hurt: 'burn' }] },
    { label: 'Responder e seguir viagem', out: [{ w: 1, text: '{x} respondeu três toques. Meia hora depois, vieram quatro.', joy: true }] }] },
  { id: 'eggs', at: ['forest', 'coast'], text: 'Uma encosta cheia de pedras redondas, todas do mesmo tamanho. Redondas demais.', opts: [
    { label: 'Escavar uma', out: [{ w: 5, good: true, text: 'Não era pedra. Era um ninho fóssil, e um osso inteiro ao lado.', bone: true }, { w: 3, text: 'Era pedra mesmo. A coluna de {x} preferia que fosse ovo.', hurt: 'back', gain: { stone: 14 } }] },
    { label: 'Deixar em paz', out: [{ w: 1, text: 'Deixaram uma plaquinha: “cuidado, talvez ovos”.', joy: true }] }] },
  { id: 'nightcold', night: true, at: ['npole', 'spole', 'peak'], text: 'A noite caiu a vinte abaixo de zero, e a lenha é pouca.', opts: [
    { label: 'Queimar tudo e dormir cedo', out: [{ w: 5, good: true, text: 'Um cobertor só para a equipe inteira. De manhã o gelo tinha desenhado flores no vidro.', joy: true }, { w: 3, text: 'A lenha acabou às três da manhã. {x} deu a própria manta aos outros.', hurt: 'frost' }] },
    { label: 'Fazer turnos de fogueira', out: [{ w: 4, text: 'Funcionou. Ninguém dormiu, mas ninguém congelou.', hurt: 'tired' }, { w: 4, good: true, text: 'No turno de {x}, o céu inteiro ficou verde e dançou. Só uma pessoa viu, e ninguém duvidou.', joy: true }] }] },
  { id: 'nightsound', night: true, text: 'Alguma coisa anda em volta do acampamento. Devagar. Com cuidado para não pisar nas panelas.', opts: [
    { label: 'Ficar em silêncio e olhar', out: [{ w: 5, good: true, text: 'Era só um bicho curioso. Cheirou o jipe, espirrou e foi embora. {x} guardou um tufo de pelo.', gain: { fiber: 6 }, joy: true }, { w: 2, text: 'Ninguém viu nada. Também ninguém dormiu.', hurt: 'tired' }] },
    { label: 'Acender os faróis', out: [{ w: 4, text: 'Na luz, dois olhos e uma pressa enorme. No lugar onde ele cavava, raízes gordas.', gain: { food: 10, seeds: 4 } }, { w: 2, text: 'O farol queimou. O bicho não ligou.', lose: { parts: 1 } }] }] },
  { id: 'nightstars', night: true, text: 'O fogo baixou. Alguém pediu uma história.', opts: [
    { label: '{x} conta uma história', out: [{ w: 1, text: '{x} contou uma história sem final. Os outros inventaram um, cada um o seu.', joy: true }] },
    { label: 'Dormir cedo', out: [{ w: 1, text: 'Dormiram bem. No dia seguinte acharam cobre antes do café.', gain: { copper: 12 } }] }] },
  { id: 'greenhouse', at: ['forest', 'coast', 'crater', 'far'], text: 'Uma estufa abandonada. Os vidros estão inteiros e algo lá dentro ficou enorme.', opts: [
    { label: 'Colher o que der', out: [{ w: 5, good: true, text: 'Tomates do tamanho de um capacete. {x} chorou no primeiro.', gain: { food: 18, seeds: 8 } }, { w: 3, text: 'Os tomates eram ótimos. Os esporos, nem tanto.', gain: { food: 12 }, sick: true }] },
    { label: 'Levar só os vidros', out: [{ w: 1, text: 'Desmontaram com cuidado de relojoeiro.', gain: { glass: 12 } }] }] },
  { id: 'ice', at: ['npole', 'spole'], text: 'Debaixo do gelo, uma sombra grande, com costelas.', opts: [
    { label: 'Cortar o gelo', out: [{ w: 6, good: true, text: 'Um bicho antigo, congelado em pleno passo. {x} pediu licença antes de tirar o primeiro osso.', bone: true }, { w: 3, text: 'O gelo cortou de volta.', hurt: 'cut', gain: { rawWater: 10 } }] },
    { label: 'Fotografar e seguir', out: [{ w: 1, text: 'A foto ficou linda. A sombra parecia posar.', joy: true, gain: { crystal: 1 } }] }] },
  { id: 'crevasse', at: ['npole', 'spole', 'peak', 'fire'], text: 'Uma fenda funda, com uma ponte de neve por cima. Ou uma volta de seis horas.', opts: [
    { label: 'Atravessar a ponte', out: [{ w: 5, good: true, text: 'A ponte gemeu, mas segurou. Do outro lado, uma parede inteira de cristal.', gain: { crystal: 5 } }, { w: 4, text: 'A ponte segurou o jipe, mas não {x}. Uma corda e muita gritaria resolveram.', hurt: 'ankle' }] },
    { label: 'Dar a volta', out: [{ w: 1, text: 'Seis horas depois, chegaram. Com fome, inteiros e sabendo todas as músicas do rádio.', late: true }] }] },
  { id: 'spring', at: ['fire', 'peak', 'far'], text: 'Vapor saindo de um buraco na pedra. A água está na temperatura exata de um banho.', opts: [
    { label: 'Todo mundo na água', out: [{ w: 6, text: 'Ninguém quis sair. {x} marcou o lugar no mapa com um coração.', joy: true, spot: true }, { w: 2, text: 'A parte de cima estava morna. A de baixo, {x} descobriu, não.', hurt: 'burn', spot: true }] },
    { label: 'Encher os galões', out: [{ w: 1, text: 'Água limpa, com um gosto leve de moeda.', gain: { water: 20 } }] }] },
  { id: 'bunker', at: ['crater', 'far', 'coast'], text: 'Uma porta de aço no chão, com um teclado. Alguém riscou os números mais usados.', opts: [
    { label: 'Tentar os números gastos', out: [{ w: 4, good: true, text: 'Abriu na segunda tentativa. Uma despensa arrumada por alguém que esperava visita.', gain: { alloy: 4, food: 12, battery: 3 } }, { w: 3, good: true, text: 'Dentro, só uma cadeira, uma mesa e, em cima dela, algo que merece o museu.', relic: true }, { w: 3, text: 'O alarme ainda funcionava. {x} caiu de susto, literalmente.', hurt: 'back' }] },
    { label: 'Bater na porta', out: [{ w: 1, text: 'Ninguém respondeu. Deixaram o endereço da vila por baixo da porta.', joy: true }] }] },
  { id: 'fair', at: ['far', 'coast', 'forest'], text: 'Um parque de diversões coberto de trepadeira. O carrossel ainda gira, se alguém empurrar.', opts: [
    { label: 'Empurrar', out: [{ w: 5, text: 'Girou uma volta inteira, tocando meia música. Valeu a viagem.', joy: true }, { w: 3, good: true, text: 'Dentro do carrossel, um esconderijo de criança, com um tesouro de criança.', relic: true }] },
    { label: 'Aproveitar as peças', out: [{ w: 1, text: '{x} pediu desculpa a cada cavalinho.', gain: { parts: 9, plates: 7 } }] }] },
  { id: 'flat', text: 'Pneu furado. O estepe também.', opts: [
    { label: 'Remendar com o que houver', out: [{ w: 5, good: true, text: '{x} remendou com uma bota. Ninguém perguntou de quem.', joy: true }, { w: 3, text: 'O macaco escorregou.', hurt: 'cut' }] },
    { label: 'Trocar por madeira', out: [{ w: 1, text: 'Uma roda de madeira range, mas roda. Chegaram atrasados e com dor nas costas.', late: true, lose: { planks: 1 } }] }] },
  { id: 'bones', at: ['crater', 'peak', 'fire', 'far'], text: 'Um paredão rachado mostra camadas e mais camadas de terra. Numa delas, uma fileira de dentes.', opts: [
    { label: 'Escavar com pincel', out: [{ w: 7, good: true, text: 'Levou a tarde toda. {x} assobiou o tempo inteiro. O osso saiu inteiro.', bone: true, late: true }, { w: 2, text: 'O paredão despejou meia tonelada de terra. A maior parte errou {x}.', hurt: 'back', gain: { soil: 14 } }] },
    { label: 'Desenhar e seguir', out: [{ w: 1, text: 'O desenho ficou tão bom que virou bandeira do jipe.', joy: true }] }] },
];
/** Frases de estrada, para os trechos sem decisão. */
export const ROAD = ['O jipe engasgou três vezes e pediu desculpa com fumaça.', 'Passaram por uma placa que apontava para três cidades. Nenhuma existe mais; a placa continua otimista.', 'Contaram nuvens. Eram duas. Uma era poeira.', 'O mapa ficou de cabeça para baixo por uma hora. Chegaram do mesmo jeito.', 'O almoço foi servido no capô, ainda quente. O capô também.'];
