/* القرآن الكريم — تطبيق ويب/PWA. كل البيانات محلية، لا سيرفر. */
(function () {
'use strict';

var M = window.QURAN_META, T = window.QURAN_TEXT;
var HAD = window.HADITH || [], DUA = window.DUAS || [], ADK = window.ADHKAR || { meta: {}, items: [] };
var AR = '٠١٢٣٤٥٦٧٨٩';
function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
function $(sel, root) { return (root || document).querySelector(sel); }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function pad3(n) { return ('00' + n).slice(-3); }
var APP_URL = 'https://tecno-soft-academy.github.io/hidaya/';
var APP_VER = 'hidaya-v44';
function arDigits(s) { return String(s).replace(/[0-9]+/g, function (m) { return ar(m); }); }

/* متى كانت آخر قراءة */
function agoAr(ts) {
  if (!ts) return '';
  var d = Math.max(0, Date.now() - ts), m = Math.floor(d / 60000);
  function u(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return few.replace('%', ar(n));
    return many.replace('%', ar(n));
  }
  if (m < 1) return 'الآن';
  if (m < 60) return 'منذ ' + u(m, 'دقيقة', 'دقيقتين', '% دقائق', '% دقيقة');
  var h = Math.floor(m / 60);
  if (h < 24) return 'منذ ' + u(h, 'ساعة', 'ساعتين', '% ساعات', '% ساعة');
  var dd = Math.floor(h / 24);
  if (dd < 30) return 'منذ ' + u(dd, 'يوم', 'يومين', '% أيام', '% يومًا');
  var mo = Math.floor(dd / 30);
  if (mo < 12) return 'منذ ' + u(mo, 'شهر', 'شهرين', '% أشهر', '% شهرًا');
  return 'منذ ' + u(Math.floor(mo / 12), 'سنة', 'سنتين', '% سنوات', '% سنة');
}

/* تاريخ ووقت العلامة بالعربي */
var AR_DAYS = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
var AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function mkDate(ts) {
  if (!ts) return '';
  var d = new Date(ts);
  var h = d.getHours(), mi = d.getMinutes(), suf = h < 12 ? 'ص' : 'م';
  h = h % 12; if (h === 0) h = 12;
  return AR_DAYS[d.getDay()] + ' ' + ar(d.getDate()) + ' ' + AR_MONTHS[d.getMonth()]
    + ' · ' + ar(h) + ':' + ar(('0' + mi).slice(-2)) + ' ' + suf;
}

/* ---------- التخزين المحلي ---------- */
var LS = {
  get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
};

var S = {
  theme: LS.get('q.theme', 'auto'),
  fs: LS.get('q.fs', 28),
  last: LS.get('q.last', null),
  marks: LS.get('q.marks', []),
  reciter: LS.get('q.reciter', 'alafasy'),
  tfs: LS.get('q.tfs', 16),
  tab: LS.get('q.tab', 'suras')
};

/* ---------- كتب التفسير ---------- */
var TAFSIRS = [
  { id: 16, name: 'التفسير الميسر', short: 'الميسر', author: 'مجمع الملك فهد لطباعة المصحف الشريف' },
  { id: 14, name: 'تفسير ابن كثير', short: 'ابن كثير', author: 'إسماعيل بن عمر ابن كثير' },
  { id: 91, name: 'تفسير السعدي', short: 'السعدي', author: 'عبد الرحمن بن ناصر السعدي' }
];
function tafsirById(id) { for (var i = 0; i < TAFSIRS.length; i++) if (TAFSIRS[i].id === id) return TAFSIRS[i]; return TAFSIRS[0]; }
function tafsirSel() { return tafsirById(parseInt(S.tfs, 10) || 16); }

/* ---------- القراء ---------- */
var RECITERS = [
  { id: 'alafasy', name: 'مشاري العفاسي', dir: 'Alafasy_128kbps' },
  { id: 'basit', name: 'عبد الباسط عبد الصمد', dir: 'Abdul_Basit_Murattal_192kbps' },
  { id: 'minshawi', name: 'محمد صديق المنشاوي', dir: 'Minshawy_Murattal_128kbps' },
  { id: 'husary', name: 'محمود خليل الحصري', dir: 'Husary_128kbps' }
];
function reciter() { for (var i = 0; i < RECITERS.length; i++) if (RECITERS[i].id === S.reciter) return RECITERS[i]; return RECITERS[0]; }
var CDN_DIR = { alafasy: 'ar.alafasy', basit: 'ar.abdulbasitmurattal', minshawi: 'ar.minshawi', husary: 'ar.husary' };
var CDN_BIT = { alafasy: '128', basit: '192', minshawi: '128', husary: '128' };
function audioUrl(s, a) {
  var r = reciter();
  return 'https://cdn.islamic.network/quran/audio/' + (CDN_BIT[r.id] || '128') + '/' + (CDN_DIR[r.id] || CDN_DIR.alafasy)
    + '/' + (flatIndex(s, a) + 1) + '.mp3';
}
function audioUrl2(s, a) {
  return 'https://everyayah.com/data/' + reciter().dir + '/' + pad3(s) + pad3(a) + '.mp3';
}

/* ---------- فهارس ---------- */
var STARTS = M.suras.map(function (s) { return s.start; });
var JUZ = M.juz.map(function (j) { return { n: j[0], fi: j[1] }; });
var PAGES = M.pages.map(function (p) { return { n: p[0], fi: p[1] }; });
function bsearch(arr, fi, key) {
  var lo = 0, hi = arr.length - 1, best = 0;
  while (lo <= hi) { var mid = (lo + hi) >> 1; if (arr[mid][key] <= fi) { best = mid; lo = mid + 1; } else hi = mid - 1; }
  return arr[best];
}
function suraIndex(fi) {
  var lo = 0, hi = 113, best = 0;
  while (lo <= hi) { var mid = (lo + hi) >> 1; if (STARTS[mid] <= fi) { best = mid; lo = mid + 1; } else hi = mid - 1; }
  return best;
}
function locate(fi) { var s = suraIndex(fi); return { s: s + 1, a: fi - STARTS[s] + 1 }; }
function flatIndex(s, a) { return M.suras[s - 1].start + a - 1; }
function juzOf(fi) { return bsearch(JUZ, fi, 'fi').n; }
function pageOf(fi) { return bsearch(PAGES, fi, 'fi').n; }
function sura(n) { return M.suras[n - 1]; }
function verseText(s, a) { return T[flatIndex(s, a)]; }

/* ---------- السمة ---------- */
var mq = window.matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  var dark = S.theme === 'dark' || (S.theme === 'auto' && mq.matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  var meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.setAttribute('content', dark ? '#0b100e' : '#0f6b4f');
  document.documentElement.style.setProperty('--qfs', S.fs + 'px');
}
mq.addEventListener('change', function () { if (S.theme === 'auto') applyTheme(); });

/* ---------- تنبيه صغير ---------- */
var toastT;
function toast(msg) {
  var t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(function () { t.hidden = true; }, 2200);
}

/* ---------- نسخ / مشاركة ---------- */
function copyText(txt) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(txt).then(function () { toast('تم النسخ'); }, function () { fallbackCopy(txt); });
  }
  fallbackCopy(txt);
}
function fallbackCopy(txt) {
  var ta = document.createElement('textarea');
  ta.value = txt; ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); toast('تم النسخ'); } catch (e) { toast('تعذّر النسخ'); }
  document.body.removeChild(ta);
}
function shareText(txt) {
  if (navigator.share) return navigator.share({ text: txt }).catch(function () {});
  copyText(txt);
}

/* ---------- المشغل ---------- */
var player = { el: new Audio(), s: null, a: null, playing: false, active: false };
player.el.preload = 'auto';
player.el.setAttribute('playsinline', '');
player.el.setAttribute('webkit-playsinline', '');
player.el.setAttribute('aria-hidden', 'true');
player.el.style.cssText = 'position:fixed;left:-9999px;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none';
try { (document.body || document.documentElement).appendChild(player.el); } catch (e) {}
player.el.addEventListener('timeupdate', paintPlayer);
player.el.addEventListener('loadedmetadata', paintPlayer);
player.el.addEventListener('play', function () { player.playing = true; paintPlayer(); });
player.el.addEventListener('pause', function () { player.playing = false; paintPlayer(); });
player.el.addEventListener('ended', function () { if (player.playing) nextAyah(); });
player.el.addEventListener('error', function () {
  diagPush('error', diagErr());
  if (player.active) tryFallback();
});
['play', 'playing', 'pause', 'stalled', 'waiting', 'canplay', 'loadedmetadata', 'error'].forEach(function (ev) {
  player.el.addEventListener(ev, function () { setTimeout(paintDiag, 0); });
});

var AC = window.AudioContext || window.webkitAudioContext;
var actx = null;
function unlockAudio() {
  try {
    if (!actx && AC) actx = new AC();
    if (actx && actx.state === 'suspended' && actx.resume) actx.resume();
    if (actx) {
      var b = actx.createBuffer(1, 1, 22050), src = actx.createBufferSource();
      src.buffer = b; src.connect(actx.destination); src.start(0);
    }
  } catch (e) {}
  return actx;
}
function beepTest() {
  unlockAudio();
  if (!actx) { toast('المتصفح مش بيدعم Web Audio'); return; }
  try {
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine'; o.frequency.value = 660; g.gain.value = 0.09;
    o.connect(g); g.connect(actx.destination);
    o.start(); o.stop(actx.currentTime + 0.9);
    diagPush('beep', 'ctx ' + actx.state);
    toast('نغمة تجريبية — سمعتها؟');
  } catch (e) { diagPush('beep-fail', String(e.name || e)); }
}
document.addEventListener('pointerdown', function once() {
  unlockAudio();
  document.removeEventListener('pointerdown', once);
}, { passive: true });

function playAyah(s, a, autoplay) {
  unlockAudio();
  player.s = s; player.a = a; player.active = true;
  player.tried2 = false;
  player.el.muted = false;
  try { player.el.volume = 1; } catch (e) {}
  player.el.src = audioUrl(s, a);
  player.el.load();
  diagPush('play', shortUrl(audioUrl(s, a)));
  if (autoplay !== false) {
    var pr = player.el.play();
    if (pr && pr.catch) pr.catch(function (err) {
      player.playing = false; paintPlayer();
      diagPush('playfail', (err && err.name) || 'unknown');
      if (!err || err.name !== 'NotAllowedError') { tryFallback(); }
    });
  }
  watchSound();
  highlightVerse(s, a, true);
  paintPlayer();
}
var soundTimer = null;
function watchSound() {
  clearTimeout(soundTimer);
  soundTimer = setTimeout(function () {
    if (!player.active) return;
    if (player.el.paused) return;
    if (player.el.currentTime > 0.05) return;
    tryFallback();
  }, 2600);
}
function tryFallback() {
  if (!player.active) return;
  if (!player.tried2) {
    player.tried2 = true;
    player.el.src = audioUrl2(player.s, player.a);
    player.el.load();
    diagPush('fallback', shortUrl(audioUrl2(player.s, player.a)));
    var pr = player.el.play();
    if (pr && pr.catch) pr.catch(function () { audioFailed(); });
    watchSound();
    return;
  }
  audioFailed();
}
function audioFailed() {
  diagPush('failed', 'both sources');
  toast('الصوت مش راضي يشتغل — جرّب قارئًا آخر من الإعدادات');
  stopAudio(true);
}

/* ---------- تشخيص الصوت (يظهر في الإعدادات فقط) ---------- */
var diagLog = [], diagT0 = Date.now();
function shortUrl(u) {
  if (!u) return '—';
  try { var x = new URL(u); return x.host + '/' + x.pathname.split('/').pop(); }
  catch (e) { return String(u).slice(0, 60); }
}
var diagLast = '';
function diagPush(tag, msg) {
  var body = tag + (msg ? ' ' + msg : '');
  if (body === diagLast) return;
  diagLast = body;
  diagLog.push('+' + ((Date.now() - diagT0) / 1000).toFixed(1) + 's ' + body);
  if (diagLog.length > 5) diagLog.shift();
  setTimeout(paintDiag, 0);
}
function diagSrc() {
  var el = player.el, src = el.currentSrc || el.src || '';
  return src ? shortUrl(src) : '—';
}
function diagErr() {
  var e = player.el.error;
  if (!e) return 'none';
  var names = { 1: 'aborted', 2: 'network', 3: 'decode', 4: 'src-not-supported' };
  var m = String(e.message || '').replace(/\s+/g, ' ').trim();
  return e.code + ' ' + (names[e.code] || '') + (m ? ' · ' + m.slice(0, 64) : '');
}
function diagMode() {
  var ua = navigator.userAgent, os = '?', br = '?', m;
  m = ua.match(/Android\s([\d.]+)/);
  if (m) os = 'Android ' + m[1].split('.')[0];
  else if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS';
  else if (/Windows/.test(ua)) os = 'Windows';
  else if (/Mac OS X/.test(ua)) os = 'macOS';
  else if (/Linux/.test(ua)) os = 'Linux';
  else os = (navigator.platform || 'unknown');
  m = ua.match(/Chrome\/(\d+)/);
  if (m) br = 'Chrome ' + m[1];
  else { m = ua.match(/Version\/(\d+)[\d.]*\s+(?:Mobile\/\S+\s+)?Safari/); if (m) br = 'Safari ' + m[1]; }
  var sa = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  var swc = (navigator.serviceWorker && navigator.serviceWorker.controller) ? 'sw ctrl' : 'sw none';
  return (sa ? 'standalone' : 'browser') + ' · ' + os + ' · ' + br + ' · ' + swc;
}
function noSoundHelp() {
  var andr = /Android/i.test(navigator.userAgent || '');
  openSheet('<div class="sheet-grip"></div><div class="sheet-title">مش سامع صوت؟</div>'
    + '<div class="set-s" style="padding:0 2px 10px">لو التشخيص بيقول paused no وready 4 ومفيش صوت، جرّب بالترتيب:</div>'
    + '<div class="set-s" style="padding:0 2px 10px">١. من قائمة كروم (⋮) ← إعدادات الموقع ← الصوت ← السماح. كروم بيسكّت الموقع من غير ما يقول، والتشخيص بيفضل سليم.</div>'
    + '<div class="set-s" style="padding:0 2px 10px">٢. اتأكد إن صوت الوسائط مرفوع، ومفيش سماعة بلوتوث متوصلة، ومش في وضع الصامت.</div>'
    + '<div class="set-s" style="padding:0 2px 10px">٣. لو لسه: افتح الصفحة في كروم من الزرار تحت، أو امسح التطبيق وثبّته من جديد.</div>'
    + (andr ? '<a class="sheet-act" id="nsh-chrome" href="' + chromeIntent() + '">افتح في كروم</a>' : '')
    + '<button class="sheet-act" id="nsh-close">تم</button>');
  var c1 = document.getElementById('nsh-close');
  if (c1) c1.addEventListener('click', closeSheet);
  var c2 = document.getElementById('nsh-chrome');
  if (c2) c2.addEventListener('click', function (e) {
    e.preventDefault();
    try { location.href = c2.getAttribute('href'); } catch (err) {}
  });
}
function diagRows() {
  var el = player.el;
  return [
    ['المصدر', diagSrc()],
    ['الحالة', 'ready ' + el.readyState + ' · net ' + el.networkState],
    ['المشغّل', 'paused ' + (el.paused ? 'yes' : 'no') + ' · muted ' + (el.muted ? 'yes' : 'no')
      + ' · vol ' + (el.volume || 0).toFixed(1)],
    ['الخطأ', diagErr()],
    ['المحرك', 'in-dom ' + (player.el.isConnected ? 'yes' : 'no') + ' · ctx ' + (actx ? actx.state : 'none')],
    ['الوضع', diagMode()],
    ['الأحداث', diagLog.slice(-3).join(' · ') || '—']
  ];
}
function paintDiag() {
  var box = document.getElementById('diag');
  if (!box) return;
  box.innerHTML = diagRows().map(function (r) {
    return '<div class="diag-l"><span class="diag-k">' + r[0]
      + '</span><code class="diag-v" dir="ltr">' + esc(r[1]) + '</code></div>';
  }).join('');
}
function nextAyah() {
  if (!player.s) return;
  var max = sura(player.s).ayas;
  if (player.a < max) playAyah(player.s, player.a + 1, true);
  else { stopAudio(); }
}
function prevAyah() {
  if (!player.s || player.a <= 1) return;
  playAyah(player.s, player.a - 1, true);
}
function toggleAudio() {
  if (!player.active) {
    var cur = currentVerse() || { s: 1, a: 1 };
    playAyah(cur.s, cur.a, true); return;
  }
  if (player.el.paused) { player.el.play().catch(function () {}); player.playing = true; }
  else { player.el.pause(); player.playing = false; }
  paintPlayer();
}
function stopAudio(silent) {
  player.el.pause();
  player.el.removeAttribute('src');
  player.el.load();
  player.playing = false; player.active = false; player.s = null; player.a = null;
  paintPlayer();
  var on = document.querySelector('.v.on'); if (on) on.classList.remove('on');
  if (!silent) toast('تم إيقاف التلاوة');
}

function paintPlayer() {
  var bar = $('#player');
  if (!bar) return;
  if (!player.active) { bar.hidden = true; document.body.classList.remove('has-player'); return; }
  bar.hidden = false; document.body.classList.add('has-player');
  var t = player.el.currentTime || 0, d = player.el.duration || 0;
  var pct = d ? Math.min(100, (t / d) * 100) : 0;
  $('#pl-name').textContent = sura(player.s).name + ' · آية ' + ar(player.a);
  $('#pl-rec').textContent = reciter().name;
  $('#pl-bar i').style.width = pct + '%';
  $('#pl-toggle').innerHTML = player.playing ? ICON.pause : ICON.play;
  $('#pl-toggle').setAttribute('aria-label', player.playing ? 'إيقاف مؤقت' : 'تشغيل');
}

function highlightVerse(s, a, scroll) {
  var prev = document.querySelector('.v.on');
  if (prev) prev.classList.remove('on');
  var cur = document.getElementById('a' + a);
  if (cur && location.hash.indexOf('#/s/' + s) === 0) {
    cur.classList.add('on');
    if (scroll) {
      var r = cur.getBoundingClientRect();
      if (r.top < 90 || r.bottom > window.innerHeight - 80) {
        window.scrollTo({ top: window.scrollY + r.top - 120, behavior: 'smooth' });
      }
    }
  }
}
function currentVerse() {
  var on = document.querySelector('.v.on');
  if (on && player.s) return { s: player.s, a: +on.dataset.a };
  return null;
}

