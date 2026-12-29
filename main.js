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

// План сайта
const planButton = select('.plan-button');
const plan = select('#plan');
function openPlan(open) {
  plan.hidden = !open;
  planButton.setAttribute('aria-expanded', open);
  planButton.textContent = open ? 'Закрыть' : 'План';
  document.documentElement.style.overflow = open ? 'hidden' : '';
}
planButton.onclick = () => openPlan(plan.hidden);
plan.onclick = event => { if (event.target.closest('a')) openPlan(false); };
addEventListener('keydown', event => { if (event.key === 'Escape' && !plan.hidden) openPlan(false); });

// Табличка с названием появляется, когда большое слово на входе ушло вверх
const header = select('header');
new IntersectionObserver(([entry]) => header.classList.toggle('inside', !entry.isIntersecting)).observe(select('h1'));

// Праздники: [в списке, «Устроим …», расстановка гостей]
const kinds = [
  ['Свадьба', 'свадьбу', 'wedding'],
  ['Корпоратив', 'корпоратив', 'banquet'],
  ['Юбилей', 'юбилей', 'birthday'],
  ['Вечеринка', 'вечеринку', 'party'],
  ['Фестиваль', 'фестиваль', 'festival'],
  ['Презентация', 'презентацию', 'talk'],
  ['Новый год', 'Новый год', 'newyear']
];
const arena = select('#arena');
const mainHall = new Hall(arena, { plan: 'wedding', count: (w, h) => limit(Math.round(w * h / 4600), 38, 150) });
const kindButtons = kinds.map(([name, , scene], index) => {
  const button = make('button', '', name);
  button.onclick = () => { showKind(index); clearInterval(turn); };
  select('.kinds').append(button);
  return button;
});
let kind = 0;
function showKind(index) {
  kind = index;
  press(kindButtons, kindButtons[index]);
  select('#wish').textContent = kinds[index][1];
  const row = select('.kinds');
  row.scrollTo({ left: kindButtons[index].offsetLeft - row.offsetLeft - 60, behavior: 'smooth' });
  if (mainHall.plan !== kinds[index][2]) mainHall.set(kinds[index][2], mainHall.count);
}
showKind(0);
// Пока никто не выбрал, праздники сменяются сами
const turn = calm ? 0 : setInterval(() => {
  if (mainHall.live && !document.hidden && plan.hidden) showKind((kind + 1) % kinds.length);
}, 7500);

// Гости смотрят на курсор, а нажатие на пол поднимает им руки
function liven(place, hall) {
  place.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const box = place.getBoundingClientRect();
    hall.quiet = false;
    hall.eye = { x: event.clientX - box.left, y: event.clientY - box.top };
  });
  place.addEventListener('pointerleave', () => { hall.eye = null; hall.quiet = false; });
  place.addEventListener('click', event => {
    const box = place.getBoundingClientRect();
    hall.cheer(event.clientX - box.left, event.clientY - box.top);
  });
}
liven(arena, mainHall);

// Философия: гости стоят вокруг слов и слушают
const idea = select('#idea');
idea.classList.add('hall');
const ideaHall = new Hall(idea, {
  count: 1,
  from: 'edges',
  shade: 'rgb(90 0 14/.35)',
  plan(w, h, u) {
    const random = seeded(5);
    const slots = [];
    const texts = selectAll('h2, .words', idea).map(node => {
      const box = node.getBoundingClientRect();
      const home = idea.getBoundingClientRect();
      return [box.left - home.left - 2.6 * u, box.top - home.top - 2.6 * u, box.right - home.left + 2.6 * u, box.bottom - home.top + 2.6 * u];
    });
    const want = phone.matches ? 46 : 120;
    for (let tries = 0; slots.length < want && tries < 5000; tries++) {
      const x = mix(u, w - u, random());
      const y = mix(1.4 * u, h - 1.4 * u, random());
      if (texts.some(([left, top, right, bottom]) => x > left && x < right && y > top && y < bottom)) continue;
      if (slots.some(slot => Math.hypot(slot.x - x, slot.y - y) < 2.9 * u)) continue;
      slots.push({ x, y, a: facing(x, y, w / 2, h / 2), p: 'stand', look: [0, 2, 3, 5, 7, 9, 10, 12, 13, 14, 15][slots.length % 11] });
    }
    return { slots };
  }
});
liven(idea, ideaHall);

