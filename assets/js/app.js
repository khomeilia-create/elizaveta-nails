/* Елизавета · nail studio — лендинг и квиз записи (прототип, localStorage) */
(function () {
  'use strict';
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const EN = window.EN;
  const MAX_PHOTOS = 5;

  const STEP_LABELS = { date: 'Дата', design: 'Дизайн', details: 'Детали', wish: 'Пожелания', contact: 'Контакты' };

  const state = {
    db: EN.getDB(),
    step: 'date',
    form: { date: '', design: '', styles: [], details: '', photos: [], wish: '', name: '', telegram: '', from: '', consent: false },
    success: false,
    request: null,
    submitting: false,
    photosBusy: false
  };
  let advanceTimer = null;
  let toastTimer = null;
  let photoSeq = 0;

  const quizCard = $('#quizCard');
  const quizBody = $('#quizBody');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function ic(name, cls) { return '<svg class="ic ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3400);
  }

  /* ─────────────────────────── dates / steps ─────────────────────────── */
  function openDates() {
    const today = EN.todayKey();
    return state.db.dates
      .filter((d) => d.status === 'open' && d.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  function steps() {
    const s = ['date', 'design'];
    if (state.form.design !== 'without') s.push('details');
    s.push('wish', 'contact');
    return s;
  }
  function nextKey(k) { const s = steps(); const i = s.indexOf(k); return i >= 0 ? s[i + 1] : null; }
  function prevKey(k) { const s = steps(); const i = s.indexOf(k); return i > 0 ? s[i - 1] : null; }

  function goStep(key, opts) {
    if (!key) return;
    state.step = key;
    render();
    if (!opts || !opts.noScroll) {
      const y = quizCard.getBoundingClientRect().top + window.scrollY - 88;
      if (window.innerWidth <= 880 || window.scrollY > y + 10 || window.scrollY < y - 500) {
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    }
  }

  /* ─────────────────────────── progress ─────────────────────────── */
  function renderProgress() {
    const s = steps();
    const idx = Math.max(0, s.indexOf(state.step));
    $('#stepCounter').textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(s.length).padStart(2, '0');
    $('#progressBar').style.width = (((idx + 1) / s.length) * 100).toFixed(2) + '%';
    $('#stepDots').innerHTML = s.map((k, i) => {
      const cls = i < idx ? 'done' : (i === idx ? 'current' : '');
      if (i < idx) return '<button type="button" class="sd ' + cls + '" data-goto="' + k + '"><i></i><span>' + STEP_LABELS[k] + '</span></button>';
      return '<span class="sd ' + cls + '"><i></i><span>' + STEP_LABELS[k] + '</span></span>';
    }).join('');
  }

  /* ─────────────────────────── steps markup ─────────────────────────── */
  function backBtn(key) {
    const prev = prevKey(key);
    return '<button type="button" class="btn-back ' + (prev ? '' : 'invisible') + '" data-back' + (prev ? '' : ' disabled') + '>' + ic('arrow-left') + ' Назад</button>';
  }

  function stepDate() {
    const dates = openDates();
    if (state.form.date && !dates.some((d) => d.date === state.form.date)) state.form.date = '';
    const grid = dates.length
      ? '<div class="dates-grid">' + dates.map((d, i) => {
          const p = EN.parts(d.date);
          const sel = state.form.date === d.date;
          return '<button type="button" class="date-card' + (sel ? ' selected' : '') + '" data-date="' + d.date + '" style="--i:' + i + '" aria-pressed="' + sel + '">' +
            '<span class="dc-wd">' + p.weekday + '</span>' +
            '<span class="dc-day">' + p.day + '</span>' +
            '<span class="dc-mo">' + p.monthGen + '</span>' +
            '<span class="dc-free">' + (sel ? 'выбрано' : 'свободно') + '</span>' +
            '</button>';
        }).join('') + '</div>'
      : '<div class="dates-empty"><b>Свободных дат пока нет</b><span>Я обновляю окошко записи — загляни сюда чуть позже. Совсем скоро появятся новые окошки.</span></div>';
    return '<div class="step-anim">' +
      '<div class="step-lead"><h2 class="step-title">Когда тебе удобно?</h2><p class="step-sub">Это свободные даты на ближайшее время. Одна запись в день — выбери ту, что подходит именно тебе.</p></div>' +
      grid +
      '<div class="quiz-nav">' + backBtn('date') + '<span class="quiz-tip">' + (dates.length ? 'нажми на дату — и идём дальше' : 'загляни попозже ✿') + '</span></div>' +
      '</div>';
  }

  function stepDesign() {
    const opts = [
      { id: 'with', title: 'С дизайном', desc: 'Френч, рисунки, наращивание, наклейки или стемпинг', ico: '✦' },
      { id: 'without', title: 'Без дизайна', desc: 'Однотонное покрытие — аккуратно и классически', ico: 'ring' },
      { id: 'unsure', title: 'Пока не знаю', desc: 'Ничего страшного — выберем вместе', ico: '?' }
    ];
    return '<div class="step-anim">' +
      '<div class="step-lead"><h2 class="step-title">Какой маникюр <em>хочется?</em></h2><p class="step-sub">Выбери то, что ближе. Если сомневаешься — так и напиши, я подскажу.</p></div>' +
      '<div class="choice-grid">' + opts.map((o) =>
        '<button type="button" class="choice-card' + (state.form.design === o.id ? ' selected' : '') + '" data-design="' + o.id + '" aria-pressed="' + (state.form.design === o.id) + '">' +
          '<span class="choice-ico" aria-hidden="true">' + (o.ico === 'ring' ? '<span class="ico-ring"></span>' : o.ico) + '</span>' +
          '<span class="choice-title">' + o.title + '</span>' +
          '<span class="choice-desc">' + o.desc + '</span>' +
          '<span class="choice-arrow">' + ic('arrow') + '</span>' +
        '</button>').join('') + '</div>' +
      '<div class="quiz-nav">' + backBtn('design') + '<span class="quiz-tip">можно изменить на любом шаге</span></div>' +
      '</div>';
  }

  function stepDetails() {
    const unsure = state.form.design === 'unsure';
    const chips = EN.DESIGNS.map((d) => {
      const sel = state.form.styles.indexOf(d.id) >= 0;
      return '<button type="button" class="chip-toggle' + (sel ? ' selected' : '') + '" data-style="' + d.id + '" aria-pressed="' + sel + '"><span class="ct-mark">' + (sel ? '✓' : '+') + '</span>' + esc(d.label) + '</button>';
    }).join('');
    return '<div class="step-anim">' +
      '<div class="step-lead"><h2 class="step-title">' + (unsure ? 'Расскажи, что тебе <em>нравится</em>' : 'Что хочется <em>в дизайне?</em>') + '</h2><p class="step-sub">' + (unsure ? 'Можно выбрать направления, описать идею словами или просто приложить фото — разберёмся вместе.' : 'Отметь всё, что откликается, опиши идею и приложи фото-референсы — так я точнее пойму настроение.') + '</p></div>' +
      '<div class="chips" role="group" aria-label="Виды дизайна">' + chips + '</div>' +
      '<label class="field-label" for="detailsText">Опиши идею <span class="opt">необязательно</span></label>' +
      '<textarea id="detailsText" class="textarea" rows="3" placeholder="Например: нежный френч с тонкой линией и золотой акцент на безымянном…" maxlength="700">' + esc(state.form.details) + '</textarea>' +
      '<div id="detailsError" class="field-error"></div>' +
      '<div class="upload-block">' +
        '<div class="upload-head"><span class="field-label">Фото-референсы <span class="opt">необязательно</span></span><span id="photoCounter" class="photo-count">' + state.form.photos.length + ' / ' + MAX_PHOTOS + '</span></div>' +
        '<div id="dropzone" class="dropzone" tabindex="0" role="button" aria-label="Загрузить фото-референсы">' +
          '<input id="photoInput" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden>' +
          '<div class="dz-icon">' + ic('upload') + '</div>' +
          '<div class="dz-text"><b>Перетащи фото сюда</b> или <span>выбери на устройстве</span></div>' +
          '<div class="dz-hint">JPG, PNG или WEBP · до 5 фото · можно прикрепить прямо с телефона</div>' +
        '</div>' +
        '<div id="photoGrid" class="photo-grid"></div>' +
        '<div id="photoError" class="field-error"></div>' +
        '<div class="upload-note">Фото нужны только чтобы понять идею. Если референсов нет — просто опиши словами.</div>' +
      '</div>' +
      '<div class="quiz-nav">' + backBtn('details') + '<button type="button" class="btn btn-primary" data-next>Далее ' + ic('arrow') + '</button></div>' +
      '</div>';
  }

  function stepWish() {
    return '<div class="step-anim">' +
      '<div class="step-lead"><h2 class="step-title">Твои <em>пожелания</em></h2><p class="step-sub">Что важно учесть? Форма, длина, настроение, аллергии — напиши в свободной форме. Даже «нет пожеланий» подойдёт.</p></div>' +
      '<label class="field-label" for="wishText">Пожелания <span class="req">*</span></label>' +
      '<textarea id="wishText" class="textarea" rows="4" placeholder="Например: длинные миндальные, спокойный нюд, без пилки, люблю минимализм…" maxlength="900">' + esc(state.form.wish) + '</textarea>' +
      '<div id="wishError" class="field-error"></div>' +
      '<div class="quiz-nav">' + backBtn('wish') + '<button type="button" class="btn btn-primary" data-next>Далее ' + ic('arrow') + '</button></div>' +
      '</div>';
  }

  function stepContact() {
    return '<div class="step-anim">' +
      '<div class="step-lead"><h2 class="step-title">Осталось <em>познакомиться</em></h2><p class="step-sub">Оставь контакты — Елизавета напишет в Telegram, чтобы подтвердить запись и прислать адрес.</p></div>' +
      '<div class="form-grid">' +
        '<label class="field"><span class="field-label">Имя <span class="req">*</span></span><input id="nameInput" class="input" type="text" autocomplete="name" placeholder="Как к тебе обращаться" maxlength="60" value="' + esc(state.form.name) + '"><span class="field-error" data-err="name"></span></label>' +
        '<label class="field"><span class="field-label">Telegram <span class="req">*</span></span><input id="tgInput" class="input" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="@username" maxlength="60" value="' + esc(state.form.telegram) + '"><span class="field-error" data-err="telegram"></span></label>' +
      '</div>' +
      '<label class="field"><span class="field-label">От кого пришла <span class="opt">необязательно, но приятно</span></span><input id="fromInput" class="input" type="text" autocomplete="off" placeholder="Например, от Ани или @anna" maxlength="80" value="' + esc(state.form.from) + '"><span class="field-hint">Подскажи, кто посоветовал — передам спасибо ✿</span></label>' +
      '<label class="checkline"><input id="consentInput" type="checkbox"' + (state.form.consent ? ' checked' : '') + '><span class="checkmark" aria-hidden="true"></span><span>Согласна на обработку персональных данных — всё останется между нами и только для записи.</span></label>' +
      '<div id="contactError" class="field-error"></div>' +
      '<div class="girl-note">' + ic('star') + ' Маникюр делается только для девушек.</div>' +
      '<div class="quiz-nav">' + backBtn('contact') + '<button type="button" class="btn btn-primary btn-submit" id="submitBtn">Отправить заявку ' + ic('arrow') + '</button></div>' +
      '</div>';
  }

  function renderStep() {
    if (state.step === 'date') quizBody.innerHTML = stepDate();
    else if (state.step === 'design') quizBody.innerHTML = stepDesign();
    else if (state.step === 'details') quizBody.innerHTML = stepDetails();
    else if (state.step === 'wish') quizBody.innerHTML = stepWish();
    else quizBody.innerHTML = stepContact();
    if (state.step === 'details') renderPhotos();
  }

  function render() {
    if (state.success) { renderSuccess(); return; }
    quizCard.classList.remove('is-success');
    renderProgress();
    renderStep();
  }

  /* ─────────────────────────── photos ─────────────────────────── */
  function renderPhotos() {
    const grid = $('#photoGrid');
    if (!grid) return;
    grid.innerHTML = state.form.photos.map((p, i) =>
      '<div class="photo-item"><img src="' + p.src + '" alt="Фото-референс ' + (i + 1) + '"><button type="button" class="photo-remove" data-remove-photo="' + p.id + '" aria-label="Удалить фото ' + (i + 1) + '">' + ic('x') + '</button></div>'
    ).join('');
    const counter = $('#photoCounter');
    if (counter) counter.textContent = state.form.photos.length + ' / ' + MAX_PHOTOS;
    const dz = $('#dropzone');
    if (dz) dz.classList.toggle('is-full', state.form.photos.length >= MAX_PHOTOS);
    const err = $('#photoError');
    if (err) err.textContent = '';
  }

  function compressImage(file, maxSide, quality) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const w0 = img.naturalWidth || img.width;
          const h0 = img.naturalHeight || img.height;
          const scale = Math.min(1, maxSide / Math.max(w0, h0));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w0 * scale));
          c.height = Math.max(1, Math.round(h0 * scale));
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#fffaf4';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          resolve(c.toDataURL('image/jpeg', quality));
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Не удалось открыть фото')); };
      img.src = url;
    });
  }

  async function handleFiles(fileList) {
    const errEl = $('#photoError');
    if (errEl) errEl.textContent = '';
    if (state.photosBusy) return;
    let files = Array.from(fileList || []);
    const room = MAX_PHOTOS - state.form.photos.length;
    if (room <= 0) { if (errEl) errEl.textContent = 'Уже 5 фото — удали лишние, чтобы добавить новые.'; return; }
    const valid = files.filter((f) => /^image\/(jpeg|png|webp)$/i.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name));
    if (!valid.length) { if (errEl) errEl.textContent = 'Подойдут JPG, PNG или WEBP. Попробуй другое фото.'; return; }
    if (valid.length > room) {
      files = valid.slice(0, room);
      if (errEl) errEl.textContent = 'Можно приложить не больше 5 фото — добавлю первые ' + room + '.';
    } else {
      files = valid;
    }
    state.photosBusy = true;
    const counter = $('#photoCounter');
    if (counter) counter.textContent = 'обрабатываю…';
    for (const f of files) {
      if (f.size > 25 * 1024 * 1024) {
        if (errEl) errEl.textContent = 'Одно из фото больше 25 МБ — пропустила его.';
        continue;
      }
      try {
        const src = await compressImage(f, 1280, 0.78);
        state.form.photos.push({ id: 'ph-' + (++photoSeq), src: src, name: f.name || 'photo.jpg' });
        if (state.form.photos.length >= MAX_PHOTOS) break;
      } catch (e) {
        if (errEl) errEl.textContent = 'Одно из фото не открылось — попробуй JPG или PNG.';
      }
    }
    state.photosBusy = false;
    if ($('#photoGrid')) renderPhotos();
  }

  /* ─────────────────────────── validation & submit ─────────────────────────── */
  function setErr(sel, msg) {
    const el = $(sel);
    if (!el) return;
    el.textContent = msg || '';
    if (el.classList && (el.classList.contains('input') || el.classList.contains('textarea'))) el.classList.toggle('invalid', !!msg);
  }

  function validateDetails() {
    if (state.form.design === 'with' && !state.form.styles.length && !state.form.details.trim() && !state.form.photos.length) {
      setErr('#detailsError', 'Выбери хотя бы одно направление, опиши идею или приложи фото — или вернись и выбери «Пока не знаю».');
      return false;
    }
    setErr('#detailsError', '');
    return true;
  }
  function validateWish() {
    const t = state.form.wish.trim();
    if (t.length < 2) {
      setErr('#wishError', 'Напиши пару слов о пожеланиях — даже «нет пожеланий» подойдёт.');
      if ($('#wishText')) { $('#wishText').classList.add('invalid'); $('#wishText').focus(); }
      return false;
    }
    setErr('#wishError', '');
    return true;
  }
  function normalizeTg(raw) {
    let t = String(raw || '').trim();
    t = t.replace(/^https?:\/\/(t\.me|telegram\.me)\//i, '').replace(/^@+/, '').replace(/\/+$/, '');
    return t;
  }
  function validateContact() {
    let ok = true;
    const name = state.form.name.trim();
    const tgRaw = normalizeTg(state.form.telegram);
    state.form.telegram = tgRaw;
    setErr('[data-err="name"]', '');
    setErr('[data-err="telegram"]', '');
    setErr('#contactError', '');
    if (name.length < 2) { setErr('[data-err="name"]', 'Напиши, как к тебе обращаться.'); if ($('#nameInput')) $('#nameInput').classList.add('invalid'); ok = false; }
    if (!/^[A-Za-z0-9_]{4,32}$/.test(tgRaw)) {
      setErr('[data-err="telegram"]', tgRaw ? 'Проверь username: латинские буквы, цифры и _, от 4 до 32 символов.' : 'Укажи Telegram — туда придёт подтверждение записи.');
      if ($('#tgInput')) $('#tgInput').classList.add('invalid');
      ok = false;
    }
    if (!state.form.consent) {
      setErr('#contactError', 'Нужно согласие на обработку данных — без него не смогу принять заявку.');
      ok = false;
    }
    if (!ok) {
      const first = $('.invalid') || $('#consentInput');
      if (first && first.scrollIntoView) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    return true;
  }

  function confetti() {
    const layer = $('.confetti-layer');
    if (!layer) return;
    const colors = ['#e9b7b6', '#f1c9c2', '#b52b44', '#e2c08d', '#d98e97', '#7d9470'];
    let html = '';
    for (let i = 0; i < 26; i++) {
      const left = Math.round(Math.random() * 96);
      const delay = (Math.random() * 0.9).toFixed(2);
      const dur = (2.6 + Math.random() * 2).toFixed(2);
      const drift = (Math.random() * 140 - 70).toFixed(0);
      const rot = (Math.random() * 500 + 120).toFixed(0);
      const w = 6 + Math.round(Math.random() * 6);
      html += '<span class="confetti" style="left:' + left + '%;width:' + w + 'px;height:' + (w + 5) + 'px;background:' + colors[i % colors.length] + ';--delay:' + delay + 's;--dur:' + dur + 's;--drift:' + drift + 'px;--rot:' + rot + 'deg"></span>';
    }
    layer.innerHTML = html;
  }

  function submit() {
    if (state.submitting) return;
    state.db = EN.getDB();
    if (!state.form.date || !openDates().some((d) => d.date === state.form.date)) {
      state.form.date = '';
      state.step = 'date';
      render();
      toast('Эта дата уже закрылась — выбери, пожалуйста, другую.');
      return;
    }
    if (!validateContact()) return;
    state.submitting = true;
    const btn = $('#submitBtn');
    if (btn) { btn.disabled = true; btn.innerHTML = 'Отправляю…'; }
    setTimeout(() => {
      state.db = EN.getDB();
      const req = {
        id: 'r-' + Date.now(),
        demo: false,
        date: state.form.date,
        design: state.form.design || 'unsure',
        styles: state.form.styles.slice(),
        details: state.form.details.trim(),
        wish: state.form.wish.trim(),
        photos: state.form.photos.map((p) => p.src),
        name: state.form.name.trim(),
        telegram: '@' + normalizeTg(state.form.telegram),
        from: state.form.from.trim(),
        consent: true,
        status: 'new',
        createdAt: Date.now()
      };
      try {
        state.db.requests.unshift(req);
        EN.saveDB(state.db);
      } catch (e) {
        state.submitting = false;
        if (btn) { btn.disabled = false; btn.innerHTML = 'Отправить заявку ' + ic('arrow'); }
        setErr('#contactError', 'В прототипе не хватило места в браузере для сохранения (скорее всего, фото тяжёлые). Попробуй меньше фото или начни заново.');
        return;
      }
      state.submitting = false;
      state.success = true;
      state.request = req;
      render();
      window.scrollTo({ top: Math.max(0, quizCard.getBoundingClientRect().top + window.scrollY - 88), behavior: 'smooth' });
    }, 550);
  }

  function renderSuccess() {
    const r = state.request;
    const stylesTxt = (r.styles || []).map((id) => { const d = EN.DESIGNS.find((x) => x.id === id); return d ? d.label : ''; }).filter(Boolean).join(' · ');
    let designTxt = EN.DESIGNS_LABEL[r.design] || 'Маникюр';
    if (r.design === 'with' && stylesTxt) designTxt = stylesTxt;
    quizCard.classList.add('is-success');
    quizBody.innerHTML = '<div class="success">' +
      '<div class="confetti-layer" aria-hidden="true"></div>' +
      '<div class="success-art"><span class="sa-ring"></span><span class="sa-ring sa-ring2"></span><span class="sa-star">' + ic('star') + '</span></div>' +
      '<div class="eyebrow center"><span class="dot"></span> заявка отправлена</div>' +
      '<h3>Спасибо, <em>' + esc(r.name.split(' ')[0]) + '!</em></h3>' +
      '<p>Я получила заявку и напишу тебе в Telegram <b>' + esc(r.telegram) + '</b>, чтобы подтвердить запись и прислать адрес. Обычно отвечаю в течение дня.</p>' +
      '<div class="success-summary">' +
        '<div><span>дата</span><b>' + esc(EN.fmtLong(r.date)) + '</b></div>' +
        '<div><span>маникюр</span><b>' + esc(designTxt) + '</b></div>' +
        '<div><span>имя</span><b>' + esc(r.name) + '</b></div>' +
      '</div>' +
      '<div class="success-actions"><button type="button" class="btn btn-primary" id="againBtn">Записаться ещё раз ' + ic('arrow') + '</button><a class="btn btn-ghost" href="#works">Посмотреть работы</a></div>' +
      '</div>';
    confetti();
  }

  function resetQuiz() {
    state.form = { date: '', design: '', styles: [], details: '', photos: [], wish: '', name: '', telegram: '', from: '', consent: false };
    state.success = false;
    state.request = null;
    state.submitting = false;
    state.step = 'date';
    state.db = EN.getDB();
    render();
    window.scrollTo({ top: Math.max(0, quizCard.getBoundingClientRect().top + window.scrollY - 88), behavior: 'smooth' });
  }

  /* ─────────────────────────── events ─────────────────────────── */
  quizBody.addEventListener('click', (e) => {
    const t = e.target;
    const dateBtn = t.closest('[data-date]');
    if (dateBtn) {
      const val = dateBtn.getAttribute('data-date');
      state.form.date = val;
      $$('.date-card', quizBody).forEach((b) => {
        const on = b === dateBtn;
        b.classList.toggle('selected', on);
        b.setAttribute('aria-pressed', String(on));
        const free = $('.dc-free', b);
        if (free) free.textContent = on ? 'выбрано' : 'свободно';
      });
      clearTimeout(advanceTimer);
      advanceTimer = setTimeout(() => { if (state.step === 'date' && state.form.date === val) goStep('design'); }, 340);
      return;
    }
    const designBtn = t.closest('[data-design]');
    if (designBtn) {
      const val = designBtn.getAttribute('data-design');
      state.form.design = val;
      $$('.choice-card', quizBody).forEach((b) => { const on = b === designBtn; b.classList.toggle('selected', on); b.setAttribute('aria-pressed', String(on)); });
      clearTimeout(advanceTimer);
      advanceTimer = setTimeout(() => { if (state.step === 'design' && state.form.design === val) goStep(val === 'without' ? 'wish' : 'details'); }, 360);
      return;
    }
    const styleBtn = t.closest('[data-style]');
    if (styleBtn) {
      const id = styleBtn.getAttribute('data-style');
      const i = state.form.styles.indexOf(id);
      if (i >= 0) state.form.styles.splice(i, 1); else state.form.styles.push(id);
      const on = state.form.styles.indexOf(id) >= 0;
      styleBtn.classList.toggle('selected', on);
      styleBtn.setAttribute('aria-pressed', String(on));
      const mark = $('.ct-mark', styleBtn);
      if (mark) mark.textContent = on ? '✓' : '+';
      setErr('#detailsError', '');
      return;
    }
    const rm = t.closest('[data-remove-photo]');
    if (rm) {
      const id = rm.getAttribute('data-remove-photo');
      state.form.photos = state.form.photos.filter((p) => p.id !== id);
      renderPhotos();
      return;
    }
    if (t.closest('[data-goto]')) { goStep(t.closest('[data-goto]').getAttribute('data-goto')); return; }
    if (t.closest('[data-back]')) {
      clearTimeout(advanceTimer);
      const prev = prevKey(state.step);
      if (prev) goStep(prev);
      return;
    }
    if (t.closest('[data-next]')) {
      clearTimeout(advanceTimer);
      if (state.step === 'details') {
        state.form.details = ($('#detailsText') || {}).value || state.form.details;
        if (!validateDetails()) return;
        goStep('wish');
      } else if (state.step === 'wish') {
        state.form.wish = ($('#wishText') || {}).value || state.form.wish;
        if (!validateWish()) return;
        goStep('contact');
      }
      return;
    }
    if (t.closest('#submitBtn')) { submit(); return; }
    if (t.closest('#againBtn')) { resetQuiz(); return; }
    if (t.closest('#dropzone') || t.closest('.dz-text')) {
      if (state.form.photos.length >= MAX_PHOTOS) { setErr('#photoError', 'Уже 5 фото — удали лишние, чтобы добавить новые.'); return; }
      const inp = $('#photoInput');
      if (inp) inp.click();
      return;
    }
  });

  quizBody.addEventListener('input', (e) => {
    const t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'detailsText') { state.form.details = t.value; if (state.form.details.trim()) setErr('#detailsError', ''); }
    else if (t.id === 'wishText') { state.form.wish = t.value; if (t.value.trim().length >= 2) { setErr('#wishError', ''); t.classList.remove('invalid'); } }
    else if (t.id === 'nameInput') { state.form.name = t.value; if (t.value.trim().length >= 2) { t.classList.remove('invalid'); setErr('[data-err="name"]', ''); } }
    else if (t.id === 'tgInput') { state.form.telegram = t.value; if (t.value.trim()) { t.classList.remove('invalid'); setErr('[data-err="telegram"]', ''); } }
    else if (t.id === 'fromInput') { state.form.from = t.value; }
  });

  quizBody.addEventListener('change', (e) => {
    const t = e.target;
    if (!t) return;
    if (t.id === 'consentInput') {
      state.form.consent = !!t.checked;
      if (t.checked) setErr('#contactError', '');
    } else if (t.id === 'photoInput') {
      const files = Array.from(t.files || []);
      t.value = '';
      handleFiles(files);
    }
  });

  quizBody.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && t.id === 'dropzone' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      if (state.form.photos.length >= MAX_PHOTOS) { setErr('#photoError', 'Уже 5 фото — удали лишние, чтобы добавить новые.'); return; }
      const inp = $('#photoInput');
      if (inp) inp.click();
    }
  });

  quizBody.addEventListener('dragover', (e) => {
    const dz = e.target.closest && e.target.closest('#dropzone');
    if (dz) { e.preventDefault(); dz.classList.add('dragover'); }
  });
  quizBody.addEventListener('dragleave', (e) => {
    const dz = e.target.closest && e.target.closest('#dropzone');
    if (dz && !dz.contains(e.relatedTarget)) dz.classList.remove('dragover');
  });
  quizBody.addEventListener('drop', (e) => {
    const dz = e.target.closest && e.target.closest('#dropzone');
    if (!dz) return;
    e.preventDefault();
    dz.classList.remove('dragover');
    handleFiles(e.dataTransfer ? e.dataTransfer.files : []);
  });

  /* ─────────────────────────── works & lightbox ─────────────────────────── */
  function renderWorks() {
    const grid = $('#worksGrid');
    if (!grid) return;
    const works = (state.db.works || []).filter((w) => w && w.src);
    if (!works.length) { grid.innerHTML = ''; grid.style.display = 'none'; return; }
    grid.style.display = '';
    grid.innerHTML = works.map((w, i) => {
      const cap = [w.tag, w.title].filter(Boolean).join(' · ') || 'Работа Елизаветы';
      return '<button type="button" class="work-card" data-work="' + esc(w.id) + '" aria-label="Открыть работу: ' + esc(cap) + '">' +
        '<img src="' + esc(w.src) + '" alt="' + esc(cap) + '" loading="lazy" decoding="async">' +
        '<span class="work-num">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span class="work-cap">' + (w.tag ? '<span class="work-tag">' + esc(w.tag) + '</span>' : '') + (w.title ? '<span class="work-title">' + esc(w.title) + '</span>' : '') + '</span>' +
        '</button>';
    }).join('');
  }
  document.addEventListener('click', (e) => {
    const card = e.target.closest && e.target.closest('[data-work]');
    if (card && !card.closest('.works-grid.is-admin')) {
      const w = (state.db.works || []).find((x) => x.id === card.getAttribute('data-work'));
      if (!w) return;
      const lb = $('#lightbox');
      const img = $('#lightboxImg');
      if (!lb || !img) return;
      img.src = w.src;
      img.alt = [w.tag, w.title].filter(Boolean).join(' · ') || 'Работа Елизаветы';
      $('#lightboxCap').textContent = [w.tag, w.title].filter(Boolean).join(' · ') || 'Елизавета · маникюр';
      if (typeof lb.showModal === 'function') lb.showModal();
    }
  });
  const lb = $('#lightbox');
  if (lb) {
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target.closest('[data-lightbox-close]')) lb.close(); });
  }

  /* ─────────────────────────── boot ─────────────────────────── */
  function observeReveals() {
    const els = $$('.reveal');
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); } });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    els.forEach((el) => io.observe(el));
  }

  window.addEventListener('storage', (e) => {
    if (e.key !== EN.KEY) return;
    state.db = EN.getDB();
    renderWorks();
    if (!state.success && state.step === 'date') render();
  });

  const y = $('#year');
  if (y) y.textContent = String(new Date().getFullYear());
  state.db = EN.getDB();
  renderWorks();
  render();
  observeReveals();
})();
