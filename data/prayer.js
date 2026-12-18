/* مواقيت الصلاة — حساب فلكي محلي بالكامل، بدون أي سيرفر.
   الخوارزمية معروفة (زوال الشمس، الميل، معادلة الزمن) وتُحسب على الجهاز.
   المرجع الفلكي: طريقة PrayTimes المعتمدة في أغلب التقاويم، مع ضبط زوايا كل طريقة. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PRAYER = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  function sin(d) { return Math.sin(d * D2R); }
  function cos(d) { return Math.cos(d * D2R); }
  function tan(d) { return Math.tan(d * D2R); }
  function arcsin(x) { return R2D * Math.asin(x); }
  function arccos(x) { return R2D * Math.acos(x); }
  function arctan2(y, x) { return R2D * Math.atan2(y, x); }
  function arccot(x) { return R2D * Math.atan(1 / x); }
  function fix(a, b) { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; }
  function fixAngle(a) { return fix(a, 360); }
  function fixHour(a) { return fix(a, 24); }

  /* طرق الحساب المعتمدة. الزوايا بالدرجات: فجر/عشاء. «دقائق» = العشاء بعد المغرب. */
  var METHODS = [
    { id: 'egas',      name: 'الهيئة المصرية العامة للمساحة', short: 'مصر',            fajr: 19.5, isha: 17.5 },
    { id: 'umm',       name: 'أم القرى — مكة المكرمة',         short: 'أم القرى',        fajr: 18.5, isha: 90 },
    { id: 'mwl',       name: 'رابطة العالم الإسلامي',          short: 'رابطة العالم',    fajr: 18,   isha: 17 },
    { id: 'isna',      name: 'أمريكا الشمالية (ISNA)',          short: 'ISNA',           fajr: 15,   isha: 15 },
    { id: 'karachi',   name: 'جامعة العلوم الإسلامية — كراتشي', short: 'كراتشي',          fajr: 18,   isha: 18 },
    { id: 'dubai',     name: 'الإمارات — دبي',                  short: 'الإمارات',        fajr: 18.2, isha: 18.2 },
    { id: 'kuwait',    name: 'الكويت',                          short: 'الكويت',          fajr: 18,   isha: 17.5 },
    { id: 'qatar',     name: 'قطر',                             short: 'قطر',             fajr: 18,   isha: 90 },
    { id: 'singapore', name: 'سنغافورة',                        short: 'سنغافورة',        fajr: 20,   isha: 18 },
    { id: 'turkey',    name: 'تركيا — ديانت',                   short: 'تركيا',           fajr: 18,   isha: 17 }
  ];
  function methodById(id) { for (var i = 0; i < METHODS.length; i++) if (METHODS[i].id === id) return METHODS[i]; return METHODS[0]; }

  /* مدن جاهزة: خط العرض، خط الطول، المنطقة الزمنية */
  var CITIES = [
    ['القاهرة', 30.0444, 31.2357, 'Africa/Cairo'], ['الجيزة', 30.0131, 31.2089, 'Africa/Cairo'],
    ['بنها', 30.4645, 31.1848, 'Africa/Cairo'], ['طنطا', 30.7865, 31.0004, 'Africa/Cairo'],
    ['المنصورة', 31.0409, 31.3785, 'Africa/Cairo'], ['الزقازيق', 30.5877, 31.5020, 'Africa/Cairo'],
    ['شبين الكوم', 30.5556, 31.0090, 'Africa/Cairo'], ['كفر الشيخ', 31.1107, 30.9388, 'Africa/Cairo'],
    ['دمنهور', 31.0341, 30.4682, 'Africa/Cairo'], ['الإسكندرية', 31.2001, 29.9187, 'Africa/Cairo'],
    ['بورسعيد', 31.2653, 32.3019, 'Africa/Cairo'], ['الإسماعيلية', 30.6043, 32.2715, 'Africa/Cairo'],
    ['السويس', 29.9668, 32.5498, 'Africa/Cairo'], ['دمياط', 31.4165, 31.8133, 'Africa/Cairo'],
    ['بني سويف', 29.0661, 31.0994, 'Africa/Cairo'], ['الفيوم', 29.3084, 30.8428, 'Africa/Cairo'],
    ['المنيا', 28.1099, 30.7503, 'Africa/Cairo'], ['أسيوط', 27.1809, 31.1837, 'Africa/Cairo'],
    ['سوهاج', 26.5591, 31.6957, 'Africa/Cairo'], ['قنا', 26.1551, 32.7160, 'Africa/Cairo'],
    ['الأقصر', 25.6872, 32.6396, 'Africa/Cairo'], ['أسوان', 24.0889, 32.8998, 'Africa/Cairo'],
    ['الغردقة', 27.2579, 33.8116, 'Africa/Cairo'], ['شرم الشيخ', 27.9158, 34.3300, 'Africa/Cairo'],
    ['مرسى مطروح', 31.3543, 27.2373, 'Africa/Cairo'],
    ['مكة المكرمة', 21.4225, 39.8262, 'Asia/Riyadh'], ['المدينة المنورة', 24.5247, 39.5692, 'Asia/Riyadh'],
    ['الرياض', 24.7136, 46.6753, 'Asia/Riyadh'], ['جدة', 21.4858, 39.1925, 'Asia/Riyadh'],
    ['القدس', 31.7683, 35.2137, 'Asia/Jerusalem'], ['عمّان', 31.9539, 35.9106, 'Asia/Amman'],
    ['دبي', 25.2048, 55.2708, 'Asia/Dubai'], ['الدوحة', 25.2854, 51.5310, 'Asia/Qatar'],
    ['الكويت', 29.3759, 47.9774, 'Asia/Kuwait'], ['المنامة', 26.2285, 50.5860, 'Asia/Bahrain'],
    ['مسقط', 23.5880, 58.3829, 'Asia/Muscat'], ['بغداد', 33.3152, 44.3661, 'Asia/Baghdad'],
    ['بيروت', 33.8938, 35.5018, 'Asia/Beirut'], ['دمشق', 33.5138, 36.2765, 'Asia/Damascus'],
    ['صنعاء', 15.3694, 44.1910, 'Asia/Aden'], ['الخرطوم', 15.5007, 32.5599, 'Africa/Khartoum'],
    ['تونس', 36.8065, 10.1815, 'Africa/Tunis'], ['الجزائر', 36.7538, 3.0588, 'Africa/Algiers'],
    ['الرباط', 34.0209, -6.8416, 'Africa/Casablanca'], ['طرابلس', 32.8872, 13.1913, 'Africa/Tripoli'],
    ['إستانبول', 41.0082, 28.9784, 'Europe/Istanbul'], ['لندن', 51.5074, -0.1278, 'Europe/London'],
    ['باريس', 48.8566, 2.3522, 'Europe/Paris'], ['برلين', 52.5200, 13.4050, 'Europe/Berlin'],
    ['نيويورك', 40.7128, -74.0060, 'America/New_York'], ['تورونتو', 43.6532, -79.3832, 'America/Toronto'],
    ['كوالالمبور', 3.1390, 101.6869, 'Asia/Kuala_Lumpur'], ['جاكرتا', -6.2088, 106.8456, 'Asia/Jakarta'],
    ['كراتشي', 24.8607, 67.0011, 'Asia/Karachi'], ['دكا', 23.8103, 90.4125, 'Asia/Dhaka'],
    ['نيروبي', -1.2921, 36.8219, 'Africa/Nairobi']
  ].map(function (c) { return { name: c[0], lat: c[1], lon: c[2], tz: c[3] }; });

  /* فرق التوقيت بالساعات لتاريخ معيّن في منطقة زمنية معيّنة */
  function tzOffset(tzName, y, m, d) {
    if (!tzName) return -new Date(y, m - 1, d, 12).getTimezoneOffset() / 60;
    try {
      var dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: tzName, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
      var p = {};
      dtf.formatToParts(new Date(Date.UTC(y, m - 1, d, 12, 0, 0))).forEach(function (x) { p[x.type] = x.value; });
      var asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
      return (asUTC - Date.UTC(y, m - 1, d, 12, 0, 0)) / 3600000;
    } catch (e) { return -new Date(y, m - 1, d, 12).getTimezoneOffset() / 60; }
  }

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  function sunPosition(jd) {
    var D = jd - 2451545.0;
    var g = fixAngle(357.529 + 0.98560028 * D);
    var q = fixAngle(280.459 + 0.98564736 * D);
    var L = fixAngle(q + 1.915 * sin(g) + 0.020 * sin(2 * g));
    var e = 23.439 - 0.00000036 * D;
    var RA = fixHour(arctan2(cos(e) * sin(L), cos(L)) / 15);
    return { decl: arcsin(sin(e) * sin(L)), eqt: q / 15 - RA };
  }

  function midDay(jd, t) { return fixHour(12 - sunPosition(jd + t).eqt); }

  function angleTime(jd, t, angle, lat, ccw) {
    var decl = sunPosition(jd + t).decl;
    var noon = midDay(jd, t);
    var x = (-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat));
    if (x > 1 || x < -1) return NaN;
    var dt = arccos(x) / 15;
    return noon + (ccw ? -dt : dt);
  }

  function asrTime(jd, t, lat, factor) {
    var decl = sunPosition(jd + t).decl;
    var angle = -arccot(factor + tan(Math.abs(lat - decl)));
    return angleTime(jd, t, angle, lat, false);
  }

  function onePass(jd, t, lat, m, factor) {
    var r = {};
    r.fajr = angleTime(jd, t.fajr, m.fajr, lat, true);
    r.sunrise = angleTime(jd, t.sunrise, 0.833, lat, true);
    r.dhuhr = midDay(jd, t.dhuhr);
    r.asr = asrTime(jd, t.asr, lat, factor);
    r.sunset = angleTime(jd, t.sunset, 0.833, lat, false);
    r.maghrib = r.sunset;
    r.isha = (typeof m.isha === 'number' && m.isha > 40) ? r.maghrib + m.isha / 60
      : angleTime(jd, t.isha, m.isha, lat, false);
    return r;
  }

  var KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

  /* الضبط في خطوط العرض العالية: لو الزاوية ما تحققتش نأخذ نسبة من الليل */
  function adjustHighLats(r, lat, m) {
    if (!isFinite(r.sunset) || !isFinite(r.sunrise)) return r;
    var night = r.sunrise - r.sunset;
    if (night < 0) night += 24;
    function portion(angle) { return angle / 60 * night; }
    if (!isFinite(r.fajr) || (r.sunrise - r.fajr) > portion(m.fajr)) r.fajr = r.sunrise - portion(m.fajr);
    if (!isFinite(r.isha)) {
      r.isha = r.sunset + portion(typeof m.isha === 'number' && m.isha > 40 ? 18 : m.isha);
    } else if ((r.isha - r.sunset) > portion(typeof m.isha === 'number' && m.isha > 40 ? 18 : m.isha)) {
      r.isha = r.sunset + portion(typeof m.isha === 'number' && m.isha > 40 ? 18 : m.isha);
    }
    return r;
  }

  /* الحساب الرئيسي.
     o = { y, m, d, lat, lon, tz (ساعات), method, asr: 'std'|'hanafi' } */
  function compute(o) {
    var m = methodById(o.method);
    var factor = o.asr === 'hanafi' ? 2 : 1;
    var jd = julian(o.y, o.m, o.d) - o.lon / (15 * 24);
    var t = { fajr: 5 / 24, sunrise: 6 / 24, dhuhr: 12 / 24, asr: 13 / 24, sunset: 18 / 24, isha: 18 / 24 };
    var r = onePass(jd, t, o.lat, m, factor);
    for (var i = 0; i < 3; i++) {
      var tp = {
        fajr: r.fajr / 24, sunrise: r.sunrise / 24, dhuhr: r.dhuhr / 24,
        asr: r.asr / 24, sunset: r.sunset / 24, maghrib: r.maghrib / 24, isha: r.isha / 24
      };
      r = onePass(jd, tp, o.lat, m, factor);
    }
    r = adjustHighLats(r, o.lat, m);
    var out = { hours: {}, utc: {}, date: { y: o.y, m: o.m, d: o.d }, method: m.id, asr: o.asr || 'std', tz: o.tz };
    for (var k = 0; k < KEYS.length; k++) {
      var key = KEYS[k];
      var local = fixHour(r[key] + o.tz - o.lon / 15);
      out.hours[key] = local;
      /* الوقت اللي على الشاشة هو نفسه وقت الأذان بالثانية: نقرّب للدقيقة المعروضة */
      out.utc[key] = Date.UTC(o.y, o.m - 1, o.d) + minutes(local) * 60000 - o.tz * 3600000;
    }
    return out;
  }

  /* دقيقة العرض: التقويم المصري الرسمي يقطع الكسر (11:51:40 ← 11:51) */
  function minutes(h) { return Math.floor(h * 60 + 1e-9); }
  function hhmm(h) {
    var mm = minutes(h);
    return ('0' + Math.floor(mm / 60)).slice(-2) + ':' + ('0' + (mm % 60)).slice(-2);
  }

  var NAMES = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
  var PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

  /* الصلاة القادمة من قائمة أوقات (epoch ms) */
  function next(times, now) {
    var i, best = null;
    for (i = 0; i < PRAYERS.length; i++) {
      var k = PRAYERS[i];
      if (times.utc[k] > now) { best = { key: k, name: NAMES[k], ts: times.utc[k] }; break; }
    }
    return best;
  }

  return {
    METHODS: METHODS, CITIES: CITIES, KEYS: KEYS, NAMES: NAMES, PRAYERS: PRAYERS,
    methodById: methodById, compute: compute, next: next, tzOffset: tzOffset,
    minutes: minutes, hhmm: hhmm, fixHour: fixHour
  };
});
