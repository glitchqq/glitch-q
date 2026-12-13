/* Glitch Q — customer reviews and ads (storefront).
   Reviews: GET /reviews (already filtered on the server: only public, visible reviews). Ads: GET /ads (only live ads, already sanitised).
   Everything that came from a customer or from the owner's panel is written with textContent / DOM properties — never as HTML.
   If this file never runs, the shop works exactly as before (the two sections stay empty and hidden). */
(function () {
  'use strict';

  var TX = {
    ar: {
      rv_title: 'آراء الزبائن', rv_btn: 'قيّم تجربتك', rv_more: 'عرض المزيد', rv_less: 'عرض أقل',
      rv_empty: 'لا توجد تقييمات بعد. كن أول من يقيّم تجربته.', rv_load: 'جارٍ التحميل…', rv_fail: 'تعذّر تحميل الآراء الآن.', rv_retry: 'إعادة المحاولة',
      rv_ver: 'مشتري موثّق', rv_cust: 'زبون', rv_reply: 'ردّ المتجر', rv_of: 'من 5',
      rv_hint_in: 'يظهر تقييمك باسمك الأول فقط. التعليق الذي يحتوي رابطاً أو رقم هاتف يُراجَع قبل نشره.',
      rv_hint_guest: 'أنت غير مسجّل الدخول: تقييمك يصل إلى المتجر بشكل خاص ولا يُنشر. سجّل الدخول ليظهر تقييمك للجميع.',
      rv_sent_pub: 'شكراً! نُشر تقييمك.', rv_sent_held: 'شكراً! سيظهر تعليقك بعد أن يراجعه صاحب المتجر.', rv_sent_priv: 'شكراً! وصل تقييمك إلى المتجر.', rv_sent_edit: 'شكراً! تم تحديث تقييمك.',
      ad_label: 'إعلان', ad_close: 'إغلاق', ad_no: 'لا، شكراً', ad_more: 'التفاصيل', ad_prev: 'السابق', ad_next: 'التالي', ad_goto: 'الإعلان رقم',
      rv_foot: 'آراء الزبائن'
    },
    en: {
      rv_title: 'Customer reviews', rv_btn: 'Rate your experience', rv_more: 'Show more', rv_less: 'Show less',
      rv_empty: 'No reviews yet. Be the first to rate your experience.', rv_load: 'Loading…', rv_fail: 'Could not load the reviews right now.', rv_retry: 'Try again',
      rv_ver: 'Verified buyer', rv_cust: 'Customer', rv_reply: 'Store reply', rv_of: 'out of 5',
      rv_hint_in: 'Your review appears with your first name only. A comment containing a link or a phone number is checked before it is published.',
      rv_hint_guest: 'You are not signed in: your rating reaches the store privately and is not published. Sign in so everyone can see it.',
      rv_sent_pub: 'Thank you! Your review is published.', rv_sent_held: 'Thank you! Your comment will appear after the store owner checks it.', rv_sent_priv: 'Thank you! Your rating reached the store.', rv_sent_edit: 'Thank you! Your review was updated.',
      ad_label: 'Ad', ad_close: 'Close', ad_no: 'No, thanks', ad_more: 'Details', ad_prev: 'Previous', ad_next: 'Next', ad_goto: 'Ad number',
      rv_foot: 'Customer reviews'
    }
  };
  function en() { try { return S.lang === 'en'; } catch (e) { return false; } }
  function L(k) { return (en() ? TX.en[k] : TX.ar[k]) || TX.ar[k] || k; }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function W() { try { return WORKER; } catch (e) { return ''; } }
  function reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function getJSON(path, ms) {
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms || 8000) : null;
    return fetch(W() + path, ctl ? { signal: ctl.signal } : {}).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) throw new Error('http');
      return r.json();
    }).catch(function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ═══════════════ REVIEWS ═══════════════ */
  var RV = null, rvState = 'idle', rvBuiltLang = '', rvExpanded = false;

  function stars(n, cls) {
    var w = el('span', 'rv-st ' + (cls || ''));
    w.setAttribute('aria-hidden', 'true');
    var on = el('span', 'on', '★★★★★'.slice(0, Math.round(n)));
    var off = el('span', 'off', '★★★★★'.slice(0, 5 - Math.round(n)));
    w.appendChild(on); w.appendChild(off);
    return w;
  }
  function fmtDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return '';
    try { return new Date(iso + 'T12:00:00Z').toLocaleDateString(en() ? 'en-GB' : 'ar-u-nu-latn', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }); }
    catch (e) { return iso; }
  }
  function rvSection() { return $('reviewsSec'); }

  function renderReviews() {
    var sec = rvSection(); if (!sec) return;
    sec.textContent = '';
    sec.classList.remove('hidden');
    rvBuiltLang = en() ? 'en' : 'ar';

    var hdr = el('div', 'sec-hdr');
    var h = el('h2', 'sec-ttl'); h.appendChild(el('span', '', L('rv_title')));
    hdr.appendChild(h);
    var btn = el('button', 'btn-v rv-rate-btn', L('rv_btn'));
    btn.type = 'button';
    btn.addEventListener('click', function () { try { openM('ratingModal'); } catch (e) {} });
    hdr.appendChild(btn);
    sec.appendChild(hdr);

    var body = el('div', 'rv-body');
    sec.appendChild(body);

    if (rvState === 'loading' || rvState === 'idle') { body.appendChild(el('p', 'rv-note', L('rv_load'))); return; }
    if (rvState === 'fail' || !RV) {
      body.appendChild(el('p', 'rv-note', L('rv_fail')));
      var rb = el('button', 'btn-o rv-retry', L('rv_retry')); rb.type = 'button';
      rb.addEventListener('click', function () { loadReviews(true); });
      body.appendChild(rb);
      return;
    }
    if (!RV.count) {
      var em = el('div', 'rv-empty');
      em.appendChild(el('div', 'rv-empty-ic', '★'));
      em.appendChild(el('p', '', L('rv_empty')));
      body.appendChild(em);
      return;
    }

    /* summary: average, stars, count, spread */
    var sum = el('div', 'rv-sum');
    var big = el('div', 'rv-avg');
    big.appendChild(el('div', 'rv-avg-n', RV.avg.toFixed(1)));
    big.appendChild(stars(RV.avg, 'rv-st-lg'));
    big.appendChild(el('div', 'rv-avg-c', RV.count + (en() ? ' ratings' : ' تقييم')));
    sum.appendChild(big);
    var bars = el('div', 'rv-bars');
    for (var s = 5; s >= 1; s--) {
      var row = el('div', 'rv-bar');
      row.appendChild(el('span', 'rv-bar-l', String(s) + ' ★'));
      var tr = el('span', 'rv-bar-t'); var fi = el('i', 'rv-bar-f');
      var pct = RV.count ? Math.round((RV.dist[s - 1] || 0) / RV.count * 100) : 0;
      fi.style.width = pct + '%'; tr.appendChild(fi); row.appendChild(tr);
      row.appendChild(el('span', 'rv-bar-n', String(RV.dist[s - 1] || 0)));
      bars.appendChild(row);
    }
    sum.appendChild(bars);
    body.appendChild(sum);

    /* the written reviews */
    var items = RV.items || [];
    if (items.length) {
      var list = el('div', 'rv-list');
      var shown = rvExpanded ? items : items.slice(0, 6);
      shown.forEach(function (it) {
        var c = el('article', 'rv-card');
        var top = el('div', 'rv-top');
        top.appendChild(stars(it.r));
        c.appendChild(top);
        c.appendChild(el('p', 'rv-txt', it.c));
        var meta = el('div', 'rv-meta');
        meta.appendChild(el('b', 'rv-name', it.n || L('rv_cust')));
        if (it.v) { var v = el('span', 'rv-ver'); v.appendChild(el('i', 'fa-solid fa-circle-check')); v.appendChild(document.createTextNode(' ' + L('rv_ver'))); meta.appendChild(v); }
        var dt = fmtDate(it.d); if (dt) meta.appendChild(el('span', 'rv-date', dt));
        c.appendChild(meta);
        if (it.re) {
          var re = el('div', 'rv-reply');
          re.appendChild(el('b', '', L('rv_reply')));
          re.appendChild(el('p', '', it.re));
          c.appendChild(re);
        }
        list.appendChild(c);
      });
      body.appendChild(list);
      if (items.length > 6) {
        var mb = el('button', 'btn-o rv-more', rvExpanded ? L('rv_less') : L('rv_more')); mb.type = 'button';
        mb.addEventListener('click', function () { rvExpanded = !rvExpanded; renderReviews(); });
        body.appendChild(mb);
      }
    }
  }

  function loadReviews(force) {
    if (rvState === 'loading') return;
    if (RV && !force) { renderReviews(); return; }
    rvState = 'loading'; renderReviews();
    getJSON('/reviews').then(function (d) {
      if (!d || d.ok !== true || !Array.isArray(d.dist)) throw new Error('bad');
      RV = { count: Math.max(0, d.count | 0), avg: Number(d.avg) || 0, dist: d.dist.map(function (x) { return x | 0; }), items: Array.isArray(d.items) ? d.items : [] };
      rvState = 'ok'; renderReviews();
    }).catch(function () { rvState = 'fail'; renderReviews(); });
  }

  /* the rating window: what the visitor is told before sending, and what happens after */
  function ratingHint() {
    var box = $('ratingModal'); if (!box) return;
    var host = box.querySelector('.modal-box'); if (!host) return;
    var p = $('ratingHint');
    if (!p) {
      p = el('p', 'rv-hint'); p.id = 'ratingHint';
      var ta = $('ratingCmt'); if (ta && ta.parentNode === host) host.insertBefore(p, ta); else host.appendChild(p);
    }
    var signed = false; try { signed = !!S.user; } catch (e) {}
    p.textContent = signed ? L('rv_hint_in') : L('rv_hint_guest');
    p.classList.toggle('rv-hint-warn', !signed);
  }
  window.gqRatingHint = ratingHint;
  window.gqRatingMsg = function (d) {
    d = d || {};
    if (d.held) return L('rv_sent_held');
    if (d.public === false) return L('rv_sent_priv');
    return d.edited ? L('rv_sent_edit') : L('rv_sent_pub');
  };
  window.gqReviewsReload = function () { RV = null; rvExpanded = false; loadReviews(true); };

  /* ═══════════════ ADS ═══════════════ */
  var ADS = null, adsLang = '', adsTimer = null, adIdx = 0, adPaused = false, adVisible = false;

  function pickText(a, f) { var e = f + 'En'; return en() ? (a[e] || a[f] || '') : (a[f] || a[e] || ''); }
  function seenKey(id) { return 'gq_adv_' + id; }
  function hit(id, k) {
    if (k === 'v') { if (ssGet(seenKey(id))) return; ssSet(seenKey(id), '1'); }
    try {
      fetch(W() + '/ads/hit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: id, k: k }), keepalive: true }).catch(function () {});
    } catch (e) {}
  }
  function adGo(a) {
    var l = a.link || {};
    try {
      if (l.k === 'shop') goPage('shop');
      else if (l.k === 'cat') { goPage('shop'); filterByCat(l.v); }
      else if (l.k === 'prod') {
        var p = null; try { p = PRODS.filter(function (x) { return x && x.id === l.v; })[0]; } catch (e) {}
        if (p) openProdDetail(p); else goPage('shop');
      }
      else if (l.k === 'url' && /^https:\/\//i.test(l.v || '')) window.open(l.v, '_blank', 'noopener,noreferrer');
      else if (l.k === 'wa') window.open('https://wa.me/' + (typeof WA_N === 'string' ? WA_N : '213658996502') + '?text=' + encodeURIComponent(l.v || ''), '_blank', 'noopener,noreferrer');
    } catch (e) {}
  }
  function clickable(a) { var k = a.link && a.link.k; return k && k !== 'none'; }
  function bg(a) { return 'linear-gradient(135deg,' + a.c1 + ',' + a.c2 + ')'; }

  function slide(a, popup) {
    var isBtn = clickable(a);
    var s = el(isBtn ? 'button' : 'div', popup ? 'ad-pop-card' : 'ad-slide');
    if (isBtn) s.type = 'button';
    s.style.background = bg(a);
    if (a.img) {
      var im = el('img', 'ad-img'); im.alt = ''; im.loading = popup ? 'eager' : 'lazy'; im.decoding = 'async';
      im.referrerPolicy = 'no-referrer';
      im.addEventListener('error', function () { im.remove(); s.classList.remove('has-img'); });
      im.src = a.img; s.classList.add('has-img'); s.appendChild(im);
    }
    var tx = el('div', 'ad-tx');
    tx.appendChild(el('span', 'ad-tag', L('ad_label')));
    var ti = pickText(a, 'title'); if (ti) tx.appendChild(el('b', 'ad-ti', ti));
    var te = pickText(a, 'text'); if (te) tx.appendChild(el('span', 'ad-te', te));
    var cta = pickText(a, 'cta');
    if (isBtn && (cta || popup)) tx.appendChild(el('span', 'ad-cta', cta || L('ad_more')));
    s.appendChild(tx);
    if (isBtn) s.addEventListener('click', function () { hit(a.id, 'c'); if (popup) closePop(); adGo(a); });
    return s;
  }

  /* ── banner carousel ── */
  function banners() { return (ADS || []).filter(function (a) { return a.place !== 'popup'; }); }
  function stopAuto() { if (adsTimer) { clearInterval(adsTimer); adsTimer = null; } }
  function startAuto(n) {
    stopAuto();
    if (n < 2 || reduced()) return;
    adsTimer = setInterval(function () { if (!adPaused && adVisible && !document.hidden) show((adIdx + 1) % n, true); }, 5000);
  }
  function show(i, auto) {
    var host = $('adsBanner'); if (!host) return;
    var track = host.querySelector('.ads-track'); if (!track) return;
    var slides = track.children, n = slides.length; if (!n) return;
    adIdx = ((i % n) + n) % n;
    var rtl = document.documentElement.getAttribute('dir') !== 'ltr';
    track.style.transform = 'translateX(' + ((rtl ? 1 : -1) * adIdx * 100) + '%)';
    for (var k = 0; k < n; k++) {
      slides[k].setAttribute('aria-hidden', k === adIdx ? 'false' : 'true');
      if (slides[k].tagName === 'BUTTON') slides[k].tabIndex = k === adIdx ? 0 : -1;
    }
    var dots = host.querySelectorAll('.ads-dot');
    for (var d = 0; d < dots.length; d++) dots[d].classList.toggle('on', d === adIdx);
    var list = banners(); if (adVisible && list[adIdx]) hit(list[adIdx].id, 'v');
  }
  function renderBanner() {
    var host = $('adsBanner'); if (!host) return;
    var list = banners();
    host.textContent = ''; stopAuto();
    if (!list.length) { host.classList.add('hidden'); return; }
    host.classList.remove('hidden');
    var vp = el('div', 'ads-vp'); vp.setAttribute('role', 'region'); vp.setAttribute('aria-roledescription', 'carousel'); vp.setAttribute('aria-label', L('ad_label'));
    var track = el('div', 'ads-track');
    list.forEach(function (a) { track.appendChild(slide(a, false)); });
    vp.appendChild(track);
    host.appendChild(vp);
    if (list.length > 1) {
      var nav = el('div', 'ads-dots');
      list.forEach(function (a, i) {
        var b = el('button', 'ads-dot'); b.type = 'button'; b.setAttribute('aria-label', L('ad_goto') + ' ' + (i + 1));
        b.addEventListener('click', function () { show(i); });
        nav.appendChild(b);
      });
      host.appendChild(nav);
      /* swipe (pointer events work for mouse, touch and pen) */
      var x0 = null;
      vp.addEventListener('pointerdown', function (e) { x0 = e.clientX; adPaused = true; });
      vp.addEventListener('pointerup', function (e) {
        if (x0 !== null) {
          var dx = e.clientX - x0, rtl = document.documentElement.getAttribute('dir') !== 'ltr';
          if (Math.abs(dx) > 40) show(adIdx + ((dx < 0) === rtl ? 1 : -1));
        }
        x0 = null; adPaused = false;
      });
      vp.addEventListener('pointercancel', function () { x0 = null; adPaused = false; });
      host.addEventListener('mouseenter', function () { adPaused = true; });
      host.addEventListener('mouseleave', function () { adPaused = false; });
      host.addEventListener('focusin', function () { adPaused = true; });
      host.addEventListener('focusout', function () { adPaused = false; });
    }
    adIdx = 0; show(0); startAuto(list.length);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        var was = adVisible; adVisible = es[0].isIntersecting;
        if (adVisible && !was) { var l2 = banners(); if (l2[adIdx]) hit(l2[adIdx].id, 'v'); }
      }, { threshold: 0.4 });
      io.observe(host);
    } else { adVisible = true; var l1 = banners(); if (l1[0]) hit(l1[0].id, 'v'); }
  }

  /* ── pop-up ad: once per ad per day, after the visitor accepted the terms, never over another window ── */
  var popEl = null, popPrev = null, popTries = 0;
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function popSeen() { try { return JSON.parse(lsGet('gq_adp') || '{}') || {}; } catch (e) { return {}; } }
  function closePop() {
    if (!popEl) return;
    popEl.remove(); popEl = null;
    document.removeEventListener('keydown', popKey, true);
    if (popPrev && popPrev.focus) { try { popPrev.focus(); } catch (e) {} }
  }
  function popKey(e) { if (e.key === 'Escape') { e.stopPropagation(); closePop(); } }
  function consented() { try { return LS.getItem('gq_consent') === TERMS_VER; } catch (e) { return true; } }
  function anyWindowOpen() {
    return !!document.querySelector('.modal-ov:not(.hidden), #consentBanner:not(.hidden), #loader:not(.gone)');
  }
  function tryPopup() {
    if (popEl || !ADS) return;
    var seen = popSeen(), day = today();
    var a = ADS.filter(function (x) { return x.place === 'popup' && seen[x.id] !== day; })[0];
    if (!a) return;
    if (!consented() || anyWindowOpen()) {
      if (++popTries < 25) setTimeout(tryPopup, 3000);
      return;
    }
    seen[a.id] = day;
    /* keep the record small: forget ads that are no longer in the list */
    var keep = {}; ADS.forEach(function (x) { if (seen[x.id]) keep[x.id] = seen[x.id]; });
    lsSet('gq_adp', JSON.stringify(keep));
    popPrev = document.activeElement;
    var ov = el('div', 'ad-pop-ov'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', L('ad_label'));
    var box = el('div', 'ad-pop');
    var x = el('button', 'ad-pop-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', L('ad_close'));
    x.addEventListener('click', closePop);
    box.appendChild(slide(a, true));
    box.appendChild(x);
    var no = el('button', 'ad-pop-no', L('ad_no')); no.type = 'button'; no.addEventListener('click', closePop);
    box.appendChild(no);
    ov.appendChild(box);
    ov.addEventListener('click', function (e) { if (e.target === ov) closePop(); });
    document.body.appendChild(ov); popEl = ov;
    document.addEventListener('keydown', popKey, true);
    hit(a.id, 'v');
    try { x.focus(); } catch (e) {}
  }

  function loadAds() {
    getJSON('/ads').then(function (d) {
      if (!d || d.ok !== true || !Array.isArray(d.ads)) return;
      ADS = d.ads.filter(function (a) { return a && /^[a-z0-9][a-z0-9_-]{0,23}$/.test(a.id || '') && /^#[0-9a-fA-F]{6}$/.test(a.c1 || '') && /^#[0-9a-fA-F]{6}$/.test(a.c2 || ''); });
      adsLang = en() ? 'en' : 'ar';
      renderBanner();
      setTimeout(tryPopup, 4000);
    }).catch(function () {});
  }

  /* footer link */
  function footLink() {
    var ul = document.querySelector('.f-col ul'); if (!ul) return;
    var a = $('fReviews');
    if (!a) {
      var li = el('li'); a = el('a'); a.id = 'fReviews'; a.style.cursor = 'pointer';
      a.addEventListener('click', function () {
        try { goPage('home'); } catch (e) {}
        setTimeout(function () { var s = rvSection(); if (s) s.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }); }, 80);
      });
      li.appendChild(a); ul.appendChild(li);
    }
    a.textContent = L('rv_foot');
  }

  /* called by renderHome (script.js): re-draw what depends on the language, never reload anything needlessly */
  window.renderSocial = function () {
    footLink();
    var lang = en() ? 'en' : 'ar';
    if ((rvState === 'ok' || rvState === 'fail') && rvBuiltLang !== lang) renderReviews();
    if (ADS && adsLang !== lang) { adsLang = lang; renderBanner(); }
  };

  window.addEventListener('DOMContentLoaded', function () {
    footLink();
    loadAds();
    loadReviews();
  });
})();
