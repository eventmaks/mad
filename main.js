const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mix = (a, b, k) => a + (b - a) * k;
const limit = (value, low, high) => Math.min(high, Math.max(low, value));
const smooth = (from, to, value) => { const k = limit((value - from) / (to - from), 0, 1); return k * k * (3 - 2 * k); };
const select = (query, root = document) => root.querySelector(query);
const selectAll = (query, root = document) => [...root.querySelectorAll(query)];
const phone = matchMedia('(max-width: 820px), (max-aspect-ratio: 1)');
const make = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  if (tag === 'button') node.type = 'button';
  return node;
};
// Короткие предлоги не остаются одни в конце строки
const tidy = text => text.replace(/(^|[\s«])([а-яё]{1,3}) /gi, '$1$2\u00a0');
const press = (buttons, active) => buttons.forEach(button => button.setAttribute('aria-pressed', button === active));

// Высота экрана закреплена: панели браузера телефона её не дёргают
let screenWidth = 0;
function fitScreen() {
  if (innerWidth === screenWidth) return;
  screenWidth = innerWidth;
  document.documentElement.style.setProperty('--screen', document.documentElement.clientHeight + 'px');
}
fitScreen();
addEventListener('resize', fitScreen);
/* ---------- Часы ----------
   На каждом «часе» цифры вырастают на весь экран, внутри них фото или видео.
   Между часами они сжимаются в маленькие часы в углу, и время бежит вместе с прокруткой. */
const canvas = select('#clock');
const pen = canvas.getContext('2d');
const root = document.documentElement;
const hourButton = select('.hours-button');

// Небо: [минуты от полуночи, цвет]. Сутки замкнуты: 30:00 это 6 утра
const sky = [
  [360, '#ffb9ae'], [480, '#ffffff'], [965, '#ffffff'], [1030, '#ffc51f'], [1100, '#ff8a2a'], [1140, '#ff6f2c'], [1190, '#f0453a'], [1250, '#a3183f'],
  [1310, '#3a0d2c'], [1400, '#0b0713'], [1450, '#000000'], [1600, '#050d24'], [1690, '#23427d'], [1735, '#ff9fb0'], [1800, '#ffb9ae']
].map(([at, color]) => [at, [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))]);
function skyAt(time) {
  const minute = ((time - 360) % 1440 + 1440) % 1440 + 360;
  let i = 0;
  while (i < sky.length - 2 && sky[i + 1][0] < minute) i++;
  const k = limit((minute - sky[i][0]) / (sky[i + 1][0] - sky[i][0]), 0, 1);
  return sky[i][1].map((part, n) => Math.round(mix(part, sky[i + 1][1][n], k)));
}

// Видео для цифр: играет без звука, пока его видно
const reel = document.createElement('video');
Object.assign(reel, { muted: true, loop: true, playsInline: true, preload: 'none' });
reel.setAttribute('playsinline', '');
const tall = innerWidth < innerHeight;
reel.src = tall ? 'assets/reel-loop-phone.mp4' : 'assets/reel-loop.mp4';
const poster = new Image();
poster.src = tall ? 'assets/reel-poster-phone.webp' : 'assets/reel-poster.webp';
poster.onload = () => paint();

const stops = selectAll('.hour').map(node => {
  const stop = { node, zoom: +node.dataset.zoom || 1, video: node.dataset.photo === 'video', focus: (node.dataset.focus || '.5 .5').split(' ').map(Number) };
  if (node.dataset.time) stop.minute = +node.dataset.time.slice(0, 2) * 60;
  return stop;
});
// первый экран показывает настоящее время посетителя
function realMinute() {
  const now = new Date();
  const minute = now.getHours() * 60 + now.getMinutes();
  return minute > 930 ? minute - 1440 : minute;
}
stops[0].minute = realMinute();
stops.forEach((stop, i) => { if (i > 1 && stop.minute < stops[i - 1].minute) stop.minute += 1440; });

