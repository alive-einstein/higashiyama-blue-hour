import * as T from 'three';
import { STAGE, getLandmarkPoint, terrainY, getRoutePoint } from '../worldPath.js';
import { batch, frame, hipRoof, cylinder, sphere, sign } from './builders.js';

export function pagoda(group, m, n) {
  const { x, y, z } = getLandmarkPoint(n === 5 ? 'hokanji' : 'threeStoryPagoda');
  const timber = n === 5 ? m.pagoda : m.red,
    pitch = n === 5 ? 6.35 : 6.15;
  const { box } = frame(group, x, y, z);
  box('pagoda-base', m.granite, 0, -1.17, 0, 13, 3.48, 13);
  box('pagoda-plinth', m.mortar, 0, 0.71, 0, 10, 0.34, 10);
  let roof;
  for (let j = 0; j < n; j++) {
    const r = 3.2 - 0.23 * j,
      h = 0.88 + j * pitch;
    roof = h + 4.35;
    const collar = j === 0 ? 0 : 2.1;
    box('pagoda-core', timber, 0, h + 2.25 - collar / 2, 0, r * 2, 4.5 + collar, r * 2);
    if (j > 0) box('balcony', m.darkWood, 0, h - 0.06, 0, r * 2 + 0.89, 0.23, r * 2 + 0.89);
    for (let i = 0; i < 4; i++) {
      const side = frame(group, x, y + h, z, (i * Math.PI) / 2).box;
      for (let k = -1; k <= 1; k++) {
        side('door', m.darkWood, k * r * 0.61, 2.15, r + 0.03, r * 0.55, 3.4, 0.12);
        for (let l = -2; l <= 2; l++)
          side('louvre', timber, k * r * 0.61 + l * 0.24, 2.2, r + 0.13, 0.063, 2.9, 0.06);
      }
      for (let k = -3; k <= 3; k++) {
        side('pagoda-pillar', timber, (k * r) / 3, 2, r + 0.14, 0.22, 4.22, 0.22, 0, cylinder);
        for (let l = 0; l < 4; l++) {
          side('bracket', timber, (k * r) / 3, 3.12 + 0.29 * l, r + 0.3 + l * 0.32, 0.52 + 0.16 * l, 0.24, 0.76);
        }
      }
      for (let k = -15; k <= 15; k++)
        side('roof-rafters', timber, (k * (r + 2.16)) / 15, 4.28, r + 1.41, 0.116, 0.15, 2.7, 0.09);
      for (let level of [0.24, 2.88, 3.64, 4.1])
        side('crossbeam', timber, 0, level, r + 0.26, r * 2 + 0.65, 0.21, 0.44);
    }
    hipRoof(group, m, x, y + roof, z, 2 * r + 6.4, 2 * r + 6.4, j === n - 1 ? 3.75 : 2.48);
  }
  const finial = roof + 3.4,
    H = n === 5 ? 46 : 30;
  box('sorin', m.brass, 0, (H + finial) / 2, 0, 0.145, H - finial, 0.145, 0, cylinder);
  for (let j = 0; j < 9; j++)
    box(
      'kurin',
      m.brass,
      0,
      finial + 0.8 + j * (H - finial) * 0.066,
      0,
      1.21 - 0.057 * j,
      0.127,
      1.21 - 0.057 * j,
      0,
      cylinder,
    );
  box('jewel', m.brass, 0, H - 0.41, 0, 0.26, 0.41, 0.26, 0, sphere);
  if (n === 5) {
    for (let dir of [-1, 1]) {
      box('temple-wall', m.plaster, dir * 6.25, 0.78, 8.2, 9, 2.45, 0.42);
      box('wall-cap', m.tile, dir * 6.25, 2.04, 8.2, 9.3, 0.22, 0.86);
      box('gatepost', m.wood, dir * 1.58, 1.58, 8.2, 0.27, 3.45, 0.31);
    }
    hipRoof(group, m, x, y + 3.26, z + 8.2, 4.85, 2.6, 1.17);
    box('tablet', sign('法観寺'), 0, 2.83, 8.53, 1.28, 0.5, 0.09);
  }
}

