const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createRestorePoint } = require('./backup-helper');

// 1. Buat Restore Point & cadangan file penting
const rp = createRestorePoint('native-background-timer-stopwatch');
const rootDir = process.cwd();
const htmlPath = path.join(rootDir, 'KinetiX.html');
const androidAppDir = path.join(rootDir, 'android', 'app');
const manifestPath = path.join(androidAppDir, 'src', 'main', 'AndroidManifest.xml');

if (!fs.existsSync(htmlPath)) throw new Error('KinetiX.html tidak ditemukan.');
if (!fs.existsSync(manifestPath)) throw new Error('AndroidManifest.xml tidak ditemukan di ' + manifestPath);

const originalHtml = fs.readFileSync(htmlPath, 'utf8');
const originalManifest = fs.readFileSync(manifestPath, 'utf8');
fs.writeFileSync(htmlPath + '.bak', originalHtml, 'utf8');
fs.writeFileSync(manifestPath + '.bak', originalManifest, 'utf8');

// 2. Deteksi otomatis package name & MainActivity di folder android/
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
const mainActivityJava = findFileRecursive(javaSrcRoot, 'MainActivity.java');
const mainActivityKt = findFileRecursive(javaSrcRoot, 'MainActivity.kt');
const mainActivityPath = mainActivityJava || mainActivityKt;

if (!mainActivityPath) {
  throw new Error('MainActivity.java / MainActivity.kt tidak ditemukan di ' + javaSrcRoot);
}

const originalMainActivity = fs.readFileSync(mainActivityPath, 'utf8');
fs.writeFileSync(mainActivityPath + '.bak', originalMainActivity, 'utf8');

const pkgMatch = originalMainActivity.match(/^\s*package\s+([a-zA-Z0-9_.]+)\s*;?/m);
if (!pkgMatch) throw new Error('Package name tidak ditemukan di ' + mainActivityPath);
const packageName = pkgMatch[1];
const packageDir = path.dirname(mainActivityPath);

console.log('Package Android terdeteksi:', packageName);

// 3. Generate KinetixTimerService.java (Foreground Service + Live Chronometer + Alarm)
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
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

public class KinetixTimerService extends Service {
    public static final String CHANNEL_ONGOING_ID = "kinetix_live_clock_channel";
    public static final String CHANNEL_ALARM_ID = "kinetix_timer_alarm_channel";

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

    // Stopwatch state: "stopped" | "running" | "paused"
    private String swState = "stopped";
    private long swElapsedBaseMs = 0L;
    private long swStartElapsedRealtime = 0L;
    private String swTitle = "Sesi Latihan";

    // Rest Timer state: "stopped" | "running" | "paused"
    private String tmState = "stopped";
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
            case ACTION_SYNC_STOPWATCH:
                swState = safeStr(intent.getStringExtra("state"), "stopped");
                swElapsedBaseMs = Math.max(0L, intent.getLongExtra("elapsedMs", 0L));
                swTitle = safeStr(intent.getStringExtra("title"), isEn() ? "Workout Session" : "Sesi Latihan");
                if ("running".equals(swState)) {
                    swStartElapsedRealtime = SystemClock.elapsedRealtime() - swElapsedBaseMs;
                }
                break;

            case ACTION_SYNC_TIMER:
                tmState = safeStr(intent.getStringExtra("state"), "stopped");
                tmRemainingMs = Math.max(0L, intent.getLongExtra("remainingMs", 0L));
                tmTotalMs = Math.max(tmRemainingMs, intent.getLongExtra("totalMs", tmRemainingMs));
                tmTitle = safeStr(intent.getStringExtra("title"), isEn() ? "Set Rest Timer" : "Istirahat Set");
                cancelAlarmNotification();
                if ("running".equals(tmState) && tmRemainingMs > 0L) {
                    tmEndElapsedRealtime = SystemClock.elapsedRealtime() + tmRemainingMs;
                    scheduleTimerCompletion(tmRemainingMs);
                } else {
                    cancelTimerCallback();
                }
                break;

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

    private void refreshNotificationsAndLifecycle() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        boolean swActive = "running".equals(swState) || "paused".equals(swState);
        boolean tmActive = "running".equals(tmState) || "paused".equals(tmState);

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

