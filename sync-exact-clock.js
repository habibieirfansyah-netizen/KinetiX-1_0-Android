const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createRestorePoint } = require('./backup-helper');

const rp = createRestorePoint('exact-1to1-lockscreen-clock');
const rootDir = process.cwd();
const htmlPath = path.join(rootDir, 'KinetiX.html');
const androidAppDir = path.join(rootDir, 'android', 'app');
const manifestPath = path.join(androidAppDir, 'src', 'main', 'AndroidManifest.xml');

if (!fs.existsSync(htmlPath)) throw new Error('KinetiX.html tidak ditemukan.');
if (!fs.existsSync(manifestPath)) throw new Error('AndroidManifest.xml tidak ditemukan.');

const originalHtml = fs.readFileSync(htmlPath, 'utf8');
const originalManifest = fs.readFileSync(manifestPath, 'utf8');
fs.writeFileSync(htmlPath + '.bak', originalHtml, 'utf8');
fs.writeFileSync(manifestPath + '.bak', originalManifest, 'utf8');

function findFileRecursive(dir, targetName) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findFileRecursive(full, targetName);
      if (found) return found;
    } else if (entry.name === targetName) {
      return full;
    }
  }
  return null;
}

const javaSrcRoot = path.join(androidAppDir, 'src', 'main', 'java');
const mainActivityPath = findFileRecursive(javaSrcRoot, 'MainActivity.java') || findFileRecursive(javaSrcRoot, 'MainActivity.kt');
if (!mainActivityPath) throw new Error('MainActivity tidak ditemukan.');

const originalMainActivity = fs.readFileSync(mainActivityPath, 'utf8');
const pkgMatch = originalMainActivity.match(/^\s*package\s+([a-zA-Z0-9_.]+)\s*;?/m);
const packageName = pkgMatch[1];
const packageDir = path.dirname(mainActivityPath);

// 1. KinetixTimerService.java: Foreground Service + Live Chronometer 1:1 + Partial WakeLock + Lockscreen Alarm
const serviceJavaCode = `package ${packageName};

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
                    // Jika sudah running di native dan selisih < 1500ms, pertahankan anchor asli agar tidak melompat
                    if ("running".equals(swState)) {
                        long currentNative = Math.max(0L, SystemClock.elapsedRealtime() - swStartElapsedRealtime);
                        if (Math.abs(currentNative - incomingElapsed) > 1500L) {
                            swElapsedBaseMs = incomingElapsed;
                            swStartElapsedRealtime = SystemClock.elapsedRealtime() - incomingElapsed;
                        }
                    } else {
                        swElapsedBaseMs = incomingElapsed;
                        swStartElapsedRealtime = SystemClock.elapsedRealtime() - incomingElapsed;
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
        timerFinishRunnable = () -> {
            tmState = "stopped";
            tmRemainingMs = 0L;
            saveStateToPrefs();
            triggerTimerFinishedAlarm();
            notifyPlugin("timer", "finished", 0L, 0L);
            refreshNotificationsAndLifecycle();
        };
        handler.postDelayed(timerFinishRunnable, Math.max(50L, delayMs));
    }

    private void cancelTimerCallback() {
        if (timerFinishRunnable != null) {
            handler.removeCallbacks(timerFinishRunnable);
            timerFinishRunnable = null;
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
                ? (isEn() ? "Stopwatch \u2022 Running" : "Stopwatch Latihan \u2022 Berjalan")
                : (isEn() ? "Stopwatch \u2022 Paused (" + formatDuration(currentElapsed) + ")"
                          : "Stopwatch Latihan \u2022 Dijeda (" + formatDuration(currentElapsed) + ")");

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

        String statusLabel = running
                ? (isEn() ? "Rest Timer \u2022 Counting down" : "Istirahat Set \u2022 Hitung mundur")
                : (isEn() ? "Rest Timer \u2022 Paused (" + formatDuration(currentRem) + ")"
                          : "Istirahat Set \u2022 Dijeda (" + formatDuration(currentRem) + ")");

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL_ONGOING_ID)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle(tmTitle)
                .setContentText(statusLabel)
                .setSubText(isEn() ? "Rest Timer" : "Timer")
                .setContentIntent(createOpenAppIntent())
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT);

        if (running && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            b.setWhen(System.currentTimeMillis() + currentRem)
             .setShowWhen(true)
             .setUsesChronometer(true)
             .setChronometerCountDown(true);
        } else {
            b.setUsesChronometer(false)
             .setShowWhen(false);
        }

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
                    .setContentTitle(isEn() ? "Rest Complete \u2014 Next Set!" : "Istirahat Selesai \u2014 Lanjut Set!")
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
`;

