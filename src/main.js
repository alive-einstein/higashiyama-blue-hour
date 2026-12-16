import * as THREE from 'three';
import { createTextures, makeGlowTexture } from './textures.js';
import { createAtmosphere, createPostPass } from './atmosphere.js';
import { buildWorld } from './chunks/world.js';
import {
  ROUTE_MODEL,
  ROUTE_SEGMENTS,
  STAGE,
  getGroundY,
  clampWalkPosition,
  getRouteSample,
  getRoutePoint,
  getLandmarkPoint,
} from './worldPath.js';
import { ProceduralAudio } from './audio.js';

const canvas = document.querySelector('#scene');
function showRuntimeIssue(message) {
  let panel = document.querySelector('#runtime-issue');
  if (!panel) {
    panel = document.createElement('pre');
    panel.id = 'runtime-issue';
    panel.style.cssText =
      'position:fixed;z-index:100;left:12px;right:12px;top:70px;max-height:40vh;overflow:auto;padding:12px;color:#ffd7d7;background:#360f20e8;border:1px solid #b25d66;border-radius:8px;white-space:pre-wrap;font:12px monospace;';
    document.body.appendChild(panel);
  }
  panel.textContent += `${message}\n`;
}
window.addEventListener('error', (e) => showRuntimeIssue(`${e.message} (${e.filename}:${e.lineno})`));
window.addEventListener('unhandledrejection', (e) =>
  showRuntimeIssue(`Unhandled rejection: ${e.reason?.stack || e.reason}`),
);
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
  stencil: false,
  depth: true,
});
renderer.debug.checkShaderErrors = true;
renderer.debug.onShaderError = (gl, program, vertexShader, fragmentShader) => {
  showRuntimeIssue(
    `Shader link error: ${gl.getProgramInfoLog(program)}\nVERTEX: ${gl.getShaderInfoLog(vertexShader)}\nFRAGMENT: ${gl.getShaderInfoLog(fragmentShader)}`,
  );
};
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.45));
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x152239);
const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.09, 11200);
camera.rotation.order = 'YXZ';
const atmosphere = createAtmosphere(renderer, scene),
  post = createPostPass(renderer);
post.setSize(
  Math.floor(innerWidth * renderer.getPixelRatio()),
  Math.floor(innerHeight * renderer.getPixelRatio()),
);
const textures = createTextures(),
  glowTexture = makeGlowTexture(),
  world = buildWorld(scene, textures, glowTexture);
world.city.userData.pointMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
const audio = new ProceduralAudio();

const presetData = ROUTE_MODEL.presets.map((definition) => {
  const from = definition.from.stage
    ? {
        x: STAGE.safeXMin + definition.from.xInset,
        y: STAGE.y,
        z: (STAGE.safeZMin + STAGE.safeZMax) * 0.5 + definition.from.zOffset,
      }
    : getRoutePoint(definition.from.segment, definition.from.t, definition.from.lateral || 0);
  const look = definition.look.landmark
    ? getLandmarkPoint(definition.look.landmark)
    : definition.look.segment
      ? getRoutePoint(definition.look.segment, definition.look.t, definition.look.lateral || 0)
      : {
          x: from.x + definition.look.direction[0] * definition.look.distance,
          y: definition.look.y,
          z: from.z + definition.look.direction[1] * definition.look.distance,
        };
  if (definition.look.height !== undefined) look.y += definition.look.height;
  return {
    ...definition,
    pos: [from.x, from.z],
    positionY: from.y + (definition.from.eye ?? 1.68),
    target: [look.x, look.y, look.z],
    stage: !!definition.from.stage,
  };
});
const presetList = document.querySelector('#preset-list');
const presetButtons = [];
presetData.forEach((p, i) => {
  const b = document.createElement('button');
  b.className = 'preset';
  b.innerHTML = `<b>0${i + 1}</b><span>${p.name}</span>`;
  b.title = p.name;
  b.addEventListener('click', () => goPreset(i));
  presetList.appendChild(b);
  presetButtons.push(b);
});
const locationName = document.querySelector('#location-name'),
  locationNote = document.querySelector('#location-note'),
  toast = document.querySelector('#toast');
