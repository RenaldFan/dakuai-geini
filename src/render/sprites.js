/**
 * 100×100 统一设计坐标系的高清自绘甜点/特殊棋子/障碍/餐垫离屏缓存器。
 * 奶油手绘风、柔软立体厚度、焦糖棕描边、左上高光，零外部图片与系统 Emoji 依赖。
 */
import { PIECE_TYPES, SPECIAL, PLACEMAT_STYLES } from '../engine/constants.js';

const OUTLINE = '#694536';

function createOffscreen(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// 0. 草莓夹心饼（心形 + 两片嫩绿叶子）
function drawStrawberryPath(ctx, dy = 0) {
  ctx.beginPath();
  ctx.moveTo(50, 82 + dy);
  ctx.bezierCurveTo(22, 65 + dy, 12, 46 + dy, 18, 30 + dy);
  ctx.bezierCurveTo(24, 16 + dy, 43, 18 + dy, 50, 31 + dy);
  ctx.bezierCurveTo(57, 18 + dy, 76, 16 + dy, 82, 30 + dy);
  ctx.bezierCurveTo(88, 46 + dy, 78, 65 + dy, 50, 82 + dy);
  ctx.closePath();
}

function drawStrawberry(ctx) {
  // 底部投影
  ctx.fillStyle = 'rgba(105, 69, 54, 0.16)';
  ctx.beginPath();
  ctx.ellipse(50, 88, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3D 烘焙厚度侧面
  drawStrawberryPath(ctx, 5.5);
  ctx.fillStyle = '#C94254';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // 主体心形
  drawStrawberryPath(ctx, 0);
  const grad = ctx.createRadialGradient(38, 34, 6, 50, 50, 44);
  grad.addColorStop(0, '#FF9CA8');
  grad.addColorStop(0.55, '#F56676');
  grad.addColorStop(1, '#DF4A5D');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // 内部奶油夹心爱心线
  ctx.save();
  ctx.translate(50, 52);
  ctx.scale(0.62, 0.62);
  ctx.translate(-50, -52);
  drawStrawberryPath(ctx, 0);
  ctx.fillStyle = 'rgba(255, 240, 243, 0.35)';
  ctx.fill();
  ctx.restore();

  // 草莓籽点缀
  ctx.fillStyle = '#FFF0D8';
  for (const [x, y] of [[34, 46], [66, 46], [50, 62], [41, 56], [59, 56]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, 2.2, 3.2, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 左上奶油高光
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.ellipse(32, 31, 7, 4, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // 顶部两片嫩绿小叶
  ctx.fillStyle = '#6BCB8B';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(42, 20, 10, 5, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(58, 20, 10, 5, 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// 1. 柠檬星星酥（圆角五角星 + 糖霜闪点）
function drawRoundedStarPath(ctx, cx, cy, outerR, innerR, dy = 0) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push({ x: cx + Math.cos(angle) * r, y: cy + dy + Math.sin(angle) * r });
  }
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[(i - 1 + pts.length) % pts.length];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const m1x = (p0.x + p1.x) / 2;
    const m1y = (p0.y + p1.y) / 2;
    const m2x = (p1.x + p2.x) / 2;
    const m2y = (p1.y + p2.y) / 2;
    if (i === 0) ctx.moveTo(m1x, m1y);
    ctx.quadraticCurveTo(p1.x, p1.y, m2x, m2y);
  }
  ctx.closePath();
}

function drawLemon(ctx) {
  ctx.fillStyle = 'rgba(105, 69, 54, 0.16)';
  ctx.beginPath();
  ctx.ellipse(50, 88, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  drawRoundedStarPath(ctx, 50, 50, 40, 22, 5.5);
  ctx.fillStyle = '#C98F17';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  drawRoundedStarPath(ctx, 50, 50, 40, 22, 0);
  const grad = ctx.createRadialGradient(40, 35, 5, 50, 52, 42);
  grad.addColorStop(0, '#FFF1A8');
  grad.addColorStop(0.55, '#F4BC39');
  grad.addColorStop(1, '#E29E1C');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // 中央奶油小圆片
  ctx.fillStyle = '#FFF8DB';
  ctx.beginPath();
  ctx.arc(50, 51, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 143, 23, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 柠檬小闪光
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.beginPath();
  ctx.ellipse(42, 34, 6, 3.5, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

// 2. 抹茶小叶饼（斜椭圆叶形 + 奶油叶脉）
function drawLeafPath(ctx, dy = 0) {
  ctx.save();
  ctx.translate(50, 49 + dy);
  ctx.rotate(-0.55);
  ctx.beginPath();
  ctx.moveTo(-36, 0);
  ctx.bezierCurveTo(-24, -29, 22, -30, 37, 0);
  ctx.bezierCurveTo(22, 30, -24, 29, -36, 0);
  ctx.closePath();
  ctx.restore();
}

function drawMatcha(ctx) {
  ctx.fillStyle = 'rgba(105, 69, 54, 0.16)';
  ctx.beginPath();
  ctx.ellipse(50, 88, 28, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  drawLeafPath(ctx, 5.5);
  ctx.fillStyle = '#33885E';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  drawLeafPath(ctx, 0);
  const grad = ctx.createRadialGradient(38, 36, 6, 50, 50, 42);
  grad.addColorStop(0, '#9BE6BD');
  grad.addColorStop(0.55, '#58B887');
  grad.addColorStop(1, '#3D9A6B');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // 奶油叶脉
  ctx.save();
  ctx.translate(50, 49);
  ctx.rotate(-0.55);
  ctx.strokeStyle = '#E8FAF0';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.lineTo(22, 0);
  ctx.moveTo(-6, 0);
  ctx.lineTo(4, -10);
  ctx.moveTo(-6, 0);
  ctx.lineTo(4, 10);
  ctx.moveTo(8, 0);
  ctx.lineTo(15, -7);
  ctx.moveTo(8, 0);
  ctx.lineTo(15, 7);
  ctx.stroke();
  ctx.restore();

  // 高光
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(38, 36, 7.5, 3.6, -0.7, 0, Math.PI * 2);
  ctx.fill();
}

// 3. 蓝莓圆挞（波浪边圆形 + 三颗圆润蓝莓果）
function drawScallopCirclePath(ctx, cx, cy, baseR, amp, bumps, dy = 0) {
  ctx.beginPath();
  const steps = bumps * 8;
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const r = baseR + Math.sin(theta * bumps) * amp;
    const x = cx + Math.cos(theta) * r;
    const y = cy + dy + Math.sin(theta) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawBlueberry(ctx) {
  ctx.fillStyle = 'rgba(105, 69, 54, 0.16)';
  ctx.beginPath();
  ctx.ellipse(50, 88, 31, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  drawScallopCirclePath(ctx, 50, 49, 34, 3.2, 10, 5.5);
  ctx.fillStyle = '#366AB3';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  drawScallopCirclePath(ctx, 50, 49, 34, 3.2, 10, 0);
  const grad = ctx.createRadialGradient(40, 36, 5, 50, 49, 38);
  grad.addColorStop(0, '#9EC8FF');
  grad.addColorStop(0.55, '#5E97E5');
  grad.addColorStop(1, '#4479C6');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // 内层奶油挞心
  ctx.fillStyle = '#EAF3FF';
  ctx.beginPath();
  ctx.arc(50, 49, 22, 0, Math.PI * 2);
  ctx.fill();

  // 三颗圆润蓝莓果
  const berries = [
    [41, 44],
    [59, 44],
    [50, 57],
  ];
  for (const [bx, by] of berries) {
    ctx.fillStyle = '#3C6CC4';
    ctx.beginPath();
    ctx.arc(bx, by, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(bx - 2.6, by - 2.6, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 4. 香芋千层派（圆角方形 + 横向奶油夹层）
function drawTaro(ctx) {
  ctx.fillStyle = 'rgba(105, 69, 54, 0.16)';
  ctx.beginPath();
  ctx.ellipse(50, 88, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  drawRoundedRectPath(ctx, 18, 22.5, 64, 62, 15);
  ctx.fillStyle = '#7A51AF';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  drawRoundedRectPath(ctx, 18, 17, 64, 62, 15);
  const grad = ctx.createLinearGradient(18, 17, 82, 79);
  grad.addColorStop(0, '#D4B8F7');
  grad.addColorStop(0.5, '#AA81DD');
  grad.addColorStop(1, '#8D61C6');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // 横向千层奶油夹心条纹
  ctx.save();
  drawRoundedRectPath(ctx, 20, 19, 60, 58, 13);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 246, 255, 0.72)';
  ctx.fillRect(18, 38, 64, 7.5);
  ctx.fillRect(18, 56, 64, 7.5);
  ctx.restore();

  // 顶部奶油花小圆点
  ctx.fillStyle = '#FFF5FF';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(50, 29, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 左上高光
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(31, 26, 6.5, 3, -0.35, 0, Math.PI * 2);
  ctx.fill();
}

// 彩虹糖罐（无固定色，玻璃罐 + 五彩糖珠 + 光晕）
function drawRainbowJar(ctx) {
  ctx.fillStyle = 'rgba(105, 69, 54, 0.18)';
  ctx.beginPath();
  ctx.ellipse(50, 89, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 温暖外光环
  const halo = ctx.createRadialGradient(50, 52, 10, 50, 52, 44);
  halo.addColorStop(0, 'rgba(255, 240, 180, 0.65)');
  halo.addColorStop(1, 'rgba(255, 240, 180, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(50, 52, 44, 0, Math.PI * 2);
  ctx.fill();

  // 罐身玻璃圆瓶
  ctx.fillStyle = '#FFFDF7';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(50, 56, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 五彩糖珠
  const pearls = [
    [39, 56, '#F56676'],
    [52, 45, '#F4BC39'],
    [62, 56, '#58B887'],
    [46, 67, '#5E97E5'],
    [58, 67, '#AA81DD'],
    [40, 44, '#FFB07A'],
    [51, 56, '#FF88B0'],
  ];
  for (const [x, y, col] of pearls) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, 7.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(x - 2.3, y - 2.3, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 软木塞瓶盖
  drawRoundedRectPath(ctx, 35, 16, 30, 13, 6);
  ctx.fillStyle = '#E6A86E';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.stroke();

  // 瓶身玻璃高光
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(50, 56, 23, Math.PI * 1.1, Math.PI * 1.42);
  ctx.stroke();
}

// 配送牛奶瓶
function drawMilkBottle(ctx) {
  ctx.fillStyle = 'rgba(105, 69, 54, 0.16)';
  ctx.beginPath();
  ctx.ellipse(50, 89, 25, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // 瓶身
  ctx.beginPath();
  ctx.moveTo(39, 24);
  ctx.lineTo(61, 24);
  ctx.lineTo(61, 35);
  ctx.quadraticCurveTo(72, 44, 72, 56);
  ctx.lineTo(72, 77);
  ctx.quadraticCurveTo(72, 85, 63, 85);
  ctx.lineTo(37, 85);
  ctx.quadraticCurveTo(28, 85, 28, 77);
  ctx.lineTo(28, 56);
  ctx.quadraticCurveTo(28, 44, 39, 35);
  ctx.closePath();

  const grad = ctx.createLinearGradient(28, 24, 72, 85);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.65, '#FFFBF2');
  grad.addColorStop(1, '#DCEEFF');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // 蓝色蝴蝶结瓶盖
  drawRoundedRectPath(ctx, 35, 13, 30, 12, 5);
  ctx.fillStyle = '#7FB6F0';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // 瓶身暖色小标签 + 爱心
  drawRoundedRectPath(ctx, 33, 52, 34, 22, 6);
  ctx.fillStyle = '#FFE8D8';
  ctx.fill();
  ctx.strokeStyle = '#E2A689';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#F56676';
  ctx.beginPath();
  ctx.moveTo(50, 69);
  ctx.bezierCurveTo(42, 64, 41, 57, 46, 56);
  ctx.bezierCurveTo(48.5, 55.5, 50, 58, 50, 59);
  ctx.bezierCurveTo(50, 58, 51.5, 55.5, 54, 56);
  ctx.bezierCurveTo(59, 57, 58, 64, 50, 69);
  ctx.fill();

  // 玻璃反光
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(35, 48);
  ctx.lineTo(35, 72);
  ctx.stroke();
}

// 特殊棋子徽章叠加层
function drawSpecialOverlay(ctx, special) {
  if (special === SPECIAL.LINE_H || special === SPECIAL.LINE_V) {
    ctx.save();
    if (special === SPECIAL.LINE_V) {
      ctx.translate(50, 50);
      ctx.rotate(Math.PI / 2);
      ctx.translate(-50, -50);
    }
    // 两条明亮奶油糖霜横条纹
    drawRoundedRectPath(ctx, 14, 37, 72, 7, 3.5);
    ctx.fillStyle = 'rgba(255, 253, 245, 0.92)';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.stroke();

    drawRoundedRectPath(ctx, 14, 56, 72, 7, 3.5);
    ctx.fillStyle = 'rgba(255, 253, 245, 0.92)';
    ctx.fill();
    ctx.stroke();

    // 左右小箭头提示消除方向
    ctx.fillStyle = '#FFFDF7';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.2;
    // 左箭头
    ctx.beginPath();
    ctx.moveTo(8, 50);
    ctx.lineTo(20, 42);
    ctx.lineTo(20, 58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 右箭头
    ctx.beginPath();
    ctx.moveTo(92, 50);
    ctx.lineTo(80, 42);
    ctx.lineTo(80, 58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (special === SPECIAL.BOMB) {
    // 爆浆泡芙：顶部鼓起奶油帽 + 温暖金光圈
    ctx.strokeStyle = '#FFD778';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(50, 50, 39, 0, Math.PI * 2);
    ctx.stroke();

    // 奶油顶帽
    ctx.fillStyle = '#FFF9EC';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(31, 46);
    ctx.bezierCurveTo(30, 32, 42, 26, 50, 20);
    ctx.bezierCurveTo(58, 26, 70, 32, 69, 46);
    ctx.quadraticCurveTo(50, 53, 31, 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 小星星点缀
    ctx.fillStyle = '#FFD778';
    ctx.beginPath();
    ctx.arc(50, 36, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (special === SPECIAL.PLANE) {
    // 猫爪飞饼：左右一对小翅膀 + 中央粉嫩猫爪印
    ctx.fillStyle = '#FFF9F0';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    // 左翼
    ctx.beginPath();
    ctx.ellipse(16, 48, 12, 7.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 右翼
    ctx.beginPath();
    ctx.ellipse(84, 48, 12, 7.5, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 猫爪肉垫徽章
    ctx.fillStyle = '#FFF4EC';
    ctx.beginPath();
    ctx.arc(50, 52, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F57D8F';
    ctx.beginPath();
    ctx.ellipse(50, 56, 7.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const [px, py] of [[42, 46], [50, 43], [58, 46]]) {
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export class SpriteAtlas {
  constructor() {
    this.cache = new Map();
    this.tileSize = 128;
    this.prebuild();
  }

  prebuild() {
    const drawFns = [drawStrawberry, drawLemon, drawMatcha, drawBlueberry, drawTaro];
    const specials = [SPECIAL.NONE, SPECIAL.LINE_H, SPECIAL.LINE_V, SPECIAL.BOMB, SPECIAL.PLANE];

    for (let color = 0; color < PIECE_TYPES.length; color++) {
      for (const spec of specials) {
        const key = `p_${color}_${spec || 'none'}`;
        this.cache.set(key, this._render((ctx) => {
          drawFns[color](ctx);
          if (spec) drawSpecialOverlay(ctx, spec);
        }));
      }
    }

    this.cache.set('rainbow', this._render(drawRainbowJar));
    this.cache.set('milk', this._render(drawMilkBottle));

    // 奶油 1 层与 2 层
    this.cache.set('cream_1', this._render((ctx) => {
      drawRoundedRectPath(ctx, 6, 6, 88, 88, 18);
      ctx.fillStyle = 'rgba(255, 250, 240, 0.86)';
      ctx.fill();
      ctx.strokeStyle = '#E5C5A3';
      ctx.lineWidth = 3;
      ctx.stroke();

      // 柔软波浪纹
      ctx.strokeStyle = 'rgba(232, 198, 164, 0.55)';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(50, 50, 22, 0.4, 2.5);
      ctx.stroke();
    }));

    this.cache.set('cream_2', this._render((ctx) => {
      drawRoundedRectPath(ctx, 4, 4, 92, 92, 20);
      const grad = ctx.createLinearGradient(0, 0, 100, 100);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(1, '#FCE7CE');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#C9966B';
      ctx.lineWidth = 4;
      ctx.stroke();

      // 厚双层奶油卷圈
      ctx.strokeStyle = '#E5BE96';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(50, 50, 28, 0.2, Math.PI * 1.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(50, 50, 15, 0.8, Math.PI * 1.9);
      ctx.stroke();
    }));

    // 糖壳 1 层与 2 层
    this.cache.set('shell_1', this._render((ctx) => {
      drawRoundedRectPath(ctx, 8, 8, 84, 84, 18);
      ctx.fillStyle = 'rgba(255, 228, 178, 0.45)';
      ctx.fill();
      ctx.strokeStyle = '#D99442';
      ctx.lineWidth = 5;
      ctx.stroke();

      // 交叉糖丝
      ctx.strokeStyle = 'rgba(255, 248, 232, 0.82)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(16, 32);
      ctx.lineTo(84, 32);
      ctx.moveTo(16, 68);
      ctx.lineTo(84, 68);
      ctx.moveTo(32, 16);
      ctx.lineTo(32, 84);
      ctx.moveTo(68, 16);
      ctx.lineTo(68, 84);
      ctx.stroke();

      // 玻璃高光
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.ellipse(26, 22, 10, 4.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }));

    this.cache.set('shell_2', this._render((ctx) => {
      drawRoundedRectPath(ctx, 6, 6, 88, 88, 18);
      const grad = ctx.createLinearGradient(6, 6, 94, 94);
      grad.addColorStop(0, 'rgba(232, 165, 86, 0.72)');
      grad.addColorStop(1, 'rgba(176, 102, 42, 0.76)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#8B4D1E';
      ctx.lineWidth = 5.5;
      ctx.stroke();

      // 焦糖双层斜格纹
      ctx.strokeStyle = 'rgba(255, 238, 206, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(18, 50);
      ctx.lineTo(50, 18);
      ctx.lineTo(82, 50);
      ctx.lineTo(50, 82);
      ctx.closePath();
      ctx.stroke();

      // 顶部小锁扣标示「2」层厚度感
      ctx.fillStyle = '#FFF4DC';
      ctx.strokeStyle = '#8B4D1E';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(76, 24, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8B4D1E';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('2', 76, 25);
    }));

    // 3 种同桌餐垫：拆分为底层底色 (placemat_bg) + 顶层边框角标 (placemat_frame)，确保双层奶油上依然清晰醒目
    for (const id of [1, 2, 3]) {
      const style = PLACEMAT_STYLES[id];
      this.cache.set(`placemat_bg_${id}`, this._render((ctx) => {
        drawRoundedRectPath(ctx, 4, 4, 92, 92, 17);
        ctx.fillStyle = style.fill;
        ctx.fill();
      }));
      this.cache.set(`placemat_frame_${id}`, this._render((ctx) => {
        drawRoundedRectPath(ctx, 4, 4, 92, 92, 17);
        ctx.strokeStyle = style.border;
        ctx.lineWidth = 4;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // 四角小徽章（画在奶油之上，带柔和白底确保双层奶油格也一目了然）
        for (const [bx, by] of [[16, 16], [84, 84]]) {
          ctx.fillStyle = 'rgba(255, 253, 248, 0.92)';
          ctx.beginPath();
          ctx.arc(bx, by, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = style.border;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          this._drawPlacematBadge(ctx, style.key, bx, by, style.color);
        }
      }));
    }
  }

  _drawPlacematBadge(ctx, key, x, y, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    if (key === 'heart') {
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(-8, 1, -8, -6, -3, -6);
      ctx.bezierCurveTo(-1, -6, 0, -4, 0, -3);
      ctx.bezierCurveTo(0, -4, 1, -6, 3, -6);
      ctx.bezierCurveTo(8, -6, 8, 1, 0, 6);
      ctx.fill();
    } else if (key === 'moon') {
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0.3, Math.PI * 1.85);
      ctx.arc(3, -1.5, 5, Math.PI * 1.65, 0.4, true);
      ctx.closePath();
      ctx.fill();
    } else {
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 4, Math.sin(a) * 4, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFF6D6';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _render(drawFn) {
    const canvas = createOffscreen(this.tileSize);
    const ctx = canvas.getContext('2d');
    const scale = this.tileSize / 100;
    ctx.save();
    ctx.scale(scale, scale);
    drawFn(ctx);
    ctx.restore();
    return canvas;
  }

  getPieceSprite(piece) {
    if (!piece) return null;
    if (piece.kind === 'milk') return this.cache.get('milk');
    if (piece.special === SPECIAL.RAINBOW) return this.cache.get('rainbow');
    return this.cache.get(`p_${piece.color}_${piece.special || 'none'}`);
  }

  get(key) {
    return this.cache.get(key);
  }
}

/**
 * 为 UI 目标栏生成小图标 DataURL（与棋盘 100% 统一视觉）。
 */
export function getIconDataUrl(atlas, key) {
  const c = atlas.get(key);
  return c ? c.toDataURL('image/png') : '';
}
