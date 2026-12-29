const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const select = (query, root = document) => root.querySelector(query);
const selectAll = (query, root = document) => [...root.querySelectorAll(query)];
const phone = matchMedia('(max-width: 820px), (max-aspect-ratio: 1)');
const wait = time => new Promise(done => setTimeout(done, calm ? 0 : time));
const site = select('.site');
// Короткие слова не остаются одни в конце строки
const tidy = text => text.replace(/(^|[\s«])([а-яё]{1,3}) /gi, '$1$2\u00a0');

/* ---------- Стопка карточек ----------
   Верхняя карточка текущая, следующие лежат под ней, просмотренные ушли влево за край стола */
const stack = select('.stack');
const cards = selectAll('.card');
const links = selectAll('#list a');
const listButton = select('.list-button');
const list = select('#list');
let current = 0;
let clean = 0;
function load(card) {
  if (!card) return;
  selectAll('[data-src]', card).forEach(image => {
    image.src = image.dataset.src;
    image.removeAttribute('data-src');
  });
}
function put(card, x, y, angle) {
  card.style.setProperty('--x', x);
  card.style.setProperty('--dy', y);
  card.style.setProperty('--a', angle);
}
function lay(from = current) {
  cards.forEach((card, index) => {
    const under = index - current;
    card.style.zIndex = 100 - index;
    card.inert = under !== 0;
    const seen = index >= Math.min(from, current) - 1 && index <= Math.max(from, current) + 3;
    card.classList.toggle('near', seen);
    if (under < 0) put(card, 'calc(-50vw - var(--w) * .66)', '30px', '-12deg');
    else put(card, '0px', [0, 3, -2, 4][Math.min(under, 3)] + 'px', [0, 1.2, -1.5, .7][Math.min(under, 3)] + 'deg');
  });
  clearTimeout(clean);
  clean = setTimeout(() => cards.forEach((card, index) => card.classList.toggle('near', index >= current - 1 && index <= current + 3)), 700);
  [0, 1, 2].forEach(shift => load(cards[current + shift]));
  const card = cards[current];
  site.dataset.card = card.id;
  links.forEach(link => link.setAttribute('aria-current', link.hash === '#' + card.id));
  listButton.textContent = card.dataset.name;
  fitText();
  feed();
}
function show(index) {
  showList(false);
  if (index < 0 || index >= cards.length) index = (index + cards.length) % cards.length;
  if (site.dataset.step !== 'cards') return openEnvelope(index);
  const from = current;
  if (index === from) return turn(cards[from], false);
  current = index;
  lay(from);
  setTimeout(() => turn(cards[from], false), 500);
  history.replaceState(null, '', '#' + cards[index].id);
  if (!noticeShown) showNotice();
}
const go = step => show(current + step);
// на очень маленьком экране текст карточки можно прокрутить
function fitText() {
  selectAll('.sheet', cards[current]).forEach(sheet => {
    sheet.classList.remove('long');
    if (!sheet.closest('#photos, #reviews, #mademin') && sheet.scrollHeight > sheet.clientHeight + 3) sheet.classList.add('long');
  });
}

/* ---------- Конверт ---------- */
let busy = false;
const step = name => { site.dataset.step = name; };
async function openEnvelope(index = 0) {
  if (busy) return;
  busy = true;
  current = index;
  lay();
  select('.sent').hidden = true;
  delete site.dataset.sent;
  step('lifted');
  await wait(560);
  step('out');
  await wait(760);
  step('cards');
  await wait(500);
  select('.label').hidden = true;
  select('.open').hidden = false;
  select('.caption').hidden = false;
  stack.classList.remove('solo');
  busy = false;
  if (index) history.replaceState(null, '', '#' + cards[index].id);
}
async function sealEnvelope(name) {
  if (busy) return;
  busy = true;
  document.activeElement?.blur();
  stack.classList.add('solo');
  select('.label').hidden = false;
  select('.label span').textContent = name;
  select('.open').hidden = true;
  select('.caption').hidden = true;
  step('out');
  await wait(820);
  step('lifted');
  site.dataset.sent = '';
  await wait(780);
  select('.sent').hidden = false;
  step('closed');
  await wait(600);
  busy = false;
  select('.telegram').focus({ preventScroll: true });
}
select('.open').onclick = select('.open-text').onclick = () => openEnvelope(0);

