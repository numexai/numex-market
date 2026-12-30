// Konak — personel uygulaması: giriş, kabuk, sekmeler, canlı yenileme
import { api, esc, toast, connectLive, brandHtml, monogram, debounce, applyBrand } from './util.js';
import { core, closeModal } from './core.js';

const ROLE_INFO = {
  reception: { label: 'Resepsiyon', desc: 'Takvim, kayıt, giriş-çıkış, misafir hesabı', icon: 'M3 4h18v16H3zM3 9h18M8 4v16' },
  housekeeping: { label: 'Kat görevlisi', desc: 'Odaların temizlik durumu', icon: 'M4 20V9l8-5 8 5v11M9 20v-6h6v6' },
  manager: { label: 'Patron', desc: 'Gelir raporu, ayarlar, yedek', icon: 'M4 20h16M6 20V10M12 20V4M18 20v-7' },
};

const root = document.getElementById('root');
let liveStop = null;
let currentRole = null;
let tabs = [];
let activeTab = null;
let mods = {};

function renderLogin() {
  applyBrand(document.documentElement, '#8a4b2a');
  root.innerHTML = `
  <div class="login-screen">
    <div class="login-box">
      <div class="login-brand">
        <div class="mono">K</div>
        <h1 style="margin-bottom:4px">Konak</h1>
        <div class="muted">Hangi ekranda çalışıyorsunuz?</div>
      </div>
      <div class="role-grid" id="roles">
        ${Object.entries(ROLE_INFO)
          .map(
            ([id, r]) => `<button class="role-card" type="button" data-role="${id}">
            <span class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${r.icon}"/></svg></span>
            <span><b>${esc(r.label)}</b><span>${esc(r.desc)}</span></span>
          </button>`
          )
          .join('')}
      </div>
      <form class="login-form" id="login-form" hidden>
        <input type="password" id="login-pw" placeholder="Şifre" autocomplete="current-password" required>
        <button class="btn primary" type="submit" id="login-btn">Giriş yap</button>
      </form>
      <div class="small muted" style="text-align:center;margin-top:16px"><a href="/">← Otelin tanıtım sayfası</a></div>
    </div>
  </div>`;

  let selected = null;
  const form = document.getElementById('login-form');
  const pw = document.getElementById('login-pw');
  root.querySelectorAll('.role-card').forEach((c) =>
    c.addEventListener('click', () => {
      selected = c.dataset.role;
      root.querySelectorAll('.role-card').forEach((x) => x.classList.toggle('sel', x === c));
      form.hidden = false;
      pw.focus();
    })
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selected) return;
    const btn = document.getElementById('login-btn');
    btn.disabled = true;
    try {
      const res = await api('POST', '/api/login', { role: selected, password: pw.value });
      boot(res.role);
    } catch (err) {
      if (err.code === 'SETUP') {
        location.href = '/kurulum';
        return;
      }
      toast(err.message, 'err');
      pw.select();
    } finally {
      btn.disabled = false;
    }
  });
}

async function loadModules() {
  if (mods.reception) return mods;
  const [reception, housekeeping, manager, settings] = await Promise.all([
    import('./views/reception.js'),
    import('./views/housekeeping.js'),
    import('./views/manager.js'),
    import('./views/settings.js'),
  ]);
  mods = { reception, housekeeping, manager, settings };
  return mods;
}

async function boot(role) {
  currentRole = role;
  const mod = await loadModules();
  const view = document.getElementById('view') || document.createElement('main');
  core.role = role;

  tabs =
    role === 'reception'
      ? [
          { id: 'calendar', label: 'Takvim', mount: mod.reception.mount },
          { id: 'accounts', label: 'Hesaplar', mount: mod.reception.mountAccounts },
        ]
      : role === 'housekeeping'
        ? [{ id: 'rooms', label: 'Odalar', mount: mod.housekeeping.mount }]
        : [
            { id: 'panel', label: 'Panel', mount: mod.manager.mount },
            { id: 'settings', label: 'Ayarlar', mount: mod.settings.mount },
          ];

  root.innerHTML = `
    <header class="topbar">
      <div class="topbar-in">
        <div class="brand" id="brand"><span class="mono">K</span><span>Konak</span></div>
        <div class="spacer"></div>
        <span class="role-pill">${esc(ROLE_INFO[role].label)}</span>
        <button class="btn sm ghost" id="logout">Çıkış</button>
      </div>
    </header>
    <nav class="tabs" id="tabs" aria-label="Ekranlar"></nav>
    <main class="view" id="view"></main>`;

  document.getElementById('logout').addEventListener('click', async () => {
    try {
      await api('POST', '/api/logout');
    } catch {}
    if (liveStop) liveStop();
    location.href = '/panel';
  });

  const drawTabs = () => {
    const nav = document.getElementById('tabs');
    nav.innerHTML = tabs.length > 1 ? tabs.map((t) => `<button class="tab ${t.id === activeTab ? 'on' : ''}" data-tab="${t.id}">${esc(t.label)}</button>`).join('') : '';
    nav.querySelectorAll('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        activeTab = b.dataset.tab;
        openTab();
      })
    );
  };

  const openTab = () => {
    drawTabs();
    closeModal();
    const tab = tabs.find((t) => t.id === activeTab) || tabs[0];
    activeTab = tab.id;
    drawTabs();
    const viewEl = document.getElementById('view');
    viewEl.innerHTML = '';
    core.reloader = null;
    tab.mount(viewEl, { reload: () => core.reload() });
  };

  if (!location.hash || !tabs.some((t) => '#' + t.id === location.hash)) activeTab = tabs[0].id;
  else activeTab = location.hash.slice(1);
  window.addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    if (tabs.some((t) => t.id === id) && id !== activeTab) {
      activeTab = id;
      openTab();
    }
  });

  openTab();

  if (liveStop) liveStop();
  const debouncedReload = debounce(() => core.reload(), 180);
  liveStop = connectLive((d) => {
    if (d.msg) toast(d.msg);
    if (d.scope === 'all' || d.scope === 'settings') debouncedReload();
    else debouncedReload();
  });
}

async function init() {
  try {
    const me = await api('GET', '/api/me');
    if (!me.setupCompleted) {
      location.href = '/kurulum';
      return;
    }
    if (me.role) boot(me.role);
    else renderLogin();
  } catch (err) {
    root.innerHTML = `<div style="padding:60px;text-align:center;color:#5f5348">${esc(err.message)}</div>`;
  }
}

init();