const probe = make('div', 'probe');
document.body.append(probe);
let W = 0;
let H = 0;
let scale = 1;
let glyph = null;
let narrow = false;
const small = 40;
function measure() {
  W = root.clientWidth;
  H = probe.offsetHeight;
  scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = W * scale;
  canvas.height = H * scale;
  canvas.style.height = H + 'px';
  pen.font = '400 1000px Race, sans-serif';
  glyph = {
    wide: Math.max(...[...'0123456789'].map(digit => pen.measureText(digit).width)) / 1000,
    dots: pen.measureText(':').width / 1000,
    cap: pen.measureText('0').actualBoundingBoxAscent / 1000
  };
  glyph.row = 4 * glyph.wide + glyph.dots;
  narrow = W < H * 0.9;
  const edge = Math.max(W * 0.04, 18);
  stops.forEach(stop => {
    // цифры занимают всё место между шапкой и подписью
    const caption = select('.caption', stop.node);
    const room = caption.offsetTop - 64 - (narrow ? 18 : 28);
    const size = narrow ? Math.min((W - edge * 2) / (2 * glyph.wide), room / (2.07 * glyph.cap)) : Math.min((W - edge * 2) / glyph.row, room / glyph.cap);
    const wide = (narrow ? 2 * glyph.wide : glyph.row) * size;
    const high = (narrow ? 2.07 : 1) * glyph.cap * size;
    stop.at = stop.node.offsetTop;
    stop.big = { size, x: narrow ? edge : (W - wide) / 2, y: 64 + (room - high) / 2 };
    if (narrow) stop.big.x = (W - wide) / 2;
  });
  corner = { size: small, x: edge, y: 18 };
  hourButton.style.cssText = `left:${edge - 10}px;width:${glyph.row * small + 20}px`;
}
let corner = null;

// Где мы сейчас: время, насколько цифры раскрыты и какой час ближе
function state() {
  const y = scrollY;
  let i = 0;
  while (i < stops.length - 2 && stops[i + 1].at <= y) i++;
  const from = stops[i];
  const to = stops[i + 1];
  const way = limit((y - from.at) / (to.at - from.at), 0, 1);
  const hold = 0.16 * H / (to.at - from.at); // у самого часа время стоит
  const minute = mix(from.minute, to.minute, limit((way - hold) / (1 - 2 * hold), 0, 1));
  const near = way < 0.5 ? from : to;
  const d = (y - near.at) / H;
  const open = d < 0 ? 1 - smooth(0.03, 0.36, -d) : 1 - smooth(0.04, 0.44, d);
  return { minute, open: near === stops[0] && d <= 0 ? 1 : open, near, d };
}

// Фото накрывает только сами цифры, поэтому в них помещается почти весь кадр
function cover(source, sw, sh, stop, box, zoom) {
  const k = Math.max(box.w / sw, box.h / sh) * zoom;
  const w = sw * k;
  const h = sh * k;
  pen.drawImage(source, box.x + (box.w - w) * stop.focus[0], box.y + (box.h - h) * stop.focus[1], w, h);
}