/* ---------- أيقونات ---------- */
var ICON = {
  grid: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M12 6.5S10 4.5 6.5 4.5H4v13h2.5C10 17.5 12 19.5 12 19.5s2-2 5.5-2H20v-13h-2.5C14 4.5 12 6.5 12 6.5z"/><path d="M12 6.5v13"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6L4.5 11l5.6-1.9z"/></svg>',
  mark: '<svg viewBox="0 0 24 24"><path d="M6.5 4.5h11v15l-5.5-3.6-5.5 3.6z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 7.5v5l3.2 1.9"/></svg>',
  sliders: '<svg viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="7" y="5" width="3.6" height="14" rx="1.2"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.2"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6.5" y="6.5" width="11" height="11" rx="2.5"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 5.5H6.5A1.5 1.5 0 005 7v8.5"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 15V4M8 7.5L12 3.5l4 4"/><path d="M5 13v5.5A1.5 1.5 0 006.5 20h11a1.5 1.5 0 001.5-1.5V13"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L20 8l-4-4L4 16z"/></svg>',
  aa: '<svg viewBox="0 0 24 24"><path d="M3 19l4.5-13L12 19M5 14.5h5"/><path d="M15 19l3-8 3 8M16 16.5h4"/></svg>',
  dua: '<svg viewBox="0 0 24 24"><circle cx="12" cy="3.7" r="1.25"/><circle cx="17.1" cy="5.9" r="1.25"/><circle cx="19.3" cy="10.5" r="1.25"/><circle cx="17.5" cy="15.3" r="1.25"/><circle cx="13.2" cy="17.3" r="1.25"/><circle cx="8.6" cy="15.7" r="1.25"/><circle cx="6" cy="11.2" r="1.25"/><circle cx="7.5" cy="6.4" r="1.25"/><path d="M11.4 18.4v2.2"/><circle cx="12" cy="21.8" r="1.35"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.1"/><path d="M19.1 14.4a1.7 1.7 0 00.34 1.87l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.7 1.7 0 00-1.87-.34 1.7 1.7 0 00-1.03 1.56V20a2 2 0 11-4 0v-.11a1.7 1.7 0 00-1.11-1.56 1.7 1.7 0 00-1.87.34l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.7 1.7 0 00.34-1.87 1.7 1.7 0 00-1.56-1.03H4a2 2 0 110-4h.11a1.7 1.7 0 001.56-1.11 1.7 1.7 0 00-.34-1.87l-.06-.06a2 2 0 112.83-2.83l.06.06a1.7 1.7 0 001.87.34H10a1.7 1.7 0 001.03-1.56V4a2 2 0 114 0v.11a1.7 1.7 0 001.03 1.56 1.7 1.7 0 001.87-.34l.06-.06a2 2 0 112.83 2.83l-.06.06a1.7 1.7 0 00-.34 1.87V10a1.7 1.7 0 001.56 1.03H20a2 2 0 110 4h-.11a1.7 1.7 0 00-1.56 1.03z"/></svg>',
  compass: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6"/><path d="M15.3 8.7l-2 4.6-4.6 2 2-4.6z"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M6.4 10a5.6 5.6 0 0 1 11.2 0c0 4.2 1.6 5.8 1.6 5.8H4.8S6.4 14.2 6.4 10z"/><path d="M10 18.6a2 2 0 0 0 4 0"/></svg>',
  ptime: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6"/><path d="M12 7.2V12l3.2 2"/></svg>'
};

/* ---------- ورقة سفلية ---------- */
function openSheet(html) {
  var sh = $('#sheet');
  sh.innerHTML = '<div class="sheet-bg"></div><div class="sheet-body">' + html + '</div>';
  sh.hidden = false;
  var bg = $('.sheet-bg', sh);
  bg.addEventListener('click', closeSheet);
}
function closeSheet() { var sh = $('#sheet'); sh.hidden = true; sh.innerHTML = ''; }
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

/* ---------- الشريط السفلي ---------- */
var NAV = [
  { href: '#/', label: 'المصحف', icon: ICON.grid, match: ['home'] },
  { href: '#/hadith', label: 'أحاديث', icon: ICON.book, match: ['hadith'] },
  { href: '#/duas', label: 'أدعية', icon: ICON.dua, match: ['duas'] },
  { href: '#/adhkar', label: 'أذكار', icon: ICON.sun, match: ['adhkar'] },
  { href: '#/prayer', label: 'المواقيت', icon: ICON.ptime, match: ['prayer'] },
  { href: '#/marks', label: 'المفضلة', icon: ICON.mark, match: ['marks'] },
  { href: '#/settings', label: 'الإعدادات', icon: ICON.sliders, match: ['settings'] }
];
function renderTabbar(active) {
  var tb = $('#tabbar');
  if (!active) { tb.hidden = true; document.body.classList.add('no-tabs'); return; }
  document.body.classList.remove('no-tabs');
  tb.hidden = false;
  tb.innerHTML = NAV.map(function (n) {
    var cur = n.match.indexOf(active) >= 0 ? ' aria-current="page"' : '';
    return '<a href="' + n.href + '"' + cur + '>' + n.icon + '<span>' + n.label + '</span></a>';
  }).join('');
}

/* ---------- زر الإعدادات (ترس أحمر غامق) + الورقة السريعة ---------- */
function gearBtn() {
  return '<button class="icon-btn gear" id="gearbtn" aria-label="الإعدادات" title="الإعدادات">' + ICON.gear + '</button>';
}
function gearSheet() {
  var themeBtns = [['auto', 'تلقائي'], ['light', 'نهاري'], ['dark', 'ليلي']].map(function (t) {
    return '<button data-gtheme="' + t[0] + '" aria-pressed="' + (S.theme === t[0] ? 'true' : 'false') + '">' + t[1] + '</button>';
  }).join('');
  openSheet('<div class="sheet-grip"></div><div class="sheet-title">الإعدادات السريعة</div>'
    + '<div class="gs"><div class="gs-l"><span class="set-t">المظهر</span></div>'
    + '<div class="seg">' + themeBtns + '</div></div>'
    + '<div class="gs"><div class="gs-l"><span class="set-t">حجم خط المصحف</span>'
    + '<span class="set-s">' + ar(S.fs) + ' بكسل</span></div>'
    + '<div class="stepper"><button data-gfs="-2" aria-label="أصغر">−</button>'
    + '<button data-gfs="2" aria-label="أكبر">+</button></div></div>'
    + '<a class="sheet-act" href="#/prayer">' + ICON.ptime + ' مواقيت الصلاة</a>'
    + '<a class="sheet-act" href="#/qibla">' + ICON.compass + ' اتجاه القبلة</a>'
    + '<a class="sheet-act" href="#/settings">' + ICON.sliders + ' كل الإعدادات</a>');
  var sh = $('#sheet');
  if (!sh.dataset.wired) {
    sh.dataset.wired = '1';
    sh.addEventListener('click', function (e) {
      if (!e.target.closest) return;
      var t = e.target.closest('[data-gtheme]');
      if (t) { S.theme = t.dataset.gtheme; LS.set('q.theme', S.theme); applyTheme(); gearSheet(); return; }
      var f = e.target.closest('[data-gfs]');
      if (f) {
        S.fs = Math.max(20, Math.min(44, S.fs + parseInt(f.dataset.gfs, 10)));
        LS.set('q.fs', S.fs); applyTheme(); gearSheet(); return;
      }
      if (e.target.closest('a.sheet-act')) closeSheet();
    });
  }
}
document.addEventListener('click', function (e) {
  if (e.target && e.target.closest && e.target.closest('#gearbtn')) gearSheet();
});

/* ---------- مواقيت الصلاة والأذان ---------- */
var PR = window.PRAYER;
var PT_DEF = { lat: 30.4645, lon: 31.1848, label: 'بنها', tz: 'Africa/Cairo' };
var PT = {
  loc: LS.get('q.ploc', null),
  method: LS.get('q.pmethod', 'egas'),
  asr: LS.get('q.pasr', 'std'),
  on: LS.get('q.adhan', true),
  per: LS.get('q.adhanp', null) || { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
  fired: LS.get('q.adhanf', {}) || {},
  last: LS.get('q.adhanlast', null),
  log: [],
  arm: 0,
  audio: null,
  playing: false,
  timer: 0
};
/* سجل تشخيصي بسيط: آخر محاولات الأذان، بيتقرأ من الكونسول أو من بره */
try { window.__adhanLog = PT.log; } catch (e) {}
function ptMethod() { return PR.methodById(PT.method); }
function ptLoc() {
  var l = PT.loc;
  if (l && typeof l.lat === 'number' && typeof l.lon === 'number') return l;
  return { lat: PT_DEF.lat, lon: PT_DEF.lon, label: PT_DEF.label, tz: PT_DEF.tz, isDef: true };
}
function ptDay(off) { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate() + (off || 0)); }
function ptFor(date) {
  var L = ptLoc();
  var tz = L.tz ? PR.tzOffset(L.tz, date.getFullYear(), date.getMonth() + 1, date.getDate())
    : -date.getTimezoneOffset() / 60;
  return PR.compute({
    y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate(),
    lat: L.lat, lon: L.lon, tz: tz, method: PT.method, asr: PT.asr
  });
}
function ptToday() { return ptFor(ptDay(0)); }
function ptNext(now) {
  var t = ptToday(), n = PR.next(t, now);
  if (!n) {
    var tm = ptFor(ptDay(1));
    n = { key: 'fajr', name: PR.NAMES.fajr, ts: tm.utc.fajr, tomorrow: true };
  }
  return n;
}
function ptClock(h) { return ar(PR.hhmm(h)); }
/* الوقت بنظام ١٢ ساعة مع ص/م — من غير صفر في الأول عشان النقطة ما تتقريش كشرطة */
function ptTime12(h) {
  var mm = PR.minutes(h);
  var hh = Math.floor(mm / 60) % 24, mi = mm % 60;
  var suf = hh < 12 ? 'ص' : 'م';
  var h12 = hh % 12;
  if (h12 === 0) h12 = 12;
  return ar(h12) + ':' + ar(('0' + mi).slice(-2)) + '\u00a0' + suf;
}
function ptHMS(ms) {
  var s = Math.max(0, Math.floor(ms / 1000));
  var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  /* الساعة من غير صفر في الأول: «٠٩:٥٥» كانت بتتقري كأنها رقم سالب */
  return ar(h + ':' + ('0' + m).slice(-2) + ':' + ('0' + ss).slice(-2));
}
function ptDayLabel(d) {
  var today = new Date();
  var same = d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate();
  return (same ? 'اليوم ' : '') + AR_DAYS[d.getDay()] + ' ' + ar(d.getDate()) + ' ' + AR_MONTHS[d.getMonth()];
}

/* الأذان: ملف واحد ثابت داخل التطبيق */
function ptAudio() {
  if (!PT.audio) {
    try {
      PT.audio = new Audio('audio/adhan.mp3');
      PT.audio.preload = 'auto';
      PT.audio.addEventListener('ended', function () { ptStopAdhan(); });
      PT.audio.addEventListener('error', function () { ptStopAdhan(); toast('ملف الأذان مش متاح'); });
    } catch (e) { PT.audio = null; }
  }
  return PT.audio;
}
function ptBan(on) {
  var b = document.getElementById('ptban');
  if (document.body) document.body.classList.toggle('pt-playing', !!on);
  if (!on) { if (b && b.parentNode) b.parentNode.removeChild(b); return; }
  if (b) return;
  b = document.createElement('div');
  b.id = 'ptban';
  b.className = 'pt-ban';
  b.innerHTML = '<span>الأذان شغال</span><button id="ptbanstop" type="button">إيقاف</button>';
  document.body.appendChild(b);
  var s = document.getElementById('ptbanstop');
  if (s) s.addEventListener('click', function () { ptStopAdhan(); });
  /* لو سطر حقوق الأذان ظاهر تحت الشريط، نزحزح الصفحة قدّه عشان يفضل مقروء */
  setTimeout(function () {
    var cr = document.querySelector('.pt-credit'), pl = document.getElementById('ptban');
    if (!cr || !pl) return;
    var a = pl.getBoundingClientRect(), c = cr.getBoundingClientRect();
    if (c.bottom > a.top && c.top < a.bottom) window.scrollBy(0, c.bottom - a.top + 10);
  }, 60);
}
function ptStopAdhan() {
  if (PT.audio) { try { PT.audio.pause(); PT.audio.currentTime = 0; } catch (e) {} }
  PT.playing = false;
  ptBan(false);
}
function ptPlayAdhan(k) {
  var a = ptAudio();
  if (!a) { ptLog('no audio element'); toast('متصفحك ما بيدعمش تشغيل الصوت'); return; }
  try { a.currentTime = 0; } catch (e) {}
  a.volume = 1;
  var p = null;
  try { p = a.play(); } catch (e) { ptLog('play() threw ' + (e && e.name)); }
  PT.playing = true;
  ptBan(true);
  if (p && p.then) {
    p.then(function () {
      /* السطر ده هو الدليل إن play() اتنفّذت وما اترفضتش */
      ptLog('play() ok ' + (k || 'manual'));
      ptSaveLast(k, true, '');
    })['catch'](function (err) {
      PT.playing = false; ptBan(false);
      var nm = (err && err.name) || 'Error';
      ptLog('play() rejected: ' + nm);
      ptSaveLast(k, false, nm);
      toast(nm === 'NotAllowedError'
        ? 'المتصفح منع الصوت التلقائي — المس الشاشة مرة واحدة والتطبيق مفتوح'
        : 'ما قدرناش نشغّل الأذان — جرّب زرار «تجربة»');
    });
  } else {
    ptLog('play() no promise');
    ptSaveLast(k, true, '');
  }
}
/* فتح الصوت من أول لمسة، عشان الأذان يقدر يشتغل بعد كده من غير لمسة */
function ptUnlock() {
  var a = ptAudio();
  if (!a) return;
  try {
    a.muted = true;
    var p = a.play();
    if (p && p.then) p.then(function () { a.pause(); a.currentTime = 0; a.muted = false; })['catch'](function () { a.muted = false; });
    else { a.pause(); a.muted = false; }
  } catch (e) {}
  document.removeEventListener('pointerdown', ptUnlock, true);
  document.removeEventListener('keydown', ptUnlock, true);
}
document.addEventListener('pointerdown', ptUnlock, true);
document.addEventListener('keydown', ptUnlock, true);
document.addEventListener('pointerdown', ptAutoPush, true);
document.addEventListener('keydown', ptAutoPush, true);
window.addEventListener('load', function () { setTimeout(ptAutoPush, 4000); });

function ptNotify(k) {
  var name = PR.NAMES[k];
  var body = 'حان الآن وقت صلاة ' + name + ' · ' + ptTime12(ptToday().hours[k]) + ' حسب توقيت ' + ptLoc().label + '.';
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then(function (reg) {
        if (reg && reg.showNotification) {
          reg.showNotification('حان وقت ' + name, {
            body: body, icon: 'icons/2-hidaya7-192.png', badge: 'icons/6-hidaya7-favicon-32.png',
            tag: 'pt-' + k, dir: 'rtl', lang: 'ar'
          });
        }
      })['catch'](function () {});
    } else {
      new Notification('حان وقت ' + name, { body: body, icon: 'icons/2-hidaya7-192.png' });
    }
  } catch (e) {}
}
function ptNotifyState() {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}
function ptAskNotify() {
  if (!('Notification' in window)) { toast('المتصفح ما بيدعمش التنبيهات'); return; }
  Notification.requestPermission().then(function (r) {
    toast(r === 'granted' ? 'تم تفعيل تنبيهات الأذان' : 'التنبيهات مرفوضة من المتصفح');
    if (location.hash.indexOf('settings') >= 0) renderSettings(document.getElementById('app'));
  })['catch'](function () {});
}

/* ---------- جدولة الأذان التلقائي ----------
   المشكلة قبل كده: المؤقّت كان بيدوّر كل ٢٠ ثانية على صلاة دخل وقتها في آخر دقيقتين
   بالظبط. لو الموبايل نام أو الصفحة اتخنقت شوية، الفحص بيفوت الميعاد وخلاص — مفيش أذان.
   دلوقتي: مؤقّت متحسوب على ثانية الصلاة الجاية، بيتعاد ضبطه مع كل فحص، والفحص
   بيمسك اللي فات في آخر PT_GRACE. وكل ده شغال من أول ما التطبيق يفتح على أي شاشة. */
var PT_GRACE = 5 * 60 * 1000;
function ptLog(msg) {
  PT.log.push({ at: Date.now(), msg: msg });
  if (PT.log.length > 50) PT.log.shift();
  try { console.log('[adhan] ' + msg); } catch (e) {}
}
function ptSaveLast(k, ok, err) {
  if (!k) return;
  PT.last = { k: k, at: Date.now(), ok: !!ok, err: err || '' };
  LS.set('q.adhanlast', PT.last);
  var el = document.getElementById('ptlast');
  if (el) el.textContent = 'آخر أذان تلقائي: ' + ptLastText();
}
function ptLastText() {
  var l = PT.last;
  if (!l || !l.at) return 'لسه ما اشتغلش';
  var d = new Date(l.at);
  var nm = PR.NAMES[l.k] || 'الصلاة';
  return nm + ' · ' + ptTime12(d.getHours() + d.getMinutes() / 60) + (l.ok ? ' — اشتغل ✓' : ' — المتصفح منع الصوت ✕');
}
function ptFire(k, why, lateMs) {
  PT.fired[k] = 1;
  LS.set('q.adhanf', PT.fired);
  ptLog('fire ' + k + ' (' + why + ')' + (lateMs > 5000 ? ' late ' + Math.round(lateMs / 1000) + 's' : ''));
  ptNotify(k);
  if (PT.on && PT.per[k] !== false) ptPlayAdhan(k);
  else ptLog('sound off for ' + k);
}
function ptArm() {
  if (PT.arm) { clearTimeout(PT.arm); PT.arm = 0; }
  var nx = ptNext(Date.now());
  var wait = Math.max(1000, Math.min(nx.ts - Date.now() + 400, 10 * 60 * 1000));
  PT.arm = setTimeout(function () { ptTick('timer'); }, wait);
}
function ptTick(why) {
  var now = Date.now(), t = ptToday();
  var dk = ptDay(0).toDateString();
  if (!PT.fired || PT.fired.d !== dk) { PT.fired = { d: dk }; LS.set('q.adhanf', PT.fired); }
  for (var i = 0; i < PR.PRAYERS.length; i++) {
    var k = PR.PRAYERS[i], ts = t.utc[k];
    if (!ts || PT.fired[k]) continue;
    if (now >= ts && now - ts <= PT_GRACE) ptFire(k, why || 'tick', now - ts);
  }
  ptArm();
  ptPaintCd();
}
function ptInit() {
  ptTick('start');
  setInterval(function () { ptTick('interval'); }, 20000);
  ['visibilitychange', 'pageshow', 'focus', 'online'].forEach(function (ev) {
    (ev === 'visibilitychange' ? document : window).addEventListener(ev, function () {
      if (ev === 'visibilitychange' && document.visibilityState !== 'visible') return;
      ptTick(ev);
    });
  });
}

/* ---------- إشعار الويب: الأذان والتطبيق مقفول ---------- */
var PUSH = { cfg: (window.HIDAYA_PUSH || null), sub: null, busy: false };
function pushOn() { return !!(PUSH.cfg && PUSH.cfg.vapid); }
function pushSupport() {
  return pushOn() && ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
}
function pushLabel() { return pushSupport() ? 'تفعيل الإشعارات' : 'المتصفح ما بيدعمش الإشعارات'; }
function pushKey() {
  var s = String(PUSH.cfg.vapid).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  var raw = atob(s), out = new Uint8Array(raw.length);
  for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}
function pushBlob(sub) {
  var L = ptLoc();
  return JSON.stringify({
    v: 1,
    sub: (sub && sub.toJSON) ? sub.toJSON() : sub,
    loc: { lat: L.lat, lon: L.lon, tz: L.tz || 'Africa/Cairo', label: L.label },
    method: PT.method, asr: PT.asr, at: new Date().toISOString()
  }, null, 2);
}
function pushShow(text) {
  var box = document.getElementById('ptpushout'), ta = document.getElementById('ptpushtxt');
  if (!box || !ta) return;
  ta.value = text;
  box.hidden = false;
  try { ta.focus(); ta.select(); } catch (e) {}
}
function ptPushEnable(quiet) {
  if (!pushSupport()) { toast('المتصفح ده ما بيدعمش إشعارات الويب'); return; }
  if (PUSH.busy) return;
  PUSH.busy = true;
  var ask = function () {
    return Notification.permission === 'default' ? Notification.requestPermission() : Promise.resolve(Notification.permission);
  };
  ask().then(function (perm) {
    if (perm !== 'granted') throw new Error('denied');
    return navigator.serviceWorker.ready;
  }).then(function (reg) {
    return reg.pushManager.getSubscription().then(function (sub) {
      if (sub) return sub;
      return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pushKey() });
    });
  }).then(function (sub) {
    PUSH.sub = sub;
    ptLog('push subscription ready');
    ptPushSync(sub);
    if (!quiet) toast('الإشعارات اتفعّلت');
  })['catch'](function (err) {
    var nm = (err && err.message) || String(err);
    ptLog('push subscribe failed: ' + nm);
    if (nm === 'denied') { if (!quiet) toast('لازم تسمح بالإشعارات من المتصفح'); }
    else if (!quiet) toast('ما قدرناش نفعّل الإشعارات — جرّب تاني');
  }).then(function () { PUSH.busy = false; });
}
/* تفعيل تلقائي: أول لمسة بعد ما التطبيق يفتح بنطلب الإذن ونسجّل، من غير زرار.
   لو عنده اشتراك خلاص ما بنسألش تاني، ولو رفض بنجرّب تاني بعدين بهدوء. */
