package com.willian.nextnote;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.content.res.Resources;
import android.graphics.Color;

/** Opções de aparência e conteúdo de um widget (cada widget tem as suas, gravadas por id). */
final class WidgetTheme {
    static final int[] RADII = {0, 10, 16, 22, 32};          // dp, índice gravado em "radius"
    static final int[] ROW_PAD = {2, 5, 9};                  // dp, "spc": compacto, normal, amplo
    static final int[] BOX_PAD = {4, 9, 16};                 // dp, "pad": margem interna
    static final String[] KEYS_LOOK = {"theme", "cbg", "txc", "accent", "opacity", "radius", "bdw", "bdc", "szp", "tsz", "spc", "pad"};

    int bg, text, sub, accent, alpha, szp, tsz, days, weekStart, radius, borderW, border, spc, pad, maxItems, adays, dnLen, tileA;
    boolean showDone, plus, weeks, showTitle, showDate, time, note, chip, dots, wkend, arrows, others, labels, desc, byName;
    String title = "";
    String[] qa = {"new", "day", "agenda", "rem"};
    Resources res;
    String pkg;

    static SharedPreferences prefs(Context c, int id) {
        return c.getSharedPreferences("wd_" + id, Context.MODE_PRIVATE);
    }

    static WidgetTheme of(Context c, int id) {
        return fromPrefs(c, prefs(c, id));
    }

    static WidgetTheme fromPrefs(Context c, SharedPreferences p) {
        WidgetTheme t = new WidgetTheme();
        t.res = c.getResources();
        t.pkg = c.getPackageName();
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
        } else if ("paper".equals(th)) {
            t.bg = Color.parseColor("#FBF7EE");
            t.text = Color.parseColor("#2B2620");
            t.sub = Color.parseColor("#7A7367");
        } else if ("navy".equals(th)) {
            t.bg = Color.parseColor("#0F1B33");
            t.text = Color.parseColor("#EAF0FF");
            t.sub = Color.parseColor("#93A4C7");
        } else if ("graphite".equals(th)) {
            t.bg = Color.parseColor("#2A2D33");
            t.text = Color.parseColor("#F1F3F8");
            t.sub = Color.parseColor("#A4A9B3");
        } else if ("custom".equals(th)) {
            t.bg = p.getInt("cbg", Color.parseColor("#FFFFFF")) | 0xFF000000;
            boolean light = lum(t.bg) > 0.55f;
            t.text = light ? Color.parseColor("#1B1F2A") : Color.parseColor("#F1F3F8");
            t.sub = blend(t.text, t.bg, 0.42f);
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
        int txc = p.getInt("txc", 0);
        if (txc != 0) {
            t.text = txc | 0xFF000000;
            t.sub = blend(t.text, t.bg, 0.40f);
        }
        t.accent = p.getInt("accent", Color.parseColor("#534AB7"));
        // sobre fundo escuro, o roxo precisa clarear para continuar legível
        if (lum(t.bg) < 0.5f && lum(t.accent) < 0.18f) t.accent = blend(t.accent, Color.WHITE, 0.45f);
        int op = p.getInt("opacity", "transparent".equals(th) ? 40 : 100);
        t.alpha = Math.round(255f * op / 100f);
        // "size" (0,1,2) vem das versões antigas; "szp" é a porcentagem
        int oldSize = p.getInt("size", 1);
        t.szp = p.getInt("szp", oldSize == 0 ? 88 : oldSize == 2 ? 118 : 100);
        t.tsz = p.getInt("tsz", t.szp);
        t.radius = clamp(p.getInt("radius", 3), 0, RADII.length - 1);
        t.borderW = clamp(p.getInt("bdw", 0), 0, 3);
        t.border = p.getInt("bdc", Color.parseColor("#33808080"));
        t.spc = clamp(p.getInt("spc", 1), 0, 2);
        t.pad = clamp(p.getInt("pad", 1), 0, 2);
        t.days = p.getInt("days", 7);
        t.adays = p.getInt("adays", 0);
        t.maxItems = p.getInt("max", 0);
        t.weekStart = p.getInt("wk", 0);
        t.showDone = p.getBoolean("done", true);
        t.plus = p.getBoolean("plus", true);
        t.weeks = p.getBoolean("weeks", true);
        t.showTitle = p.getBoolean("ttlOn", true);
        t.showDate = p.getBoolean("ttlDate", true);
        t.title = p.getString("ttl", "");
        t.time = p.getBoolean("time", true);
        t.note = p.getBoolean("note", true);
        t.chip = p.getBoolean("chip", true);
        t.dots = p.getBoolean("dots", true);
        t.wkend = p.getBoolean("wkend", false);
        t.arrows = p.getBoolean("arrows", true);
        t.others = p.getBoolean("others", true);
        t.dnLen = p.getInt("dnLen", 1);
        t.labels = p.getBoolean("labels", true);
        t.tileA = p.getInt("tileA", 18);
        t.desc = p.getBoolean("desc", false);
        t.byName = p.getBoolean("byName", false);
        String[] def = {"new", "day", "agenda", "rem"};
        for (int i = 0; i < 4; i++) t.qa[i] = p.getString("qa" + (i + 1), def[i]);
        return t;
    }

    static int clamp(int v, int lo, int hi) {
        return Math.max(lo, Math.min(hi, v));
    }

    /** Tamanho do texto do corpo, em sp. */
    float sp(float base) {
        return base * szp / 100f;
    }

    /** Tamanho do título, em sp. */
    float tsp(float base) {
        return base * tsz / 100f;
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
