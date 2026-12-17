import {
  NODE_H,
  NODE_W,
  STATUS,
  WORLD_H,
  WORLD_W,
  addDependency,
  addHistory,
  addTask,
  assignOwner,
  changeDuration,
  changeStatus,
  computeReadiness,
  computeSchedule,
  diffDays,
  edgeKey,
  formatDateRangeTR,
  formatDateTimeTR,
  formatDateTR,
  formatWeekdayTR,
  getDependents,
  getPrerequisites,
  removeDependency,
  shortDeltaLabel,
} from './engine.js';
import { TEAM, buildSampleState } from './sample.js';
import { loadState, saveState } from './storage.js';

/* ------------------------------- sabitler -------------------------------- */

const STATUS_LABELS = {
  done: 'Tamamlandı',
  ready: 'Hazır',
  active: 'Devam ediyor',
  blocked: 'Kilitli',
};

const NODE_STATE_LABELS = {
  done: 'Tamam',
  ready: 'Hazır',
  active: 'Devam',
  blocked: 'Kilitli',
};

const COUNT_LABELS = {
  done: 'tamam',
  ready: 'hazır',
  active: 'devam',
  blocked: 'kilitli',
};

const HISTORY_TYPE_LABELS = {
  project: 'Kurulum',
  status: 'Durum',
  dependency: 'Bağlantı',
  duration: 'Süre',
  owner: 'Sorumlu',
  task: 'Görev',
  reset: 'Sıfırlama',
};

const MAP_CONTENT = { x: 24, y: 70, w: WORLD_W - 48, h: 730 };

const ICON_CLOSE = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>`;
const ICON_LOCK = `<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="9" width="10" height="8" rx="1.5"/><path d="M7.2 9V6.8a2.8 2.8 0 0 1 5.6 0V9"/></svg>`;
const ICON_CHECK = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.4l3.4 3.4 7.6-7.8"/></svg>`;
const ICON_CLOCK = `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.6"/><path d="M10 6.2V10l2.6 1.7"/></svg>`;

/* -------------------------------- durum ---------------------------------- */

let state;
let schedule;
let readiness;
let storage = null;
let selectedTaskId = null;
let activePanel = null; // 'detail' | 'history' | null
let modalName = null; // 'connect' | 'task' | 'reset' | null
let view = { x: 0, y: 0, scale: 0.9 };
let userAdjustedView = false;
let dragState = null;
let panState = null;
let toastTimer = null;
let impactSeq = 0;
let modalCloseTimer = null;

const els = {};

/* -------------------------------- yardımcılar ---------------------------- */

