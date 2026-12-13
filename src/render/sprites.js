// 全部图案在 100 单位画布上手绘。大块面、轮廓、投影和高光分层烘焙。
export const INK = '#703c2b',
  TAU = Math.PI * 2;
export function paintPath(c, path, fill, stroke = null, width = 2) {
  if (fill) {
    c.fillStyle = fill;
    c.fill(path);
  }
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke(path);
  }
}
export function lineArt(c, d, fill, stroke = INK, width = 2) {
  paintPath(c, new Path2D(d), fill, stroke, width);
}
export function oval(c, x, y, rx, ry, fill, stroke = null, w = 2, angle = 0) {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, angle, 0, TAU);
  paintPath(c, p, fill, stroke, w);
}
export function pigment(c, x, y, r, ...colors) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}
export function stamped(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  c.scale(size / 100, size / 100);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  draw(c);
  return canvas;
}

const skins = [
  ['#ffe7dd', '#ffb1b4', '#eb7987', '#c65d6c', '#924037'],
  ['#fff2ac', '#ffce5e', '#f89336', '#dc7134', '#91481e'],
  ['#f4ffd5', '#b9e58c', '#79bc66', '#589959', '#476138'],
  ['#e4fbff', '#97d5fc', '#5898df', '#5481c3', '#345683'],
  ['#fcefff', '#d7baff', '#ab86e3', '#9671c1', '#67468b'],
];
function drawBun(c, color, special, blink = false) {
  const king = special === 'king',
    k = king ? 1 : color;
  const [light, mid, shade, ear, edge] = skins[k];
  const face = pigment(c, 38, 31, 62, light, mid, shade);
  const P = (d, f, s = edge, w = 2.7) => lineArt(c, d, f, s, w);
  const E = (x, y, w, h, f, s = null, l = 2, a = 0) => oval(c, x, y, w, h, f, s, l, a);
  E(51, 87, 36, 8, '#71351d40');
  c.save();
  if (special === 'fly') {
    P('M26 54 Q6 67 7 94 L32 86 L65 92 L83 65Z', '#d94b3e', '#8b352c');
    c.translate(11, 10);
    c.scale(0.78, 0.8);
  }
  const faces = [
    'M10 57 C10 32 27 18 50 18 C74 18 90 34 90 58 Q90 90 50 90 Q10 90 10 57Z',
    'M6 63 C6 38 24 23 50 23 C76 23 94 40 94 63 Q94 89 50 89 Q6 89 6 63Z',
    'M14 61 Q17 16 50 16 Q84 16 86 61 Q87 91 50 91 Q13 91 14 61Z',
    'M12 55 A38 38 0 1 1 88 55 Q88 93 50 93 Q12 93 12 55Z',
    'M10 64 Q10 45 29 30 Q50 1 71 30 Q90 44 90 64 Q88 91 50 91 Q12 91 10 64Z',
  ];
  P(faces[k], face, edge, 3.5);
  P('M23 78 Q50 93 77 78 Q68 89 50 89 Q33 89 23 78', '#fffae555', null);
  for (let side = 0; side < 2; side++) {
    c.save();
    if (side) {
      c.translate(100, 0);
      c.scale(-1, 1);
    }
    const earPath = [
      'M32 25 Q9 8 8 29 Q3 57 18 44 L28 33',
      'M32 29 Q18 9 10 23 Q1 37 17 42 Q28 41 32 29',
      'M29 25 Q6 17 8 35 Q6 56 17 54 Q25 48 29 25',
      'M31 24 Q8 4 11 21 L15 41 Q28 37 31 24',
      'M31 29 Q9 13 7 33 Q5 51 22 43 L30 34',
    ][k];
    P(earPath, mid);
    P('M16 29 Q17 24 24 29 L16 37Z', ear, null);
    E(25, 65, 8, 4.5, '#ef6573aa');
    E(23, 64, 2, 1.4, '#fff2ccbc');
    if (!blink) {
      E(34, 54, 4.9, 6.1, '#47262b');
      E(32.8, 51.6, 1.65, 1.6, '#fff');
    } else P('M29 55 Q34 48 39 55', null, '#542836', 3.4);
    c.restore();
  }
  E(50, 66, 14, 10, pigment(c, 48, 60, 16, '#ffccc0', '#fb8990'), '#a54445', 2.6);
  for (const x of [45, 55]) E(x, 66, 2.45, 3.8, '#80323c');
  P('M46 79 Q50 83 54 79', null, '#70352b', 2.4);
  E(31, 41, 6, 2.7, '#ffffff88', null, 0, -0.6);
  if (king) {
    P('M28 28 L24 7 L40 15 L50 2 L61 15 L77 7 L72 29 Q50 35 28 28Z', '#ffd950', '#98401a', 3);
    P('M29 23 Q50 28 71 23', null, '#b87317', 4);
    E(50, 19, 5, 6, '#ed4940', '#fff5a0');
  } else if (k === 0) {
    P('M31 20 Q25 8 43 12 Q50 -5 56 11 Q76 6 66 21 Q58 29 50 19 Q42 31 31 20Z', '#78bb59', '#406339');
    P('M50 16 Q60 5 63 9', null, '#477638', 3);
    for (const x of [40, 50, 60]) E(x, x === 50 ? 36 : 31, 1.6, 2.4, '#fff6b3');
  } else if (k === 1) {
    P('M30 26 Q18 12 37 14 Q48 -6 55 12 Q77 9 70 24 Q65 33 30 26Z', '#ffefad');
    E(50, 20, 11, 9, '#ff9320', '#c16820');
    E(47, 16, 5, 2, '#fff7ce');
  } else if (k === 2) {
    P('M50 25 Q25 23 30 6 Q46 4 50 25 Q49 4 71 2 Q70 23 50 25Z', '#579647', '#305936');
    P('M37 12 L50 25 L63 10', null, '#b8ec85', 2);
  } else if (k === 3) {
    for (const [x, y] of [
      [39, 23],
      [60, 24],
      [50, 13],
    ]) {
      E(x, y, 10, 10, pigment(c, x - 2, y - 4, 14, '#8cb3fb', '#3947a1'), '#313d83', 2.6);
      E(x - 3, y - 4, 3, 2, '#e9f3ff');
    }
  } else {
    P('M32 29 Q26 21 38 17 Q34 11 45 9 L48 1 Q63 7 61 14 Q77 23 66 29Z', '#fff2fb');
    P('M39 17 Q54 23 62 15 M45 9 L55 12', null, '#ba85d0', 3);
  }
  if (special === 'wind') {
    P(
      'M15 64 C-4 77 20 96 75 79 Q95 73 88 59 Q109 71 84 82 Q58 95 21 88 Q-7 82 15 64Z',
      '#fffbdd',
      '#087981',
      3
    );
    P('M26 84 C43 96 69 96 76 86', null, '#47e4ef', 5);
  }
  if (special === 'bomb') {
    P(
      'M16 69 L30 78 L38 74 L52 86 L65 73 L72 78 L87 66 Q87 91 60 90 Q52 103 45 92 Q17 90 16 69Z',
      '#ffb313',
      '#b03a23',
      3
    );
    P('M25 78 L38 80 L50 90 L66 79 L78 80', null, '#ffffa6', 4);
  }
  c.restore();
  if (special === 'fly')
    for (let side = 0; side < 2; side++) {
      c.save();
      if (side) {
        c.translate(100, 0);
        c.scale(-1, 1);
      }
      P('M24 58 Q11 50 3 37 Q-2 56 6 58 Q0 73 15 74 Q20 82 28 73Z', '#fffef4', '#8f6041', 2.6);
      P('M8 58 Q12 63 17 63', null, '#c69d7d');
      c.restore();
    }
}

