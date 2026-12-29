'use strict';

const select = selector => document.querySelector(selector);
const selectAll = selector => [...document.querySelectorAll(selector)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// В Chrome на iPhone и во встроенных браузерах от нажатия выезжает панель, окно меняет высоту, и вся страница прыгала.
// Поэтому на телефоне высота экрана запоминается и меняется, только когда телефон повернули
const root = document.documentElement;
let screenWidth = root.clientWidth;
function holdHeight() {
  const ruler = document.createElement('div');
  ruler.style.cssText = 'position:absolute;height:100svh;visibility:hidden';
  document.body.append(ruler);
  root.style.setProperty('--svh', ruler.offsetHeight / 100 + 'px');
  ruler.remove();
}

if (matchMedia('(hover: none), (pointer: coarse)').matches) {
  holdHeight();
  window.addEventListener('resize', () => {
    if (root.clientWidth === screenWidth) return;
    screenWidth = root.clientWidth;
    holdHeight();
    // iPhone сообщает новую высоту не сразу после поворота
    setTimeout(() => {
      holdHeight();
      measure();
    }, 400);
  });
}

const imageUrl = name => 'assets/' + name + '.webp';

function addPhoto(container, name) {
  const image = new Image();
  image.loading = 'lazy'; // грузится, только когда до него почти долистали
  image.decoding = 'async';
  image.src = imageUrl(name);
  image.alt = '';
  select(container).append(image);
  return image;
}

// Вызывает action один раз при подходе к блоку, по умолчанию чуть больше чем за полэкрана
function whenNear(selector, action, margin = '65% 0px') {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    action();
  }, { rootMargin: margin });
  observer.observe(select(selector));
}

// 3D-сцены тяжёлые, поэтому их файлы загружаются только при подходе к блоку
const loaded = {};
function loadScript(file) {
  loaded[file] ??= new Promise((done, fail) => {
    const script = document.createElement('script');
    script.src = file;
    script.onload = done;
    script.onerror = fail;
    document.body.append(script);
  });
  return loaded[file];
}
async function loadScene(...files) {
  for (const file of files) await loadScript(file);
}
const small = matchMedia('(max-width: 720px)').matches;
const mixerFiles = ['assets/three.min.js', small ? 'assets/flx10-textures-phone.js' : 'assets/flx10-textures.js', 'mixer.js?v=115'];
const bottleFiles = ['assets/three.min.js', 'champagne.js?v=56'];

whenNear('#calendar', () => loadScene(...bottleFiles).catch(() => {}), '110% 0px'); // без бутылки остаётся список

// Сначала открывается сама страница, потом файлы 3D тихо скачиваются заранее, чтобы микшер был готов к моменту, когда до него долистают
window.addEventListener('load', () => setTimeout(() => {
  whenNear('#partners', () => {
    loadScene(...mixerFiles).catch(() => spinPhotos());
    // если 3D за это время не запустилось, микшер крутится на готовых кадрах
    setTimeout(() => {
      if (!select('.mixer').classList.contains('ready')) spinPhotos();
    }, 12000);
  }, '150% 0px');
  if (navigator.connection?.saveData) return;
  const bottlePhoto = small ? 'assets/bottle-phone.webp' : 'assets/bottle.webp';
  new Set([...bottleFiles, bottlePhoto, ...mixerFiles]).forEach(file => {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = file === bottlePhoto ? 'image' : 'script';
    link.fetchPriority = 'low';
    link.href = file;
    document.head.append(link);
  });
}, 300));

