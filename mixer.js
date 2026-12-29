'use strict';
/* 3D-контроллер DDJ-FLX10 для блока #partners.
   Верхняя панель и детали взяты со снимка сверху, объём собран в коде.
   Вращение задаёт прокрутка: см. pose(). Мышью или пальцем контроллер можно покрутить. */
(() => {
// Координаты деталей в пикселях исходного снимка (1641 × 912).
const PARTS = {
  deckOffset: 1065, // правая дека повторяет левую со сдвигом
  jogs: [[287, 416.5], [1352, 416.5]],
  channels: [697, 779, 861, 943],
  meters: [[661, 171, 667, 326], [743, 171, 749, 326], [825, 171, 831, 326], [907, 171, 913, 326], [1008, 171, 1015, 326], [1045, 171, 1051, 326]],
  deckRound: [["btn", 47, 133, 20.5], ["btn", 105, 133, 20.5], ["btn", 163, 133, 20.5], ["small", 342, 71, 10.5], ["small", 390, 71, 10.5], ["small", 342, 133, 10.5], ["small", 390, 133, 10.5], ["small", 438, 133, 12.5], ["encoder", 510, 71, 29], ["btn", 47, 265, 18], ["knob", 526, 265, 17], ["small", 464, 736, 13], ["big", 77, 730, 40.5], ["big", 77, 835, 40.5]],
  deckRect: [["key", 25, 63, 70, 80], ["key", 83, 63, 128, 80], ["key", 141, 63, 186, 80], ["key", 471, 124, 507, 141], ["key", 514, 124, 549, 141], ["key", 25, 186, 83, 203], ["key", 471, 186, 506, 203], ["key", 515, 186, 549, 203], ["key", 37, 579, 71, 595], ["key", 47, 637, 71, 661], ["key", 83, 637, 107, 661], ["key", 147, 696, 190, 712], ["key", 202, 696, 245, 712], ["key", 258, 696, 300, 712], ["key", 313, 696, 356, 712], ["key", 369, 696, 392, 712], ["key", 402, 696, 425, 712], ["key", 449, 655, 480, 674], ["key", 449, 798, 480, 818], ["fader", 496, 712, 537, 757]],
  pads: [[148, 741, 209, 802], [221, 741, 282, 802], [294, 741, 354, 802], [367, 741, 427, 802], [148, 814, 209, 875], [221, 814, 282, 875], [294, 814, 354, 875], [367, 814, 427, 875]],
  mixerRound: [["knob", 610, 128, 15.5], ["knob", 610, 181, 15.5], ["knob", 610, 232, 15.5], ["knob", 610, 284, 15.5], ["knob", 1029, 72, 18], ["knob", 1029, 130, 18], ["knob", 610, 588, 17.5], ["knob", 610, 695, 18], ["knob", 610, 767, 18], ["knob", 1029, 645, 18], ["knob", 1029, 716, 18], ["knob", 1029, 788, 18], ["btn", 1029, 857, 23]],
  mixerRect: [["key", 581, 392, 604, 408], ["key", 617, 392, 640, 408], ["key", 581, 430, 604, 446], ["key", 617, 430, 640, 446], ["key", 581, 468, 604, 484], ["key", 617, 468, 640, 484], ["key", 1008, 344, 1050, 360], ["key", 589, 518, 632, 534], ["key", 1002, 581, 1024, 597], ["key", 1035, 581, 1057, 597], ["fader", 807, 832, 833, 878], ["switch", 607, 342, 628, 354]]
};

const T = window.THREE;
const stage = document.querySelector('.mixer');
const section = document.querySelector('#partners');
const canvas = stage && stage.querySelector('canvas');
if (!T || !canvas || !window.FLX10_TEXTURES) return;

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width: 720px)').matches;

let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
} catch (error) {
  window.spinPhotos(); // без WebGL микшер крутится на готовых кадрах
  return;
}
// Телефону не хватило памяти или скорости: 3D выключается, дальше крутятся готовые кадры
let stopped = false;
function giveUp() {
  if (stopped) return;
  stopped = true;
  window.spinPhotos();
  if (!renderer.getContext().isContextLost()) renderer.forceContextLoss(); // память возвращается телефону
}
canvas.addEventListener('webglcontextlost', giveUp);
renderer.toneMapping = T.NeutralToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.setClearColor(0, 0);

