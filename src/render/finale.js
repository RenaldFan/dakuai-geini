import { audio } from '../audio/synth.js';
import { svgArt, renderMascot } from './mascot.js';

export function getFinaleDedication(search = window.location.search) {
  const q = new URLSearchParams(search);
  const get = (key, def, n = 12) => [...(q.get(key) || '').trim()].slice(0, n).join('') || def;
  return { from: get('from', '猪猪'), to: get('to', '兔兔'), note: get('note', '', 48) };
}
export function finaleArt() {
  const bun = `<path d="M160 179 Q40 112 73 52 Q107 12 160 60 Q213 12 247 52 Q280 112 160 179Z" fill="url(#filling)" stroke-width="4"/>
    <path d="M104 35 Q72 23 79 61 L101 51 M216 35 Q248 23 241 61 L219 51" fill="#fa9385"/>
    <g fill="#643425"><circle cx="132" cy="85" r="5"/><circle cx="188" cy="85" r="5"/></g>
    <ellipse cx="160" cy="105" rx="22" ry="15" fill="#fa9883"/><path d="M153 102 v5 M167 102 v5" stroke-width="5"/>
    <path d="M140 46 Q166 22 179 44 L167 65Z" fill="#ff9c2a"/>
    <path d="M159 37 Q130 27 145 19 Q157 18 161 32 Q161 12 175 18 Q189 31 159 37Z" fill="#93ba58"/>
    <path d="M136 43 L130 64 L143 87 L132 105 L143 125 L130 165" stroke="#fff4c4" stroke-width="4"/>`;
  return svgArt(
    `<defs>
    <radialGradient id="filling"><stop stop-color="#fff6cf"/><stop offset="1" stop-color="#feb474"/></radialGradient>
    <pattern id="weave" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
      <rect width="18" height="18" fill="#df9746" stroke="none"/><path d="M0 4 H18 M4 0 V18 M9 13 H18" stroke="#ffcc76" stroke-width="7"/>
    </pattern>
    <clipPath id="little"><path d="M0 0 H136 V43 L130 64 L143 87 L132 105 L143 125 L130 165 V205 H0Z"/></clipPath>
    <clipPath id="large"><path d="M320 0 H136 V43 L130 64 L143 87 L132 105 L143 125 L130 165 V205 H320Z"/></clipPath>
  </defs>
  <ellipse cx="160" cy="115" rx="130" ry="86" fill="#b16b38"/>
  <ellipse cx="160" cy="105" rx="129" ry="86" stroke="#e59945" stroke-width="12" fill="#fce1a5"/>
  <ellipse cx="160" cy="103" rx="113" ry="77" fill="#98bd68"/>
  <g stroke="#c6da83" stroke-width="2.5">
    <path d="M49 103 Q160 116 271 103 M160 109 Q130 84 107 37 M160 109 Q191 89 220 39 M160 109 Q139 150 96 166 M160 109 Q188 155 224 164 M160 109 V27 M160 109 V179"/>
    <ellipse cx="160" cy="103" rx="105" ry="70" stroke-dasharray="3 5"/>
  </g>
  <g class="crumbs" fill="#ffd471" stroke="#c97528" stroke-width="1.6">
    <circle cx="132" cy="130" r="5"/><circle cx="139" cy="142" r="3"/><circle cx="183" cy="64" r="4"/>
    <path d="M150 111 Q133 94 151 91 Q162 94 160 103 Q170 90 182 95 Q192 108 160 124Z"/>
  </g>
  <g class="small-half"><g clip-path="url(#little)">${bun}</g></g>
  <g class="big-half"><path class="lava" d="M144 58 Q101 60 116 90 Q94 124 123 123 Q127 154 145 142 L166 75Z" fill="#ffae12" stroke="#f68215"/><g clip-path="url(#large)">${bun}</g></g>
  <g class="steam-lines" stroke="#fffef2" stroke-width="9"><path d="M101 130 Q60 96 94 66 T90 6 M158 136 Q130 104 166 71 T160 10 M214 127 Q190 95 220 62 T218 8"/></g>
  <g class="lid"><ellipse cx="160" cy="110" rx="141" ry="90" fill="#bf7537"/><ellipse cx="160" cy="96" rx="141" ry="87" fill="url(#weave)" stroke-width="5"/>
    <ellipse cx="160" cy="96" rx="130" ry="77" stroke="#ffe18e" stroke-width="7"/>
    <path d="M128 92 Q160 28 192 92" stroke-width="19"/><path d="M128 91 Q160 28 192 91" stroke="#f4ae51" stroke-width="12"/>
    <path d="M138 131 L160 114 L182 131" stroke="#fff7c9" stroke-width="8"/></g>`,
    '0 0 320 215',
    'final-art'
  );
}
export function mountFinaleOverlay(el, onDone) {
  const names = getFinaleDedication();
  el.innerHTML = `<h2>最后一笼，给你</h2><button class="final-stage" aria-label="揭盖或掰开">${finaleArt()}</button>
    <div class="pair">${renderMascot('pig')}${renderMascot('rabbit')}</div>
    <p id="instructions">手指向上揭开竹笼盖</p>
    <div class="verse" hidden>每次开蒸笼，<br>最热、最大、流沙最满的那一只，<br>都偷偷转到了<span></span>面前。<br>
    <strong><span></span>负责转蒸笼，<br><span></span>负责吃大块。</strong><p></p></div>
    <button class="primary" id="finish" hidden>一起喝早茶</button>`;
  const stage = el.querySelector('.final-stage'),
    tip = el.querySelector('#instructions');
  const poem = el.querySelector('.verse'),
    button = el.querySelector('#finish');
  poem.querySelectorAll('span').forEach((v, k) => (v.textContent = k === 1 ? names.from : names.to));
  poem.querySelector('p').textContent = names.note;
  let scene = 0,
    press = null;
  const advance = () => {
    if (!scene) {
      scene = 1;
      el.classList.add('uncovered');
      audio.playLid();
      tip.textContent = '沿着裂纹，向两边掰开猪猪包';
    } else if (scene === 1) {
      scene = 2;
      el.classList.add('divided');
      audio.playCookieSnap();
      tip.hidden = true;
      button.hidden = poem.hidden = false;
      stage.disabled = true;
    }
  };
  stage.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    press = { x: e.clientX, y: e.clientY, id: e.pointerId };
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {}
  };
  stage.onpointermove = (e) => {
    if (press?.id !== e.pointerId) return;
    const y = Math.min(0, e.clientY - press.y);
    if (!scene) stage.style.setProperty('--lift', Math.max(-100, y) + 'px');
    else stage.style.setProperty('--pull', Math.min(24, Math.abs(e.clientX - press.x) / 2) + 'px');
  };
  const reset = () => {
    press = null;
    stage.style.removeProperty('--lift');
    stage.style.removeProperty('--pull');
  };
  stage.onpointercancel = stage.onlostpointercapture = reset;
  stage.onpointerup = (e) => {
    if (press?.id !== e.pointerId) return;
    const dx = e.clientX - press.x,
      dy = e.clientY - press.y;
    if (Math.hypot(dx, dy) < 8 || (!scene ? dy < -32 : Math.abs(dx) > 24)) advance();
    reset();
  };
  stage.onclick = (e) => {
    if (e.detail === 0) advance();
  };
  button.onclick = onDone;
}
