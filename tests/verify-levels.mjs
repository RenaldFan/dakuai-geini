import assert from 'node:assert/strict';
import { SeededRng } from '../src/engine/rng.js';
import { createBoardState, enumerateActions } from '../src/engine/board.js';
import { findMatches } from '../src/engine/match.js';
import { executeAction, previewAction } from '../src/engine/resolve.js';
import { findBestHint } from '../src/engine/hints.js';
import { executeShareHalf, getShareSources, getShareTargets } from '../src/engine/tools.js';
import { CAMPAIGN_LEVELS as campaign } from '../src/levels/campaign.js';
import { PUZZLE_LEVELS as puzzles } from '../src/levels/puzzles.js';
import { createDailyLevel } from '../src/levels/daily.js';
import { actionLabel } from '../src/engine/constants.js';

function check(b) {
  assert.equal(b.rings, 3);
  assert.ok([8, 10].includes(b.sectors));
  assert.equal(b.cells.length, 3 * b.sectors);
  assert.equal(findMatches(b).length, 0);
  assert.equal(new Set(b.cells.map((c) => c.piece.id)).size, b.cells.length);
  assert.ok(b.cells.every((c) => c.piece.color === null || b.colors.includes(c.piece.color)));
  if (b.status === 'playing')
    assert.ok(enumerateActions(b, 1).length, '不可恢复死局 ' + b.levelId + ' seed ' + b.seed);
}
function structure(l) {
  const b = createBoardState(l);
  check(b);
  if (b.mode === 'campaign') {
    assert.equal(b.sectors, 8);
    assert.equal(l.colors.length, l.id <= 10 ? 4 : 5);
    assert.ok(enumerateActions(b).length >= 2);
  }
  for (const d of [1, 2, 3]) assert.ok([0, 2].includes(b.cells.filter((c) => c.dish === d).length));
  for (const g of l.goals) {
    if (['sugar', 'leaf', 'lock'].includes(g.type))
      assert.equal(b.cells.filter((c) => c[g.type]).length, g.target);
    if (g.type === 'carrot') assert.equal(b.cells.filter((c) => c.piece.kind === 'carrot').length, g.target);
    if (g.type === 'color') assert.ok(l.colors.includes(g.color));
  }
  if (l.guide?.type === 'share') assert.ok(getShareTargets(b, l.guide.from).includes(l.guide.to));
  else if (l.guide) assert.ok(previewAction(b, l.guide));
}
const days = Array.from({ length: 365 }, (_, k) =>
  createDailyLevel(new Date(Date.UTC(2027, 0, k + 1)).toISOString().slice(0, 10))
);
assert.equal(campaign.length, 20);
assert.equal(puzzles.length, 6);
assert.equal(new Set(days.map((d) => d.sectors)).size, 2);
for (const l of [...campaign, ...puzzles, ...days]) structure(l);
console.log('结构通过，主线20关、谜题6关、每日365天 (8/10瓣)');

function play(b, a) {
  const res = a.type === 'share' ? executeShareHalf(b, a.from, a.to) : executeAction(b, a, { record: false });
  assert.ok(res.ok);
  return res.state;
}
function search(b, path, wins) {
  if (b.status === 'won') {
    wins.push(path);
    return;
  }
  if (b.status !== 'playing') return;
  for (const a of enumerateActions(b)) search(play(b, a), [...path, a], wins);
  for (const from of getShareSources(b))
    for (const to of getShareTargets(b, from)) {
      const a = { type: 'share', from, to };
      search(play(b, a), [...path, a], wins);
    }
}
for (const l of puzzles) {
  const b = createBoardState(l),
    wins = [];
  search(b, [], wins);
  assert.ok(wins.length, l.id + '无解');
  assert.equal(Math.min(...wins.map((p) => p.filter((a) => a.type !== 'share').length)), l.moves);
  if (l.guide)
    assert.ok(
      wins.some((p) =>
        Object.keys(l.guide).every((k) =>
          k === 'delta' ? (l.guide.delta + b.sectors) % b.sectors === p[0].delta : l.guide[k] === p[0][k]
        )
      )
    );
  console.log(l.id, l.name, wins.length + '条有向解', wins[0].map((a) => actionLabel(b, a)).join(' → '));
}

const runs = Number(process.env.SIM_RUNS || 1000);
assert.ok(Number.isInteger(runs) && runs > 0);
let turns = 0,
  recoveries = 0,
  fixes = 0,
  waves = 0;
const totals = [0, 0, 0],
  last = [0, 0, 0];
function simulate(level, seed, policy, guide = false) {
  let b = createBoardState(level, seed);
  const rng = new SeededRng(seed ^ 0x51f254),
    path = [];
  if (guide && level.guide) {
    const a = level.guide;
    path.push(a);
    b = play(b, a);
    if (a.type === 'share') {
      const m = { ...a, type: 'combo' };
      path.push(m);
      b = play(b, m);
    }
  }
  while (b.status === 'playing') {
    let a;
    if (policy === 2) a = findBestHint(b);
    else {
      const acts = enumerateActions(b);
      if (policy === 0) a = rng.pick(acts);
      else {
        let max = -1;
        for (const x of acts) {
          const v = previewAction(b, x).cleared.length;
          if (v > max) {
            a = x;
            max = v;
          }
        }
      }
    }
    assert.ok(a, '无动作 ' + level.id + ' seed ' + seed);
    const res = executeAction(b, a, { record: false });
    assert.ok(res.ok);
    if (!guide) {
      ++turns;
      waves += res.maxComboThisTurn;
      if (res.recovery) {
        recoveries++;
        if (res.recovery !== 'shuffle') fixes++;
      }
    }
    b = res.state;
    check(b);
    if (guide) path.push(a);
  }
  return { won: b.status === 'won', path };
}
console.log('默认路径（含教学），压力测试各策略同种子，不用道具或续步');
for (const l of campaign) {
  const proof = simulate(l, l.seed, 2, true);
  let replay = createBoardState(l);
  for (const a of proof.path) replay = play(replay, a);
  assert.equal(replay.status, 'won', '默认路径失败 ' + l.id);
  console.log(l.id, l.name, proof.path.map((a) => actionLabel(replay, a)).join(' → '));
}
console.log('每关每档', runs, '局，依次为随机 / 最大首消 / 目标策略胜局数');
for (const l of campaign) {
  const wins = [0, 0, 0];
  for (let k = 0; k < runs; k++) {
    const seed = (l.seed + k * 7919) >>> 0;
    for (let p = 0; p < 3; p++)
      if (simulate(l, seed, p).won) {
        wins[p]++;
        totals[p]++;
        if (l.id > 10) last[p]++;
      }
  }
  assert.ok(wins[2] > 0);
  console.log(l.id, ...wins);
}
console.log({
  runs,
  games: runs * 60,
  turns,
  waves,
  meanWaves: waves / turns,
  recoveries,
  fixes,
  unrecoverable: 0,
  totals,
  last,
});
assert.ok(last[2] > last[0] && last[2] > last[1], '后十关的目标策略应优于随机和贪心');
assert.ok(totals[2] > totals[1] && totals[2] > totals[0]);
if (runs >= 1000) {
  assert.ok((last[2] - last[1]) / (10 * runs) >= 0.15, '后十关目标策略至少领先最大首消 15 个百分点');
  assert.ok(recoveries / (60 * runs) < 0.01, '自动洗牌次数过高');
}
console.log('全部关卡验证通过');