// Запасной микшер: 90 готовых кадров по кругу. Нужен, если телефон не справился с 3D
const SPIN = 90;
let spinning = false;
window.spinPhotos = spinPhotos;
function spinPhotos() {
  if (spinning) return;
  spinning = true;
  const stage = select('.mixer');
  const section = select('#partners');
  const canvas = document.createElement('canvas'); // старый холст мог остаться занят 3D
  canvas.width = canvas.height = 500;
  canvas.className = 'frames';
  const pen = canvas.getContext('2d');
  const frames = Array.from({ length: SPIN }, (_, index) => {
    const image = new Image();
    image.src = 'assets/flx10/' + index + '.webp';
    return image;
  });
  let visible = false;
  let running = false;
  let before = 0;
  let idle = 0;
  let place = null;
  let shown = null;

  function draw(now) {
    if (!visible) {
      running = false;
      return;
    }
    const dt = clamp((now - before) / 1000 / 0.05) * 0.05; // первый кадр бывает раньше отсчёта, минус недопустим
    before = now;
    if (!calm) idle += dt * 6.5; // кадров в секунду без прокрутки, скорость как у 3D
    const { top, height } = section.getBoundingClientRect();
    const target = clamp((window.viewHeight - top) / (height + window.viewHeight)) * 1.5 * SPIN;
    place = place === null ? target : place + (target - place) * (1 - Math.exp(-dt * 7));
    const at = (place + idle) % SPIN;
    const image = frames[Math.floor(at)];
    if (image !== shown && image.complete && image.naturalWidth) {
      shown = image;
      pen.clearRect(0, 0, 500, 500);
      pen.drawImage(image, 0, 0);
      stage.classList.add('photos');
    }
    requestAnimationFrame(draw);
  }

  stage.append(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible || running) return;
    running = true;
    before = performance.now();
    requestAnimationFrame(draw);
  }).observe(section);
}

// Следит за частотой кадров: если устройство не успевает, снижает чёткость 3D.
// 30 кадров в секунду не считаются медленными: столько iPhone даёт в режиме экономии заряда
window.steadyFrames = (change, giveUp = () => {}) => {
  let frames = 0;
  let slow = 0;
  let share = 1;
  return dt => {
    frames += 1;
    if (dt > 0.04) slow += 1;
    if (frames < 45) return;
    if (slow > 22 && share > 0.7) {
      share *= 0.8;
      change(share);
    } else if (slow > 34) giveUp();
    frames = slow = 0;
  };
};

// Короткие предлоги не остаются одни в конце строки
const tidy = text => text.replace(/(^|[\s«])([а-яё]{1,3}) /gi, '$1$2\u00a0').replace('бренд-события', 'бренд\u2060-\u2060события');

// Навигация
const navigation = select('nav');
const menuButton = select('#toggle');

function setMenu(open) {
  navigation.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', String(open));
}

menuButton.onclick = () => setMenu(!navigation.classList.contains('open'));
navigation.onclick = () => setMenu(false);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') setMenu(false);
});

// Логотипы стоят вокруг микшера, слева направо и сверху вниз
// [файл в assets/partners, название, ширина : высота]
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
  const logo = addPhoto('.logos', 'partners/' + file);
  logo.alt = name;
  // одинаковая площадь, чтобы широкие и высокие логотипы смотрелись ровно
  logo.style.setProperty('--size', Math.min(1, Math.sqrt(ratio / 5.6)).toFixed(3));
  logo.style.setProperty('--ratio', ratio);
});