function ptAutoPush() {
  if (PT.autoPush || !pushSupport()) return;
  var tries = LS.get('q.pushtry', 0) || 0;
  if (Notification.permission === 'denied') return;
  if (tries >= 5) return;
  PT.autoPush = 1;
  LS.set('q.pushtry', tries + 1);
  navigator.serviceWorker.ready.then(function (reg) {
    return reg.pushManager.getSubscription().then(function (sub) {
      if (sub) {
        PUSH.sub = sub;
        ptLog('push already subscribed');
        ptPushSync(sub);
        return;
      }
      ptPushEnable(true);
    });
  })['catch'](function () { PT.autoPush = 0; });
}
/* بعد التسجيل: ننسخ النص في الخلفية (احتياطي بس) من غير ما نعرضه، ونحدّث السطر */
function ptPushSync(sub) {
  var txt = pushBlob(sub);
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt)['catch'](function () {});
  } catch (e) {}
  ptPushState(true);
}
function ptPushState(subscribed) {
  var el = document.getElementById('ptpushstate');
  if (!el) return;
  if (!pushSupport()) { el.textContent = 'الإشعارات مش مدعومة في المتصفح ده'; el.className = 'pt-push-state off'; return; }
  if (Notification.permission === 'denied') { el.textContent = 'الإشعارات متوقفة من إعدادات المتصفح'; el.className = 'pt-push-state off'; return; }
  if (subscribed) { el.textContent = 'الإشعارات مفعّلة ✓'; el.className = 'pt-push-state on'; return; }
  navigator.serviceWorker.ready.then(function (reg) {
    return reg.pushManager.getSubscription();
  }).then(function (sub) {
    var e2 = document.getElementById('ptpushstate');
    if (!e2) return;
    if (sub) { e2.textContent = 'الإشعارات مفعّلة ✓'; e2.className = 'pt-push-state on'; return; }
    e2.textContent = Notification.permission === 'granted'
      ? 'الإشعارات متوقفة — المس الشاشة مرة لتفعيلها'
      : 'الإشعارات متوقفة — المس الشاشة مرة لتفعيلها';
    e2.className = 'pt-push-state off';
  })['catch'](function () {});
}
function ptPushCopy() {
  var ta = document.getElementById('ptpushtxt');
  if (!ta) return;
  var txt = ta.value || '';
  if (!txt) { toast('دوس «تفعيل الإشعارات» الأول'); return; }
  var done = function () { toast('اتنسخ — ابعته في تيليجرام'); };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done)['catch'](function () { ta.select(); toast('اضغط مطوّل على النص وانسخه'); });
      return;
    }
  } catch (e) {}
  try { ta.select(); document.execCommand('copy'); done(); } catch (e2) { toast('اضغط مطوّل على النص وانسخه'); }
}

/* ---------- شاشة المواقيت ---------- */
function ptNextHours(nx) {
  if (nx.tomorrow) return ptFor(ptDay(1)).hours.fajr;
  return ptToday().hours[nx.key];
}
function ptPaintCd() {
  var cd = document.getElementById('ptcd');
  if (!cd) return;
  var nx = ptNext(Date.now());
  cd.textContent = ptHMS(nx.ts - Date.now());
  var nm = document.getElementById('ptnextname');
  if (nm) nm.textContent = nx.name;
  var at = document.getElementById('ptnextat');
  if (at) at.textContent = (nx.tomorrow ? 'غدًا · ' : '') + ptTime12(ptNextHours(nx));
}
function ptLeave() { if (PT.timer) { clearInterval(PT.timer); PT.timer = 0; } }
function renderPrayer(app) {
  var t = ptToday(), L = ptLoc(), now = Date.now(), nx = ptNext(now);
  var rows = '';
  PR.KEYS.forEach(function (k) {
    var isNext = !nx.tomorrow && nx.key === k;
    var bell = k === 'sunrise' ? '' : '<span class="pt-bell' + ((PT.on && PT.per[k] !== false) ? '' : ' off') + '">' + ICON.bell + '</span>';
    rows += '<div class="pt-row' + (isNext ? ' on' : '') + '" data-ptrow="' + k + '">'
      + '<span class="pt-nm">' + PR.NAMES[k] + '</span>'
      + '<span class="pt-tm">' + ptTime12(t.hours[k]) + '</span>' + bell + '</div>';
  });
  app.innerHTML = '<header class="topbar solid"><div class="brand">'
    + '<div class="brand-title">مواقيت الصلاة</div>'
    + '<div class="brand-sub">' + esc(L.label) + ' · ' + ptDayLabel(ptDay(0)) + '</div></div>' + gearBtn() + '</header>'
    + '<main class="shell">'
    + '<div class="pt-hero">'
    + '<div class="pt-hero-l">الصلاة القادمة</div>'
    + '<div class="pt-hero-n" id="ptnextname">' + nx.name + '</div>'
    + '<div class="pt-hero-cap">متبقي على الأذان</div>'
    + '<div class="pt-hero-cd" id="ptcd">' + ptHMS(nx.ts - now) + '</div>'
    + '<div class="pt-hero-t" id="ptnextat">' + (nx.tomorrow ? 'غدًا · ' : '') + ptTime12(ptNextHours(nx)) + '</div>'
    + '</div>'
    + '<div class="card pt-list">' + rows + '</div>'
    + '<div class="card">'
    + '<button class="set pt-lnk" data-ptloc="1" style="width:100%;text-align:right">'
    + '<span><span class="set-t">المدينة</span><span class="set-s">' + esc(L.label) + (L.isDef ? ' — الافتراضي' : '') + '</span></span>'
    + '<span class="row-end">' + ICON.compass + '</span></button>'
    + '<button class="set pt-lnk" data-ptmeth="1" style="width:100%;text-align:right">'
    + '<span><span class="set-t">طريقة الحساب</span><span class="set-s">' + esc(ptMethod().name) + '</span></span>'
    + '<span class="row-end">' + ICON.sliders + '</span></button>'
    + '<div class="set"><div><div class="set-t">الأذان التلقائي</div>'
    + '<div class="set-s">' + (PT.on ? 'شغال — بيؤذن في كل وقت' : 'متوقف — من غير صوت') + '</div></div>'
    + '<div class="seg" id="ptseg">'
    + '<button data-pton="1" aria-pressed="' + (PT.on ? 'true' : 'false') + '">تشغيل</button>'
    + '<button data-ptoff="1" aria-pressed="' + (PT.on ? 'false' : 'true') + '">إيقاف</button></div></div>'
    + '<div class="set"><div><div class="set-t">صوت الأذان</div><div class="set-s">أذان الحرم المكي — ملف ثابت داخل التطبيق</div></div>'
    + '<div class="diag-btns"><button class="pt-chip" data-pttest="1">تجربة</button>'
    + '<button class="pt-chip" data-ptstop="1">إيقاف</button></div></div>'
    + '</div>'
    + '<div class="card"><div class="pt-note">'
    + '<b>الأذان والتطبيق مفتوح:</b> بيشتغل لوحده في ميعاد الصلاة على أي شاشة جوه التطبيق. المتصفح لازم ياخد منك لمسة واحدة بعد ما تفتح التطبيق عشان يسمح بالصوت — ولو ضفت التطبيق للشاشة الرئيسية (تثبيت)، كروم بيسمح بالصوت من غير لمسة.'
    + '<div class="pt-note-s" id="ptlast">آخر أذان تلقائي: ' + ptLastText() + '</div>'
    + '</div></div>'
    + '<div class="card pt-pushcard">'
    + '<div class="pt-push-h">إشعار في ميعاد كل صلاة</div>'
    + '<div class="pt-push-s">الإشعار بيوصل حتى لو التطبيق مقفول أو الموبايل مقفول — <b>من غير صوت أذان</b>. الصوت نفسه بيشتغل والتطبيق مفتوح، أو من تطبيق هداية للأندرويد.</div>'
    + '<div class="pt-push-state" id="ptpushstate" data-ptpush="1">…</div>'
    + '</div>'
    + '<div class="pt-credit">الأذان: تسجيل الحرم المكي — <a href="https://commons.wikimedia.org/wiki/File:Adhan,_Great_Mosque_of_Mecca_-_Jan_21,_2013.webm" target="_blank" rel="noopener">Seyfula Islam</a> · رخصة CC BY 3.0</div>'
    + '</main>';
  ptLeave();
  PT.timer = setInterval(ptPaintCd, 1000);
  ptPushState(false);
  ptWire(app);
}
function ptNotifyLabel() {
  var s = ptNotifyState();
  if (s === 'granted') return 'التنبيهات مفعّلة ✓';
  if (s === 'denied') return 'التنبيهات مرفوضة من إعدادات المتصفح';
  if (s === 'unsupported') return 'المتصفح ما بيدعمش التنبيهات';
  return 'تفعيل تنبيهات الأذان';
}

/* ورقة المدن */
function ptCitySheet() {
  var cur = ptLoc();
  var html = '<div class="sheet-grip"></div><div class="sheet-title">اختار المدينة</div>'
    + '<button class="sheet-act" data-ptgps="1">' + ICON.compass + ' موقعي الحالي (GPS)</button>'
    + '<div class="pt-cities">';
  PR.CITIES.forEach(function (c, i) {
    html += '<button class="pt-city' + (cur.label === c.name ? ' on' : '') + '" data-ptcity="' + i + '">' + esc(c.name) + '</button>';
  });
  html += '</div>';
  openSheet(html);
  var sh = document.getElementById('sheet');
  if (!sh.dataset.ptwired) {
    sh.dataset.ptwired = '1';
    sh.addEventListener('click', function (e) {
      if (!e.target.closest) return;
      if (e.target.closest('[data-ptgps]')) { ptUseGps(); return; }
      var b = e.target.closest('[data-ptcity]');
      if (!b) return;
      var c = PR.CITIES[parseInt(b.dataset.ptcity, 10)];
      if (!c) return;
      PT.loc = { lat: c.lat, lon: c.lon, label: c.name, tz: c.tz };
      LS.set('q.ploc', PT.loc);
      closeSheet();
      toast('المدينة: ' + c.name);
      ptRefresh();
    });
  }
}
function ptUseGps() {
  if (!navigator.geolocation) { toast('المتصفح ما بيدعمش تحديد الموقع'); return; }
  toast('جاري تحديد موقعك…');
  navigator.geolocation.getCurrentPosition(function (p) {
    PT.loc = { lat: p.coords.latitude, lon: p.coords.longitude, label: 'موقعي الحالي', tz: null };
    LS.set('q.ploc', PT.loc);
    closeSheet();
    toast('تم تحديد موقعك');
    ptRefresh();
  }, function (err) {
    toast(err && err.code === 1 ? 'الموقع مرفوض — اختار مدينة من القائمة' : 'ما قدرناش نحدد موقعك — اختار مدينة');
  }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
}
/* ورقة طريقة الحساب */
function ptMethodSheet() {
  var html = '<div class="sheet-grip"></div><div class="sheet-title">طريقة الحساب</div><div class="pt-cities">';
  PR.METHODS.forEach(function (m) {
    html += '<button class="pt-city' + (PT.method === m.id ? ' on' : '') + '" data-ptm="' + m.id + '">'
      + esc(m.name) + '<span class="pt-city-s">فجر ' + esc(String(m.fajr)) + '° · عشاء '
      + (m.isha > 40 ? 'بعد المغرب ' + esc(String(m.isha)) + ' دقيقة' : esc(String(m.isha)) + '°') + '</span></button>';
  });
  html += '</div><div class="sheet-title" style="margin-top:14px">مذهب العصر</div><div class="seg" style="margin:0 16px 18px">'
    + '<button data-ptasr="std" aria-pressed="' + (PT.asr !== 'hanafi' ? 'true' : 'false') + '">الجمهور</button>'
    + '<button data-ptasr="hanafi" aria-pressed="' + (PT.asr === 'hanafi' ? 'true' : 'false') + '">الحنفي</button></div>';
  openSheet(html);
  var sh = document.getElementById('sheet');
  if (!sh.dataset.ptwired2) {
    sh.dataset.ptwired2 = '1';
    sh.addEventListener('click', function (e) {
      if (!e.target.closest) return;
      var m = e.target.closest('[data-ptm]');
      if (m) {
        PT.method = m.dataset.ptm; LS.set('q.pmethod', PT.method);
        closeSheet(); toast('طريقة الحساب: ' + ptMethod().short); ptRefresh(); return;
      }
      var a = e.target.closest('[data-ptasr]');
      if (a) {
        PT.asr = a.dataset.ptasr; LS.set('q.pasr', PT.asr);
        closeSheet(); toast(PT.asr === 'hanafi' ? 'العصر على مذهب الحنفي' : 'العصر على مذهب الجمهور'); ptRefresh();
      }
    });
  }
}
function ptRefresh() {
  var h = (location.hash || '');
  if (h.indexOf('prayer') >= 0) { render(); return; }
  if (h.indexOf('settings') >= 0) { renderSettings(document.getElementById('app')); return; }
  render();
}

/* كارت المواقيت في الإعدادات */
function ptCard() {
  var L = ptLoc(), t = ptToday(), nx = ptNext(Date.now());
  var per = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(function (k) {
    var on = PT.per[k] !== false;
    return '<button class="set pt-per" data-ptper="' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '" style="width:100%;text-align:right">'
      + '<span><span class="set-t">' + PR.NAMES[k] + '</span>'
      + '<span class="set-s">' + ptTime12(t.hours[k]) + '</span></span>'
      + '<span class="pt-sw" aria-hidden="true"><i></i></span></button>';
  }).join('');
  return '<div class="card"><div class="set"><div><div class="set-t">مواقيت الصلاة</div>'
    + '<div class="set-s">' + esc(L.label) + ' · ' + esc(ptMethod().short) + ' · ' + nx.name + ' ' + ptTime12(t.hours[nx.tomorrow ? 'fajr' : nx.key]) + '</div></div>'
    + '<span class="row-end">' + ICON.clock + '</span></div>'
    + '<a class="set pt-lnk" href="#/prayer" style="width:100%;text-align:right;text-decoration:none;color:inherit">'
    + '<span><span class="set-t">افتح شاشة المواقيت</span><span class="set-s">المواقيت والعد التنازلي للصلاة القادمة</span></span>'
    + '<span class="row-end">' + ICON.next + '</span></a>'
    + '<div class="set"><div><div class="set-t">الأذان التلقائي</div>'
    + '<div class="set-s">' + (PT.on ? 'شغال — بيؤذن في كل وقت' : 'متوقف — من غير صوت') + '</div></div>'
    + '<div class="seg" id="ptseg2">'
    + '<button data-pton="1" aria-pressed="' + (PT.on ? 'true' : 'false') + '">تشغيل</button>'
    + '<button data-ptoff="1" aria-pressed="' + (PT.on ? 'false' : 'true') + '">إيقاف</button></div></div>'
    + per
    + '<div class="set"><div><div class="set-t">إشعار الأذان والتطبيق مقفول</div>'
    + '<div class="set-s">إشعار في ميعاد الصلاة من غير صوت — التفاصيل في شاشة المواقيت</div></div>'
    + '<a class="pt-chip" href="#/prayer" style="text-decoration:none">افتح</a></div>'
    + '<div class="set"><div><div class="set-t">صوت الأذان</div>'
    + '<div class="set-s">أذان الحرم المكي — ملف ثابت</div></div>'
    + '<div class="diag-btns"><button class="pt-chip" data-pttest="1">تجربة</button>'
    + '<button class="pt-chip" data-ptstop="1">إيقاف</button></div></div>'
    + '<div class="set"><button class="pt-chip" data-ptloc="1">المدينة</button>'
    + '<button class="pt-chip" data-ptmeth="1">طريقة الحساب</button></div>'
    + '</div>';
}
function ptWire(app) {
  if (app.dataset.ptwired) return;
  app.dataset.ptwired = '1';
  app.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('[data-ptloc]')) { ptCitySheet(); return; }
    if (e.target.closest('[data-ptmeth]')) { ptMethodSheet(); return; }
    if (e.target.closest('[data-pttest]')) { ptPlayAdhan(); return; }
    if (e.target.closest('[data-ptstop]')) { ptStopAdhan(); return; }
    if (e.target.closest('[data-ptnotify]')) { ptAskNotify(); return; }
    if (e.target.closest('[data-ptpush]')) { ptPushEnable(); return; }
    if (e.target.closest('[data-ptpushcopy]')) { ptPushCopy(); return; }
    var on = e.target.closest('[data-pton]'), off = e.target.closest('[data-ptoff]');
    if (on || off) {
      PT.on = !!on; LS.set('q.adhan', PT.on);
      ptRefresh();
      toast(PT.on ? 'الأذان التلقائي شغال' : 'الأذان التلقائي متوقف');
      return;
    }
    var pb = e.target.closest('[data-ptper]');
    if (pb) {
      var k = pb.dataset.ptper;
      PT.per[k] = !(PT.per[k] !== false);
      LS.set('q.adhanp', PT.per);
      pb.setAttribute('aria-pressed', PT.per[k] !== false ? 'true' : 'false');
      toast(PR.NAMES[k] + (PT.per[k] !== false ? ': الأذان شغال' : ': الأذان متوقف'));
    }
  });
}

