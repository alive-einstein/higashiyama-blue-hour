import * as T from 'three';
import { segmentSample, aprons, MAIN_ROUTE_SEGMENTS } from '../worldPath.js';

export const unit = new T.BoxGeometry(1, 1, 1);
export const cylinder = new T.CylinderGeometry(1, 1, 1, 12);
export const sphere = new T.SphereGeometry(1, 12, 8);
const v = new T.Vector3(),
  q = new T.Quaternion(),
  s = new T.Vector3(),
  matrix = new T.Matrix4();
const yAxis = new T.Vector3(0, 1, 0);
export function batch(parent, name, mat, position, size, rotation = 0, geo = unit) {
  const batches = (parent.userData.batches ??= new Map()),
    key = name + '-' + mat.id + '-' + geo.id;
  if (!batches.has(key)) batches.set(key, { geo, mat, items: [], name });
  if (typeof rotation === 'number') q.setFromAxisAngle(yAxis, rotation);
  else if (rotation.isQuaternion) q.copy(rotation);
  else q.setFromEuler(new T.Euler(...rotation, 'YXZ'));
  batches.get(key).items.push(matrix.compose(v.fromArray(position), q, s.fromArray(size)).clone());
}
export function finish(group) {
  for (const { geo, mat, items, name } of group.userData.batches?.values() || []) {
    const m = new T.InstancedMesh(geo, mat, items.length);
    m.name = name;
    items.forEach((item, i) => m.setMatrixAt(i, item));
    m.castShadow = !mat.transparent && !mat.isMeshBasicMaterial;
    m.receiveShadow = true;
    group.add(m);
  }
  delete group.userData.batches;
}
export function frame(group, x, y, z, yaw = 0) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const point = (a, b, d) => [x + c * a + s * d, y + b, z - s * a + c * d];
  const box = (label, mat, a, b, d, w, h, l, tilt = 0, geo = unit, bank = 0) =>
    batch(group, label, mat, point(a, b, d), [w, h, l], [tilt, yaw, bank], geo);
  return { point, box };
}
export function mesh(group, geo, mat, name) {
  const m = new T.Mesh(geo, mat);
  m.name = name;
  m.castShadow = m.receiveShadow = true;
  group.add(m);
  return m;
}
const signs = new Map();
export function sign(text, bg = '#28202a', ink = '#ffdfa1', vertical = false) {
  const key = [text, bg, ink, vertical].join('|');
  if (signs.has(key)) return signs.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = vertical ? 96 : 384;
  canvas.height = vertical ? 384 : 128;
  const ctx = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(5, 5, w - 10, h - 10);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ink;
  ctx.font = '600 68px "Hiragino Mincho ProN","Noto Serif CJK JP",serif';
  if (vertical) Array.from(text).forEach((ch, i) => ctx.fillText(ch, w / 2, (h * (i + 1)) / (text.length + 1)));
  else ctx.fillText(text, w / 2, h * 0.53, w - 30);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({ map });
  signs.set(key, mat);
  return mat;
}
export function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function street(group, seg, m) {
  // The hall gallery owns the entire floor from x=447 to the stage.
  if (seg.id === 'stage-link') return;
  const deck = ['corridor', 'veranda'].includes(seg.id);
  const [dx, dz] = seg.direction,
    L = seg.length,
    w = seg.width;
  const at = (d) => segmentSample(seg, seg.a[0] + dx * d, seg.a[1] + dz * d);
  const [apron, end] = aprons(seg),
    span = L - apron - end;
  const vertices = group.userData.waterFaces ??= [];
  const edge = (d, y, side) => [
    seg.a[0] + dx*d - dz*side*w/2, y, seg.a[1] + dz*d + dx*side*w/2,
  ];
  // One bisector per joint. Both approaches terminate at exactly the same two vertices.
  const joint = (start, distance) => {
    const i = MAIN_ROUTE_SEGMENTS.indexOf(seg);
    const other = MAIN_ROUTE_SEGMENTS[i + (start ? -1 : 1)];
    const d = start ? 0 : L, y = start ? seg.y0 : seg.y1;
    const yaw = (seg.yaw + other.yaw) / 2;
    const r = Math.min(w,other.width) / (2*Math.cos((seg.yaw-other.yaw)/2));
    const [x,z] = start ? seg.a : seg.b;
    const cut = start ? distance : L-distance;
    const seam = side => [x+side*r*Math.sin(yaw),y,z+side*r*Math.cos(yaw)];
    const near = side => edge(cut,y,side);
    const a = start ? seam : near, b = start ? near : seam;
    const pos = [], uv = [], idx = [];
    const rows = Math.ceil(distance/(deck ? .28 : .63)), cols = deck ? 1 : Math.round(w);
    for (let j=0;j<=cols;j++) {
      const side = 2*j/cols-1, u=a(side), v=b(side);
      for(let k=0;k<=rows;k++) {
        const t=k/rows, n=pos.length/3;
        pos.push(...u.map((q,l)=>q+(v[l]-q)*t));
        uv.push(t*rows,j);
        if(j && k) idx.push(n-rows-2,n-1,n,n-rows-2,n,n-rows-1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    mesh(group,geo,deck ? m.dampWood : m.pavers[1],'joint');
    vertices.push(...a(-1),...a(1),...b(1),...a(-1),...b(1),...b(-1));
    const center=at((d+cut)/2);
    batch(group,'roadbed',deck ? m.darkWood : m.mortar,[center.x,y-.24,center.z],
      [distance,.34,w+.16],seg.yaw);
  };
  const ramp = (a, b, y0, y1, stairs = false) => {
    vertices.push(...edge(a,y0,-1),...edge(a,y0,1),...edge(b,y1,1),
      ...edge(a,y0,-1),...edge(b,y1,1),...edge(b,y1,-1));
    const angle = Math.atan2(y1 - y0, b - a),
      p = at((a + b) * 0.5),
      y = (y0 + y1) * 0.5,
      length = Math.hypot(b - a, y1 - y0),
      { box } = frame(group, p.x, y, p.z, seg.yaw);

    const depth = deck ? 0.21 : 1.05;
    box(
      'roadbed',
      deck ? m.wood : m.mortar,
      0,
      -depth * 0.5 - 0.056,
      0,
      length + 0.025,
      depth,
      w + 0.6,
      0,
      unit,
      angle,
    );
    const rows = stairs ? 1 : Math.max(1, Math.round(length / (deck ? 0.28 : 0.63))),
      cols = deck ? 1 : Math.round(w / (stairs ? 1.54 : 1.05));
    const dw = w / cols,
      dl = length / rows;
    for (let i = 0; i < rows; i++) {
      const d = (i + 0.5) * dl - length * 0.5;
      for (let j = 0; j < cols; j++) {
        const z = (j + 0.5) * dw - w * 0.5,
          mat = deck ? m.dampWood : m.pavers[(i * 7 + j * 3 + Math.floor((a + 4) * 3)) % m.pavers.length];
        box(
          stairs ? 'step' : 'paving',
          mat,
          d * Math.cos(angle) + 0.04 * Math.sin(angle),
          d * Math.sin(angle) - 0.04 * Math.cos(angle),
          z,
          dl - 0.009,
          0.08,
          dw - 0.011,
          0,
          unit,
          angle,
        );
      }
    }
    for (const side of [-1, 1]) {
      box(
        'kerb',
        deck ? m.darkWood : m.mortar,
        0,
        -0.085,
        side * (w / 2 + 0.14),
        length,
        0.17,
        0.27,
        0,
        unit,
        angle,
      );
      if (!deck) box('drain', m.darkWood, 0, -0.013, side * (w / 2 - 0.03), length, 0.028, 0.063, 0, unit, angle);
    }
  };
  if (seg.spur) {
    // Trim the branch against the side of the level Hokanji crossing.
    const road=MAIN_ROUTE_SEGMENTS.find(s=>s.id==='corner');
    const [u,v]=road.direction;
    const cut=side=>(road.width/2 + side*w/2*(u*dx+v*dz))/(v*dx-u*dz);
    const points=[...edge(cut(-1),seg.y0,-1),...edge(cut(1),seg.y0,1),...edge(apron,seg.y0,1),...edge(apron,seg.y0,-1)];
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,0,3,1,3,1,0],2));
    geo.setIndex([0,1,2,0,2,3]);
    geo.computeVertexNormals();
    mesh(group,geo,m.pavers[1],'joint');
    for(const i of geo.index.array) vertices.push(...points.slice(i*3,i*3+3));
  } else if (seg === MAIN_ROUTE_SEGMENTS[0]) ramp(0,apron,seg.y0,seg.y0);
  else joint(true,apron);
  if (seg.id === 'veranda') {
    ramp(apron,447-seg.a[0],seg.y0,seg.y1);
    return;
  }
  if (seg.spur) ramp(L-end,L,seg.y1,seg.y1);
  else joint(false,end);
  if (seg.id === 'corner') {
    const d = (L * 22) / 76,
      h = at(d).y;
    ramp(apron, d - 3, seg.y0, h);
    ramp(d - 3, d + 3, h, h);
    ramp(d + 3, L - end, h, seg.y1);
  } else if (!seg.steps) ramp(apron, L - end, seg.y0, seg.y1);
  else {
    const ds = span / seg.steps,
      dh = (seg.y1 - seg.y0) / seg.steps;
    for (let i = 0; i < seg.steps; i++) {
      const y = seg.y0 + (i + 1) * dh,
        a = apron + i * ds,
        p = at(a);
      ramp(a, a + ds, y, y, true);
      batch(group, 'riser', m.stone, [p.x, y - dh / 2 - 0.01, p.z], [0.05, dh + 0.016, w], seg.yaw);
    }
    if (seg.section === 'sannen' || seg.section === 'precinct') {
      const angle = Math.atan2(seg.y1 - seg.y0, span);
      for (let side of [-1, 1]) {
        const z = side * (w / 2 - 0.13),
          n = Math.ceil(span / 1.45);
        for (let i = 0; i <= n; i++) {
          const p = at(apron + (span * i) / n);
          batch(
            group,
            'rail-post',
            m.iron,
            [p.x - dz * z, p.y + 0.54, p.z + dx * z],
            [0.085, 1.08, 0.085],
            seg.yaw,
          );
        }
        const p = at(apron + span / 2);
        for (const h of [0.42, 1.04])
          batch(
            group,
            'rail',
            m.wood,
            [p.x - dz * z, p.y + h, p.z + dx * z],
            [span / Math.cos(angle) + 0.14, 0.09, 0.11],
            [0, seg.yaw, angle],
          );
      }
    }
  }
}

