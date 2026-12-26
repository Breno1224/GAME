import { LensOver } from './lens';
import { CentralOver } from './central';
import { DecorOver } from './homes';
import { FarOver } from './skywatch';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { game } from '../game/game';
import { settings } from '../game/saves';
import { Actions, BannerV, Crew, Diag, Dialogue, Events, Indicators, Toasts, TopBar, Tracker } from './hud';
import { ModeBar } from './modebar';
import { Guide } from './tutorial';
import { Labels } from './labels';
import { Confirm, Ending, ErrorV, Intro, SceneV } from './overlays';
import { Panels } from './panels';
import { Pills } from './auto';
import { Selection } from './select';
import { Title } from './title';
import { VaultV } from './vault';
import { WalkHud } from './walk';
import { ArkHud, ArkOver } from './ark';

/** Dica única para qualquer elemento com data-tip. */
function Tip() {
  const [t, set] = useState<{ s: string; x: number; y: number; up: boolean } | null>(null);
  useEffect(() => { let cur: Element | null = null; const over = (e: Event) => { const el = (e.target as Element | null)?.closest?.('[data-tip]') ?? null; if (el === cur) return; cur = el; if (!el || (e as PointerEvent).pointerType === 'touch') return set(null); const r = el.getBoundingClientRect(), up = r.top > innerHeight * 0.55; set({ s: el.getAttribute('data-tip')!, x: Math.max(130, Math.min(innerWidth - 130, r.left + r.width / 2)), y: up ? r.top - 8 : r.bottom + 8, up }); }, off = () => { cur = null; set(null); }; addEventListener('pointerover', over); addEventListener('pointerdown', off); return () => { removeEventListener('pointerover', over); removeEventListener('pointerdown', off); }; }, []);
  return t ? <div class="tipbox" style={{ left: `${t.x}px`, top: `${t.y}px`, transform: `translate(-50%,${t.up ? '-100%' : '0'})` }}>{t.s}</div> : null;
}
export function App() {
  const [, tick] = useState(0), lb = useRef<HTMLDivElement>(null); useLayoutEffect(() => game.on(() => tick((n) => n + 1)), []);
  useEffect(() => { if (game.screen !== 'play' || !lb.current) return; const L = new Labels(lb.current, game); game.frameHook = () => L.update(); return () => { game.frameHook = null; L.dispose(); }; }, [game.screen, game.world]);
  if (game.screen === 'loading') return <div class="loading"><h1><span>Planet</span>Reborn</h1><p>Moldando o planeta</p><i /></div>;
  if (game.screen === 'title') return <><Title /><Confirm /><Tip /></>;
  const cine = !!game.intro || (!!game.ending && !game.ending.closed), sc = !!game.sim.s.scene, b = game.box;
  if (game.mode?.k === 'photo') return <><div class="labels" ref={lb} /><div class="hud clean"><Toasts /><div class="bottom"><ModeBar /></div></div><ErrorV /><Tip /></>;
  if (game.lensAt) return <><LensOver /><Toasts /><Confirm /><ErrorV /><Tip /></>;
  if (game.centralOpen) return <><CentralOver /><Toasts /><Confirm /><ErrorV /><Tip /></>;
  if (game.decorAt !== null && game.sim.b(game.decorAt)) return <><DecorOver /><Toasts /><Confirm /><ErrorV /><Tip /></>;
  if (game.farTo) return <><FarOver /><Toasts /><Confirm /><ErrorV /><Tip /></>;
  if (game.ark) return <><div class="labels" ref={lb} />{!sc && <ArkHud />}{!sc && <div class="hud wkover"><BannerV /><Toasts /><div class="bottom"><Dialogue /></div></div>}{!sc && <ArkOver />}<SceneV /><Confirm /><ErrorV /><Tip /></>;
  if (game.walk) return <><div class="labels" ref={lb} />{!sc && !game.sim.s.vaultAt && <WalkHud />}{!sc && <div class="hud wkover">{game.side && !game.panel && <div class="right"><Selection /></div>}<BannerV /><Toasts />{!game.walk.talk && <div class="bottom"><Dialogue /></div>}{game.paused && !game.panel && <div class="paused">Pausado</div>}{settings.diag && <Diag />}</div>}{!sc && <Panels />}{!sc && <VaultV />}<SceneV /><Confirm /><ErrorV /><Tip /></>;
  return <><div class="labels" ref={lb} />{b && <div class="box" style={{ left: `${Math.min(b.x0, b.x1)}px`, top: `${Math.min(b.y0, b.y1)}px`, width: `${Math.abs(b.x1 - b.x0)}px`, height: `${Math.abs(b.y1 - b.y0)}px` }} />}
    {!cine && <div class={`hud ${game.panel ? 'p-' + game.panel : ''} ${game.side ? 'hasside' : ''} ${game.onMoon ? 'onmoon' : ''} ${game.sim.s.events.active.length ? 'hasev' : ''}`}><TopBar /><div class="left"><Crew /><Pills /><Tracker /></div><div class="right"><Selection /><Indicators /></div><div class="mid"><Guide /><Events /></div>{!sc && <BannerV />}<Toasts /><div class="bottom"><Dialogue /><ModeBar />{!game.mode && <Actions />}</div>{game.paused && !game.panel && <div class="paused">Pausado</div>}{settings.diag && <Diag />}</div>}
    {!cine && !sc && <Panels />}{!cine && !sc && <VaultV />}{!cine && <SceneV />}<Intro /><Ending /><Confirm /><ErrorV /><Tip /></>;
}
