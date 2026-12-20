package com.hidaya.adhan;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import java.util.Calendar;

/* جدولة المنبهات: كل صلاة في يومها، لمدة أسبوع، بأقصى دقة يسمح بها أندرويد
   (setAlarmClock بيشتغل حتى في وضع Doze ومن غير إذن SCHEDULE_EXACT_ALARM). */
public final class AlarmScheduler {
    public static final String PREFS = "hidaya";
    static final String K_LAT = "lat", K_LON = "lon", K_TZ = "tz", K_FAJR = "fajrAngle",
            K_ISHA = "ishaAngle", K_HANAFI = "hanafi";

    public static void defaults(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, 0);
        if (!p.contains(K_LAT)) {
            p.edit()
                    .putFloat(K_LAT, 30.4645f).putFloat(K_LON, 31.1848f)
                    .putString(K_TZ, "Africa/Cairo")
                    .putFloat(K_FAJR, 19.5f).putFloat(K_ISHA, 17.5f)
                    .putBoolean(K_HANAFI, false)
                    .apply();
        }
    }

    public static void scheduleAll(Context c) {
        defaults(c);
        SharedPreferences p = c.getSharedPreferences(PREFS, 0);
        double lat = p.getFloat(K_LAT, 30.4645f), lon = p.getFloat(K_LON, 31.1848f);
        String tzName = p.getString(K_TZ, "Africa/Cairo");
        double fajr = p.getFloat(K_FAJR, 19.5f), isha = p.getFloat(K_ISHA, 17.5f);
        boolean hanafi = p.getBoolean(K_HANAFI, false);

        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        long now = System.currentTimeMillis();

        Calendar day = Calendar.getInstance();
        for (int i = 0; i < 8; i++) {
            int y = day.get(Calendar.YEAR), m = day.get(Calendar.MONTH) + 1, d = day.get(Calendar.DAY_OF_MONTH);
            double tz = PrayerTimes.tzOffset(tzName, y, m, d);
            long[] ts = PrayerTimes.compute(y, m, d, lat, lon, tz, fajr, isha, hanafi);
            for (int k = 0; k < 5; k++) {
                if (ts[k] <= now + 3000) continue;
                PendingIntent pi = pending(c, PrayerTimes.KEYS[k], ts[k], y, m, d);
                Intent show = new Intent(c, MainActivity.class);
                PendingIntent showPi = PendingIntent.getActivity(c, 0, show,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(ts[k], showPi);
                try {
                    am.setAlarmClock(info, pi);
                } catch (SecurityException e) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ts[k], pi);
                }
            }
            day.add(Calendar.DAY_OF_MONTH, 1);
        }
    }

    static PendingIntent pending(Context c, String key, long ts, int y, int m, int d) {
        Intent i = new Intent(c, AlarmReceiver.class);
        i.setAction("com.hidaya.adhan.FIRE");
        i.putExtra("key", key);
        i.putExtra("ts", ts);
        i.putExtra("date", y + "-" + m + "-" + d);
        int req = (int) ((ts / 1000) & 0x7fffffff);
        return PendingIntent.getBroadcast(c, req, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
