'use strict';
/* Бутылка шампанского для блока #calendar.
   Опускается вдоль списка и поворачивается при прокрутке, ближе к концу дрожит,
   в финале вылетает пробка и бьёт золотой фонтан. Всё собрано в коде. */
(() => {
const T = window.THREE;
const stage = document.querySelector('.toast');
const canvas = stage && stage.querySelector('canvas');
if (!T || !canvas) return;

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width: 720px)').matches;
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, value) => { const k = clamp((value - a) / (b - a)); return k * k * (3 - 2 * k); };

let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
} catch (error) {
  return; // без WebGL остаётся просто список
}
renderer.setClearColor(0, 0);
canvas.addEventListener('webglcontextlost', () => stage.classList.remove('ready'));
// свет прибавляется к странице и не закрывает текст под холстом
const additive = {
  transparent: true, depthWrite: false, blending: T.CustomBlending,
  blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor
};

/* ---------- Форма ---------- */
const MOUTH = 3.42; // высота горлышка
const CENTER = 1.88;
const BODY = 0.5;

// плавная линия через точки [радиус, высота]
function profile(points, steps = 8) {
  const line = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const at = axis => 0.5 * (2 * b[axis] + (c[axis] - a[axis]) * t
        + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t
        + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t * t * t);
      line.push(new T.Vector2(Math.max(0.0001, at(0)), at(1)));
    }
  }
  line.push(new T.Vector2(...points[points.length - 1]));
  return line;
}
const lathe = (points, around = 96, steps = 8) => new T.LatheGeometry(profile(points, steps), around);

const bottleShape = lathe([
  [0.0001, 0.04], [0.3, 0.03], [0.43, 0], [0.485, 0.035], [BODY, 0.12], [BODY, 0.5], [BODY, 1], [BODY, 1.42],
  [0.488, 1.62], [0.45, 1.82], [0.38, 2.03], [0.295, 2.24], [0.225, 2.45], [0.186, 2.66], [0.166, 2.9], [0.155, 3.1], [0.15, 3.2]
]);
const foilShape = lathe([
  [0.292, 2.27], [0.235, 2.45], [0.196, 2.66], [0.176, 2.9], [0.165, 3.1], [0.163, 3.17], [0.198, 3.2], [0.204, 3.25],
  [0.196, 3.3], [0.168, 3.32], [0.166, 3.38], [0.158, MOUTH], [0.12, MOUTH], [0.115, 3.36]
], 96, 6);
const corkShape = lathe([
  [0.0001, -0.2], [0.095, -0.2], [0.108, -0.16], [0.108, 0], [0.14, 0.05], [0.168, 0.11], [0.166, 0.17], [0.13, 0.215], [0.0001, 0.225]
], 48, 5);
const capShape = lathe([[0.0001, 0.247], [0.09, 0.244], [0.118, 0.232], [0.122, 0.212], [0.112, 0.206]], 48, 4);
const LABEL = { from: 0.34, to: 1.36, turn: 2.2 };
const labelShape = new T.LatheGeometry(
  [new T.Vector2(BODY + 0.004, LABEL.from), new T.Vector2(BODY + 0.004, LABEL.to)], 48, -LABEL.turn / 2, LABEL.turn);