/* ---------- Геометрия ---------- */
const W = 1641, H = 912, U = 100;
const X = px => (px - W / 2) / U;
const Z = py => (py - H / 2) / U;

const circle = (cx, cy, r, sides, lobes = 0) => inset => {
  const segments = phone && !lobes ? sides / 2 : sides; // на телефоне деталей меньше, на глаз не заметно
  const points = [];
  for (let i = 0; i < segments; i++) {
    const a = i / segments * Math.PI * 2;
    const wave = lobes ? 1 - 0.035 * (0.5 + 0.5 * Math.cos(a * lobes)) : 1;
    points.push([cx + Math.cos(a) * (r - inset) * wave, cy + Math.sin(a) * (r - inset) * wave]);
  }
  return points;
};

const box = (x0, y0, x1, y1, radius, steps = 4) => inset => {
  const r = Math.max(0.4, radius - inset);
  const corners = [[x1 - inset - r, y1 - inset - r, 0], [x0 + inset + r, y1 - inset - r, 1],
    [x0 + inset + r, y0 + inset + r, 2], [x1 - inset - r, y0 + inset + r, 3]];
  return corners.flatMap(([cx, cy, q]) => Array.from({ length: steps + 1 }, (_, i) => {
    const a = (q + i / steps) * Math.PI / 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  }));
};

