import type { CampaignId } from './campaigns/types';
import type { MultKey } from './techs';

/** Guia de animais e plantas: uma página por espécie, preenchida com uma foto tirada pelo jogador. */
export type ChapterId = 'beasts' | 'plants' | 'legends' | 'past';
export interface PageDef { id: string; ch: ChapterId; name: string; sci: string; hint: string; facts: [string, string, string]; only?: CampaignId; ice?: boolean }
export interface ChapterDef { id: ChapterId; name: string; icon: string; bonus: { k: MultKey; v: number; text: string } }
export const CHAPTERS: ChapterDef[] = [
  { id: 'beasts', name: 'Animais', icon: 'paw', bonus: { k: 'regen', v: 1.08, text: 'A natureza se regenera 8% mais rápido' } }, { id: 'plants', name: 'Plantas', icon: 'leafy', bonus: { k: 'crop', v: 1.08, text: 'Colheitas 8% maiores' } },
  { id: 'legends', name: 'Lendas', icon: 'legend', bonus: { k: 'rest', v: 1.1, text: 'Todos descansam 10% mais rápido' } }, { id: 'past', name: 'De volta do passado', icon: 'bone', bonus: { k: 'research', v: 1.1, text: 'Pesquisas 10% mais rápidas' } },
];
/** Estrelas: 1 basta para a página; 3 é retrato de capa. Distância em metros e quanto do quadro. */
export const GUIDE = { near: [62, 34, 17], off: 0.92, mid: 0.62, center: 0.3 };
export const PAGES: PageDef[] = [
  { id: 'insect', ch: 'beasts', name: 'Abelha-de-areia', sci: 'Apis arenaria', hint: 'Perto das flores, de dia. Aproxime bem a câmera.', facts: ['Avisa as outras onde há flor com uma dancinha em forma de oito.', 'Sobreviveu à queda dentro de uma parede oca, por noventa gerações.', 'Uma colher de mel é o trabalho de uma vida inteira de doze delas.'] },
  { id: 'butterfly', ch: 'beasts', name: 'Borboleta-de-vitral', sci: 'Morpho vitralis', hint: 'Voa baixo, sobre os campos floridos.', facts: ['Sente gosto com os pés: pisa na folha para saber se é boa.', 'As cores não são tinta. São escamas que dobram a luz.', 'Quando chove, dorme de cabeça para baixo sob a mesma folha de sempre.'] },
  { id: 'bird', ch: 'beasts', name: 'Garça-do-sal', sci: 'Ardea salina', hint: 'Cruza o céu em bando e pousa nas margens.', facts: ['O bando se reveza na ponta: quem vai na frente se cansa pelos outros.', 'Leva sementes grudadas nas penas e planta sem querer.', 'Dorme numa perna só para esquentar a outra.'] },
  { id: 'hare', ch: 'beasts', name: 'Lebre-da-duna', sci: 'Lepus dunae', hint: 'Solta pelo Centro de Biodiversidade, corre pelo verde.', facts: ['As orelhas são radiadores: por elas passa o calor do corpo.', 'Dá pulinhos sem motivo quando está contente.', 'Uma toca tem sempre duas saídas. Às vezes três.'] },
  { id: 'deer', ch: 'beasts', name: 'Cervo-âmbar', sci: 'Cervus electrum', hint: 'O último a voltar. Precisa de mata e ar bom.', facts: ['Troca a galhada todo ano. Os ratos comem a antiga, pelo cálcio.', 'Os filhotes nascem sem cheiro, para ninguém os encontrar.', 'Onde ele fica é porque o lugar já se sustenta sozinho.'] },
  { id: 'fish', ch: 'beasts', name: 'Peixe-brasa', sci: 'Carassius ignis', hint: 'Nos rios, lagos e mares cheios. Alguns saltam.', facts: ['Um cardume não tem chefe: cada um copia os sete vizinhos mais próximos.', 'Salta para se livrar de parasitas. E, ao que parece, por gosto.', 'Ouve com o corpo inteiro.'] },
  { id: 'frog', ch: 'beasts', name: 'Sapo-de-margem', sci: 'Bufo ripensis', hint: 'Nas beiradas da água.', facts: ['Bebe água pela barriga, sentando na poça.', 'Come cem mosquitos por noite, sem reclamar do cardápio.', 'Cada macho canta em um tom, e as fêmeas escolhem o mais grave.'] },
  { id: 'penguin', ch: 'beasts', name: 'Pinguim-de-gravata', sci: 'Aptenodytes vestitus', hint: 'Só nos polos, na beira da neve, quando o ar melhora.', facts: ['Dá uma pedrinha de presente para quem quer conquistar. Escolhe a pedra por horas.', 'No frio, forma uma roda, e todos passam pelo meio, um de cada vez.', 'Anda mal, nada bem e escorrega de barriga porque é mais divertido.'] },
  { id: 'hive', ch: 'beasts', name: 'Colmeia', sci: 'Domus melliferae', hint: 'Construa uma Colmeia e fotografe de perto.', facts: ['Os favos são hexágonos porque não sobra canto nem falta parede.', 'No inverno, as abelhas tremem juntas para aquecer a rainha.', 'As operárias trocam de profissão a cada semana de vida.'] },

  { id: 'tree', ch: 'plants', name: 'Carvalho-de-poeira', sci: 'Quercus pulveris', hint: 'As árvores que resistiram, em todo o planeta.', facts: ['A raiz vai três vezes mais fundo do que a copa vai alto.', 'Conversa com as vizinhas por fungos, debaixo da terra.', 'Os anéis finos do tronco são os anos ruins. Os últimos voltaram a engrossar.'] },
  { id: 'bush', ch: 'plants', name: 'Arbusto-de-fibra', sci: 'Fibra tenax', hint: 'Moitas baixas espalhadas pela região.', facts: ['A fibra segura cem vezes o próprio peso.', 'As sementes esperam até quinze anos por uma chuva.', 'Cheira a chá quando se quebra um galho.'] },
  { id: 'flower', ch: 'plants', name: 'Campo de flores', sci: 'Flora rediviva', hint: 'Manchas coloridas na terra curada.', facts: ['As sementes estavam ali o tempo todo, dormindo sob a poeira.', 'Vira o rosto para o sol e, à noite, volta para o leste, à espera.', 'Tem desenhos que só as abelhas enxergam.'] },
  { id: 'crop', ch: 'plants', name: 'Trigo-do-recomeço', sci: 'Triticum novum', hint: 'Um campo de cultivo crescido ou no ponto de colher.', facts: ['Desceu com a primeira cápsula, num saquinho costurado à mão.', 'As raízes seguram a terra que o vento levava.', 'O primeiro pão ficou duro. Ninguém deixou migalha.'] },
  { id: 'sapling', ch: 'plants', name: 'Muda de esperança', sci: 'Arbor minor', hint: 'Uma muda plantada pela equipe.', facts: ['Cresce mais devagar quando ninguém passa por perto. Não há explicação.', 'Uma em cada três vira árvore. Com cuidado, duas.', 'As crianças dão nome a todas.'] },
  { id: 'coral', ch: 'plants', name: 'Coral-lanterna', sci: 'Corallium lucis', hint: 'Recifes no fundo do mar. Replante com o submarino.', facts: ['Não é planta nem pedra: são milhares de bichinhos dividindo um prédio.', 'Um dedo de altura por ano, sem pressa.', 'Brilha para devolver ao fundo a luz que sobra.'] },
];
/** Páginas das lendas e das espécies trazidas de volta saem das próprias listas do jogo. */
export const guideStars = (n: number) => ['', 'Boa foto', 'Bela foto', 'Retrato de capa'][n];