let ink = '';
let tone = '';
let shown = {};
let time = null; // время на циферблате: догоняет прокрутку и останавливается на целой минуте
let moved = 0; // когда последний раз листали
let menu = 0; // открытый список часов убирает большие цифры
function paint() {
  if (!glyph) return true;
  const now = shown = state();
  const still = performance.now() - moved > 130;
  const goal = still || calm ? Math.round(now.minute) : now.minute;
  time = time === null || calm || Math.abs(goal - time) < 0.01 ? goal : time + (goal - time) * 0.28;
  const wanted = root.classList.contains('open') ? 1 : 0;
  menu = calm || Math.abs(wanted - menu) < 0.01 ? wanted : menu + (wanted - menu) * 0.22;
  const open = now.open * (1 - menu);

  const color = skyAt(time);
  const next = `rgb(${color})`;
  if (next !== tone) {
    tone = next;
    root.style.setProperty('--sky', next);
  }
  const [r, g, b] = color.map(part => (part / 255) ** 2.2);
  const black = r * 0.21 + g * 0.72 + b * 0.07 > 0.19; // чёрный или белый текст: что лучше читается
  if (ink !== (black ? '#0c0c0e' : '#ffffff')) {
    ink = black ? '#0c0c0e' : '#ffffff';
    root.style.setProperty('--ink', ink);
    root.style.setProperty('--paper', black ? '#ffffff' : '#0c0c0e');
  }

  pen.setTransform(scale, 0, 0, scale, 0, 0);
  pen.globalCompositeOperation = 'source-over';
  pen.globalAlpha = 1;
  pen.clearRect(0, 0, W, H);
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  const day = ((time % 1440) + 1440) % 1440;
  const minutes = day % 60;
  const hours = Math.floor(day / 60);
  // барабаны: старшая цифра едет, только пока младшая проходит через ноль
  const ones = minutes % 10;
  const tens = Math.floor(minutes / 10) + limit(ones - 9, 0, 1);
  const hourRoll = limit(minutes - 59, 0, 1);
  const wheel = [
    [Math.floor(hours / 10), Math.floor((hours + 1) % 24 / 10), hours % 10 === 9 || hours === 23 ? hourRoll : 0],
    [hours % 10, (hours + 1) % 24 % 10, hourRoll],
    [Math.floor(tens) % 6, (Math.floor(tens) + 1) % 6, tens % 1],
    [Math.floor(ones), (Math.floor(ones) + 1) % 10, ones % 1]
  ];

  const { big } = now.near;
  const f = mix(corner.size, big.size, open);
  const x = mix(corner.x, big.x, open);
  const y = mix(corner.y, big.y, open);
  const wide = glyph.wide * f;
  const high = glyph.cap * f;
  const dots = glyph.dots * f;
  // на телефоне минуты стоят под часами, а в углу становятся справа от них
  const aside = narrow ? 1 - smooth(0.12, 0.26, open) : 1;
  const below = narrow ? smooth(0, 0.12, open) : 0;
  pen.font = `400 ${f}px Race, sans-serif`;
  if (aside === 1 && below === 0 && (open < 1 || calm || Date.now() % 2000 < 1300)) pen.fillText(':', x + 2 * wide + dots / 2, y + high * 0.93);
  wheel.forEach(([a, b, k], n) => {
    const left = x + (n % 2) * wide + (n > 1 ? aside * (2 * wide + dots) : 0);
    const top = y + (n > 1 ? below * 1.07 * high : 0);
    pen.save();
    pen.beginPath();
    pen.rect(left - wide * 0.02, top - high * 0.012, wide * 1.04, high * 1.024);
    pen.clip();
    pen.fillText(a, left + wide / 2, top + high - k * high * 1.12);
    if (k > 0) pen.fillText(b, left + wide / 2, top + high + (1 - k) * high * 1.12);
    pen.restore();
  });

  if (open > 0.02) {
    const box = { x, y, w: narrow ? mix(4, 2, below) * wide : 4 * wide + dots, h: (1 + below * 1.07) * high };
    pen.globalCompositeOperation = 'source-atop';
    pen.globalAlpha = smooth(0.02, 0.4, open);
    const zoom = (narrow ? 1 : now.near.zoom) * (1.03 + 0.14 * Math.abs(now.d));
    const picture = now.near.image;
    if (now.near.video) {
      if (reel.readyState > 1) cover(reel, reel.videoWidth, reel.videoHeight, now.near, box, zoom);
      else if (poster.complete && poster.naturalWidth) cover(poster, poster.naturalWidth, poster.naturalHeight, now.near, box, zoom);
    } else if (picture?.complete && picture.naturalWidth) cover(picture, picture.naturalWidth, picture.naturalHeight, now.near, box, zoom);
    if (!black) { // тёмное фото на тёмном небе чуть светлее, чтобы время читалось
      pen.fillStyle = 'rgba(255, 255, 255, .17)';
      pen.fillRect(0, 0, W, H);
    }
    pen.globalCompositeOperation = 'source-over';
    pen.globalAlpha = 1;
  }
  return still && time === goal && menu === wanted;
}

// Фото для следующего часа загружаем заранее, видео играет только на своих часах
function feed() {
  const index = stops.indexOf(shown.near);
  [index, index + 1].forEach(i => {
    const stop = stops[i];
    if (!stop || stop.video || stop.image) return;
    stop.image = new Image();
    stop.image.onload = paint;
    stop.image.src = stop.node.dataset.photo;
  });
  const play = shown.near.video && shown.open > 0.02 && !document.hidden && !calm && !select('dialog').open;
  if (play && reel.paused) reel.play().catch(() => {});
  if (!play && !reel.paused) reel.pause();
  return play;
}