// Услуги: название, текст, фото и описание фото
const stories = [
  {
    name: 'Организация',
    text: 'Идея, сценарий, смета, площадка и приглашения. В день события рядом будет координатор: он следит за временем и подрядчиками.',
    photo: 'service-team',
    alt: 'Накрытые столы во дворе перед началом праздника'
  },
  {
    name: 'Ведущий',
    text: 'Живое общение с гостями, а не чтение по бумажке. Сценарий напишем под вашу компанию, добавим конкурсы и интерактив.',
    photo: 'service-host',
    alt: 'Микрофон на сцене, вокруг огни зала'
  },
  {
    name: 'Шоу и артисты',
    text: 'Диджей, MC на танцполе, танцевальное и огненное шоу, кавер-группа. Программу соберём под ваше событие.',
    photo: 'service-show',
    alt: 'Артистка огненного шоу выдувает пламя'
  },
  {
    name: 'Кейтеринг',
    text: 'От лёгких закусок до банкета: фуршет, бар, торт, напитки для встречи гостей. С вами будут официанты и бармены.',
    photo: 'service-catering',
    alt: 'Официант предлагает гостям закуски'
  },
  {
    name: 'Оформление',
    text: 'Декорации, цветы, фотозона, украшение столов и праздничная подсветка. Всё в одном стиле, от входа до сцены.',
    photo: 'service-decor',
    alt: 'Стол с высокими букетами живых цветов'
  },
  {
    name: 'Оборудование',
    text: 'Звук, сценический свет, экраны, сцена, дым и спецэффекты. Привезём, подключим и настроим.',
    photo: 'service-sound',
    alt: 'Звукорежиссёр за пультом во время концерта'
  },
  {
    name: 'Фото и видео',
    text: 'Портреты гостей, обработанные снимки, ролик о событии и короткие видео для соцсетей.',
    photo: 'service-film',
    alt: 'Фотограф снимает пару, кадр виден на экране камеры'
  }
];
// Слева список услуг, справа фото и текст выбранной. Все лежат друг на друге, поэтому при выборе ничего не прыгает
const storyViews = stories.map((story, index) => {
  const button = document.createElement('button');
  button.textContent = story.name;
  select('.names').append(button);

  const view = document.createElement('figure');
  const photo = new Image(1200, 1200);
  photo.loading = 'lazy';
  photo.decoding = 'async';
  photo.sizes = '(max-width: 720px), (max-aspect-ratio: 4/5) 92vw, 44vw';
  photo.srcset = imageUrl(story.photo + '-small') + '?v=116 760w, ' + imageUrl(story.photo) + '?v=116 1200w';
  photo.alt = story.alt;
  const words = document.createElement('figcaption');
  words.textContent = tidy(story.text);
  if (story.photo === 'service-sound') photo.style.objectPosition = '50% 15%'; // на телефоне видно лучи света
  view.append(photo, words);
  select('.stories').append(view);

  const show = () => showStory(index);
  button.onclick = show;
  button.onfocus = show;
  // мышью достаточно навести
  button.onpointerenter = event => { if (event.pointerType === 'mouse') show(); };
  return { button, view, photo };
});

function showStory(chosen) {
  storyViews.forEach(({ button, view }, index) => {
    button.setAttribute('aria-pressed', index === chosen);
    view.classList.toggle('shown', index === chosen);
  });
}

showStory(0);
// Остальные фото загружаются при подходе к блоку, чтобы выбор услуги срабатывал сразу
whenNear('#history', () => storyViews.forEach(({ photo }) => { photo.loading = 'eager'; }));

// Просмотр фотографий
const dialog = select('dialog');

const fullVideo = select('dialog video');

function showPhoto(source, title) {
  dialog.classList.remove('watching');
  select('dialog img').src = source;
  select('dialog p').textContent = title;
  dialog.showModal();
}

dialog.onclick = event => {
  if (event.target !== fullVideo) dialog.close();
};
dialog.onclose = () => fullVideo.pause();
selectAll('.shot').forEach(shot => {
  const photo = shot.firstElementChild;
  shot.onclick = () => showPhoto(photo.dataset.full, photo.alt);
});

// Фото и видео нельзя сохранить через меню, долгим нажатием или перетащить на компьютер
const guarded = 'img, video, canvas, .photo, .shot, #gallery .strip, .film, .stories, dialog';
['contextmenu', 'dragstart'].forEach(type => document.addEventListener(type, event => {
  if (event.target.closest?.(guarded)) event.preventDefault();
}));

// Первый экран: площадка сначала тёмная, свет включается, когда загрузился освещённый снимок
const room = select('.room');
const lit = new Image();
lit.src = matchMedia('(max-aspect-ratio: 69/100)').matches ? 'assets/evening-phone.webp' : 'assets/evening.webp';
lit.decode().catch(() => {}).then(() => {
  room.classList.add(calm ? 'done' : 'on');
  // Когда горит всё, остаётся один снимок без масок
  room.lastElementChild.addEventListener('animationend', () => { room.className = 'room done'; });
});

// Ролик: на странице идёт без звука, пока виден, по нажатию открывается целиком со звуком
const film = select('.film');
const loopVideo = select('.film video');
// На телефоне и планшете стоя идёт вертикальная версия ролика
const portrait = matchMedia('(max-width: 720px), (max-aspect-ratio: 4/5)');

