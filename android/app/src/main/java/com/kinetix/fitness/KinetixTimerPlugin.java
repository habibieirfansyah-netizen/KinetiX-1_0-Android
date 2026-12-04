package com.kinetix.fitness;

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
        long elapsedMs = call.getData().optLong("elapsedMs", 0L);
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
        long remainingMs = call.getData().optLong("remainingMs", 0L);
        long totalMs = call.getData().optLong("totalMs", remainingMs);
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
