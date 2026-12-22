/* Glitch Q — owner's panel: SECTIONS, SMART SEARCH and "MOST USED" (round 21).

   1) Sub-tabs: the big tabs (products, economy, settings, …) used to show every block one under another. Each block now belongs to a
      small named group; a bar of pills at the top of the tab shows ONE group at a time (nothing is deleted, every block is still there).
   2) Search: the quick-search box (Ctrl K / the search button) now finds every group and feature by name or by the words you would
      use ("طلب مسبق", "صيانة", "كوبون", "سعر"…), not only the 14 top pages. Orders and customers are still found as before.
   3) Most used: the three places you open most are remembered IN THIS BROWSER ONLY (localStorage, nothing is sent anywhere) and are
      offered first in the search box and at the top of the side menu.

   The tab ids, switchTab(name) and every function the other admin files call are unchanged: this file only adds the optional 2nd
   argument switchTab(name, sub) and wraps switchTab to show the right group. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const E = v => (typeof esc === 'function' ? esc(v) : String(v == null ? '' : v));
  const base = window.switchTab;
  if (typeof base !== 'function') return;

  /* ══ 1. groups inside the big tabs ══ (order = order of the pills; the first one opens by default) */
  const SUBS = {
    products: [
      { id: 'prods', label: 'المنتجات', ico: 'fa-gamepad', secs: ['sec-prods'] },
      { id: 'cats', label: 'الأقسام', ico: 'fa-layer-group', secs: ['sec-cats'] },
      { id: 'pre', label: 'الطلب المسبق', ico: 'fa-hourglass-half', secs: ['sec-preorder'] },
      { id: 'home', label: 'منتجات الرئيسية', ico: 'fa-house', secs: ['sec-home'] },
      { id: 'import', label: 'استيراد الأسعار', ico: 'fa-file-import', secs: ['importSec'] }
    ],
    economy: [
      { id: 'review', label: 'مراجعة وتسليم', ico: 'fa-gift', secs: ['ecoAuditBox', 'sec-ecoClaims', 'ecoPendBox'] },
      { id: 'rules', label: 'قواعد النقاط والمهام', ico: 'fa-sliders', secs: ['sec-ecoRules'] },
      { id: 'cost', label: 'التكلفة والمكافآت', ico: 'fa-table', secs: ['sec-ecoCost', 'sec-ecoRewards'] },
      { id: 'ret', label: 'رسائل الاحتفاظ', ico: 'fa-envelope-open-text', secs: ['retCard'] }
    ],
    coupons: [
      { id: 'disc', label: 'الخصم العام', ico: 'fa-percent', secs: ['sec-discount'] },
      { id: 'cp', label: 'الكوبونات', ico: 'fa-ticket', secs: ['sec-coupons'] }
    ],
    users: [
      { id: 'list', label: 'المستخدمون', ico: 'fa-users', secs: ['sec-users'] },
      { id: 'dups', label: 'الحسابات المكررة', ico: 'fa-clone', secs: ['sec-dups'] }
    ],
    newsletter: [
      { id: 'write', label: 'كتابة نشرة', ico: 'fa-pen-to-square', secs: ['nlComposer'] },
      { id: 'send', label: 'إرسال للمشتركين', ico: 'fa-bullhorn', secs: ['nlSendBox'] },
      { id: 'subs', label: 'المشتركون', ico: 'fa-envelope', secs: ['sec-nlSubs'] }
    ],
    abuse: [
      { id: 'held', label: 'تنتظر قرارك', ico: 'fa-hand', secs: ['sec-frHeld', 'sec-frEvents'] },
      { id: 'cfg', label: 'درجة الصرامة', ico: 'fa-sliders', secs: ['sec-frCfg'] },
      { id: 'log', label: 'سجل التلاعب', ico: 'fa-shield-halved', secs: ['sec-abuseList'] },
      { id: 'ban', label: 'المحظورون', ico: 'fa-ban', secs: ['sec-banned'] }
    ],
    send: [
      { id: 'code', label: 'إرسال كود', ico: 'fa-paper-plane', secs: ['sec-sendCode'] },
      { id: 'bulk', label: 'إشعار جماعي', ico: 'fa-bullhorn', secs: ['sec-bulkPush'] }
    ],
    settings: [
      { id: 'site', label: 'إعدادات الموقع', ico: 'fa-sliders', secs: ['sec-siteSet'] },
      { id: 'push', label: 'إشعارات الهاتف', ico: 'fa-mobile-screen-button', secs: ['pushCard'] },
      { id: 'diag', label: 'فحص النظام', ico: 'fa-stethoscope', secs: ['diagCard'] }
    ]
  };
  const state = {};                                  /* the group last shown in each tab (this visit) */

  const PAGES = [   /* tab, title, icon, words people use for it */
    ['dashboard', 'لوحة الإحصاء', 'fa-chart-line', 'الرئيسية احصائيات مبيعات ارباح زيارات ملخص'],
    ['orders', 'الطلبات', 'fa-inbox', 'طلب تسليم قيد المراجعة مرفوض مكتمل'],
    ['products', 'المنتجات والأقسام', 'fa-gamepad', 'منتج اقسام بطاقة اشتراك لعبة'],
    ['economy', 'الأرباح والنقاط', 'fa-sack-dollar', 'نقاط ربح مكافآت هامش'],
    ['coupons', 'الكوبونات والخصومات', 'fa-ticket', 'كوبون خصم تخفيض'],
    ['ads', 'الإعلانات', 'fa-bullhorn', 'اعلان بانر ترويج'],
    ['users', 'المستخدمون', 'fa-users', 'عملاء زبائن حسابات'],
    ['reviews', 'التقييمات', 'fa-star', 'تقييم تعليقات نجوم'],
    ['newsletter', 'النشرة البريدية', 'fa-envelope', 'ايميل مشتركين نشرة'],
    ['reports', 'البلاغات', 'fa-flag', 'بلاغ شكوى'],
    ['abuse', 'مكافحة الاحتيال', 'fa-shield-halved', 'احتيال تلاعب حظر محجوز'],
    ['faq', 'الأسئلة الشائعة', 'fa-circle-question', 'سؤال جواب'],
    ['send', 'إرسال كود يدوي', 'fa-paper-plane', 'ارسال كود اشعار'],
    ['regions', 'المناطق (الريجنات)', 'fa-earth-africa', 'ريجن منطقة بلد'],
    ['settings', 'إعدادات الموقع', 'fa-sliders', 'اعدادات صيانة اشعارات فحص'],
    ['launch', 'إطلاق جديد', 'fa-rocket', 'اعادة تعيين البدء من الصفر نسخة احتياطية']
  ];
  const TITLE = {};  PAGES.forEach(p => { TITLE[p[0]] = p[1]; });

  /* things you may look for by what they DO → the group that holds them (words are matched without accents/hamza) */
  const FEATS = [
    ['products', 'pre', 'تفعيل الطلب المسبق لعدة منتجات', 'طلب مسبق حجز مسبق تاريخ صدور تاريخ الصدور preorder pre-order جماعي كل المنتجات'],
    ['products', 'pre', 'تغيير تاريخ الصدور / إلغاء الطلب المسبق', 'تاريخ صدور تأجيل الغاء طلب مسبق'],
    ['products', 'home', 'اختيار منتجات الصفحة الرئيسية', 'الصفحة الرئيسية الرئيسية واجهة الموقع بطاقات مميزة المنتجات المعروضة تحديد اختيار ما يظهر هيرو home'],
    ['products', 'home', 'ترتيب البطاقات المميزة', 'ترتيب بطاقات مميزة المنتجات الاولى الظاهرة'],
    ['products', 'prods', 'إضافة منتج جديد', 'اضافة منتج بطاقة اشتراك لعبة سعر جديد'],
    ['products', 'prods', 'تعديل سعر منتج أو اسمه', 'تعديل سعر منتج اسم صورة وصف'],
    ['products', 'prods', 'متوفر / نافد (المخزون)', 'مخزون نفذ نافد متوفر نفاد'],
    ['products', 'prods', 'حذف منتج', 'حذف ازالة منتج'],
    ['products', 'cats', 'إضافة قسم أو تعديله', 'قسم اقسام فئة ايقونة تصنيف'],
    ['products', 'import', 'استيراد قائمة الأسعار (ملصق البطاقات)', 'استيراد ملصق اسعار بطاقات فرنسا'],
    ['economy', 'review', 'مكافآت بانتظار التسليم', 'مكافأة استبدال تسليم جوائز'],
    ['economy', 'review', 'نقاط قيد المراجعة', 'نقاط معلقة اعتماد مراجعة'],
    ['economy', 'review', 'فحص الأمان المالي', 'امان مالي فحص قواعد'],
    ['economy', 'rules', 'قيمة النقطة ونسبة الربح للنقاط', 'قيمة النقطة نسبة الربح احالة صديق انتهاء صلاحية'],
    ['economy', 'rules', 'المهام اليومية والعجلة', 'مهام يومية عجلة تسجيل دخول يومي'],
    ['economy', 'cost', 'أسعار التكلفة وهامش الربح', 'تكلفة سعر الشراء هامش ربح'],
    ['economy', 'cost', 'المكافآت المتاحة للاستبدال', 'مكافآت متاحة استبدال كتالوج'],
    ['economy', 'ret', 'رسائل الاحتفاظ بالعملاء (إيميل)', 'احتفاظ عملاء رسائل ايميل عودة'],
    ['coupons', 'disc', 'الخصم العام على الموقع', 'خصم عام تخفيض كل المنتجات نسبة'],
    ['coupons', 'cp', 'إنشاء كوبون', 'كوبون كود خصم انشاء'],
    ['users', 'list', 'البحث عن مستخدم أو تعديل نقاطه', 'مستخدم عميل حساب بحث نقاط'],
    ['users', 'dups', 'الحسابات المكررة', 'مكرر حسابات متشابهة دمج'],
    ['newsletter', 'write', 'كتابة نشرة بريدية', 'نشرة كتابة ايميل مسودة'],
    ['newsletter', 'send', 'إرسال النشرة للمشتركين', 'ارسال نشرة مشتركين'],
    ['newsletter', 'subs', 'قائمة المشتركين', 'مشتركين قائمة بريد'],
    ['abuse', 'held', 'طلبات محجوزة تنتظر قرارك', 'محجوز مشبوه قرار طلب احتيال قبول رفض'],
    ['abuse', 'cfg', 'درجة صرامة مكافحة الاحتيال', 'صرامة حد الحجز حد المراقبة اعدادات الاحتيال'],
    ['abuse', 'log', 'سجل التلاعب', 'سجل تلاعب مخالفات'],
    ['abuse', 'ban', 'قائمة المحظورين', 'حظر محظورين فك الحظر'],
    ['send', 'code', 'إرسال كود يدوياً لعميل', 'ارسال كود يدوي عميل بطاقة'],
    ['send', 'bulk', 'إرسال إشعار جماعي', 'اشعار جماعي رسالة للكل'],
    ['settings', 'site', 'وضع الصيانة', 'صيانة اغلاق الموقع ايقاف'],
    ['settings', 'site', 'إيقاف نظام النقاط أو تشغيله', 'نظام النقاط ايقاف تشغيل'],
    ['settings', 'site', 'نص شريط الإعلانات (Ticker)', 'شريط اعلانات ticker نص متحرك'],
    ['settings', 'site', 'إعادة تعيين عداد الزيارات', 'زيارات عداد اعادة تعيين'],
    ['settings', 'site', 'تصدير بيانات الطلبات', 'تصدير csv بيانات طلبات'],
    ['settings', 'push', 'إشعارات الهاتف عند وصول طلب', 'اشعارات الهاتف push تنبيه طلب جديد صوت'],
    ['settings', 'diag', 'فحص النظام (الإيميل والإشعارات)', 'فحص نظام ايميل لا يصل اشعار نسيت كلمة المرور مساعد ذكي']
  ];

  /* every place you can go to: the page itself, each group, each feature */
  const PLACES = new Map();
  PAGES.forEach(p => { if (!SUBS[p[0]]) PLACES.set(p[0], { key: p[0], tab: p[0], sub: '', label: p[1], ico: p[2], kw: p[3], parent: '' }); });
  Object.keys(SUBS).forEach(t => SUBS[t].forEach(s => {
    const k = t + '/' + s.id;
    PLACES.set(k, { key: k, tab: t, sub: s.id, label: s.label, ico: s.ico, kw: (PAGES.find(p => p[0] === t) || [])[3] || '', parent: TITLE[t] || t });
  }));
  const subOf = (t, s) => (SUBS[t] || []).find(x => x.id === s);
  const FEAT_ITEMS = FEATS.filter(f => subOf(f[0], f[1])).map(f => ({ key: f[0] + '/' + f[1], tab: f[0], sub: f[1], label: f[2], ico: subOf(f[0], f[1]).ico, kw: f[3], parent: TITLE[f[0]] + ' › ' + subOf(f[0], f[1]).label, feat: true }));

  /* ══ 2. show one group at a time ══ */
  function activeTab() { const p = document.querySelector('.tab-panel.on'); return p ? p.id.replace(/^tab-/, '') : ''; }
  function leafKey(t) { return SUBS[t] ? t + '/' + (state[t] || SUBS[t][0].id) : t; }

  function buildBars() {
    Object.keys(SUBS).forEach(t => {
      const panel = $('tab-' + t); if (!panel || panel.querySelector('.subnav')) return;
      const bar = document.createElement('div');
      bar.className = 'subnav'; bar.dataset.tab = t; bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'أقسام ' + (TITLE[t] || t));
      bar.innerHTML = SUBS[t].map(s => `<button type="button" class="sn" role="tab" data-sub="${E(s.id)}" aria-selected="false"><i class="fa-solid ${E(s.ico)}"></i><span>${E(s.label)}</span></button>`).join('');
      bar.addEventListener('click', e => { const b = e.target.closest('button[data-sub]'); if (b) go(t, b.dataset.sub); });
      panel.insertBefore(bar, panel.firstChild);
    });
    measure();
  }
  function measure() { const tb = document.querySelector('.topbar'); if (tb) document.documentElement.style.setProperty('--tb-h', tb.offsetHeight + 'px'); }

  function showSub(t, sub) {
    const list = SUBS[t]; if (!list) return '';
    const s = list.find(x => x.id === sub) || list.find(x => x.id === state[t]) || list[0];
    state[t] = s.id;
    const keep = new Set(s.secs);
    list.forEach(x => x.secs.forEach(id => { const el = $(id); if (el) el.classList.toggle('sub-off', !keep.has(id)); }));
    const bar = document.querySelector(`.subnav[data-tab="${t}"]`);
    if (bar) bar.querySelectorAll('button[data-sub]').forEach(b => { const on = b.dataset.sub === s.id; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    return s.id;
  }

  /* the side menu highlights "الطلب المسبق" (not also "المنتجات والأقسام") while that group is open */
  function syncSidebar(t, sub) {
    const items = [...document.querySelectorAll('.sb-item')];
    const hit = items.find(i => i.dataset.sub && i.dataset.tab === t && i.dataset.sub === sub);
    items.forEach(i => { if (i.dataset.sub) i.classList.toggle('on', i === hit); });
    if (hit) items.forEach(i => { if (!i.dataset.sub && (i.getAttribute('onclick') || '').includes(`'${t}'`)) i.classList.remove('on'); });
  }

  let lastKey = null;
  function go(t, sub) { window.switchTab(t, sub); }
  window.gqGo = key => { const a = String(key || '').split('/'); go(a[0], a[1]); };

  window.switchTab = function (name, sub) {
    base.call(this, name);                            /* the original router (and the economy hook) take only the tab name */
    let s = '';
    if (SUBS[name]) s = showSub(name, sub);
    syncSidebar(name, s);
    const key = leafKey(name), moved = key !== lastKey;
    track(key);
    if (moved) { try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch (e) { /* */ } }   /* a refresh of the same place keeps your scroll */
  };

  /* ══ 3. most used places (this browser only) ══ */
  const LS = 'gq_admin_places_v1';
  let data = { c: {}, t: {} };
  try { const o = JSON.parse(localStorage.getItem(LS) || 'null'); if (o && typeof o === 'object' && o.c && typeof o.c === 'object') data = { c: o.c, t: (o.t && typeof o.t === 'object') ? o.t : {} }; } catch (e) { /* storage blocked: keep it in memory */ }
  function persist() { try { localStorage.setItem(LS, JSON.stringify(data)); } catch (e) { /* private window: nothing is kept */ } }
  const counted = k => PLACES.has(k) && k !== 'dashboard';   /* the home page is where you always land: it says nothing about what you use */
  function track(key) {
    if (!key || key === lastKey) return;                    /* a refresh of the same place is not a new visit */
    lastKey = key;
    if (!counted(key)) return;
    data.c[key] = (data.c[key] || 0) + 1; data.t[key] = Date.now();
    const sum = Object.keys(data.c).reduce((a, k) => a + data.c[k], 0);
    if (sum > 300) Object.keys(data.c).forEach(k => { data.c[k] = Math.floor(data.c[k] / 2); if (!data.c[k]) { delete data.c[k]; delete data.t[k]; } });   /* old habits fade */
    persist(); renderTop();
  }
  function topPlaces(n) {
    return Object.keys(data.c).filter(k => counted(k) && data.c[k] > 0)
      .sort((a, b) => (data.c[b] - data.c[a]) || ((data.t[b] || 0) - (data.t[a] || 0))).slice(0, n).map(k => PLACES.get(k));
  }
  window.gqTopPlaces = topPlaces;
  function placeName(p) { return p.parent ? p.parent + ' › ' + p.label : p.label; }
  function renderTop() {
    const box = $('sbTop'); if (!box) return;
    const top = topPlaces(3);
    if (!top.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = '<div class="sb-top-h">الأكثر استخداماً</div>' + top.map(p => `<button type="button" class="sb-chip" data-k="${E(p.key)}" title="${E(placeName(p))}"><i class="fa-solid ${E(p.ico)}"></i><span>${E(p.label)}</span></button>`).join('');
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#sbTop .sb-chip'); if (b) window.gqGo(b.dataset.k); });

  /* ══ 4. the search box ══ */
  const nrm = s => String(s == null ? '' : s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
  const words = s => nrm(s).split(/\s+/).map(w => w.replace(/^(لل|ال)/, '')).filter(Boolean);      /* "المشتركين" and "للمشتركين" both start with "مشتركين" */
  const SEARCHABLE = [...PLACES.values(), ...FEAT_ITEMS].map(p => ({ p, hay: nrm([p.label, p.parent, p.kw].join(' ')), lab: nrm(p.label), words: words(p.label) }));
  function findPlaces(q) {
    const toks = nrm(q).split(/\s+/).filter(Boolean); if (!toks.length) return [];
    const out = [];
    SEARCHABLE.forEach(x => {
      if (!toks.every(t => x.hay.includes(t))) return;
      let sc = 0; toks.forEach(t => { sc += x.lab.startsWith(t) ? 5 : x.words.some(w => w.startsWith(t)) ? 4 : x.lab.includes(t) ? 3 : 1; });
      if (x.p.feat) sc += 0.5;                       /* a feature that names exactly what you typed goes above its generic group */
      sc -= x.lab.length / 200;                      /* between equal matches the shorter (more specific) name wins */
      out.push({ p: x.p, sc });
    });
    out.sort((a, b) => b.sc - a.sc);
    const seen = new Set(), res = [];
    out.forEach(o => { const id = o.p.key + '|' + o.p.label; if (!seen.has(id)) { seen.add(id); res.push(o.p); } });
    return res.slice(0, 9);
  }
  const origBuild = window.palBuild;
  window.palBuild = function (q) {
    q = (q || '').trim();
    const rows = typeof origBuild === 'function' ? origBuild(q) : [];
    /* keep its actions / orders / customers; replace its "pages" group by the richer list below */
    const keep = []; let skip = false;
    rows.forEach(r => { if (r.grp) skip = (r.grp === 'الأقسام'); if (!skip) keep.push(r); });
    const mine = [];
    const row = p => ({ ico: p.ico, txt: p.label, hint: p.parent || '', run: () => window.gqGo(p.key) });
    if (!q) {
      const top = topPlaces(3);
      if (top.length) { mine.push({ grp: 'الأكثر استخداماً عندك' }); top.forEach(p => mine.push({ ico: p.ico, txt: p.label, hint: p.parent || '', run: () => window.gqGo(p.key) })); }
      mine.push({ grp: 'الأقسام' });
      PAGES.forEach(pg => mine.push({ ico: pg[2], txt: pg[1], hint: '', run: () => go(pg[0]) }));
    } else {
      const f = findPlaces(q);
      if (f.length) { mine.push({ grp: 'الأقسام والميزات' }); f.forEach(p => mine.push(row(p))); }
    }
    return mine.concat(keep);
  };

  /* ── start ── */
  function init() {
    buildBars();
    const cur = activeTab();
    Object.keys(SUBS).forEach(t => showSub(t, state[t]));   /* every big tab starts on its first group */
    syncSidebar(cur, state[cur] || '');
    lastKey = leafKey(cur);                                  /* the page you start on is not a "visit" */
    renderTop();
    window.addEventListener('resize', measure);
    const ph = $('palInput'); if (ph) ph.placeholder = 'قسم، ميزة، طلب أو عميل…';
  }
  init();
})();
