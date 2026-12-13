/**
 * 双备份本地存档系统（适配微信内置浏览器切后台恢复、棋盘快照严格校验、受限环境降级与进度码导入导出）。
 */

const PRIMARY_KEY = 'dakuai_geini_save_v1';
const BACKUP_KEY = 'dakuai_geini_save_v1_bak';
const SAVE_VERSION = 1;

export function createDefaultSave() {
  return {
    version: SAVE_VERSION,
    highestUnlocked: 1,
    stars: {},
    unlockedItems: [],
    failStreaks: {},
    puzzlesSolved: [],
    dailyBest: {},
    zenStats: { totalCleared: 0, bestCombo: 0, themeChapter: 1 },
    finaleSeen: false,
    tutorialSeen: {},
    settings: {
      sfx: true,
      bgm: false,
      reducedMotion: false,
    },
    activeSession: null,
  };
}

export function validateBoardSnapshot(bs) {
  if (!bs || typeof bs !== 'object') return false;
  if (!Number.isInteger(bs.rows) || !Number.isInteger(bs.cols)) return false;
  if (bs.rows < 4 || bs.rows > 10 || bs.cols < 4 || bs.cols > 10) return false;
  if (!Array.isArray(bs.colors) || bs.colors.length === 0) return false;
  if (!Array.isArray(bs.goals)) return false;
  if (typeof bs.movesLeft !== 'number' || typeof bs.initialMoves !== 'number') return false;
  if (typeof bs.rngState !== 'number' || typeof bs.nextPieceId !== 'number') return false;
  if (!bs.tools || typeof bs.tools !== 'object') return false;
  if (bs.status !== 'playing' && bs.status !== 'won' && bs.status !== 'lost') return false;
  if (!Array.isArray(bs.grid) || bs.grid.length !== bs.rows) return false;

  for (let r = 0; r < bs.rows; r++) {
    const row = bs.grid[r];
    if (!Array.isArray(row) || row.length !== bs.cols) return false;
    for (let c = 0; c < bs.cols; c++) {
      const cell = row[c];
      if (!cell || typeof cell !== 'object' || typeof cell.active !== 'boolean') return false;
      if (cell.piece !== null && (typeof cell.piece !== 'object' || typeof cell.piece.id !== 'number')) {
        return false;
      }
    }
  }
  return true;
}

export function validateActiveSession(session) {
  if (session === null || session === undefined) return true;
  if (typeof session !== 'object') return false;
  if (!['campaign', 'puzzle', 'daily', 'zen'].includes(session.mode)) return false;
  return validateBoardSnapshot(session.boardState);
}

function isValidSaveShape(obj) {
  return (
    Boolean(obj) &&
    typeof obj === 'object' &&
    typeof obj.highestUnlocked === 'number' &&
    obj.highestUnlocked >= 1 &&
    obj.highestUnlocked <= 21 &&
    Boolean(obj.stars) &&
    typeof obj.stars === 'object' &&
    Array.isArray(obj.unlockedItems)
  );
}

function mergeWithDefaults(raw) {
  const def = createDefaultSave();
  return {
    ...def,
    ...raw,
    version: SAVE_VERSION,
    stars: { ...def.stars, ...(raw.stars || {}) },
    unlockedItems: Array.isArray(raw.unlockedItems) ? [...new Set(raw.unlockedItems)] : [],
    failStreaks: { ...def.failStreaks, ...(raw.failStreaks || {}) },
    puzzlesSolved: Array.isArray(raw.puzzlesSolved) ? [...new Set(raw.puzzlesSolved)] : [],
    dailyBest: { ...def.dailyBest, ...(raw.dailyBest || {}) },
    zenStats: { ...def.zenStats, ...(raw.zenStats || {}) },
    tutorialSeen: { ...def.tutorialSeen, ...(raw.tutorialSeen || {}) },
    settings: { ...def.settings, ...(raw.settings || {}) },
    activeSession: validateActiveSession(raw.activeSession) ? raw.activeSession : null,
  };
}

export class SaveStore {
  constructor() {
    this.memoryFallback = false;
    this.data = this.load();
  }