/* Поднимает контур по профилю [[отступ, высота], …]. Текстура ложится сверху, как на снимке. */
function loft(outline, profile, { cap = true, center = null, squeeze = 0 } = {}) {
  const position = [], uv = [], index = [];
  const flat = outline(0);
  const mid = center || [
    (Math.min(...flat.map(p => p[0])) + Math.max(...flat.map(p => p[0]))) / 2,
    (Math.min(...flat.map(p => p[1])) + Math.max(...flat.map(p => p[1]))) / 2
  ];
  const put = (px, py, h) => {
    position.push(X(px), h, Z(py));
    const u = px + (mid[0] - px) * squeeze, v = py + (mid[1] - py) * squeeze;
    uv.push(u / W, 1 - v / H);
    return position.length / 3 - 1;
  };
  for (let k = 0; k < profile.length - 1; k++) {
    const low = outline(profile[k][0]).map(p => put(p[0], p[1], profile[k][1]));
    const high = outline(profile[k + 1][0]).map(p => put(p[0], p[1], profile[k + 1][1]));
    const n = low.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      index.push(low[i], high[i], low[j], low[j], high[i], high[j]);
    }
  }
  if (cap) {
    const [inset, h] = profile[profile.length - 1];
    const ring = outline(inset).map(p => put(p[0], p[1], h));
    const c = put(mid[0], mid[1], h);
    ring.forEach((p, i) => index.push(p, c, ring[(i + 1) % ring.length]));
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/* ---------- Материалы ---------- */
function texture(name, color) {
  const image = new Image();
  const map = new T.Texture(image);
  if (color) map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const ready = new Promise(done => {
    image.onload = async () => {
      await image.decode?.().catch(() => {}); // картинка распаковывается в фоне
      map.needsUpdate = true;
      done(map);
    };
    image.onerror = () => done(null);
  });
  image.src = window.FLX10_TEXTURES[name];
  loading.push(ready);
  return map;
}
const loading = [];
const top = texture('top', true), glow = texture('glow', true);
const panel = texture('panel', true), panelGlow = texture('panelGlow', true);

const printed = (options = {}) => new T.MeshStandardMaterial({
  map: top, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0.9,
  color: 0xffffff, roughness: 0.42, metalness: 0.15, ...options
});
const panelMaterial = printed({ map: panel, emissiveMap: panelGlow, roughness: 0.5, metalness: 0.2 });
const knobMaterial = printed({ roughness: 0.38, color: 0xffffff });
const keyMaterial = printed({ roughness: 0.35 });
const shell = new T.MeshStandardMaterial({ color: 0x17171a, roughness: 0.42, metalness: 0.35 });
const dark = new T.MeshStandardMaterial({ color: 0x070708, roughness: 0.6, metalness: 0.2 });
const gold = new T.MeshStandardMaterial({ color: 0xe0aa45, roughness: 0.22, metalness: 1 });
const steel = new T.MeshStandardMaterial({ color: 0xc9ccd2, roughness: 0.25, metalness: 1 });

/* ---------- Сборка ---------- */
const scene = new T.Scene();
const rig = new T.Group();      // наклон к камере
const turntable = new T.Group(); // вращение
scene.add(rig);
rig.add(turntable);

const layers = {}; // слои, которые приподнимаются в «разборе»
function layer(name, geometry, material, lift) {
  const mesh = new T.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.lift = lift;
  turntable.add(mesh);
  (layers[name] ||= []).push(mesh);
  return mesh;
}
const solid = (geometry, material) => {
  const mesh = new T.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  turntable.add(mesh);
  return mesh;
};

// Корпус
const body = box(6, 21, 1635, 905, 15, 8);
solid(loft(body, [[5, 0.0001]], { cap: true }), panelMaterial);
solid(loft(body, [[34, -1.12], [14, -1.0], [2, -0.92], [2, -0.6], [0, -0.58], [0, -0.09], [1.5, -0.03], [5, 0]], { cap: false }), shell);
const bottom = loft(body, [[34, -1.12]]);
bottom.index.array.reverse();
bottom.computeVertexNormals();
solid(bottom, dark);

// Профили деталей
const PROFILE = {
  knob: [[0, 0], [0, 0.05], [1.2, 0.06], [1.8, 0.27], [3.4, 0.31]],
  encoder: [[0, 0], [0, 0.04], [5, 0.05], [5.6, 0.3], [7.4, 0.34]],
  btn: [[0, 0], [0, 0.045], [3.6, 0.05], [3.9, 0.085], [5, 0.1]],
  small: [[0, 0], [0.4, 0.05], [1.6, 0.075]],
  big: [[0, 0], [0.4, 0.07], [2.2, 0.1], [5.5, 0.1], [6.2, 0.082]],
  key: [[0, 0], [0.4, 0.045], [1.6, 0.065]],
  switch: [[0, 0], [0.6, 0.11], [2, 0.13]],
  fader: [[2, 0], [0, 0.05], [0.8, 0.2], [3, 0.25]],
  pad: [[0, 0], [0.5, 0.07], [2.4, 0.1], [4.2, 0.1], [5.4, 0.088]]
};
const knobs = [], keys = [], faders = [];
const addRound = ([type, x, y, r], off = 0) => {
  const lobes = type === 'knob' ? 12 : type === 'encoder' ? 10 : 0;
  const target = lobes ? knobs : keys;
  target.push(loft(circle(x + off, y, r, lobes ? 72 : 48, lobes), PROFILE[type], { squeeze: 0.04 }));
};
const addRect = ([type, x0, y0, x1, y1], off = 0) => {
  const target = type === 'fader' ? faders : keys;
  target.push(loft(box(x0 + off, y0, x1 + off, y1, 3), PROFILE[type], { squeeze: 0.03 }));
};
for (const off of [0, PARTS.deckOffset]) {
  PARTS.deckRound.forEach(part => addRound(part, off));
  PARTS.deckRect.forEach(part => addRect(part, off));
}
PARTS.mixerRound.forEach(part => addRound(part));
PARTS.mixerRect.forEach(part => addRect(part));
PARTS.channels.forEach(x => {
  [144, 211, 280, 350].forEach(y => addRound(['knob', x, y, 18]));
  addRound(['knob', x, 438, 16.5]);
  addRect(['fader', x - 23, 645, x + 23, 664]);
  addRect(['key', x - 21, 518, x + 22, 534]);
  addRect(['switch', x - 19, 87, x + 3, 102]);
  addRect(['switch', x - 6, 763, x + 6, 778]);
});
layer('knobs', T.mergeGeometries(knobs), knobMaterial, 1.15);
layer('keys', T.mergeGeometries(keys), keyMaterial, 0.45);
layer('faders', T.mergeGeometries(faders), knobMaterial, 0.8);

// Пэды: у каждого свой материал, чтобы они мигали в такт
const pads = [];
for (const off of [0, PARTS.deckOffset]) {
  PARTS.pads.forEach(([x0, y0, x1, y1]) => {
    const geometry = loft(box(x0 + off, y0, x1 + off, y1, 4), PROFILE.pad, { squeeze: 0.02 });
    pads.push(layer('pads', geometry, printed({ roughness: 0.55 }), 0.7));
  });
}

// Джоги
const spinners = [];
function spinner(cx, cy, geometry, material, lift) {
  geometry.translate(-X(cx), 0, -Z(cy));
  const mesh = layer('jogs', geometry, material, lift);
  mesh.position.set(X(cx), 0, Z(cy));
  return mesh;
}
PARTS.jogs.forEach(([cx, cy], side) => {
  const at = { center: [cx, cy] };
  layer('jogs', loft(circle(cx, cy, 244, 128), [[0, 0], [1, 0.07], [4, 0.1], [11, 0.09], [13, 0.05]], { ...at, cap: false }), printed({ roughness: 0.4 }), 0.5);
  const ring = spinner(cx, cy, loft(circle(cx, cy, 231, 128), [[0, 0], [0, 0.2], [4, 0.28], [30, 0.33], [37, 0.33], [39, 0.27]], { ...at, cap: false }), printed({ roughness: 0.5 }), 0.95);
  const plate = spinner(cx, cy, loft(circle(cx, cy, 193, 128), [[0, 0.1], [0, 0.28], [6, 0.29]], at), printed({ roughness: 0.32, metalness: 0.35, emissiveIntensity: 1.25 }), 1.35);
  const well = loft(circle(cx, cy, 89, 64), [[0, 0.291], [0, 0.294]]);
  spinner(cx, cy, well, dark, 1.35); // гнездо под экраном
  layer('jogs', loft(circle(cx, cy, 90, 96), [[0, 0.2], [0, 0.305], [2, 0.315]], at),
    new T.MeshPhysicalMaterial({ map: top, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 1, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 }), 1.9);
  spinners.push({ ring, plate, direction: side ? -1 : 1 });
});

// Индикаторы уровня: тёмная шторка закрывает верх шкалы
const shades = PARTS.meters.map(([x0, y0, x1, y1]) => {
  const geometry = new T.PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, 0.5);
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ color: 0x0c0c0d, transparent: true, opacity: 0.86 }));
  mesh.position.set(X((x0 + x1) / 2), 0.006, Z(y0));
  mesh.scale.set((x1 - x0 + 2) / U, 1, 0.001);
  mesh.userData.height = (y1 - y0) / U;
  turntable.add(mesh);
  return mesh;
});