// Curved hipped roofs. Each side runs from a swept eave to the same ridge.
// Thickness and soffits close the silhouette when seen from street level.
export function hipRoof(group, m, x, y, z, width, depth, rise, yaw = 0) {
  const vertices = [],
    uv = [],
    indices = [],
    a = width / 2,
    b = depth / 2,
    r = Math.min(a, b);
  const corners = [
    [-a, -b],
    [a, -b],
    [a, b],
    [-a, b],
  ];
  for (let f = 0; f < 4; f++) {
    const A = corners[f],
      B = corners[(f + 1) % 4],
      n = 32;
    for (let j = 0; j <= 10; j++)
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          t = Math.max(0, j - 1) / 9;
        const px = (A[0] * (1 - u) + B[0] * u) * (1 - (t * r) / a);
        const pz = (A[1] * (1 - u) + B[1] * u) * (1 - (t * r) / b);
        const py = rise * (0.62 * t + 0.38 * t * t + 0.2 * Math.pow(2 * u - 1, 4) * (1 - t) ** 3) - (j ? 0 : 0.26);
        const k = vertices.length / 3;
        vertices.push(px, py, pz);
        uv.push((u * width) / 6, (t * depth) / 6);
        if (j && i) indices.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1);
      }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const roof = mesh(group, geo, m.tile, 'swept-roof');
  roof.position.set(x, y, z);
  roof.rotation.y = yaw;
  const { box } = frame(group, x, y, z, yaw);
  box('soffit', m.darkWood, 0, -0.15, 0, width * 0.84, 0.28, depth * 0.84);
  box('ridge', m.tile, 0, rise, 0, Math.max(0.6, width - depth + 0.8), 0.38, Math.max(0.6, depth - width + 0.8));
}

