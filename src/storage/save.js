import { hashStringToSeed } from '../engine/rng.js';
import { deal } from '../engine/board.js';
import { pick, gold } from '../engine/resolve.js';
import { useTool } from '../engine/tools.js';
import { CAMPAIGN } from '../levels/campaign.js';
import { daily } from '../levels/daily.js';

export const PRIMARY_KEY = 'zhu_le_ge_zhu_v3',
  BACKUP_KEY = PRIMARY_KEY + '_bak';
const preferences = ['sfx', 'bgm', 'reducedMotion'];
const dateKey = (k) =>
  /^\d{4}-\d\d-\d\d$/.test(k) &&
  Number.isFinite(Date.parse(k)) &&
  new Date(k).toISOString().slice(0, 10) === k;
const stamp = (n) => Number.isInteger(n) && n >= 1 && n <= 3;
const checksum = (s) => hashStringToSeed(s).toString(36).toUpperCase();
export function levelFor(id) {
  if (Number.isInteger(id)) return CAMPAIGN[id - 1];
  if (typeof id === 'string' && dateKey(id)) return daily(id);
}
export const modeOf = (id) => (typeof id === 'number' ? 'campaign' : 'daily');
export function recordFor(level, seed = level.seed) {
  return { id: level.id, seed, actions: [], vision: 0 };
}
// Persist inputs instead of mutable coordinates. Replaying also validates every transition.
export function replay(rec) {
  const l = levelFor(rec.id);
  if (
    !l ||
    rec.seed >>> 0 !== rec.seed ||
    (typeof rec.id === 'string' && rec.seed !== l.seed) ||
    !Array.isArray(rec.actions) ||
    rec.actions.length > l.total + 12 ||
    !Number.isSafeInteger(rec.vision) ||
    rec.vision < 0
  )
    throw Error('记录损坏');
  const { board: b } = deal(l, rec.seed);
  for (const a of rec.actions) {
    const e = Number.isInteger(a) ? pick(b, a, 0) : typeof a === 'string' && useTool(b, a);
    if (!e) throw Error('无效操作');
  }
  b.vision = b.vision ? Math.min(Date.now() + 4000, rec.vision) : 0;
  return b;
}
function freshSave() {
  return {
    version: 3,
    revision: 0,
    medals: {},
    calendar: {},
    settings: { sfx: true, bgm: false, reducedMotion: false },
    active: null,
    campaign: null,
    daily: null,
  };
}
function validMap(map, validKey) {
  return (
    map &&
    typeof map === 'object' &&
    !Array.isArray(map) &&
    Object.entries(map).every(([key, v]) => validKey(key) && stamp(v))
  );
}
function validateSave(d) {
  if (
    d?.version !== 3 ||
    !Number.isSafeInteger(d.revision) ||
    d.revision < 0 ||
    !preferences.every((k) => typeof d.settings?.[k] === 'boolean') ||
    !validMap(d.medals, (k) => /^([1-9]|1[0-2])$/.test(k)) ||
    !validMap(d.calendar, dateKey) ||
    !(d.active === null || (['campaign', 'daily'].includes(d.active) && d[d.active]))
  )
    return false;
  return ['campaign', 'daily'].every((m) => d[m] === null || (modeOf(d[m].id) === m && replay(d[m])));
}
export class SaveStore {
  constructor(storage) {
    try {
      this.storage = storage ?? window.localStorage;
    } catch {}
    const copies = [PRIMARY_KEY, BACKUP_KEY].map((key) => {
      try {
        const { body, hash } = this.read(key);
        if (checksum(body) !== hash) return null;
        const d = JSON.parse(body);
        return validateSave(d) ? d : null;
      } catch {
        return null;
      }
    });
    this.data = copies.filter(Boolean).sort((a, b) => b.revision - a.revision)[0] || freshSave();
    if (!copies.some(Boolean)) {
      for (const key of [
        'dakuai_geini_save_v1_bak',
        'dakuai_geini_save_v1',
        'dakuai_piggy_save_v2_bak',
        'dakuai_piggy_save_v2',
      ]) {
        const old = this.read(key)?.settings;
        for (const k of preferences) if (typeof old?.[k] === 'boolean') this.data.settings[k] = old[k];
      }
    }
    this.persist();
  }
  read(key) {
    try {
      return JSON.parse(this.storage.getItem(key));
    } catch {
      return null;
    }
  }
  persist() {
    this.data.revision++;
    const body = JSON.stringify(this.data);
    const encoded = JSON.stringify({ body, hash: checksum(body) });
    let writes = 0;
    for (const k of [PRIMARY_KEY, BACKUP_KEY]) {
      try {
        this.storage.setItem(k, encoded);
        writes++;
      } catch {}
    }
    this.memoryFallback = !writes;
    return writes === 2;
  }
  commit(b, action) {
    const d = this.data,
      m = modeOf(b.level);
    if (action === undefined) d[m] = recordFor(levelFor(b.level), b.seed);
    else d[m].actions.push(action);
    d[m].vision = b.vision;
    d.active = m;
    if (b.status === 'won') {
      const marks = m === 'daily' ? d.calendar : d.medals;
      marks[b.level] = (marks[b.level] || 0) | (gold(b) ? 2 : 1);
    }
    this.persist();
  }
  exportProgressCode() {
    const d = this.data;
    const levels = CAMPAIGN.map((l) => d.medals[l.id] || 0).join('');
    const days = Object.keys(d.calendar)
      .sort()
      .map((k) => k.replaceAll('-', '') + d.calendar[k])
      .join('');
    const body = 'PZ3-' + levels + '-' + days;
    return body + '-' + checksum(body);
  }
  importProgressCode(raw) {
    const m = /^(PZ3-([0123]{12})-((?:\d{8}[123])*))-([A-Z0-9]+)$/.exec(String(raw).trim().toUpperCase());
    if (!m || checksum(m[1]) !== m[4]) return false;
    const days = {};
    for (const [, yyyy, mm, dd, v] of m[3].matchAll(/(\d{4})(\d\d)(\d\d)([123])/g)) {
      const k = [yyyy, mm, dd].join('-');
      if (!dateKey(k)) return false;
      days[k] = +v;
    }
    const d = this.data;
    for (const [k, v] of Object.entries(days)) d.calendar[k] = (d.calendar[k] || 0) | v;
    [...m[2]].forEach((v, i) => {
      if (+v) d.medals[i + 1] = (d.medals[i + 1] || 0) | +v;
    });
    this.persist();
    return true;
  }
}
