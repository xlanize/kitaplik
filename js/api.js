/* Dış servisler: Google Books + Open Library araması, ISBN barkod tarama */
(function () {
  const httpsify = (u) => (u ? String(u).replace(/^http:/, 'https:').replace('&edge=curl', '') : '');

  async function googleBooks(q) {
    const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=20&printType=books`;
    const r = await fetch(url);
    if (!r.ok) throw new Error('Google Books ' + r.status);
    const j = await r.json();
    return (j.items || []).map((it) => {
      const v = it.volumeInfo || {};
      const ids = v.industryIdentifiers || [];
      const isbn = (ids.find((x) => x.type === 'ISBN_13') || ids.find((x) => x.type === 'ISBN_10') || {}).identifier || '';
      return {
        source: 'Google',
        title: v.subtitle ? `${v.title}: ${v.subtitle}` : v.title || '',
        author: (v.authors || []).join(', '),
        isbn,
        pages: v.pageCount || 0,
        publisher: v.publisher || '',
        year: parseInt(v.publishedDate, 10) || 0,
        genres: (v.categories || []).join(', '),
        language: v.language || '',
        description: v.description || '',
        cover: httpsify((v.imageLinks || {}).thumbnail || (v.imageLinks || {}).smallThumbnail),
      };
    });
  }

  async function openLibrary(q, isIsbn) {
    const fields = 'title,author_name,isbn,number_of_pages_median,publisher,first_publish_year,cover_i,subject,language';
    const url = isIsbn
      ? `https://openlibrary.org/search.json?isbn=${encodeURIComponent(q)}&fields=${fields}&limit=5`
      : `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&fields=${fields}&limit=20`;
    const r = await fetch(url);
    if (!r.ok) throw new Error('Open Library ' + r.status);
    const j = await r.json();
    return (j.docs || []).map((d) => ({
      source: 'OpenLibrary',
      title: d.title || '',
      author: (d.author_name || []).slice(0, 3).join(', '),
      isbn: isIsbn ? q : ((d.isbn || []).find((x) => x.length === 13) || (d.isbn || [])[0] || ''),
      pages: d.number_of_pages_median || 0,
      publisher: (d.publisher || [])[0] || '',
      year: d.first_publish_year || 0,
      genres: (d.subject || []).slice(0, 3).join(', '),
      language: (d.language || [])[0] || '',
      description: '',
      cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : '',
    }));
  }

  const cleanIsbn = (s) => String(s || '').replace(/[^0-9Xx]/g, '');
  const looksIsbn = (s) => { const c = cleanIsbn(s); return (c.length === 10 || c.length === 13) && c.length >= String(s).replace(/[\s-]/g, '').length; };

  async function search(q) {
    q = q.trim();
    if (!q) return [];
    const isIsbn = looksIsbn(q);
    const gq = isIsbn ? `isbn:${cleanIsbn(q)}` : q;
    const results = await Promise.allSettled([googleBooks(gq), openLibrary(isIsbn ? cleanIsbn(q) : q, isIsbn)]);
    const list = [];
    const seen = new Set();
    results.forEach((r) => {
      if (r.status !== 'fulfilled') return;
      r.value.forEach((b) => {
        const key = (b.isbn || '') + '|' + b.title.toLowerCase() + '|' + b.author.toLowerCase();
        const key2 = b.title.toLowerCase() + '|' + b.author.toLowerCase();
        if (seen.has(key) || seen.has(key2)) return;
        seen.add(key); seen.add(key2);
        if (isIsbn && !b.isbn) b.isbn = cleanIsbn(q);
        list.push(b);
      });
    });
    if (results.every((r) => r.status === 'rejected')) throw new Error('Arama servislerine ulaşılamadı');
    return list;
  }

  // ---- Barkod tarayıcı ----
  // Önce tarayıcının yerleşik BarcodeDetector'ını, yoksa ZXing kütüphanesini kullanır.
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('Kütüphane yüklenemedi'));
      document.head.appendChild(s);
    });
  }

  async function startScanner(video, onCode) {
    if (!window.isSecureContext) throw new Error('Kamera yalnızca HTTPS veya localhost üzerinde çalışır. ISBN\'i elle yazabilirsiniz.');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Bu tarayıcı kamerayı desteklemiyor.');

    if ('BarcodeDetector' in window) {
      const formats = await window.BarcodeDetector.getSupportedFormats().catch(() => []);
      if (formats.includes('ean_13')) {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        video.srcObject = stream;
        await video.play();
        const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] });
        let stopped = false;
        const tick = async () => {
          if (stopped) return;
          try {
            const codes = await det.detect(video);
            if (codes.length) { onCode(codes[0].rawValue); }
          } catch (e) { /* kare atla */ }
          setTimeout(tick, 250);
        };
        tick();
        return () => { stopped = true; stream.getTracks().forEach((t) => t.stop()); };
      }
    }

    if (!window.ZXing) await loadScript('https://unpkg.com/@zxing/library@0.21.3/umd/index.min.js');
    const reader = new window.ZXing.BrowserMultiFormatReader();
    await reader.decodeFromConstraints({ video: { facingMode: 'environment' } }, video, (result) => {
      if (result) onCode(result.getText());
    });
    return () => reader.reset();
  }

  window.Api = { search, startScanner, cleanIsbn };
})();
