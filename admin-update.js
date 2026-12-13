/* Glitch Q — admin: «a newer version of the panel is available».
   The panel is a static site: a tab (or the installed app) that stays open keeps running the code it loaded, and the browser may also keep
   files for ~10 minutes. After a release the owner could therefore be looking at the OLD panel without knowing it.
   This asks the server, without downloading anything big (HEAD, no cache), whether the files this page is running have changed since it loaded,
   and if so shows one bar with an «update now» button. It never reloads by itself (a half-written form would be lost). Nothing here touches data. */
(function () {
  'use strict';
  var base = {}, urls = [], lastCheck = 0, snoozeUntil = 0, timer = null;
  function sameOrigin(u) { try { return new URL(u, location.href).origin === location.origin; } catch (e) { return false; } }
  function list() {
    var out = [location.pathname];
    document.querySelectorAll('script[src],link[rel="stylesheet"][href]').forEach(function (n) {
      var u = n.getAttribute('src') || n.getAttribute('href');
      if (u && sameOrigin(u)) out.push(new URL(u, location.href).pathname);
    });
    return out.filter(function (u, i) { return out.indexOf(u) === i; });
  }
  function sig(r) { return r.headers.get('etag') || r.headers.get('last-modified') || ''; }
  async function fresh(u) { try { var r = await fetch(u, { method: 'HEAD', cache: 'no-store' }); return r.ok ? sig(r) : ''; } catch (e) { return ''; } }
  async function loaded(u) { try { var r = await fetch(u); return r.ok ? sig(r) : ''; } catch (e) { return ''; } }   /* the copy this page was started with (the browser's cached copy, headers included) */

  function bar() {
    if (document.getElementById('updBar')) return;
    var b = document.createElement('div'); b.id = 'updBar'; b.setAttribute('role', 'status');
    var t = document.createElement('span'); t.textContent = 'يتوفّر تحديث جديد للوحة التحكم — الشكل الذي تراه قد يكون قديماً.'; b.appendChild(t);
    var go = document.createElement('button'); go.type = 'button'; go.textContent = 'حدّث الآن';
    go.addEventListener('click', async function () {
      go.disabled = true; go.textContent = 'جارٍ التحديث…';
      await Promise.all(urls.map(function (u) { return fetch(u, { cache: 'reload' }).catch(function () {}); }));   /* refreshes the browser's stored copies, then the page starts from the new files */
      location.reload();
    });
    b.appendChild(go);
    var x = document.createElement('button'); x.type = 'button'; x.className = 'upd-x'; x.textContent = '✕'; x.setAttribute('aria-label', 'لاحقاً'); x.title = 'لاحقاً';
    x.addEventListener('click', function () { b.remove(); snoozeUntil = Date.now() + 10 * 60000; });
    b.appendChild(x);
    document.body.appendChild(b);
  }
  async function check() {
    if (!urls.length || Date.now() < snoozeUntil) return false;
    lastCheck = Date.now();
    var res = await Promise.all(urls.map(fresh));
    var changed = urls.some(function (u, i) { return base[u] && res[i] && base[u] !== res[i]; });
    if (changed) bar();
    return changed;
  }
  async function start() {
    urls = list();
    var res = await Promise.all(urls.map(loaded));
    urls.forEach(function (u, i) { base[u] = res[i]; });
    await check();                                                     /* right away: catches a page that was started from old cached files */
    timer = setInterval(function () { if (!document.hidden) check(); }, 180000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - lastCheck > 30000) check(); });
  }
  window.gqUpdateCheck = check;
  if (document.readyState === 'complete') setTimeout(start, 1500); else window.addEventListener('load', function () { setTimeout(start, 1500); });
})();