let queued = false;
let painted = 0;
let settled = false;
function loop() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(at => {
    queued = false;
    if (settled && at - painted < 30) return loop(); // стоим на месте: видео хватает 30 кадров
    painted = at;
    settled = paint();
    if (feed() || !settled) loop();
  });
}
addEventListener('scroll', () => { moved = performance.now(); settled = false; loop(); }, { passive: true });
document.addEventListener('visibilitychange', loop);
setInterval(() => { // двоеточие мигает, а первый экран идёт по настоящим часам
  if (document.hidden || shown.open < 1) return;
  stops[0].minute = realMinute();
  loop();
}, calm ? 30000 : 500);
new ResizeObserver(() => { measure(); loop(); }).observe(document.body);
document.fonts.load('400 100px Race', '0:').then(() => { measure(); loop(); });
measure();
loop();

// Разделы: нажатие на часы открывает список часов
const hoursPlace = select('#hours');
[['#now', 'Начало', 'Сейчас'], ['#services', 'Услуги', '16:00'], ['#founder', 'Ведущий MADEMIN', '19:00'], ['#idea', 'Видео и философия', '21:00'], ['#photos', 'Фотографии', '00:00'], ['#reviews', 'Отзывы и клиенты', '05:00'], ['#contact', 'Заявка и вопросы', '10:00']].forEach(([to, name, time]) => {
  const link = make('a');
  link.href = to;
  link.append(make('b', '', time), name);
  hoursPlace.append(link);
});
function openHours(open) {
  hoursPlace.hidden = !open;
  hourButton.setAttribute('aria-expanded', open);
  root.classList.toggle('open', open);
  settled = false;
  loop();
}
hourButton.onclick = () => openHours(hoursPlace.hidden);
hoursPlace.onclick = () => openHours(false);
addEventListener('keydown', event => { if (event.key === 'Escape') openHours(false); });

// 16:00 Услуги
const stories = [
  {
    name: 'Организация',
    text: 'Берём всю подготовку на себя, вы приходите на готовый праздник. Придумаем идею и сценарий, составим смету, подберём площадку, разошлём приглашения и встретим гостей. Следим за таймингом и подрядчиками, а в день события рядом будет координатор.'
  },
  {
    name: 'Ведущий',
    text: 'Живое общение с гостями, а не чтение по бумажке. Проведём свадьбу, юбилей, корпоратив, день рождения, презентацию или открытие. Напишем сценарий под вашу компанию, добавим конкурсы и интерактив.'
  },
  {
    name: 'Шоу и артисты',
    text: 'Шоу на любой вкус: диджей, MC на танцполе, танцевальное и огненное шоу, кавер-группа. Программу обсудим и соберём под ваше событие. Любое другое шоу возможно по договорённости.'
  },
  {
    name: 'Кейтеринг',
    text: 'Накроем стол под ваш формат, от лёгких закусок до банкета. Фуршет, бар и коктейли, торт и сладкий стол, напитки для встречи гостей. С вами будут официанты и бармены.'
  },
  {
    name: 'Оформление',
    text: 'Пространство в стиле вашего события, от входа до сцены. Декорации, цветы и фотозона, украшение столов, оформление входа и праздничная подсветка.'
  },
  {
    name: 'Оборудование',
    text: 'Оборудование есть: звук, сценический свет, экраны, сцена, дым и спецэффекты, микрофоны и пульт диджея. Привезём, подключим и настроим.'
  },
  {
    name: 'Фото и видео',
    text: 'Фотограф и видеограф, чтобы пережить этот вечер ещё раз. Снимем портреты гостей, обработаем снимки, смонтируем ролик о событии и короткие видео для соцсетей.'
  }
];
const list = select('.list');
const detail = select('.detail');
const lines = stories.map(story => {
  const button = make('button', '', story.name);
  const show = () => {
    press(lines, button);
    detail.textContent = tidy(story.text);
    if (phone.matches) button.after(detail);
  };
  button.onclick = show;
  button.onpointerenter = event => { if (event.pointerType === 'mouse') show(); };
  list.append(button);
  return button;
});
lines[0].click();