        // Prioritaskan Rest Timer sebagai notifikasi utama foreground bila keduanya aktif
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
                ? (isEn() ? "Workout Stopwatch \u2022 Running" : "Stopwatch Latihan \u2022 Berjalan")
                : (isEn() ? "Workout Stopwatch \u2022 Paused (" + formatDuration(currentElapsed) + ")"
                          : "Stopwatch Latihan \u2022 Dijeda (" + formatDuration(currentElapsed) + ")");

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL_ONGOING_ID)
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(swTitle)
                .setContentText(statusLabel)
                .setContentIntent(createOpenAppIntent())
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setPriority(NotificationCompat.PRIORITY_LOW);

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
                ? (isEn() ? "Rest Timer \u2022 Counting down" : "Rest Timer \u2022 Hitung mundur")
                : (isEn() ? "Rest Timer \u2022 Paused (" + formatDuration(currentRem) + ")"
                          : "Rest Timer \u2022 Dijeda (" + formatDuration(currentRem) + ")");

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL_ONGOING_ID)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle(tmTitle)
                .setContentText(statusLabel)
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
                long[] pattern = new long[]{0, 350, 200, 350, 200, 500};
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
                NotificationManager.IMPORTANCE_LOW
        );
        ongoing.setDescription("Live workout stopwatch and rest countdown timer in notification bar");
        ongoing.setShowBadge(false);
        ongoing.enableVibration(false);
        ongoing.setSound(null, null);
        nm.createNotificationChannel(ongoing);

        Uri alarmSound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        NotificationChannel alarm = new NotificationChannel(
                CHANNEL_ALARM_ID,
                "KinetiX Rest Timer Alert",
                NotificationManager.IMPORTANCE_HIGH
        );
        alarm.setDescription("Sound and vibration alert when rest countdown finishes");
        alarm.enableVibration(true);
        alarm.setVibrationPattern(new long[]{0, 350, 200, 350, 200, 500});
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
        swTitle = prefs.getString("swTitle", "Sesi Latihan");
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
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
`;

// 4. Generate KinetixTimerPlugin.java (Bridge Capacitor JS <-> Android Service)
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
        String title = call.getString("title", "Sesi Latihan");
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

// 5. Daftarkan KinetixTimerPlugin di MainActivity.java / MainActivity.kt
let updatedMainActivity = originalMainActivity;
if (mainActivityJava) {
  if (!updatedMainActivity.includes('registerPlugin(KinetixTimerPlugin.class)')) {
    if (!updatedMainActivity.includes('import android.os.Bundle;')) {
      updatedMainActivity = updatedMainActivity.replace(
        /^(package\s+[a-zA-Z0-9_.]+;\s*)/m,
        '$1\nimport android.os.Bundle;\n'
      );
    }
    if (/super\.onCreate\s*\(\s*savedInstanceState\s*\)\s*;/.test(updatedMainActivity)) {
      updatedMainActivity = updatedMainActivity.replace(
        /super\.onCreate\s*\(\s*savedInstanceState\s*\)\s*;/,
        'registerPlugin(KinetixTimerPlugin.class);\n        super.onCreate(savedInstanceState);'
      );
    } else {
      updatedMainActivity = updatedMainActivity.replace(
        /(public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{)/,
        '$1\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        registerPlugin(KinetixTimerPlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n'
      );
    }
  }
} else if (mainActivityKt) {
  if (!updatedMainActivity.includes('registerPlugin(KinetixTimerPlugin::class.java)')) {
    if (!updatedMainActivity.includes('import android.os.Bundle')) {
      updatedMainActivity = updatedMainActivity.replace(
        /^(package\s+[a-zA-Z0-9_.]+\s*)/m,
        '$1\nimport android.os.Bundle\n'
      );
    }
    if (/super\.onCreate\s*\(\s*savedInstanceState\s*\)/.test(updatedMainActivity)) {
      updatedMainActivity = updatedMainActivity.replace(
        /super\.onCreate\s*\(\s*savedInstanceState\s*\)/,
        'registerPlugin(KinetixTimerPlugin::class.java)\n        super.onCreate(savedInstanceState)'
      );
    } else {
      updatedMainActivity = updatedMainActivity.replace(
        /(class\s+MainActivity\s*:\s*BridgeActivity\s*\(\s*\)\s*\{)/,
        '$1\n    override fun onCreate(savedInstanceState: Bundle?) {\n        registerPlugin(KinetixTimerPlugin::class.java)\n        super.onCreate(savedInstanceState)\n    }\n'
      );
    }
  }
}
fs.writeFileSync(mainActivityPath, updatedMainActivity, 'utf8');

// 6. Perbarui AndroidManifest.xml (Permissions + Foreground Service declaration)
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

// 7. Sisipkan #MODULE: NATIVE_CLOCK_BRIDGE ke KinetiX.html (Wall-Clock + Native Sync)
function collectInventory(sourceHtml) {
  const ids = new Set([...sourceHtml.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)].map(m => m[1]));
  const scripts = [...sourceHtml.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  const funcs = new Set();
  scripts.forEach(code => {
    for (const m of code.matchAll(/\bfunction\s+([a-zA-Z0-9_$]+)\s*\(/g)) funcs.add(m[1]);
    for (const m of code.matchAll(/\bwindow\.([a-zA-Z0-9_$]+)\s*=/g)) funcs.add('window.' + m[1]);
  });
  return { ids, funcs, scripts };
}

const beforeInv = collectInventory(originalHtml);

const bridgeMarker = '/* #MODULE: NATIVE_CLOCK_BRIDGE */';
const nativeClockBridgeModule = String.raw`  <script>
    ${bridgeMarker}
    (function initKinetixNativeClockBridge() {
      var STORAGE_KEY = 'kx_native_clock_wall_v1';
      var permRequested = false;
      var lastSwSig = '';
      var lastTmSig = '';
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

      function formatDisplayMs(ms) {
        var totalSec = Math.max(0, Math.round((Number(ms) || 0) / 1000));
        var h = Math.floor(totalSec / 3600);
        var m = Math.floor((totalSec % 3600) / 60);
        var s = totalSec % 60;
        var pad = function (v) { return v < 10 ? '0' + v : String(v); };
        return h > 0 ? (pad(h) + ':' + pad(m) + ':' + pad(s)) : (pad(m) + ':' + pad(s));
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
          var now = Date.now();
          var snap = {
            savedAt: now,
            swState: sw.state,
            swElapsedMs: sw.elapsedMs,
            tmState: tm.state,
            tmRemainingMs: tm.remainingMs
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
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
        var woTitle = (titleEl && titleEl.textContent.trim()) || (lang === 'en' ? 'Workout Session' : 'Sesi Latihan');
        var tmTitle = lang === 'en' ? 'Set Rest Timer' : 'Istirahat Set';

        var swSig = sw.state + ':' + Math.round(sw.elapsedMs / 1000) + ':' + lang;
        if (force || swSig !== lastSwSig) {
          lastSwSig = swSig;
          try {
            plugin.syncStopwatch({
              state: sw.state,
              elapsedMs: sw.elapsedMs,
              title: woTitle,
              lang: lang
            });
          } catch (_) {}
        }

        var tmSig = tm.state + ':' + Math.round(tm.remainingMs / 1000) + ':' + lang;
        if (force || tmSig !== lastTmSig) {
          lastTmSig = tmSig;
          try {
            plugin.syncTimer({
              state: tm.state,
              remainingMs: tm.remainingMs,
              totalMs: tm.remainingMs,
              title: tmTitle,
              lang: lang
            });
          } catch (_) {}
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

      // Sinkronkan ketika user menekan tombol kontrol di layar aplikasi
      document.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
        if (!btn) return;
        var id = btn.id || '';
        if (id === 'btn-stopwatch-toggle' || id === 'timer-pause-btn' ||
            id === 'btn-finish-workout' || id === 'btn-cancel-rest-session' ||
            (btn.closest && (btn.closest('#rest-timer-box') || btn.closest('#wo-stopwatch-bar')))) {
          attachNativeListener();
          setTimeout(function () { syncToNative(true); }, 60);
        }
      }, true);

      // Rekonsiliasi saat aplikasi kembali dari background (screen unlock / task switch)
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') {
          attachNativeListener();
          var plugin = getPlugin();
          if (plugin && typeof plugin.getState === 'function') {
            plugin.getState().then(function (st) {
              if (!st) return;
              var swDisp = document.getElementById('session-stopwatch-display');
              if (swDisp && st.swState !== 'stopped' && st.swElapsedMs > 0) {
                swDisp.textContent = formatDisplayMs(st.swElapsedMs);
              }
              var tmDisp = document.getElementById('timer-display');
              if (tmDisp && st.tmState !== 'stopped' && st.tmRemainingMs > 0) {
                tmDisp.textContent = formatDisplayMs(st.tmRemainingMs);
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
        setTimeout(function () { syncToNative(true); }, 350);
      });
    })();
  </script>\n`;

let updatedHtml = originalHtml;
if (!updatedHtml.includes(bridgeMarker)) {
  const bodyCloseIdx = updatedHtml.lastIndexOf('</body>');
  if (bodyCloseIdx < 0) throw new Error('Tag </body> tidak ditemukan.');
  updatedHtml = updatedHtml.slice(0, bodyCloseIdx) + nativeClockBridgeModule + updatedHtml.slice(bodyCloseIdx);
}

// 8. Verifikasi inventaris ID HTML & Fungsi JS + Sintaks JS + Unit Test Bridge
const afterInv = collectInventory(updatedHtml);
const missingIds = [...beforeInv.ids].filter(id => !afterInv.ids.has(id));
if (missingIds.length > 0) throw new Error('ABORT! ID HTML hilang: ' + missingIds.join(', '));

const missingFuncs = [...beforeInv.funcs].filter(fn => !afterInv.funcs.has(fn));
if (missingFuncs.length > 0) throw new Error('ABORT! Fungsi JS hilang: ' + missingFuncs.join(', '));

const inlineScripts = [...updatedHtml.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
inlineScripts.forEach((code, idx) => new vm.Script(code, { filename: 'clock_bridge_' + (idx + 1) }));

// Tulis & jalankan unit test untuk bridge formatting & sync
const testsDir = path.join(rootDir, 'tests');
fs.mkdirSync(testsDir, { recursive: true });
const clockTestCode = `'use strict';
var assert = require('assert');
var fs = require('fs');
var vm = require('vm');

var html = fs.readFileSync('KinetiX.html', 'utf8');
var bridgeMatch = html.match(/<script>\\s*\\/\\* #MODULE: NATIVE_CLOCK_BRIDGE \\*\\/[\\s\\S]*?<\\/script>/);
assert.ok(bridgeMatch, 'NATIVE_CLOCK_BRIDGE must exist in KinetiX.html');

var jsBody = bridgeMatch[0].replace(/^<script>|<\\/script>$/g, '');
var syncedSw = null, syncedTm = null;
var sb = {
  window: {
    Capacitor: {
      Plugins: {
        KinetixTimer: {
          requestNotificationPermission: function () {},
          syncStopwatch: function (p) { syncedSw = p; },
          syncTimer: function (p) { syncedTm = p; },
          addListener: function () {}
        }
      }
    }
  },
  document: {
    getElementById: function (id) {
      if (id === 'session-stopwatch-display') return { textContent: '01:05:30' };
      if (id === 'stopwatch-status-label') return { textContent: 'TIMER LATIHAN BERJALAN' };
      if (id === 'rest-timer-box') return { classList: { contains: function () { return false; } }, querySelectorAll: function () { return []; } };
      if (id === 'timer-display') return { textContent: '01:30' };
      if (id === 'timer-status-text') return { textContent: 'ISTIRAHAT BERJALAN' };
      if (id === 'wo-title') return { textContent: 'Push A (Chest, Shoulders & Triceps)' };
      return null;
    },
    addEventListener: function () {}
  },
  localStorage: { setItem: function () {} },
  setTimeout: setTimeout
};
vm.createContext(sb);
vm.runInContext(jsBody, sb);

assert.strictEqual(sb.window.KinetixNativeClock.parseDisplayMs('01:30'), 90000);
assert.strictEqual(sb.window.KinetixNativeClock.parseDisplayMs('01:05:30'), 3930000);
assert.strictEqual(sb.window.KinetixNativeClock.formatDisplayMs(3930000), '01:05:30');

sb.window.KinetixNativeClock.syncToNative(true);
assert.strictEqual(syncedSw.state, 'running');
assert.strictEqual(syncedSw.elapsedMs, 3930000);
assert.strictEqual(syncedTm.state, 'running');
assert.strictEqual(syncedTm.remainingMs, 90000);

console.log('ALL NATIVE CLOCK BRIDGE TESTS PASSED!');
`;

fs.writeFileSync(htmlPath, updatedHtml, 'utf8');
const clockTestPath = path.join(testsDir, 'clock-bridge.test.js');
fs.writeFileSync(clockTestPath, clockTestCode, 'utf8');
require(clockTestPath);

console.log(`SUKSES INSTALASI NATIVE TIMER & STOPWATCH [${rp.rpId}]!`);
console.log(`- ID HTML terjaga: ${afterInv.ids.size}/${beforeInv.ids.size} (0 hilang)`);
console.log(`- Fungsi JS terjaga: ${afterInv.funcs.size}/${beforeInv.funcs.size} (0 hilang)`);
console.log(`- Native Android Service & Plugin terpasang di: ${packageDir}`);