function fitFilm() {
  film.classList.toggle('upright', portrait.matches);
  dialog.classList.toggle('upright', portrait.matches);
}

fitFilm();
loopVideo.muted = true;

new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting || calm) {
    loopVideo.pause();
    return;
  }
  const source = portrait.matches ? 'assets/reel-loop-phone.mp4' : 'assets/reel-loop.mp4';
  if (loopVideo.getAttribute('src') !== source) loopVideo.src = source;
  loopVideo.play().catch(() => {});
}, { rootMargin: '30% 0px' }).observe(film);
whenNear('.film', () => { loopVideo.poster = portrait.matches ? 'assets/reel-poster-phone.webp' : 'assets/reel-poster.webp'; });

film.onclick = () => {
  const source = portrait.matches ? 'assets/reel-phone.mp4' : 'assets/reel.mp4';
  if (fullVideo.getAttribute('src') !== source) fullVideo.src = source;
  dialog.classList.add('watching');
  select('dialog p').textContent = 'MADEVENTS. Энергия без границ.';
  dialog.showModal();
  fullVideo.currentTime = 0;
  fullVideo.play().catch(() => {});
};

// Телефон повернули: берём ролик под новое положение экрана
portrait.addEventListener('change', () => {
  fitFilm();
  if (!loopVideo.src) return;
  loopVideo.poster = portrait.matches ? 'assets/reel-poster-phone.webp' : 'assets/reel-poster.webp';
  loopVideo.src = portrait.matches ? 'assets/reel-loop-phone.mp4' : 'assets/reel-loop.mp4';
  if (!calm) loopVideo.play().catch(() => {});
});

// Частые вопросы: [вопрос, ответ, коротко для телефона]
const questions = [
  ['Как формируется стоимость?', 'Всё зависит от мероприятия: формата, числа гостей, площадки и техники. Расскажите о событии, и мы составим смету под вас.', 'Как формируется стоимость?'],
  ['Нужна ли предоплата?', 'Да, предоплата 50%.', 'Предоплата?'],
  ['Работаете ли вы в других городах?', 'Да, работаем по всей России.', 'Другие города?'],
  ['Можно ли работать по договору и безналу?', 'Да, работаем официально как ИП, заключаем договор и принимаем безналичную оплату.', 'Договор, безнал?'],
  ['За сколько нужно бронировать дату?', 'Чем раньше, тем больше выбор площадок и артистов. Напишите дату, и мы ответим, свободна ли она.', 'Бронь даты?'],
  ['Как оставить заявку?', 'Заполните форму внизу страницы, напишите в Telegram или WhatsApp либо позвоните.', 'Как заказать?']
];
const asks = select('.asks');
const messages = select('.messages');
const talk = select('.talk');

