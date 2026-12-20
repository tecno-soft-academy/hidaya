/* إرسال إشعار الأذان — بيشتغل من GitHub Actions كل ٥ دقايق.
   الفكرة: الـ cron بتاع GitHub بيتأخر. فبدل ما نبعت ساعة الصلاة على أمل إن الـ run
   ييجي في معاده، الـ run بيحسب الصلاة الجاية، ولو فاضل عليها أقل من HORIZON دقايق
   بيستنى لحد ثانية الصلاة بالظبط وبعدين يبعت. كده التأخير بتاع المجدول ما بيأثرش
   على وقت وصول الإشعار.

   المفاتيح والاشتراك بييجوا من أسرار الريبو (env)، والحالة (مين اتبعت خلاص)
   بتتسجل في data/push-state.json وبتتكتب بـ commit عشان ما يتكررش الإشعار. */
'use strict';

var path = require('path');
var fs = require('fs');
var cp = require('child_process');
var webpush = require('web-push');
var PRAYER = require(path.join(__dirname, '..', 'data', 'prayer.js'));

var ROOT = path.join(__dirname, '..');
var STATE_FILE = path.join(ROOT, 'data', 'push-state.json');

var HORIZON_MS = 15 * 60 * 1000;
var WINDOW_MS = 320 * 60 * 1000;   /* ٥ ساعات و٢٠ دقيقة، جوه مهلة الـ job (٣٥٠ دقيقة) */
var GRACE_MS = 4 * 60 * 1000;      /* لو اتأخرنا لحد ٤ دقايق بعد الصلاة، نبعت برضه */
var SITE = 'https://tecno-soft-academy.github.io/hidaya/';
/* للتجربة فقط: ADHAN_NOW بيثبّت الساعة، و DRY_RUN بيمنع الحجز والإرسال */
var DRY = !!process.env.DRY_RUN;
var VAPID_SUBJECT = 'https://tecno-soft-academy.github.io/hidaya/';

var AR = '٠١٢٣٤٥٦٧٨٩';
function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
function time12(h) {
  var mm = PRAYER.minutes(h);
  var hh = Math.floor(mm / 60) % 24, mi = mm % 60;
  var suf = hh < 12 ? 'ص' : 'م';
  var h12 = hh % 12; if (h12 === 0) h12 = 12;
  return ar(h12) + ':' + ar(('0' + mi).slice(-2)) + '\u00a0' + suf;
}
function log() {
  var a = Array.prototype.slice.call(arguments);
  console.log('[adhan] ' + a.join(' '));
}
function iso(ms) { return new Date(ms).toISOString(); }
function localClock(tz, ms) {
  var p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, hour: '2-digit', minute: '2-digit' })
    .formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
  var hh = (+p.hour) % 24, mi = +p.minute;
  var suf = hh < 12 ? 'ص' : 'م';
  var h12 = hh % 12; if (h12 === 0) h12 = 12;
  return ar(h12) + ':' + ar(('0' + mi).slice(-2)) + '\u00a0' + suf;
}

/* ---------- إعدادات المستخدم: بتوصل مع نص الاشتراك اللي بيبعته من التطبيق ---------- */
function readConfig() {
  var def = { loc: { lat: 30.4645, lon: 31.1848, tz: 'Africa/Cairo', label: 'بنها' }, method: 'egas', asr: 'std' };
  var raw = process.env.ADHAN_SUB || '';
  if (!raw.trim()) return null;
  var blob;
  try { blob = JSON.parse(raw); } catch (e) {
    log('ADHAN_SUB مش JSON صالح'); return null;
  }
  if (!blob || !blob.sub || !blob.sub.endpoint) { log('ADHAN_SUB مفيهوش اشتراك'); return null; }
  var cfg = {
    sub: blob.sub,
    loc: (blob.loc && typeof blob.loc.lat === 'number' && typeof blob.loc.lon === 'number') ? blob.loc : def.loc,
    method: blob.method || def.method,
    asr: blob.asr || def.asr
  };
  if (!cfg.loc.tz) cfg.loc.tz = def.loc.tz;
  if (!cfg.loc.label) cfg.loc.label = def.loc.label;
  return cfg;
}