let toastTimer,
  activePreset = -1,
  yaw = 0,
  pitch = 0,
  lastPointer = [0, 0],
  currentExposure = 1,
  lightweight = false,
  rainEnabled = true,
  frame = 0;
let player,
  eyeHeight = 1.68,
  stageLens = false;
const keys = new Set();

function directionTo(from, target) {
  const dx = target[0] - from[0],
    dy = target[1] - from[1],
    dz = target[2] - from[2],
    horizontal = Math.hypot(dx, dz);
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, horizontal) };
}
function updateLens() {
  camera.fov = stageLens
    ? Math.max(31, Math.min(62, 43 / camera.aspect))
    : Math.max(53, Math.min(74, 53 / camera.aspect));
  camera.updateProjectionMatrix();
}
function goPreset(i) {
  const p = presetData[i],
    x = p.pos[0],
    z = p.pos[1],
    y = p.positionY;
  player = { x, z, onStage: !!p.stage };
  const dir = directionTo([x, y, z], p.target);
  activePreset = i;
  stageLens = p.stage;
  updateLens();
  eyeHeight = p.from.eye ?? 1.68;
  yaw = dir.yaw;
  pitch = dir.pitch;
  camera.position.set(x, y, z);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  canvas.animate([{ opacity: 0.24 }, { opacity: 1 }], { duration: 360, easing: 'ease-out' });
  presetButtons.forEach((b, n) => b.classList.toggle('active', n === i));
  locationName.textContent = p.stage ? '清水の舞台' : getRouteSample(x, z)?.segment?.label || '八坂通';
  locationNote.textContent = p.note;
}
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2100);
}

// Procedural rain is a local particle sheet that follows the camera, so its cost stays fixed.
const rainPositions = new Float32Array(1500 * 3);
let seed = 147;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
for (let i = 0; i < 1500; i++) {
  rainPositions[i * 3] = (rnd() - 0.5) * 30;
  rainPositions[i * 3 + 1] = rnd() * 23;
  rainPositions[i * 3 + 2] = (rnd() - 0.5) * 30;
}
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
const rainMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { uTime: { value: 0 } },
  vertexShader: `uniform float uTime;void main(){vec3 p=position;p.y=mod(p.y-uTime*14.5+23.,23.);p.x+=sin(uTime*.7+p.z*.8)*.25;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(70./max(1.,-mv.z),1.,2.5);}`,
  fragmentShader: `void main(){float x=abs(gl_PointCoord.x-.5),y=gl_PointCoord.y;if(x>.26||y<.08||y>.92)discard;gl_FragColor=vec4(.65,.75,.88,.28);}`,
});
const rain = new THREE.Points(rainGeo, rainMat);
rain.frustumCulled = false;
scene.add(rain);

// Exactly ten fixed dynamic lights; emissive lanterns and sprites supply the remaining glow.
const dynamicLights = [];
for (let i = 0; i < 10; i++) {
  const l = new THREE.PointLight(0xffc37d, 0, 15, 2);
  l.position.set(0, -100, 0);
  scene.add(l);
  dynamicLights.push(l);
}

