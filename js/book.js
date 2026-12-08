/* Kitap bileşenleri: kapak, sırt, detay, form, ekleme, seans, alıntı, zamanlayıcı */
(function () {
  const { esc, icon, stars } = U;
  const B = {};

  B.hue = (b) => U.hash((b.title || '') + (b.author || '')) % 360;

  // ---- Kapak ----
  B.fallbackCover = (b) => `<div class="cover-fallback" style="--h:${B.hue(b)}">
      <span class="cf-title">${esc(b.title || 'Adsız')}</span><span class="cf-author">${esc(b.author || '')}</span></div>`;

  B.cover = (b, cls = '') => {
    if (b.cover) {
      return `<div class="cover ${cls}" data-fb="${esc(B.fallbackCover(b))}"><img src="${esc(b.cover)}" alt="${esc(b.title)}" loading="lazy"
        referrerpolicy="no-referrer" onerror="this.parentNode.innerHTML=this.parentNode.dataset.fb"></div>`;
    }
    return `<div class="cover ${cls}">${B.fallbackCover(b)}</div>`;
  };

  // ---- Sırt ----
  B.spine = (b) => {
    const h = U.hash(b.id + 'h');
    const pages = b.pages || 250;
    const w = Math.max(16, Math.min(40, 12 + pages / 22));
    const height = 78 + (h % 22);
    const style = b.spineColor
      ? `background:${esc(b.spineColor)};`
      : `--h:${B.hue(b)};`;
    const bands = h % 3 === 0 ? 'bands' : h % 3 === 1 ? 'band-top' : '';
    return `<button class="spine ${bands} ${b.spineColor ? 'custom' : ''}" data-book="${esc(b.id)}" style="${style}--w:${w.toFixed(0)};--hh:${height}"
      title="${esc(b.title)} — ${esc(b.author)}"><span class="sp-title">${esc(b.title)}</span></button>`;
  };

  B.statusPill = (s) => `<span class="pill st-${esc(s)}">${esc((Store.STATUSES[s] || {}).short || s)}</span>`;

  // ---- Puan girişi (yarım yıldız) ----
  B.ratingInput = (value, onChange, size = 26) => {
    const wrap = document.createElement('div');
    wrap.className = 'rating-input';
    const draw = (v) => {
      wrap.innerHTML = stars(v, size) + `<span class="muted small">${v ? v.toLocaleString('tr-TR') : 'Puan yok'}</span>`;
      U.$$('.star', wrap).forEach((st, i) => {
        st.addEventListener('click', (e) => {
          const rect = st.getBoundingClientRect();
          const half = e.clientX - rect.left < rect.width / 2;
          let nv = i + (half ? 0.5 : 1);
          if (nv === value) nv = 0;
          value = nv; draw(nv); onChange(nv);
        });
      });
    };
    draw(value || 0);
    return wrap;
  };

  // ---- Kitap detayı ----
  B.openDetail = (id) => {
    let book = Store.get('books', id);
    if (!book) return;
    const m = U.modal('', { wide: true, onClose: () => unsub() });
    const render = () => {
      book = Store.get('books', id);
      if (!book) { m.close(); return; }
      const pct = Store.progressPct(book);
      const sessions = Store.all('sessions').filter((s) => s.bookId === id).sort((a, b) => b.date.localeCompare(a.date));
      const quotes = Store.all('quotes').filter((q) => q.bookId === id).sort((a, b) => (a.page || 0) - (b.page || 0));
      const totalMin = sessions.reduce((n, s) => n + (s.minutes || 0), 0);
      const meta = [
        ['Tür', book.genres], ['Format', Store.FORMATS[book.format]], ['Sayfa', book.pages || ''],
        ['Yayınevi', book.publisher], ['Yıl', book.year || ''], ['ISBN', book.isbn], ['Dil', book.language],
        ['Seri', book.series ? `${book.series}${book.seriesNo ? ' #' + book.seriesNo : ''}` : ''],
        ['Başlangıç', U.fmtDate(book.startDate)], ['Bitiş', U.fmtDate(book.endDate)],
        ['Etiketler', book.tags], ['Ruh hali', book.mood], ['Spice', book.spice ? '🌶'.repeat(book.spice) : ''],
        ['Okuma süresi', totalMin ? U.fmtMinutes(totalMin) + ' sa' : ''],
        ['Sahiplik', book.owned ? 'Kitaplığımda' : ''],
      ].filter((x) => x[1]);

      m.el.innerHTML = `
      <div class="detail">
        <div class="detail-side">
          ${B.cover(book, 'xl')}
          <div class="row gap center mt">
            <button class="btn ${book.favorite ? 'fav-on' : 'ghost'}" data-fav>${icon('heart')} ${book.favorite ? 'Favori' : 'Favorilere ekle'}</button>
          </div>
        </div>
        <div class="detail-main">
          <h2 class="d-title">${esc(book.title)}</h2>
          <div class="d-author">${esc(book.author)}</div>
          <div class="d-rating"></div>
          <div class="chips mt">${Object.entries(Store.STATUSES).map(([k, v]) =>
            `<button class="chip ${book.status === k ? 'on st-' + k : ''}" data-status="${k}">${v.label}</button>`).join('')}</div>

          ${book.status !== 'wishlist' ? `
          <div class="progress-box mt">
            <div class="row between small"><span>İlerleme</span><b>%${pct}</b></div>
            <div class="bar"><span style="width:${pct}%"></span></div>
            <div class="row gap wrap mt-s">
              <label class="small muted">Sayfa</label>
              <input type="number" class="input sm" min="0" ${book.pages ? `max="${book.pages}"` : ''} value="${book.currentPage || 0}" data-page style="width:90px">
              <span class="muted small">/ ${book.pages || '?'}</span>
              <input type="number" class="input sm" min="0" placeholder="dk" data-min style="width:70px" title="Okuma süresi (dakika)">
              <button class="btn sm" data-progress>Kaydet</button>
              <button class="btn sm ghost" data-timer>${icon('timer', 16)} Zamanlayıcı</button>
            </div>
          </div>` : ''}

          ${book.lentTo ? `<div class="lent mt">📤 <b>${esc(book.lentTo)}</b> kişisine ödünç verildi ${book.lentDate ? '(' + U.fmtDate(book.lentDate) + ')' : ''}
            <button class="btn sm ghost" data-return>Geri alındı</button></div>` : ''}

          <dl class="meta mt">${meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>

          ${book.review ? `<h4 class="sec">İncelemem</h4><p class="review">${esc(book.review)}</p>` : ''}
          ${book.description ? `<details class="mt"><summary class="muted">Kitap açıklaması</summary><p class="small">${esc(book.description)}</p></details>` : ''}
          ${book.notes ? `<h4 class="sec">Notlar</h4><p class="small">${esc(book.notes)}</p>` : ''}

          <div class="row between mt"><h4 class="sec">Alıntılar (${quotes.length})</h4><button class="btn sm ghost" data-addquote>${icon('plus', 14)} Alıntı</button></div>
          <div class="quote-list">${quotes.map((q) => `<blockquote class="q-item"><p>“${esc(q.text)}”</p>
            <div class="row between small muted"><span>${q.page ? 's. ' + q.page : ''}</span>
            <span><button class="link" data-editquote="${q.id}">düzenle</button></span></div></blockquote>`).join('') || '<p class="muted small">Henüz alıntı yok.</p>'}</div>

          <div class="row between mt"><h4 class="sec">Okuma kayıtları (${sessions.length})</h4><button class="btn sm ghost" data-addsession>${icon('plus', 14)} Kayıt</button></div>
          <div class="session-list">${sessions.slice(0, 30).map((s) => `<div class="s-item">
            <span>${U.fmtDate(s.date)}</span><span>${s.pages ? s.pages + ' sayfa' : ''}</span><span>${s.minutes ? s.minutes + ' dk' : ''}</span>
            <button class="icon-btn sm" data-delsession="${s.id}" title="Sil">${icon('trash', 14)}</button></div>`).join('') || '<p class="muted small">Henüz kayıt yok.</p>'}</div>

          <div class="row gap end mt-l">
            <button class="btn ghost danger-text" data-del>${icon('trash', 16)} Sil</button>
            <button class="btn" data-edit>${icon('edit', 16)} Düzenle</button>
          </div>
        </div>
      </div>`;

      U.$('.d-rating', m.el).appendChild(B.ratingInput(book.rating, (v) => Store.put('books', { id, rating: v })));
      const on = (sel, fn) => U.$$(sel, m.el).forEach((el) => el.addEventListener('click', fn));
      on('[data-fav]', () => Store.put('books', { id, favorite: !book.favorite }));
      on('[data-status]', (e) => {
        const st = e.currentTarget.dataset.status;
        Store.setStatus(book, st);
        if (st === 'read') { U.toast('Tebrikler! Kitabı bitirdin 🎉', 'ok'); }
      });
      on('[data-progress]', () => {
        const page = Number(U.$('[data-page]', m.el).value) || 0;
        const min = Number(U.$('[data-min]', m.el).value) || 0;
        const b = Store.updateProgress(book, page, min);
        if (b.pages && b.currentPage >= b.pages && b.status !== 'read') {
          U.confirm('Son sayfaya geldin. Kitabı "Okundu" olarak işaretleyelim mi?', 'Okundu yap').then((ok) => ok && Store.setStatus(Store.get('books', id), 'read'));
        } else U.toast('İlerleme kaydedildi', 'ok');
      });
      on('[data-timer]', () => { B.startTimer(id); m.close(); });
      on('[data-return]', () => Store.put('books', { id, lentTo: '', lentDate: '' }));
      on('[data-addquote]', () => B.openQuoteForm({ bookId: id }));
      on('[data-editquote]', (e) => B.openQuoteForm(Store.get('quotes', e.currentTarget.dataset.editquote)));
      on('[data-addsession]', () => B.openSessionForm({ bookId: id }));
      on('[data-delsession]', (e) => Store.remove('sessions', e.currentTarget.dataset.delsession));
      on('[data-edit]', () => B.openForm(book));
      on('[data-del]', async () => {
        if (await U.confirm(`"${book.title}" kitaplıktan silinsin mi?`, 'Sil')) { Store.remove('books', id); m.close(); U.toast('Kitap silindi'); }
      });
    };
    const unsub = Store.subscribe(render);
    render();
  };

  // ---- Kitap formu (ekle / düzenle) ----
  B.openForm = (data = {}, { onSaved } = {}) => {
    const b = { status: 'tbr', format: 'physical', owned: true, ...data };
    const isNew = !b.id || !Store.get('books', b.id);
    const opt = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${typeof v === 'string' ? v : v.label}</option>`).join('');
    const f = (name, label, type = 'text', extra = '') => `<label class="field"><span>${label}</span>
      <input class="input" name="${name}" type="${type}" value="${esc(b[name] || (type === 'number' ? '' : ''))}" ${extra}></label>`;
    const datalist = (field) => {
      const vals = new Set();
      Store.all('books').forEach((x) => U.splitList(x[field]).forEach((v) => vals.add(v)));
      return `<datalist id="dl-${field}">${[...vals].map((v) => `<option value="${esc(v)}">`).join('')}</datalist>`;
    };

    const m = U.modal(`
      <h3 class="m-title">${isNew ? 'Kitap ekle' : 'Kitabı düzenle'}</h3>
      <form class="book-form">
        <div class="form-cover">
          <div class="cover-prev">${B.cover(b, 'lg')}</div>
          <label class="btn sm ghost file-btn">${icon('camera', 14)} Fotoğraf<input type="file" accept="image/*" capture="environment" hidden data-photo></label>
        </div>
        <div class="form-grid">
          ${f('title', 'Kitap adı *', 'text', 'required')}
          ${f('author', 'Yazar')}
          <label class="field"><span>Durum</span><select class="input" name="status">${opt(Store.STATUSES, b.status)}</select></label>
          <label class="field"><span>Format</span><select class="input" name="format">${opt(Store.FORMATS, b.format)}</select></label>
          ${f('pages', 'Sayfa sayısı', 'number', 'min="0"')}
          ${f('currentPage', 'Okunan sayfa', 'number', 'min="0"')}
          <label class="field"><span>Puan</span><div data-rating></div></label>
          <label class="field"><span>Spice 🌶 (0-5)</span><input class="input" name="spice" type="range" min="0" max="5" value="${b.spice || 0}"></label>
          ${f('genres', 'Türler (virgülle)', 'text', 'list="dl-genres"')}
          ${f('tags', 'Etiketler / özel raflar', 'text', 'list="dl-tags" placeholder="ör. ağlattı, klasik, yaz okuması"')}
          ${f('mood', 'Ruh hali', 'text', 'list="dl-mood" placeholder="ör. duygusal, gerilimli"')}
          ${f('cover', 'Kapak URL')}
          ${f('series', 'Seri')}
          ${f('seriesNo', 'Seri no', 'number', 'min="0"')}
          ${f('publisher', 'Yayınevi')}
          ${f('year', 'Yayın yılı', 'number')}
          ${f('isbn', 'ISBN')}
          ${f('language', 'Dil')}
          ${f('startDate', 'Başlama tarihi', 'date')}
          ${f('endDate', 'Bitirme tarihi', 'date')}
          ${f('lentTo', 'Ödünç verilen kişi')}
          ${f('lentDate', 'Ödünç tarihi', 'date')}
          <label class="field"><span>Sırt rengi</span><div class="row gap"><input type="color" name="spineColor" value="${esc(b.spineColor || '#5b6b8c')}" class="color-in">
            <label class="check small"><input type="checkbox" data-autocolor ${b.spineColor ? '' : 'checked'}> otomatik</label></div></label>
          <div class="field checks">
            <label class="check"><input type="checkbox" name="owned" ${b.owned ? 'checked' : ''}> Kitaplığımda var</label>
            <label class="check"><input type="checkbox" name="favorite" ${b.favorite ? 'checked' : ''}> Favori</label>
          </div>
          <label class="field span2"><span>İncelemem</span><textarea class="input" name="review" rows="3">${esc(b.review || '')}</textarea></label>
          <label class="field span2"><span>Notlar</span><textarea class="input" name="notes" rows="2">${esc(b.notes || '')}</textarea></label>
          <label class="field span2"><span>Açıklama</span><textarea class="input" name="description" rows="2">${esc(b.description || '')}</textarea></label>
        </div>
        ${datalist('genres')}${datalist('tags')}${datalist('mood')}
        <div class="row end gap mt"><button type="button" class="btn ghost" data-cancel>Vazgeç</button><button class="btn primary" type="submit">Kaydet</button></div>
      </form>`, { wide: true });

    let rating = b.rating || 0;
    U.$('[data-rating]', m.el).appendChild(B.ratingInput(rating, (v) => { rating = v; }, 22));
    const form = U.$('form', m.el);
    const refreshCover = () => {
      const tmp = { ...b, title: form.title.value, author: form.author.value, cover: form.cover.value };
      U.$('.cover-prev', m.el).innerHTML = B.cover(tmp, 'lg');
    };
    form.cover.addEventListener('change', refreshCover);
    form.title.addEventListener('change', refreshCover);
    U.$('[data-photo]', m.el).addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      form.cover.value = await U.resizeImage(file);
      refreshCover();
    });
    U.$('[data-cancel]', m.el).onclick = () => m.close();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const rec = { ...b };
      ['title', 'author', 'status', 'format', 'genres', 'tags', 'mood', 'cover', 'series', 'publisher', 'isbn', 'language',
        'startDate', 'endDate', 'lentTo', 'lentDate', 'review', 'notes', 'description'].forEach((k) => { rec[k] = (fd.get(k) || '').toString().trim(); });
      ['pages', 'currentPage', 'seriesNo', 'year', 'spice'].forEach((k) => { rec[k] = Number(fd.get(k)) || 0; });
      rec.owned = !!fd.get('owned');
      rec.favorite = !!fd.get('favorite');
      rec.rating = rating;
      rec.spineColor = U.$('[data-autocolor]', m.el).checked ? '' : fd.get('spineColor');
      if (rec.status === 'read') {
        if (!rec.endDate) rec.endDate = U.today();
        if (rec.pages) rec.currentPage = rec.pages;
      }
      if (rec.status === 'reading' && !rec.startDate) rec.startDate = U.today();
      if (rec.lentTo && !rec.lentDate) rec.lentDate = U.today();
      const saved = Store.saveBook(rec);
      m.close();
      U.toast(isNew ? 'Kitap eklendi 📚' : 'Kaydedildi', 'ok');
      onSaved && onSaved(saved);
    });
  };

  // ---- Kitap ekleme (arama / barkod / elle) ----
  B.openAdd = (initialTab = 'search') => {
    let stopScan = null;
    const m = U.modal(`
      <h3 class="m-title">Kitap ekle</h3>
      <div class="tabs">
        <button class="tab" data-tab="search">${icon('search', 16)} Ara</button>
        <button class="tab" data-tab="scan">${icon('scan', 16)} Barkod</button>
        <button class="tab" data-tab="manual">${icon('edit', 16)} Elle</button>
      </div>
      <div class="tab-body"></div>`, { wide: true, onClose: () => stopScan && stopScan() });
    const body = U.$('.tab-body', m.el);

    const inLibrary = (r) => Store.all('books').find((b) =>
      (r.isbn && b.isbn && Api.cleanIsbn(b.isbn) === Api.cleanIsbn(r.isbn)) ||
      (b.title.toLowerCase() === r.title.toLowerCase() && (b.author || '').toLowerCase() === (r.author || '').toLowerCase()));

    const showResults = (list, box) => {
      if (!list.length) { box.innerHTML = '<p class="muted center pad">Sonuç bulunamadı. "Elle" sekmesinden ekleyebilirsiniz.</p>'; return; }
      box.innerHTML = list.map((r, i) => {
        const have = inLibrary(r);
        return `<div class="result">
          ${B.cover(r, 'sm')}
          <div class="r-info"><b>${esc(r.title)}</b><span class="muted">${esc(r.author)}</span>
            <span class="small muted">${[r.year || '', r.pages ? r.pages + ' s.' : '', r.publisher, r.source].filter(Boolean).map(esc).join(' · ')}</span></div>
          ${have ? `<button class="btn sm ghost" data-open="${have.id}">Kitaplıkta</button>` : `<button class="btn sm primary" data-pick="${i}">${icon('plus', 14)} Ekle</button>`}
        </div>`;
      }).join('');
      U.$$('[data-pick]', box).forEach((btn) => btn.onclick = () => {
        const r = list[Number(btn.dataset.pick)];
        const { source, ...data } = r;
        m.close();
        B.openForm(data);
      });
      U.$$('[data-open]', box).forEach((btn) => btn.onclick = () => { m.close(); B.openDetail(btn.dataset.open); });
    };

    const doSearch = async (q, box) => {
      box.innerHTML = '<div class="loader"></div>';
      try { showResults(await Api.search(q), box); } catch (e) { box.innerHTML = `<p class="err pad">${esc(e.message)}</p>`; }
    };

    const tabs = {
      search: () => {
        body.innerHTML = `<form class="row gap search-row"><input class="input grow" name="q" placeholder="Kitap adı, yazar veya ISBN" autofocus>
          <button class="btn primary">${icon('search', 16)} Ara</button></form><div class="results"></div>`;
        const form = U.$('form', body);
        form.onsubmit = (e) => { e.preventDefault(); doSearch(form.q.value, U.$('.results', body)); };
        setTimeout(() => form.q.focus(), 50);
      },
      scan: async () => {
        body.innerHTML = `<div class="scanner"><video playsinline muted></video><div class="scan-line"></div></div>
          <p class="muted small center">Kitabın arkasındaki barkodu kameraya gösterin.</p>
          <form class="row gap search-row"><input class="input grow" name="isbn" placeholder="ya da ISBN yazın" inputmode="numeric"><button class="btn">Bul</button></form>
          <div class="results"></div>`;
        const results = U.$('.results', body);
        const form = U.$('form', body);
        form.onsubmit = (e) => { e.preventDefault(); doSearch(form.isbn.value, results); };
        let last = '';
        try {
          stopScan = await Api.startScanner(U.$('video', body), (code) => {
            if (code === last) return;
            last = code;
            if (navigator.vibrate) navigator.vibrate(80);
            form.isbn.value = code;
            doSearch(code, results);
          });
        } catch (e) {
          U.$('.scanner', body).innerHTML = `<p class="err pad center">${esc(e.message)}</p>`;
        }
      },
      manual: () => { m.close(); B.openForm({}); },
    };
    const select = (t) => {
      if (stopScan) { stopScan(); stopScan = null; }
      U.$$('.tab', m.el).forEach((x) => x.classList.toggle('on', x.dataset.tab === t));
      tabs[t]();
    };
    U.$$('.tab', m.el).forEach((x) => x.onclick = () => select(x.dataset.tab));
    select(initialTab);
  };

  // ---- Okuma kaydı formu ----
  B.openSessionForm = (data = {}) => {
    const books = Store.all('books').filter((b) => b.status !== 'wishlist')
      .sort((a, b) => (a.status === 'reading' ? -1 : 0) - (b.status === 'reading' ? -1 : 0) || a.title.localeCompare(b.title, 'tr'));
    if (!books.length) { U.toast('Önce bir kitap ekleyin', 'warn'); return; }
    const m = U.modal(`<h3 class="m-title">Okuma kaydı</h3>
      <form class="form-grid one">
        <label class="field"><span>Kitap</span><select class="input" name="bookId">${books.map((b) =>
          `<option value="${b.id}" ${b.id === data.bookId ? 'selected' : ''}>${esc(b.title)}${b.status === 'reading' ? ' (okunuyor)' : ''}</option>`).join('')}</select></label>
        <label class="field"><span>Tarih</span><input class="input" type="date" name="date" value="${data.date || U.today()}"></label>
        <label class="field"><span>Kaldığım sayfa</span><input class="input" type="number" name="page" min="0" placeholder="ör. 154"></label>
        <label class="field"><span>Süre (dakika)</span><input class="input" type="number" name="minutes" min="0" value="${data.minutes || ''}"></label>
        <div class="row end gap"><button type="button" class="btn ghost" data-cancel>Vazgeç</button><button class="btn primary">Kaydet</button></div>
      </form>`);
    const form = U.$('form', m.el);
    const setPh = () => { const b = Store.get('books', form.bookId.value); form.page.value = b ? (b.currentPage || '') : ''; };
    form.bookId.onchange = setPh; setPh();
    U.$('[data-cancel]', m.el).onclick = () => m.close();
    form.onsubmit = (e) => {
      e.preventDefault();
      const b = Store.get('books', form.bookId.value);
      const page = form.page.value === '' ? b.currentPage || 0 : Number(form.page.value);
      const minutes = Number(form.minutes.value) || 0;
      if (page === (b.currentPage || 0) && !minutes) {
        // sayfa değişmedi ama gün işaretlensin
        Store.put('sessions', { id: U.uid(), bookId: b.id, date: form.date.value, pages: 0, minutes: 0, note: '' });
      } else Store.updateProgress(b, page, minutes, form.date.value);
      m.close();
      U.toast('Okuma kaydedildi 📖', 'ok');
    };
  };

  // ---- Alıntı formu ----
  B.openQuoteForm = (data = {}) => {
    const books = Store.all('books').sort((a, b) => a.title.localeCompare(b.title, 'tr'));
    if (!books.length) { U.toast('Önce bir kitap ekleyin', 'warn'); return; }
    const isNew = !data.id;
    const m = U.modal(`<h3 class="m-title">${isNew ? 'Alıntı ekle' : 'Alıntıyı düzenle'}</h3>
      <form class="form-grid one">
        <label class="field"><span>Kitap</span><select class="input" name="bookId">${books.map((b) =>
          `<option value="${b.id}" ${b.id === data.bookId ? 'selected' : ''}>${esc(b.title)}</option>`).join('')}</select></label>
        <label class="field"><span>Alıntı</span><textarea class="input" name="text" rows="4" required>${esc(data.text || '')}</textarea></label>
        <label class="field"><span>Sayfa</span><input class="input" type="number" name="page" value="${data.page || ''}"></label>
        <label class="field"><span>Not</span><input class="input" name="note" value="${esc(data.note || '')}"></label>
        <label class="check"><input type="checkbox" name="favorite" ${data.favorite ? 'checked' : ''}> Favori alıntı</label>
        <div class="row between gap">${isNew ? '<span></span>' : '<button type="button" class="btn ghost danger-text" data-del>Sil</button>'}
          <div class="row gap"><button type="button" class="btn ghost" data-cancel>Vazgeç</button><button class="btn primary">Kaydet</button></div></div>
      </form>`);
    const form = U.$('form', m.el);
    U.$('[data-cancel]', m.el).onclick = () => m.close();
    const del = U.$('[data-del]', m.el);
    if (del) del.onclick = () => { Store.remove('quotes', data.id); m.close(); };
    form.onsubmit = (e) => {
      e.preventDefault();
      Store.put('quotes', { id: data.id || U.uid(), createdAt: data.createdAt || Date.now(), bookId: form.bookId.value,
        text: form.text.value.trim(), page: Number(form.page.value) || 0, note: form.note.value.trim(), favorite: form.favorite.checked });
      m.close();
      U.toast('Alıntı kaydedildi', 'ok');
    };
  };

  // ---- Okuma zamanlayıcısı ----
  B.startTimer = (bookId) => {
    Store.cfg.set('timer', JSON.stringify({ bookId, start: Date.now() }));
    B.renderTimer();
    U.toast('Zamanlayıcı başladı ⏱', 'ok');
  };
  let timerInt = null;
  B.renderTimer = () => {
    const el = U.$('#timer');
    let t = null;
    try { t = JSON.parse(Store.cfg.get('timer') || 'null'); } catch (e) { t = null; }
    const book = t && Store.get('books', t.bookId);
    clearInterval(timerInt);
    if (!book) { el.hidden = true; return; }
    el.hidden = false;
    const tick = () => {
      const s = Math.floor((Date.now() - t.start) / 1000);
      const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
      el.innerHTML = `<span class="t-book">${esc(book.title)}</span><b>${hh ? hh + ':' : ''}${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}</b>
        <button class="icon-btn sm" title="Bitir">${icon('stop', 16)}</button>`;
      U.$('button', el).onclick = () => {
        const minutes = Math.max(1, Math.round((Date.now() - t.start) / 60000));
        Store.cfg.set('timer', '');
        clearInterval(timerInt);
        el.hidden = true;
        B.openSessionForm({ bookId: book.id, minutes });
      };
    };
    tick();
    timerInt = setInterval(tick, 1000);
  };

  window.Books = B;
})();