// Просмотр фото и видео
const dialog = select('dialog');
const fullVideo = select('video', dialog);
function showPhoto(source, text) {
  dialog.classList.remove('watching');
  select('img', dialog).src = source;
  select('p', dialog).textContent = text;
  dialog.showModal();
}
dialog.onclick = event => { if (event.target !== fullVideo) dialog.close(); };
dialog.onclose = () => fullVideo.pause();
// Фото и видео нельзя сохранить через меню, долгим нажатием или перетащить на компьютер
for (const name of ['contextmenu', 'dragstart']) {
  document.addEventListener(name, event => { if (event.target.closest('img, video, .film, dialog')) event.preventDefault(); });
}
select('.watch').onclick = () => {
  const source = phone.matches ? 'assets/reel-phone.mp4' : 'assets/reel.mp4';
  if (fullVideo.getAttribute('src') !== source) fullVideo.src = source;
  dialog.classList.add('watching');
  select('p', dialog).textContent = 'MADEVENTS';
  dialog.showModal();
  fullVideo.currentTime = 0;
  fullVideo.play().catch(() => {});
};

// 00:00 Фотографии: лента, её листают вбок
const film = select('.film');
[
  ['dance', 'Mademin танцует у пульта под диско-шарами'], ['singers', 'Mademin и артистки на сцене'], ['toast', 'Гостья с бокалом у стола с закусками'],
  ['roof', 'Диджей-сет на крыше с видом на ночной город'], ['entrance', 'Mademin среди гостей'], ['awards', 'Награждение на сцене'], ['set', 'Mademin за пультом'], ['stage', 'Сцена и зал во время вечера']
].forEach(([name, text]) => {
  const button = make('button');
  const image = new Image();
  image.loading = 'lazy';
  image.decoding = 'async';
  image.alt = text;
  image.src = 'assets/gallery-' + name + '.webp';
  if (['toast', 'entrance'].includes(name)) button.className = 'tall';
  button.append(image);
  button.onclick = () => { if (!dragged) showPhoto('assets/gallery-' + name + '.webp', text); };
  film.append(button);
});
let dragged = false;
let grip = null;
film.addEventListener('pointerdown', event => {
  dragged = false;
  if (event.pointerType === 'mouse') grip = { x: event.clientX, left: film.scrollLeft };
});
addEventListener('pointermove', event => {
  if (!grip) return;
  const gone = event.clientX - grip.x;
  if (Math.abs(gone) > 6) { dragged = true; film.classList.add('drag'); }
  film.scrollLeft = grip.left - gone;
});
addEventListener('pointerup', () => { grip = null; film.classList.remove('drag'); });

// 05:00 Отзывы: имя гостя открывает его слова
const reviews = [
  ['Анастасия Петухова', 'Новый год 2026', 'Благодарю за организацию чудесного вечера. Были и выступления, и конкурсы, и танцы. Время просто промелькнуло — и вот, уже 5 утра.'],
  ['Mariya', 'Новый год 2026', 'Ребята, вы снова взорвали мозг! Этот новый год просто огонь: и конкурсы безумные, и музыка топ, и еда разнообразная. Спасибо, что делаете наши праздники такими незабываемыми.'],
  ['Алексей', '14 февраля 2026', 'Хотим выразить искреннюю благодарность команде организаторов за шикарный вечер в День всех влюблённых. Вы помогли нам почувствовать себя особенными, подарили атмосферу нежности и праздника.'],
  ['Юлия Голышева', 'Новый год 2026', 'Вами проделана огромная работа, продумано всё до мелочей, чтобы мы все классно провели время. Вкусное угощение, разнообразные напитки, конкурсы, представление, свет, музыка, безопасность — всё предусмотрено. Потрясающее мероприятие!'],
  ['Shine Shine', 'Маскарад, февраль 2026', 'Благодарю за приглашение на вечеринку в маскарадном стиле! Красивый лофт, гости в нарядных костюмах! Всё понравилось.'],
  ['Александр Страхов', 'Новый год 2026', 'От всей души выражаю благодарность за отличный праздник! Было очень атмосферно, музыкально, с огоньком!'],
  ['Nadezhda Prasolova', 'Новый год 2026', 'Ребята, спасибо всем за прекрасный праздник! Особая благодарность организаторам, тем, кто готовил, кормил, поил, смешивал коктейли, охранял наше спокойствие! Спасибо преогромное!'],
  ['Марта', 'Новый год 2026', 'Получилась классная авторская вечеринка на Новый год, понравилась атмосфера, меню на столах, сама программа.']
];
const quote = select('blockquote');
const names = reviews.map(([who, when, words]) => {
  const button = make('button', '', who);
  button.append(make('small', '', when));
  button.onclick = () => {
    press(names, button);
    quote.textContent = tidy(words).replace(/ — /g, '\u00a0— ');
    if (!calm) quote.animate({ opacity: [0, 1], translate: ['0 24px', '0 0'] }, { duration: 420, easing: 'ease-out' });
  };
  select('.guests').append(button);
  return button;
});
names[0].click();

