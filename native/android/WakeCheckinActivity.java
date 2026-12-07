package com.lifelock.app;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.provider.MediaStore;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class WakeCheckinActivity extends Activity {
    private static final int PHOTO_REQUEST = 4107;
    private boolean photoRequired = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        SharedPreferences prefs = getSharedPreferences("lifelock_protection", MODE_PRIVATE);
        photoRequired = prefs.getBoolean("wakePhotoRequired", false);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(30, 44, 30, 44);
        root.setBackgroundColor(Color.rgb(13, 26, 43));

        TextView brand = new TextView(this);
        brand.setText("LIFELOCK");
        brand.setTextColor(Color.rgb(103, 170, 255));
        brand.setTextSize(14);
        brand.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        brand.setLetterSpacing(0.18f);
        root.addView(brand);

        TextView title = new TextView(this);
        title.setText("Bom dia. Primeiro, cuide de si.");
        title.setTextColor(Color.WHITE);
        title.setTextSize(27);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        title.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams titleParams = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        titleParams.topMargin = 34;
        root.addView(title, titleParams);

        TextView description = new TextView(this);
        description.setText(photoRequired
            ? "Antes de abrir as aplicações, tire uma fotografia que confirme o seu compromisso: já se levantou, preparou-se ou iniciou a sua leitura."
            : "Antes de começar a navegar, faça o seu primeiro check-in do dia. Já saiu da cama e está pronto para começar?");
        description.setTextColor(Color.rgb(190, 204, 219));
        description.setTextSize(16);
        description.setGravity(Gravity.CENTER);
        description.setLineSpacing(7, 1f);
        LinearLayout.LayoutParams descriptionParams = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        descriptionParams.topMargin = 18;
        root.addView(description, descriptionParams);

        Button photo = new Button(this);
        photo.setText("Tirar foto de comprovação");
        photo.setTextColor(Color.rgb(7, 33, 27));
        photo.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(89, 220, 174)));
        LinearLayout.LayoutParams buttonParams = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        buttonParams.topMargin = 38;
        root.addView(photo, buttonParams);
        photo.setOnClickListener(v -> openCamera());

        if (!photoRequired) {
            Button done = new Button(this);
            done.setText("Já me levantei");
            done.setTextColor(Color.WHITE);
            done.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(42, 65, 91)));
            LinearLayout.LayoutParams doneParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
            );
            doneParams.topMargin = 12;
            root.addView(done, doneParams);
            done.setOnClickListener(v -> complete("self"));
        }

        TextView note = new TextView(this);
        note.setText(photoRequired
            ? "A fotografia é uma confirmação pessoal; o LIFELOCK não a envia nem valida automaticamente o conteúdo."
            : "Este check-in é um compromisso consigo. As chamadas e mensagens essenciais continuam disponíveis.");
        note.setTextColor(Color.rgb(130, 151, 174));
        note.setTextSize(11);
        note.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams noteParams = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        noteParams.topMargin = 26;
        root.addView(note, noteParams);

        setContentView(root);
    }

    private void openCamera() {
        Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        if (camera.resolveActivity(getPackageManager()) == null) {
            Toast.makeText(this, "Não foi encontrada uma aplicação de câmara.", Toast.LENGTH_LONG).show();
            return;
        }
        try {
            getSharedPreferences("lifelock_protection", MODE_PRIVATE).edit()
                .putLong("wakeCameraActiveUntil", System.currentTimeMillis() + 120000L)
                .apply();
            startActivityForResult(camera, PHOTO_REQUEST);
        } catch (Exception error) {
            Toast.makeText(this, "Não foi possível abrir a câmara.", Toast.LENGTH_LONG).show();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == PHOTO_REQUEST) {
            getSharedPreferences("lifelock_protection", MODE_PRIVATE).edit().remove("wakeCameraActiveUntil").apply();
            if (resultCode == RESULT_OK) complete("photo");
            else Toast.makeText(this, "A fotografia não foi concluída. Tente novamente.", Toast.LENGTH_SHORT).show();
        }
    }

    private void complete(String method) {
        String date = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        getSharedPreferences("lifelock_protection", MODE_PRIVATE).edit()
            .putString("wakeCheckinDate", date)
            .putString("wakeCheckinMethod", method)
            .remove("wakeCameraActiveUntil")
            .apply();
        Toast.makeText(this, "Check-in concluído. Bom dia!", Toast.LENGTH_SHORT).show();
        finish();
    }

    @Override
    public void onBackPressed() {
        Toast.makeText(this, "Conclua o check-in para continuar.", Toast.LENGTH_SHORT).show();
    }
}