// 2. KinetixTimerPlugin.java: Capacitor Bridge
const pluginJavaCode = `package ${packageName};

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.SystemClock;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "KinetixTimer",
    permissions = {
        @Permission(
            strings = { Manifest.permission.POST_NOTIFICATIONS },
            alias = "notifications"
        )
    }
)
public class KinetixTimerPlugin extends Plugin {
    private static KinetixTimerPlugin activeInstance;
    private static final String PREFS_NAME = "kinetix_native_clock_prefs";

    @Override
    public void load() {
        super.load();
        activeInstance = this;
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            JSObject res = new JSObject();
            res.put("granted", true);
            call.resolve(res);
            return;
        }
        if (getPermissionState("notifications") == PermissionState.GRANTED) {
            JSObject res = new JSObject();
            res.put("granted", true);
            call.resolve(res);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsPermCallback");
    }

    @PermissionCallback
    private void notificationsPermCallback(PluginCall call) {
        JSObject res = new JSObject();
        res.put("granted", getPermissionState("notifications") == PermissionState.GRANTED);
        call.resolve(res);
    }

    @PluginMethod
    public void syncStopwatch(PluginCall call) {
        String state = call.getString("state", "stopped");
        long elapsedMs = call.getLong("elapsedMs", 0L);
        String title = call.getString("title", "Timer Latihan");
        String lang = call.getString("lang", "id");

        Intent intent = new Intent(getContext(), KinetixTimerService.class);
        intent.setAction(KinetixTimerService.ACTION_SYNC_STOPWATCH);
        intent.putExtra("state", state);
        intent.putExtra("elapsedMs", elapsedMs);
        intent.putExtra("title", title);
        intent.putExtra("lang", lang);

        startOrDispatchService(intent, !"stopped".equals(state));
        call.resolve();
    }

    @PluginMethod
    public void syncTimer(PluginCall call) {
        String state = call.getString("state", "stopped");
        long remainingMs = call.getLong("remainingMs", 0L);
        long totalMs = call.getLong("totalMs", remainingMs);
        String title = call.getString("title", "Istirahat Set");
        String lang = call.getString("lang", "id");

        Intent intent = new Intent(getContext(), KinetixTimerService.class);
        intent.setAction(KinetixTimerService.ACTION_SYNC_TIMER);
        intent.putExtra("state", state);
        intent.putExtra("remainingMs", remainingMs);
        intent.putExtra("totalMs", totalMs);
        intent.putExtra("title", title);
        intent.putExtra("lang", lang);

        startOrDispatchService(intent, !"stopped".equals(state) && remainingMs > 0L);
        call.resolve();
    }

    @PluginMethod
    public void stopAll(PluginCall call) {
        Intent intent = new Intent(getContext(), KinetixTimerService.class);
        intent.setAction(KinetixTimerService.ACTION_STOP_ALL);
        try {
            getContext().startService(intent);
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void getState(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String swState = prefs.getString("swState", "stopped");
        long swElapsed = prefs.getLong("swElapsedBaseMs", 0L);
        if ("running".equals(swState)) {
            swElapsed = Math.max(0L, SystemClock.elapsedRealtime() - prefs.getLong("swStartElapsedRealtime", 0L));
        }

        String tmState = prefs.getString("tmState", "stopped");
        long tmRem = prefs.getLong("tmRemainingMs", 0L);
        if ("running".equals(tmState)) {
            tmRem = Math.max(0L, prefs.getLong("tmEndElapsedRealtime", 0L) - SystemClock.elapsedRealtime());
            if (tmRem <= 0L) tmState = "stopped";
        }

        JSObject ret = new JSObject();
        ret.put("swState", swState);
        ret.put("swElapsedMs", swElapsed);
        ret.put("tmState", tmState);
        ret.put("tmRemainingMs", tmRem);
        call.resolve(ret);
    }

    private void startOrDispatchService(Intent intent, boolean isActive) {
        try {
            if (isActive) {
                ContextCompat.startForegroundService(getContext(), intent);
            } else {
                getContext().startService(intent);
            }
        } catch (Exception ignored) {}
    }

    public static void dispatchNativeAction(
            String target,
            String action,
            String swState,
            long swElapsedMs,
            String tmState,
            long tmRemainingMs
    ) {
        if (activeInstance == null) return;
        JSObject data = new JSObject();
        data.put("target", target);
        data.put("action", action);
        data.put("swState", swState);
        data.put("swElapsedMs", swElapsedMs);
        data.put("tmState", tmState);
        data.put("tmRemainingMs", tmRemainingMs);
        activeInstance.notifyListeners("timerAction", data);
    }
}
`;