// Задняя стенка: разъёмы
const jack = (px, y, radius, length, material, segments = 28) => {
  const geometry = new T.CylinderGeometry(radius, radius, length, segments);
  geometry.rotateX(Math.PI / 2);
  geometry.translate(X(px), y, Z(21) - length / 2 + 0.02);
  return solid(geometry, material);
};
const ringAt = (px, y, radius, color) => {
  const geometry = new T.TorusGeometry(radius, 0.02, 10, 32);
  geometry.translate(X(px), y, Z(21) - 0.02);
  solid(geometry, new T.MeshStandardMaterial({ color, roughness: 0.4 }));
};
[691, 723, 766, 798, 841, 874, 916, 948].forEach((x, i) => {
  jack(x, -0.34, 0.085, 0.16, gold);
  jack(x, -0.34, 0.04, 0.17, dark);
  ringAt(x, -0.34, 0.125, i % 2 ? 0xb3202a : 0xd8d8d8);
});
jack(1024, -0.34, 0.1, 0.24, steel);
[[1180, gold], [1212, gold]].forEach(([x, m]) => { jack(x, -0.34, 0.085, 0.16, m); jack(x, -0.34, 0.04, 0.17, dark); ringAt(x, -0.34, 0.125, x > 1190 ? 0xb3202a : 0xd8d8d8); });
[287, 345, 1100, 1140, 1290, 1345].forEach(x => { ringAt(x, -0.4, 0.2, 0x3a3a3e); jack(x, -0.4, 0.17, 0.03, dark); });
[1290, 1345].forEach(x => [[0, 0.08], [-0.07, -0.05], [0.07, -0.05]].forEach(([dx, dy]) => jack(x + dx * U, -0.4 + dy, 0.02, 0.05, steel, 12)));
[[170, 210], [225, 245]].forEach(([a, b]) => {
  const geometry = new T.BoxGeometry((b - a) / U, 0.17, 0.05);
  geometry.translate(X((a + b) / 2), -0.36, Z(21));
  solid(geometry, steel);
});
[110, 610, 1531].forEach(x => jack(x, -0.36, 0.07, 0.03, dark));
// Ножки
[[130, 120], [1510, 120], [130, 800], [1510, 800]].forEach(([x, y]) => {
  const geometry = new T.CylinderGeometry(0.32, 0.28, 0.16, 32);
  geometry.translate(X(x), -1.18, Z(y));
  solid(geometry, dark);
});

