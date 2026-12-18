package spike.jambo.probe;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.util.Log;
import java.io.File;
import java.io.FileWriter;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;

/**
 * Reminder probe. A plan is a local wall-clock time plus an alarm method. Alarms are armed
 * for the next occurrence of that wall time in the current time zone, and re-armed after a
 * restart, a time-zone change, a clock change or an app update (ReminderReceiver).
 * Methods: window (setWindow, 10 min), idle (setAndAllowWhileIdle), exact (only if allowed).
 */
final class Reminders {
    private Reminders() {}

    static final String ACTION = "spike.jambo.probe.REMINDER";
    static final String CHANNEL = "reading_reminders";
    static final long WINDOW_MS = 10 * 60 * 1000L;

    static SharedPreferences plans(Context c) { return c.getSharedPreferences("reminder_plans", Context.MODE_PRIVATE); }

    static String scheduleFromIntent(Context c, Intent i) {
        int id = i.getIntExtra("id", 1);
        String method = i.getStringExtra("method");
        if (method == null) method = "window";
        String at = i.getStringExtra("at");
        if (at == null) {
            int in = i.getIntExtra("in", 5);
            LocalTime t = LocalTime.now().plusMinutes(in).withSecond(0).withNano(0);
            at = t.format(DateTimeFormatter.ofPattern("HH:mm"));
        }
        plans(c).edit().putString(String.valueOf(id), at + "|" + method + "|armed").commit();
        return arm(c, id, "schedule");
    }

    /** Arms one plan for the next occurrence of its wall time. Returns a log line. */
    static String arm(Context c, int id, String why) {
        String v = plans(c).getString(String.valueOf(id), null);
        if (v == null) return "no plan " + id;
        String[] p = v.split("\\|");
        if (p.length > 2 && p[2].equals("fired")) return "plan " + id + " already fired";
        LocalTime t = LocalTime.parse(p[0]);
        ZoneId zone = ZoneId.systemDefault();
        ZonedDateTime next = ZonedDateTime.of(LocalDate.now(zone), t, zone);
        if (!next.isAfter(ZonedDateTime.now(zone))) next = next.plusDays(1);
        long when = next.toInstant().toEpochMilli();

        Intent fire = new Intent(c, ReminderReceiver.class).setAction(ACTION)
                .putExtra("id", id).putExtra("planned", when).putExtra("method", p[1]).putExtra("wall", p[0]);
        PendingIntent pi = PendingIntent.getBroadcast(c, id, fire,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        String used = p[1];
        switch (p[1]) {
            case "idle":
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
                break;
            case "exact":
                if (am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
                else { used = "exact-denied->window"; am.setWindow(AlarmManager.RTC_WAKEUP, when, WINDOW_MS, pi); }
                break;
            default:
                am.setWindow(AlarmManager.RTC_WAKEUP, when, WINDOW_MS, pi);
        }
        String line = "ARMED id=" + id + " wall=" + p[0] + " method=" + used + " zone=" + zone + " at=" + next + " why=" + why;
        log(c, line);
        return line;
    }

    static void rearmAll(Context c, String why) {
        for (Map.Entry<String, ?> e : plans(c).getAll().entrySet()) arm(c, Integer.parseInt(e.getKey()), why);
    }

    static void fired(Context c, Intent i) {
        int id = i.getIntExtra("id", -1);
        long planned = i.getLongExtra("planned", 0), now = System.currentTimeMillis();
        String line = "FIRED id=" + id + " wall=" + i.getStringExtra("wall") + " method=" + i.getStringExtra("method")
                + " planned=" + planned + " actual=" + now + " delaySec=" + ((now - planned) / 1000)
                + " zone=" + ZoneId.systemDefault() + " local=" + LocalDateTime.now();
        String v = plans(c).getString(String.valueOf(id), null);
        if (v != null) plans(c).edit().putString(String.valueOf(id), v.replace("|armed", "|fired")).commit();
        log(c, line);
        notify(c, id, i.getStringExtra("wall"));
    }

    static void notify(Context c, int id, String wall) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL,
                c.getString(R.string.channel_name), NotificationManager.IMPORTANCE_DEFAULT));
        Notification n = new Notification.Builder(c, CHANNEL)
                .setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle("Probe reminder " + id)
                .setContentText("Planned for " + wall + " (spike test, not Jambo text)")
                .setAutoCancel(true).build();
        nm.notify(id, n);
    }

    static String status(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        boolean notif = c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        return "STATUS canScheduleExactAlarms=" + am.canScheduleExactAlarms() + " postNotifications=" + notif
                + " zone=" + ZoneId.systemDefault() + " plans=" + plans(c).getAll();
    }

    static synchronized void log(Context c, String line) {
        Log.i(MainActivity.TAG, line);
        try (FileWriter w = new FileWriter(new File(c.getFilesDir(), "reminders.log"), true)) {
            w.write(System.currentTimeMillis() + " " + line + "\n");
        } catch (Exception ignored) { }
    }
}
