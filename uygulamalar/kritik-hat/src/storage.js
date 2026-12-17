import { computeSchedule, STATUS } from './engine.js';
import { buildSampleState, STATE_VERSION, STORE_KEY } from './sample.js';

export function isValidState(value) {
  if (!value || typeof value !== 'object') return false;
  if (value.version !== STATE_VERSION) return false;
  const p = value.project;
  if (!p || typeof p.id !== 'string' || typeof p.startDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.startDate)) return false;
  if (!Array.isArray(value.tasks) || !Array.isArray(value.deps) || !Array.isArray(value.history)) return false;
  const ids = new Set();
  for (const t of value.tasks) {
    if (!t || typeof t.id !== 'string' || ids.has(t.id)) return false;
    if (typeof t.title !== 'string' || !t.title.trim()) return false;
    if (typeof t.owner !== 'string') return false;
    if (!Number.isInteger(t.duration) || t.duration < 1 || t.duration > 60) return false;
    if (!Object.values(STATUS).includes(t.status)) return false;
    if (!Number.isFinite(t.x) || !Number.isFinite(t.y)) return false;
    ids.add(t.id);
  }
  for (const d of value.deps) {
    if (!d || !ids.has(d.from) || !ids.has(d.to) || d.from === d.to) return false;
  }
  if (p.milestoneId && !ids.has(p.milestoneId)) return false;
  try {
    computeSchedule(p, value.tasks, value.deps);
  } catch {
    return false;
  }
  return true;
}

export function loadState(storage, now = new Date()) {
  try {
    const raw = storage?.getItem?.(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidState(parsed)) return parsed;
    }
  } catch {
    // Bozuk ya da erişilemeyen depolama: temiz örnek projeyle aç.
  }
  return buildSampleState(now);
}

export function saveState(state, storage) {
  try {
    storage?.setItem?.(STORE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearState(storage) {
  try {
    storage?.removeItem?.(STORE_KEY);
    return true;
  } catch {
    return false;
  }
}