/* ---------- Материалы ---------- */
const vertexShader = `
  varying vec3 vNormal2; varying vec3 vWorld; varying vec3 vLocal; varying vec2 vUv2;
  void main() {
    vUv2 = uv; vLocal = position;
    vec4 world = modelMatrix * vec4(position, 1.);
    vWorld = world.xyz;
    vNormal2 = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

// Студия вокруг бутылки: высокие софтбоксы по бокам и тёплый свет сзади
const studio = `
  varying vec3 vNormal2; varying vec3 vWorld; varying vec3 vLocal; varying vec2 vUv2;
  float band(float x, float at, float half_, float soft) { return 1. - smoothstep(half_, half_ + soft, abs(x - at)); }
  float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  vec3 room(vec3 d) {
    float side = atan(d.x, d.z);
    float up = smoothstep(-.8, -.25, d.y) * (1. - smoothstep(.6, .97, d.y));
    vec3 light = vec3(1., .98, .94) * band(side, -1.2, .24, .07) * up * 1.3;
    light += vec3(1., .82, .5) * band(side, 1.35, .13, .1) * up * 1.15;
    light += vec3(1., .72, .32) * band(side, 2.55, .3, .35) * up * .8;
    light += vec3(1., .78, .42) * band(side, -2.6, .22, .3) * up * .7;
    light += vec3(1., .9, .7) * smoothstep(.6, 1., d.y) * .5;
    return light;
  }`;
const flash = { value: 0 };
const solid = (body, uniforms = {}) => new T.ShaderMaterial({
  uniforms: { flash, ...uniforms }, vertexShader, side: T.DoubleSide,
  fragmentShader: studio + `
    uniform float flash; uniform sampler2D map;
    void main() {
      vec3 n = normalize(vNormal2); vec3 v = normalize(cameraPosition - vWorld);
      if (dot(n, v) < 0.) n = -n;
      float facing = max(dot(n, v), 0.); float edge = pow(1. - facing, 3.);
      vec3 color;
      ${body}
      gl_FragColor = vec4(color, 1.);
    }`
});

const glass = solid(`
  // мелкая роса на холодном стекле
  float cell = noise(vec3(vLocal.x, vLocal.y, vLocal.z) * 46.);
  float dew = smoothstep(.74, .8, cell);
  vec3 m = normalize(n + dew * (vec3(noise(vLocal * 60.), noise(vLocal * 60. + 9.), 0.) - .5) * .22);
  color = mix(vec3(.012, .03, .016), vec3(.03, .085, .035), pow(facing, 2.));
  color += room(reflect(-v, m)) * (.42 + edge * .8);
  color += vec3(.18, .3, .1) * edge * .5 + vec3(1., .7, .3) * edge * (.35 + flash);
  color += dew * vec3(.5, .55, .5) * .16;`);

const foil = solid(`
  // мятая фольга: складки идут вдоль горлышка
  float turn = atan(vLocal.x, vLocal.z);
  float fold = noise(vec3(cos(turn) * 7., vLocal.y * 5., sin(turn) * 7.)) + .5 * noise(vec3(cos(turn) * 17., vLocal.y * 15., sin(turn) * 17.));
  float other = noise(vec3(cos(turn) * 8. + 31., vLocal.y * 9., sin(turn) * 8.));
  vec3 m = normalize(n + vec3(fold - .75, other - .5, other - fold + .25) * .62);
  float body = pow(max(dot(m, normalize(vec3(-.55, .45, .75))), 0.), 1.4);
  color = mix(vec3(.24, .12, .02), vec3(.92, .62, .2), body);
  color += room(reflect(-v, m)) * vec3(1., .78, .38) * .85;
  color += vec3(1., .8, .4) * (edge * .25 + flash * .5);
  color *= mix(.55, 1., smoothstep(2.27, 2.36, vLocal.y));`);

const metal = solid(`
  color = vec3(.5, .32, .09) + room(reflect(-v, n)) * vec3(1., .82, .48) + vec3(1., .8, .45) * pow(max(n.y, 0.), 2.) * .35;`);

const cork = solid(`
  float grain = noise(vLocal * 34.) * .6 + noise(vLocal * 90.) * .4;
  float body = .35 + .75 * max(dot(n, normalize(vec3(-.5, .5, .75))), 0.);
  color = mix(vec3(.45, .28, .14), vec3(.88, .68, .43), grain) * body;`);

const labelTexture = new T.Texture();
const label = solid(`
  vec3 paint = texture2D(map, vUv2).rgb;
  float gold = smoothstep(.12, .5, paint.r - paint.b * .55);
  float body = .5 + .62 * max(dot(n, normalize(vec3(-.4, .3, .85))), 0.);
  color = paint * body + room(reflect(-v, n)) * mix(vec3(.05), vec3(.55, .42, .2), gold);`, { map: { value: labelTexture } });

/* ---------- Этикетка ---------- */
function paintLabel(badge) {
  const sheet = document.createElement('canvas');
  sheet.width = 1024;
  sheet.height = 908;
  const pen = sheet.getContext('2d');
  pen.fillStyle = '#0b0a0a';
  pen.fillRect(0, 0, 1024, 908);
  const gold = pen.createLinearGradient(0, 0, 1024, 908);
  [[0, '#f7dc92'], [0.3, '#c8922f'], [0.5, '#ffeab0'], [0.72, '#b9811f'], [1, '#f5d483']].forEach(stop => gold.addColorStop(...stop));
  pen.strokeStyle = pen.fillStyle = gold;
  pen.lineWidth = 22;
  pen.strokeRect(11, 11, 1002, 886);
  pen.lineWidth = 4;
  pen.strokeRect(46, 46, 932, 816);
  if (badge) pen.drawImage(badge, 202, 92, 620, 340);
  pen.textAlign = 'center';
  pen.font = '400 236px Race, sans-serif';
  pen.fillText('MADEVENTS', 512, 660, 740);
  pen.fillRect(312, 716, 400, 4);
  pen.font = '400 74px Race, sans-serif';
  pen.fillText('ЭНЕРГИЯ БЕЗ ГРАНИЦ', 512, 806, 640);
  labelTexture.image = sheet;
  labelTexture.anisotropy = 8;
  labelTexture.needsUpdate = true;
}

/* ---------- Сцена ---------- */
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(24, 1, 0.1, 200);
const lean = new T.Group();   // наклон
const spin = new T.Group();   // поворот вокруг своей оси
lean.add(spin);
scene.add(lean);

const put = (shape, material, parent) => {
  const mesh = new T.Mesh(shape, material);
  parent.add(mesh);
  return mesh;
};
const parts = new T.Group();
parts.position.y = -CENTER;
spin.add(parts);
put(bottleShape, glass, parts);
put(foilShape, foil, parts);
put(labelShape, label, parts);
put(labelShape, label, parts).rotation.y = Math.PI; // такая же этикетка сзади

const plug = new T.Group(); // пробка с проволочной уздечкой
put(corkShape, cork, plug);
put(capShape, metal, plug);
for (let i = 0; i < 4; i++) {
  const wire = put(new T.TorusGeometry(0.168, 0.008, 6, 24, Math.PI * 0.56), metal, plug);
  wire.rotation.set(0, i * Math.PI / 2, 0);
  wire.position.y = 0.06;
}
const hoop = put(new T.TorusGeometry(0.162, 0.01, 8, 48), metal, plug);
hoop.rotation.x = Math.PI / 2;
hoop.position.y = 0.07;
scene.add(plug);

const glow = put(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
  ...additive, uniforms: { power: { value: 0 } },
  vertexShader: 'varying vec2 vUv2; void main(){ vUv2 = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float power; varying vec2 vUv2;
    void main() { float d = max(0., 1. - length(vUv2)); gl_FragColor = vec4(vec3(1., .62, .2) * d * d * power, 1.); }`
}), scene);
glow.position.z = -1.4;
glow.renderOrder = -1;

