import * as T from 'three';
import { randomStream, batch, cylinder } from './builders.js';

// Three intersecting cutout planes give each bough a ragged, shaded outline
// from any walking direction. The leaf atlas is painted once on startup.
export const bough = new T.PlaneGeometry(1, 1);
export function foliageMaterials() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d'),
    rnd = randomStream(915);
  for (let j = 0; j < 74; j++) {
    const a = j * 2.4,
      r = 89 * Math.sqrt(j / 74),
      u = 128 + Math.cos(a) * r,
      v = 128 + Math.sin(a) * r;
    const l = 65 + 115 * (1 - v / 256) + rnd() * 65;
    for (let i = 0; i < 108; i++) {
      const theta = rnd() * 6.28,
        d = 32 * Math.sqrt(rnd());
      const x = u + Math.cos(theta) * d,
        y = v + Math.sin(theta) * d;
      const light = Math.min(255, Math.floor(l + rnd() * 48 - (y - v) * 1.2));
      c.fillStyle = 'rgb(' + [light, light, light].join(',') + ')';
      c.beginPath();
      c.ellipse(x, y, 2 + rnd() * 4, 1.1 + rnd() * 2.4, theta, 0, Math.PI * 2);
      c.fill();
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return [0x172635, 0x1d302e, 0x343b32, 0x49262b, 0x673024].map(
    (color) =>
      new T.MeshBasicMaterial({
        map,
        color,
        side: T.DoubleSide,
        alphaTest: 0.42,
        forceSinglePass: true,
      }),
  );
}

export function branch(group, mat, x, y, z, w, h, r) {
  for (let i = 0; i < 3; i++)
    batch(
      group,
      'leaves',
      mat,
      [x, y, z],
      [w, h, 1],
      [i === 2 ? 1.15 : r * 0.37 - 0.17, r * 6.28 + i * 1.57, 0.08],
      bough,
    );
}

export function garden(group, m, leaves, origin, count) {
  const [x, y, z] = origin,
    rnd = randomStream(943 + count);
  for (let i = 0; i < count; i++) {
    const a = x + (rnd() - 0.5) * 4,
      b = z + (rnd() - 0.5) * 2.4,
      h = 3 + rnd() * 3.8;
    batch(group, 'bamboo', m.bamboo, [a, y + h * 0.5 - 1, b], [0.042, h + 2, 0.042], [0, 0, 0], cylinder);
    for (let k = 0; k < 4; k++)
      branch(group, leaves[k % 3], a, y + h * (0.55 + 0.15 * k), b, 0.85 + rnd(), 0.81, rnd());
  }
}
