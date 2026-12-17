package com.willian.nextnote;

import android.appwidget.AppWidgetManager;
import android.content.Context;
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
        frame(rv, t);
        int[] tb = {R.id.tb1, R.id.tb2, R.id.tb3, R.id.tb4};
        int[] ic = {R.id.ic1, R.id.ic2, R.id.ic3, R.id.ic4};
        int[] lb = {R.id.lb1, R.id.lb2, R.id.lb3, R.id.lb4};
        int[] q = {R.id.q1, R.id.q2, R.id.q3, R.id.q4};
        String[] names = {"Nova nota", "Hoje", "Agenda", "Lembrete"};
        String[][] act = {{"new", null}, {"day", NN.todayKey()}, {"agenda", null}, {"rem", NN.todayKey()}};
        for (int i = 0; i < 4; i++) {
            rv.setInt(tb[i], "setColorFilter", t.accent);
            rv.setInt(tb[i], "setImageAlpha", 46);
            rv.setInt(ic[i], "setColorFilter", t.accent);
            text(rv, lb[i], names[i], t.text, t.sp(12));
            rv.setOnClickPendingIntent(q[i], NN.openPI(c, id * 10 + i, act[i][0], act[i][1], null));
        }
        m.updateAppWidget(id, rv);
    }
}
