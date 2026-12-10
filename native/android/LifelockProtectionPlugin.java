package com.lifelock.app;

import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import androidx.activity.result.ActivityResult;
import android.os.PowerManager;
import android.provider.Settings;
import android.text.TextUtils;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.List;

@CapacitorPlugin(name = "LifelockProtection")
public class LifelockProtectionPlugin extends Plugin {
    private static final String PREFS = "lifelock_protection";

    @PluginMethod
    public void getInstalledApps(PluginCall call) {
        try {
            PackageManager pm = getContext().getPackageManager();
            Intent launcher = new Intent(Intent.ACTION_MAIN, null);
            launcher.addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> resolved = pm.queryIntentActivities(launcher, 0);
            JSArray apps = new JSArray();
            for (ResolveInfo info : resolved) {
                if (info.activityInfo == null) continue;
                String packageName = info.activityInfo.packageName;
                if (packageName.equals(getContext().getPackageName())) continue;
                JSObject item = new JSObject();
                item.put("packageName", packageName);
                item.put("label", String.valueOf(info.loadLabel(pm)));
                apps.put(item);
            }
            JSObject result = new JSObject();
            result.put("apps", apps);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Não foi possível listar as aplicações instaladas.", error);
        }
    }

    @PluginMethod
    public void saveProtectionSettings(PluginCall call) {
        try {
            JSONObject data = call.getData();
            JSONObject schedule = data.optJSONObject("schedule");
            JSONArray blocked = data.optJSONArray("blockedPackages");
            JSONArray allowed = data.optJSONArray("allowedPackages");
            JSONArray domains = data.optJSONArray("customDomains");
            android.content.SharedPreferences.Editor editor =
                getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
            editor.putBoolean("appBlockingEnabled", data.optBoolean("appBlockingEnabled", true));
            editor.putBoolean("adultFilterEnabled", data.optBoolean("adultFilterEnabled", true));
            editor.putBoolean("strictMode", data.optBoolean("strictMode", false));
            editor.putBoolean("wakeCheckinEnabled", data.optBoolean("wakeCheckinEnabled", false));
            editor.putBoolean("wakePhotoRequired", data.optBoolean("wakePhotoRequired", false));
            editor.putString("wakeTime", data.optString("wakeTime", "06:30"));
            editor.putBoolean("scheduleEnabled", schedule == null || schedule.optBoolean("enabled", true));
            editor.putString("scheduleStart", schedule == null ? "22:00" : schedule.optString("start", "22:00"));
            editor.putString("scheduleEnd", schedule == null ? "06:30" : schedule.optString("end", "06:30"));
            editor.putString("scheduleDays", schedule == null ? "[0,1,2,3,4,5,6]" : schedule.optJSONArray("days") == null ? "[0,1,2,3,4,5,6]" : schedule.optJSONArray("days").toString());
            editor.putString("blockedPackages", blocked == null ? "[]" : blocked.toString());
            editor.putString("allowedPackages", allowed == null ? "[]" : allowed.toString());
            editor.putString("customDomains", domains == null ? "[]" : domains.toString());
            editor.apply();
            call.resolve(new JSObject());
        } catch (Exception error) {
            call.reject("Não foi possível guardar as regras de proteção.", error);
        }
    }

    @PluginMethod
    public void getProtectionStatus(PluginCall call) {
        android.content.SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSObject result = new JSObject();
        result.put("privateDnsActive", isFamilyPrivateDnsActive());
        result.put("uninstallProtection", isDeviceAdminActive());
        result.put("accessibilityEnabled", isAccessibilityEnabled());
        result.put("adultFilterEnabled", prefs.getBoolean("adultFilterEnabled", true));
        result.put("appBlockingEnabled", prefs.getBoolean("appBlockingEnabled", true));
        result.put("strictMode", prefs.getBoolean("strictMode", false));
        result.put("blockedCount", countJsonArray(prefs.getString("blockedPackages", "[]")));
        result.put("focusModeActive", prefs.getLong("focusModeUntil", 0L) > System.currentTimeMillis());
        call.resolve(result);
    }

