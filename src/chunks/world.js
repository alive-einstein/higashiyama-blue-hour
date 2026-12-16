import { garden, branch } from './leaves.js';
import * as T from 'three';
import { ROUTE_SEGMENTS, getRoutePoint, getLandmarkPoint, segmentSample } from '../worldPath.js';
import { street, house, frame, finish, sign, randomStream } from './builders.js';
import { gate, pagoda, stage, precinct } from './temple.js';
import { createCityView } from './city.js';
import { createHigashiyamaTerrain } from './terrain.js';
import { createPuddle } from './water.js';

// Build a spatial index once. A surface samples the same lamps from every
// viewpoint, including the mirror. Cells include the full 7 m falloff radius.
function installLanternLight(materials, lanterns) {
  const cell = 4, radius = 7;
  const bounds = new T.Box3().setFromPoints(lanterns.map(l => l.position)).expandByScalar(radius);
  const x0 = Math.floor(bounds.min.x / cell), z0 = Math.floor(bounds.min.z / cell);
  const width = Math.floor(bounds.max.x / cell) - x0 + 1;
  const height = Math.floor(bounds.max.z / cell) - z0 + 1;
  const cells = Array.from({length: width * height}, () => []);
  for (const lamp of lanterns) {
    const {x,z} = lamp.position;
    for (let i = Math.floor((x-radius)/cell); i <= Math.floor((x+radius)/cell); i++)
      for (let j = Math.floor((z-radius)/cell); j <= Math.floor((z+radius)/cell); j++) {
        const dx = x - T.MathUtils.clamp(x, i*cell, (i+1)*cell);
        const dz = z - T.MathUtils.clamp(z, j*cell, (j+1)*cell);
        if (dx*dx+dz*dz <= radius*radius) cells[(j-z0)*width+i-x0].push(lamp);
      }
  }

  // Each cell stores an offset and count followed in the table by pairs
  // of texels for world position and linear RGB power.
  const data = new Float32Array(4 * cells.reduce((n,list) => n + 2*list.length, cells.length));
  let next = cells.length;
  const color = new T.Color();
  cells.forEach((list,i) => {
    data[4*i] = next;
    data[4*i+1] = list.length;
    for (const lamp of list) {
      lamp.position.toArray(data, 4*next++);
      color.setHex(lamp.color).multiplyScalar(lamp.intensity).toArray(data, 4*next++);
    }
  });
  const stride = 256;
  const pixels = new Float32Array(Math.ceil(next/stride)*stride*4);
  pixels.set(data);
  const table = new T.DataTexture(pixels, stride, pixels.length/(4*stride), T.RGBAFormat, T.FloatType);
  table.needsUpdate = true;
  const lampScale = {value: 1};
  const lighting = `
    uniform highp sampler2D lampTable;
    uniform float lampScale;
    vec3 lampData(int i) {
      return texelFetch(lampTable, ivec2(i % ${stride}, i / ${stride}), 0).rgb;
    }
    vec3 lanternIrradiance(vec3 p, vec3 n) {
      ivec2 tile = ivec2(floor(p.xz / ${cell}.0)) - ivec2(${x0}, ${z0});
      if (tile.x < 0 || tile.y < 0 || tile.x >= ${width} || tile.y >= ${height}) return vec3(0.);
      ivec2 span = ivec2(lampData(tile.y * ${width} + tile.x).xy);
      vec3 sum = vec3(0.);
      for (int j=0; j<span.y; j++) {
        int idx = span.x + 2*j;
        vec3 toLamp = lampData(idx) - p;
        float d2 = dot(toLamp,toLamp);
        float falloff = 1. - smoothstep(9., ${radius*radius}.0, d2);
        float cosine = max(0., dot(n,toLamp)) * inversesqrt(max(d2,.001));
        sum += lampData(idx+1) * (cosine * falloff / (d2 + .16));
      }
      return sum * lampScale;
    }
  `;
  for (const mat of new Set(Object.values(materials).flat())) {
    if (!mat.isMeshStandardMaterial) continue;
    const previous = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + ':lanterns';
    mat.onBeforeCompile = (shader, renderer) => {
      previous.call(mat,shader,renderer);
      shader.uniforms.lampTable = {value: table};
      shader.uniforms.lampScale = lampScale;
      shader.fragmentShader = lighting + shader.fragmentShader.replace('#include <lights_fragment_end>', `
        #include <lights_fragment_end>
        vec3 lampPos = cameraPosition - vViewPosition * mat3(viewMatrix);
        vec3 lampNormal = normal * mat3(viewMatrix);
        reflectedLight.directDiffuse += lanternIrradiance(lampPos,lampNormal) * BRDF_Lambert(material.diffuseColor);
      `);
    };
  }
  return lampScale;
}

