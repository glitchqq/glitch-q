/* Glitch Q — owner's panel: PRE-ORDER MANAGER (round 21).
   One screen to put many products on pre-order at once: pick the release day, tick the products (search / section filter /
   "select all shown"), press save. The same screen lists every release day that is active, with "change the date" and "cancel".

   It only writes the two fields the product form already writes (preorder:true + releaseDate:'YYYY-MM-DD') into settings/products,
   and it re-reads that document right before saving so it never overwrites a product edited somewhere else a moment ago.
   A product is a pre-order only while its release day is ahead of today (Algeria); from that day it is an ordinary product by itself.
   No Worker or rules change is involved: the Worker already prices/limits pre-orders from these two fields. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const sel = new Set();                       /* ids ticked in the list (kept while the filters change) */
  let busy = false;

  /* ── small helpers ── */
  const today = () => (typeof dzToday === 'function' ? dzToday() : new Date().toISOString().slice(0, 10));
  function addDays(n) { const d = new Date(today() + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  const fmt = d => (DATE_RE.test(String(d || '')) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : String(d || ''));
  const left = d => (typeof relDaysLeft === 'function' ? relDaysLeft(d) : 0);
  const prods = () => (typeof allProds !== 'undefined' && Array.isArray(allProds) ? allProds : []);
  const cats = () => (typeof allCats !== 'undefined' && Array.isArray(allCats) ? allCats : []);
  const E = v => (typeof esc === 'function' ? esc(v) : String(v == null ? '' : v));
  const toast = (m, k) => { try { aToast(m, k || 'ok'); } catch (e) { /* the panel's own toast */ } };
  /* search text: lower-case, no Arabic diacritics/tatweel, أإآ→ا, ى→ي, ة→ه */
  const nrm = s => String(s == null ? '' : s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
  function valText(p) { return p.cur === 'month' ? `${p.val} شهر` : p.cur === 'copy' ? 'نسخة' : p.cur === 'item' ? (p.valText || '—') : `${p.val == null ? '' : p.val}${p.sym || ''}`; }
  function catName(id) { const c = cats().find(x => x.id === id); return c ? (c.name || id) : (id || ''); }
  const isActive = p => (typeof isPreProd === 'function' ? isPreProd(p) : false);

  /* ── section filter ── */
  function fillCats() {
    const s = $('poCat'); if (!s) return;
    const cur = s.value;
    s.innerHTML = '<option value="">كل الأقسام</option>' + cats().map(c => `<option value="${E(c.id)}">${E(c.name || c.id)}</option>`).join('');
    if (cur && cats().some(c => c.id === cur)) s.value = cur;
  }

  /* ── 1) date ── */
  window.poDateChange = function () {
    const d = ($('poDate').value || '').trim(), h = $('poDateHint'); if (!h) return;
    h.classList.remove('warn');
    if (!d) { h.textContent = 'اختر يوم صدور المنتجات.'; return; }
    if (!DATE_RE.test(d)) { h.textContent = 'تاريخ غير صالح.'; h.classList.add('warn'); return; }
    const n = left(d);
    if (n > 0) h.textContent = `يصدر بعد ${n} يوم (${fmt(d)}) — يُسلَّم الطلب في يوم الصدور.`;
    else { h.textContent = 'هذا التاريخ اليوم أو مضى: لا يصلح لطلب مسبق. اختر تاريخاً قادماً.'; h.classList.add('warn'); }
  };
  window.poQuick = function (n) { const i = $('poDate'); if (!i) return; i.value = addDays(n); window.poDateChange(); };

  /* ── 2) the product list ── */
  function updateCount() { const c = $('poCount'); if (c) c.textContent = `${sel.size} محدّد`; }
  window.poRender = function () {
    const list = $('poList'); if (!list) return;
    const q = nrm(($('poSearch') || {}).value), cat = ($('poCat') || {}).value || '';
    const all = prods().filter(p => p && p.id);
    const rows = all.filter(p => (!cat || p.cat === cat) && (!q || nrm([p.name, p.nameEn, p.sub, valText(p), catName(p.cat)].join(' ')).includes(q)));
    if (!all.length) { list.innerHTML = '<div class="po-empty">لا توجد منتجات بعد.</div>'; updateCount(); return; }
    if (!rows.length) { list.innerHTML = '<div class="po-empty">لا نتائج لهذا البحث.</div>'; updateCount(); return; }
    list.innerHTML = rows.map(p => {
      const on = sel.has(p.id);
      const tags = (isActive(p) ? `<em class="po-tag pre"><i class="fa-solid fa-hourglass-half"></i> ${E(fmt(p.releaseDate))}</em>` : '')
        + (p.stock === false ? `<em class="po-tag oos">${isActive(p) ? 'نافد · يُطلب مسبقاً' : 'نافد'}</em>` : '');
      return `<label class="po-row${on ? ' on' : ''}" data-id="${E(p.id)}"><input type="checkbox" value="${E(p.id)}"${on ? ' checked' : ''}><span class="po-nm"><b>${E(p.name || p.id)}</b><small>${E(valText(p))} · ${E(catName(p.cat))}</small></span>${tags}</label>`;
    }).join('');
    updateCount();
  };
  window.poSelAll = function (on) {
    const list = $('poList'); if (!list) return;
    list.querySelectorAll('.po-row').forEach(r => {
      const cb = r.querySelector('input'); const id = r.dataset.id;
      cb.checked = !!on; r.classList.toggle('on', !!on);
      if (on) sel.add(id); else sel.delete(id);
    });
    updateCount();
  };

  /* ── write: one read-modify-write of settings/products ── */
  async function mutate(fn, okMsg, btnId, emptyMsg) {
    if (busy) return false;
    busy = true;
    const b = btnId ? $(btnId) : null, old = b ? b.innerHTML : '';
    if (b) { b.disabled = true; b.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جارٍ الحفظ…'; }
    try {
      const ref = db.collection('settings').doc('products');
      const d = await ref.get();
      const list = d.exists ? (d.data().products || []) : [];
      const n = fn(list);
      if (!n) { toast(emptyMsg || 'لم يتغيّر شيء — لم أجد هذه المنتجات (ربما حُذفت).', 'warn'); return false; }
      await ref.set({ products: list });
      allProds = list;
      if (typeof renderProds === 'function') renderProds();
      refresh();
      toast(okMsg(n), 'ok');
      return true;
    } catch (e) {
      toast('تعذّر الحفظ: ' + ((e && (e.code || e.message)) || e), 'err');
      return false;
    } finally { busy = false; if (b) { b.disabled = false; b.innerHTML = old; } }
  }

  window.poSave = async function (mode) {
    if (busy) return;
    const ids = [...sel];
    if (!ids.length) { toast('حدّد منتجاً واحداً على الأقل.', 'warn'); return; }
    const picked = prods().filter(p => p && ids.includes(p.id)), oos = picked.filter(p => p.stock === false).length;
    if (mode === 'on') {
      const date = (($('poDate') || {}).value || '').trim();
      if (!DATE_RE.test(date)) { toast('اختر يوم صدور المنتجات أولاً.', 'warn'); try { $('poDate').focus(); } catch (e) { /* */ } return; }
      const n = left(date);
      if (date <= today()) { toast('يوم الصدور لازم يكون بعد اليوم، وإلا يبقى المنتج عادياً.', 'err'); try { $('poDate').focus(); } catch (e) { /* */ } return; }
      let msg = `تفعيل الطلب المسبق على ${ids.length} منتج؟\n\nيصدرون بتاريخ ${fmt(date)} (بعد ${n} يوم) ثم يصبحون منتجات عادية تلقائياً.`;
      if (oos) msg += `\n\nملاحظة: ${oos} منهم «نافد» — سيُباع طلباً مسبقاً حتى يوم الصدور (يحجزه الزبون ويدفع الآن ويُسلَّم له في ذلك اليوم). بعد اليوم يعود «نافد» إلى أن تجعله «متوفر» (زر «صدر — اجعلها متوفرة» في الأسفل).`;
      if (n > 365) msg += '\n\nتنبيه: التاريخ بعد أكثر من سنة — تأكد منه.';
      if (!confirm(msg)) return;
      const set = new Set(ids);
      const ok = await mutate(list => { let c = 0; list.forEach(p => { if (p && set.has(p.id)) { p.preorder = true; p.releaseDate = date; c++; } }); return c; },
        c => `تم تفعيل الطلب المسبق على ${c} منتج — يصدرون ${fmt(date)}`, 'poApply');
      if (ok) { sel.clear(); window.poRender(); }
    } else {
      if (!confirm(`إلغاء الطلب المسبق عن ${ids.length} منتج؟\n\nيصبحون منتجات عادية فوراً.`)) return;
      const set = new Set(ids);
      const ok = await mutate(list => { let c = 0; list.forEach(p => { if (p && set.has(p.id) && (p.preorder !== undefined || p.releaseDate !== undefined)) { delete p.preorder; delete p.releaseDate; c++; } }); return c; },
        c => `تم إلغاء الطلب المسبق عن ${c} منتج`, 'poOff', 'المحدّد ليس عليه طلب مسبق أصلاً.');
      if (ok) { sel.clear(); window.poRender(); }
    }
  };

  /* ── what is active now, grouped by release day ── */
  function groupsRender() {
    const box = $('poGroups'); if (!box) return;
    const g = new Map();
    prods().filter(p => p && p.preorder === true).forEach(p => {
      const k = DATE_RE.test(String(p.releaseDate || '')) ? p.releaseDate : '';
      if (!g.has(k)) g.set(k, []);
      g.get(k).push(p);
    });
    if (!g.size) { box.innerHTML = '<div class="po-empty">لا يوجد طلب مسبق مفعّل الآن.</div>'; return; }
    const t = today();
    const keys = [...g.keys()].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a < b ? -1 : a > b ? 1 : 0));
    box.innerHTML = keys.map(k => {
      const L = g.get(k), up = k && k > t, n = k ? left(k) : 0, so = L.filter(p => p.stock === false).length;
      const names = L.slice(0, 10).map(p => `<span>${E(p.name || p.id)}</span>`).join('') + (L.length > 10 ? `<span class="more">+${L.length - 10}</span>` : '');
      let head, acts, note = '';
      if (up) {
        head = `<b>يصدر ${E(fmt(k))}</b><small>بعد ${n} يوم · ${L.length} منتج${so ? ` · منها ${so} نافد يُطلب مسبقاً` : ''}</small>`;
        acts = `<input type="date" class="adm-inp po-gd" dir="ltr" value="${E(k)}" min="${E(addDays(1))}" aria-label="تاريخ جديد">
                <button type="button" class="btn btn-c btn-sm" data-act="redate" data-d="${E(k)}"><i class="fa-solid fa-calendar-check"></i> تغيير التاريخ</button>
                <button type="button" class="btn btn-o btn-sm" data-act="off" data-d="${E(k)}"><i class="fa-solid fa-ban"></i> إلغاء الطلب المسبق</button>`;
        note = '<div class="po-note">الطلبات التي وصلت قبل التعديل تحتفظ بتاريخها القديم.</div>';
      } else {
        head = k ? `<b>انتهى — صدرت ${E(fmt(k))}</b><small>${L.length} منتج · ${so ? `${so} منها ما زال «نافد» (لن يُطلب حتى تجعله متوفراً)` : 'صارت عادية تلقائياً'}</small>` : `<b>تاريخ غير صالح</b><small>${L.length} منتج · ${so ? `${so} منها «نافد» ولن يُطلب` : 'تُباع كمنتجات عادية'}</small>`;
        acts = (so ? `<button type="button" class="btn btn-c btn-sm" data-act="avail" data-d="${E(k)}"><i class="fa-solid fa-circle-check"></i> صدر — اجعلها متوفرة (${so})</button>` : '')
          + `<button type="button" class="btn btn-o btn-sm" data-act="clean" data-d="${E(k)}"><i class="fa-solid fa-broom"></i> تنظيف العلامة</button>`;
      }
      return `<div class="po-grp${up ? '' : ' old'}" data-d="${E(k)}"><div class="po-gh">${head}</div><div class="po-names">${names}</div><div class="po-ga">${acts}</div>${note}</div>`;
    }).join('');
  }
  const matchGroup = (p, d) => p && p.preorder === true && (d === '' ? !DATE_RE.test(String(p.releaseDate || '')) : p.releaseDate === d);

  function onGroupClick(e) {
    const b = e.target.closest && e.target.closest('button[data-act]'); if (!b) return;
    const act = b.dataset.act, d = b.dataset.d || '';
    if (act === 'redate') {
      const inp = b.closest('.po-grp').querySelector('.po-gd'), nd = (inp.value || '').trim();
      if (!DATE_RE.test(nd)) { toast('اختر تاريخاً صالحاً.', 'warn'); return; }
      if (nd <= today()) { toast('التاريخ الجديد لازم يكون بعد اليوم. لإنهاء الطلب المسبق استعمل «إلغاء».', 'err'); return; }
      if (nd === d) { toast('هذا هو التاريخ الحالي.', 'info'); return; }
      if (!confirm(`تغيير يوم الصدور من ${fmt(d)} إلى ${fmt(nd)} لكل منتجات هذه المجموعة؟\n\nالطلبات التي وصلت قبل التعديل تحتفظ بتاريخها القديم.`)) return;
      mutate(list => { let c = 0; list.forEach(p => { if (matchGroup(p, d)) { p.releaseDate = nd; c++; } }); return c; }, c => `تم تغيير يوم الصدور إلى ${fmt(nd)} لـ ${c} منتج`);
    } else if (act === 'off') {
      if (!confirm(`إلغاء الطلب المسبق عن كل منتجات ${fmt(d)}؟\n\nتصبح منتجات عادية فوراً.`)) return;
      mutate(list => { let c = 0; list.forEach(p => { if (matchGroup(p, d)) { delete p.preorder; delete p.releaseDate; c++; } }); return c; }, c => `تم إلغاء الطلب المسبق عن ${c} منتج`);
    } else if (act === 'avail') {
      /* the release day came: the sold-out products of this group become «متوفر» again and lose the pre-order mark */
      const so = prods().filter(p => matchGroup(p, d) && p.stock === false).length;
      if (!so) { toast('لا يوجد نافد في هذه المجموعة.', 'info'); return; }
      if (!confirm(`جعل ${so} منتج «متوفر» الآن؟\n\nيصبح بإمكان أي زبون طلبه فوراً، وتُزال علامة الطلب المسبق عن هذه المجموعة.\nتأكد أن المنتجات وصلتك فعلاً.`)) return;
      mutate(list => { let c = 0; list.forEach(p => { if (matchGroup(p, d)) { if (p.stock === false) { p.stock = true; c++; } delete p.preorder; delete p.releaseDate; } }); return c; }, c => `تم: ${c} منتج صار «متوفر» ولا طلب مسبق عليها`);
    } else if (act === 'clean') {
      mutate(list => { let c = 0; list.forEach(p => { if (matchGroup(p, d)) { delete p.preorder; delete p.releaseDate; c++; } }); return c; }, c => `تم تنظيف ${c} منتج`);
    }
  }

  function refresh() { fillCats(); window.poRender(); groupsRender(); }
  window.poRefresh = refresh;

  /* ── wire up ── */
  function init() {
    const d = $('poDate'); if (d) { d.min = addDays(1); window.poDateChange(); }
    const l = $('poList');
    if (l) l.addEventListener('change', e => {
      const cb = e.target; if (!cb || cb.type !== 'checkbox') return;
      const r = cb.closest('.po-row'); if (cb.checked) sel.add(cb.value); else sel.delete(cb.value);
      if (r) r.classList.toggle('on', cb.checked);
      updateCount();
    });
    const g = $('poGroups'); if (g) g.addEventListener('click', onGroupClick);
    /* refresh when the panel (re)loads the products / sections: wrap its two functions, keep their behaviour */
    const rp = window.renderProds;
    if (typeof rp === 'function') window.renderProds = function () { const r = rp.apply(this, arguments); try { refresh(); } catch (e) { /* never break the products list */ } return r; };
    const pc = window.pfFillCats;
    if (typeof pc === 'function') window.pfFillCats = function () { const r = pc.apply(this, arguments); try { refresh(); } catch (e) { /* */ } return r; };   /* sections arrive after the first list render: redraw so rows show section names, not ids */
    refresh();
  }
  init();
})();
