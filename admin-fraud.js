/* Glitch Q — owner's panel: fraud center («مركز مكافحة الاحتيال»), inside the «مكافحة الاحتيال» tab.
   Loaded after admin.js (shares its globals: db, allOrders, allUsers, esc, san, jsq, aToast, actOpen …).
   The engine itself runs in the Worker (a browser cannot skip it); this file only shows what it found and lets the owner act:
   release or reject a held order, ban, see the linked accounts, tune the strictness. Nothing is written until a button is pressed.
   Honest limit (also said on screen): a hash cannot catch an EDITED receipt image — the hold exists to make the owner check BaridiMob. */

/* ── plain-language reasons (codes come from the Worker's fraudScore) ── */
const FR_WHY = {
  dev: 'نفس الجهاز استُخدم لحسابات أخرى', banned_link: 'مرتبط بحساب محظور', phone: 'نفس رقم الهاتف على حسابات أخرى',
  mail: 'نفس صندوق البريد على حسابات أخرى', name: 'نفس اسم المرسل على عدة حسابات', fp: 'بصمة جهاز مشتركة', ip: 'نفس الشبكة لعدة حسابات',
  ref_link: 'صاحب الإحالة والمُحال مرتبطان ببعضهما', coupon_link: 'الكوبون استُخدم من حساب مرتبط', new_1h: 'حساب عمره أقل من ساعة',
  new_big: 'حساب جديد بطلب كبير', first_coupon: 'أول طلب بكوبون', pending: 'عدة طلبات مفتوحة معاً', fast: 'طلبات كثيرة اليوم',
};
const FR_RECEIPT = { same_account: 'الوصل نفسه استُخدم من نفس الحساب', other_account: 'الوصل نفسه استُخدم من حساب آخر' };
const FR_KIND = {
  order_hold: 'طلب محجوز للمراجعة', receipt_reuse: 'محاولة إعادة استخدام وصل دفع', ref_self: 'إحالة ذاتية (الحسابان لنفس الشخص)',
  multi_device: 'عدة حسابات من نفس الجهاز',
};
const FR_LEVEL = { high: ['عالٍ', 'lv-high'], block: ['مُنع تلقائياً', 'lv-high'], watch: ['مراقبة', 'lv-med'] };
const FR_DEF = { enabled: true, holdScore: 60, watchScore: 30, maxPending: 3, maxOrdersDay: 10, ipOrdersDay: 25, highAmountDZD: 15000, couponPerUser: 1, freeClaimsPerDevice: 4 };
const FR_LIM = { holdScore: [30, 100], watchScore: [10, 90], maxPending: [1, 20], maxOrdersDay: [1, 100], ipOrdersDay: [3, 500], highAmountDZD: [1000, 1000000], couponPerUser: [0, 50], freeClaimsPerDevice: [1, 50] };
const FR_FIELDS = { holdScore: 'frHold', watchScore: 'frWatch', maxPending: 'frPend', maxOrdersDay: 'frDay', ipOrdersDay: 'frIp', highAmountDZD: 'frBig', couponPerUser: 'frCoupon', freeClaimsPerDevice: 'frFree' };

let frHeld = [], frEvents = [], frCfg = null;

/* "dev:2" → «نفس الجهاز استُخدم لحسابات أخرى (2)» */
function frWhy(why) {
  return (Array.isArray(why) ? why : []).map(w => {
    const [c, n] = String(w).split(':');
    if (c === 'receipt') return FR_RECEIPT[n] || 'وصل مكرّر';
    return (FR_WHY[c] || 'إشارة مشبوهة') + (n && /^\d+$/.test(n) ? ' (' + n + ')' : '');
  });
}
const frMs = t => (t && t.toMillis ? t.toMillis() : Number(t) || 0);
function frAgo(ms) {
  if (!ms) return '';
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 1) return 'الآن'; if (m < 60) return 'قبل ' + m + ' دقيقة';
  const h = Math.round(m / 60); if (h < 48) return 'قبل ' + h + ' ساعة';
  return 'قبل ' + Math.round(h / 24) + ' يوماً';
}
const frOpen = o => o && o.hold === true && (o.status === 'pending' || o.status === 'processing');

