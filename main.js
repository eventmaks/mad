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
const mixerFiles = ['assets/three.min.js', small ? 'assets/flx10-textures-phone.js' : 'assets/flx10-textures.js', 'mixer.js?v=54'];
const bottleFiles = ['assets/three.min.js', 'champagne.js?v=54'];

whenNear('#calendar', () => loadScene(...bottleFiles).catch(() => {})); // без бутылки остаётся список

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
  new Set([...mixerFiles, ...bottleFiles, bottlePhoto]).forEach(file => {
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
    const target = clamp((window.viewHeight - top) / (height + window.viewHeight)) * 2 * SPIN;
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

// Логотипы идут сверху вниз по обе стороны от микшера. Первые 4 крупнее.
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
partners.forEach(([file, name, ratio], index) => {
  const logo = addPhoto('.logos', 'partners/' + file);
  logo.alt = name;
  // одинаковая площадь, чтобы широкие и высокие логотипы смотрелись ровно
  logo.style.setProperty('--size', Math.min(1, Math.sqrt(ratio / 5.6)).toFixed(3));
  logo.style.setProperty('--ratio', ratio);
  logo.style.setProperty('--i', index);
  if (index < 4) logo.className = 'main';
});

// Услуги: название, текст, фото и описание фото
const stories = [
  {
    name: 'Организация',
    text: 'Берём всю подготовку на себя, вы приходите на готовый праздник. Придумаем идею и сценарий, составим смету, подберём площадку, разошлём приглашения и встретим гостей. Следим за таймингом и подрядчиками, а в день события рядом будет координатор.',
    photo: 'service-team',
    alt: 'Координатор следит, как готовят банкетный зал'
  },
  {
    name: 'Ведущий',
    text: 'Живое общение с гостями, а не чтение по бумажке. Проведём свадьбу, юбилей, корпоратив, день рождения, презентацию или открытие. Напишем сценарий под вашу компанию, добавим конкурсы и интерактив.',
    photo: 'service-host',
    alt: 'Ведущий с микрофоном перед гостями'
  },
  {
    name: 'Шоу и артисты',
    text: 'Шоу на любой вкус: диджей, MC на танцполе, танцевальное и огненное шоу, кавер-группа. Программу обсудим и соберём под ваше событие. Любое другое шоу возможно по договорённости.',
    photo: 'service-show',
    alt: 'Огненное шоу на открытой площадке'
  },
  {
    name: 'Кейтеринг',
    text: 'Накроем стол под ваш формат, от лёгких закусок до банкета. Фуршет, бар и коктейли, торт и сладкий стол, напитки для встречи гостей. С вами будут официанты и бармены.',
    photo: 'service-catering',
    alt: 'Официант выставляет закуски на фуршетный стол'
  },
  {
    name: 'Оформление',
    text: 'Пространство в стиле вашего события, от входа до сцены. Декорации, цветы и фотозона, украшение столов, оформление входа и праздничная подсветка.',
    photo: 'service-decor',
    alt: 'Длинный стол с живыми цветами и свечами'
  },
  {
    name: 'Оборудование',
    text: 'Оборудование есть: звук, сценический свет, экраны, сцена, дым и спецэффекты, микрофоны и пульт диджея. Привезём, подключим и настроим.',
    photo: 'service-sound',
    alt: 'Звукорежиссёр за пультом перед сценой'
  },
  {
    name: 'Фото и видео',
    text: 'Фотограф и видеограф, чтобы пережить этот вечер ещё раз. Снимем портреты гостей, обработаем снимки, смонтируем ролик о событии и короткие видео для соцсетей.',
    photo: 'service-film',
    alt: 'Видеограф снимает танцующих гостей'
  }
];
const storyPhotos = stories.map(story => {
  const photo = addPhoto('.reel', story.photo);
  photo.alt = story.alt;
  return photo;
});
// Фото стопкой за краем кадра, поэтому загружаем их все сразу при подходе к блоку
whenNear('#history', () => storyPhotos.forEach(photo => { photo.loading = 'eager'; }));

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
const guarded = 'img, video, canvas, .photo, .shot, .wheel, .film, .reel, dialog';
['contextmenu', 'dragstart'].forEach(type => document.addEventListener(type, event => {
  if (event.target.closest?.(guarded)) event.preventDefault();
}));

// Первый экран: зал сначала тёмный, свет включается, когда загрузился освещённый снимок
const room = select('.room');
const lit = new Image();
lit.src = matchMedia('(max-aspect-ratio: 79/100)').matches ? 'assets/hall-phone.webp' : 'assets/hall.webp';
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
  ['Что входит в организацию?', 'Всё от идеи до самого праздника: сценарий, смета, площадка, ведущий, артисты, кейтеринг, оформление, техника, фото и видео. Можно заказать всё сразу или только часть.', 'Что входит?'],
  ['Есть ли у вас своё оборудование?', 'Да: звук, сценический свет, экраны, сцена, дым и спецэффекты, микрофоны и пульт диджея. Привезём, подключим и настроим.', 'Оборудование?'],
  ['Можно ли работать по договору и безналу?', 'Да, работаем официально как ИП, заключаем договор и принимаем безналичную оплату.', 'Договор, безнал?'],
  ['За сколько нужно бронировать дату?', 'Чем раньше, тем больше выбор площадок и артистов. Напишите дату, и мы ответим, свободна ли она.', 'Бронь даты?'],
  ['Как оставить заявку?', 'Заполните форму внизу страницы, напишите в Telegram или WhatsApp либо позвоните.', 'Как заказать?']
];
const asks = select('.asks');
const messages = select('.messages');
const waiting = []; // вопросы, на которые ещё не ответили
let answering = false;

const pause = time => new Promise(done => setTimeout(done, calm ? 0 : time));

// Меняет переписку так, чтобы всё плавно поднялось на высоту нового сообщения и ни разу не пошло вниз
function lift(edit) {
  const height = messages.offsetHeight;
  const shift = new DOMMatrix(getComputedStyle(messages).transform).m42;
  edit();
  const grown = messages.offsetHeight - height + shift;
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

// Вопрос уходит в переписку, собеседник «печатает», затем на месте точек появляется ответ
async function answerAll() {
  if (answering) return;
  answering = true;
  while (waiting.length) {
    const [question, answer] = waiting.shift();
    lift(() => messages.append(bubble('guest', tidy(question))));
    await pause(500);
    const dots = document.createElement('span');
    dots.className = 'dots';
    dots.setAttribute('aria-hidden', 'true');
    dots.append(...Array.from({ length: 3 }, () => document.createElement('i')));
    const typing = bubble('team', dots);
    lift(() => messages.append(typing));
    await pause(900);
    lift(() => typing.replaceWith(bubble('team answer', tidy(answer))));
    await pause(350);
  }
  answering = false;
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
  button.onclick = () => {
    asks.querySelector('.now')?.classList.remove('now');
    button.classList.add('asked', 'now');
    waiting.push([question, answer]);
    answerAll();
  };
  asks.append(button);
});

// Первый вопрос задаётся сам, когда до переписки долистали
const firstAsk = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  firstAsk.disconnect();
  asks.firstChild.click();
}, { threshold: 0.4 });
firstAsk.observe(select('.talk'));