function drawCarrotBun(c) {
  const P = (d, f, s = INK, w = 3) => lineArt(c, d, f, s, w);
  for (const [x, a] of [
    [34, -0.28],
    [65, 0.28],
  ]) {
    oval(c, x, 25, 11, 23, '#fff5df', INK, 3, a);
    oval(c, x, 24, 5, 15, '#ffad9d', null, 0, a);
  }
  oval(c, 50, 62, 39, 31, pigment(c, 38, 42, 50, '#fff', '#fff8db', '#edbc8c'), INK, 3);
  for (const x of [33, 67]) oval(c, x, 56, 4, 5, INK);
  P('M37 69 Q38 60 52 63 Q72 65 48 88Z', '#ff7c1e', '#9f4417');
  P('M47 63 Q32 49 47 54 Q51 38 54 55 Q72 47 55 63Z', '#87b34d', '#447540');
  for (const x of [23, 77]) oval(c, x, 66, 7, 4, '#fca092');
}
export function drawLayer(c, kind, level) {
  if (kind === 'leaf') {
    lineArt(
      c,
      'M48 94 Q-2 91 4 40 Q7 1 49 4 Q97 0 96 46 Q100 90 53 96 L51 72Z',
      level === 2 ? '#398363' : '#72b65a',
      '#315b37',
      3
    );
    for (let i = 0; i < 12; i++)
      lineArt(
        c,
        `M50 50 L${50 + 44 * Math.cos((i * TAU) / 12)} ${50 + 44 * Math.sin((i * TAU) / 12)}`,
        null,
        '#d4f47f',
        2
      );
  } else if (kind === 'lock') {
    lineArt(c, 'M32 50 L32 37 A18 18 0 0 1 68 37 L68 48', null, '#78361a', 14);
    lineArt(c, 'M32 50 L32 37 A18 18 0 0 1 68 37 L68 48', null, '#ffe098', 7);
    lineArt(
      c,
      'M20 42 L78 42 Q86 43 85 50 L85 76 Q84 83 77 84 L22 84 Q15 84 15 76 L15 50 Q15 43 20 42Z',
      '#c44623',
      '#6e3518',
      4
    );
    lineArt(c, 'M18 50 H82 M19 76 H82', null, '#ffc45b', 5);
    oval(c, 50, 62, 8, 8, '#69331d');
    lineArt(c, 'M50 62 V73', null, '#69331d', 7);
  } else if (kind === 'sugar') {
    lineArt(c, 'M8 33 L28 10 L72 9 L94 31 L95 70 L71 92 L29 92 L5 72Z', '#ffc95b55', '#a95420', 4);
    lineArt(c, 'M11 33 L30 14 H68 M15 34 L34 29 L46 17 M8 67 L31 85 H68 L89 65', null, '#fff4c5', 5);
    if (level === 1) lineArt(c, 'M65 10 L59 29 L76 39 L63 55 L77 69 L70 91', null, '#904217', 3);
  }
}

export class SpriteAtlas {
  constructor() {
    this.bitmaps = new Map();
  }
  get(k, draw) {
    if (!this.bitmaps.has(k)) this.bitmaps.set(k, stamped(176, draw));
    return this.bitmaps.get(k);
  }
  piece(p, blink = false) {
    return this.get([p.kind, p.color, p.special, +blink].join('-'), (c) =>
      p.kind === 'carrot' ? drawCarrotBun(c) : drawBun(c, p.color, p.special, blink)
    );
  }
  layer(kind, level = 1) {
    return this.get(kind + level, (c) => drawLayer(c, kind, level));
  }
  goal(g) {
    if (['leaf', 'lock', 'sugar'].includes(g.type)) return this.layer(g.type, 2);
    return this.piece({
      kind: g.type === 'carrot' ? 'carrot' : 'pig',
      color: g.color ?? 0,
      special: g.type === 'create' ? g.special : null,
    });
  }
}
