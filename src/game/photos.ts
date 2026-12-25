import type { Sim } from '../sim/sim';
import type { Photo } from '../sim/state';

/** Fotos guardadas em cada partida: a primeira nunca sai, para sempre haver um "antes". */
export const PHOTO_MAX = 10;
export function addPhoto(sim: Sim, p: Photo) {
  const l = sim.s.photos; l.push(p);
  while (l.length > PHOTO_MAX) { const i = l.findIndex((x, k) => k > 0 && k < l.length - 1 && x.auto); l.splice(i > 0 ? i : 1, 1); }
}

/** O aplicativo Android grava a imagem na galeria; no navegador, ela é baixada. */
interface Shell { savePhoto?: (base64: string, name: string) => string }
const shell = () => (window as unknown as { PlanetShell?: Shell }).PlanetShell;
/** Páginas embutidas em outra não podem baixar arquivos: a foto abre inteira, para salvar pelo menu do navegador. */
const embedded = () => { try { return window.self !== window.top; } catch { return true; } };
function showPicture(img: string) {
  const box = document.createElement('div'), pic = new Image(), tip = document.createElement('p'), out = document.createElement('button'); box.className = 'fullpic'; pic.src = img; pic.alt = 'Foto da colônia'; out.className = 'btn small'; out.textContent = 'Fechar';
  tip.textContent = matchMedia('(pointer: coarse)').matches ? 'Segure o dedo na foto e escolha salvar a imagem.' : 'Clique com o botão direito na foto e escolha salvar a imagem.';
  for (const e of ['contextmenu', 'pointerdown', 'pointerup', 'touchstart', 'keydown']) box.addEventListener(e, (v) => v.stopPropagation()); out.onclick = () => box.remove(); box.append(pic, tip, out); document.body.append(box); out.focus();
}
export async function savePicture(img: string, name: string): Promise<{ ok: boolean; text: string }> {
  const d = new Date(), file = `${name}-${[d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join('')}.jpg`;
  try {
    const s = shell(); if (s?.savePhoto) { const at = s.savePhoto(img.slice(img.indexOf(',') + 1), file); return at ? { ok: true, text: `Foto salva em ${at}` } : { ok: false, text: 'O aparelho não deixou salvar a foto. Ela continua no álbum da partida.' }; }
    if (embedded()) { showPicture(img); return { ok: true, text: 'Foto aberta em tela cheia para salvar' }; }
    const a = document.createElement('a'); a.href = img; a.download = file; document.body.appendChild(a); a.click(); a.remove(); return { ok: true, text: 'Foto enviada para os downloads' };
  } catch { return { ok: false, text: 'Não foi possível salvar a foto. Ela continua no álbum da partida.' }; }
}