// Банкетный зал: за каждым столом услуга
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
const tables = select('.tables');
const card = select('.card');
const tableButtons = stories.map(story => {
  const button = make('button');
  button.innerHTML = story.name.replace('Шоу и артисты', 'Шоу<br>и артисты').replace('Фото и видео', 'Фото<br>и видео');
  button.onclick = () => pick(story, button);
  tables.append(button);
  return button;
});
const tableHall = new Hall(tables, {
  count: 1,
  from: 'near',
  plan(w, h, u) {
    const slots = [];
    tableButtons.forEach((button, index) => {
      // offset не зависит от увеличения выбранного стола, а сдвиг столов на телефоне прибавляем сами
      const r = button.offsetWidth / 2;
      const x = button.offsetLeft + r;
      const y = button.offsetTop + r + (phone.matches && index % 2 ? r * 0.88 : 0);
      const seats = Math.floor(TAU * (r + 1.5 * u) / (3.5 * u));
      for (let i = 0; i < seats; i++) {
        if ((i * 5 + index * 3) % 11 === 0) continue; // пара мест свободна
        const a = i / seats * TAU + index;
        slots.push({ x: x + Math.sin(a) * (r + 1.7 * u), y: y - Math.cos(a) * (r + 1.7 * u), a: a + Math.PI, p: 'sit', chair: true, table: index });
      }
    });
    return { slots };
  }
});
function pick(story, button) {
  press(tableButtons, button);
  select('h2', card).textContent = story.name;
  select('p', card).textContent = tidy(story.text);
  const table = tableButtons.indexOf(button);
  tableHall.guests.forEach((guest, i) => { if (guest.slot.table === table) guest.cheer = performance.now() / 1000 + (i % 5) * 0.06; });
  tableHall.quiet = false;
}
pick(stories[0], tableButtons[0]);

// Красные дорожки: гости идут из зала в зал
selectAll('.carpet').forEach((carpet, number) => {
  const way = number % 2 ? -1 : 1;
  new Hall(carpet, {
    count: 1,
    shade: 'rgb(90 0 14/.35)',
    plan(w, h, u) {
      const random = seeded(11 + number);
      const total = Math.ceil(w / (7.5 * u));
      const slots = Array.from({ length: total }, (_, i) => ({ at: (i + random() * 0.6) / total, y: h * (i % 2 ? 0.36 : 0.66) + random() * u, a: way * RIGHT, p: 'march', look: [0, 3, 5, 2, 12, 9, 14, 7][i % 8] }));
      const long = w + 8 * u;
      const move = t => slots.forEach(slot => { slot.x = ((slot.at * long + t * 4.4 * u) % long) * way + (way < 0 ? w + 4 * u : -4 * u); });
      move(performance.now() / 1000);
      return { slots, move };
    }
  });
});

// Сцена: зал смотрит на ведущего
const crowdHall = new Hall(select('.crowd'), {
  count: 1,
  dark: true,
  shade: 'rgb(0 0 0/.45)',
  from: 'below',
  plan(w, h, u) {
    const random = seeded(3);
    const slots = [];
    const focus = phone.matches ? w * 0.5 : w * 0.36;
    for (let row = 0; (row + 1) * 2.9 * u < h; row++) {
      for (let x = (row % 2 ? 2.9 : 1.5) * u; x < w - u; x += 2.9 * u) {
        if (random() < 0.1) continue;
        const place = { x: x + (random() - 0.5) * u, y: (row + 0.75) * 2.9 * u + (random() - 0.5) * 0.6 * u };
        slots.push({ ...place, a: facing(place.x, place.y, focus, -h * 0.9), p: random() < 0.3 ? 'jump' : 'stand', beat: random() });
      }
    }
    return { slots };
  }
});
liven(select('.crowd'), crowdHall);

