const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const select = (query, root = document) => root.querySelector(query);
const selectAll = (query, root = document) => [...root.querySelectorAll(query)];
const phone = matchMedia('(max-width: 820px)');
// Короткие слова не остаются одни в конце строки
const tidy = text => text.replace(/(^|[\s«])([а-яё]{1,3}) /gi, '$1$2\u00a0');

/* ---------- Праздники ----------
   Организуем… (what), берём на себя… (all), обсудим… (your), слово в конце пути и в заявке (name).
   Чтобы сменить фото, замените assets/hero-ключ.webp (компьютер) и assets/phone-ключ.webp (телефон) */
const events = {
  'svadba': { what: 'свадьбу', all: 'всю свадьбу', your: 'вашу свадьбу', name: 'Свадьба', text: 'Ведущий, музыка, банкет, оформление и съёмка. Вы приходите на готовый праздник.', alt: 'Гости в белом у праздничного стола' },
  'korporativ': { what: 'корпоратив', all: 'весь корпоратив', your: 'ваш корпоратив', name: 'Корпоратив', text: 'Сценарий под вашу компанию, ведущий, шоу и банкет. Договор и безнал.', alt: 'Награждение на сцене' },
  'yubiley': { what: 'юбилей', all: 'весь юбилей', your: 'ваш юбилей', name: 'Юбилей', text: 'Живое общение с гостями, а не чтение по бумажке. Музыка, банкет и торт.', alt: 'Mademin и гости вечера с поднятыми руками' },
  'den-rozhdeniya': { what: 'день рождения', all: 'весь день рождения', your: 'ваш день рождения', name: 'День рождения', text: 'Конкурсы, диджей, шоу и сладкий стол. Вам останется задуть свечи.', alt: 'Гостья с бокалом у накрытого стола' },
  'novy-god': { what: 'Новый год', all: 'весь Новый год', your: 'ваш Новый год', name: 'Новый год', text: 'Программа, конкурсы, фуршет, диджей и танцы до утра.', alt: 'Общее фото гостей новогоднего вечера' },
  'vecherinka': { what: 'вечеринку', all: 'всю вечеринку', your: 'вашу вечеринку', name: 'Вечеринка', text: 'Диджей, MC на танцполе, бар с коктейлями, свет и дым.', alt: 'Mademin танцует на сцене клуба под зеркальными шарами' },
  'prezentaciya': { what: 'презентацию', all: 'всю презентацию', your: 'вашу презентацию', name: 'Презентация', text: 'Ведущий, экраны, звук, фуршет и съёмка. Сценарий напишем под вас.', alt: 'Сцена с экраном и гости за столиками' },
  'festival': { what: 'фестиваль', all: 'весь фестиваль', your: 'ваш фестиваль', name: 'Фестиваль', text: 'Сцена, звук, свет, экраны и артисты. Привезём, подключим и настроим.', alt: 'Mademin играет на крыше с видом на вечернюю Москву' }
};
const keys = Object.keys(events);

/* ---------- Первый экран: барабан с праздниками ----------
   Пока человек ничего не выбрал, барабан делает один круг сам. После выбора весь сайт говорит про этот праздник */
const drum = select('.drum');
const words = selectAll('button', drum);
const stage = select('.stage');
let current = 0;
let chosen = false;
let turn = 0;
let pictures = 0;