/* ---------- الموجّه ---------- */
function render() {
  var h = (location.hash || '').replace(/^#/, '');
  var parts = h.split('/').filter(function (x) { return x; });
  var app = $('#app');
  applyTheme();
  closeSheet();
  if (parts[0] !== 'qibla') qbStop();
  if (parts[0] !== 'prayer') ptLeave();
  if (parts[0] === 's') {
    var sn = parseInt(parts[1], 10);
    if (!(sn >= 1 && sn <= 114)) { location.hash = '#/'; return; }
    var an = parts[2] ? parseInt(parts[2], 10) : null;
    if (an && (an < 1 || an > sura(sn).ayas)) an = null;
    renderTabbar(null);
    renderReader(app, sn, an);
    document.title = 'سورة ' + sura(sn).name;
    return;
  }
  if (parts[0] === 'p') {
    var pn = parseInt(parts[1], 10);
    if (!(pn >= 1 && pn <= 604)) { location.hash = '#/'; return; }
    renderTabbar(null);
    renderPage(app, pn);
    document.title = 'صفحة ' + ar(pn);
    return;
  }
  if (parts[0] === 't') {
    var ts = parseInt(parts[1], 10), ta = parseInt(parts[2], 10);
    var ted = parseInt(parts[3], 10) || tafsirSel().id;
    if (!(ts >= 1 && ts <= 114) || !(ta >= 1 && ta <= sura(ts).ayas)) { location.hash = '#/'; return; }
    renderTabbar(null);
    renderTafsirPage(app, ts, ta, ted);
    document.title = 'التفسير · سورة ' + sura(ts).name + ' · آية ' + ta;
    return;
  }
  if (parts[0] === 'search') { renderTabbar(null); renderSearch(app); document.title = 'بحث'; return; }
  if (parts[0] === 'marks') { renderTabbar('marks'); renderMarks(app); document.title = 'المفضلة'; return; }
  if (parts[0] === 'settings') { renderTabbar('settings'); renderSettings(app); document.title = 'الإعدادات'; return; }
  if (parts[0] === 'hadith') { renderTabbar('hadith'); renderHadith(app); document.title = 'أحاديث'; return; }
  if (parts[0] === 'duas') { renderTabbar('duas'); renderDuas(app); document.title = 'أدعية'; return; }
  if (parts[0] === 'adhkar') { renderTabbar('adhkar'); renderAdhkar(app, parts[1]); document.title = 'أذكار الصباح والمساء'; return; }
  if (parts[0] === 'qibla') { renderTabbar('settings'); renderQibla(app); document.title = 'اتجاه القبلة'; return; }
  if (parts[0] === 'prayer') { renderTabbar('prayer'); renderPrayer(app); document.title = 'مواقيت الصلاة'; return; }
  renderTabbar('home');
  renderHome(app);
  document.title = 'هداية — القرآن الكريم';
}
function fitAllHeaders() { try { fitHeader(); } catch (e) {} }
var _render = render;
render = function () { _render.apply(this, arguments); fitAllHeaders(); };
if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
  document.fonts.ready.then(fitAllHeaders);
}
window.addEventListener('resize', fitAllHeaders);
window.addEventListener('hashchange', render);
window.addEventListener('scroll', function () {
  var m = (location.hash || '').match(/^#\/t\/(\d+)\/(\d+)\/(\d+)/);
  if (!m) return;
  LS.set('q.tfpos.' + m[1] + '.' + m[2] + '.' + m[3], Math.round(window.scrollY || 0));
}, { passive: true });

/* ---------- الرئيسية ---------- */
function renderHome(app) {
  var last = S.last;
  var cont = '';
  if (last) {
    var lp = last.p || pageOf(flatIndex(last.s, last.a));
    var lj = last.j || juzOf(flatIndex(last.s, last.a));
    cont = '<button class="cont" id="resume">'
      + '<div class="cont-label">آخر قراءة' + (last.ts ? ' · ' + agoAr(last.ts) : '') + '</div>'
      + '<div class="cont-title">سورة ' + esc(sura(last.s).name) + ' · آية ' + ar(last.a) + '</div>'
      + '<div class="cont-sub">الجزء ' + ar(lj) + ' · صفحة ' + ar(lp) + '</div>'
      + '<div class="cont-cta">كمّل من حيث وقفت' + ICON.next + '</div>'
      + '</button>';
  } else {
    cont = '<button class="cont" id="start">'
      + '<div class="cont-label">ابدأ القراءة</div>'
      + '<div class="cont-title">سورة الفاتحة</div>'
      + '<div class="cont-cta">افتح المصحف' + ICON.next + '</div>'
      + '</button>';
  }
  var html = '<header class="topbar">'
    + '<div class="brand"><div class="brand-title">هداية</div>'
    + '<div class="brand-sub">القرآن الكريم · ١١٤ سورة · ٦٢٣٦ آية</div></div>'
    + '<button class="icon-btn" id="gosearch" aria-label="بحث">' + ICON.search + '</button>'
    + gearBtn()
    + '</header><main class="shell">' + cont
    + '<div class="tabs" role="tablist">'
    + tabBtn('suras', 'السور') + tabBtn('juz', 'الأجزاء') + tabBtn('pages', 'الصفحات')
    + '</div><div id="list"></div><div class="foot">إعداد وتطوير: د. عمرو الغفاري</div></main>';
  app.innerHTML = html;
  $('#gosearch').addEventListener('click', function () { location.hash = '#/search'; });
  var r = $('#resume'); if (r) r.addEventListener('click', function () {
    if ((last.m || 's') === 's') { location.hash = '#/s/' + last.s + '/' + last.a; return; }
    var lp2 = last.p || pageOf(flatIndex(last.s, last.a));
    location.hash = lp2 ? '#/p/' + lp2 : '#/s/' + last.s + '/' + last.a;
  });
  var st = $('#start'); if (st) st.addEventListener('click', function () { location.hash = '#/p/' + (parseInt(LS.get('q.lastp'), 10) || 1); });
  Array.prototype.forEach.call(app.querySelectorAll('.tabs button'), function (b) {
    b.addEventListener('click', function () { S.tab = b.dataset.t; LS.set('q.tab', S.tab); paintTab(); drawList(); });
  });
  function paintTab() {
    Array.prototype.forEach.call(app.querySelectorAll('.tabs button'), function (b) {
      b.setAttribute('aria-selected', b.dataset.t === S.tab ? 'true' : 'false');
    });
  }
  function drawList() {
    var list = $('#list');
    if (S.tab === 'juz') {
      list.innerHTML = '<div class="list">' + JUZ.map(function (j) {
        var loc = locate(j.fi);
        return '<button class="row" data-href="#/s/' + loc.s + '/' + loc.a + '">'
          + '<span class="diamond"><span>' + ar(j.n) + '</span></span>'
          + '<span><span class="row-name">الجزء ' + ar(j.n) + '</span>'
          + '<span class="row-sub">يبدأ من سورة ' + esc(sura(loc.s).name) + ' · آية ' + ar(loc.a) + '</span></span>'
          + '<span class="row-end">ص ' + ar(pageOf(j.fi)) + '</span></button>';
      }).join('') + '</div>';
    } else if (S.tab === 'pages') {
      list.innerHTML = '<div class="list">' + PAGES.map(function (p) {
        var loc = locate(p.fi);
        return '<button class="row" data-href="#/s/' + loc.s + '/' + loc.a + '">'
          + '<span class="diamond"><span>' + ar(p.n) + '</span></span>'
          + '<span><span class="row-name">صفحة ' + ar(p.n) + '</span>'
          + '<span class="row-sub">' + esc(sura(loc.s).name) + ' · آية ' + ar(loc.a) + '</span></span>'
          + '<span class="row-end">ج ' + ar(juzOf(p.fi)) + '</span></button>';
      }).join('') + '</div>';
    } else {
      list.innerHTML = '<div class="list">' + M.suras.map(function (s) {
        return '<button class="row" data-href="#/s/' + s.n + '">'
          + '<span class="diamond"><span>' + ar(s.n) + '</span></span>'
          + '<span><span class="row-name">' + esc(s.name) + '</span>'
          + '<span class="row-sub">' + s.type + ' · ' + ar(s.ayas) + ' آية · يبدأ في الجزء ' + ar(juzOf(s.start)) + '</span></span>'
          + '</button>';
      }).join('') + '</div>';
    }
    Array.prototype.forEach.call(list.querySelectorAll('[data-href]'), function (b) {
      b.addEventListener('click', function () { location.hash = b.dataset.href; });
    });
  }
  function tabBtn(t, label) {
    return '<button data-t="' + t + '" role="tab" aria-selected="' + (S.tab === t ? 'true' : 'false') + '">' + label + '</button>';
  }
  paintTab();
  drawList();
}

/* ---------- صفحة المصحف ---------- */
function hizbOf(fi) {
  try {
    var pg = MUSHAF.pages[pageOf(fi) - 1];
    return pg ? pg.h : 1;
  } catch (e) { return 1; }
}
function mushafPage(n) {
  if (!window.MUSHAF || !MUSHAF.pages) return null;
  return MUSHAF.pages[n - 1] || null;
}
var _fontReady = {};
function loadPageFont(n) {
  var fam = 'QCF P' + n;
  if (_fontReady[n]) return Promise.resolve(fam);
  var st = document.createElement('style');
  st.id = 'qcf-' + n;
  st.textContent = "@font-face{font-family:'" + fam + "';src:url('fonts/qcf/p" + n + ".woff2') format('woff2');font-display:block}";
  document.head.appendChild(st);
  _fontReady[n] = true;
  if (document.fonts && document.fonts.load) {
    return document.fonts.load('16px "' + fam + '"').then(function () { return fam; }, function () { return fam; });
  }
  return Promise.resolve(fam);
}
function fitPage() {
  var box = document.getElementById('mlines');
  if (!box) return;
  var W = box.clientWidth;
  if (!W) return;
  var base = 26, i, els = box.children, w0 = [], max = 0;
  box.style.fontSize = base + 'px';
  box.style.wordSpacing = '0px';
  for (i = 0; i < els.length; i++) {
    var r = document.createRange();
    r.selectNodeContents(els[i]);
    var w = r.getBoundingClientRect().width;
    w0.push(w);
    if (w > max) max = w;
  }
  var fs = max > 0 ? base * (W * 0.99) / max : base;
  var top = document.querySelector('.topbar');
  var bar = document.getElementById('install');
  var barH = 0;
  if (bar && !bar.hidden && getComputedStyle(bar).display !== 'none') {
    barH = bar.getBoundingClientRect().height + 12;
  }
  var availH = window.innerHeight - (top ? top.getBoundingClientRect().height : 64) - barH - 118;
  if (availH < 200) availH = 200;
  var cap = availH * 1.35 / (15 * 1.85);
  if (fs > cap) fs = cap;
  if (fs > 46) fs = 46;
  if (fs < 8) fs = 8;
  box.style.fontSize = fs.toFixed(2) + 'px';
  box.style.lineHeight = '1.85';
  var k = fs / base;
  for (i = 0; i < els.length; i++) {
    var el = els[i];
    el.style.wordSpacing = '0px';
    if (el.classList.contains('sn') || el.classList.contains('bsm')) continue;
    var txt = (el.textContent || '').replace(/^\s+|\s+$/g, '');
    var spaces = (txt.match(/\s+/g) || []).length;
    if (!spaces) continue;
    var nat = w0[i] * k;
    var gap = (W * 0.99 - nat) / spaces;
    var maxGap = fs * 0.42;
    if (gap > maxGap) gap = maxGap;
    if (gap > 0.4) el.style.wordSpacing = gap.toFixed(2) + 'px';
  }
}
function fitHeader() {
  var bar = document.querySelector('.topbar');
  if (!bar) return;
  var title = bar.querySelector('.brand-title');
  var sub = bar.querySelector('.brand-sub');
  if (title) {
    title.style.whiteSpace = 'nowrap';
    title.style.overflow = 'hidden';
    title.style.textOverflow = 'clip';
    title.style.fontSize = '';
    var tf = parseFloat(getComputedStyle(title).fontSize) || 17;
    var tfs = tf, tg = 0;
    title.style.fontSize = tfs + 'px';
    while (title.scrollWidth > title.clientWidth && tfs > 10.5 && tg++ < 40) {
      tfs -= 0.25;
      title.style.fontSize = tfs + 'px';
    }
    title.style.textOverflow = title.scrollWidth > title.clientWidth ? 'ellipsis' : 'clip';
  }
  if (!sub) return;
  sub.style.whiteSpace = 'nowrap';
  sub.style.fontSize = '';
  var fs = 12;
  sub.style.fontSize = fs + 'px';
  var guard = 0;
  while (sub.scrollWidth > sub.clientWidth + 1 && fs > 8 && guard++ < 24) {
    fs -= 0.4;
    sub.style.fontSize = fs + 'px';
  }
}
function renderPage(app, n) {
  var pg = mushafPage(n);
  if (!pg) {
    app.innerHTML = '<header class="topbar solid"><button class="icon-btn" id="back">' + ICON.back + '</button>'
      + '<div class="brand"><div class="brand-title">صفحة ' + ar(n) + '</div></div></header>'
      + '<main class="shell"><div class="empty">صفحة غير متاحة</div></main>';
    var bk = document.getElementById('back');
    if (bk) bk.addEventListener('click', function () { location.hash = '#/'; });
    return;
  }
  LS.set('q.lastp', n);
  var firstKey = pg.v[0][0], lastKey = pg.v[pg.v.length - 1][0];
  saveLast(parseInt(firstKey.split(':')[0], 10), parseInt(firstKey.split(':')[1], 10), n, 'p');
  var s1 = parseInt(firstKey.split(':')[0], 10), a1 = parseInt(firstKey.split(':')[1], 10);
  var s2 = parseInt(lastKey.split(':')[0], 10);
  var head = s1 === s2 ? 'سورة ' + esc(sura(s1).name) : 'سورة ' + esc(sura(s1).name) + ' — ' + esc(sura(s2).name);
  var jz = pg.j || juzOf(flatIndex(s1, a1));
  var hz = pg.h || hizbOf(flatIndex(s1, a1));
  var types = (pg.s || []).map(function (x) { return x[1]; });
  var typeTxt = types.length && types.every(function (t) { return t === types[0]; }) ? types[0] : types.join(' · ');
  var lines = pg.l.map(function (h) {
    return h ? '<div class="ml">' + h + '</div>' : '<div class="ml mle">&nbsp;</div>';
  }).join('');
  app.innerHTML = '<header class="topbar solid">'
    + '<button class="icon-btn" id="back" aria-label="رجوع">' + ICON.back + '</button>'
    + '<div class="brand"><div class="brand-title">' + head + (typeTxt ? ' · ' + typeTxt : '') + '</div>'
    + '<div class="brand-sub">الجزء ' + ar(jz) + ' · الحزب ' + ar(hz) + ' · صفحة ' + ar(n) + ' من ' + ar(604) + '</div></div>'
    + '<button class="icon-btn" id="aa" aria-label="إعدادات القراءة">' + ICON.aa + '</button>'
    + '</header><main class="shell">'
    + '<div class="mpage" id="mpage"><div class="mframe"><div class="mlines" id="mlines">' + lines + '</div></div>'
    + '<div class="mp-foot"><span>الحزب ' + ar(hz) + '</span><span>' + head + '</span><span>الجزء ' + ar(jz) + ' · ' + ar(n) + '</span></div>'
    + pageMarksNote(n) + '</div>'
    + '<div class="mp-nav"><button id="pprev">' + ICON.next + ' السابقة</button>'
    + '<button id="pnext">التالية ' + ICON.back + '</button></div>'
    + '<div class="mp-hint">اسحب لليمين أو الشمال للتنقل · اضغط آية للتفسير · اضغط مطولًا للاستماع</div>'
    + '</main>'
    + '<button id="pmark" class="fab-mark" aria-pressed="false">' + ICON.mark + '<span>علّم هنا</span></button>';
  fitHeader();
  var mbox = document.getElementById('mlines');
  mbox.style.visibility = 'hidden';
  splitMarkers(mbox, n);
  loadPageFont(n).then(function (fam) {
    if (!document.fonts || !document.fonts.check('20px "' + fam + '"')) return false;
    mbox.style.fontFamily = "'" + fam + "'";
    fitPage();
    mbox.style.visibility = '';
    return true;
  }).then(function (ok) {
    if (ok) return;
    mbox.innerHTML = (pg.t || []).map(function (t) {
      return t ? '<div class="ml">' + esc(t) + '</div>' : '<div class="ml mle">&nbsp;</div>';
    }).join('');
    splitMarkers(mbox, n);
    mbox.style.fontFamily = 'var(--quran)';
    fitPage();
    mbox.style.visibility = '';
    var hint = document.querySelector('.mp-hint');
    if (hint) hint.innerHTML = 'خط صفحة المصحف مش محمّل على جهازك (يحتاج إنترنت مرة واحدة لهذه الصفحة) — نزّل التطبيق من الإعدادات للعمل بدون إنترنت.';
  });
  document.getElementById('back').addEventListener('click', function () {
    if (history.length > 1) history.back(); else location.hash = '#/';
  });
  document.getElementById('aa').addEventListener('click', openReadSheet);
  var go = function (p) {
    if (p < 1 || p > 604) return;
    location.hash = '#/p/' + p;
  };
  var prev = document.getElementById('pprev'), next = document.getElementById('pnext');
  prev.addEventListener('click', function () { go(n - 1); });
  next.addEventListener('click', function () { go(n + 1); });
  prev.disabled = n <= 1;
  next.disabled = n >= 604;
  var mkBtn = document.getElementById('pmark');
  function isMarked() { return S.marks.some(function (m) { return m.s === s1 && m.a === a1; }); }
  function paintMark() {
    var on = isMarked();
    mkBtn.classList.toggle('on', on);
    mkBtn.querySelector('span').textContent = on ? 'مُعلَّم · إزالة' : 'علّم هنا';
    mkBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  paintMark();
  mkBtn.addEventListener('click', function () {
    if (isMarked()) {
      removeMark(s1, a1); toast('أُزيلت العلامة');
    } else {
      S.marks.unshift({ id: Date.now(), s: s1, a: a1, p: n, m: 'p', name: 'سورة ' + sura(s1).name + ' · آية ' + ar(a1), ts: Date.now() });
      LS.set('q.marks', S.marks);
      toast('عُلِّم: سورة ' + sura(s1).name + ' · آية ' + ar(a1));
      if (navigator.vibrate) navigator.vibrate(10);
    }
    Array.prototype.forEach.call(document.querySelectorAll('.am[data-v="' + s1 + ':' + a1 + '"]'), function (x) {
      x.classList.toggle('am-on', isMarked());
    });
    paintMark();
  });
  hlJump(n);
  var mp = document.getElementById('mpage');
  var sx = 0, sy = 0, swiping = false, timer = null, fired = false;
  mp.addEventListener('pointerdown', function (e) {
    sx = e.clientX; sy = e.clientY; swiping = true; fired = false;
    var vw = e.target.closest ? e.target.closest('.vw') : null;
    clearTimeout(timer);
    if (vw) {
      var key = vw.dataset.v, ss = parseInt(key.split(':')[0], 10), aa = parseInt(key.split(':')[1], 10);
      timer = setTimeout(function () {
        fired = true;
        playAyah(ss, aa, true);
        if (navigator.vibrate) navigator.vibrate(12);
      }, 420);
    }
  });
  mp.addEventListener('pointermove', function (e) {
    if (Math.abs(e.clientX - sx) > 12 || Math.abs(e.clientY - sy) > 12) { clearTimeout(timer); swiping = false; }
  });
  var swipeAt = 0;
  mp.addEventListener('pointerup', function (e) {
    clearTimeout(timer);
    if (fired) { fired = false; swipeAt = Date.now() + 700; return; }
    var dx = e.clientX - sx;
    if (swiping && Math.abs(dx) > 45 && Math.abs(e.clientY - sy) < 60) {
      swipeAt = Date.now() + 700;
      go(dx > 0 ? n - 1 : n + 1);
    }
  });
  mp.addEventListener('pointercancel', function () { clearTimeout(timer); });
  mp.addEventListener('click', function (e) {
    if (Date.now() < swipeAt) return;
    var am = e.target.closest ? e.target.closest('.am') : null;
    if (am) {
      var k2 = am.dataset.v.split(':'), s3 = parseInt(k2[0], 10), a3 = parseInt(k2[1], 10);
      var on = S.marks.some(function (m) { return m.s === s3 && m.a === a3; });
      if (on) {
        removeMark(s3, a3); toast('أُزيلت العلامة');
      } else {
        S.marks.unshift({ id: Date.now(), s: s3, a: a3, p: n, m: 'p', name: 'سورة ' + sura(s3).name + ' · آية ' + ar(a3), ts: Date.now() });
        LS.set('q.marks', S.marks);
        toast('وقفت هنا · سورة ' + sura(s3).name + ' · آية ' + ar(a3));
        if (navigator.vibrate) navigator.vibrate(10);
      }
      Array.prototype.forEach.call(document.querySelectorAll('.am[data-v="' + s3 + ':' + a3 + '"]'), function (x) {
        x.classList.toggle('am-on', !on);
      });
      paintMark();
      paintPageMarks(n);
      return;
    }
    var vw = e.target.closest ? e.target.closest('.vw') : null;
    if (!vw) return;
    var key = vw.dataset.v;
    openTafsir(parseInt(key.split(':')[0], 10), parseInt(key.split(':')[1], 10), tafsirSel().id);
  });
  mp.addEventListener('contextmenu', function (e) { e.preventDefault(); });
}

/* ---------- قارئ السورة ---------- */
/* لفظ الجلالة: تمييز الكلمة بلون أحمر غامق داخل الآيات */
function stripDi(t) {
  return String(t).replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627');
}
var JALAL_RE = /^(\u0648|\u0641|\u0628|\u0644|\u062A|\u0643)?\u0627?\u0644\u0644\u0647\u0645?$/;
function jalalHTML(txt) {
  var parts = String(txt).split(' ');
  return parts.map(function (w) {
    var bare = stripDi(w);
    if (bare && JALAL_RE.test(bare)) return '<span class="jalal">' + esc(w) + '</span>';
    return esc(w);
  }).join(' ');
}

function renderReader(app, s, a) {
  var su = sura(s);
  var fi = su.start + (a ? a - 1 : 0);
  var body = '';
  if (s !== 1 && s !== 9) body += '<div class="basmala">' + esc(M.basmala) + '</div>';
  var curA = (S.last && S.last.s === s && S.last.a) ? S.last.a : (a || 1);
  var curP = pageOf(flatIndex(s, curA));
  body += '<div class="pgbar"><button class="pgchip" id="opg">' + ICON.book
    + '<span id="opgtxt">صفحة المصحف · ص ' + ar(curP) + '</span></button></div>';
  body += '<div class="verses" id="verses">';
  var buf = [];
  for (var i = 1; i <= su.ayas; i++) {
    var txt = T[su.start + i - 1];
    var cut = txt.lastIndexOf(' ');
    var head2 = cut > 0 ? jalalHTML(txt.slice(0, cut)) + ' ' : '';
    var tail = cut > 0 ? jalalHTML(txt.slice(cut + 1)) : jalalHTML(txt);
    buf.push('<span class="v" id="a' + i + '" data-a="' + i + '">' + head2
      + '<span class="tail">' + tail + '<span class="aya">' + ar(i) + '</span></span></span> ');
  }
  body += buf.join('') + '</div>';
  body += '<div class="sura-end"><p>تمت سورة ' + esc(su.name) + ' · ' + ar(su.ayas) + ' آية</p><div class="sura-nav">'
    + (s > 1 ? '<button data-go="#/s/' + (s - 1) + '">' + ICON.next + ' السابقة</button>' : '')
    + (s < 114 ? '<button data-go="#/s/' + (s + 1) + '">التالية ' + ICON.back + '</button>' : '')
    + '</div></div>';
  app.innerHTML = '<header class="topbar solid">'
    + '<button class="icon-btn" id="back" aria-label="رجوع">' + ICON.back + '</button>'
    + '<div class="brand"><div class="brand-title">سورة ' + esc(su.name) + '</div>'
    + '<div class="brand-sub">' + su.type + ' · ' + ar(su.ayas) + ' آية · الجزء ' + ar(juzOf(fi)) + ' · صفحة ' + ar(pageOf(fi)) + '</div></div>'
    + '<button class="icon-btn" id="aa" aria-label="إعدادات القراءة">' + ICON.aa + '</button>'
    + '</header><main class="shell">' + body + '</main>';

  $('#back').addEventListener('click', function () {
    if (history.length > 1) history.back(); else location.hash = '#/';
  });
  $('#aa').addEventListener('click', openReadSheet);
  var opg = document.getElementById('opg');
  function chipText() {
    var av = (S.last && S.last.s === s && S.last.a) ? S.last.a : (a || 1);
    var t = 'صفحة المصحف · ص ' + ar(pageOf(flatIndex(s, av)));
    var el = document.getElementById('opgtxt');
    if (el && el.textContent !== t) el.textContent = t;
  }
  if (opg) opg.addEventListener('click', function () {
    var av = (S.last && S.last.s === s && S.last.a) ? S.last.a : (a || 1);
    location.hash = '#/p/' + pageOf(flatIndex(s, av));
  });
  window.addEventListener('scroll', chipText, { passive: true });
  setTimeout(chipText, 400);
  function isMarkedA(x) { return S.marks.some(function (m) { return m.s === s && m.a === x; }); }
  function paintAyaMarks() {
    Array.prototype.forEach.call(document.querySelectorAll('#verses .aya'), function (el) {
      var v = el.closest('.v');
      if (!v) return;
      el.classList.toggle('aya-on', isMarkedA(parseInt(v.dataset.a, 10)));
    });
  }
  function toggleMarkA(x) {
    if (isMarkedA(x)) {
      removeMark(s, x); toast('أُزيلت العلامة');
    } else {
      S.marks.unshift({ id: Date.now(), s: s, a: x, p: pageOf(flatIndex(s, x)), m: 's',
        name: 'سورة ' + su.name + ' · آية ' + ar(x), ts: Date.now() });
      LS.set('q.marks', S.marks);
      toast('وقفت هنا · سورة ' + su.name + ' · آية ' + ar(x));
      if (navigator.vibrate) navigator.vibrate(10);
    }
    paintAyaMarks();
  }
  paintAyaMarks();
  fitHeader();
  Array.prototype.forEach.call(app.querySelectorAll('[data-go]'), function (b) {
    b.addEventListener('click', function () { location.hash = b.dataset.go; });
  });

  var vs = $('#verses');
  var timer = null, fired = false, sx = 0, sy = 0;
  vs.addEventListener('pointerdown', function (e) {
    var v = e.target.closest ? e.target.closest('.v') : null;
    if (!v) return;
    fired = false; sx = e.clientX; sy = e.clientY;
    var av = +v.dataset.a;
    clearTimeout(timer);
    timer = setTimeout(function () {
      fired = true;
      playAyah(s, av, true);
      if (navigator.vibrate) navigator.vibrate(12);
    }, 420);
  });
  vs.addEventListener('pointermove', function (e) {
    if (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10) clearTimeout(timer);
  });
  vs.addEventListener('pointerup', function () {
    clearTimeout(timer);
    if (fired) { fired = false; window.__vsSuppress = Date.now() + 700; }
  });
  vs.addEventListener('pointercancel', function () { clearTimeout(timer); });
  vs.addEventListener('click', function (e) {
    if (window.__vsSuppress && Date.now() < window.__vsSuppress) return;
    var ay = e.target.closest ? e.target.closest('.aya') : null;
    if (ay) {
      var pv = ay.closest('.v');
      if (pv) toggleMarkA(parseInt(pv.dataset.a, 10));
      return;
    }
    var v = e.target.closest ? e.target.closest('.v') : null;
    if (v) openTafsir(s, +v.dataset.a, tafsirSel().id);
  });
  vs.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  if (a) {
    var el = document.getElementById('a' + a);
    if (el) {
      var go = function () {
        var bar = document.querySelector('.topbar');
        var off = (bar ? bar.getBoundingClientRect().height : 76) + 14;
        window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - off);
      };
      go();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
      el.classList.add('on');
      setTimeout(function () { el.classList.remove('on'); }, 2400);
      saveLast(s, a);
    }
  } else {
    window.scrollTo(0, 0);
  }
  trackScroll(s);
}

function pageMarksNote(n) {
  var list = S.marks.filter(function (m) { return (m.p || pageOf(flatIndex(m.s, m.a))) === n; });
  if (!list.length) return '<div class="mp-marks" id="mpmarks" hidden></div>';
  var inner = list.map(function (m) {
    return '<span class="mpm">' + ICON.mark + '<b>آية ' + ar(m.a) + '</b><span class="mpm-d">' + mkDate(m.ts) + '</span></span>';
  }).join('');
  return '<div class="mp-marks" id="mpmarks">' + inner + '</div>';
}
function paintPageMarks(n) {
  var el = document.getElementById('mpmarks');
  if (!el) return;
  var tmp = document.createElement('div');
  tmp.innerHTML = pageMarksNote(n);
  var nw = tmp.firstChild;
  el.parentNode.replaceChild(nw, el);
}
function splitMarkers(box, page) {
  var gl = (window.AYAH_MARKERS || {})[page] || [];
  if (!gl.length) return;
  var spans = box.querySelectorAll('.vw');
  Array.prototype.forEach.call(spans, function (sp) {
    var t = sp.textContent;
    for (var i = 0; i < gl.length; i++) {
      var g = gl[i];
      if (g && t.length > g.length && t.slice(-g.length) === g) {
        sp.textContent = t.slice(0, -g.length);
        var b = document.createElement('b');
        b.className = 'am';
        b.dataset.v = sp.dataset.v;
        b.textContent = g;
        if (S.marks.some(function (m) { return m.s + ':' + m.a === sp.dataset.v; })) b.classList.add('am-on');
        sp.parentNode.insertBefore(b, sp.nextSibling);
        break;
      }
    }
  });
}
function hlJump(n) {
  var j = window.__jump;
  if (!j || j.p !== n) return;
  window.__jump = null;
  setTimeout(function () {
    var box = document.getElementById('mlines');
    if (!box) return;
    var ws = box.querySelectorAll('.vw[data-v="' + j.s + ':' + j.a + '"]');
    if (!ws.length) return;
    Array.prototype.forEach.call(ws, function (x) { x.classList.add('hl'); });
    setTimeout(function () { Array.prototype.forEach.call(ws, function (x) { x.classList.remove('hl'); }); }, 3000);
  }, 700);
}
function saveLast(s, a, page, mode) {
  var fi = flatIndex(s, a);
  var rec = { s: s, a: a, j: juzOf(fi), p: page || pageOf(fi), m: mode || 's', ts: Date.now() };
  if (S.last && S.last.s === s && S.last.a === a && S.last.p === rec.p && (S.last.m || 's') === rec.m) { S.last.ts = rec.ts; LS.set('q.last', S.last); return; }
  S.last = rec;
  LS.set('q.last', rec);
}
function trackScroll(s) {
  var vs = document.getElementById('verses');
  if (!vs) return;
  var els = vs.querySelectorAll('.v');
  var raf = 0;
  function check() {
    raf = 0;
    var cur = null;
    for (var i = 0; i < els.length; i++) {
      if (els[i].getBoundingClientRect().bottom > 120) { cur = els[i]; break; }
    }
    if (cur) saveLast(s, +cur.dataset.a);
  }
  window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(check); }, { passive: true });
  check();
}