// Пресс-волл: [файл в assets/partners, название, ширина : высота]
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
const wall = select('.press');
partners.forEach(([file, name, ratio]) => {
  const cell = make('div');
  const logo = new Image();
  logo.loading = 'lazy';
  logo.decoding = 'async';
  logo.src = 'assets/partners/' + file + '.webp';
  logo.alt = name;
  // одинаковая площадь, чтобы широкие и высокие логотипы смотрелись ровно
  logo.style.setProperty('--size', Math.min(1, Math.sqrt(ratio / 5.6)).toFixed(3));
  logo.style.setProperty('--ratio', ratio);
  cell.append(logo);
  wall.append(cell);
});
const own = make('div');
own.append(make('b', '', 'MADEVENTS'));
wall.append(own);
const flash = make('div', 'flash');
select('.poses').append(flash);
const poses = new Hall(select('.poses'), {
  count: 1,
  size: 1.45,
  plan(w, h, u) {
    const slots = [];
    const groups = phone.matches ? [0.27, 0.74] : [0.13, 0.38, 0.65, 0.88];
    groups.forEach((at, group) => {
      const size = [3, 2, 4, 2][group];
      for (let i = 0; i < size; i++) slots.push({ x: w * at + (i - (size - 1) / 2) * 2.7 * u, y: 2.4 * u, a: Math.PI, p: group === 2 && i % 3 === 0 ? 'up' : 'stand', look: [[1, 0, 4], [6, 2], [11, 5, 3, 9], [14, 8]][group][i] });
      slots.push({ x: w * at, y: h - 1.7 * u, a: 0, p: 'clap', look: 15 });
    });
    return { slots };
  }
});
// вспышки фотографов
if (!calm) setInterval(() => {
  if (!poses.live || document.hidden || !poses.scene) return;
  const lens = poses.scene.slots.filter(slot => slot.look === 15);
  const { x, y } = lens[Math.floor(Math.random() * lens.length)];
  flash.style.background = `radial-gradient(circle at ${x}px ${y - 2 * poses.u}px, #fff, #ffffff00 ${10 * poses.u}px)`;
  flash.animate({ opacity: [0, 1, 0] }, { duration: 260 });
}, 1700);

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
  document.addEventListener(name, event => { if (event.target.closest('img, video, .shot, .hall, .screen, dialog, .portrait')) event.preventDefault(); });
}

// Экран над танцполом
const screen = select('.screen');
const loop = select('video', screen);
function fitScreenVideo() {
  loop.poster = phone.matches ? 'assets/reel-poster-phone.webp' : 'assets/reel-poster.webp';
  loop.src = phone.matches ? 'assets/reel-loop-phone.mp4' : 'assets/reel-loop.mp4';
}
let videoReady = false;
new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting && !videoReady) { videoReady = true; fitScreenVideo(); }
  if (entry.isIntersecting && !calm) loop.play().catch(() => {});
  else loop.pause();
}, { rootMargin: '200px 0px' }).observe(screen);
phone.addEventListener('change', () => { if (videoReady) fitScreenVideo(); });
screen.onclick = () => {
  const source = phone.matches ? 'assets/reel-phone.mp4' : 'assets/reel.mp4';
  if (fullVideo.getAttribute('src') !== source) fullVideo.src = source;
  dialog.classList.add('watching');
  select('p', dialog).textContent = 'MADEVENTS';
  dialog.showModal();
  fullVideo.currentTime = 0;
  fullVideo.play().catch(() => {});
};

