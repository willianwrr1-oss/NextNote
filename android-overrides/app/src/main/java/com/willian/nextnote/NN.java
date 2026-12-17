package com.willian.nextnote;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/** Utilidades comuns: preferências, chaves de data e intents de abertura do app. */
final class NN {
    static final String ACTION_OPEN = "com.willian.nextnote.OPEN";
    static final String CH_REM = "nn_lembretes";

    private NN() {}

    static SharedPreferences sp(Context c) {
        return c.getSharedPreferences("nextnote", Context.MODE_PRIVATE);
    }

    static String key(Calendar c) {
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    static String todayKey() {
        return key(Calendar.getInstance());
    }

    static int immutable() {
        return Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0;
    }

    static int mutable() {
        return Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
    }

    /** Intent que abre o app já apontando para uma tela (dia, caderno, nota rápida...). */
    static Intent openIntent(Context c, String open, String key, String id) {
        Intent i = new Intent(c, MainActivity.class);
        i.setAction(ACTION_OPEN);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        i.putExtra("nn_open", open);
        if (key != null) i.putExtra("nn_key", key);
        if (id != null) i.putExtra("nn_id", id);
        // dados únicos: sem isso o Android reaproveita o PendingIntent e perde os extras
        i.setData(Uri.parse("nextnote://open/" + open + "/" + (key == null ? "" : key) + "/" + (id == null ? "" : id)));
        return i;
    }

    static PendingIntent openPI(Context c, int req, String open, String key, String id) {
        return PendingIntent.getActivity(c, req, openIntent(c, open, key, id), PendingIntent.FLAG_UPDATE_CURRENT | immutable());
    }

    /** Modelo de PendingIntent para listas: cada linha acrescenta seus extras com setOnClickFillInIntent. */
    static PendingIntent template(Context c, int widgetId) {
        Intent i = new Intent(c, MainActivity.class);
        i.setAction(ACTION_OPEN);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        i.setData(Uri.parse("nextnote://tpl/" + widgetId));
        return PendingIntent.getActivity(c, 7000 + widgetId, i, PendingIntent.FLAG_UPDATE_CURRENT | mutable());
    }

    /** Lê do Intent a ação pedida por widget ou notificação. */
    static JSONObject launchFrom(Intent i) {
        try {
            if (i == null || !i.hasExtra("nn_open")) return null;
            JSONObject o = new JSONObject();
            o.put("open", i.getStringExtra("nn_open"));
            if (i.hasExtra("nn_key")) o.put("key", i.getStringExtra("nn_key"));
            if (i.hasExtra("nn_id")) o.put("id", i.getStringExtra("nn_id"));
            return o;
        } catch (Exception e) {
            return null;
        }
    }

    // ---- ações feitas fora do app (ex.: "Concluir" na notificação), entregues ao JS quando ele abrir ----
    static synchronized void addPending(Context c, JSONObject a) {
        try {
            JSONArray arr = new JSONArray(sp(c).getString("pending", "[]"));
            arr.put(a);
            sp(c).edit().putString("pending", arr.toString()).apply();
        } catch (Exception ignored) {
        }
    }

    static synchronized JSONArray takePending(Context c) {
        try {
            JSONArray arr = new JSONArray(sp(c).getString("pending", "[]"));
            sp(c).edit().remove("pending").apply();
            return arr;
        } catch (Exception e) {
            return new JSONArray();
        }
    }
}