// Логотипы: [файл в assets/partners, название, ширина : высота]
const partners = [
  ['megafon', 'МегаФон', 5.61],
  ['ozon', 'Ozon', 4.59],
  ['bork', 'BORK', 5.64],
  ['tasty-coffee', 'Tasty Coffee', 1.63],
  ['brusnika', 'Брусника', 7.93],
  ['evotor', 'Эвотор', 5.79],
  ['dostavista', 'Достависта', 8.94],
  ['chitai-gorod', 'Читай-город', 1.74],
  ['alteros', 'Альтерос', 0.78],
  ['robbo', 'РОББО', 5.12],
  ['top-systems', 'Топ Системы', 3.82],
  ['renga', 'Renga Software', 0.66],
  ['directum', 'Directum', 4.02],
  ['infotecs', 'ИнфоТеКС', 4.83],
  ['ascon', 'АСКОН', 3.63],
  ['nanosoft', 'Нанософт', 4.05],
  ['trueconf', 'TrueConf', 4.05]
];
partners.forEach(([file, name, ratio]) => {
  const logo = new Image();
  logo.loading = 'lazy';
  logo.decoding = 'async';
  logo.src = 'assets/partners/' + file + '.webp';
  logo.alt = name;
  logo.style.setProperty('--size', Math.min(1, Math.sqrt(ratio / 5.6)).toFixed(3));
  logo.style.setProperty('--ratio', ratio);
  const cell = make('div');
  cell.append(logo);
  select('.logos').append(cell);
});

// 10:00 Вопросы и заявка
const questions = [
  ['Как формируется стоимость?', 'Всё зависит от мероприятия: формата, числа гостей, площадки и техники. Расскажите о событии, и мы составим смету под вас.'],
  ['Нужна ли предоплата?', 'Да, предоплата 50%.'],
  ['Работаете ли вы в других городах?', 'Да, работаем по всей России.'],
  ['Что входит в организацию?', 'Всё от идеи до самого праздника: сценарий, смета, площадка, ведущий, артисты, кейтеринг, оформление, техника, фото и видео. Можно заказать всё сразу или только часть.'],
  ['Есть ли у вас своё оборудование?', 'Да: звук, сценический свет, экраны, сцена, дым и спецэффекты, микрофоны и пульт диджея. Привезём, подключим и настроим.'],
  ['Можно ли работать по договору и безналу?', 'Да, работаем официально как ИП, заключаем договор и принимаем безналичную оплату.'],
  ['За сколько нужно бронировать дату?', 'Чем раньше, тем больше выбор площадок и артистов. Напишите дату, и мы ответим, свободна ли она.'],
  ['Как оставить заявку?', 'Заполните форму выше, напишите в Telegram или WhatsApp либо позвоните.']
];
questions.forEach(([question, reply]) => {
  const item = make('div');
  item.append(make('h4', '', question), make('p', '', tidy(reply)));
  select('.faq').append(item);
});
['Свадьба', 'Корпоратив', 'День рождения или юбилей', 'Клуб, ресторан, бар', 'Фестиваль, Open Air', 'Презентация, бренд-событие', 'Частная вечеринка', 'Новый год', 'Другое'].forEach(name => select('#f-format').add(new Option(name)));
const form = select('form');