/* ---------- ورقة الآية ---------- */
function openVerseSheet(s, a) {
  var txt = verseText(s, a);
  var marked = S.marks.some(function (m) { return m.s === s && m.a === a; });
  var html = '<div class="sheet-grip"></div>'
    + '<div class="sheet-title">سورة ' + esc(sura(s).name) + ' · آية ' + ar(a) + '</div>'
    + '<button class="sheet-act" data-act="tafsir">' + ICON.book + ' التفسير</button>'
    + '<button class="sheet-act" data-act="play">' + ICON.play + ' تشغيل التلاوة</button>'
    + '<button class="sheet-act" data-act="mark">' + ICON.mark + (marked ? ' إزالة العلامة المرجعية' : ' إضافة علامة مرجعية') + '</button>'
    + '<button class="sheet-act" data-act="copy">' + ICON.copy + ' نسخ الآية</button>'
    + '<button class="sheet-act" data-act="share">' + ICON.share + ' مشاركة</button>';
  openSheet(html);
  var body = $('#sheet');
  var full = '﴿' + txt + '﴾\n[سورة ' + sura(s).name + ' · الآية ' + a + ']';
  body.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var act = b.dataset.act;
    if (act === 'tafsir') { openTafsir(s, a, tafsirSel().id); }
    else if (act === 'play') { closeSheet(); playAyah(s, a, true); }
    else if (act === 'copy') { copyText(full); closeSheet(); }
    else if (act === 'share') { shareText(full); closeSheet(); }
    else if (act === 'mark') {
      if (marked) { removeMark(s, a); closeSheet(); toast('أُزيلت العلامة'); }
      else askMarkName(s, a);
    }
  });
}
function cleanTafsirHtml(h) {
  var s = String(h || '');
  s = s.replace(/<\s*br\s*\/?>/gi, '\n');
  s = s.replace(/<\s*\/\s*(p|div|li|h[1-6])\s*>/gi, '\n\n');
  s = s.replace(/<[^>]*>/g, '');
  s = s.replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"');
  s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ');
  return s.trim();
}
function tafsirKey(id, s, a) { return 'q.tf.' + id + '.' + s + '.' + a; }
function loadTafsir(id, s, a) {
  var key = tafsirKey(id, s, a);
  var cached = LS.get(key, null);
  if (cached) return Promise.resolve(cached);
  var url = 'https://api.quran.com/api/v4/tafsirs/' + id + '/by_ayah/' + s + ':' + a;
  var ctl = window.AbortController ? new AbortController() : null;
  var killer = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
  return fetch(url, ctl ? { cache: 'force-cache', signal: ctl.signal } : { cache: 'force-cache' }).then(function (r) {
    clearTimeout(killer);
    if (!r.ok) throw new Error('http ' + r.status);
    return r.json();
  }).then(function (j) {
    var t = cleanTafsirHtml(j && j.tafsir ? j.tafsir.text : '');
    if (!t) throw new Error('empty');
    try { LS.set(key, t); } catch (e) {}
    return t;
  });
}
function openTafsir(s, a, id) {
  var tabs = TAFSIRS.map(function (t) {
    return '<button data-ed="' + t.id + '" aria-pressed="' + (t.id === id ? 'true' : 'false') + '">' + t.short + '</button>';
  }).join('');
  var cur = tafsirById(id);
  openSheet('<div class="sheet-grip"></div>'
    + '<div class="sheet-title">التفسير · سورة ' + esc(sura(s).name) + ' · آية ' + ar(a) + '</div>'
    + '<div class="seg tf-tabs">' + tabs + '</div>'
    + '<div class="tf-head"><b>' + esc(cur.name) + '</b><span>' + esc(cur.author) + '</span></div>'
    + '<div class="tf-body" id="tfbody"><div class="tf-load">جارٍ تحميل التفسير…</div></div>'
    + '<div class="tf-src">المصدر: ' + esc(cur.name) + ' — ' + esc(cur.author) + ' · quran.com</div>'
    + '<div class="tf-acts"><button data-act="tffull">فتح كامل</button>'
    + '<button data-act="tfcopy">نسخ التفسير</button>'
    + '<button data-act="tfshare">مشاركة</button></div>'
    + '<div class="tf-acts"><button data-act="vopts">خيارات الآية · نسخ وتلاوة وعلامة</button></div>');
  var sh = $('#sheet');
  var text = '', curEd = id;
  function paint(edId) {
    var b = $('#tfbody');
    if (!b) return;
    b.innerHTML = '<div class="tf-load">جارٍ تحميل التفسير…</div>';
    loadTafsir(edId, s, a).then(function (t) {
      text = t;
      if (t.length > 3000) {
        tfFresh = true;
        closeSheet();
        location.hash = '#/t/' + s + '/' + a + '/' + edId;
        return;
      }
      var box = $('#tfbody');
      if (box) box.innerHTML = '<p>' + esc(t).replace(/\n\n/g, '</p><p>').replace(/\n/g, '<br>') + '</p>';
    }, function () {
      text = '';
      var box = $('#tfbody');
      if (box) box.innerHTML = '<div class="tf-err">تعذّر تحميل التفسير — يحتاج إنترنت مرة واحدة لكل آية، وبعدها يبقى محفوظًا على جهازك.<br><button data-act="tfretry" style="margin-top:10px;padding:9px 14px;border-radius:10px;background:var(--accent-soft);color:var(--ink)">إعادة المحاولة</button></div>';
    });
  }
  paint(id);
  var sbody = $('.sheet-body', sh);
  sbody.addEventListener('click', function (e) {
    var vo = e.target.closest('[data-act="vopts"]');
    if (vo) { openVerseSheet(s, a); return; }
    var rt = e.target.closest('[data-act="tfretry"]');
    if (rt) { paint(curEd); return; }
    var ed = e.target.closest('[data-ed]');
    if (ed) {
      var nid = parseInt(ed.dataset.ed, 10);
      S.tfs = nid; LS.set('q.tfs', nid); curEd = nid;
      var c2 = tafsirById(nid);
      var head = $('.tf-head', sh);
      if (head) head.innerHTML = '<b>' + esc(c2.name) + '</b><span>' + esc(c2.author) + '</span>';
      var src = $('.tf-src', sh);
      if (src) src.textContent = 'المصدر: ' + c2.name + ' — ' + c2.author + ' · quran.com';
      Array.prototype.forEach.call(sh.querySelectorAll('[data-ed]'), function (x) {
        x.setAttribute('aria-pressed', x === ed ? 'true' : 'false');
      });
      paint(nid);
      return;
    }
    var b2 = e.target.closest('[data-act]');
    if (!b2) return;
    if (b2.dataset.act !== 'tfcopy' && b2.dataset.act !== 'tfshare' && b2.dataset.act !== 'tffull') return;
    if (b2.dataset.act === 'tffull') {
      tfFresh = true;
      closeSheet();
      location.hash = '#/t/' + s + '/' + a + '/' + (parseInt(S.tfs, 10) || 16);
      return;
    }
    var c3 = tafsirById(S.tfs);
    if (!text) { toast('التفسير لم يُحمَّل بعد'); return; }
    var full = text + '\n\n[' + c3.name + ' — سورة ' + sura(s).name + ' · آية ' + a + ' · quran.com]';
    if (b2.dataset.act === 'tfcopy') copyText(full); else shareText(full);
  });
}
function tafsirFontPx() { return Math.round((parseInt(S.fs, 10) || 28) * 0.55 + 3); }
var tfFresh = false;
function renderTafsirPage(app, s, a, ed) {
  var cur = tafsirById(ed);
  var tabs = TAFSIRS.map(function (t) {
    return '<button data-ed="' + t.id + '" aria-pressed="' + (t.id === ed ? 'true' : 'false') + '">' + t.short + '</button>';
  }).join('');
  app.innerHTML = '<header class="topbar solid">'
    + '<button class="icon-btn" id="back" aria-label="رجوع">' + ICON.back + '</button>'
    + '<div class="brand"><div class="brand-title">التفسير · سورة ' + esc(sura(s).name) + '</div>'
    + '<div class="brand-sub">آية ' + ar(a) + ' · ' + esc(cur.name) + ' — ' + esc(cur.author) + '</div></div>'
    + '<button class="icon-btn" id="aa" aria-label="إعدادات القراءة">' + ICON.aa + '</button>'
    + '</header><main class="shell tf-page">'
    + '<div class="seg tf-tabs">' + tabs + '</div>'
    + '<div class="tfp-head"><b>' + esc(cur.name) + '</b><span>' + esc(cur.author) + '</span></div>'
    + '<div class="tfp-body" id="tfpbody" style="font-size:' + tafsirFontPx() + 'px">'
    + '<div class="tf-load">جارٍ تحميل التفسير…</div></div>'
    + '<div class="tf-src">المصدر: ' + esc(cur.name) + ' — ' + esc(cur.author) + ' · quran.com</div>'
    + '<div class="tf-acts"><button data-act="tfcopy">نسخ التفسير</button>'
    + '<button data-act="tfshare">مشاركة</button></div>'
    + '</main>';
  fitHeader();
  var text = '';
  function paint(edId) {
    var b = document.getElementById('tfpbody');
    if (!b) return;
    b.innerHTML = '<div class="tf-load">جارٍ تحميل التفسير…</div>';
    loadTafsir(edId, s, a).then(function (t) {
      text = t;
      var box = document.getElementById('tfpbody');
      if (!box) return;
      box.innerHTML = '<p>' + esc(t).replace(/\n\n/g, '</p><p>').replace(/\n/g, '<br>') + '</p>';
      if (tfFresh) { tfFresh = false; window.scrollTo(0, 0); }
      else {
        var y = parseInt(LS.get('q.tfpos.' + s + '.' + a + '.' + edId, 0), 10) || 0;
        if (y > 0) window.scrollTo(0, y);
      }
    }, function () {
      text = '';
      var box = document.getElementById('tfpbody');
      if (box) box.innerHTML = '<div class="tf-err">تعذّر تحميل التفسير — يحتاج إنترنت مرة واحدة لكل آية، وبعدها يبقى محفوظًا على جهازك.</div>';
    });
  }
  paint(ed);
  document.getElementById('back').addEventListener('click', function () {
    if (history.length > 1) history.back(); else location.hash = '#/';
  });
  document.getElementById('aa').addEventListener('click', openReadSheet);
  app.addEventListener('click', function (e) {
    var ed2 = e.target.closest('[data-ed]');
    if (ed2) {
      var nid = parseInt(ed2.dataset.ed, 10);
      S.tfs = nid; LS.set('q.tfs', nid);
      tfFresh = true;
      location.hash = '#/t/' + s + '/' + a + '/' + nid;
      return;
    }
    var b2 = e.target.closest('[data-act]');
    if (!b2) return;
    if (b2.dataset.act !== 'tfcopy' && b2.dataset.act !== 'tfshare') return;
    if (!text) { toast('التفسير لم يُحمَّل بعد'); return; }
    var c3 = tafsirById(ed);
    var full = text + '\n\n[' + c3.name + ' — سورة ' + sura(s).name + ' · آية ' + a + ' · quran.com]';
    if (b2.dataset.act === 'tfcopy') copyText(full); else shareText(full);
  });
}
function askMarkName(s, a) {
  var def = 'سورة ' + sura(s).name + ' · آية ' + ar(a);
  openSheet('<div class="sheet-grip"></div>'
    + '<div class="sheet-title">اسم العلامة المرجعية</div>'
    + '<input class="sheet-input" id="mk-name" value="' + esc(def) + '" autocomplete="off">'
    + '<button class="sheet-act" data-act="save" style="justify-content:center;background:var(--accent);color:#fff;margin-top:10px;font-weight:600">حفظ العلامة</button>');
  var inp = $('#mk-name');
  inp.focus(); inp.select();
  function save() {
    var name = (inp.value || def).trim().slice(0, 80);
    S.marks.unshift({ id: Date.now(), s: s, a: a, m: 's', name: name, ts: Date.now() });
    LS.set('q.marks', S.marks);
    closeSheet(); toast('حُفظت العلامة');
  }
  $('#sheet').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act="save"]');
    if (b) save();
  });
  inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') save(); });
}
function removeMark(s, a) {
  S.marks = S.marks.filter(function (m) { return !(m.s === s && m.a === a); });
  LS.set('q.marks', S.marks);
}
function openReadSheet() {
  openSheet('<div class="sheet-grip"></div>'
    + '<div class="sheet-title">حجم الخط</div>'
    + '<div class="stepper" style="justify-content:center;padding:8px 0 14px">'
    + '<button data-fs="-2" aria-label="أصغر">−</button>'
    + '<output>' + ar(S.fs) + '</output>'
    + '<button data-fs="2" aria-label="أكبر">+</button></div>'
    + '<div class="sheet-act" data-act="theme">' + ICON.sun + ' تبديل الوضع الليلي</div>'
    + '<div class="sheet-act" data-act="settings">' + ICON.sliders + ' كل الإعدادات</div>'
    + '<div style="text-align:center;font-size:.72rem;color:var(--muted);padding:10px 0 2px">هداية · نسخة ' + APP_VER + '</div>');
  var sh = $('#sheet');
  sh.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fs]');
    if (b) {
      S.fs = Math.max(20, Math.min(44, S.fs + parseInt(b.dataset.fs, 10)));
      LS.set('q.fs', S.fs); applyTheme();
      $('output', sh).textContent = ar(S.fs);
      var tb = document.getElementById('tfpbody');
      if (tb) tb.style.fontSize = tafsirFontPx() + 'px';
      return;
    }
    var act = e.target.closest('[data-act]');
    if (!act) return;
    if (act.dataset.act === 'theme') { S.theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'; LS.set('q.theme', S.theme); applyTheme(); }
    if (act.dataset.act === 'settings') { closeSheet(); location.hash = '#/settings'; }
  });
}

