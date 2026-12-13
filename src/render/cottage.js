/**
 * 双人小屋可视化收藏场景：展示随着 20 关推进逐步点亮的小屋装饰，以及阿酥与糯糯的温馨小窝。
 */
import { CAMPAIGN_LEVELS, CHAPTERS } from '../levels/campaign.js';
import { renderCatSvg } from './mascot.js';

export function renderCottageHtml(unlockedItems = [], finaleSeen = false) {
  const has = (id) => unlockedItems.includes(id);
  const count = unlockedItems.length;

  // 绘制一张暖萌绘本风的小屋全景 SVG，物品随解锁动态显形并带柔光
  const roomSvg = `
    <svg viewBox="0 0 360 220" class="cottage-scene-svg" role="img" aria-label="两只小猫的双人小屋">
      <defs>
        <linearGradient id="skyNight" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${has('starlight_dinner') ? '#494783' : '#7CA8D6'}"/>
          <stop offset="100%" stop-color="${has('starlight_dinner') ? '#8B79B8' : '#FBD6B6'}"/>
        </linearGradient>
        <linearGradient id="wallCream" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FFF5E6"/>
          <stop offset="100%" stop-color="#F7E2C6"/>
        </linearGradient>
      </defs>

      <!-- 墙面与木地板 -->
      <rect x="0" y="0" width="360" height="154" rx="18" fill="url(#wallCream)"/>
      <rect x="0" y="150" width="360" height="70" rx="14" fill="#E3BC94"/>
      <line x1="0" y1="150" x2="360" y2="150" stroke="#C5976E" stroke-width="3"/>

      <!-- 拱形窗（窗外夕阳/星空） -->
      <path d="M126 118 L126 56 A54 44 0 0 1 234 56 L234 118 Z" fill="url(#skyNight)" stroke="#8B634B" stroke-width="4"/>
      <!-- 星星与月亮 -->
      <circle cx="152" cy="54" r="3" fill="#FFF3B0" opacity="${has('starlight_dinner') ? 1 : 0.45}"/>
      <circle cx="204" cy="48" r="2.6" fill="#FFF3B0" opacity="${has('starlight_dinner') ? 1 : 0.4}"/>
      <circle cx="182" cy="36" r="2.2" fill="#FFF3B0" opacity="${has('fairy_lights') ? 1 : 0.35}"/>
      <path d="M214 68 A11 11 0 1 1 200 55 A8.5 8.5 0 1 0 214 68 Z" fill="#FFE89C"/>
      <!-- 窗格 -->
      <line x1="180" y1="14" x2="180" y2="118" stroke="#8B634B" stroke-width="3"/>
      <line x1="126" y1="76" x2="234" y2="76" stroke="#8B634B" stroke-width="3"/>

      <!-- 第 3 章：开满花的小阳台 -->
      <g opacity="${has('flower_balcony') ? 1 : 0.14}">
        <rect x="122" y="114" width="116" height="10" rx="4" fill="#A97452" stroke="#694536" stroke-width="2"/>
        <circle cx="138" cy="112" r="6" fill="#F5889A"/>
        <circle cx="156" cy="110" r="6" fill="#FFD778"/>
        <circle cx="204" cy="110" r="6" fill="#91D4B3"/>
        <circle cx="222" cy="112" r="6" fill="#F5889A"/>
      </g>

      <!-- 第 4 章：暖光小灯串 -->
      <g opacity="${has('fairy_lights') ? 1 : 0.12}">
        <path d="M20 26 Q100 54 180 28 Q260 54 340 26" fill="none" stroke="#8B634B" stroke-width="2"/>
        <circle cx="62" cy="38" r="5" fill="#FFE082"/>
        <circle cx="115" cy="40" r="5" fill="#FFB8B8"/>
        <circle cx="180" cy="29" r="5" fill="#FFE082"/>
        <circle cx="245" cy="40" r="5" fill="#A8E6CF"/>
        <circle cx="298" cy="38" r="5" fill="#FFE082"/>
      </g>

      <!-- 左侧厨房小搁板：饼干模具 / 擀面杖 / 糖果罐 / 牛奶壶 / 台灯 -->
      <rect x="20" y="88" width="88" height="8" rx="4" fill="#C79263" stroke="#694536" stroke-width="2"/>
      <!-- L1 小饼干模具 -->
      <g opacity="${has('cookie_cutter') ? 1 : 0.14}">
        <path d="M29 109 C23 105 23 99 27 98 C28.5 97.6 29 99.5 29 100 C29 99.5 29.5 97.6 31 98 C35 99 35 105 29 109 Z" fill="none" stroke="#D98359" stroke-width="2.6"/>
      </g>
      <!-- L2 木质擀面杖 -->
      <g opacity="${has('rolling_pin') ? 1 : 0.14}">
        <rect x="44" y="101" width="32" height="8" rx="4" fill="#E3B17C" stroke="#694536" stroke-width="2"/>
        <rect x="38" y="103" width="6" height="4" rx="2" fill="#B77B4A" stroke="#694536" stroke-width="1.5"/>
        <rect x="76" y="103" width="6" height="4" rx="2" fill="#B77B4A" stroke="#694536" stroke-width="1.5"/>
      </g>
      <g opacity="${has('candy_jar') ? 1 : 0.14}">
        <rect x="26" y="64" width="18" height="22" rx="6" fill="#FFFDF8" stroke="#694536" stroke-width="2"/>
        <circle cx="32" cy="77" r="3" fill="#F56676"/>
        <circle cx="38" cy="79" r="3" fill="#58B887"/>
        <circle cx="35" cy="72" r="3" fill="#F4BC39"/>
      </g>
      <g opacity="${has('milk_pitcher') ? 1 : 0.14}">
        <rect x="52" y="66" width="16" height="20" rx="5" fill="#FFFFFF" stroke="#694536" stroke-width="2"/>
        <rect x="54" y="62" width="12" height="5" rx="2" fill="#7FB6F0" stroke="#694536" stroke-width="1.5"/>
      </g>
      <g opacity="${has('warm_lamp') ? 1 : 0.14}">
        <path d="M76 72 L94 72 L90 58 L80 58 Z" fill="#FFD778" stroke="#694536" stroke-width="2"/>
        <line x1="85" y1="72" x2="85" y2="86" stroke="#694536" stroke-width="2.5"/>
      </g>

      <!-- L9 雨天小风铃（挂在窗右上角） -->
      <g opacity="${has('wind_chime') ? 1 : 0.14}">
        <line x1="218" y1="22" x2="218" y2="34" stroke="#694536" stroke-width="1.8"/>
        <path d="M210 42 A8 8 0 0 1 226 42 Z" fill="#A8D8F8" stroke="#694536" stroke-width="1.8"/>
        <rect x="216" y="42" width="4" height="12" rx="1.5" fill="#FFD3C6" stroke="#694536" stroke-width="1.2"/>
      </g>

      <!-- 右侧小边柜：盆栽 / 花瓶 / 丝带礼盒 -->
      <rect x="256" y="88" width="84" height="8" rx="4" fill="#C79263" stroke="#694536" stroke-width="2"/>
      <g opacity="${has('succulent') ? 1 : 0.14}">
        <rect x="266" y="74" width="16" height="12" rx="3" fill="#E39A74" stroke="#694536" stroke-width="2"/>
        <circle cx="274" cy="70" r="7" fill="#58B887" stroke="#694536" stroke-width="2"/>
      </g>
      <g opacity="${has('daisy_vase') ? 1 : 0.14}">
        <ellipse cx="298" cy="78" rx="7" ry="9" fill="#B5D8F8" stroke="#694536" stroke-width="2"/>
        <circle cx="298" cy="64" r="5" fill="#FFFDF5" stroke="#F4BC39" stroke-width="2"/>
      </g>
      <g opacity="${has('ribbon_box') ? 1 : 0.14}">
        <rect x="314" y="68" width="18" height="18" rx="4" fill="#FFD3C6" stroke="#694536" stroke-width="2"/>
        <line x1="323" y1="68" x2="323" y2="86" stroke="#F56676" stroke-width="2.5"/>
        <line x1="314" y1="77" x2="332" y2="77" stroke="#F56676" stroke-width="2.5"/>
      </g>

      <!-- 中央柔软双人坐垫 + L7 毛绒抱枕 -->
      <g opacity="${has('double_cushion') ? 1 : 0.18}">
        <ellipse cx="180" cy="184" rx="108" ry="24" fill="#FFD3C6" stroke="#694536" stroke-width="2.6"/>
        <ellipse cx="180" cy="182" rx="92" ry="17" fill="#FFE6DD"/>
      </g>
      <g opacity="${has('plush_pillow') ? 1 : 0.14}">
        <rect x="76" y="168" width="24" height="18" rx="8" fill="#FFE0A3" stroke="#694536" stroke-width="2.2" transform="rotate(-10 88 177)"/>
        <rect x="260" y="168" width="24" height="18" rx="8" fill="#C9E8D6" stroke="#694536" stroke-width="2.2" transform="rotate(10 272 177)"/>
      </g>

      <!-- 圆餐桌与桌布 + L3 碎花隔热垫 + L4 蓝莓小茶碟 + 猫爪杯 + 茶壶 + L17 焦糖布丁碗 + 晚餐 -->
      <ellipse cx="180" cy="166" rx="58" ry="20" fill="${has('lace_cloth') ? '#FFFDF8' : '#D5A375'}" stroke="#694536" stroke-width="2.6"/>
      <g opacity="${has('coaster') ? 1 : 0.14}">
        <ellipse cx="154" cy="164" rx="10" ry="4.5" fill="#FFD778" stroke="#D19836" stroke-width="1.5"/>
        <ellipse cx="206" cy="164" rx="10" ry="4.5" fill="#FFD778" stroke="#D19836" stroke-width="1.5"/>
      </g>
      <g opacity="${has('tea_saucer') ? 1 : 0.14}">
        <ellipse cx="136" cy="169" rx="9" ry="4" fill="#A8CBFA" stroke="#376CB5" stroke-width="1.6"/>
        <circle cx="136" cy="167" r="2.2" fill="#3C6CC4"/>
      </g>
      <g opacity="${has('paw_mugs') ? 1 : 0.16}">
        <rect x="148" y="151" width="12" height="13" rx="4" fill="#FFF5E6" stroke="#694536" stroke-width="2"/>
        <rect x="200" y="151" width="12" height="13" rx="4" fill="#FFD3C6" stroke="#694536" stroke-width="2"/>
      </g>
      <g opacity="${has('teapot') ? 1 : 0.16}">
        <ellipse cx="180" cy="155" rx="11" ry="9" fill="#FFFFFF" stroke="#694536" stroke-width="2"/>
        <circle cx="180" cy="145" r="3" fill="#FFD778" stroke="#694536" stroke-width="1.5"/>
      </g>
      <g opacity="${has('pudding_bowl') ? 1 : 0.14}">
        <ellipse cx="222" cy="169" rx="9" ry="4.5" fill="#FFF5E2" stroke="#694536" stroke-width="1.6"/>
        <path d="M216 168 L218 161 L226 161 L228 168 Z" fill="#F4BC39" stroke="#694536" stroke-width="1.4"/>
        <path d="M218 161 L226 161 L225 163.5 L219 163.5 Z" fill="#A65E2E"/>
      </g>
      <g opacity="${has('starlight_dinner') ? 1 : 0.15}">
        <path d="M180 175 C173 170 172 165 176 164 C178 163.5 180 166 180 166 C180 166 182 163.5 184 164 C188 165 187 170 180 175 Z" fill="#F56676"/>
      </g>
    </svg>
  `;

  const chapterGroups = CHAPTERS.map((ch) => {
    const items = CAMPAIGN_LEVELS.filter((l) => l.chapter === ch.id).map((l) => {
      const unlocked = has(l.rewardItem.id);
      return `
        <div class="cottage-item ${unlocked ? 'unlocked' : 'locked'}">
          <span class="cottage-item-dot">${unlocked ? '✦' : '·'}</span>
          <span class="cottage-item-name">${unlocked ? l.rewardItem.name : `第 ${l.id} 关解锁`}</span>
        </div>
      `;
    }).join('');
    return `
      <div class="cottage-chapter-block">
        <div class="cottage-chapter-title">第 ${ch.id} 章 · ${ch.name}</div>
        <div class="cottage-items-grid">${items}</div>
      </div>
    `;
  }).join('');

  return `
    <div class="cottage-panel">
      <div class="cottage-visual-wrap">
        ${roomSvg}
        <div class="cottage-cats-row">
          <div class="cottage-cat-badge">
            ${renderCatSvg({ who: 'asu', mood: 'happy', size: 54 })}
            <span>阿酥</span>
          </div>
          <div class="cottage-progress-pill">已收集 ${count} / 20 件小屋物件</div>
          <div class="cottage-cat-badge">
            ${renderCatSvg({ who: 'nuonuo', mood: 'excited', size: 54 })}
            <span>糯糯</span>
          </div>
        </div>
      </div>
      ${
        finaleSeen || count >= 20
          ? `<button class="btn-primary cottage-finale-btn" data-action="replay-finale">💛 重温「大块给你」终章彩蛋</button>`
          : `<p class="cottage-teaser">通关全部 20 关后，阿酥会在小屋里亲手掰开最后一块心形饼干送给你。</p>`
      }
      <div class="cottage-list">${chapterGroups}</div>
    </div>
  `;
}