fs.writeFileSync(path.join(packageDir, 'KinetixTimerService.java'), serviceJavaCode, 'utf8');
fs.writeFileSync(path.join(packageDir, 'KinetixTimerPlugin.java'), pluginJavaCode, 'utf8');

// 3. Pastikan MainActivity mendaftarkan KinetixTimerPlugin
let updatedMainActivity = originalMainActivity;
if (mainActivityPath.endsWith('.java') && !updatedMainActivity.includes('registerPlugin(KinetixTimerPlugin.class)')) {
  updatedMainActivity = updatedMainActivity.replace(
    /super\.onCreate\s*\(\s*savedInstanceState\s*\)\s*;/,
    'registerPlugin(KinetixTimerPlugin.class);\n        super.onCreate(savedInstanceState);'
  );
  fs.writeFileSync(mainActivityPath, updatedMainActivity, 'utf8');
}

// 4. Pastikan AndroidManifest.xml memiliki permission & service declaration
let updatedManifest = originalManifest;
const requiredPermissions = [
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.VIBRATE',
  'android.permission.WAKE_LOCK'
];
const permBlocks = requiredPermissions
  .filter(p => !updatedManifest.includes(p))
  .map(p => `    <uses-permission android:name="${p}" />`)
  .join('\n');
if (permBlocks) {
  updatedManifest = updatedManifest.replace(/<application\b/, permBlocks + '\n\n    <application');
}
const serviceDeclaration = `        <service
            android:name=".KinetixTimerService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="specialUse">
            <property
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="Workout stopwatch and rest countdown timer" />
        </service>`;
if (!updatedManifest.includes('.KinetixTimerService')) {
  updatedManifest = updatedManifest.replace(/<\/application>/, serviceDeclaration + '\n    </application>');
}
fs.writeFileSync(manifestPath, updatedManifest, 'utf8');

