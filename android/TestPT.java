package com.hidaya.adhan;

import java.time.Instant;

public class TestPT {
    static void run(String label, int y, int m, int d, double lat, double lon, String tz,
                    double fajr, double isha, boolean hanafi) {
        double off = PrayerTimes.tzOffset(tz, y, m, d);
        long[] ts = PrayerTimes.compute(y, m, d, lat, lon, off, fajr, isha, hanafi);
        StringBuilder sb = new StringBuilder(label + " tz=" + off);
        for (int i = 0; i < 5; i++) sb.append(" ").append(PrayerTimes.KEYS[i]).append("=").append(ts[i]);
        System.out.println(sb);
        StringBuilder iso = new StringBuilder("  iso:");
        for (int i = 0; i < 5; i++) iso.append(" ").append(Instant.ofEpochMilli(ts[i]).toString());
        System.out.println(iso);
    }

    public static void main(String[] a) {
        run("banha-20261220", 2026, 12, 20, 30.4645, 31.1848, "Africa/Cairo", 19.5, 17.5, false);
        run("cairo-20260621", 2026, 6, 21, 30.0444, 31.2357, "Africa/Cairo", 19.5, 17.5, false);
        run("mecca-20260315", 2026, 3, 15, 21.4225, 39.8262, "Asia/Riyadh", 18.5, 90, false);
        run("london-20261221", 2026, 12, 21, 51.5074, -0.1278, "Europe/London", 18, 17, false);
        run("banha-hanafi", 2026, 12, 20, 30.4645, 31.1848, "Africa/Cairo", 19.5, 17.5, true);
    }
}
