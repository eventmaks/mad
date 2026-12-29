const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const select = (query, root = document) => root.querySelector(query);
const selectAll = (query, root = document) => [...root.querySelectorAll(query)];
const phone = matchMedia('(max-width: 820px), (max-aspect-ratio: 1)');
const limit = (value, low, high) => Math.min(high, Math.max(low, value));
const press = (buttons, active) => buttons.forEach(button => button.setAttribute('aria-pressed', button === active));
const root = document.documentElement;
// Короткие слова не остаются одни в конце строки
const tidy = text => text.replace(/(^|[\s«])([а-яё]{1,3}) /gi, '$1$2\u00a0');

// Шапка и пульт нарисованы дважды: чёрным на белой стороне и белым на чёрной
selectAll('header, footer').forEach(bar => {
  const twin = bar.cloneNode(true);
  twin.className = 'show';
  twin.setAttribute('aria-hidden', 'true');
  selectAll('a, button', twin).forEach(node => { node.tabIndex = -1; });
  bar.before(twin);
});

/* ---------- Линия между сторонами ----------
   place: сколько процентов экрана занимает белая сторона */
const line = select('.line');
let place = 50;
let goal = 50;
let speed = 0.16;
let gliding = false;
function draw() {
  root.style.setProperty('--p', place.toFixed(2) + '%');
  line.setAttribute('aria-valuenow', Math.round(100 - goal));
  line.setAttribute('aria-valuetext', goal > 60 ? 'Подготовка' : goal < 40 ? 'Праздник' : 'Поровну');
  tuneSound();
}
function glide() {
  if (gliding) return;
  gliding = true;
  requestAnimationFrame(function step() {
    place = Math.abs(goal - place) < 0.05 ? goal : place + (goal - place) * speed;
    draw();
    if (place === goal) gliding = false;
    else requestAnimationFrame(step);
  });
}
function move(to, how = 0.16) {
  goal = limit(to, 0, 100);
  speed = calm ? 1 : how;
  glide();
}

// Тянуть можно и ползунок, и саму линию
let grip = null;
let touch = null;
document.addEventListener('pointerdown', event => {
  if (event.button || select('dialog').open) return;
  stopHint();
  const slot = event.target.closest('.slot');
  if (slot || event.target === line) {
    event.preventDefault();
    grip = slot || line;
    document.activeElement?.blur();
    drag(event, slot ? 0.3 : 0.55);
  } else if (event.pointerType !== 'mouse' && !event.target.closest('input, select, textarea, .long')) touch = { x: event.clientX, y: event.clientY };
});
function drag(event, how) {
  if (grip === line) return move(phone.matches ? event.clientY / innerHeight * 100 : event.clientX / innerWidth * 100, how);
  const box = grip.getBoundingClientRect();
  move(100 - (event.clientX - box.left) / box.width * 100, how);
}
document.addEventListener('pointermove', event => { if (grip) drag(event, 0.55); });
document.addEventListener('pointerup', event => {
  if (grip) {
    // у самого края линия дотягивается сама
    if (goal < 7) move(0);
    if (goal > 93) move(100);
    grip = null;
  } else if (touch) {
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 44) {
      go((Math.abs(dx) > Math.abs(dy) ? dx : dy) < 0 ? 1 : -1);
      swiped = performance.now();
    }
  }
  touch = null;
});
document.addEventListener('pointercancel', () => { grip = touch = null; });
let swiped = 0;
document.addEventListener('click', event => { // палец листал, а не нажимал
  if (performance.now() - swiped < 80) { event.preventDefault(); event.stopPropagation(); }
}, true);
line.onkeydown = event => {
  const step = { ArrowRight: -6, ArrowLeft: 6, Home: 100, End: -100 }[event.key];
  if (!step) return;
  event.preventDefault();
  stopHint();
  move(goal + step);
};