// Форма открывает Telegram с готовым текстом, отправляет его сам клиент.
// Если Telegram не открылся, остаётся запасной путь: позвонить или скопировать заявку
const spare = select('.spare');
const spareNote = select('p', spare);
const spareText = select('textarea', spare);
const ownNumber = '+7\u00a0985\u00a0140\u201154\u201140';
form.onsubmit = event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const request = [
    ['Имя', data.name],
    ['Связь', data.contact],
    ['Формат', data.format || 'пока не знаю'],
    ['Город', data.city],
    ['Дата', data.date],
    ['Гостей', data.guests],
    ['Пожелания', data.message]
  ].filter(([, value]) => value.trim()).map(([name, value]) => name + ': ' + value.trim());
  spareText.value = ['Заявка с сайта MADEVENTS', ...request].join('\n');
  spareText.hidden = true;
  spareNote.textContent = tidy('Telegram не открылся? Позвоните нам или скопируйте заявку.');
  spare.hidden = false;
  goal('request');
  const link = document.createElement('a');
  link.href = 'https://t.me/mademin_official?text=' + encodeURIComponent(spareText.value);
  link.target = '_blank';
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  spare.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
};
select('button', spare).onclick = async () => {
  goal('copy');
  try {
    await navigator.clipboard.writeText(spareText.value);
    spareNote.textContent = tidy('Заявка скопирована. Отправьте её на ' + ownNumber + ' сообщением или в WhatsApp.');
  } catch {
    // браузер не дал скопировать: показываем текст уже выделенным
    spareText.hidden = false;
    spareText.focus();
    spareText.select();
    spareNote.textContent = tidy('Скопируйте текст ниже и отправьте на ' + ownNumber + ' сообщением или в WhatsApp.');
  }
};

// Яндекс Метрика. Включается только после «Принять»
const counter = '44147844';
const consentKey = 'cookies-' + counter;
const notice = select('.notice');
function readConsent() {
  try { return localStorage.getItem(consentKey); } catch { return null; }
}
function startCounter() {
  window.ym = function () { (window.ym.a ||= []).push(arguments); };
  window.ym.l = Date.now();
  const script = document.createElement('script');
  script.src = 'https://mc.yandex.ru/metrika/tag.js';
  script.async = true;
  document.head.append(script);
  // trackLinks выключен намеренно: ссылка на Telegram содержит текст заявки. Запись сеансов тоже выключена
  window.ym(counter, 'init', { trackLinks: false, clickmap: false, webvisor: false, accurateTrackBounce: true });
}
function goal(name) {
  if (window.ym) window.ym(counter, 'reachGoal', name);
}
function forgetCounter() {
  document.cookie.split('; ').map(cookie => cookie.split('=')[0]).filter(name => name.startsWith('_ym')).forEach(name => {
    document.cookie = name + '=; max-age=0; path=/';
    document.cookie = name + '=; max-age=0; path=/; domain=.' + location.hostname.replace(/^www\./, '');
  });
  location.reload();
}
selectAll('button', notice).forEach((button, index) => {
  button.onclick = () => {
    const accepted = index === 0;
    try { localStorage.setItem(consentKey, accepted ? 'yes' : 'no'); } catch { /* память запрещена */ }
    notice.hidden = true;
    if (accepted && !window.ym) startCounter();
    if (!accepted && window.ym) forgetCounter();
  };
});
select('.cookies').onclick = () => { notice.classList.remove('away'); notice.hidden = false; };
// у заявки плашка уходит, чтобы не закрывать поля и телефон
new IntersectionObserver(([entry]) => notice.classList.toggle('away', entry.isIntersecting), { rootMargin: '0px 0px -30% 0px' }).observe(select('#contact'));
if (readConsent() === 'yes') startCounter();
// первый экран плашка не закрывает
if (!readConsent()) {
  const wait = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) return;
    wait.disconnect();
    notice.hidden = false;
  }, { rootMargin: '-45% 0px 0px' });
  wait.observe(select('#now'));
}
selectAll('a[href^="tel:"]').forEach(link => link.addEventListener('click', () => goal('call')));
selectAll('.ways a[href*="t.me"]').forEach(link => link.addEventListener('click', () => goal('telegram')));
selectAll('.ways a[href*="wa.me"]').forEach(link => link.addEventListener('click', () => goal('whatsapp')));