export function buildWorld(scene, textures, glowTexture) {
  const chunks = {},
    lanterns = [],
    m = textures.materials,
    rnd = randomStream(42754);
  m.dampWood = m.wood.clone();
  m.dampWood.roughness = .29;
  const paper = document.createElement('canvas');
  paper.width = paper.height = 128;
  const ctx = paper.getContext('2d');
  const glow = ctx.createRadialGradient(64,67,3,64,64,84);
  glow.addColorStop(0,'#fff4cb');
  glow.addColorStop(.44,'#ffbc62');
  glow.addColorStop(1,'#ae4918');
  ctx.fillStyle = glow;
  ctx.fillRect(0,0,128,128);
  const grain = randomStream(120);
  for(let i=0;i<1900;i++) {
    ctx.fillStyle = i%2 ? '#fff5d71a' : '#63270c16';
    ctx.fillRect(grain()*128,grain()*128,1+grain()*5,1);
  }
  const map = new T.CanvasTexture(paper);
  map.colorSpace = T.SRGBColorSpace;
  m.fire = new T.MeshBasicMaterial({map, color:new T.Color(2.4,1.86,1.32)});
  const { ground, tiles, palette } = createHigashiyamaTerrain(scene);
  function chunk(name, x, y, z, range) {
    const c = new T.Group();
    c.name = name;
    c.userData.center = new T.Vector3(x, y, z);
    c.userData.range = range;
    scene.add(c);
    chunks[name] = c;
    return c;
  }
  const roads = chunk('roads', 0, 0, 0, Infinity);
  const houses = [];
  let index = 0;
  for (const seg of ROUTE_SEGMENTS) {
    street(roads, seg, m);
    if (seg.spur || ['stage-link', 'veranda'].includes(seg.id)) continue;
    const p = segmentSample(seg, ...seg.a.map((a, i) => (a + seg.b[i]) / 2));
    const c = chunk(seg.id, p.x, p.y, p.z, seg.length * 0.5 + 114);
    const court = seg.section === 'precinct' || ['gate-approach', 'gate-plaza'].includes(seg.id);
    const reserve = seg.steps ? 0.45 : seg.length < 10 ? 0 : 2.05;
    const slots = Math.round((seg.length - 2 * reserve) / 5.85);
    if (!court && slots > 0)
      for (let side of [-1, 1]) {
        const spacing = (seg.length - reserve * 2) / slots;
        for (let i = 0; i < slots; i++) {
          const t = (reserve + (i + 0.5) * spacing) / seg.length,
            w = spacing - 0.074;
          const { x, z } = getRoutePoint(seg.id, t, side * (seg.width / 2 + 0.52));
          if (Math.abs(x + 65) < 15 && Math.abs(z - 4) < 17) continue;
          if (seg.id === 'ninen-upper' && side === 1) continue;
          if (
            ROUTE_SEGMENTS.some((s) => {
              if (s === seg) return false;
              const dot = s.direction[0] * seg.direction[0] + s.direction[1] * seg.direction[1];
              if (dot > 0.91) return false;
              for (const u of [-0.49, 0, 0.49])
                for (const off of [0.08, 2.8, 5.6]) {
                  const pt = getRoutePoint(seg.id, t + (u * w) / seg.length, side * (seg.width / 2 + 0.52 + off));
                  if (segmentSample(s, pt.x, pt.z).distance < s.width / 2 + 0.1) return true;
                }
              return false;
            })
          )
            continue;
          house(c, m, lanterns, seg, t, side, w, index++, rnd);
          houses.push({ seg, t, side, x, z, w, y: getRoutePoint(seg.id, t).y });
        }
      }
    if (!court && seg.length > 10 && !seg.steps) {
      const n = Math.max(1, Math.floor(seg.length / (court ? 13 : 22)));
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? -1 : 1,
          t = (i + 0.52) / n;
        const p = getRoutePoint(seg.id, t, side * (seg.width / 2 + 0.04));
        const { box } = frame(c, p.x, p.y, p.z, seg.yaw);
        const h = court ? 1.32 : 0.52;
        box('andon', court ? m.granite : m.wood, 0, h / 2 - 0.12, 0, 0.34, h + 0.24, 0.34);
        box('light', m.lantern, 0, h + 0.14, 0, 0.29, 0.36, 0.29);
        box('cap', m.darkWood, 0, h + 0.36, 0, 0.48, 0.09, 0.48);
        for (const a of [-0.15, 0.15])
          for (const b of [-0.15, 0.15]) box('frame', m.wood, a, h + 0.15, b, 0.03, 0.38, 0.03);
        lanterns.push({ position: new T.Vector3(p.x, p.y + h + 0.15, p.z), color: 0xffa653, intensity: 3.6 });
      }
    }
    if (seg.id === 'corridor') {
      finish(c);
      continue;
    }
    // Fill only unoccupied frontages. Keep the Ninenzaka lookout above its low wall.
    const verge = seg.width / 2 + 0.57;
    for (const side of [-1, 1]) {
      const row = houses.filter((h) => h.seg === seg && h.side === side);
      const count = Math.ceil(seg.length / 1.15), span = seg.length / count;
      const gateArea = seg.id.startsWith('gate-');
      const offset = seg.id === 'gate-plaza' ? 6.45 : verge;
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        if (row.some((h) => Math.abs(t - h.t) * seg.length < h.w / 2 - 0.34)) continue;
        if (seg.id === 'ninen-upper' && side === 1 && t > 0.04) continue;
        const p = getRoutePoint(seg.id, t, side * offset);
        if (ROUTE_SEGMENTS.some((other) => other !== seg &&
          ((p.x-other.a[0])*other.direction[0]+(p.z-other.a[1])*other.direction[1]) >= 0 &&
          ((p.x-other.b[0])*other.direction[0]+(p.z-other.b[1])*other.direction[1]) <= 0 &&
          segmentSample(other, p.x, p.z).distance < other.width / 2 + 0.12 &&
          Math.abs(other.direction[0]*seg.direction[0]+other.direction[1]*seg.direction[1]) < 0.96)) continue;
        const { box, point } = frame(c, p.x, p.y, p.z, seg.yaw);
        const h = court && gateArea ? 0.78 : 0.56;
        box('foundation', m.stone, 0, h - 1.55, 0, span + 0.08, 3.1, 0.57);
        if (court && !gateArea) {
          box('plaster-wall', m.plaster, 0, 1.39, 0, span, 1.74, 0.34);
          for (const e of [-1,1]) box('wall-top',m.tile,0,2.32,e*.23,span,.12,.53,e*.38);
          box('ridge',m.tile,0,2.46,0,span,.14,.16);
          if (i%9===4) {
            const k = -side*.64;
            for (const [y,r,height] of [[.13,.64,.32],[.7,.23,1],[1.22,.56,.15],[1.77,.78,.12],[1.88,.52,.12],[2,.27,.19]])
              box('toro-stone',m.granite,0,y,k,r,height,r);
            box('toro-fire',m.fire,0,1.49,k,.39,.42,.39);
            lanterns.push({ position:new T.Vector3(...point(0,1.49,k)), color:0xffa04a, intensity:4.4, halo:true });
            for(const u of [-.2,.2]) for(const v of [-.2,.2])
              box('toro-stone',m.granite,u,1.49,k+v,.065,.44,.065);
          }
        } else if (court) {
          box('coping', m.granite, 0, h, 0, span + 0.04, 0.14, 0.64);
          for (let j = 0; j < 2; j++)
            branch(c, palette[1], ...point(0, 1.17 + j * 0.48, side * (0.87 + j * 0.5)), 2.6, 2.1, i * 0.37);
          if (gateArea && i % 6 === 2) {
            box('andon', m.granite, 0, 1.21, 0, 0.24, 0.86, 0.24);
            lanterns.push({position:new T.Vector3(...point(0,1.81,0)),color:0xffac5e,intensity:4,halo:true});
            box('light', m.fire, 0, 1.81, 0, 0.37, 0.39, 0.37);
            for (const [y, w] of [[1.6, 0.58], [2.05, 0.72], [2.16, 0.44], [2.28, 0.19]])
              box('coping', m.granite, 0, y, 0, w, 0.13, w);
          }
        } else {
          box('plaster-wall', m.plaster, 0, 1.41, 0, span + 0.02, 1.76, 0.24);
          box('weatherboards', m.cedar, 0, 0.98, 0, span, 0.87, 0.28);
          box('post', m.darkWood, -span / 2, 1.43, 0, 0.11, 1.82, 0.33);
          box('wall-top', m.tile, 0, 2.32, 0, span + 0.06, 0.17, 0.56);
        }
      }
    }
    // Return the wall across the outside of each bend, including changes in street width.
    const next = ROUTE_SEGMENTS[ROUTE_SEGMENTS.indexOf(seg) + 1];
    if (next && next.id !== 'veranda') {
      const turn = seg.yaw - next.yaw;
      const side = -Math.sign(Math.sin(turn)) || 1;
      // Inner returns meet at the intersection of the two offset wall lines.
      if (Math.abs(Math.sin(turn)) > .32) {
        const a = getRoutePoint(seg.id,1,-side*verge);
        const b = getRoutePoint(next.id,0,-side*(next.width/2+.57));
        const [u,v] = seg.direction, [r,f] = next.direction;
        const d = ((b.x-a.x)*f-(b.z-a.z)*r)/(u*f-v*r);
        const {box} = frame(c,a.x+u*d,a.y,a.z+v*d,seg.yaw);
        box('corner-post',m.darkWood,0,1.08,0,.56,3.04,.56);
        box('wall-top',m.tile,0,2.64,0,.73,.15,.73);
      }
      for (const sign of Math.abs(Math.sin(turn)) < 0.01 ? [-1, 1] : [side]) {
        const a = getRoutePoint(seg.id, 1, sign * (seg.id === 'gate-plaza' ? 6.45 : verge));
        const b = getRoutePoint(next.id, 0, sign * (next.id === 'gate-plaza' ? 6.45 : next.width / 2 + 0.57));
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        if (length < 0.18) continue;
        const { box } = frame(c, (a.x+b.x)/2, a.y, (a.z+b.z)/2, Math.atan2(a.z-b.z,b.x-a.x));
        const h = seg.id.startsWith('gate-') ? 1.25 : 2.55;
        for (const end of [-1,1])
          box('corner-post',m.darkWood,end*length/2,h/2-.1,0,.4,h+.46,.44);
        box('foundation', m.stone, 0, -0.85, 0, length + 0.16, 3, 0.5);
        box('plaster-wall', m.plaster, 0, (h+0.6)/2, 0, length + 0.1, h-0.6, 0.3);
        box('wall-top', m.tile, 0, h, 0, length + 0.24, 0.18, 0.6);
      }
    }
    finish(c);
  }
  const tower = chunk('Hokanji', -65, 74, 4, 300);
  pagoda(tower, m, 5);
  const temple = chunk('Kiyomizu', 362, 105, 391, 295);
  pagoda(temple, m, 3);
  gate(temple, m, lanterns);
  precinct(temple,m,lanterns);
  // Set the rear eaves back from the turn and the gate wings.
  for (const [x,y,z,yaw,w] of [
    [67,81.6,269,-1.2,10], [86,81.6,277,0,11],
    [271,99,330,Math.PI,12], [273,99,351,0,10],
    [300,102,327,Math.PI,15], [306,104,353,0,17],
  ]) {
    const { box } = frame(x < 100 ? chunks['sannen-upper'] : temple, x,y,z,yaw);
    box('row-house', m.cedar, 0, 0, 0, w, 8, 6);
    box('upstairs', x < 100 ? m.darkWood : m.windows[1], 0, 2.42, -3.03, w-1, 1.38, 0.08);
    for (let j = 1; j < w; j++) box('post', m.darkWood, j-w/2, 2, -3.11, 0.14, 4, 0.18);
    for (const side of [-1,1])
      box('tiled-roof', m.tile, 0, 4.45, side*1.9, w+1.55, 0.25, 4.12, side*0.34);
    box('ridge', m.tile, 0, 5.18, 0, w+1.7, 0.28, 0.36);
  }
  stage(temple, m, lanterns);
  for (const [id, t, side, text] of [
    ['north-lane', 0.93, -1, '右 二年坂'],
    ['sannen-bend', 0.9, -1, '産寧坂'],
    ['kiyomizu', 0.1, 1, '清水寺'],
  ]) {
    const p = getRoutePoint(id, t, side * (getRoutePoint(id, t).segment.width / 2 + 0.03)),
      { box } = frame(roads, p.x, p.y, p.z, p.yaw + (side === 1 ? Math.PI : 0));
    box('marker', m.granite, 0, 0.73, 0, 0.54, 1.54, 0.54);
    box('direction', sign(text, '#787776', '#211e1a', true), 0, 0.79, 0.276, 0.32, 1.22, 0.02);
  }
  const wall = getRoutePoint('ninen-upper', 0.5, 3.13);
  frame(roads, wall.x, wall.y, wall.z).box('plaster-wall', m.plaster, 0, -0.24, 0, 0.3, 3.6, 7.5);
  frame(roads, wall.x, wall.y, wall.z).box('wall-top', m.tile, 0, 1.56, 0, 0.71, 0.18, 7.75);
  garden(chunks['ninen-upper'], m, palette, [48.4, 65, 45.8], 25);
  garden(chunks['sannen-upper'], m, palette, [66, 79, 257], 22);
  garden(temple, m, palette, [355, 103, 332], 28);
  finish(chunks['ninen-upper']);
  finish(chunks['sannen-upper']);
  // Sloping tiled roofs of the back streets, below the view from the landing.
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 2; j++) {
      const x = 2 + i * 5.4,
        z = 41 + j * 7.3,
        base = 61.8 + 1.1 * rnd();
      const { box } = frame(chunks['masuya'], x, base, z);
      box('row-house', m.cedar, 0, 1, 0, 5.33, 7, 6.85);
      box('upstairs', m.windows[i % 2], 0, 3.56, 3.44, 4.3, 1, 0.08);
      for (const side of [-1, 1]) box('tiled-roof', m.tile, 0, 5.03, side * 1.82, 5.42, 0.19, 3.86, side * 0.32);
      box('ridge', m.tile, 0, 5.7, 0, 5.4, 0.19, 0.23);
    }
  finish(chunks['masuya']);
  const high = getLandmarkPoint('hokanji');
  for (let j = 0; j < 5; j++)
    for (let side of [-1, 1]) {
      const p = frame(tower, high.x, high.y + j * 6.35, high.z);
      p.box('uplight', m.gilt, side * 2.7, 1.26, -3.52, 0.16, 0.3, 0.14);
    }
  finish(roads);
  finish(tower);
  finish(temple);
  // All precinct halos share one depth-tested billboard batch.
  const fires = lanterns.filter(l => l.halo);
  const halos = new T.InstancedMesh(new T.PlaneGeometry(1.85,1.85), new T.ShaderMaterial({
    uniforms:{ glow:{value:glowTexture} },
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`varying vec2 vGlow;
      void main(){
        vGlow=uv;
        vec4 center=modelViewMatrix*instanceMatrix[3];
        center.xy+=position.xy;
        center.z+=.29;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`uniform sampler2D glow; varying vec2 vGlow;
      void main(){vec4 c=texture2D(glow,vGlow); gl_FragColor=vec4(c.rgb,c.a*.37);}`,
  }), fires.length);
  fires.forEach((l,i)=>halos.setMatrixAt(i,new T.Matrix4().setPosition(l.position)));
  temple.add(halos);
  const city = createCityView(scene, glowTexture);
  const puddle = createPuddle(scene, roads, ground, m.pavers, m.dampWood);
  const lampScale = installLanternLight(m, lanterns);
  return { chunks, lanterns, lampScale, city, puddle, tiles, houses, ground };
}