/* ---------- Разделы переключаются, как треки ---------- */
const tracks = selectAll('.track');
tracks.forEach(track => { if (track.dataset.mid) track.style.setProperty('--m', track.dataset.mid); });
let current = tracks[0];
const rest = track => phone.matches ? +(track.dataset.mid || 54) : 50;
function load(track) {
  if (!track) return;
  selectAll('[data-src]', track).forEach(image => {
    image.src = image.dataset.src;
    image.removeAttribute('data-src');
    image.decode().catch(() => {});
  });
}
const menu = select('#menu');
function openMenu(open) {
  menu.hidden = !open;
  root.classList.toggle('menu', open);
  selectAll('.menu-button').forEach(button => { button.setAttribute('aria-expanded', open); button.textContent = open ? 'Закрыть' : 'Меню'; });
  move(open ? 100 : rest(current));
}
function open(track, first) {
  if (!menu.hidden) openMenu(false);
  if (track === current && !first) return;
  stopHint();
  const before = current;
  current = track;
  root.dataset.track = track.id;
  load(track);
  const index = tracks.indexOf(track);
  setTimeout(() => { load(tracks[index + 1]); load(tracks[index - 1]); }, 350);
  if (!first) {
    tracks.forEach(item => item.classList.remove('on', 'in', 'was'));
    before.classList.add('was');
    track.classList.add('on', 'in');
    clearTimeout(open.timer);
    open.timer = setTimeout(() => { before.classList.remove('was'); track.classList.remove('in'); }, 640);
    history.replaceState(null, '', index ? '#' + track.id : location.pathname + location.search);
  }
  // если человек смотрит только праздник, следующее фото тоже откроется целиком
  const full = goal < 12 && select('.shot', track) && !['start', 'contacts'].includes(track.id);
  if (!full) move(rest(track));
  const group = track.dataset.group === 'services' ? 'organization' : track.id;
  selectAll('header nav a, .ask, #menu a').forEach(link => {
    const to = link.hash.slice(1);
    link.setAttribute('aria-current', to === track.id || (to === group && !link.closest('.sub')));
  });
  selectAll('.sub').forEach(list => { list.hidden = track.dataset.group !== 'services'; });
  fitText();
  feed();
  if (index && !noticeShown) showNotice();
}
function go(step) {
  if (!menu.hidden) return;
  open(tracks[(tracks.indexOf(current) + step + tracks.length) % tracks.length]);
}
// если текст не помещается на очень маленьком экране, его можно прокрутить внутри блока
function fitText() {
  selectAll('.say', current).forEach(block => {
    block.classList.remove('long');
    block.style.maxHeight = '';
    const word = select('.word', block.parentNode).getBoundingClientRect();
    const box = block.getBoundingClientRect();
    if (!box.height) return;
    const end = block.closest('.plan') || !phone.matches ? word.top + word.height * 0.06 : innerHeight - 72;
    if (box.bottom > end + 1 && box.top < end) {
      block.style.maxHeight = end - box.top + 'px';
      block.classList.add('long');
    }
  });
}
document.addEventListener('click', event => {
  const button = event.target.closest('button, a');
  if (!button) return;
  if (button.matches('.next')) go(1);
  else if (button.matches('.prev')) go(-1);
  else if (button.matches('.to-plan')) move(100, 0.09);
  else if (button.matches('.to-show')) move(0, 0.09);
  else if (button.matches('.menu-button')) openMenu(menu.hidden);
  else if (button.matches('.sound')) toggleSound();
  else if (button.hash && button.pathname === location.pathname) {
    const track = tracks.find(item => '#' + item.id === button.hash);
    if (!track) return;
    event.preventDefault();
    if (track === current) { if (!menu.hidden) openMenu(false); else move(rest(track)); } else open(track);
  }
});
addEventListener('keydown', event => {
  if (event.target.matches('input, select, textarea') || select('dialog').open || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === 'Escape' && !menu.hidden) openMenu(false);
  const step = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[event.key];
  if (step) { event.preventDefault(); go(step); }
});
// Колесо: один жест вниз это следующий раздел, жест вбок двигает линию
let wheelLast = 0;
let wheelSize = 0;
let wheelLock = 0;
addEventListener('wheel', event => {
  if (event.ctrlKey || select('dialog').open) return;
  event.preventDefault();
  stopHint();
  const now = performance.now();
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return move(goal - event.deltaX / innerWidth * 100, 0.4);
  const size = Math.abs(event.deltaY);
  const fresh = now - wheelLast > 140 || size > wheelSize * 1.6 + 6; // новый жест, а не инерция прошлого
  wheelLast = now;
  wheelSize = size;
  if (!fresh || now < wheelLock || size < 4) return;
  wheelLock = now + 620;
  go(event.deltaY > 0 ? 1 : -1);
}, { passive: false });
// с клавиатуры дошли до того, что закрыто другой стороной: открываем его
document.addEventListener('focusin', event => {
  const side = event.target.closest('main .plan, main .show');
  if (!side || !event.target.matches(':focus-visible')) return;
  const white = side.classList.contains('plan');
  if (white ? goal < rest(current) - 4 : goal > rest(current) + 4) move(rest(current));
});

