import type { Game, Panel } from './game';
import { settings } from './saves';

const DRAG = 6;
/** Mouse, teclado e toque. Direito arrasta a câmera; direito parado dá ordem. */
export class Input {
  private keys = new Set<string>(); private off: (() => void)[] = [];
  private btn: { b: number; x: number; y: number; lx: number; ly: number; moved: boolean; shift: boolean } | null = null; private vx = 0; private vy = 0;
  private touches = new Map<number, { x: number; y: number; sx: number; sy: number }>(); private pinch: { d: number; a: number } | null = null; private long = 0; private tapMoved = false; private lastTap = 0; private hoverAt = 0;
  constructor(private g: Game, private el: HTMLCanvasElement) {
    const on = <K extends keyof HTMLElementEventMap>(t: EventTarget, k: K | string, f: (e: never) => void, o?: AddEventListenerOptions) => { t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener, o)); };
    on(el, 'contextmenu', (e: MouseEvent) => e.preventDefault()); on(el, 'pointerdown', (e: PointerEvent) => this.down(e)); on(window, 'pointermove', (e: PointerEvent) => this.move(e)); on(window, 'pointerup', (e: PointerEvent) => this.up(e)); on(window, 'pointercancel', (e: PointerEvent) => this.cancel(e));
    on(el, 'wheel', (e: WheelEvent) => { e.preventDefault(); if (!this.g.intro) this.g.wheel(e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY, e.altKey); }, { passive: false }); on(el, 'dblclick', (e: MouseEvent) => { if (!this.g.mode) this.g.doubleClick(e.clientX, e.clientY); });
    on(window, 'keydown', (e: KeyboardEvent) => this.key(e)); on(window, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.code)); on(window, 'blur', () => { this.keys.clear(); this.btn = null; this.g.box = null; }); on(window, 'resize', () => this.g.world.resize());
    on(document, 'visibilitychange', () => { if (document.hidden) this.g.save('auto'); }); on(window, 'pagehide', () => this.g.save('auto'));
  }
  dispose() { clearTimeout(this.long); for (const f of this.off) f(); }
  private get upx() { return this.g.world.rig.unitsPerPx(this.el.clientHeight); }
  /** Direção pedida pelo teclado durante o passeio. */
  axes() { const k = this.keys, on = (...l: string[]) => (l.some((x) => k.has(x)) ? 1 : 0); return { x: on('KeyD') - on('KeyA'), y: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), run: !!on('ShiftLeft', 'ShiftRight'), turn: on('ArrowRight') - on('ArrowLeft') }; }
  private free() { return !this.g.walk && !this.g.ark && !this.g.intro && !(this.g.ending && !this.g.ending.closed) && !this.g.sim.s.scene && !this.g.sim.s.vaultAt; }

  private down(e: PointerEvent) {
    (document.activeElement as HTMLElement | null)?.blur?.(); if (!this.free()) return;
    if (e.pointerType === 'touch') return this.touchDown(e);
    this.btn = { b: e.button, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, shift: e.shiftKey }; this.vx = this.vy = 0; this.el.setPointerCapture(e.pointerId);
  }
  private move(e: PointerEvent) {
    if (e.pointerType === 'touch') return this.touchMove(e);
    const g = this.g, b = this.btn;
    if (!b) { if (e.target === this.el && this.free() && performance.now() - this.hoverAt > 45) { this.hoverAt = performance.now(); g.hoverAt(e.clientX, e.clientY); this.el.style.cursor = g.mode ? 'crosshair' : g.hover ? 'pointer' : 'default'; } return; }
    if (!b.moved && Math.hypot(e.clientX - b.x, e.clientY - b.y) > DRAG) { b.moved = true; if (b.b === 2 || b.b === 1) g.unfollow(); }
    if (!b.moved) return; const dx = e.clientX - b.lx, dy = e.clientY - b.ly; b.lx = e.clientX; b.ly = e.clientY;
    if (b.b === 2 && !e.altKey) { const k = this.upx * settings.pan; g.world.rig.pan(-dx * k, dy * k * 1.25); this.vx = this.vx * 0.6 + -dx * k * 24; this.vy = this.vy * 0.6 + dy * k * 30; this.el.style.cursor = 'grabbing'; }
    else if (b.b === 1 || b.b === 2) g.world.rig.rotate(-dx * 0.006);
    else if (b.b === 0 && !g.mode) { g.box = { x0: b.x, y0: b.y, x1: e.clientX, y1: e.clientY }; g.ui(); }
    else if (g.mode) g.hoverAt(e.clientX, e.clientY);
  }
  private up(e: PointerEvent) {
    if (e.pointerType === 'touch') return this.touchUp(e);
    const b = this.btn, g = this.g; this.btn = null; this.el.style.cursor = 'default'; if (!b) return;
    if (b.b === 0) { if (b.moved && g.box) { const q = g.box; g.box = null; g.boxSelect(q.x0, q.y0, q.x1, q.y1, b.shift); } else g.click(e.clientX, e.clientY, e.shiftKey); }
    else if (b.b === 2) { if (!b.moved) g.command(e.clientX, e.clientY, e.shiftKey); else if (Math.hypot(this.vx, this.vy) > 3) g.world.rig.fling(this.vx, this.vy); }
  }
  private cancel(e: PointerEvent) { this.btn = null; this.g.box = null; this.touches.delete(e.pointerId); clearTimeout(this.long); }

  // -------------------------------------------------- toque: 1 dedo move, 2 dedos aproximam e giram, segurar dá ordem
  private touchDown(e: PointerEvent) {
    this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }); this.pinch = null; clearTimeout(this.long);
    if (this.touches.size === 1) { this.tapMoved = false; const x = e.clientX, y = e.clientY; if (!this.g.mode) this.long = window.setTimeout(() => { if (!this.tapMoved && this.touches.size === 1) { this.tapMoved = true; this.g.command(x, y, false); navigator.vibrate?.(18); } }, 480); } else this.tapMoved = true;
  }
  private touchMove(e: PointerEvent) {
    const t = this.touches.get(e.pointerId); if (!t || !this.free()) return; const dx = e.clientX - t.x, dy = e.clientY - t.y; if (Math.hypot(e.clientX - t.sx, e.clientY - t.sy) > 9) { this.tapMoved = true; clearTimeout(this.long); } t.x = e.clientX; t.y = e.clientY; const rig = this.g.world.rig;
    if (this.touches.size === 1 && this.tapMoved) { this.g.unfollow(); rig.pan(-dx * this.upx, dy * this.upx * 1.25); if (this.g.mode) this.g.hoverAt(this.el.clientWidth / 2, this.el.clientHeight / 2); }
    else if (this.touches.size === 2) { const [a, b] = [...this.touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x); if (this.pinch) { rig.zoom(this.pinch.d / Math.max(20, d)); let r = an - this.pinch.a; if (r > Math.PI) r -= 2 * Math.PI; if (r < -Math.PI) r += 2 * Math.PI; rig.rotate(r); } this.pinch = { d, a: an }; }
  }
  private touchUp(e: PointerEvent) {
    const t = this.touches.get(e.pointerId); clearTimeout(this.long); if (!t) return; this.touches.delete(e.pointerId); this.pinch = null; if (this.touches.size || this.tapMoved || !this.free()) return;
    const g = this.g; if (g.mode?.k === 'build') { g.hoverAt(e.clientX, e.clientY); if (g.mode.dir) g.world.rig.flyTo(g.mode.dir); g.ui(); return; } // no toque, a obra é confirmada por botão
    if (g.mode?.k === 'shape') { g.hoverAt(e.clientX, e.clientY); if (g.mode.t === 'canal' && !g.mode.from && g.mode.plan && !g.mode.plan.why) g.click(e.clientX, e.clientY, false); else g.ui(); return; } // a obra de terra também
    if (g.mode?.k === 'fly') { g.hoverAt(e.clientX, e.clientY); g.ui(); return; } // e o destino do balão também
    const now = performance.now(); if (now - this.lastTap < 300) g.doubleClick(e.clientX, e.clientY); else g.click(e.clientX, e.clientY, false); this.lastTap = now;
  }

  private key(e: KeyboardEvent) {
    const el = e.target as HTMLElement; if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) { if (e.code === 'Escape') el.blur(); return; } if (e.ctrlKey || e.metaKey) return;
    const g = this.g; if (g.intro || (g.ending && !g.ending.closed)) { if (['Escape', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); if (g.intro) g.finishIntro(); } return; }
    this.keys.add(e.code); if (e.repeat) return;
    const panels: Record<string, Panel> = { KeyB: 'build', KeyT: 'tech', KeyP: 'research', KeyJ: 'missions', KeyM: 'map', KeyI: 'inventory', KeyG: 'planet', KeyL: 'log', KeyO: 'work', KeyN: 'people', KeyV: 'health', KeyK: 'past', KeyU: 'orbit', KeyY: 'museum', Digit5: 'legends', Digit6: 'radio', Digit7: 'flag', Digit8: 'sky', Digit9: 'trade', Digit0: 'moon', Comma: 'jeep', Period: 'guide', Semicolon: 'family', Slash: 'council', F1: 'help' };
    if (g.sim.s.scene) return; if (g.sim.s.vaultAt) { if (e.code === 'Escape') g.escape(); return; }
    if (g.ark) { const w = g.ark; if (e.code === 'Escape') return g.escape(); if (e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); if (g.confirm) return; if (w.read) return w.back(); if (g.dialogue.length && e.code === 'Enter') return g.nextLine(); w.act(0); return g.ui(); } if (/^Digit[1-3]$/.test(e.code)) { w.act(+e.code.slice(5) - 1); return g.ui(); } if (e.code === 'KeyM') { w.map = !w.map; return g.ui(); } e.preventDefault(); return; }
    if (g.walk) { // a pé: E age, números escolhem as outras ações
      if (e.code === 'Escape') return g.escape(); if (e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); if (g.dialogue.length && e.code === 'Enter') return g.nextLine(); if (!g.panel) g.walk.act(0); return g.ui(); } if (/^Digit[1-4]$/.test(e.code)) { g.walk.act(+e.code.slice(5) - 1); return g.ui(); }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space'].includes(e.code)) { e.preventDefault(); return; } if (!g.panel || !panels[e.code]) return;
    }
    if (panels[e.code]) { e.preventDefault(); return g.toggle(panels[e.code]); }
    switch (e.code) {
      case 'Escape': return g.escape(); case 'Space': e.preventDefault(); return g.togglePause(); case 'Digit1': return g.setSpeed(1); case 'Digit2': return g.setSpeed(2); case 'Digit3': return g.setSpeed(3); case 'Digit4': return g.toggleAuto();
      case 'KeyR': return g.rotateGhost(Math.PI / 6); case 'KeyH': case 'Home': return g.home(); case 'KeyF': { const c = [...g.colonists][0], b = g.sim.b(g.building ?? undefined); if (c) g.focus(g.col(c).pos, 26); else if (b) g.focus(b.dir, 32); return; }
      case 'KeyZ': return g.selectColonist('alex', e.shiftKey); case 'KeyX': return g.selectColonist('maya', e.shiftKey); case 'KeyC': g.colonists = new Set(g.sim.adults.map((c) => c.id)); g.clearSel(); return g.ui();
      case 'Enter': return g.nextLine(); case 'F3': e.preventDefault(); settings.diag = !settings.diag; return g.ui();
    }
  }
  update(dt: number) {
    const k = this.keys, rig = this.g.world.rig, sp = (rig.body ? 8 + rig.bodyDist * 0.35 : 14 + rig.dist * 0.75) * dt * settings.pan, x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0), y = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    if (x || y) { this.g.unfollow(); rig.pan(x * sp, y * sp); } if (k.has('KeyQ')) rig.rotate(1.5 * dt); if (k.has('KeyE')) rig.rotate(-1.5 * dt);
    if (k.has('Equal') || k.has('NumpadAdd')) rig.zoom(1 - 1.3 * dt); if (k.has('Minus') || k.has('NumpadSubtract')) rig.zoom(1 + 1.3 * dt);
  }
}