/* ---------- Фонтан ---------- */
const spray = { age: { value: -1 }, scale: { value: 1000 }, way: { value: new T.Vector3(0, 1, 0) } };
function fountain(count, foam) {
  const spread = new Float32Array(count * 3);
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const wide = Math.pow(Math.random(), foam ? 0.8 : 1.5);
    spread[i * 3] = Math.cos(angle) * wide;
    spread[i * 3 + 1] = Math.random();
    spread[i * 3 + 2] = Math.sin(angle) * wide;
    seed[i * 4] = Math.random();                       // когда вылетает
    seed[i * 4 + 1] = 0.45 + Math.random() * 0.55;     // сила
    seed[i * 4 + 2] = 0.35 + Math.pow(Math.random(), 3) * 1.5; // размер
    seed[i * 4 + 3] = Math.random();
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.BufferAttribute(spread, 3));
  shape.setAttribute('seed', new T.BufferAttribute(seed, 4));
  const points = new T.Points(shape, new T.ShaderMaterial({
    ...(foam ? { transparent: true, depthWrite: false } : additive), uniforms: spray,
    vertexShader: `
      attribute vec4 seed; uniform float age, scale; uniform vec3 way; varying float vShow; varying float vTone;
      void main() {
        float life = ${foam ? '.75' : '1.5'} + seed.w * ${foam ? '.5' : '.9'};
        float t = age - seed.x * life;
        float lap = floor(t / life);
        t = mod(t, life);
        float born = age - t;
        // первый залп сильный, потом фонтан стихает до ровного
        float force = mix(.5, 1., exp(-max(born, 0.) * .5));
        float speed = seed.y * force * ${foam ? '5.4' : '8.6'};
        vec3 across = vec3(way.y, -way.x, 0.);
        vec3 go = way * speed + (across * position.x + vec3(0., 0., 1.) * position.z) * speed * ${foam ? '.17' : '.34'};
        float slow = (1. - exp(-t * 1.1)) / 1.1;
        vec3 place = go * slow + vec3(0., -2.1 * t * t, 0.);
        float part = t / life;
        vShow = born < 0. || age < 0. ? 0. : (1. - smoothstep(${foam ? '.2' : '.6'}, 1., part)) * smoothstep(0., .03, part);
        vTone = seed.w;
        vec4 view = modelViewMatrix * vec4(place, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = max(1.4, seed.z * ${foam ? '(.09 + part * .34)' : '.07'} * scale / -view.z);
      }`,
    fragmentShader: `
      varying float vShow; varying float vTone;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.; float d = length(p); if (d > 1.) discard;
        ${foam ? `gl_FragColor = vec4(mix(vec3(1., .86, .56), vec3(1., .97, .88), vTone), pow(1. - d, 1.3) * .5 * vShow);`
    : `float core = 1. - smoothstep(0., .4, d);
        gl_FragColor = vec4((mix(vec3(1., .6, .14), vec3(1., .82, .42), vTone) * pow(1. - d, 1.6) + vec3(1., .95, .8) * core * .8) * vShow, 1.);`}
      }`
  }));
  points.frustumCulled = false;
  points.renderOrder = foam ? 5 : 6;
  scene.add(points);
  return points;
}
const jets = [fountain(phone ? 420 : 900, true), fountain(phone ? 500 : 1100, false)];

