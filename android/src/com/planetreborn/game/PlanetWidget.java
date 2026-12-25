package com.planetreborn.game;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.widget.RemoteViews;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * O planeta na tela inicial: a imagem e os números do último salvamento.
 * Nada roda com o jogo fechado; o próprio jogo manda o retrato novo cada vez que salva.
 */
public class PlanetWidget extends AppWidgetProvider {
    private static final String PREFS = "widget", PICTURE = "widget.png";

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) draw(c, m, id);
    }

    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) {
        draw(c, m, id);
    }

    /** Guarda o retrato que o jogo mandou e redesenha os widgets que existirem. */
    static boolean store(Context c, String base64, String json) {
        if (base64 == null || json == null || base64.length() > 2000000 || json.length() > 2000) return false;
        File part = new File(c.getFilesDir(), PICTURE + ".part");
        try {
            JSONObject o = new JSONObject(json);
            byte[] png = Base64.decode(base64, Base64.DEFAULT);
            if (png.length < 8 || (png[0] & 0xFF) != 0x89 || png[1] != 'P') return false; // só PNG
            FileOutputStream f = new FileOutputStream(part);
            try { f.write(png); } finally { f.close(); }
            if (!part.renameTo(new File(c.getFilesDir(), PICTURE))) return false;
            prefs(c).edit().putString("name", o.optString("name")).putInt("rest", o.optInt("rest")).putString("line", o.optString("line")).apply();
        } catch (JSONException e) {
            return false;
        } catch (IOException e) {
            return false;
        } catch (IllegalArgumentException e) {
            return false;
        }
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        if (m == null) return true;
        for (int id : m.getAppWidgetIds(new ComponentName(c, PlanetWidget.class))) draw(c, m, id);
        return true;
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static void draw(Context c, AppWidgetManager m, int id) {
        Bundle o = m.getAppWidgetOptions(id);
        int w = o == null ? 0 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = o == null ? 0 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        // Quadrado ou em pé: planeta em cima e texto embaixo.
        RemoteViews v = new RemoteViews(c.getPackageName(), h >= 140 && h * 10 > w * 9 ? R.layout.widget_tall : R.layout.widget_wide);
        // Encolhido para uma linha só: fica o essencial, sem texto cortado.
        v.setViewVisibility(R.id.w_line, h > 0 && h < 108 ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.w_bar, h > 0 && h < 78 ? View.GONE : View.VISIBLE);
        SharedPreferences p = prefs(c);
        String name = p.getString("name", "");
        if (!name.isEmpty()) {
            int rest = p.getInt("rest", 0);
            v.setTextViewText(R.id.w_name, name);
            v.setTextViewText(R.id.w_rest, c.getString(R.string.widget_rest, rest));
            v.setProgressBar(R.id.w_bar, 100, rest, false);
            v.setTextViewText(R.id.w_line, p.getString("line", ""));
            Bitmap b = BitmapFactory.decodeFile(new File(c.getFilesDir(), PICTURE).getPath());
            if (b != null) v.setImageViewBitmap(R.id.w_planet, b);
        }
        Intent open = new Intent(c, GameActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        v.setOnClickPendingIntent(android.R.id.background, PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        m.updateAppWidget(id, v);
    }
}