/* ---------- Первый экран: в одном видео сверху кадры, снизу их эскиз ---------- */
const reel = document.createElement('video');
Object.assign(reel, { muted: true, loop: true, playsInline: true, preload: 'none' });
reel.setAttribute('playsinline', '');
reel.src = phone.matches ? 'assets/live-phone.mp4' : 'assets/live.mp4';
const screens = selectAll('#start canvas').map((canvas, index) => ({ canvas, pen: canvas.getContext('2d', { alpha: false }), index }));
let shownAt = -1;
let rolling = false;
function roll() {
  if (reel.paused) { rolling = false; return; }
  if (reel.readyState > 1 && reel.currentTime !== shownAt) {
    shownAt = reel.currentTime;
    const wide = reel.videoWidth;
    const high = reel.videoHeight / 2;
    screens.forEach(({ canvas, pen, index }) => {
      if (index ? place < 0.5 : place > 99.5) return; // эту сторону не видно
      if (canvas.width !== wide) { canvas.width = wide; canvas.height = high; }
      pen.drawImage(reel, 0, index * high, wide, high, 0, 0, wide, high);
      canvas.classList.add('live');
    });
  }
  requestAnimationFrame(roll);
}
function feed() {
  const play = current.id === 'start' && !document.hidden && !calm && !select('dialog').open;
  if (play && reel.paused) reel.play().then(() => { if (!rolling) { rolling = true; roll(); } }).catch(() => {});
  if (!play && !reel.paused) reel.pause();
}
document.addEventListener('visibilitychange', () => { feed(); if (document.hidden) track.pause(); else if (soundOn) track.play().catch(() => {}); });

// Подсказка: линия сама немного двигается, пока её не тронули
let hints = [];
function stopHint() { hints.forEach(clearTimeout); hints = []; }
if (!calm) hints = [[900, 14], [1900, -14], [2900, 0]].map(([wait, shift]) => setTimeout(() => move(rest(current) + shift, 0.055), wait));

/* ---------- Звук: на белой стороне глухо, как за стеной, на чёрной в полную силу ---------- */
const track = new Audio();
track.loop = true;
track.preload = 'none';
track.src = 'assets/sound.m4a';
let soundOn = false;
let filter = null;
let gain = null;
let audio = null;
function tuneSound() {
  if (!filter) return;
  const open = 1 - place / 100;
  filter.frequency.setTargetAtTime(260 * 77 ** open, audio.currentTime, 0.03);
  gain.gain.setTargetAtTime(0.35 + 0.65 * open, audio.currentTime, 0.03);
}
function toggleSound(on = !soundOn) {
  soundOn = on;
  selectAll('.sound').forEach(button => button.setAttribute('aria-pressed', soundOn));
  if (!soundOn) return track.pause();
  if (!audio) {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    gain = audio.createGain();
    audio.createMediaElementSource(track).connect(filter).connect(gain).connect(audio.destination);
  }
  audio.resume();
  tuneSound();
  track.play().catch(() => toggleSound(false));
}

/* ---------- Отзывы и вопросы: слева выбираем, справа читаем ---------- */
['#reviews', '#questions'].forEach(id => {
  const buttons = selectAll('.pick button', select(id));
  const texts = selectAll('blockquote', select(id));
  buttons.forEach((button, index) => {
    button.onclick = () => {
      press(buttons, button);
      texts.forEach((text, n) => { text.hidden = n !== index; });
      if (goal > rest(current) + 4) move(rest(current));
      if (!calm) texts[index].animate({ opacity: [0, 1], translate: ['24px 0', '0 0'] }, { duration: 320, easing: 'ease-out' });
      fitText();
    };
  });
  press(buttons, buttons[0]);
  texts[0].hidden = false;
});

// Праздники: следующее фото вместе со своим эскизом
const photos = [['about-party', 'Общее фото с гостями'], ['gallery-dance', 'Mademin танцует под диско-шарами', 'right'], ['gallery-party', 'Гости в зале'], ['gallery-roof', 'Диджей-сет на крыше с видом на ночной город'], ['gallery-toast', 'Гостья с бокалом у стола с закусками', 'tall']];
let photo = 0;
select('.next-photo').onclick = async () => {
  photo = (photo + 1) % photos.length;
  const [name, text, kind] = photos[photo];
  const [real, drawing] = ['', '-plan'].map(end => Object.assign(new Image(), { src: 'assets/' + name + end + '.webp' }));
  await Promise.all([real.decode(), drawing.decode()]).catch(() => {});
  const [show, plan] = ['.show .shot', '.plan .shot'].map(query => select('#events ' + query));
  [[show, real], [plan, drawing]].forEach(([node, image]) => {
    node.src = image.src;
    node.className = 'shot ' + (kind || '');
    if (!calm) node.animate({ opacity: [0, 1] }, { duration: 350 });
  });
  show.alt = text;
  const [next] = photos[(photo + 1) % photos.length];
  ['', '-plan'].forEach(end => { new Image().src = 'assets/' + next + end + '.webp'; });
};