/* ---------- Кадр ---------- */
const POP = 0.86; // доля прокрутки, на которой вылетает пробка
let aspect = 1;
let pixels = 1000;
let popAt = null;

function apply(p, time) {
  const narrow = aspect < 0.8;
  const finale = smooth(0.66, POP, p);
  const age = popAt === null ? -1 : time - popAt;
  // сколько единиц сцены видно по высоте: на телефоне бутылка меньше, чтобы не закрывать текст
  const seen = mix(Math.max(5.1, 1 / (0.21 * aspect)), Math.max(5.6, 2.9 / aspect), finale);
  const distance = seen / 2 / Math.tan(camera.fov * Math.PI / 360);
  camera.position.set(0, Math.sin(0.1) * distance, Math.cos(0.1) * distance);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);

  // дрожит всё сильнее, после хлопка отдача
  const nerves = calm || age >= 0 ? 0 : Math.pow(smooth(0.5, POP, p), 2);
  const kick = age >= 0 ? Math.exp(-age * 5) : 0;
  const tilt = -0.3 * finale + nerves * Math.sin(time * 47) * 0.022;
  const float = calm ? 0 : Math.sin(time * 0.9) * 0.03 * (1 - finale);
  // пока идёт список, бутылка стоит справа от него, к хлопку выходит в центр
  lean.position.set(
    mix((narrow ? 0.27 : 0.2) * seen * aspect, narrow ? -0.35 : -0.45, finale) + nerves * Math.sin(time * 61) * 0.014,
    mix(0, -seen * 0.13, finale) + float - kick * 0.16, 0);
  lean.rotation.z = tilt;
  spin.rotation.y = mix(-0.9, Math.PI * 2 + 0.12, smooth(0, POP - 0.04, p)) + (calm ? 0 : Math.sin(time * 0.5) * 0.05);
  scene.updateMatrixWorld(true);

  const mouth = new T.Vector3(0, MOUTH - CENTER, 0).applyMatrix4(lean.matrixWorld);
  const way = new T.Vector3(-Math.sin(tilt), Math.cos(tilt), 0);
  if (age < 0) {
    plug.visible = true;
    plug.position.copy(mouth).addScaledVector(way, nerves * 0.035);
    plug.rotation.set(0, spin.rotation.y, tilt, 'ZYX');
  } else {
    plug.visible = age < 2.5;
    plug.position.copy(mouth).addScaledVector(way, age * 5.4);
    plug.position.y -= 1.5 * age * age;
    plug.position.z = age * 1.2;
    plug.rotation.set(age * 2.2, 0, tilt - age * 6);
  }

  jets.forEach(jet => { jet.visible = age >= 0; jet.position.copy(mouth); });
  spray.age.value = age;
  spray.way.value.copy(way);
  spray.scale.value = pixels / 2 / Math.tan(camera.fov * Math.PI / 360);
  flash.value = age >= 0 ? Math.exp(-age * 2.5) : 0;

  const size = mix(4.6, 8.5, finale);
  glow.scale.set(size, size * 1.05, 1);
  glow.position.x = lean.position.x * (1 - finale);
  glow.material.uniforms.power.value = 0.2 + 0.08 * finale + flash.value * 0.45;
}