// Форматы мероприятий: [название, пояснение]
const formats = [
  ['Свадьбы', 'От встречи гостей до последнего танца'],
  ['Корпоративы', 'Для команды, партнёров и клиентов'],
  ['Дни рождения и юбилеи', 'Праздник под вашу компанию'],
  ['Клубы, рестораны и бары', 'Вечеринки под атмосферу заведения'],
  ['Фестивали и Open Air', 'Большая сцена и живая энергия'],
  ['Презентации и бренд-события', 'Событие под задачу бренда'],
  ['Частные и тематические вечеринки', 'Настроение и образы под вашу тему'],
  ['Новогодние события', 'Праздник для своих или всей компании']
];
const list = select('.formats');
const formatField = select('form select');

formats.forEach(([title, note]) => {
  formatField.add(new Option(title));

  // Строка ведёт к форме, где этот формат уже выбран
  const row = document.createElement('a');
  row.className = 'format';
  row.href = '#contact';
  const details = document.createElement('div');
  const heading = document.createElement('h3');
  heading.textContent = tidy(title);
  details.append(heading, tidy(note));
  row.append(details);
  row.onclick = () => { formatField.value = title; };
  list.append(row);
});
formatField.add(new Option('Другое'));

// Круговая галерея с поддержкой свайпов
const wheel = select('.wheel');
// Новое фото: положить assets/gallery-имя-small.webp (квадрат 720) и assets/gallery-имя.webp (целиком) и добавить строку
const photos = [
  ['host', 'Mademin на сцене с микрофоном'],
  ['guests', 'Mademin и гости вечера'],
  ['roof', 'Диджей-сет на крыше с видом на ночной город'],
  ['toast', 'Гостья с бокалом у стола с закусками'],
  ['singers', 'Mademin и артистки на сцене'],
  ['dance', 'Mademin танцует у пульта под диско-шарами'],
  ['couple', 'Гости у барной стойки'],
  ['awards', 'Награждение на сцене'],
  ['party', 'Общее фото с гостями'],
  ['set', 'Mademin за пультом'],
  ['bar', 'Гостья у бара'],
  ['entrance', 'Mademin среди гостей'],
  ['evening', 'Гости за праздничным столом'],
  ['stage', 'Сцена и зал во время вечера'],
  ['pair', 'Гости на банкете']
].map(([name, title]) => {
  const photo = new Image();
  photo.loading = 'lazy';
  photo.decoding = 'async';
  photo.alt = title;
  photo.dataset.small = imageUrl('gallery-' + name + '-small');
  photo.dataset.full = imageUrl('gallery-' + name);
  wheel.append(photo);
  return photo;
});