// Танцпол: плитки пола. Фото: [файл, описание, крупно]. null: пустая светящаяся плитка, на ней танцуют
const floor = [
  ['dance', 'Mademin танцует у пульта под диско-шарами', true], null, ['toast', 'Гостья с бокалом у стола с закусками'], ['couple', 'Гости у барной стойки'], null,
  ['roof', 'Диджей-сет на крыше с видом на ночной город'], null, ['singers', 'Mademin и артистки на сцене', true],
  null, ['bar', 'Гостья у бара'], null, ['awards', 'Награждение на сцене'],
  ['entrance', 'Mademin среди гостей'], null, ['set', 'Mademin за пультом'], ['stage', 'Сцена и зал во время вечера'], null, ['party', 'Общее фото с гостями']
];
const tiles = select('.tiles');
floor.forEach((photo, index) => {
  if (!photo) {
    const lamp = make('div', 'lamp');
    lamp.style.setProperty('--i', index % 4);
    tiles.append(lamp);
    return;
  }
  const [name, text, double] = photo;
  const button = make('button', double ? 'shot double' : 'shot');
  const image = new Image();
  image.loading = 'lazy';
  image.decoding = 'async';
  image.src = 'assets/gallery-' + name + '-small.webp';
  image.alt = text;
  button.append(image);
  button.onclick = () => showPhoto('assets/gallery-' + name + '.webp', text);
  tiles.append(button);
});
const danceHall = new Hall(tiles, {
  count: 1,
  dark: true,
  shade: 'rgb(0 0 0/.4)',
  size: 1.25,
  plan(w, h, u) {
    const slots = [];
    selectAll('.lamp', tiles).forEach((lamp, index) => {
      const size = lamp.offsetWidth;
      const pairs = size > 14 * u ? [[0.27, 0.28], [0.72, 0.3], [0.5, 0.56], [0.24, 0.78], [0.76, 0.78]] : [[0.3, 0.3], [0.7, 0.42], [0.36, 0.74]];
      pairs.forEach(([x, y], i) => slots.push({ x: lamp.offsetLeft + x * size, y: lamp.offsetTop + y * size, a: (index * 5 + i * 2.2) % TAU, p: 'dance', beat: (index * 0.37 + i * 0.21) % 1 }));
    });
    return { slots };
  }
});

// Бар: вопрос и ответ
const questions = [
  ['Как формируется стоимость?', 'Всё зависит от мероприятия: формата, числа гостей, площадки и техники. Расскажите о событии, и мы составим смету под вас.'],
  ['Нужна ли предоплата?', 'Да, предоплата 50%.'],
  ['Работаете ли вы в других городах?', 'Да, работаем по всей России.'],
  ['Что входит в организацию?', 'Всё от идеи до самого праздника: сценарий, смета, площадка, ведущий, артисты, кейтеринг, оформление, техника, фото и видео. Можно заказать всё сразу или только часть.'],
  ['Есть ли у вас своё оборудование?', 'Да: звук, сценический свет, экраны, сцена, дым и спецэффекты, микрофоны и пульт диджея. Привезём, подключим и настроим.'],
  ['Можно ли работать по договору и безналу?', 'Да, работаем официально как ИП, заключаем договор и принимаем безналичную оплату.'],
  ['За сколько нужно бронировать дату?', 'Чем раньше, тем больше выбор площадок и артистов. Напишите дату, и мы ответим, свободна ли она.'],
  ['Как оставить заявку?', 'Заполните форму внизу страницы, напишите в Telegram или WhatsApp либо позвоните.']
];
const answer = select('.answer');
const askButtons = questions.map(([question, reply]) => {
  const button = make('button', '', question);
  button.onclick = () => ask(button, reply);
  select('.asks').append(button);
  return button;
});
const barHall = new Hall(select('.bar'), {
  count: 1,
  size: phone.matches ? 1.15 : 1.4,
  from: 'below',
  plan(w, h, u) {
    const slots = [{ x: w * 0.5, y: 3.3 * u, a: Math.PI, p: 'stand', look: 10 }];
    const top = 5.7 * u;
    const thick = 3.6 * u;
    const half = Math.min(w * 0.42, 26 * u);
    for (let x = w / 2 - half + 3 * u, i = 0; x < w / 2 + half - 2 * u; x += 4.1 * u, i++) if (i % 4 !== 2) slots.push({ x, y: top + thick + 1.9 * u, a: 0, p: 'sit', chair: true });
    return {
      slots,
      floor(g, t, k) {
        g.fillStyle = 'rgb(0 0 0/.15)';
        g.beginPath();
        g.roundRect(w / 2 - half + 0.6 * u, top + 0.8 * u, half * 2, thick, thick / 2);
        g.fill();
        g.fillStyle = '#17181c';
        g.beginPath();
        g.roundRect(w / 2 - half, top, half * 2, thick, thick / 2);
        g.fill();
        // полка с бутылками за спиной бармена
        g.fillRect(w / 2 - half * 0.6, 0, half * 1.2, 1.5 * u);
        for (let i = 0; i < 15; i++) disc(g, w / 2 + (i - 7) / 7.6 * half * 0.6, 0.75 * u, 0.4 * u, ['#0f8f80', '#f3c22b', '#fff', '#e8112d'][i * 3 % 4]);
        // бокалы, вид сверху
        ['#f3c22b', '#e8112d', '#9fc8f2', '#f27ab0', '#f3c22b', '#0f8f80', '#e8112d'].forEach((color, i) => {
          const x = w / 2 + (i - 3) / 3.5 * half;
          disc(g, x, top + thick / 2, 0.85 * u, '#fff');
          disc(g, x, top + thick / 2, 0.62 * u, color);
        });
      }
    };
  }
});
function ask(button, reply) {
  press(askButtons, button);
  answer.textContent = tidy(reply);
  const [barman] = barHall.guests;
  if (barman) barman.cheer = performance.now() / 1000;
  barHall.quiet = false;
}
ask(askButtons[0], questions[0][1]);

