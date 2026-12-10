package com.lifelock.app;

import android.app.admin.DeviceAdminReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

public class LifelockDeviceAdminReceiver extends DeviceAdminReceiver {
    @Override
    public CharSequence onDisableRequested(Context context, Intent intent) {
        return "Está a desativar a barreira de remoção do LIFELOCK. O utilizador ainda pode continuar nas Definições do Android.";
    }

    @Override
    public void onDisabled(Context context, Intent intent) {
        SharedPreferences prefs = context.getSharedPreferences("lifelock_protection", Context.MODE_PRIVATE);
        prefs.edit().putBoolean("uninstallProtection", false).apply();
    }
}
