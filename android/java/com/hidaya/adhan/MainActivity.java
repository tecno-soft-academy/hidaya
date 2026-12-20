package com.hidaya.adhan;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

public class MainActivity extends Activity {
    WebView web;
    TextView nextTv;
    final Handler h = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        AlarmScheduler.defaults(this);
        AlarmScheduler.scheduleAll(this);
        createAlertChannel();
        askNotifications();

        FrameLayout root = new FrameLayout(this);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient());
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        /* شريط صغير فوق بعض، بره محتوى الويب: سطر الصلاة الجاية من حساب التطبيق نفسه،
           وزرار تجربة بيشغّل نفس مسار الصلاة الحقيقية بالظبط (نفس الـ receiver والخدمة). */
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setBackgroundColor(Color.argb(235, 22, 53, 62));
        int pad = dp(10);
        bar.setPadding(pad, dp(4), pad, dp(4));

        nextTv = new TextView(this);
        nextTv.setTextColor(Color.WHITE);
        nextTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        nextTv.setText("…");
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        bar.addView(nextTv, lp);

        Button test = new Button(this);
        test.setText("جرّب الأذان دلوقتي");
        test.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        test.setAllCaps(false);
        test.setBackgroundColor(Color.argb(255, 15, 107, 79));
        test.setTextColor(Color.WHITE);
        test.setPadding(dp(12), dp(2), dp(12), dp(2));
        test.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) { fireTest(); }
        });
        bar.addView(test, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT));

        FrameLayout.LayoutParams barLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        barLp.gravity = Gravity.BOTTOM;
        root.addView(bar, barLp);

        setContentView(root);
        web.loadUrl("https://tecno-soft-academy.github.io/hidaya/");
        refreshNext();
    }

    int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    /* نفس المسار اللي بيحصل في ميعاد الصلاة: broadcast للـ AlarmReceiver،
       وهو اللي بيبدأ الخدمة ويشغّل الأذان ويعرض الإشعار. */
    void fireTest() {
        Intent i = new Intent(this, AlarmReceiver.class);
        i.setAction("com.hidaya.adhan.FIRE");
        i.putExtra("key", "test");
        i.putExtra("ts", System.currentTimeMillis());
        i.putExtra("date", "test");
        sendBroadcast(i);
        refreshNext();
    }

    void refreshNext() {
        SharedPreferences p = getSharedPreferences(AlarmScheduler.PREFS, 0);
        double lat = p.getFloat(AlarmScheduler.K_LAT, 30.4645f);
        double lon = p.getFloat(AlarmScheduler.K_LON, 31.1848f);
        String tz = p.getString(AlarmScheduler.K_TZ, "Africa/Cairo");
        double fajr = p.getFloat(AlarmScheduler.K_FAJR, 19.5f);
        double isha = p.getFloat(AlarmScheduler.K_ISHA, 17.5f);
        boolean hanafi = p.getBoolean(AlarmScheduler.K_HANAFI, false);
        long now = System.currentTimeMillis();
        Calendar day = Calendar.getInstance();
        for (int d = 0; d < 3; d++) {
            int y = day.get(Calendar.YEAR), m = day.get(Calendar.MONTH) + 1, dd = day.get(Calendar.DAY_OF_MONTH);
            long[] ts = PrayerTimes.compute(y, m, dd, lat, lon,
                    PrayerTimes.tzOffset(tz, y, m, dd), fajr, isha, hanafi);
            for (int k = 0; k < 5; k++) {
                if (ts[k] > now + 1000) {
                    String clock = new SimpleDateFormat("h:mm a", Locale.forLanguageTag("ar-EG"))
                            .format(new Date(ts[k]));
                    String when = d == 0 ? "النهارده" : (d == 1 ? "بكرة" : "بعد بكرة");
                    nextTv.setText("الصلاة الجاية: " + PrayerTimes.NAMES[k] + " · " + clock + " · " + when);
                    return;
                }
            }
            day.add(Calendar.DAY_OF_MONTH, 1);
        }
        nextTv.setText("الصلاة الجاية: —");
    }

    void createAlertChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(AdhanService.CH_ADHAN) != null) return;
        NotificationChannel ch = new NotificationChannel(AdhanService.CH_ADHAN, "الأذان",
                NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("إشعار الأذان في ميعاد الصلاة");
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[]{0, 400, 200, 400});
        ch.setBypassDnd(true);
        ch.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        ch.setSound(null, AdhanService.alarmAttrs());
        nm.createNotificationChannel(ch);
    }

    void askNotifications() {
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        AlarmScheduler.scheduleAll(this);
        refreshNext();
        h.removeCallbacksAndMessages(null);
        h.postDelayed(new Runnable() {
            public void run() { refreshNext(); h.postDelayed(this, 60000); }
        }, 60000);
    }

    @Override
    protected void onPause() {
        super.onPause();
        h.removeCallbacksAndMessages(null);
    }
}
