import { useEffect, useRef, useState } from 'preact/hooks';
import * as THREE from 'three';
import { game } from '../game/game';
import { CAMPAIGNS, CAMPAIGN_IDS } from '../data/campaigns';
import type { CampaignId } from '../data/campaigns/types';
import { listSaves } from '../game/saves';
import { Btn, cx } from './kit';
import { Ic } from './icons';
import { num, span } from './text';
import { SettingsView } from './panels';
import { canFull, isFull, toggleFull } from './screen';

/** Onde ficam os planetas que não estão escolhidos: posição e tamanho, na ordem. */
const ORBIT = [[0.58, 0.64, 0.2], [0.94, -0.42, 0.18], [-0.5, -0.8, 0.15]];
/** Esfera por raio em um retângulo: vários planetas por um punhado de instruções, sem carregar o mundo. */
const FRAG = /* glsl */ `precision highp float; varying vec2 v; uniform float t,sel,heal,seed,cont,crat,frz; uniform vec3 dA,dB,sea,wD,wA,gr,fo,lD,lA,cc;
float h(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13)+seed*.013);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec2 p=v*1.32;float r=length(p);vec3 L=normalize(vec3(-.62,.48,.62));float he=heal;vec3 limb=mix(lD,lA,he);
 float halo=exp(-max(0.,r-1.)*11.)*smoothstep(-.7,.7,dot(normalize(vec3(p,.25)),L));
 if(r>1.){float a=halo*.62;gl_FragColor=vec4(limb*a*1.25,a*.85);return;}
 float z=sqrt(1.-r*r);vec3 N=vec3(p,z);float a=t*.06+seed;mat3 R=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));float ti=.38;mat3 T=mat3(cos(ti),sin(ti),0.,-sin(ti),cos(ti),0.,0.,0.,1.);vec3 q=R*(T*N);
 float e=fb(q*2.1+3.),d=fb(q*7.+1.),l=e+(d-.5)*.22;float lvl=mix(.4,.5,he);vec3 land=mix(dA,dB,smoothstep(.45,.75,d+l*.4));
 float rr=1.-abs(2.*fb(q*4.+9.)-1.);land*=.78+.4*rr;
 if(crat>0.){for(int k=0;k<2;k++){vec3 g=q*(4.5+float(k)*5.);vec3 c=floor(g);vec3 o=vec3(h(c),h(c+3.),h(c+7.))*.5+.25;float dd=length(fract(g)-o);land*=1.-crat*.34*smoothstep(.27,.2,dd)+crat*.36*smoothstep(.05,0.,abs(dd-.26));}}
 float veg=smoothstep(.0,.45,he*1.5-fb(q*5.+20.)*.75+.1*(1.-abs(q.y)))*step(.02,he);land=mix(land,mix(gr,fo,smoothstep(.4,.62,d)),veg*.92);
 float ice=smoothstep(.8,.9,abs(q.y)+d*.1)*he;land=mix(land,vec3(.92,.96,1.),ice);
 float w=smoothstep(lvl+.012,lvl-.012,l);float fz=frz*(1.-smoothstep(-.12,.12,he*1.35-fb(q*3.+11.)*.75-abs(q.y)*.42));vec3 wat=mix(mix(sea,wD,smoothstep(lvl-.02,lvl-.1,l)),wA*(.55+.5*smoothstep(lvl-.17,lvl,l)),he);vec3 c=mix(land,wat,w);float ck=smoothstep(.06,.0,abs(fb(q*5.5+31.)-.5));c=mix(c,mix(mix(vec3(.68,.76,.84),vec3(.46,.57,.7),smoothstep(.3,.7,d)),vec3(.3,.5,.66)-ck*.13,w),fz*.96);
 float gl=cont*(1.-he)*smoothstep(.56,.66,fb(q*6.+40.));c+=cc*gl*.9;
 float cl=smoothstep(.52,.76,fb(q*vec3(2.6,4.6,2.6)+vec3(t*.02,0.,4.)))*mix(.2,.78,he);
 float dif=dot(N,L),lit=smoothstep(-.12,.55,dif);vec3 V=vec3(0,0,1);float sp=pow(max(0.,dot(reflect(-L,N),V)),34.)*w*he;c=mix(c,mix(limb,vec3(1),.65+.35*he),cl);
 c=c*(lit*1.32+.022)+sp*.8*lit;c+=cc*gl*.35*(1.-lit);float f=pow(max(1.-z, 0.0), 2.6);c+=limb*f*(.16+lit*1.05);c=c/(1.+c*.16);
 float aa=smoothstep(1.,.988,r);vec3 hc=limb*halo*.775;gl_FragColor=vec4(mix(hc,pow(max(c,vec3(0.)),vec3(1./2.2)),aa),mix(halo*.53,1.,aa));}`;
