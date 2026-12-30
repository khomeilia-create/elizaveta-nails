/* Елизавета · nail studio — данные прототипа (localStorage). */
(function () {
  'use strict';

  const KEY = 'elizaveta_nails_db_v2';

  const BRAND = {
    name: 'Елизавета',
    latin: 'ELIZAVETA',
    tagline: 'nail studio',
    city: 'Москва',
    area: 'Чертаново Южное',
    notifyTelegram: 'khome_i'
  };

  const DESIGNS = [
    { id: 'french', label: 'Френч', hint: 'классика и не только' },
    { id: 'drawings', label: 'Рисунки', hint: 'роспись, узоры, акценты' },
    { id: 'extensions', label: 'Наращивание', hint: 'форма и длина' },
    { id: 'stickers', label: 'Наклейки', hint: 'стразы, слайдеры, декор' },
    { id: 'stamping', label: 'Стемпинг', hint: 'узоры с пластины' }
  ];

  const DESIGNS_LABEL = {
    with: 'С дизайном',
    without: 'Без дизайна',
    unsure: 'Пока не знаю — подскажите'
  };

  const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const WEEKDAYS_FULL = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

  function pad(n) { return String(n).padStart(2, '0'); }
  function dateKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseKey(k) { const p = String(k).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(base, n) { const d = new Date(base.getFullYear(), base.getMonth(), base.getDate()); d.setDate(d.getDate() + n); return d; }
  function todayKey() { return dateKey(new Date()); }
  function fmtFull(k) { const d = parseKey(k); return d.getDate() + ' ' + MONTHS_GEN[d.getMonth()]; }
  function fmtLong(k) { const d = parseKey(k); return WEEKDAYS_FULL[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS_GEN[d.getMonth()]; }
  function parts(k) {
    const d = parseKey(k);
    return { weekday: WEEKDAYS_SHORT[d.getDay()], weekdayFull: WEEKDAYS_FULL[d.getDay()], day: String(d.getDate()).padStart(2, '0'), month: MONTHS_SHORT[d.getMonth()], monthGen: MONTHS_GEN[d.getMonth()], year: d.getFullYear() };
  }
  function plural(n, forms) {
    n = Math.abs(Number(n) || 0) % 100;
    const d = n % 10;
    if (d === 1 && n !== 11) return forms[0];
    if (d >= 2 && d <= 4 && (n < 10 || n >= 20)) return forms[1];
    return forms[2];
  }

  function seedDates() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const plan = [
      { off: 3, status: 'open' },
      { off: 5, status: 'open' },
      { off: 8, status: 'open' },
      { off: 10, status: 'open' },
      { off: 12, status: 'closed' },
      { off: 15, status: 'open' },
      { off: 17, status: 'open' },
      { off: 19, status: 'open' },
      { off: 22, status: 'open' }
    ];
    return plan.map(function (x) { const k = dateKey(addDays(today, x.off)); return { id: k, date: k, status: x.status }; });
  }

  const WORK_SEED = [
    { id: 'w1', src: 'assets/img/work-french.jpg', title: 'Нежный френч', tag: 'Френч' },
    { id: 'w2', src: 'assets/img/work-floral.jpg', title: 'Роспись вишнёвыми лепестками', tag: 'Рисунки' },
    { id: 'w3', src: 'assets/img/work-berry.jpg', title: 'Ягодный глянец', tag: 'Дизайн' },
    { id: 'w4', src: 'assets/img/work-daisies.jpg', title: 'Ромашки и стразы', tag: 'Наклейки' },
    { id: 'w5', src: 'assets/img/work-stamping.jpg', title: 'Стемпинг и золото', tag: 'Стемпинг' },
    { id: 'w6', src: 'assets/img/work-stiletto.jpg', title: 'Наращивание с жемчугом', tag: 'Наращивание' }
  ];

  function seedRequests(dates) {
    const open = dates.filter(function (d) { return d.status === 'open'; });
    const a = open[0] ? open[0].date : dateKey(addDays(new Date(), 3));
    const b = open[1] ? open[1].date : dateKey(addDays(new Date(), 5));
    const base = Date.now();
    return [
      {
        id: 'demo-1', demo: true, date: a, design: 'with', styles: ['french', 'stamping'], details: 'Хочу нежный френч с тонкой белой линией и золотыми акцентами на двух пальцах.', wish: 'Длина средняя, миндаль, покрытие поплотнее.', photos: ['assets/img/work-french.jpg', 'assets/img/work-stamping.jpg'], name: 'Аня', telegram: '@anya_demo', from: 'от Маши', consent: true, status: 'new', createdAt: base - 1000 * 60 * 42
      },
      {
        id: 'demo-2', demo: true, date: b, design: 'without', styles: [], details: '', wish: 'Однотонное молочное покрытие, без дизайна. Длина короткая.', photos: [], name: 'Марина', telegram: '@marina_demo', from: 'от Ани', consent: true, status: 'done', createdAt: base - 1000 * 60 * 60 * 19
      }
    ];
  }

  function seed() {
    const dates = seedDates();
    return {
      version: 2,
      settings: { brand: BRAND, onePerDay: true, autoClose: false },
      dates: dates,
      works: WORK_SEED.map(function (w) { return Object.assign({}, w); }),
      requests: seedRequests(dates)
    };
  }

  function normalize(db) {
    if (!db || typeof db !== 'object') return seed();
    if (!Array.isArray(db.dates)) db.dates = seedDates();
    if (!Array.isArray(db.works)) db.works = WORK_SEED.map(function (w) { return Object.assign({}, w); });
    if (!Array.isArray(db.requests)) db.requests = [];
    if (!db.settings) db.settings = {};
    db.version = 2;
    return db;
  }

  function getDB() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return normalize(JSON.parse(raw));
    } catch (e) { /* ignore */ }
    const db = seed();
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* ignore */ }
    return db;
  }

  function saveDB(db) {
    localStorage.setItem(KEY, JSON.stringify(db));
  }

  function resetDemo() {
    const db = seed();
    saveDB(db);
    return db;
  }

  window.EN = {
    KEY: KEY, BRAND: BRAND, DESIGNS: DESIGNS, DESIGNS_LABEL: DESIGNS_LABEL,
    WORK_SEED: WORK_SEED,
    dateKey: dateKey, parseKey: parseKey, addDays: addDays, todayKey: todayKey,
    fmtFull: fmtFull, fmtLong: fmtLong, parts: parts, plural: plural,
    getDB: getDB, saveDB: saveDB, resetDemo: resetDemo, seed: seed
  };
})();