/* ---------- حساب المواقيت ---------- */
function localYMD(tz, ms) {
  var p = {};
  new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
  return { y: +p.year, m: +p.month, d: +p.day };
}
function timesFor(cfg, ymd) {
  var tz = cfg.loc.tz;
  var off = PRAYER.tzOffset(tz, ymd.y, ymd.m, ymd.d);
  return PRAYER.compute({
    y: ymd.y, m: ymd.m, d: ymd.d,
    lat: cfg.loc.lat, lon: cfg.loc.lon,
    tz: off, method: cfg.method, asr: cfg.asr
  });
}
function shiftYMD(ymd, days) {
  var d = new Date(Date.UTC(ymd.y, ymd.m - 1, ymd.d + days));
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}
/* كل الصلوات النهارده وبكرة (عشان لو الوقت بعد العشاء، الجاية هي فجر بكرة) */
function candidates(cfg, now) {
  var tz = cfg.loc.tz;
  var base = localYMD(tz, now);
  var out = [];
  [0, 1].forEach(function (off) {
    var ymd = shiftYMD(base, off);
    var t = timesFor(cfg, ymd);
    PRAYER.PRAYERS.forEach(function (k) {
      out.push({
        key: k, name: PRAYER.NAMES[k], ts: t.utc[k], hours: t.hours[k],
        date: ymd.y + '-' + ('0' + ymd.m).slice(-2) + '-' + ('0' + ymd.d).slice(-2)
      });
    });
  });
  out.sort(function (a, b) { return a.ts - b.ts; });
  return out;
}

/* ---------- الحالة: منع تكرار نفس الإشعار ---------- */
function readState() {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch (e) { return { sent: {} }; }
}
function writeState(st) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(st, null, 2) + '\n');
}
var GIT_ID = ['-c', 'user.name=github-actions[bot]',
  '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com'];
function git(args) {
  return cp.execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}
function pruneState(st, now) {
  var cut = now - 4 * 24 * 3600 * 1000;
  Object.keys(st.sent).forEach(function (k) {
    var v = st.sent[k];
    var at = v && v.target ? Date.parse(v.target) : 0;
    if (!at || at < cut) delete st.sent[k];
  });
  return st;
}
/* الحجز قبل الإرسال: أول run يقدر يعمل push هو اللي بيبعت. الباقي بيسكت. */
function claim(id, info) {
  if (DRY) { log('dry-run: would claim ' + id); return true; }
  try { git(['pull', '--rebase', '--autostash', '-q', 'origin', 'main']); } catch (e) { log('pull failed (continuing):', String(e.message).slice(0, 120)); }
  var st = readState();
  if (st.sent && st.sent[id]) { log('already sent:', id); return false; }
  st.sent = st.sent || {};
  st.sent[id] = info;
  pruneState(st, Date.now());
  writeState(st);
  try {
    git(['add', 'data/push-state.json']);
    git(GIT_ID.concat(['commit', '-q', '-m', 'adhan: ' + id]));
  } catch (e) {
    log('commit failed:', String(e.message).slice(0, 160));
    return false;
  }
  try {
    git(['push', '-q', 'origin', 'HEAD:main']);
  } catch (e) {
    try {
      git(['pull', '--rebase', '--autostash', '-q', 'origin', 'main']);
      git(['push', '-q', 'origin', 'HEAD:main']);
    } catch (e2) {
      log('push failed, another run owns it:', String(e2.message).slice(0, 120));
      return false;
    }
  }
  log('claimed:', id);
  return true;
}

/* ---------- الإرسال ---------- */
function payloadFor(cfg, c, opts) {
  var t = time12(c.hours);
  return {
    title: 'حان وقت ' + c.name + ' · ' + t,
    body: c.name + ' ' + t + ' — ' + cfg.loc.label + '. افتح التطبيق لو عايز تسمع الأذان.',
    key: c.key,
    date: c.date,
    ts: c.ts,
    sent_at: new Date().toISOString(),
    url: SITE + '#/prayer',
    tag: 'adhan-' + c.date + '-' + c.key,
    test: !!opts.test
  };
}
function send(cfg, payload) {
  if (DRY) { log('dry-run: would send ' + JSON.stringify(payload).slice(0, 140)); return Promise.resolve({ statusCode: 0 }); }
  webpush.setVapidDetails(VAPID_SUBJECT, process.env.VAPID_PUBLIC, process.env.VAPID_PRIVATE);
  var t0 = Date.now();
  return webpush.sendNotification(cfg.sub, JSON.stringify(payload), { TTL: 600, urgency: 'high' })
    .then(function (res) {
      log('sent ok status=' + res.statusCode + ' in ' + (Date.now() - t0) + 'ms key=' + payload.key);
      return res;
    })['catch'](function (err) {
      log('send FAILED status=' + (err && err.statusCode) + ' ' + String((err && err.body) || (err && err.message)).slice(0, 200));
      throw err;
    });
}

function sleepChunks(ms) {
  var end = Date.now() + ms;
  return new Promise(function (resolve) {
    function step() {
      var left = end - Date.now();
      if (left <= 0) return resolve();
      setTimeout(step, Math.min(left, 60000));
    }
    step();
  });
}

