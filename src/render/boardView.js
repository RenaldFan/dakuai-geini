import { DIR } from '../engine/sim.js';
import { path, oval, group, edge, heart, sparkle, pet, useArt } from './mascot.js';
import { prop } from './sprites.js';

export function geometry(s) {
  const size = 350 / s.grid.length;
  const rows = s.grid.map((row, i) => (row.replaceAll('#', '') ? i : null)).filter((i) => i !== null);
  const cy = (rows[0] + rows.at(-1)) / 2;
  const point = ({ r, c }) => [195 + (c - (s.grid.length - 1) / 2) * size, 201 + (r - cy) * size];
  return { size, point };
}

// Cancel internal edges, then round the remaining polygon(s). This also
// traces islands and holes, without drawing cell outlines.
function shore(s) {
  const { point } = geometry(s),
    edges = new Map();
  const add = (a, b) => {
    if (edges.has(b + '-' + a)) edges.delete(b + '-' + a);
    else edges.set(a + '-' + b, [a, b]);
  };
  s.grid.forEach((row, r) =>
    [...row].forEach((v, c) => {
      if (v === '#') return;
      const a = r * 12 + c;
      add(a, a + 1);
      add(a + 1, a + 13);
      add(a + 13, a + 12);
      add(a + 12, a);
    }),
  );
  let d = '';
  function at(k) {
    return point({ r: Math.floor(k / 12) - 0.5, c: (k % 12) - 0.5 });
  }
  while (edges.size) {
    const [a] = edges.values().next().value;
    let curr = a;
    const poly = [];
    do {
      const [k, [v, next]] = [...edges].find(([, pair]) => pair[0] === curr);
      poly.push(at(v));
      edges.delete(k);
      curr = next;
    } while (curr !== a);
    const mid = (p, q, t = 0.5) => p.map((v, i) => (v + (q[i] - v) * t).toFixed(2)).join(' ');
    d += 'M' + mid(poly.at(-1), poly[0]);
    poly.forEach((p, i) => {
      const prev = poly.at(i - 1),
        next = poly[(i + 1) % poly.length];
      const fraction =
        (p[0] - prev[0]) * (next[1] - p[1]) > (next[0] - p[0]) * (p[1] - prev[1]) ? 0.5 : 0.33;
      d += 'L' + mid(p, prev, fraction) + 'Q' + p.join(' ') + ' ' + mid(p, next, fraction);
    });
    d += 'Z';
  }
  return d;
}
export function pond(s) {
  const d = shore(s),
    { size, point } = geometry(s);
  let logs = '',
    decor = '',
    ice = '';
  s.grid.forEach((row, r) =>
    [...row].forEach((v, c) => {
      const [x, y] = point({ r, c }),
        i = r * 17 + c;
      if (v === '#') {
        if (x < 80 || x > 310 || r === 0 || r === s.grid.length - 1)
          decor += group(
            x,
            y + 4,
            size / 48,
            oval(0, 6, 18, 8, 'url(#snow)') +
              (i % 4 === 1
                ? useArt('lamp', 0, -3, 1.12)
                : i % 3 === 0
                  ? useArt('holly', 0, 1, 0.9)
                  : useArt('fir', 0, 12, 0.45)),
          );
        else
          decor += group(
            x,
            y,
            size / 48,
            oval(0, 3, 18, 16, 'url(#snow)', edge('#accad7', 1.4)) +
              useArt(i % 3 ? 'holly' : 'lamp', 0, -2, 0.73),
          );
        return;
      }
      ice += oval(x, y, 2.4, 2, '#428d9f40') + oval(x, y + 1, 2, 1, '#ffffffaf');
      if (i % 4 === 0) ice += path(`M${x - 13} ${y + 8}q9 -7 26 -12m-17 11l8 -4`, 'none', '#ffffff57', 1.8);
      if (i % 7 === 1) ice += useArt('glint', x - 12, y - 9, 0.47);
      for (const [dr, dc] of Object.values(DIR)) {
        if ((s.grid[r + dr]?.[c + dc] ?? '#') !== '#') continue;
        const X = x + (dc * size) / 2,
          Y = y + (dr * size) / 2;
        logs += group(
          X,
          Y,
          1,
          oval(0, 3, 7.5, 8, 'url(#wood)', edge('#a35135', 1.6)) +
            oval(0, -2, 8.4, 5.2, 'url(#snow)', edge('#ebfbff', 1)),
        );
      }
    }),
  );
  return (
    group(0, 14, 1, path(d, '#689bb6', '#5989a566', 29)) +
    group(0, 9, 1, path(d, '#bc613a', '#89412e', 25)) +
    group(0, 6, 1, path(d, '#bc613a', 'url(#wood)', 24)) +
    path(d, 'url(#ice)', '#a45437', 22) +
    path(d, 'url(#water)', '#ffbd67', 17) +
    path(d, 'url(#water)', '#fff', 12) +
    path(d, 'none', '#d9fbff', 6) +
    ice +
    logs +
    decor
  );
}
export function surface(s, stage = {}) {
  const { size, point } = geometry(s);
  let body = '';
  s.grid.forEach((row, r) =>
    [...row].forEach((v, c) => {
      if ('.#'.includes(v)) return;
      const [x, y] = point({ r, c });
      body += group(x, y, size / 45, prop(v, s.nestUnlocked));
      if (v === 'R')
        body += group(
          x,
          y - 1,
          size / 138,
          pet('bunny', s.nestUnlocked ? 'open' : stage.happy ? 'happy' : '', stage.look),
          0,
          'id="bunny" class="' + (s.nestUnlocked ? 'ready' : stage.happy ? 'clap' : 'watch') + '"',
        );
    }),
  );
  for (const h of s.haystacks) body += group(...point(h), size / 46, prop('*'), 0, `id="${h.id}"`);
  return body;
}
export function skaters(s, chosen, dir, hide = []) {
  const { size, point } = geometry(s);
  return s.pigs
    .filter((p) => !hide.includes(p.id))
    .map((p, i) => {
      const [x, y] = point(p),
        on = chosen === p.id;
      const look = on && dir ? [DIR[dir][1] * 3, DIR[dir][0] * 3] : [0, 0];
      const inside = group(
        0,
        0,
        size / 116,
        pet(p.kind, '', look),
        0,
        `class="puck ${on ? 'aiming' : ''}" style="animation-delay:-${i * 0.37}s"`,
      );
      return group(
        x,
        y,
        1,
        oval(0, size * 0.33, size * 0.43, size * 0.13, '#3c749b55') +
          (on ? oval(0, 0, size * 0.51, size * 0.5, '#ffffad77', edge('#ffae33', 3)) : '') +
          inside,
        0,
        `data-pig="${p.id}"`,
      );
    })
    .join('');
}
const arrowShape = path('M-9 -4H0V-9L11 0L0 9V4H-9Z', 'url(#gold)', '#a95224', 1.7);
export function arrows(s, p) {
  const { size, point } = geometry(s),
    [x, y] = point(p);
  return Object.entries(DIR)
    .map(([d, [r, c]]) =>
      group(
        x + c * size * 0.66,
        y + r * size * 0.66,
        1,
        oval(0, 0, 14, 14, '#fff9d9', edge('#ffb33e', 2)) + arrowShape,
        (Math.atan2(r, c) * 180) / Math.PI,
        `data-dir="${d}"`,
      ),
    )
    .join('');
}
export function trail(s, result, hint = false) {
  const { size, point } = geometry(s);
  const ev = result.events;
  if (!ev.length) return '';
  let [x, y] = point(s.pigs.find((p) => p.id === ev[0].id)),
    ink = '',
    markers = '',
    end = 'stop';
  const origin = [x, y];
  function line(a, b, hot, portal = false) {
    const dist = Math.hypot(a - x, b - y);
    const offset = x === origin[0] && y === origin[1] && dist ? (size * 0.42) / dist : 0;
    const gap =
      ev.some(
        (e) =>
          ['pairBoop', 'victoryHug', 'relayClack'].includes(e.type) &&
          point(e)[0] === a &&
          point(e)[1] === b,
      ) && dist
        ? (size * 0.41) / dist
        : 0;
    const d =
      `M${x + (a - x) * offset} ${y + (b - y) * offset}` +
      (portal ? `Q${(x + a) / 2} ${(y + b) / 2 - 35} ` : 'L') +
      (a - (a - x) * gap) +
      ' ' +
      (b - (b - y) * gap);
    ink +=
      path(d, 'none', '#fffde9bb', 9) +
      path(d, 'none', hot || portal ? '#ffac0a' : '#ba5a21', 4.5, 'class="dash"');
    x = a;
    y = b;
  }
  for (const e of ev) {
    const [a, b] = point(e);
    if (['slide', 'boing', 'burrow', 'relayClack'].includes(e.type)) line(a, b, e.boosted || hint);
    if (e.type === 'burrow') line(...point(e.exit), true, true);
    if (e.type === 'boing') {
      const [r, c] = DIR[e.dir],
        [u, v] = DIR[e.out];
      markers +=
        path(`M${a - c * 18} ${b - r * 18}Q${a} ${b} ${a + v * 18} ${b + u * 18}`, 'none', '#f88f16', 6) +
        group(a + v * 18, b + u * 18, 0.7, arrowShape, (Math.atan2(u, v) * 180) / Math.PI);
    }
    if (e.type === 'relayClack') {
      markers += group(
        a,
        b,
        1,
        oval(0, 0, size * 0.5, size * 0.5, '#ffae3133', edge('#ffb400', 3)) +
          group(12, -12, 0.76, prop('B')),
      );
    }
    if (e.type === 'haystackNudge') {
      const [u, v] = point(e.to);
      markers += group(
        (a + u) / 2,
        (b + v) / 2,
        1.4,
        arrowShape,
        (Math.atan2(v - b, u - a) * 180) / Math.PI,
      );
      [x, y] = point(e.rest);
    }
    if (e.type === 'pairBoop' || e.type === 'victoryHug') end = e.type;
  }
  const win = end === 'victoryHug',
    pair = end === 'pairBoop';
  const ring =
    oval(
      0,
      0,
      size * (win ? 0.68 : 0.49),
      size * (win ? 0.68 : 0.49),
      'none',
      edge(win ? '#ffbe16' : pair ? '#ff4565' : '#de7e32', 3.5),
    ) +
    (pair
      ? group(11, -18, 1.03, heart(), -16) + group(24, -10, 0.75, heart(), 17)
      : win
        ? group(0, -29, 1.2, heart('#ffd137'))
        : oval(0, 0, 6, 6, '#ffbd50', edge('#fff', 2)));
  const [r, c] = DIR[ev[0].dir];
  return (
    ink +
    markers +
    group(x, y, 1, ring, 0, 'class="lock"') +
    group(
      origin[0] + c * size * 0.74,
      origin[1] + r * size * 0.74,
      hint ? 1.65 : 1.16,
      arrowShape,
      (Math.atan2(r, c) * 180) / Math.PI,
      'class="guide"',
    )
  );
}
