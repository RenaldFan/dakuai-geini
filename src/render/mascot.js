/**
 * 看板小猫「阿酥」与「糯糯」矢量组件：根据玩家操作实时切换神态、耳朵、尾巴与温暖短文案。
 */

export function renderCatSvg({ who = 'asu', mood = 'idle', size = 68 } = {}) {
  // 阿酥：暖橘奶油虎斑（代表送出游戏的人）
  // 糯糯：奶白蜜桃小布偶（代表收到游戏的人）
  const fur = who === 'asu' ? '#F6B87A' : '#FFF8F0';
  const earInner = who === 'asu' ? '#FFABA3' : '#FFB9C4';
  const stripe = who === 'asu' ? '#D6894A' : '#EED6C4';
  const scarf = who === 'asu' ? '#F56676' : '#8FC9AE';

  let eyes = '';
  let mouth = '<path d="M46 58 Q50 62 54 58" fill="none" stroke="#694536" stroke-width="2.5" stroke-linecap="round"/>';
  let extra = '';

  if (mood === 'happy' || mood === 'celebrate') {
    eyes = `
      <path d="M33 49 Q38 43 43 49" fill="none" stroke="#694536" stroke-width="3" stroke-linecap="round"/>
      <path d="M57 49 Q62 43 67 49" fill="none" stroke="#694536" stroke-width="3" stroke-linecap="round"/>
    `;
    mouth = '<path d="M44 57 Q50 65 56 57" fill="#FF9CA8" stroke="#694536" stroke-width="2.4" stroke-linecap="round"/>';
    if (mood === 'celebrate') {
      extra = `
        <path d="M14 26 L18 20 L22 26 L18 32 Z" fill="#FFD778"/>
        <path d="M78 24 L82 18 L86 24 L82 30 Z" fill="#FF9CA8"/>
      `;
    }
  } else if (mood === 'excited') {
    eyes = `
      <circle cx="38" cy="48" r="5" fill="#694536"/>
      <circle cx="36.5" cy="46.2" r="2" fill="#FFF"/>
      <circle cx="40" cy="49.5" r="1" fill="#FFF"/>
      <circle cx="62" cy="48" r="5" fill="#694536"/>
      <circle cx="60.5" cy="46.2" r="2" fill="#FFF"/>
      <circle cx="64" cy="49.5" r="1" fill="#FFF"/>
    `;
    mouth = '<ellipse cx="50" cy="60" rx="4.5" ry="5" fill="#FF8C9C" stroke="#694536" stroke-width="2.2"/>';
    extra = `
      <path d="M80 30 C77 25 71 27 74 33 C76 36 80 39 80 39 C80 39 84 36 86 33 C89 27 83 25 80 30 Z" fill="#F56676"/>
    `;
  } else if (mood === 'nervous') {
    eyes = `
      <circle cx="38" cy="49" r="4.2" fill="#694536"/>
      <circle cx="37" cy="47.5" r="1.5" fill="#FFF"/>
      <circle cx="62" cy="49" r="4.2" fill="#694536"/>
      <circle cx="61" cy="47.5" r="1.5" fill="#FFF"/>
      <path d="M33 41 L43 43" stroke="#694536" stroke-width="2" stroke-linecap="round"/>
      <path d="M67 41 L57 43" stroke="#694536" stroke-width="2" stroke-linecap="round"/>
    `;
    mouth = '<path d="M46 60 Q50 57 54 60" fill="none" stroke="#694536" stroke-width="2.4" stroke-linecap="round"/>';
    extra = '<path d="M77 35 Q81 42 77 45 Q73 42 77 35 Z" fill="#89C4F4" stroke="#5390C9" stroke-width="1.5"/>';
  } else {
    // idle / thinking
    eyes = `
      <circle cx="38" cy="48" r="4.2" fill="#694536"/>
      <circle cx="36.8" cy="46.5" r="1.6" fill="#FFF"/>
      <circle cx="62" cy="48" r="4.2" fill="#694536"/>
      <circle cx="60.8" cy="46.5" r="1.6" fill="#FFF"/>
    `;
  }

  return `
    <svg viewBox="0 0 100 100" width="${size}" height="${size}" class="cat-svg mood-${mood}" aria-hidden="true">
      ${extra}
      <!-- 尾巴 -->
      <path class="cat-tail" d="M76 76 Q92 66 86 52" fill="none" stroke="${fur}" stroke-width="9" stroke-linecap="round"/>
      <path class="cat-tail" d="M76 76 Q92 66 86 52" fill="none" stroke="#694536" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="0 100"/>
      <!-- 身体 -->
      <ellipse cx="50" cy="80" rx="26" ry="18" fill="${fur}" stroke="#694536" stroke-width="3"/>
      <!-- 小围巾 -->
      <path d="M30 71 Q50 80 70 71 Q66 81 50 82 Q34 81 30 71 Z" fill="${scarf}" stroke="#694536" stroke-width="2.5"/>
      <!-- 猫耳 -->
      <path d="M24 38 L22 14 L43 26 Z" fill="${fur}" stroke="#694536" stroke-width="3" stroke-linejoin="round"/>
      <path d="M27 33 L26 20 L38 27 Z" fill="${earInner}"/>
      <path d="M76 38 L78 14 L57 26 Z" fill="${fur}" stroke="#694536" stroke-width="3" stroke-linejoin="round"/>
      <path d="M73 33 L74 20 L62 27 Z" fill="${earInner}"/>
      <!-- 脑袋 -->
      <ellipse cx="50" cy="50" rx="31" ry="26" fill="${fur}" stroke="#694536" stroke-width="3"/>
      <!-- 额头花纹 -->
      <path d="M44 26 L44 33 M50 25 L50 35 M56 26 L56 33" stroke="${stripe}" stroke-width="3" stroke-linecap="round"/>
      <!-- 腮红 -->
      <ellipse cx="29" cy="55" rx="5.5" ry="3.2" fill="#FF9CA8" opacity="0.6"/>
      <ellipse cx="71" cy="55" rx="5.5" ry="3.2" fill="#FF9CA8" opacity="0.6"/>
      <!-- 眼睛 -->
      ${eyes}
      <!-- 小鼻子与嘴 -->
      <ellipse cx="50" cy="54" rx="3" ry="2.1" fill="#F08A95"/>
      ${mouth}
      <!-- 小爪子 -->
      <ellipse cx="35" cy="84" rx="7.5" ry="5.5" fill="#FFF6EC" stroke="#694536" stroke-width="2.6"/>
      <ellipse cx="65" cy="84" rx="7.5" ry="5.5" fill="#FFF6EC" stroke="#694536" stroke-width="2.6"/>
    </svg>
  `;
}

