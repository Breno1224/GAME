import type { Bag } from './resources';
import type { BId } from './buildings';

/** Ritmos que pesquisas e coleções do museu multiplicam. */
export type MultKey = 'gather' | 'carry' | 'build' | 'crop' | 'speed' | 'regen' | 'cold' | 'research' | 'boat' | 'rest' | 'rocket';

export interface TechDef {
  id: string; level: 1 | 2 | 3 | 4 | 5; name: string; desc: string;
  cost: Bag;
  /** Segundos de trabalho de pesquisa em uma estação de nível 1. */
  time: number;
  req: string[];
  /** Descoberta exigida (encontrada explorando). */
  need?: string;
  unlocks?: BId[];
  effects?: Partial<Record<MultKey, number>>;
  /** Outras coisas que ela libera, fora da lista de construções: ícone e texto. */
  also?: [string, string][];
  /** Estágio máximo de vegetação que o planeta passa a sustentar. */
  veg?: number;
  link?: 'belt' | 'pipe' | 'cable';
  /** Só existe em planetas congelados. */
  ice?: boolean;
}

export const LEVEL_NAMES = ['', 'Sobrevivência', 'Industrialização', 'Recuperação ambiental', 'Engenharia planetária', 'Renascimento'];

const list: TechDef[] = [
  { id: 'tools', level: 1, name: 'Ferramentas reforçadas', desc: 'Lâminas e picaretas melhores: coleta 40% mais rápida.', cost: { planks: 6, stone: 8 }, time: 32, req: [], effects: { gather: 1.4 } },
  { id: 'packs', level: 1, name: 'Mochilas modulares', desc: 'Cada colono carrega 60% mais peso.', cost: { fiber: 12, planks: 4 }, time: 30, req: [], effects: { carry: 1.6 } },
  { id: 'farming', level: 1, name: 'Agricultura de sobrevivência', desc: 'Consórcio e cobertura morta: colheitas 50% maiores.', cost: { seeds: 4, soil: 10 }, time: 32, req: [], effects: { crop: 1.5 } },
  { id: 'storage', level: 1, name: 'Armazenamento de água', desc: 'Reservatórios vedados.', cost: { planks: 8, plates: 2 }, time: 30, req: [], unlocks: ['tank'] },

  { id: 'sawmill', level: 2, name: 'Serraria mecanizada', desc: 'O primeiro trabalho que ninguém mais precisa fazer à mão.', cost: { planks: 10, parts: 2 }, time: 38, req: ['tools'], unlocks: ['sawmill'] },
  { id: 'mining', level: 2, name: 'Mineração automática', desc: 'Perfuratrizes fixas sobre as jazidas.', cost: { plates: 4, parts: 4 }, time: 42, req: ['tools'], unlocks: ['drill'] },
  { id: 'smelting', level: 2, name: 'Fundição', desc: 'Altas temperaturas: placas, vidro e tijolos em volume.', cost: { bricks: 6, coal: 6 }, time: 42, req: ['tools'], unlocks: ['smelter', 'heatTower'] },
  { id: 'conveyors', level: 2, name: 'Esteiras transportadoras', desc: 'Ligue máquinas e depósitos: os materiais andam sozinhos.', cost: { planks: 10, parts: 6 }, time: 42, req: ['sawmill'], link: 'belt' },
  { id: 'solar', level: 2, name: 'Geradores solares', desc: 'Energia sem fumaça.', cost: { glass: 4, electronics: 4 }, time: 46, req: ['smelting'], unlocks: ['solar'] },
  { id: 'factory', level: 2, name: 'Produção automatizada', desc: 'Linhas de montagem de componentes.', cost: { plates: 8, electronics: 4 }, time: 50, req: ['smelting', 'mining'], unlocks: ['factory'] },
  { id: 'wind', level: 2, name: 'Turbinas eólicas', desc: 'Tempestade também é energia.', cost: { plates: 6, parts: 6 }, time: 38, req: ['mining'], unlocks: ['wind'] },
  { id: 'balloon', level: 2, name: 'Balonismo', desc: 'Pano, corda, lenha e coragem. O jeito mais antigo de ver o mundo de cima.', cost: { fiber: 20, planks: 10, parts: 2 }, time: 38, req: ['packs'], unlocks: ['balloonPad'] },
  { id: 'shielding', level: 2, name: 'Blindagem climática', desc: 'Campos defletores contra poeira, raios e impactos.', cost: { plates: 6, electronics: 4 }, time: 42, req: ['smelting'], unlocks: ['shieldTower'] },
  { id: 'suits', level: 2, name: 'Trajes térmicos', desc: 'Forro de fibra e fio aquecido: ao ar livre, a equipe perde calor (ou ferve) na metade do ritmo.', cost: { fiber: 16, parts: 3 }, time: 36, req: ['packs'], effects: { cold: 0.5 } },
  { id: 'tailoring', level: 2, name: 'Costura', desc: 'Uma agulha boa vale mais que uma chave inglesa, dizem as agulhas.', cost: { fiber: 14, parts: 2 }, time: 34, req: ['packs'], unlocks: ['atelier'], also: [['shirt', 'Roupas, cores e chapéus']] },
  { id: 'batteries', level: 2, name: 'Acumuladores', desc: 'Baterias e bancos de carga.', cost: { copper: 8, aluminum: 8, electronics: 2 }, time: 46, req: ['solar'], unlocks: ['batteryPlant', 'bank'] },

  { id: 'soil', level: 3, name: 'Recuperação do solo', desc: 'Compostagem e descontaminação. O primeiro verde.', cost: { compost: 0, fiber: 12, soil: 16, electronics: 2 }, time: 52, req: ['smelting'], unlocks: ['soilStation', 'composter'], veg: 0.5 },
  { id: 'command', level: 3, name: 'Central de comando', desc: 'Uma vila que se enxerga inteira cuida melhor de cada canto.', cost: { electronics: 6, glass: 6, plates: 6 }, time: 48, req: ['factory'], unlocks: ['command'] },
  { id: 'lens', level: 3, name: 'Óculos do passado', desc: 'Um vidro antigo, polido do jeito certo, lembra tudo o que já viu.', cost: { glass: 6, electronics: 4, crystal: 1 }, time: 44, req: ['smelting', 'factory'], also: [['glasses', 'Ver as ruínas como eram'], ['build', 'Reerguer lugares']] },
  { id: 'highrise', level: 3, name: 'Prédios altos', desc: 'O chão bom é pouco e o céu está sobrando.', cost: { planks: 12, bricks: 14, plates: 6 }, time: 44, req: ['smelting', 'factory'], also: [['floors', 'Empilhar até três andares em casas, depósitos, oficinas, laboratórios e estufas']] },
  { id: 'livingSoil', level: 3, name: 'Solo vivo', desc: 'Uma colher de terra boa tem mais moradores do que a vila inteira. Alguém resolveu perguntar do que eles precisam.', cost: { compost: 4, fiber: 14, soil: 12 }, time: 48, req: ['soil'], also: [['leafy', 'Cinco culturas para revezar nos campos'], ['worm', 'Minhocas, fungos e palha'], ['bucket', 'Terra cansada rende menos; terra viva, até 70% mais']] },
  { id: 'wetlands', level: 3, name: 'Águas mansas', desc: 'Rio que corre, mangue que segura, remo que aprende.', cost: { planks: 14, fiber: 12, seeds: 8 }, time: 46, req: ['waterTech'], unlocks: ['mangrove', 'canoeDock'], also: [['canoe', 'Descer corredeiras e trazer carga pelo rio']] },
  { id: 'rescue', level: 2, name: 'Resgate e primeiros socorros', desc: 'O melhor equipamento de segurança é alguém que sabe o que fazer.', cost: { fiber: 10, planks: 6, parts: 2 }, time: 34, req: ['packs'], unlocks: ['rescuePost'], also: [['band', 'Equipe treinada para fogo, enchente e gente perdida']] },
  { id: 'paleo', level: 3, name: 'Paleontologia', desc: 'O planeta guarda, debaixo da poeira, a lista de tudo o que já foi.', cost: { planks: 10, fiber: 8, electronics: 4 }, time: 46, req: ['soil'], unlocks: ['viveiro'], also: [['bone', 'Mostra os sítios de fósseis perto da base']] },
  { id: 'earthworks', level: 3, name: 'Obras de terra', desc: 'Pás, estacas e um rio que aceita sugestões.', cost: { parts: 6, bricks: 8, planks: 8 }, time: 44, req: ['mining', 'smelting'], also: [['shovel', 'Canais, lagos e represas'], ['level', 'Cavar, elevar e aplainar']] },
  { id: 'offroad', level: 3, name: 'Jipe anfíbio', desc: 'Quatro rodas, uma hélice e nenhum bom senso.', cost: { parts: 8, plates: 8, electronics: 3 }, time: 46, req: ['factory'], unlocks: ['garage'], also: [['jeep', 'Expedições de vários dias']] },
  { id: 'waterTech', level: 3, name: 'Purificação de água', desc: 'Membranas e carvão ativado limpam os aquíferos.', cost: { glass: 6, coal: 8, electronics: 3 }, time: 52, req: ['storage', 'smelting'], unlocks: ['purifier', 'fountain'] },
  { id: 'piping', level: 3, name: 'Tubulações', desc: 'Água corrente entre máquinas e reservatórios.', cost: { pipes: 8, parts: 4 }, time: 42, req: ['waterTech'], link: 'pipe' },
  { id: 'bees', level: 3, name: 'Apicultura', desc: 'Um enxame sobreviveu numa parede oca. Agora ele tem endereço.', cost: { planks: 8, fiber: 10, seeds: 8 }, time: 40, req: ['farming', 'soil'], unlocks: ['hive'] },
  { id: 'hydro', level: 3, name: 'Energia das águas', desc: 'Onde o rio cai, a luz acende.', cost: { pipes: 8, parts: 6, bricks: 6 }, time: 46, req: ['waterTech'], unlocks: ['waterWheel', 'hydro'] },
  { id: 'hotsprings', level: 3, name: 'Águas quentes', desc: 'A montanha ferve água de graça há milhares de anos. Já era hora de agradecer.', cost: { pipes: 6, bricks: 8, parts: 4 }, time: 42, req: ['waterTech'], unlocks: ['geyserPlant', 'bath'] },
  { id: 'windfarm', level: 3, name: 'Parques eólicos', desc: 'Pás gigantes, estudo do vento e fundação para mar raso.', cost: { plates: 10, parts: 8, electronics: 5 }, time: 50, req: ['wind', 'factory'], unlocks: ['windBig'], also: [['wind', 'Bônus de parque: até 24%']] },
  { id: 'cableway', level: 3, name: 'Teleférico', desc: 'Um cabo, duas torres, nenhum desvio.', cost: { plates: 8, parts: 8, electronics: 3 }, time: 48, req: ['conveyors', 'factory'], unlocks: ['cableStation'], link: 'cable' },
  { id: 'greenhouse', level: 3, name: 'Estufas', desc: 'Alimento, fibras e sementes em ambiente controlado.', cost: { glass: 8, seeds: 8, pipes: 4 }, time: 46, req: ['farming', 'waterTech'], unlocks: ['greenhouse'] },
  { id: 'refining', level: 3, name: 'Refino e polímeros', desc: 'Química pesada, agora a favor do planeta.', cost: { coal: 14, pipes: 6, parts: 4 }, time: 50, req: ['factory'], unlocks: ['refinery'] },
  { id: 'air', level: 3, name: 'Purificação atmosférica', desc: 'Filtros e torres de sucção.', cost: { polymer: 6, fiber: 10, electronics: 4 }, time: 58, req: ['refining'], unlocks: ['airPurifier'] },
  { id: 'reforest', level: 3, name: 'Reflorestamento', desc: 'Drones semeadores e sucessão ecológica: arbustos e flores.', cost: { seeds: 16, compost: 8, electronics: 4 }, time: 58, req: ['soil'], unlocks: ['reforest'], veg: 0.72 },
  { id: 'condensation', level: 3, name: 'Condensação atmosférica', desc: 'A água nunca foi embora: está no ar.', cost: { pipes: 10, glass: 6, electronics: 4 }, time: 54, req: ['waterTech'], unlocks: ['condenser'] },
  { id: 'carbon', level: 3, name: 'Captura de carbono', desc: 'Baseada nos projetos arquivados da estação climática.', cost: { filter: 4, polymer: 6, electronics: 6 }, time: 60, req: ['air'], need: 'bp_carbon', unlocks: ['carbon'] },
  { id: 'oxygen', level: 3, name: 'Produção de oxigênio', desc: 'Eletrólise planetária.', cost: { glass: 8, pipes: 10, electronics: 6 }, time: 58, req: ['waterTech', 'factory'], unlocks: ['o2gen'] },

  { id: 'sailing', level: 3, name: 'Navegação', desc: 'Cascos leves e um porto. Só falta a água voltar.', cost: { planks: 14, fiber: 12, pipes: 4 }, time: 46, req: ['sawmill', 'waterTech'], unlocks: ['harbor'] },
  { id: 'robots', level: 3, name: 'Robôs ajudantes', desc: 'Máquinas pequenas, com nome próprio e uma função que você escolhe.', cost: { electronics: 8, parts: 8, battery: 2 }, time: 54, req: ['factory', 'batteries'], unlocks: ['robotBay'] },
  { id: 'geology', level: 3, name: 'Vulcanologia', desc: 'Ouvir a montanha antes que ela grite.', cost: { pipes: 6, electronics: 4, crystal: 2 }, time: 44, req: ['factory'], unlocks: ['seismo'] },

  { id: 'rocketry', level: 3, name: 'Foguetes', desc: 'Sair do planeta outra vez, agora para cuidar dele de cima.', cost: { plates: 10, pipes: 8, electronics: 6 }, time: 58, req: ['factory', 'solar'], unlocks: ['launchPad'], also: [['map', 'Satélites'], ['magnet', 'Rebocador de lixo espacial']] },
  { id: 'astronomy', level: 3, name: 'Astronomia', desc: 'Um vidro bem polido e uma noite sem nuvens. O resto é paciência.', cost: { glass: 8, electronics: 5, parts: 4 }, time: 48, req: ['smelting', 'solar'], unlocks: ['observatory', 'starGarden'], also: [['comet', 'Sonda do cometa']] },
  { id: 'deepradio', level: 3, name: 'Rádio interplanetário', desc: 'Alguém, em algum lugar, também está girando um botão.', cost: { copper: 12, electronics: 8, plates: 6 }, time: 50, req: ['factory'], unlocks: ['relay'], also: [['dish', 'Comércio com outras colônias']] },

  { id: 'station', level: 4, name: 'Estação espacial', desc: 'Módulos pressurizados que se encaixam em órbita. Gente morando no céu, de propósito.', cost: { alloy: 8, electronics: 12, polymer: 6 }, time: 76, req: ['rocketry', 'alloys'], also: [['station', 'Módulos da estação'], ['users', 'Viagens tripuladas']] },
  { id: 'lunar', level: 4, name: 'Viagem à lua', desc: 'Ela esteve ali o tempo todo, esperando uma visita.', cost: { alloy: 8, electronics: 10, polymer: 4, battery: 3 }, time: 70, req: ['rocketry', 'alloys'], unlocks: ['moonLamp'], also: [['moon', 'Nave e base lunar']] },
  { id: 'deepspace', level: 4, name: 'Espaço distante', desc: 'Longe demais para levar gente. Dá para mandar olhos, ouvidos e um copo.', cost: { alloy: 6, electronics: 12, crystal: 4 }, time: 70, req: ['rocketry', 'astronomy'], also: [['planet', 'Sonda para o gigante gasoso'], ['moonhab', 'Sonda para a lua de gelo']] },
  { id: 'asteroids', level: 4, name: 'Mineração de asteroides', desc: 'As melhores minas não estão embaixo dos pés. Passam voando, e é preciso pontaria.', cost: { alloy: 6, electronics: 8, parts: 8 }, time: 66, req: ['rocketry', 'alloys'], unlocks: ['skyStone'], also: [['claw', 'Nave Garra e Broca orbital'], ['iridium', 'Peças de irídio']] },
  { id: 'deepsea', level: 4, name: 'Submarino', desc: 'O mar guardou o que a terra esqueceu.', cost: { alloy: 6, glass: 10, battery: 3 }, time: 60, req: ['sailing', 'alloys'], also: [['sub', 'Submarino no Porto'], ['coral', 'Replantar recifes']] },
  { id: 'thermal', level: 4, name: 'Regulação térmica', desc: 'Trocadores de calor de grande porte.', cost: { polymer: 8, pipes: 10, electronics: 6 }, time: 62, req: ['refining'], unlocks: ['tempControl'] },
  { id: 'mirrors', level: 4, name: 'Espelhos orbitais', desc: 'Os espelhos que aqueciam este mundo continuam lá em cima, virados de costas. Dá para pedir que voltem.', cost: { glass: 12, solarcell: 6, electronics: 8 }, time: 70, req: ['thermal'], need: 'bp_mirror', unlocks: ['sunMirror'], ice: true },
  { id: 'alloys', level: 4, name: 'Ligas especiais', desc: 'Materiais para suportar campos extremos.', cost: { aluminum: 16, plates: 10, coal: 8 }, time: 58, req: ['factory'] },
  { id: 'geothermal', level: 4, name: 'Central geotérmica', desc: 'O calor do planeta trabalhando por ele.', cost: { pipes: 14, plates: 14, electronics: 6 }, time: 62, req: ['factory'], unlocks: ['powerPlant'] },
  { id: 'magnetism', level: 4, name: 'Geradores magnéticos', desc: 'Reconstruídos a partir das plantas do Laboratório Gaia.', cost: { alloy: 8, copper: 14, electronics: 8 }, time: 74, req: ['alloys'], need: 'bp_magnet', unlocks: ['magGen'] },
  { id: 'drones', level: 4, name: 'Drones de transporte', desc: 'Tecnologia militar com um trabalho melhor para fazer.', cost: { electronics: 10, battery: 6, polymer: 6 }, time: 62, req: ['batteries', 'refining'], need: 'bp_drones', unlocks: ['droneHub'] },
  { id: 'cores', level: 4, name: 'Núcleos de energia', desc: 'Cristais confinados em campo magnético.', cost: { crystal: 6, magnet: 4, battery: 4 }, time: 70, req: ['magnetism', 'batteries'] },
  { id: 'fusion', level: 4, name: 'Reator de fusão', desc: 'Energia para mover um planeta.', cost: { core: 1, magnet: 6, alloy: 10 }, time: 80, req: ['cores'], unlocks: ['fusion'] },
  { id: 'climate', level: 4, name: 'Controle climático', desc: 'Nuvens sob medida.', cost: { polymer: 10, electronics: 10, core: 1 }, time: 74, req: ['cores', 'condensation'], unlocks: ['climate'] },
  { id: 'terraform', level: 4, name: 'Terraformação', desc: 'Torres que refazem ecossistemas inteiros. As árvores voltam.', cost: { compost: 14, seeds: 20, electronics: 8, alloy: 6 }, time: 78, req: ['reforest', 'alloys'], unlocks: ['terraTower'], veg: 0.92 },

  { id: 'atmosphere', level: 5, name: 'Estabilização atmosférica', desc: 'Pressão, composição e escudo trabalhando juntos.', cost: { filter: 10, core: 1, alloy: 10 }, time: 86, req: ['cores', 'air'], unlocks: ['atmoCore'] },
  { id: 'oceans', level: 5, name: 'Recuperação dos oceanos', desc: 'O ciclo da água se fecha. Libera a dessalinização e o nível máximo dos mares.', cost: { pipes: 20, polymer: 10, filter: 6 }, time: 80, req: ['condensation', 'terraform'] },
  { id: 'species', level: 5, name: 'Reintrodução de espécies', desc: 'O banco genético da Arca volta a respirar.', cost: { food: 20, glass: 12, electronics: 10 }, time: 84, req: ['reforest', 'oxygen'], need: 'dna_bank', unlocks: ['bioCenter'] },
  { id: 'selenite', level: 5, name: 'Cristais de selenita', desc: 'Uma camada fina de lua sobre cada painel solar: 25% mais energia, e um resto de brilho à noite.', cost: { selenite: 10, glass: 8 }, time: 70, req: ['lunar', 'solar'], also: [['solar', 'Painéis solares 25% melhores']] },
  { id: 'mooncity', level: 5, name: 'Cidade lunar', desc: 'Oito cúpulas, um jardim e gente que vai chamar a lua de casa.', cost: { selenite: 8, glass: 10, alloy: 6 }, time: 74, req: ['lunar', 'greenhouse'], also: [['dome', 'Cúpulas na lua'], ['moon', 'Nave lunar para 4 pessoas']] },
  { id: 'stardust', level: 5, name: 'Poeira de estrelas', desc: 'Espalhada no vento, ela lembra a terra de como se faz: a natureza se regenera 20% mais rápido.', cost: { stardust: 5, compost: 8 }, time: 64, req: ['astronomy', 'soil'], effects: { regen: 1.2 } },
  { id: 'balance', level: 5, name: 'Equilíbrio ecológico', desc: 'A natureza assume o turno: regeneração natural 60% mais rápida e mata nativa.', cost: { seeds: 30, compost: 20, food: 20 }, time: 86, req: ['species', 'terraform'], effects: { regen: 1.6 }, veg: 1 },
  { id: 'planetCore', level: 5, name: 'Núcleo planetário', desc: 'A máquina que matou este mundo, corrigida.', cost: { core: 2, magnet: 8, alloy: 14, electronics: 14 }, time: 110, req: ['atmosphere', 'terraform'], need: 'bp_core', unlocks: ['planetCore'] },
];
for (const t of list) for (const k of Object.keys(t.cost) as (keyof Bag)[]) if (!t.cost[k]) delete t.cost[k];

export const TECHS: Record<string, TechDef> = Object.fromEntries(list.map((t) => [t.id, t]));
export const TECH_IDS = list.map((t) => t.id);
