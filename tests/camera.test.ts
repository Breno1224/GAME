import * as THREE from 'three';
import { expect, it } from 'vitest';
import { CameraRig } from '../src/render/camera';
import { R } from '../src/sim/planet/planet';

it.each([['computador', 1920, 1080], ['celular em pé', 390, 844], ['celular deitado', 844, 390], ['tablet', 820, 1180]])('o zoom máximo mostra o planeta inteiro: %s', (_n, w, h) => {
  const rig = new CameraRig(); rig.fit(w, h); for (let i = 0; i < 40; i++) rig.zoom(1.17); for (let i = 0; i < 200; i++) rig.update(0.05, 0);
  // A borda visível da esfera precisa cair dentro da tela em todas as direções.
  const cam = rig.cam, eye = cam.position, d = eye.length(), k = (R * R) / d, r = R * Math.sqrt(1 - (R / d) ** 2), up = eye.clone().normalize(), a = new THREE.Vector3(1, 0.3, 0.2).cross(up).normalize(), b = up.clone().cross(a);
  for (let i = 0; i < 24; i++) { const t = (i / 24) * Math.PI * 2, p = up.clone().multiplyScalar(k).addScaledVector(a, Math.cos(t) * r).addScaledVector(b, Math.sin(t) * r).project(cam); expect(Math.abs(p.x)).toBeLessThan(1); expect(Math.abs(p.y)).toBeLessThan(1); }
});
