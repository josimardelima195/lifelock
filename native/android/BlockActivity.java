package com.lifelock.app;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

public class BlockActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        String blockedPackage = getIntent().getStringExtra("blockedPackage");
        String appName = "Esta aplicação";
        try {
            if (blockedPackage != null) {
                appName = String.valueOf(getPackageManager().getApplicationLabel(
                    getPackageManager().getApplicationInfo(blockedPackage, 0)
                ));
            }
        } catch (Exception ignored) { }

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(32, 48, 32, 48);
        root.setBackgroundColor(Color.rgb(13, 26, 43));

        TextView brand = new TextView(this);
        brand.setText("LIFELOCK");
        brand.setTextColor(Color.rgb(100, 220, 177));
        brand.setTextSize(14);
        brand.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        brand.setLetterSpacing(0.18f);
        root.addView(brand);

        TextView title = new TextView(this);
        title.setText("Escolheu proteger o seu tempo.");
        title.setTextColor(Color.WHITE);
        title.setTextSize(27);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        title.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams titleParams = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        titleParams.topMargin = 36;
        root.addView(title, titleParams);

        TextView message = new TextView(this);
        message.setText(appName + " está bloqueada durante o horário que definiu. Faça uma pausa e volte ao que realmente importa.");
        message.setTextColor(Color.rgb(190, 204, 219));
        message.setTextSize(16);
        message.setGravity(Gravity.CENTER);
        message.setLineSpacing(8, 1f);
        LinearLayout.LayoutParams messageParams = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        messageParams.topMargin = 20;
        root.addView(message, messageParams);

        Button back = new Button(this);
        back.setText("Voltar ao que importa");
        back.setTextColor(Color.rgb(7, 33, 27));
        back.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(89, 220, 174)));
        LinearLayout.LayoutParams buttonParams = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        buttonParams.topMargin = 42;
        root.addView(back, buttonParams);
        back.setOnClickListener(v -> {
            android.content.Intent home = new android.content.Intent(android.content.Intent.ACTION_MAIN);
            home.addCategory(android.content.Intent.CATEGORY_HOME);
            home.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
            try { startActivity(home); } catch (Exception ignored) { }
            finish();
        });

        setContentView(root);
    }
}