let currentPhoto = 0;
let startX = 0;

function rotateGallery(step) {
  const total = photos.length;
  const middle = Math.floor(total / 2);
  currentPhoto = (currentPhoto + step + total) % total;
  photos.forEach((photo, index) => {
    const offset = (index - currentPhoto + total + middle) % total - middle;
    // загружаются только видимые фото и по одному с запасом
    if (Math.abs(offset) < 4 && !photo.src) photo.src = photo.dataset.small;
    photo.style.transform = 'rotate(' + offset * 42 + 'deg)';
    photo.style.filter = offset ? 'grayscale(1)' : 'none';
    photo.style.opacity = Math.abs(offset) > 2 ? 0 : 1;
    photo.style.zIndex = 5 - Math.abs(offset);
  });
}

rotateGallery(0);
selectAll('#gallery button').forEach((button, index) => {
  button.onclick = () => rotateGallery(index ? 1 : -1);
});

let swiped = false;
wheel.onpointerdown = event => {
  startX = event.clientX;
  swiped = false;
  wheel.setPointerCapture(event.pointerId);
};

wheel.onpointerup = event => {
  const delta = startX - event.clientX;
  if (event.button || Math.abs(delta) < 8) return;
  swiped = true;
  rotateGallery(Math.sign(delta));
};

// Открываем по click, а не раньше: иначе на телефоне этот же click попадал в открытое фото и сразу его закрывал
wheel.onclick = () => {
  if (!swiped) showPhoto(photos[currentPhoto].dataset.full, photos[currentPhoto].alt);
};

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
let previousStory = -1;
const brand = select('.brand');
const clientLogos = selectAll('.logos img');

// Услуги сменяются мягко: текст гаснет, меняется и проявляется снова
const historyPin = select('#history .pin');
let storyTimer = 0;
const narrow = matchMedia('(max-width: 720px), (max-aspect-ratio: 4/5)');

// Под текст оставлено место по самой длинной услуге, чтобы фото и кнопка не прыгали, когда текст меняется
function fitWords() {
  const words = select('#history p');
  const current = words.textContent;
  words.style.minHeight = 0;
  const longest = Math.max(...stories.map(story => {
    words.textContent = tidy(story.text);
    return words.offsetHeight;
  }));
  words.textContent = current;
  words.style.minHeight = '';
  historyPin.style.setProperty('--words', longest + 'px');
}

function showStory(index) {
  if (index === previousStory) return;
  const first = previousStory < 0;
  previousStory = index;
  clearTimeout(storyTimer);
  const write = () => {
    select('#history h2').textContent = stories[index].name;
    select('#history p').textContent = tidy(stories[index].text);
    select('#count').textContent = (index + 1) + '/' + stories.length;
    historyPin.classList.remove('swap');
  };
  if (first || calm) {
    write();
    return;
  }
  historyPin.classList.add('swap');
  storyTimer = setTimeout(write, 200);
}

const home = select('#home');
const partnersSection = select('#partners');
const historySection = select('#history');
const contactSection = select('#contact');

// Логотип стоит без фона, поэтому текст растворяется, не доходя до него
const fading = selectAll('.bio, .next, #history h2, #history p, .guide > .btn, #partners .bottom, #count, #about h2, #philosophy > *, #founder h2, #founder .words > *, #partners h2, #calendar h2, .format, .guide h2, #gallery .ghost, #reviews h2, .stream, #faq h2, .asks, .chat, form h2, form p, .number, .social a, form label, fieldset > div');
let logoPlaces = [];
let brandBottom = 0;
let brandTop = 0;
let brandLeft = 0;
let brandRight = 0;
const pictures = selectAll('.shot, .film');
let storyPosition = null;
let lastFrame = 0;
let queued = 0;
let fittedFor = '';