/* the note under an order card in the «الطلبات» tab (risk reasons) — returns '' for a clean order */
function frOrderNote(o) {
  if (!o || !o.risk || !(o.risk.score >= 10)) return '';
  const held = o.hold === true, lv = o.risk.level;
  const lines = frWhy(o.risk.why);
  const col = held ? 'var(--red)' : lv === 'watch' ? 'var(--orange)' : 'var(--dim)';
  const head = held ? 'محجوز — تحقق من وصول المبلغ في BaridiMob قبل الإرسال' : lv === 'watch' ? 'تحت المراقبة' : 'إشارات خفيفة';
  return `<div class="fr-note" style="color:${col}"><i class="fa-solid ${held ? 'fa-hand' : 'fa-eye'}"></i> <b>${esc(head)}</b> · خطر ${esc(Number(o.risk.score) || 0)}/100${lines.length ? ' — ' + esc(lines.join('، ')) : ''}</div>`;
}
/* the red counter on the sidebar item */
function frSidebar(orders) {
  const b = document.getElementById('sbFraudBadge'); if (!b) return;
  const n = (orders || allOrders || []).filter(frOpen).length;
  b.textContent = n; b.style.display = n ? '' : 'none';
}

/* ══ load + render ══ */
async function loadFraudCenter() {
  const box = document.getElementById('frCenter'); if (!box) return;
  document.getElementById('frHeld').innerHTML = loading();
  document.getElementById('frEvents').innerHTML = loading();
  const [h, e, c] = await Promise.allSettled([
    db.collection('orders').where('hold', '==', true).limit(60).get(),
    db.collection('fraud_events').orderBy('ts', 'desc').limit(80).get(),
    db.collection('settings').doc('fraud').get(),
  ]);
  frHeld = h.status === 'fulfilled' ? h.value.docs.map(d => ({ id: d.id, ...d.data() })).filter(frOpen).sort((a, b) => frMs(b.ts) - frMs(a.ts)) : null;
  frEvents = e.status === 'fulfilled' ? e.value.docs.map(d => ({ id: d.id, ...d.data() })) : null;
  frCfg = c.status === 'fulfilled' ? Object.assign({}, FR_DEF, c.value.exists ? c.value.data() : {}) : null;
  frRenderStats(); frRenderHeld(h); frRenderEvents(e); frRenderCfg(c);
  if (frHeld) frSidebar(frHeld);
}
function frRenderStats() {
  const open = (frEvents || []).filter(x => x.status === 'open' && x.kind !== 'order_hold').length;
  const day = (frEvents || []).filter(x => x.level === 'block' && frMs(x.ts) > Date.now() - 86400000).length;
  const cells = [
    ['fa-hand', 'طلبات محجوزة تنتظرك', frHeld ? frHeld.length : '—', frHeld && frHeld.length ? 'act' : ''],
    ['fa-triangle-exclamation', 'تنبيهات مفتوحة', frEvents ? open : '—', open ? 'act' : ''],
    ['fa-ban', 'محاولات مُنعت خلال 24 ساعة', frEvents ? day : '—', ''],
    ['fa-power-off', 'حالة النظام', frCfg ? (frCfg.enabled !== false ? 'يعمل' : 'متوقف') : '—', frCfg && frCfg.enabled === false ? 'act' : ''],
  ];
  document.getElementById('frStats').innerHTML = cells.map(([i, l, v, a]) => `<div class="stat-card ${a}"><div class="stat-ico"><i class="fa-solid ${i}"></i></div><span class="stat-val">${esc(v)}</span><span class="stat-lbl">${esc(l)}</span></div>`).join('');
}
function frRenderHeld(res) {
  const el = document.getElementById('frHeld');
  if (!frHeld) { el.innerHTML = errState('تعذّر تحميل الطلبات المحجوزة: ' + errCode(res.reason)); return; }
  if (!frHeld.length) { el.innerHTML = empty('لا توجد طلبات محجوزة — كل شيء نظيف'); return; }
  el.innerHTML = '';
  frHeld.forEach(o => {
    const div = document.createElement('div'); div.className = 'adm-card fr-card';
    const reasons = frWhy(o.risk && o.risk.why);
    const uidOk = o.userId && o.userId !== 'guest';
    div.innerHTML = `
      <div class="adm-card-top">
        <div class="adm-card-ico" style="background:rgba(255,77,94,.12);color:var(--red)"><i class="fa-solid fa-hand"></i></div>
        <div class="adm-card-info">
          <div class="adm-card-title">${san(o.product || '')}</div>
          <div class="adm-card-sub"><i class="fa-solid fa-coins"></i>${esc((o.totalDZD || 0).toLocaleString())} دج · خطر ${esc(Number(o.risk && o.risk.score) || 0)}/100</div>
          <div class="adm-card-meta">
            <span><i class="fa-solid fa-hashtag"></i>${esc(String(o.id).slice(0, 16))}…</span>
            <span><i class="fa-regular fa-user"></i>${esc(uidOk ? String(o.userId).slice(0, 8) : 'زائر')}</span>
            ${o.senderName ? `<span><i class="fa-solid fa-signature"></i>${san(o.senderName)}</span>` : ''}
            <span><i class="fa-regular fa-clock"></i>${esc(frAgo(frMs(o.ts)))}</span>
          </div>
          <ul class="fr-why">${reasons.map(r => `<li>${esc(r)}</li>`).join('') || '<li>لا تفاصيل</li>'}</ul>
        </div>
        <span class="badge badge-rej">محجوز</span>
      </div>
      <div class="adm-card-actions">
        ${o.hasReceipt ? `<button onclick="viewReceipt('${jsq(o.id)}')" class="btn btn-c btn-sm"><i class="fa-solid fa-receipt"></i> الوصل</button>` : ''}
        <button onclick="frRelease('${jsq(o.id)}')" class="btn btn-g btn-sm"><i class="fa-solid fa-unlock"></i> تحققت من الدفع — فك الحجز</button>
        <button onclick="frReject('${jsq(o.id)}')" class="btn btn-r btn-sm"><i class="fa-solid fa-xmark"></i> رفض الطلب</button>
        ${uidOk ? `<button onclick="frLinked('${jsq(o.userId)}')" class="btn btn-o btn-sm"><i class="fa-solid fa-link"></i> الحسابات المرتبطة</button><button onclick="openBanDialog('${jsq(o.userId)}','حساب في طلب محجوز')" class="btn btn-r btn-sm"><i class="fa-solid fa-ban"></i> حظر</button>` : ''}
      </div>`;
    el.appendChild(div);
  });
}
function frRenderEvents(res) {
  const el = document.getElementById('frEvents');
  if (!frEvents) { el.innerHTML = errState('تعذّر تحميل السجل: ' + errCode(res.reason)); return; }
  const rows = frEvents.filter(x => x.status === 'open' && x.kind !== 'order_hold');
  if (!rows.length) { el.innerHTML = empty('لا توجد تنبيهات مفتوحة'); return; }
  el.innerHTML = '';
  rows.forEach(x => {
    const lv = FR_LEVEL[x.level] || ['—', 'lv-low'];
    const uidOk = x.uid && !/^g_/.test(String(x.uid));
    const div = document.createElement('div'); div.className = 'fraud-item ' + lv[1];
    div.innerHTML = `<div class="fraud-top"><i class="fa-solid fa-shield-halved"></i><strong>${esc(FR_KIND[x.kind] || 'نشاط مشبوه')}</strong><span class="fraud-lv">${esc(lv[0])}</span></div>
      <div class="fraud-detail">${esc(frWhy(x.why).join('، ') || '—')}</div>
      <div class="fraud-ids">${uidOk ? 'الحساب: ' + esc(String(x.uid).slice(0, 16)) + '… · ' : x.uid ? 'زائر · ' : ''}${esc(frAgo(frMs(x.ts)))}${x.oid ? ' · طلب ' + esc(String(x.oid).slice(0, 10)) + '…' : ''}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
        ${uidOk ? `<button onclick="frLinked('${jsq(x.uid)}')" class="btn btn-o btn-sm"><i class="fa-solid fa-link"></i> الحسابات المرتبطة</button><button onclick="openBanDialog('${jsq(x.uid)}','تنبيه احتيال')" class="btn btn-r btn-sm"><i class="fa-solid fa-ban"></i> حظر</button>` : ''}
        <button onclick="frDismiss('${jsq(x.id)}')" class="btn btn-o btn-sm"><i class="fa-solid fa-check"></i> اطّلعت عليه</button>
      </div>`;
    el.appendChild(div);
  });
}

