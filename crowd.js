// Гости: маленькие люди, вид сверху. Каждый зал (Hall) это холст, который живёт, только пока он на экране.
const TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mix = (a, b, k) => a + (b - a) * k;
const limit = (value, low, high) => Math.min(high, Math.max(low, value));
// одинаковая «случайность» при каждой загрузке
const seeded = seed => () => ((seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 1831565813 | 0) >>> 0) / 4294967296;

const SKIN = ['#f0c4a0', '#e2ab84', '#c98a62'];
// [одежда, волосы, вид]: s костюм, d платье, t рубашка или футболка
const LOOKS = [
  ['#17181c', '#2a1a13', 's'], ['#e8112d', '#1d1310', 'd'], ['#1f2c55', '#5a3820', 's'], ['#f4f4f2', '#2a1a13', 't'],
  ['#0f8f80', '#17100d', 'd'], ['#3b3d44', '#111', 's'], ['#f27ab0', '#d9a955', 'd'], ['#17181c', '#8d8d8d', 's'],
  ['#2f6fed', '#5a3820', 't'], ['#17181c', '#d9a955', 'd'], ['#6d1f33', '#111', 's'], ['#f3c22b', '#a43e1c', 'd'],
  ['#9fc8f2', '#2a1a13', 't'], ['#17181c', '', 's'], ['#c9ccd4', '#a43e1c', 'd'], ['#17181c', '#3a241a', 's']
];
const MC = LOOKS.push(['#ffffff', '#1a120e', 's']) - 1; // ведущий в белом пиджаке
const BRIDE = LOOKS.push(['#ffffff', '#c98f3c', 'v']) - 1;
const GROOM = LOOKS.push(['#17181c', '#2a1a13', 's']) - 1;
const POSES = { stand: 0, left: 1, right: 2, up: 3, sway: 4, sit: 5, mic: 6, clap: 7 };

// Рисует человека лицом вверх. Единица: половина ширины плеч
function drawPerson(g, look, pose, dark) {
  let [cloth, hair, kind] = LOOKS[look];
  if (dark && kind === 's' && look !== MC) cloth = { '#17181c': '#5a5d68', '#1f2c55': '#4a63b8', '#3b3d44': '#7b7f8c', '#6d1f33': '#a83a55' }[cloth] || cloth;
  if (dark && cloth === '#17181c') cloth = '#8a5cd6';
  const skin = SKIN[look % 3];
  const oval = (x, y, a, b, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, a, b, 0, 0, TAU);
    g.fill();
  };
  const arm = (side, x, y) => {
    g.strokeStyle = cloth;
    g.lineWidth = 0.42;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(side * 0.78, 0);
    g.lineTo(x, y);
    g.stroke();
    oval(x, y, 0.2, 0.2, skin);
  };
  const shoe = dark ? '#d8d8d8' : '#0b0b0c';
  const step = pose === 1 ? 1 : pose === 2 ? -1 : 0;
  if (pose !== 5) {
    oval(-0.38, -0.1 - step * 0.5, 0.21, 0.36, shoe);
    oval(0.38, -0.1 + step * 0.5, 0.21, 0.36, shoe);
  }
  if (kind === 'v') { // платье со шлейфом
    g.fillStyle = '#e9e9ef';
    g.beginPath();
    g.moveTo(-0.7, 0);
    g.quadraticCurveTo(-1.5, 2.3, 0, 2.5);
    g.quadraticCurveTo(1.5, 2.3, 0.7, 0);
    g.fill();
  }
  if (kind === 'd') oval(0, 0.1, 0.86, 0.8, cloth);
  if (pose === 3) { arm(-1, -0.95, -0.95); arm(1, 0.95, -0.95); }
  else if (pose === 4) { arm(-1, -1.35, 0.25); arm(1, 0.7, -1.05); }
  else if (pose === 5) { arm(-1, -0.5, -0.8); arm(1, 0.5, -0.8); }
  else if (pose === 6) { arm(-1, -1.25, -0.5); arm(1, 0.28, -0.82); }
  else if (pose === 7) { arm(-1, -0.14, -0.95); arm(1, 0.14, -0.95); }
  else { arm(-1, -0.92, step * 0.5 - 0.05); arm(1, 0.92, -step * 0.5 - 0.05); }
  oval(0, 0, 1, 0.5, cloth);
  if (kind === 's') {
    g.fillStyle = look === MC ? '#17181c' : '#fff';
    g.beginPath();
    g.moveTo(-0.26, -0.5);
    g.lineTo(0.26, -0.5);
    g.lineTo(0, 0);
    g.fill();
  }
  if (pose === 6) {
    g.fillStyle = '#e8112d';
    g.fillRect(0.2, -1.15, 0.17, 0.4);
    oval(0.285, -1.18, 0.17, 0.17, '#222');
  }
  if ('dv'.includes(kind) && hair) oval(0, 0.32, 0.5, 0.56, hair);
  oval(0, -0.15, 0.47, 0.47, skin);
  oval(0, 0.04, 0.52, 0.5, hair || skin);
  if (!hair) oval(-0.12, -0.02, 0.16, 0.13, '#ffffff66');
}

