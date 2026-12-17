package com.willian.nextnote;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;

/** Opções de aparência de um widget (cada widget tem as suas, gravadas por id). */
final class WidgetTheme {
    int bg, text, sub, accent, alpha, size, days, weekStart;
    boolean showDone, plus, weeks;

    static SharedPreferences prefs(Context c, int id) {
        return c.getSharedPreferences("wd_" + id, Context.MODE_PRIVATE);
    }

    static WidgetTheme of(Context c, int id) {
        SharedPreferences p = prefs(c, id);
        WidgetTheme t = new WidgetTheme();
        String th = p.getString("theme", "auto");
        boolean night = (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        if ("light".equals(th) || ("auto".equals(th) && !night)) {
            t.bg = Color.parseColor("#FFFFFF");
            t.text = Color.parseColor("#1B1F2A");
            t.sub = Color.parseColor("#6B7280");
        } else if ("black".equals(th)) {
            t.bg = Color.BLACK;
            t.text = Color.parseColor("#F4F5F8");
            t.sub = Color.parseColor("#A0A7B4");
        } else {
            t.bg = Color.parseColor("#1B2029");
            t.text = Color.parseColor("#F1F3F8");
            t.sub = Color.parseColor("#9AA3B2");
        }
        if ("transparent".equals(th)) {
            t.bg = Color.BLACK;
            t.text = Color.WHITE;
            t.sub = Color.parseColor("#D5D9E0");
        }
        t.accent = p.getInt("accent", Color.parseColor("#534AB7"));
        // sobre fundo escuro, o roxo precisa clarear para continuar legível
        if (t.bg != Color.WHITE && lum(t.accent) < 0.18f) t.accent = blend(t.accent, Color.WHITE, 0.45f);
        int op = p.getInt("opacity", "transparent".equals(th) ? 40 : 100);
        t.alpha = Math.round(255f * op / 100f);
        t.size = p.getInt("size", 1);
        t.days = p.getInt("days", 7);
        t.weekStart = p.getInt("wk", 0);
        t.showDone = p.getBoolean("done", true);
        t.plus = p.getBoolean("plus", true);
        t.weeks = p.getBoolean("weeks", true);
        return t;
    }

    /** Tamanho de texto base em sp: pequeno, médio e grande. */
    float sp(float base) {
        return base * (size == 0 ? 0.88f : size == 2 ? 1.18f : 1f);
    }

    static float lum(int c) {
        return (0.2126f * Color.red(c) + 0.7152f * Color.green(c) + 0.0722f * Color.blue(c)) / 255f;
    }

    static int blend(int a, int b, float t) {
        return Color.rgb(Math.round(Color.red(a) * (1 - t) + Color.red(b) * t),
                Math.round(Color.green(a) * (1 - t) + Color.green(b) * t),
                Math.round(Color.blue(a) * (1 - t) + Color.blue(b) * t));
    }
}
