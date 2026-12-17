package com.willian.nextnote;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.TypedValue;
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
    static void frame(RemoteViews rv, WidgetTheme t) {
        rv.setInt(R.id.bg, "setColorFilter", t.bg);
        rv.setInt(R.id.bg, "setImageAlpha", t.alpha);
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
