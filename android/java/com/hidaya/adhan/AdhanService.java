package com.hidaya.adhan;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/* بيشتغل من المنبه نفسه (مسموح له يبدأ foreground service)، بيشغّل الأذان
   على قناة صوت المنبه (بيبان حتى لو الموبايل صامت) ويعرض إشعار عالي الأهمية. */
public class AdhanService extends Service {
    public static final String CH_ADHAN = "adhan_playback";
    public static final String CH_ALERT = "adhan_alert";
    static final int NOTIF_ID = 4111;

    MediaPlayer player;
    PowerManager.WakeLock wake;
    AudioManager am;
    AudioFocusRequest focus;

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String key = intent != null ? intent.getStringExtra("key") : null;
        String title = intent != null ? intent.getStringExtra("title") : null;
        String body = intent != null ? intent.getStringExtra("body") : null;
        if (title == null) title = "حان وقت الصلاة";
        if (body == null) body = "";

        startForeground(NOTIF_ID, buildNotification(title, body, false));
        play();
        return START_NOT_STICKY;
    }

    void play() {
        try {
            am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (Build.VERSION.SDK_INT >= 26) {
                focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                        .setAudioAttributes(alarmAttrs()).build();
                am.requestAudioFocus(focus);
            } else {
                am.requestAudioFocus(null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
            }
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hidaya:adhan");
            wake.acquire(15 * 60 * 1000L);

            player = new MediaPlayer();
            player.setAudioAttributes(alarmAttrs());
            android.content.res.AssetFileDescriptor afd = getAssets().openFd("adhan.mp3");
            player.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            player.setOnCompletionListener(new MediaPlayer.OnCompletionListener() {
                public void onCompletion(MediaPlayer mp) { stopSelf(); }
            });
            player.setOnErrorListener(new MediaPlayer.OnErrorListener() {
                public boolean onError(MediaPlayer mp, int what, int extra) { stopSelf(); return true; }
            });
            player.prepare();
            player.start();
        } catch (Exception e) {
            stopSelf();
        }
    }

    static AudioAttributes alarmAttrs() {
        return new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build();
    }

    Notification buildNotification(String title, String body, boolean ongoing) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CH_ADHAN) == null) {
            NotificationChannel ch = new NotificationChannel(CH_ADHAN, "الأذان", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("صوت الأذان في ميعاد الصلاة");
            ch.setSound(null, alarmAttrs());
            ch.enableVibration(true);
            ch.setVibrationPattern(new long[]{0, 400, 200, 400});
            ch.setBypassDnd(true);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(this, CH_ADHAN) : new Notification.Builder(this);
        b.setContentTitle(title)
                .setContentText(body)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentIntent(pi)
                .setOngoing(ongoing)
                .setAutoCancel(!ongoing)
                .setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setDefaults(Notification.DEFAULT_LIGHTS);
        if (Build.VERSION.SDK_INT >= 21) b.setVibrate(new long[]{0, 400, 200, 400});
        /* شاشة كاملة على القفل لو أندرويد سامح بيه (أندرويد ١٤ بيحتاج إذن من المستخدم) */
        boolean fs = true;
        if (Build.VERSION.SDK_INT >= 34) {
            NotificationManager m = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            fs = m.canUseFullScreenIntent();
        }
        if (fs) {
            try { b.setFullScreenIntent(pi, true); } catch (Exception ignored) {}
        }
        return b.build();
    }

    @Override
    public void onDestroy() {
        try { if (player != null) { player.stop(); player.release(); } } catch (Exception ignored) {}
        try { if (wake != null && wake.isHeld()) wake.release(); } catch (Exception ignored) {}
        try {
            if (am != null) {
                if (Build.VERSION.SDK_INT >= 26 && focus != null) am.abandonAudioFocusRequest(focus);
                else am.abandonAudioFocus(null);
            }
        } catch (Exception ignored) {}
        super.onDestroy();
    }
}
