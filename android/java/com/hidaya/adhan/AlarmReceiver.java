package com.hidaya.adhan;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/* المنبه بيدخل هنا في ميعاد الصلاة بالثانية. من هنا مسموح نبدأ foreground service
   (استثناء المنبهات في أندرويد 12+). */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String key = i.getStringExtra("key");
        long ts = i.getLongExtra("ts", System.currentTimeMillis());
        String name = "الصلاة";
        for (int k = 0; k < PrayerTimes.KEYS.length; k++) {
            if (PrayerTimes.KEYS[k].equals(key)) name = PrayerTimes.NAMES[k];
        }
        String clock = new SimpleDateFormat("h:mm a", Locale.forLanguageTag("ar-EG")).format(new Date(ts));
        String title = "حان وقت " + name + " · " + clock;
        String body = name + " " + clock + " — افتح التطبيق لو عايز توقف الأذان أو تشوف المواقيت.";

        Intent svc = new Intent(c, AdhanService.class);
        svc.putExtra("key", key);
        svc.putExtra("title", title);
        svc.putExtra("body", body);
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(svc);
        else c.startService(svc);

        /* جدولة بكرة كمان، عشان لو التطبيق ما اتفتحش لأيام المنبهات تفضل شغالة */
        AlarmScheduler.scheduleAll(c);
    }
}