// Keep each live slot attached to its lantern even when distance rankings swap.
const lightOwners = new Map();
function updateDynamicLights(dt) {
  const near = world.lanterns
    .map(t => ({ t, distance: t.position.distanceTo(camera.position) }))
    .sort((a,b) => a.distance-b.distance)
    .slice(0,dynamicLights.length+1);
  // At the first unserved lantern the contribution is already zero.
  const limit = Math.min(22,near[dynamicLights.length]?.distance ?? 22);
  const targets = new Map();
  for (const {t,distance} of near) {
    const fade = 1-THREE.MathUtils.smoothstep(distance,Math.min(3.5,limit*.55),22);
    // Spread the transition across more of the available range in dense rows.
    const edge = 1-THREE.MathUtils.smoothstep(distance,limit*.42,limit);
    if (edge>0) targets.set(t,t.intensity*fade*edge*(lightweight ? .58 : 1));
  }
  for (const [lamp,l] of lightOwners) {
    const goal = targets.get(lamp) ?? 0;
    targets.delete(lamp);
    // A slot may move only if it was already dark in the preceding frame.
    if (!goal && l.intensity === 0) {
      lightOwners.delete(lamp);
      continue;
    }
    // A newly available slot can be close to the eye. Bound its change per
    // second as well as damping the target, even after a long frame.
    const rising = goal > l.intensity;
    const next = THREE.MathUtils.damp(l.intensity,goal,rising ? 3.5 : 8,dt);
    const maxStep = lamp.intensity * (rising ? .85 : 1.4) * dt;
    l.intensity += THREE.MathUtils.clamp(next-l.intensity,-maxStep,maxStep);
    if (!goal && l.intensity < .002) l.intensity = 0;
  }
  const occupied = new Set(lightOwners.values());
  for (const l of dynamicLights) {
    if (occupied.has(l)) continue;
    const lamp = targets.keys().next().value;
    if (!lamp) break;
    l.position.copy(lamp.position);
    l.color.setHex(lamp.color);
    lightOwners.set(lamp,l);
    targets.delete(lamp);
  }
}

function updateLocation() {
  if (
    player.x >= STAGE.safeXMin &&
    player.x <= STAGE.safeXMax &&
    player.z >= STAGE.safeZMin &&
    player.z <= STAGE.safeZMax
  ) {
    locationName.textContent = '清水の舞台';
    if (activePreset < 0) locationNote.textContent = '西の欄干から京都の街を望む';
    return;
  }
  const s = getRouteSample(player.x, player.z);
  if (!s) return;
  locationName.textContent = s.segment.label;
  if (activePreset < 0) {
    const next = ROUTE_SEGMENTS[ROUTE_SEGMENTS.indexOf(s.segment) + 1];
    if (s.segment.spur) {
      locationNote.textContent = '法観寺 · 八坂の塔';
      return;
    }
    if (!next || next.spur) {
      locationNote.textContent = '清水の舞台へ';
      return;
    }
    const d = (1 - s.t) * s.segment.length,
      [u, v] = s.segment.direction;
    const cross = u * next.direction[1] - v * next.direction[0];
    const turn = Math.abs(cross) < 0.32 ? '直進' : cross > 0 ? '右折' : '左折';
    locationNote.textContent = Math.ceil(d) + ' m 先で' + turn + '　·　' + next.label + '方面';
  }
}

function updateMovement(dt, now) {
  let f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0),
    r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const moving = f !== 0 || r !== 0;
  if (moving) {
    if (stageLens) {
      stageLens = false;
      updateLens();
    }
    eyeHeight = 1.68;
    if (activePreset >= 0) {
      activePreset = -1;
      presetButtons.forEach((b) => b.classList.remove('active'));
      locationNote.textContent = '';
    }
    const length = Math.hypot(f, r);
    f /= length;
    r /= length;
    const fx = -Math.sin(yaw),
      fz = -Math.cos(yaw),
      rx = Math.cos(yaw),
      rz = -Math.sin(yaw),
      speed = (keys.has('ShiftLeft') ? 4.4 : 3.15) * dt;
    const candidate = { x: player.x + (fx * f + rx * r) * speed, z: player.z + (fz * f + rz * r) * speed };
    const clamped = clampWalkPosition(candidate);
    player.x = clamped.x;
    player.z = clamped.z;
    player.onStage = !!clamped.onStage;
    audio.footstep(now / 1000);
  }
  const bob = moving ? Math.sin(now * 0.0125) * 0.052 : Math.sin(now * 0.0011) * 0.009;
  const targetY = getGroundY(player.x, player.z) + eyeHeight + bob;
  camera.position.x = player.x;
  camera.position.y += (targetY - camera.position.y) * (1 - Math.exp(-dt * 14));
  camera.position.z = player.z;
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  updateLocation();
}
const hint = document.createElement('span');
hint.className = 'hud-element mouse-hint';
hint.textContent = '画面クリックでマウス視点操作  /  ESCでカーソル表示';
hint.hidden = !canvas.requestPointerLock;
canvas.parentElement.append(hint);
let touchId = null;
const locked = () => document.pointerLockElement === canvas;