function $(id) {
  return document.getElementById(id);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getTask(id) {
  return state.tasks.find((t) => t.id === id);
}

function compactRange(startIso, finishIso) {
  const full = formatDateRangeTR(startIso, finishIso, { short: true });
  const startYear = startIso.slice(0, 4);
  const finishYear = finishIso.slice(0, 4);
  return startYear === finishYear ? full.replace(/ \d{4}$/, '') : full;
}

function deltaClass(delta) {
  if (delta > 0) return ' is-late';
  if (delta < 0) return ' is-early';
  return '';
}

function signedDelta(delta) {
  if (delta === 0) return 'değişmedi';
  return delta > 0 ? `+${delta} gün` : `−${Math.abs(delta)} gün`;
}

function daySpanLabel(info) {
  return info.startOffset === info.finishOffset
    ? `${info.startOffset + 1}. gün`
    : `${info.startOffset + 1}–${info.finishOffset + 1}. gün`;
}

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function announce(text) {
  if (!els.srLive) return;
  els.srLive.textContent = '';
  window.setTimeout(() => {
    if (els.srLive) els.srLive.textContent = text;
  }, 20);
}

function derive() {
  schedule = computeSchedule(state.project, state.tasks, state.deps);
  readiness = computeReadiness(state.tasks, state.deps);
}

function commit(nextState, historyEntry) {
  if (historyEntry) addHistory(nextState, historyEntry);
  state = nextState;
  const saved = saveState(state, storage);
  derive();
  renderAll();
  if (!saved) {
    showImpact({
      tone: 'error',
      kicker: 'KAYIT YAPILAMADI',
      title: 'Değişiklik bu cihaza yazılamadı',
      text: 'Tarayıcı depolaması kullanılamıyor olabilir. Sayfayı yenilemeden önce depolama iznini kontrol edin.',
    });
  }
  return saved;
}

/* ------------------------------- üst şerit ------------------------------- */

function renderTopbar() {
  const p = state.project;
  els.projectName.textContent = p.name;
  els.projectCode.textContent = p.code;

  const opening = schedule.openingDate;
  els.openingDate.textContent = formatDateTR(opening);
  els.openingWeekday.textContent = `· ${formatWeekdayTR(opening)}`;
  const delta = diffDays(p.baselineOpening, opening);
  els.openingDelta.textContent = shortDeltaLabel(delta);
  els.openingDelta.className = `delta-chip${deltaClass(delta)}`;

  els.criticalMeta.textContent = `${schedule.criticalTasks.length} İŞ · ${schedule.totalDays} GÜN`;
  const shortNames = schedule.criticalPath.map((id) => getTask(id)?.short || getTask(id)?.title || id);
  els.criticalPath.textContent = shortNames.length ? shortNames.join(' → ') : 'Kritik zincir yok';
  els.criticalPath.title = schedule.criticalPath.map((id) => getTask(id)?.title || id).join(' → ');

  const countOrder = ['done', 'ready', 'active', 'blocked'];
  els.counts.innerHTML = countOrder
    .filter((key) => key !== 'active' || readiness.counts.active > 0)
    .map(
      (key) =>
        `<span class="count-item"><i class="count-dot is-${key}"></i><strong class="count-num">${readiness.counts[key]}</strong>${COUNT_LABELS[key]}</span>`,
    )
    .join('');

  els.startMeta.textContent = `${formatDateTR(p.startDate, { short: true })} · ${formatWeekdayTR(p.startDate)}`;
  els.historyCount.textContent = String(state.history.length);
}

/* ------------------------------- harita: düğümler ------------------------ */

function nodeHtml(task, index) {
  const d = readiness.byId[task.id];
  const info = schedule.byId[task.id];
  const classes = ['node', `is-${d.state}`];
  if (info.isCritical) classes.push('is-critical');
  if (task.id === state.project.milestoneId) classes.push('is-milestone');
  if (task.id === selectedTaskId) classes.push('is-selected');

  const dateText = compactRange(info.startDate, info.finishDate);
  const aria = `${task.title}. ${STATUS_LABELS[d.state]}. Sorumlu ${task.owner}. ${formatDateRangeTR(
    info.startDate,
    info.finishDate,
  )}. ${task.duration} gün.${info.isCritical ? ' Kritik hatta.' : ''}`;

  return `<div class="${classes.join(' ')}" role="button" tabindex="0" data-id="${escapeHtml(task.id)}" style="left:${task.x}px;top:${task.y}px" aria-label="${escapeHtml(aria)}" aria-pressed="${task.id === selectedTaskId}">
    <div class="node-top">
      <span class="node-kicker">${String(index + 1).padStart(2, '0')}${info.isCritical ? ' · KRİTİK' : ''}</span>
      <span class="node-state">${NODE_STATE_LABELS[d.state]}</span>
    </div>
    <div class="node-title">${escapeHtml(task.title)}</div>
    <div class="node-foot">
      <span class="node-owner">${escapeHtml(task.owner)}</span>
      <span class="node-dates">${escapeHtml(dateText)} · ${task.duration} gün</span>
    </div>
  </div>`;
}

function renderNodes() {
  els.nodesLayer.innerHTML = state.tasks.map((task, index) => nodeHtml(task, index)).join('');
}

/* ------------------------------- harita: hatlar -------------------------- */

function buildEdgeGeometries() {
  const taskMap = new Map(state.tasks.map((t) => [t.id, t]));
  const deps = state.deps.filter((d) => taskMap.has(d.from) && taskMap.has(d.to));
  const inLists = new Map(state.tasks.map((t) => [t.id, []]));
  const outLists = new Map(state.tasks.map((t) => [t.id, []]));
  for (const d of deps) {
    outLists.get(d.from).push(d);
    inLists.get(d.to).push(d);
  }
  const centerY = (id) => taskMap.get(id).y + NODE_H / 2;
  for (const list of inLists.values()) list.sort((a, b) => centerY(a.from) - centerY(b.from));
  for (const list of outLists.values()) list.sort((a, b) => centerY(a.to) - centerY(b.to));

  const inOffset = new Map();
  const outOffset = new Map();
  for (const list of inLists.values()) {
    list.forEach((d, i) => inOffset.set(edgeKey(d.from, d.to), (i - (list.length - 1) / 2) * 10));
  }
  for (const list of outLists.values()) {
    list.forEach((d, i) => outOffset.set(edgeKey(d.from, d.to), (i - (list.length - 1) / 2) * 10));
  }

  return deps.map((d) => {
    const a = taskMap.get(d.from);
    const b = taskMap.get(d.to);
    const key = edgeKey(d.from, d.to);
    const ao = outOffset.get(key) || 0;
    const bi = inOffset.get(key) || 0;
    const acx = a.x + NODE_W / 2;
    const acy = a.y + NODE_H / 2;
    const bcx = b.x + NODE_W / 2;
    const bcy = b.y + NODE_H / 2;
    let path;

    if (Math.abs(bcx - acx) < 140 && Math.abs(bcy - acy) > 80) {
      const down = bcy > acy;
      const sx = acx + ao;
      const sy = a.y + (down ? NODE_H : 0);
      const tx = bcx + bi;
      const ty = b.y + (down ? 0 : NODE_H);
      const ctrl = Math.max(42, Math.abs(ty - sy) * 0.46);
      path = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${sx.toFixed(1)} ${(sy + (down ? ctrl : -ctrl)).toFixed(1)}, ${tx.toFixed(1)} ${(ty - (down ? ctrl : -ctrl)).toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}`;
    } else {
      const right = bcx >= acx;
      const sx = a.x + (right ? NODE_W : 0);
      const sy = acy + ao;
      const tx = b.x + (right ? 0 : NODE_W);
      const ty = bcy + bi;
      const ctrl = Math.max(52, Math.abs(tx - sx) * 0.46);
      path = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${(sx + (right ? ctrl : -ctrl)).toFixed(1)} ${sy.toFixed(1)}, ${(tx - (right ? ctrl : -ctrl)).toFixed(1)} ${ty.toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}`;
    }
    return { ...d, key, path };
  });
}

function renderEdges() {
  const critical = new Set(schedule.criticalEdges);
  const geos = buildEdgeGeometries();
  const defs = `<defs>
    <marker id="arrow-copper" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
      <path d="M 1.2 1.6 L 8.4 5 L 1.2 8.4" fill="none" stroke="#d99c66" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
    </marker>
  </defs>`;
  els.edges.innerHTML =
    defs +
    geos
      .map((g) => {
        const classes = ['edge'];
        if (getTask(g.from)?.status === STATUS.DONE) classes.push('is-done');
        if (critical.has(g.key)) classes.push('is-critical');
        if (selectedTaskId && (g.from === selectedTaskId || g.to === selectedTaskId)) classes.push('is-related');
        return `<path class="${classes.join(' ')}" d="${g.path}" data-key="${escapeHtml(g.key)}" data-from="${escapeHtml(g.from)}" data-to="${escapeHtml(g.to)}" marker-end="url(#arrow-copper)"></path>`;
      })
      .join('');
}

function runPulse(keys) {
  if (!keys || !keys.length) return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const targets = new Set(keys.map((key) => key.split('->')[1]));
  for (const id of targets) {
    const node = Array.from(els.nodesLayer.querySelectorAll('.node')).find((el) => el.dataset.id === id);
    if (!node) continue;
    node.classList.remove('is-pulsing');
    void node.offsetWidth;
    node.classList.add('is-pulsing');
    window.setTimeout(() => node.classList.remove('is-pulsing'), 1300);
  }
  if (reduce) return;

  keys.forEach((key, index) => {
    const base = Array.from(els.edges.querySelectorAll('path.edge')).find((el) => el.dataset.key === key);
    if (!base) return;
    let length = 0;
    try {
      length = base.getTotalLength();
    } catch {
      return;
    }
    if (!Number.isFinite(length) || length <= 0) return;
    const dash = clamp(length * 0.34, 30, 72);
    const overlay = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    overlay.setAttribute('d', base.getAttribute('d'));
    overlay.setAttribute('class', 'edge-pulse');
    overlay.style.strokeDasharray = `${dash} ${length}`;
    overlay.style.strokeDashoffset = String(dash);
    els.edges.appendChild(overlay);

    const anim = overlay.animate(
      [
        { strokeDashoffset: dash, opacity: 0 },
        { strokeDashoffset: dash, opacity: 1, offset: 0.06 },
        { strokeDashoffset: 0, opacity: 1, offset: 0.36 },
        { strokeDashoffset: -length, opacity: 1, offset: 0.92 },
        { strokeDashoffset: -length, opacity: 0 },
      ],
      { duration: 1250, delay: index * 70, easing: 'cubic-bezier(0.3, 0.64, 0.32, 1)', fill: 'forwards' },
    );
    const cleanup = () => overlay.remove();
    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
    window.setTimeout(cleanup, 3200);
  });
}

/* ------------------------------- harita: görünüm ------------------------- */

function applyView() {
  els.world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
  els.zoomLabel.textContent = `${Math.round(view.scale * 100)}%`;
}

function fitMap() {
  const rect = els.mapViewport.getBoundingClientRect();
  if (rect.width < 80 || rect.height < 80) return;
  const availW = rect.width - 40;
  const availH = rect.height - 22 - 80;
  const scale = clamp(Math.min(availW / MAP_CONTENT.w, availH / MAP_CONTENT.h), 0.45, 1.25);
  view = {
    scale,
    x: (rect.width - MAP_CONTENT.w * scale) / 2 - MAP_CONTENT.x * scale,
    y: 22 + (availH - MAP_CONTENT.h * scale) / 2 - MAP_CONTENT.y * scale,
  };
  userAdjustedView = false;
  applyView();
}

function zoomAt(factor, clientX, clientY) {
  const rect = els.mapViewport.getBoundingClientRect();
  const px = clientX - rect.left;
  const py = clientY - rect.top;
  const oldScale = view.scale;
  const nextScale = clamp(oldScale * factor, 0.45, 1.6);
  const k = nextScale / oldScale;
  view.x = px - (px - view.x) * k;
  view.y = py - (py - view.y) * k;
  view.scale = nextScale;
  userAdjustedView = true;
  applyView();
}

function zoomBy(factor) {
  const rect = els.mapViewport.getBoundingClientRect();
  zoomAt(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
}

/* ------------------------------- mobil liste ----------------------------- */

function mobileCardHtml(task, kind) {
  const d = readiness.byId[task.id];
  const info = schedule.byId[task.id];
  const dateText = compactRange(info.startDate, info.finishDate);

  if (kind === 'blocked') {
    const missing = d.missing.map((id) => getTask(id)?.title || id);
    const chips = missing.map((title) => `<span class="m-blocker-chip">${escapeHtml(title)}</span>`).join('');
    return `<article class="m-card is-blocked" data-id="${escapeHtml(task.id)}" role="button" tabindex="0" aria-label="${escapeHtml(
      `${task.title}. Kilitli. ${missing.join(' ve ')} bekleniyor. Ayrıntı için aç.`,
    )}">
      <div class="m-card-top"><span class="m-card-state"><i class="state-dot"></i>Kilitli</span><span class="m-card-date">Plan: ${escapeHtml(dateText)}</span></div>
      <h3 class="m-card-title">${escapeHtml(task.title)}</h3>
      <p class="m-card-owner">${escapeHtml(task.owner)} · ${task.duration} gün</p>
      <div class="m-card-blockers"><span class="m-blocker-label">Beklediği</span><div class="m-blocker-list">${chips}</div></div>
    </article>`;
  }

  const isReady = d.state === 'ready';
  const buttonStart = isReady
    ? `<button type="button" class="m-btn m-btn-ghost" data-m-action="active" data-id="${escapeHtml(task.id)}">Başlat</button>`
    : '';
  const buttonDone = `<button type="button" class="m-btn m-btn-primary" data-m-action="done" data-id="${escapeHtml(task.id)}">Bitir</button>`;
  return `<article class="m-card ${isReady ? 'is-ready' : 'is-active'}" data-id="${escapeHtml(task.id)}" role="button" tabindex="0" aria-label="${escapeHtml(
    `${task.title}. ${STATUS_LABELS[d.state]}. Ayrıntı için aç.`,
  )}">
    <div class="m-card-top"><span class="m-card-state"><i class="state-dot"></i>${STATUS_LABELS[d.state]}</span><span class="m-card-date">${escapeHtml(dateText)}</span></div>
    <h3 class="m-card-title">${escapeHtml(task.title)}</h3>
    <p class="m-card-owner">${escapeHtml(task.owner)} · ${task.duration} gün</p>
    <div class="m-card-actions">${buttonStart}${buttonDone}</div>
  </article>`;
}

function renderMobile() {
  const opening = schedule.openingDate;
  const delta = diffDays(state.project.baselineOpening, opening);
  const blocked = state.tasks.filter((t) => readiness.byId[t.id].state === 'blocked').sort((a, b) => schedule.byId[a.id].startOffset - schedule.byId[b.id].startOffset);
  const available = state.tasks
    .filter((t) => ['ready', 'active'].includes(readiness.byId[t.id].state))
    .sort((a, b) => schedule.byId[a.id].startOffset - schedule.byId[b.id].startOffset);
  const done = state.tasks.filter((t) => readiness.byId[t.id].state === 'done');

  let lead;
  if (blocked.length) {
    lead = `${blocked.length} iş bir engelin kalkmasını bekliyor. ${
      available.length ? `${available.length} işi şimdi başlatabilirsiniz.` : 'Şu an başlatılabilecek iş yok.'
    }`;
  } else {
    lead = 'Şu an kilitli iş yok. Sıradaki işi başlatarak hattı ilerletin.';
  }

  const blockedHtml = blocked.length
    ? blocked.map((t) => mobileCardHtml(t, 'blocked')).join('')
    : `<div class="m-empty">Şu an kilitli iş yok. Engeldeki işler burada, önkoşullarıyla birlikte görünecek.</div>`;
  const availableHtml = available.length
    ? available.map((t) => mobileCardHtml(t, 'available')).join('')
    : `<div class="m-empty">Şimdi başlatılabilecek iş yok. Engeldeki bir işin önkoşulunu tamamlayın.</div>`;
  const doneHtml = done.length
    ? `<section class="m-section" aria-labelledby="m-done-title">
        <div class="m-section-head"><h2 class="m-section-title" id="m-done-title">Tamamlananlar</h2><span class="m-section-count">${done.length}</span></div>
        <div class="m-done-list">${done
          .map((t) => {
            const info = schedule.byId[t.id];
            return `<button type="button" class="m-done-row" data-id="${escapeHtml(t.id)}" aria-label="${escapeHtml(`${t.title}. Tamamlandı. Ayrıntı için aç.`)}">
              <span class="m-done-check">${ICON_CHECK}</span>
              <span class="m-done-main"><span class="m-done-name">${escapeHtml(t.title)}</span><span class="m-done-sub">${escapeHtml(t.owner)} · ${escapeHtml(compactRange(info.startDate, info.finishDate))}</span></span>
              <span class="m-done-state">Tamam</span>
            </button>`;
          })
          .join('')}</div>
      </section>`
    : '';

  els.mobileView.innerHTML = `<div class="mobile-inner">
    <section class="m-hero">
      <span class="eyebrow">${escapeHtml(state.project.name)} · ${escapeHtml(state.project.code)}</span>
      <h1 class="m-title">Şimdi neyi bekliyoruz?</h1>
      <p class="m-lead">${escapeHtml(lead)}</p>
      <div class="m-opening-card">
        <div class="m-opening-main">
          <span class="m-opening-label">Açılış tahmini</span>
          <strong class="m-opening-date">${escapeHtml(formatDateTR(opening))}</strong>
          <span class="m-opening-meta">${escapeHtml(formatWeekdayTR(opening))} · ${schedule.totalDays} günlük plan</span>
        </div>
        <span class="delta-chip${deltaClass(delta)}">${escapeHtml(shortDeltaLabel(delta))}</span>
      </div>
    </section>

    <section class="m-section" aria-labelledby="m-blocked-title">
      <div class="m-section-head"><h2 class="m-section-title" id="m-blocked-title">Engeldeki işler</h2><span class="m-section-count">${blocked.length}</span></div>
      <div class="m-card-list">${blockedHtml}</div>
    </section>

    <section class="m-section" aria-labelledby="m-available-title">
      <div class="m-section-head"><h2 class="m-section-title" id="m-available-title">Şimdi yapılabilir</h2><span class="m-section-count">${available.length}</span></div>
      <div class="m-card-list">${availableHtml}</div>
    </section>

    ${doneHtml}
  </div>`;
}

/* ------------------------------- görev paneli ---------------------------- */

function statusMessageHtml(task, d) {
  if (d.state === 'blocked') {
    const missing = d.missing.map((id) => getTask(id)?.title || id);
    return `<div class="detail-message" data-role="status-reason">${ICON_LOCK}<span><strong>${escapeHtml(
      missing.join(' ve '),
    )}</strong> tamamlanmadan bu iş hazır sayılmaz. Tüm önkoşullar bittiğinde kilit kendiliğinden açılır.</span></div>`;
  }
  if (d.state === 'ready') {
    return `<div class="detail-message" data-role="status-reason">${ICON_CHECK}<span><strong>Tüm önkoşullar tamam.</strong> Bu iş artık hazır; başlayabilir veya doğrudan bitirebilirsiniz.</span></div>`;
  }
  if (d.state === 'active') {
    return `<div class="detail-message" data-role="status-reason">${ICON_CLOCK}<span>Bu iş şu anda devam ediyor. Tamamlandığında bağlı işlerin hazırlığı yeniden hesaplanır.</span></div>`;
  }
  return `<div class="detail-message" data-role="status-reason">${ICON_CHECK}<span><strong>Bu iş tamamlandı.</strong> Bağlı işlerin hazır olup olmadığı bu sonuca göre hesaplandı; süreyi değiştirirseniz açılış tahmini de yeniden hesaplanır.</span></div>`;
}

function actionButtonsHtml(d) {
  if (d.state === 'blocked') {
    return `<button type="button" class="btn btn-ghost" disabled>Önkoşul bekliyor</button>`;
  }
  if (d.state === 'ready') {
    return `<button type="button" class="btn btn-primary" data-action="status" data-status="active">Başlat</button>
      <button type="button" class="btn btn-ghost" data-action="status" data-status="done">Doğrudan bitir</button>`;
  }
  if (d.state === 'active') {
    return `<button type="button" class="btn btn-primary" data-action="status" data-status="done">Bitir</button>
      <button type="button" class="btn btn-ghost" data-action="status" data-status="planned">Başlamayı geri al</button>`;
  }
  return `<button type="button" class="btn btn-ghost" data-action="status" data-status="planned">Geri al</button>`;
}

function impactNote(info) {
  if (info.isCritical) {
    return {
      cls: 'is-critical',
      html: `<strong>Kritik hatta.</strong> Bu işteki 1 günlük gecikme açılışı da 1 gün öteler. Süreyi değiştirmek bağlı işlerin en erken tarihlerini anında yeniden hesaplar.`,
    };
  }
  if (info.float === null) {
    return {
      cls: 'is-outside',
      html: `<strong>Açılış hattı dışında.</strong> Bu işin süresi açılış tahminini değiştirmez; bağlı olduğu işlerin tarihlerini etkileyebilir.`,
    };
  }
  if (info.float > 0) {
    return {
      cls: '',
      html: `<strong>${info.float} gün tampon.</strong> Bu işteki ${info.float} günden kısa bir gecikme açılışı etkilemez; süre değişirse bağlı işlerin erken tarihleri yeniden hesaplanır.`,
    };
  }
  return {
    cls: 'is-outside',
    html: `<strong>Tampon yok.</strong> Bu iş açılışa giden kritik zincirin dışında kalıyor.`,
  };
}

function renderDetailPanel({ resetScroll = false } = {}) {
  const task = getTask(selectedTaskId);
  if (!task) return;
  const previous = els.detailPanel.querySelector('.panel-scroll');
  const previousScroll = previous ? previous.scrollTop : 0;
  const d = readiness.byId[task.id];
  const info = schedule.byId[task.id];
  const number = String(state.tasks.findIndex((t) => t.id === task.id) + 1).padStart(2, '0');
  const isMilestone = task.id === state.project.milestoneId;
  const note = impactNote(info);

  const ownerNames = [...new Set([...TEAM.map((m) => m.name), task.owner])];
  const ownerOptions = ownerNames
    .map((name) => {
      const role = TEAM.find((m) => m.name === name)?.role;
      return `<option value="${escapeHtml(name)}"${name === task.owner ? ' selected' : ''}>${escapeHtml(name)}${role ? ` · ${escapeHtml(role)}` : ''}</option>`;
    })
    .join('');

  const prereqs = getPrerequisites(state, task.id);
  const dependents = getDependents(state, task.id);
  const existingFrom = new Set(prereqs.map((p) => p.id));
  const candidates = state.tasks.filter((x) => x.id !== task.id && !existingFrom.has(x.id));
  const prereqOptions = candidates.length
    ? `<option value="">Önkoşul seçin…</option>${candidates
        .map(
          (x) =>
            `<option value="${escapeHtml(x.id)}">${escapeHtml(x.title)} · ${STATUS_LABELS[readiness.byId[x.id].state]}</option>`,
        )
        .join('')}`
    : '';

  const prereqHtml = prereqs.length
    ? prereqs
        .map((p) => {
          const pd = readiness.byId[p.id];
          const sub = pd.state === 'done' ? 'Tamamlandı · önkoşul karşılandı' : `${STATUS_LABELS[pd.state]} · henüz bitmedi`;
          return `<li class="dep-item">
            <i class="dep-dot is-${pd.state}"></i>
            <div class="dep-main"><span class="dep-name">${escapeHtml(p.title)}</span><span class="dep-sub">${sub}</span></div>
            <button type="button" class="dep-remove" data-action="remove-dep" data-from="${escapeHtml(p.id)}" aria-label="${escapeHtml(p.title)} önkoşulunu kaldır">Kaldır</button>
          </li>`;
        })
        .join('')
    : `<li><div class="empty-note">Bu işin önkoşulu yok. Bağımsız başlayabilir; bir iş eklemek için aşağıdan seçin.</div></li>`;

  const dependentHtml = dependents.length
    ? dependents
        .map((q) => {
          const qd = readiness.byId[q.id];
          const sub =
            task.status === STATUS.DONE
              ? 'Önkoşulu karşılandı.'
              : qd.state === 'blocked'
                ? 'Bu iş bitmeden hazır olamaz.'
                : 'Bu iş bitmeden başlayamaz.';
          return `<li class="dep-item">
            <i class="dep-dot is-${qd.state}"></i>
            <div class="dep-main"><span class="dep-name">${escapeHtml(q.title)}</span><span class="dep-sub">${STATUS_LABELS[qd.state]} · ${sub}</span></div>
          </li>`;
        })
        .join('')
    : `<li><div class="empty-note">Bu işin ardından gelen bağlı bir iş yok. “Bağlantı kur” ile yeni bir kol açabilirsiniz.</div></li>`;

  const badges = [
    `<span class="badge is-${d.state}">${STATUS_LABELS[d.state]}</span>`,
    info.isCritical ? `<span class="badge is-critical">Kritik hatta</span>` : '',
    isMilestone ? `<span class="badge is-milestone">Hedef iş</span>` : '',
    info.float !== null && info.float > 0 ? `<span class="badge">${info.float} gün tampon</span>` : '',
  ]
    .filter(Boolean)
    .join('');

  els.detailPanel.innerHTML = `<div class="panel-head">
      <div class="panel-head-copy">
        <div class="panel-kicker-row"><span class="panel-kicker">İŞ DETAYI · ${number}</span>${badges}</div>
        <span class="panel-sub">${escapeHtml(task.owner)} · ${task.duration} gün · ${escapeHtml(compactRange(info.startDate, info.finishDate))}</span>
      </div>
      <button type="button" class="panel-close" data-action="close-panel" aria-label="Görev panelini kapat" title="Kapat">${ICON_CLOSE}</button>
    </div>
    <div class="panel-scroll">
      <div class="detail-hero">
        <h2 class="detail-title">${escapeHtml(task.title)}</h2>
        ${task.note ? `<p class="detail-note">${escapeHtml(task.note)}</p>` : ''}
      </div>

      <div class="detail-actions">${actionButtonsHtml(d)}</div>
      ${statusMessageHtml(task, d)}
      <div class="inline-error" id="detail-feedback" role="alert" hidden></div>

      <section class="detail-section" aria-labelledby="plan-heading">
        <div class="section-head"><h3 class="section-title" id="plan-heading">Plan</h3><span class="section-count">${daySpanLabel(info)}</span></div>
        <div class="meta-grid">
          <div class="field">
            <label class="field-label" for="owner-select">Sorumlu</label>
            <div class="select-wrap"><select id="owner-select">${ownerOptions}</select></div>
          </div>
          <div class="field">
            <span class="field-label" id="duration-label">Süre</span>
            <div class="stepper" role="group" aria-labelledby="duration-label">
              <button type="button" class="step-btn" data-action="duration-step" data-step="-1" aria-label="Süreyi bir gün azalt"${task.duration <= 1 ? ' disabled' : ''}>−</button>
              <input class="stepper-input" id="duration-input" type="number" inputmode="numeric" min="1" max="60" step="1" value="${task.duration}" aria-label="Süre (gün)" />
              <span class="stepper-unit">gün</span>
              <button type="button" class="step-btn" data-action="duration-step" data-step="1" aria-label="Süreyi bir gün artır"${task.duration >= 60 ? ' disabled' : ''}>+</button>
            </div>
          </div>
        </div>
        <div class="plan-card">
          <div class="plan-item"><span class="plan-label">En erken başlama</span><strong class="plan-value">${formatDateTR(info.startDate, { weekday: true })}</strong></div>
          <div class="plan-item"><span class="plan-label">Planlanan bitiş</span><strong class="plan-value">${formatDateTR(info.finishDate, { weekday: true })}</strong></div>
          <div class="plan-item is-wide"><span class="plan-label">Açılış tahmini</span><strong class="plan-value">${formatDateTR(schedule.openingDate, { weekday: true })}<small>${schedule.totalDays} günlük plan · ${escapeHtml(shortDeltaLabel(diffDays(state.project.baselineOpening, schedule.openingDate)))}</small></strong></div>
        </div>
        <p class="helper">Süre değişikliği bağlı işlerin en erken tarihlerini ve açılış tahminini anında yeniden hesaplar.</p>
        <div class="impact-note ${note.cls}">${note.html}</div>
      </section>

      <section class="detail-section" aria-labelledby="prereq-heading">
        <div class="section-head"><h3 class="section-title" id="prereq-heading">Önkoşullar</h3><span class="section-count">${prereqs.length}</span></div>
        <ul class="dep-list">${prereqHtml}</ul>
        ${
          candidates.length
            ? `<div class="dep-add">
                <label class="sr-only" for="prereq-select">Önkoşul olarak eklenecek iş</label>
                <select class="dep-select" id="prereq-select">${prereqOptions}</select>
                <button type="button" class="btn btn-soft" data-action="add-prereq">Ekle</button>
              </div>`
            : `<p class="helper">Eklenecek başka iş kalmadı.</p>`
        }
        <div class="inline-error" id="dep-error" role="alert" hidden></div>
        <p class="helper">Bir iş, ancak bu listedeki tüm önkoşullar tamamlandığında hazır sayılır. Döngü oluşturan bağlantılar reddedilir.</p>
      </section>

      <section class="detail-section" aria-labelledby="dependents-heading">
        <div class="section-head"><h3 class="section-title" id="dependents-heading">Bunu bekleyen işler</h3><span class="section-count">${dependents.length}</span></div>
        <ul class="dep-list">${dependentHtml}</ul>
      </section>
    </div>`;

  const next = els.detailPanel.querySelector('.panel-scroll');
  if (next) next.scrollTop = resetScroll ? 0 : previousScroll;
}

/* ------------------------------ geçmiş paneli ---------------------------- */

function historyItemHtml(entry) {
  const label = HISTORY_TYPE_LABELS[entry.type] || 'Kayıt';
  return `<li class="history-item">
    <div class="history-rail"><span class="history-dot is-${escapeHtml(entry.type)}"></span></div>
    <div class="history-body">
      <div class="history-top"><span class="history-type">${escapeHtml(label)}</span><time class="history-time" datetime="${escapeHtml(entry.at)}">${escapeHtml(formatDateTimeTR(entry.at))}</time></div>
      <strong class="history-title">${escapeHtml(entry.title)}</strong>
      <p class="history-detail">${escapeHtml(entry.detail)}</p>
    </div>
  </li>`;
}

function renderHistoryPanel() {
  const previous = els.historyPanel.querySelector('.panel-scroll');
  const previousScroll = previous ? previous.scrollTop : 0;
  const entries = [...state.history].reverse();
  els.historyPanel.innerHTML = `<div class="panel-head">
      <div class="panel-head-copy">
        <span class="panel-kicker">DEĞİŞİKLİK GEÇMİŞİ</span>
        <span class="panel-sub">Plan ve tüm kararlar bu cihazda saklanır.</span>
      </div>
      <button type="button" class="panel-close" data-action="close-panel" aria-label="Geçmiş panelini kapat" title="Kapat">${ICON_CLOSE}</button>
    </div>
    <div class="panel-scroll">
      <div class="history-summary">
        <span class="history-stat"><strong>${state.history.length}</strong> kayıt</span>
        <span class="history-stat"><strong>${state.tasks.length}</strong> iş</span>
        <span class="history-stat"><strong>${state.deps.length}</strong> bağlantı</span>
      </div>
      ${
        entries.length
          ? `<ol class="history-list">${entries.map(historyItemHtml).join('')}</ol>`
          : `<div class="history-empty">Henüz değişiklik yok. Bir işi başlattığınızda, bitirdiğinizde veya bir bağlantıyı değiştirdiğinizde burada görünecek.</div>`
      }
    </div>`;
  const next = els.historyPanel.querySelector('.panel-scroll');
  if (next) next.scrollTop = previousScroll;
}

/* ------------------------------ panel yönetimi --------------------------- */

function syncPanels() {
  els.detailPanel.classList.toggle('is-open', activePanel === 'detail');
  els.historyPanel.classList.toggle('is-open', activePanel === 'history');
  els.detailPanel.setAttribute('aria-hidden', activePanel === 'detail' ? 'false' : 'true');
  els.historyPanel.setAttribute('aria-hidden', activePanel === 'history' ? 'false' : 'true');
  const open = activePanel !== null;
  els.scrim.classList.toggle('is-visible', open);
  els.scrim.setAttribute('aria-hidden', open ? 'false' : 'true');
  const app = $('app');
  if (app) app.classList.toggle('has-panel', open);
}

function focusPanelClose() {
  window.requestAnimationFrame(() => {
    const close = (activePanel === 'detail' ? els.detailPanel : els.historyPanel).querySelector('.panel-close');
    if (close) close.focus({ preventScroll: true });
  });
}

function renderOpenPanel() {
  if (activePanel === 'detail' && selectedTaskId && getTask(selectedTaskId)) {
    renderDetailPanel();
  } else if (activePanel === 'history') {
    renderHistoryPanel();
  }
}

function openDetail(taskId) {
  if (!getTask(taskId)) return;
  selectedTaskId = taskId;
  activePanel = 'detail';
  renderNodes();
  renderEdges();
  renderDetailPanel({ resetScroll: true });
  syncPanels();
  focusPanelClose();
}

function openHistory() {
  activePanel = 'history';
  selectedTaskId = null;
  renderNodes();
  renderEdges();
  renderHistoryPanel();
  syncPanels();
  focusPanelClose();
}

function closePanels() {
  if (!activePanel) return;
  activePanel = null;
  selectedTaskId = null;
  renderNodes();
  renderEdges();
  syncPanels();
}

function renderAll() {
  renderTopbar();
  renderNodes();
  renderEdges();
  renderMobile();
  renderOpenPanel();
  syncPanels();
}

/* ------------------------------ etki bildirimi --------------------------- */

function hideImpact() {
  window.clearTimeout(toastTimer);
  els.impactToast.classList.remove('is-visible');
  els.impactToast.setAttribute('aria-hidden', 'true');
}

function showImpact({ kicker = 'ETKİ', title = '', text = '', tone = 'info' }) {
  impactSeq += 1;
  const seq = impactSeq;
  els.impactKicker.textContent = kicker;
  els.impactTitle.textContent = title;
  els.impactText.textContent = text;
  els.impactToast.classList.toggle('is-error', tone === 'error');
  els.impactToast.classList.add('is-visible');
  els.impactToast.setAttribute('aria-hidden', 'false');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    if (seq === impactSeq) hideImpact();
  }, 9500);
}

