import type { Bag } from './resources';
import type { EnvState } from '../sim/state';
import type { MultKey } from './techs';

/** Espécies que o planeta perdeu há muito tempo. Os ossos contam como trazê-las de volta. */
export type SpId = 'dodo' | 'trike' | 'mammoth' | 'glypto' | 'crest' | 'trilo';
export const FOSSIL = {
  /** Ossos por esqueleto, segundos de escavação por osso e de estudo no viveiro. */ parts: 3, dig: 16, study: 90,
  /** Incubação, dias até o filhote ficar pronto e dias até a população se firmar. */ egg: 70, raise: 1, grow: 3,
  /** Preço de cada tentativa e distância em que uma pessoa percebe um sítio. */ cost: { water: 10, food: 8, crystal: 1 } as Bag, near: 9,
  sites: 9,
};
export type NestKey = 'heat' | 'food' | 'bed';
export const NEST: Record<NestKey, { name: string; icon: string; opts: [string, string, string] }> = {
  heat: { name: 'Calor', icon: 'thermo', opts: ['Frio', 'Ameno', 'Quente'] }, food: { name: 'Alimento', icon: 'hive', opts: ['Capim e folhas', 'Sementes e frutas', 'Algas e peixe'] }, bed: { name: 'Ninho', icon: 'leafy', opts: ['Areia', 'Musgo', 'Água'] },
};
export interface SpDef {
  id: SpId; name: string; plural: string; color: string; desc: string;
  /** Três pistas, reveladas durante o estudo, e a resposta de cada uma. */ clues: [string, string, string]; nest: Record<NestKey, 0 | 1 | 2>;
  /** Condições para soltar e como dizer o que falta. */ ok: (e: EnvState) => string | null;
  bonus: { k: MultKey; v: number; text: string }; bio: number; realm: 'land' | 'air' | 'sea' | 'snow';
  first: string; fact: string;
}
const need = (v: number, min: number, t: string) => (v >= min ? null : `${t} (${Math.floor(v)} de ${min}%)`);
export const EXTINCT: SpDef[] = [
  { id: 'dodo', name: 'Dodô-da-campina', plural: 'Dodôs-da-campina', color: '#c9a46b', desc: 'Uma ave redonda que esqueceu como se voa e nunca sentiu falta.', nest: { heat: 1, food: 1, bed: 1 }, realm: 'land',
    clues: ['Os ossos das pernas são ocos: não aguentava nem geada, nem calor de deserto.', 'Na moela havia pedrinhas gastas, do tipo que quebra casca de semente.', 'O barro em volta do ovo guardou a marca de um tapete macio e úmido.'], ok: (e) => need(e.veg, 14, 'Vegetação'), bonus: { k: 'regen', v: 1.08, text: 'Espalha sementes: natureza 8% mais rápida' }, bio: 3,
    first: 'Os dodôs voltaram. O primeiro tropeçou, olhou em volta para ver se alguém viu e seguiu.', fact: 'Engole sementes inteiras e planta árvores por onde passa, sem saber que é jardineiro.' },
  { id: 'trike', name: 'Tricórnio-anão', plural: 'Tricórnios-anões', color: '#7f9a5c', desc: 'Três chifres, um escudo na nuca e o tamanho de uma ovelha.', nest: { heat: 2, food: 0, bed: 0 }, realm: 'land',
    clues: ['A placa da nuca é cheia de vasos: servia para jogar calor fora. Muito calor.', 'Dentes em tesoura, gastos na horizontal. Mastigava coisa dura e fibrosa, o dia todo.', 'As cascas dos ovos estavam cobertas por grãos soltos e secos, de quartzo.'], ok: (e) => need(e.soil, 34, 'Solo') ?? need(e.veg, 18, 'Vegetação'), bonus: { k: 'crop', v: 1.08, text: 'Revira a terra: colheitas 8% maiores' }, bio: 4,
    first: 'Um tricórnio mediu forças com uma pedra. A pedra ganhou, mas ele não admite.', fact: 'Cada um tem um desenho diferente na placa da nuca, como uma impressão digital.' },
  { id: 'mammoth', name: 'Mamute-anão', plural: 'Mamutes-anões', color: '#8a5a3c', desc: 'Lã até o chão, tromba curiosa e a altura de uma pessoa.', nest: { heat: 0, food: 0, bed: 1 }, realm: 'snow',
    clues: ['Pelo duplo, com três dedos de gordura embaixo. Este nunca pediu cobertor.', 'Molares com ranhuras em lixa, próprios para arrancar tufos do chão.', 'Deitava sobre almofadas verdes que crescem devagar, na sombra úmida das pedras.'], ok: (e) => need(e.veg, 16, 'Vegetação') ?? need(e.air, 40, 'Ar limpo'), bonus: { k: 'cold', v: 0.9, text: 'A lã que ele solta vira forro: todos sentem 10% menos frio' }, bio: 4,
    first: 'Os mamutes tomaram o caminho da neve sem ninguém mostrar. Eles lembravam.', fact: 'Conversa por sons tão graves que só se escuta com os pés.' },
  { id: 'glypto', name: 'Gliptodonte', plural: 'Gliptodontes', color: '#a98d6a', desc: 'Um tatu do tamanho de um carrinho de mão, com teto solar.', nest: { heat: 2, food: 1, bed: 1 }, realm: 'land',
    clues: ['A carapaça tem respiros: vivia debaixo de sol forte, sem árvore por perto.', 'O focinho curto vasculhava o chão atrás de coisas pequenas, doces e redondas.', 'O filhote dormia enrolado numa cama verde, que a mãe trocava todo dia.'], ok: (e) => need(e.soil, 30, 'Solo') ?? need(e.bio, 18, 'Biodiversidade'), bonus: { k: 'gather', v: 1.08, text: 'Abre trilhas e tocas: coleta 8% mais rápida' }, bio: 3,
    first: 'Um gliptodonte dormiu no meio do caminho. O caminho agora faz uma curva.', fact: 'A carapaça tem mais de mil pecinhas, e nenhuma é igual à outra.' },
  { id: 'crest', name: 'Planador-de-crista', plural: 'Planadores-de-crista', color: '#e07a4a', desc: 'Asas de couro fino e uma crista que serve de leme e de vaidade.', nest: { heat: 2, food: 2, bed: 0 }, realm: 'air',
    clues: ['As asas precisavam de ar quente subindo do chão para sair do lugar.', 'Entre as costelas havia espinhas. Não eram dele.', 'Punha os ovos em praias e dunas, meio enterrados, e deixava o sol trabalhar.'], ok: (e) => need(e.press, 45, 'Pressão do ar') ?? need(e.hydro, 24, 'Água nos mares'), bonus: { k: 'research', v: 1.08, text: 'Vê-los voar dá ideias: pesquisa 8% mais rápida' }, bio: 3,
    first: 'O primeiro planador saltou do penhasco, e a colônia inteira prendeu a respiração. Ele não.', fact: 'Passa semanas no ar. Dorme um lado do cérebro de cada vez.' },
  { id: 'trilo', name: 'Trilobita-azul', plural: 'Trilobitas-azuis', color: '#4f8fe0', desc: 'Um bichinho em gomos, com olhos de cristal. Já era velho quando tudo era novo.', nest: { heat: 0, food: 2, bed: 2 }, realm: 'sea',
    clues: ['Os cristais dos olhos só se formam devagar assim em lugar gelado e escuro.', 'Nas patas, restos de lodo verde. Era faxineiro do fundo.', 'Todos os fósseis estavam na mesma posição, como quem boia até pousar.'], ok: (e) => need(e.hydro, 26, 'Água nos mares') ?? need(e.waterQ, 36, 'Água limpa'), bonus: { k: 'boat', v: 1.1, text: 'Limpa os cascos e a água: barcos 10% mais rápidos' }, bio: 4,
    first: 'As trilobitas desceram a rampa em fila indiana e sumiram na água sem olhar para trás.', fact: 'Quando se assusta, enrola em uma bolinha perfeita.' },
];
export const EXT = Object.fromEntries(EXTINCT.map((s) => [s.id, s])) as Record<SpId, SpDef>;
export const SP_IDS = EXTINCT.map((s) => s.id);
export const PIECES = ['Crânio', 'Costelas', 'Patas'];