// 5. Bangun NATIVE_CLOCK_BRIDGE dengan String.raw (1:1 nominal, auto-observe status & lockscreen reconcile)
const bridgeMarker = '/* #MODULE: NATIVE_CLOCK_BRIDGE */';
const nativeClockBridgeModule = String.raw`  <script>
    /* #MODULE: NATIVE_CLOCK_BRIDGE */
    (function initKinetixNativeClockBridge() {
      var STORAGE_KEY = 'kx_native_clock_wall_v2';
      var permRequested = false;
      var lastSwState = '';
      var lastSwBucket = -1;
      var lastTmState = '';
      var lastTmBucket = -1;
      var listenerAttached = false;

      function getPlugin() {
        return (typeof window !== 'undefined' &&
          window.Capacitor &&
          window.Capacitor.Plugins &&
          window.Capacitor.Plugins.KinetixTimer)
          ? window.Capacitor.Plugins.KinetixTimer
          : null;
      }

      function getLang() {
        return (typeof State !== 'undefined' && State.settings && State.settings.lang === 'en') ? 'en' : 'id';
      }

      function parseDisplayMs(text) {
        var clean = String(text || '').trim();
        var parts = clean.split(':').map(function (n) { return parseInt(n, 10); });
        if (parts.some(isNaN)) return 0;
        if (parts.length === 3) return ((parts[0] * 3600) + (parts[1] * 60) + parts[2]) * 1000;
        if (parts.length === 2) return ((parts[0] * 60) + parts[1]) * 1000;
        return 0;
      }

      function formatDisplayMs(ms, forceHours) {
        var totalSec = Math.max(0, Math.round((Number(ms) || 0) / 1000));
        var h = Math.floor(totalSec / 3600);
        var m = Math.floor((totalSec % 3600) / 60);
        var s = totalSec % 60;
        var pad = function (v) { return v < 10 ? '0' + v : String(v); };
        return (forceHours || h > 0) ? (pad(h) + ':' + pad(m) + ':' + pad(s)) : (pad(m) + ':' + pad(s));
      }

      function detectStopwatchState() {
        var dispEl = document.getElementById('session-stopwatch-display');
        var statusEl = document.getElementById('stopwatch-status-label');
        var wrapEl = document.getElementById('wo-active-wrapper');
        if (!dispEl || !statusEl) return { state: 'stopped', elapsedMs: 0 };
        if (wrapEl && wrapEl.classList.contains('hidden')) return { state: 'stopped', elapsedMs: 0 };

        var statusTxt = (statusEl.textContent || '').toUpperCase();
        var elapsedMs = parseDisplayMs(dispEl.textContent);
        if (statusTxt.indexOf('BERJALAN') >= 0 || statusTxt.indexOf('RUNNING') >= 0) {
          return { state: 'running', elapsedMs: elapsedMs };
        }
        if (statusTxt.indexOf('DIJEDA') >= 0 || statusTxt.indexOf('PAUSE') >= 0) {
          return { state: 'paused', elapsedMs: elapsedMs };
        }
        return { state: 'stopped', elapsedMs: 0 };
      }

      function detectTimerState() {
        var boxEl = document.getElementById('rest-timer-box');
        var dispEl = document.getElementById('timer-display');
        var statusEl = document.getElementById('timer-status-text');
        if (!boxEl || !dispEl || !statusEl) return { state: 'stopped', remainingMs: 0 };
        if (boxEl.classList.contains('hidden')) return { state: 'stopped', remainingMs: 0 };

        var statusTxt = (statusEl.textContent || '').toUpperCase();
        var remMs = parseDisplayMs(dispEl.textContent);
        if (remMs <= 0 || statusTxt.indexOf('SELESAI') >= 0 || statusTxt.indexOf('COMPLETE') >= 0 ||
            statusTxt.indexOf('DILEWATI') >= 0 || statusTxt.indexOf('SKIPPED') >= 0 ||
            statusTxt.indexOf('SIAP') >= 0 || statusTxt.indexOf('READY') >= 0) {
          return { state: 'stopped', remainingMs: 0 };
        }
        if (statusTxt.indexOf('DIJEDA') >= 0 || statusTxt.indexOf('PAUSE') >= 0) {
          return { state: 'paused', remainingMs: remMs };
        }
        return { state: 'running', remainingMs: remMs };
      }

      function ensurePermissionOnce(plugin) {
        if (!plugin || permRequested) return;
        permRequested = true;
        try { plugin.requestNotificationPermission(); } catch (_) {}
      }

      function saveWallClockSnapshot(sw, tm) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({
            savedAt: Date.now(),
            swState: sw.state,
            swElapsedMs: sw.elapsedMs,
            tmState: tm.state,
            tmRemainingMs: tm.remainingMs
          }));
        } catch (_) {}
      }

      function syncToNative(force) {
        var sw = detectStopwatchState();
        var tm = detectTimerState();
        saveWallClockSnapshot(sw, tm);

        var plugin = getPlugin();
        if (!plugin) return;

        if (sw.state !== 'stopped' || tm.state !== 'stopped') {
          ensurePermissionOnce(plugin);
        }

        var lang = getLang();
        var titleEl = document.getElementById('wo-title');
        var woTitle = (titleEl && titleEl.textContent.trim()) || (lang === 'en' ? 'Workout Stopwatch' : 'Timer Latihan');
        var tmTitle = lang === 'en' ? 'Set Rest Timer' : 'Istirahat Set';

        var swSec = Math.round(sw.elapsedMs / 1000);
        if (force || sw.state !== lastSwState || (sw.state === 'paused' && swSec !== lastSwBucket)) {
          lastSwState = sw.state;
          lastSwBucket = swSec;
          try {
            plugin.syncStopwatch({
              state: sw.state,
              elapsedMs: sw.elapsedMs,
              title: woTitle,
              lang: lang
            });
          } catch (_) {}
        }

        var tmSec = Math.round(tm.remainingMs / 1000);
        // Kirim ulang ke native jika state berubah atau ada lonjakan nominal > 2 detik (misal tekan tombol +15s)
        var tmJumped = Math.abs(tmSec - lastTmBucket) > 2;
        if (force || tm.state !== lastTmState || tmJumped) {
          lastTmState = tm.state;
          lastTmBucket = tmSec;
          try {
            plugin.syncTimer({
              state: tm.state,
              remainingMs: tm.remainingMs,
              totalMs: tm.remainingMs,
              title: tmTitle,
              lang: lang
            });
          } catch (_) {}
        } else {
          lastTmBucket = tmSec;
        }
      }

      function handleNativeNotificationAction(payload) {
        if (!payload || !payload.target) return;
        if (payload.target === 'stopwatch') {
          if (payload.action === 'pause' || payload.action === 'resume') {
            var swBtn = document.getElementById('btn-stopwatch-toggle');
            if (swBtn) swBtn.click();
          } else if (payload.action === 'stop') {
            var cancelBtn = document.getElementById('btn-cancel-rest-session');
            if (cancelBtn) cancelBtn.click();
          }
        } else if (payload.target === 'timer') {
          if (payload.action === 'pause' || payload.action === 'resume') {
            var tmPauseBtn = document.getElementById('timer-pause-btn');
            if (tmPauseBtn) tmPauseBtn.click();
          } else if (payload.action === 'add15') {
            var box = document.getElementById('rest-timer-box');
            if (box) {
              var addBtn = Array.from(box.querySelectorAll('button')).find(function (b) {
                return /\+15/.test(b.textContent || '');
              });
              if (addBtn) addBtn.click();
            }
          } else if (payload.action === 'skip') {
            var box2 = document.getElementById('rest-timer-box');
            if (box2) {
              var skipBtn = Array.from(box2.querySelectorAll('button')).find(function (b) {
                return /lewati|skip/i.test(b.textContent || '');
              });
              if (skipBtn) skipBtn.click();
            }
          }
        }
        setTimeout(function () { syncToNative(true); }, 80);
      }

      function attachNativeListener() {
        var plugin = getPlugin();
        if (!plugin || listenerAttached || typeof plugin.addListener !== 'function') return;
        listenerAttached = true;
        plugin.addListener('timerAction', function (data) {
          handleNativeNotificationAction(data);
        });
      }

      // Pantau perubahan status stopwatch & rest timer secara otomatis (termasuk saat auto-start setelah centang set!)
      function attachClockStatusObservers() {
        var idsToWatch = ['stopwatch-status-label', 'timer-status-text', 'timer-display', 'session-stopwatch-display'];
        idsToWatch.forEach(function (id) {
          var el = document.getElementById(id);
          if (!el || el.dataset.kxClockObs === '1') return;
          el.dataset.kxClockObs = '1';
          var obs = new MutationObserver(function () {
            attachNativeListener();
            syncToNative(false);
          });
          obs.observe(el, { childList: true, characterData: true, subtree: true });
        });
      }

      document.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('button, input[type="checkbox"]') : null;
        if (!btn) return;
        attachNativeListener();
        attachClockStatusObservers();
        setTimeout(function () { syncToNative(true); }, 60);
      }, true);

      // Saat layar dibuka dari lockscreen / kembali ke aplikasi: samakan angka aplikasi dengan jam native
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') {
          attachNativeListener();
          attachClockStatusObservers();
          var plugin = getPlugin();
          if (plugin && typeof plugin.getState === 'function') {
            plugin.getState().then(function (st) {
              if (!st) return;
              var swDisp = document.getElementById('session-stopwatch-display');
              if (swDisp && st.swState !== 'stopped' && st.swElapsedMs > 0) {
                swDisp.textContent = formatDisplayMs(st.swElapsedMs, true);
              }
              var tmDisp = document.getElementById('timer-display');
              if (tmDisp && st.tmState !== 'stopped' && st.tmRemainingMs > 0) {
                tmDisp.textContent = formatDisplayMs(st.tmRemainingMs, false);
              }
              syncToNative(true);
            }).catch(function () {});
          } else {
            syncToNative(true);
          }
        } else {
          syncToNative(true);
        }
      });

      window.KinetixNativeClock = {
        parseDisplayMs: parseDisplayMs,
        formatDisplayMs: formatDisplayMs,
        syncToNative: syncToNative
      };

      document.addEventListener('DOMContentLoaded', function () {
        attachNativeListener();
        attachClockStatusObservers();
        setTimeout(function () { syncToNative(true); }, 350);
      });
    })();
  </script>\n`;

