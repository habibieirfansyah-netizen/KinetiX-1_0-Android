package com.kinetix.fitness;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

public class KinetixTimerService extends Service {
    public static final String CHANNEL_ONGOING_ID = "kinetix_live_clock_channel_v2";
    public static final String CHANNEL_ALARM_ID = "kinetix_timer_alarm_channel_v2";

    public static final int NOTIF_ID_STOPWATCH = 4101;
    public static final int NOTIF_ID_TIMER = 4102;
    public static final int NOTIF_ID_ALARM = 4103;

    public static final String ACTION_SYNC_STOPWATCH = "com.kinetix.action.SYNC_STOPWATCH";
    public static final String ACTION_SYNC_TIMER = "com.kinetix.action.SYNC_TIMER";
    public static final String ACTION_SW_TOGGLE = "com.kinetix.action.SW_TOGGLE";
    public static final String ACTION_SW_STOP = "com.kinetix.action.SW_STOP";
    public static final String ACTION_TM_TOGGLE = "com.kinetix.action.TM_TOGGLE";
    public static final String ACTION_TM_ADD15 = "com.kinetix.action.TM_ADD15";
    public static final String ACTION_TM_SKIP = "com.kinetix.action.TM_SKIP";
    public static final String ACTION_DISMISS_ALARM = "com.kinetix.action.DISMISS_ALARM";
    public static final String ACTION_STOP_ALL = "com.kinetix.action.STOP_ALL";

    private static final String PREFS_NAME = "kinetix_native_clock_prefs";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable timerFinishRunnable;
    private Runnable countdownTickRunnable;
    private PowerManager.WakeLock wakeLock;

    private String swState = "stopped"; // stopped | running | paused
    private long swElapsedBaseMs = 0L;
    private long swStartElapsedRealtime = 0L;
    private String swTitle = "Timer Latihan";

    private String tmState = "stopped"; // stopped | running | paused
    private long tmRemainingMs = 0L;
    private long tmTotalMs = 0L;
    private long tmEndElapsedRealtime = 0L;
    private String tmTitle = "Istirahat Set";

