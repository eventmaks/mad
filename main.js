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

// Вызывает action один раз, когда до блока остаётся чуть больше половины экрана
function whenNear(selector, action) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    action();
  }, { rootMargin: '65% 0px' });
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
  try {
    for (const file of files) await loadScript(file);
  } catch (error) {
    // без сцены блок остаётся рабочим: у микшера есть фото, у форматов есть список
  }
}
whenNear('#partners', () => loadScene('assets/three.min.js', 'assets/flx10-textures.js', 'mixer.js'));
whenNear('#calendar', () => loadScene('assets/three.min.js', 'assets/badge.js', 'champagne.js'));

// Следит за частотой кадров: если устройство не успевает, снижает чёткость 3D
window.steadyFrames = change => {
  let frames = 0;
  let slow = 0;
  let share = 1;
  return dt => {
    frames += 1;
    if (dt > 0.026) slow += 1;
    if (frames < 45) return;
    if (slow > 22 && share > 0.7) {
      share *= 0.8;
      change(share);
    }
    frames = slow = 0;
  };
};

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

// Услуги: название, короткая фраза, что входит, фото и описание фото
const stories = [
  {
    name: 'Организация',
    lead: 'Берём всю подготовку на себя. Вы приходите на готовый праздник.',
    includes: ['Идея и сценарий', 'Смета', 'Подбор площадки', 'Приглашения и встреча гостей', 'Тайминг и подрядчики', 'Координатор в день события'],
    photo: 'service-team',
    alt: 'Координатор следит, как готовят банкетный зал'
  },
  {
    name: 'Ведущий',
    lead: 'Живое общение с гостями, а не чтение по бумажке.',
    includes: ['Свадьбы и юбилеи', 'Корпоративы', 'Дни рождения', 'Презентации и открытия', 'Сценарий под вашу компанию', 'Конкурсы и интерактив'],
    photo: 'service-host',
    alt: 'Ведущий с микрофоном перед гостями'
  },
  {
    name: 'Шоу и артисты',
    lead: 'Шоу на любой вкус. Программу обсудим и соберём под ваше событие.',
    includes: ['Диджей', 'MC на танцполе', 'Танцевальное шоу', 'Огненное шоу', 'Кавер-группа', 'Любое шоу по договорённости'],
    photo: 'service-show',
    alt: 'Огненное шоу на открытой площадке'
  },
  {
    name: 'Кейтеринг',
    lead: 'Накроем стол под ваш формат, от лёгких закусок до банкета.',
    includes: ['Банкет', 'Фуршет', 'Бар и коктейли', 'Торт и сладкий стол', 'Напитки для встречи гостей', 'Официанты и бармены'],
    photo: 'service-catering',
    alt: 'Официант выставляет закуски на фуршетный стол'
  },
  {
    name: 'Оформление',
    lead: 'Пространство в стиле вашего события, от входа до сцены.',
    includes: ['Декорации', 'Цветы', 'Фотозона', 'Оформление входа', 'Украшение столов', 'Праздничная подсветка'],
    photo: 'service-decor',
    alt: 'Длинный стол с живыми цветами и свечами'
  },
  {
    name: 'Оборудование',
    lead: 'Оборудование есть. Привезём, подключим и настроим.',
    includes: ['Звук', 'Сценический свет', 'Экраны', 'Сцена', 'Дым и спецэффекты', 'Микрофоны и пульт диджея'],
    photo: 'service-sound',
    alt: 'Звукорежиссёр за пультом перед сценой'
  },
  {
    name: 'Фото и видео',
    lead: 'Чтобы пережить этот вечер ещё раз.',
    includes: ['Фотограф', 'Видеограф', 'Ролик о событии', 'Короткие видео для соцсетей', 'Портреты гостей', 'Обработка снимков'],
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

// На телефоне услуги идут друг за другом обычной лентой: фото, название, что входит
const serviceList = select('.services');
stories.forEach(({ name, lead, includes, photo, alt }) => {
  const service = document.createElement('article');
  const shot = document.createElement('div');
  const image = new Image();
  const heading = document.createElement('h2');
  const text = document.createElement('p');
  const items = document.createElement('ul');
  shot.className = 'service-shot';
  image.loading = 'lazy';
  image.decoding = 'async';
  image.src = imageUrl(photo);
  image.alt = alt;
  heading.textContent = name;
  text.textContent = lead;
  includes.forEach(entry => {
    const item = document.createElement('li');
    item.textContent = entry;
    items.append(item);
  });
  shot.append(image);
  service.append(shot, heading, text, items);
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
loopVideo.muted = true;

new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting || calm) {
    loopVideo.pause();
    return;
  }
  if (!loopVideo.src) {
    loopVideo.src = window.innerWidth > 720 ? 'assets/reel-loop.mp4' : 'assets/reel-loop-small.mp4';
  }
  loopVideo.play().catch(() => {});
}, { rootMargin: '30% 0px' }).observe(film);
whenNear('.film', () => { loopVideo.poster = 'assets/reel-poster.webp'; });

film.onclick = () => {
  if (!fullVideo.src) fullVideo.src = 'assets/reel.mp4';
  dialog.classList.add('watching');
  select('dialog p').textContent = 'MADEVENTS. Энергия без границ.';
  dialog.showModal();
  fullVideo.currentTime = 0;
  fullVideo.play().catch(() => {});
};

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
  card.append(cover, title);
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
  heading.textContent = title;
  details.append(heading, note);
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
    const { name, lead, includes } = stories[index];
    select('#history h2').textContent = name;
    select('#history p').textContent = lead;
    select('.includes').replaceChildren(...includes.map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
    select('#count').textContent = (index + 1) + '/' + stories.length;
    historyPin.offsetWidth; // новые строки стартуют скрытыми и проявляются
    historyPin.classList.remove('swap');
  };
  if (first || calm) {
    write();
    return;
  }
  historyPin.classList.add('swap');
  storyTimer = setTimeout(write, 200);
}

// На телефоне под логотипом и меню лежит полоса цвета текущего блока, чтобы текст не проезжал сквозь них
const bar = document.createElement('div');
bar.className = 'bar';
document.body.append(bar);
const blocks = selectAll('body > section, body > footer');

const home = select('#home');
const partnersSection = select('#partners');
const historySection = select('#history');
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
  const under = blocks.findLast(block => block.getBoundingClientRect().top < 34);
  const filmTop = film.getBoundingClientRect().top;
  const near = box => box.top < view * 1.2 && box.bottom > -view * 0.2;
  const shotBoxes = !calm && near(historyBox) && serviceList.offsetWidth ? serviceShots.map(shot => shot.getBoundingClientRect()) : [];

  bar.classList.toggle('on', Boolean(under) && under !== home);
  bar.classList.toggle('black', Boolean(under?.classList.contains('dark')));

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
  selectAll('.services ul').forEach(list => reveal(list, [...list.children]));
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