/* ══ actions ══ */
async function frResolveFor(oid) {
  try {
    const q = await db.collection('fraud_events').where('oid', '==', oid).get();
    if (q.empty) return;
    const b = db.batch(); q.docs.forEach(d => b.update(d.ref, { status: 'resolved', resolvedAt: Date.now() })); await b.commit();
  } catch (e) { /* the order itself is already handled; a stale alert is harmless */ }
}
async function frRelease(oid) {
  const o = frHeld && frHeld.find(x => x.id === oid); if (!o) return;
  const why = frWhy(o.risk && o.risk.why).join('، ') || 'خطر مرتفع';
  if (!confirm(`سبب الحجز: ${why}\n\nافتح تطبيق BaridiMob وتأكد أن مبلغ ${(o.totalDZD || 0).toLocaleString()} دج وصل فعلاً من هذا الزبون.\n\nهل تحققت وتريد فك الحجز؟`)) return;
  try {
    await db.collection('orders').doc(oid).update({ hold: false, holdReleasedAt: Date.now() });
    allOrders = (allOrders || []).map(x => x.id === oid ? { ...x, hold: false } : x);
    await frResolveFor(oid);
    aToast('تم فك الحجز — يمكنك إرسال الكود الآن', 'ok'); loadFraudCenter();
  } catch (e) { aToast('تعذّر فك الحجز: ' + errCode(e), 'err'); }
}
async function frReject(oid) {
  const o = frHeld && frHeld.find(x => x.id === oid); if (!o) return;
  if (!confirm('رفض هذا الطلب؟ لن يُسلَّم الكود ولن تُمنح نقاط.')) return;
  try {
    await db.collection('orders').doc(oid).update({ status: 'rejected', hold: false, holdReleasedAt: Date.now() });
    allOrders = (allOrders || []).map(x => x.id === oid ? { ...x, status: 'rejected', hold: false } : x);
    await frResolveFor(oid);
    aToast('تم رفض الطلب', 'ok'); loadFraudCenter();
  } catch (e) { aToast('تعذّر الرفض: ' + errCode(e), 'err'); }
}
async function frDismiss(id) {
  try { await db.collection('fraud_events').doc(id).update({ status: 'resolved', resolvedAt: Date.now() }); loadFraudCenter(); }
  catch (e) { aToast('خطأ: ' + errCode(e), 'err'); }
}

