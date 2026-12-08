/* Uygulama çatısı: yönlendirme, gezinme, tema, ipucu balonu, otomatik eşitleme */
(function () {
  const { $, $$, icon } = U;
  const ROUTES = [
    { id: 'shelf', label: 'Kitaplık', icon: 'shelf' },
    { id: 'library', label: 'Liste', icon: 'list' },
    { id: 'calendar', label: 'Takvim', icon: 'calendar' },
    { id: 'stats', label: 'Özet', icon: 'chart' },
    { id: 'quotes', label: 'Alıntılar', icon: 'quote' },
    { id: 'settings', label: 'Ayarlar', icon: 'settings' },
  ];

  const App = {};
  const current = () => (location.hash.replace(/^#\/?/, '') || 'shelf').split('?')[0];

  App.applyTheme = () => {
    const t = Store.cfg.get('theme', 'night');
    document.documentElement.dataset.theme = t;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#0f1626';
  };

  function renderNav() {
    const r = current();
    const items = ROUTES.map((x) => `<a href="#/${x.id}" class="nav-item ${r === x.id ? 'on' : ''}" title="${x.label}">${icon(x.icon, 20)}<span>${x.label}</span></a>`).join('');
    $('#sidebar').innerHTML = `<div class="logo" title="Kitaplık">📚</div><nav>${items}</nav>
      <button class="nav-add" title="Kitap ekle">${icon('plus', 22)}</button>`;
    $('#bottomnav').innerHTML = ROUTES.filter((x) => x.id !== 'quotes').map((x) => `<a href="#/${x.id}" class="${r === x.id ? 'on' : ''}">${icon(x.icon, 20)}<span>${x.label}</span></a>`).join('');
    $('.nav-add').onclick = () => Books.openAdd();
  }

  let lastScroll = {};
  function render() {
    const r = current();
    const view = Views[r] || Views.shelf;
    const main = $('#main');
    view(main);
    renderNav();
  }

  // Veri değişince sayfayı yeniden çiz (kaydırma konumunu koru, odaklanmış alan varsa bekle)
  const rerender = U.debounce(() => {
    const a = document.activeElement;
    if (a && $('#main').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
  }, 60);

  // İpucu balonu ([data-tip] öğeleri için)
  function setupTooltip() {
    const tip = $('#tip');
    const show = (e) => {
      const el = e.target.closest && e.target.closest('[data-tip]');
      if (!el) { tip.hidden = true; return; }
      tip.textContent = el.dataset.tip;
      tip.hidden = false;
      const r = el.getBoundingClientRect();
      const tw = tip.offsetWidth;
      tip.style.left = Math.max(6, Math.min(window.innerWidth - tw - 6, r.left + r.width / 2 - tw / 2)) + 'px';
      tip.style.top = Math.max(6, r.top - tip.offsetHeight - 8) + 'px';
    };
    document.addEventListener('mouseover', show);
    document.addEventListener('focusin', show);
    document.addEventListener('scroll', () => { tip.hidden = true; }, true);
  }

  async function init() {
    App.applyTheme();
    await Store.load();
    setupTooltip();
    window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
    Store.subscribe(rerender);
    $('#fab').innerHTML = icon('plus', 26);
    $('#fab').onclick = () => Books.openAdd();
    render();
    Books.renderTimer();

    // Otomatik eşitleme: açılışta, sekmeye dönüldüğünde, çevrimiçi olunca ve dakikada bir
    Store.sync();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) Store.sync(); });
    window.addEventListener('online', () => Store.sync());
    setInterval(() => { if (!document.hidden) Store.sync(); }, 60000);

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  window.App = App;
  document.addEventListener('DOMContentLoaded', init);
})();