// Ganti blok lama NATIVE_CLOCK_BRIDGE jika sudah ada, atau sisipkan sebelum </body>
let updatedHtml = originalHtml;
const existingBridgeRe = /<script>\s*\/\* #MODULE: NATIVE_CLOCK_BRIDGE \*\/[\s\S]*?<\/script>\s*/;
if (existingBridgeRe.test(updatedHtml)) {
  updatedHtml = updatedHtml.replace(existingBridgeRe, nativeClockBridgeModule);
} else {
  const bodyCloseIdx = updatedHtml.lastIndexOf('</body>');
  if (bodyCloseIdx < 0) throw new Error('Tag </body> tidak ditemukan.');
  updatedHtml = updatedHtml.slice(0, bodyCloseIdx) + nativeClockBridgeModule + updatedHtml.slice(bodyCloseIdx);
}

// Validasi sintaks seluruh <script> inline sebelum ditulis
const inlineScripts = [...updatedHtml.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
inlineScripts.forEach((code, idx) => new vm.Script(code, { filename: 'verified_clock_' + (idx + 1) }));

fs.writeFileSync(htmlPath, updatedHtml, 'utf8');
console.log(`SUKSES [${rp.rpId}]! Sinkronisasi 1:1 Stopwatch & Timer + Lockscreen Native Service siap.`);
