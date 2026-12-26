/** Campo de proteção: torres próximas formam uma única cúpula. */
export const SHIELD = {
  /** Raio que cada nível acrescenta e o que cada torre a mais acrescenta a todas do campo (com teto). */ level: 0.25, grow: 0.06, growMax: 0.36,
  /** Quanto os campos se misturam (m): é o que apaga a emenda entre duas torres. */ blend: 11,
  /** Dano que atravessa o campo: com uma torre, por torre a mais e o mínimo. */ leak: 0.12, more: 0.55, min: 0.03,
  /** A partir de quantas torres o campo também barra a radiação solar. */ flare: 3,
  /** Energia que um raio absorvido devolve à rede, por torre. */ bolt: 220,
  /** Altura da cúpula em relação ao raio. */ tall: 0.6,
};