const sheets = {};
function sheet(u, scale, dark) {
  const key = [u.toFixed(1), scale, dark].join();
  if (sheets[key]) return sheets[key];
  const cell = Math.ceil(u * 5.4 * scale);
  const canvas = document.createElement('canvas');
  canvas.width = cell * 8;
  canvas.height = cell * LOOKS.length;
  const g = canvas.getContext('2d');
  LOOKS.forEach((_, look) => {
    for (let pose = 0; pose < 8; pose++) {
      g.setTransform(u * scale, 0, 0, u * scale, (pose + 0.5) * cell, (look + 0.5) * cell);
      drawPerson(g, look, pose, dark);
    }
  });
  return sheets[key] = { canvas, cell };
}

// Расстановки. Каждая получает размеры зала (w, h), единицу u и число гостей n
// и возвращает места { x, y, a: куда смотрит, p: поза } и рисунок предметов.
const RIGHT = Math.PI / 2;
const facing = (x, y, tx, ty) => Math.atan2(tx - x, y - ty);
const disc = (g, x, y, r, color) => {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, Math.max(0, r), 0, TAU);
  g.fill();
};
const chair = (g, slot, u, color) => {
  g.save();
  g.translate(slot.x, slot.y);
  g.rotate(slot.a);
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(-0.95 * u, -0.55 * u, 1.9 * u, 1.75 * u, 0.4 * u);
  g.fill();
  g.restore();
};

function drawDecks(g, x, y, u, t, grow = 1) {
  g.save();
  g.translate(x, y);
  g.scale(grow, grow);
  g.fillStyle = 'rgb(0 0 0/.2)';
  g.fillRect(-5 * u + u * 0.5, -1.7 * u + u * 0.6, 10 * u, 3.4 * u);
  g.fillStyle = '#17181c';
  g.beginPath();
  g.roundRect(-5 * u, -1.7 * u, 10 * u, 3.4 * u, 0.3 * u);
  g.fill();
  for (const side of [-1, 1]) {
    disc(g, side * 3.2 * u, 0, 1.3 * u, '#33353c');
    disc(g, side * 3.2 * u, 0, 0.5 * u, side < 0 ? '#e8112d' : '#f4f4f2');
    g.strokeStyle = '#fff';
    g.lineWidth = u * 0.12;
    g.beginPath();
    g.moveTo(side * 3.2 * u, 0);
    g.lineTo(side * 3.2 * u + Math.cos(t * 3.4 * side) * 1.2 * u, Math.sin(t * 3.4 * side) * 1.2 * u);
    g.stroke();
  }
  ['#3ddc97', '#f3c22b', '#f27ab0', '#2f6fed'].forEach((color, index) => {
    g.fillStyle = color;
    g.globalAlpha = Math.sin(t * 6 + index * 1.7) > -0.2 ? 1 : 0.35;
    g.fillRect((-1.25 + index * 0.66) * u, 0.65 * u, 0.5 * u, 0.5 * u);
  });
  g.globalAlpha = 1;
  g.fillStyle = '#cfd2da';
  for (let i = 0; i < 4; i++) g.fillRect((-1.1 + i * 0.66) * u, (-1.15 + 0.35 * Math.sin(t * 1.3 + i * 2)) * u, 0.26 * u, 0.5 * u);
  g.restore();
}

// Овал, по которому гости стоят на равном расстоянии: at(доля пути) -> точка
function oval(cx, cy, rx, ry) {
  const steps = 240;
  const way = [0];
  for (let i = 1; i <= steps; i++) {
    const a = i / steps * TAU;
    const b = (i - 1) / steps * TAU;
    way.push(way[i - 1] + Math.hypot((Math.cos(a) - Math.cos(b)) * rx, (Math.sin(a) - Math.sin(b)) * ry));
  }
  const length = way[steps];
  return {
    length,
    at(part) {
      const goal = (part % 1 + 1) % 1 * length;
      let low = 0;
      let high = steps;
      while (high - low > 1) {
        const half = low + high >> 1;
        if (way[half] > goal) high = half; else low = half;
      }
      const a = (low + (goal - way[low]) / (way[high] - way[low])) / steps * TAU;
      return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry, dx: -Math.sin(a) * rx, dy: Math.cos(a) * ry };
    }
  };
}
// Кольца вокруг середины: последнее неполное кольцо становится просто реже
function rings(w, h, u, n, first, gap, space) {
  const list = [];
  const wide = Math.max(0, Math.min(w * 0.22, (w - h) / 2));
  let left = n;
  for (let ring = 0; left > 0; ring++) {
    const ry = (first + ring * gap) * u;
    if (ry > h / 2 - 1.1 * u) break;
    const line = oval(w / 2, h / 2, Math.min(ry + wide * (0.4 + ring * 0.24), w / 2 - 1.4 * u), ry);
    const count = Math.min(left, Math.floor(line.length / (space * u)));
    left -= count;
    list.push({ line, count });
  }
  return list;
}