/* ---------- البحث ---------- */
var IDX = null;
var SKIP = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200C\u200D\uFEFF]/g;
function normWithMap(str) {
  var out = '', map = [];
  for (var i = 0; i < str.length; i++) {
    var ch = str[i], c = ch.charCodeAt(0);
    if ((c >= 0x0610 && c <= 0x061A) || (c >= 0x064B && c <= 0x065F) || c === 0x0670 ||
        (c >= 0x06D6 && c <= 0x06ED) || c === 0x0640 || c === 0x200C || c === 0x200D || c === 0xFEFF) continue;
    var n = ch;
    if ('أإآٱٲٳٵ'.indexOf(ch) >= 0) n = 'ا';
    else if (ch === 'ى' || ch === 'ئ') n = 'ي';
    else if (ch === 'ؤ') n = 'و';
    else if (ch === 'ة') n = 'ه';
    out += n; map.push(i);
  }
  return { n: out, map: map };
}
function norm(str) { return normWithMap(str).n; }
function buildIndex() {
  var parts = [], offs = [], pos = 0;
  for (var i = 0; i < T.length; i++) {
    var n = norm(T[i]);
    offs.push(pos);
    parts.push(n);
    pos += n.length + 1;
  }
  IDX = { joined: parts.join('\u0001'), offs: offs };
}
function upperBound(arr, v) {
  var lo = 0, hi = arr.length;
  while (lo < hi) { var mid = (lo + hi) >> 1; if (arr[mid] <= v) lo = mid + 1; else hi = mid; }
  return lo;
}
function searchVerses(q) {
  var nq = norm(q.trim());
  if (nq.length < 2) return [];
  if (!IDX) buildIndex();
  var out = [], from = 0, joined = IDX.joined, offs = IDX.offs;
  while (out.length < 400) {
    var i = joined.indexOf(nq, from);
    if (i < 0) break;
    var vi = upperBound(offs, i) - 1;
    if (out[out.length - 1] !== vi) out.push(vi);
    from = i + 1;
  }
  return out;
}
/* بحث باسم السورة: مطابقة بالاسم بعد norm، أو برقم السورة */
var AR_DIGITS = /[\u0660-\u0669]/g;
function searchSuras(q) {
  var t = String(q || '').trim();
  if (!t) return [];
  if (/^[0-9\u0660-\u0669]+$/.test(t)) {
    var num = parseInt(t.replace(AR_DIGITS, function (d) { return String(d.charCodeAt(0) - 0x0660); }), 10);
    return (num >= 1 && num <= M.suras.length) ? [M.suras[num - 1]] : [];
  }
  var nq = norm(t).replace(/^سوره\s+/, '');
  if (!nq.length) return [];
  var exact = [], starts = [], inside = [];
  for (var i = 0; i < M.suras.length; i++) {
    var s = M.suras[i], ns = norm(s.name);
    if (ns === nq) exact.push(s);
    else if (nq.length >= 2 && ns.indexOf(nq) === 0) starts.push(s);
    else if (nq.length >= 2 && ns.indexOf(nq) >= 0) inside.push(s);
  }
  return exact.concat(starts, inside).slice(0, 6);
}
function suraHitRow(s) {
  return '<button class="row" data-href="#/s/' + s.n + '">'
    + '<span class="diamond"><span>' + ar(s.n) + '</span></span>'
    + '<span><span class="row-name">سورة ' + esc(s.name) + '</span>'
    + '<span class="row-sub">' + s.type + ' · ' + ar(s.ayas) + ' آية · اضغط لفتح السورة</span></span>'
    + '<span class="row-end">' + ICON.next + '</span></button>';
}
function renderSearch(app) {
  app.innerHTML = '<header class="topbar solid">'
    + '<button class="icon-btn" id="back" aria-label="رجوع">' + ICON.back + '</button>'
    + '<div class="brand"><div class="brand-title">بحث في القرآن</div>'
    + '<div class="brand-sub">اسم سورة أو كلمة من آية · يتجاهل التشكيل</div></div></header>'
    + '<main class="shell"><div class="searchbar">' + ICON.search
    + '<input id="q" type="search" placeholder="اكتب اسم سورة أو كلمة من آية…" autocomplete="off" spellcheck="false"></div>'
    + '<div id="out"></div></main>';
  $('#back').addEventListener('click', function () { if (history.length > 1) history.back(); else location.hash = '#/'; });
  var inp = $('#q'), out = $('#out'), t = 0;
  function draw() {
    var q = inp.value.trim();
    var suras = searchSuras(q);
    var res = q.length >= 2 ? searchVerses(q) : [];
    if (!suras.length && !res.length) {
      out.innerHTML = q.length < 2
        ? '<div class="empty">' + ICON.search + '<div>ابحث باسم سورة أو بكلمة من آية</div>'
          + '<div style="font-size:.8rem;margin-top:6px">جرّب: الكهف · يس · الصبر · ٣٦</div></div>'
        : '<div class="empty">لا توجد نتائج</div>';
      return;
    }
    var nq = norm(q);
    var html = '';
    if (suras.length) {
      html += '<div class="group-label" style="position:static">السور</div>'
        + '<div class="list">' + suras.map(suraHitRow).join('') + '</div>';
    }
    if (res.length) {
      html += '<div class="hint"' + (suras.length ? ' style="padding-top:14px"' : '') + '>'
        + ar(res.length) + ' نتيجة' + (suras.length ? ' في الآيات' : '') + (res.length >= 400 ? ' (أول ٤٠٠)' : '') + '</div>';
    } else {
      html += '<div class="hint" style="padding-top:14px">لا نتائج في الآيات</div>';
    }
    html += res.map(function (fi) {
      var loc = locate(fi), txt = T[fi], nm = normWithMap(txt);
      var at = nm.n.indexOf(nq), body = esc(txt);
      if (at >= 0) {
        var s0 = nm.map[at], s1 = nm.map[at + nq.length - 1] + 1;
        body = esc(txt.slice(0, s0)) + '<mark>' + esc(txt.slice(s0, s1)) + '</mark>' + esc(txt.slice(s1));
      }
      if (body.length > 420) body = body.slice(0, 420) + '…';
      return '<button class="res" data-href="#/s/' + loc.s + '/' + loc.a + '">'
        + '<div class="res-top"><span>سورة ' + esc(sura(loc.s).name) + '</span><span>آية ' + ar(loc.a) + '</span></div>'
        + '<div class="res-txt">' + body + '</div></button>';
    }).join('');
    out.innerHTML = html;
    Array.prototype.forEach.call(out.querySelectorAll('[data-href]'), function (b) {
      b.addEventListener('click', function () { location.hash = b.dataset.href; });
    });
  }
  inp.addEventListener('input', function () { clearTimeout(t); t = setTimeout(draw, 160); });
  draw();
  setTimeout(function () { inp.focus(); }, 60);
}

/* ---------- العلامات ---------- */
function renderMarks(app) {
  var body;
  if (!S.marks.length) {
    body = '<div class="empty">' + ICON.mark + '<div>لا توجد علامات مرجعية بعد</div>'
      + '<div style="font-size:.82rem;margin-top:8px;line-height:1.8">اضغط زر «علّم هنا» تحت صفحة المصحف<br>أو «خيارات الآية» ثم «إضافة علامة مرجعية»</div></div>';
  } else {
    body = S.marks.map(function (m) {
      var t = verseText(m.s, m.a) || '';
      if (t.length > 150) t = t.slice(0, 150) + '…';
      var mp = m.p || pageOf(flatIndex(m.s, m.a));
      var mh = (m.m || 's') === 'p' ? '#/p/' + mp : '#/s/' + m.s + '/' + m.a;
      return '<div class="mark"><button class="mark-open" data-href="' + mh + '" data-j="' + m.s + ':' + m.a + '" data-p="' + mp + '">'
        + '<div class="mark-top"><b>' + esc(m.name) + '</b><span>صفحة ' + ar(mp) + ' · الجزء ' + ar(juzOf(flatIndex(m.s, m.a))) + '</span></div>'
        + '<div class="mark-txt">' + esc(t) + '</div>'
        + '<div class="mark-date">' + ICON.clock + '<span>' + mkDate(m.ts) + '</span></div></button>'
        + '<button class="mark-del" data-del="' + m.id + '" aria-label="حذف">' + ICON.trash + '</button></div>';
    }).join('');
  }
  app.innerHTML = '<header class="topbar solid"><div class="brand"><div class="brand-title">المفضلة</div>'
    + '<div class="brand-sub">' + ar(S.marks.length) + ' علامة مرجعية</div></div>' + gearBtn() + '</header>'
    + '<main class="shell">' + body + '</main>';
  Array.prototype.forEach.call(app.querySelectorAll('[data-href]'), function (b) {
    b.addEventListener('click', function () {
      if (b.dataset.j) {
        var jp = b.dataset.j.split(':');
        window.__jump = { s: parseInt(jp[0], 10), a: parseInt(jp[1], 10), p: parseInt(b.dataset.p, 10) };
      }
      location.hash = b.dataset.href;
    });
  });
  Array.prototype.forEach.call(app.querySelectorAll('[data-del]'), function (b) {
    b.addEventListener('click', function () {
      var id = +b.dataset.del;
      S.marks = S.marks.filter(function (m) { return m.id !== id; });
      LS.set('q.marks', S.marks);
      renderMarks(app); toast('حُذفت العلامة');
    });
  });
}

/* ---------- التحميل للعمل بدون إنترنت ---------- */
var OFFLINE_CACHE = 'nur-offline';
var OFFLINE_ASSETS = [
  './', './index.html', './app.css', './app.js', './manifest.webmanifest',
  './data/quran-meta.js', './data/quran-text.js', './data/hadith.js', './data/duas.js', './data/adhkar.js', './data/mushaf.js',
  './fonts/uthmanic-hafs.woff2', './fonts/amiri-quran.woff2', './fonts/noto-sans-arabic.woff2',
  './fonts/cairo-arabic.woff2', './fonts/cairo-latin.woff2',
  './icons/2-hidaya7-192.png', './icons/1-hidaya7-512.png', './icons/3-hidaya7-maskable-512.png',
  './icons/4-hidaya7-apple-touch-icon.png', './icons/5-hidaya7-favicon-48.png', './icons/6-hidaya7-favicon-32.png'
];
(function () {
  for (var i = 1; i <= 604; i++) OFFLINE_ASSETS.push('./fonts/qcf/p' + i + '.woff2');
})();
function offlineInfo() {
  try { return JSON.parse(LS.get('q.offline') || 'null'); } catch (e) { return null; }
}
function canCache() { return ('caches' in window) && window.isSecureContext; }
function downloadOffline(prog) {
  var total = OFFLINE_ASSETS.length, done = 0;
  return caches.open(OFFLINE_CACHE).then(function (c) {
    return OFFLINE_ASSETS.reduce(function (chain, u) {
      return chain.then(function () {
        return fetch(u, { cache: 'reload' }).then(function (r) {
          if (!r || !r.ok) throw new Error(u);
          return c.put(u, r.clone()).then(function () {
            done++;
            if (prog) prog(done / total);
          });
        });
      });
    }, Promise.resolve());
  }).then(function () {
    LS.set('q.offline', JSON.stringify({ v: 1, at: Date.now() }));
    return true;
  });
}
function offlineCard() {
  var inf = offlineInfo();
  return '<div class="card" id="offcard">'
    + '<div class="set"><div><div class="set-t">العمل بدون إنترنت</div>'
    + '<div class="set-s">' + (inf
      ? 'محمّل ✓ — النص وخطوط الصفحات محفوظة على جهازك'
      : 'نزّل النص وخطوط المصحف مرة واحدة، وبعدها التطبيق يشتغل بدون نت') + '</div></div>'
    + '<div class="row-end">' + (inf ? '<span class="dl-ok">✓</span>' : '') + '</div></div>'
    + '<div class="dl">'
    + '<button class="dl-btn" id="dlgo">' + (inf ? 'تحديث المحتوى' : 'تحميل التطبيق للعمل بدون إنترنت') + '</button>'
    + '<div class="dl-bar" id="dlbar" hidden><i id="dlfill"></i></div>'
    + '<div class="dl-st" id="dlst" hidden></div>'
    + '</div>'
    + '<div class="dl-note">الصوت يحتاج إنترنت ولا يُحمَّل. باقي التطبيق — المصحف والأحاديث والأدعية والبحث — يعمل أوفلاين. الحجم حوالي ٥٠ ميجابايت لأن التحميل يشمل خطوط صفحات المصحف كلها (٦٠٤ خط) لتشتغل برسم المدينة بدون نت. سيب التحميل يكمل من غير ما تقفل التطبيق؛ لو المتصفح رفض الحفظ اتأكد إن على جهازك مساحة كافية.</div>'
    + '</div>';
}
function startDownload(app) {
  var bar = $('#dlbar'), fill = $('#dlfill'), st = $('#dlst'), btn = $('#dlgo');
  if (!bar || !btn) return;
  if (!canCache()) {
    st.hidden = false; st.className = 'dl-st err';
    st.textContent = 'المتصفح لا يسمح بالحفظ للأوفلاين هنا. افتح التطبيق على https أو ثبّته على الشاشة الرئيسية.';
    return;
  }
  btn.disabled = true;
  bar.hidden = false; fill.style.width = '0'; st.hidden = false; st.className = 'dl-st';
  st.textContent = 'جاري التحميل… ' + ar(0) + '٪';
  downloadOffline(function (p) {
    var pct = Math.round(p * 100);
    fill.style.width = pct + '%';
    st.textContent = 'جاري التحميل… ' + ar(pct) + '٪';
  }).then(function () {
    fill.style.width = '100%';
    st.className = 'dl-st ok';
    st.textContent = 'تم التحميل — التطبيق شغال بدون إنترنت';
    btn.disabled = false;
    toast('تم التحميل — التطبيق شغال بدون إنترنت');
    setTimeout(function () { if (app && document.getElementById('dlgo')) renderSettings(app); }, 1800);
  }).catch(function (e) {
    var quota = e && (e.name === 'QuotaExceededError' || String(e).indexOf('Quota') >= 0);
    st.className = 'dl-st err';
    st.textContent = quota
      ? 'مساحة الجهاز غير كافية للحفظ. فضّي مساحة وحاول تاني.'
      : 'التحميل لم يكتمل. اتأكد إن النت شغال وحاول تاني.';
    btn.disabled = false;
  });
}

