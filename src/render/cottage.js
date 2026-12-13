import { svgArt, bowlArt } from './mascot.js';
import { TABLE_ITEMS } from '../levels/campaign.js';

function miniPig(fill) {
  return `<path d="M-19 -8 Q-25 -29 -9 -19 Q0 -24 9 -19 Q25 -29 19 -8 Q30 12 0 13 Q-30 12 -19 -8Z" fill="${fill}"/><path d="M-9 -5 V-3 M9 -5 V-3"/><ellipse cy="4" rx="8" ry="5" fill="#ff9f92"/><path d="M-3 4 h1 M3 4 h1"/>`;
}
function cup(ears) {
  return `<g transform="translate(-27 -30) scale(.54)">${bowlArt()}</g>${ears ? '<path d="M-10 -12 Q-23 -34 -12 -35 Q-6 -34 -4 -13 M4 -13 Q7 -34 16 -32 Q21 -27 10 -12" fill="#fff6d7"/>' : '<ellipse rx="8" ry="5" cy="5" fill="#feaba5"/><path d="M-3 5 h.5 M3 5 h.5"/>'}`;
}
const collectionArt = [
  [
    177,
    142,
    '<path d="M22 -9 C60 -26 54 14 22 8 M-21 -4 L-46 -18 L-30 6 L-22 13" stroke-width="5" fill="#6db7a2"/><ellipse rx="29" ry="23" fill="#8ecfbb"/><ellipse rx="19" ry="6" cy="-18" fill="#d9efd2"/><circle cy="-27" r="6" fill="#75ba98"/><path d="M-15 -7 Q-23 8 -10 13" stroke="#f2fae0" stroke-width="5"/>',
  ],
  [124, 186, cup(false)],
  [225, 186, cup(true)],
  [
    298,
    144,
    '<path d="M-15 -18 H15 Q32 26 0 22 Q-32 26 -15 -18" fill="#eea230"/><path d="M-21 -12 L-19 -22 H19 L22 -12 L11 -7 L0 -13 L-10 -7Z" fill="#fa6c56"/><circle r="10" cy="6" fill="#fff8b2"/><path d="M0 0 V12 M-6 6 H6"/>',
  ],
  [
    62,
    164,
    '<path d="M-34 -14 V10 Q-30 29 30 15 L34 -14" fill="#e69648"/><ellipse rx="34" ry="11" cy="-14" fill="#ffdb85"/><path d="M-34 0 Q0 14 34 0 M-13 -14 Q0 -34 13 -14" />',
  ],
  [
    76,
    220,
    '<ellipse rx="34" ry="12" fill="#ffefd3"/><circle cx="-12" cy="-6" r="10" fill="#de4d45"/><circle cx="9" cy="-4" r="11" fill="#ff6552"/><path d="M-10 -15 L5 -28 L10 -14" stroke="#657c38"/>',
  ],
  [244, 231, '<path d="M-21 0 Q-22 -13 -10 -10 Q0 -2 15 -11 Q23 -11 22 1 L17 8 H-17Z" fill="#f9fff2"/>'],
  [
    246,
    225,
    '<path d="M-26 31 L25 -26 M-14 31 L35 -22" stroke="#773f25" stroke-width="6"/><path d="M-26 31 L25 -26 M-14 31 L35 -22" stroke="#ffc067" stroke-width="3"/>',
  ],
  [
    294,
    190,
    '<ellipse rx="23" ry="8" fill="#fffbe0"/><path d="M-16 -23 H14 L19 -3 Q0 5 -18 -4Z" fill="#90bd5d"/><ellipse rx="15" ry="6" cy="-22" fill="#d7eb8c"/>',
  ],
  [
    171,
    244,
    '<path d="M-32 -4 Q-11 -22 20 2 L-18 10Z" fill="#ff922e"/><path d="M-21 -4 Q-45 -8 -40 -18 Q-26 -19 -21 -4Z" fill="#afd25d"/>',
  ],
  [
    32,
    97,
    '<path d="M-12 -30 H12 C4 -2 29 5 10 21 H-10 C-26 5 -3 -2 -12 -30Z" fill="#8ac9bb"/><path d="M-12 4 Q0 12 12 4"/>',
  ],
  [
    34,
    60,
    '<path d="M0 10 Q7 -19 28 -31 M4 -4 L-11 -24" stroke="#5b7d37"/><g fill="#ffd55c"><circle cx="-10" cy="-25" r="8"/><circle cx="13" cy="-20" r="8"/><circle cx="29" cy="-32" r="7"/></g>',
  ],
  [
    318,
    47,
    '<path d="M0 -46 V46" stroke="#dfae4e" stroke-width="6"/><ellipse rx="24" ry="29" fill="#e85940"/><ellipse rx="12" ry="29" stroke="#ffb363"/><path d="M-10 -28 H10 M-10 28 H10" stroke-width="7"/>',
  ],
  [270, 89, '<path d="M-22 -8 Q0 10 22 -8 L19 4 L7 8 L18 27 H4 L-5 9 L-21 2Z" fill="#ee795d"/>'],
  [
    90,
    86,
    '<path d="M-11 -13 Q0 -30 11 -13 L18 21 H-18Z" fill="#f9c467"/><rect x="-10" y="1" width="20" height="12" rx="5" fill="#fff5d7"/>',
  ],
  [
    179,
    169,
    '<path d="M-30 -5 Q0 5 30 -5 L23 15 H-23Z" fill="#9f6350"/><path d="M-9 8 Q0 -8 9 8Z" fill="#ff9d31"/>',
  ],
  [
    131,
    222,
    `<g transform="scale(.64)">${miniPig('#ffafa2')}<g transform="translate(51 1)">${miniPig('#fff3c9')}</g></g>`,
  ],
  [
    177,
    83,
    `<g transform="scale(1.25)">${miniPig('#ffd092')}</g><path d="M-9 -26 L0 -36 L9 -26" fill="#fa9045"/>`,
  ],
  [
    174,
    187,
    '<ellipse rx="157" ry="68" fill="#f9d29e" stroke="#f6946c" stroke-width="7"/><ellipse rx="144" ry="59" stroke="#fff4cf" stroke-dasharray="6 6" stroke-width="4"/>',
  ],
  [
    173,
    28,
    '<rect x="-82" y="-20" width="164" height="40" rx="12" fill="#985336" stroke="#ffcb70"/><text text-anchor="middle" y="7" fill="#ffe3a6" stroke="none" font-weight="800" font-size="21">猪兔小茶楼</text>',
  ],
];
export function renderCottageHtml(ids) {
  const order = [18, ...Array.from({ length: 18 }, (_, i) => i), 19];
  return svgArt(
    `<rect width="350" height="280" fill="#f4dfab" stroke="none"/><path d="M0 17 H350 M65 0 V160 M285 0 V160" stroke="#c78b54" stroke-width="9"/>
    <ellipse cx="175" cy="198" rx="173" ry="79" fill="#a66038"/><ellipse cx="175" cy="185" rx="172" ry="82" fill="#d78b4c"/>
    ${order
      .map((i) => {
        const [x, y, art] = collectionArt[i];
        return ids.includes(i + 1)
          ? `<g data-item="${i + 1}" transform="translate(${x} ${y})" stroke-width="2.5"><title>${TABLE_ITEMS[i]}</title>${art}</g>`
          : '';
      })
      .join('')}`,
    '0 0 350 280',
    'collection'
  );
}
