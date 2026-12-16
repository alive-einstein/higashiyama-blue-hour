import * as T from 'three';
import { ROUTE_MODEL, STAGE, terrainY } from '../worldPath.js';
import { randomStream, frame, finish, cylinder, sphere } from './builders.js';

const city = ROUTE_MODEL.cityView;
function ground(x, z) {
  if (x < -900) return city.groundY + 5 * Math.exp((x + 900) / 390);
  return terrainY(x, z);
}
function river(z) {
  return -1058 + 0.14 * (z - 440) + 28 * Math.sin(z * 0.004);
}
export function createCityView(scene, glowTexture) {
  const group = new T.Group();
  group.name = 'Kyoto-basin';
  scene.add(group);
  const rnd = randomStream(571);
  const blocks = [],
    positions = [],
    colors = [],
    sizes = [];
  const { xMin: minX, xMax: maxX, zMin: minZ, zMax: maxZ } = city.bounds;
  const verts = [],
    idx = [],
    nx = 115,
    nz = 120;
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = minX + ((maxX - minX) * i) / nx,
        z = minZ + ((maxZ - minZ) * j) / nz;
      verts.push(x, ground(x, z) - 1.4, z);
      const k = j * (nx + 1) + i;
      if (i && j) idx.push(k - nx - 2, k - 1, k, k - nx - 2, k, k - nx - 1);
    }
  const surface = new T.BufferGeometry();
  surface.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  surface.setIndex(idx);
  const basin = new T.Mesh(surface, new T.MeshBasicMaterial({ color: 0x222c42, side: T.DoubleSide }));
  group.add(basin);
  const roads = [];
  // Lower hillside neighbourhoods before the river. Leave the forested valley
  // directly below the stage clear, with denser pockets on the far side.
  for (let i = 0; i < 34; i++)
    for (let j = 0; j < 40; j++) {
      const x = -135 + i * 12 + rnd() * 3,
        z = 473 + j * 13 + rnd() * 3;
      if (x > 80 + (z - 450) * 0.28 + Math.sin(z * 0.05) * 37 || z > 840 || rnd() < 0.11) continue;
      const y = ground(x, z);
      blocks.push({ x, y: y - 3, z, w: 6 + rnd() * 4, h: 7 + rnd() * 5, d: 8 + rnd() * 3 });
    }
  for (let i = 0; i < 82; i++)
    for (let j = 0; j < 122; j++) {
      const x = maxX - 70 * i,
        z = minZ + 67 * j;
      if (x > -440 && z < 465) continue;
      if (x > -173 && z < 875) continue;
      if (x > -780 && (z > 850 || z < -170)) continue;
      if (Math.abs(x - river(z)) < 56) continue;
      const y = ground(x, z);
      if (x < -3600 && rnd() < 0.27) continue;
      const district = rnd(),
        tall = district > 0.78 && x < -1000;
      const streetLight = [x + 33, y + 6.6, z + (rnd() - 0.5) * 60];
      roads.push(streetLight);
      // Lanes run along parcel edges. A separate 6 m setback keeps the lights outside solids.
      const parts = x < -2800 ? 1 : 2;
      for (let k = 0; k < parts; k++) {
        const bx = x + (rnd() - 0.5) * 4,
          bz = z + (parts === 1 ? 0 : k ? 15 : -15);
        const w = 30 + rnd() * 24,
          d = parts === 1 ? 42 + rnd() * 14 : 16 + rnd() * 11;
        if (Math.abs(bx - city.tower.x) < 60 && Math.abs(bz - city.tower.z) < 65) continue;
        const h = 5 + rnd() * (tall ? 30 : 10);
        blocks.push({ x: bx, y: ground(bx, bz) - 5, z: bz, w, h: h + 5, d });
      }
    }
  const mat = new T.ShaderMaterial({
    vertexShader: `varying vec3 world;varying vec3 n;void main(){
      world=(instanceMatrix*vec4(position,1.)).xyz;n=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader: `varying vec3 world;varying vec3 n;
      float hash(vec2 p){return fract(sin(dot(p,vec2(23.34,78.1)))*3423.56);}
      void main(){
        float d=length(cameraPosition-world);
        vec2 p=vec2(dot(world.xz,abs(n.zx)),world.y)/vec2(4.9,3.35);
        float h=hash(floor(p)+floor(world.xz*.025));
        float win=step(.72,h)*step(.19,fract(p.x))*step(.42,fract(p.y))*(1.-abs(n.y));
        vec3 c=mix(vec3(.009,.013,.029),vec3(.026,.035,.055),n.y*.6+.3);
        c+=mix(vec3(1.,.47,.16),vec3(.58,.74,1.),step(.91,h))*win*(.09+h*.46)*(.5+hash(floor(world.xz/177.)));
        float haze=1.-exp(-d*.00046);
        float halo=exp(-pow(abs(world.x+1770.)/1400.,2.)-pow(abs(world.z-1170.)/680.,2.));
        c+=vec3(.058,.029,.014)*halo*(.74+.32*hash(floor(world.xz/72.)));
        c+=vec3(.056,.022,.006)*exp(-pow(abs(world.z-840.)/17.,2.));
        gl_FragColor=vec4(mix(c,vec3(.096,.089,.15),haze*.68),1.);
      }`,
  });
  const buildings = new T.InstancedMesh(new T.BoxGeometry(), mat, blocks.length);
  buildings.name = 'street-blocks';
  const matrix = new T.Matrix4();
  blocks.forEach((b, i) =>
    buildings.setMatrixAt(i, matrix.makeScale(b.w, b.h, b.d).setPosition(b.x, b.y + b.h / 2, b.z)),
  );
  group.add(buildings);
  for (let i = roads.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [roads[i], roads[j]] = [roads[j], roads[i]];
  }
  // Fix distant street lamps at their stage-view brightness and apparent size.
  const overlook = ROUTE_MODEL.presets.find(p => p.from.stage);
  const [dx,dz] = overlook.look.direction;
  const eyeX = STAGE.safeXMin + overlook.from.xInset;
  const eyeZ = (STAGE.zMin + STAGE.zMax)/2 + overlook.from.zOffset;
  for (let i = 0; i < city.lightCount; i++) {
    const [x, y, z] = roads[i],
      tone = rnd(),
      lum = 0.5 + rnd() * 1.4;
    positions.push(x, y + 1.8 * rnd(), z);
    const rgb = tone < 0.14 ? [0.66, 0.81, 1] : tone < 0.58 ? [1, 0.42, 0.104] : [1, 0.72, 0.4];
    const depth = Math.max(1, ((x-eyeX)*dx + (z-eyeZ)*dz) / Math.hypot(dx,dz));
    colors.push(...rgb.map(v => v * lum * Math.exp(-depth*.00012)));
    sizes.push((1.45 + rnd() ** 3 * 4.8) * 1750 / depth);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new T.Float32BufferAttribute(sizes, 1));
  const pointMat = new T.ShaderMaterial({
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { uPixelRatio: { value: 1 }, uGlow: { value: 0.68 } },
    vertexShader: `attribute float aSize;uniform float uPixelRatio;varying vec3 c;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(aSize*uPixelRatio,1.6,8.);
        c=color*1.65;}`,
    fragmentShader: `varying vec3 c;uniform float uGlow;void main(){
      float r=length(gl_PointCoord-.5);float lum=exp(-r*r*30.)+.28*exp(-r*r*9.)*uGlow;
      gl_FragColor=vec4(c,lum);}`,
  });
  const points = new T.Points(geo, pointMat);
  points.name = 'street-lights';
  group.add(points);
  const water = new T.MeshBasicMaterial({ color: 0x27374a });
  for (let z = -2800; z < 4100; z += 50) {
    const x = river(z);
    frame(group, x, ground(x, z), z, Math.atan((river(z + 25) - river(z - 25)) / 50)).box(
      'Kamo',
      water,
      0,
      0.3,
      0,
      72,
      0.6,
      54,
    );
  }
  // Distinct pools of light on the long east-west and north-south streets.
  const ribbons = [];
  for (let i = 0; i < 16; i++) {
    const x = maxX - 70 * (6 + i * 5) + 34;
    for (let j = 0; j < 19; j++) {
      const z = -1160 + j * 209;
      if (Math.abs(x - river(z)) < 85) continue;
      const h = ground(x, z) + 0.65;
      ribbons.push([x, h, z, 3, 153]);
    }
  }
  const roadLight = new T.MeshBasicMaterial({
    color: 0xff9851,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  for (const [x, y, z, w, d] of ribbons)
    frame(group, x, y, z).box('arterial-light', roadLight, 0, 0, 0, w, 0.6, d);
  const tower = new T.Group();
  tower.name = 'Kyoto-Tower';
  group.add(tower);
  const { x, z, height } = city.tower;
  tower.position.set(x, ground(x, z), z);
  const white = new T.MeshBasicMaterial({ color: new T.Color(1.25, 1.15, 1.05) });
  const red = new T.MeshBasicMaterial({ color: 0xe24a32 }),
    base = new T.MeshBasicMaterial({ color: 0x252b41 });
  const { box } = frame(tower, 0, 0, 0);
  box('tower-building', base, 0, 15, 0, 48, 30, 53);
  const body = new T.Mesh(
    new T.LatheGeometry(
      [
        [13, 29],
        [11, 31],
        [7, 40],
        [4.2, 63],
        [3.7, 86],
        [9.5, 95],
        [10, 101],
        [7.4, 105],
        [2, 109],
      ].map((p) => new T.Vector2(...p)),
      32,
    ),
    white,
  );
  tower.add(body);
  for (const y of [93, 97, 103]) box('red-ring', red, 0, y, 0, 10.4, 2.84, 10.4, 0, cylinder);
  box('antenna', red, 0, 118, 0, 1.14, 25, 1.14, 0, cylinder);
  const beacon = new T.Mesh(sphere, new T.MeshBasicMaterial({ color: 0xff2222 }));
  beacon.position.y = height;
  tower.add(beacon);
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: glowTexture,
      color: 0xff2121,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.position.y = height;
  glow.scale.setScalar(24);
  tower.add(glow);
  tower.userData = { beacon, glow };
  finish(tower);
  finish(group);
  group.userData = { pointMat, points, blocks: buildings, tower };
  return group;
}