    private String lang = "id";

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannels();
        restoreStateFromPrefs();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || intent.getAction() == null) {
            refreshNotificationsAndLifecycle();
            return START_STICKY;
        }

        String action = intent.getAction();
        if (intent.hasExtra("lang")) {
            String incomingLang = intent.getStringExtra("lang");
            if (incomingLang != null && !incomingLang.isEmpty()) lang = incomingLang;
        }

        switch (action) {
            case ACTION_SYNC_STOPWATCH: {
                String nextState = safeStr(intent.getStringExtra("state"), "stopped");
                long incomingElapsed = Math.max(0L, intent.getLongExtra("elapsedMs", 0L));
                swTitle = safeStr(intent.getStringExtra("title"), isEn() ? "Workout Stopwatch" : "Timer Latihan");

                if ("running".equals(nextState)) {
                    if (!"running".equals(swState)) {
                        swElapsedBaseMs = incomingElapsed;
                        swStartElapsedRealtime = SystemClock.elapsedRealtime() - incomingElapsed;
                    } else {
                        long currentNative = Math.max(0L, SystemClock.elapsedRealtime() - swStartElapsedRealtime);
                        // Selaraskan jika aplikasi mengirimkan nilai nominal aktual yang berbeda >= 1 detik
                        if (incomingElapsed > 0L && Math.abs(currentNative - incomingElapsed) >= 1000L) {
                            swElapsedBaseMs = incomingElapsed;
                            swStartElapsedRealtime = SystemClock.elapsedRealtime() - incomingElapsed;
                        }
                    }
                } else if ("paused".equals(nextState)) {
                    swElapsedBaseMs = incomingElapsed;
                } else {
                    swElapsedBaseMs = 0L;
                }
                swState = nextState;
                break;
            }

            case ACTION_SYNC_TIMER: {
                String nextState = safeStr(intent.getStringExtra("state"), "stopped");
                long incomingRem = Math.max(0L, intent.getLongExtra("remainingMs", 0L));
                long incomingTotal = Math.max(incomingRem, intent.getLongExtra("totalMs", incomingRem));
                tmTitle = safeStr(intent.getStringExtra("title"), isEn() ? "Set Rest Timer" : "Istirahat Set");
                cancelAlarmNotification();

                if ("running".equals(nextState) && incomingRem > 0L) {
                    if ("running".equals(tmState)) {
                        long currentNativeRem = Math.max(0L, tmEndElapsedRealtime - SystemClock.elapsedRealtime());
                        if (Math.abs(currentNativeRem - incomingRem) > 1500L) {
                            tmRemainingMs = incomingRem;
                            tmTotalMs = incomingTotal;
                            tmEndElapsedRealtime = SystemClock.elapsedRealtime() + incomingRem;
                            scheduleTimerCompletion(incomingRem);
                        }
                    } else {
                        tmRemainingMs = incomingRem;
                        tmTotalMs = incomingTotal;
                        tmEndElapsedRealtime = SystemClock.elapsedRealtime() + incomingRem;
                        scheduleTimerCompletion(incomingRem);
                    }
                } else if ("paused".equals(nextState) && incomingRem > 0L) {
                    tmRemainingMs = incomingRem;
                    tmTotalMs = incomingTotal;
                    cancelTimerCallback();
                } else {
                    tmRemainingMs = 0L;
                    cancelTimerCallback();
                }
                tmState = nextState;
                break;
            }

            case ACTION_SW_TOGGLE:
                if ("running".equals(swState)) {
                    swElapsedBaseMs = Math.max(0L, SystemClock.elapsedRealtime() - swStartElapsedRealtime);
                    swState = "paused";
                    notifyPlugin("stopwatch", "pause", swElapsedBaseMs, 0L);
                } else if ("paused".equals(swState)) {
                    swStartElapsedRealtime = SystemClock.elapsedRealtime() - swElapsedBaseMs;
                    swState = "running";
                    notifyPlugin("stopwatch", "resume", swElapsedBaseMs, 0L);
                }
                break;

            case ACTION_SW_STOP:
                swState = "stopped";
                swElapsedBaseMs = 0L;
                notifyPlugin("stopwatch", "stop", 0L, 0L);
                break;

            case ACTION_TM_TOGGLE:
                if ("running".equals(tmState)) {
                    tmRemainingMs = Math.max(0L, tmEndElapsedRealtime - SystemClock.elapsedRealtime());
                    tmState = "paused";
                    cancelTimerCallback();
                    notifyPlugin("timer", "pause", 0L, tmRemainingMs);
                } else if ("paused".equals(tmState) && tmRemainingMs > 0L) {
                    tmEndElapsedRealtime = SystemClock.elapsedRealtime() + tmRemainingMs;
                    tmState = "running";
                    scheduleTimerCompletion(tmRemainingMs);
                    notifyPlugin("timer", "resume", 0L, tmRemainingMs);
                }
                break;

            case ACTION_TM_ADD15:
                if ("running".equals(tmState)) {
                    tmRemainingMs = Math.max(0L, tmEndElapsedRealtime - SystemClock.elapsedRealtime()) + 15000L;
                    tmTotalMs += 15000L;
                    tmEndElapsedRealtime = SystemClock.elapsedRealtime() + tmRemainingMs;
                    scheduleTimerCompletion(tmRemainingMs);
                    notifyPlugin("timer", "add15", 0L, tmRemainingMs);
                } else if ("paused".equals(tmState)) {
                    tmRemainingMs += 15000L;
                    tmTotalMs += 15000L;
                    notifyPlugin("timer", "add15", 0L, tmRemainingMs);
                }
                break;

            case ACTION_TM_SKIP:
                tmState = "stopped";
                tmRemainingMs = 0L;
                cancelTimerCallback();
                cancelAlarmNotification();
                notifyPlugin("timer", "skip", 0L, 0L);
                break;

            case ACTION_DISMISS_ALARM:
                cancelAlarmNotification();
                break;

            case ACTION_STOP_ALL:
                swState = "stopped";
                swElapsedBaseMs = 0L;
                tmState = "stopped";
                tmRemainingMs = 0L;
                cancelTimerCallback();
                cancelAlarmNotification();
                break;
        }

        saveStateToPrefs();
        refreshNotificationsAndLifecycle();
        return START_STICKY;
    }

    private void scheduleTimerCompletion(long delayMs) {
        cancelTimerCallback();
        if (delayMs <= 0L) return;

        timerFinishRunnable = () -> {
            tmState = "stopped";
            tmRemainingMs = 0L;
            saveStateToPrefs();
            triggerTimerFinishedAlarm();
            notifyPlugin("timer", "finished", 0L, 0L);
            refreshNotificationsAndLifecycle();
        };
        handler.postDelayed(timerFinishRunnable, delayMs);

        countdownTickRunnable = new Runnable() {
            @Override
            public void run() {
                if (!"running".equals(tmState)) return;
                long rem = tmEndElapsedRealtime - SystemClock.elapsedRealtime();
                if (rem <= 0L) return;
                tmRemainingMs = rem;
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) {
                    nm.notify(NOTIF_ID_TIMER, buildTimerNotification());
                }
                long nextTickDelay = rem % 1000L;
                if (nextTickDelay < 150L) nextTickDelay += 1000L;
                handler.postDelayed(this, nextTickDelay);
            }
        };
        long firstDelay = delayMs % 1000L;
        if (firstDelay < 150L) firstDelay = 1000L;
        handler.postDelayed(countdownTickRunnable, firstDelay);
    }

    private void cancelTimerCallback() {
        if (timerFinishRunnable != null) {
            handler.removeCallbacks(timerFinishRunnable);
            timerFinishRunnable = null;
        }
        if (countdownTickRunnable != null) {
            handler.removeCallbacks(countdownTickRunnable);
            countdownTickRunnable = null;
        }
    }

    private void updateWakeLock(boolean shouldHold) {
        try {
            if (shouldHold) {
                if (wakeLock == null) {
                    PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                    if (pm != null) {
                        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "KinetiX::WorkoutClockWakeLock");
                        wakeLock.setReferenceCounted(false);
                    }
                }
                if (wakeLock != null && !wakeLock.isHeld()) {
                    wakeLock.acquire(4 * 60 * 60 * 1000L); // Maksimal 4 jam keamanan baterai
                }
            } else if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {}
    }

    private void refreshNotificationsAndLifecycle() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        boolean swActive = "running".equals(swState) || "paused".equals(swState);
        boolean tmActive = "running".equals(tmState) || "paused".equals(tmState);
        boolean anyRunning = "running".equals(swState) || "running".equals(tmState);

        updateWakeLock(anyRunning);

        if (!swActive && !tmActive) {
            nm.cancel(NOTIF_ID_STOPWATCH);
            nm.cancel(NOTIF_ID_TIMER);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
            stopSelf();
            return;
        }

        Notification swNotif = swActive ? buildStopwatchNotification() : null;
        Notification tmNotif = tmActive ? buildTimerNotification() : null;

        int fgId = tmActive ? NOTIF_ID_TIMER : NOTIF_ID_STOPWATCH;
        Notification fgNotif = tmActive ? tmNotif : swNotif;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(fgId, fgNotif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(fgId, fgNotif);
        }

        if (tmActive && swActive) {
            nm.notify(NOTIF_ID_STOPWATCH, swNotif);
        } else if (!swActive) {
            nm.cancel(NOTIF_ID_STOPWATCH);
        } else {
            nm.cancel(NOTIF_ID_TIMER);
        }
    }

    private Notification buildStopwatchNotification() {
        boolean running = "running".equals(swState);
        long currentElapsed = running
                ? Math.max(0L, SystemClock.elapsedRealtime() - swStartElapsedRealtime)
                : swElapsedBaseMs;

        String statusLabel = running
                ? (isEn() ? "Stopwatch • Running" : "Stopwatch Latihan • Berjalan")
                : (isEn() ? "Stopwatch • Paused (" + formatDuration(currentElapsed) + ")"
                          : "Stopwatch Latihan • Dijeda (" + formatDuration(currentElapsed) + ")");

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL_ONGOING_ID)
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(swTitle)
                .setContentText(statusLabel)
                .setSubText(isEn() ? "Workout Stopwatch" : "Stopwatch")
                .setContentIntent(createOpenAppIntent())
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT);

        if (running) {
            b.setWhen(System.currentTimeMillis() - currentElapsed)
             .setShowWhen(true)
             .setUsesChronometer(true);
        } else {
            b.setUsesChronometer(false)
             .setShowWhen(false);
        }

        String toggleLabel = running
                ? (isEn() ? "Pause" : "Jeda")
                : (isEn() ? "Resume" : "Lanjut");
        b.addAction(0, toggleLabel, createServiceActionIntent(ACTION_SW_TOGGLE, 101));
        b.addAction(0, isEn() ? "Stop" : "Hentikan", createServiceActionIntent(ACTION_SW_STOP, 102));

        return b.build();
    }

    private Notification buildTimerNotification() {
        boolean running = "running".equals(tmState);
        long currentRem = running
                ? Math.max(0L, tmEndElapsedRealtime - SystemClock.elapsedRealtime())
                : tmRemainingMs;

        String formattedRem = formatDuration(currentRem);
        String titleWithClock = tmTitle + "  •  " + formattedRem;
        String statusLabel = running
                ? (isEn() ? "Counting down • " + formattedRem + " left" : "Hitung mundur • Sisa " + formattedRem)
                : (isEn() ? "Paused • " + formattedRem + " left" : "Dijeda • Sisa " + formattedRem);

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL_ONGOING_ID)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle(titleWithClock)
                .setContentText(statusLabel)
                .setSubText(isEn() ? "Rest Timer" : "Timer")
                .setContentIntent(createOpenAppIntent())
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setUsesChronometer(false)
                .setShowWhen(false)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT);

        String toggleLabel = running
                ? (isEn() ? "Pause" : "Jeda")
                : (isEn() ? "Resume" : "Lanjut");
        b.addAction(0, toggleLabel, createServiceActionIntent(ACTION_TM_TOGGLE, 201));
        b.addAction(0, "+15s", createServiceActionIntent(ACTION_TM_ADD15, 202));
        b.addAction(0, isEn() ? "Skip" : "Lewati", createServiceActionIntent(ACTION_TM_SKIP, 203));

        return b.build();
    }

    private void triggerTimerFinishedAlarm() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            NotificationCompat.Builder alarmNotif = new NotificationCompat.Builder(this, CHANNEL_ALARM_ID)
                    .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                    .setContentTitle(isEn() ? "Rest Complete — Next Set!" : "Istirahat Selesai — Lanjut Set!")
                    .setContentText(isEn() ? "Your rest timer has finished. Tap to return to workout."
                                           : "Waktu istirahat telah habis. Ketuk untuk kembali latihan.")
                    .setContentIntent(createOpenAppIntent())
                    .setAutoCancel(true)
                    .setCategory(NotificationCompat.CATEGORY_ALARM)
                    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .addAction(0, isEn() ? "Dismiss" : "Tutup", createServiceActionIntent(ACTION_DISMISS_ALARM, 301));
            nm.notify(NOTIF_ID_ALARM, alarmNotif.build());
        }

        try {
            Vibrator vib = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) vib = vm.getDefaultVibrator();
            } else {
                vib = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vib != null && vib.hasVibrator()) {
                long[] pattern = new long[]{0, 400, 200, 400, 200, 600};
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vib.vibrate(VibrationEffect.createWaveform(pattern, -1));
                } else {
                    vib.vibrate(pattern, -1);
                }
            }
        } catch (Exception ignored) {}
    }

    private void cancelAlarmNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NOTIF_ID_ALARM);
    }

    private PendingIntent createOpenAppIntent() {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        openIntent.putExtra("open_tab", "view-workout");
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(this, 100, openIntent, flags);
    }

    private PendingIntent createServiceActionIntent(String action, int reqCode) {
        Intent svcIntent = new Intent(this, KinetixTimerService.class);
        svcIntent.setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getService(this, reqCode, svcIntent, flags);
    }

    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        NotificationChannel ongoing = new NotificationChannel(
                CHANNEL_ONGOING_ID,
                "KinetiX Live Stopwatch & Timer",
                NotificationManager.IMPORTANCE_DEFAULT
        );
        ongoing.setDescription("Live workout stopwatch and rest countdown timer in notification bar & lockscreen");
        ongoing.setShowBadge(false);
        ongoing.enableVibration(false);
        ongoing.setSound(null, null);
        ongoing.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ongoing);

        Uri alarmSound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (alarmSound == null) alarmSound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        NotificationChannel alarm = new NotificationChannel(
                CHANNEL_ALARM_ID,
                "KinetiX Rest Timer Alert",
                NotificationManager.IMPORTANCE_HIGH
        );
        alarm.setDescription("Sound and vibration alert when rest countdown finishes");
        alarm.enableVibration(true);
        alarm.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        alarm.setVibrationPattern(new long[]{0, 400, 200, 400, 200, 600});
        AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
        alarm.setSound(alarmSound, attrs);
        nm.createNotificationChannel(alarm);
    }

    private void notifyPlugin(String target, String action, long swMs, long tmMs) {
        KinetixTimerPlugin.dispatchNativeAction(target, action, swState, swMs, tmState, tmMs);
    }

    private void saveStateToPrefs() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
                .putString("swState", swState)
                .putLong("swElapsedBaseMs", swElapsedBaseMs)
                .putLong("swStartElapsedRealtime", swStartElapsedRealtime)
                .putString("swTitle", swTitle)
                .putString("tmState", tmState)
                .putLong("tmRemainingMs", tmRemainingMs)
                .putLong("tmTotalMs", tmTotalMs)
                .putLong("tmEndElapsedRealtime", tmEndElapsedRealtime)
                .putString("tmTitle", tmTitle)
                .putString("lang", lang)
                .apply();
    }

    private void restoreStateFromPrefs() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        swState = prefs.getString("swState", "stopped");
        swElapsedBaseMs = prefs.getLong("swElapsedBaseMs", 0L);
        swStartElapsedRealtime = prefs.getLong("swStartElapsedRealtime", 0L);
        swTitle = prefs.getString("swTitle", "Timer Latihan");
        tmState = prefs.getString("tmState", "stopped");
        tmRemainingMs = prefs.getLong("tmRemainingMs", 0L);
        tmTotalMs = prefs.getLong("tmTotalMs", 0L);
        tmEndElapsedRealtime = prefs.getLong("tmEndElapsedRealtime", 0L);
        tmTitle = prefs.getString("tmTitle", "Istirahat Set");
        lang = prefs.getString("lang", "id");

        if ("running".equals(tmState)) {
            long rem = tmEndElapsedRealtime - SystemClock.elapsedRealtime();
            if (rem <= 0L) {
                tmState = "stopped";
                tmRemainingMs = 0L;
            } else {
                scheduleTimerCompletion(rem);
            }
        }
    }

    private boolean isEn() {
        return "en".equalsIgnoreCase(lang);
    }

    private static String safeStr(String val, String fallback) {
        return (val != null && !val.trim().isEmpty()) ? val : fallback;
    }

    private static String formatDuration(long ms) {
        long totalSec = Math.max(0L, (ms + 500L) / 1000L);
        long hrs = totalSec / 3600L;
        long mins = (totalSec % 3600L) / 60L;
        long secs = totalSec % 60L;
        if (hrs > 0) {
            return String.format("%02d:%02d:%02d", hrs, mins, secs);
        }
        return String.format("%02d:%02d", mins, secs);
    }

    @Override
    public void onDestroy() {
        cancelTimerCallback();
        updateWakeLock(false);
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
