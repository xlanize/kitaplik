/* Veri katmanı: IndexedDB'de yerel kayıt + Google Sheets (Apps Script) senkronizasyonu */
(function () {
  const TABLES = ['books', 'sessions', 'quotes', 'settings'];

  const SCHEMA = {
    books: {
      num: ['pages', 'currentPage', 'rating', 'spice', 'year', 'seriesNo', 'addedAt', 'updatedAt'],
      bool: ['favorite', 'owned', 'deleted'],
    },
    sessions: { num: ['pages', 'minutes', 'updatedAt'], bool: ['deleted'] },
    quotes: { num: ['page', 'createdAt', 'updatedAt'], bool: ['deleted', 'favorite'] },
    settings: { num: ['goal', 'updatedAt'], bool: ['deleted'] },
  };

  const STATUSES = {
    reading: { label: 'Okunuyor', short: 'Okunuyor' },
    tbr: { label: 'Okunacak', short: 'Okunacak' },
    read: { label: 'Okundu', short: 'Okundu' },
    dnf: { label: 'Yarım Bırakıldı', short: 'DNF' },
    wishlist: { label: 'İstek Listesi', short: 'İstek' },
  };
  const FORMATS = { physical: 'Basılı', ebook: 'E-kitap', audio: 'Sesli kitap' };

  const DEFAULT_SHELVES = [
    { id: 's1', by: 'status', value: 'reading' },
    { id: 's2', by: 'rating', value: '5' },
    { id: 's3', by: 'status', value: 'tbr' },
    { id: 's4', by: 'favorite', value: 'yes' },
    { id: 's5', by: 'status', value: 'read' },
    { id: 's6', by: 'format', value: 'physical' },
    { id: 's7', by: 'status', value: 'wishlist' },
    { id: 's8', by: 'status', value: 'dnf' },
  ];

  const state = {
    books: {}, sessions: {}, quotes: {}, settings: {},
    dirty: { books: {}, sessions: {}, quotes: {}, settings: {} },
    lastSync: 0,
  };

  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });

  // ---- IndexedDB (tek anahtarlı basit depo) ----
  function idb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('kitaplik', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbGet(key) {
    const db = await idb();
    return new Promise((res, rej) => {
      const r = db.transaction('kv').objectStore('kv').get(key);
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function idbSet(key, val) {
    const db = await idb();
    return new Promise((res, rej) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(val, key);
      tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
    });
  }

  const persist = U.debounce(() => {
    idbSet('state', {
      books: state.books, sessions: state.sessions, quotes: state.quotes, settings: state.settings,
      dirty: state.dirty, lastSync: state.lastSync,
    }).catch((e) => console.error('Kaydetme hatası', e));
  }, 250);

  function normalize(table, rec) {
    const s = SCHEMA[table];
    const out = { ...rec };
    s.num.forEach((k) => { if (k in out) out[k] = out[k] === '' || out[k] == null ? 0 : Number(out[k]) || 0; });
    s.bool.forEach((k) => { if (k in out) out[k] = out[k] === true || out[k] === 'true' || out[k] === 'TRUE'; });
    Object.keys(out).forEach((k) => { if (out[k] == null) out[k] = ''; });
    return out;
  }

  // ---- Yapılandırma (cihaza özel, senkronlanmaz) ----
  const cfg = {
    get: (k, d = '') => { const v = localStorage.getItem('kitaplik.' + k); return v == null ? d : v; },
    set: (k, v) => localStorage.setItem('kitaplik.' + k, v),
  };

  // ---- CRUD ----
  function put(table, rec) {
    const prev = state[table][rec.id] || {};
    const next = normalize(table, { ...prev, ...rec, updatedAt: Date.now() });
    state[table][next.id] = next;
    state.dirty[table][next.id] = true;
    persist(); emit(); scheduleSync();
    return next;
  }
  function remove(table, id) {
    if (!state[table][id]) return;
    put(table, { id, deleted: true });
  }
  const all = (table) => Object.values(state[table]).filter((r) => !r.deleted);
  const get = (table, id) => { const r = state[table][id]; return r && !r.deleted ? r : null; };

  // ---- Ayarlar (senkronlanan) ----
  function settings() {
    const s = state.settings.main || {};
    let shelves = DEFAULT_SHELVES;
    try { if (s.shelves) shelves = JSON.parse(s.shelves); } catch (e) { /* yoksay */ }
    return { goal: s.goal || 24, name: s.name || '', shelves };
  }
  function saveSettings(patch) {
    const cur = settings();
    const next = { ...cur, ...patch };
    put('settings', { id: 'main', goal: next.goal, name: next.name, shelves: JSON.stringify(next.shelves) });
  }

  // ---- Kitaba özgü yardımcılar ----
  function saveBook(data) {
    const isNew = !data.id || !state.books[data.id];
    const rec = { ...data };
    if (!rec.id) rec.id = U.uid();
    if (isNew) {
      rec.addedAt = Date.now();
      rec.status = rec.status || 'tbr';
      rec.format = rec.format || 'physical';
    }
    return put('books', rec);
  }

  function setStatus(book, status) {
    const patch = { id: book.id, status };
    if (status === 'reading' && !book.startDate) patch.startDate = U.today();
    if (status === 'read') {
      if (!book.endDate) patch.endDate = U.today();
      if (!book.startDate) patch.startDate = patch.endDate || book.endDate;
      if (book.pages) patch.currentPage = book.pages;
    }
    return put('books', patch);
  }

  // Okuma ilerlemesini günceller ve aradaki fark kadar seans kaydı oluşturur
  function updateProgress(book, page, minutes = 0, date = U.today()) {
    page = Math.max(0, Math.round(page));
    if (book.pages) page = Math.min(page, book.pages);
    const diff = page - (book.currentPage || 0);
    if (diff > 0 || minutes > 0) {
      put('sessions', { id: U.uid(), bookId: book.id, date, pages: Math.max(0, diff), minutes, note: '' });
    }
    const patch = { id: book.id, currentPage: page };
    if (book.status !== 'reading' && book.status !== 'read' && diff > 0) {
      patch.status = 'reading';
      if (!book.startDate) patch.startDate = date;
    }
    return put('books', patch);
  }

  const progressPct = (b) => {
    if (b.status === 'read') return 100;
    if (!b.pages) return 0;
    return Math.min(100, Math.round(((b.currentPage || 0) / b.pages) * 100));
  };

  // ---- Senkronizasyon ----
  let syncing = false;
  let syncStatus = { state: 'idle', msg: '' };
  const syncUrl = () => cfg.get('syncUrl').trim();

  async function sync({ silent = true } = {}) {
    const url = syncUrl();
    if (!url) { if (!silent) U.toast('Önce Ayarlar\'dan Google Sheets bağlantısını girin.', 'warn'); return false; }
    if (syncing) return false;
    if (!navigator.onLine) { syncStatus = { state: 'offline', msg: 'Çevrimdışı' }; emit(); return false; }
    syncing = true; syncStatus = { state: 'busy', msg: 'Senkronize ediliyor…' }; emit();

    const changes = {}; const sent = {};
    TABLES.forEach((t) => {
      sent[t] = {};
      changes[t] = Object.keys(state.dirty[t]).map((id) => state[t][id]).filter(Boolean);
      changes[t].forEach((r) => { sent[t][r.id] = r.updatedAt; });
    });

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // CORS ön kontrolünü önler
        body: JSON.stringify({ action: 'sync', secret: cfg.get('secret'), changes }),
        redirect: 'follow',
      });
      const j = await res.json();
      if (!j.ok) throw new Error(j.error || 'Bilinmeyen hata');

      TABLES.forEach((t) => {
        // gönderilen ve o sırada değişmemiş kayıtları "kirli" listesinden çıkar
        Object.keys(sent[t]).forEach((id) => {
          if (state[t][id] && state[t][id].updatedAt === sent[t][id]) delete state.dirty[t][id];
        });
        (j.data[t] || []).forEach((raw) => {
          const r = normalize(t, raw);
          const local = state[t][r.id];
          if (!local || (!state.dirty[t][r.id] && r.updatedAt >= (local.updatedAt || 0))) state[t][r.id] = r;
        });
      });
      state.lastSync = Date.now();
      syncStatus = { state: 'ok', msg: 'Senkronize edildi' };
      persist();
      if (!silent) U.toast('Senkronizasyon tamamlandı ✓', 'ok');
      return true;
    } catch (e) {
      console.error(e);
      syncStatus = { state: 'error', msg: 'Hata: ' + e.message };
      if (!silent) U.toast('Senkronizasyon başarısız: ' + e.message, 'err');
      return false;
    } finally {
      syncing = false; emit();
    }
  }
  const scheduleSync = U.debounce(() => sync(), 2500);
  const pendingCount = () => TABLES.reduce((n, t) => n + Object.keys(state.dirty[t]).length, 0);

  async function testConnection(url, secret) {
    const u = `${url}${url.includes('?') ? '&' : '?'}secret=${encodeURIComponent(secret || '')}`;
    const res = await fetch(u);
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || 'Bağlantı reddedildi');
    return true;
  }

  // ---- Yedekleme ----
  function exportJSON() {
    return JSON.stringify({ app: 'kitaplik', version: 1, exportedAt: new Date().toISOString(),
      books: state.books, sessions: state.sessions, quotes: state.quotes, settings: state.settings }, null, 1);
  }
  function importJSON(text) {
    const d = JSON.parse(text);
    let n = 0;
    TABLES.forEach((t) => {
      Object.values(d[t] || {}).forEach((r) => {
        const rec = normalize(t, r);
        const local = state[t][rec.id];
        if (!local || rec.updatedAt > local.updatedAt) { state[t][rec.id] = rec; state.dirty[t][rec.id] = true; n++; }
      });
    });
    persist(); emit(); scheduleSync();
    return n;
  }
  function wipeLocal() {
    TABLES.forEach((t) => { state[t] = {}; state.dirty[t] = {}; });
    state.lastSync = 0; persist(); emit();
  }

  async function load() {
    try {
      const saved = await idbGet('state');
      if (saved) {
        TABLES.forEach((t) => { state[t] = saved[t] || {}; state.dirty[t] = (saved.dirty && saved.dirty[t]) || {}; });
        state.lastSync = saved.lastSync || 0;
      }
    } catch (e) { console.error('Yükleme hatası', e); }
  }

  window.Store = {
    state, TABLES, STATUSES, FORMATS, DEFAULT_SHELVES, cfg,
    load, all, get, put, remove, saveBook, setStatus, updateProgress, progressPct,
    settings, saveSettings, sync, testConnection, pendingCount,
    syncStatus: () => syncStatus, exportJSON, importJSON, wipeLocal,
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    emit,
  };
})();