// Мягкая тень под корпусом
const soft = document.createElement('canvas');
soft.width = 256; soft.height = 144;
const ink = soft.getContext('2d');
ink.shadowColor = '#000'; ink.shadowBlur = 26; ink.shadowOffsetX = 1000;
ink.fillRect(44 - 1000, 38, 168, 68);
const ground = new T.Mesh(new T.PlaneGeometry(W / U * 256 / 176, H / U * 144 / 80),
  new T.MeshBasicMaterial({ map: new T.CanvasTexture(soft), transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -1.6;
turntable.add(ground);

/* ---------- Свет ---------- */
const pmrem = new T.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new T.RoomEnvironment(), 0.03).texture;
scene.environmentIntensity = 0.75;
const key = new T.DirectionalLight(0xffffff, 2.6);
key.position.set(-7, 13, 5);
key.castShadow = true;
key.shadow.mapSize.setScalar(phone ? 1024 : 2048);
Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 2, far: 34 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.shadow.radius = 4;
scene.add(key);
const rim = new T.DirectionalLight(0xffc766, 2.2);
rim.position.set(9, 4, -9);
scene.add(rim);

const camera = new T.PerspectiveCamera(26, 1, 1, 120);

/* ---------- Движение ---------- */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/* Поза на доле пути p: 0 блок показался снизу, 1 следующая страница дошла до самого верха.
   Вращение не останавливается, пока микшер хоть немного виден. */
function pose(p, time) {
  const yaw = -1.5 + p * Math.PI * 4 + drag + (calm ? 0 : time * 0.45);
  return {
    yaw,
    tilt: 0.74 + 0.2 * Math.cos(yaw), // спереди видно панель, сзади разъёмы
    apart: smooth(0.42, 0.52, p) * (1 - smooth(0.58, 0.68, p)),
    zoom: (1 - 0.13 * Math.abs(Math.sin(yaw))) * (1 - 0.17 * smooth(0.4, 0.5, p) * (1 - smooth(0.6, 0.7, p)))
  };
}

let current = null, target = 0;
let drag = 0, dragSpeed = 0, dragging = false, lastX = 0;

function apply(p, time) {
  const s = pose(p, time);
  turntable.rotation.y = s.yaw;
  rig.rotation.x = s.tilt;
  rig.position.y = 0.15 - s.apart * 0.35 + (calm ? 0 : Math.sin(time * 0.9) * 0.06);
  rig.scale.setScalar(s.zoom);
  for (const name in layers) layers[name].forEach(mesh => { mesh.position.y = mesh.userData.lift * s.apart * 1.5; });
  spinners.forEach(({ ring, plate, direction }) => {
    const angle = calm ? 0 : -(p * 9 + time * 0.35) * direction;
    ring.rotation.y = plate.rotation.y = angle;
  });
  const beat = calm ? 0 : time * 128 / 60;
  pads.forEach((mesh, i) => {
    const step = Math.floor(beat * 2) % 8;
    const hit = !calm && (i % 8 === step || (i + 3) % 8 === step) ? 1 - (beat * 2 % 1) : 0;
    mesh.material.emissiveIntensity = 0.8 + hit * 2.2;
  });
  shades.forEach((mesh, i) => {
    const pulse = calm ? 0.3 : Math.pow(1 - beat % 1, 1.6);
    const level = 0.42 + 0.4 * pulse + 0.12 * Math.sin(time * 7 + i * 1.7);
    mesh.scale.z = Math.max(0.001, mesh.userData.height * (1 - clamp(level)));
  });
  ground.material.opacity = 0.5 * (1 - smooth(0.6, 1.2, s.tilt) * 0.55);
}

let sharpness = 1;
function resize() {
  const { clientWidth: w, clientHeight: h } = stage;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.75 : 2) * sharpness);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // контроллер всегда помещается по ширине и по высоте
  const half = Math.tan(camera.fov * Math.PI / 360);
  const distance = camera.aspect < 1 ? 9 / (half * camera.aspect) : Math.max(14 / (half * camera.aspect), 8.3 / half);
  camera.position.set(0, 0, distance);
  camera.updateProjectionMatrix();
}

