import { game } from '../game/game';

/** Celular deitado: pouca altura. O mesmo critério vale no CSS (`@media (orientation: landscape) and (max-height: 500px)`). */
export const LAND = '(orientation: landscape) and (max-height: 500px)';
const land = matchMedia(LAND);
export const lying = () => land.matches;
/** Celular em pé: pouca largura. No CSS, `@media (max-width: 760px) and (min-height: 501px)`. */
export const upright = () => innerWidth <= 760 && !land.matches;
export const phone = () => land.matches || innerWidth <= 760;
/** Tela de toque: os textos falam em tocar, não em clicar. */
export const touch = () => matchMedia('(pointer: coarse)').matches;

let wait = 0;
addEventListener('resize', () => { clearTimeout(wait); wait = window.setTimeout(() => game.ui(), 60); });

/** No navegador do celular, a tela cheia esconde as barras e permite prender a posição deitada. O aplicativo já abre assim. */
export const inApp = () => /PlanetRebornApp/.test(navigator.userAgent);
export const canFull = () => touch() && document.fullscreenEnabled === true && !inApp();
export const isFull = () => !!document.fullscreenElement;
document.addEventListener('fullscreenchange', () => game.ui());
export async function toggleFull() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape').catch(() => {}); }
  } catch { game.note('O navegador não permitiu a tela cheia'); }
}