const scenes = {
  wedding(w, h, u, n) {
    const slots = [];
    const mid = h / 2;
    const altar = Math.min(w * 0.86, w - 9 * u);
    slots.push({ x: altar, y: mid - 1.25 * u, a: Math.PI, p: 'stand', look: BRIDE }, { x: altar, y: mid + 1.25 * u, a: 0, p: 'stand', look: GROOM }, { x: altar + 4 * u, y: mid, a: -RIGHT, p: 'mic', look: MC });
    const rows = limit(Math.round(Math.sqrt(n * h / w / 2.2)), 2, Math.floor((mid - 3.2 * u) / (2.7 * u)));
    for (let column = 0; slots.length < n && altar - (column + 1.9) * 4.1 * u > 0; column++) {
      for (let row = 0; row < rows; row++) for (const side of [-1, 1]) {
        slots.push({ x: altar - (column + 1.9) * 4.1 * u, y: mid + side * (4 + row * 2.7) * u, a: RIGHT, p: 'sit', chair: true });
      }
    }
    return {
      slots,
      floor(g, t, k) {
        g.fillStyle = '#e8112d';
        g.fillRect(0, mid - 1.9 * u, (altar + 1.4 * u) * k, 3.8 * u);
        const colors = ['#f27ab0', '#fff', '#2f8f4e', '#f4b7cf', '#2f8f4e'];
        for (let i = 0; i < 19; i++) {
          const a = -1.25 + i * 2.5 / 18;
          const size = (i % 2 ? 0.75 : 1) * u * k;
          disc(g, altar + 0.2 * u + Math.cos(a) * 7 * u + 0.3 * u, mid + Math.sin(a) * 7 * u + 0.4 * u, size, 'rgb(0 0 0/.15)');
          disc(g, altar + 0.2 * u + Math.cos(a) * 7 * u, mid + Math.sin(a) * 7 * u, size, colors[i % 5]);
        }
      }
    };
  },
  banquet(w, h, u, n) {
    const slots = [];
    const tables = [];
    const pitch = 14.5 * u;
    const rows = Math.max(1, Math.floor((h - u) / (12.6 * u)));
    const columns = Math.max(1, Math.floor((w - pitch * (rows > 1 ? 0.5 : 0)) / pitch));
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
      tables.push({ x: w / 2 + (column - (columns - 1) / 2 + (rows > 1 ? (row % 2 ? 0.25 : -0.25) : 0)) * pitch, y: h / 2 + (row - (rows - 1) / 2) * Math.min(h / rows, 15 * u) });
    }
    tables.sort((a, b) => Math.hypot(a.x - w / 2, a.y - h / 2) - Math.hypot(b.x - w / 2, b.y - h / 2));
    tables.length = Math.min(tables.length, Math.ceil(n / 8));
    tables.forEach((table, index) => {
      for (let i = 0; i < 8 && slots.length < n; i++) {
        const a = i / 8 * TAU + index;
        const x = table.x + Math.sin(a) * 4.7 * u;
        const y = table.y - Math.cos(a) * 4.7 * u;
        slots.push({ x, y, a: facing(x, y, table.x, table.y), p: 'sit', chair: true });
      }
    });
    return {
      slots,
      floor(g, t, k) {
        tables.forEach(({ x, y }, index) => {
          disc(g, x + 0.5 * u, y + 0.7 * u, 3.4 * u * k, 'rgb(0 0 0/.14)');
          disc(g, x, y, 3.4 * u * k, index % 5 === 2 ? '#e8112d' : '#17181c');
          for (let i = 0; i < 8; i++) {
            const a = i / 8 * TAU + index;
            disc(g, x + Math.sin(a) * 2.5 * u * k, y - Math.cos(a) * 2.5 * u * k, 0.55 * u * k, '#fff');
          }
          disc(g, x, y, 0.95 * u * k, '#2f8f4e');
          for (let i = 0; i < 5; i++) disc(g, x + Math.sin(i * 1.26) * 0.55 * u * k, y + Math.cos(i * 1.26) * 0.55 * u * k, 0.42 * u * k, i % 2 ? '#fff' : '#f27ab0');
        });
      }
    };
  },
  birthday(w, h, u, n) {
    const slots = [];
    const cx = w / 2;
    const cy = h / 2;
    slots.push({ x: cx, y: cy + 5.2 * u, a: 0, p: 'clap', look: 1 });
    rings(w, h, u, n, 8.2, 2.9, 2.6).forEach(({ line, count }, ring) => {
      for (let i = 0; i < count; i++) {
        const { x, y } = line.at((i + ring * 0.5) / count);
        slots.push({ x, y, a: facing(x, y, cx, cy), p: (i + ring) % 3 ? 'clap' : 'up' });
      }
    });
    return {
      slots,
      floor(g, t, k) {
        disc(g, cx + 0.7 * u, cy + u, 3.7 * u * k, 'rgb(0 0 0/.15)');
        disc(g, cx, cy, 3.7 * u * k, '#f27ab0');
        disc(g, cx, cy, 3 * u * k, '#fff');
        disc(g, cx, cy, 1.9 * u * k, '#f27ab0');
        for (let i = 0; i < 12; i++) disc(g, cx + Math.cos(i * TAU / 12) * 3.35 * u * k, cy + Math.sin(i * TAU / 12) * 3.35 * u * k, 0.32 * u * k, '#e8112d');
        for (let i = 0; i < 7; i++) {
          const x = cx + Math.cos(i * TAU / 7) * 1.3 * u * k;
          const y = cy + Math.sin(i * TAU / 7) * 1.3 * u * k;
          disc(g, x, y, (0.5 + 0.12 * Math.sin(t * 9 + i * 2)) * u * k, '#ffd66e');
          disc(g, x, y, 0.2 * u * k, '#e8112d');
        }
      }
    };
  },
  party(w, h, u, n) {
    const random = seeded(7);
    const slots = [{ x: w / 2, y: 1.7 * u, a: Math.PI, p: 'sway', look: MC }];
    for (let tries = 0; slots.length < n && tries < 6000; tries++) {
      const x = mix(1.5 * u, w - 1.5 * u, random());
      const y = mix(1.6 * u, h - 1.6 * u, random());
      if (Math.abs(x - w / 2) < 8 * u && y < 8.4 * u) continue;
      if (slots.some(slot => Math.hypot(slot.x - x, slot.y - y) < 2.75 * u)) continue;
      slots.push({ x, y, a: facing(x, y, w / 2, 4 * u) + (random() - 0.5) * 1.6, p: 'dance', beat: random() });
    }
    return {
      slots,
      floor(g, t, k) {
        ['#e8112d', '#2f6fed', '#f3c22b', '#f27ab0', '#0f8f80'].forEach((color, i) => {
          g.globalAlpha = 0.26 * k;
          disc(g, w * (0.5 + 0.42 * Math.sin(t * 0.5 + i * 1.3)), h / 2 + (h / 2 - 6 * u) * Math.cos(t * 0.63 + i * 2.1), 6 * u, color);
        });
        g.globalAlpha = 1;
        drawDecks(g, w / 2, 4.6 * u, u, t, k);
      }
    };
  },
  festival(w, h, u, n) {
    const random = seeded(21);
    const slots = [];
    const deep = Math.min(w * 0.16, 15 * u);
    const cy = h / 2;
    [[-0.24, 'sway'], [0, 'mic'], [0.24, 'up']].forEach(([y, p], i) => slots.push({ x: w - deep * 0.55, y: cy + y * h, a: -RIGHT, p, look: [6, MC, 11][i] }));
    for (let row = 0; slots.length < n && row < 60; row++) {
      const r = h * 0.42 + deep + (row * 2.6 + 1) * u;
      const cx = w + h * 0.42 - deep * 0.1;
      const count = Math.floor(r * 2.4 / (2.4 * u));
      for (let i = 0; i <= count && slots.length < n; i++) {
        if (random() < row * 0.05) continue; // чем дальше от сцены, тем свободнее
        const a = Math.PI - 1.2 + 2.4 * (i + (row % 2) / 2) / count;
        const x = cx + Math.cos(a) * r + (random() - 0.5) * 0.7 * u;
        const y = cy + Math.sin(a) * r + (random() - 0.5) * 0.7 * u;
        if (x < w - deep - 1.6 * u && y > 1.2 * u && y < h - 1.2 * u && x > u) slots.push({ x, y, a: facing(x, y, w - deep * 0.5, cy), p: random() < 0.55 ? 'jump' : 'stand', beat: random() });
      }
    }
    return {
      slots,
      floor(g, t, k) {
        const x = w - deep * k;
        g.fillStyle = 'rgb(0 0 0/.15)';
        g.fillRect(x - 0.6 * u, 0.1 * h + u, deep, 0.8 * h);
        g.fillStyle = '#17181c';
        g.fillRect(x, 0.08 * h, deep + 2, 0.84 * h);
        g.fillStyle = '#e8112d';
        g.fillRect(x, 0.08 * h, 0.5 * u, 0.84 * h);
        for (const side of [0.02, 0.98]) {
          g.fillStyle = '#33353c';
          g.fillRect(x + u, side * h - 1.6 * u, 4 * u, 3.2 * u);
        }
        ['#f3c22b', '#f27ab0', '#2f6fed'].forEach((color, i) => {
          const a = Math.PI + 0.3 * Math.sin(t * 0.9 + i * 2);
          const y = h * (0.3 + i * 0.2);
          const reach = Math.min(w * 0.55, h * 1.25);
          const light = g.createLinearGradient(x, 0, x - reach, 0);
          light.addColorStop(0, color);
          light.addColorStop(1, color + '00');
          g.globalAlpha = 0.45 * k;
          g.fillStyle = light;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(a - 0.1) * reach, y + Math.sin(a - 0.1) * reach);
          g.lineTo(x + Math.cos(a + 0.1) * reach, y + Math.sin(a + 0.1) * reach);
          g.fill();
        });
        g.globalAlpha = 1;
      }
    };
  },
  talk(w, h, u, n) {
    const slots = [{ x: w / 2 - 4 * u, y: 4.2 * u, a: Math.PI, p: 'mic', look: MC }];
    const rows = limit(Math.round(Math.sqrt(n * h / w / 1.2)), 2, Math.max(2, Math.floor((h - 9.5 * u) / (3.5 * u))));
    const columns = Math.min(Math.floor((w - 5 * u) / (2.9 * u)), Math.ceil(n / rows));
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns && slots.length < n; column++) {
      const from = column - (columns - 1) / 2;
      slots.push({ x: w / 2 + from * 2.75 * u + Math.sign(from || 1) * 1.6 * u, y: (9.4 + row * 3.5) * u, a: 0, p: 'sit', chair: true });
    }
    return {
      slots,
      floor(g, t, k) {
        const half = Math.min(w * 0.3, 20 * u) * k;
        g.fillStyle = '#17181c';
        g.fillRect(w / 2 - half, 0.6 * u, half * 2, 1.1 * u);
        g.fillStyle = 'rgb(232 17 45/.1)';
        g.beginPath();
        g.moveTo(w / 2 - half, 1.7 * u);
        g.lineTo(w / 2 + half, 1.7 * u);
        g.lineTo(w / 2 + half * 1.2, 7.4 * u);
        g.lineTo(w / 2 - half * 1.2, 7.4 * u);
        g.fill();
        g.fillStyle = 'rgb(0 0 0/.15)';
        g.fillRect(w / 2 + 2.5 * u, 3.8 * u, 3.4 * u, 1.7 * u);
        g.fillStyle = '#e8112d';
        g.fillRect(w / 2 + 2 * u, 3.2 * u, 3.4 * u * k, 1.7 * u);
      }
    };
  },
  newyear(w, h, u, n) {
    const slots = [];
    const cx = w / 2;
    const cy = h / 2;
    rings(w, h, u, n, 7.6, 3.1, 2.75).forEach(({ line, count }, ring) => {
      for (let i = 0; i < count; i++) slots.push({ ring, line, at: i / count, x: cx, y: cy, a: 0, p: 'march' });
    });
    // хоровод: соседние круги идут навстречу
    const move = t => slots.forEach(slot => {
      const way = slot.ring % 2 ? -1 : 1;
      const { x, y, dx, dy } = slot.line.at(slot.at + way * t * 2.6 * u / slot.line.length);
      slot.x = x;
      slot.y = y;
      slot.a = Math.atan2(dx * way, -dy * way);
    });
    move(0);
    return {
      slots,
      move,
      floor(g, t, k) {
        const star = (r, points, color, turn) => {
          g.fillStyle = color;
          g.beginPath();
          for (let i = 0; i < points * 2; i++) {
            const a = i / points / 2 * TAU + turn;
            const size = (i % 2 ? 0.76 : 1) * r * u * k;
            g.lineTo(cx + Math.cos(a) * size, cy + Math.sin(a) * size);
          }
          g.fill();
        };
        disc(g, cx + 0.8 * u, cy + 1.1 * u, 4.6 * u * k, 'rgb(0 0 0/.15)');
        star(5.2, 14, '#1c6b3a', 0);
        star(3.9, 12, '#26844a', 0.2);
        star(2.6, 9, '#34a05d', 0.5);
        const lamps = ['#f3c22b', '#e8112d', '#fff', '#2f6fed'];
        for (let i = 0; i < 26; i++) {
          const r = (1.2 + i * 0.13) * u * k;
          g.globalAlpha = Math.sin(t * 3 + i * 1.9) > -0.3 ? 1 : 0.35;
          disc(g, cx + Math.cos(i * 2.4) * r, cy + Math.sin(i * 2.4) * r, 0.3 * u, lamps[i % 4]);
        }
        g.globalAlpha = 1;
        g.fillStyle = '#f3c22b';
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = i / 10 * TAU + 0.3;
          const r = (i % 2 ? 0.45 : 1.1) * u * k;
          g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        g.fill();
      }
    };
  }
};