const VERT = 'varying vec2 v; void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const SF = `precision highp float; varying vec2 v; uniform float t; uniform vec2 a; uniform vec3 tint; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){float s=0.,m=.5;for(int i=0;i<5;i++){s+=m*n(p);p=p*2.1+3.;m*=.5;}return s;}
void main(){vec2 p=v*a;float g=fb(p*1.5+vec2(t*.004,0.)+fb(p*2.)*1.3);vec3 c=mix(vec3(.018,.026,.04),tint*.13+vec3(.02,.03,.05),smoothstep(.35,.9,g));for(int k=0;k<3;k++){float s=70.+float(k)*85.;vec2 q=p*s,i=floor(q),f=fract(q)-.5;float r=h(i+float(k)*9.);if(r>.955){vec2 o=vec2(h(i+2.),h(i+5.))-.5;float d=length(f-o*.7);c+=vec3(.85,.92,1.)*smoothstep(.17,.0,d)*(r-.945)*26.*(.6+.4*sin(t*(1.+r*3.)+r*90.))*(1.-float(k)*.25);}}gl_FragColor=vec4(c,1.);}`;

function Space({ sel, onPick }: { sel: number; onPick: (i: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), S = useRef(sel); S.current = sel;
  useEffect(() => {
    const cv = ref.current!; let rn: THREE.WebGLRenderer; try { rn = new THREE.WebGLRenderer({ canvas: cv, antialias: true, premultipliedAlpha: true }); } catch { game.error = 'Este navegador não conseguiu iniciar o WebGL2. Ative a aceleração de hardware ou use outro navegador.'; game.ui(); return; }
    rn.outputColorSpace = THREE.LinearSRGBColorSpace; rn.autoClear = false; const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10), bgS = new THREE.Scene(), g = new THREE.PlaneGeometry(2, 2), col = (h: string) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); }, bg = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: SF, uniforms: { t: { value: 0 }, a: { value: new THREE.Vector2(1, 1) }, tint: { value: new THREE.Vector3(0.6, 0.4, 0.3) } }, depthTest: false }); bgS.add(new THREE.Mesh(g, bg));
    const ms = CAMPAIGN_IDS.map((id, i) => { const L = CAMPAIGNS[id].look, m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, uniforms: { t: { value: 0 }, sel: { value: 0 }, heal: { value: 0 }, seed: { value: 3 + i * 7.3 }, cont: { value: L.contam }, crat: { value: CAMPAIGNS[id].gen.craters > 0 ? 1 : 0 }, frz: { value: CAMPAIGNS[id].ice ? 1 : 0 }, dA: { value: col(L.dirtA) }, dB: { value: col(L.dirtB) }, sea: { value: col(L.seabed) }, wD: { value: col(L.waterDead) }, wA: { value: col(L.waterAlive) }, gr: { value: col(L.grassA) }, fo: { value: col(L.forest) }, lD: { value: col(L.limbDead) }, lA: { value: col(L.limbAlive) }, cc: { value: col(L.contamColor) } } }), o = new THREE.Mesh(g, m); sc.add(o); return { o, m, x: 0, y: 0, s: 0.1, L }; });
    let W = 1, H = 1; const size = () => { W = innerWidth; H = innerHeight; rn.setPixelRatio(Math.min(1.75, devicePixelRatio)); rn.setSize(W, H, false); cam.left = -W / H; cam.right = W / H; cam.updateProjectionMatrix(); bg.uniforms.a.value.set(W / H, 1); }; size(); addEventListener('resize', size);
    let raf = 0, last = performance.now(), T = 0, first = true; const tint = new THREE.Vector3();
    const loop = (now: number) => { raf = requestAnimationFrame(loop); const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; T += dt; const asp = W / H, slim = asp < 1, at = asp * (H <= 500 ? 0.43 : 0.36); ms.forEach((p, i) => { const d = (i - S.current + ms.length) % ms.length, on = d === 0, far = ORBIT[d - 1] ?? ORBIT[0], near = i - S.current, tx = slim ? near * 1.15 * asp : on ? at : at + far[0], ty = slim ? 0.36 : on ? 0.1 : far[1], ts = slim ? (on ? 0.52 : 0.2) : on ? 0.78 : far[2], k = first ? 1 : 1 - Math.exp(-dt * 4.5); p.x += (tx - p.x) * k; p.y += (ty - p.y) * k; p.s += (ts - p.s) * k; p.o.position.set(p.x, p.y, 0); p.o.scale.setScalar(p.s); const u = p.m.uniforms; u.t.value = T; const cyc = on ? Math.max(0, Math.min(1, Math.sin(T * 0.3 - 1.2) * 1.3)) : 0; u.heal.value += (cyc - u.heal.value) * (1 - Math.exp(-dt * 1.6)); }); first = false; const L = new THREE.Color(ms[S.current].L.limbDead); tint.set(L.r, L.g, L.b); bg.uniforms.tint.value.lerp(tint, 1 - Math.exp(-dt * 2)); bg.uniforms.t.value = T; rn.clear(); rn.render(bgS, cam); rn.render(sc, cam); }; raf = requestAnimationFrame(loop);
    const click = (e: MouseEvent) => { const x = ((e.clientX / W) * 2 - 1) * (W / H), y = 1 - (e.clientY / H) * 2; const i = ms.findIndex((p) => Math.hypot(p.x - x, p.y - y) < p.s * 0.82); if (i >= 0) onPick(i); }; cv.addEventListener('click', click);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); cv.removeEventListener('click', click); ms.forEach((p) => p.m.dispose()); bg.dispose(); g.dispose(); rn.dispose(); rn.forceContextLoss(); };
  }, []);
  return <canvas ref={ref} class="space" aria-hidden="true" />;
}
export function Title() {
  const [i, set] = useState(() => { let b = 0, at = 0; CAMPAIGN_IDS.forEach((c, k) => { const s = listSaves(c)[0]; if (s && s.at > at) { at = s.at; b = k; } }); return b; }), [opt, setO] = useState(false), id = CAMPAIGN_IDS[i], d = CAMPAIGNS[id], saves = listSaves(id), last = saves[0], begin = (c: CampaignId) => { if (listSaves(c).some((s) => s.slot === 'auto')) { game.confirm = { text: `Começar de novo em ${CAMPAIGNS[c].name}? O salvamento automático atual será substituído.`, yes: 'Começar', act: () => void game.start(c, null) }; game.ui(); } else void game.start(c, null); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'ArrowRight') set((x) => (x + 1) % CAMPAIGN_IDS.length); if (e.code === 'ArrowLeft') set((x) => (x + CAMPAIGN_IDS.length - 1) % CAMPAIGN_IDS.length); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return <main class="title"><Space sel={i} onPick={set} /><div class="tleft"><h1><span>Planet</span>Reborn</h1><nav class="worlds" aria-label="Planetas">{CAMPAIGN_IDS.map((c, k) => <button type="button" key={c} class={cx(k === i && 'on')} onClick={() => set(k)}><b>{CAMPAIGNS[c].name}</b><small class={`df d${{ Fácil: 0, Normal: 1, Difícil: 2 }[CAMPAIGNS[c].difficulty]}`}>{CAMPAIGNS[c].difficulty}</small></button>)}</nav>
    <article key={id}><h2>{d.tagline}</h2><p>{d.story}</p><p class="obj"><Ic n="target" s={16} />{d.objective}</p><p class="tags">{d.traits.map((t) => <i key={t}>{t}</i>)}</p><small class="mut">{d.status}</small></article>
    <div class="row go">{last && <Btn kind="main" icon="play" onClick={() => void game.start(id, last.slot)}>Continuar: dia {last.day}, {num(last.green * 100)}%</Btn>}<Btn kind={last ? undefined : 'main'} icon="flag" onClick={() => begin(id)}>{last ? 'Nova partida' : 'Iniciar missão'}</Btn><Btn icon="gear" tip="Configurações" on={opt} onClick={() => setO(!opt)} />{canFull() && <Btn icon="full" tip="Tela cheia" on={isFull()} onClick={() => void toggleFull()} />}</div>{last && <small class="mut">Tempo de jogo: {span(last.time)}</small>}{opt && <div class="glass optbox"><SettingsView /></div>}{game.error && <p class="why bad">{game.error}</p>}</div></main>;
}