const scrollProgress = () => {
  const { top, height } = section.getBoundingClientRect();
  return clamp((window.viewHeight - top) / (height + window.viewHeight));
};

let visible = false, frame = 0, before = 0, clock = 0, odd = false;
const steady = window.steadyFrames(share => { sharpness = share; resize(); }, giveUp);
function tick(now) {
  frame = 0;
  if (!visible || stopped) return;
  const dt = Math.min(0.05, (now - before) / 1000 || 0.016);
  before = now;
  clock += dt;
  steady(dt);
  target = scrollProgress();
  current = current === null || calm ? target : current + (target - current) * (1 - Math.exp(-dt * 7));
  if (!dragging) {
    drag += dragSpeed * dt;
    dragSpeed *= Math.exp(-dt * 2.5);
    if (Math.abs(dragSpeed) < 0.4) drag *= Math.exp(-dt * 1.6); // плавно возвращается к прокрутке
  }
  apply(current, clock);
  // тени на телефоне пересчитываются через кадр: это половина всей работы
  if (phone) renderer.shadowMap.needsUpdate = odd = !odd;
  renderer.render(scene, camera);
  frame = requestAnimationFrame(tick);
}
const wake = () => { if (visible && !frame) { before = performance.now(); frame = requestAnimationFrame(tick); } };

canvas.addEventListener('pointerdown', event => {
  dragging = true; lastX = event.clientX; dragSpeed = 0;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (!dragging) return;
  const step = (event.clientX - lastX) / stage.clientWidth * 5;
  lastX = event.clientX;
  drag += step;
  dragSpeed = mix(dragSpeed, step * 60, 0.35);
});
const release = () => { dragging = false; drag = Math.atan2(Math.sin(drag), Math.cos(drag)); };
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

// Подготовка идёт маленькими порциями: между ними страница успевает прокрутиться
const breathe = () => new Promise(done => requestAnimationFrame(() => setTimeout(done)));
Promise.all(loading).then(async maps => {
  resize();
  for (const map of maps) {
    await breathe();
    if (map) renderer.initTexture(map);
  }
  await breathe();
  await renderer.compileAsync(scene, camera); // шейдеры готовятся в фоне, прокрутка не замирает
  await breathe();
  new ResizeObserver(resize).observe(stage);
  apply(scrollProgress(), 0);
  renderer.render(scene, camera);
  if (stage.classList.contains('photos')) { // 3D опоздало, кадры уже крутятся
    giveUp();
    return;
  }
  if (phone && !window.MIXER_STILL) renderer.shadowMap.autoUpdate = false;
  stage.classList.add('ready');
  if (window.MIXER_STILL) { // проверка отдельных кадров
    window.mixerFrame = (p, time = 1, yaw = 0) => { drag = yaw; apply(p, time); renderer.render(scene, camera); };
    return;
  }
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }, { rootMargin: '10%' }).observe(section);
}).catch(giveUp);
})();
