/* Glitch Q — the page behind the "View / Download invoice" buttons in the delivery e-mail.
   The link carries the order id and a signed token; the Worker (GET /invoice/data) re-checks both and returns the invoice (never the gift codes).
   The picture itself is drawn here, on the reader's own device, by invoice.js from the owner's artwork — same as inside the account. */
(() => {
  const WORKER = 'https://glitchq-proxy.kadirom7k777.workers.dev';
  const $ = id => document.getElementById(id);
  const q = new URLSearchParams(location.search);
  const oid = String(q.get('o') || ''), tok = String(q.get('t') || ''), dl = String(q.get('dl') || '');
  let cv = null, inv = null;
  const say = (txt, kind) => { const m = $('msg'); m.textContent = txt; m.className = 'msg' + (kind ? ' ' + kind : ''); };
  const fail = txt => { $('busy').textContent = txt; $('ttl').textContent = 'تعذّر عرض الفاتورة'; $('sub').textContent = 'The invoice could not be shown'; say('', ''); };
  const name = ext => `GlitchQ-Invoice-${String(inv.id).slice(0, 8)}.${ext}`;
  async function download(kind) {
    if (!cv || !inv) return;
    try {
      if (kind === 'pdf') GQInv.save(await GQInv.pdf(cv, 'Invoice ' + inv.id), name('pdf'));
      else GQInv.save(await GQInv.png(cv), name('png'));
      say('بدأ التحميل ✓ — Download started', 'ok');
    } catch (e) { say('تعذّر التحميل، جرّب الزر الآخر · Download failed, try the other button', 'bad'); }
  }
  async function main() {
    if (!/^[A-Za-z0-9]{10,40}$/.test(oid) || !/^[0-9a-f]{32}$/.test(tok)) { fail('هذا الرابط غير صالح. افتح الفاتورة من حسابك في المتجر.'); return; }
    let j;
    try {
      const r = await fetch(`${WORKER}/invoice/data?o=${encodeURIComponent(oid)}&t=${encodeURIComponent(tok)}`, { headers: { Accept: 'application/json' }, referrerPolicy: 'no-referrer' });
      if (r.status === 429) { fail('طلبات كثيرة — انتظر دقائق ثم أعد فتح الرابط.'); return; }
      j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { fail('الفاتورة غير موجودة أو الرابط غير صالح. افتحها من حسابك في المتجر.'); return; }
    } catch (e) { fail('تعذّر الاتصال. تحقق من الإنترنت وأعد المحاولة.'); return; }
    try {
      inv = j.inv;
      cv = await GQInv.draw(inv);
      const img = $('img'); img.src = cv.toDataURL('image/jpeg', 0.85); img.classList.remove('hide'); $('busy').classList.add('hide');
      $('pdf').disabled = false; $('png').disabled = false;
      $('sub').textContent = `${inv.id.slice(0, 8)} · ${inv.date || ''}`;
      if (dl === 'pdf' || dl === 'png') download(dl);
    } catch (e) { fail('تعذّر رسم الفاتورة على جهازك. جرّب متصفحاً آخر.'); }
  }
  $('pdf').addEventListener('click', () => download('pdf'));
  $('png').addEventListener('click', () => download('png'));
  main();
})();
