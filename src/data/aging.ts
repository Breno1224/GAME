/** Como os prédios acompanham o planeta. */
export const AGING = {
  /** Distância olhada em volta de cada prédio, em metros além da parede. */
  reach: 5,
  /** A partir de quanta vida as paredes ficam limpas e, depois, verdes. */
  clean: 0.125, green: 0.5,
  /** Segundos para ir de um extremo ao outro. */
  grow: 420, fade: 700,
  /** Um prédio verde se desgasta menos, enfeita a vila e, se for moradia, tem horta no telhado: um alimento a cada `roof` segundos. */
  guard: 0.35, charm: 0.6, charmMax: 10, roof: 50,
};
export const LOOKS = [
  { name: 'Castigado pela poeira', desc: 'Metal riscado e areia nos cantos. A cara muda quando houver vida em volta.' },
  { name: 'Limpo', desc: 'A chuva e o ar melhor levaram a poeira. Já dá para escolher uma cor.' },
  { name: 'Coberto de verde', desc: 'Trepadeiras nas paredes e plantas no telhado.' },
];
/** Cores de fachada. A primeira é a original do prédio. */
export const PAINTS = [
  { name: 'Original', c: '' }, { name: 'Terracota', c: '#e08a63' }, { name: 'Girassol', c: '#efc25a' }, { name: 'Menta', c: '#8fcfae' }, { name: 'Céu', c: '#86b9dd' }, { name: 'Lilás', c: '#b7a0dc' }, { name: 'Rosa', c: '#e79ab0' }, { name: 'Grafite', c: '#7b8790' },
];