/* ---------- Перелистывание: палец, мышь, колесо, клавиши ---------- */
let grip = null;
let moved = 0;
document.addEventListener('pointerdown', event => {
  if (event.button || busy || select('dialog').open || event.target.closest('input, select, textarea, footer, header, .notice, .caption')) return;
  const print = event.pointerType === 'mouse' && event.target.closest('.print');
  grip = { x: event.clientX, y: event.clientY, print, card: event.target.closest('.card') };
  if (print) {
    grip.left = parseFloat(print.style.getPropertyValue('--px')) || 0;
    grip.top = parseFloat(print.style.getPropertyValue('--py')) || 0;
  }
});
document.addEventListener('pointermove', event => {
  if (!grip) return;
  const dx = event.clientX - grip.x;
  const dy = event.clientY - grip.y;
  if (!grip.on && Math.hypot(dx, dy) < 7) return;
  if (!grip.on) {
    grip.on = true;
    if (grip.print) grip.print.style.zIndex = ++above;
    getSelection()?.removeAllRanges();
  }
  if (grip.print) { // снимок можно передвинуть по странице
    grip.print.style.setProperty('--px', grip.left + dx + 'px');
    grip.print.style.setProperty('--py', grip.top + dy + 'px');
  } else if (site.dataset.step === 'cards') {
    const card = cards[current];
    const back = cards[current - 1];
    if (dx <= 0) {
      card.classList.add('held');
      put(card, dx + 'px', '0px', dx * 0.018 + 'deg');
      if (back?.classList.contains('held')) { back.classList.remove('held'); put(back, 'calc(-50vw - var(--w) * .66)', '30px', '-12deg'); }
    } else {
      put(card, '0px', '0px', '0deg');
      if (back) {
        back.classList.add('held');
        const way = Math.min(1, dx / (innerWidth * 0.55));
        put(back, `calc((-50vw - var(--w) * .66) * ${1 - way})`, 30 * (1 - way) + 'px', -12 * (1 - way) + 'deg');
      }
    }
  }
});
let above = 10;
function drop(event) {
  if (!grip) return;
  const { on, print, x, y } = grip;
  grip = null;
  if (!on) return;
  moved = performance.now();
  if (print) return;
  cards.forEach(card => card.classList.remove('held'));
  const dx = event.clientX - x;
  const dy = event.clientY - y;
  if (event.type === 'pointercancel') return lay();
  if (site.dataset.step !== 'cards') { if (!select('.open').hidden) openEnvelope(0); return; }
  const far = phone.matches ? 46 : 90;
  if (Math.abs(dx) >= Math.abs(dy) ? dx < -far && current < cards.length - 1 : dy < -far && current < cards.length - 1) go(1);
  else if ((Math.abs(dx) >= Math.abs(dy) ? dx > far : dy > far) && current) go(-1);
  else lay();
}
document.addEventListener('pointerup', drop);
document.addEventListener('pointercancel', drop);
document.addEventListener('click', event => { // двигали, а не нажимали
  if (performance.now() - moved < 90) { event.preventDefault(); event.stopPropagation(); }
}, true);

