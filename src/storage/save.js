import { hashStringToSeed } from '../engine/rng.js';
import { findMatches } from '../engine/match.js';
import { enumerateActions } from '../engine/board.js';
import { CAMPAIGN_LEVELS } from '../levels/campaign.js';
import { PUZZLE_LEVELS } from '../levels/puzzles.js';
import { createDailyLevel, createZenLevel } from '../levels/daily.js';

export const PRIMARY_KEY = 'dakuai_piggy_save_v2',
  BACKUP_KEY = PRIMARY_KEY + '_bak';
const legacyKey = 'dakuai_geini_save_v1';
const natural = (x, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(x) && x >= 0 && x <= max;
const flags = ['sfx', 'bgm', 'reducedMotion'];
const isRecord = (x) => x && typeof x === 'object' && !Array.isArray(x);

export function levelFor(b) {
  if (b?.mode === 'campaign') return CAMPAIGN_LEVELS.find((l) => l.id === b.levelId);
  if (b?.mode === 'puzzle') return PUZZLE_LEVELS.find((l) => l.id === b.levelId);
  if (b?.mode === 'zen' && b.levelId === 'zen') return createZenLevel(b.seed);
  if (b?.mode === 'daily' && /^daily-\d{4}-\d{2}-\d{2}$/.test(b.levelId))
    return createDailyLevel(b.levelId.slice(6));
  return null;
}
export function validateBoardSnapshot(b) {
  const l = levelFor(b);
  if (
    !l ||
    b.rings !== 3 ||
    b.sectors !== l.sectors ||
    ![8, 10].includes(b.sectors) ||
    !Array.isArray(b.cells) ||
    b.cells.length !== 3 * b.sectors ||
    !natural(b.seed, 0xffffffff) ||
    !natural(b.rngState, 0xffffffff) ||
    !natural(b.nextPieceId) ||
    !natural(b.score) ||
    !natural(b.maxCombo) ||
    !natural(b.turnsPlayed) ||
    !natural(b.bonusMovesGranted) ||
    !natural(b.movesLeft) ||
    b.initialMoves !== l.moves ||
    !isRecord(b.tools) ||
    !['share', 'chopsticks', 'fan'].every((k) => natural(b.tools[k], l.tools?.[k] ?? 1)) ||
    !['won', 'lost', 'playing'].includes(b.status) ||
    JSON.stringify(b.colors) !== JSON.stringify(l.colors) ||
    !Array.isArray(b.goals) ||
    b.goals.length !== l.goals.length
  )
    return false;
  if (b.mode !== 'zen' && b.movesLeft !== b.initialMoves + b.bonusMovesGranted - b.turnsPlayed) return false;
  if (b.mode !== 'campaign' && b.bonusMovesGranted !== 0) return false;
  if (b.mode === 'daily' && (b.seed !== l.seed || !Number.isFinite(Date.parse(l.dateKey)))) return false;
  if (b.mode === 'zen' && (b.status !== 'playing' || b.movesLeft !== 0)) return false;
  if (
    !b.goals.every(
      (g, i) =>
        g &&
        g.type === l.goals[i].type &&
        g.special === l.goals[i].special &&
        g.color === l.goals[i].color &&
        g.target === l.goals[i].target &&
        natural(g.current, g.target)
    )
  )
    return false;
  const won = b.mode !== 'zen' && b.goals.every((g) => g.current === g.target);
  if (b.status !== (won ? 'won' : b.mode !== 'zen' && !b.movesLeft ? 'lost' : 'playing')) return false;
  const ids = new Set();
  for (const [i, c] of b.cells.entries()) {
    if (!c || !natural(c.leaf, 2) || !natural(c.lock, 1) || !natural(c.dish, 3) || !natural(c.sugar, 2))
      return false;
    if (
      c.dish !== (l.dishes || []).findIndex((pair) => pair.includes(i)) + 1 ||
      (c.lock && !l.locks?.includes(i)) ||
      c.leaf > (l.leaves?.find((v) => v[0] === i)?.[1] || 0)
    )
      return false;
    const p = c.piece;
    if (!p || !natural(p.id, b.nextPieceId - 1) || !p.id || ids.has(p.id)) return false;
    ids.add(p.id);
    if (p.kind === 'carrot') {
      if (p.special !== null || p.color !== null || i < b.sectors || c.sugar) return false;
    } else if (
      p.kind !== 'pig' ||
      ![null, 'wind', 'bomb', 'fly', 'king'].includes(p.special) ||
      (p.special === 'king' ? p.color !== null : !b.colors.includes(p.color)) ||
      (p.special && c.sugar)
    )
      return false;
  }
  for (const type of ['lock', 'sugar', 'leaf', 'carrot']) {
    const goal = b.goals.find((g) => g.type === type);
    const left = b.cells.filter((c) => (type === 'carrot' ? c.piece.kind === 'carrot' : c[type] > 0)).length;
    if (goal && left !== goal.target - goal.current) return false;
    if (!goal && type === 'carrot' && left) return false;
    if (type === 'sugar' && left > (l.sugars?.length || 0)) return false;
  }
  return findMatches(b).length === 0 && (b.status !== 'playing' || enumerateActions(b, 1).length > 0);
}
export function createDefaultSave() {
  return {
    version: 2,
    highestUnlocked: 1,
    stars: {},
    unlockedItems: [],
    puzzlesSolved: [],
    dailyBest: {},
    zenBest: 0,
    finaleSeen: false,
    welcomeSeen: false,
    settings: { sfx: true, bgm: false, reducedMotion: false },
    activeSession: null,
  };
}
function validSave(s) {
  return (
    s?.version === 2 &&
    natural(s.highestUnlocked, 20) &&
    s.highestUnlocked > 0 &&
    isRecord(s.stars) &&
    Object.entries(s.stars).every(([k, v]) => natural(+k, 20) && +k > 0 && natural(v, 3) && v > 0) &&
    Array.isArray(s.unlockedItems) &&
    s.unlockedItems.every((x) => natural(x, 20) && x > 0) &&
    Array.isArray(s.puzzlesSolved) &&
    s.puzzlesSolved.every((id) => /^p[1-6]$/.test(id)) &&
    isRecord(s.dailyBest) &&
    Object.values(s.dailyBest).every((v) => natural(v?.movesLeft) && natural(v?.score)) &&
    natural(s.zenBest) &&
    typeof s.finaleSeen === 'boolean' &&
    typeof s.welcomeSeen === 'boolean' &&
    flags.every((k) => typeof s.settings?.[k] === 'boolean')
  );
}
function safeSession(s) {
  try {
    return s === null || (!!s && validateBoardSnapshot(s.boardState));
  } catch {
    return false;
  }
}
export class SaveStore {
  constructor(storage) {
    this.memoryFallback = false;
    try {
      this.storage = storage ?? window.localStorage;
    } catch {
      this.memoryFallback = true;
    }
    this.data = this.load();
  }
  read(key) {
    try {
      return JSON.parse(this.storage?.getItem(key) || 'null');
    } catch {
      return null;
    }
  }
  load() {
    const primary = this.read(PRIMARY_KEY),
      backup = this.read(BACKUP_KEY);
    const data = validSave(primary) ? primary : validSave(backup) ? backup : null;
    if (data) {
      if (!safeSession(data.activeSession))
        data.activeSession =
          validSave(backup) && safeSession(backup.activeSession) ? backup.activeSession : null;
      return data;
    }
    const fresh = createDefaultSave();
    for (const k of flags)
      for (const key of [legacyKey, legacyKey + '_bak']) {
        const v = this.read(key)?.settings?.[k];
        if (typeof v === 'boolean') {
          fresh.settings[k] = v;
          break;
        }
      }
    return fresh;
  }
  persist() {
    try {
      const prev = this.read(PRIMARY_KEY);
      const encoded = JSON.stringify(this.data);
      if (validSave(prev) && safeSession(prev.activeSession))
        this.storage.setItem(BACKUP_KEY, JSON.stringify(prev));
      else if (!validSave(this.read(BACKUP_KEY))) this.storage.setItem(BACKUP_KEY, encoded);
      this.storage.setItem(PRIMARY_KEY, encoded);
      this.memoryFallback = false;
      return true;
    } catch {
      this.memoryFallback = true;
      return false;
    }
  }
  commit(b, stars = 0) {
    const d = this.data;
    d.activeSession = { boardState: b };
    if (b.mode === 'zen') d.zenBest = Math.max(b.score, d.zenBest);
    if (b.status === 'won') {
      if (b.mode === 'campaign') {
        d.stars[b.levelId] = Math.max(stars, d.stars[b.levelId] || 0);
        if (!d.unlockedItems.includes(b.levelId)) d.unlockedItems.push(b.levelId);
        d.highestUnlocked = Math.max(d.highestUnlocked, Math.min(20, b.levelId + 1));
      } else if (b.mode === 'puzzle' && !d.puzzlesSolved.includes(b.levelId)) d.puzzlesSolved.push(b.levelId);
      else if (b.mode === 'daily') {
        const date = b.levelId.slice(6),
          old = d.dailyBest[date];
        if (!old || b.movesLeft > old.movesLeft || (b.movesLeft === old.movesLeft && b.score > old.score))
          d.dailyBest[date] = { movesLeft: b.movesLeft, score: b.score };
      }
    }
    return this.persist();
  }
  exportProgressCode() {
    const d = this.data,
      marks = CAMPAIGN_LEVELS.map((l) => d.stars[l.id] || 0).join('');
    const solved = PUZZLE_LEVELS.map((l) => Number(d.puzzlesSolved.includes(l.id))).join('');
    const body = `PZ2-${marks}-${solved}-${Number(d.finaleSeen)}`;
    return body + '-' + hashStringToSeed(body).toString(36).toUpperCase();
  }
  importProgressCode(raw) {
    const code = String(raw).trim().toUpperCase();
    const m = /^(PZ2-([0-3]{20})-([01]{6})-([01]))-([A-Z0-9]+)$/.exec(code);
    if (!m || hashStringToSeed(m[1]).toString(36).toUpperCase() !== m[5]) return false;
    const d = this.data;
    [...m[2]].forEach((v, k) => {
      if (+v) {
        d.stars[k + 1] = Math.max(+v, d.stars[k + 1] || 0);
        if (!d.unlockedItems.includes(k + 1)) d.unlockedItems.push(k + 1);
        d.highestUnlocked = Math.max(d.highestUnlocked, Math.min(20, k + 2));
      }
    });
    [...m[3]].forEach((v, k) => {
      if (+v && !d.puzzlesSolved.includes('p' + (k + 1))) d.puzzlesSolved.push('p' + (k + 1));
    });
    if (+m[4]) d.finaleSeen = true;
    this.persist();
    return true;
  }
}