function lookAround(dx,dy) {
  yaw -= dx;
  pitch = THREE.MathUtils.clamp(pitch - dy, -1.15, 1.15);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  if (activePreset >= 0) {
    activePreset = -1;
    presetButtons.forEach(b => b.classList.remove('active'));
  }
}
// Request directly from the trusted click. Mouse input never takes pointer capture.
canvas.addEventListener('click', async e => {
  if (e.target !== canvas || e.button !== 0 || locked() || !canvas.requestPointerLock ||
      (e.pointerType && e.pointerType !== 'mouse') || e.sourceCapabilities?.firesTouchEvents) return;
  try {
    await canvas.requestPointerLock();
  } catch {
    hint.hidden = true;
  }
});
document.addEventListener('pointerlockchange', () => {
  touchId = null;
  document.body.classList.toggle('mouse-locked',locked());
  hint.hidden = locked() || !canvas.requestPointerLock;
});
document.addEventListener('pointerlockerror', () => { hint.hidden = true; });
document.addEventListener('mousemove', e => {
  if (locked()) lookAround(e.movementX*.0023,e.movementY*.0021);
});
// Touchscreens have no relative mouse. Keep their swipe handler isolated.
canvas.addEventListener('pointerdown', e => {
  if (locked() || !e.isPrimary || e.pointerType !== 'touch') return;
  touchId = e.pointerId;
  lastPointer = [e.clientX,e.clientY];
  canvas.setPointerCapture(touchId);
});
canvas.addEventListener('pointermove', e => {
  if (locked() || e.pointerId !== touchId) return;
  lookAround((e.clientX-lastPointer[0])*.0042,(e.clientY-lastPointer[1])*.0033);
  lastPointer = [e.clientX,e.clientY];
});
canvas.addEventListener('lostpointercapture', e => {
  if (touchId === e.pointerId) touchId = null;
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && locked()) {
    document.exitPointerLock();
    return;
  }
  if (e.code === 'KeyH' && !e.repeat) {
    document.querySelector('[data-toggle=hud]').click();
    return;
  }
  if (/^Digit[1-8]$/.test(e.code)) {
    goPreset(Number(e.code.slice(-1)) - 1);
    return;
  }
  if (
    ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft'].includes(
      e.code,
    )
  ) {
    keys.add(e.code);
    e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

document.querySelectorAll('[data-toggle]').forEach((button) =>
  button.addEventListener('click', async () => {
    const id = button.dataset.toggle,
      on = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(on));
    if (id === 'rain') {
      rainEnabled = on;
      rain.visible = on;
      audio.setRain(on);
      showToast(on ? '小雨を描写します' : '雨粒の描写を止めました');
    }
    if (id === 'audio') {
      await audio.setEnabled(on);
      audio.setRain(rainEnabled);
      showToast(on ? '環境音を再生します' : '環境音を止めました');
    }
    if (id === 'light') {
      lightweight = on;
      post.target.samples = on ? 0 : post.samples;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.45) * (on ? 0.72 : 1));
      renderer.setSize(innerWidth, innerHeight, false);
      post.setSize(
        Math.floor(innerWidth * renderer.getPixelRatio()),
        Math.floor(innerHeight * renderer.getPixelRatio()),
      );
      renderer.shadowMap.enabled = !on;
      world.city.userData.pointMat.uniforms.uGlow.value = on ? 0.52 : 0.68;
      world.city.userData.pointMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
      showToast(on ? '軽量描画 · 解像度と影を調整しました' : '通常描画に戻しました');
    }
    if (id === 'hud') {
      document.body.classList.toggle('hud-hidden', on);
      showToast(on ? 'H キー、または右上で再表示' : 'HUDを表示しました');
    }
  }),
);