// Переписка начинается сверху. Когда место кончилось, она плавно поднимается на высоту нового сообщения
function lift(edit) {
  const before = messages.offsetTop + new DOMMatrix(getComputedStyle(messages).transform).m42;
  edit();
  const grown = before - messages.offsetTop;
  talk.classList.toggle('long', messages.offsetHeight > talk.clientHeight);
  messages.getAnimations().forEach(motion => motion.cancel());
  if (calm || grown < 1) return;
  messages.animate({ transform: ['translateY(' + grown + 'px)', 'none'] }, { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

function bubble(side, content) {
  const message = document.createElement('div');
  const inside = document.createElement('span');
  message.className = 'message ' + side;
  inside.append(content);
  message.append(inside);
  return message;
}

// Вопрос и сразу ответ. Если этот ответ ещё виден, он не повторяется, а коротко выделяется
const answers = new Map();

function ask(button, question, answer) {
  asks.querySelector('.now')?.classList.remove('now');
  button.classList.add('asked', 'now');
  const old = answers.get(question);
  if (old && old.getBoundingClientRect().top >= talk.getBoundingClientRect().top) {
    if (!calm) old.animate({ transform: ['none', 'scale(1.04)', 'none'] }, 350);
    return;
  }
  const reply = bubble('team', tidy(answer));
  lift(() => messages.append(bubble('guest', tidy(question)), reply));
  answers.set(question, reply);
}

questions.forEach(([question, answer, short]) => {
  const button = document.createElement('button');
  // На компьютере вопрос целиком, на телефоне коротко: так все помещаются на экран
  [['full', question], ['short', short]].forEach(([name, text]) => {
    const label = document.createElement('span');
    label.className = name;
    label.textContent = tidy(text);
    button.append(label);
  });
  button.setAttribute('aria-label', question);
  button.onclick = () => ask(button, question, answer);
  asks.append(button);
});

// Про цену и предоплату спрашивают чаще всего, эти ответы видны сразу. На маленьком экране помещается только первый
asks.children[0].click();
if (messages.offsetHeight * 1.5 < talk.clientHeight) asks.children[1].click();

// Форматы для заявки
const formats = [
  'Свадьбы',
  'Корпоративы',
  'Дни рождения и юбилеи',
  'Клубы, рестораны и бары',
  'Фестивали и Open Air',
  'Презентации и бренд-события',
  'Частные и тематические вечеринки',
  'Новогодние события',
  'Другое'
];
const formatField = select('form select');
formats.forEach(title => formatField.add(new Option(title)));

// Что мы организуем: [название на экране, формат в заявке]. Название ведёт к форме, где этот формат уже выбран
[
  ['Свадьбы', 'Свадьбы'],
  ['Корпоративы', 'Корпоративы'],
  ['Дни рождения и юбилеи', 'Дни рождения и юбилеи'],
  ['Вечеринки', 'Частные и тематические вечеринки'],
  ['Фестивали', 'Фестивали и Open Air'],
  ['Презентации', 'Презентации и бренд-события']
].forEach(([title, format]) => {
  const row = document.createElement('a');
  row.className = 'format';
  row.href = '#contact';
  const heading = document.createElement('h3');
  heading.textContent = tidy(title);
  row.append(heading);
  row.onclick = () => { formatField.value = format; };
  select('.formats').append(row);
});

// Лента, которую листают пальцем, стрелками или мышью: фото и отзывы
function makeStrip(section) {
  const strip = select(section + ' .strip');
  const [back, next] = selectAll(section + ' .arrows button');
  const edge = () => strip.scrollWidth - strip.clientWidth;
  const places = () => [...strip.children].map(item => Math.min(edge(), item.offsetLeft - strip.firstElementChild.offsetLeft));

  const update = () => {
    back.disabled = strip.scrollLeft < 4;
    next.disabled = strip.scrollLeft > edge() - 4;
  };
  back.onclick = () => strip.scrollTo({ left: places().findLast(place => place < strip.scrollLeft - 4) ?? 0, behavior });
  next.onclick = () => strip.scrollTo({ left: places().find(place => place > strip.scrollLeft + 4) ?? edge(), behavior });
  strip.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(strip);
  update();
  return strip;
}
const behavior = calm ? 'auto' : 'smooth';

// Новое фото: положить assets/gallery-имя-small.webp (квадрат 720, для телефона) и assets/gallery-имя.webp (целиком) и добавить строку с его размером
const gallery = select('#gallery .strip');
let dragged = false;
[
  ['host', 'Mademin на сцене с микрофоном', 1400, 1078],
  ['guests', 'Mademin и гости вечера', 1400, 933],
  ['roof', 'Диджей-сет на крыше с видом на ночной город', 1400, 791],
  ['toast', 'Гостья с бокалом у стола с закусками', 853, 1280],
  ['singers', 'Mademin и артистки на сцене', 1400, 933],
  ['dance', 'Mademin танцует у пульта под диско-шарами', 1400, 933],
  ['couple', 'Гости у барной стойки', 853, 1280],
  ['awards', 'Награждение на сцене', 1400, 933],
  ['party', 'Общее фото с гостями', 1280, 853],
  ['set', 'Mademin за пультом', 1400, 933],
  ['bar', 'Гостья у бара', 1280, 853],
  ['entrance', 'Mademin среди гостей', 853, 1280],
  ['evening', 'Гости за праздничным столом', 1280, 853],
  ['stage', 'Сцена и зал во время вечера', 1400, 933],
  ['pair', 'Гости на банкете', 1280, 853]
].forEach(([name, title, width, height]) => {
  const button = document.createElement('button');
  button.setAttribute('aria-label', 'Открыть фото: ' + title);
  const picture = document.createElement('picture');
  const square = document.createElement('source');
  square.media = '(max-width: 720px), (max-aspect-ratio: 4/5)';
  square.srcset = imageUrl('gallery-' + name + '-small');
  const photo = new Image(width, height);
  photo.loading = 'lazy';
  photo.decoding = 'async';
  photo.alt = title;
  photo.style.setProperty('--ratio', width / height);
  picture.append(square, photo);
  photo.src = imageUrl('gallery-' + name);
  button.append(picture);
  button.onclick = () => { if (!dragged) showPhoto(imageUrl('gallery-' + name), title); };
  gallery.append(button);
});
makeStrip('#gallery');
makeStrip('#reviews');

// Мышью ленту фото можно тянуть, на телефоне её листает сам браузер
let grabbed = null;
gallery.onpointerdown = event => {
  dragged = false;
  if (event.pointerType === 'mouse' && !event.button) grabbed = { x: event.clientX, from: gallery.scrollLeft };
};
window.addEventListener('pointermove', event => {
  if (!grabbed) return;
  const shift = grabbed.x - event.clientX;
  if (Math.abs(shift) > 6) dragged = true;
  if (dragged) gallery.scrollLeft = grabbed.from + shift;
});
window.addEventListener('pointerup', () => { grabbed = null; });

// Соцсети и почта: каждая под своей иконкой в блоке «Контакты».
// Пока ссылка пустая, иконка не показывается. Почта: 'mailto:адрес'
const socials = [
  ['Telegram', 'telegram', 'https://t.me/mademin_official',
    'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z'],
  ['Instagram', 'instagram', 'https://www.instagram.com/mademin_official/',
    'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077'],
  ['WhatsApp', 'whatsapp', 'https://wa.me/79851405440',
    'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z'],
  ['Звонок', 'phone', 'tel:+79851405440',
    'M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24 11.4 11.4 0 0 0 3.57.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02z'],
  ['Почта', 'mail', '',
    'M2.4 4h19.2C22.9 4 24 5.1 24 6.4v.35l-12 7.5L0 6.75V6.4C0 5.1 1.1 4 2.4 4zM0 9.1l11.36 7.1a1.2 1.2 0 0 0 1.28 0L24 9.1v8.5c0 1.3-1.1 2.4-2.4 2.4H2.4A2.4 2.4 0 0 1 0 17.6z']
];
selectAll('.social').forEach(place => {
  socials.filter(([, , link]) => link).forEach(([name, kind, link, shape]) => {
    const item = document.createElement('a');
    item.href = link;
    item.className = kind;
    if (link.startsWith('http')) {
      item.target = '_blank';
      item.rel = 'noopener';
    }
    item.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + shape + '"/></svg>' + name;
    place.append(item);
  });
});

// Форма открывает Telegram с готовым текстом, отправляет его сам клиент.
// Если Telegram не открылся, под кнопкой остаётся запасной путь: позвонить или скопировать заявку
const spare = select('.spare');
const spareNote = select('.spare p');
const spareText = select('.spare textarea');
const ownNumber = '+7\u00a0985\u00a0140\u201154\u201140'; // не переносится на другую строку

select('form').onsubmit = event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.target));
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

select('.spare button').onclick = async () => {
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

// Яндекс Метрика. Включается только после «Принять». Если номер убрать, счётчика на сайте не будет
const counter = '44147844';
const consentKey = 'cookies-' + (counter || 'none');
const notice = select('.notice');
select('.notice p').innerHTML = tidy(counter
  ? 'Включить Яндекс Метрику? Она ставит куки.'
  : 'Сейчас сайт куки не ставит. Позже появится Яндекс Метрика, она включится, только если вы разрешите.')
  + ' <a href="privacy.html">Подробнее</a>';

// Браузер может запретить память, тогда плашка просто спросит в следующий раз
function readConsent() {
  try {
    return localStorage.getItem(consentKey);
  } catch {
    return null;
  }
}

function startCounter() {
  window.ym = function () { (window.ym.a ||= []).push(arguments); };
  window.ym.l = Date.now();
  loadScript('https://mc.yandex.ru/metrika/tag.js').catch(() => {});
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

selectAll('.notice button').forEach((button, index) => {
  button.onclick = () => {
    const accepted = index === 0;
    try {
      localStorage.setItem(consentKey, accepted ? 'yes' : 'no');
    } catch { /* память запрещена */ }
    notice.hidden = true;
    calledUp = false;
    if (accepted && counter && !window.ym) startCounter();
    if (!accepted && window.ym) forgetCounter();
  };
});
let calledUp = false; // плашку открыли кнопкой внизу сайта
select('.papers button').onclick = () => {
  calledUp = true;
  notice.classList.remove('form');
  notice.hidden = false;
};

if (counter && readConsent() === 'yes') startCounter();
if (!readConsent()) window.addEventListener('load', () => setTimeout(() => { notice.hidden = false; }, 1200));

selectAll('a[href^="tel:"]').forEach(link => link.addEventListener('click', () => goal('call')));
selectAll('.social .telegram').forEach(link => link.addEventListener('click', () => goal('telegram')));
selectAll('.social .whatsapp').forEach(link => link.addEventListener('click', () => goal('whatsapp')));

// Анимации при прокрутке
const clamp = value => Math.max(0, Math.min(1, value));

const home = select('#home');
const contactSection = select('#contact');

let queued = 0;

function measure() {
  // Высота экрана без панели браузера. innerHeight меняется, когда панель на телефоне выезжает от нажатия, и всё прыгало
  window.viewHeight = home.offsetHeight;
  queueFrame();
}

// Один кадр прокрутки. Сначала всё измеряем, потом меняем: так браузеру не приходится пересчитывать страницу
function scrollFrame() {
  queued = 0;
  const view = window.viewHeight;
  const scrolled = window.scrollY;
  const filmTop = film.getBoundingClientRect().top;
  const contactTop = contactSection.getBoundingClientRect().top;

  // Плашка про куки не закрывает кнопку на первом экране, а на телефоне и форму
  notice.classList.toggle('home', scrolled < view * 0.6);
  notice.classList.toggle('form', !calledUp && contactTop < view * 0.8);
  if (scrolled < view * 1.1 && !calm) home.style.setProperty('--leave', clamp(scrolled / view).toFixed(3));

  if (filmTop < view * 1.2) film.style.setProperty('--open', clamp(1 - filmTop / view).toFixed(3));
}

function queueFrame() {
  queued ||= requestAnimationFrame(scrollFrame);
}

window.addEventListener('scroll', queueFrame, { passive: true });
window.addEventListener('resize', measure);
window.addEventListener('load', measure);
document.addEventListener('transitionend', queueFrame);
measure();

// Второй экран появляется один раз, когда до него докрутили
{
  const about = select('#about');
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    about.classList.add('seen');
    observer.disconnect();
  }, { threshold: 0.3 });
  observer.observe(about);

  // При прокрутке левое фото едет вниз, правое вверх
  let move = null;
  let watching = false;
  let before = 0;
  const slide = now => {
    if (!watching) return;
    const follow = 1 - Math.exp(-Math.min(100, now - before) / 110);
    before = now;
    const { top, height } = about.getBoundingClientRect();
    const target = clamp((window.viewHeight - top) / (window.viewHeight + height)) * 2 - 1;
    move = move === null ? target : move + (target - move) * follow;
    about.style.setProperty('--move', move.toFixed(4));
    requestAnimationFrame(slide);
  };
  if (!calm) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === watching) return;
      watching = entry.isIntersecting;
      if (watching) requestAnimationFrame(slide);
      else move = null;
    }).observe(about);
  }
}