function measure() {
  // Высота экрана без панели браузера. innerHeight меняется, когда панель на телефоне выезжает от нажатия, и всё прыгало
  window.viewHeight = home.offsetHeight;
  const size = root.clientWidth + ' ' + window.viewHeight;
  if (size !== fittedFor) {
    fittedFor = size;
    fitWords();
  }
  logoPlaces = clientLogos.map(logo => logo.offsetTop - logo.offsetHeight / 2);
  brandTop = brand.offsetTop;
  brandBottom = brandTop + brand.offsetHeight;
  brandLeft = brand.offsetLeft;
  brandRight = brandLeft + brand.offsetWidth;
  queueFrame();
}

// Один кадр прокрутки. Сначала всё измеряем, потом меняем: так браузеру не приходится пересчитывать страницу
function scrollFrame(now) {
  queued = 0;
  const view = window.viewHeight;
  const scrolled = window.scrollY;
  const partnersBox = partnersSection.getBoundingClientRect();
  const historyBox = historySection.getBoundingClientRect();
  const filmTop = film.getBoundingClientRect().top;
  const contactTop = contactSection.getBoundingClientRect().top;
  const near = box => box.top < view * 1.2 && box.bottom > -view * 0.2;

  const textTops = fading.map(text => text.getBoundingClientRect());
  const pictureBoxes = pictures.map(picture => picture.getBoundingClientRect());

  fading.forEach((text, index) => {
    const box = textTops[index];
    const under = box.top < brandBottom + 28 && box.bottom > 0;
    text.classList.toggle('under', under);
    if (under) text.style.setProperty('--cut', Math.round(brandBottom - box.top) + 'px');
  });

  // Над фото и видео под логотипом появляется тень, чтобы он не терялся
  const middle = (brandTop + brandBottom) / 2;
  brand.classList.toggle('over', pictureBoxes.some(box =>
    box.top < middle && box.bottom > brandBottom && box.left < brandRight && box.right > brandLeft));

  // Логотип всегда слева вверху, после первого экрана становится меньше
  brand.classList.toggle('small', scrolled > view * 0.6);
  // Плашка про куки не закрывает кнопку на первом экране, а на телефоне и форму
  notice.classList.toggle('home', scrolled < view * 0.6);
  notice.classList.toggle('form', !calledUp && contactTop < view * 0.8);
  if (scrolled < view * 1.1 && !calm) home.style.setProperty('--leave', clamp(scrolled / view).toFixed(3));

  if (near(partnersBox)) {
    partnersSection.style.setProperty('--slide',
      clamp((view - partnersBox.top) / (partnersBox.height + view)).toFixed(4));
    // Логотипы клиентов тают, не доходя до логотипа MADEVENTS и кнопки меню
    clientLogos.forEach((logo, index) => {
      logo.style.opacity = clamp((partnersBox.top + logoPlaces[index] - brandBottom) / (view * 0.06)).toFixed(2);
    });
  }

  if (near(historyBox) || storyPosition === null) {
    const passed = clamp(-historyBox.top / Math.max(1, historyBox.height - view));
    // каждое фото задерживается на месте, а между ними идёт короткий переход
    const place = clamp(passed * 1.12 - 0.06) * (stories.length - 1);
    const part = clamp((place % 1 - 0.28) / 0.44);
    const target = Math.floor(place) + part * part * (3 - 2 * part);
    // фото догоняют прокрутку плавно, без рывков колеса мыши
    const time = Math.min(60, now - lastFrame || 16);
    const follow = storyPosition === null || calm ? 1 : 1 - Math.exp(-time / 90);
    let step = (target - storyPosition) * follow;
    // от резкого взмаха пальцем услуги не пролетают: на смену одной уходит не меньше трети секунды
    if (narrow.matches && follow < 1) step = Math.max(-time / 330, Math.min(time / 330, step));
    storyPosition += step;
    if (Math.abs(target - storyPosition) < 0.001) storyPosition = target;
    else queueFrame();
    showStory(Math.round(storyPosition));
    storyPhotos.forEach((photo, index) => {
      const distance = index - storyPosition;
      photo.style.transform = 'translateY(' + distance * 133 + '%)';
      photo.style.opacity = Math.max(0.15, 1 - Math.abs(distance));
    });
  }

  if (filmTop < view * 1.2) film.style.setProperty('--open', clamp(1 - filmTop / view).toFixed(3));
  lastFrame = now;
}

function queueFrame() {
  queued ||= requestAnimationFrame(scrollFrame);
}

