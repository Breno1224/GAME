/** Som inteiramente sintetizado: nenhuma amostra gravada. A trilha e o ambiente respondem ao estado do planeta. */
interface Mood { alive: number; night: number; wind: number; storm: number; danger: boolean; orbit: number; water: number; machines: number; birds: number; insects: number; frogs: number; wave: number; fall: number; paused: boolean; /** Festa por perto e o que está tocando: 0 dança, 1 fogueira, 2 fogos. */ feast: number; band: number }
/** Rádio aberto: força do sinal e o que está tocando na estação mais próxima. */
interface Tune { k: number; kind: 'story' | 'tip' | 'map' | 'song' }
type Wave = OscillatorType;
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
// Do deserto (modos escuros, vazios) ao planeta vivo (acordes abertos e claros).
const DEAD = [[38, 45, 50, 53], [36, 43, 51, 55], [34, 41, 50, 53], [33, 45, 48, 52]], LIFE = [[38, 45, 54, 57, 62], [43, 50, 55, 59, 66], [36, 43, 52, 59, 64], [45, 52, 57, 61, 66]];
const S_DEAD = [62, 65, 67, 69, 72], S_LIFE = [62, 64, 66, 69, 71, 74, 76, 78];

class AudioEngine {
  private ctx: AudioContext | null = null; private out!: GainNode; private music!: GainNode; private sfx!: GainNode; private amb!: GainNode; private echo!: GainNode;
  private noise!: AudioBuffer; private vm = 0.5; private vs = 0.7; private bar = 0; private next = 0; private mood: Mood | null = null; private beds: Record<string, { g: GainNode; f: BiquadFilterNode }> = {}; private hum: GainNode | null = null; private on = false; private chirp = 0; private last: Record<string, number> = {};
  private tune: Tune | null = null; private rad: { hiss: GainNode; whine: GainNode; osc: OscillatorNode; bus: GainNode } | null = null; private syl = 0; private pluck = 0; private chord = 0; private beat = 0; private step = 0;