/* ------------------------------ inline hata ------------------------------ */

function showInlineError(id, message) {
  const el = $(id);
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
}

function hideInlineError(id) {
  const el = $(id);
  if (!el) return;
  el.hidden = true;
  el.textContent = '';
}

/* ------------------------------ eylemler: durum -------------------------- */

function buildStatusHistory(task, next, res) {
  if (next === STATUS.DONE) {
    const parts = [];
    for (const item of res.newlyReady) parts.push(`${item.title} hazır: ${item.reason}`);
    for (const item of res.stillBlocked) parts.push(`${item.title} hâlâ kilitli: ${item.missingTitles.join(', ')} bekleniyor.`);
    if (!parts.length) parts.push('Bağlı işlerin hazırlığı değişmedi.');
    return { type: 'status', title: `${task.title} tamamlandı`, detail: parts.join(' ') };
  }
  if (next === STATUS.ACTIVE) {
    const info = schedule.byId[task.id];
    return {
      type: 'status',
      title: `${task.title} başladı`,
      detail: `Sorumlu ${task.owner}; planlanan aralık ${compactRange(info.startDate, info.finishDate)}.`,
    };
  }
  if (res.relocked.length) {
    return {
      type: 'status',
      title: `${task.title} geri alındı`,
      detail: `Yeniden kilitlenen işler: ${res.relocked.map((r) => `${r.title} (${r.missingTitles.join(', ')} bekleniyor)`).join('; ')}.`,
    };
  }
  return { type: 'status', title: `${task.title} geri alındı`, detail: 'İş tekrar planlanan durumda.' };
}

