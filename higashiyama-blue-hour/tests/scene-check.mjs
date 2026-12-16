// Run against the live Three.js scene. See README for a browser console command.
export function inspectScene({ THREE: T, scene, world, ROUTE_SEGMENTS, STAGE, getGroundY, presets }) {
  const errors = [];
  const expect = (ok, message) => {
    if (!ok) errors.push(message);
  };
  scene.updateMatrixWorld(true);
  const matrix = new T.Matrix4(),
    p = new T.Vector3(),
    unit = new T.Box3(new T.Vector3(-0.5, -0.5, -0.5), new T.Vector3(0.5, 0.5, 0.5));
  const { blocks, points, tower } = world.city.userData;
  const parcels = new Map(),
    cell = (x, z) => Math.floor(x / 80) + ',' + Math.floor(z / 80);
  for (let i = 0; i < blocks.count; i++) {
    blocks.getMatrixAt(i, matrix);
    const box = unit.clone().applyMatrix4(matrix);
    for (let a = Math.floor(box.min.x / 80); a <= Math.floor(box.max.x / 80); a++)
      for (let b = Math.floor(box.min.z / 80); b <= Math.floor(box.max.z / 80); b++) {
        const k = a + ',' + b;
        if (!parcels.has(k)) parcels.set(k, []);
        parcels.get(k).push(box);
      }
  }
  const light = points.geometry.attributes.position;
  let buried = 0;
  for (let i = 0; i < light.count; i++) {
    p.fromBufferAttribute(light, i);
    if (parcels.get(cell(p.x, p.z))?.some((b) => b.containsPoint(p))) buried++;
  }
  expect(!buried, buried + ' street lights inside buildings');
  expect(light.count === 2800, 'Unexpected street light count');

  // Interpolate the actual triangles, including the stitching at different cell sizes.
  const tri = world.ground.geometry,
    vertices = tri.attributes.position;
  const cells = new Map(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  const key = (x, z) => Math.floor(x / 8) + ',' + Math.floor(z / 8);
  for (let j = 0; j < tri.index.count; j += 3) {
    a.fromBufferAttribute(vertices, tri.index.getX(j));
    b.fromBufferAttribute(vertices, tri.index.getX(j + 1));
    c.fromBufferAttribute(vertices, tri.index.getX(j + 2));
    const bounds = new T.Box3().setFromPoints([a, b, c]);
    if (bounds.max.x < -225 || bounds.min.x > 490 || bounds.max.z < -35 || bounds.min.z > 455) continue;
    for (let i = Math.floor(bounds.min.x / 8); i <= Math.floor(bounds.max.x / 8); i++)
      for (let k = Math.floor(bounds.min.z / 8); k <= Math.floor(bounds.max.z / 8); k++) {
        const id = i + ',' + k;
        if (!cells.has(id)) cells.set(id, []);
        cells.get(id).push(j);
      }
  }
  const hit = new T.Vector3(),
    ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0));
  function terrain(x, z) {
    ray.origin.set(x, 500, z);
    for (const j of cells.get(key(x, z)) || []) {
      a.fromBufferAttribute(vertices, tri.index.getX(j));
      b.fromBufferAttribute(vertices, tri.index.getX(j + 1));
      c.fromBufferAttribute(vertices, tri.index.getX(j + 2));
      if (ray.intersectTriangle(a, b, c, false, hit)) return hit.y;
    }
    throw Error('No hillside mesh at ' + [x, z]);
  }
  const solids = [];
  const labels = new Set([
    'plaster',
    'foundation',
    'nio-post',
    'nio-bay',
    'hall-pillar',
    'hondo',
    'gallery-post',
    'post',
    'rail',
    'marker',
    'plaster-wall',
    'pagoda-base',
    'gatepost',
    'row-house',
    'andon',
  ]);
  for (const g of Object.values(world.chunks))
    g.traverse((o) => {
      if (!o.isInstancedMesh || !labels.has(o.name)) return;
      o.geometry.computeBoundingBox();
      for (let j = 0; j < o.count; j++) {
        o.getMatrixAt(j, matrix);
        matrix.premultiply(o.matrixWorld);
        solids.push({
          name: o.name,
          bb: o.geometry.boundingBox,
          inv: matrix.clone().invert(),
          x: matrix.elements[12],
          z: matrix.elements[14],
        });
      }
    });
  let peak = -Infinity,
    samples = 0;
  for (const seg of ROUTE_SEGMENTS) {
    const obstacles = solids.filter((s) => Math.hypot(s.x - seg.a[0], s.z - seg.a[1]) < seg.length + 40);
    const [dx, dz] = seg.direction;
    for (let i = 0; i <= Math.ceil(seg.length / 0.2); i++)
      for (const lateral of [0, seg.width / 2 - 0.57, -seg.width / 2 + 0.57]) {
        const d = Math.min(i * 0.2, seg.length),
          x = seg.a[0] + d * dx - lateral * dz,
          z = seg.a[1] + d * dz + lateral * dx,
          y = getGroundY(x, z);
        const over = terrain(x, z) - y;
        peak = Math.max(peak, over);
        if (over > 0 && errors.length < 25) errors.push(seg.id + ' terrain above path ' + [x, z, over]);
        for (const s of obstacles) {
          if (Math.abs(s.x - x) > 19 || Math.abs(s.z - z) > 19) continue;
          if (s.bb.containsPoint(p.set(x, y + 0.9, z).applyMatrix4(s.inv)) && errors.length < 25)
            errors.push(seg.id + ' ' + s.name + ' at ' + [x, z]);
        }
        samples++;
      }
  }
  for (const h of world.houses) {
    const y = h.y;
    const level = terrain(h.x, h.z);
    expect(level < y + 0.25 && level > y - 2.3, 'Foundation ' + h.seg.id + ' ' + [h.x, h.z, level, y]);
  }
  const eye = new T.Vector3(presets[7].pos[0], presets[7].positionY, presets[7].pos[1]);
  const center = tower.position.clone().add(new T.Vector3(0, 99, 0));
  const cast = new T.Raycaster(eye, center.clone().sub(eye).normalize(), 0, center.distanceTo(eye) - 11);
  const blockers = cast.intersectObjects([world.ground, blocks, world.chunks.Kiyomizu, ...world.tiles], true);
  expect(!blockers.length, 'Tower obscured by ' + blockers[0]?.object.name);
  expect(world.chunks.Kiyomizu.getObjectByName('keyaki').count === 18, 'Stage column count');
  expect(STAGE.safetyMargin >= 0.6, 'Stage margin');
  expect(!document.querySelector('#runtime-issue'), 'Runtime or shader error');
  return { samples, peak, buried, houses: world.houses.length, errors };
}