    @PluginMethod
    public void setUninstallProtection(PluginCall call) {
        boolean enable = call.getBoolean("enabled", false);
        DevicePolicyManager manager = (DevicePolicyManager) getContext().getSystemService(Context.DEVICE_POLICY_SERVICE);
        ComponentName admin = new ComponentName(getContext(), LifelockDeviceAdminReceiver.class);
        if (enable && manager.isAdminActive(admin)) {
            JSObject result = new JSObject();
            result.put("active", true);
            call.resolve(result);
            return;
        }
        if (enable) {
            Intent intent = new Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN);
            intent.putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, admin);
            intent.putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                "O Android pedirá consentimento. Com a proteção ativa, desative o administrador nas Definições antes de remover o LIFELOCK.");
            startActivityForResult(call, intent, "handleDeviceAdminRequest");
            return;
        }
        if (manager.isAdminActive(admin)) manager.removeActiveAdmin(admin);
        JSObject result = new JSObject();
        result.put("active", manager.isAdminActive(admin));
        call.resolve(result);
    }

    @ActivityCallback
    private void handleDeviceAdminRequest(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject response = new JSObject();
        response.put("active", isDeviceAdminActive());
        call.resolve(response);
    }

    @PluginMethod
    public void setFocusMode(PluginCall call) {
        try {
            long until = call.getData().optLong("until", 0L);
            getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putLong("focusModeUntil", Math.max(0L, until)).apply();
            JSObject result = new JSObject();
            result.put("active", until > System.currentTimeMillis());
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Não foi possível atualizar o modo foco.", error);
        }
    }

    @PluginMethod
    public void openPrivateDnsSettings(PluginCall call) {
        Intent intent = new Intent("android.settings.PRIVATE_DNS_SETTINGS");
        if (intent.resolveActivity(getContext().getPackageManager()) == null) {
            intent = new Intent(Settings.ACTION_WIRELESS_SETTINGS);
        }
        openSettings(call, intent);
    }

    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        openSettings(call, new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
    }

    @PluginMethod
    public void openBatterySettings(PluginCall call) {
        openSettings(call, new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
        intent.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
        openSettings(call, intent);
    }

    private void openSettings(PluginCall call, Intent intent) {
        try {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve(new JSObject());
        } catch (Exception error) {
            call.reject("Não foi possível abrir as definições do Android.", error);
        }
    }

    private boolean isDeviceAdminActive() {
        DevicePolicyManager manager = (DevicePolicyManager) getContext().getSystemService(Context.DEVICE_POLICY_SERVICE);
        return manager.isAdminActive(new ComponentName(getContext(), LifelockDeviceAdminReceiver.class));
    }

    private boolean isFamilyPrivateDnsActive() {
        if (android.os.Build.VERSION.SDK_INT < 28) return false;
        try {
            String mode = Settings.Global.getString(getContext().getContentResolver(), "private_dns_mode");
            String hostname = Settings.Global.getString(getContext().getContentResolver(), "private_dns_specifier");
            return "hostname".equals(mode) && "family.cloudflare-dns.com".equalsIgnoreCase(hostname);
        } catch (Exception ignored) {
            return false;
        }
    }

    private boolean isAccessibilityEnabled() {
        String enabled = Settings.Secure.getString(
            getContext().getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        );
        if (TextUtils.isEmpty(enabled)) return false;
        ComponentName component = new ComponentName(getContext(), AppGuardAccessibilityService.class);
        TextUtils.SimpleStringSplitter splitter = new TextUtils.SimpleStringSplitter(':');
        splitter.setString(enabled);
        for (String service : splitter) {
            if (component.flattenToString().equalsIgnoreCase(service)) return true;
        }
        return false;
    }

    private int countJsonArray(String value) {
        try { return new JSONArray(value).length(); } catch (Exception ignored) { return 0; }
    }
}