function buildStatusImpact(task, next, res) {
  const upper = task.title.toLocaleUpperCase('tr-TR');
  if (next === STATUS.DONE) {
    const readyNames = res.newlyReady.map((r) => r.title);
    const readyText = res.newlyReady.map((r) => `${r.title} hazır: ${r.reason}`).join(' ');
    const blockedText = res.stillBlocked.map((b) => `${b.title} hâlâ ${b.missingTitles.join(' ve ')} bekliyor.`).join(' ');
    if (readyNames.length) {
      const many = readyNames.length > 1;
      return {
        kicker: many ? `ETKİ · ${readyNames.length} İŞ HAZIR` : `ETKİ · ${readyNames[0].toLocaleUpperCase('tr-TR')} HAZIR`,
        title: many ? `${readyNames.length} iş artık hazır` : `${readyNames[0]} artık hazır`,
        text: `${readyText}${blockedText ? ` ${blockedText}` : ''}`,
      };
    }
    if (res.stillBlocked.length) {
      const first = res.stillBlocked[0];
      const extra = res.stillBlocked.length > 1 ? ` (+${res.stillBlocked.length - 1} iş daha)` : '';
      return {
        kicker: `ETKİ · ${upper} TAMAMLANDI`,
        title: `${first.title} hâlâ kilitli`,
        text: `${first.title} hâlâ ${first.missingTitles.join(' ve ')} bekliyor${extra}. Önkoşulların hepsi bitmeden hazır sayılmaz.`,
      };
    }
    return {
      kicker: `DURUM · ${upper} TAMAMLANDI`,
      title: 'Bağlı işlerin hazırlığı değişmedi',
      text: 'Bu işten doğan bekleyen bir bağlantı yok; diğer işler kendi önkoşullarına göre ilerler.',
    };
  }
  if (next === STATUS.ACTIVE) {
    return {
      kicker: `DURUM · ${upper}`,
      title: `${task.title} başladı`,
      text: 'Hat üzerindeki etki, iş tamamlandığında hesaplanacak.',
    };
  }
  if (res.relocked.length) {
    return {
      kicker: 'ETKİ · GERİ ALINDI',
      title: `${res.relocked.map((r) => r.title).join(', ')} yeniden kilitlendi`,
      text: res.relocked.map((r) => `${r.title}: ${r.missingTitles.join(' ve ')} bekleniyor.`).join(' '),
    };
  }
  return {
    kicker: `DURUM · ${upper}`,
    title: `${task.title} geri alındı`,
    text: 'İş tekrar planlanan durumda.',
  };
}

