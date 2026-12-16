import assert from 'node:assert/strict';
import {
  ROUTE_MODEL,
  MAIN_ROUTE_SEGMENTS,
  ROUTE_SEGMENTS,
  STAGE,
  getGroundY,
  terrainY,
  clampWalkPosition,
  getLandmarkPoint,
  getRoutePoint,
  isWalkablePosition,
  segmentSample,
} from '../src/worldPath.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, a + ' != ' + b);
assert.equal(ROUTE_MODEL.sections.length, 5);
assert.equal(ROUTE_MODEL.presets.length, 8);
assert.equal(ROUTE_MODEL.cityView.lightCount, 2800);
let distance = 0,
  samples = 0;
for (const [i, s] of ROUTE_SEGMENTS.entries()) {
  if (!s.spur) distance += s.length;
  if (i && !s.spur) {
    const previous = MAIN_ROUTE_SEGMENTS[i - 1];
    assert.deepEqual(previous.b, s.a);
    close(previous.y1, s.y0);
  }
  close(Math.hypot(...s.direction), 1);
  close(segmentSample(s, ...s.a).y, s.y0);
  close(segmentSample(s, ...s.b).y, s.y1);
  const n = Math.ceil(s.length / 0.12);
  for (let k = 0; k <= n; k++) {
    const t = k / n,
      x = s.a[0] + s.direction[0] * s.length * t,
      z = s.a[1] + s.direction[1] * s.length * t;
    const y = segmentSample(s, x, z).y;
    close(getGroundY(x, z), y);
    if (k)
      assert.ok(
        Math.abs(
          y - segmentSample(s, x - (s.direction[0] * s.length) / n, z - (s.direction[1] * s.length) / n).y,
        ) < 0.065,
        s.id,
      );
    for (const lateral of [0, s.width / 2 - 0.57, -s.width / 2 + 0.57]) {
      const a = x - s.direction[1] * lateral,
        b = z + s.direction[0] * lateral;
      const p = clampWalkPosition({ x: a, z: b });
      close(p.x, a);
      close(p.z, b);
      close(p.y, getGroundY(a, b));
      assert.ok(terrainY(a, b) < p.y - 0.05, s.id + ' hillside over path');
      samples++;
    }
  }
}
for (const preset of ROUTE_MODEL.presets) {
  const f = preset.from;
  const p = f.stage
    ? { x: STAGE.safeXMin + f.xInset, z: (STAGE.zMin + STAGE.zMax) / 2 + f.zOffset }
    : getRoutePoint(f.segment, f.t, f.lateral || 0);
  assert.ok(isWalkablePosition(p.x, p.z));
}
const spur = ROUTE_SEGMENTS.find((s) => s.spur),
  pagoda = getLandmarkPoint('hokanji');
close(spur.b[0], pagoda.x);
close(spur.y1, pagoda.y);
close((STAGE.xMax - STAGE.xMin) * (STAGE.zMax - STAGE.zMin), 190);
assert.ok(STAGE.safetyMargin >= 0.6);
for (let i = 0; i < 128; i++) {
  const angle = (Math.PI * i) / 64;
  const p = clampWalkPosition({ x: 464 + Math.cos(angle) * 14, z: 438 + Math.sin(angle) * 14 });
  if (!p.onStage) {
    assert.ok(p.z < STAGE.safeZMin);
    continue;
  }
  assert.ok(p.x >= STAGE.safeXMin && p.x <= STAGE.safeXMax && p.z >= STAGE.safeZMin && p.z <= STAGE.safeZMax);
  close(p.y, STAGE.y);
}
let p = { x: 464, z: 439 };
for (let i = 0; i < 400; i++) {
  p = clampWalkPosition({ x: p.x - 0.1, z: p.z });
  assert.equal(p.onStage, true);
  close(p.y, STAGE.y);
}
close(p.x, STAGE.safeXMin);
console.log(
  'Passed 5 districts, ' +
    MAIN_ROUTE_SEGMENTS.length +
    ' route edges (' +
    distance.toFixed(1) +
    ' m), ' +
    samples +
    ' walk samples, Hokanji spur, 8 presets and stage bounds.',
);
