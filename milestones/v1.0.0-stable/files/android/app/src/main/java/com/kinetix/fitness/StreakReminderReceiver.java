package com.kinetix.fitness;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.TimeZone;

public class StreakReminderReceiver extends BroadcastReceiver {
    static final String PREFERENCES = "kinetix_streak_reminder";
    private static final String ACTION_REMINDER = "com.kinetix.fitness.STREAK_REMINDER";
    private static final String EXTRA_DATE = "scheduledDate";
    private static final String CHANNEL_ID = "streak_reminders";
    private static final int REQUEST_CODE = 3210;
    private static final int NOTIFICATION_ID = 3211;

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent == null ? null : intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
            || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            scheduleNext(context);
            return;
        }
        if (!ACTION_REMINDER.equals(action)) return;

        android.content.SharedPreferences preferences =
            context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
        String today = today();
        String scheduledDate = intent.getStringExtra(EXTRA_DATE);
        int weekday = Calendar.getInstance().get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY;
        Set<String> activeDays = new HashSet<>(Arrays.asList(preferences.getString("activeDays", "").split(",")));
        boolean isTrainingDay = activeDays.contains(String.valueOf(weekday));
        boolean alreadyCheckedIn = today.equals(preferences.getString("lastCheckinDate", ""));
        if (preferences.getBoolean("enabled", false)
            && today.equals(scheduledDate)
            && isTrainingDay
            && !alreadyCheckedIn
            && NotificationManagerCompat.from(context).areNotificationsEnabled()) {
            showNotification(context);
        }
        scheduleNext(context);
    }

    static void scheduleNext(Context context) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;
        PendingIntent pendingIntent = reminderPendingIntent(context, "");
        alarmManager.cancel(pendingIntent);
        android.content.SharedPreferences preferences =
            context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
        if (!preferences.getBoolean("enabled", false)) return;

        Calendar trigger = Calendar.getInstance();
        trigger.set(Calendar.HOUR_OF_DAY, 21);
        trigger.set(Calendar.MINUTE, 0);
        trigger.set(Calendar.SECOND, 0);
        trigger.set(Calendar.MILLISECOND, 0);
        if (trigger.getTimeInMillis() <= System.currentTimeMillis()) trigger.add(Calendar.DAY_OF_YEAR, 1);
        pendingIntent = reminderPendingIntent(context, date(trigger.getTime()));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger.getTimeInMillis(), pendingIntent);
        } else {
            alarmManager.set(AlarmManager.RTC_WAKEUP, trigger.getTimeInMillis(), pendingIntent);
        }
    }

    private static PendingIntent reminderPendingIntent(Context context, String scheduledDate) {
        Intent intent = new Intent(context, StreakReminderReceiver.class)
            .setAction(ACTION_REMINDER)
            .putExtra(EXTRA_DATE, scheduledDate);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(context, REQUEST_CODE, intent, flags);
    }

    private static void showNotification(Context context) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, "Pengingat streak", NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Pengingat check-in sebelum streak latihan terputus");
            manager.createNotificationChannel(channel);
        }
        Intent launchIntent = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        PendingIntent contentIntent = null;
        if (launchIntent != null) {
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
            contentIntent = PendingIntent.getActivity(context, NOTIFICATION_ID, launchIntent, flags);
        }
        NotificationCompat.Builder notification = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("Streak latihanmu berisiko putus")
            .setContentText("Buka KinetiX dan check-in sebelum hari berganti.")
            .setStyle(new NotificationCompat.BigTextStyle().bigText(
                "Hari latihanmu belum check-in. Buka KinetiX sebelum pukul 00.00 untuk menjaga streak."
            ))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true);
        if (contentIntent != null) notification.setContentIntent(contentIntent);
        manager.notify(NOTIFICATION_ID, notification.build());
    }

    private static String today() {
        return date(new Date());
    }

    private static String date(Date value) {
        SimpleDateFormat formatter = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        formatter.setTimeZone(TimeZone.getDefault());
        return formatter.format(value);
    }
}