function picture(key) {
  const node = document.createElement('picture');
  node.innerHTML = '<source media="(max-width: 820px)" srcset="assets/phone-' + key + '.webp"><img src="assets/hero-' + key + '.webp" alt="' + events[key].alt + '">';
  return node;
}
const ready = {};
const load = index => { // фотография готова раньше, чем понадобится
  const key = keys[(index + keys.length) % keys.length];
  return ready[key] ||= (() => {
    const image = new Image();
    image.src = 'assets/' + (phone.matches ? 'phone-' : 'hero-') + key + '.webp';
    return image.decode().catch(() => {});
  })();
};
async function changePicture(index, up) {
  const ticket = ++pictures;
  await load(index);
  if (ticket !== pictures) return;
  const node = picture(keys[index]);
  const old = [...stage.children];
  stage.append(node);
  if (!calm) {
    const timing = { duration: 750, easing: 'cubic-bezier(.3, .85, .25, 1)' };
    const from = up ? 'inset(100% 0 0 0)' : 'inset(0 0 100% 0)';
    select('img', node).animate({ transform: ['translateY(' + (up ? 14 : -14) + '%) scale(1.06)', 'none'] }, timing);
    await node.animate({ clipPath: [from, 'inset(0 0 0 0)'] }, timing).finished.catch(() => {});
  }
  old.forEach(item => item.remove());
}
function speak() {
  const event = events[keys[current]];
  const plain = { what: 'праздник', all: 'весь праздник', your: 'ваш праздник', name: 'Праздник' };
  selectAll('[data-word]').forEach(node => { node.textContent = (chosen ? event : plain)[node.dataset.word]; });
  const last = select('#steps [data-word=name]');
  last.style.setProperty('--n', { 'Корпоратив': 5.9, 'Презентация': 6.4, 'День рождения': 7.3, 'Вечеринка': 5.4, 'Новый год': 5 }[last.textContent] || 4.6);
  const format = select('[name=format]');
  const own = selectAll('option', format).find(option => option.dataset.key === keys[current]);
  if (chosen) format.value = own.value;
}
function show(index, byPerson) {
  index = (index + keys.length) % keys.length;
  let way = (index - current + keys.length) % keys.length;
  if (way > keys.length / 2) way -= keys.length; // ближним путём
  current = index;
  turn += way * 45;
  drum.style.setProperty('--turn', turn + 'deg');
  words.forEach((word, n) => {
    word.setAttribute('aria-checked', n === index);
    word.tabIndex = n === index ? 0 : -1;
  });
  select('.about').textContent = events[keys[index]].text;
  if (way) changePicture(index, way > 0);
  load(index + 1);
  if (byPerson) {
    chosen = true;
    stopDemo();
    sortQuotes(keys[index]);
    speak();
    reach('event');
  }
}
let demo = 0;
let shown = 0;
function stopDemo() { clearInterval(demo); demo = 0; }
function startDemo() {
  if (calm || chosen) return;
  demo = setInterval(() => {
    if (document.hidden || scrollY > innerHeight * 0.5) return;
    show(current + 1);
    if (++shown === keys.length) stopDemo();
  }, 2600);
}
words.forEach((word, index) => {
  word.onclick = () => show(index === current ? index + (chosen ? 1 : 0) : index, true);
});
drum.onkeydown = event => {
  const side = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
  if (!side) return;
  event.preventDefault();
  show(current + side, true);
  words[current].focus();
};
// по фотографии можно провести пальцем
let touch = null;
let swiped = 0;
stage.onpointerdown = event => { touch = event.clientX; };
stage.onpointerup = event => {
  const way = touch === null ? 0 : event.clientX - touch;
  touch = null;
  if (Math.abs(way) < 36) return;
  swiped = performance.now();
  show(current + (way < 0 ? 1 : -1), true);
};
stage.onpointercancel = () => { touch = null; };
stage.onclick = () => { if (performance.now() - swiped > 300) show(current + 1, true); };
words.forEach((word, n) => { word.tabIndex = n ? -1 : 0; });

/* ---------- Услуги ---------- */
const slices = select('.slices');
const all = selectAll('.slice');
function open(index) {
  all.forEach((slice, n) => {
    slice.classList.toggle('open', n === index);
    select('h3 button', slice).setAttribute('aria-expanded', n === index);
  });
  slices.style.gridTemplateColumns = all.map((_, n) => (n === index ? '4.4fr' : '1fr')).join(' ');
}
all.forEach((slice, index) => {
  select('h3 button', slice).onclick = () => open(index);
});
// на телефоне открытая услуга ровно такой высоты, сколько занимает её текст
const measure = () => all.forEach(slice => slice.style.setProperty('--text', select('.info', slice).offsetHeight + 'px'));
measure();
document.fonts.ready.then(measure);
addEventListener('resize', measure);
const needs = selectAll('.need');
const wanted = () => needs.filter(button => button.getAttribute('aria-pressed') === 'true').map(button => button.dataset.name);
needs.forEach(button => {
  button.onclick = () => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', on);
    button.textContent = on ? 'В\u00a0заявке' : 'Добавить в\u00a0заявку';
    const line = select('.needs');
    line.hidden = !wanted().length;
    line.textContent = 'Нужно: ' + wanted().join(', ').toLowerCase();
  };
});

/* ---------- Отзывы ---------- */
let quotes = selectAll('.quotes figure');
let quote = 0;
function sortQuotes(key) { // первыми идут отзывы с такого же праздника
  quotes = selectAll('.quotes figure').sort((a, b) => (b.dataset.for === key) - (a.dataset.for === key));
  quote = 0;
  quotes.forEach((figure, n) => { figure.hidden = n !== 0; });
}
select('.more').onclick = () => {
  quote = (quote + 1) % quotes.length;
  quotes.forEach((figure, n) => { figure.hidden = n !== quote; });
  if (!calm) quotes[quote].animate({ opacity: [0, 1], transform: ['translateY(14px)', 'none'] }, { duration: 350, easing: 'ease-out' });
};