export const CAT_LINES = {
  combo2: ['连上啦！', '香香脆脆～', '顺手得不得了！'],
  combo3: ['哇，还有一层！', '太解压啦！', '烤盘都在闪闪发光！'],
  combo4: ['你早就算好了吧！', '这一盘全是你的！', '阿酥看呆啦！'],
  special: ['这块先留着，待会凑组合！', '哇，揉出隐藏款点心啦！', '好漂亮的一块！'],
  comboSpecial: ['超级大招！！', '哇塞，好大一口甜蜜！', '连隔壁桌都闻到香啦！'],
  placemat: ['叮咚～心意飞到对面啦！', '隔着桌子也配合得这么好！'],
  share: ['分你一半，快乐翻倍！', '大块永远留给你～'],
  lowMoves: ['慢慢来，我陪你看。', '深呼吸，点我一下可以给提示哦～'],
  shuffle: ['阿酥把烤盘端起来摇一摇～', '换个新排列，好运马上来！'],
  hint: ['试试看亮起来的这两块？', '我觉得这里藏着好机会！'],
};

export function pickCatLine(bucket, lastLine = '') {
  const list = CAT_LINES[bucket] || [];
  if (list.length === 0) return '';
  const pool = list.filter((s) => s !== lastLine);
  const src = pool.length > 0 ? pool : list;
  return src[Math.floor(Math.random() * src.length)];
}