const everyHall = [];
const halls = new Set(); // те, что сейчас на экране
class Hall {
  // plan: имя из scenes или своя функция с тем же ответом
  constructor(place, { plan, count, dark = false, shade = 'rgb(0 0 0/.16)', from = 'sides', size = 1 }) {
    Object.assign(this, { place, plan, count, dark, shade, from, size, guests: [], bits: [], seen: false, live: false, since: 0 });
    everyHall.push(this);
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'guests';
    this.canvas.setAttribute('aria-hidden', 'true');
    place.append(this.canvas);
    this.pen = this.canvas.getContext('2d');
    new ResizeObserver(() => this.fit()).observe(place);
    new IntersectionObserver(([entry]) => {
      this.live = entry.isIntersecting;
      if (this.live) {
        if (!this.seen) this.enter();
        halls.add(this);
        wake();
      } else halls.delete(this);
    }, { rootMargin: '60px 0px' }).observe(place);
  }

  fit() {
    const w = this.place.clientWidth;
    const h = this.place.clientHeight;
    if (!w || !h || w === this.w && Math.abs(h - this.h) < 2) return;
    this.w = w;
    this.h = h;
    this.set(this.plan, this.count);
    if (this.seen) this.guests.forEach(guest => { guest.x = guest.slot.x; guest.y = guest.slot.y; });
    this.frame(0, performance.now() / 1000);
  }