/* ---------- Появление слов в разделе «Как всё проходит» ---------- */
if (!calm) {
  const seen = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    seen.unobserve(entry.target);
    entry.target.animate({ transform: ['scale(.55)', 'none'] }, { duration: 800, easing: 'cubic-bezier(.2, .9, .25, 1)' });
  }), { threshold: 0.2 });
  selectAll('#steps li h3').forEach(word => seen.observe(word));
}
// на телефоне нижняя полоса не закрывает заявку
new IntersectionObserver(entries => {
  select('.bar').classList.toggle('away', entries[0].isIntersecting);
}, { rootMargin: '0px 0px -35% 0px' }).observe(select('#request'));

/* ---------- Видео и защита фотографий ---------- */
const dialog = select('dialog');
const film = select('video', dialog);
select('.watch').onclick = () => {
  stopDemo();
  const source = phone.matches ? 'assets/reel-phone.mp4' : 'assets/reel.mp4';
  if (film.getAttribute('src') !== source) film.src = source;
  film.currentTime = 0;
  dialog.showModal();
  film.play().catch(() => {});
  reach('video');
};
dialog.onclick = event => { if (event.target !== film) dialog.close(); };
dialog.onclose = () => film.pause();
// Фото и видео нельзя сохранить через меню, долгим нажатием или перетащить на компьютер
for (const name of ['contextmenu', 'dragstart']) {
  document.addEventListener(name, event => { if (event.target.closest('img, video, .stage, .slice')) event.preventDefault(); });
}

/* ---------- Заявка ----------
   Сайт ничего не хранит: готовит текст, а отправляет его сам клиент в Telegram. Запасной путь: позвонить или скопировать */
const form = select('form');
const spare = select('.spare');
const spareText = select('textarea', spare);
const spareNote = select('[role=status]', spare);
const ownNumber = '+7\u00a0985\u00a0140\u201154\u201140';
form.elements.format.onchange = event => {
  const key = event.target.selectedOptions[0].dataset.key;
  if (key) show(keys.indexOf(key), true);
};
form.onsubmit = event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const request = [['Имя', data.name], ['Связь', data.contact], ['Праздник', data.format], ['Когда', data.date], ['Город', data.city], ['Нужно', wanted().join(', ')]]
    .filter(([, value]) => value.trim()).map(([name, value]) => name + ': ' + value.trim());
  spareText.value = ['Заявка с сайта MADEVENTS', ...request].join('\n');
  spareText.hidden = true;
  spare.hidden = false;
  const link = 'https://t.me/mademin_official?text=' + encodeURIComponent(spareText.value);
  select('.telegram').href = link;
  spareNote.textContent = tidy('В Telegram нажмите «Отправить», и заявка у нас. Если он не открылся, позвоните на ' + ownNumber + ' или скопируйте текст.');
  select('.telegram').click();
  reach('request');
};
select('.copy').onclick = async () => {
  reach('copy');
  try {
    await navigator.clipboard.writeText(spareText.value);
    spareNote.textContent = tidy('Текст скопирован. Отправьте его на ' + ownNumber + ' сообщением или в WhatsApp.');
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
function reach(name) {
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
select('.cookies').onclick = () => { notice.hidden = false; };
if (readConsent() === 'yes') startCounter();
// плашка появляется, когда человек пролистал первый экран
if (!readConsent()) {
  addEventListener('scroll', function late() {
    if (scrollY < innerHeight * 0.6) return;
    removeEventListener('scroll', late);
    notice.hidden = false;
  }, { passive: true });
}
selectAll('a[href^="tel:"]').forEach(link => link.addEventListener('click', () => reach('call')));
selectAll('.ways a[href*="t.me"]').forEach(link => link.addEventListener('click', () => reach('telegram')));
selectAll('.ways a[href*="wa.me"]').forEach(link => link.addEventListener('click', () => reach('whatsapp')));


// Ссылка для рекламы: madevents.ru/?event=svadba сразу открывает сайт про свадьбу
const asked = keys.indexOf(new URLSearchParams(location.search).get('event'));
if (asked >= 0) show(asked, true);
else {
  load(1);
  addEventListener('load', () => setTimeout(startDemo, 1200));
}
