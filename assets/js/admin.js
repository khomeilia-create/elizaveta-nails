/* Елизавета · кабинет мастера — прототип (localStorage) */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const EN = window.EN;
  const db = { data: EN.getDB() };
  let currentTab = 'requests';
  let toastTimer = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function ic(name) { return '<svg class="ic" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
  function toast(msg) {
    const t = $('#admToast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }
  function save(silent) {
    try { EN.saveDB(db.data); return true; }
    catch (e) {
      if (!silent) toast('Не хватило места в браузере. В прототипе данные хранятся локально — удали пару тяжёлых фото.');
      return false;
    }
  }
  function reload() { db.data = EN.getDB(); }

  function designLabel(r) {
    const d = EN.DESIGNS_LABEL[r.design] || 'Маникюр';
    return d;
  }
  function fmtCreated(ts) {
    const d = new Date(ts || Date.now());
    const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
    return d.getDate() + ' ' + months[d.getMonth()] + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  /* ───────────── tabs ───────────── */
  function setTab(tab) {
    currentTab = tab;
    $$('.adm-tab').forEach((b) => { const on = b.getAttribute('data-tab') === tab; b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); });
    $$('.adm-panel').forEach((p) => { const on = p.id === 'panel-' + tab; p.classList.toggle('active', on); p.hidden = !on; });
  }
  $$('.adm-tab').forEach((b) => b.addEventListener('click', () => setTab(b.getAttribute('data-tab'))));

  /* ───────────── requests ───────────── */
  function renderRequests() {
    const list = db.data.requests.slice().sort((a, b) => {
      if (a.status !== b.status) return a.status === 'new' ? -1 : 1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
    $('#cntReq').textContent = String(db.data.requests.filter((r) => r.status === 'new').length);
    const el = $('#requestsList');
    if (!list.length) {
      el.innerHTML = '<div class="req-empty"><b>Пока тихо ✿</b>Как только кто-то оставит заявку, она появится здесь. Для проверки открой сайт и заполни форму — заявка сразу придёт сюда.</div>';
      return;
    }
    el.innerHTML = list.map((r) => {
      const p = EN.parts(r.date);
      const styles = (r.styles || []).map((id) => { const d = EN.DESIGNS.find((x) => x.id === id); return d ? d.label : ''; }).filter(Boolean);
      const tags = [];
      if (r.design === 'with') {
        if (styles.length) styles.forEach((s) => tags.push('<span class="req-tag">' + esc(s) + '</span>'));
        else tags.push('<span class="req-tag">С дизайном</span>');
      } else if (r.design === 'without') tags.push('<span class="req-tag">Без дизайна</span>');
      else tags.push('<span class="req-tag">Пока не знаю</span>');
      const tgName = String(r.telegram || '').replace(/^@/, '');
      const photos = (r.photos || []).map((src, i) => '<button type="button" class="req-photo" data-view="' + esc(r.id) + '" data-idx="' + i + '" aria-label="Открыть фото ' + (i + 1) + '"><img src="' + esc(src) + '" alt="Референс ' + (i + 1) + '" loading="lazy"></button>').join('');
      return '<article class="req-card' + (r.status === 'done' ? ' is-done' : '') + '" data-req-card="' + esc(r.id) + '">' +
        '<div class="req-side">' +
          '<div class="req-date"><span class="req-wd">' + p.weekdayFull + '</span><span class="req-day">' + p.day + '</span><span class="req-mo">' + p.monthGen + '</span></div>' +
          '<span class="req-status ' + (r.status === 'done' ? 'done' : 'new') + '">' + (r.status === 'done' ? 'обработана' : 'новая') + '</span>' +
          (r.demo ? '<span class="req-demo">демо</span>' : '') +
        '</div>' +
        '<div class="req-main">' +
          '<div class="req-top"><div><div class="req-name">' + esc(r.name || 'Без имени') + (r.from ? '<span class="req-from">· ' + esc(r.from) + '</span>' : '') + '</div>' +
            (tgName ? '<a class="req-tg" href="https://t.me/' + encodeURIComponent(tgName) + '" target="_blank" rel="noopener">' + esc(r.telegram) + '</a>' : '') +
          '</div><div class="req-actions">' +
            '<button type="button" class="adm-btn ' + (r.status === 'done' ? 'adm-btn-ghost' : 'adm-btn-soft') + '" data-req="' + esc(r.id) + '" data-action="toggle">' + (r.status === 'done' ? 'Вернуть в новые' : 'Отметить обработанной') + '</button>' +
            '<button type="button" class="adm-btn adm-btn-ghost" data-req="' + esc(r.id) + '" data-action="del">Удалить</button>' +
          '</div></div>' +
          '<div class="req-tags"><span class="req-tag wine">' + esc(designLabel(r)) + '</span>' + tags.join('') + '<span class="req-tag">' + p.weekdayFull + ', ' + esc(EN.fmtFull(r.date)) + '</span></div>' +
          (r.details ? '<div class="req-block"><span>идея</span><p>' + esc(r.details) + '</p></div>' : '') +
          (r.wish ? '<div class="req-block"><span>пожелания</span><p>' + esc(r.wish) + '</p></div>' : '') +
          (photos ? '<div class="req-photos">' + photos + '</div>' : '') +
          '<div class="req-meta">заявка от ' + esc(fmtCreated(r.createdAt)) + (r.demo ? ' · демо-пример' : '') + '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  /* ───────────── dates ───────────── */
  function renderDates() {
    const dates = db.data.dates.slice().sort((a, b) => a.date.localeCompare(b.date));
    const today = EN.todayKey();
    $('#cntDates').textContent = String(dates.filter((d) => d.status === 'open' && d.date >= today).length);
    const el = $('#datesList');
    if (!dates.length) { el.innerHTML = '<div class="dates-empty">Дат пока нет — добавь первую выше, и она появится на сайте.</div>'; return; }
    el.innerHTML = dates.map((d) => {
      const p = EN.parts(d.date);
      const closed = d.status !== 'open';
      const past = d.date < today;
      const reqs = db.data.requests.filter((r) => r.date === d.date);
      const real = reqs.filter((r) => !r.demo).length;
      return '<div class="date-row' + (closed ? ' closed' : '') + '">' +
        '<div class="date-main"><div class="date-badge"><b>' + p.day + '</b><span>' + p.month + '</span></div>' +
          '<div class="date-info"><div class="date-title">' + p.weekdayFull.charAt(0).toUpperCase() + p.weekdayFull.slice(1) + ', ' + p.day + ' ' + p.monthGen + '</div>' +
            '<div class="date-sub"><span class="pill-' + (closed ? 'closed' : 'open') + '">' + (closed ? 'закрыта — на сайте не видна' : 'открыта — видна на сайте') + '</span>' +
            (reqs.length ? '<span class="has-req">заявок: ' + reqs.length + (real ? ' (из них новых: ' + reqs.filter((r) => r.status === 'new' && !r.demo).length + ')' : '') + '</span>' : '<span>заявок пока нет</span>') +
            (past ? '<span>дата уже прошла</span>' : '') +
            '</div></div></div>' +
        '<div class="date-actions">' +
          '<button type="button" class="adm-btn ' + (closed ? 'adm-btn-primary' : 'adm-btn-soft') + '" data-date-action="toggle" data-date="' + d.date + '">' + (closed ? 'Открыть дату' : 'Закрыть дату') + '</button>' +
          '<button type="button" class="adm-btn adm-btn-ghost" data-date-action="del" data-date="' + d.date + '" aria-label="Удалить дату">' + ic('x') + '</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function addDate() {
    const inp = $('#newDate');
    const val = inp.value;
    if (!val) { toast('Выбери дату в календаре.'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) { toast('Не получилось прочитать дату — попробуй ещё раз.'); return; }
    if (val < EN.todayKey()) { toast('Эта дата уже прошла — выбери будущую.'); return; }
    if (db.data.dates.some((d) => d.date === val)) { toast('Такая дата уже есть в списке.'); return; }
    db.data.dates.push({ id: val, date: val, status: 'open' });
    if (!save()) return;
    inp.value = '';
    renderDates();
    toast('Дата ' + EN.fmtFull(val) + ' добавлена и уже видна на сайте.');
  }

  /* ───────────── works ───────────── */
  function renderWorks() {
    const works = db.data.works || [];
    $('#cntWorks').textContent = String(works.length);
    const el = $('#worksAdmin');
    if (!works.length) { el.innerHTML = '<div class="works-empty">В портфолио пока нет фото — нажми «Добавить фото» выше.</div>'; return; }
    el.innerHTML = works.map((w) => {
      const cap = w.title || w.tag || 'Работа Елизаветы';
      return '<div class="adm-work" data-work-id="' + esc(w.id) + '"><img src="' + esc(w.src) + '" alt="' + esc(cap) + '" loading="lazy">' +
        '<div class="adm-work-tag"><span>' + esc(w.tag || 'работа') + '</span></div>' +
        '<button type="button" class="adm-work-del" data-work-del="' + esc(w.id) + '" aria-label="Удалить работу">' + ic('x') + '</button></div>';
    }).join('');
  }

  function compressImage(file, maxSide, quality) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
          const scale = Math.min(1, maxSide / Math.max(w0, h0));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w0 * scale));
          c.height = Math.max(1, Math.round(h0 * scale));
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#fffaf4'; ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          resolve(c.toDataURL('image/jpeg', quality));
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
      img.src = url;
    });
  }

  async function addWorks(files) {
    const list = Array.from(files || []).filter((f) => /^image\/(jpeg|png|webp)$/i.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name));
    if (!list.length) { toast('Подойдут JPG, PNG или WEBP.'); return; }
    let added = 0;
    for (const f of list) {
      if (f.size > 25 * 1024 * 1024) { toast('Одно из фото больше 25 МБ — пропустила.'); continue; }
      try {
        const src = await compressImage(f, 1400, 0.82);
        db.data.works.push({ id: 'w' + Date.now() + '-' + added + '-' + Math.floor(Math.random() * 999), src: src, title: '', tag: '' });
        added++;
      } catch (e) { toast('Одно из фото не открылось — попробуй JPG или PNG.'); }
    }
    if (!added) return;
    if (!save()) { reload(); renderWorks(); return; }
    renderWorks();
    toast('Добавлено фото: ' + added + '. Они уже в разделе «Работы» на сайте.');
  }

  /* ───────────── events ───────────── */
  document.addEventListener('click', (e) => {
    const t = e.target;
    const reqBtn = t.closest('[data-req]');
    if (reqBtn) {
      const id = reqBtn.getAttribute('data-req');
      const action = reqBtn.getAttribute('data-action');
      const r = db.data.requests.find((x) => x.id === id);
      if (!r) return;
      if (action === 'toggle') {
        r.status = r.status === 'done' ? 'new' : 'done';
        if (save()) { renderRequests(); renderDates(); toast(r.status === 'done' ? 'Отмечено как обработанное.' : 'Заявка возвращена в новые.'); }
      } else if (action === 'del') {
        if (!confirm('Удалить заявку от «' + (r.name || 'без имени') + '»? Это действие нельзя отменить.')) return;
        db.data.requests = db.data.requests.filter((x) => x.id !== id);
        if (save()) { renderRequests(); renderDates(); toast('Заявка удалена.'); }
      }
      return;
    }
    const view = t.closest('[data-view]');
    if (view) {
      const r = db.data.requests.find((x) => x.id === view.getAttribute('data-view'));
      const idx = Number(view.getAttribute('data-idx')) || 0;
      if (r && r.photos && r.photos[idx]) {
        $('#admLightboxImg').src = r.photos[idx];
        $('#admLightboxImg').alt = 'Фото-референс';
        $('#admLightbox').showModal();
      }
      return;
    }
    const dateBtn = t.closest('[data-date-action]');
    if (dateBtn) {
      const val = dateBtn.getAttribute('data-date');
      const action = dateBtn.getAttribute('data-date-action');
      const d = db.data.dates.find((x) => x.date === val);
      if (!d) return;
      if (action === 'toggle') {
        d.status = d.status === 'open' ? 'closed' : 'open';
        if (save()) { renderDates(); renderRequests(); toast(d.status === 'closed' ? 'Дата ' + EN.fmtFull(val) + ' закрыта — на сайте её больше не видно.' : 'Дата ' + EN.fmtFull(val) + ' снова открыта.'); }
      } else if (action === 'del') {
        if (!confirm('Удалить дату ' + EN.fmtFull(val) + '? Заявки на неё останутся в списке заявок.')) return;
        db.data.dates = db.data.dates.filter((x) => x.date !== val);
        if (save()) { renderDates(); renderRequests(); toast('Дата удалена.'); }
      }
      return;
    }
    const wdel = t.closest('[data-work-del]');
    if (wdel) {
      const id = wdel.getAttribute('data-work-del');
      if (!confirm('Удалить это фото из портфолио? На сайте оно тоже исчезнет.')) return;
      db.data.works = db.data.works.filter((w) => w.id !== id);
      if (save()) { renderWorks(); toast('Фото удалено из портфолио.'); }
      return;
    }
    if (t.closest('#admLightbox') || t.closest('[data-adm-lightbox-close]')) { $('#admLightbox').close(); return; }
  });

  $('#addDateBtn').addEventListener('click', addDate);
  $('#newDate').addEventListener('keydown', (e) => { if (e.key === 'Enter') addDate(); });
  $('#addWorkBtn').addEventListener('click', () => $('#workInput').click());
  $('#workInput').addEventListener('change', (e) => { const f = Array.from(e.target.files || []); e.target.value = ''; addWorks(f); });
  $('#resetBtn').addEventListener('click', () => {
    if (!confirm('Сбросить демо-данные? Все тестовые заявки, даты и фото работ вернутся к исходным.')) return;
    db.data = EN.resetDemo();
    renderAll();
    toast('Демо-данные сброшены.');
  });
  const lb = $('#admLightbox');
  lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });

  window.addEventListener('storage', (e) => {
    if (e.key !== EN.KEY) return;
    reload();
    renderAll();
  });

  function renderAll() {
    $('#cntDates').textContent = String((db.data.dates || []).filter((d) => d.status === 'open' && d.date >= EN.todayKey()).length);
    renderRequests();
    renderDates();
    renderWorks();
  }

  // min attribute for date input + default suggestion
  const nd = $('#newDate');
  if (nd) {
    nd.min = EN.todayKey();
    nd.value = EN.dateKey(EN.addDays(new Date(), 4));
  }
  renderAll();
})();
