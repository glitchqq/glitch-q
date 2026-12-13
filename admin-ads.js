/* Glitch Q — admin: the ads manager (tab «الإعلانات»).
   Everything about an ad is decided here and stored in settings/ads = { on, items:[…] }. The Worker (GET /ads) re-checks every field before the shop
   shows it, so this panel only has to be convenient — but it also validates, so a mistake is caught before saving.
   Views / clicks come from ad_stats/<id> (counted by the Worker, readable by the owner only).
   All texts that came from the database are written with textContent / esc(): nothing is put into HTML as it is. */
(function () {
  'use strict';
  var MAX = 12;
  var AD = { on: true, items: [], stats: {}, cats: [], prods: [], loaded: false };
  var imgBusy = false;
  var $ = function (id) { return document.getElementById(id); };
  var ID_RE = /^[a-z0-9][a-z0-9_-]{0,23}$/;

  function today() {
    var d = new Date();
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
    catch (e) { return d.toISOString().slice(0, 10); }
  }
  function mk(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function btn(label, cls, icon, fn) {
    var b = mk('button', 'btn ' + cls + ' btn-sm'); b.type = 'button';
    if (icon) { var i = mk('i', 'fa-solid ' + icon); b.appendChild(i); b.appendChild(document.createTextNode(' ')); }
    b.appendChild(document.createTextNode(label)); b.addEventListener('click', fn); return b;
  }
  function sorted() { return AD.items.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); }); }
  function newId() { return 'a' + Date.now().toString(36) + Math.floor(Math.random() * 36).toString(36); }

  function status(a) {
    var t = today();
    if (a.on === false) return { t: 'متوقف', c: 'badge-rej' };
    if (a.start && a.start > t) return { t: 'مجدول — يبدأ ' + a.start, c: 'badge-pend' };
    if (a.end && a.end < t) return { t: 'منتهٍ — ' + a.end, c: 'badge-rej' };
    if (AD.on === false) return { t: 'جاهز (المفتاح العام متوقف)', c: 'badge-pend' };
    return { t: 'يعمل الآن', c: 'badge-done' };
  }
  function linkText(a) {
    var l = a.link || {};
    if (l.k === 'shop') return 'يفتح المتجر';
    if (l.k === 'cat') { var c = AD.cats.filter(function (x) { return x.id === l.v; })[0]; return 'قسم: ' + (c ? c.name : l.v); }
    if (l.k === 'prod') { var p = AD.prods.filter(function (x) { return x.id === l.v; })[0]; return 'منتج: ' + (p ? p.name : l.v); }
    if (l.k === 'url') return 'رابط: ' + String(l.v || '').slice(0, 50);
    if (l.k === 'wa') return 'واتساب المتجر';
    return 'بلا رابط';
  }

  /* ───────── list ───────── */
  function render() {
    var box = $('adList'); if (!box) return;
    box.textContent = '';
    $('adMaster').checked = AD.on !== false;
    $('adCount').textContent = AD.items.length + ' من ' + MAX;
    $('adNewBtn').disabled = AD.items.length >= MAX;
    if (!AD.items.length) {
      var e = mk('div', 'empty-state'); e.appendChild(mk('i', 'fa-solid fa-bullhorn')); e.appendChild(mk('p', '', 'لا توجد إعلانات بعد. اضغط «إعلان جديد» لإنشاء أول إعلان.')); box.appendChild(e); return;
    }
    var list = sorted();
    list.forEach(function (a, idx) {
      var card = mk('div', 'adm-card'); card.dataset.adid = a.id;
      var top = mk('div', 'adm-card-top');
      var ico = mk('div', 'adm-card-ico'); ico.style.background = 'linear-gradient(135deg,' + a.c1 + ',' + a.c2 + ')'; ico.style.color = '#fff';
      ico.appendChild(mk('i', 'fa-solid ' + (a.place === 'popup' ? 'fa-window-restore' : 'fa-rectangle-ad')));
      top.appendChild(ico);
      var info = mk('div', 'adm-card-info');
      info.appendChild(mk('div', 'adm-card-title', a.title || a.titleEn || '(بلا عنوان)'));
      if (a.text) info.appendChild(mk('div', 'adm-card-sub', a.text));
      var meta = mk('div', 'adm-card-meta');
      var st = status(a); meta.appendChild(mk('span', 'badge ' + st.c, st.t));
      meta.appendChild(mk('span', 'badge badge-info', a.place === 'popup' ? 'منبثق' : 'شريط'));
      meta.appendChild(mk('span', '', linkText(a)));
      if (a.start || a.end) meta.appendChild(mk('span', '', (a.start || '…') + ' ← ' + (a.end || '…')));
      var s = AD.stats[a.id] || {}, v = Number(s.v) || 0, c = Number(s.c) || 0;
      meta.appendChild(mk('span', '', 'مشاهدات: ' + v + ' · نقرات: ' + c + (v ? ' · ' + (Math.round(c / v * 1000) / 10) + '%' : '')));
      info.appendChild(meta); top.appendChild(info); card.appendChild(top);
      var act = mk('div', 'adm-card-actions');
      act.appendChild(btn('تعديل', 'btn-o', 'fa-pen', function () { edit(a.id); }));
      act.appendChild(btn(a.on === false ? 'تشغيل' : 'إيقاف', 'btn-o', a.on === false ? 'fa-play' : 'fa-pause', function () { toggle(a.id); }));
      var up = btn('', 'btn-o', 'fa-arrow-up', function () { move(a.id, -1); }); up.title = 'أعلى'; up.setAttribute('aria-label', 'أعلى'); up.disabled = idx === 0;
      var dn = btn('', 'btn-o', 'fa-arrow-down', function () { move(a.id, 1); }); dn.title = 'أسفل'; dn.setAttribute('aria-label', 'أسفل'); dn.disabled = idx === list.length - 1;
      act.appendChild(up); act.appendChild(dn);
      act.appendChild(btn('نسخ', 'btn-o', 'fa-clone', function () { dup(a.id); }));
      if (v || c) act.appendChild(btn('تصفير الأرقام', 'btn-o', 'fa-rotate-left', function () { resetStats(a.id); }));
      var rm = btn('', 'btn-r', 'fa-trash', function () { del(a.id); }); rm.title = 'حذف'; rm.setAttribute('aria-label', 'حذف'); act.appendChild(rm);
      card.appendChild(act); box.appendChild(card);
    });
  }

  async function persist(okMsg) {
    try {
      await db.collection('settings').doc('ads').set({ on: AD.on !== false, items: AD.items });
      render(); aToast(okMsg || 'تم الحفظ — يظهر في الموقع خلال دقيقة', 'ok'); return true;
    } catch (e) { aToast('تعذّر الحفظ: ' + (e && e.code ? e.code : 'خطأ'), 'err'); return false; }
  }
  function find(id) { return AD.items.filter(function (a) { return a.id === id; })[0]; }

  async function load() {
    var box = $('adList'); if (box) box.innerHTML = loading();
    try {
      var r = await Promise.all([
        db.collection('settings').doc('ads').get(),
        db.collection('ad_stats').get().catch(function () { return { docs: [] }; }),
        readCats().catch(function () { return { cats: [] }; }),
        db.collection('settings').doc('products').get().catch(function () { return { exists: false }; })
      ]);
      var d = r[0];
      AD.on = d.exists ? d.data().on !== false : true;
      AD.items = d.exists && Array.isArray(d.data().items) ? d.data().items.filter(function (x) { return x && ID_RE.test(String(x.id || '')); }) : [];
      AD.stats = {}; r[1].docs.forEach(function (s) { AD.stats[s.id] = s.data(); });
      AD.cats = (r[2].cats || []).map(function (c) { return { id: c.id, name: c.name || c.id }; });
      AD.prods = r[3].exists && Array.isArray(r[3].data().products) ? r[3].data().products.map(function (p) { return { id: p.id, name: p.name || p.id }; }) : [];
      AD.loaded = true; render();
    } catch (e) { if (box) box.innerHTML = errState('تعذّر تحميل الإعلانات: ' + (e && e.code ? e.code : 'خطأ')); }
  }

  /* ───────── actions on the list ───────── */
  async function toggle(id) { var a = find(id); if (!a) return; a.on = a.on === false; await persist(a.on ? 'تم تشغيل الإعلان' : 'تم إيقاف الإعلان'); flashItem('adList', 'adid', id); }
  async function move(id, dir) {
    var list = sorted(), i = list.findIndex(function (a) { return a.id === id; }), j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    var t = list[i]; list[i] = list[j]; list[j] = t;
    list.forEach(function (a, k) { a.order = k + 1; });
    await persist('تم تغيير الترتيب'); flashItem('adList', 'adid', id);
  }
  async function dup(id) {
    var a = find(id); if (!a) return;
    if (AD.items.length >= MAX) { aToast('وصلت الحد الأقصى (' + MAX + ' إعلاناً)', 'err'); return; }
    var c = JSON.parse(JSON.stringify(a)); c.id = newId(); c.on = false; c.title = (c.title || '') + ' (نسخة)'; c.order = AD.items.length + 1;
    AD.items.push(c);
    if (await persist('تم نسخ الإعلان — النسخة متوقفة حتى تشغّلها')) flashItem('adList', 'adid', c.id);
  }
  async function del(id) {
    var a = find(id); if (!a) return;
    if (!confirm('حذف الإعلان «' + (a.title || a.titleEn || id) + '» نهائياً؟')) return;
    AD.items = AD.items.filter(function (x) { return x.id !== id; });
    if (await persist('تم حذف الإعلان')) { try { await db.collection('ad_stats').doc(id).delete(); } catch (e) {} delete AD.stats[id]; render(); }
  }
  async function resetStats(id) {
    if (!confirm('تصفير مشاهدات ونقرات هذا الإعلان؟')) return;
    try { await db.collection('ad_stats').doc(id).delete(); delete AD.stats[id]; render(); aToast('تم تصفير الأرقام', 'ok'); } catch (e) { aToast('تعذّر التصفير', 'err'); }
  }
  async function masterSave() {
    AD.on = $('adMaster').checked;
    await persist(AD.on ? 'الإعلانات تعمل في الموقع' : 'تم إيقاف كل الإعلانات في الموقع');
  }

  /* ───────── the form ───────── */
  function fillSelect(sel, rows, cur) {
    sel.textContent = '';
    rows.forEach(function (r) { var o = mk('option', '', r.name); o.value = r.id; if (r.id === cur) o.selected = true; sel.appendChild(o); });
  }
  function linkUi(cur) {
    var k = $('adFLinkK').value, sel = $('adFLinkSel'), inp = $('adFLinkV'), lbl = $('adFLinkLbl');
    sel.style.display = 'none'; inp.style.display = 'none'; lbl.textContent = 'القيمة';
    if (k === 'cat') { lbl.textContent = 'القسم'; fillSelect(sel, AD.cats, cur); sel.style.display = ''; if (!AD.cats.length) lbl.textContent = 'القسم (لا توجد أقسام محمّلة)'; }
    else if (k === 'prod') { lbl.textContent = 'المنتج'; fillSelect(sel, AD.prods, cur); sel.style.display = ''; if (!AD.prods.length) lbl.textContent = 'المنتج (لا توجد منتجات محفوظة)'; }
    else if (k === 'url') { lbl.textContent = 'الرابط (يجب أن يبدأ بـ https://)'; inp.placeholder = 'https://example.com/…'; inp.style.display = ''; if (cur != null) inp.value = cur; }
    else if (k === 'wa') { lbl.textContent = 'الرسالة الجاهزة التي تُكتب في واتساب'; inp.placeholder = 'مرحباً، أريد معرفة تفاصيل العرض'; inp.style.display = ''; if (cur != null) inp.value = cur; }
  }
  function linkVal() {
    var k = $('adFLinkK').value;
    if (k === 'cat' || k === 'prod') return $('adFLinkSel').value || '';
    if (k === 'url' || k === 'wa') return $('adFLinkV').value.trim();
    return '';
  }
  function imgShow() {
    var box = $('adFImgPrev'); box.textContent = '';
    var u = $('adFImgUrl').value;
    if (/^https:\/\//.test(u)) {
      var im = mk('img'); im.src = u; im.alt = ''; im.style.cssText = 'height:70px;max-width:160px;object-fit:cover;border:1px solid var(--brd)';
      box.appendChild(im); box.appendChild(document.createTextNode(' '));
      box.appendChild(btn('إزالة الصورة', 'btn-o', 'fa-xmark', function () { $('adFImgUrl').value = ''; $('adFImgFile').value = ''; $('adFImgState').textContent = 'تمت إزالة الصورة — احفظ الإعلان لتطبيق ذلك.'; imgShow(); prev(); }));
    }
  }
  function prev() {
    var p = $('adFPrev'); if (!p) return;
    p.textContent = '';
    var c1 = $('adFC1').value, c2 = $('adFC2').value;
    p.style.background = 'linear-gradient(135deg,' + c1 + ',' + c2 + ')';
    var u = $('adFImgUrl').value;
    var popup = $('adFPlace').value === 'popup';
    p.className = 'ap-prev' + (popup ? ' ap-pop' : '');
    if (/^https:\/\//.test(u)) { var im = mk('img', 'ap-img'); im.alt = ''; im.src = u; p.appendChild(im); }
    var tx = mk('div', 'ap-tx');
    tx.appendChild(mk('span', 'ap-tag', 'إعلان'));
    tx.appendChild(mk('b', 'ap-ti', $('adFTitle').value || 'عنوان الإعلان'));
    var te = $('adFText').value; if (te) tx.appendChild(mk('span', 'ap-te', te));
    var cta = $('adFCta').value, k = $('adFLinkK').value;
    if (k !== 'none' && (cta || popup)) tx.appendChild(mk('span', 'ap-cta', cta || 'التفاصيل'));
    p.appendChild(tx);
  }
  function open(a) {
    var sec = $('adFormSec'); sec.style.display = '';
    $('adFormTitle').textContent = '';
    $('adFormTitle').appendChild(mk('i', 'fa-solid ' + (a ? 'fa-pen' : 'fa-plus'))); $('adFormTitle').appendChild(document.createTextNode(a ? ' تعديل الإعلان' : ' إعلان جديد'));
    a = a || { id: '', on: true, place: 'banner', title: '', titleEn: '', text: '', textEn: '', cta: '', ctaEn: '', img: '', c1: '#7a0f26', c2: '#14090d', start: '', end: '', order: AD.items.length + 1, link: { k: 'shop', v: '' } };
    $('adAiBrief').value = ''; $('adAiMsg').textContent = ''; $('adAiMsg').className = 'ai-msg'; $('adAiUndo').style.display = 'none'; aiBefore = null;
    $('adFId').value = a.id || '';
    $('adFPlace').value = a.place === 'popup' ? 'popup' : 'banner';
    $('adFOrder').value = a.order || 1; $('adFOn').checked = a.on !== false;
    $('adFTitle').value = a.title || ''; $('adFTitleEn').value = a.titleEn || '';
    $('adFText').value = a.text || ''; $('adFTextEn').value = a.textEn || '';
    $('adFCta').value = a.cta || ''; $('adFCtaEn').value = a.ctaEn || '';
    $('adFC1').value = /^#[0-9a-fA-F]{6}$/.test(a.c1 || '') ? a.c1 : '#7a0f26'; $('adFC2').value = /^#[0-9a-fA-F]{6}$/.test(a.c2 || '') ? a.c2 : '#14090d';
    $('adFStart').value = a.start || ''; $('adFEnd').value = a.end || '';
    $('adFImgUrl').value = a.img || ''; $('adFImgFile').value = ''; $('adFImgState').textContent = '';
    var l = a.link || { k: 'none', v: '' };
    $('adFLinkK').value = ['none', 'shop', 'cat', 'prod', 'url', 'wa'].indexOf(l.k) > -1 ? l.k : 'none';
    $('adFLinkV').value = '';
    linkUi(l.v); imgShow(); prev();
    sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function edit(id) { var a = find(id); if (a) open(a); }
  function cancel() { $('adFormSec').style.display = 'none'; }

  async function save() {
    saveBusy('adSaveBtn');
    var id = $('adFId').value || newId();
    var k = $('adFLinkK').value, v = linkVal();
    var a = {
      id: id, on: $('adFOn').checked, place: $('adFPlace').value === 'popup' ? 'popup' : 'banner',
      title: $('adFTitle').value.trim().slice(0, 80), titleEn: $('adFTitleEn').value.trim().slice(0, 80),
      text: $('adFText').value.trim().slice(0, 220), textEn: $('adFTextEn').value.trim().slice(0, 220),
      cta: $('adFCta').value.trim().slice(0, 30), ctaEn: $('adFCtaEn').value.trim().slice(0, 30),
      img: $('adFImgUrl').value, c1: $('adFC1').value, c2: $('adFC2').value,
      start: $('adFStart').value, end: $('adFEnd').value,
      order: Math.max(0, Math.min(999, Math.floor(Number($('adFOrder').value)) || 0)), link: { k: k, v: v }
    };
    if (!a.title && !a.titleEn && !a.img) { aToast('اكتب عنواناً للإعلان أو ضع صورة', 'err'); return; }
    if (a.start && a.end && a.start > a.end) { aToast('تاريخ الانتهاء قبل تاريخ البدء', 'err'); return; }
    if (k === 'url' && !/^https:\/\/[^\s"'<>\\]{4,400}$/.test(v)) { aToast('الرابط الخارجي يجب أن يبدأ بـ https://', 'err'); return; }
    if ((k === 'cat' || k === 'prod') && !v) { aToast(k === 'cat' ? 'اختر القسم الذي يفتحه الإعلان' : 'اختر المنتج الذي يفتحه الإعلان', 'err'); return; }
    if (k === 'shop' || k === 'none') a.link = { k: k, v: '' };
    var i = AD.items.findIndex(function (x) { return x.id === id; });
    if (i < 0 && AD.items.length >= MAX) { aToast('وصلت الحد الأقصى (' + MAX + ' إعلاناً) — احذف إعلاناً قديماً أولاً', 'err'); return; }
    if (i < 0) AD.items.push(a); else AD.items[i] = a;
    if (await persist('تم حفظ الإعلان «' + (a.title || a.titleEn || 'بلا عنوان') + '» — يظهر في الموقع خلال دقيقة')) { cancel(); flashItem('adList', 'adid', id); }
  }

  /* picture: shrunk in the browser, stored by the Worker (same upload as product pictures), only its https address is kept in the ad */
  async function imgPick(inp) {
    var f = inp.files && inp.files[0]; if (!f || imgBusy) return;
    var st = $('adFImgState');
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { aToast('اختر صورة PNG أو JPG أو WebP', 'err'); inp.value = ''; return; }
    if (f.size > 12 * 1024 * 1024) { aToast('الصورة كبيرة جداً (الحد 12 ميغابايت)', 'err'); inp.value = ''; return; }
    imgBusy = true; st.textContent = 'جارٍ تجهيز الصورة ورفعها…';
    try {
      var bmp = await createImageBitmap(f), out = '';
      var steps = [[960, .82], [840, .76], [720, .7], [600, .62], [480, .55], [400, .5]];
      for (var s = 0; s < steps.length; s++) {
        var k = Math.min(1, steps[s][0] / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(bmp, 0, 0, w, h);
        var d = cv.toDataURL('image/webp', steps[s][1]); if (d.indexOf('data:image/webp') !== 0) d = cv.toDataURL('image/jpeg', steps[s][1]);
        if (d.length * 0.75 <= 150 * 1024) { out = d; break; }
      }
      if (!out) throw new Error('big');
      var r = await adminWk('/admin/product-image', { data: out });
      if (r.ok && r.data && typeof r.data.url === 'string' && /^https:\/\//.test(r.data.url)) {
        $('adFImgUrl').value = r.data.url; imgShow(); prev();
        st.textContent = 'تم رفع الصورة ✓ — اضغط «حفظ الإعلان» لتظهر في الموقع.'; aToast('تم رفع الصورة — اضغط حفظ الإعلان', 'ok');
      } else {
        var m = r.status === 404 || r.status === 405 ? 'الـWorker لا يدعم رفع الصور — الصق نسخة worker.js الأحدث في Cloudflare' : r.status === 403 || r.status === 401 ? 'غير مصرّح — سجّل الدخول بحساب المالك' : 'تعذّر رفع الصورة (رمز ' + r.status + ')';
        st.textContent = m; aToast(m, 'err'); inp.value = '';
      }
    } catch (e) { st.textContent = 'تعذّر قراءة الصورة، جرّب صورة أخرى'; aToast('تعذّر قراءة الصورة، جرّب صورة أخرى', 'err'); inp.value = ''; }
    finally { imgBusy = false; }
  }

  /* ───────── the smart assistant: proposes the texts, colours and place; the owner reads, edits and saves (nothing is saved here) ───────── */
  var aiBefore = null;
  var AI_IDS = ['adFTitle', 'adFTitleEn', 'adFText', 'adFTextEn', 'adFCta', 'adFCtaEn', 'adFC1', 'adFC2', 'adFPlace'];
  function aiBusy(on) { ['adAiBtn', 'adAiBtn2'].forEach(function (i) { $(i).disabled = on; }); }
  async function aiGo(improve) {
    var brief = $('adAiBrief').value.trim();
    if (brief.replace(/\s+/g, '').length < 5) { aiSay('adAiMsg', 'اكتب فكرة الإعلان بكلماتك (5 أحرف على الأقل).', 'bad'); return; }
    var payload = { kind: 'ad', brief: brief };
    if (improve) {
      var cur = { title: $('adFTitle').value.trim(), titleEn: $('adFTitleEn').value.trim(), text: $('adFText').value.trim(), textEn: $('adFTextEn').value.trim(), cta: $('adFCta').value.trim(), ctaEn: $('adFCtaEn').value.trim() };
      if (!cur.title && !cur.text && !cur.titleEn && !cur.textEn) { aiSay('adAiMsg', 'لا يوجد نص مكتوب لأحسّنه — اكتب شيئاً في الحقول أو اضغط «اكتب لي الإعلان».', 'bad'); return; }
      payload.current = cur;
    }
    aiBusy(true); aiSay('adAiMsg', 'جاري الكتابة… (قد يستغرق حتى نصف دقيقة)');
    var r = await adminWk('/admin/ai/draft', payload);
    aiBusy(false);
    if (!r.ok || !r.data || !r.data.draft) {
      var e = r.data && r.data.error, t = AI_ERR[e] || (r.status ? 'تعذّر: خطأ ' + r.status : 'تعذّر الاتصال بالخادم');
      if (e === 'ai_failed' && r.data.why) t += ' — السبب: ' + String(r.data.why).slice(0, 160);
      if ((r.status === 400 && e === 'Bad kind') || r.status === 404) t = 'الـWorker المنشور قديم ولا يعرف كتابة الإعلانات: الصق أحدث worker.js (v23) في Cloudflare ثم Deploy.';
      aiSay('adAiMsg', t, 'bad'); return;
    }
    var d = r.data.draft, w = Array.isArray(r.data.warnings) ? r.data.warnings : [], notes = [];
    aiBefore = {}; AI_IDS.forEach(function (i) { aiBefore[i] = $(i).value; });
    var put = function (id, v) { if (v) $(id).value = v; };
    put('adFTitle', d.title); put('adFTitleEn', d.titleEn); put('adFText', d.text); put('adFTextEn', d.textEn); put('adFCta', d.cta); put('adFCtaEn', d.ctaEn); put('adFC1', d.c1); put('adFC2', d.c2);
    if (d.place && d.place !== $('adFPlace').value) { $('adFPlace').value = d.place; notes.push('اخترتُ مكان الظهور: ' + (d.place === 'popup' ? 'نافذة منبثقة' : 'شريط') + ' — غيّره إن شئت.'); }
    prev(); $('adAiUndo').style.display = '';
    var num = w.find(function (x) { return /^numbers:/.test(x); });
    if (num) notes.push('انتبه: ظهرت أرقام لم تذكرها أنت (' + num.slice(8).split(',').join('، ') + '). تأكد منها أو احذفها.');
    if (w.indexOf('stripped') > -1) notes.push('حذفتُ روابط أو عناوين بريد أضافها الذكاء الاصطناعي؛ الرابط تختاره أنت أدناه.');
    aiSay('adAiMsg', 'كتبتُ الإعلان في الحقول أدناه — راجعه وعدّله كما تشاء. لم يُحفظ شيء بعد. ' + notes.join(' '), notes.length ? 'warn' : 'ok');
  }
  function aiUndo() {
    if (!aiBefore) return;
    AI_IDS.forEach(function (i) { $(i).value = aiBefore[i]; });
    aiBefore = null; $('adAiUndo').style.display = 'none'; prev(); aiSay('adAiMsg', 'عادت الحقول كما كانت قبل اقتراح المساعد.', 'ok');
  }
  window.adAiGo = aiGo; window.adAiUndo = aiUndo;

  window.adsLoad = load;
  window.adNew = function () { open(null); };
  window.adSave = save; window.adCancel = cancel; window.adPrev = prev; window.adLinkUi = function () { linkUi(''); };
  window.adImgPick = imgPick; window.adMasterSave = masterSave;
})();
