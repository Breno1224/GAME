import type { CampaignDef } from './types';

export const eden: CampaignDef = {
  id: 'eden', name: 'EDEN-01', difficulty: 'Fácil',
  tagline: 'O mundo que se queimou sozinho',
  story: 'Eden-01 teve florestas, oceanos e um ar que se podia respirar. A exploração industrial sem freio, o desmatamento e os gases de efeito estufa levaram o planeta a um aquecimento extremo. Os mares evaporaram em parte, a vegetação desapareceu e o solo virou poeira.',
  objective: 'Reconstruir o equilíbrio ambiental de um planeta destruído pela própria civilização.',
  traits: ['Calor extremo', 'Solo degradado', 'Água escassa', 'Atmosfera recuperável', 'Recursos abundantes'],
  status: 'Campanha completa: 10 missões',
  gen: { seed: 4107, land: 0.1, mountain: 9, terrace: 0.85, craters: 0, dryFloor: 0.2 },
  look: {
    dirtA: '#b98e6c', dirtB: '#8e6649', rock: '#6b4a3c', sand: '#c89560', seabed: '#b98d62',
    grassA: '#5f9a3a', grassB: '#86b14a', forest: '#2f6b34', flower: ['#f4e05e', '#e88bb4', '#f7f3e8', '#c986e0'],
    skyDead: '#c9814e', skyAlive: '#8ec9ee', dust: '#c98a55', dustAmount: 1,
    waterDead: '#6d7a55', waterAlive: '#2a86b8',
    sun: '#fff0d8', limbDead: '#e0905a', limbAlive: '#7cc4ff', contam: 0, contamColor: '#a6e04a',
  },
  env: {
    init: { temp: 58, air: 18, o2: 10, press: 64, mag: 44, waterQ: 12, hydro: 8, soil: 6, bio: 0 },
    tIdeal: 21, radBase: 70, swing: 9, magDecay: 0.25, pressLeak: 0.12,
  },
  nodes: {
    near: { tree: 62, bush: 44, rock: 20, sand: 4, soil: 4, iron: 4, copper: 3, aluminum: 2, silicon: 3, coal: 4, crystal: 5, scrap: 6, puddle: 4 },
    far: { tree: 420, bush: 260, rock: 240, sand: 30, soil: 26, iron: 34, copper: 28, aluminum: 24, silicon: 26, coal: 26, crystal: 34, scrap: 24, puddle: 10 },
    amount: 1,
  },
  start: { water: 22, food: 20, seeds: 4 },
  needsRate: 1,
  intro: [
    { who: 'iris', text: 'Pouso concluído. Eden-01. Temperatura externa: cinquenta e oito graus. Vida detectada: duas pessoas. Vocês.' },
    { who: 'alex', text: 'A cápsula aguentou, mas não decola mais. Então é aqui.' },
    { who: 'maya', text: 'Olha essas árvores. Morreram de pé. Tinha uma floresta inteira onde a gente está pisando.' },
    { who: 'iris', text: 'Sugestão: abrigo antes do meio-dia. Selecione alguém com o botão esquerdo e clique com o direito em uma árvore seca para começar.' },
  ],
  missions: [
    {
      id: 'm1', title: 'Primeiros passos', brief: 'A cápsula é um forno. Colete o que o deserto oferece e levante um abrigo.',
      goals: [
        { o: { k: 'gather', res: 'wood', n: 40 } }, { o: { k: 'gather', res: 'stone', n: 24 } }, { o: { k: 'gather', res: 'fiber', n: 12 } },
        { o: { k: 'build', id: 'shelter', n: 1 } },
      ],
      intro: [], tip: 'Arraste com o botão esquerdo para selecionar os dois. Shift enfileira ordens.',
      outro: [
        { who: 'alex', text: 'Quatro paredes tortas e um teto. Já morei em lugar pior.' },
        { who: 'maya', text: 'Achei sementes nos arbustos. Dormentes, não mortas. Elas estavam esperando.' },
      ],
      reward: { water: 8, food: 6 },
    },
    {
      id: 'm2', title: 'Sobrevivência', brief: 'As rações duram pouco. Produza água potável e o primeiro alimento deste solo em décadas.',
      goals: [
        { o: { k: 'build', id: 'collector', n: 1 } }, { o: { k: 'build', id: 'field', n: 1 } },
        { o: { k: 'produce', res: 'water', n: 10 } }, { o: { k: 'produce', res: 'food', n: 9 } },
        { o: { k: 'build', id: 'depot', n: 1 } },
        { o: { k: 'explore', id: 'pod' } },
      ],
      intro: [
        { who: 'iris', text: 'Detectei uma baliza de emergência a trinta metros. Cápsula de sobrevivência, modelo local. Sinal muito antigo.' },
        { who: 'maya', text: 'Então alguém também tentou ficar.' },
      ],
      outro: [
        { who: 'maya', text: 'Broto. Alex, vem ver. É um broto.' },
        { who: 'alex', text: 'Tem o tamanho de uma unha.' },
        { who: 'maya', text: 'É a maior floresta do planeta.' },
      ],
      reward: { parts: 4, seeds: 6 }, tip: 'Coletores produzem sozinhos. Campos precisam de alguém para semear e colher.',
    },
    {
      id: 'm3', title: 'Primeira indústria', brief: 'Duas pessoas não reconstroem um mundo no braço. Monte uma oficina e faça a primeira máquina trabalhar por vocês.',
      goals: [
        { o: { k: 'build', id: 'generator', n: 1 } }, { o: { k: 'build', id: 'workshop', n: 1 } },
        { o: { k: 'produce', res: 'planks', n: 24 } },
        { o: { k: 'tech', id: 'sawmill' } }, { o: { k: 'build', id: 'sawmill', n: 1 } },
        { o: { k: 'tech', id: 'smelting' } }, { o: { k: 'build', id: 'smelter', n: 1 } },
      ],
      intro: [
        { who: 'alex', text: 'Preciso de uma bancada, energia e umas peças. A sucata em volta da cápsula serve.' },
        { who: 'iris', text: 'A oficina também aceita projetos de pesquisa de nível 1 e 2. Abra Tecnologias e escolha um.' },
      ],
      outro: [
        { who: 'alex', text: 'Escuta. Essa máquina está trabalhando e eu estou aqui parado. É a coisa mais bonita que já ouvi.' },
        { who: 'maya', text: 'Ela também está queimando madeira, Alex. Foi assim que eles começaram.' },
      ],
      reward: { electronics: 4, coal: 12 }, tip: 'Selecione a oficina para escolher o que produzir e definir um limite de estoque.',
    },
    {
      id: 'm4', title: 'Energia', brief: 'O gerador mantém a noite acesa, mas repete o erro de quem morou aqui. Troque a fumaça pelo sol.',
      goals: [
        { o: { k: 'tech', id: 'mining' } }, { o: { k: 'build', id: 'drill', n: 1 } },
        { o: { k: 'tech', id: 'solar' } }, { o: { k: 'build', id: 'solar', n: 2 } },
        { o: { k: 'power', kw: 40 } },
      ],
      intro: [
        { who: 'maya', text: 'O ar daqui já tem carbono para dez planetas. Não quero somar o nosso.' },
        { who: 'alex', text: 'Painéis, então. Vou precisar de vidro e eletrônicos. E de alguém que minere enquanto eu durmo.' },
      ],
      outro: [
        { who: 'iris', text: 'Matriz limpa em operação. Registro: primeira energia sem combustão em Eden-01 em cento e doze anos.' },
        { who: 'alex', text: 'Cento e doze? Como você sabe?' },
        { who: 'iris', text: 'Há uma estação climática transmitindo a mesma data, repetidamente, desde então.' },
      ],
      reward: { glass: 8, electronics: 4 },
    },
    {
      id: 'm5', title: 'Recuperação ambiental', brief: 'Chega de só sobreviver. Construa a Estação de pesquisa e a primeira máquina que cura o planeta.',
      goals: [
        { o: { k: 'build', id: 'lab', n: 1 } },
        { o: { k: 'tech', id: 'soil' } }, { o: { k: 'build', id: 'composter', n: 1 } }, { o: { k: 'build', id: 'soilStation', n: 1 } },
        { o: { k: 'env', key: 'soil', v: 10 } },
        { o: { k: 'explore', id: 'cirrus' } },
      ],
      intro: [
        { who: 'maya', text: 'Terra, fibra e paciência. Dá para refazer o solo. Um palmo por vez, mas dá.' },
        { who: 'iris', text: 'Marquei no mapa a origem do sinal: Estação Climática Cirrus.' },
      ],
      outro: [
        { who: 'maya', text: 'Está verde. Em volta da máquina, está verde de verdade.' },
        { who: 'alex', text: 'Dava para ver do espaço?' },
        { who: 'iris', text: 'Ainda não. Afaste a câmera e confira de tempos em tempos.' },
      ],
      reward: { compost: 10, seeds: 10 }, tip: 'Abra Indicadores para ver o que limita cada parte do ambiente.',
    },
    {
      id: 'm6', title: 'O passado do planeta', brief: 'Os cientistas de Cirrus mandavam tudo para um lugar: o Laboratório Gaia. Vá até lá e descubra o que aconteceu.',
      goals: [
        { o: { k: 'explore', id: 'gaia' } },
        { o: { k: 'tech', id: 'factory' } }, { o: { k: 'build', id: 'factory', n: 1 } },
        { o: { k: 'tech', id: 'conveyors' } }, { o: { k: 'links', n: 2 } },
      ],
      intro: [
        { who: 'maya', text: 'Eles sabiam a data. Sabiam a data exata em que ia acabar. Quero saber por que ninguém parou.' },
        { who: 'alex', text: 'A pé é longe. Vou deixar a base se virando com esteiras antes de sair.' },
      ],
      outro: [
        { who: 'alex', text: 'Então eles tinham uma máquina que podia salvar tudo. E ela evaporou os oceanos.' },
        { who: 'maya', text: 'Porque ligaram sem parar de queimar. A máquina fez o que mandaram: acelerou o que já estava acontecendo.' },
        { who: 'alex', text: 'E se alguém ligar depois de consertar o resto?' },
        { who: 'maya', text: 'Aí ela acelera isso.' },
      ],
      reward: { electronics: 8, parts: 8 }, tip: 'Selecione uma máquina e use "Ligar esteira" para levar materiais até ela ou dela para o depósito.',
    },
    {
      id: 'm7', title: 'Expansão', brief: 'Se a ordem importa, comece pelo que está embaixo: água, ar e raízes.',
      goals: [
        { o: { k: 'build', id: 'purifier', n: 1 } }, { o: { k: 'build', id: 'refinery', n: 1 } },
        { o: { k: 'build', id: 'airPurifier', n: 1 } }, { o: { k: 'build', id: 'reforest', n: 1 } },
        { o: { k: 'env', key: 'waterQ', v: 24 } }, { o: { k: 'env', key: 'air', v: 28 } },
        { o: { k: 'total', n: 18 } },
      ],
      intro: [
        { who: 'iris', text: 'Os indicadores são dependentes. Solo exige água limpa. Oxigênio exige pressão. Pressão exige campo magnético.' },
        { who: 'alex', text: 'Traduzindo: não adianta pular etapa.' },
      ],
      outro: [
        { who: 'maya', text: 'O lago, Alex. O lago está enchendo.' },
        { who: 'alex', text: 'Passei por ali ontem e era um buraco.' },
      ],
      reward: { filter: 4, polymer: 6 },
    },
    {
      id: 'm8', title: 'Engenharia planetária', brief: 'Sem campo magnético, tudo o que vocês soltam no ar escapa para o espaço. Reconstrua o escudo de Eden.',
      goals: [
        { o: { k: 'tech', id: 'magnetism' } }, { o: { k: 'build', id: 'magGen', n: 1 } }, { o: { k: 'env', key: 'mag', v: 62 } },
        { o: { k: 'build', id: 'o2gen', n: 1 } },
        { o: { k: 'tech', id: 'cores' } },
        { o: { k: 'explore', id: 'arca' } },
      ],
      intro: [
        { who: 'maya', text: 'As notas da doutora Varga falam de uma Arca. Um cofre longe de tudo, com o que ela conseguiu salvar.' },
        { who: 'alex', text: 'Salvar o quê?' },
        { who: 'maya', text: 'Todo mundo que não era gente.' },
      ],
      outro: [
        { who: 'iris', text: 'Aurora detectada no polo norte. Primeira em cento e nove anos.' },
        { who: 'alex', text: 'Fica quieta um minuto, ÍRIS. Deixa a gente olhar.' },
      ],
      reward: { core: 1, magnet: 4 }, tip: 'Minere cristais longe da base, ou leve uma mineradora e uma torre de transmissão até eles.',
    },
    {
      id: 'm9', title: 'O renascimento', brief: 'O planeta já responde. Leve os indicadores até o ponto em que Eden possa continuar sozinho.',
      goals: [
        { o: { k: 'env', key: 'soil', v: 40 } }, { o: { k: 'env', key: 'air', v: 55 } }, { o: { k: 'env', key: 'o2', v: 15 } },
        { o: { k: 'env', key: 'press', v: 78 } }, { o: { k: 'env', key: 'temp', v: 36 } },
        { o: { k: 'species', n: 2 } },
        { o: { k: 'explore', id: 'prometeu' } },
      ],
      intro: [
        { who: 'maya', text: 'Se o ar segurar, as sementes da Arca seguram. E depois delas, os bichos.' },
        { who: 'iris', text: 'Localizei o Complexo Prometeu. É de lá que o Núcleo foi disparado.' },
      ],
      outro: [
        { who: 'alex', text: 'Posso tirar o capacete?' },
        { who: 'iris', text: 'Oxigênio suficiente. Ar tolerável. Recomendo… sim. Recomendo.' },
        { who: 'maya', text: 'Tem cheiro. Cheiro de chuva.' },
      ],
      reward: { core: 2, alloy: 10 },
    },
    {
      id: 'm10', title: 'Um novo mundo', brief: 'A mesma máquina, a ordem certa. Construa o Núcleo planetário e devolva Eden a si mesmo.',
      goals: [
        { o: { k: 'tech', id: 'planetCore' } }, { o: { k: 'build', id: 'planetCore', n: 1 } }, { o: { k: 'core' } },
      ],
      intro: [
        { who: 'alex', text: 'Última chance de dizer que é uma péssima ideia.' },
        { who: 'maya', text: 'Foi uma péssima ideia há cento e doze anos. Hoje tem raiz segurando o chão.' },
      ],
      outro: [], tip: 'O Núcleo exige muita energia. Garanta 60 kW livres antes de sincronizar.',
    },
  ],
  pois: [
    {
      id: 'pod', name: 'Cápsula de sobrevivência 14', kind: 'pod', bearing: 40, dist: 31, time: 8, radius: 3.4, known: true,
      steps: [{ text: 'Uma cápsula de fuga meio enterrada. A escotilha está aberta por dentro. No chão, dois pares de botas alinhados com cuidado, um grande e um muito pequeno.',
        choices: [
          { label: 'Abrir o compartimento de carga', result: 'Rações vencidas há um século, mas seladas. E um pote com sementes, rotulado à mão: "para quando chover".', gain: { food: 10, seeds: 10, water: 6 } },
          { label: 'Desmontar o painel de controle', who: 'alex', result: 'Alex retira o que ainda presta, com as botas à vista o tempo todo.', gain: { electronics: 4, parts: 4, seeds: 4 } },
        ] }],
      log: { title: 'Baliza 14', author: 'Voz sem identificação', text: 'Se alguém ouvir: a gente saiu da Vila Cedro com a Lia no colo. Disseram que os abrigos da Hélice tinham ar até o fim do verão. Mas já faz três verões. Deixei as sementes dela aqui. Ela dizia que eram para quando chovesse.' },
      after: [{ who: 'maya', text: '"Para quando chover." Vou plantar essas primeiro.' }],
      reveal: ['mine', 'villa'],
    },
    {
      id: 'mine', name: 'Mina Hélice 3', kind: 'mine', bearing: 128, dist: 60, time: 12, radius: 5,
      steps: [
        { text: 'O elevador da mina parou a meio caminho. No quadro de avisos, a meta do mês está riscada e reescrita quatro vezes, sempre maior.',
          choices: [
            { label: 'Descer pelo poço com cordas', who: 'alex', result: 'Os túneis seguem por quilômetros. Alex volta com metal bom e um projeto enrolado no casaco.', gain: { iron: 30, parts: 10, plates: 8 } },
            { label: 'Vasculhar só a superfície', result: 'Mais seguro. Menos coisa também.', gain: { iron: 16, coal: 14, parts: 4 } },
            { label: 'Forçar o elevador', result: 'O cabo cede. Um susto, um corte feio e um carregamento inteiro de carvão no fundo.', gain: { coal: 40, plates: 12, parts: 8 }, hurt: 28 },
          ] },
      ],
      log: { title: 'Turno da noite', author: 'Capataz Oren, Consórcio Hélice', text: 'Mandaram dobrar a extração. Perguntei para quê, se já não tem para quem vender. O supervisor disse que é para o Prometeu. Que depois do Prometeu ninguém mais vai precisar de mina. Os homens comemoraram. Eu fiquei pensando na frase.' },
      reveal: ['satellite'],
    },
    {
      id: 'villa', name: 'Ruínas da Vila Cedro', kind: 'ruins', bearing: 305, dist: 66, time: 12, radius: 6,
      steps: [
        { text: 'Casas baixas cobertas de poeira. Em cada porta, uma linha pintada marca o nível do mar ano a ano. A última está na altura do tornozelo. Do outro lado da rua, um balanço ainda range.',
          choices: [
            { label: 'Entrar na escola', who: 'maya', result: 'Um mural inteiro de árvores desenhadas por crianças que nunca viram uma. Atrás dele, a horta da turma e um armário de sementes.', gain: { seeds: 18, fiber: 14 } },
            { label: 'Recolher vidro e materiais das casas', result: 'Maya fecha cada porta depois de sair.', gain: { glass: 14, bricks: 16 } },
          ] },
      ],
      log: { title: 'Redação: O que eu vou ser', author: 'Lia, 8 anos', text: 'Quando eu crescer eu vou ser jardineira do mar. A professora disse que o mar não tem jardim mas eu acho que tem sim só que ninguém cuidou. Aí secou. Eu vou cuidar.' },
      after: [{ who: 'alex', text: 'Lia. É o nome da gravação.' }, { who: 'maya', text: 'É.' }],
    },
    {
      id: 'cirrus', name: 'Estação Climática Cirrus', kind: 'station', bearing: 214, dist: 78, time: 14, radius: 5, 
      steps: [
        { text: 'Antenas tortas em volta de uma torre. O terminal principal repete a mesma data há cento e doze anos. Os sensores de temperatura foram arrancados da parede, um por um.',
          choices: [
            { label: 'Religar o terminal com uma célula da mochila', who: 'maya', result: 'Trinta anos de medições sobem na tela. A curva é impecável. O alerta no rodapé foi enviado 611 vezes.', discover: 'bp_carbon', gain: { electronics: 8 } },
            { label: 'Retirar os discos e levar para a base', result: 'Os arquivos sobreviveram: projetos de captura de carbono, prontos, carimbados com um "não aprovado".', discover: 'bp_carbon', gain: { electronics: 5, glass: 6 } },
          ] },
      ],
      discover: ['bp_carbon'],
      log: { title: 'Alerta nº 611', author: 'Dra. Ilse Varga, Estação Cirrus', text: 'Ao Conselho da Hélice. Os senhores trocaram meus sensores por outros que medem doze graus a menos. O oceano não leu o relatório de vocês. Estou levando meus dados para o Gaia. Se o Prometeu for ligado com as fornalhas ainda acesas, ele não vai resfriar o planeta. Vai terminar o serviço.' },
      after: [{ who: 'maya', text: 'Seiscentos e onze alertas.' }, { who: 'iris', text: 'Projeto recuperado: captura de carbono. Disponível em Tecnologias.' }],
      reveal: ['gaia'],
    },
    {
      id: 'satellite', name: 'Satélite Olho-de-Hélice', kind: 'satellite', bearing: 168, dist: 92, time: 12, radius: 4,
      steps: [
        { text: 'Um satélite de vigilância partido em três. O painel solar maior virou abrigo para areia. A câmera ainda se move, seguindo quem chega.',
          choices: [
            { label: 'Extrair as células fotovoltaicas', who: 'alex', result: 'Metade ainda gera corrente. Alex assobia.', gain: { solarcell: 8, electronics: 8, battery: 4 } },
            { label: 'Baixar as imagens antes que a memória falhe', result: 'Milhares de quadros. Eden azul, depois marrom. Entre eles, a posição de tudo o que a Hélice não queria no mapa.', gain: { electronics: 6 }, discover: 'orbital_map' },
          ] },
      ],
      log: { title: 'Quadro 88.214', author: 'Olho-de-Hélice', text: '[Sequência de imagens] O litoral recua. As luzes das cidades se apagam da costa para dentro. No último quadro, um único ponto permanece aceso, longe de qualquer estrada: 150 metros quadrados de luz branca sobre um cofre.' },
      reveal: ['arca', 'bastiao'],
    },
    {
      id: 'gaia', name: 'Laboratório Gaia', kind: 'lab', bearing: 250, dist: 112, time: 18, radius: 6,
      steps: [
        { text: 'O laboratório foi selado por fora. As marcas na porta são de dentro para fora. O gerador ainda tem um resto de vida.',
          choices: [
            { label: 'Alimentar a porta com uma bateria', need: { battery: 1 }, result: 'A porta abre como se fosse ontem. As luzes acendem em sequência até o fundo do corredor.', gain: { magnet: 4, electronics: 8 } },
            { label: 'Cortar a fechadura', who: 'alex', result: 'Vinte minutos de faísca e a chapa cede.', gain: { plates: 8 } },
            { label: 'Entrar pelo duto de ventilação', who: 'maya', result: 'Apertado, quente e cheio de vidro. Maya abre a porta por dentro, com o braço sangrando.', hurt: 18, gain: { filter: 4 } },
          ] },
        { text: 'No salão central, uma maquete do planeta. Um núcleo de luz no meio, engrenagens de campo, atmosfera, água. A placa diz: PROMETEU — Restauração sincronizada. Embaixo, um gráfico: a mesma máquina, dois futuros. Num deles, o oceano volta. No outro, some em onze anos.',
          choices: [
            { label: 'Copiar as plantas do gerador magnético', result: 'A primeira camada do projeto está completa. "Comece pelo escudo", alguém anotou à margem. "Sempre pelo escudo."', discover: 'bp_magnet' },
          ] },
      ],
      discover: ['bp_magnet'],
      log: { title: 'Para quem vier depois', author: 'Dra. Ilse Varga, Laboratório Gaia', text: 'Eles ligaram o Prometeu esta manhã, com todas as fornalhas acesas, porque desligá-las custaria um trimestre. O núcleo sincronizou com o que encontrou: calor. Os oceanos vão embora em onze anos. O erro não foi a máquina. Foi a ordem. Escudo, ar, água, solo, vida. Só então o núcleo. Guardei o que pude na Arca. Se você está ouvindo isto, a parte difícil já passou: alguém voltou.' },
      reveal: ['arca', 'bastiao', 'prometeu'],
    },
    {
      id: 'bastiao', name: 'Bastião da Costa', kind: 'military', bearing: 350, dist: 118, time: 15, radius: 6,
      steps: [
        { text: 'Muros altos voltados para o mar, que não está mais lá. O hangar guarda fileiras de drones intactos. As ordens na parede: "Proteger as fornalhas. Dispersar manifestantes."',
          choices: [
            { label: 'Reprogramar os drones no local', who: 'alex', result: 'Alex apaga a rotina de dispersão e escreve outra: pegar, levar, voltar.', gain: { battery: 8, electronics: 10 }, discover: 'bp_drones' },
            { label: 'Levar os projetos e sair logo', result: 'O sistema de defesa pisca, hesita e desiste.', gain: { battery: 4, polymer: 6 }, discover: 'bp_drones' },
          ] },
      ],
      discover: ['bp_drones'],
      log: { title: 'Ordem recusada', author: 'Tenente Sabo, Bastião da Costa', text: 'Eles não eram manifestantes, eram pescadores. Perguntavam para onde tinha ido a água. Mandei recolher os drones e abrir o portão. Me disseram que isso encerraria minha carreira. Respondi que o mar tinha encerrado antes.' },
    },
    {
      id: 'arca', name: 'A Arca', kind: 'vault', bearing: 88, dist: 140, time: 18, radius: 6,
      steps: [
        { text: 'Uma rampa desce até uma porta circular, sem tranca. Uma placa simples: "Não está trancada porque não há mais de quem esconder."',
          choices: [
            { label: 'Entrar', result: 'Corredores de luz branca. Milhões de tubos, cada um com um nome escrito à mão: abelha-de-areia, garça-do-sal, lebre-da-duna, cervo-âmbar.', discover: 'dna_bank', gain: { seeds: 40, crystal: 10 } },
          ] },
        { text: 'No fim do corredor, uma mesa posta para duas pessoas. Um bilhete preso com um copo.',
          choices: [
            { label: 'Ler o bilhete', result: '"Vocês devem ser dois. Sempre pensei em dois. Sentem um pouco antes de começar."', gain: { food: 20, water: 20, core: 1 } },
          ] },
      ],
      discover: ['dna_bank'],
      log: { title: 'Inventário da Arca', author: 'Dra. Ilse Varga', text: 'Quarenta e uma mil espécies. Faltam as que ninguém tinha descrito ainda. Comecem pelas pequenas: sem abelha não há flor, sem flor não há lebre. E tenham paciência com os cervos. Eles são teimosos. Eu gostava disso neles.' },
      after: [{ who: 'maya', text: 'Ela arrumou a mesa para nós. Cento e doze anos atrás.' }, { who: 'alex', text: 'Então a gente senta.' }],
    },
    {
      id: 'prometeu', name: 'Complexo Prometeu', kind: 'complex', bearing: 275, dist: 172, time: 20, radius: 7, hazard: 0.4,
      steps: [
        { text: 'A cratera tem um quilômetro de vidro. No centro, a torre do primeiro Núcleo, fria. Nada cresce em volta. Nada nunca cresceu.',
          choices: [
            { label: 'Acessar o núcleo de comando', result: 'O registro da última ativação tem onze assinaturas e um campo de observações em branco.', gain: { core: 1, magnet: 6 } },
            { label: 'Medir a radiação antes de entrar', who: 'maya', result: 'Maya encontra um caminho limpo pela lateral. Demora, mas ninguém se machuca.', gain: { alloy: 10, magnet: 6 } },
          ] },
        { text: 'As plantas completas do Núcleo estão no cofre. Mas a caligrafia nas margens não é de Varga, nem de ninguém da Hélice. E a língua não é de Eden.',
          choices: [
            { label: 'Levar as plantas', result: 'ÍRIS compara os símbolos com seus arquivos. Há uma única correspondência: um planeta chamado Nexus-07.', discover: 'bp_core' },
          ] },
      ],
      discover: ['bp_core'],
      log: { title: 'Ata da ativação', author: 'Conselho da Hélice', text: 'Aprovada por unanimidade a ativação imediata. Registre-se que a consultora externa, representante dos fornecedores da tecnologia, recomendou aguardar "até o mundo estar pronto". Registre-se que ela foi agradecida e dispensada.' },
      after: [{ who: 'alex', text: 'Fornecedores? Que fornecedores?' }, { who: 'iris', text: 'Sem dados. Por enquanto.' }],
    },
  ],
  events: {
    pool: [{ id: 'sandstorm', w: 4 }, { id: 'heatwave', w: 3 }, { id: 'blackout', w: 1.2 }, { id: 'leak', w: 0.8 }],
    first: 780, every: [330, 520], power: 0.8,
  },
  chatter: [
    { when: 'first:sandstorm', lines: [{ who: 'iris', text: 'Parede de poeira se aproximando. Os painéis vão render pouco e quem estiver fora vai sofrer.' }, { who: 'alex', text: 'Uma torre de proteção resolveria. Anotado.' }] },
    { when: 'first:heatwave', lines: [{ who: 'maya', text: 'O ar está tremendo. Vamos beber água antes de sentir sede.' }] },
    { when: 'green:5', lines: [{ who: 'maya', text: 'O vento mudou de som. Tem folha nele agora.' }] },
    { when: 'river', lines: [{ who: 'alex', text: 'O leito do rio está correndo. Pulei por cima dele a semana inteira sem perceber que era um rio.' }] },
    { when: 'species:insect', lines: [{ who: 'maya', text: 'Uma abelha pousou no meu capacete. Fiquei cinco minutos sem me mexer.' }] },
    { when: 'species:bird', lines: [{ who: 'alex', text: 'Acordei com barulho e achei que era alarme. Era passarinho.' }] },
    { when: 'species:deer', lines: [{ who: 'maya', text: 'Teimosos. Ela avisou.' }] },
    { when: 'helmet', lines: [{ who: 'iris', text: 'Atenção: capacetes não são mais necessários ao ar livre.' }] },
  ],
  ending: {
    title: 'Um novo mundo',
    text: [
      'A onda saiu do Núcleo e deu a volta no planeta em menos de dois minutos. Onde ela passou, o chão lembrou o que era.',
      'Choveu na Vila Cedro. A água subiu até a primeira marca na porta da escola, e parou ali, como se soubesse ler.',
      'Maya plantou as sementes de Lia na beira do mar.',
    ],
    next: 'ÍRIS captou um sinal ao amanhecer. A assinatura é a mesma do Núcleo, mas mais antiga. Origem: Nexus-07. Alguém forneceu esta máquina a Eden, e esse alguém destruiu o próprio mundo com ela.',
  },
};
