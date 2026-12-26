/** Central de comando: câmeras espalhadas pela vila e um painel para mandar ajuda sem sair da sala. */
export const CENTRAL = {
  cams: 6, /** Aviso de tempestades: quanto mais cedo ele chega. */ warn: 1.6, /** Oficinas e coletas mais afinadas pelo rádio. */ speed: 1.06, gather: 1.06, /** Quantas pessoas vão em cada pedido de ajuda. */ help: 2, /** Segundos entre um pedido e outro para o mesmo lugar. */ again: 12,
  /** Segundos em que a câmera automática fica em cada acontecimento. */ hold: 9,
};
export type CamGroup = 'especial' | 'pessoas' | 'vila' | 'mundo';
export const CAM_GROUPS: { id: CamGroup; name: string }[] = [{ id: 'especial', name: 'Especiais' }, { id: 'pessoas', name: 'Pessoas' }, { id: 'vila', name: 'Vila' }, { id: 'mundo', name: 'Mundo' }];
/** Construções que valem uma câmera, com o afastamento de cada uma. */
export const CAM_BUILDINGS: Partial<Record<import('./buildings').BId, number>> = { field: 17, greenhouse: 17, workshop: 18, lab: 19, medlab: 19, home: 20, cityhall: 24, museum: 24, harbor: 24, canoeDock: 20, launchPad: 34, balloonPad: 26, observatory: 24, hall: 20, garage: 22, viveiro: 20, windBig: 46, hydro: 28, rescuePost: 20, atelier: 18, hive: 15, bath: 20, planetCore: 44, factory: 24, mangrove: 24 };