function applyStatus(taskId, next) {
  const task = getTask(taskId);
  if (!task) return;
  const res = changeStatus(state, taskId, next);
  if (!res.ok) {
    showInlineError('detail-feedback', res.message);
    announce(res.message);
    return;
  }
  const entry = buildStatusHistory(task, next, res);
  const impact = buildStatusImpact(task, next, res);
  const saved = commit(res.state, entry);
  if (!saved) return;
  if (res.pulseEdges.length) {
    window.requestAnimationFrame(() => runPulse(res.pulseEdges));
  }
  showImpact(impact);
  announce(`${task.title}: ${STATUS_LABELS[readiness.byId[taskId].state]}. ${entry.detail}`);
}

/* ------------------------------ eylemler: süre --------------------------- */

function shiftedSentence(res) {
  return res.shifted.map((s) => `${s.title} ${compactRange(s.beforeStart, s.beforeFinish)} → ${compactRange(s.afterStart, s.afterFinish)}`).join('; ');
}

function applyDuration(taskId, rawValue) {
  const task = getTask(taskId);
  if (!task) return;
  const res = changeDuration(state, taskId, rawValue);
  if (!res.ok) {
    showInlineError('detail-feedback', res.message);
    announce(res.message);
    const input = els.detailPanel.querySelector('#duration-input');
    if (input) input.value = String(task.duration);
    return;
  }
  if (res.unchanged) {
    showInlineError('detail-feedback', '');
    const input = els.detailPanel.querySelector('#duration-input');
    if (input) input.value = String(task.duration);
    return;
  }

  const sentence = shiftedSentence(res);
  const before = formatDateTR(res.openingBefore);
  const after = formatDateTR(res.openingAfter);
  let text;
  if (res.delta === 0) {
    text = `${task.title} ${res.previousDuration} → ${res.duration} gün oldu. Açılış tahmini değişmedi (${after}). ${sentence || 'Bağlı işlerin tarihleri değişmedi.'}`;
  } else {
    text = `${task.title} ${res.previousDuration} → ${res.duration} gün oldu. Açılış ${before} → ${after} (${signedDelta(res.delta)}). Kayma: ${sentence}.`;
  }
  const entry = {
    type: 'duration',
    title: `${task.title} süresi ${res.previousDuration} → ${res.duration} gün`,
    detail: text,
  };
  const saved = commit(res.state, entry);
  if (!saved) return;

  let impactTitle;
  if (res.delta > 0) impactTitle = `Açılış ${res.delta} gün ötelendi`;
  else if (res.delta < 0) impactTitle = `Açılış ${Math.abs(res.delta)} gün öne alındı`;
  else impactTitle = 'Açılış tahmini değişmedi';

  showImpact({
    kicker: `SÜRE · ${task.title.toLocaleUpperCase('tr-TR')} ${res.previousDuration} → ${res.duration} GÜN`,
    title: impactTitle,
    text,
  });
  announce(`${impactTitle}. ${text}`);
}

