package com.willian.nextnote;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/** Base dos cinco widgets: atualiza, trata cliques e responde às mudanças de dia. */
public abstract class WidgetBase extends AppWidgetProvider {
    static final String[] MESES = {"janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"};
    static final String[] DIAS = {"dom", "seg", "ter", "qua", "qui", "sex", "sáb"};
    static final String ACT_NAV = "com.willian.nextnote.MONTH_NAV";

    abstract String kind();

    abstract void render(Context c, AppWidgetManager m, int id);

    static Class<?> classFor(String k) {
        if ("upcoming".equals(k)) return UpcomingWidget.class;
        if ("month".equals(k)) return MonthWidget.class;
        if ("notebooks".equals(k)) return NotebooksWidget.class;
        if ("quick".equals(k)) return QuickWidget.class;
        return AgendaWidget.class;
    }

    static JSONObject snapshot(Context c) {
        try {
            return new JSONObject(NN.sp(c).getString("wd_snapshot", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    /** Atualiza todos os widgets do app (chamado depois que o app grava dados novos). */
    static void refreshAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        String[] ks = {"agenda", "upcoming", "month", "notebooks", "quick"};
        for (String k : ks) {
            ComponentName cn = new ComponentName(c, classFor(k));
            int[] ids = m.getAppWidgetIds(cn);
            if (ids.length == 0) continue;
            Intent i = new Intent(c, classFor(k));
            i.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
            c.sendBroadcast(i);
            m.notifyAppWidgetViewDataChanged(ids, R.id.list);
            m.notifyAppWidgetViewDataChanged(ids, R.id.grid);
        }
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) {
            try {
                render(c, m, id);
            } catch (Exception ignored) {
            }
        }
        m.notifyAppWidgetViewDataChanged(ids, R.id.list);
        m.notifyAppWidgetViewDataChanged(ids, R.id.grid);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, android.os.Bundle o) {
        onUpdate(c, m, new int[]{id});
    }

    @Override
    public void onReceive(Context c, Intent in) {
        String a = in.getAction();
        if (Intent.ACTION_DATE_CHANGED.equals(a) || Intent.ACTION_TIME_CHANGED.equals(a) || Intent.ACTION_TIMEZONE_CHANGED.equals(a)) {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            onUpdate(c, m, m.getAppWidgetIds(new ComponentName(c, getClass())));
            return;
        }
        if (ACT_NAV.equals(a)) {
            int id = in.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0);
            int d = in.getIntExtra("delta", 0);
            android.content.SharedPreferences p = WidgetTheme.prefs(c, id);
            p.edit().putInt("off", d == 0 ? 0 : p.getInt("off", 0) + d).apply();
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            onUpdate(c, m, new int[]{id});
            return;
        }
        super.onReceive(c, in);
    }

    @Override
    public void onDeleted(Context c, int[] ids) {
        for (int id : ids) c.deleteSharedPreferences("wd_" + id);
    }

    // ---------------------------------------------------------------- ajudantes de desenho
    static int px(Context c, float dp) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, dp, c.getResources().getDisplayMetrics()));
    }

    /** Fundo (cor, opacidade, cantos), borda opcional e margem interna do widget. */
    static void frame(Context c, RemoteViews rv, WidgetTheme t) {
        int r = t.res.getIdentifier("wd_bg_r" + t.radius, "drawable", t.pkg);
        if (r != 0) rv.setImageViewResource(R.id.bg, r);
        rv.setInt(R.id.bg, "setColorFilter", t.bg);
        rv.setInt(R.id.bg, "setImageAlpha", t.alpha);
        int bd = t.res.getIdentifier("bd", "id", t.pkg);
        if (bd != 0) {
            int bdr = t.borderW > 0 ? t.res.getIdentifier("wd_bd_r" + t.radius + "_w" + t.borderW, "drawable", t.pkg) : 0;
            if (bdr != 0) {
                rv.setImageViewResource(bd, bdr);
                rv.setInt(bd, "setColorFilter", t.border | 0xFF000000);
                rv.setInt(bd, "setImageAlpha", Color.alpha(t.border) == 0 ? 255 : Color.alpha(t.border));
                rv.setViewVisibility(bd, View.VISIBLE);
            } else {
                rv.setViewVisibility(bd, View.GONE);
            }
        }
        int pd = t.res.getIdentifier("pad", "id", t.pkg);
        if (pd != 0) {
            int p = px(c, WidgetTheme.BOX_PAD[t.pad]);
            rv.setViewPadding(pd, p, p, p, p);
        }
    }

    /** Cabeçalho comum das listas: título (automático ou o escolhido), botão + e mensagem de lista vazia. */
    static void header(RemoteViews rv, WidgetTheme t, String autoTitle, String empty) {
        String ttl = !t.title.trim().isEmpty() ? t.title.trim() : autoTitle;
        text(rv, R.id.title, t.showTitle ? ttl : "", t.text, t.tsp(15));
        text(rv, R.id.empty, empty, t.sub, t.sp(13));
        text(rv, R.id.plus, "+", t.accent, t.tsp(24));
        rv.setViewVisibility(R.id.plus, t.plus ? View.VISIBLE : View.GONE);
    }

    static void text(RemoteViews rv, int viewId, String s, int color, float sp) {
        rv.setTextViewText(viewId, s);
        rv.setTextColor(viewId, color);
        rv.setTextViewTextSize(viewId, TypedValue.COMPLEX_UNIT_SP, sp);
    }

    static Intent service(Context c, Class<?> cls, int id, String kind) {
        Intent i = new Intent(c, cls);
        i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
        i.putExtra("kind", kind);
        i.setData(Uri.parse("nextnote://svc/" + kind + "/" + id));
        return i;
    }

    static String two(int n) {
        return String.format(Locale.US, "%02d", n);
    }

    static String titleFor(Calendar c) {
        return DIAS[c.get(Calendar.DAY_OF_WEEK) - 1] + ", " + c.get(Calendar.DAY_OF_MONTH) + " de " + MESES[c.get(Calendar.MONTH)];
    }
}
