import assert from 'node:assert/strict';
import { CAMPAIGN } from '../src/levels/campaign.js';
import { daily } from '../src/levels/daily.js';
import { createState, simulateMove, DIR } from '../src/engine/sim.js';
import { solve } from '../src/engine/solver.js';

function certify(level) {
  let s = createState(level);
  assert(s.pairsRemaining >= (typeof level.id === 'string' ? 5 : 3) && s.pairsRemaining <= 9);
  assert(
    level.map.length >= 7 &&
      level.map.length <= 9 &&
      level.map.every((row) => row.length === level.map.length),
  );
  assert(level.map.some((row) => row.includes('#')));
  const proof = solve(s, { limit: 500000 });
  assert.equal(proof.status, 'solved', level.name);
  assert.equal(proof.route.length, level.par, level.name);
  const turns = [];
  for (const [id, d] of proof.route) {
    const m = simulateMove(s, id, d);
    assert(m.moved && s.pairsRemaining - m.state.pairsRemaining <= 1);
    for (const p of m.state.pigs) assert(!'#/\\12L'.includes(m.state.grid[p.r][p.c]));
    turns.push(m.events);
    s = m.state;
  }
  assert(s.huggedBunny && s.pairsRemaining === 0);
  return turns;
}

// At every state with a direct hit, the blind bot takes the first such move.
// When none exists, grant it the BEST possible setup move. The stronger variant
// even lets it choose the best direct hit. Exhaust all branches up to par.
function greedy(level, anyHit) {
  let prev, first;
  const result = solve(createState(level), {
    maxDepth: level.par,
    limit: 500000,
    accept: (s, m, p, d) => {
      if (s !== prev) {
        prev = s;
        first = null;
        outer: for (const pig of s.pigs)
          for (const dir of Object.keys(DIR)) {
            if (simulateMove(s, pig.id, dir, false).state.pairsRemaining < s.pairsRemaining) {
              first = pig.id + dir;
              break outer;
            }
          }
      }
      if (!first) return true;
      return anyHit ? m.state.pairsRemaining < s.pairsRemaining : p.id + d === first;
    },
  });
  assert.notEqual(result.status, 'unknown');
  return result.status !== 'solved';
}
assert.equal(CAMPAIGN.length, 18);
let failures = 0,
  strong = 0;
for (const level of CAMPAIGN) {
  const turns = certify(level);
  const has = (t) => turns.flat().some((e) => e.type === t);
  const n = level.id;
  if (n > 1) assert(level.par >= CAMPAIGN[n - 2].par);
  if (n === 2) assert(!turns[0].some((e) => e.type === 'pairBoop'));
  if (n === 3) assert(turns.flat().some((e) => e.target === 'hero'));
  if (n === 5 || n === 9 || n === 16) assert(has('boing'));
  if (n === 6 || n === 16) assert(has('haystackNudge'));
  if (n === 7) assert(turns.some((v) => v.filter((e) => e.type === 'boing').length >= 2));
  if (n === 8)
    assert.equal(
      new Set(
        turns
          .flat()
          .filter((e) => e.type === 'haystackNudge')
          .map((e) => e.target),
      ).size,
      2,
    );
  if ([10, 12, 14, 17, 18].includes(n)) assert(has('burrow'));
  if ([11, 13, 14, 17, 18].includes(n)) assert(has('relayClack'));
  if (n === 12) assert(has('honey'));
  if (n === 13) assert(turns.some((v) => v.filter((e) => e.type === 'relayClack').length >= 2));
  if (n >= 15) assert(has('bloom'));
  if (n === 18) assert(turns.at(-1).some((e) => e.type === 'burrow' || e.type === 'boing'));
  const blind = n > 1 && greedy(level, false),
    all = n > 1 && greedy(level, true);
  if (blind) failures++;
  if (all) strong++;
  console.log(
    'L' + n,
    level.name,
    'par',
    level.par,
    n === 1 ? '教学' : blind ? '盲消失败' : '盲消达标',
    all ? '所有直消次序均失败' : '',
  );
}
console.log('主线 18/18，盲消失败', failures + '/17，任意直消次序均失败', strong + '/17');
assert(failures >= 14 && strong >= 14);
const seen = new Set();
const start = Date.UTC(2026, 0, 1);
for (let i = 0; i < 390; i++) {
  const date = new Date(start + 86400000 * i).toISOString().slice(0, 10);
  const level = daily(date);
  assert(level.par >= 8);
  certify(level);
  const names = new Map();
  const shape = level.map.join('').replace(/[a-j]/g, (c) => {
    if (!names.has(c)) names.set(c, String.fromCharCode(97 + names.size));
    return names.get(c);
  });
  assert(!seen.has(shape), date);
  seen.add(shape);
  if (i === 364) console.log('每日奇遇 2026 全年 365/365');
}
console.log('完整轮换 390/390，忽略换装仍互不重复');