let wheelLast = 0;
let wheelSize = 0;
let wheelLock = 0;
addEventListener('wheel', event => {
  if (event.ctrlKey || select('dialog').open || event.target.closest('.long')) return;
  event.preventDefault();
  const now = event.timeStamp; // время самого движения, даже если страница была занята
  const power = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
  const size = Math.abs(power);
  const gap = now - wheelLast;
  const fresh = gap > 400 || (gap > 140 && size >= wheelSize) || size > wheelSize * 1.6 + 6; // новый жест, а не затухание прошлого
  wheelLast = now;
  wheelSize = size;
  if (!fresh || now < wheelLock || size < 4 || busy) return;
  wheelLock = now + 620;
  if (site.dataset.step !== 'cards') { if (!select('.open').hidden) openEnvelope(0); return; }
  const next = current + (power > 0 ? 1 : -1);
  if (next >= 0 && next < cards.length) show(next);
}, { passive: false });
addEventListener('keydown', event => {
  if (event.target.matches('input, select, textarea') || select('dialog').open || event.metaKey || event.ctrlKey || event.altKey || busy) return;
  if (event.key === 'Escape') { showList(false); turn(cards[current], false); }
  const side = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[event.key];
  if (!side) return;
  event.preventDefault();
  if (site.dataset.step === 'cards') go(side);
  else if (!select('.open').hidden) openEnvelope(0);
});
select('.next').onclick = () => go(1);
select('.prev').onclick = () => go(-1);
function showList(open) {
  list.classList.toggle('shown', open);
  listButton.setAttribute('aria-expanded', open);
}
listButton.onclick = () => showList(!list.classList.contains('shown'));
document.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!event.target.closest('footer')) showList(false);
  if (!link || !link.hash || link.pathname !== location.pathname) return;
  const index = cards.findIndex(card => '#' + card.id === link.hash);
  if (index < 0) return;
  event.preventDefault();
  show(index);
});

/* ---------- Оборот карточки: программа и вопросы ---------- */
function turn(card, over) {
  card.classList.toggle('flipped', over);
  const [front, back] = ['.front', '.back'].map(side => select(side, card));
  if (!back) return;
  front.inert = over;
  back.inert = !over;
}
['services', 'questions'].forEach(id => {
  const card = select('#' + id);
  const rows = selectAll('.rows button', card);
  const texts = selectAll('.back article', card);
  const images = selectAll('.back .photo img', card);
  let at = 0;
  const pick = index => {
    at = (index + rows.length) % rows.length;
    texts.forEach((text, n) => { text.hidden = n !== at; });
    images.forEach((image, n) => { image.hidden = n !== at; });
  };
  rows.forEach((row, index) => {
    row.onclick = () => {
      pick(index);
      turn(card, true);
      setTimeout(() => select('.more', card).focus({ preventScroll: true }), 400);
    };
  });
  select('.more', card).onclick = () => {
    pick(at + 1);
    if (!calm) [texts[at], images[at]].forEach(node => node?.animate({ opacity: [0, 1] }, { duration: 300 }));
  };
  select('.home', card).onclick = () => { turn(card, false); rows[at].focus({ preventScroll: true }); };
  turn(card, false);
});

/* ---------- Книга пожеланий: на компьютере разворот, на телефоне по одной странице ---------- */
const pages = selectAll('.page');
const leaf = select('.leaf');
let opened = 0;
function book() {
  const wide = !phone.matches;
  const last = wide ? pages.length / 2 - 1 : pages.length - 1;
  opened = Math.min(opened, last);
  pages.forEach((page, index) => {
    const place = wide ? Math.floor(index / 2) : index;
    const right = !wide || index % 2 === 1;
    page.classList.toggle('past', place < opened);
    page.classList.toggle('future', place > opened);
    page.classList.toggle('far', Math.abs(place - opened) > 1);
    page.style.zIndex = right ? 20 - index : index;
    page.inert = place !== opened;
  });
  leaf.textContent = opened === last ? 'К\u00a0началу' : 'Следующая страница';
}
function leafOver() {
  opened = opened === (phone.matches ? pages.length : pages.length / 2) - 1 ? 0 : opened + 1;
  book();
}
leaf.onclick = leafOver;
select('.book').onclick = leafOver;
phone.addEventListener('change', book);
book();

