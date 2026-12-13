import { createState, simulateMove, playRoute } from '../engine/sim.js';
import { ENDINGS } from '../levels/campaign.js';
export const PRIMARY_KEY = 'piggy_glide_v4';
export const BACKUP_KEY = PRIMARY_KEY + '_backup';
export function stars(steps, par) {
  return steps <= par ? 3 : steps <= par + 4 ? 2 : 1;
}

function checksum(body) {
  let h = 2166136261;
  for (let i = 0; i < body.length; i++) h = Math.imul(h ^ body.charCodeAt(i), 16777619);
  return h >>> 0;
}
function decode(raw) {
  try {
    const { body, sum } = JSON.parse(raw);
    if (checksum(body) !== sum) return;
    const d = JSON.parse(body);
    if (d.version === 4 && d.runs && d.best && Array.isArray(d.cards)) return d;
  } catch {}
}
export class SaveStore {
  constructor(storage) {
    try {
      this.storage = storage || window.localStorage;
    } catch {}
    let latest;
    for (const key of [PRIMARY_KEY, BACKUP_KEY]) {
      try {
        const saved = decode(this.storage.getItem(key));
        if (saved && (!latest || saved.rev > latest.rev)) latest = saved;
      } catch {}
    }
    this.data = latest || {
      version: 4,
      rev: 0,
      active: null,
      last: 1,
      muted: false,
      best: {},
      cards: [],
      runs: {},
    };
  }
  persist() {
    this.data.rev++;
    const body = JSON.stringify(this.data);
    const record = JSON.stringify({ body, sum: checksum(body) });
    let written = 0;
    for (const key of [PRIMARY_KEY, BACKUP_KEY]) {
      try {
        this.storage.setItem(key, record);
        written++;
      } catch {}
    }
    this.limited = written === 0;
  }
  home() {
    this.data.active = null;
    this.persist();
  }
  open(level) {
    const d = this.data;
    this.level = level;
    if (typeof level.id === 'number') d.last = level.id;
    d.active = level.id;
    this.route = d.runs[level.id] ||= [];
    try {
      this.history = playRoute(createState(level), this.route);
    } catch {
      this.history = [createState(level)];
      this.route = d.runs[level.id] = [];
    }
    this.persist();
  }
  get state() {
    return this.history.at(-1);
  }
  move(id, dir) {
    const result = simulateMove(this.state, id, dir);
    if (!result.moved) return result;
    this.route.push([id, dir]);
    this.history.push(result.state);
    if (result.state.huggedBunny) {
      const { id } = this.level,
        d = this.data;
      d.best[id] = Math.min(d.best[id] || Infinity, this.route.length);
      const card = typeof id === 'string' ? 4 : ENDINGS.indexOf(id);
      if (card >= 0 && !d.cards.includes(card)) {
        d.cards.push(card);
        result.newCard = card;
      }
    }
    this.persist();
    return result;
  }
  undo(to = this.route.length - 1) {
    if (to < 0 || to > this.route.length) return;
    this.route.length = to;
    this.history.length = to + 1;
    this.persist();
  }
  reset() {
    this.undo(0);
  }
}