  /** Só pode nascer a partir de um gesto do jogador. */
  start() {
    this.on = true; try { if (!this.ctx) this.build(); void this.ctx!.resume(); this.next = this.ctx!.currentTime + 0.4; } catch (e) { console.warn('Áudio indisponível', e); this.ctx = null; }
  }
  stop() { this.on = false; this.hush(); if (this.ctx) void this.ctx.suspend(); }
  volumes(m: number, s: number) { this.vm = m; this.vs = s; if (!this.ctx) return; const t = this.ctx.currentTime; this.music.gain.setTargetAtTime(m * 0.55, t, 0.2); this.sfx.gain.setTargetAtTime(s, t, 0.1); this.amb.gain.setTargetAtTime(s * 0.75, t, 0.2); }
  private build() {
    const c = (this.ctx = new AudioContext()); document.addEventListener('visibilitychange', () => { if (this.on) void (document.hidden ? c.suspend() : c.resume()); }); const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; this.out = c.createGain(); this.out.gain.value = 0.85; this.out.connect(comp).connect(c.destination);
    this.music = c.createGain(); this.sfx = c.createGain(); this.amb = c.createGain(); for (const g of [this.music, this.sfx, this.amb]) g.connect(this.out);
    this.echo = c.createGain(); this.echo.gain.value = 0.5; const d1 = c.createDelay(1.5), d2 = c.createDelay(1.5), fb = c.createGain(), lp = c.createBiquadFilter(); d1.delayTime.value = 0.41; d2.delayTime.value = 0.63; fb.gain.value = 0.46; lp.type = 'lowpass'; lp.frequency.value = 2100; this.echo.connect(d1).connect(lp).connect(d2).connect(fb).connect(d1); lp.connect(this.music); d2.connect(this.music);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const n = this.noise.getChannelData(0); let b = 0; for (let i = 0; i < n.length; i++) { const w = Math.random() * 2 - 1; b = b * 0.97 + w * 0.03; n[i] = w * 0.5 + b * 3; }
    this.bed('wind', 'bandpass', 380, 0.7); this.bed('storm', 'lowpass', 900, 0.5); this.bed('water', 'bandpass', 1500, 0.5); this.bed('leaves', 'highpass', 3600, 0.3); this.bed('fall', 'lowpass', 1150, 0.4);
    this.hum = c.createGain(); this.hum.gain.value = 0; const hf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 260; for (const [f, a] of [[55, 0.5], [82.6, 0.3], [110.4, 0.22]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; g.gain.value = a; o.connect(g).connect(hf); o.start(); } hf.connect(this.hum).connect(this.amb);
    this.volumes(this.vm, this.vs);
  }
  private bed(k: string, type: BiquadFilterType, f: number, q: number) { const c = this.ctx!, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.3; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(this.amb); s.start(0, Math.random() * 2); this.beds[k] = { g, f: fl }; }

  private tone(f: number, t: number, o: { d: number; v: number; type?: Wave; a?: number; to?: number; bus?: GainNode; echo?: number; cut?: number; det?: number }) {
    const c = this.ctx!, os = c.createOscillator(), g = c.createGain(); os.type = o.type ?? 'sine'; os.frequency.setValueAtTime(f, t); if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + o.d); if (o.det) os.detune.value = o.det;
    const a = o.a ?? 0.008; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a + 0.02, o.d)); let last: AudioNode = os; if (o.cut) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = o.cut; os.connect(l); last = l; }
    last.connect(g).connect(o.bus ?? this.sfx); if (o.echo) { const e = c.createGain(); e.gain.value = o.echo; g.connect(e).connect(this.echo); } os.start(t); os.stop(t + o.d + 0.05);
  }
  private burst(t: number, o: { d: number; v: number; f: number; to?: number; type?: BiquadFilterType; q?: number; a?: number }) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = o.type ?? 'bandpass'; f.frequency.setValueAtTime(o.f, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.d); f.Q.value = o.q ?? 1; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v, t + (o.a ?? 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + o.d); s.connect(f).connect(g).connect(this.sfx); s.start(t, Math.random() * 2, o.d + 0.1);
  }
  private seq(ns: number[], step: number, o: { d: number; v: number; type?: Wave; echo?: number }) { const t = this.ctx!.currentTime; ns.forEach((n, i) => this.tone(mtof(n), t + i * step, o)); }

  play(k: string) { this.at(k, 1); }
  at(k: string, v: number) {
    const c = this.ctx; if (!c || !this.on || v < 0.04) return; const t = c.currentTime, gap = k.startsWith('hit') ? 0.07 : 0.05; if (t - (this.last[k] ?? -9) < gap) return; this.last[k] = t;
    if (k.startsWith('hit:')) { const m = k.slice(4); if (m === 'tree') { this.burst(t, { d: 0.09, v: 0.3 * v, f: 700, q: 2 }); this.tone(170, t, { d: 0.08, v: 0.16 * v, type: 'triangle', to: 95 }); } else if (['sand', 'soil', 'bush', 'puddle'].includes(m)) this.burst(t, { d: 0.17, v: 0.14 * v, f: m === 'puddle' ? 900 : 2300, to: 900 }); else { this.burst(t, { d: 0.05, v: 0.2 * v, f: 3200, q: 3 }); this.tone(m === 'crystal' ? 1900 : 1150 + Math.random() * 260, t, { d: m === 'crystal' ? 0.5 : 0.13, v: 0.07 * v, type: 'triangle' }); } return; }
    switch (k) {
      case 'tick': this.tone(880, t, { d: 0.05, v: 0.05, type: 'triangle' }); break; case 'select': this.tone(620, t, { d: 0.07, v: 0.08, type: 'triangle', to: 900 }); break; case 'order': this.seq([74, 79], 0.05, { d: 0.09, v: 0.07, type: 'triangle' }); break;
      case 'place': this.burst(t, { d: 0.22, v: 0.24, f: 260, to: 120, type: 'lowpass' }); this.tone(196, t, { d: 0.2, v: 0.12, type: 'triangle', to: 130 }); break;
      case 'built': this.seq([62, 69, 74], 0.075, { d: 0.42, v: 0.11 * v, type: 'triangle', echo: 0.3 }); this.burst(t, { d: 0.2, v: 0.12 * v, f: 1400 }); break;
      case 'good': this.seq([74, 78], 0.07, { d: 0.22, v: 0.06, echo: 0.3 }); break; case 'find': this.seq([69, 74, 76, 81], 0.09, { d: 0.5, v: 0.07, echo: 0.6 }); break; case 'warn': this.seq([67, 63], 0.11, { d: 0.17, v: 0.07, type: 'square' }); break; case 'bad': this.seq([58, 52], 0.15, { d: 0.32, v: 0.09, type: 'sawtooth' }); break;
      case 'alert': for (let i = 0; i < 3; i++) this.tone(mtof(70), t + i * 0.34, { d: 0.24, v: 0.075, type: 'square', to: mtof(75), cut: 1600 }); break;
      case 'tech': this.seq([62, 66, 69, 74, 78], 0.085, { d: 0.7, v: 0.075, echo: 0.6 }); break; case 'species': this.seq([78, 81, 85, 83, 90], 0.12, { d: 0.55, v: 0.06, echo: 0.8 }); break;
      case 'mission': [[50, 57, 62], [55, 62, 67], [57, 64, 69, 73]].forEach((ch, i) => ch.forEach((n) => this.tone(mtof(n), t + i * 0.26, { d: i === 2 ? 1.9 : 0.42, v: 0.085, type: 'triangle', a: 0.02, echo: 0.5 }))); break;
      case 'scene': [38, 45, 50].forEach((n) => this.tone(mtof(n), t, { d: 2.8, v: 0.11, a: 0.5, type: 'sawtooth', cut: 420, echo: 0.4 })); break;
      case 'iris': this.seq([86, 81], 0.06, { d: 0.08, v: 0.035, echo: 0.3 }); break; case 'voice': this.tone(520, t, { d: 0.05, v: 0.03, type: 'triangle' }); break;
      case 'eruption': this.burst(t, { d: 5.5, v: 0.8 * v, f: 210, to: 45, type: 'lowpass', a: 0.25 }); this.burst(t + 0.1, { d: 2.2, v: 0.4 * v, f: 900, to: 120, type: 'lowpass' }); this.tone(46, t, { d: 5, v: 0.3 * v, a: 0.2, to: 27 }); break;
      case 'season': this.seq([67, 71, 74, 79, 76], 0.2, { d: 1.3, v: 0.045, type: 'triangle', echo: 0.8 }); break;
      case 'robot': this.seq([76, 81, 79, 88], 0.08, { d: 0.12, v: 0.05, type: 'triangle', echo: 0.25 }); break;
      case 'photo': this.burst(t, { d: 0.05, v: 0.3, f: 3200, type: 'highpass' }); this.burst(t + 0.09, { d: 0.07, v: 0.22, f: 2200, type: 'highpass' }); break;
      case 'thunder': this.burst(t, { d: 0.14, v: 0.6 * v, f: 3600, type: 'highpass' }); this.burst(t + 0.05, { d: 2.4, v: 0.75 * v, f: 420, to: 60, type: 'lowpass', a: 0.03 }); break; case 'impact': this.burst(t, { d: 1.3, v: 0.8 * v, f: 700, to: 50, type: 'lowpass' }); this.tone(88, t, { d: 0.9, v: 0.4 * v, to: 28 }); break;
      case 'core': [26, 38, 45].forEach((n, i) => this.tone(mtof(n), t, { d: 7, v: 0.2, a: 3, type: i ? 'sawtooth' : 'sine', to: mtof(n + 12), cut: 900, echo: 0.5 })); break;
      case 'ending': LIFE.forEach((ch, i) => ch.forEach((n) => this.tone(mtof(n), t + i * 2.6, { d: 4.4, v: 0.07, a: 0.7, type: 'triangle', echo: 0.7 }))); break;
      case 'birth': this.seq([72, 76, 79, 84, 83, 79, 84], 0.17, { d: 0.7, v: 0.06, type: 'triangle', echo: 0.7 }); break; case 'sick': this.seq([64, 63, 58], 0.16, { d: 0.32, v: 0.07, type: 'triangle', echo: 0.3 }); break;
      case 'count': for (let i = 0; i < 10; i++) this.tone(mtof(i > 6 ? 81 : 76), t + i, { d: i === 9 ? 0.5 : 0.13, v: 0.05, type: 'triangle', echo: 0.2 }); this.tone(41, t + 6.5, { d: 4, v: 0.14, a: 3.2, to: 55 }); break;
      case 'launch': this.burst(t, { d: 13, v: 0.85 * v, f: 520, to: 70, type: 'lowpass', a: 0.5 }); this.burst(t + 0.1, { d: 5, v: 0.3 * v, f: 2200, to: 300, type: 'bandpass', q: 0.4, a: 0.4 }); this.tone(34, t, { d: 10, v: 0.3 * v, a: 0.6, to: 24 }); break;
      case 'orbit': [57, 64, 69, 76, 81].forEach((n, i) => this.tone(mtof(n), t + i * 0.22, { d: 3.6, v: 0.05, a: 0.25, type: 'triangle', echo: 0.9 })); break;
      case 'relic': this.seq([72, 76, 83, 88], 0.11, { d: 0.9, v: 0.055, type: 'triangle', echo: 0.8 }); this.burst(t, { d: 0.16, v: 0.08, f: 2600 }); break;
      case 'landing': this.burst(t, { d: 6.2, v: 0.34, f: 900, to: 160, type: 'lowpass', a: 2.6 }); this.tone(70, t, { d: 6, v: 0.16, a: 3, to: 38 }); this.burst(t + 6, { d: 0.5, v: 0.4, f: 300, to: 60, type: 'lowpass' }); break;
      case 'flag': for (let i = 0; i < 4; i++) this.burst(t + i * 0.13, { d: 0.12, v: 0.16 - i * 0.03, f: 900 - i * 90, to: 500 }); this.seq([67, 74, 79], 0.12, { d: 0.6, v: 0.06, type: 'triangle', echo: 0.4 }); break;
      case 'burner': this.burst(t, { d: 1.9, v: 0.34 * v, f: 620, to: 240, type: 'lowpass', a: 0.12 }); this.burst(t, { d: 1.7, v: 0.1 * v, f: 2600, to: 1500, q: 0.5, a: 0.15 }); break;
      case 'legend': [50, 57, 62, 66, 69, 76].forEach((n, i) => this.tone(mtof(n), t + i * 0.3, { d: 5 - i * 0.3, v: 0.06, a: 0.5, type: i > 3 ? 'sine' : 'triangle', echo: 0.9 })); this.seq([86, 90, 93, 98], 0.24, { d: 1.6, v: 0.02, echo: 0.9 }); break;
      case 'bless': this.seq([62, 69, 74, 78, 81, 86, 90], 0.16, { d: 1.9, v: 0.05, type: 'triangle', echo: 0.9 }); break;
      case 'call:whale': for (let i = 0; i < 3; i++) { const f = 190 + Math.random() * 120; this.tone(f, t + i * 1.5, { d: 1.7, v: 0.075 * v, a: 0.45, to: f * (i % 2 ? 0.55 : 1.7), echo: 0.9 }); this.tone(f * 2.02, t + i * 1.5, { d: 1.5, v: 0.018 * v, a: 0.5, to: f * (i % 2 ? 1.1 : 3.3), echo: 0.9 }); } break;
      case 'call:bird': this.seq([90, 93, 97, 93, 102], 0.19, { d: 0.9, v: 0.035 * v, echo: 0.9 }); break;
      case 'call:lion': this.tone(92, t, { d: 1.7, v: 0.12 * v, a: 0.3, type: 'sawtooth', to: 58, cut: 340, echo: 0.3 }); this.burst(t, { d: 1.4, v: 0.1 * v, f: 260, to: 120, type: 'lowpass', a: 0.3 }); break;
      case 'call:stag': this.tone(210, t, { d: 1.6, v: 0.05 * v, a: 0.35, type: 'triangle', to: 330, echo: 0.8 }); this.seq([81, 88], 0.5, { d: 1.6, v: 0.018 * v, echo: 0.9 }); break;
      case 'call:turtle': this.tone(66, t, { d: 2.8, v: 0.16 * v, a: 0.8, to: 52, type: 'triangle', echo: 0.4 }); break;
      case 'call:fox': for (let i = 0; i < 2; i++) this.tone(760 + i * 120, t + i * 0.34, { d: 0.26, v: 0.035 * v, a: 0.03, type: 'triangle', to: 540, echo: 0.8 }); this.seq([88, 91, 95, 100], 0.13, { d: 1.2, v: 0.014 * v, echo: 0.9 }); break;
      case 'feast': this.seq([74, 78, 81, 86, 83, 86, 90], 0.12, { d: 0.9, v: 0.06, type: 'triangle', echo: 0.7 }); for (let i = 0; i < 6; i++) this.burst(t + i * 0.24, { d: 0.07, v: 0.1, f: 6200, type: 'highpass' }); break;
      case 'siren': for (let i = 0; i < 3; i++) { this.tone(470, t + i * 1.05, { d: 0.62, v: 0.075 * v, a: 0.12, type: 'triangle', to: 930, echo: 0.3 }); this.tone(930, t + i * 1.05 + 0.52, { d: 0.6, v: 0.06 * v, a: 0.05, type: 'triangle', to: 470, echo: 0.3 }); } break;
      case 'farewell': [57, 64, 69, 73].forEach((n, i) => this.tone(mtof(n), t + i * 0.42, { d: 4.6, v: 0.05, a: 0.6, type: 'triangle', echo: 0.9 })); this.seq([81, 80, 76, 73, 69], 0.55, { d: 2.2, v: 0.024, echo: 0.9 }); break;
      case 'whistle': this.tone(620, t, { d: 0.95, v: 0.035 * v, a: 0.1, to: 2100 }); break;
      case 'boom': this.burst(t, { d: 0.9, v: 0.42 * v, f: 420, to: 70, type: 'lowpass' }); for (let i = 0; i < 9; i++) this.burst(t + 0.16 + Math.random() * 0.8, { d: 0.04, v: 0.07 * v * Math.random(), f: 3400 + Math.random() * 2600, type: 'highpass' }); break;
      case 'comet': [93, 90, 86, 85, 81, 78, 74].forEach((n, i) => this.tone(mtof(n), t + i * 0.13, { d: 3 - i * 0.2, v: 0.034, a: 0.04, echo: 0.95 })); this.burst(t, { d: 3.4, v: 0.05, f: 5200, to: 900, q: 0.6, a: 0.5 }); break;
      case 'moon': [50, 57, 64, 69, 73, 80].forEach((n, i) => this.tone(mtof(n), t + i * 0.34, { d: 5, v: 0.055, a: 0.7, type: i < 2 ? 'triangle' : 'sine', echo: 0.95 })); this.burst(t, { d: 1.6, v: 0.18, f: 300, to: 90, type: 'lowpass', a: 0.2 }); break;
      case 'shot': this.tone(90, t, { d: 0.7, v: 0.16, type: 'sawtooth', to: 620, cut: 900 }); this.burst(t + 0.62, { d: 0.5, v: 0.22, f: 500, to: 120, type: 'lowpass' }); break;
      case 'wed': [62, 66, 69, 74, 73, 69, 74, 78].forEach((n, i) => this.tone(mtof(n), t + i * 0.42, { d: 1.6, v: 0.055, a: 0.02, type: 'triangle', echo: 0.7 })); [50, 57, 55, 50].forEach((n, i) => this.tone(mtof(n), t + i * 0.84, { d: 1.9, v: 0.07, a: 0.2, type: 'triangle', echo: 0.5 })); break;
      case 'bell': for (let i = 0; i < 3; i++) for (const [k, g] of [[1, 1], [2.01, 0.5], [2.98, 0.3], [4.2, 0.16]]) this.tone(440 * k, t + i * 0.62, { d: 2.2 / Math.sqrt(k), v: 0.05 * g, a: 0.003, echo: 0.6 }); break;
      case 'cheer': for (let i = 0; i < 16; i++) this.burst(t + Math.random() * 1.5, { d: 0.05, v: 0.05 + Math.random() * 0.05, f: 1300 + Math.random() * 1400, q: 1.4 }); this.seq([74, 78, 81, 86], 0.1, { d: 0.8, v: 0.05, type: 'triangle', echo: 0.6 }); break;
      case 'bday': [[67, 0], [67, 0.28], [69, 0.42], [67, 0.84], [72, 1.26], [71, 1.68]].forEach(([n, at]) => this.tone(mtof(n), t + at, { d: 0.5, v: 0.06, a: 0.01, type: 'triangle', echo: 0.4 })); break;
      case 'horn': for (const [n, at, d] of [[57, 0, 0.16], [57, 0.24, 0.42]]) for (const k of [0, 4]) this.tone(mtof(n + k), t + at, { d, v: 0.05, a: 0.02, type: 'sawtooth', cut: 1100, echo: 0.25 }); break;
      case 'jet': this.burst(t, { d: 3.6, v: 0.34 * v, f: 1500, to: 500, a: 0.35, q: 0.5 }); this.burst(t, { d: 3.2, v: 0.3 * v, f: 240, to: 90, type: 'lowpass', a: 0.2 }); break;
      case 'signal': for (let i = 0; i < 3; i++) this.seq2(t + i * 0.52, [81, 88], 0.09); this.seq2(t + 1.7, [74, 78, 81, 86], 0.16); break;
      case 'coin': this.seq([88, 93], 0.07, { d: 0.5, v: 0.05, type: 'triangle', echo: 0.35 }); break;
      case 'freight': this.burst(t, { d: 3.4, v: 0.24, f: 700, to: 150, type: 'lowpass', a: 1.1 }); this.tone(64, t, { d: 3.2, v: 0.11, a: 1.2, to: 44, type: 'triangle' }); break;
      case 'dive': for (let i = 0; i < 14; i++) this.tone(260 + Math.random() * 520, t + i * 0.08 + Math.random() * 0.05, { d: 0.09, v: 0.035, to: 900 + Math.random() * 500 }); this.burst(t, { d: 1.3, v: 0.2, f: 900, to: 200, type: 'lowpass', a: 0.08 }); break;
      case 'sonar': this.tone(1480, t, { d: 1.5, v: 0.05, a: 0.004, echo: 0.95 }); this.tone(1480, t + 0.9, { d: 1.2, v: 0.016, echo: 0.95 }); break;
      case 'step': this.burst(t, { d: 0.09, v: 0.07 * v, f: 900 + Math.random() * 500, to: 420, q: 0.8 }); this.tone(92, t, { d: 0.06, v: 0.05 * v, to: 62 }); break; case 'floor': this.burst(t, { d: 0.05, v: 0.06 * v, f: 520, to: 300, q: 1.4 }); this.tone(140 + Math.random() * 14, t, { d: 0.07, v: 0.055 * v, type: 'triangle', to: 96 }); break;
      case 'latch': this.burst(t, { d: 0.04, v: 0.12 * v, f: 2400, q: 3 }); this.tone(230, t + 0.03, { d: 0.22, v: 0.05 * v, type: 'triangle', to: 180 }); this.burst(t + 0.26, { d: 0.12, v: 0.18 * v, f: 420, to: 180, type: 'lowpass' }); this.tone(105, t + 0.26, { d: 0.14, v: 0.12 * v, to: 70 }); break;
      case 'stomp': this.burst(t, { d: 0.5, v: 0.5 * v, f: 260, to: 50, type: 'lowpass' }); this.tone(58, t, { d: 0.42, v: 0.34 * v, to: 30 }); this.burst(t + 0.05, { d: 0.18, v: 0.05 * v, f: 2600, q: 5 }); break; case 'clank': this.burst(t, { d: 0.09, v: 0.22 * v, f: 1500, q: 2 }); this.tone(196, t, { d: 0.4, v: 0.1 * v, type: 'triangle', to: 150 }); this.tone(83, t, { d: 0.3, v: 0.2 * v, to: 48 }); break;
      case 'quake': this.burst(t, { d: 2.8, v: 0.65 * v, f: 240, to: 45, type: 'lowpass', a: 0.4 }); this.tone(41, t, { d: 2.4, v: 0.3 * v, a: 0.5, to: 30 }); [0.5, 0.95, 1.5, 2].forEach((s) => this.burst(t + s, { d: 0.25, v: 0.16 * v, f: 700, to: 200, q: 1.4 })); break;
      case 'giant': this.tone(55, t, { d: 3.4, v: 0.3, type: 'triangle', a: 0.5, to: 82 }); this.tone(110, t + 0.3, { d: 3, v: 0.12, type: 'sawtooth', a: 0.7, to: 165, echo: 0.5 }); [45, 52, 57, 64, 69, 76].forEach((n, i) => this.tone(mtof(n), t + 0.9 + i * 0.2, { d: 2.8, v: 0.08, type: 'triangle', echo: 0.8 })); break;
      case 'stone': this.burst(t, { d: 0.12, v: 0.16, f: 520, to: 240, q: 1.6 }); this.tone(150, t, { d: 0.09, v: 0.08, type: 'triangle', to: 105 }); break;
      case 'door': this.burst(t, { d: 2.6, v: 0.4, f: 190, to: 70, type: 'lowpass', a: 0.35 }); this.burst(t + 0.1, { d: 2.2, v: 0.1, f: 900, to: 420, q: 2, a: 0.4 }); [57, 64, 69, 73, 76, 81].forEach((n, i) => this.tone(mtof(n), t + 1.5 + i * 0.12, { d: 2.4, v: 0.05, type: 'triangle', echo: 0.85 })); break;
      default: if (k.startsWith('echo:')) this.stoneNote(+k.slice(5), t);
    }
  }
  private seq2(t: number, ns: number[], step: number) { ns.forEach((n, i) => this.tone(mtof(n), t + i * step, { d: 0.22, v: 0.045, echo: 0.7 })); }
  /** As cinco pedras que cantam: escala aberta, uma por cor. */
  private stoneNote(i: number, t: number) { const f = mtof([62, 66, 69, 74, 78][i] ?? 62); this.tone(f, t, { d: 1.3, v: 0.12, type: 'triangle', echo: 0.55 }); this.tone(f * 2.76, t, { d: 0.4, v: 0.018 }); }
  /** Banda da festa: zabumba, triângulo e sanfona na dança; violão calmo na fogueira. */
  private band(t: number, v: number, kind: number) {
    const st = kind === 1 ? 0.3 : 0.165; if (this.beat < t - 0.5) this.beat = t; while (this.beat < t + 0.3) {
      const n = this.step++, k = n % 8, bar = Math.floor(n / 16) % 4, at = this.beat, P = [[50, 57, 62, 66], [55, 59, 62, 67], [57, 61, 64, 69], [50, 57, 62, 66]][bar]; this.beat += st;
      if (kind === 1) { this.tone(mtof(P[[0, 2, 3, 2, 1, 2, 3, 2][k]]), at, { d: 1.5, v: 0.05 * v, type: 'triangle', cut: 2200, bus: this.music, echo: 0.3 }); if (k === 4 && Math.random() < 0.5) this.tone(mtof(P[3] + [12, 16, 19][n % 3]), at, { d: 1.7, v: 0.028 * v, a: 0.1, bus: this.music, echo: 0.6 }); continue; }
      if (k === 0 || k === 3 || k === 6) this.tone(k ? 92 : 74, at, { d: 0.2, v: 0.17 * v, type: 'triangle', to: 46, bus: this.music }); this.tone(5200, at, { d: k % 4 === 2 ? 0.16 : 0.04, v: 0.012 * v, type: 'square', bus: this.music });
      if (k === 2 || k === 6) for (const m of P.slice(1)) this.tone(mtof(m), at, { d: 0.13, v: 0.03 * v, type: 'sawtooth', cut: 1500, bus: this.music });
      const M = [74, 76, 78, 81, 83, 86], h = ((n * 7 + Math.floor(n / 32) * 5) % 11) % 6; if (k !== 1 && k !== 5 && (n % 32 < 26)) this.tone(mtof(M[(h + bar) % 6]), at, { d: 0.2, v: 0.04 * v, type: 'sawtooth', cut: 2100, bus: this.music, echo: 0.2 });
    }
  }
  /** Liga, ajusta ou desliga o som do rádio. */
  radio(m: Tune | null) {
    const c = this.ctx; this.tune = m; if (!c || !this.on) return; const t = c.currentTime; try {
      if (!this.rad) { if (!m) return; const bus = c.createGain(), hiss = c.createGain(), whine = c.createGain(), hp = c.createBiquadFilter(), bp = c.createBiquadFilter(), n = c.createBufferSource(), osc = c.createOscillator(); bus.gain.value = 0; bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.55; bus.connect(bp).connect(this.sfx); hp.type = 'highpass'; hp.frequency.value = 700; hiss.gain.value = 0; n.buffer = this.noise; n.loop = true; n.connect(hp).connect(hiss).connect(this.sfx); n.start(); osc.frequency.value = 900; whine.gain.value = 0; osc.connect(whine).connect(this.sfx); osc.start(); this.rad = { hiss, whine, osc, bus }; }
      const r = this.rad, k = m?.k ?? 0; r.hiss.gain.setTargetAtTime(m ? 0.015 + 0.1 * (1 - k) ** 1.4 : 0, t, 0.05); r.bus.gain.setTargetAtTime(m ? k * k * 0.9 : 0, t, 0.05); r.whine.gain.setTargetAtTime(m && k > 0.05 && k < 0.8 ? 0.012 * Math.sin(k * Math.PI) : 0, t, 0.05); r.osc.frequency.setTargetAtTime(500 + 1800 * (1 - k), t, 0.04); this.music.gain.setTargetAtTime(this.vm * (m ? 0.1 : 0.55), t, 0.5);
      if (!m || k < 0.06) { this.syl = this.pluck = t; return; } if (m.kind === 'song') while (this.pluck < t + 0.25) this.strum(Math.max(this.pluck, t)); else while (this.syl < t + 0.2) this.murmur(Math.max(this.syl, t), m.kind);
    } catch (e) { console.warn('rádio sem som', e); }
  }
  /** Uma sílaba de voz distante: dá para ouvir alguém falando, sem as palavras. */
  private murmur(t: number, kind: string) {
    const bus = this.rad!.bus, r = Math.random, base = kind === 'tip' ? 205 : kind === 'map' ? 150 : 178, d = kind === 'map' ? 0.2 : 0.09 + r() * 0.13, f = base * (0.88 + r() * 0.3), vow = [[730, 1090], [530, 1840], [390, 1990], [570, 840], [440, 1020]][Math.floor(r() * 5)], c = this.ctx!, o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (0.9 + r() * 0.12), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.4, t + 0.025); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    for (const v of vow) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = v; b.Q.value = 9; o.connect(b).connect(g); } g.connect(bus); o.start(t); o.stop(t + d + 0.05); this.syl = t + d + (kind === 'map' ? 0.22 : r() < 0.2 ? 0.16 + r() * 0.5 : 0.015);
  }
  /** Violão dedilhado da Rádio Concha: quatro acordes, sem pressa. */
  private strum(t: number) { const P = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [48, 52, 55, 60, 64], [43, 50, 55, 59, 62]][Math.floor(this.chord / 8) % 4], i = this.chord++ % 8; this.tone(mtof(P[[0, 2, 3, 4, 3, 2, 4, 3][i]] + 12), t, { d: 1.5, v: 0.16, type: 'triangle', a: 0.004, cut: 2200, bus: this.rad!.bus }); if (i === 4 && Math.random() < 0.7) this.tone(mtof(P[3 + Math.floor(Math.random() * 2)] + 24), t, { d: 1.8, v: 0.06, a: 0.12, bus: this.rad!.bus }); this.pluck = t + 0.31; }
  /** O som nunca pode parar o jogo: se algo falhar aqui, ele apenas se cala. */
  update(dt: number, m: Mood) { try { this.mix(dt, m); } catch (e) { console.warn('áudio desligado', e); this.on = false; } }
  private mix(dt: number, m: Mood) {
    this.mood = m; const c = this.ctx; if (!c || !this.on || c.state !== 'running') return; const t = c.currentTime, set = (k: string, v: number, f?: number) => { const b = this.beds[k]; b.g.gain.setTargetAtTime(v, t, 0.6); if (f) b.f.frequency.setTargetAtTime(f, t, 0.8); }, near = 1 - m.orbit, q = m.paused ? 0.3 : 1;
    set('wind', (0.035 + 0.075 * m.wind * (1 - m.alive * 0.5)) * (0.4 + near * 0.6) * q, 260 + 340 * m.wind); set('storm', Math.min(0.42, m.storm * 0.34) * near * q, 500 + 700 * m.storm); set('water', Math.max(0, m.water - 0.25) * 0.045 * near * q); set('leaves', m.alive * 0.018 * m.wind * near * q);
    set('fall', m.fall * 0.2 * near * q); this.hum?.gain.setTargetAtTime(m.machines * 0.055 * q, t, 0.5);
    this.chirp -= dt; if (this.chirp <= 0 && !m.paused && near > 0.3) { this.chirp = 0.6 + Math.random() * 3.2; if (m.birds > 0.05 && m.night < 0.6 && Math.random() < 0.3 + m.birds) this.bird(t, m.birds * near); if (m.frogs > 0.05 && m.night > 0.4 && Math.random() < 0.7) this.frog(t, m.frogs * near); if (m.insects > 0.05 && m.night > 0.5) for (let i = 0; i < 5; i++) this.tone(4300 + Math.random() * 80, t + i * 0.055, { d: 0.035, v: 0.009 * near, bus: this.amb }); }
    if (m.feast > 0.06 && !m.paused) { this.band(t, m.feast * 0.9, m.band); this.next = Math.max(this.next, t + 1.2); } else if (t > this.next - 0.6) this.compose(Math.max(this.next, t + 0.05));
  }
  private frog(t: number, v: number) { const b = 150 + Math.random() * 120, n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) this.tone(b * (1 + k * 0.05), t + i * 0.34 + k * 0.026, { d: 0.05, v: 0.03 * (0.4 + v), type: 'sawtooth', cut: 900, bus: this.amb }); }
  private bird(t: number, v: number) { const b = 2300 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this.tone(b * (1 + Math.random() * 0.2), t + i * (0.09 + Math.random() * 0.07), { d: 0.09, v: 0.024 * (0.4 + v), to: b * (0.75 + Math.random() * 0.6), bus: this.amb, echo: 0.25 }); }
  /** Um compasso: base sustentada e notas esparsas, mais densas conforme a vida volta. */
  private compose(t: number) {
    const m = this.mood!, a = m.alive, len = m.danger ? 5 : 7.4 - a * 1.4, i = this.bar++ % 4, ch = a > 0.3 + (i % 2) * 0.16 ? LIFE[i] : DEAD[i], v = (m.paused ? 0.4 : 1) * 0.052; this.next = t + len;
    ch.forEach((n, k) => { for (const det of [-7, 6]) this.tone(mtof(n), t + k * 0.06, { d: len * 1.25, a: len * 0.36, v: v * (k ? 0.62 : 1), type: k > 2 ? 'triangle' : 'sawtooth', cut: 260 + a * 620 + m.orbit * 260, det, bus: this.music, echo: 0.25 }); });
    const sc = a > 0.34 ? S_LIFE : S_DEAD, n = Math.round((m.night > 0.6 ? 2 : 3) + a * 6 + m.wave * 5); for (let k = 0; k < n; k++) if (Math.random() < 0.72) this.tone(mtof(sc[Math.floor(Math.random() * sc.length)] + (Math.random() < 0.22 + m.orbit * 0.3 ? 12 : 0)), t + (Math.floor(Math.random() * 16) / 16) * len, { d: 1.9, v: 0.034 + a * 0.012, type: a > 0.5 ? 'triangle' : 'sine', bus: this.music, echo: 0.9 });
    if (m.danger) for (let k = 0; k < 8; k++) this.tone(mtof(ch[0] - (k % 4 === 3 ? 1 : 0)), t + (k / 8) * len, { d: 0.3, v: 0.13, type: 'sawtooth', cut: 280, bus: this.music });
  }
  /** Narração opcional com a voz do próprio sistema. */
  speak(who: string, text: string, on: boolean) {
    this.hush(); if (!on || typeof speechSynthesis === 'undefined') return; const u = new SpeechSynthesisUtterance(text.replace(/ÍRIS/g, 'Íris')); u.lang = 'pt-BR'; const vs = speechSynthesis.getVoices().filter((x) => x.lang.toLowerCase().startsWith('pt')); if (vs.length) u.voice = vs[({ iris: 0, maya: 1, alex: 2, log: 3, radio: 1 }[who] ?? 0) % vs.length]; u.pitch = { iris: 1.25, maya: 1.08, alex: 0.8, log: 0.7, radio: 0.95 }[who] ?? 1; u.rate = who === 'iris' ? 1.08 : 1; u.volume = Math.min(1, this.vs + 0.2); speechSynthesis.speak(u);
  }
  hush() { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); }
}
export const audio = new AudioEngine();
