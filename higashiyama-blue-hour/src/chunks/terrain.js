import { branch, foliageMaterials } from './leaves.js';
import * as T from 'three';
import { terrainY, ROUTE_SEGMENTS, segmentSample } from '../worldPath.js';
import { randomStream, batch, finish, cylinder } from './builders.js';

export function createHigashiyamaTerrain(scene) {
  const group = new T.Group();
  scene.add(group);
  group.name = 'hillside';
  const xs = [],
    zs = [];
  for (let x = -900; x < 850; x += x >= -260 && x < 525 ? 2.5 : 14) xs.push(x);
  for (let z = -200; z < 850; z += z >= -55 && z < 475 ? 2.5 : 14) zs.push(z);
  const verts = [],
    colors = [],
    indices = [],
    rnd = randomStream(3819);
  const nx = xs.length,
    leaf = new T.Color(),
    bark = new T.MeshStandardMaterial({ color: 0x352c2b });
  for (let j = 0; j < zs.length; j++)
    for (let i = 0; i < nx; i++) {
      const x = xs[i],
        z = zs[j],
        y = terrainY(x, z);
      verts.push(x, y, z);
      leaf.setHex(0x303c38).multiplyScalar(0.75 + rnd() * 0.43);
      colors.push(leaf.r, leaf.g, leaf.b);
      if (j && i) {
        const k = j * nx + i;
        indices.push(k - nx - 1, k - 1, k, k - nx - 1, k, k - nx);
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const ground = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 }));
  ground.receiveShadow = true;
  group.add(ground);
  ground.name = 'Higashiyama';
  const palette = foliageMaterials();
  const tiles = new Map();
  function tree(x, z, near = false) {
    // Preserve the low roofline between the top landing and Hokanji.
    if (x < 55 && x > -71 && Math.abs(z - (4 + (x + 65) * 0.414)) < 7 + Math.max(0, x) * 0.045) return;
    if (z > 36 && z < 52 && x > 0 && x < 52) return;
    if (z > 402 && z < 451 && x > 401 && x < 490) return;
    if (x > 263 && x < 340 && z > 323 && z < 380) return;
    if (Math.hypot(x + 65, z - 4) < 13) return;
    if (
      x > -235 &&
      x < 500 &&
      z < 480 &&
      ROUTE_SEGMENTS.some((seg) => segmentSample(seg, x, z).distance < seg.width / 2 + (near ? 1.35 : 9))
    )
      return;
    const key = Math.floor(x / 150) + ',' + Math.floor(z / 150);
    if (!tiles.has(key)) {
      const tile = new T.Group();
      scene.add(tile);
      tiles.set(key, tile);
      tile.userData.center = new T.Vector3(Math.floor(x / 150) * 150 + 75, 95, Math.floor(z / 150) * 150 + 75);
    }
    const tile = tiles.get(key),
      y = terrainY(x, z),
      h = near ? 4.5 + 3 * rnd() : 5 + rnd() * 9;
    const mat = palette[Math.floor(rnd() ** 1.55 * palette.length)];
    const maxY = x < 455 && z > 427 ? Math.min(108 - 0.027 * (455 - x), y + h) : y + h;
    if (maxY < y + 2) return;
    const top = maxY - y;
    batch(tile, 'trunk', bark, [x, y + top * 0.31 - 0.4, z], [0.18, top * 0.78 + 1, 0.18], 0, cylinder);
    const pine = !near && rnd() < 0.34;
    const n = near ? 13 : pine ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4,
        r = pine ? 0 : top * 0.24 * Math.sqrt(i / n);
      const w = top * (pine ? 0.23 + 0.12 * i : near ? 0.26 + rnd() * 0.26 : 0.68);
      branch(
        tile,
        pine ? palette[0] : mat,
        x + Math.cos(a) * r,
        y + top * (0.89 - ((pine ? 0.57 : 0.31) * i) / n),
        z + Math.sin(a) * r,
        w,
        w * 0.82,
        rnd(),
      );
    }
  }
  for (let i = 0; i < 10800; i++) {
    const x = -320 + rnd() * 1060,
      z = -175 + rnd() * 990;
    if (x < 180 && z < 430 && rnd() < 0.86) continue;
    tree(x, z);
  }
  for (let i = 0; i < 540; i++) tree(248 + rnd() * 276, 311 + rnd() * 169, true);
  for (let i = 0; i < 115; i++) tree(-115 + rnd() * 240, -30 + rnd() * 315, true);
  for (let i = 0; i < 520; i++) tree(60 + rnd() * 355, 438 + rnd() * 241);
  for (let i = 0; i < 42; i++) tree(1 + rnd() * 47, 37 + rnd() * 43, true);
  for (let i = 0; i < 45; i++) tree(55 + rnd() * 33, 268 + rnd() * 22, true);
  for (const t of tiles.values()) {
    finish(t);
    t.children.forEach((m) => (m.castShadow = false));
  }
  return { ground, palette, tiles: [...tiles.values()] };
}
