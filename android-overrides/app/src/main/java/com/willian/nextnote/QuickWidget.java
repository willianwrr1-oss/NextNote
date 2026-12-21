package com.willian.nextnote;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;

/** Nota rápida: quatro botões de ação direta. */
public class QuickWidget extends WidgetBase {
    @Override
    String kind() {
        return "quick";
    }

    @Override
    void render(Context c, AppWidgetManager m, int id) {
        WidgetTheme t = WidgetTheme.of(c, id);
        RemoteViews rv = new RemoteViews(c.getPackageName(), R.layout.widget_quick);
        frame(c, rv, t);
        int[] tb = {R.id.tb1, R.id.tb2, R.id.tb3, R.id.tb4};
        int[] ic = {R.id.ic1, R.id.ic2, R.id.ic3, R.id.ic4};
        int[] lb = {R.id.lb1, R.id.lb2, R.id.lb3, R.id.lb4};
        int[] q = {R.id.q1, R.id.q2, R.id.q3, R.id.q4};
        for (int i = 0; i < 4; i++) {
            String a = t.qa[i];
            if ("none".equals(a)) {
                rv.setViewVisibility(q[i], View.GONE);
                continue;
            }
            rv.setViewVisibility(q[i], View.VISIBLE);
            String name = "day".equals(a) ? "Hoje" : "agenda".equals(a) ? "Agenda" : "rem".equals(a) ? "Lembrete" : "Nova nota";
            int icon = "day".equals(a) ? R.drawable.ic_w_2 : "agenda".equals(a) ? R.drawable.ic_w_3 : "rem".equals(a) ? R.drawable.ic_w_4 : R.drawable.ic_w_1;
            String key = "day".equals(a) || "rem".equals(a) ? NN.todayKey() : null;
            rv.setInt(tb[i], "setColorFilter", t.accent);
            rv.setInt(tb[i], "setImageAlpha", Math.round(255f * t.tileA / 100f));
            rv.setImageViewResource(ic[i], icon);
            rv.setInt(ic[i], "setColorFilter", t.accent);
            text(rv, lb[i], t.labels ? name : "", t.text, t.sp(12));
            rv.setViewVisibility(lb[i], t.labels ? View.VISIBLE : View.GONE);
            rv.setOnClickPendingIntent(q[i], NN.openPI(c, id * 10 + i, a, key, null));
        }
        m.updateAppWidget(id, rv);
    }
}