export function gate(group, m, lanterns) {
  const { x, y, z, yaw } = getLandmarkPoint('niomon'),
    { box, point } = frame(group, x, y, z, yaw);
  for (const u of [-5, -2.44, 2.44, 5])
    for (const v of [-2.5, 2.5]) {
      box('nio-stone', m.granite, u, 0.18, v, 0.94, 0.48, 0.94);
      box('nio-post', m.red, u, 4.96, v, 0.33, 9.47, 0.33, 0, cylinder);
      for (let k = 0; k < 3; k++) box('tokyo', m.red, u, 9.23 + k * 0.38, v, 1.22 + k * 0.5, 0.31, 1.5 + k * 0.65);
    }
  for (let side of [-1, 1]) {
    box('nio-bay', m.darkWood, side * 3.7, 2.98, 0, 2.34, 5.55, 4.9);
    for (let i = 0; i < 10; i++) box('nio-slats', m.red, side * (2.6 + i * 0.24), 2.82, 2.6, 0.1, 4.35, 0.12);
  }
  for (const h of [5.3, 6.12, 7.12, 9.8, 10.18]) box('nio-beam', m.red, 0, h, 0, 11.36, 0.38, 6.1);
  box('upper-storey', m.plaster, 0, 8.36, 0, 10, 2.5, 5);
  for (let i = -5; i <= 5; i++) {
    box('upper-door', m.red, i * 0.9, 8.45, 2.58, 0.76, 2.11, 0.18);
    box('baluster', m.red, i, 6.84, 3.34, 0.108, 1.3, 0.1);
  }
  box('nio-rail', m.red, 0, 7.34, 3.34, 11, 0.14, 0.15);
  box('tablet', sign('仁王門'), 0, 8.59, 2.74, 2.6, 0.96, 0.18);
  hipRoof(group, m, x, y + 10.5, z, 14.75, 10, 3.32, yaw);
  box('lantern', m.vermillion, 0, 4.12, 2.44, 0.69, 1.1, 0.69, 0, sphere);
  for (const h of [3.14, 5.12]) box('caps', m.brass, 0, h, 2.44, 0.42, 0.18, 0.42, 0, cylinder);
  lanterns.push({ position: new T.Vector3(...point(0, 3.76, 2.91)), color: 0xff903b, intensity: 25 });
}

