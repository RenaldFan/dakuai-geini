/**
 * 终章交互彩蛋：「亲手掰开最后一块心形饼干」——每次掰歪，都是故意的。大块给你。
 * 预留可选 URL 参数自定义称呼（?to=糯糯&from=阿酥），默认通用温暖文案，不暴露任何私人隐私。
 */
import { audio } from '../audio/synth.js';
import { renderCatSvg } from './mascot.js';

export function getFinaleDedication() {
  const params = new URLSearchParams(window.location.search || '');
  const to = (params.get('to') || '').trim().slice(0, 12);
  const from = (params.get('from') || '').trim().slice(0, 12);
  const note = (params.get('note') || '').trim().slice(0, 48);
  return {
    toName: to || '糯糯',
    fromName: from || '阿酥',
    extraNote: note,
  };
}

export function mountFinaleOverlay(container, { onClose } = {}) {
  const { toName, fromName, extraNote } = getFinaleDedication();

  container.innerHTML = `
    <div class="finale-card">
      <div class="finale-stars" aria-hidden="true">✦ &nbsp; ✧ &nbsp; ✦</div>
      <h2 class="finale-title">最后一晚的点心</h2>
      <p class="finale-prompt" id="finale-prompt">用手指沿裂纹划开（或轻点）这块心形饼干吧～</p>

      <div class="finale-canvas-wrap">
        <canvas id="finale-canvas" width="320" height="240" aria-label="掰开最后一块心形饼干"></canvas>
      </div>

      <div class="finale-cats">
        <div class="finale-cat-col" id="finale-asu">
          ${renderCatSvg({ who: 'asu', mood: 'idle', size: 74 })}
          <span class="finale-cat-name">${fromName}（小块）</span>
        </div>
        <div class="finale-cat-col" id="finale-nuonuo">
          ${renderCatSvg({ who: 'nuonuo', mood: 'happy', size: 74 })}
          <span class="finale-cat-name">${toName}（大块）</span>
        </div>
      </div>

      <div class="finale-lines" id="finale-lines" hidden>
        <p class="finale-line l1">每次分好吃的，我好像总是掰不均匀。</p>
        <p class="finale-line l2">其实，是故意的。</p>
        <p class="finale-line l3">大块给你。</p>
        ${extraNote ? `<p class="finale-line l4">${extraNote.replace(/[<>&]/g, '')}</p>` : ''}
      </div>

      <div class="finale-actions" id="finale-actions" hidden>
        <button class="btn-primary" id="finale-done-btn">收下大块饼干 💛</button>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#finale-canvas');
  const ctx = canvas.getContext('2d');
  const promptEl = container.querySelector('#finale-prompt');
  const linesEl = container.querySelector('#finale-lines');
  const actionsEl = container.querySelector('#finale-actions');
  const asuWrap = container.querySelector('#finale-asu');
  const nuonuoWrap = container.querySelector('#finale-nuonuo');

  let progress = 0; // 0 → 1 掰开进度
  let broken = false;
  let dragging = false;
  let startY = 0;
  let crumbs = [];
  let pushProgress = 0;
  let raf = null;

  function drawHeartCookie(x, y, scale, side) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // 刻意不均匀的裂纹路径（左侧占约 36% 小块，右侧占约 64% 大块！）
    ctx.beginPath();
    if (side === 'left') {
      ctx.moveTo(-18, -80);
      ctx.lineTo(-10, -32);
      ctx.lineTo(-22, 8);
      ctx.lineTo(-12, 46);
      ctx.lineTo(-18, 92);
      ctx.lineTo(-120, 92);
      ctx.lineTo(-120, -90);
      ctx.closePath();
      ctx.clip();
    } else if (side === 'right') {
      ctx.moveTo(-18, -80);
      ctx.lineTo(-10, -32);
      ctx.lineTo(-22, 8);
      ctx.lineTo(-12, 46);
      ctx.lineTo(-18, 92);
      ctx.lineTo(120, 92);
      ctx.lineTo(120, -90);
      ctx.closePath();
      ctx.clip();
    }

    // 心形饼干外廓
    const heartPath = (dy) => {
      ctx.beginPath();
      ctx.moveTo(0, 74 + dy);
      ctx.bezierCurveTo(-76, 30 + dy, -96, -24 + dy, -68, -56 + dy);
      ctx.bezierCurveTo(-44, -82 + dy, -10, -68 + dy, 0, -42 + dy);
      ctx.bezierCurveTo(10, -68 + dy, 44, -82 + dy, 68, -56 + dy);
      ctx.bezierCurveTo(96, -24 + dy, 76, 30 + dy, 0, 74 + dy);
      ctx.closePath();
    };

    // 饼干厚度
    heartPath(7);
    ctx.fillStyle = '#C98A54';
    ctx.fill();
    ctx.strokeStyle = '#694536';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // 黄油烤色饼干主体
    heartPath(0);
    const grad = ctx.createRadialGradient(-18, -22, 10, 0, 10, 95);
    grad.addColorStop(0, '#FFE4AA');
    grad.addColorStop(0.65, '#F0B66B');
    grad.addColorStop(1, '#DC964A');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#694536';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // 草莓糖霜爱心纹饰
    ctx.save();
    ctx.scale(0.68, 0.68);
    heartPath(4);
    ctx.fillStyle = 'rgba(255, 224, 228, 0.72)';
    ctx.fill();
    ctx.strokeStyle = '#F58496';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 裂纹边缘描线
    ctx.strokeStyle = '#8F5832';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, -68);
    ctx.lineTo(-10, -32);
    ctx.lineTo(-22, 8);
    ctx.lineTo(-12, 46);
    ctx.lineTo(-18, 72);
    ctx.stroke();

    ctx.restore();
  }

  function spawnCookieCrumbs(count = 16) {
    for (let i = 0; i < count; i++) {
      crumbs.push({
        x: 146 + (Math.random() - 0.5) * 18,
        y: 112 + (Math.random() - 0.5) * 65,
        vx: (Math.random() - 0.5) * 120,
        vy: -30 - Math.random() * 80,
        size: 3 + Math.random() * 4.5,
        color: i % 3 === 0 ? '#FFE4AA' : '#D6944E',
        age: 0,
        life: 0.7 + Math.random() * 0.4,
      });
    }
  }

  function finishBreak() {
    if (broken) return;
    broken = true;
    progress = 1;
    audio.playCookieSnap();
    spawnCookieCrumbs(26);
    promptEl.textContent = `${fromName}把大块的那一半，轻轻推到了${toName}面前…`;
    asuWrap.innerHTML = `${renderCatSvg({ who: 'asu', mood: 'happy', size: 74 })}<span class="finale-cat-name">${fromName}（小块）</span>`;
    nuonuoWrap.innerHTML = `${renderCatSvg({ who: 'nuonuo', mood: 'celebrate', size: 74 })}<span class="finale-cat-name">${toName}（大块）</span>`;

    window.setTimeout(() => {
      linesEl.hidden = false;
      actionsEl.hidden = false;
    }, 650);
  }

  function drawFrame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (broken && pushProgress < 1) {
      pushProgress = Math.min(1, pushProgress + 0.032);
    }

    const easePush = 1 - Math.pow(1 - pushProgress, 3);
    const sepLeft = progress * 22 + easePush * 16;
    const sepRight = progress * 24 + easePush * 24;
    const rotLeft = -progress * 0.14 - easePush * 0.08;
    const rotRight = progress * 0.1 + easePush * 0.06;

    // 左边小块（推向阿酥）
    ctx.save();
    ctx.translate(160 - sepLeft, 122 + easePush * 10);
    ctx.rotate(rotLeft);
    drawHeartCookie(0, 0, 0.96, 'left');
    ctx.restore();

    // 右边大块（放大一点推向糯糯！）
    ctx.save();
    ctx.translate(160 + sepRight, 122 + easePush * 14);
    ctx.rotate(rotRight);
    drawHeartCookie(0, 0, 0.96 + easePush * 0.1, 'right');
    ctx.restore();

    // 未掰开前闪烁的裂纹指引
    if (!broken) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 240);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 250, 224, ${0.55 + pulse * 0.45})`;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(143, 56);
      ctx.lineTo(150, 92);
      ctx.lineTo(139, 130);
      ctx.lineTo(148, 166);
      ctx.lineTo(143, 192);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 饼干碎屑粒子
    for (let i = crumbs.length - 1; i >= 0; i--) {
      const c = crumbs[i];
      c.age += 0.016;
      if (c.age >= c.life) {
        crumbs.splice(i, 1);
        continue;
      }
      c.vy += 260 * 0.016;
      c.x += c.vx * 0.016;
      c.y += c.vy * 0.016;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - c.age / c.life);
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    raf = requestAnimationFrame(drawFrame);
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    if (broken) return;
    dragging = true;
    startY = e.clientY;
    progress = Math.max(progress, 0.28);
    spawnCookieCrumbs(5);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging || broken) return;
    e.preventDefault();
    const dy = Math.abs(e.clientY - startY);
    progress = Math.min(1, 0.28 + dy / 95);
    if (progress >= 0.88) {
      dragging = false;
      finishBreak();
    }
  });

  canvas.addEventListener('pointerup', () => {
    if (!dragging || broken) return;
    dragging = false;
    // 支持轻点两次也轻松掰开，照顾各种触屏习惯
    if (progress >= 0.55) {
      finishBreak();
    } else {
      progress = 0.6;
      spawnCookieCrumbs(6);
      promptEl.textContent = '再往下划一下（或再点一下），马上就掰开啦～';
    }
  });

  container.querySelector('#finale-done-btn').addEventListener('click', () => {
    if (raf) cancelAnimationFrame(raf);
    onClose?.();
  });

  raf = requestAnimationFrame(drawFrame);
  return () => {
    if (raf) cancelAnimationFrame(raf);
  };
}
