import type { CampaignId } from './campaigns/types';
import type { Bag } from './resources';

/** Submarino: um por colônia, mora no porto. */
export const SUB = {
  cost: { alloy: 10, glass: 12, battery: 6, electronics: 6, parts: 8 } as Bag, time: 55,
  speed: 4.2, dive: 0.7, seats: 2,
  /** Reserva de ar do mergulho (0 a 100) e quanto custa cada sala; mais uma pessoa a bordo poupa ar. */
  air: 100, room: [22, 38], mate: 0.82, refill: 1.6,
  /** Tempo de cada sala e quanto a equipe espera a sua ordem antes de subir. */
  look: 7, wait: 80, kg: 34,
  names: { eden: 'Jangada Funda', nexus: 'Concórdia', helios: 'Olho-d\'Água', boreas: 'Dona Foca' } as Record<CampaignId, string>,
};
/** Recifes: o que custa replantar, quantos dias leva e o que devolve crescido. */
export const CORAL = { cost: { stone: 8, seeds: 6, compost: 2 } as Bag, days: 2.5, minQ: 32, fish: 0.12, water: 0.12, charm: 4 };

export type DeepKind = 'hall' | 'wreck' | 'coral' | 'vent';
export interface RoomDef { text: string; gain: Bag }
export interface DeepDef { id: string; kind: DeepKind; name: string; desc: string; rooms: RoomDef[]; relic?: string }
const r = (text: string, gain: Bag): RoomDef => ({ text, gain });

export const CITY_NAME: Record<CampaignId, string> = { eden: 'Porto Cedro', nexus: 'Cais Neutro', helios: 'Vila da Represa', boreas: 'Farol de Baixo' };
/** Lugares do fundo do mar, iguais em estrutura nos quatro planetas. Cada sala custa ar. */
export const DEEPS: DeepDef[] = [
  { id: 'plaza', kind: 'hall', name: 'Praça das Marés', desc: 'O centro da cidade que o mar cobriu. Os bancos ainda estão virados uns para os outros.', relic: 'd_bell', rooms: [
    r('O coreto está inteiro. Um cardume ensaia onde ficava a banda.', { copper: 10, glass: 4 }),
    r('No café da esquina as mesas continuam postas. As xícaras viraram casa de caranguejo.', { plates: 8, crystal: 1 }),
    r('No fundo da praça, um sino. Ele não caiu: foi deitado no chão com cuidado, sobre almofadas que já não existem.', { alloy: 5, copper: 12 })] },
  { id: 'library', kind: 'hall', name: 'Biblioteca', desc: 'Portas de bronze, seladas com cera. Alguém quis que o mar esperasse do lado de fora.', relic: 'd_book', rooms: [
    r('A primeira sala está seca. Cheira a papel. Ninguém fala alto, por hábito.', { electronics: 5, glass: 5 }),
    r('Um mapa na parede mostra o mar subindo, ano a ano. Na última linha alguém escreveu: "daqui para baixo, deixamos para os peixes".', { crystal: 2, parts: 5 }),
    r('A sala infantil ficou por último na evacuação. Cada almofada tem um livro em cima, para ninguém perder a página.', { solarcell: 3, polymer: 4 })] },
  { id: 'station', kind: 'hall', name: 'Estação Central', desc: 'Os trilhos entram na água de um lado e saem do outro lado do mundo.', relic: 'd_clock', rooms: [
    r('O quadro de partidas travou em "embarque encerrado". Embaixo, uma plaquinha: "Todos embarcaram. Conferido três vezes."', { plates: 10, parts: 6 }),
    r('No último vagão, malas arrumadas que ninguém levou. Em cada uma, um bilhete: "para quem precisar".', { fiber: 12, battery: 4 }),
    r('O relógio grande parou às seis e doze. O ponteiro dos segundos ainda treme quando a correnteza passa.', { magnet: 3, alloy: 6 })] },
  { id: 'garden', kind: 'hall', name: 'Jardim de Inverno', desc: 'Uma cúpula de vidro inteira, no escuro, com uma bolha de ar do tamanho de uma casa.', relic: 'd_shell', rooms: [
    r('Lá dentro ainda existe ar, o mesmo de um século atrás. Dentro da bolha, uma samambaia.', { seeds: 16, glass: 6 }),
    r('Os canteiros têm placas com nomes de famílias. Os vasos sumiram: foram levados no colo.', { seeds: 12, compost: 8 }),
    r('No meio do jardim, uma fonte seca debaixo de vinte metros de água. Alguém tinha senso de humor.', { crystal: 3, honey: 4 })] },
  { id: 'wreck1', kind: 'wreck', name: 'Cargueiro tombado', desc: 'Deitado de lado, como quem dorme. O casco está cheio de janelas novas.', rooms: [
    r('O porão da frente ainda guarda placas empilhadas, separadas por jornal.', { plates: 12, iron: 14 }),
    r('Na cabine, o diário de bordo termina com: "tripulação toda no bote, inclusive o gato".', { parts: 8, electronics: 4 })] },
  { id: 'wreck2', kind: 'wreck', name: 'Barco de pesquisa', desc: 'Pequeno, cheio de instrumentos e com um nome apagado na proa.', relic: 'd_lens', rooms: [
    r('Os frascos do laboratório continuam nas prateleiras, em ordem alfabética.', { filter: 4, polymer: 5 }),
    r('Mediam a temperatura do mar todos os dias. A última anotação diz: "voltaremos quando esfriar".', { crystal: 2, battery: 5 })] },
  { id: 'vent', kind: 'vent', name: 'Fonte quente', desc: 'O fundo solta água fervendo, e em volta dela nunca faltou vida, nem no pior ano.', rooms: [
    r('Torres de mineral crescem em volta do calor. O braço do submarino recolhe algumas.', { copper: 16, silicon: 10 }),
    r('Vermes gigantes, brancos e vermelhos, balançam como um campo de flores. Eles nunca souberam que o mundo acabou.', { crystal: 3, coal: 12 })] },
  { id: 'coral1', kind: 'coral', name: 'Recife do Meio-Dia', desc: 'Só o esqueleto branco. Coral não morre de uma vez: ele espera um pouco.', rooms: [] },
  { id: 'coral2', kind: 'coral', name: 'Recife das Mãos', desc: 'Cada galho parece uma mão aberta. Perto deles a água é morna.', rooms: [] },
  { id: 'coral3', kind: 'coral', name: 'Recife Pequeno', desc: 'Do tamanho de um quintal. Já foi maternidade de meio oceano.', rooms: [] },
];
export const DEEP = Object.fromEntries(DEEPS.map((d) => [d.id, d])) as Record<string, DeepDef>;
/** O fim da história da cidade, quando os quatro lugares foram vistos por inteiro. */
export const CITY_END: Record<CampaignId, string> = {
  eden: 'Porto Cedro não afundou de surpresa. Quando os cientistas avisaram, a cidade votou, fez as malas e deixou tudo arrumado para o mar. Foi a única cidade do planeta que ouviu.',
  nexus: 'O Cais Neutro nunca escolheu um lado. Quando as bombas chegaram perto, os dois exércitos pararam por três dias para a cidade sair. Os três dias não estão em nenhum livro de guerra. Agora estão no museu.',
  helios: 'A Vila da Represa abriu as próprias comportas. Afundou as casas para guardar água para o planeta inteiro. O lago que salvou os outros é esta cidade.',
  boreas: 'O Farol de Baixo congelou com as luzes acesas e ninguém dentro. Os moradores foram para Dormitório e deixaram uma lâmpada ligada, para o mar não se sentir sozinho.',
};