async function main() {
  var mode = (process.env.MODE || 'run').trim();
  var cfg = readConfig();
  var T0 = Date.now();
  var BASE = process.env.ADHAN_NOW ? Date.parse(process.env.ADHAN_NOW) : T0;
  function clock() { return BASE + (Date.now() - T0); }   /* ADHAN_NOW بيحرّك الساعة للتجربة بس */
  var now = clock();
  log('mode=' + mode + ' now=' + iso(now) + ' slot_delay=' + Math.round((now - Math.floor(now / 300000) * 300000) / 1000) + 's');

  if (!cfg) { log('no subscription yet — nothing to do'); return; }

  if (mode === 'test') {
    var delay = parseInt(process.env.TEST_DELAY || '0', 10);
    if (delay > 0) { log('test: waiting ' + delay + 's'); await sleepChunks(delay * 1000); }
    var tc = candidates(cfg, Date.now())[0];
    var tp = {
      title: 'اختبار إشعار الأذان · ' + localClock(cfg.loc.tz, Date.now()),
      body: 'لو الإشعار ده وصل والتطبيق مقفول، يبقى الطريق شغال. ' + cfg.loc.label + '.',
      key: 'test', date: tc.date, ts: Date.now(), sent_at: new Date().toISOString(),
      url: SITE + '#/prayer', tag: 'adhan-test-' + Date.now(), test: true
    };
    var tid = 'test|' + tp.date + 'T' + new Date(Date.now()).toISOString().slice(11, 16);
    var claimed = claim(tid, { at: new Date().toISOString(), target: new Date(tp.ts).toISOString(), test: true });
    log('claim=' + claimed + ' id=' + tid);
    await send(cfg, tp);
    return;
  }

  /* run: نافذة طويلة. الـ cron بتاع جيت‌هاب مش منتظم (شوفناه كل ٣٥-٤٥ دقيقة)،
     فبدل ما الـ run يستنى صلاة واحدة ويقفل، بيفضل شغال لحد آخر النافذة وبيغطي
     كل صلاة تقع جواها. كده الزناد محتاج run كل شوية، مش كل ٥ دقايق. */
  var startedAt = clock();
  var covered = [];
  var skipped = {};
  var deadline = startedAt + WINDOW_MS;
  var handoff = null;

  while (true) {
    var nowMs = clock();
    var left = deadline - nowMs;
    if (left < 20000) { handoff = nowMs; break; }

    var list = candidates(cfg, nowMs);
    var target = null;
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      var cid = c.date + '|' + c.key;
      if (skipped[cid]) continue;
      if (c.ts + GRACE_MS <= nowMs) continue;       /* فاتت بكتير */
      if (c.ts > nowMs + left - 5000) break;        /* بعد نهاية النافذة */
      target = c; break;
    }

    if (!target) {
      var nxt = null;
      for (var j = 0; j < list.length; j++) { if (list[j].ts > nowMs) { nxt = list[j]; break; } }
      log('no prayer left inside this window — next=' + (nxt ? nxt.date + '|' + nxt.key + ' at=' + iso(nxt.ts) : 'none'));
      handoff = nowMs;
      break;
    }

    var id = target.date + '|' + target.key;
    log('target=' + id + ' at=' + iso(target.ts) + ' in=' + Math.round((target.ts - nowMs) / 1000) + 's');

    if (target.ts > clock()) {
      var waitMs = target.ts - clock();
      log('waiting ' + Math.round(waitMs / 1000) + 's until prayer time');
      if (!DRY) await sleepChunks(waitMs); else BASE += waitMs;
    }
    var lateBy = clock() - target.ts;
    log('awake; late_by=' + lateBy + 'ms');

    if (claim(id, { at: new Date().toISOString(), target: iso(target.ts), late_ms: lateBy })) {
      try { await send(cfg, payloadFor(cfg, target, { test: false })); covered.push(id); if (DRY) skipped[id] = 1; }
      catch (e) { log('send error for ' + id + ': ' + (e && e.message)); }
    } else {
      skipped[id] = 1;   /* حد تاني بعتها، نكمّل للصلاة اللي بعدها */
    }
    if (DRY && covered.length >= 6) break;
  }

  log('summary covered=[' + covered.join(',') + '] handoff=' + iso(handoff || clock()) +
    ' elapsed_s=' + Math.round((Date.now() - T0) / 1000));
}

main()['catch'](function (e) {
  log('ERROR ' + (e && e.stack ? e.stack.split('\n')[0] : e));
  process.exit(1);
});
