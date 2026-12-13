// 线条颜色、腮红和瓷器釉色贯穿柜台、工具和茶桌收藏。
export function svgArt(body, box = '0 0 100 100', cls = '') {
  return `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="${box}" fill="none" stroke="#633626" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${body}</svg>`;
}
export function fanArt() {
  return `<path d="M50 68 Q13 81 9 48 Q1 19 27 14 Q37 0 53 9 Q75 -1 82 22 Q103 30 88 53 Q79 77 50 68Z" fill="#a2bd63"/>
    <path d="M15 40 Q21 68 50 64 Q81 69 86 40 Q71 61 50 54 Q22 54 15 40" fill="#709a50" stroke="none"/>
    <path d="M19 30 L50 66 L34 17 M52 15 L50 66 L72 18 M83 34 L50 66 L16 48 M50 66 L84 51" stroke="#eaf3aa" stroke-width="3"/>
    <path d="M47 59 H54 L55 93 Q50 99 45 93Z" fill="#edb057"/><path d="M44 69 H56 M44 74 H56" stroke="#c9442e" stroke-width="4"/>`;
}
export function bowlArt() {
  return `<path d="M7 38 Q12 84 50 84 Q89 83 93 38Z" fill="#fffbe5"/>
  <path d="M12 48 Q47 67 88 48 Q86 56 82 60 Q52 74 18 60Z M31 79 L31 87 Q51 94 69 87 V79Z" fill="#58b4aa" stroke="#287477"/>
  <ellipse cx="50" cy="37" rx="43" ry="12" fill="#c0ded2"/><ellipse cx="50" cy="39" rx="36" ry="7" fill="#ffe7b9" stroke="#fff9dc"/>
  <path d="M37 62 Q47 46 52 60 Q59 49 66 60 Q52 76 37 62Z" fill="#f68568" stroke="#fff2da" stroke-width="2"/>`;
}
export function renderMascot(kind) {
  const pig = kind === 'pig';
  const base = pig ? '#ffa9a0' : '#fffbea';
  const eyes = [43, 77]
    .map(
      (x) => `<g transform="translate(${x} 65)">
    <g class="pupils"><ellipse rx="4" ry="5" fill="#46272b"/><circle cx="-1" cy="-2" r="1.65" fill="white" stroke="none"/></g>
    <path class="delighted" d="M0 -8 L2 -2 L8 0 L2 2 L0 8 L-2 2 L-8 0 L-2 -2Z" fill="#ffe46f" stroke-width="2"/>
    </g>`
    )
    .join('');
  return svgArt(
    `<ellipse cx="59" cy="116" rx="51" ry="7" fill="#7a431d29" stroke="none"/>
    <g class="body">
    <path d="M24 117 Q21 74 61 75 Q99 77 96 117Z" fill="${pig ? '#ffebe0' : '#ffad78'}"/>
    ${
      pig
        ? `<path d="M35 84 L82 84 Q82 103 60 105 Q42 104 35 84Z M60 99 Q39 100 41 116 Q55 116 60 104 Q66 118 79 111 Q74 100 60 99Z" fill="#de4837"/>`
        : `<g class="ears"><path d="M33 52 C1 -2 38 -15 49 38 L69 40 C77 -9 116 -5 88 54Z" fill="#fffbea"/>
       <path d="M29 17 Q36 16 41 42 M91 16 Q82 20 79 41" stroke="#ffb4ad" stroke-width="9"/></g>`
    }
    <path d="M16 68 C12 24 108 19 104 68 Q110 96 60 95 Q9 96 16 68Z" fill="${base}"/>
    <path d="M19 75 Q32 93 60 90 Q89 92 102 75 Q95 95 60 93 Q26 94 19 75" fill="${pig ? '#f78878' : '#f9deba'}" stroke="none"/>
    ${
      pig
        ? `<path d="M38 40 Q2 18 11 53 Q13 63 23 54Z M81 39 Q118 20 109 54 Q106 63 97 54Z" fill="#e97c7e"/>
    <path d="M31 39 L28 28 C7 22 18 5 37 10 Q47 -2 61 7 Q77 -1 86 10 C110 7 112 25 94 28 L88 41 Q59 33 31 39Z" fill="#fffee9"/>
    <path d="M30 31 Q58 24 92 32 M46 19 L49 28 M74 18 L70 28" stroke="#dfb483"/>
    <ellipse cx="60" cy="75" rx="15" ry="10" fill="#ffcfb9"/><path d="M55 73 V77 M65 73 V77" stroke-width="4"/>`
        : `<path d="M55 71 Q60 68 65 71 L60 75Z" fill="#ed877a" stroke-width="2"/>
    <path d="M52 77 Q55 82 60 76 Q65 82 68 77" stroke-width="2.3"/>
    <path d="M29 41 Q6 30 15 16 Q29 15 36 33 Q38 15 51 21 Q55 35 36 41Z" fill="#ef6a51"/>
    <circle cx="33" cy="36" r="6" fill="#ffce54"/>`
    }
    <g fill="#f48282" stroke="none"><ellipse cx="30" cy="75" rx="9" ry="5"/><ellipse cx="90" cy="75" rx="9" ry="5"/></g>
    ${eyes}
    ${
      pig
        ? `<g class="chef-fan"><g transform="translate(-4 60) scale(.52)">${fanArt()}</g></g>
    <g class="lift"><path d="M25 93 V112 Q60 125 96 112 V93Z" fill="#ecad58"/><ellipse cx="60" cy="93" rx="36" ry="7" fill="#ffda84"/><path d="M27 104 Q60 115 94 104"/></g>`
        : `<g transform="translate(23 63) scale(.73)">${bowlArt()}</g><g stroke-width="4">
    <path d="M82 105 L109 72 M86 107 L116 80"/><path d="M83 105 L110 72 M87 107 L117 80" stroke="#e09c4a" stroke-width="2"/></g>`
    }
    <g fill="${base}"><ellipse cx="27" cy="107" rx="11" ry="9"/><ellipse cx="92" cy="107" rx="11" ry="9"/></g>
    </g>`,
    '0 0 120 126',
    'mascot ' + kind
  );
}
const iconPaths = {
  hub: '<path d="M10 40 L20 16 Q49 10 80 16 L90 40 Q82 56 69 42 Q60 58 49 42 Q39 58 29 42 Q17 57 10 40Z" fill="#ed7452"/><path d="M19 52 V84 H81 V52 M40 83 V61 H60 V83" fill="#ffdc95"/>',
  settings:
    '<path d="M14 25 H86 M14 51 H86 M14 77 H86"/><g fill="#ffad65"><circle cx="34" cy="25" r="10"/><circle cx="69" cy="51" r="10"/><circle cx="42" cy="77" r="10"/></g>',
  back: '<path d="M61 19 L29 50 L61 81"/>',
  close: '<path d="M25 25 L75 75 M25 75 L75 25"/>',
  reset: '<path d="M23 41 A31 31 0 1 1 28 72 M11 19 L20 44 L46 35"/>',
  hint: '<path d="M28 30 Q14 58 35 65 L37 79 H63 L65 65 Q86 54 72 30 Q50 14 28 30Z" fill="#ffe38d"/><path d="M43 87 H57 M50 60 V51 L40 42 M50 51 L61 42 M13 24 L7 16 M85 25 L93 18 M50 14 V5"/>',
  lock: '<rect x="20" y="40" width="60" height="45" rx="10" fill="#d29b60"/><path d="M32 40 V30 A18 18 0 0 1 68 30 V40 M50 60 V70"/>',
  double:
    '<path d="M10 30 H90 M10 70 H90" stroke="#ad5530"/><g fill="#f5b743"><circle cx="25" cy="30" r="10"/><circle cx="50" cy="30" r="10"/><circle cx="75" cy="30" r="10"/><circle cx="25" cy="70" r="10"/><circle cx="50" cy="70" r="10"/><circle cx="75" cy="70" r="10"/></g>',
  diameter:
    '<circle cx="50" cy="50" r="40" fill="#ffd690"/><path d="M16 50 H84 M32 36 L18 50 L32 64 M68 36 L82 50 L68 64" stroke="#ba4524"/>',
  combo: '<path d="M44 12 L65 14 L55 40 L86 37 L35 90 L44 59 L16 61Z" fill="#ffbf48"/>',
  stamp:
    '<path d="M20 34 Q6 7 36 23 Q50 13 64 23 Q96 6 80 34 Q104 82 50 84 Q-4 82 20 34Z" fill="#ffc55c"/><ellipse cx="50" cy="58" rx="21" ry="14" fill="#fff0a7"/><path d="M43 56 V61 M57 56 V61"/>',
};
export function icon(name) {
  return svgArt(`<g stroke-width="7">${iconPaths[name] || iconPaths.stamp}</g>`, '0 0 100 100', 'icon');
}
export function toolArt(name) {
  let body = fanArt();
  if (name === 'chopsticks')
    body = `<path d="M24 66 Q10 69 10 77 L38 90 Q50 86 50 76Z" fill="#8cc9b6"/>
    <path d="M17 81 L72 8 Q79 3 82 13 L20 84Z M32 89 L86 17 Q94 12 96 21 L35 92Z" fill="#f7bc64"/>
    <path d="M60 24 L67 31 M74 32 L81 39 M57 29 L63 35 M71 37 L77 43" stroke="#c64932" stroke-width="5"/>`;
  if (name === 'share')
    body = `<ellipse cx="50" cy="79" rx="47" ry="12" fill="#83bdac"/>
    <path d="M44 26 Q-4 25 7 66 Q16 83 45 76 L39 59 L46 50Z M55 24 Q66 12 76 26 Q109 46 88 70 Q73 81 55 76 L60 62 L53 50Z" fill="#ffdfae"/>
    <path d="M35 37 Q13 40 16 62 Q24 72 38 67 L33 57 L39 48Z M63 34 Q84 39 86 56 Q84 70 63 67 L68 60 L61 49Z" fill="#ffa021" stroke="#d47223"/>
    <path d="M28 46 L23 54 M70 44 L77 52" stroke="#fff5a7" stroke-width="5"/>
    <path d="M49 25 Q23 7 41 6 L49 11 Q72 -4 61 15Z" fill="#f16a5a"/>`;
  return svgArt(body, '0 0 100 100', 'tool-art');
}