/* ---------- Снимки ---------- */
const dialog = select('dialog');
const fullVideo = select('video', dialog);
const moving = select('.moving video');
function feed() { // живой снимок играет, только пока лежит сверху
  const play = cards[current].id === 'photos' && site.dataset.step === 'cards' && !document.hidden && !calm && !dialog.open;
  if (play) moving.play().catch(() => {}); else moving.pause();
}
document.addEventListener('visibilitychange', feed);
selectAll('.print').forEach(print => {
  print.onclick = () => {
    const video = print.classList.contains('moving');
    dialog.classList.toggle('watching', video);
    if (video) {
      const source = phone.matches ? 'assets/reel-phone.mp4' : 'assets/reel.mp4';
      if (fullVideo.getAttribute('src') !== source) fullVideo.src = source;
      fullVideo.currentTime = 0;
      fullVideo.play().catch(() => {});
    } else {
      const image = select('img', dialog);
      image.src = select('img', print).src;
      image.alt = select('img', print).alt;
    }
    dialog.showModal();
    feed();
  };
});
dialog.onclick = event => { if (event.target !== fullVideo) dialog.close(); };
dialog.onclose = () => { fullVideo.pause(); feed(); };
// Фото и видео нельзя сохранить через меню, долгим нажатием или перетащить на компьютер
for (const name of ['contextmenu', 'dragstart']) {
  document.addEventListener(name, event => { if (!event.target.closest('a, input, textarea, p, blockquote')) event.preventDefault(); });
}

/* ---------- Ответная карточка ----------
   Ложится в конверт, а отправляет её сам клиент в Telegram. Запасной путь: позвонить или скопировать */
const form = select('form');
const answer = select('.sent');
const answerText = select('textarea', answer);
const answerNote = select('[role=status]', answer);
const ownNumber = '+7\u00a0985\u00a0140\u201154\u201140';
form.onsubmit = event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const request = [['Имя', data.name], ['Связь', data.contact], ['Формат', data.format || 'пока не выбран'], ['Город', data.city], ['Дата', data.date], ['Гостей', data.guests]]
    .filter(([, value]) => value.trim()).map(([name, value]) => name + ': ' + value.trim());
  answerText.value = ['Заявка с сайта MADEVENTS', ...request].join('\n');
  answerText.hidden = true;
  answerNote.textContent = tidy('Карточка в конверте. Осталось отправить её нам.');
  select('.telegram').href = 'https://t.me/mademin_official?text=' + encodeURIComponent(answerText.value);
  sealEnvelope(data.name.trim());
};
select('.telegram').onclick = () => {
  reach('request');
  answerNote.textContent = tidy('Telegram открылся в новой вкладке, нажмите там «Отправить». Если не открылся, позвоните нам или скопируйте текст.');
};
select('.again').onclick = () => openEnvelope(cards.findIndex(card => card.id === 'request'));
select('.copy').onclick = async () => {
  reach('copy');
  try {
    await navigator.clipboard.writeText(answerText.value);
    answerNote.textContent = tidy('Текст скопирован. Отправьте его на ' + ownNumber + ' сообщением или в WhatsApp.');
  } catch {
    // браузер не дал скопировать: показываем текст уже выделенным
    answerText.hidden = false;
    answerText.focus();
    answerText.select();
    answerNote.textContent = tidy('Скопируйте текст ниже и отправьте на ' + ownNumber + ' сообщением или в WhatsApp.');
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
// плашка появляется после первого экрана и не закрывает поля заявки
let noticeShown = !!readConsent();
function showNotice() {
  if (cards[current].id === 'request') return;
  noticeShown = true;
  notice.hidden = false;
}
selectAll('a[href^="tel:"]').forEach(link => link.addEventListener('click', () => reach('call')));
selectAll('.ways a[href*="t.me"]').forEach(link => link.addEventListener('click', () => reach('telegram')));
selectAll('.ways a[href*="wa.me"]').forEach(link => link.addEventListener('click', () => reach('whatsapp')));

// Адрес с названием карточки открывает сразу её, без конверта
const byHash = () => cards.findIndex(card => location.hash === '#' + card.id);
const asked = byHash();
if (asked >= 0) { current = asked; step('cards'); }
lay();
addEventListener('hashchange', () => { if (byHash() >= 0) show(byHash()); });
document.fonts.ready.then(fitText);
addEventListener('resize', fitText);
