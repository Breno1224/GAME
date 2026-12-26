/** Sondas distantes: um gigante gasoso e uma lua de gelo, longe demais para gente ir. */
export type FarId = 'giant' | 'ice';
export type ToolId = 'cam' | 'ear' | 'cup';
export interface FarStage { id: string; name: string; say: string; finds: Record<ToolId, { name: string; text: string }> }
export interface FarDef { id: FarId; name: string; kind: string; icon: string; c: string; say: string; relic: string; prize: { k: import('./techs').MultKey; v: number; text: string }; stages: [FarStage, FarStage, FarStage] }
export const FAR = { /** Segundos de viagem, energia por instrumento, por manobra, e quanto o sinal demora. */ cruise: 300, tool: 17, move: 8, signal: 14, /** Pesquisa por achado, e o bônus que fica. */ sci: 26, keep: 0.01 };
export const TOOLS: Record<ToolId, { name: string; icon: string; say: string }> = {
  cam: { name: 'Câmera', icon: 'camera', say: 'Uma foto por minuto, com muita paciência' }, ear: { name: 'Ouvido', icon: 'radio', say: 'Escuta o que não faz som' }, cup: { name: 'Coletor', icon: 'bucket', say: 'Prova um pouco do lugar' },
};
export const FARS: FarDef[] = [
  { id: 'giant', name: 'Ourém', kind: 'Gigante gasoso', icon: 'planet', c: '#e8b07a', relic: 'k_gas', say: 'Caberiam mil e trezentos planetas como o nosso lá dentro, e ainda sobraria lugar para sentar.', prize: { k: 'rocket', v: 1.12, text: 'Foguetes montados 12% mais rápido' }, stages: [
    { id: 'far', name: 'Chegada', say: 'O gigante enche a janela. As faixas correm em sentidos opostos, sem nunca bater.', finds: {
      cam: { name: 'A mancha que não para', text: 'Uma tempestade maior que o nosso planeta gira há pelo menos quatro séculos. Ninguém contou a ela que tempestade passa.' },
      ear: { name: 'O gigante canta', text: 'O campo magnético zumbe como um coral de baleias. A ÍRIS ouviu a gravação três vezes e disse que era para calibrar.' },
      cup: { name: 'Vento de lugar nenhum', text: 'Grãos vindos de fora do nosso sistema, mais velhos que o Sol. Entraram no pote sem pedir licença.' } } },
    { id: 'rings', name: 'Os anéis', say: 'De longe parecem disco. De perto são bilhões de pedras de gelo dividindo a mesma estrada.', finds: {
      cam: { name: 'Luas pastoras', text: 'Duas luas pequenas correm dos dois lados do anel e mantêm as pedras na linha, como cachorros com um rebanho.' },
      ear: { name: 'Chuva de sinos', text: 'O gelo bate de leve no casco, e cada batida tem uma nota. Alguém já fez uma música com elas.' },
      cup: { name: 'Gelo jovem', text: 'Os anéis são mais novos que os dinossauros eram. Uma lua chegou perto demais e virou colar.' } } },
    { id: 'dive', name: 'O mergulho', say: 'A sonda não volta deste. Ela desce contando o que vê, até a voz sumir.', finds: {
      cam: { name: 'Catedrais de nuvem', text: 'Torres de nuvem com cinquenta quilômetros de altura, douradas por baixo. A última foto está um pouco tremida. Está ótima.' },
      ear: { name: 'Raios do tamanho de países', text: 'O trovão leva um minuto para passar. Lá dentro, trovão é o silêncio entre dois trovões.' },
      cup: { name: 'Chuva de diamante', text: 'Lá embaixo a pressão espreme o carbono até virar diamante, e ele cai como garoa. Ninguém com bolso por perto.' } } },
  ] },
  { id: 'ice', name: 'Alva', kind: 'Lua de gelo', icon: 'moonhab', c: '#8fd8ff', relic: 'k_drop', say: 'Uma casca de gelo rachada e, embaixo dela, mais água que em todos os nossos mares.', prize: { k: 'crop', v: 1.08, text: 'Colheitas 8% maiores, com o que se aprendeu sobre viver no escuro' }, stages: [
    { id: 'orbit', name: 'A casca', say: 'Branca, lisa e toda riscada, como uma mesa onde alguém patinou a vida inteira.', finds: {
      cam: { name: 'Riscos que se mexem', text: 'As rachaduras abrem e fecham a cada volta. A lua respira, bem devagar.' },
      ear: { name: 'O mar escondido', text: 'O campo magnético só faz sentido se houver água salgada lá embaixo. Muita. A equipe conferiu a conta quatro vezes, de mãos dadas.' },
      cup: { name: 'Sal na neve', text: 'A neve da superfície tem gosto de mar. Quem provou foi um sensor, e ele gostou.' } } },
    { id: 'plume', name: 'Os jatos', say: 'Do polo sul saem colunas de vapor que viram neve antes de cair. A sonda passa pelo meio.', finds: {
      cam: { name: 'Neve para cima', text: 'Os jatos sobem cem quilômetros. Metade cai de volta e metade vira anel. Um floco decidiu grudar na lente.' },
      ear: { name: 'O fundo é quente', text: 'O vapor traz grãos que só se formam em água a noventa graus. Existe uma fogueira no fundo daquele mar.' },
      cup: { name: 'Sopa', text: 'Carbono, nitrogênio, fósforo e calor: os ingredientes todos na mesma panela. Falta saber se alguém ligou o fogo.' } } },
    { id: 'under', name: 'O mar debaixo do gelo', say: 'A sonda pousa, aquece a ponta e desce derretendo o caminho. Três quilômetros depois, a luz dela encontra água.', finds: {
      cam: { name: 'Alguém', text: 'Uma luzinha azul passou na frente da câmera. Depois outra. Depois elas vieram ver o que era a sonda. Não somos os únicos.' },
      ear: { name: 'Cliques no escuro', text: 'Estalos curtos, em grupos de três. Quando a sonda repetiu três, o mar inteiro ficou quieto. E então respondeu com quatro.' },
      cup: { name: 'Vizinhança', text: 'Células com paredes de vidro, do tamanho de um grão de sal. A colônia decidiu por unanimidade: ninguém incomoda. Só visita.' } } },
  ] },
];
export const FARD = Object.fromEntries(FARS.map((f) => [f.id, f])) as Record<FarId, FarDef>;