/* ---------- الإعدادات ---------- */
function aboutRow(k, v) {
  return '<div class="about-row"><span class="about-k">' + k + '</span><span class="about-v">' + esc(v) + '</span></div>';
}
function renderSettings(app) {
  var themeBtns = [['auto', 'تلقائي'], ['light', 'نهاري'], ['dark', 'ليلي']].map(function (t) {
    return '<button data-theme="' + t[0] + '" aria-pressed="' + (S.theme === t[0] ? 'true' : 'false') + '">' + t[1] + '</button>';
  }).join('');
  var recRows = RECITERS.map(function (r) {
    return '<button class="set" data-rec="' + r.id + '" style="width:100%;text-align:right">'
      + '<span><span class="set-t">' + r.name + '</span></span>'
      + '<span class="row-end">' + (S.reciter === r.id ? '✓' : '') + '</span></button>';
  }).join('');
  app.innerHTML = '<header class="topbar solid"><div class="brand"><div class="brand-title">الإعدادات</div>'
    + '<div class="brand-sub">القراءة والمظهر والصوت</div></div>' + gearBtn() + '</header><main class="shell">'
    + '<div class="card"><a class="set qb-link" href="#/qibla">'
    + '<span><span class="set-t">اتجاه القبلة</span>'
    + '<span class="set-s">بوصلة تشير إلى الكعبة من موقعك</span></span>'
    + '<span class="row-end">' + ICON.compass + '</span></a></div>'
    + ptCard()
    + '<div class="card"><div class="set"><div><div class="set-t">المظهر</div>'
    + '<div class="set-s">الوضع الليلي مريح للقراءة ليلًا</div></div>'
    + '<div class="seg" id="themebtns">' + themeBtns + '</div></div>'
    + '<div class="set"><div><div class="set-t">حجم خط المصحف</div>'
    + '<div class="set-s">' + ar(S.fs) + ' بكسل</div></div>'
    + '<div class="stepper"><button data-fs="-2" aria-label="أصغر">−</button>'
    + '<button data-fs="2" aria-label="أكبر">+</button></div></div>'
    + '<div class="preview">' + esc(M.basmala) + '</div></div>'
    + '<div class="card"><div class="set"><div><div class="set-t">القارئ</div>'
    + '<div class="set-s">يُستخدم في تشغيل الآيات</div></div><div class="row-end">' + reciter().name + '</div></div>'
    + recRows + '</div>'
    + '<div class="card"><div class="set"><div><div class="set-t">التفسير الافتراضي</div>'
    + '<div class="set-s">يُفتح عند الضغط على «التفسير»</div></div><div class="row-end">' + esc(tafsirSel().short) + '</div></div>'
    + TAFSIRS.map(function (t) {
      return '<button class="set" data-tfs="' + t.id + '" style="width:100%;text-align:right">'
        + '<span><span class="set-t">' + esc(t.name) + '</span>'
        + '<span class="set-s">' + esc(t.author) + '</span></span>'
        + '<span class="row-end">' + (parseInt(S.tfs, 10) === t.id ? '✓' : '') + '</span></button>';
    }).join('') + '</div>'
    + '<div class="card"><div class="set"><div><div class="set-t">تشخيص الصوت</div>'
    + '<div class="set-s">اضغط «جرّب» واقرأ الأسطر لو الصوت ما اشتغلش</div></div>'
    + '<div class="diag-btns"><button class="chip" id="diaghelp">مش سامع؟</button>'
    + '<button class="chip" id="diagbeep">نغمة</button>'
    + '<button class="chip" id="diagplay">آية</button></div></div>'
    + '<div class="diag" id="diag"></div>'
    + '<div class="diag-note">سمعت النغمة وما سمعتش الآية؟ المشكلة في ملف الصوت. ما سمعتش الاتنين؟ يبقى صوت الموقع محجوب في كروم أو مخرج صوت التطبيق — اضغط «مش سامع؟».</div></div>'
    + offlineCard()
    + '<div class="card"><div class="about" id="about"><b>عن التطبيق</b>'
    + '<div class="about-credit">إعداد وتطوير: د. عمرو الغفاري</div>'
    + '<div class="about-ver">التحديث: ' + APP_VER + '</div>'
    + '<div class="about-rows">'
    + aboutRow('الإصدار', '١.٠ (' + APP_VER + ')')
    + aboutRow('النص القرآني', 'QPC Hafs — مصحف المدينة، مجمع الملك فهد لطباعة المصحف الشريف')
    + aboutRow('الخط', 'KFGQPC Uthmanic Script HAFS')
    + aboutRow('الصوت', 'everyayah.com — تلاوة آية بآية (يحتاج إنترنت)')
    + aboutRow('التفسير', 'التفسير الميسر وابن كثير والسعدي — quran.com (يُحمَّل مرة واحدة ثم يبقى محفوظًا)')
    + aboutRow('تخريج الأحاديث', 'sunnah.com')
    + aboutRow('الأذان', 'تسجيل أذان الحرم المكي — Seyfula Islam، ويكيميديا كومنز، رخصة CC BY 3.0')
    + aboutRow('المحتوى', '١١٤ سورة · ٦٢٣٦ آية · ٣٠ جزءًا · ٦٠٤ صفحات')
    + '</div>'
    + '<div class="about-note">بقية التطبيق يعمل أوفلاين بالكامل، وكل حفظك على جهازك.</div></div></div>'
    + (/Android/i.test(navigator.userAgent || '')
        ? '<div class="card"><a class="set" id="openchrome" href="' + chromeIntent() + '" style="width:100%;text-align:right;display:flex;justify-content:space-between;align-items:center;gap:10px;text-decoration:none">'
          + '<span><span class="set-t">الصوت مش شغال في التطبيق؟</span>'
          + '<span class="set-s">افتح نفس الصفحة في كروم — الصوت شغال هناك</span></span>'
          + '<span class="row-end">افتح في كروم</span></a></div>'
        : '')
    + '<div class="card"><button class="set" id="cleardata" style="width:100%;text-align:right">'
    + '<span class="danger">مسح كل البيانات المحفوظة</span><span class="row-end">' + ICON.trash + '</span></button></div>'
    + '</main>';
  paintDiag();
  var dhelp = document.getElementById('diaghelp');
  if (dhelp) dhelp.addEventListener('click', noSoundHelp);
  var dbeep = document.getElementById('diagbeep');
  if (dbeep) dbeep.addEventListener('click', beepTest);
  var dplay = document.getElementById('diagplay');
  if (dplay) dplay.addEventListener('click', function () {
    playAyah(1, 1, true);
    setTimeout(paintDiag, 1200); setTimeout(paintDiag, 3400);
  });
  var dbox = document.getElementById('diag');
  if (dbox) dbox.addEventListener('click', function () {
    copyText(diagRows().map(function (r) { return r[0] + ': ' + r[1]; }).join('\n'));
  });
  $('#themebtns').addEventListener('click', function (e) {
    var b = e.target.closest('[data-theme]');
    if (!b) return;
    S.theme = b.dataset.theme; LS.set('q.theme', S.theme); applyTheme(); renderSettings(app);
  });
  app.addEventListener('click', function (e) {
    var fsb = e.target.closest('[data-fs]');
    if (fsb) {
      S.fs = Math.max(20, Math.min(44, S.fs + parseInt(fsb.dataset.fs, 10)));
      LS.set('q.fs', S.fs); applyTheme(); renderSettings(app); return;
    }
    var rb = e.target.closest('[data-rec]');
    if (rb) { S.reciter = rb.dataset.rec; LS.set('q.reciter', S.reciter); renderSettings(app); toast('تم اختيار ' + reciter().name); return; }
    var tb = e.target.closest('[data-tfs]');
    if (tb) { S.tfs = parseInt(tb.dataset.tfs, 10); LS.set('q.tfs', S.tfs); renderSettings(app); toast('التفسير الافتراضي: ' + tafsirSel().short); return; }
  });
  var oc = document.getElementById('openchrome');
  if (oc) oc.addEventListener('click', function (e) {
    e.preventDefault();
    try { location.href = oc.getAttribute('href'); } catch (err) {}
    setTimeout(function () { if (!document.hidden) toast('لو كروم ما فتحش، افتح اللينك من المتصفح'); }, 1600);
  });
  var dlg = document.getElementById('dlgo');
  if (dlg) dlg.addEventListener('click', function () { startDownload(app); });
  $('#cleardata').addEventListener('click', function () {
    openSheet('<div class="sheet-grip"></div><div class="sheet-title">مسح العلامات وآخر موضع والإعدادات؟</div>'
      + '<button class="sheet-act warn" data-act="yes">' + ICON.trash + ' نعم، امسح الكل</button>');
    $('#sheet').addEventListener('click', function (e) {
      if (!e.target.closest('[data-act="yes"]')) return;
      LS.del('q.last'); LS.del('q.marks'); LS.del('q.theme'); LS.del('q.fs'); LS.del('q.reciter');
      S.last = null; S.marks = []; S.theme = 'auto'; S.fs = 28; S.reciter = 'alafasy';
      closeSheet(); applyTheme(); renderSettings(app); toast('تم المسح');
    });
  });
  ptWire(app);
}

/* ---------- الأحاديث ---------- */
function hadithSource(h) {
  var s = esc(h.book);
  if (h.num) s += ' · ' + ar(h.num);
  return s;
}
function renderHadith(app) {
  var q = '';
  app.innerHTML = '<header class="topbar solid"><div class="brand"><div class="brand-title">أحاديث</div>'
    + '<div class="brand-sub">' + ar(HAD.length) + ' حديثًا صحيحًا بتخريجه</div></div>' + gearBtn() + '</header>'
    + '<main class="shell"><div class="searchbar">' + ICON.search
    + '<input id="q" type="search" placeholder="ابحث في الأحاديث…" autocomplete="off" spellcheck="false"></div>'
    + '<div id="out"></div></main>';
  var inp = $('#q'), out = $('#out'), t = 0;
  function draw() {
    var needle = norm(inp.value.trim());
    var list = HAD.filter(function (h) {
      if (!needle) return true;
      return norm(h.text + ' ' + (h.bab || '') + ' ' + h.book).indexOf(needle) >= 0;
    });
    if (!list.length) { out.innerHTML = '<div class="empty">لا توجد نتائج</div>'; return; }
    var html = '', bab = null;
    list.forEach(function (h) {
      if (h.bab !== bab) { bab = h.bab; html += '<div class="group-label">' + esc(bab || 'أحاديث') + '</div>'; }
      html += '<article class="hcard" data-id="' + h.id + '">'
        + '<div class="hcard-text">' + esc(h.text) + '</div>'
        + '<div class="hcard-foot"><span class="hcard-src">' + hadithSource(h) + (h.grade ? ' · ' + esc(h.grade) : '') + '</span>'
        + '<span class="hcard-acts"><button data-copy="' + h.id + '" aria-label="نسخ">' + ICON.copy + '</button>'
        + '<button data-share="' + h.id + '" aria-label="مشاركة">' + ICON.share + '</button></span></div>'
        + '</article>';
    });
    out.innerHTML = html;
  }
  out.addEventListener('click', function (e) {
    var c = e.target.closest('[data-copy]'), sh = e.target.closest('[data-share]');
    if (!c && !sh) return;
    var id = +(c || sh).dataset[(c ? 'copy' : 'share')];
    var h = HAD.filter(function (x) { return x.id === id; })[0];
    if (!h) return;
    var txt = h.text + '\n— ' + h.book + (h.num ? ' · ' + h.num : '') + (h.grade ? ' (' + h.grade + ')' : '');
    if (c) copyText(txt); else shareText(txt);
  });
  inp.addEventListener('input', function () { clearTimeout(t); t = setTimeout(draw, 140); });
  draw();
}

/* ---------- الأدعية ---------- */
function renderDuas(app) {
  app.innerHTML = '<header class="topbar solid"><div class="brand"><div class="brand-title">أدعية</div>'
    + '<div class="brand-sub">' + ar(DUA.length) + ' دعاءً نبويًا وقرآنيًا</div></div>' + gearBtn() + '</header>'
    + '<main class="shell"><div class="searchbar">' + ICON.search
    + '<input id="q" type="search" placeholder="ابحث في الأدعية…" autocomplete="off" spellcheck="false"></div>'
    + '<div id="out"></div></main>';
  var inp = $('#q'), out = $('#out'), t = 0;
  function draw() {
    var needle = norm(inp.value.trim());
    var list = DUA.filter(function (d) {
      if (!needle) return true;
      return norm(d.text + ' ' + (d.bab || '') + ' ' + (d.source || '')).indexOf(needle) >= 0;
    });
    if (!list.length) { out.innerHTML = '<div class="empty">لا توجد نتائج</div>'; return; }
    var html = '', bab = null;
    list.forEach(function (d) {
      if (d.bab !== bab) { bab = d.bab; html += '<div class="group-label">' + esc(bab || 'أدعية') + '</div>'; }
      html += '<article class="hcard" data-id="' + d.id + '">'
        + '<div class="hcard-text">' + esc(d.text) + '</div>'
        + '<div class="hcard-foot"><span class="hcard-src">' + esc(arDigits(d.source)) + '</span>'
        + '<span class="hcard-acts"><button data-copy="' + d.id + '" aria-label="نسخ">' + ICON.copy + '</button>'
        + '<button data-share="' + d.id + '" aria-label="مشاركة">' + ICON.share + '</button></span></div>'
        + '</article>';
    });
    out.innerHTML = html;
  }
  out.addEventListener('click', function (e) {
    var c = e.target.closest('[data-copy]'), sh = e.target.closest('[data-share]');
    if (!c && !sh) return;
    var id = +(c || sh).dataset[(c ? 'copy' : 'share')];
    var d = DUA.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var txt = d.text + '\n— ' + d.source;
    if (c) copyText(txt); else shareText(txt);
  });
  inp.addEventListener('input', function () { clearTimeout(t); t = setTimeout(draw, 140); });
  draw();
}

/* ---------- أذكار الصباح والمساء ---------- */
function adkMode() {
  var h = new Date().getHours();
  return (h >= 4 && h < 15) ? 'sabah' : 'masa';
}
function renderAdhkar(app, sub) {
  var meta = ADK.meta || {}, all = ADK.items || [];
  var mode = (sub === 'sabah' || sub === 'masa') ? sub : adkMode();
  var isMasa = mode === 'masa';
  var list = all.filter(function (d) {
    return d.period === 'both' || d.period === (isMasa ? 'evening' : 'morning');
  });
  app.innerHTML = '<header class="topbar solid"><div class="brand">'
    + '<div class="brand-title">أذكار الصباح والمساء</div>'
    + '<div class="brand-sub">' + ar(all.length) + ' ذكرًا · من «حصن المسلم»</div></div>' + gearBtn() + '</header>'
    + '<main class="shell">'
    + '<div class="adk-src">'
    + '<b>' + esc(meta.book || '') + '</b><br>'
    + esc(meta.author || '') + ' · الفصل ' + esc(meta.chapter || '') + '<br>'
    + 'البنود ' + esc(meta.items || '') + ' · ص ' + esc(meta.pages || '')
    + '<br>النص والتخريج كما في الطبعة المنشورة، ومع كل ذكر رقم الحديث في مصدره وحكم المؤلف على الإسناد.'
    + (meta.url ? '<br><a href="' + esc(meta.url) + '" target="_blank" rel="noopener">صفحة الكتاب في المكتبة الشاملة</a>' : '')
    + '</div>'
    + '<nav class="adk-seg">'
    + '<a href="#/adhkar/sabah"' + (isMasa ? '' : ' class="on"') + '>الصباح</a>'
    + '<a href="#/adhkar/masa"' + (isMasa ? ' class="on"' : '') + '>المساء</a>'
    + '</nav>'
    + '<div class="adk-hint">' + ar(list.length) + ' ذكرًا في أذكار ' + (isMasa ? 'المساء' : 'الصباح') + '</div>'
    + '<div id="out"></div></main>';
  var out = $('#out');
  var html = '';
  list.forEach(function (d) {
    html += '<article class="hcard adk" data-id="' + d.id + '">'
      + '<div class="adk-top"><span class="adk-no">حصن المسلم · ' + esc(d.no) + '</span>'
      + '<span class="adk-count">' + esc(d.countLabel) + '</span></div>'
      + '<div class="adk-text">' + esc(d.text) + '</div>';
    (d.evening || []).forEach(function (n) {
      html += '<div class="adk-eve"><span>وإذا أمسى قال</span>«' + esc(n) + '»</div>';
    });
    if (d.fadl) html += '<div class="adk-fadl"><b>فضل الذكر:</b> «' + esc(d.fadl) + '»</div>';
    html += '<div class="adk-ref"><b>التخريج</b>' + esc(d.ref) + '</div>'
      + '<div class="hcard-foot"><span class="hcard-src">ص ' + esc(d.page) + ' · حصن المسلم</span>'
      + '<span class="hcard-acts"><button data-copy="' + d.id + '" aria-label="نسخ">' + ICON.copy + '</button>'
      + '<button data-share="' + d.id + '" aria-label="مشاركة">' + ICON.share + '</button></span></div>'
      + '</article>';
  });
  out.innerHTML = html || '<div class="empty">لا توجد أذكار</div>';
  out.addEventListener('click', function (e) {
    var c = e.target.closest('[data-copy]'), sh = e.target.closest('[data-share]');
    if (!c && !sh) return;
    var id = +(c || sh).dataset[(c ? 'copy' : 'share')];
    var d = list.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var txt = d.text;
    (d.evening || []).forEach(function (n) { txt += '\nوإذا أمسى قال: «' + n + '»'; });
    txt += '\n— ' + (meta.book || '') + '، ' + d.no + ' (ص ' + d.page + ')\n' + d.ref;
    if (c) copyText(txt); else shareText(txt);
  });
}

