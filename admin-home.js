/* Glitch Q — owner's panel: HOME-PAGE PICKER (round 22).
   The owner chooses which products appear on the store's home page:
     1) the hero (the fan of cards beside the headline): up to 3 products — «الأبرز» in the middle and two on the sides;
     2) «بطاقات مميزة»: up to 12 products, in the order he sets.
   It is stored as two small numbers on the products themselves in settings/products (heroOrd 1..3 and featOrd 1..12). Nothing else is
   written, no Worker or rules change is needed, a deleted product takes its mark with it, and the storefront falls back to its own automatic
   choice for whichever part has nothing picked. The product form keeps both numbers when a product is edited (admin.js addProd).
   It re-reads settings/products right before saving so it never overwrites a product edited somewhere else a moment ago. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const MAX_FEAT = 12;
  const SLOTS = [['الأبرز — في الوسط', 'fa-star'], ['الجانب الأول', 'fa-angles-right'], ['الجانب الثاني', 'fa-angles-left']];
  let hero = ['', '', ''];          /* product id per hero slot */
  let feat = [];                    /* product ids in display order */
  let dirty = false;                /* the owner changed something that is not saved yet → refreshes must not overwrite it */
  let busy = false;

  const prods = () => (typeof allProds !== 'undefined' && Array.isArray(allProds) ? allProds : []);
  const cats = () => (typeof allCats !== 'undefined' && Array.isArray(allCats) ? allCats : []);
  const E = v => (typeof esc === 'function' ? esc(v) : String(v == null ? '' : v));
  const toast = (m, k) => { try { aToast(m, k || 'ok'); } catch (e) { /* the panel's own toast */ } };
  const nrm = s => String(s == null ? '' : s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
  const byId = id => prods().find(p => p && p.id === id);
  const catOf = id => cats().find(c => c.id === id);
  const catName = id => { const c = catOf(id); return c ? (c.name || id) : (id || ''); };
  const catOff = p => { const c = cats(); return c.length > 0 && !!p && (!catOf(p.cat) || catOf(p.cat).enabled === false); };   /* a product of a hidden section is not shown by the store */
  const preNow = p => (typeof isPreProd === 'function' ? isPreProd(p) : false);
  const soldOut = p => !!p && p.stock === false && !preNow(p);       /* sold out and not open for pre-order = the store shows «نفذ» */
  function valText(p) { return p.cur === 'month' ? `${p.val} شهر` : p.cur === 'copy' ? 'نسخة' : p.cur === 'item' ? (p.valText || '—') : `${p.val == null ? '' : p.val}${p.sym || ''}`; }
  const label = p => `${p.name || p.id} — ${valText(p)}${p.sub ? ' · ' + p.sub : ''}`;
  function thumb(p) {
    const u = p && p.imgUrl && typeof safeUrl === 'function' ? safeUrl(p.imgUrl) : '';
    if (u) return `<span class="hm-th"><img src="${E(u)}" alt="" loading="lazy"></span>`;
    const ico = p && p.img === 'ps' ? 'fa-brands fa-playstation' : p && p.img === 'other' ? 'fa-solid fa-gift' : 'fa-solid fa-gamepad';
    return `<span class="hm-th"><i class="${ico}"></i></span>`;
  }
  function tags(p) {
    return (soldOut(p) ? '<em class="po-tag oos">نافد</em>' : '') + (catOff(p) ? '<em class="po-tag oos">قسمه مخفي</em>' : '') + (preNow(p) ? '<em class="po-tag pre">طلب مسبق</em>' : '');
  }

  /* ── state ⇄ products ── */
  function loadFromProducts() {
    const L = prods();
    hero = ['', '', ''];
    for (let i = 0; i < 3; i++) { const p = L.find(x => x && x.heroOrd === i + 1); if (p) hero[i] = p.id; }
    feat = L.filter(p => p && Number.isInteger(p.featOrd) && p.featOrd > 0).sort((a, b) => a.featOrd - b.featOrd).map(p => p.id).slice(0, MAX_FEAT);
  }

  /* ── hero slots ── */
  function renderHero() {
    const box = $('hmHero'); if (!box) return;
    const all = prods().filter(p => p && p.id);
    box.innerHTML = SLOTS.map((s, i) => {
      const cur = hero[i], p = cur ? byId(cur) : null;
      const opts = '<option value="">— (تلقائي / فارغ) —</option>' + all.map(x => `<option value="${E(x.id)}"${x.id === cur ? ' selected' : ''}>${E(label(x))}</option>`).join('');
      const warn = p && (soldOut(p) ? 'هذا المنتج «نافد» — لن يظهر في الواجهة حتى يتوفر.' : catOff(p) ? 'قسم هذا المنتج مخفي — لن يظهر.' : '');
      return `<div class="hm-slot"><div class="hm-sl"><i class="fa-solid ${s[1]}"></i> ${s[0]}</div>
        <div class="hm-sr">${p ? thumb(p) : '<span class="hm-th empty"><i class="fa-regular fa-image"></i></span>'}<select class="adm-sel" data-slot="${i}" aria-label="${E(s[0])}">${opts}</select></div>
        ${warn ? `<div class="hm-warn">${E(warn)}</div>` : ''}</div>`;
    }).join('');
  }

  /* ── featured list ── */
  function renderFeat() {
    const box = $('hmFeat'); if (!box) return;
    const c = $('hmFeatCount'); if (c) c.textContent = `${feat.length} من ${MAX_FEAT}`;
    if (!feat.length) { box.innerHTML = '<div class="po-empty">لم تختر شيئاً — المتجر يعرض أول 8 منتجات تلقائياً.</div>'; return; }
    box.innerHTML = feat.map((id, i) => {
      const p = byId(id); if (!p) return '';
      return `<div class="hm-row" data-i="${i}">${thumb(p)}<span class="po-nm"><b>${E(p.name || p.id)}</b><small>${E(valText(p))} · ${E(catName(p.cat))}</small></span>${tags(p)}
        <span class="hm-ctl"><button type="button" class="hm-b" data-act="up" aria-label="للأعلى"${i === 0 ? ' disabled' : ''}><i class="fa-solid fa-arrow-up"></i></button>
        <button type="button" class="hm-b" data-act="down" aria-label="للأسفل"${i === feat.length - 1 ? ' disabled' : ''}><i class="fa-solid fa-arrow-down"></i></button>
        <button type="button" class="hm-b rm" data-act="rm" aria-label="إزالة"><i class="fa-solid fa-xmark"></i></button></span></div>`;
    }).join('');
  }
  function renderAdd() {
    const s = $('hmAdd'); if (!s) return;
    const q = nrm(($('hmQ') || {}).value);
    const rows = prods().filter(p => p && p.id && !feat.includes(p.id) && (!q || nrm([p.name, p.nameEn, p.sub, valText(p), catName(p.cat)].join(' ')).includes(q)));
    s.innerHTML = rows.length ? rows.map(p => `<option value="${E(p.id)}">${E(label(p))}</option>`).join('') : '<option value="">لا نتائج</option>';
    const b = $('hmAddBtn'); if (b) b.disabled = !rows.length || feat.length >= MAX_FEAT;
  }
  function status() {
    const h = $('hmStatus'); if (!h) return;
    const n = hero.filter(Boolean).length;
    h.textContent = (dirty ? 'لديك تغييرات غير محفوظة. ' : '') + (n ? `الواجهة: ${n} منتج مختار${n === 1 ? ' (يظهر وحده في الوسط)' : n === 2 ? ' (يظهران جنباً إلى جنب)' : ''}.` : 'الواجهة: تلقائي.') + ' ' + (feat.length ? `البطاقات المميزة: ${feat.length} مختارة.` : 'البطاقات المميزة: تلقائي.');
    h.classList.toggle('warn', dirty);
  }
  function renderAll() { renderHero(); renderFeat(); renderAdd(); status(); }
  function refresh() { if (!dirty) loadFromProducts(); renderAll(); }
  window.hmRefresh = refresh;

  /* ── actions ── */
  window.hmSlot = function (i, id) {
    i = Number(i); if (!(i >= 0 && i < 3)) return;
    if (id && hero.some((x, j) => j !== i && x === id)) { toast('هذا المنتج مختار في خانة أخرى من الواجهة.', 'warn'); renderHero(); return; }
    hero[i] = id || ''; dirty = true; renderHero(); status();
  };
  window.hmFilter = function () { renderAdd(); };
  window.hmAddOne = function () {
    const s = $('hmAdd'); const id = s && s.value; if (!id) return;
    if (feat.length >= MAX_FEAT) { toast(`الحد الأقصى ${MAX_FEAT} منتجاً.`, 'warn'); return; }
    if (!feat.includes(id)) feat.push(id);
    dirty = true; renderFeat(); renderAdd(); status();
  };
  function onFeatClick(e) {
    const b = e.target.closest && e.target.closest('button[data-act]'); if (!b) return;
    const row = b.closest('.hm-row'); const i = row ? Number(row.dataset.i) : -1; if (!(i >= 0 && i < feat.length)) return;
    const act = b.dataset.act;
    if (act === 'rm') feat.splice(i, 1);
    else if (act === 'up' && i > 0) { const t = feat[i - 1]; feat[i - 1] = feat[i]; feat[i] = t; }
    else if (act === 'down' && i < feat.length - 1) { const t = feat[i + 1]; feat[i + 1] = feat[i]; feat[i] = t; }
    dirty = true; renderFeat(); renderAdd(); status();
  }

  async function save(clear) {
    if (busy) return;
    const h = clear ? ['', '', ''] : hero.slice(), f = clear ? [] : feat.slice();
    const heroIds = h.filter(Boolean);
    if (new Set(heroIds).size !== heroIds.length) { toast('منتج مكرر في خانات الواجهة.', 'err'); return; }
    busy = true;
    const btn = $(clear ? 'hmReset' : 'hmSave'), old = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جارٍ الحفظ…'; }
    try {
      const ref = db.collection('settings').doc('products');
      const d = await ref.get();
      const list = d.exists ? (d.data().products || []) : [];
      let missing = 0;
      list.forEach(p => { if (p) { delete p.heroOrd; delete p.featOrd; } });
      h.forEach((id, i) => { if (!id) return; const p = list.find(x => x && x.id === id); if (p) p.heroOrd = i + 1; else missing++; });
      f.forEach((id, i) => { const p = list.find(x => x && x.id === id); if (p) p.featOrd = i + 1; else missing++; });
      await ref.set({ products: list });
      allProds = list; dirty = false;
      if (typeof renderProds === 'function') renderProds();
      loadFromProducts(); renderAll();
      toast(clear ? 'رجعت الصفحة الرئيسية للاختيار التلقائي.' : (heroIds.length || f.length) ? 'تم حفظ منتجات الصفحة الرئيسية ✓ — تظهر للزبائن خلال لحظات.' : 'لم تختر شيئاً — الصفحة الرئيسية تعمل تلقائياً.', 'ok');
      if (missing) toast(`${missing} منتج لم يعد موجوداً فتجاهلته.`, 'warn');
    } catch (e) {
      toast('تعذّر الحفظ: ' + ((e && (e.code || e.message)) || e), 'err');
    } finally { busy = false; if (btn) { btn.disabled = false; btn.innerHTML = old; } }
  }
  window.hmSave = function () { save(false); };
  window.hmReset = function () {
    if (!confirm('الرجوع للاختيار التلقائي؟\n\nتُلغى كل اختياراتك للواجهة وللبطاقات المميزة، ويعرض المتجر منتجاته بنفسه.')) return;
    save(true);
  };

  function init() {
    const hs = $('hmHero'); if (hs) hs.addEventListener('change', e => { const s = e.target; if (s && s.dataset && s.dataset.slot !== undefined) window.hmSlot(s.dataset.slot, s.value); });
    const fl = $('hmFeat'); if (fl) fl.addEventListener('click', onFeatClick);
    const q = $('hmQ'); if (q) q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); window.hmAddOne(); } });
    const rp = window.renderProds;
    if (typeof rp === 'function') window.renderProds = function () { const r = rp.apply(this, arguments); try { refresh(); } catch (e) { /* never break the products list */ } return r; };
    const pc = window.pfFillCats;
    if (typeof pc === 'function') window.pfFillCats = function () { const r = pc.apply(this, arguments); try { refresh(); } catch (e) { /* */ } return r; };
    refresh();
  }
  init();
})();