  set(plan, count) {
    this.plan = plan;
    this.count = count;
    if (!this.w) return;
    const { w, h } = this;
    const n = typeof count === 'function' ? count(w, h) : count;
    // на большую компанию смотрим с большей высоты
    const close = typeof plan === 'string' && n < 40 ? 1 + (40 - n) / 60 : 1; // небольшую компанию видно ближе
    this.u = Math.min(limit(innerWidth / 114, 8.2, 14) * this.size * close, Math.sqrt(w * h / n) / 3.6);
    this.pad = Math.ceil(this.u * 3);
    this.scale = Math.min(devicePixelRatio || 1, 2) * quality;
    this.quiet = false;
    this.canvas.width = Math.round(w * this.scale);
    this.canvas.height = Math.round((h + this.pad * 2) * this.scale);
    this.canvas.style.cssText = `top:${-this.pad}px;width:${w}px;height:${h + this.pad * 2}px`;
    this.scene = (typeof plan === 'function' ? plan : scenes[plan])(w, h, this.u, n, this);
    this.scene.slots.forEach(slot => { slot.taken = null; });
    this.since = performance.now() / 1000;
    this.sheet = sheet(this.u, this.scale, this.dark);
    this.seat();
    wake();
  }

  // Каждому месту достаётся ближайший свободный гость, лишние уходят
  seat() {
    const { slots } = this.scene;
    const free = this.guests.filter(guest => !guest.gone);
    slots.forEach((slot, index) => {
      let best = -1;
      let near = Infinity;
      free.forEach((guest, i) => {
        const far = (guest.x - slot.x) ** 2 + (guest.y - slot.y) ** 2;
        const fits = slot.look === undefined ? guest.look < MC : guest.look === slot.look;
        if (fits && far < near) { near = far; best = i; }
      });
      let guest = best < 0 ? null : free.splice(best, 1)[0];
      if (!guest) {
        guest = { look: slot.look ?? (index * 7 + (index >> 3) * 3) % MC, stride: index, wait: 0, cheer: 0 };
        this.outside(guest, slot);
        this.guests.push(guest);
      }
      guest.slot = slot;
      guest.pace = 0.85 + (index * 37 % 10) / 24;
    });
    free.forEach(guest => {
      guest.gone = true;
      guest.slot = { x: guest.x < this.w / 2 ? -40 : this.w + 40, y: guest.y, a: 0, p: 'stand' };
    });
    if (calm) this.guests.forEach(guest => Object.assign(guest, { x: guest.slot.x, y: guest.slot.y, a: guest.slot.a, wait: 0 }));
  }