/* ---------- Видео со звуком ---------- */
const dialog = select('dialog');
const fullVideo = select('video', dialog);
dialog.onclick = event => { if (event.target !== fullVideo) dialog.close(); };
dialog.onclose = () => { fullVideo.pause(); feed(); };
select('.watch').onclick = () => {
  const source = phone.matches ? 'assets/reel-phone.mp4' : 'assets/reel.mp4';
  if (fullVideo.getAttribute('src') !== source) fullVideo.src = source;
  if (soundOn) toggleSound(false);
  dialog.classList.add('watching');
  dialog.showModal();
  feed();
  fullVideo.currentTime = 0;
  fullVideo.play().catch(() => {});
};
// Фото и видео нельзя сохранить через меню, долгим нажатием или перетащить на компьютер
for (const name of ['contextmenu', 'dragstart']) {
  document.addEventListener(name, event => { if (!event.target.closest('a, input, textarea, p, blockquote')) event.preventDefault(); });
}

/* ---------- Заявка: слева поля, справа собирается афиша ---------- */
const form = select('form');
const posterDate = select('.poster-date');
const posterRest = select('.poster-rest');
function poster() {
  const { format, date, city, guests } = form.elements;
  const title = format.selectedOptions[0].dataset.word;
  selectAll('#request .word').forEach(word => {
    word.textContent = title;
    word.style.setProperty('--n', Math.max(title.length, 7));
  });
  posterDate.textContent = date.value.trim();
  const people = guests.value.trim();
  const count = +people;
  const noun = count % 10 === 1 && count % 100 !== 11 ? 'гость' : [2, 3, 4].includes(count % 10) && ![12, 13, 14].includes(count % 100) ? 'гостя' : 'гостей';
  posterRest.textContent = (phone.matches && date.value.trim() ? ', ' : '') + [city.value.trim(), people && (Number.isInteger(count) ? people + ' ' + noun : people)].filter(Boolean).join(', ');
  if (posterRest.textContent === ', ') posterRest.textContent = '';
  select('.poster-empty').hidden = !!(posterDate.textContent || posterRest.textContent);
}
form.oninput = poster;
poster();

// Форма открывает Telegram с готовым текстом, отправляет его сам клиент.
// Если Telegram не открылся, остаётся запасной путь: позвонить или скопировать заявку
const spare = select('.spare');
const spareNote = select('p', spare);
const spareText = select('textarea', spare);
const ownNumber = '+7\u00a0985\u00a0140\u201154\u201140';
form.onsubmit = event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const request = [['Имя', data.name], ['Связь', data.contact], ['Формат', data.format || 'пока не знаю'], ['Город', data.city], ['Дата', data.date], ['Гостей', data.guests]]
    .filter(([, value]) => value.trim()).map(([name, value]) => name + ': ' + value.trim());
  spareText.value = ['Заявка с сайта MADEVENTS', ...request].join('\n');
  spareText.hidden = true;
  spareNote.textContent = tidy('Заявка открылась в Telegram, осталось нажать «Отправить». Если Telegram не открылся, позвоните нам или скопируйте заявку.');
  spare.hidden = false;
  form.hidden = true;
  reach('request');
  const link = document.createElement('a');
  link.href = 'https://t.me/mademin_official?text=' + encodeURIComponent(spareText.value);
  link.target = '_blank';
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
};
select('.again').onclick = () => { spare.hidden = true; form.hidden = false; };
select('.copy').onclick = async () => {
  reach('copy');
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
  if (current.id === 'request') return;
  noticeShown = true;
  notice.hidden = false;
}
selectAll('a[href^="tel:"]').forEach(link => link.addEventListener('click', () => reach('call')));
selectAll('.ways a[href*="t.me"]').forEach(link => link.addEventListener('click', () => reach('telegram')));
selectAll('.ways a[href*="wa.me"]').forEach(link => link.addEventListener('click', () => reach('whatsapp')));

// Начинаем с раздела из адреса
const asked = tracks.find(item => location.hash === '#' + item.id);
place = goal = rest(current);
draw();
load(current);
if (asked && asked !== current) open(asked); else open(current, true);
addEventListener('hashchange', () => { const next = tracks.find(item => location.hash === '#' + item.id); if (next) open(next); });
document.fonts.ready.then(fitText);
let width = innerWidth;
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; move(rest(current)); poster(); } fitText(); });