/* ------------------------------ eylemler: sorumlu ------------------------ */

function applyOwner(taskId, ownerName) {
  const task = getTask(taskId);
  if (!task) return;
  const res = assignOwner(state, taskId, ownerName);
  if (!res.ok) {
    showInlineError('detail-feedback', res.message);
    const select = els.detailPanel.querySelector('#owner-select');
    if (select) select.value = task.owner;
    return;
  }
  if (res.unchanged) return;
  const entry = {
    type: 'owner',
    title: `${task.title} sorumlusu değişti`,
    detail: `${res.previousOwner} → ${res.owner}.`,
  };
  const saved = commit(res.state, entry);
  if (!saved) return;
  showImpact({
    kicker: `SORUMLU · ${task.title.toLocaleUpperCase('tr-TR')}`,
    title: `${res.owner} sorumlu atandı`,
    text: `Önceki sorumlu: ${res.previousOwner}.`,
  });
  announce(`${task.title} sorumlusu ${res.owner} oldu.`);
}

/* ------------------------------ eylemler: bağlantı ----------------------- */

function connectionDetail(res, source, target) {
  const after = computeReadiness(res.state.tasks, res.state.deps).byId[target.id];
  const missing = after.missing.map((id) => res.state.tasks.find((t) => t.id === id)?.title || id);
  if (res.newlyBlocked.length) {
    return `${target.title} artık ${source.title} bekliyor; bu önkoşul tamamlanmadan hazır sayılmaz.`;
  }
  if (after.state === 'blocked' && missing.length) {
    return `${source.title} önkoşulu eklendi. ${target.title} hâlâ ${missing.join(' ve ')} bekliyor.`;
  }
  return `${source.title} → ${target.title} bağlantısı kuruldu. ${target.title} için tüm önkoşullar tamam.`;
}

function applyAddPrereq(fromId) {
  const target = getTask(selectedTaskId);
  if (!target) return;
  if (!fromId) {
    showInlineError('dep-error', 'Önkoşul eklemek için önce listeden bir iş seçin.');
    return;
  }
  const source = getTask(fromId);
  if (!source) return;
  const res = addDependency(state, fromId, target.id);
  if (!res.ok) {
    showInlineError('dep-error', res.message);
    announce(res.message);
    return;
  }
  const detail = connectionDetail(res, source, target);
  const entry = { type: 'dependency', title: `Bağlantı kuruldu: ${source.title} → ${target.title}`, detail };
  const saved = commit(res.state, entry);
  if (!saved) return;
  if (res.pulseEdges.length) window.requestAnimationFrame(() => runPulse(res.pulseEdges));
  showImpact({ kicker: 'BAĞLANTI KURULDU', title: `${source.title} → ${target.title}`, text: detail });
  announce(detail);
}

function applyRemoveDep(fromId) {
  const target = getTask(selectedTaskId);
  const source = getTask(fromId);
  if (!target || !source) return;
  const res = removeDependency(state, fromId, target.id);
  if (!res.ok) {
    showInlineError('dep-error', res.message);
    return;
  }
  let detail;
  if (res.newlyReady.length) {
    detail = `${target.title} artık hazır: ${res.newlyReady[0].reason}`;
  } else {
    const after = computeReadiness(res.state.tasks, res.state.deps).byId[target.id];
    const missing = after.missing.map((id) => res.state.tasks.find((t) => t.id === id)?.title || id);
    detail = `${source.title} → ${target.title} bağlantısı kaldırıldı.`;
    if (after.state === 'blocked' && missing.length) detail += ` ${target.title} hâlâ ${missing.join(' ve ')} bekliyor.`;
  }
  const entry = { type: 'dependency', title: `Bağlantı kaldırıldı: ${source.title} → ${target.title}`, detail };
  const saved = commit(res.state, entry);
  if (!saved) return;
  if (res.pulseEdges.length) window.requestAnimationFrame(() => runPulse(res.pulseEdges));
  showImpact({
    kicker: 'BAĞLANTI KALDIRILDI',
    title: res.newlyReady.length ? `${target.title} artık hazır` : `${source.title} → ${target.title} kaldırıldı`,
    text: detail,
  });
  announce(detail);
}

/* ------------------------------ modallar --------------------------------- */

function ownerOptionsHtml({ selected = '', placeholder = true } = {}) {
  const names = [...new Set([...TEAM.map((m) => m.name), selected].filter(Boolean))];
  const head = placeholder ? `<option value=""${selected ? '' : ' selected'} disabled>Sorumlu seçin…</option>` : '';
  return (
    head +
    names
      .map((name) => {
        const role = TEAM.find((m) => m.name === name)?.role;
        return `<option value="${escapeHtml(name)}"${name === selected ? ' selected' : ''}>${escapeHtml(name)}${role ? ` · ${escapeHtml(role)}` : ''}</option>`;
      })
      .join('')
  );
}