  outside(guest, slot) {
    const { w, h, u } = this;
    const spread = (this.guests.length * 29 % 17) / 17;
    if (this.from === 'near') { // отодвигает стул и садится
      const back = (4 + spread * 6) * u;
      Object.assign(guest, { x: slot.x - Math.sin(slot.a) * back, y: slot.y + Math.cos(slot.a) * back });
    } else if (this.from === 'edges') { // от ближайшей стены, чтобы не идти по словам
      const walls = [[slot.x, -2 * u, slot.y], [slot.x, h + 2 * u, h - slot.y], [-2 * u, slot.y, slot.x], [w + 2 * u, slot.y, w - slot.x]];
      const [x, y] = walls.sort((a, b) => a[2] - b[2])[0];
      Object.assign(guest, { x, y });
    } else if (this.from === 'below') Object.assign(guest, { x: slot.x + (spread - 0.5) * 80, y: h + 2.4 * u });
    else Object.assign(guest, { x: slot.x < w / 2 ? -2 * u : w + 2 * u, y: mix(slot.y, h / 2, 0.4) });
    guest.a = facing(guest.x, guest.y, slot.x, slot.y);
    guest.wait = spread * 0.9;
  }

  enter() {
    this.seen = true;
    this.since = performance.now() / 1000;
  }

