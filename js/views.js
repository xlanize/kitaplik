/* Sayfa görünümleri */
(function () {
  const { esc, icon, stars, $, $$ } = U;
  const V = {};
  const S = () => Store;

  // ---------- Ortak hesaplamalar ----------
  const books = () => Store.all('books');
  const sessions = () => Store.all('sessions');
  const yearOf = (d) => (d ? Number(String(d).slice(0, 4)) : 0);

  function distinct(field) {
    const m = new Map();
    books().forEach((b) => U.splitList(b[field]).forEach((v) => m.set(v, (m.get(v) || 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => [v, v]);
  }

  const GROUPS = {
    all: { label: 'Tümü', values: () => [['all', 'Tüm kitaplar']], match: () => true },
    status: { label: 'Durum', values: () => Object.entries(Store.STATUSES).map(([k, v]) => [k, v.label]), match: (b, v) => b.status === v },
    rating: {
      label: 'Puan',
      values: () => [['5', '★★★★★'], ['4', '★★★★'], ['3', '★★★'], ['2', '★★'], ['1', '★'], ['0', 'Puansız']],
      match: (b, v) => (v === '0' ? !b.rating : Math.floor(b.rating) === Number(v)),
    },
    genre: { label: 'Tür', values: () => distinct('genres'), match: (b, v) => U.splitList(b.genres).includes(v) },
    tag: { label: 'Etiket', values: () => distinct('tags'), match: (b, v) => U.splitList(b.tags).includes(v) },
    mood: { label: 'Ruh hali', values: () => distinct('mood'), match: (b, v) => U.splitList(b.mood).includes(v) },
    author: { label: 'Yazar', values: () => distinct('author'), match: (b, v) => U.splitList(b.author).includes(v) },
    format: { label: 'Format', values: () => Object.entries(Store.FORMATS), match: (b, v) => b.format === v },
    year: {
      label: 'Okuma yılı',
      values: () => [...new Set(books().filter((b) => b.status === 'read' && b.endDate).map((b) => yearOf(b.endDate)))].sort((a, b) => b - a).map((y) => [String(y), String(y)]),
      match: (b, v) => b.status === 'read' && yearOf(b.endDate) === Number(v),
    },
    favorite: { label: 'Favori', values: () => [['yes', 'Favoriler']], match: (b) => b.favorite },
    spice: { label: 'Spice', values: () => [1, 2, 3, 4, 5].map((n) => [String(n), '🌶'.repeat(n) + (n < 5 ? '+' : '')]), match: (b, v) => b.spice >= Number(v) },
    owned: { label: 'Sahiplik', values: () => [['yes', 'Kitaplığımda'], ['no', 'Sahip olmadıklarım']], match: (b, v) => (v === 'yes' ? b.owned : !b.owned) },
    lent: { label: 'Ödünç', values: () => [['yes', 'Ödünç verilenler']], match: (b) => !!b.lentTo },
    language: { label: 'Dil', values: () => distinct('language'), match: (b, v) => b.language === v },
    series: { label: 'Seri', values: () => distinct('series'), match: (b, v) => b.series === v },
  };
  V.GROUPS = GROUPS;

  function readDays() {
    const map = {};
    sessions().forEach((s) => {
      if (!s.date) return;
      (map[s.date] = map[s.date] || []).push(s);
    });
    return map;
  }

  function streaks(days, year) {
    let best = 0, run = 0;
    const start = `${year}-01-01`;
    const end = year === new Date().getFullYear() ? U.today() : `${year}-12-31`;
    for (let d = start; d <= end; d = U.addDays(d, 1)) {
      if (days[d]) { run++; best = Math.max(best, run); } else run = 0;
    }
    let cur = 0;
    let d = days[U.today()] ? U.today() : U.addDays(U.today(), -1);
    while (days[d]) { cur++; d = U.addDays(d, -1); }
    return { best, current: cur };
  }

  const syncBadge = () => {
    const st = Store.syncStatus();
    const url = Store.cfg.get('syncUrl');
    const pending = Store.pendingCount();
    if (!url) return `<a class="sync-badge off" href="#/settings" title="Senkronizasyon kapalı">${icon('sync', 14)} Yerel</a>`;
    return `<button class="sync-badge ${st.state}" data-syncnow title="${esc(st.msg)} · son: ${U.timeAgo(Store.state.lastSync)}">
      ${icon('sync', 14)} ${st.state === 'busy' ? 'Eşitleniyor' : pending ? pending + ' bekliyor' : st.state === 'error' ? 'Hata' : 'Eşit'}</button>`;
  };

  const header = (title, sub, right = '') => `<header class="page-head">
    <div><h1>${title}</h1><p class="muted">${sub}</p></div>
    <div class="row gap">${right}${syncBadge()}</div></header>`;

  function bindCommon(root) {
    $$('[data-book]', root).forEach((el) => el.addEventListener('click', () => Books.openDetail(el.dataset.book)));
    $$('[data-syncnow]', root).forEach((el) => el.addEventListener('click', () => Store.sync({ silent: false })));
  }

  // ======================================================================
  // RAF GÖRÜNÜMÜ
  // ======================================================================
  const DECOR = ['🪴', '🕯️', '🌵', '☕', '🌸', '🪴', '🏺', '🌿', '🧸', '🍵'];

  V.shelf = (root) => {
    const all = books();
    const mode = Store.cfg.get('shelfMode', 'spines');
    const size = Store.cfg.get('shelfSize', 'M');
    const cfg = Store.settings();
    const read = all.filter((b) => b.status === 'read').length;
    const genres = new Set(); all.forEach((b) => U.splitList(b.genres).forEach((g) => genres.add(g)));
    const reading = all.filter((b) => b.status === 'reading');
    const pctRead = all.length ? Math.round((read / all.length) * 100) : 0;

    const statCells = [
      [all.length, 'Toplam kitap'], [`${read} <small class="ok-text">%${pctRead}</small>`, 'Okundu'],
      [reading.length, 'Şu an okunan'], [all.filter((b) => b.status === 'tbr').length, 'Okunacak'],
      [all.filter((b) => b.favorite).length, 'Favori'], [genres.size, 'Tür'],
    ];

    root.innerHTML = `
      ${header(`${cfg.name ? esc(cfg.name) + '\'in Kitaplığı' : 'Kitaplığım'}`, 'Kişisel okuma koleksiyonun')}
      <div class="toolbar">
        <div class="seg">
          <button class="${mode === 'covers' ? 'on' : ''}" data-mode="covers">${icon('grid', 15)} Kapaklar</button>
          <button class="${mode === 'spines' ? 'on' : ''}" data-mode="spines">${icon('shelf', 15)} Sırtlar</button>
        </div>
        <div class="seg">${['S', 'M', 'L'].map((s) => `<button class="${size === s ? 'on' : ''}" data-size="${s}">${s}</button>`).join('')}</div>
        <button class="btn sm ghost" data-addshelf>${icon('plus', 15)} Raf ekle</button>
        <button class="btn sm ghost" data-scan>${icon('scan', 15)} Barkod tara</button>
      </div>
      <div class="stat-strip">${statCells.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>

      ${reading.length ? `<section class="now-reading"><h3 class="sec">Şu an okuyorum</h3><div class="nr-list">
        ${reading.map((b) => {
          const p = Store.progressPct(b);
          return `<div class="nr-card">${Books.cover(b, 'sm')}<div class="nr-info">
            <b data-book="${b.id}" class="clickable">${esc(b.title)}</b><span class="muted small">${esc(b.author)}</span>
            <div class="bar"><span style="width:${p}%"></span></div>
            <div class="row between small"><span class="muted">${b.currentPage || 0}/${b.pages || '?'} · %${p}</span>
            <span class="row gap-s"><button class="icon-btn sm" data-quick="${b.id}" title="İlerleme ekle">${icon('plus', 14)}</button>
            <button class="icon-btn sm" data-timer="${b.id}" title="Zamanlayıcı">${icon('timer', 14)}</button></span></div>
          </div></div>`;
        }).join('')}</div></section>` : ''}

      ${all.length === 0 ? `<div class="empty"><div class="empty-ill">📚</div><h3>Kitaplığın henüz boş</h3>
        <p class="muted">İlk kitabını arayarak, barkodunu tarayarak ya da elle ekleyerek başla.</p>
        <button class="btn primary" data-add>${icon('plus', 16)} Kitap ekle</button></div>` : ''}

      <div class="shelves size-${size} mode-${mode}">
        ${cfg.shelves.map((sh, i) => renderShelf(sh, i, all, mode)).join('')}
      </div>`;

    bindCommon(root);
    $$('[data-mode]', root).forEach((b) => b.onclick = () => { Store.cfg.set('shelfMode', b.dataset.mode); V.shelf(root); });
    $$('[data-size]', root).forEach((b) => b.onclick = () => { Store.cfg.set('shelfSize', b.dataset.size); V.shelf(root); });
    $$('[data-add]', root).forEach((b) => b.onclick = () => Books.openAdd());
    $$('[data-scan]', root).forEach((b) => b.onclick = () => Books.openAdd('scan'));
    $$('[data-timer]', root).forEach((b) => b.onclick = () => Books.startTimer(b.dataset.timer));
    $$('[data-quick]', root).forEach((b) => b.onclick = () => Books.openSessionForm({ bookId: b.dataset.quick }));
    $('[data-addshelf]', root).onclick = () => {
      const shelves = cfg.shelves.concat([{ id: U.uid(), by: 'genre', value: (GROUPS.genre.values()[0] || [''])[0] || '' }]);
      Store.saveSettings({ shelves });
    };
    $$('.shelf-card', root).forEach((card) => {
      const idx = Number(card.dataset.idx);
      const upd = (patch) => {
        const shelves = cfg.shelves.map((s, i) => (i === idx ? { ...s, ...patch } : s));
        Store.saveSettings({ shelves });
      };
      $('[data-by]', card).onchange = (e) => {
        const by = e.target.value;
        upd({ by, value: (GROUPS[by].values()[0] || [''])[0] });
      };
      $('[data-val]', card).onchange = (e) => upd({ value: e.target.value });
      $('[data-rm]', card).onclick = () => Store.saveSettings({ shelves: cfg.shelves.filter((_, i) => i !== idx) });
      $('[data-up]', card).onclick = () => {
        if (idx === 0) return;
        const s = cfg.shelves.slice(); [s[idx - 1], s[idx]] = [s[idx], s[idx - 1]];
        Store.saveSettings({ shelves: s });
      };
    });
  };

  function renderShelf(sh, i, all, mode) {
    const g = GROUPS[sh.by] || GROUPS.all;
    const values = g.values();
    if (sh.value && !values.find((v) => v[0] === sh.value)) values.unshift([sh.value, sh.value]);
    const list = all.filter((b) => g.match(b, sh.value))
      .sort((a, b) => (b.endDate || '').localeCompare(a.endDate || '') || b.addedAt - a.addedAt);
    const h = U.hash(sh.id);
    const decor = DECOR[h % DECOR.length];
    const decor2 = DECOR[(h >> 4) % DECOR.length];
    const items = list.map((b) => (mode === 'covers'
      ? `<button class="shelf-cover" data-book="${b.id}" title="${esc(b.title)}">${Books.cover(b)}</button>`
      : Books.spine(b))).join('');
    const decorLeft = h % 2 === 0 ? `<span class="decor">${decor}</span>` : '';
    return `<section class="shelf-card" data-idx="${i}">
      <div class="shelf-head">
        <select class="mini-select" data-by aria-label="Raf türü">${Object.entries(GROUPS).map(([k, v]) =>
          `<option value="${k}" ${k === sh.by ? 'selected' : ''}>${v.label}</option>`).join('')}</select>
        <select class="mini-select grow" data-val aria-label="Raf değeri">${values.map(([k, l]) =>
          `<option value="${esc(k)}" ${k === sh.value ? 'selected' : ''}>${esc(l)}</option>`).join('') || '<option>—</option>'}</select>
        <span class="count">${list.length}</span>
        <button class="icon-btn sm" data-up title="Yukarı taşı">↑</button>
        <button class="icon-btn sm" data-rm title="Rafı kaldır">${icon('x', 14)}</button>
      </div>
      <div class="shelf-books">${decorLeft}${items}${list.length ? `<span class="decor">${list.length > 4 ? decor2 : ''}</span>` : '<span class="shelf-empty muted small">Bu raf boş</span>'}</div>
    </section>`;
  }

  // ======================================================================
  // LİSTE / VERİTABANI GÖRÜNÜMÜ
  // ======================================================================
  const lib = { q: '', status: '', genre: '', format: '', sort: 'added', view: 'grid' };

  V.library = (root) => {
    lib.view = Store.cfg.get('libView', 'grid');
    const genres = distinct('genres');
    root.innerHTML = `
      ${header('Kütüphane', 'Tüm kitapların – ara, filtrele, sırala')}
      <div class="toolbar wrap">
        <div class="search-box">${icon('search', 16)}<input class="input" placeholder="Kitap, yazar, ISBN, etiket…" value="${esc(lib.q)}" data-q></div>
        <select class="input sm" data-f="status"><option value="">Tüm durumlar</option>${Object.entries(Store.STATUSES).map(([k, v]) => `<option value="${k}" ${lib.status === k ? 'selected' : ''}>${v.label}</option>`).join('')}<option value="lent" ${lib.status === 'lent' ? 'selected' : ''}>Ödünç verilenler</option><option value="fav" ${lib.status === 'fav' ? 'selected' : ''}>Favoriler</option></select>
        <select class="input sm" data-f="genre"><option value="">Tüm türler</option>${genres.map(([g]) => `<option ${lib.genre === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
        <select class="input sm" data-f="format"><option value="">Tüm formatlar</option>${Object.entries(Store.FORMATS).map(([k, v]) => `<option value="${k}" ${lib.format === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <select class="input sm" data-f="sort">
          ${[['added', 'Son eklenen'], ['title', 'Ada göre'], ['author', 'Yazara göre'], ['rating', 'Puana göre'], ['finished', 'Bitirme tarihi'], ['pages', 'Sayfa sayısı'], ['progress', 'İlerleme']]
            .map(([k, v]) => `<option value="${k}" ${lib.sort === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <div class="seg"><button class="${lib.view === 'grid' ? 'on' : ''}" data-view="grid">${icon('grid', 15)}</button><button class="${lib.view === 'table' ? 'on' : ''}" data-view="table">${icon('list', 15)}</button></div>
        <button class="btn sm ghost" data-csv>${icon('download', 15)} CSV</button>
      </div>
      <div class="lib-results"></div>`;

    const draw = () => {
      const q = lib.q.toLocaleLowerCase('tr');
      let list = books().filter((b) => {
        if (lib.status === 'lent' ? !b.lentTo : lib.status === 'fav' ? !b.favorite : lib.status && b.status !== lib.status) return false;
        if (lib.genre && !U.splitList(b.genres).includes(lib.genre)) return false;
        if (lib.format && b.format !== lib.format) return false;
        if (q && ![b.title, b.author, b.isbn, b.tags, b.genres, b.series, b.publisher, b.mood].join(' ').toLocaleLowerCase('tr').includes(q)) return false;
        return true;
      });
      const cmp = {
        added: (a, b) => b.addedAt - a.addedAt,
        title: (a, b) => a.title.localeCompare(b.title, 'tr'),
        author: (a, b) => (a.author || '').localeCompare(b.author || '', 'tr'),
        rating: (a, b) => b.rating - a.rating,
        finished: (a, b) => (b.endDate || '').localeCompare(a.endDate || ''),
        pages: (a, b) => b.pages - a.pages,
        progress: (a, b) => Store.progressPct(b) - Store.progressPct(a),
      }[lib.sort];
      list.sort(cmp);
      const box = $('.lib-results', root);
      if (!list.length) { box.innerHTML = '<p class="muted center pad">Eşleşen kitap yok.</p>'; return; }
      if (lib.view === 'grid') {
        box.innerHTML = `<div class="book-grid">${list.map((b) => `<button class="book-card" data-book="${b.id}">
          ${Books.cover(b)}
          <div class="bc-info"><b>${esc(b.title)}</b><span class="muted small">${esc(b.author)}</span>
          <div class="row between">${b.rating ? stars(b.rating, 12) : '<span></span>'}${Books.statusPill(b.status)}</div>
          ${b.status === 'reading' ? `<div class="bar thin"><span style="width:${Store.progressPct(b)}%"></span></div>` : ''}</div>
        </button>`).join('')}</div>`;
      } else {
        box.innerHTML = `<div class="table-wrap"><table class="tbl"><thead><tr>
          <th></th><th>Kitap</th><th>Yazar</th><th>Durum</th><th>Puan</th><th>İlerleme</th><th>Tür</th><th>Format</th><th>Sayfa</th><th>Bitiş</th><th>Ödünç</th></tr></thead><tbody>
          ${list.map((b) => `<tr data-book="${b.id}">
            <td>${Books.cover(b, 'xs')}</td><td><b>${esc(b.title)}</b>${b.series ? `<div class="small muted">${esc(b.series)} #${b.seriesNo || ''}</div>` : ''}</td>
            <td>${esc(b.author)}</td><td>${Books.statusPill(b.status)}</td><td>${b.rating ? stars(b.rating, 11) : ''}</td>
            <td><div class="bar thin" style="width:70px"><span style="width:${Store.progressPct(b)}%"></span></div></td>
            <td class="small">${esc(b.genres)}</td><td class="small">${esc(Store.FORMATS[b.format] || '')}</td><td>${b.pages || ''}</td>
            <td class="small">${U.fmtDate(b.endDate)}</td><td class="small">${esc(b.lentTo)}</td></tr>`).join('')}
          </tbody></table></div>`;
      }
      $$('[data-book]', box).forEach((el) => el.addEventListener('click', () => Books.openDetail(el.dataset.book)));
    };
    draw();
    bindCommon($('.page-head', root));
    $('[data-q]', root).addEventListener('input', U.debounce((e) => { lib.q = e.target.value; draw(); }, 150));
    $$('[data-f]', root).forEach((s) => s.onchange = () => { lib[s.dataset.f] = s.value; draw(); });
    $$('[data-view]', root).forEach((b) => b.onclick = () => { Store.cfg.set('libView', b.dataset.view); V.library(root); });
    $('[data-csv]', root).onclick = () => {
      const cols = ['title', 'author', 'status', 'rating', 'pages', 'currentPage', 'genres', 'tags', 'mood', 'format', 'isbn', 'publisher', 'year', 'series', 'seriesNo', 'startDate', 'endDate', 'review', 'lentTo'];
      U.download(`kitaplik-${U.today()}.csv`, '﻿' + U.toCSV([cols].concat(books().map((b) => cols.map((c) => b[c])))), 'text/csv');
    };
  };

  // ======================================================================
  // TAKVİM / OKUMA SERİSİ
  // ======================================================================
  const cal = { year: new Date().getFullYear(), month: new Date().getMonth() };

  V.calendar = (root) => {
    const days = readDays();
    const { best, current } = streaks(days, cal.year);
    const goal = Store.settings().goal;
    const finishedYear = books().filter((b) => b.status === 'read' && yearOf(b.endDate) === cal.year).length;
    const goalPct = goal ? Math.min(100, Math.round((finishedYear / goal) * 100)) : 0;
    const daysInYear = Object.keys(days).filter((d) => yearOf(d) === cal.year).length;

    const first = new Date(cal.year, cal.month, 1);
    const offset = (first.getDay() + 6) % 7; // Pazartesi başlangıç
    const dim = new Date(cal.year, cal.month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < offset; i++) cells.push('<div class="cal-cell pad-cell"></div>');
    const today = U.today();
    for (let d = 1; d <= dim; d++) {
      const key = `${cal.year}-${String(cal.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const ss = days[key];
      let cover = '';
      if (ss) {
        const top = ss.slice().sort((a, b) => (b.pages + b.minutes) - (a.pages + a.minutes))[0];
        const bk = Store.get('books', top.bookId);
        if (bk) cover = Books.cover(bk, 'cal');
      }
      const pages = ss ? ss.reduce((n, s) => n + (s.pages || 0), 0) : 0;
      cells.push(`<button class="cal-cell ${ss ? 'read' : ''} ${key === today ? 'today' : ''} ${key > today ? 'future' : ''}" data-day="${key}"
        data-tip="${U.fmtDate(key)}${ss ? ` · ${pages} sayfa` : ' · okuma yok'}"><span class="cal-d">${d}</span>${cover}</button>`);
    }

    let insight = 'Bugün birkaç sayfa okuyarak serini başlat!';
    if (current > 0 && current >= best) insight = `Şu an bu yılın en uzun serisindesin: ${current} gün! 🔥`;
    else if (current > 0) insight = `${current} günlük serin devam ediyor. Rekoruna ${best - current + 1} gün kaldı.`;
    else if (best > 0) insight = `Bu yılki rekorun ${best} gün. Bugün okuyup yeni bir seri başlat!`;

    // Yıllık ısı haritası
    const heat = [];
    const jan1 = new Date(cal.year, 0, 1);
    const hOffset = (jan1.getDay() + 6) % 7;
    for (let i = 0; i < hOffset; i++) heat.push('<i class="h0 blank"></i>');
    const maxP = Math.max(1, ...Object.entries(days).filter(([d]) => yearOf(d) === cal.year).map(([, ss]) => ss.reduce((n, s) => n + s.pages, 0)));
    for (let d = `${cal.year}-01-01`; yearOf(d) === cal.year; d = U.addDays(d, 1)) {
      const p = days[d] ? days[d].reduce((n, s) => n + s.pages, 0) : 0;
      const lvl = !days[d] ? 0 : p === 0 ? 1 : Math.min(4, 1 + Math.ceil((p / maxP) * 3));
      heat.push(`<i class="h${lvl}" data-tip="${U.fmtDate(d)} · ${days[d] ? p + ' sayfa' : 'okuma yok'}"></i>`);
    }

    root.innerHTML = `
      ${header('Okuma Takvimi', 'Serini koru, her günü kitapla işaretle', `<button class="btn sm primary" data-log>${icon('plus', 15)} Okuma kaydı</button>`)}
      <div class="cal-layout">
        <section class="card cal-card">
          <div class="row between wrap">
            <div><div class="small muted">En iyi okuma serisi</div><div class="big-num">${best}</div><div class="small">gün · ${cal.year}</div></div>
            <div class="right"><div class="small muted">Mevcut seri</div><div class="big-num alt">${current}</div><div class="small">gün</div></div>
          </div>
          <div class="row between mt">
            <button class="icon-btn" data-y="-1">‹</button><b>${cal.year}</b><button class="icon-btn" data-y="1">›</button>
          </div>
          <div class="month-chips">${U.MONTHS.map((m, i) => `<button class="mchip ${i === cal.month ? 'on' : ''}" data-m="${i}">${m}</button>`).join('')}</div>
          <div class="cal-grid head">${U.DAYS_SHORT.map((d) => `<span>${d}</span>`).join('')}</div>
          <div class="cal-grid">${cells.join('')}</div>
          <div class="legend mt"><span><i class="lg read"></i>Okunan gün</span><span><i class="lg today"></i>Bugün</span><span><i class="lg"></i>Okuma yok</span></div>
          <div class="insight mt">${icon('sparkle', 16)} <div><b>Okur içgörüsü</b><p>${esc(insight)}</p></div></div>
        </section>
        <aside class="cal-side">
          <section class="card goal-card">
            <h3 class="sec">${cal.year} okuma hedefi</h3>
            ${ring(goalPct, `${finishedYear}/${goal}`)}
            <p class="small muted center">${goal - finishedYear > 0 ? `Hedefe ${goal - finishedYear} kitap kaldı` : 'Hedef tamamlandı! 🎉'}</p>
            <div class="row center gap-s"><button class="btn sm ghost" data-goal>Hedefi değiştir</button></div>
          </section>
          <section class="card">
            <h3 class="sec">Bu yıl</h3>
            <div class="mini-stats"><div><b>${daysInYear}</b><span>okunan gün</span></div>
            <div><b>${U.fmtNum(sessions().filter((s) => yearOf(s.date) === cal.year).reduce((n, s) => n + s.pages, 0))}</b><span>sayfa</span></div>
            <div><b>${U.fmtMinutes(sessions().filter((s) => yearOf(s.date) === cal.year).reduce((n, s) => n + s.minutes, 0))}</b><span>saat</span></div></div>
          </section>
          <section class="card">
            <h3 class="sec">Alışkanlık haritası</h3>
            <div class="heat">${heat.join('')}</div>
            <div class="legend small mt-s"><span>Az</span><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span>Çok</span></div>
          </section>
        </aside>
      </div>`;

    bindCommon(root);
    $$('[data-m]', root).forEach((b) => b.onclick = () => { cal.month = Number(b.dataset.m); V.calendar(root); });
    $$('[data-y]', root).forEach((b) => b.onclick = () => { cal.year += Number(b.dataset.y); V.calendar(root); });
    $('[data-log]', root).onclick = () => Books.openSessionForm({});
    $('[data-goal]', root).onclick = () => editGoal();
    $$('[data-day]', root).forEach((b) => b.onclick = () => dayModal(b.dataset.day, days[b.dataset.day] || []));
    const mc = $('.month-chips .on', root); if (mc) mc.scrollIntoView({ inline: 'center', block: 'nearest' });
  };

  function dayModal(day, ss) {
    const m = U.modal(`<h3 class="m-title">${U.fmtDate(day)}</h3>
      ${ss.length ? ss.map((s) => { const b = Store.get('books', s.bookId); return `<div class="result">${b ? Books.cover(b, 'sm') : ''}
        <div class="r-info"><b>${esc(b ? b.title : 'Silinmiş kitap')}</b><span class="muted small">${s.pages} sayfa${s.minutes ? ' · ' + s.minutes + ' dk' : ''}</span></div>
        <button class="icon-btn sm" data-del="${s.id}">${icon('trash', 14)}</button></div>`; }).join('') : '<p class="muted">Bu gün okuma kaydı yok.</p>'}
      <div class="row end mt"><button class="btn primary" data-add>${icon('plus', 15)} Bu güne kayıt ekle</button></div>`);
    $('[data-add]', m.el).onclick = () => { m.close(); Books.openSessionForm({ date: day }); };
    $$('[data-del]', m.el).forEach((b) => b.onclick = () => { Store.remove('sessions', b.dataset.del); m.close(); });
  }

  function editGoal() {
    const m = U.modal(`<h3 class="m-title">Yıllık okuma hedefi</h3>
      <form class="row gap"><input class="input grow" type="number" min="1" name="goal" value="${Store.settings().goal}"><button class="btn primary">Kaydet</button></form>`);
    $('form', m.el).onsubmit = (e) => { e.preventDefault(); Store.saveSettings({ goal: Number(e.target.goal.value) || 12 }); m.close(); };
  }

  function ring(pct, label) {
    const r = 52, c = 2 * Math.PI * r;
    return `<svg class="ring" viewBox="0 0 120 120" role="img" aria-label="%${pct}">
      <circle cx="60" cy="60" r="${r}" class="ring-bg"/>
      <circle cx="60" cy="60" r="${r}" class="ring-fg" stroke-dasharray="${(pct / 100) * c} ${c}" transform="rotate(-90 60 60)"/>
      <text x="60" y="58" class="ring-t">${label}</text><text x="60" y="76" class="ring-s">%${pct}</text></svg>`;
  }

  // ======================================================================
  // İSTATİSTİK / YILLIK ÖZET
  // ======================================================================
  const st = { year: new Date().getFullYear(), finder: '' };

  function barChart(data, { height = 150, unit = '' } = {}) {
    const max = Math.max(1, ...data.map((d) => d.v));
    return `<div class="bars" style="--bh:${height}px">${data.map((d) => `
      <div class="bar-col" data-tip="${esc(d.tip || `${d.l}: ${d.v}${unit}`)}">
        <span class="bar-val">${d.v ? U.fmtNum(d.v) : ''}</span>
        <span class="bar-fill ${d.hi ? 'hi' : ''}" style="height:${(d.v / max) * 100}%"></span>
        <span class="bar-lbl">${esc(d.l)}</span></div>`).join('')}</div>`;
  }

  function donut(parts) {
    const total = parts.reduce((n, p) => n + p.v, 0);
    const r = 46, c = 2 * Math.PI * r;
    let acc = 0;
    const segs = total ? parts.filter((p) => p.v).map((p) => {
      const len = (p.v / total) * c;
      const gap = parts.filter((x) => x.v).length > 1 ? 2 : 0;
      const s = `<circle cx="60" cy="60" r="${r}" class="donut-seg" stroke="${p.color}" stroke-dasharray="${Math.max(0, len - gap)} ${c}"
        stroke-dashoffset="${-acc}" transform="rotate(-90 60 60)"><title>${esc(p.l)}: ${p.v}</title></circle>`;
      acc += len;
      return s;
    }).join('') : `<circle cx="60" cy="60" r="${r}" class="ring-bg"/>`;
    return `<div class="donut-wrap"><svg class="donut" viewBox="0 0 120 120">${segs}
      <text x="60" y="60" class="ring-t">${total}</text><text x="60" y="76" class="ring-s">kitap</text></svg>
      <ul class="legend-list">${parts.map((p) => `<li data-tip="${esc(p.l)}: ${p.v}"><i style="background:${p.color}"></i>${esc(p.l)}<b>${p.v}</b></li>`).join('')}</ul></div>`;
  }

  const top = (arr) => {
    const m = new Map();
    arr.forEach((x) => x && m.set(x, (m.get(x) || 0) + 1));
    const s = [...m.entries()].sort((a, b) => b[1] - a[1]);
    return s[0] ? s[0][0] : '—';
  };

  V.stats = (root) => {
    const y = st.year;
    const all = books();
    const fin = all.filter((b) => b.status === 'read' && yearOf(b.endDate) === y);
    const ys = sessions().filter((s) => yearOf(s.date) === y);
    const pages = fin.reduce((n, b) => n + (b.pages || 0), 0);
    const sesPages = ys.reduce((n, s) => n + s.pages, 0);
    const minutes = ys.reduce((n, s) => n + s.minutes, 0);
    const rated = fin.filter((b) => b.rating);
    const avg = rated.length ? (rated.reduce((n, b) => n + b.rating, 0) / rated.length) : 0;
    const quotes = Store.all('quotes');
    const favQuotes = quotes.filter((q) => q.favorite);
    const hq = (favQuotes.length ? favQuotes : quotes)[Math.floor(Math.random() * Math.max(1, (favQuotes.length ? favQuotes : quotes).length))];
    const hqBook = hq && Store.get('books', hq.bookId);
    const goal = Store.settings().goal;
    const years = [...new Set([new Date().getFullYear(), ...all.map((b) => yearOf(b.endDate)).filter(Boolean)])].sort((a, b) => b - a);

    const byMonth = U.MONTHS_SHORT.map((l, i) => ({ l, v: fin.filter((b) => Number(b.endDate.slice(5, 7)) === i + 1).length }));
    const maxM = Math.max(...byMonth.map((m) => m.v));
    byMonth.forEach((m) => { m.hi = m.v && m.v === maxM; m.tip = `${m.l}: ${m.v} kitap`; });
    const pagesMonth = U.MONTHS_SHORT.map((l, i) => ({ l, v: ys.filter((s) => Number(s.date.slice(5, 7)) === i + 1).reduce((n, s) => n + s.pages, 0) }));
    pagesMonth.forEach((m) => { m.tip = `${m.l}: ${U.fmtNum(m.v)} sayfa`; });
    const ratingDist = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((r) => ({ l: String(r).replace('.', ','), v: fin.filter((b) => b.rating === r).length, tip: `${r} yıldız: ${fin.filter((b) => b.rating === r).length} kitap` }));

    const COLORS = { reading: 'var(--c1)', read: 'var(--c2)', tbr: 'var(--c3)', wishlist: 'var(--c4)', dnf: 'var(--c5)' };
    const statusParts = ['reading', 'read', 'tbr', 'wishlist', 'dnf'].map((k) => ({ l: Store.STATUSES[k].label, v: all.filter((b) => b.status === k).length, color: COLORS[k] }));

    const genreCounts = new Map();
    fin.forEach((b) => U.splitList(b.genres).forEach((g) => genreCounts.set(g, (genreCounts.get(g) || 0) + 1)));
    const genreTop = [...genreCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    const gMax = Math.max(1, ...genreTop.map((g) => g[1]));

    const withDays = fin.filter((b) => b.startDate && b.endDate).map((b) => ({ b, d: Math.max(1, Math.round((U.parseYmd(b.endDate) - U.parseYmd(b.startDate)) / 86400000) + 1) }));
    const fastest = withDays.sort((a, b) => a.d - b.d)[0];
    const longest = fin.slice().sort((a, b) => b.pages - a.pages)[0];
    const topMonthIdx = maxM ? byMonth.findIndex((m) => m.v === maxM) : -1;

    if (!st.finder || !fin.find((b) => b.id === st.finder)) st.finder = fin[0] ? fin[0].id : '';
    const fb = st.finder && Store.get('books', st.finder);

    const tiles = [
      ['Biten kitap', fin.length], ['Okunan sayfa', U.fmtNum(Math.max(sesPages, pages))], ['Ort. puan', avg ? avg.toFixed(2).replace('.', ',') : '—'],
      ['Okuma süresi', U.fmtMinutes(minutes)], ['Okunacak', all.filter((b) => b.status === 'tbr').length], ['Favori', fin.filter((b) => b.favorite).length],
      ['Yarım bırakılan', all.filter((b) => b.status === 'dnf' && yearOf(b.endDate || b.startDate) === y).length], ['Alıntı', quotes.filter((q) => yearOf(U.ymd(new Date(q.createdAt || 0))) === y).length],
    ];
    const tops = [
      ['En çok tür', top(fin.flatMap((b) => U.splitList(b.genres)))], ['En verimli ay', topMonthIdx >= 0 ? U.MONTHS[topMonthIdx] : '—'],
      ['En çok format', Store.FORMATS[top(fin.map((b) => b.format))] || '—'], ['En çok yazar', top(fin.flatMap((b) => U.splitList(b.author)))],
    ];

    root.innerHTML = `
      ${header('Yıllık Özet', 'Okuma yılın, otomatik hazırlandı', `<select class="input sm" data-year>${years.map((yy) => `<option ${yy === y ? 'selected' : ''}>${yy}</option>`).join('')}</select>`)}
      <section class="wrap-hero card">
        <div><div class="small muted upper">Okuma yılın</div><h2 class="serif">${y} <em>— şimdiye kadar</em></h2>
        ${hq ? `<p class="hero-quote">“${esc(hq.text.length > 220 ? hq.text.slice(0, 220) + '…' : hq.text)}”<span>— ${esc(hqBook ? hqBook.title : '')}</span></p>` : '<p class="muted small">Alıntı ekledikçe burada görünecek.</p>'}</div>
        <div class="hero-ring">${ring(goal ? Math.min(100, Math.round((fin.length / goal) * 100)) : 0, `${fin.length}/${goal}`)}<span class="small muted">yıllık hedef</span></div>
      </section>

      <div class="tiles">${tiles.map(([l, v]) => `<div class="tile"><span>${l}</span><b>${v}</b></div>`).join('')}</div>
      <div class="tiles tops">${tops.map(([l, v]) => `<div class="tile"><span>${l}</span><b class="serif">${esc(v)}</b></div>`).join('')}</div>

      <div class="stat-grid">
        <section class="card"><h3 class="sec">Aylara göre biten kitaplar</h3>${barChart(byMonth)}</section>
        <section class="card"><h3 class="sec">Durum dağılımı (tüm kitaplık)</h3>${donut(statusParts)}</section>
        <section class="card"><h3 class="sec">Aylık okunan sayfa</h3>${barChart(pagesMonth)}</section>
        <section class="card"><h3 class="sec">Puan dağılımı</h3>${barChart(ratingDist, { height: 120 })}</section>

        <section class="card finder">
          <div class="row between"><h3 class="sec">Kitap bulucu</h3>
          <select class="input sm" data-finder>${fin.map((b) => `<option value="${b.id}" ${b.id === st.finder ? 'selected' : ''}>${esc(b.title)}</option>`).join('') || '<option>—</option>'}</select></div>
          ${fb ? `<div class="finder-body" data-book="${fb.id}">${Books.cover(fb, 'lg')}<div>
            <h3 class="serif">${esc(fb.title)}</h3><div class="muted">${esc(fb.author)}</div>
            <dl class="meta tight">
              <div><dt>Puan</dt><dd>${fb.rating ? stars(fb.rating, 13) : '—'}</dd></div>
              <div><dt>Tarih</dt><dd>${U.fmtDate(fb.startDate)} → ${U.fmtDate(fb.endDate)}</dd></div>
              <div><dt>Okuma süresi</dt><dd>${fb.startDate && fb.endDate ? Math.max(1, Math.round((U.parseYmd(fb.endDate) - U.parseYmd(fb.startDate)) / 86400000) + 1) + ' gün' : '—'}</dd></div>
              <div><dt>Uzunluk</dt><dd>${fb.pages || '—'} sayfa</dd></div>
              <div><dt>Format</dt><dd>${esc(Store.FORMATS[fb.format] || '')}</dd></div>
              <div><dt>Tür</dt><dd>${esc(fb.genres)}</dd></div>
            </dl>
            ${fb.review ? `<p class="review small">${esc(fb.review)}</p>` : ''}</div></div>` : '<p class="muted small">Bu yıl bitirilen kitap yok.</p>'}
        </section>

        <section class="card">
          <h3 class="sec">Tür rafı</h3>
          <div class="genre-shelf">${genreTop.map(([g, n]) => `<div class="gs-book" style="--h:${U.hash(g) % 360};height:${40 + (n / gMax) * 60}%" data-tip="${esc(g)}: ${n} kitap"><span>${esc(g)}</span></div>`).join('') || '<p class="muted small">Tür bilgisi olan biten kitap yok.</p>'}<span class="decor">🪴</span></div>
          <div class="mini-stats mt">
            <div><b>${fin.length ? Math.round(pages / fin.length) : 0}</b><span>ort. sayfa</span></div>
            <div><b class="ellipsis">${longest ? esc(longest.title) : '—'}</b><span>en uzun kitap</span></div>
            <div><b class="ellipsis">${fastest ? fastest.d + ' gün' : '—'}</b><span>en hızlı bitirilen</span></div>
          </div>
        </section>
      </div>`;

    bindCommon(root);
    $('[data-year]', root).onchange = (e) => { st.year = Number(e.target.value); V.stats(root); };
    const f = $('[data-finder]', root); if (f) f.onchange = (e) => { st.finder = e.target.value; V.stats(root); };
  };

  // ======================================================================
  // ALINTILAR
  // ======================================================================
  const qs = { q: '', fav: false };
  V.quotes = (root) => {
    root.innerHTML = `
      ${header('Alıntılar', 'Altını çizdiğin cümleler', `<button class="btn sm primary" data-add>${icon('plus', 15)} Alıntı ekle</button>`)}
      <div class="toolbar">
        <div class="search-box">${icon('search', 16)}<input class="input" placeholder="Alıntılarda ara…" value="${esc(qs.q)}" data-q></div>
        <label class="check"><input type="checkbox" data-fav ${qs.fav ? 'checked' : ''}> Sadece favoriler</label>
      </div>
      <div class="quotes-grid"></div>`;
    const draw = () => {
      const q = qs.q.toLocaleLowerCase('tr');
      const list = Store.all('quotes').filter((x) => (!qs.fav || x.favorite)).map((x) => ({ x, b: Store.get('books', x.bookId) }))
        .filter(({ x, b }) => !q || (x.text + ' ' + (b ? b.title + ' ' + b.author : '')).toLocaleLowerCase('tr').includes(q))
        .sort((a, b) => (b.x.createdAt || 0) - (a.x.createdAt || 0));
      $('.quotes-grid', root).innerHTML = list.map(({ x, b }) => `<figure class="quote-card" data-q="${x.id}">
        <blockquote>“${esc(x.text)}”</blockquote>
        <figcaption>${x.favorite ? '♥ ' : ''}<b>${esc(b ? b.title : '')}</b>${b && b.author ? ' · ' + esc(b.author) : ''}${x.page ? ` · s. ${x.page}` : ''}</figcaption>
        ${x.note ? `<p class="small muted">${esc(x.note)}</p>` : ''}</figure>`).join('') || '<p class="muted center pad">Henüz alıntı yok. Bir kitabın detayından ya da yukarıdaki düğmeden ekleyebilirsin.</p>';
      $$('[data-q]', $('.quotes-grid', root)).forEach((el) => el.onclick = () => Books.openQuoteForm(Store.get('quotes', el.dataset.q)));
    };
    draw();
    bindCommon(root);
    $('[data-add]', root).onclick = () => Books.openQuoteForm({});
    $('input[data-q]', root).addEventListener('input', U.debounce((e) => { qs.q = e.target.value; draw(); }, 150));
    $('[data-fav]', root).onchange = (e) => { qs.fav = e.target.checked; draw(); };
  };

  // ======================================================================
  // AYARLAR
  // ======================================================================
  V.settings = (root) => {
    const s = Store.settings();
    const theme = Store.cfg.get('theme', 'night');
    const st = Store.syncStatus();
    root.innerHTML = `
      ${header('Ayarlar', 'Tema, hedef, senkronizasyon ve yedekleme')}
      <div class="settings">
        <section class="card">
          <h3 class="sec">Genel</h3>
          <form class="form-grid" data-general>
            <label class="field"><span>Adın (başlıkta görünür)</span><input class="input" name="name" value="${esc(s.name)}"></label>
            <label class="field"><span>Yıllık okuma hedefi</span><input class="input" type="number" min="1" name="goal" value="${s.goal}"></label>
            <div class="field span2"><span>Tema</span><div class="themes">
              ${[['night', 'Gece'], ['pink', 'Pembe'], ['plum', 'Bordo'], ['sage', 'Adaçayı']].map(([k, l]) => `<button type="button" class="theme-btn t-${k} ${theme === k ? 'on' : ''}" data-theme="${k}"><i></i>${l}</button>`).join('')}
            </div></div>
            <div class="row end span2"><button class="btn primary">Kaydet</button></div>
          </form>
        </section>

        <section class="card">
          <h3 class="sec">Google Sheets ile ortak kayıt</h3>
          <p class="small muted">Tüm cihazlarınız (PC, telefon) ve isterseniz aileniz aynı Google Sheet'i veritabanı olarak kullanır.
          Bağlantı yoksa veriler yalnızca bu cihazda saklanır; çevrimdışıyken yapılan değişiklikler bağlantı gelince gönderilir.</p>
          <form class="form-grid one" data-sync>
            <label class="field"><span>Apps Script Web App URL'si</span><input class="input" name="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(Store.cfg.get('syncUrl'))}"></label>
            <label class="field"><span>Parola (Code.gs içindeki SECRET, isteğe bağlı)</span><input class="input" name="secret" type="password" value="${esc(Store.cfg.get('secret'))}"></label>
            <div class="row gap wrap"><button class="btn primary">Kaydet ve eşitle</button><button type="button" class="btn ghost" data-test>Bağlantıyı test et</button>
              <button type="button" class="btn ghost" data-disconnect>Bağlantıyı kaldır</button></div>
            <p class="small">Durum: <b>${esc(st.msg || (Store.cfg.get('syncUrl') ? 'Hazır' : 'Kapalı'))}</b> · Son eşitleme: ${U.timeAgo(Store.state.lastSync)} · Bekleyen değişiklik: ${Store.pendingCount()}</p>
          </form>
          <details class="mt"><summary><b>Kurulum adımları</b></summary>
            <ol class="small steps">
              <li>Google Drive'da yeni bir <b>Google E-Tablo</b> oluşturun (ör. "Kitaplık").</li>
              <li><b>Uzantılar → Apps Komut Dosyası</b>'nı açın, oradaki kodu silip aşağıdaki <code>Code.gs</code> içeriğini yapıştırın ve kaydedin.</li>
              <li><b>Dağıt → Yeni dağıtım → Tür: Web uygulaması</b>. "Şu kullanıcı olarak çalıştır: <b>Ben</b>", "Erişimi olanlar: <b>Herkes</b>" seçin ve dağıtın, izinleri onaylayın.</li>
              <li>Verilen <code>…/exec</code> ile biten URL'yi yukarıya yapıştırın. Diğer cihazlarda da aynı URL'yi girin.</li>
              <li>Güvenlik için Code.gs'teki <code>SECRET</code> değerine bir parola yazıp yeniden dağıtın (Dağıtımları yönet → Düzenle → Yeni sürüm) ve aynı parolayı buraya girin.</li>
            </ol>
            <button class="btn sm ghost" data-copycode>${icon('download', 14)} Code.gs içeriğini kopyala</button>
          </details>
        </section>

        <section class="card">
          <h3 class="sec">Yedekleme ve içe aktarma</h3>
          <div class="row gap wrap">
            <button class="btn ghost" data-export>${icon('download', 15)} JSON yedek indir</button>
            <label class="btn ghost file-btn">${icon('upload', 15)} JSON yedek yükle<input type="file" accept=".json,application/json" hidden data-import></label>
            <label class="btn ghost file-btn">${icon('upload', 15)} Goodreads CSV içe aktar<input type="file" accept=".csv,text/csv" hidden data-goodreads></label>
            <button class="btn ghost" data-demo>${icon('sparkle', 15)} Örnek kitaplar ekle</button>
          </div>
          <p class="small muted mt">Goodreads: Hesabım → Import and export → Export Library ile alınan CSV dosyasını yükleyin.</p>
          <hr>
          <button class="btn ghost danger-text" data-wipe>${icon('trash', 15)} Bu cihazdaki verileri temizle</button>
          <p class="small muted">Sheets'teki veriler silinmez; sonraki eşitlemede geri yüklenir.</p>
        </section>
      </div>`;

    bindCommon(root);
    $$('[data-theme]', root).forEach((b) => b.onclick = () => { Store.cfg.set('theme', b.dataset.theme); App.applyTheme(); V.settings(root); });
    $('[data-general]', root).onsubmit = (e) => {
      e.preventDefault();
      Store.saveSettings({ name: e.target.name.value.trim(), goal: Number(e.target.goal.value) || 24 });
      U.toast('Kaydedildi', 'ok');
    };
    const sf = $('[data-sync]', root);
    sf.onsubmit = async (e) => {
      e.preventDefault();
      Store.cfg.set('syncUrl', sf.url.value.trim());
      Store.cfg.set('secret', sf.secret.value);
      // ilk bağlantıda tüm yerel kayıtları gönder
      Store.TABLES.forEach((t) => Object.keys(Store.state[t]).forEach((id) => { Store.state.dirty[t][id] = true; }));
      await Store.sync({ silent: false });
    };
    $('[data-test]', root).onclick = async () => {
      try { await Store.testConnection(sf.url.value.trim(), sf.secret.value); U.toast('Bağlantı başarılı ✓', 'ok'); }
      catch (err) { U.toast('Bağlantı hatası: ' + err.message, 'err'); }
    };
    $('[data-disconnect]', root).onclick = () => { Store.cfg.set('syncUrl', ''); U.toast('Bağlantı kaldırıldı'); V.settings(root); };
    $('[data-copycode]', root).onclick = async () => {
      try {
        const txt = await (await fetch('apps-script/Code.gs')).text();
        await navigator.clipboard.writeText(txt);
        U.toast('Code.gs panoya kopyalandı', 'ok');
      } catch (err) { U.toast('Kopyalanamadı. Proje klasöründeki apps-script/Code.gs dosyasını açın.', 'warn'); }
    };
    $('[data-export]', root).onclick = () => U.download(`kitaplik-yedek-${U.today()}.json`, Store.exportJSON());
    $('[data-import]', root).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { const n = Store.importJSON(await f.text()); U.toast(`${n} kayıt içe aktarıldı`, 'ok'); } catch (err) { U.toast('Geçersiz dosya', 'err'); }
    };
    $('[data-goodreads]', root).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const n = importGoodreads(await f.text());
      U.toast(`${n} kitap Goodreads'ten aktarıldı`, 'ok');
    };
    $('[data-demo]', root).onclick = () => { addDemo(); U.toast('Örnek kitaplar eklendi', 'ok'); };
    $('[data-wipe]', root).onclick = async () => {
      if (await U.confirm('Bu cihazdaki tüm kitaplık verisi silinecek.', 'Temizle')) { Store.wipeLocal(); U.toast('Yerel veriler temizlendi'); }
    };
  };

  function importGoodreads(text) {
    const rows = U.parseCSV(text.replace(/^﻿/, ''));
    const head = rows.shift() || [];
    const ix = (n) => head.indexOf(n);
    const g = (r, n) => (ix(n) >= 0 ? (r[ix(n)] || '').trim() : '');
    const shelfMap = { read: 'read', 'currently-reading': 'reading', 'to-read': 'tbr' };
    const existing = new Set(books().map((b) => (b.title + '|' + b.author).toLowerCase()));
    let n = 0;
    rows.forEach((r) => {
      const title = g(r, 'Title'); if (!title) return;
      const author = g(r, 'Author');
      if (existing.has((title + '|' + author).toLowerCase())) return;
      const isbn = (g(r, 'ISBN13') || g(r, 'ISBN')).replace(/[="]/g, '');
      const ex = g(r, 'Exclusive Shelf');
      const shelves = U.splitList(g(r, 'Bookshelves')).filter((s) => !shelfMap[s]);
      const fmt = (d) => (d ? d.replace(/\//g, '-') : '');
      Store.saveBook({
        title, author, isbn, pages: Number(g(r, 'Number of Pages')) || 0, publisher: g(r, 'Publisher'),
        year: Number(g(r, 'Original Publication Year') || g(r, 'Year Published')) || 0,
        rating: Number(g(r, 'My Rating')) || 0, status: shelfMap[ex] || 'tbr', tags: shelves.join(', '),
        endDate: ex === 'read' ? fmt(g(r, 'Date Read')) : '', startDate: '', review: g(r, 'My Review').replace(/<br\s*\/?>/g, '\n'),
        owned: Number(g(r, 'Owned Copies')) > 0, format: 'physical',
        cover: isbn ? `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false` : '',
      });
      n++;
    });
    return n;
  }

  function addDemo() {
    const y = new Date().getFullYear();
    const demo = [
      ['Kürk Mantolu Madonna', 'Sabahattin Ali', 160, 'Roman, Klasik', 'read', 5, `${y}-01-12`, '9789753638029'],
      ['Tutunamayanlar', 'Oğuz Atay', 724, 'Roman, Klasik', 'reading', 0, '', '9789754700114'],
      ['Saatleri Ayarlama Enstitüsü', 'Ahmet Hamdi Tanpınar', 382, 'Roman, Klasik', 'read', 4.5, `${y}-03-04`, '9789759952303'],
      ['1984', 'George Orwell', 352, 'Distopya, Bilimkurgu', 'read', 4, `${y}-02-20`, '9789750718533'],
      ['Dune', 'Frank Herbert', 712, 'Bilimkurgu', 'tbr', 0, '', '9786053757818'],
      ['Simyacı', 'Paulo Coelho', 188, 'Roman, Felsefe', 'read', 3.5, `${y}-04-15`, '9789750726439'],
      ['Suç ve Ceza', 'Fyodor Dostoyevski', 687, 'Roman, Klasik', 'tbr', 0, '', '9789754589023'],
      ['Hayvan Çiftliği', 'George Orwell', 152, 'Distopya', 'read', 4, `${y}-05-02`, '9789750719387'],
      ['Sapiens', 'Yuval Noah Harari', 412, 'Tarih, Bilim', 'wishlist', 0, '', '9786050918540'],
      ['Yüzüklerin Efendisi', 'J.R.R. Tolkien', 1216, 'Fantastik', 'dnf', 0, '', '9789753421652'],
    ];
    demo.forEach(([title, author, pages, genres, status, rating, endDate, isbn]) => {
      Store.saveBook({ title, author, pages, genres, status, rating, endDate, isbn, startDate: endDate ? U.addDays(endDate, -9) : status === 'reading' ? U.addDays(U.today(), -5) : '',
        currentPage: status === 'read' ? pages : status === 'reading' ? 210 : 0, owned: status !== 'wishlist', favorite: rating === 5,
        format: 'physical' });
    });
    const reading = books().find((b) => b.title === 'Tutunamayanlar');
    for (let i = 1; i <= 6; i++) Store.put('sessions', { id: U.uid(), bookId: reading.id, date: U.addDays(U.today(), -i), pages: 20 + i * 5, minutes: 30 + i * 4, note: '' });
  }

  window.Views = V;
})();
