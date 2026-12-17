/**
 * KRİTİK HAT — saf planlama motoru.
 * Burada DOM, localStorage veya ağ yoktur; tüm sonuçlar verilen durumdan hesaplanır.
 */

export const STATUS = Object.freeze({
  PLANNED: 'planned',
  ACTIVE: 'active',
  DONE: 'done',
});

export const DAY_MS = 86_400_000;
export const NODE_W = 214;
export const NODE_H = 116;
export const WORLD_W = 1500;
export const WORLD_H = 900;
export const MAX_DURATION = 60;

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const MONTHS_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

/* ---------------------------------- tarih --------------------------------- */

export function toUTC(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function fromUTC(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

export function addDays(iso, days) {
  return fromUTC(toUTC(iso) + days * DAY_MS);
}

export function diffDays(fromIso, toIso) {
  return Math.round((toUTC(toIso) - toUTC(fromIso)) / DAY_MS);
}

function dateParts(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

export function formatDateTR(iso, { short = false, weekday = false, year = true } = {}) {
  if (!iso) return '—';
  const { y, m, d, weekday: wd } = dateParts(iso);
  const month = short ? MONTHS_SHORT[m - 1] : MONTHS[m - 1];
  const base = short ? `${d} ${month}` : `${d} ${month}${year ? ` ${y}` : ''}`;
  return weekday ? `${base} ${WEEKDAYS[wd]}` : base;
}

export function formatWeekdayTR(iso) {
  return WEEKDAYS[dateParts(iso).weekday];
}

/** "22–23 Ara 2026" / "30 Ara 2026 – 2 Oca 2027" */
export function formatDateRangeTR(startIso, finishIso, { short = false } = {}) {
  if (!startIso) return '—';
  if (!finishIso || startIso === finishIso) return formatDateTR(startIso, { short });
  const a = dateParts(startIso);
  const b = dateParts(finishIso);
  const monthA = short ? MONTHS_SHORT[a.m - 1] : MONTHS[a.m - 1];
  const monthB = short ? MONTHS_SHORT[b.m - 1] : MONTHS[b.m - 1];
  if (a.y === b.y && a.m === b.m) return `${a.d}–${b.d} ${monthB} ${b.y}`;
  if (a.y === b.y) return `${a.d} ${monthA} – ${b.d} ${monthB} ${b.y}`;
  return `${a.d} ${monthA} ${a.y} – ${b.d} ${monthB} ${b.y}`;
}

/** Geçmiş zaman damgası: "17 Ara 2026 · 01:53" (Europe/Istanbul) */
export function formatDateTimeTR(value) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('tr-TR', {
        timeZone: 'Europe/Istanbul',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
        .formatToParts(d)
        .map((p) => [p.type, p.value]),
    );
    return `${parts.day} ${parts.month} ${parts.year} · ${parts.hour}.${parts.minute}`;
  } catch {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getUTCDate()} ${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()} · ${p(d.getUTCHours())}.${p(d.getUTCMinutes())}`;
  }
}

export function dayDeltaLabel(delta) {
  if (delta === 0) return 'değişmedi';
  return delta > 0 ? `${delta} gün ötelendi` : `${Math.abs(delta)} gün öne alındı`;
}

export function shortDeltaLabel(delta) {
  if (delta === 0) return 'İlk planla aynı';
  return delta > 0 ? `+${delta} gün` : `−${Math.abs(delta)} gün`;
}

/* ---------------------------------- grafik -------------------------------- */

function makeGraph(tasks, deps) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const out = new Map(tasks.map((t) => [t.id, []]));
  const inc = new Map(tasks.map((t) => [t.id, []]));
  const valid = [];
  for (const d of deps) {
    if (!byId.has(d.from) || !byId.has(d.to) || d.from === d.to) continue;
    if (valid.some((x) => x.from === d.from && x.to === d.to)) continue;
    valid.push(d);
    out.get(d.from).push(d.to);
    inc.get(d.to).push(d.from);
  }
  return { byId, out, inc, valid };
}

export function edgeKey(from, to) {
  return `${from}->${to}`;
}

function topologicalOrder(tasks, out, inc) {
  const indeg = new Map(tasks.map((t) => [t.id, 0]));
  for (const targets of out.values()) for (const id of targets) indeg.set(id, (indeg.get(id) || 0) + 1);
  const queue = tasks.filter((t) => indeg.get(t.id) === 0).map((t) => t.id);
  const order = [];
  while (queue.length) {
    const id = queue.shift();
    order.push(id);
    for (const n of out.get(id) || []) {
      indeg.set(n, indeg.get(n) - 1);
      if (indeg.get(n) === 0) queue.push(n);
    }
  }
  if (order.length !== tasks.length) {
    const err = new Error('Bağımlılık grafiğinde döngü var.');
    err.code = 'CYCLE';
    throw err;
  }
  return order;
}

/* -------------------------------- zamanlama ------------------------------- */

/**
 * Bitişten başlangıca (forward pass) en erken tarihleri hesaplar.
 * Günler takvim günüdür; önkoşulun bitiş gününün ertesi günü en erken başlangıçtır.
 */
export function computeSchedule(project, tasks, deps) {
  const { byId, out, inc } = makeGraph(tasks, deps);
  const order = topologicalOrder(tasks, out, inc);
  const startOff = new Map();
  const finishOff = new Map();

  for (const id of order) {
    const task = byId.get(id);
    let start = 0;
    for (const p of inc.get(id)) start = Math.max(start, finishOff.get(p) + 1);
    startOff.set(id, start);
    finishOff.set(id, start + task.duration - 1);
  }

  const milestoneId = project.milestoneId && byId.has(project.milestoneId) ? project.milestoneId : null;
  let openingOffset = 0;
  let openingTaskId = milestoneId;
  if (milestoneId) {
    openingOffset = finishOff.get(milestoneId);
  } else if (tasks.length) {
    openingOffset = Math.max(...tasks.map((t) => finishOff.get(t.id)));
    openingTaskId = tasks.find((t) => finishOff.get(t.id) === openingOffset)?.id ?? null;
  }

  const reaches = new Set();
  const tail = new Map(tasks.map((t) => [t.id, Number.NEGATIVE_INFINITY]));
  if (milestoneId) {
    reaches.add(milestoneId);
    tail.set(milestoneId, 0);
    for (let i = order.length - 1; i >= 0; i -= 1) {
      const id = order[i];
      if (id === milestoneId) continue;
      let best = Number.NEGATIVE_INFINITY;
      for (const n of out.get(id)) {
        if (reaches.has(n)) {
          reaches.add(id);
          best = Math.max(best, byId.get(n).duration + tail.get(n));
        }
      }
      tail.set(id, best);
    }
  } else {
    for (const t of tasks) reaches.add(t.id);
    for (let i = order.length - 1; i >= 0; i -= 1) {
      const id = order[i];
      const nbs = out.get(id);
      tail.set(id, nbs.length ? Math.max(...nbs.map((n) => byId.get(n).duration + tail.get(n))) : 0);
    }
  }

  const criticalTasks = [];
  const criticalSet = new Set();
  for (const id of order) {
    const t = byId.get(id);
    const tl = tail.get(id);
    const isCritical = reaches.has(id) && Number.isFinite(tl) && finishOff.get(id) + tl === openingOffset;
    if (isCritical) {
      criticalSet.add(id);
      criticalTasks.push(id);
    }
    void t;
  }

  const criticalEdges = [];
  for (const id of criticalTasks) {
    for (const n of out.get(id)) {
      if (!criticalSet.has(n)) continue;
      if (startOff.get(n) === finishOff.get(id) + 1 && finishOff.get(id) + byId.get(n).duration + tail.get(n) === openingOffset) {
        criticalEdges.push(edgeKey(id, n));
      }
    }
  }
  const criticalEdgeSet = new Set(criticalEdges);

  // Açılışa giden örnek bir kritik zincir (çatallanmada ilk kritik ardılı seçer).
  const criticalPath = [];
  if (openingTaskId && criticalSet.has(openingTaskId)) {
    const startId = criticalTasks.find(
      (id) => startOff.get(id) === 0 && !criticalEdges.some((k) => k.endsWith(`->${id}`)),
    );
    let cur = startId;
    const guard = new Set();
    while (cur && !guard.has(cur)) {
      guard.add(cur);
      criticalPath.push(cur);
      if (cur === openingTaskId) break;
      const next = out.get(cur).find((n) => criticalEdgeSet.has(edgeKey(cur, n)));
      cur = next;
    }
  }

  const info = {};
  for (const t of tasks) {
    const isCritical = criticalSet.has(t.id);
    const tl = tail.get(t.id);
    info[t.id] = {
      id: t.id,
      startOffset: startOff.get(t.id),
      finishOffset: finishOff.get(t.id),
      startDate: addDays(project.startDate, startOff.get(t.id)),
      finishDate: addDays(project.startDate, finishOff.get(t.id)),
      duration: t.duration,
      isCritical,
      float: Number.isFinite(tl) ? openingOffset - (finishOff.get(t.id) + tl) : null,
    };
  }

  return {
    order,
    byId: info,
    openingDate: tasks.length ? addDays(project.startDate, openingOffset) : project.startDate,
    openingOffset,
    totalDays: openingOffset + 1,
    openingTaskId,
    criticalTasks,
    criticalEdges,
    criticalPath,
  };
}

/* --------------------------------- hazırlık ------------------------------- */

export function computeReadiness(tasks, deps) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const missingById = new Map(tasks.map((t) => [t.id, []]));
  for (const d of deps) {
    if (!byId.has(d.from) || !byId.has(d.to)) continue;
    if (byId.get(d.from).status !== STATUS.DONE) missingById.get(d.to).push(d.from);
  }
  const byIdOut = {};
  const counts = { done: 0, active: 0, ready: 0, blocked: 0, total: tasks.length };
  for (const t of tasks) {
    const missing = missingById.get(t.id) || [];
    let state;
    if (t.status === STATUS.DONE) state = 'done';
    else if (t.status === STATUS.ACTIVE) state = 'active';
    else state = missing.length === 0 ? 'ready' : 'blocked';
    byIdOut[t.id] = {
      state,
      missing,
      ready: state === 'ready',
      blocked: state === 'blocked',
      status: t.status,
    };
    counts[state] += 1;
  }
  return { byId: byIdOut, counts };
}

export function getMissingPrerequisites(state, taskId) {
  const byId = new Map(state.tasks.map((t) => [t.id, t]));
  return state.deps
    .filter((d) => d.to === taskId && byId.has(d.from) && byId.get(d.from).status !== STATUS.DONE)
    .map((d) => d.from);
}

export function getPrerequisites(state, taskId) {
  const byId = new Map(state.tasks.map((t) => [t.id, t]));
  return state.deps.filter((d) => d.to === taskId && byId.has(d.from)).map((d) => byId.get(d.from));
}

export function getDependents(state, taskId) {
  const byId = new Map(state.tasks.map((t) => [t.id, t]));
  return state.deps.filter((d) => d.from === taskId && byId.has(d.to)).map((d) => byId.get(d.to));
}

function names(tasks) {
  return tasks.map((t) => t.title).join(', ');
}

/* ------------------------------ döngü denetimi ---------------------------- */

export function findPath(deps, start, goal) {
  const adj = new Map();
  for (const d of deps) {
    if (!adj.has(d.from)) adj.set(d.from, []);
    adj.get(d.from).push(d.to);
  }
  const queue = [start];
  const prev = new Map([[start, null]]);
  while (queue.length) {
    const cur = queue.shift();
    if (cur === goal) {
      const path = [];
      let p = cur;
      while (p !== null) {
        path.unshift(p);
        p = prev.get(p);
      }
      return path;
    }
    for (const n of adj.get(cur) || []) {
      if (!prev.has(n)) {
        prev.set(n, cur);
        queue.push(n);
      }
    }
  }
  return null;
}

export function validateNewDependency(state, from, to) {
  const byId = new Map(state.tasks.map((t) => [t.id, t]));
  if (!byId.has(from) || !byId.has(to)) {
    return { ok: false, code: 'MISSING', message: 'Bağlantı reddedildi: seçilen işlerden biri bulunamadı.' };
  }
  const source = byId.get(from);
  const target = byId.get(to);
  if (from === to) {
    return { ok: false, code: 'SELF', message: `Bağlantı reddedildi: ${source.title} kendisinin önkoşulu olamaz.` };
  }
  if (state.deps.some((d) => d.from === from && d.to === to)) {
    return { ok: false, code: 'DUPLICATE', message: `Bağlantı reddedildi: ${source.title} → ${target.title} zaten var.` };
  }
  const backPath = findPath(state.deps, to, from);
  if (backPath) {
    const cycleIds = [from, ...backPath];
    const chain = cycleIds.map((id) => byId.get(id)?.title || id).join(' → ');
    return {
      ok: false,
      code: 'CYCLE',
      cycle: cycleIds,
      message: `Bağlantı reddedildi: ${source.title} → ${target.title} eklenirse ${chain} döngüsü oluşur.`,
    };
  }
  if ((target.status === STATUS.ACTIVE || target.status === STATUS.DONE) && source.status !== STATUS.DONE) {
    return {
      ok: false,
      code: 'LOCKED_TARGET',
      message: `Bağlantı reddedildi: ${target.title} ${target.status === STATUS.DONE ? 'tamamlanmış' : 'başlamış'} bir iş. Yeni önkoşul eklemek için önce onu geri alın.`,
    };
  }
  return { ok: true };
}

/* --------------------------------- eylemler -------------------------------- */

function clone(state) {
  return structuredClone(state);
}

function readyTaskReasons(state, taskIds) {
  const byId = new Map(state.tasks.map((t) => [t.id, t]));
  return taskIds.map((id) => {
    const prereqs = getPrerequisites(state, id).map((t) => t.title);
    return {
      taskId: id,
      title: byId.get(id).title,
      prereqTitles: prereqs,
      reason: prereqs.length
        ? `Tüm önkoşulları tamamlandı: ${prereqs.join(', ')}.`
        : 'Önkoşulu kalmadı; bağımsız başlayabilir.',
    };
  });
}

function blockedReasons(state, taskIds) {
  const byId = new Map(state.tasks.map((t) => [t.id, t]));
  const read = computeReadiness(state.tasks, state.deps);
  return taskIds.map((id) => {
    const missing = read.byId[id].missing;
    const missingTitles = missing.map((m) => byId.get(m)?.title || m);
    return {
      taskId: id,
      title: byId.get(id).title,
      missing,
      missingTitles,
      reason: `${byId.get(id).title} için ${missingTitles.join(', ')} bekleniyor.`,
    };
  });
}

function incomingPulseEdges(deps, taskIds) {
  const wanted = new Set(taskIds);
  return deps.filter((d) => wanted.has(d.to)).map((d) => edgeKey(d.from, d.to));
}

/**
 * Görev durumu değiştirir. Kurallar:
 * - planned → active yalnız tüm önkoşullar bittiyse
 * - planned/active → done yalnız tüm önkoşullar bittiyse
 * - done → planned yalnız başlamış/tamamlanmış ardılı yoksa
 */
export function changeStatus(state, taskId, nextStatus, now = new Date()) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return { ok: false, code: 'MISSING', message: 'İş bulunamadı.' };
  if (!Object.values(STATUS).includes(nextStatus)) {
    return { ok: false, code: 'INVALID', message: 'Geçersiz durum.' };
  }
  if (task.status === nextStatus) {
    return { ok: false, code: 'NOOP', message: 'Durum zaten aynı.' };
  }

  const beforeRead = computeReadiness(state.tasks, state.deps);
  const beforeSchedule = computeSchedule(state.project, state.tasks, state.deps);
  const missing = getMissingPrerequisites(state, taskId);

  if ((nextStatus === STATUS.ACTIVE || nextStatus === STATUS.DONE) && missing.length) {
    const missingTitles = missing.map((id) => state.tasks.find((t) => t.id === id)?.title || id);
    return {
      ok: false,
      code: 'BLOCKED',
      blockers: missing,
      message: `${task.title} henüz hazır değil: ${missingTitles.join(', ')} bekleniyor.`,
    };
  }

  if (nextStatus === STATUS.PLANNED && task.status === STATUS.DONE) {
    const lockedDependents = getDependents(state, taskId).filter(
      (t) => t.status === STATUS.ACTIVE || t.status === STATUS.DONE,
    );
    if (lockedDependents.length) {
      return {
        ok: false,
        code: 'HAS_STARTED_DEPENDENT',
        dependents: lockedDependents.map((t) => t.id),
        message: `${task.title} geri alınamaz: ${names(lockedDependents)} ona bağlı ve ${lockedDependents.some((t) => t.status === STATUS.DONE) ? 'tamamlanmış' : 'başlamış'} durumda. Önce bağımlı işi geri alın.`,
      };
    }
  }

  const draft = clone(state);
  const draftTask = draft.tasks.find((t) => t.id === taskId);
  const previousStatus = draftTask.status;
  draftTask.status = nextStatus;

  const afterRead = computeReadiness(draft.tasks, draft.deps);
  const afterSchedule = computeSchedule(draft.project, draft.tasks, draft.deps);

  const newlyReadyIds = draft.tasks
    .filter((t) => afterRead.byId[t.id].state === 'ready' && beforeRead.byId[t.id].state !== 'ready')
    .map((t) => t.id);
  const relockedIds = draft.tasks
    .filter((t) => afterRead.byId[t.id].state === 'blocked' && beforeRead.byId[t.id].state !== 'blocked')
    .map((t) => t.id);

  const pulseSet = new Set();
  if (nextStatus === STATUS.DONE) {
    // Bu işin kalkan her engeli için çıkan hatlar; ayrıca yeni hazır olan düğüme giren tüm kollar.
    for (const d of draft.deps) {
      if (d.from === taskId && draft.tasks.find((t) => t.id === d.to)?.status !== STATUS.DONE) {
        pulseSet.add(edgeKey(d.from, d.to));
      }
    }
    for (const key of incomingPulseEdges(draft.deps, newlyReadyIds)) pulseSet.add(key);
  }

  const stillBlocked = getDependents(draft, taskId)
    .filter((t) => afterRead.byId[t.id].state === 'blocked')
    .map((t) => ({
      taskId: t.id,
      title: t.title,
      missing: afterRead.byId[t.id].missing,
      missingTitles: afterRead.byId[t.id].missing.map(
        (id) => draft.tasks.find((x) => x.id === id)?.title || id,
      ),
    }));

  return {
    ok: true,
    state: draft,
    taskId,
    previousStatus,
    status: nextStatus,
    newlyReady: readyTaskReasons(draft, newlyReadyIds),
    relocked: blockedReasons(draft, relockedIds),
    pulseEdges: [...pulseSet],
    stillBlocked,
    before: { readiness: beforeRead, schedule: beforeSchedule },
    after: { readiness: afterRead, schedule: afterSchedule },
    at: now instanceof Date ? now.toISOString() : now,
  };
}

export function addDependency(state, from, to) {
  const check = validateNewDependency(state, from, to);
  if (!check.ok) return check;

  const beforeRead = computeReadiness(state.tasks, state.deps);
  const draft = clone(state);
  draft.deps.push({ from, to });
  const afterRead = computeReadiness(draft.tasks, draft.deps);

  const newlyReadyIds = draft.tasks
    .filter((t) => afterRead.byId[t.id].state === 'ready' && beforeRead.byId[t.id].state !== 'ready')
    .map((t) => t.id);
  const newlyBlockedIds = draft.tasks
    .filter((t) => afterRead.byId[t.id].state === 'blocked' && beforeRead.byId[t.id].state !== 'blocked')
    .map((t) => t.id);

  return {
    ok: true,
    state: draft,
    from,
    to,
    newlyReady: readyTaskReasons(draft, newlyReadyIds),
    newlyBlocked: blockedReasons(draft, newlyBlockedIds),
    pulseEdges: [...new Set(incomingPulseEdges(draft.deps, newlyReadyIds))],
  };
}

export function removeDependency(state, from, to) {
  if (!state.deps.some((d) => d.from === from && d.to === to)) {
    return { ok: false, code: 'MISSING', message: 'Bağlantı bulunamadı.' };
  }
  const beforeRead = computeReadiness(state.tasks, state.deps);
  const draft = clone(state);
  draft.deps = draft.deps.filter((d) => !(d.from === from && d.to === to));
  const afterRead = computeReadiness(draft.tasks, draft.deps);

  const newlyReadyIds = draft.tasks
    .filter((t) => afterRead.byId[t.id].state === 'ready' && beforeRead.byId[t.id].state !== 'ready')
    .map((t) => t.id);

  return {
    ok: true,
    state: draft,
    from,
    to,
    newlyReady: readyTaskReasons(draft, newlyReadyIds),
    pulseEdges: [...new Set(incomingPulseEdges(draft.deps, newlyReadyIds))],
  };
}

export function changeDuration(state, taskId, newDuration) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return { ok: false, code: 'MISSING', message: 'İş bulunamadı.' };
  const duration = Number(newDuration);
  if (!Number.isInteger(duration) || duration < 1 || duration > MAX_DURATION) {
    return {
      ok: false,
      code: 'INVALID_DURATION',
      message: `Süre 1 ile ${MAX_DURATION} gün arasında tam bir sayı olmalı.`,
    };
  }
  if (duration === task.duration) {
    return { ok: true, state, unchanged: true, delta: 0, shifted: [], taskId, before: null, after: null };
  }

  const before = computeSchedule(state.project, state.tasks, state.deps);
  const draft = clone(state);
  const draftTask = draft.tasks.find((t) => t.id === taskId);
  const previousDuration = draftTask.duration;
  draftTask.duration = duration;
  const after = computeSchedule(draft.project, draft.tasks, draft.deps);

  const shifted = [];
  for (const t of draft.tasks) {
    const b = before.byId[t.id];
    const a = after.byId[t.id];
    if (a.startDate !== b.startDate || a.finishDate !== b.finishDate) {
      shifted.push({
        id: t.id,
        title: t.title,
        short: t.short || t.title,
        beforeStart: b.startDate,
        afterStart: a.startDate,
        beforeFinish: b.finishDate,
        afterFinish: a.finishDate,
      });
    }
  }

  return {
    ok: true,
    state: draft,
    taskId,
    previousDuration,
    duration,
    unchanged: false,
    delta: diffDays(before.openingDate, after.openingDate),
    openingBefore: before.openingDate,
    openingAfter: after.openingDate,
    shifted,
    before,
    after,
  };
}

export function assignOwner(state, taskId, owner) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return { ok: false, code: 'MISSING', message: 'İş bulunamadı.' };
  const clean = String(owner || '').replace(/\s+/g, ' ').trim();
  if (clean.length < 2 || clean.length > 48) {
    return { ok: false, code: 'INVALID_OWNER', message: 'Sorumlu adı 2–48 karakter olmalı.' };
  }
  if (clean === task.owner) return { ok: true, state, unchanged: true, taskId, owner: clean };
  const draft = clone(state);
  const draftTask = draft.tasks.find((t) => t.id === taskId);
  const previousOwner = draftTask.owner;
  draftTask.owner = clean;
  return { ok: true, state: draft, taskId, owner: clean, previousOwner, unchanged: false };
}

/* ------------------------------- yeni görev ------------------------------- */

function overlaps(x, y, w, h, other, gap = 16) {
  return (
    x < other.x + NODE_W + gap &&
    x + w + gap > other.x &&
    y < other.y + NODE_H + gap &&
    y + h + gap > other.y
  );
}

export function findFreePosition(tasks) {
  for (let y = 132; y <= 744; y += 134) {
    for (let x = 56; x <= 1220; x += 244) {
      const candidate = { x, y };
      if (!tasks.some((t) => overlaps(x, y, NODE_W, NODE_H, t, 14))) return candidate;
    }
  }
  const n = tasks.length;
  return { x: 56 + ((n * 37) % 1100), y: 104 + ((n * 53) % 620) };
}

function nextTaskId(state) {
  let n = 1;
  const used = new Set(state.tasks.map((t) => t.id));
  while (used.has(`is-${n}`)) n += 1;
  return `is-${n}`;
}

export function addTask(state, input) {
  const title = String(input.title || '').replace(/\s+/g, ' ').trim();
  const owner = String(input.owner || '').replace(/\s+/g, ' ').trim();
  const duration = Number(input.duration);
  if (title.length < 2 || title.length > 60) {
    return { ok: false, code: 'INVALID_TITLE', message: 'İş adı 2–60 karakter olmalı.' };
  }
  if (state.tasks.some((t) => t.title.toLocaleLowerCase('tr-TR') === title.toLocaleLowerCase('tr-TR'))) {
    return { ok: false, code: 'DUPLICATE_TITLE', message: 'Bu adla bir iş zaten var.' };
  }
  if (owner.length < 2 || owner.length > 48) {
    return { ok: false, code: 'INVALID_OWNER', message: 'Sorumlu seçin ya da 2–48 karakterlik bir ad yazın.' };
  }
  if (!Number.isInteger(duration) || duration < 1 || duration > MAX_DURATION) {
    return { ok: false, code: 'INVALID_DURATION', message: `Süre 1–${MAX_DURATION} gün arasında tam sayı olmalı.` };
  }
  const prereqs = [...new Set(input.prereqs || [])].filter((id) => state.tasks.some((t) => t.id === id));

  const before = computeSchedule(state.project, state.tasks, state.deps);
  const draft = clone(state);
  const id = input.id && !draft.tasks.some((t) => t.id === input.id) ? input.id : nextTaskId(draft);
  const pos = findFreePosition(draft.tasks);
  const task = {
    id,
    title,
    short: title.length > 12 ? `${title.slice(0, 11)}…` : title,
    owner,
    duration,
    status: STATUS.PLANNED,
    x: pos.x,
    y: pos.y,
    note: '',
  };
  draft.tasks.push(task);
  for (const from of prereqs) draft.deps.push({ from, to: id });

  const after = computeSchedule(draft.project, draft.tasks, draft.deps);
  const readiness = computeReadiness(draft.tasks, draft.deps);
  return {
    ok: true,
    state: draft,
    taskId: id,
    task,
    readiness: readiness.byId[id],
    delta: diffDays(before.openingDate, after.openingDate),
    before,
    after,
  };
}

/* --------------------------------- geçmiş --------------------------------- */

export function addHistory(state, entry, now = new Date()) {
  const at = now instanceof Date ? now.toISOString() : now;
  const seq = state.history.length + 1;
  state.history.push({
    id: `h-${Date.parse(at) || Date.now()}-${seq}`,
    at,
    type: entry.type || 'edit',
    title: entry.title || '',
    detail: entry.detail || '',
  });
  if (state.history.length > 300) state.history.splice(0, state.history.length - 300);
  return state;
}