export function precinct(group, m, lanterns) {
  function pendant(frameAt, x, y, z, power) {
    const {box,point}=frameAt;
    box('lamp-chain',m.iron,x,y+.57,z,.033,.69,.033);
    box('pendant',m.fire,x,y,z,.38,.55,.38);
    for (const dy of [-.3,.3]) box('pendant-cap',m.brass,x,y+dy,z,.49,.075,.49);
    for (const a of [-.19,.19]) for (const b of [-.19,.19])
      box('lamp-cage',m.darkWood,x+a,y,z+b,.032,.56,.032);
    lanterns.push({position:new T.Vector3(...point(x,y,z)),color:0xffaf60,intensity:power,halo:true});
  }
  // Layer the tiled halls behind the plaster enclosure, facing the approach.
  for (const [id,t,side,width,depth] of [
    ['precinct-turn',.49,-1,16,11], ['precinct-rise',.56,-1,13,10],
    ['precinct-walk',.31,1,17,12], ['precinct-walk',.61,-1,14,10],
    ['precinct-walk',.81,1,12,9],
  ]) {
    const p=getRoutePoint(id,t,side*(6+depth/2));
    const yaw=p.yaw+(side===1 ? Math.PI : 0);
    const {box}=frame(group,p.x,p.y,p.z,yaw);
    box('foundation',m.stone,0,-2.28,0,width,6,depth);
    box('hall-body',m.cedar,0,3.06,0,width-.6,4.8,depth-.5);
    for(let i=-2;i<=2;i++) {
      const x=i*width/5;
      box('shoji',m.windows[0],x,3.05,depth/2,width*.16,2.97,.08);
      for(let k=-3;k<=3;k++) box('grille',m.darkWood,x+k*width*.022,3.05,depth/2+.07,.09,3.1,.12);
    }
    for(let j=0;j<=5;j++) {
      const x=width*(j/5-.5);
      box('hall-pillar',m.wood,x,3.05,depth/2+.34,.22,5.3,.22,0,cylinder);
      box('bracket',m.cedar,x,5.36,depth/2+.5,.73,.46,2);
    }
    for (const side of [-1,1])
      pendant(frame(group,p.x,p.y,p.z,yaw),side*width*.31,4.31,depth/2+1.03,10);
    box('lintel',m.darkWood,0,4.91,depth/2+.35,width+1,.45,.42);
    hipRoof(group,m,p.x,p.y+5.64,p.z,width+3.7,depth+3.5,3.65,yaw);
  }
  function portal(x,y,z,yaw,west) {
    const {box}=frame(group,x,y,z,yaw);
    const wood=west ? m.red : m.cedar;
    for (const side of [-1,1]) {
      for (const k of [-1,1]) {
        box('gatepost',wood,side*2.83,2.62,k*1.24,.29,5.65,.29,0,cylinder);
        box('plinth',m.granite,side*2.83,.17,k*1.24,.81,.44,.81);
        box('bracket',wood,side*2.83,5.1,k*1.24,1.17,.46,2.12);
      }
      box('gate-leaf',m.darkWood,side*2.68,2.07,0,.23,4.15,2.48);
      for (const h of [.62,2,3.54]) box('strap',m.brass,side*2.68,h,0,.27,.12,2.53);
    }
    for(const k of [-1,1]) for(const h of [4.15,4.89,5.48])
      box('lintel',wood,0,h,k*1.24,7.66,.34,.42);
    for (const side of [-1,1]) pendant(frame(group,x,y,z,yaw),side*1.92,3.37,-1.61,10);
    if (!west) box('tablet',sign('轟門'),0,4.59,-1.53,1.77,.89,.13);
    hipRoof(group,m,x,y+5.68,z,10.3,6.8,2.64,yaw);
  }
  portal(319,104.5,353,Math.PI/2,true);
  const start=getRoutePoint('corridor',0);
  portal(start.x,start.y,start.z,start.yaw+Math.PI/2,false);
  const length=start.segment.length;
  for(let i=0;i<=9;i++) {
    const p=getRoutePoint('corridor',i/9);
    const {box,point}=frame(group,p.x,p.y,p.z,p.yaw);
    if (i>0 && i<9) {
      box('tie-beam',m.wood,0,3.87,0,.29,.34,6.12);
      for (const side of [-1,1]) {
        box('gallery-post',m.cedar,0,1.9,side*2.34,.26,4.36,.26);
        box('bracket',m.wood,0,3.58,side*2.34,.86,.32,.78);
        box('gallery-support',m.wood,0,-3.15,side*2.34,.34,6.22,.34);
        const k=side*1.66;
        box('chain',m.iron,0,3.49,k,.03,.77,.03);
        box('temple-lamp',m.fire,0,2.93,k,.36,.43,.36);
        for(const h of [2.68,3.18]) box('lamp-cap',m.brass,0,h,k,.25,.08,.25,0,cylinder);
        lanterns.push({position:new T.Vector3(...point(0,2.93,k)),color:0xffae54,intensity:7.8,halo:true});
      }
    }
    if (i===9) break;
    const q=getRoutePoint('corridor',(i+1)/9);
    const bay=frame(group,(p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2,p.yaw).box;
    const slope=Math.atan2(q.y-p.y,length/9), span=Math.hypot(q.y-p.y,length/9);
    for(const side of [-1,1]) {
      bay('gallery-beam',m.cedar,0,4.05,side*2.34,span+.03,.32,.35,0,undefined,slope);
      bay('roof-tile',m.tile,0,4.53,side*1.67,span+.12,.23,3.58,side*.29,undefined,slope);
      bay('eave',m.darkWood,0,4.02,side*3.33,span+.04,.22,.2,0,undefined,slope);
    }
    bay('ridge',m.tile,0,5.08,0,span+.03,.28,.36,0,undefined,slope);
  }
}

export function stage(group, m, lanterns) {
  const { xMin, xMax, zMin, zMax, y } = STAGE,
    cx = (xMin + xMax) / 2,
    cz = (zMin + zMax) / 2;
  const { box } = frame(group, cx, y, cz);
  box('deck', m.darkWood, 0, -0.24, 0, 19, 0.24, 10);
  for (let i = 0; i < 40; i++) box('deck-board', m.wood, 0, -0.06, -4.875 + i * 0.25, 19, 0.12, 0.247);
  for (let i = 0; i < 6; i++)
    for (let j = -1; j <= 1; j++) {
      const x = -8.78 + i * 3.512,
        z = j * 4.4;
      const h = y - terrainY(cx + x, cz + z) + 0.6;
      box('keyaki', m.wood, x, -h / 2, z, 0.45, h, 0.45, 0, cylinder);
      for (let k = 0; k < 5; k++) {
        if (!i) box('nuki', m.wood, 0, -0.67 - 2.66 * k, z, 19, 0.41, 0.4);
        if (!j) box('tie', m.wood, x, -0.9 - 2.66 * k, 0, 0.36, 0.35, 10);
      }
    }
  function rail(a, b, c, d) {
    const length = Math.hypot(a - c, b - d),
      yaw = Math.atan2(b - d, c - a);
    const rb = frame(group, (a + c) / 2, y, (b + d) / 2, yaw).box;
    for (let h of [0.23, 0.58, 0.98]) rb('rail', m.wood, 0, h, 0, length, h > 0.9 ? 0.142 : 0.095, 0.14);
    const n = Math.ceil(length / 1.65);
    for (let i = 0; i <= n; i++) {
      let x = length * (i / n - 0.5);
      rb('post', m.wood, x, 0.535, 0, 0.142, 1.07, 0.142);
      rb('finial', m.brass, x, 1.084, 0, 0.09, 0.08, 0.09, 0, cylinder);
      rb('giboshi', m.brass, x, 1.19, 0, 0.098, 0.096, 0.098, 0, sphere);
      rb('tip', m.brass, x, 1.27, 0, 0.032, 0.065, 0.032, 0, sphere);
    }
  }
  rail(xMin, zMin, xMin, zMax);
  rail(xMax, zMin, xMax, zMax);
  rail(xMin, zMax, xMax, zMax);
  rail(xMin, zMin, cx - 2.35, zMin);
  rail(cx + 2.35, zMin, xMax, zMin);
  const hall = getLandmarkPoint('hondo'),
    hb = frame(group, hall.x, y, hall.z).box;
  hb('hall-base', m.darkWood, 0, -6, 0, 33.5, 11.81, 33);
  hb('hondo', m.wood, 0, 4, -3.2, 31, 8, 22);
  // One continuous outer sanctuary floor, ending flush with the stage at z=433.
  for (let i=0;i<36;i++) hb('gallery', m.dampWood, 0, -.064, 8.125+i*.25, 34, .128, .247);
  for (let j = -4; j <= 4; j++) {
    const x = j * 3.82;
    hb('hall-pillar', m.wood, x, 4.82, 8.25, 0.39, 9.83, 0.39, 0, cylinder);
    hb('altar', m.windows[2], x, 3, 7.94, 2.72, 4.73, 0.14);
    for (let k = -6; k <= 6; k++) hb('hall-grille', m.wood, x + k * 0.22, 3, 8.04, 0.09, 4.85, 0.12);
    hb('hall-bracket', m.cedar, x, 9.41, 10.65, 1.25, 0.85, 12);
    if (j % 2 === 0) {
      hb('temple-lamp', m.lantern, x, 4.52, 9.14, 0.34, 0.58, 0.34, 0, sphere);
      hb('chain', m.iron, x, 7.08, 9.14, 0.036, 4.32, 0.036);
      lanterns.push({
        position: new T.Vector3(hall.x + x, y + 4.3, hall.z + 9.6),
        intensity: 18,
        color: 0xffb654,
      });
    }
  }
  hipRoof(group, m, hall.x, y + 10, hall.z, 41, 37, 8.1);
  for (let i = 0; i < 8; i++)
    for (let side of [-1, 1]) {
      const x = 410 + i * 5.03;
      batch(group, 'gallery-support', m.cedar, [x, y - 5, 427 + 2.03 * side], [0.42, 10, 0.42]);
      batch(group, 'gallery-post', m.cedar, [x, y + 2.06, 427 + 2.49 * side], [0.25, 4.15, 0.25]);
    }
  const gallery = frame(group, 426, y, 427).box;
  for (const side of [-1, 1]) {
    gallery('gallery-beam', m.wood, 0, 3.83, side * 2.49, 39.6, 0.37, 0.33);
    gallery('gallery-rail', m.wood, 0, 0.87, side * 2.49, 34, 0.16, 0.11);
    for (let i = -17; i <= 17; i++) gallery('gallery-baluster', m.cedar, i, 0.45, side * 2.49, 0.11, 0.9, 0.11);
    for (let i = -57; i <= 57; i++)
      gallery('gallery-rafter', m.wood, i * 0.342, 4.13, side * 2.38, 0.087, 0.14, 1.92, side * 0.29);
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 5;
    gallery('paper-lamp', m.lantern, x, 2.54, -1.98, 0.21, 0.39, 0.21, 0, sphere);
    gallery('cord', m.iron, x, 3.39, -1.98, 0.03, 1.1, 0.03);
    lanterns.push({ position: new T.Vector3(426 + x, y + 2.38, 425.24), intensity: 7, color: 0xffb152 });
  }
  hipRoof(group, m, 426, y + 4.12, 427, 42, 7, 1.7);
}
