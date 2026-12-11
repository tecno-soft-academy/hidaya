/* عدّاد فتحات وتثبيت تطبيق هداية.
   - لا كوكيز، ولا معرّفات، ولا بيانات شخصية.
   - ما بيعطّلش الرسم: بيشتغل بعد ما الصفحة تظهر، وأي فشل بيتم في صمت.
   الخدمة: abacus.jasoncameron.dev (مجانية، بدون تسجيل، CORS مفتوح). */
(function () {
  var API = 'https://abacus.jasoncameron.dev/hit/';
  var NS = 'hidaya-pwa';

  function day() {
    var d = new Date();
    var m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
  }

  function ping(key) {
    try {
      fetch(API + NS + '/' + key, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        keepalive: true
      })['catch'](function () {});
    } catch (e) {}
  }

  /* ---- فتحات: مرة واحدة لكل زيارة (مش مع كل إعادة تحميل) ---- */
  function countOpen() {
    var counted = false;
    try { counted = sessionStorage.getItem('hidaya.c.open') === '1'; } catch (e) {}
    if (counted) return;
    try { sessionStorage.setItem('hidaya.c.open', '1'); } catch (e) {}
    ping('opens');
    ping('opens-' + day());
  }

  /* ---- تثبيت: مرة واحدة لكل جهاز، بس عند التثبيت الحقيقي ---- */
  function countInstall() {
    var done = false;
    try { done = localStorage.getItem('hidaya.c.installed') === '1'; } catch (e) {}
    if (done) return;
    try { localStorage.setItem('hidaya.c.installed', '1'); } catch (e) {}
    ping('installs');
    ping('installs-' + day());
  }

  try { window.addEventListener('appinstalled', countInstall); } catch (e) {}

  function start() {
    try { countOpen(); } catch (e) {}
    try {
      var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        window.navigator.standalone === true;
      if (standalone) countInstall();
    } catch (e) {}
  }

  /* ما بنلمسش أول رسم للصفحة: بنأجّل الطلبات شوية */
  if ('requestIdleCallback' in window) {
    try { requestIdleCallback(start, { timeout: 2500 }); } catch (e) { setTimeout(start, 1200); }
  } else {
    setTimeout(start, 1200);
  }
})();
