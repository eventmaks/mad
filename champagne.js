'use strict';
/* Бутылка шампанского для блока #calendar.
   Опускается вдоль списка и поворачивается при прокрутке, ближе к концу дрожит,
   в финале вылетает пробка и бьёт золотой фонтан.
   Сама бутылка снята заранее в 3D-студии: на листе 18 поворотов, открытая бутылка и 8 кадров пробки */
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

/* ---------- Снимки бутылки ---------- */
const MOUTH = 3.42;       // высота горлышка
const CENTER = 1.88;
const PLUG = 3.38;        // середина пробки
const FRAMES = 18;        // поворотов на пол-оборота: сзади такая же этикетка
const STEP = Math.PI / FRAMES;
const PHOTO = { width: 1.3, height: 4.05, middle: -0.02, tilt: 0.1 }; // кадр в единицах сцены и наклон камеры
// полуширина бутылки в кадре сверху вниз
const SIDES = [
  .120, .120, .120, .120, .118, .134, .129, .106, .126, .126, .142, .148, .142, .132, .136, .139,
  .142, .148, .154, .164, .170, .182, .193, .207, .223, .238, .257, .266, .282, .302, .318, .332,
  .344, .360, .369, .380, .385, .385, .385, .385, .385, .385, .385, .385, .385, .385, .385, .385,
  .385, .385, .385, .385, .385, .385, .385, .385, .385, .385, .385, .385, .360, .270, .200, .200
];

const sheet = new T.Texture();
sheet.premultiplyAlpha = true;
sheet.anisotropy = 4;

const flash = { value: 0 };
const print = uniforms => new T.ShaderMaterial({
  transparent: true, depthWrite: false, premultipliedAlpha: true,
  uniforms: { sheet: { value: sheet }, sides: { value: SIDES }, flash, ...uniforms },
  vertexShader: 'varying vec2 vUv2; void main(){ vUv2 = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `
    uniform sampler2D sheet; uniform float sides[64]; uniform float flash; varying vec2 vUv2;
    uniform float turn; uniform float open; uniform float cork;
    vec4 cell(float index, vec2 at) {
      return texture2D(sheet, vec2((mod(index, 10.) + at.x) / 10., 1. - (floor(index / 10.) + 1. - at.y) / 2.));
    }
    // Между снимками рисунок доворачивается по цилиндру, поэтому этикетка едет плавно, без двоения
    vec4 turned(float index, float rest, float side) {
      float x = (vUv2.x - .5) / side;
      if (abs(x) < 1.) x = sin(asin(x) - rest);
      return cell(index, vec2(.5 + x * side, vUv2.y));
    }
    void main() {
      vec4 color;
      if (cork >= 0.) {
        vec2 at = vec2((mod(cork, 2.) + vUv2.x) / 2., 1. - (floor(cork / 2.) + 1. - vUv2.y) * ${(1.3 / 4.05 / 2).toFixed(5)});
        color = cell(19., at);
      } else {
        float row = clamp((1. - vUv2.y) * 63., 0., 62.99);
        int up = int(row);
        float side = mix(sides[up], sides[up + 1], fract(row));
        if (open > .5) color = turned(18., turn, side);
        else {
          float place = turn / ${STEP.toFixed(6)};
          float index = floor(place), part = place - index;
          color = mix(turned(mod(index, ${FRAMES}.), part * ${STEP.toFixed(6)}, side),
                      turned(mod(index + 1., ${FRAMES}.), (part - 1.) * ${STEP.toFixed(6)}, side), smoothstep(.0, 1., part));
        }
      }
      color.rgb *= 1. + flash * vec3(.5, .38, .2);
      gl_FragColor = color;
    }`
});

/* ---------- Сцена ---------- */
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(24, 1, 0.1, 200);
const lean = new T.Group();   // наклон
scene.add(lean);

const put = (shape, material, parent) => {
  const mesh = new T.Mesh(shape, material);
  parent.add(mesh);
  return mesh;
};
const bottle = put(new T.PlaneGeometry(PHOTO.width, PHOTO.height), print({ turn: { value: 0 }, open: { value: 0 }, cork: { value: -1 } }), lean);
bottle.position.y = PHOTO.middle;
bottle.rotation.x = -PHOTO.tilt; // лицом к камере
const plug = put(new T.PlaneGeometry(0.9, 0.9), print({ turn: { value: 0 }, open: { value: 0 }, cork: { value: 0 } }), scene);
plug.renderOrder = 4;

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
  const seen = mix(Math.max(5.1, 1 / (0.21 * aspect)), Math.max(5.6, 3.15 / aspect), finale);
  const distance = seen / 2 / Math.tan(camera.fov * Math.PI / 360);
  camera.position.set(0, Math.sin(0.1) * distance, Math.cos(0.1) * distance);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);

  // дрожит всё сильнее, после хлопка отдача
  const nerves = calm || age >= 0 ? 0 : Math.pow(smooth(0.5, POP, p), 2);
  const kick = age >= 0 ? Math.exp(-age * 5) : 0;
  const tilt = -0.3 * finale + nerves * Math.sin(time * 47) * 0.022;
  const float = calm ? 0 : Math.sin(time * 0.9) * 0.03 * (1 - finale);
  // пока идёт список, бутылка стоит справа от него, к хлопку выходит в центр.
  // На телефоне в конце она чуть выше: под этикеткой место для надписи «За вас!»
  lean.position.set(
    mix((narrow ? 0.27 : 0.2) * seen * aspect, narrow ? -0.35 : -0.45, finale) + nerves * Math.sin(time * 61) * 0.014,
    mix(0, narrow ? seen * -0.02 : -seen * 0.13, finale) + float - kick * 0.16, 0);
  lean.rotation.z = tilt;
  // этикетка к хлопку стоит ровно лицом, поэтому покачивание к финалу затихает
  const turn = mix(-0.9, Math.PI * 2, smooth(0, POP - 0.04, p)) + (calm ? 0 : Math.sin(time * 0.5) * 0.05 * (1 - finale));
  bottle.material.uniforms.turn.value = age < 0 ? turn : 0;
  bottle.material.uniforms.open.value = age < 0 ? 0 : 1;
  scene.updateMatrixWorld(true);

  const mouth = new T.Vector3(0, MOUTH - CENTER, 0).applyMatrix4(lean.matrixWorld);
  const way = new T.Vector3(-Math.sin(tilt), Math.cos(tilt), 0);
  plug.visible = age >= 0 && age < 2.5;
  if (plug.visible) {
    plug.position.copy(mouth).addScaledVector(way, PLUG - MOUTH + age * 5.4);
    plug.position.y -= 1.5 * age * age;
    plug.position.z = age * 1.2;
    plug.rotation.set(-PHOTO.tilt, 0, tilt - age * 5);
    plug.material.uniforms.cork.value = Math.floor(age * 16) % 8; // кувыркается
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
  const view = window.viewHeight;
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
  const photo = new Image();
  photo.src = phone ? 'assets/bottle-phone.webp' : 'assets/bottle.webp';
  await photo.decode();
  sheet.image = photo;
  sheet.needsUpdate = true;
  renderer.initTexture(sheet); // снимок уходит в видеопамять заранее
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
