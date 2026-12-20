package com.hidaya.adhan;

/* نفس خوارزمية data/prayer.js بالحرف، عشان الوقت في التطبيق يطابق الوقت في الموقع بالثانية. */
public final class PrayerTimes {
    static final double D2R = Math.PI / 180, R2D = 180 / Math.PI;
    static final String[] KEYS = {"fajr", "dhuhr", "asr", "maghrib", "isha"};
    static final String[] NAMES = {"الفجر", "الظهر", "العصر", "المغرب", "العشاء"};

    static double sin(double d) { return Math.sin(d * D2R); }
    static double cos(double d) { return Math.cos(d * D2R); }
    static double tan(double d) { return Math.tan(d * D2R); }
    static double asin(double x) { return Math.asin(x) * R2D; }
    static double acos(double x) { return Math.acos(x) * R2D; }
    static double atan2(double y, double x) { return Math.atan2(y, x) * R2D; }
    static double acot(double x) { return Math.atan(1 / x) * R2D; }

    static double fix(double a, double b) { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; }
    static double fixAngle(double a) { return fix(a, 360); }
    static double fixHour(double a) { return fix(a, 24); }

    static double julian(int y, int m, int d) {
        if (m <= 2) { y -= 1; m += 12; }
        int A = y / 100, B = 2 - A + A / 4;
        return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
    }

    static double[] sunPosition(double jd) {
        double D = jd - 2451545.0;
        double g = fixAngle(357.529 + 0.98560028 * D);
        double q = fixAngle(280.459 + 0.98564736 * D);
        double L = fixAngle(q + 1.915 * sin(g) + 0.020 * sin(2 * g));
        double e = 23.439 - 0.00000036 * D;
        double RA = fixHour(atan2(cos(e) * sin(L), cos(L)) / 15);
        double decl = asin(sin(e) * sin(L));
        return new double[]{decl, q / 15 - RA};
    }

    static double midDay(double jd, double t) { return fixHour(12 - sunPosition(jd + t)[1]); }

    static double angleTime(double jd, double t, double angle, double lat, boolean ccw) {
        double decl = sunPosition(jd + t)[0];
        double noon = midDay(jd, t);
        double x = (-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat));
        if (x > 1 || x < -1) return Double.NaN;
        double dt = acos(x) / 15;
        return noon + (ccw ? -dt : dt);
    }

    static double asrTime(double jd, double t, double lat, double factor) {
        double decl = sunPosition(jd + t)[0];
        double angle = -acot(factor + tan(Math.abs(lat - decl)));
        return angleTime(jd, t, angle, lat, false);
    }

    /* fajrAngle / ishaAngle: عشاء لو > 40 يبقى دقايق بعد المغرب */
    static double[] onePass(double jd, double[] t, double lat, double fajrAngle, double ishaAngle, double factor) {
        double fajr = angleTime(jd, t[0], fajrAngle, lat, true);
        double sunrise = angleTime(jd, t[1], 0.833, lat, true);
        double dhuhr = midDay(jd, t[2]);
        double asr = asrTime(jd, t[3], lat, factor);
        double sunset = angleTime(jd, t[4], 0.833, lat, false);
        double maghrib = sunset;
        double isha = (ishaAngle > 40) ? maghrib + ishaAngle / 60.0 : angleTime(jd, t[5], ishaAngle, lat, false);
        return new double[]{fajr, sunrise, dhuhr, asr, sunset, maghrib, isha};
    }

    static int minutes(double h) { return (int) Math.floor(h * 60 + 1e-9); }

    /* بيرجّع epoch ms لكل صلاة: fajr, dhuhr, asr, maghrib, isha */
    public static long[] compute(int y, int m, int d, double lat, double lon, double tz,
                                 double fajrAngle, double ishaAngle, boolean hanafi) {
        double factor = hanafi ? 2 : 1;
        double jd = julian(y, m, d) - lon / (15 * 24);
        double[] t = {5 / 24.0, 6 / 24.0, 12 / 24.0, 13 / 24.0, 18 / 24.0, 18 / 24.0};
        double[] r = onePass(jd, t, lat, fajrAngle, ishaAngle, factor);
        for (int i = 0; i < 3; i++) {
            double[] tp = {r[0] / 24, r[1] / 24, r[2] / 24, r[3] / 24, r[4] / 24, r[6] / 24};
            r = onePass(jd, tp, lat, fajrAngle, ishaAngle, factor);
        }
        long base = utcMidnight(y, m, d);
        long[] out = new long[5];
        int[] idx = {0, 2, 3, 5, 6};   /* fajr, dhuhr, asr, maghrib, isha */
        for (int k = 0; k < 5; k++) {
            double local = fixHour(r[idx[k]] + tz - lon / 15);
            out[k] = base + minutes(local) * 60000L - (long) (tz * 3600000L);
        }
        return out;
    }

    static long utcMidnight(int y, int m, int d) {
        java.util.Calendar c = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("UTC"));
        c.clear();
        c.set(y, m - 1, d, 0, 0, 0);
        return c.getTimeInMillis();
    }

    /* فرق التوقيت بالساعات لتاريخ معيّن، من غير الاعتماد على منطقة الجهاز */
    public static double tzOffset(String tzName, int y, int m, int d) {
        java.util.TimeZone z = java.util.TimeZone.getTimeZone(tzName);
        java.util.Calendar c = java.util.Calendar.getInstance(z);
        c.clear();
        c.set(y, m - 1, d, 12, 0, 0);
        return z.getOffset(c.getTimeInMillis()) / 3600000.0;
    }
}