  _readParsed(key) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return isValidSaveShape(parsed) ? parsed : null;
    } catch {
      this.memoryFallback = true;
      return null;
    }
  }

  load() {
    const primary = this._readParsed(PRIMARY_KEY);
    const backup = this._readParsed(BACKUP_KEY);

    if (primary) {
      const merged = mergeWithDefaults(primary);
      // 若主档的外层正常但进行中棋盘损坏，优先用备份中健康的进行中棋盘补救，绝不覆盖主档星级
      if (primary.activeSession && !merged.activeSession && backup && validateActiveSession(backup.activeSession)) {
        merged.activeSession = backup.activeSession;
      }
      return merged;
    }
    if (backup) {
      return mergeWithDefaults(backup);
    }
    return createDefaultSave();
  }

  persist() {
    const serialized = JSON.stringify(this.data);
    try {
      // 仅当旧主存档通过结构校验时才转存为备份，避免把已损坏主档覆盖进健康备份
      const prevRaw = window.localStorage.getItem(PRIMARY_KEY);
      if (prevRaw) {
        try {
          const prevParsed = JSON.parse(prevRaw);
          if (isValidSaveShape(prevParsed) && validateActiveSession(prevParsed.activeSession)) {
            window.localStorage.setItem(BACKUP_KEY, prevRaw);
          }
        } catch {
          // 跳过已损坏的旧主存档，保留原有健康备份
        }
      }
      window.localStorage.setItem(PRIMARY_KEY, serialized);
      this.memoryFallback = false;
      return true;
    } catch {
      this.memoryFallback = true;
      return false;
    }
  }

  saveActiveSession(sessionSnapshot) {
    if (!validateActiveSession(sessionSnapshot)) return;
    this.data.activeSession = sessionSnapshot;
    this.persist();
  }

  clearActiveSession() {
    if (this.data.activeSession !== null) {
      this.data.activeSession = null;
      this.persist();
    }
  }

  recordCampaignWin(level, stars) {
    const prev = this.data.stars[level.id] || 0;
    if (stars > prev) this.data.stars[level.id] = stars;
    if (level.id + 1 > this.data.highestUnlocked) {
      this.data.highestUnlocked = Math.min(20, level.id + 1);
    }
    if (level.rewardItem?.id && !this.data.unlockedItems.includes(level.rewardItem.id)) {
      this.data.unlockedItems.push(level.rewardItem.id);
    }
    this.data.failStreaks[level.id] = 0;
    this.data.activeSession = null;
    this.persist();
  }

  recordCampaignFail(levelId) {
    this.data.failStreaks[levelId] = (this.data.failStreaks[levelId] || 0) + 1;
    this.data.activeSession = null;
    this.persist();
  }

  skipLevel(levelId) {
    if (levelId + 1 > this.data.highestUnlocked) {
      this.data.highestUnlocked = Math.min(20, levelId + 1);
    }
    this.data.activeSession = null;
    this.persist();
  }

  recordPuzzleSolved(puzzleId) {
    if (!this.data.puzzlesSolved.includes(puzzleId)) {
      this.data.puzzlesSolved.push(puzzleId);
    }
    this.data.activeSession = null;
    this.persist();
  }

  recordDailyBest(dateKey, { movesLeft, maxCombo, score }) {
    const prev = this.data.dailyBest[dateKey];
    if (!prev || movesLeft > prev.movesLeft || (movesLeft === prev.movesLeft && score > prev.score)) {
      this.data.dailyBest[dateKey] = { movesLeft, maxCombo, score };
    }
    this.data.activeSession = null;
    this.persist();
  }

  exportProgressCode() {
    const starStr = Array.from({ length: 20 }, (_, i) => String(this.data.stars[i + 1] || 0)).join('');
    let puzzleMask = 0;
    for (let i = 1; i <= 6; i++) {
      if (this.data.puzzlesSolved.includes(`p${i}`)) puzzleMask |= 1 << (i - 1);
    }
    return `DK1-${String(this.data.highestUnlocked).padStart(2, '0')}-${starStr}-${puzzleMask.toString(36).toUpperCase()}-${this.data.finaleSeen ? 1 : 0}`;
  }

  importProgressCode(code, campaignLevels) {
    const trimmed = String(code || '').trim().toUpperCase();
    const m = /^DK1-(\d{2})-([0-3]{20})-([0-9A-Z]+)-([01])$/.exec(trimmed);
    if (!m) return false;
    const highest = Math.max(1, Math.min(20, Number(m[1])));
    const starStr = m[2];
    const puzzleMask = parseInt(m[3], 36);
    const finale = m[4] === '1';

    this.data.highestUnlocked = Math.max(this.data.highestUnlocked, highest);
    for (let i = 0; i < 20; i++) {
      const s = Number(starStr[i]);
      const lvId = i + 1;
      if (s > (this.data.stars[lvId] || 0)) {
        this.data.stars[lvId] = s;
      }
      if (s > 0 && campaignLevels) {
        const lv = campaignLevels.find((l) => l.id === lvId);
        if (lv?.rewardItem?.id && !this.data.unlockedItems.includes(lv.rewardItem.id)) {
          this.data.unlockedItems.push(lv.rewardItem.id);
        }
      }
    }
    for (let i = 1; i <= 6; i++) {
      if (puzzleMask & (1 << (i - 1))) {
        if (!this.data.puzzlesSolved.includes(`p${i}`)) {
          this.data.puzzlesSolved.push(`p${i}`);
        }
      }
    }
    if (finale) this.data.finaleSeen = true;
    this.persist();
    return true;
  }
}