function onResize() {
  camera.aspect = innerWidth / innerHeight;
  updateLens();
  renderer.setSize(innerWidth, innerHeight, false);
  post.setSize(
    Math.floor(innerWidth * renderer.getPixelRatio()),
    Math.floor(innerHeight * renderer.getPixelRatio()),
  );
  world.city.userData.pointMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
}
window.addEventListener('resize', onResize);

const sun = new THREE.Vector3(-60, 90, 150);
let previous = performance.now(),
  exposureTarget = 1;
function animate(now) {
  requestAnimationFrame(animate);
  const dt = THREE.MathUtils.clamp((now - previous) / 1000, 0, 0.04);
  previous = now;
  frame++;
  updateMovement(dt, now);
  updateDynamicLights(dt);
  const inStage = THREE.MathUtils.smoothstep(player.z, STAGE.zMin-2, STAGE.zMin+2)
    * THREE.MathUtils.smoothstep(player.x, STAGE.xMin-3, STAGE.xMin);
  world.city.visible = player.x > 245;
  const splashing = rainEnabled && getRouteSample(player.x,player.z).segment.id !== 'corridor' && !(player.x > 405 && player.x < 483 && player.z > 420 && player.z < 433);
  const tower = world.city.getObjectByName('Kyoto-Tower');
  if (tower) {
    const pulse = 0.68 + 0.32 * (0.5 + 0.5 * Math.sin(now * 0.00165));
    tower.userData.beacon.material.color.setRGB(1, 0.1 + 0.08 * pulse, 0.15 + 0.1 * pulse);
    tower.userData.glow.material.opacity = 0.6 + 0.35 * pulse;
  }
  for (const chunk of Object.values(world.chunks)) {
    const c = chunk.userData.center,
      d = c.distanceTo(camera.position);
    chunk.visible = d < chunk.userData.range;
  }
  rain.position.copy(camera.position);
  // Camera-local rain must not appear as stray points in the mirror.
  rain.visible = false;
  rainMat.uniforms.uTime.value = now * 0.001;
  for (const tile of world.tiles)
    tile.visible = tile.userData.center.distanceTo(camera.position) < (player.x > 250 ? 780 : 185);
  atmosphere.key.target.position.copy(camera.position);
  atmosphere.key.position.copy(camera.position).add(sun);
  const nearest = world.lanterns.reduce((m, l) => Math.min(m, l.position.distanceTo(camera.position)), 99);
  exposureTarget = THREE.MathUtils.clamp(1.02 - Math.max(0, 7 - nearest) * 0.012 - inStage * 0.08, 0.88, 1.05);
  currentExposure += (exposureTarget - currentExposure) * (1 - Math.exp(-dt * 0.75));
  atmosphere.sky.position.copy(camera.position);
  world.puddle.update(renderer, camera, now * 0.001, rainEnabled, lightweight, frame);
  rain.visible = splashing;
  post.render(scene, camera, now * 0.001, currentExposure);
}

goPreset(Math.max(0, Math.min(7, (parseInt(new URLSearchParams(location.search).get('scene'), 10) || 1) - 1)));
const loading = document.querySelector('#loading');
requestAnimationFrame(() => {
  loading.style.opacity = '0';
  setTimeout(() => loading.remove(), 700);
});
requestAnimationFrame(animate);

// Diagnostic hooks support deterministic route and safety checks in the browser console.
window.kyotoScene = {
  THREE,
  scene,
  camera,
  renderer,
  world,
  ROUTE_SEGMENTS,
  STAGE,
  getGroundY,
  clampWalkPosition,
  presets: presetData,
  goPreset,
};