/* the accounts the engine linked to this one (same device / phone / inbox / sender name / fingerprint) */
const FR_KEYS = { d: 'نفس الجهاز', p: 'نفس الهاتف', e: 'نفس صندوق البريد', s: 'نفس اسم المرسل', f: 'نفس بصمة الجهاز' };
async function frLinked(uid) {
  actOpen('<i class="fa-solid fa-link" style="color:var(--cyan)"></i> الحسابات المرتبطة', loading());
  try {
    const fu = await db.collection('fraud_users').doc(uid).get();
    const keys = fu.exists && Array.isArray(fu.data().fraudKeys) ? fu.data().fraudKeys.slice(0, 40) : [];
    if (!keys.length) { document.getElementById('actBody').innerHTML = empty('لا توجد روابط مسجّلة لهذا الحساب'); return; }
    const docs = await Promise.all(keys.map(k => db.collection('fraud_idx').doc(k).get().catch(() => null)));
    const links = new Map();                                    /* uid → set of reasons */
    docs.forEach((d, i) => {
      if (!d || !d.exists) return;
      const kind = keys[i][0], list = Array.isArray(d.data().uids) ? d.data().uids : [];
      list.forEach(u => { if (u !== uid) { if (!links.has(u)) links.set(u, new Set()); links.get(u).add(FR_KEYS[kind] || 'رابط'); } });
    });
    if (!links.size) { document.getElementById('actBody').innerHTML = empty('هذا الحساب لا يشترك بشيء مع حسابات أخرى'); return; }
    const bans = new Map(); try { (await db.collection('banned_users').get()).forEach(d => bans.set(d.id, d.data())); } catch (e) { /* the list is still useful without the ban marks */ }
    const rows = await Promise.all([...links.keys()].slice(0, 20).map(async u => {
      let x = (allUsers || []).find(z => z.uid === u);
      if (!x && !/^g_/.test(u)) { try { const s = await db.collection('users').doc(u).get(); x = s.exists ? s.data() : null; } catch (e) { /* unknown */ } }
      return { u, x, why: [...links.get(u)], ban: bans.get(u) };
    }));
    document.getElementById('actBody').innerHTML = `<p class="pf-hint" style="margin-bottom:10px">الرابط لا يعني احتيالاً بالضرورة (قد يكونون إخوة على جهاز واحد) — لكنه يستحق نظرة قبل منح نقاط أو كوبونات.</p>` +
      rows.map(r => `<div class="adm-card" style="margin-bottom:8px"><div class="adm-card-top"><div class="adm-card-info">
        <div class="adm-card-title">${san((r.x && (r.x.name || r.x.email)) || (/^g_/.test(r.u) ? 'زائر بلا حساب' : String(r.u).slice(0, 16) + '…'))}${r.ban ? ' <span class="badge badge-rej">محظور</span>' : ''}</div>
        <div class="adm-card-sub">${esc(r.why.join(' · '))}</div></div></div>
        ${!r.ban && !/^g_/.test(r.u) ? `<div class="adm-card-actions"><button onclick="openBanDialog('${jsq(r.u)}','حساب مرتبط')" class="btn btn-r btn-sm"><i class="fa-solid fa-ban"></i> حظر</button></div>` : ''}</div>`).join('');
  } catch (e) { document.getElementById('actBody').innerHTML = errState('تعذّر التحميل: ' + errCode(e)); }
}