const names = ['茶房', '東山', '八ッ橋', '京菓子', '清水焼', '白川', '茶寮', '京扇子'];
export function house(group, m, lanterns, seg, t, side, w, index, rnd) {
  const [u, v] = seg.direction,
    d = seg.width / 2 + 0.52;
  const p = segmentSample(seg, seg.a[0] + t * seg.length * u, seg.a[1] + t * seg.length * v);
  const x = p.x - v * side * d,
    z = p.z + u * side * d;
  const yaw = Math.atan2(v * side, -u * side),
    { point, box } = frame(group, x, p.y, z, yaw);
  const h = rnd() < 0.18 ? 3.35 : 4.85 + rnd() * 0.82,
    L = 5 + rnd() * 1.8,
    wood = rnd() < 0.5 ? m.wood : m.cedar;
  const glass = m.windows[Math.floor(rnd() * m.windows.length)],
    shop = seg.section === 'kiyomizu' || rnd() < 0.55;
  box('foundation', m.stone, 0, -0.94, -L / 2 + 0.15, w + 0.05, 2.16, L + 0.6);
  box('plaster', rnd() < 0.33 ? wood : m.plaster, 0, h * 0.5, -L / 2, w, h, L);
  // Exposed end walls carry wainscot, corner posts, and a return eave.
  for (const dir of [-1, 1]) {
    const edge = w * 0.5 * dir;
    box('weatherboards', wood, edge, 1.18, -L * 0.5, 0.09, 2.39, L);
    for (const offset of [0.06, L * 0.5, L - 0.06])
      box('end-frame', m.darkWood, edge, h * 0.5, -offset, 0.13, h, 0.14);
    for (const b of [1.04, 2.32, h - 0.26]) box('end-beam', m.cedar, edge, b, -L * 0.5, 0.15, 0.13, L);
    box('side-window', (seg.length * Math.min(t,1-t) < w * 1.6 || seg.steps) ? wood : glass, edge, 1.54, -L * 0.45, 0.11, 1.13, L * 0.42);
    for (let i = -7; i <= 7; i++)
      box('side-lattice', wood, edge, 1.55, -L * (0.45 + i * 0.027), 0.16, 1.29, 0.052);
    box('end-cap', m.tile, edge, 2.51, -L * 0.5, 0.53, 0.095, L, 0, unit, -dir * 0.18);
  }
  box('rear-beam', wood, 0, 2.1, -L, w, 4.4, 0.18);
  box('rear light', m.windows[1], 0, 2.86, -L - 0.1, w * 0.65, 0.76, 0.08);
  box('koshi-base', wood, 0, 1.4, 0.035, w, 2.68, 0.12);
  for (const side of [-1, 1]) {
    box('post', wood, side * (w * 0.5 - 0.1), h * 0.5, 0.14, 0.19, h, 0.22);
    box('window', glass, side * w * 0.25, 1.5, 0.105, w * 0.39, 1.65, 0.06);
    box('shutter', wood, side * w * 0.25, 0.44, 0.13, w * 0.4, 0.42, 0.09);
  }
  for (let i = 0; i <= w / 0.094; i++) {
    const a = -w * 0.45 + i * 0.085;
    box('lattice', wood, a, 1.49, 0.16, i % 4 === 0 ? 0.044 : 0.022, 1.8, 0.055);
  }
  for (const y of [0.22, 0.66, 1.04, 1.85, 2.31, 2.63]) box('lintel', wood, 0, y, 0.18, w, 0.074, 0.065);
  if (h > 4) {
    const high = rnd() < 0.55 ? m.windows[0] : m.windows[1];
    box('shoji', high, 0, h - 1.08, 0.034, w * 0.85, 1.18, 0.06);
    for (let i = -12; i <= 12; i++) box('upper slats', wood, i * w * 0.035, h - 1.08, 0.09, 0.051, 1.25, 0.093);
    for (const y of [h - 0.46, h - 1.1, h - 1.72]) box('sill', wood, 0, y, 0.105, w * 0.94, 0.091, 0.14);
    box('beam', wood, 0, 2.9, 0.13, w, 0.24, 0.38);
  }
  for (const side of [-1, 1]) {
    const run = L / 2 + 0.79,
      rise = run * 0.35;
    box(
      'tile-roof',
      m.tile,
      0,
      h + rise / 2 - 0.09,
      -L / 2 + side * run * 0.5,
      w + 0.07,
      0.18,
      Math.hypot(run, rise),
      side * Math.atan(0.35),
    );
    box('bargeboard', wood, 0, h - 0.13, -L / 2 + side * run, w + 0.09, 0.16, 0.12);
  }
  box('ridge-tile', m.tile, 0, h + (L / 2 + 0.79) * 0.35, -L / 2, w + 0.14, 0.23, 0.32);
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++) {
      box(
        'gable',
        wood,
        side * (w / 2 - 0.055),
        h + 0.05 + i * 0.118,
        -L / 2,
        0.11,
        0.146,
        Math.max(0.25, L - i * 0.64),
      );
    }
  box('awning', m.tile, 0, 2.93, 0.59, w + 0.04, 0.115, 1.53, 0.235);
  box('gutter', m.iron, 0, 2.75, 1.31, w + 0.08, 0.11, 0.1);
  box('downpipe', m.iron, -w * 0.48, 1.43, 0.3, 0.052, 2.85, 0.052, 0, cylinder);
  for (let i = 0; i <= Math.floor(w / 0.21); i++) {
    const a = (i / Math.floor(w / 0.21) - 0.5) * w;
    box('rafter', wood, a, 2.81, 0.58, 0.064, 0.11, 1.38, 0.235);
    box('tile-end', m.tile, a, h - 0.06, 0.804, 0.084, 0.09, 0.09, Math.PI / 2, cylinder);
    if (i < w * 1.45) box('inu-yarai', m.cedar, a, 0.49, 0.46, 0.046, 0.82, 0.054, -0.48);
  }
  box('bamboo-rail', wood, -w * 0.35, 0.65, 0.385, w * 0.31, 0.05, 0.065);
  if (shop) {
    const cloth = m.noren[index % m.noren.length];
    for (let i = -2; i <= 2; i++) box('noren', cloth, i * 0.37, 2.03, 0.42, 0.358, 0.77 + rnd() * 0.05, 0.035);
    box('name', sign(names[index % names.length]), 0, 2.57, 0.49, 1.32, 0.36, 0.045);
  }
  if (index % 3 !== 1 || seg.steps || seg.section === 'yasaka') {
    const a = w * (index % 5 === 1 ? -0.33 : 0.315),
      b = 2.06,
      l = 0.88;
    box('cord', m.iron, a, 2.59, l, 0.022, 0.42, 0.022);
    box('lantern', index % 4 === 0 ? m.vermillion : m.lantern, a, b, l, 0.213, 0.393, 0.213, 0, sphere);
    for (let j = -7; j <= 7; j++) {
      const r = 0.213 * Math.sqrt(1 - (j / 8.2) ** 2) + 0.005;
      box(
        'lantern-rib',
        j === 7 || j === -7 ? wood : m.rib,
        a,
        b + j * 0.048,
        l,
        r,
        Math.abs(j) === 7 ? 0.07 : 0.009,
        r,
        0,
        cylinder,
      );
    }
    lanterns.push({ position: new T.Vector3(...point(a, b, l + 0.16)), color: 0xffab57, intensity: 7.8 });
  }
}
