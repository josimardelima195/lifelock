package com.lifelock.app;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.accessibility.AccessibilityEvent;

import org.json.JSONArray;

import java.util.Calendar;
import java.util.HashSet;
import java.util.Set;

public class AppGuardAccessibilityService extends AccessibilityService {
    private static final String PREFS = "lifelock_protection";
    private long lastLaunchAt = 0L;

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null || event.getPackageName() == null) return;
        String packageName = event.getPackageName().toString();
        if (packageName.equals(getPackageName())) return;

        SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (isAllowed(packageName, prefs)) return;
        if (isWakeCheckinRequired(prefs)) {
            long now = System.currentTimeMillis();
            if (now - lastLaunchAt >= 900) {
                lastLaunchAt = now;
                Intent checkin = new Intent(this, WakeCheckinActivity.class);
                checkin.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                try { startActivity(checkin); } catch (Exception ignored) { }
            }
            return;
        }
        if (!prefs.getBoolean("appBlockingEnabled", true)) return;
        if (!isScheduleActive(prefs) && !isFocusModeActive(prefs)) return;
        if (!isBlocked(packageName, prefs)) return;

        long now = System.currentTimeMillis();
        if (now - lastLaunchAt < 900) return;
        lastLaunchAt = now;

        Intent intent = new Intent(this, BlockActivity.class);
        intent.putExtra("blockedPackage", packageName);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        try { startActivity(intent); } catch (Exception ignored) { }
    }

    private boolean isBlocked(String packageName, SharedPreferences prefs) {
        return contains(prefs.getString("blockedPackages", "[]"), packageName);
    }

    private boolean isEmergencyPackage(String packageName) {
        try {
            android.telecom.TelecomManager telecom = (android.telecom.TelecomManager) getSystemService(TELECOM_SERVICE);
            if (telecom != null && packageName.equals(telecom.getDefaultDialerPackage())) return true;
            if (packageName.equals(android.provider.Telephony.Sms.getDefaultSmsPackage(this))) return true;
            Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            android.content.pm.ResolveInfo resolved = getPackageManager().resolveActivity(home, android.content.pm.PackageManager.MATCH_DEFAULT_ONLY);
            if (resolved != null && resolved.activityInfo != null && packageName.equals(resolved.activityInfo.packageName)) return true;
            android.content.pm.ApplicationInfo info = getPackageManager().getApplicationInfo(packageName, 0);
            if ((info.flags & android.content.pm.ApplicationInfo.FLAG_SYSTEM) != 0 && (packageName.contains("permissioncontroller") || packageName.contains("packageinstaller") || packageName.endsWith(".settings") || packageName.endsWith(".systemui"))) return true;
        } catch (Exception ignored) { }
        return packageName.equals("com.android.phone") ||
            packageName.equals("com.android.server.telecom") ||
            packageName.equals("com.android.dialer") ||
            packageName.equals("com.google.android.dialer") ||
            packageName.equals("com.android.contacts") ||
            packageName.equals("com.android.mms") ||
            packageName.equals("com.google.android.apps.messaging") ||
            packageName.equals("com.android.emergency") ||
            packageName.equals("com.google.android.deskclock") ||
            packageName.equals("com.android.deskclock") ||
            packageName.equals("com.samsung.android.app.clockpackage") ||
            packageName.equals("com.huawei.deskclock") ||
            packageName.equals("com.android.alarmclock") ||
            packageName.equals("com.android.camera2") ||
            packageName.equals("com.google.android.GoogleCamera") ||
            packageName.equals("com.sec.android.app.camera") ||
            packageName.equals("com.huawei.camera") ||
            packageName.equals("com.oppo.camera") ||
            packageName.equals("com.android.settings") ||
            packageName.equals("com.google.android.settings") ||
            packageName.equals("com.android.systemui") ||
            packageName.equals("com.google.android.permissioncontroller") ||
            packageName.equals("com.android.packageinstaller") ||
            packageName.equals("com.google.android.packageinstaller") ||
            packageName.equals("com.android.documentsui") ||
            packageName.equals("com.google.android.documentsui") ||
            packageName.equals("com.google.android.apps.nexuslauncher") ||
            packageName.equals("com.sec.android.app.launcher") ||
            packageName.equals("com.miui.home") ||
            packageName.equals("com.huawei.android.launcher") ||
            packageName.equals("com.coloros.launcher") ||
            packageName.equals("com.vivo.launcher");
    }

    private boolean isAllowed(String packageName, SharedPreferences prefs) {
        return isEmergencyPackage(packageName) || contains(prefs.getString("allowedPackages", "[]"), packageName);
    }

    private boolean isWakeCheckinRequired(SharedPreferences prefs) {
        if (!prefs.getBoolean("wakeCheckinEnabled", false)) return false;
        if (System.currentTimeMillis() < prefs.getLong("wakeCameraActiveUntil", 0L)) return false;
        String today = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(new java.util.Date());
        if (today.equals(prefs.getString("wakeCheckinDate", ""))) return false;
        String wake = prefs.getString("wakeTime", "06:30");
        int wakeMinutes = toMinutes(wake, 6 * 60 + 30);
        Calendar now = Calendar.getInstance();
        int current = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        return current >= wakeMinutes;
    }

    private boolean contains(String json, String value) {
        try {
            JSONArray array = new JSONArray(json);
            for (int i = 0; i < array.length(); i++) {
                if (value.equals(array.optString(i))) return true;
            }
        } catch (Exception ignored) { }
        return false;
    }

    private boolean isFocusModeActive(SharedPreferences prefs) {
        return prefs.getLong("focusModeUntil", 0L) > System.currentTimeMillis();
    }

    private boolean isScheduleActive(SharedPreferences prefs) {
        if (!prefs.getBoolean("scheduleEnabled", true)) return false;
        String start = prefs.getString("scheduleStart", "22:00");
        String end = prefs.getString("scheduleEnd", "06:30");
        int startMinutes = toMinutes(start, 22 * 60);
        int endMinutes = toMinutes(end, 6 * 60 + 30);
        Calendar now = Calendar.getInstance();
        int current = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        int today = now.get(Calendar.DAY_OF_WEEK) - 1; // Sunday = 0
        int previousDay = (today + 6) % 7;
        Set<Integer> days = readDays(prefs.getString("scheduleDays", "[0,1,2,3,4,5,6]"));

        if (startMinutes == endMinutes) return days.contains(today);
        if (startMinutes < endMinutes) {
            return days.contains(today) && current >= startMinutes && current < endMinutes;
        }
        if (current >= startMinutes) return days.contains(today);
        if (current < endMinutes) return days.contains(previousDay);
        return false;
    }

    private int toMinutes(String value, int fallback) {
        try {
            String[] parts = value.split(":");
            return Integer.parseInt(parts[0]) * 60 + Integer.parseInt(parts[1]);
        } catch (Exception ignored) { return fallback; }
    }

    private Set<Integer> readDays(String json) {
        Set<Integer> result = new HashSet<>();
        try {
            JSONArray array = new JSONArray(json);
            for (int i = 0; i < array.length(); i++) result.add(array.getInt(i));
        } catch (Exception ignored) {
            for (int i = 0; i < 7; i++) result.add(i);
        }
        return result;
    }

    @Override
    public void onInterrupt() { }
}