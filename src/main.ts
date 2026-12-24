import { Sim } from './sim/sim';
import { World } from './render/world';
const q = new URLSearchParams(location.search);
const sim = new Sim((q.get('c') ?? 'eden') as 'eden'); sim.begin();
const w = new World(document.getElementById('view') as HTMLCanvasElement, sim);
Object.assign(window, { sim, w });
