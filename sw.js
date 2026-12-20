/* Service worker: كاش كامل للتطبيق، والصوت من الشبكة فقط. */
var V = 'hidaya-v41';
var ASSETS = [
  './', './index.html', './app.css', './app.js', './counter.js', './stats.html', './manifest.webmanifest',
  './data/quran-meta.js', './data/quran-text.js', './data/hadith.js', './data/duas.js', './data/adhkar.js', './data/mushaf.js', './data/markers.js', './data/prayer.js', './data/push-config.js', './audio/adhan.mp3',
  './fonts/uthmanic-hafs.woff2', './fonts/amiri-quran.woff2', './fonts/noto-sans-arabic.woff2',
  './fonts/cairo-arabic.woff2', './fonts/cairo-latin.woff2',
  './icons/2-hidaya7-192.png', './icons/1-hidaya7-512.png', './icons/3-hidaya7-maskable-512.png', './icons/4-hidaya7-apple-touch-icon.png', './icons/5-hidaya7-favicon-48.png', './icons/6-hidaya7-favicon-32.png'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    return Promise.all(ASSETS.map(function (u) {
      return fetch(new Request(u, { cache: 'reload' })).then(function (r) {
        if (!r || !r.ok) throw new Error('asset ' + u);
        return c.put(u, r);
      });
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    /* نمسح كاشات نسخ «هداية» القديمة فقط (hidaya-v*).
       ولا نلمس nur-offline (تحميل المستخدم للأوفلاين) ولا أي bucket مش بتاعنا. */
    return Promise.all(keys.filter(function (k) { return /^hidaya-v\d+$/.test(k) && k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
var SCOPE = self.registration.scope;
var SHELL = ['./', './index.html', './app.js', './counter.js', './stats.html', './app.css', './sw.js', './manifest.webmanifest'].map(function (x) { return new URL(x, SCOPE).pathname; });
var SHELL_ROOT = new URL('./', SCOPE).pathname;
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return; /* الصوت وغيره: شبكة فقط */
  /* أي وسائط أو طلب Range: سيب المتصفح يتعامل معاه على طول (الصوت) */
  if (url.pathname.indexOf('/audio/adhan') >= 0) {
    /* الأذان محفوظ مع التطبيق: يتشغّل حتى من غير إنترنت */
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (r) { return r || fetch(req); }));
    return;
  }
  if (req.destination === 'audio' || req.destination === 'video' || req.headers.get('range')) return;
  if (SHELL.indexOf(url.pathname) >= 0 || url.pathname === SHELL_ROOT || url.pathname === SHELL_ROOT.replace(/\/$/, '')) {
    /* ملفات التطبيق: الشبكة أولًا حتى لا تبقى نسخة قديمة، والكاش عند انقطاع الشبكة */
    e.respondWith(fetch(new Request(req, { cache: 'reload' })).then(function (res) {
      var copy = res.clone();
      caches.open(V).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        return hit || caches.match('./index.html');
      });
    }));
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(V).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () {
        if (req.mode === 'navigate') return caches.match('./index.html');
        throw new Error('offline');
      });
    })
  );
});

/* ---------- إشعار الأذان والتطبيق مقفول (Web Push) ----------
   البوش بييجي من GitHub Actions في ميعاد الصلاة، والـ service worker بيعرض الإشعار
   حتى لو التطبيق مقفول. الضغط على الإشعار بيفتح التطبيق على شاشة المواقيت. */
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'حان وقت الصلاة', body: e.data ? e.data.text() : '' }; }
  var key = d.key || 'adhan';
  var opts = {
    body: d.body || '',
    icon: './icons/2-hidaya7-192.png',
    badge: './icons/6-hidaya7-favicon-32.png',
    dir: 'rtl', lang: 'ar',
    tag: 'pt-' + key,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [400, 200, 400, 200, 600],
    data: {
      url: d.url || new URL('#/prayer', self.registration.scope).href,
      key: key, ts: d.ts || Date.now(), sent_at: d.sent_at || '', test: !!d.test
    }
  };
  e.waitUntil(self.registration.showNotification(d.title || 'حان وقت الصلاة', opts).then(function () {
    return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  }).then(function (list) {
    list.forEach(function (c) {
      try { c.postMessage({ type: 'adhan-push', payload: d, received_at: Date.now() }); } catch (err) {}
    });
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var data = e.notification.data || {};
  var url = data.url || new URL('#/prayer', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.url.indexOf(self.registration.scope) === 0) {
        try { c.postMessage({ type: 'adhan-open' }); } catch (err) {}
        return c.focus();
      }
    }
    return self.clients.openWindow(url);
  }));
});
/* لو المتصفح جدّد الاشتراك لوحده (نادر)، بنحاول نجدده بالمفتاح القديم ونبلّغ الصفحة */
self.addEventListener('pushsubscriptionchange', function (e) {
  e.waitUntil(self.registration.pushManager.getSubscription().then(function (sub) {
    if (sub) return sub;
    var opts = { userVisibleOnly: true };
    if (e.oldSubscription && e.oldSubscription.options && e.oldSubscription.options.applicationServerKey) {
      opts.applicationServerKey = e.oldSubscription.options.applicationServerKey;
    }
    return self.registration.pushManager.subscribe(opts);
  }).then(function (sub) {
    return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      list.forEach(function (c) {
        try { c.postMessage({ type: 'push-changed', sub: sub.toJSON ? sub.toJSON() : null }); } catch (err) {}
      });
    });
  })['catch'](function () {}));
});
