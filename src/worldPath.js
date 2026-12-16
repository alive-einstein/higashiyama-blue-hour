import { elevation } from './elevations.js';

// East = +X, south = +Z, Y = metres above sea level. The route is a simplified
// trace from GSI imagery. A short return through the north lanes joins Ninenzaka.
const street = (id, x, z, y, steps = 0, width) => ({
  id,
  x,
  z,
  y,
  edge: { kind: steps ? 'stairs' : 'street', steps, width },
});
const yasaka = [
  street('yasaka', -211, -8, 52.4),
  street('yasaka-bend', -99, -1, 58.8),
  street('corner', -87, 17, 60.8),
  street('east-lane', -11, 27, 63.4),
];
const ninen = [
  yasaka.at(-1),
  street('north-lane', -9, -18, 63.8),
  street('ninen-street', 56, -19, 63.1),
  street('ninen-lower', 56, 36, 64.3, 10),
  street('ninen-landing', 56, 43, 66.1),
  street('ninen-upper', 56, 46, 66.1, 12),
  street('masuya', 56, 54, 68.3),
];
const sannen = [
  ninen.at(-1),
  street('tea-lane', 87, 61, 70.2),
  street('pottery-lane', 100, 80, 72.1),
  street('sannen-bend', 100, 174, 72.9),
  street('sannen-lower', 90, 231, 74.9, 16),
  street('sannen-landing', 85, 243, 77.7),
  street('sannen-upper', 83, 247, 77.7, 22),
  street('kiyomizu', 76, 264, 81.6),
];
const kiyomizu = [
  sannen.at(-1),
  street('chawan', 135, 284, 86.2),
  street('kiyomizu-east', 212, 340, 94.1),
  street('gate-approach', 263, 340, 98.1, 11, 6),
  street('gate-plaza', 278, 340, 100),
];
const precinct = [
  kiyomizu.at(-1),
  street('gate-steps', 290, 340, 100, 22),
  street('precinct-turn', 312, 340, 104),
  street('precinct-rise', 348, 335, 105, 24),
  street('precinct-walk', 367, 344, 109.2),
  street('corridor', 387, 391, 113.7),
  street('veranda', 408, 427, 115.6),
  street('stage-link', 464, 427, 115.6, 0, 4),
  { x: 464, z: 438, y: 115.6 },
];
const section = (id, name, width, nodes) => ({ id, name, width, nodes, chunk: id });
export const ROUTE_MODEL = {
  walkMargin: 0.55,
  stage: { bounds: { xMin: 454.5, xMax: 473.5, zMin: 433, zMax: 443 }, floorY: 115.6, safetyMargin: 0.85 },
  cityView: {
    bounds: { xMin: -6100, xMax: -122, zMin: -3150, zMax: 5020 },
    tower: { x: -1890, z: 1230, height: 131 },
    lightCount: 2800,
    groundY: 29,
  },
  landmarks: {
    hokanji: { anchor: { segment: 'yasaka-bend', t: 0 }, offset: [34, 3.2, 5] },
    hokanjiApproach: { anchor: { segment: 'yasaka-bend', t: 0 }, offset: [34, 3.2, 12] },
    niomon: { anchor: { segment: 'gate-plaza', t: 0.5 }, yaw: -Math.PI / 2 },
    threeStoryPagoda: { anchor: { segment: 'precinct-turn', t: 0.48 }, offset: [0, 1, 27] },
    hondo: { anchor: { segment: 'stage-link', t: 0 }, offset: [0, 0, -11] },
  },
  sections: [
    section('yasaka', '八坂通', 5.75, yasaka),
    section('ninen', '二年坂', 4.7, ninen),
    section('sannen', '三年坂', 5.2, sannen),
    section('kiyomizu', '清水坂', 7.4, kiyomizu),
    section('precinct', '清水寺境内', 5, precinct),
  ],
  presets: [
    {
      id: 1,
      name: '八坂通・五重塔',
      note: '雨に濡れた石畳の先に、法観寺の塔',
      from: { segment: 'yasaka', t: 0.57 },
      look: { landmark: 'hokanji', height: 11 },
    },
    {
      id: 2,
      name: '水たまり反射',
      note: '雨粒の波紋と、提灯の映り込み',
      from: { segment: 'yasaka', t: 0.4, lateral: -0.8, eye: 0.65 },
      look: { segment: 'yasaka', t: 0.47, height: 0.54 },
    },
    {
      id: 3,
      name: '格子戸と提灯',
      note: '焼杉と和紙のあたたかな灯り',
      from: { segment: 'yasaka', t: 0.36, lateral: -0.6 },
      look: { segment: 'yasaka', t: 0.39, lateral: 3.25, height: 1.9 },
    },
    {
      id: 4,
      name: '坂道上部から',
      note: '八坂通の石畳と暮れゆく西の空',
      from: { segment: 'yasaka', t: 0.93 },
      look: { segment: 'yasaka', t: 0.1, height: 1 },
    },
    {
      id: 5,
      name: '二年坂の石段',
      note: '二連の花崗岩階段と踊り場',
      from: { segment: 'ninen-street', t: 0.93 },
      look: { segment: 'ninen-upper', t: 0.75, height: 1.7 },
    },
    {
      id: 6,
      name: '二年坂から望む五重塔',
      note: '町家の屋根越しに見る五層の塔',
      from: { segment: 'ninen-upper', t: 0.99, lateral: 0.3 },
      look: { landmark: 'hokanji', height: 24 },
    },
    {
      id: 7,
      name: '三年坂の石段',
      note: '手すりの続く石段から清水坂へ',
      from: { segment: 'sannen-bend', t: 0.96 },
      look: { segment: 'sannen-upper', t: 0.78, height: 1.7 },
    },
    {
      id: 8,
      name: '清水の舞台と京都夜景',
      note: '鴨川を越え、京都タワーまで続く盆地の灯り',
      from: { stage: true, xInset: 0.41, zOffset: 1.91 },
      look: { direction: [-1, 0.49], distance: 180, y: 111 },
    },
  ],
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const stage = ROUTE_MODEL.stage,
  b = stage.bounds,
  margin = stage.safetyMargin;
export const STAGE = {
  ...b,
  y: stage.floorY,
  safetyMargin: margin,
  safeXMin: b.xMin + margin,
  safeXMax: b.xMax - margin,
  safeZMin: b.zMin + margin,
  safeZMax: b.zMax - margin,
};
function edge(section, from, to) {
  const dx = to.x - from.x,
    dz = to.z - from.z,
    length = Math.hypot(dx, dz);
  return {
    id: from.id,
    section: section.id,
    district: section.chunk,
    label: section.name,
    a: [from.x, from.z],
    b: [to.x, to.z],
    y0: from.y,
    y1: to.y,
    ...from.edge,
    width: from.edge.width || section.width,
    length,
    direction: [dx / length, dz / length],
    yaw: Math.atan2(-dz, dx),
  };
}
export const MAIN_ROUTE_SEGMENTS = ROUTE_MODEL.sections.flatMap((s) =>
  s.nodes.slice(0, -1).map((p, i) => edge(s, p, s.nodes[i + 1])),
);
export function aprons(seg) {
  if (seg.spur) return [3.7, 0.8];
  if (!seg.steps) {
    const r = Math.min(3.9, seg.length * 0.23);
    return [r, r];
  }
  const end = seg.id === 'ninen-upper' ? 2.7 : seg.id === 'sannen-upper' ? 4.5 : 0.75;
  return [0.75, end];
}
export function segmentSample(seg, x, z) {
  const dx = x - seg.a[0],
    dz = z - seg.a[1],
    [u, v] = seg.direction;
  const d = clamp(dx * u + dz * v, 0, seg.length),
    t = d / seg.length;
  const [a, h] = seg.a,
    px = a + u * d,
    pz = h + v * d;
  // Level aprons at turns let both road edges meet at the shared node elevation.
  const [start, end] = aprons(seg);
  let grade = clamp((d - start) / (seg.length - start - end), 0, 1);
  if (seg.id === 'corner') {
    // The turn onto the branch has a level landing across both walkways.
    const joint = (seg.length * 22) / 76;
    const run = d < joint - 3 ? d + 3 : d > joint + 3 ? d - 3 : joint;
    grade = clamp((run - start - 3) / (seg.length - start - end - 6), 0, 1);
  }
  return {
    t,
    x: px,
    z: pz,
    distance: Math.hypot(x - px, z - pz),
    yaw: seg.yaw,
    y: seg.y0 + (seg.y1 - seg.y0) * grade,
  };
}
export function getRoutePoint(id, t = 0, lateral = 0) {
  const seg = MAIN_ROUTE_SEGMENTS.find((s) => s.id === id);
  if (!seg) throw new Error('Unknown route edge ' + id);
  const [u, v] = seg.direction,
    p = segmentSample(seg, seg.a[0] + u * t * seg.length, seg.a[1] + v * t * seg.length);
  return { x: p.x - v * lateral, z: p.z + u * lateral, y: p.y, yaw: seg.yaw, segment: seg };
}
export function getLandmarkPoint(name) {
  const { anchor, offset = [0, 0, 0], yaw = 0 } = ROUTE_MODEL.landmarks[name];
  const p = getRoutePoint(anchor.segment, anchor.t);
  return { x: p.x + offset[0], y: p.y + offset[1], z: p.z + offset[2], yaw };
}
const entry = getRoutePoint('corner', 22 / 76),
  temple = getLandmarkPoint('hokanjiApproach');
export const ROUTE_SPURS = [
  {
    ...edge(ROUTE_MODEL.sections[0], street('hokanji-approach', entry.x, entry.z, entry.y, 3, 3.2), temple),
    spur: true,
  },
];
export const ROUTE_SEGMENTS = [...MAIN_ROUTE_SEGMENTS, ...ROUTE_SPURS];
export const isOnStage = (x, z) => x >= b.xMin && x <= b.xMax && z >= b.zMin && z <= b.zMax;
export function getRouteSample(x, z) {
  let best = null;
  for (const seg of ROUTE_SEGMENTS) {
    const point = segmentSample(seg, x, z);
    if (!best || point.distance < best.distance) best = { ...point, segment: seg };
  }
  return best;
}
export function clampWalkPosition({ x, z }) {
  const sx = clamp(x, STAGE.safeXMin, STAGE.safeXMax),
    sz = clamp(z, STAGE.safeZMin, STAGE.safeZMax);
  let best = { x: sx, z: sz, y: STAGE.y, onStage: true },
    gap = Math.hypot(x - sx, z - sz);
  if (!gap) return best;
  for (const seg of ROUTE_SEGMENTS) {
    const p = segmentSample(seg, x, z),
      r = seg.width * 0.5 - ROUTE_MODEL.walkMargin,
      d = Math.max(0, p.distance - r);
    if (d >= gap) continue;
    const k = p.distance > r ? r / p.distance : 1;
    best = { x: p.x + (x - p.x) * k, z: p.z + (z - p.z) * k, segment: seg, onStage: false };
    gap = d;
  }
  if (!best.onStage) best.y = getGroundY(best.x, best.z);
  return best;
}
export function isWalkablePosition(x, z) {
  const p = clampWalkPosition({ x, z });
  return Math.hypot(p.x - x, p.z - z) < 0.0001;
}
export function getGroundY(x, z) {
  if (isOnStage(x, z)) return STAGE.y;
  const p = getRouteSample(x, z);
  return p.distance <= p.segment.width / 2 + 1 ? p.y : terrainY(x, z);
}
const pagodas = ['hokanji', 'threeStoryPagoda'].map(getLandmarkPoint);
export function terrainY(x, z) {
  let h = elevation(x, z);
  if (x < -600) h += (34 - h) * smooth((-600 - x) / 300);
  if (z > 380 && x > 355) {
    const valley = smooth((z - 417) / 17) * smooth((x - 355) / 80);
    h += (Math.min(h, 102.6) - h) * valley;
    if (x > 405 && x < 488 && z < 430) h = Math.min(h, 114.5);
  }
  if (x < -250 || x > 520 || z < -60 || z > 470) return h;
  for (const base of pagodas) {
    const radius = Math.max(Math.abs(x - base.x), Math.abs(z - base.z));
    h += (base.y - 0.25 - h) * smooth((18 - radius) / 10);
  }
  let near = Infinity,
    grade = h;
  for (const s of ROUTE_SEGMENTS) {
    if (s.id === 'stage-link') continue;
    const [u, v] = s.direction,
      dx = x - s.a[0],
      dz = z - s.a[1];
    const d = clamp(dx * u + dz * v, 0, s.length),
      r = Math.hypot(dx - u * d, dz - v * d) - s.width * 0.5;
    if (r < near) {
      near = r;
      grade = segmentSample(s, x, z).y;
    }
  }
  // Bed extends under the entire triangulated roadway and adjoining foundations.
  const roadLevel = h + (grade - 0.62 - h) * smooth((17 - near) / 12);
  if (x > 400 && z > 429) return roadLevel + (Math.min(102.6, h) - roadLevel) * smooth((z - 429) / 4);
  return roadLevel;
}