/* ══ strictness settings (settings/fraud — owner-only; the Worker clamps every value again) ══ */
function frRenderCfg(res) {
  const on = document.getElementById('frOn'); if (!on) return;
  if (!frCfg) { document.getElementById('frCfgMsg').textContent = 'تعذّرت قراءة الإعدادات: ' + errCode(res.reason); return; }
  on.checked = frCfg.enabled !== false;
  Object.entries(FR_FIELDS).forEach(([k, id]) => { const e = document.getElementById(id); if (e) e.value = Number(frCfg[k]) >= 0 ? Number(frCfg[k]) : FR_DEF[k]; });
  document.getElementById('frCfgMsg').textContent = '';
}
async function frSaveCfg() {
  const msg = document.getElementById('frCfgMsg'), out = { enabled: document.getElementById('frOn').checked };
  for (const [k, id] of Object.entries(FR_FIELDS)) {
    const [lo, hi] = FR_LIM[k], v = Math.floor(Number(document.getElementById(id).value));
    if (!Number.isFinite(v) || v < lo || v > hi) { msg.textContent = 'قيمة غير صالحة: ' + document.querySelector(`label[for="${id}"]`).textContent + ` (من ${lo} إلى ${hi})`; return; }
    out[k] = v;
  }
  if (out.watchScore >= out.holdScore) { msg.textContent = 'حدّ «المراقبة» يجب أن يكون أقل من حدّ «الحجز»'; return; }
  if (!out.enabled && !confirm('إيقاف مكافحة الاحتيال يلغي كل الفحوص (الوصل المكرر، الحسابات المرتبطة، الحجز، الحدود). متأكد؟')) { document.getElementById('frOn').checked = true; return; }
  try { await db.collection('settings').doc('fraud').set(out); frCfg = Object.assign({}, FR_DEF, out); msg.textContent = 'تم الحفظ — يسري على الطلبات الجديدة فوراً'; frRenderStats(); aToast('تم حفظ إعدادات مكافحة الاحتيال', 'ok'); }
  catch (e) { msg.textContent = 'تعذّر الحفظ: ' + errCode(e); }
}
function frResetCfg() {
  document.getElementById('frOn').checked = true;
  Object.entries(FR_FIELDS).forEach(([k, id]) => { document.getElementById(id).value = FR_DEF[k]; });
  document.getElementById('frCfgMsg').textContent = 'القيم الافتراضية معروضة — اضغط «حفظ» لتطبيقها';
}

/* Before an order is delivered: if the engine put it on hold, show why and ask the owner to confirm he checked BaridiMob.
   → { ok:false } = stop (nothing was changed) · { ok:true, release:true } = go on and lift the hold · { ok:true, release:false } = not held. */
async function frGate(orderId, cash) {
  if (!orderId) return { ok: true, release: false };
  let d = null;
  try { const s = await db.collection('orders').doc(orderId).get(); d = s.exists ? s.data() : null; } catch (e) { return { ok: true, release: false }; }
  if (!d || d.hold !== true) return { ok: true, release: false };
  const why = frWhy(d.risk && d.risk.why).join('، ') || 'خطر مرتفع';
  const yes = confirm(`⚠️ هذا الطلب محجوز بواسطة مكافحة الاحتيال.\nالسبب: ${why}\n\n${cash ? 'تأكد أنك تستلم ' + (Number(d.totalDZD) || 0).toLocaleString() + ' دج نقداً من هذا الزبون وجهاً لوجه قبل تسجيل التسليم.' : 'افتح BaridiMob وتأكد أن ' + (Number(d.totalDZD) || 0).toLocaleString() + ' دج وصلت فعلاً من هذا الزبون قبل أن ترسل الكود.'}\n\nتأكدت وأريد المتابعة؟`);
  return yes ? { ok: true, release: true } : { ok: false, release: false };
}