function modalHtml(name) {
  if (name === 'connect') {
    const options = state.tasks
      .map(
        (t) =>
          `<option value="${escapeHtml(t.id)}">${escapeHtml(t.title)} · ${STATUS_LABELS[readiness.byId[t.id].state]}</option>`,
      )
      .join('');
    return `<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <span class="modal-kicker">BAĞLANTI KUR</span>
      <h2 class="modal-title" id="modal-title">Bir iş, bir sonrakini açar.</h2>
      <p class="modal-lead">Önce bitmesi gereken işi ve onu bekleyen işi seçin. Bir iş, ancak tüm önkoşulları tamamlandığında hazır sayılır; döngü oluşturan bağlantılar gerekçesiyle reddedilir.</p>
      <form class="modal-form" id="connect-form" novalidate>
        <div class="connect-row">
          <div class="form-field">
            <label class="form-label" for="connect-from">Önkoşul <small>önce bitmeli</small></label>
            <div class="select-wrap"><select id="connect-from" class="form-select" data-autofocus><option value="" selected>İş seçin…</option>${options}</select></div>
          </div>
          <span class="connect-arrow" aria-hidden="true">→</span>
          <div class="form-field">
            <label class="form-label" for="connect-to">Bekleyen iş <small>bunun için önkoşul</small></label>
            <div class="select-wrap"><select id="connect-to" class="form-select"><option value="" selected>İş seçin…</option>${options}</select></div>
          </div>
        </div>
        <div class="inline-error" id="connect-error" role="alert" hidden></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-action="close-modal">Vazgeç</button>
          <button type="submit" class="btn btn-primary">Bağlantıyı kur</button>
        </div>
      </form>
    </div>`;
  }

  if (name === 'task') {
    const checks = state.tasks
      .map((t) => {
        const st = readiness.byId[t.id].state;
        return `<label class="check-item">
          <input type="checkbox" name="prereq" value="${escapeHtml(t.id)}" />
          <span class="check-copy"><span class="check-name">${escapeHtml(t.title)}</span><span class="check-state is-${st}">${STATUS_LABELS[st]}</span></span>
        </label>`;
      })
      .join('');
    return `<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <span class="modal-kicker">YENİ İŞ</span>
      <h2 class="modal-title" id="modal-title">Haritaya bir iş ekle.</h2>
      <p class="modal-lead">İş hemen planlanan durumda haritaya düşer. Önkoşulu yoksa ya da seçtiğiniz önkoşullar bittiyse “Hazır” olur; açılış tahmini yalnız açılışa bağlanan işlerden etkilenir.</p>
      <form class="modal-form" id="task-form" novalidate>
        <div class="form-field">
          <label class="form-label" for="task-title">İş adı</label>
          <input class="form-input" id="task-title" type="text" maxlength="60" autocomplete="off" placeholder="Örn. Jeneratör kontrolü" data-autofocus />
        </div>
        <div class="form-row">
          <div class="form-field">
            <label class="form-label" for="task-owner">Sorumlu</label>
            <div class="select-wrap"><select id="task-owner" class="form-select">${ownerOptionsHtml()}</select></div>
          </div>
          <div class="form-field">
            <label class="form-label" for="task-duration">Süre <small>gün</small></label>
            <input class="form-input" id="task-duration" type="number" inputmode="numeric" min="1" max="60" step="1" value="1" />
          </div>
        </div>
        <fieldset class="check-fieldset">
          <legend class="check-legend">Önkoşullar <small>isteğe bağlı · birden çok seçilebilir</small></legend>
          <div class="check-grid">${checks}</div>
        </fieldset>
        <div class="inline-error" id="task-error" role="alert" hidden></div>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-action="close-modal">Vazgeç</button>
          <button type="submit" class="btn btn-primary">Görevi ekle</button>
        </div>
      </form>
    </div>`;
  }

  if (name === 'reset') {
    return `<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <span class="modal-kicker">ÖRNEK PROJE</span>
      <h2 class="modal-title" id="modal-title">Fuar Açılışı ilk günkü haline dönsün mü?</h2>
      <p class="modal-lead">Bu cihazdaki tüm değişiklikler ve değişiklik geçmişi silinir. Sekiz iş, dokuz bağlantı ve 26 Aralık açılış tahminiyle temiz örnek proje yeniden kurulur.</p>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="close-modal" data-autofocus>Vazgeç</button>
        <button type="button" class="btn btn-danger" id="reset-confirm">Örneği sıfırla</button>
      </div>
    </div>`;
  }
  return '';
}

function openModal(name) {
  if (activePanel) closePanels();
  if (modalCloseTimer) {
    window.clearTimeout(modalCloseTimer);
    modalCloseTimer = null;
  }
  modalName = name;
  els.modalRoot.innerHTML = modalHtml(name);
  els.modalRoot.hidden = false;
  els.modalRoot.classList.remove('is-visible');
  window.requestAnimationFrame(() => {
    els.modalRoot.classList.add('is-visible');
    window.setTimeout(() => {
      const focusEl = els.modalRoot.querySelector('[data-autofocus]');
      if (focusEl) focusEl.focus({ preventScroll: true });
    }, 50);
  });
}

function closeModal() {
  if (!modalName) return;
  modalName = null;
  els.modalRoot.classList.remove('is-visible');
  modalCloseTimer = window.setTimeout(() => {
    if (modalName === null) {
      els.modalRoot.hidden = true;
      els.modalRoot.innerHTML = '';
    }
    modalCloseTimer = null;
  }, 200);
}

function submitConnectForm() {
  const from = els.modalRoot.querySelector('#connect-from')?.value || '';
  const to = els.modalRoot.querySelector('#connect-to')?.value || '';
  hideInlineError('connect-error');
  if (!from || !to) {
    showInlineError('connect-error', 'Bağlantı kurmak için iki işi de seçin.');
    return;
  }
  const source = getTask(from);
  const target = getTask(to);
  if (!source || !target) return;
  const res = addDependency(state, from, to);
  if (!res.ok) {
    showInlineError('connect-error', res.message);
    announce(res.message);
    return;
  }
  const detail = connectionDetail(res, source, target);
  const entry = { type: 'dependency', title: `Bağlantı kuruldu: ${source.title} → ${target.title}`, detail };
  closeModal();
  selectedTaskId = to;
  activePanel = 'detail';
  const saved = commit(res.state, entry);
  if (!saved) return;
  if (res.pulseEdges.length) window.requestAnimationFrame(() => runPulse(res.pulseEdges));
  showImpact({ kicker: 'BAĞLANTI KURULDU', title: `${source.title} → ${target.title}`, text: detail });
  announce(detail);
  focusPanelClose();
}

function submitTaskForm() {
  const title = els.modalRoot.querySelector('#task-title')?.value || '';
  const owner = els.modalRoot.querySelector('#task-owner')?.value || '';
  const duration = els.modalRoot.querySelector('#task-duration')?.value ?? '';
  const prereqs = Array.from(els.modalRoot.querySelectorAll('input[name="prereq"]:checked')).map((el) => el.value);
  hideInlineError('task-error');
  const res = addTask(state, { title, owner, duration, prereqs });
  if (!res.ok) {
    showInlineError('task-error', res.message);
    announce(res.message);
    return;
  }
  const missingTitles = res.readiness.missing.map((id) => res.state.tasks.find((t) => t.id === id)?.title || id);
  const stateText = res.readiness.blocked
    ? `Henüz kilitli: ${missingTitles.join(' ve ')} bekleniyor.`
    : prereqs.length
      ? 'Tüm önkoşulları tamam; hazır.'
      : 'Önkoşulu yok; hazır.';
  const entry = { type: 'task', title: `Yeni iş: ${res.task.title}`, detail: stateText };
  closeModal();
  selectedTaskId = res.taskId;
  activePanel = 'detail';
  const saved = commit(res.state, entry);
  if (!saved) return;
  showImpact({
    kicker: 'YENİ İŞ · HARİTAYA EKLENDİ',
    title: res.task.title,
    text: `${res.task.owner} · ${res.task.duration} gün. ${stateText} Açılış tahmini değişmedi (${formatDateTR(res.after.openingDate)}).`,
  });
  announce(`${res.task.title} eklendi. ${stateText}`);
  focusPanelClose();
}

function resetProject() {
  closeModal();
  state = buildSampleState(new Date());
  saveState(state, storage);
  selectedTaskId = null;
  activePanel = null;
  derive();
  renderAll();
  fitMap();
  showImpact({
    kicker: 'ÖRNEK PROJE SIFIRLANDI',
    title: 'Fuar Açılışı ilk günkü haline döndü',
    text: `8 iş, 9 bağlantı. Açılış tahmini ${formatDateTR(schedule.openingDate)}.`,
  });
  announce('Örnek proje sıfırlandı.');
}

/* ------------------------------ panel olayları --------------------------- */

function onDetailClick(event) {
  const btn = event.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  if (action === 'close-panel') {
    closePanels();
    return;
  }
  if (!selectedTaskId) return;
  if (action === 'status') {
    applyStatus(selectedTaskId, btn.dataset.status);
  } else if (action === 'duration-step') {
    const task = getTask(selectedTaskId);
    const current = Number(els.detailPanel.querySelector('#duration-input')?.value ?? task.duration);
    applyDuration(selectedTaskId, current + Number(btn.dataset.step));
  } else if (action === 'add-prereq') {
    applyAddPrereq(els.detailPanel.querySelector('#prereq-select')?.value || '');
  } else if (action === 'remove-dep') {
    applyRemoveDep(btn.dataset.from || '');
  }
}