// Лаунж: каждый гость говорит свой отзыв. [кто, когда, слова, облик]
const reviews = [
  ['Анастасия Петухова', 'Новый год 2026', 'Благодарю за организацию чудесного вечера. Были и выступления, и конкурсы, и танцы. Время просто промелькнуло — и вот, уже 5 утра.', 1],
  ['Mariya', 'Новый год 2026', 'Ребята, вы снова взорвали мозг! Этот новый год просто огонь: и конкурсы безумные, и музыка топ, и еда разнообразная. Спасибо, что делаете наши праздники такими незабываемыми.', 6],
  ['Алексей', '14 февраля 2026', 'Хотим выразить искреннюю благодарность команде организаторов за шикарный вечер в День всех влюблённых. Вы помогли нам почувствовать себя особенными, подарили атмосферу нежности и праздника.', 2],
  ['Юлия Голышева', 'Новый год 2026', 'Вами проделана огромная работа, продумано всё до мелочей, чтобы мы все классно провели время. Вкусное угощение, разнообразные напитки, конкурсы, представление, свет, музыка, безопасность — всё предусмотрено. Потрясающее мероприятие!', 4],
  ['Shine Shine', 'Маскарад, февраль 2026', 'Благодарю за приглашение на вечеринку в маскарадном стиле! Красивый лофт, гости в нарядных костюмах! Всё понравилось.', 11],
  ['Александр Страхов', 'Новый год 2026', 'От всей души выражаю благодарность за отличный праздник! Было очень атмосферно, музыкально, с огоньком!', 5],
  ['Nadezhda Prasolova', 'Новый год 2026', 'Ребята, спасибо всем за прекрасный праздник! Особая благодарность организаторам, тем, кто готовил, кормил, поил, смешивал коктейли, охранял наше спокойствие! Спасибо преогромное!', 9],
  ['Марта', 'Новый год 2026', 'Получилась классная авторская вечеринка на Новый год, понравилась атмосфера, меню на столах, сама программа.', 14]
];
const lounge = select('.lounge');
let speaker = 0;
const loungeHall = new Hall(lounge, {
  count: 1,
  size: 2,
  plan(w, h, u) {
    const slots = reviews.map(([, , , look], i) => ({ x: w * (i + 0.7) / (reviews.length + 0.4), y: h * (i % 2 ? 0.36 : 0.56), a: Math.PI, p: 'stand', look }));
    return {
      slots,
      floor(g) {
        const { x } = slots[speaker];
        g.fillStyle = '#e8112d'; // дорожка от говорящего к его словам
        g.fillRect(x - 1.9 * u, slots[speaker].y - 0.8 * u, 3.8 * u, h - slots[speaker].y + 0.8 * u);
      }
    };
  }
});
const guestButtons = reviews.map(([who], index) => {
  const button = make('button');
  button.setAttribute('aria-label', 'Отзыв: ' + who);
  button.style.left = (index + 0.7) / (reviews.length + 0.4) * 100 + '%';
  button.style.top = (index % 2 ? 36 : 56) + '%';
  button.onclick = () => { speak(index); clearInterval(talkTurn); };
  lounge.append(button);
  return button;
});
function speak(index) {
  speaker = index;
  const [who, when, words] = reviews[index];
  press(guestButtons, guestButtons[index]);
  select('blockquote').textContent = tidy(words).replace(/ — /g, '\u00a0— ');
  select('figcaption').replaceChildren(who, make('small', '', when));
  const guest = loungeHall.guests.find(one => one.slot === loungeHall.scene.slots[index]);
  if (guest) guest.cheer = performance.now() / 1000;
  loungeHall.quiet = false;
  if (calm && loungeHall.scene) loungeHall.frame(0, performance.now() / 1000);
}
speak(0);
const talkTurn = calm ? 0 : setInterval(() => { if (loungeHall.live && !document.hidden) speak((speaker + 1) % reviews.length); }, 9000);

