package com.kinetix.fitness;

import android.Manifest;
import android.os.Build;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.text.ParsePosition;
import java.text.SimpleDateFormat;
import java.util.Locale;
import java.util.LinkedHashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;

@CapacitorPlugin(
    name = "StreakReminder",
    permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class StreakReminderPlugin extends Plugin {
    @PluginMethod
    public void setReminder(PluginCall call) {
        Boolean enabled = call.getBoolean("enabled");
        if (enabled == null) {
            call.reject("Status pengingat tidak valid.");
            return;
        }
        if (!enabled) {
            applyReminder(call, false);
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notificationPermissionResult");
            return;
        }
        if (!NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            call.reject("Izin notifikasi Android belum diberikan.");
            return;
        }
        applyReminder(call, true);
    }

    @PluginMethod
    public void syncReminder(PluginCall call) {
        Boolean enabled = call.getBoolean("enabled");
        if (enabled == null) {
            call.reject("Status pengingat tidak valid.");
            return;
        }
        if (enabled && ((Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && getPermissionState("notifications") != PermissionState.GRANTED)
            || !NotificationManagerCompat.from(getContext()).areNotificationsEnabled())) {
            getContext().getSharedPreferences(StreakReminderReceiver.PREFERENCES, 0)
                .edit().putBoolean("enabled", false).apply();
            StreakReminderReceiver.scheduleNext(getContext());
            JSObject result = new JSObject();
            result.put("permissionGranted", false);
            call.resolve(result);
            return;
        }
        applyReminder(call, enabled);
    }

    @PluginMethod
    public void markCheckin(PluginCall call) {
        String date = call.getString("date", "");
        if (!isValidDate(date)) {
            call.reject("Tanggal check-in tidak valid.");
            return;
        }
        getContext().getSharedPreferences(StreakReminderReceiver.PREFERENCES, 0)
            .edit().putString("lastCheckinDate", date).apply();
        call.resolve();
    }

    @PermissionCallback
    private void notificationPermissionResult(PluginCall call) {
        if (getPermissionState("notifications") != PermissionState.GRANTED
            || !NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            call.reject("Izin notifikasi Android belum diberikan.");
            return;
        }
        applyReminder(call, true);
    }

    private void applyReminder(PluginCall call, boolean enabled) {
        try {
            String activeDays = normalizeActiveDays(call.getString("activeDays", "[]"));
            String lastCheckinDate = call.getString("lastCheckinDate", "");
            if (!lastCheckinDate.isEmpty() && !isValidDate(lastCheckinDate)) {
                call.reject("Tanggal check-in tidak valid.");
                return;
            }
            android.content.SharedPreferences.Editor editor =
                getContext().getSharedPreferences(StreakReminderReceiver.PREFERENCES, 0)
                    .edit()
                    .putBoolean("enabled", enabled)
                    .putString("activeDays", activeDays);
            if (!lastCheckinDate.isEmpty()) editor.putString("lastCheckinDate", lastCheckinDate);
            editor.apply();
            StreakReminderReceiver.scheduleNext(getContext());
            JSObject result = new JSObject();
            result.put("permissionGranted", !enabled || NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
            call.resolve(result);
        } catch (JSONException error) {
            call.reject("Jadwal latihan untuk pengingat tidak valid.");
        }
    }

    private static String normalizeActiveDays(String raw) throws JSONException {
        JSONArray values = new JSONArray(raw);
        Set<Integer> days = new LinkedHashSet<>();
        for (int i = 0; i < values.length(); i++) {
            int day = values.getInt(i);
            if (day < 0 || day > 6) throw new JSONException("Invalid weekday");
            days.add(day);
        }
        StringBuilder normalized = new StringBuilder();
        for (Integer day : days) {
            if (normalized.length() > 0) normalized.append(',');
            normalized.append(day);
        }
        return normalized.toString();
    }

    private static boolean isValidDate(String value) {
        if (value == null || !value.matches("\\d{4}-\\d{2}-\\d{2}")) return false;
        SimpleDateFormat parser = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        parser.setLenient(false);
        ParsePosition position = new ParsePosition(0);
        return parser.parse(value, position) != null && position.getIndex() == value.length();
    }
}
