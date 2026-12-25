'use strict';

const select = selector => document.querySelector(selector);
const selectAll = selector => [...document.querySelectorAll(selector)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
const mixerFiles = ['assets/three.min.js', small ? 'assets/flx10-textures-phone.js' : 'assets/flx10-textures.js', 'mixer.js?v=12'];
const bottleFiles = ['assets/three.min.js', 'assets/badge.js', 'champagne.js?v=12'];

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
  new Set([...mixerFiles, ...bottleFiles]).forEach(file => {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'script';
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
    const dt = Math.min(0.05, (now - before) / 1000);
    before = now;
    if (!calm) idle += dt * 6.5; // кадров в секунду без прокрутки, скорость как у 3D
    const { top, height } = section.getBoundingClientRect();
    const target = clamp((window.innerHeight - top) / (height + window.innerHeight)) * 2 * SPIN;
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

selectAll('nav a').forEach(link => {
  select('footer div').append(link.cloneNode(true));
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

// На телефоне услуги идут друг за другом обычной лентой: фото, название, текст
const serviceList = select('.services');
stories.forEach(({ name, text, photo, alt }) => {
  const service = document.createElement('article');
  const shot = document.createElement('div');
  const image = new Image();
  const heading = document.createElement('h2');
  const body = document.createElement('p');
  shot.className = 'service-shot';
  image.loading = 'lazy';
  image.decoding = 'async';
  image.src = imageUrl(photo);
  image.alt = alt;
  heading.textContent = name;
  body.textContent = tidy(text);
  shot.append(image);
  service.append(shot, heading, body);
  serviceList.insertBefore(service, serviceList.lastElementChild);
});
const serviceShots = selectAll('.service-shot');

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

// Моменты с событий, кадры из ролика
const captions = [
  'Диджей-сет',
  'Тематическая вечеринка «Алиса в Стране чудес»',
  'Танцевальное шоу',
  'Коктейли для гостей',
  'Полный танцпол'
];
const covers = captions.map((_, index) => 'media' + index);
const cards = select('.cards');

captions.forEach((title, index) => {
  const card = document.createElement('article');
  const cover = new Image();
  cover.loading = 'lazy';
  cover.decoding = 'async';
  cover.src = imageUrl(covers[index]);
  cover.alt = '';
  card.className = 'card';
  card.tabIndex = 0;
  const caption = document.createElement('span');
  caption.textContent = title;
  card.append(cover, caption);
  card.onclick = () => showPhoto(cover.src, title);
  card.onkeydown = event => {
    if (event.key === 'Enter') card.click();
  };
  cards.append(card);
});

selectAll('#media button').forEach((button, index) => {
  button.onclick = () => {
    const step = select('.card').offsetWidth + window.innerWidth * 0.01;
    cards.scrollBy({ left: index ? step : -step, behavior: 'smooth' });
  };
});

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
const photos = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(index => addPhoto('.wheel', 'photo' + index));

let currentPhoto = 0;
let startX = 0;

function rotateGallery(step) {
  const total = photos.length;
  const middle = Math.floor(total / 2);
  currentPhoto = (currentPhoto + step + total) % total;
  photos.forEach((photo, index) => {
    const offset = (index - currentPhoto + total + middle) % total - middle;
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

wheel.onpointerdown = event => {
  startX = event.clientX;
  wheel.setPointerCapture(event.pointerId);
};

wheel.onpointerup = event => {
  const delta = startX - event.clientX;
  if (Math.abs(delta) < 8) showPhoto(photos[currentPhoto].src, 'Галерея');
  else rotateGallery(Math.sign(delta));
};

// Форма открывает Telegram с готовым текстом, отправляет его сам клиент
select('form').onsubmit = event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.target));
  const text = [
    'Заявка с сайта MADEVENTS',
    'Имя: ' + data.first + ' ' + data.last,
    'Связь: ' + data.contact,
    'Формат: ' + (data.format || 'пока не знаю'),
    '',
    data.message
  ].join('\n');
  const link = document.createElement('a');
  link.href = 'https://t.me/mademin_official?text=' + encodeURIComponent(text);
  link.target = '_blank';
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
};

// Анимации при прокрутке
const clamp = value => Math.max(0, Math.min(1, value));
let previousStory = -1;
const brand = select('.brand');
const clientLogos = selectAll('.logos img');

// Услуги сменяются мягко: текст гаснет, меняется и проявляется снова
const historyPin = select('#history .pin');
let storyTimer = 0;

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
// На телефоне логотип стоит без фона, поэтому текст растворяется, не доходя до него
const smallScreen = matchMedia('(max-width: 720px), (max-aspect-ratio: 4/5), (max-height: 500px)');
const fading = selectAll('.bio, .next, .guide > .btn, .services > .btn, #partners .bottom, #count, #about h2, #partners h2, .services h2, .services p, #media .row, .card span, #calendar h2, .format, .guide h2, .ghost, form h2, form p, .social a, form label, fieldset > div');
let logoPlaces = [];
let brandBottom = 0;
let storyPosition = null;
let lastFrame = 0;
let queued = 0;

function measure() {
  logoPlaces = clientLogos.map(logo => logo.offsetTop - logo.offsetHeight / 2);
  brandBottom = brand.offsetTop + brand.offsetHeight;
  queueFrame();
}

// Один кадр прокрутки. Сначала всё измеряем, потом меняем: так браузеру не приходится пересчитывать страницу
function scrollFrame(now) {
  queued = 0;
  const view = window.innerHeight;
  const scrolled = window.scrollY;
  const partnersBox = partnersSection.getBoundingClientRect();
  const historyBox = historySection.getBoundingClientRect();
  const filmTop = film.getBoundingClientRect().top;
  const near = box => box.top < view * 1.2 && box.bottom > -view * 0.2;
  const shotBoxes = !calm && near(historyBox) && serviceList.offsetWidth ? serviceShots.map(shot => shot.getBoundingClientRect()) : [];

  const textTops = !smallScreen.matches ? [] : fading.map(text => text.getBoundingClientRect());

  fading.forEach((text, index) => {
    const box = textTops[index];
    const under = !!box && box.top < brandBottom + 28 && box.bottom > 0;
    text.classList.toggle('under', under);
    if (under) text.style.setProperty('--cut', Math.round(brandBottom - box.top) + 'px');
  });

  // Логотип всегда слева вверху, после первого экрана становится меньше
  brand.classList.toggle('small', scrolled > view * 0.6);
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
    const follow = storyPosition === null || calm ? 1 : 1 - Math.exp(-Math.min(60, now - lastFrame || 16) / 90);
    storyPosition = storyPosition === null ? target : storyPosition + (target - storyPosition) * follow;
    if (Math.abs(target - storyPosition) < 0.001) storyPosition = target;
    else queueFrame();
    showStory(Math.round(storyPosition));
    storyPhotos.forEach((photo, index) => {
      const distance = index - storyPosition;
      photo.style.transform = 'translateY(' + distance * 133 + '%)';
      photo.style.opacity = Math.max(0.15, 1 - Math.abs(distance));
    });
  }

  // Фото услуг в ленте чуть отстают от прокрутки
  shotBoxes.forEach((box, index) => {
    if (near(box)) serviceShots[index].style.setProperty('--drift', clamp((view - box.top) / (view + box.height)).toFixed(4));
  });

  if (filmTop < view * 1.2) film.style.setProperty('--open', clamp(1 - filmTop / view).toFixed(3));
  lastFrame = now;
}

function queueFrame() {
  queued ||= requestAnimationFrame(scrollFrame);
}

window.addEventListener('scroll', queueFrame, { passive: true });
window.addEventListener('resize', measure);
window.addEventListener('load', measure);
brand.addEventListener('transitionend', measure);
document.addEventListener('transitionend', () => {
  if (smallScreen.matches) queueFrame();
});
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
  ['#partners h2', '#media .row', '#calendar h2', '.guide h2', '#gallery .wheel', 'form']
    .map(select).concat(selectAll('.format, .service-shot, .services h2, .services p, .services .btn')).forEach(item => reveal(item, [item]));
  reveal(cards, selectAll('.card'));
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
    const target = clamp((window.innerHeight - top) / (window.innerHeight + height)) * 2 - 1;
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