// Заявка: гости собираются под выбранный праздник и число
const formats = [
  ['Свадьба', 'wedding'], ['Корпоратив', 'banquet'], ['День рождения или юбилей', 'birthday'], ['Клуб, ресторан, бар', 'party'],
  ['Фестиваль, Open Air', 'festival'], ['Презентация, бренд-событие', 'talk'], ['Частная вечеринка', 'party'], ['Новый год', 'newyear'], ['Другое', 'banquet']
];
const form = select('form');
const formatField = select('#f-format');
const range = select('#f-guests');
formats.forEach(([name]) => formatField.add(new Option(name)));
const preview = select('.preview');
let guestsKnown = false;
const previewHall = new Hall(preview, { plan: 'banquet', count: 50 });
liven(preview, previewHall);
formatField.onchange = () => previewHall.set(formats.find(([name]) => name === formatField.value)?.[1] || 'banquet', previewHall.count);
range.oninput = () => {
  guestsKnown = true;
  select('output').textContent = range.value === range.max ? '300 и больше' : range.value;
  previewHall.set(previewHall.plan, +range.value);
};
// Выбранный на входе праздник сразу попадает в заявку
selectAll('a[href="#contact"]').forEach(link => link.addEventListener('click', () => {
  if (formatField.value || !link.closest('#entrance')) return;
  formatField.value = formats.find(([, scene]) => scene === mainHall.plan)[0];
  formatField.onchange();
}));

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
    ['Гостей', guestsKnown ? select('output').textContent : ''],
    ['Пожелания', data.message]
  ].filter(([, value]) => value.trim()).map(([name, value]) => name + ': ' + value.trim());
  spareText.value = ['Заявка с сайта MADEVENTS', ...request].join('\n');
  spareText.hidden = true;
  spareNote.textContent = tidy('Telegram не открылся? Позвоните нам или скопируйте заявку.');
  spare.hidden = false;
  goal('request');
  previewHall.cheer(preview.clientWidth / 2, preview.clientHeight / 2);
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
  wait.observe(select('#entrance'));
}
selectAll('a[href^="tel:"]').forEach(link => link.addEventListener('click', () => goal('call')));
selectAll('.ways a[href*="t.me"]').forEach(link => link.addEventListener('click', () => goal('telegram')));
selectAll('.ways a[href*="wa.me"]').forEach(link => link.addEventListener('click', () => goal('whatsapp')));

// Шрифт меняет высоту текста, поэтому гостей вокруг слов расставляем после него
document.fonts?.ready.then(() => ideaHall.w && ideaHall.set(ideaHall.plan, 1));
