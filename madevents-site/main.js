'use strict';

const select = selector => document.querySelector(selector);
const selectAll = selector => [...document.querySelectorAll(selector)];
const imageUrl = name => 'assets/' + name + '.webp';

function addPhoto(container, name) {
  const image = new Image();
  image.src = imageUrl(name);
  image.alt = '';
  select(container).append(image);
  return image;
}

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

// Услуги: пять кадров [заголовок, текст, фото, описание фото]
const stories = [
  [
    'Под ключ',
    'Организуем мероприятие целиком: от первой идеи до финала вечера.',
    'role-event',
    'Вход на тематическую вечеринку: декорации и артисты'
  ],
  [
    'Диджей',
    'Mademin, ведущий артист агентства. Open Format: от хауса и хип-хопа до хитов разных десятилетий.',
    'role0',
    'Mademin за пультом'
  ],
  [
    'MC',
    'Микрофон в руках, танцпол на связи. Mademin заводит зал и держит энергию.',
    'role1',
    'Mademin с микрофоном за пультом'
  ],
  [
    'Ведущий',
    'Ведём свадьбы, корпоративы и дни рождения. С живым общением, а не по бумажке.',
    'role2',
    'Mademin в смокинге с микрофоном'
  ],
  [
    'Шоу',
    'Танцоры, огонь и костюмы. Программа, которую гости снимают на телефон.',
    'role-show',
    'Танцевальное шоу на сцене'
  ]
];
const storyPhotos = stories.map(story => {
  const photo = addPhoto('.reel', story[2]);
  photo.alt = story[3];
  return photo;
});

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
  shot.onclick = () => showPhoto(photo.src, photo.alt);
});

// Ролик: на странице идёт без звука, пока виден, по нажатию открывается целиком со звуком
const film = select('.film');
const loopVideo = select('.film video');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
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

// Форматы мероприятий: [название, пояснение, что подходит]
const formats = [
  ['Свадьбы', 'От встречи гостей до последнего танца', 'DJ + MC + ведущий'],
  ['Корпоративы', 'Для команды, партнёров и клиентов', 'DJ + MC + ведущий'],
  ['Дни рождения и юбилеи', 'Музыка под вашу компанию', 'DJ + ведущий'],
  ['Клубы, рестораны и бары', 'Сет под атмосферу заведения', 'DJ + MC'],
  ['Фестивали и Open Air', 'Большая сцена и живая энергия', 'DJ + MC'],
  ['Презентации и бренд-события', 'Программа под задачу бренда', 'Ведущий + DJ'],
  ['Частные и тематические вечеринки', 'Музыка и образ под вашу тему', 'DJ + MC'],
  ['Новогодние события', 'Праздник для своих или всей компании', 'DJ + MC + ведущий']
];
const calendar = select('#calendar');
const formatField = select('form select');

formats.forEach(([title, note, roles]) => {
  formatField.add(new Option(title));

  // Строка ведёт к форме, где этот формат уже выбран
  const row = document.createElement('a');
  row.className = 'format';
  row.href = '#contact';
  const details = document.createElement('div');
  const heading = document.createElement('h3');
  const role = document.createElement('span');
  heading.textContent = title;
  role.textContent = roles;
  details.append(heading, note);
  row.append(details, role);
  row.onclick = () => { formatField.value = title; };
  calendar.append(row);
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

function progress(selector) {
  const section = select(selector);
  const distance = Math.max(1, section.offsetHeight - window.innerHeight);
  return clamp(-section.getBoundingClientRect().top / distance);
}

function updateScroll() {
  // Логотип всегда слева вверху, после первого экрана становится меньше
  brand.classList.toggle('small', window.scrollY > window.innerHeight * 0.6);

  const partnersBox = select('#partners').getBoundingClientRect();
  select('#partners').style.setProperty('--slide',
    clamp((window.innerHeight - partnersBox.top) / (partnersBox.height + window.innerHeight)).toFixed(4));

  // Логотипы клиентов тают, не доходя до логотипа MADEVENTS и кнопки меню
  const brandBottom = brand.offsetTop + brand.offsetHeight;
  clientLogos.forEach(logo => {
    const top = logo.getBoundingClientRect().top;
    logo.style.opacity = clamp((top - brandBottom) / (window.innerHeight * 0.06)).toFixed(2);
  });

  const position = clamp(progress('#history') * 1.12 - 0.06) * (stories.length - 1);
  const active = Math.round(position);
  if (active !== previousStory) {
    select('#history h2').textContent = stories[active][0];
    select('#history p').textContent = stories[active][1];
    select('#count').textContent = (active + 1) + '/' + stories.length;
    previousStory = active;
  }

  storyPhotos.forEach((photo, index) => {
    const distance = index - position;
    photo.style.transform = 'translateY(' + distance * 133 + '%)';
    photo.style.opacity = Math.max(0.15, 1 - Math.abs(distance));
  });

  const bounds = calendar.getBoundingClientRect();
  const car = select('.car');
  const top = window.innerHeight * 0.53 - bounds.top - car.height * 0.5;
  // едет от первой строки до последней и не закрывает заголовок
  car.style.top = Math.min(bounds.height - car.height * 0.55,
    Math.max(select('.format').offsetTop, top)) + 'px';

  const visible = clamp(1 - film.getBoundingClientRect().top / window.innerHeight);
  film.style.width = (80 + 20 * visible) + '%';
}

window.addEventListener('scroll', updateScroll, { passive: true });
window.addEventListener('resize', updateScroll);
window.addEventListener('load', updateScroll);
updateScroll();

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
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === watching) return;
      watching = entry.isIntersecting;
      if (watching) requestAnimationFrame(slide);
      else move = null;
    }).observe(about);
  }
}
