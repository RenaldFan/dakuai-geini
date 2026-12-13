export const FLAVORS = [
  '小猪包',
  '兔兔包',
  '甜胡萝卜',
  '奶油草莓',
  '水蜜桃',
  '黄金玉米',
  '冰西瓜',
  '金元宝饺',
  '三色团子',
  '抹茶热茶',
  '暖心奶瓶',
  '草莓蛋糕',
  '蜂蜜罐',
  '红伞蘑菇',
  '紫毛线球',
  '樱花铜铃',
];
const sprites = new Map();

// All sprite coordinates refer to a 100 x 100 face. Extra pixels hold the bevel and cast shadow.
export function sprite(kind, shade = '', ice = 0, dpr = 2) {
  const key = [kind, shade, ice, dpr].join('/');
  if (sprites.has(key)) return sprites.get(key);
  const canvas = document.createElement('canvas');
  const scale = dpr * 0.6;
  canvas.width = canvas.height = Math.ceil(130 * scale);
  const c = canvas.getContext('2d');
  c.scale(scale, scale);
  c.translate(15, 10);
  c.lineJoin = c.lineCap = 'round';
  const ink = '#713514',
    white = '#fffefa',
    dark = '#552821';
  function grad(a, b, y = 10, h = 88) {
    const g = c.createLinearGradient(0, y, 0, h);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }
  function paint(path, fill, stroke = ink, w = 3.6) {
    if (fill) {
      c.fillStyle = fill;
      c.fill(path);
    }
    if (stroke) {
      c.lineWidth = w;
      c.strokeStyle = stroke;
      c.stroke(path);
    }
  }
  function p(d, ...a) {
    paint(new Path2D(d), ...a);
  }
  function el(x, y, r, h, fill, stroke, w, rotate = 0) {
    const a = new Path2D();
    a.ellipse(x, y, r, h, rotate, 0, Math.PI * 2);
    paint(a, fill, stroke, w);
  }
  const dot = (x, y, r, h = r, col = dark) => el(x, y, r, h, col, null);
  function box(y, fill, w = 3) {
    p(
      'M17 ' + y + 'h66q15 0 15 15v65q0 14-15 14H17Q2 ' + (y + 94) + ' 2 ' + (y + 80) + 'v-65q0-15 15-15Z',
      fill,
      ink,
      w
    );
  }
  c.shadowColor = '#2e120e9e';
  c.shadowBlur = 6 * scale;
  c.shadowOffsetY = 6 * scale;
  box(12, grad('#fbc963', '#c47737', 86, 108), 4);
  c.shadowColor = 'transparent';
  p('M13 100Q30 106 84 101', null, '#ffdc88', 3);
  box(2, grad('#ffffff', '#ffedc1', 35, 98), 4);
  p('M7 30V17Q7 7 18 7H80', null, white, 6);
  p('M8 80Q9 91 22 91H82Q89 91 92 83', null, '#f8dba4', 4);
  const green = grad('#c8f43c', '#25a342', 14, 50),
    pink = grad('#ffe2dd', '#ff818c'),
    red = grad('#ff8271', '#ed1e43', 20, 78),
    yellow = grad('#ffef72', '#ff9812');
  function eyes(y) {
    for (const x of [35, 65]) {
      dot(x, y, 4.1, 5.7);
      dot(x - 1, y - 2.5, 1.6, 1.8, white);
      dot(x + (x - 50) * 0.55, y + 10, 6.2, 3.6, '#ff616b');
    }
  }
  function leaf(d) {
    p(d, green, '#376326', 3);
  }
  function shine(x, y) {
    el(x, y, 7, 3.7, '#fffaf6df', null, 0, -0.6);
  }
  switch (kind) {
    case 0:
      p('M17 48Q4 10 35 22L50 33L66 21Q97 12 83 49Z', pink);
      el(50, 53, 37, 30, pink);
      eyes(47);
      el(50, 64, 15, 11, '#ff7780', '#9f392f', 3);
      dot(44, 64, 2.5, 4);
      dot(56, 64, 2.5, 4);
      shine(35, 32);
      break;
    case 1:
      p('M29 41C9 0 42 0 45 37H53C57 -2 91 1 70 41C99 72 69 84 50 84S0 72 29 41Z', grad(white, '#fff4ec'));
      for (const x of [34, 65]) el(x, 27, 4, 11, '#ff99a4', null, 0, x < 50 ? -0.32 : 0.32);
      eyes(54);
      p('M42 65Q45 72 50 66Q55 72 58 65', null, dark, 2.8);
      p('M67 33Q50 17 53 42L67 39Q85 55 84 30Z', red);
      dot(68, 36, 5, 5, '#ffae37');
      break;
    case 2:
      leaf('M52 37Q36 -2 55 13L62 21Q73 -5 75 20Q99 14 83 34L73 42Z');
      p('M16 74Q31 12 60 29Q99 51 29 85Q12 91 16 74Z', grad('#ffbf23', '#ff5f08'));
      p('M33 43l9 6M23 62l8 5M51 72l-7-6M67 59l-9-6', null, '#bd4e16', 4);
      shine(49, 37);
      break;
    case 3:
      p('M13 47C12 11 89 12 87 47Q86 68 57 85Q49 90 41 85Q13 65 13 47Z', red);
      leaf('M48 23Q31 9 20 18L34 26L17 36Q31 40 43 34L48 44L59 33L78 37L69 26L80 17Q67 14 56 22Q57 7 49 10Z');
      for (const [x, y] of [
        [28, 49],
        [44, 54],
        [59, 49],
        [74, 46],
        [37, 65],
        [55, 74],
        [66, 62],
      ])
        dot(x, y, 2.6, 4, '#fff5bd');
      break;
    case 4:
      leaf('M52 40Q48 10 83 10Q86 38 52 40Z');
      leaf('M49 38Q38 11 11 19Q16 45 49 38Z');
      p('M49 15C41 31 9 28 12 57Q15 86 50 83Q84 84 88 56C88 33 61 31 49 15Z', grad('#ff688b', '#ffe18b'));
      p('M48 23Q74 47 53 67', null, '#ed6c73', 4);
      shine(32, 43);
      break;
    case 5:
      el(52, 45, 23, 38, yellow, ink, 3.6, 0.49);
      p('M48 14Q68 25 39 76M67 15Q67 39 47 73M41 21L75 37M34 33L70 49M27 46L63 62', null, '#d58615', 3);
      leaf('M24 84Q8 58 21 36Q37 44 39 70Q47 53 82 50Q65 86 24 84Z');
      shine(52, 17);
      break;
    case 6:
      p('M9 51L55 13L91 52C81 99 16 97 9 51Z', green);
      p('M13 49L55 14L87 50Q55 96 13 49Z', red, '#ffffcf', 5);
      p('M9 51L55 13L91 52', null, ink);
      for (const x of [31, 45, 60, 74]) dot(x, 49 + (x % 3) * 4, 2.5, 4);
      dot(53, 33, 2.7, 4);
      break;
    case 7:
      el(50, 45, 28, 25, yellow);
      p('M8 34Q15 25 30 43Q48 59 69 43Q83 30 92 34L76 71Q52 89 24 71Z', yellow);
      p('M14 37Q46 81 87 38M32 31Q42 17 51 24', null, '#fff8a0', 5);
      p('M29 55L33 66M70 56L66 67', null, '#cf6c0b', 4);
      break;
    case 8:
      p('M17 85L73 21', null, ink, 7);
      for (const [x, y, f] of [
        [35, 65, green],
        [51, 46, grad(white, '#ffdf98')],
        [67, 29, pink],
      ]) {
        el(x, y, 18, 17, f);
        shine(x - 7, y - 7);
      }
      break;
    case 9:
      p('M33 66H68V83H33Z', '#27886a');
      p('M12 42Q15 82 51 78Q87 79 89 42Z', grad('#95eeb7', '#168e84', 42, 78));
      el(50, 41, 38, 14, '#d8ffab');
      el(50, 42, 31, 9, '#77b903', '#51870d', 2);
      p('M32 26Q23 21 38 12M51 24Q42 19 56 8', null, '#739da1', 4);
      leaf('M55 41Q57 14 81 17Q83 40 55 41Z');
      shine(27, 59);
      break;
    case 10:
      p('M34 25L46 17Q46 2 57 11L61 24Z', yellow);
      p('M32 35Q19 41 26 74Q27 86 50 86Q76 86 76 74L76 48L68 35Z', grad('#83deff', white));
      p('M28 31Q25 21 37 21H65Q75 21 73 38H28Z', '#32baff');
      p('M50 73C23 54 46 46 50 56C60 44 78 57 50 73Z', red, '#ae3d3c', 2);
      p('M28 48H37M28 56H34M28 64H37', null, '#2985bd', 3);
      break;
    case 11:
      p('M12 46L62 23L87 42V74L14 85Z', yellow);
      p('M14 64L86 52V65L14 76Z', '#ff7074', ink, 2);
      p('M12 46L59 24Q81 23 88 37V55Q80 66 71 55Q65 62 50 57Q35 72 27 59Q11 67 12 46Z', '#fffdf4');
      el(57, 28, 14, 15, red);
      leaf('M42 19L51 9L57 15L68 10L69 19Z');
      shine(51, 26);
      break;
    case 12:
      p('M30 31Q9 44 22 74Q28 87 50 85Q79 86 82 64Q88 44 69 31Z', grad('#ffa61c', '#b65415'));
      p('M21 51Q49 60 81 51L79 70Q54 78 22 70Z', '#ffe48a');
      p('M24 28H76Q83 52 65 44Q61 64 52 51V39Q27 53 24 28Z', yellow);
      p('M22 30V17Q46 10 78 17V30Z', '#db8844');
      p('M30 23H55M65 22H71', null, '#ffcd76', 3);
      break;
    case 13:
      p('M31 45Q9 90 50 84Q86 89 69 45Z', grad('#ffb558', white));
      eyes(66);
      p('M10 48C7 30 27 12 49 12C77 11 93 32 90 48Q88 63 50 54Q10 61 10 48Z', red);
      dot(26, 37, 7, 9, white);
      dot(50, 23, 9, 7, white);
      dot(72, 38, 9, 10, white);
      break;
    case 14:
      p('M36 76L77 12M51 72L31 11', null, ink, 6);
      dot(76, 13, 6);
      dot(31, 12, 6);
      el(49, 51, 34, 32, grad('#efaaff', '#8652d3'));
      p(
        'M17 45Q49 45 53 82M20 34Q64 37 64 77M30 25Q65 25 77 64M63 41L41 21M36 50L23 70M44 59L32 79M75 39Q73 72 87 81',
        null,
        '#7e3996',
        4
      );
      p('M26 40Q49 39 60 70M32 31Q62 32 71 60', null, '#ffd1ff', 3);
      break;
    case 15:
      el(49, 55, 31, 30, yellow);
      p('M19 56H79M49 69V85', null, ink, 4);
      dot(49, 66, 6);
      shine(35, 41);
      p('M48 21Q16 -4 18 32L43 28L32 42L48 35L58 42L57 27Q88 48 80 12Q69 7 48 21Z', pink);
      el(49, 23, 10, 9, '#ff657c');
      break;
    case 16:
      p('M3 17Q3 3 17 3H83Q97 3 97 17V82Q97 96 82 96H17Q3 96 3 80Z', grad('#7eba51', '#248969'));
      p('M51 79Q21 24 78 21Q85 68 51 79M51 79L73 32M49 60L62 56', null, '#f3db82', 5);
      break;
  }
  if (ice) {
    p('M3 18L16 3H85L97 16V80L83 95H17L3 80Z', '#ffb50972', '#ec7b0b', 6);
    p('M6 28L39 6M7 48L59 6M59 93L93 61M81 90L95 77', null, '#fff7bead', 6);
    el(75, 23, 20, 20, '#c86204', '#ffe786', 4);
    c.fillStyle = white;
    c.textAlign = 'center';
    c.font = 'bold 32px sans-serif';
    c.fillText(ice, 75, 35);
  }
  if (shade) {
    p(
      'M2 16Q2 2 17 2H83Q98 2 98 18V91Q98 106 82 106H17Q2 106 2 91Z',
      shade === 'deep' ? '#411b13ad' : '#5a281b85',
      null
    );
  }
  sprites.set(key, canvas);
  return canvas;
}
