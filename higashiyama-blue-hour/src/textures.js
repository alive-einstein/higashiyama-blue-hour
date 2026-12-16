import * as THREE from 'three';

let seed = 0x5eeda11;
function random() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
function canvasTexture(draw, repeat = [1, 1], color = true) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  draw(ctx, c);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(...repeat);
  tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function noiseBump(base, amount = 18) {
  return canvasTexture(
    (ctx, c) => {
      ctx.fillStyle = `rgb(${base},${base},${base})`;
      ctx.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < 15000; i++) {
        const n = Math.floor(base + (random() - 0.5) * amount);
        ctx.fillStyle = `rgb(${n},${n},${n})`;
        ctx.fillRect(random() * 512, random() * 512, 1 + random() * 4, 1 + random() * 3);
      }
    },
    [1, 1],
    false,
  );
}
function stonePaint(ctx) {
  ctx.fillStyle = '#454b56';
  ctx.fillRect(0, 0, 512, 512);
  const rows = 10,
    cols = 7,
    h = 49,
    gap = 4;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * -37;
    while (x < 512) {
      const w = 62 + random() * 20;
      const light = 65 + Math.floor(random() * 32);
      ctx.fillStyle = `rgb(${light - 5},${light},${light + 9})`;
      ctx.beginPath();
      ctx.roundRect(x + gap, r * h + gap, w - gap * 2, h - gap * 2, 3 + random() * 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,23,34,.58)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(205,215,224,.05)';
      ctx.fillRect(x + 8, r * h + 9, w * 0.42, 2);
      x += w;
    }
  }
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(${50 + random() * 60},${70 + random() * 70},${90 + random() * 80},${random() * 0.11})`;
    ctx.beginPath();
    ctx.ellipse(
      random() * 512,
      random() * 512,
      3 + random() * 26,
      2 + random() * 8,
      random() * 3.14,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}
function woodPaint(ctx) {
  ctx.fillStyle = '#33251f';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 34) {
    ctx.fillStyle = `rgb(${52 + random() * 26},${36 + random() * 18},${28 + random() * 16})`;
    ctx.fillRect(0, y, 512, 30);
    ctx.strokeStyle = 'rgba(190,139,88,.23)';
    ctx.beginPath();
    ctx.moveTo(0, y + 2);
    ctx.bezierCurveTo(140, y - 3, 320, y + 8, 512, y + 1);
    ctx.stroke();
  }
  for (let i = 0; i < 160; i++) {
    ctx.strokeStyle = `rgba(207,162,114,${random() * 0.12})`;
    ctx.beginPath();
    ctx.moveTo(random() * 512, 0);
    ctx.lineTo(random() * 512, 512);
    ctx.stroke();
  }
}
function plasterPaint(ctx) {
  ctx.fillStyle = '#c9c5b8';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const a = random() * 0.12;
    ctx.fillStyle = `rgba(${random() > 0.5 ? 255 : 55},${random() > 0.5 ? 255 : 55},${random() > 0.5 ? 255 : 55},${a})`;
    ctx.fillRect(random() * 512, random() * 512, 1 + random() * 4, 1 + random() * 3);
  }
}
function tilePaint(ctx) {
  ctx.fillStyle = '#303740';
  ctx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 18; r++)
    for (let c = 0; c < 10; c++) {
      const x = c * 53 + (r % 2) * -25,
        y = r * 30;
      const v = 58 + random() * 24;
      ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
      ctx.beginPath();
      ctx.ellipse(x + 27, y + 10, 26, 12, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(180,190,202,.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + 27, y + 10, 23, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
}
function granitePaint(ctx) {
  ctx.fillStyle = '#7d817e';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const l = 90 + random() * 100;
    ctx.fillStyle = `rgba(${l},${l},${l - 3},${random() * 0.3})`;
    ctx.fillRect(random() * 512, random() * 512, 1 + random() * 3, 1 + random() * 3);
  }
}
function paperPaint(ctx) {
  ctx.fillStyle = '#e4d7bd';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7000; i++) {
    ctx.fillStyle = `rgba(91,62,37,${random() * 0.08})`;
    ctx.fillRect(random() * 512, random() * 512, 1 + random() * 2, 1 + random() * 7);
  }
}

export function createTextures() {
  const stone = canvasTexture(stonePaint, [2, 2]);
  const wood = canvasTexture(woodPaint, [1.2, 1.2]);
  const plaster = canvasTexture(plasterPaint, [1.4, 1.4]);
  const roof = canvasTexture(tilePaint, [2, 2]);
  const granite = canvasTexture(granitePaint, [1.1, 1.1]);
  const paper = canvasTexture(paperPaint, [1, 1]);
  const noise = noiseBump(124, 94);
  const flat = (color, roughness = 0.72) => new THREE.MeshStandardMaterial({ color, roughness });
  const lit = (color, emissiveIntensity) =>
    new THREE.MeshStandardMaterial({
      map: paper,
      color: 0x493622,
      emissive: color,
      emissiveMap: paper,
      emissiveIntensity,
    });
  return {
    stone,
    wood,
    plaster,
    roof,
    granite,
    paper,
    stoneBump: noiseBump(110, 34),
    woodBump: noiseBump(95, 28),
    plasterBump: noiseBump(180, 22),
    graniteBump: noiseBump(132, 45),
    materials: {
      pavers: [0x718095, 0x747e8b, 0x707985, 0x8293a2, 0x98a2aa].map(
        (color) =>
          new THREE.MeshStandardMaterial({
            color,
            map: granite,
            bumpMap: noise,
            bumpScale: 0.028,
            roughness: 0.31,
            metalness: 0.09,
          }),
      ),
      windows: [lit(0x785239, 0.12), lit(0xff9e44, 0.24), lit(0xffb751, 0.58), lit(0xff9738, 1.25)],
      lantern: lit(0xff9739, 2.35),
      vermillion: lit(0xff4815, 1.9),
      rib: lit(0xff6618, 0.42),
      noren: [0x822924, 0x21334b, 0x596857, 0x913c24, 0xb8ac96, 0x534559].map((c) => flat(c)),
      bamboo: flat(0x586544),
      gilt: lit(0xff9e4b, 0.58),
      mortar: flat(0x242935),
      cedar: flat(0x623a26),
      pagoda: new THREE.MeshStandardMaterial({ color: 0x7b4527, emissive: 0xad5416, emissiveIntensity: 0.085 }),
      iron: flat(0x242330, 0.42),
      stone: new THREE.MeshStandardMaterial({
        map: stone,
        bumpMap: noiseBump(110, 34),
        bumpScale: 0.13,
        roughness: 0.29,
        metalness: 0.04,
      }),
      wetStone: new THREE.MeshStandardMaterial({
        map: stone,
        bumpMap: noiseBump(110, 34),
        bumpScale: 0.1,
        roughness: 0.21,
        metalness: 0.08,
      }),
      wood: new THREE.MeshStandardMaterial({
        map: wood,
        bumpMap: noiseBump(95, 28),
        bumpScale: 0.1,
        roughness: 0.63,
      }),
      plaster: new THREE.MeshStandardMaterial({
        map: plaster,
        bumpMap: noiseBump(180, 22),
        bumpScale: 0.08,
        roughness: 0.82,
      }),
      tile: new THREE.MeshStandardMaterial({
        map: roof,
        bumpMap: noiseBump(105, 22),
        bumpScale: 0.05,
        roughness: 0.62,
        metalness: 0.06,
        side: THREE.DoubleSide,
      }),
      granite: new THREE.MeshStandardMaterial({
        map: granite,
        bumpMap: noiseBump(132, 45),
        bumpScale: 0.16,
        roughness: 0.48,
      }),
      paper: new THREE.MeshStandardMaterial({ map: paper, roughness: 0.86 }),
      red: new THREE.MeshStandardMaterial({ color: 0xd84224, roughness: 0.62 }),
      darkWood: new THREE.MeshStandardMaterial({ color: 0x211d1d, roughness: 0.68 }),
      brass: new THREE.MeshStandardMaterial({ color: 0x8b7044, metalness: 0.7, roughness: 0.28 }),
    },
  };
}

export function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,221,162,.95)');
  g.addColorStop(0.18, 'rgba(255,177,91,.5)');
  g.addColorStop(1, 'rgba(255,145,63,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