  // Волна «руки вверх» и конфетти от места нажатия
  cheer(x, y) {
    if (calm) return;
    this.quiet = false;
    const now = performance.now() / 1000;
    this.guests.forEach(guest => { guest.cheer = now + Math.hypot(guest.x - x, guest.y - y) / 620; });
    const colors = ['#e8112d', '#f3c22b', '#2f6fed', '#f27ab0', '#0f8f80', this.dark ? '#fff' : '#17181c'];
    for (let i = 0; i < 46 && this.bits.length < 200; i++) {
      const a = Math.random() * TAU;
      const speed = 60 + Math.random() * 330;
      this.bits.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, a, spin: Math.random() * 12 - 6, born: now, color: colors[i % 6], size: 3 + Math.random() * 5 });
    }
    wake();
  }

  frame(dt, now) {
    const { pen: g, scene, u, scale, w, h, pad } = this;
    if (!scene) return;
    // Все расселись и ничего не движется: не перерисовываем. Танцам и огонькам хватает 30 кадров в секунду
    if (dt && this.quiet) {
      if (!this.lively) return;
      this.owed = (this.owed || 0) + dt;
      if (this.owed < 0.03) return;
      dt = this.owed;
      this.owed = 0;
    }
    const age = now - this.since;
    scene.move?.(now);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(scale, 0, 0, scale, 0, pad * scale);
    const pop = calm ? 1 : limit((age - 0.35) / 0.5, 0, 1);
    scene.floor?.(g, now, 1 - (1 - pop) ** 3);
    if (pop > 0) for (const slot of scene.slots) if (slot.chair) chair(g, slot, u * pop, this.dark ? '#3a3a40' : '#d5d6da');

    const { guests } = this;
    if (dt) for (const guest of guests) this.walk(guest, dt, now);
    this.lively = scene.slots.some(slot => ['dance', 'jump', 'clap'].includes(slot.p));
    this.quiet = !scene.move && pop === 1 && !this.bits.length && !this.eye && guests.every(guest => !guest.gone && !guest.moving && guest.wait <= 0 && !guest.turning && now > guest.cheer + 1.4);
    this.guests = guests.filter(guest => !guest.gone || guest.x > -3 * u && guest.x < w + 3 * u);

    g.fillStyle = this.shade;
    g.beginPath();
    for (const { x, y, a } of this.guests) {
      g.moveTo(x + 0.55 * u + u * Math.cos(a), y + 0.7 * u + u * Math.sin(a));
      g.ellipse(x + 0.55 * u, y + 0.7 * u, u, 0.62 * u, a, 0, TAU);
    }
    g.fill();

    const { canvas, cell } = this.sheet;
    for (const guest of this.guests) {
      const cos = Math.cos(guest.a);
      const sin = Math.sin(guest.a);
      g.setTransform(cos, sin, -sin, cos, guest.x * scale, (guest.y + pad) * scale);
      g.drawImage(canvas, this.pose(guest, now) * cell, guest.look * cell, cell, cell, -cell / 2, -cell / 2, cell, cell);
    }
    g.setTransform(scale, 0, 0, scale, 0, pad * scale);
    scene.above?.(g, now, pop);

    this.bits = this.bits.filter(bit => now - bit.born < 4);
    for (const bit of this.bits) {
      const drag = Math.exp(-dt * 3.2);
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.vx *= drag;
      bit.vy *= drag;
      bit.a += bit.spin * dt * Math.min(1, Math.abs(bit.vx) / 40);
      g.save();
      g.globalAlpha = limit(4 - (now - bit.born), 0, 1);
      g.translate(bit.x, bit.y);
      g.rotate(bit.a);
      g.fillStyle = bit.color;
      g.fillRect(-bit.size / 2, -bit.size / 4, bit.size, bit.size / 2);
      g.restore();
    }
  }

  walk(guest, dt, now) {
    const { slot } = guest;
    if (guest.wait > 0) { guest.wait -= dt; return; }
    const dx = slot.x - guest.x;
    const dy = slot.y - guest.y;
    const far = Math.hypot(dx, dy);
    guest.moving = far > 1.5;
    if (slot.p === 'march' && far < 2.4 * this.u) { // идёт вместе со своим местом
      guest.x = mix(guest.x, slot.x, Math.min(1, dt * 14));
      guest.y = mix(guest.y, slot.y, Math.min(1, dt * 14));
      guest.stride += far * Math.min(1, dt * 14) / (this.u * 1.5);
      this.turn(guest, slot.a, dt * 9);
      return;
    }
    if (guest.moving) {
      const { u } = this;
      const speed = Math.min(far * 5, (7 * u + far * 0.55) * guest.pace);
      let vx = dx / far * speed;
      let vy = dy / far * speed;
      if (far > 3 * u) for (const other of this.guests) { // расходятся, а не проходят насквозь
        const ox = guest.x - other.x;
        const oy = guest.y - other.y;
        const gap = ox * ox + oy * oy;
        if (gap > 0.01 && gap < 5.3 * u * u) {
          const push = (2.3 * u - Math.sqrt(gap)) * 3.2 / Math.sqrt(gap);
          vx += ox * push;
          vy += oy * push;
        }
      }
      guest.x += vx * dt;
      guest.y += vy * dt;
      guest.stride += Math.hypot(vx, vy) * dt / (u * 1.5);
      if (far > u) this.turn(guest, Math.atan2(vx, -vy), dt * 9);
      else this.turn(guest, slot.a, dt * 9);
    } else {
      let a = slot.a;
      if (slot.p === 'dance') a += Math.sin(now * 2.2 + slot.beat * 20) * 0.8;
      const eye = this.eye;
      if (eye && slot.p !== 'sit' && Math.hypot(eye.x - guest.x, eye.y - guest.y) < 13 * this.u) a = facing(guest.x, guest.y, eye.x, eye.y);
      this.turn(guest, a, dt * 6);
    }
  }

  turn(guest, to, k) {
    const gap = ((to - guest.a + Math.PI) % TAU + TAU) % TAU - Math.PI;
    guest.a += gap * Math.min(1, k);
    guest.turning = Math.abs(gap) > 0.03;
  }

  pose(guest, now) {
    if (now > guest.cheer && now < guest.cheer + 1.3) return Math.sin((now - guest.cheer) * 14) > -0.5 ? POSES.up : POSES.sway;
    const { p, beat } = guest.slot;
    if (guest.moving && !calm) {
      const step = Math.floor(guest.stride) % 4;
      return step === 1 ? POSES.left : step === 3 ? POSES.right : POSES.stand;
    }
    if (p === 'dance') return [POSES.up, POSES.sway, POSES.stand, POSES.sway][Math.floor(now * 2.1 + beat * 4) % 4];
    if (p === 'jump') return Math.sin(now * 6 + beat * 9) > 0 ? POSES.up : POSES.clap;
    if (p === 'clap') return Math.sin(now * 9 + guest.look) > 0 ? POSES.clap : POSES.stand;
    return POSES[p] ?? 0;
  }
}

// Если телефон не успевает, один раз снижаем чёткость рисунка гостей
let quality = 1;
let frames = 0;
let slow = 0;
function watch(gap) {
  if (quality < 1 || gap > 0.4) return;
  frames += 1;
  if (gap > 0.034) slow += 1;
  if (frames < 60) return;
  if (slow > 30) {
    quality = 0.6;
    everyHall.forEach(hall => { if (hall.w) hall.set(hall.plan, hall.count); });
  }
  frames = slow = 0;
}

let ticking = false;
let last = 0;
function wake() {
  if (ticking || !halls.size) return;
  ticking = true;
  last = performance.now();
  requestAnimationFrame(tick);
}
function tick(time) {
  watch((time - last) / 1000);
  const dt = limit((time - last) / 1000, 0, 0.05);
  last = time;
  halls.forEach(hall => hall.frame(dt, performance.now() / 1000));
  if (halls.size && !calm) requestAnimationFrame(tick);
  else ticking = false;
}