/* ---------- القبلة ---------- */
var KAABA = { lat: 21.422487, lon: 39.826206 };
var QB = {
  on: false, pos: null, posTs: 0, posAcc: null, bearing: null, dist: null,
  h: null, ht: null, acc: null, hasAbs: false, listening: false,
  motion: 'idle', loc: 'idle', waitT: 0, textT: 0
};
function qbRad(d) { return d * Math.PI / 180; }
function qbNorm(x) { x = x % 360; return x < 0 ? x + 360 : x; }
/* الزاوية الابتدائية للدائرة العظمى من الموقع إلى الكعبة */
function qbBearing(lat, lon) {
  var p1 = qbRad(lat), p2 = qbRad(KAABA.lat), dl = qbRad(KAABA.lon - lon);
  var y = Math.sin(dl) * Math.cos(p2);
  var x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return qbNorm(Math.atan2(y, x) * 180 / Math.PI);
}
function qbDistance(lat, lon) {
  var p1 = qbRad(lat), p2 = qbRad(KAABA.lat), dp = p2 - p1, dl = qbRad(KAABA.lon - lon);
  var a = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function qbDir(b) {
  var n = ['الشمال', 'شمال شرق', 'الشرق', 'جنوب شرق', 'الجنوب', 'جنوب غرب', 'الغرب', 'شمال غرب'];
  return n[Math.round(qbNorm(b) / 45) % 8];
}
function qbCoord(lat, lon) {
  return ar(Math.abs(lat).toFixed(3)) + '° ' + (lat >= 0 ? 'شمال' : 'جنوب')
    + ' · ' + ar(Math.abs(lon).toFixed(3)) + '° ' + (lon >= 0 ? 'شرق' : 'غرب');
}
function qbSetTxt(id, v) { var el = document.getElementById(id); if (el && el.textContent !== v) el.textContent = v; }
function qbShow(id, on) { var el = document.getElementById(id); if (el) el.hidden = !on; }
function qbDeg(x) { return ar(Math.round(qbNorm(x))); }

function qbStart() {
  QB.on = true; QB.hasAbs = false; QB.h = null; QB.ht = null; QB.acc = null;
  QB.motion = 'idle'; QB.loc = 'idle';
  var saved = LS.get('q.qbpos', null);
  if (saved && typeof saved.lat === 'number' && typeof saved.lon === 'number' && saved.ts && Date.now() - saved.ts < 30 * 864e5) {
    QB.pos = { lat: saved.lat, lon: saved.lon };
    QB.posTs = saved.ts;
    QB.bearing = qbBearing(saved.lat, saved.lon);
    QB.dist = qbDistance(saved.lat, saved.lon);
    QB.loc = 'cached';
  }
  qbPaint();
  qbLocate();
  qbMotionInit();
}
function qbUnlisten() {
  QB.listening = false;
  clearTimeout(QB.waitT);
  window.removeEventListener('deviceorientationabsolute', qbOnOrient, true);
  window.removeEventListener('deviceorientation', qbOnOrient, true);
}
function qbStop() {
  if (!QB.on) return;
  QB.on = false; QB.h = null; QB.ht = null; QB.acc = null; QB.motion = 'idle';
  qbUnlisten();
}
function qbLocate() {
  if (!navigator.geolocation) { QB.loc = 'unsupported'; qbPaint(); return; }
  if (QB.bearing == null) { QB.loc = 'asking'; qbPaint(); }
  try {
    navigator.geolocation.getCurrentPosition(function (p) {
      QB.pos = { lat: p.coords.latitude, lon: p.coords.longitude };
      QB.posAcc = p.coords.accuracy || null;
      QB.posTs = Date.now();
      QB.bearing = qbBearing(QB.pos.lat, QB.pos.lon);
      QB.dist = qbDistance(QB.pos.lat, QB.pos.lon);
      QB.loc = 'ok';
      LS.set('q.qbpos', { lat: QB.pos.lat, lon: QB.pos.lon, ts: QB.posTs });
      qbPaint();
    }, function (err) {
      QB.loc = (err && err.code === 1) ? 'denied' : 'error';
      qbPaint();
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 });
  } catch (e) { QB.loc = 'error'; qbPaint(); }
}
function qbMotionInit() {
  if (QB.listening) return;
  var DOE = window.DeviceOrientationEvent;
  if (!DOE) { QB.motion = 'unsupported'; qbPaint(); return; }
  if (typeof DOE.requestPermission === 'function') { QB.motion = 'need-permission'; qbPaint(); return; }
  qbListen();
}
function qbAskMotion() {
  var DOE = window.DeviceOrientationEvent;
  if (!DOE) { QB.motion = 'unsupported'; qbPaint(); return; }
  if (typeof DOE.requestPermission !== 'function') { qbListen(); return; }
  try {
    DOE.requestPermission().then(function (r) {
      if (r === 'granted') { QB.motion = 'idle'; qbListen(); }
      else { QB.motion = 'denied'; qbPaint(); }
    })['catch'](function () { QB.motion = 'denied'; qbPaint(); });
  } catch (e) { QB.motion = 'denied'; qbPaint(); }
}
function qbRetryMotion() {
  QB.h = null; QB.ht = null; QB.acc = null; QB.motion = 'idle';
  qbUnlisten();
  qbMotionInit();
  qbPaint();
}
function qbListen() {
  if (QB.listening) return;
  QB.listening = true;
  QB.motion = 'waiting';
  window.addEventListener('deviceorientationabsolute', qbOnOrient, true);
  window.addEventListener('deviceorientation', qbOnOrient, true);
  clearTimeout(QB.waitT);
  QB.waitT = setTimeout(function () {
    if (QB.on && QB.motion === 'waiting' && QB.h == null) { QB.motion = 'none'; qbPaint(); }
  }, 3000);
  qbPaint();
}
function qbOnOrient(e) {
  if (!QB.on || !e) return;
  var so = 0;
  if (window.screen && screen.orientation && typeof screen.orientation.angle === 'number') so = screen.orientation.angle;
  else if (typeof window.orientation === 'number') so = window.orientation;
  var h = null, acc = null;
  if (typeof e.webkitCompassHeading === 'number' && isFinite(e.webkitCompassHeading) && e.webkitCompassHeading >= 0) {
    h = e.webkitCompassHeading;
    if (typeof e.webkitCompassAccuracy === 'number') acc = e.webkitCompassAccuracy;
  } else if (e.absolute === true && typeof e.alpha === 'number' && isFinite(e.alpha)) {
    h = 360 - e.alpha;
    QB.hasAbs = true;
  } else {
    return; /* alpha نسبي: مالوش علاقة بالشمال، مش بنستخدمه */
  }
  clearTimeout(QB.waitT);
  QB.acc = acc;
  QB.motion = 'ok';
  h = qbNorm(h + so);
  if (QB.h == null) { QB.h = h; QB.ht = h; }
  else {
    QB.ht = h;
    var d = ((QB.ht - QB.h + 540) % 360) - 180;   /* أقصر قوس من القراءة الحالية */
    QB.h = qbNorm(QB.h + d * 0.35);
  }
  var g = document.getElementById('qbdialg');
  if (g) g.setAttribute('transform', 'rotate(' + (-QB.h).toFixed(1) + ' 150 150)');
  var now = Date.now();
  if (now - QB.textT > 120) { QB.textT = now; qbPaint(); }
}
function qbPaint() {
  if (!QB.on) return;
  var h = QB.h, bear = QB.bearing, hasBear = (bear != null);
  var g = document.getElementById('qbdialg');
  var nd = document.getElementById('qbneedle');
  var wrap = document.getElementById('qbwrap');
  if (nd) {
    nd.setAttribute('transform', 'rotate(' + (hasBear ? bear.toFixed(1) : '0') + ' 150 150)');
    nd.style.opacity = hasBear ? '1' : '.3';
  }
  if (g && h == null) g.setAttribute('transform', 'rotate(0 150 150)');
  var aligned = (h != null && hasBear && Math.abs(((bear - h + 540) % 360) - 180) <= 5);
  if (wrap) {
    wrap.classList.toggle('aligned', aligned);
    wrap.classList.toggle('nohead', h == null);
  }
  var bb = document.getElementById('qbbear');
  if (bb) bb.className = hasBear ? '' : 'empty';
  qbSetTxt('qbbear', hasBear ? qbDeg(bear) : '—');
  qbSetTxt('qbbear2', hasBear ? qbDir(bear) : '');
  qbSetTxt('qbhead', h == null ? '—' : qbDeg(h) + ' درجة · ' + qbDir(h));
  qbSetTxt('qbacc', (QB.acc == null || QB.acc < 0) ? '—' : '±' + ar(Math.round(QB.acc)) + ' درجة');
  qbSetTxt('qbdist', QB.dist == null ? '—' : ar(Math.round(QB.dist)) + ' كم');
  qbSetTxt('qbpos', QB.pos ? qbCoord(QB.pos.lat, QB.pos.lon) : '—');
  qbSetTxt('qbposage', QB.posTs ? agoAr(QB.posTs) : '');
  qbSetTxt('qblocacc', QB.posAcc ? 'دقة ±' + ar(Math.round(QB.posAcc)) + ' م' : '');

  var msg, cls;
  if (!hasBear) {
    if (QB.loc === 'denied') { msg = 'المتصفح رفض إذن الموقع، ومش نقدر نحسب القبلة من غير إحداثياتك. من إعدادات المتصفح اسمح بالموقع للموقع ده، وبعدها اضغط «تحديد الموقع تاني».'; cls = 'warn'; }
    else if (QB.loc === 'unsupported') { msg = 'المتصفح ده مش بيدعم تحديد الموقع، فمش نقدر نحسب اتجاه القبلة.'; cls = 'warn'; }
    else if (QB.loc === 'error') { msg = 'معرفناش نحدد موقعك. اتأكد إن الـ GPS شغال وانت في مكان مفتوح، وجرّب تاني.'; cls = 'warn'; }
    else { msg = 'جاري تحديد موقعك…'; cls = 'muted'; }
  } else if (h != null) {
    if (aligned) { msg = 'أنت في اتجاه القبلة ✓'; cls = 'good'; }
    else { msg = 'لف بالهاتف لحد ما السهم الذهبي يطلع لفوق.'; cls = 'ok'; }
  } else if (QB.motion === 'need-permission') {
    msg = 'لازم تسمح للتطبيق يقرأ حساسات الحركة عشان البوصلة تشتغل.'; cls = 'warn';
  } else if (QB.motion === 'denied') {
    msg = 'المتصفح رفض إذن حساسات الحركة. من إعدادات المتصفح اسمح بالحركة والاتجاه للموقع ده، وبعدها اضغط «جرّب تاني».'; cls = 'warn';
  } else if (QB.motion === 'unsupported' || QB.motion === 'none') {
    msg = 'الهاتف أو المتصفح ده مش بيوفّر بوصلة مغناطيسية، فمش هنقدر نلف الدايرة مع حركتك. الاتجاه المعروض بالنسبة للشمال: فوق الشاشة هو الشمال، والقبلة على ' + qbDeg(bear) + ' درجة منه.'; cls = 'warn';
  } else {
    msg = 'جاري قراءة البوصلة… حرّك الهاتف شوية.'; cls = 'muted';
  }
  var st = document.getElementById('qbstate');
  if (st) {
    if (st.textContent !== msg) st.textContent = msg;
    st.className = 'qb-state ' + cls;
  }
  var warn = document.getElementById('qbwarn');
  if (warn) {
    var bad = (QB.acc != null && (QB.acc < 0 || QB.acc > 20));
    var txt = bad ? 'دقة البوصلة ضعيفة دلوقتي. حرّك الهاتف على شكل رقم ٨ في الهوا، وابعد عن أي حديد أو مغناطيس أو أجهزة كهربائية، وبعدها ارجع للصفحة.' : '';
    if (warn.textContent !== txt) warn.textContent = txt;
    warn.hidden = !txt;
  }
  qbShow('qbperm', QB.motion === 'need-permission' || QB.motion === 'denied' || QB.motion === 'none');
  var pb = document.getElementById('qbperm');
  if (pb) qbSetTxt('qbperm', QB.motion === 'need-permission' ? 'تفعيل البوصلة' : (QB.motion === 'denied' ? 'جرّب تاني' : 'جرّب قراءة البوصلة'));
  qbShow('qbloc', QB.loc === 'denied' || QB.loc === 'error');
}
function renderQibla(app) {
  var ticks = '';
  for (var i = 0; i < 72; i++) {
    var a = i * 5, long = (a % 30 === 0), mid = (a % 10 === 0);
    var r2 = 130 - (long ? 16 : (mid ? 11 : 7));
    var rd = (a - 90) * Math.PI / 180;
    ticks += '<line class="tk' + (long ? ' tk-l' : (mid ? ' tk-m' : '')) + '"'
      + ' x1="' + (150 + Math.cos(rd) * 130).toFixed(1) + '" y1="' + (150 + Math.sin(rd) * 130).toFixed(1)
      + '" x2="' + (150 + Math.cos(rd) * r2).toFixed(1) + '" y2="' + (150 + Math.sin(rd) * r2).toFixed(1) + '"/>';
  }
  app.innerHTML = '<header class="topbar solid"><button class="icon-btn" id="back" aria-label="رجوع">' + ICON.back + '</button>'
    + '<div class="brand"><div class="brand-title">اتجاه القبلة</div>'
    + '<div class="brand-sub">من موقعك إلى الكعبة</div></div>'
    + gearBtn() + '</header>'
    + '<main class="shell">'
    + '<div class="qb-card">'
    + '<div class="qb-wrap" id="qbwrap">'
    + '<svg class="qb-svg" viewBox="0 0 300 300" aria-hidden="true">'
    + '<path class="qb-ahead" d="M150 0 L158 13 L142 13 Z"/>'
    + '<circle class="qb-ring" cx="150" cy="150" r="136"/>'
    + '<g id="qbdialg">'
    + '<circle class="qb-face" cx="150" cy="150" r="130"/>'
    + ticks
    + '<text class="qb-lb qb-lb-n" x="150" y="58">شمال</text>'
    + '<text class="qb-lb" x="250" y="154">شرق</text>'
    + '<text class="qb-lb" x="150" y="254">جنوب</text>'
    + '<text class="qb-lb" x="50" y="154">غرب</text>'
    + '<g id="qbneedle" transform="rotate(0 150 150)">'
    + '<line class="qb-shaft" x1="150" y1="150" x2="150" y2="70"/>'
    + '<path class="qb-arrow" d="M150 44 L160 68 L150 62 L140 68 Z"/>'
    + '<g class="qb-kab"><rect class="qb-kab-b" x="137" y="7" width="26" height="26" rx="5"/>'
    + '<rect class="qb-kab-g" x="137" y="15" width="26" height="6"/></g>'
    + '</g>'
    + '</g>'
    + '</svg>'
    + '<div class="qb-hub"></div>'
    + '</div>'
    + '<div class="qb-read">'
    + '<div class="qb-bear"><b id="qbbear">—</b><span id="qbbear2"></span></div>'
    + '<div class="qb-state muted" id="qbstate">جاري التجهيز…</div>'
    + '</div>'
    + '<div class="qb-acts"><button class="qb-btn" id="qbperm" hidden>تفعيل البوصلة</button>'
    + '<button class="qb-btn ghost" id="qbloc" hidden>تحديد الموقع تاني</button></div>'
    + '<div class="qb-warn" id="qbwarn" hidden></div>'
    + '</div>'
    + '<div class="card">'
    + '<div class="set"><div><div class="set-t">اتجاه هاتفك</div>'
    + '<div class="set-s">قراءة البوصلة المغناطيسية</div></div><div class="row-end" id="qbhead">—</div></div>'
    + '<div class="set"><div><div class="set-t">دقة البوصلة</div>'
    + '<div class="set-s">الفرق المتوقع بالدرجات</div></div><div class="row-end" id="qbacc">—</div></div>'
    + '<div class="set"><div><div class="set-t">المسافة إلى الكعبة</div>'
    + '<div class="set-s">على خط مستقيم</div></div><div class="row-end" id="qbdist">—</div></div>'
    + '<div class="set"><div><div class="set-t">موقعك</div>'
    + '<div class="set-s" id="qbpos">—</div><div class="set-s" id="qblocacc"></div></div>'
    + '<div class="row-end" id="qbposage"></div></div>'
    + '</div>'
    + '<div class="qb-note">'
    + '<b>إزاي بنحسبها:</b> الزاوية بين الشمال والخط المستقيم اللي بيوصل موقعك بالكعبة (خط الدائرة العظمى). الحساب بيتم على جهازك، ومفيش أي بيانات موقع بتتبعت لأي مكان.'
    + '<br><b>لو الشرق مش مضبوط:</b> البوصلة المغناطيسية بتتأثر بالمعادن والأجهزة. ابعد الهاتف عن أي حديد أو سماعات، ولو القراءة بتلف لوحدها حرّكه على شكل رقم ٨.'
    + '<br><b>لو مفيش بوصلة:</b> الاتجاه اللي فوق في الدايرة هو الشمال، والقبلة على الزاوية المكتوبة فوق منه.'
    + '</div>'
    + '</main>';
  var perm = document.getElementById('qbperm');
  if (perm) perm.addEventListener('click', function () {
    if (QB.motion === 'need-permission') qbAskMotion(); else qbRetryMotion();
  });
  var lc = document.getElementById('qbloc');
  if (lc) lc.addEventListener('click', function () { qbLocate(); });
  qbStart();
}

/* ---------- المشغل (DOM) ---------- */
function buildPlayer() {
  var el = document.createElement('div');
  el.id = 'player'; el.hidden = true;
  el.innerHTML = '<div class="pl-row">'
    + '<button id="pl-toggle" class="pl-btn" aria-label="تشغيل"></button>'
    + '<div class="pl-info"><div id="pl-name">—</div><div id="pl-rec">—</div>'
    + '<div class="pl-bar" id="pl-bar"><i></i></div></div>'
    + '<button id="pl-stop" class="pl-btn" aria-label="إيقاف">' + ICON.stop + '</button>'
    + '</div>';
  document.body.appendChild(el);
  player.el.id = 'qa';
  player.el.style.display = 'none';
  document.body.appendChild(player.el);
  $('#pl-toggle').addEventListener('click', toggleAudio);
  $('#pl-stop').addEventListener('click', function () { stopAudio(); });
  var bar = $('#pl-bar');
  bar.addEventListener('click', function (e) {
    if (!player.active || !player.el.duration) return;
    var r = bar.getBoundingClientRect();
    var x = (e.clientX - r.left) / r.width;
    player.el.currentTime = Math.max(0, Math.min(1, x)) * player.el.duration;
  });
}

/* ---------- اقتراح التثبيت ---------- */
var installEvent = null;
function isStandalone() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
}
function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function hideInstall() {
  var el = document.getElementById('install');
  if (el) el.hidden = true;
  document.body.classList.remove('has-install');
}
var installClosed = false;
function installDismissed() { return installClosed; }
function inAppBrowser() {
  return /Telegram|FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|Snapchat|MicroMessenger|Twitter/i.test(navigator.userAgent || '');
}
function androidWebView() {
  var ua = navigator.userAgent || '';
  if (!/Android/i.test(ua)) return false;
  if (inAppBrowser()) return true;
  return /; wv\)|Version\/4\.0/.test(ua) || /\bwv\b/.test(ua);
}
function chromeIntent() {
  var path = 'tecno-soft-academy.github.io/hidaya/?src=app';
  var fb = encodeURIComponent('https://' + path);
  return 'intent://' + path + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + fb + ';end';
}
function installSteps() {
  var ua = navigator.userAgent || '';
  if (isIOS()) return [
    'افتح الرابط في سفاري (مش من جوه تطبيق تاني)',
    'اضغط زر المشاركة في أسفل الشاشة',
    'اختار «إضافة إلى الشاشة الرئيسية» وبعدها «إضافة»'
  ];
  if (/firefox|fxios/i.test(ua)) return [
    'افتح قائمة المتصفح (⋮)',
    'اختار «تثبيت» أو «إضافة إلى الشاشة الرئيسية»',
    'أكّد التثبيت'
  ];
  if (/SamsungBrowser/i.test(ua)) return [
    'اضغط زر القائمة (☰) تحت',
    'اختار «إضافة صفحة إلى» ثم «الشاشة الرئيسية»',
    'أكّد «إضافة»'
  ];
  return [
    'افتح قائمة المتصفح ⋮ (تلات نقط) في أعلى اليمين',
    'اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»',
    'أكّد «تثبيت»'
  ];
}
function installHelp() {
  var steps = installSteps();
  var html = '<div class="sheet-grip"></div><div class="sheet-title">تثبيت هداية على جهازك</div>'
    + '<div class="ins-steps">' + steps.map(function (t, i) {
      return '<div class="ins-step"><b>' + ar(i + 1) + '</b><span>' + t + '</span></div>';
    }).join('') + '</div>'
    + '<button class="sheet-act" data-act="close">' + ICON.close + ' تم</button>';
  openSheet(html);
  $('#sheet').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (b && b.getAttribute('data-act') === 'close') closeSheet();
  });
}
function installHint() {
  // مفيش نافذة تثبيت: رسالة قصيرة، أو خطوات سفاري على آيفون
  if (isIOS() && !installEvent) { installHelp(); return; }
  toast('افتح قائمة المتصفح واختار «تثبيت التطبيق»');
}
function doInstall() {
  var ev = installEvent;
  if (!ev) { installHint(); return; }
  installEvent = null;
  var settled = false;
  var timer = setTimeout(function () { if (!settled) { installHint(); } }, 10000);
  try {
    ev.prompt();                       // نافذة التثبيت الأصلية على طول
    var ch = ev.userChoice;
    if (ch && ch.then) {
      ch.then(function (res) {
        settled = true; clearTimeout(timer);
        if (res && res.outcome === 'accepted') { LS.set('q.installed', 1); hideInstall(); closeSheet(); }
        else toast('التثبيت اتلغى، جرّب تاني');
      })['catch'](function () {
        settled = true; clearTimeout(timer); installHint();
      });
    } else { settled = true; clearTimeout(timer); }
  } catch (e) {
    settled = true; clearTimeout(timer);
    installHint();
  }
}
function showInstall() {
  if (isStandalone() || LS.get('q.installed') || installDismissed()) return;
  var el = document.getElementById('install');
  if (!el) return;
  var webview = androidWebView() || (/Android/i.test(navigator.userAgent || '') && !installEvent);
  var ios = isIOS() && !installEvent;
  el.innerHTML = '<div class="ins-ico">' + ICON.book + '</div>'
    + '<div class="ins-txt"><b>ثبّت هداية على جهازك</b>'
    + '<span>' + (webview ? 'بضغطة واحدة' : (ios ? 'اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»' : 'يفتح كتطبيق مستقل ويشتغل أوفلاين')) + '</span></div>'
    + (webview
        ? '<a class="ins-btn ins-btn-big" id="ins-go" href="' + chromeIntent() + '">افتح في كروم</a>'
        : '<button class="ins-btn' + (ios ? ' ins-btn-share' : '') + '" id="ins-go">' + (ios ? ICON.share : 'تثبيت') + '</button>')
    + '<button class="ins-x" id="ins-x" aria-label="إغلاق">' + ICON.close + '</button>';
  el.hidden = false;
  document.body.classList.add('has-install');
  var x = document.getElementById('ins-x');
  if (x) x.addEventListener('click', function () { installClosed = true; hideInstall(); });
  var go = document.getElementById('ins-go');
  if (go && go.tagName === 'A') {
    go.addEventListener('click', function (e) {
      e.preventDefault();
      try { location.href = go.getAttribute('href'); } catch (err) {}
      setTimeout(function () {
        if (!document.hidden) toast('لو كروم ما فتحش، افتح اللينك من المتصفح');
      }, 1600);
    });
  } else if (go) {
    go.addEventListener('click', doInstall);
  }
}
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  installEvent = e;
  showInstall();
});
window.addEventListener('appinstalled', function () { LS.set('q.installed', 1); hideInstall(); });

/* ---------- بدء ---------- */
applyTheme();
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
buildPlayer();
ptInit();
render();
setTimeout(showInstall, 1200);
if ('serviceWorker' in navigator) {
  var swReloaded = false, swPending = false, swReg = null;
  function checkUpdate() {
    if (!swReg) return;
    try { swReg.update(); } catch (e) {}
  }
  function reloadForUpdate() {
    /* لو التلاوة شغالة، استنى لحظة هادية: التطبيق في الخلفية أو الآية خلصت */
    if (player.active && player.el && !player.el.paused) { swPending = true; return; }
    location.reload();
  }
  navigator.serviceWorker.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.type === 'adhan-open') {
      if ((location.hash || '').indexOf('prayer') < 0) location.hash = '#/prayer';
    }
    if (d.type === 'push-changed') ptLog('push subscription changed by browser');
  });
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (swReloaded) return;
    swReloaded = true;
    reloadForUpdate();
  });
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      swReg = reg;
      checkUpdate();
      setInterval(checkUpdate, 15 * 60 * 1000);
    })['catch'](function () {});
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') { checkUpdate(); return; }
    if (swPending) { swPending = false; location.reload(); }
  });
  window.addEventListener('online', checkUpdate);
  window.addEventListener('focus', checkUpdate);
  player.el.addEventListener('ended', function () {
    if (swPending) { swPending = false; setTimeout(function () { location.reload(); }, 900); }
  });
}
})();