// Отзывы: два ряда сообщений сами плывут навстречу друг другу, их можно двигать пальцем и мышью
{
  const section = select('#reviews');
  const lanes = selectAll('.stream').map((stream, index) => {
    const track = stream.firstElementChild;
    // копия ряда встаёт следом, поэтому лента идёт по кругу без шва
    [...track.children].forEach(message => {
      const copy = message.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      track.append(copy);
    });
    const lane = { track, side: index ? 1 : -1, place: 0, loop: 0, push: 0, held: false, hover: false, wait: 0 };
    let startX = 0;
    let lastX = 0;
    let lastTime = 0;
    stream.onpointerdown = event => {
      if (event.button) return;
      lane.held = true;
      lane.push = 0;
      startX = lastX = event.clientX;
      lastTime = event.timeStamp;
    };
    stream.onpointermove = event => {
      if (!lane.held) return;
      if (Math.abs(event.clientX - startX) > 6 && !stream.hasPointerCapture(event.pointerId)) stream.setPointerCapture(event.pointerId);
      const step = event.clientX - lastX;
      lane.place += step;
      lane.push = lane.push * 0.6 + step / Math.max(1, event.timeStamp - lastTime) * 0.4;
      lastX = event.clientX;
      lastTime = event.timeStamp;
      if (calm) draw(lane);
    };
    const release = event => {
      if (!lane.held) return;
      lane.held = false;
      // палец остановился перед тем, как отпустить: ряд не катится дальше
      if (event.timeStamp - lastTime > 80) lane.push = 0;
      lane.wait = event.pointerType === 'mouse' ? 0 : 2500; // после касания есть время дочитать
    };
    stream.onpointerup = release;
    stream.onpointercancel = release;
    stream.onpointerenter = event => { lane.hover = event.pointerType === 'mouse'; };
    stream.onpointerleave = event => {
      lane.hover = false;
      release(event);
    };
    return lane;
  });

  const draw = lane => {
    if (!lane.loop) return;
    lane.place = (lane.place % lane.loop - lane.loop) % lane.loop;
    lane.track.style.transform = 'translate3d(' + lane.place.toFixed(2) + 'px,0,0)';
  };

  const fit = () => lanes.forEach(lane => {
    const { children } = lane.track;
    const before = lane.loop;
    lane.loop = children[children.length / 2].offsetLeft - children[0].offsetLeft;
    // в начале ряды сдвинуты по-разному, при смене размера экрана место сохраняется
    lane.place = before ? lane.place / before * lane.loop : lane.loop * (lane.side > 0 ? -0.62 : -0.06);
    draw(lane);
  });

  let visible = false;
  let before = 0;
  const flow = now => {
    if (!visible) return;
    const time = Math.min(50, now - before);
    before = now;
    const speed = Math.max(22, root.clientWidth * 0.022) / 1000;
    lanes.forEach(lane => {
      if (!lane.held) {
        lane.place += lane.push * time;
        lane.push *= Math.exp(-time / 320);
        if (Math.abs(lane.push) < 0.02) lane.push = 0;
        lane.wait = Math.max(0, lane.wait - time);
        if (!lane.hover && !lane.wait && !lane.push) lane.place += lane.side * speed * time;
      }
      draw(lane);
    });
    requestAnimationFrame(flow);
  };
  if (!calm) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === visible) return;
      visible = entry.isIntersecting;
      before = performance.now();
      if (visible) requestAnimationFrame(flow);
    }).observe(section);
  }
  window.addEventListener('resize', fit);
  document.fonts.ready.then(fit);
  fit();
}

window.addEventListener('scroll', queueFrame, { passive: true });
window.addEventListener('resize', measure);
window.addEventListener('load', measure);
brand.addEventListener('transitionend', measure);
document.addEventListener('transitionend', queueFrame);
measure();

// Блоки мягко проявляются, когда до них долистали: [что ждём, что появляется]
if (!calm) {
  const shown = new Map();
  const rising = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      rising.unobserve(entry.target);
      shown.get(entry.target).forEach((item, index) => {
        item.style.setProperty('--wait', index * 0.09 + 's');
        item.classList.add('risen');
        setTimeout(() => item.classList.remove('rise', 'risen'), 1500 + index * 90);
      });
    });
  }, { threshold: 0.08 });
  const reveal = (trigger, items) => {
    items.forEach(item => item.classList.add('rise'));
    shown.set(trigger, items);
    rising.observe(trigger);
  };
  ['#philosophy h2', '#philosophy .words', '#founder h2', '#founder .portrait', '#founder .words', '#partners h2', '#calendar h2', '.guide h2', '#gallery .wheel', '#reviews h2', '#faq h2', 'form']
    .map(select).concat(selectAll('.format, .stream')).forEach(item => reveal(item, [item]));
  reveal(select('footer'), selectAll('footer > *'));
}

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
