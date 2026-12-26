import type { SaveData } from '../sim/save';
import { serialize } from '../sim/save';
import type { Sim } from '../sim/sim';
import type { CampaignId } from '../data/campaigns/types';
import { away } from '../sim/systems/orbit';
import { restoration } from '../sim/systems/environment';

const KEY = 'planet-reborn:';
export interface SlotInfo { slot: string; campaign: CampaignId; at: number; day: number; mission: number; green: number; time: number; /** Para as outras partidas, que veem esta como uma colônia vizinha. */ pop?: number; ended?: boolean }
const mem = new Map<string, string>();
/** O navegador pode negar o armazenamento; nesse caso o jogo guarda em memória e avisa. */
export const storage = {
  ok: true,
  get(k: string): string | null { try { return localStorage.getItem(KEY + k) ?? mem.get(k) ?? null; } catch { this.ok = false; return mem.get(k) ?? null; } },
  set(k: string, v: string): boolean { mem.set(k, v); try { localStorage.setItem(KEY + k, v); return true; } catch { this.ok = false; return false; } },
  del(k: string) { mem.delete(k); try { localStorage.removeItem(KEY + k); } catch { this.ok = false; } },
  keys(): string[] { const s = new Set(mem.keys()); try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith(KEY)) s.add(k.slice(KEY.length)); } } catch { this.ok = false; } return [...s]; },
};
export function saveGame(sim: Sim, slot: string): boolean {
  const d = serialize(sim), info: SlotInfo = { slot, campaign: d.campaign, at: d.savedAt, day: sim.day, mission: Math.max(0, sim.s.mission), green: restoration(sim), time: sim.s.time, pop: sim.s.colonists.length + away(sim).length, ended: sim.s.ended };
  const key = `save:${d.campaign}:${slot}`; let ok = storage.set(key, JSON.stringify(d));
  // Sem espaço: abre mão das fotos antes de perder a partida.
  const ph = d.state.photos; if (!ok && ph?.length) for (const keep of [ph.length > 2 ? [ph[0], ph[ph.length - 1]] : [], []]) { storage.ok = true; if ((ok = storage.set(key, JSON.stringify({ ...d, state: { ...d.state, photos: keep } })))) break; }
  storage.set(`info:${d.campaign}:${slot}`, JSON.stringify(info)); return ok;
}
export function loadGame(c: CampaignId, slot: string): SaveData | null { const t = storage.get(`save:${c}:${slot}`); if (!t) return null; try { return JSON.parse(t) as SaveData; } catch { return null; } }
export function deleteGame(c: CampaignId, slot: string) { storage.del(`save:${c}:${slot}`); storage.del(`info:${c}:${slot}`); }
export function listSaves(c: CampaignId): SlotInfo[] {
  return storage.keys().filter((k) => k.startsWith(`info:${c}:`)).map((k) => { try { return JSON.parse(storage.get(k)!) as SlotInfo; } catch { return null; } }).filter((x): x is SlotInfo => !!x).sort((a, b) => b.at - a.at);
}
export interface Settings { music: number; sfx: number; voice: boolean; shadows: boolean; effects: number; vegetation: number; resolution: number; bloom: boolean; pan: number; diag: boolean; /** A câmera acompanha os lançamentos. */ launchCam: boolean; seenHelp: boolean; /** Já andou pela vila: a dica dos controles não volta. */ walked: boolean; /** O guia inicial já foi concluído ou dispensado neste navegador. */ guided: boolean }
const DEF: Settings = { music: 0.5, sfx: 0.7, voice: false, shadows: true, effects: 1, vegetation: 1, resolution: 1, bloom: true, pan: 1, diag: false, launchCam: true, seenHelp: false, walked: false, guided: false };
export const settings: Settings = (() => { try { return { ...DEF, ...JSON.parse(storage.get('settings') ?? '{}') }; } catch { return { ...DEF }; } })();
export const saveSettings = () => storage.set('settings', JSON.stringify(settings));