function progress() {
  const { top, height } = stage.getBoundingClientRect();
  const view = window.innerHeight;
  return clamp((view * 0.55 - top) / (height - view * 0.45));
}

let sharpness = 1;
function resize() {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 1.75) * sharpness;
  renderer.setPixelRatio(ratio);
  renderer.setSize(width, height, false);
  aspect = camera.aspect = width / height;
  pixels = height * ratio;
  camera.updateProjectionMatrix();
  draw();
}

let current = null, clock = 0, frame = 0, before = 0, visible = false;
function draw() {
  if (current === null) current = progress();
  apply(current, clock);
  renderer.render(scene, camera);
}

const steady = window.steadyFrames(share => { sharpness = share; resize(); });
function tick(now) {
  frame = 0;
  if (!visible) return;
  const dt = Math.min(0.05, (now - before) / 1000 || 0.016);
  before = now;
  const target = progress();
  const last = current === null ? target : current;
  current = calm ? target : last + (target - last) * (1 - Math.exp(-dt * 7));
  if (!calm) {
    clock += dt;
    steady(dt);
    if (popAt === null && current >= POP) popAt = clock;
    if (current < POP - 0.1) popAt = null; // прокрутили назад: пробка снова на месте
  }
  draw();
  frame = requestAnimationFrame(tick);
}

(async () => {
  paintLabel();
  const badge = new Image();
  const ready = window.BADGE_SVG
    ? new Promise(done => { badge.onload = () => done(badge); badge.onerror = () => done(); badge.src = window.BADGE_SVG; })
    : Promise.resolve();
  const [image] = await Promise.all([ready, document.fonts.load('80px Race', 'MADEVENTS ЭНЕРГИЯ')]);
  paintLabel(image);
  await renderer.compileAsync(scene, camera); // шейдеры готовятся в фоне, прокрутка не замирает
  resize();
  stage.classList.add('ready');
  new ResizeObserver(resize).observe(canvas);
  if (window.TOAST_STILL) { // проверка отдельных кадров
    window.toastFrame = (p = progress(), time = 3, age = null) => {
      current = p; clock = time; popAt = age === null ? null : time - age;
      draw();
    };
    return;
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !frame) { before = performance.now(); frame = requestAnimationFrame(tick); }
  }).observe(stage);
})();
})();