function onDetailChange(event) {
  if (!selectedTaskId) return;
  const target = event.target;
  if (target.id === 'owner-select') {
    applyOwner(selectedTaskId, target.value);
  } else if (target.id === 'duration-input') {
    applyDuration(selectedTaskId, target.value);
  } else if (target.id === 'prereq-select') {
    hideInlineError('dep-error');
  }
}

/* ------------------------------ mobil olayları --------------------------- */

function onMobileClick(event) {
  const actionBtn = event.target.closest('[data-m-action]');
  if (actionBtn) {
    event.stopPropagation();
    applyStatus(actionBtn.dataset.id, actionBtn.dataset.mAction);
    return;
  }
  const card = event.target.closest('[data-id]');
  if (card) openDetail(card.dataset.id);
}

function onMobileKeyDown(event) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  if (event.target.closest('button')) return;
  const card = event.target.closest('[data-id]');
  if (!card) return;
  event.preventDefault();
  openDetail(card.dataset.id);
}

/* ------------------------------ harita olayları -------------------------- */

function onNodesKeyDown(event) {
  const node = event.target.closest('.node');
  if (!node) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    openDetail(node.dataset.id);
  }
}

function onNodePointerDown(event) {
  const node = event.target.closest('.node');
  if (!node || event.button !== 0) return;
  event.stopPropagation();
  const task = getTask(node.dataset.id);
  if (!task) return;
  dragState = {
    id: task.id,
    node,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    origX: task.x,
    origY: task.y,
    moved: false,
  };
  node.classList.add('is-dragging');
}

function onWindowPointerMove(event) {
  if (!dragState || event.pointerId !== dragState.pointerId) return;
  const dx = (event.clientX - dragState.startX) / view.scale;
  const dy = (event.clientY - dragState.startY) / view.scale;
  if (!dragState.moved && Math.hypot(event.clientX - dragState.startX, event.clientY - dragState.startY) > 4) {
    dragState.moved = true;
  }
  const task = getTask(dragState.id);
  if (!task) return;
  task.x = Math.round(clamp(dragState.origX + dx, 24, WORLD_W - NODE_W - 24));
  task.y = Math.round(clamp(dragState.origY + dy, 112, WORLD_H - NODE_H - 40));
  dragState.node.style.left = `${task.x}px`;
  dragState.node.style.top = `${task.y}px`;
  renderEdges();
}

function onWindowPointerUp(event) {
  if (!dragState || (event.pointerId !== undefined && event.pointerId !== dragState.pointerId)) return;
  const { id, moved, node } = dragState;
  dragState = null;
  node.classList.remove('is-dragging');
  if (moved) {
    saveState(state, storage);
  } else {
    openDetail(id);
  }
}

function onWheel(event) {
  event.preventDefault();
  const factor = Math.exp(-event.deltaY * 0.0012);
  zoomAt(factor, event.clientX, event.clientY);
}

function onViewportPointerDown(event) {
  if (event.button !== 0 && event.pointerType === 'mouse') return;
  if (event.target.closest('.node, .zoom-controls, .map-legend')) return;
  panState = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    origX: view.x,
    origY: view.y,
  };
  els.mapViewport.classList.add('is-panning');
  try {
    els.mapViewport.setPointerCapture(event.pointerId);
  } catch {
    // Pointer capture desteklenmiyorsa pencere olayları yine çalışır.
  }
}

function onViewportPointerMove(event) {
  if (!panState || event.pointerId !== panState.pointerId) return;
  view.x = panState.origX + (event.clientX - panState.startX);
  view.y = panState.origY + (event.clientY - panState.startY);
  userAdjustedView = true;
  applyView();
}

function onViewportPointerUp(event) {
  if (!panState || (event.pointerId !== undefined && event.pointerId !== panState.pointerId)) return;
  panState = null;
  els.mapViewport.classList.remove('is-panning');
  try {
    els.mapViewport.releasePointerCapture(event.pointerId);
  } catch {
    // yoksay
  }
}

/* ------------------------------ modal olayları --------------------------- */

function onModalClick(event) {
  if (event.target === els.modalRoot) {
    closeModal();
    return;
  }
  const closeBtn = event.target.closest('[data-action="close-modal"]');
  if (closeBtn) {
    closeModal();
    return;
  }
  if (event.target.closest('#reset-confirm')) {
    resetProject();
  }
}

function onModalChange(event) {
  const id = event.target.id;
  if (id === 'connect-from' || id === 'connect-to') hideInlineError('connect-error');
  else if (id === 'task-title' || id === 'task-owner' || id === 'task-duration' || event.target.name === 'prereq') {
    hideInlineError('task-error');
  }
}

function onModalSubmit(event) {
  event.preventDefault();
  if (event.target.id === 'connect-form') submitConnectForm();
  else if (event.target.id === 'task-form') submitTaskForm();
}

/* ------------------------------ genel olaylar ---------------------------- */

function onKeyDown(event) {
  if (event.key !== 'Escape') return;
  if (modalName) {
    closeModal();
  } else if (activePanel) {
    closePanels();
  }
}

function onResize() {
  if (!userAdjustedView) fitMap();
  else applyView();
}

/* ------------------------------ başlatma --------------------------------- */

function cacheElements() {
  const ids = [
    'project-name',
    'project-code',
    'btn-connect',
    'btn-add-task',
    'btn-history',
    'btn-reset',
    'history-count',
    'opening-date',
    'opening-weekday',
    'opening-delta',
    'critical-meta',
    'critical-path',
    'counts',
    'start-meta',
    'map-view',
    'map-viewport',
    'world',
    'edges',
    'nodes-layer',
    'zoom-out',
    'zoom-in',
    'zoom-fit',
    'zoom-label',
    'mobile-view',
    'scrim',
    'detail-panel',
    'history-panel',
    'impact-toast',
    'impact-kicker',
    'impact-title',
    'impact-text',
    'impact-close',
    'modal-root',
    'sr-live',
  ];
  for (const id of ids) els[id.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = $(id);
}

function bindEvents() {
  els.btnConnect.addEventListener('click', () => openModal('connect'));
  els.btnAddTask.addEventListener('click', () => openModal('task'));
  els.btnHistory.addEventListener('click', openHistory);
  els.btnReset.addEventListener('click', () => openModal('reset'));
  els.impactClose.addEventListener('click', hideImpact);
  els.scrim.addEventListener('click', closePanels);

  els.detailPanel.addEventListener('click', onDetailClick);
  els.detailPanel.addEventListener('change', onDetailChange);
  els.historyPanel.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="close-panel"]')) closePanels();
  });

  els.nodesLayer.addEventListener('pointerdown', onNodePointerDown);
  els.nodesLayer.addEventListener('keydown', onNodesKeyDown);

  window.addEventListener('pointermove', onWindowPointerMove);
  window.addEventListener('pointerup', onWindowPointerUp);
  window.addEventListener('pointercancel', onWindowPointerUp);

  els.mapViewport.addEventListener('wheel', onWheel, { passive: false });
  els.mapViewport.addEventListener('pointerdown', onViewportPointerDown);
  els.mapViewport.addEventListener('pointermove', onViewportPointerMove);
  els.mapViewport.addEventListener('pointerup', onViewportPointerUp);
  els.mapViewport.addEventListener('pointercancel', onViewportPointerUp);
  els.zoomIn.addEventListener('click', () => zoomBy(1.2));
  els.zoomOut.addEventListener('click', () => zoomBy(1 / 1.2));
  els.zoomFit.addEventListener('click', fitMap);

  els.mobileView.addEventListener('click', onMobileClick);
  els.mobileView.addEventListener('keydown', onMobileKeyDown);

  els.modalRoot.addEventListener('click', onModalClick);
  els.modalRoot.addEventListener('submit', onModalSubmit);
  els.modalRoot.addEventListener('change', onModalChange);
  els.modalRoot.addEventListener('input', onModalChange);

  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onResize);
}

function init() {
  cacheElements();
  storage = safeStorage();
  state = loadState(storage, new Date());
  saveState(state, storage);
  derive();
  bindEvents();
  renderAll();
  fitMap();
  window.requestAnimationFrame(() => fitMap());
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (!userAdjustedView) fitMap();
    });
  }
}

init();
