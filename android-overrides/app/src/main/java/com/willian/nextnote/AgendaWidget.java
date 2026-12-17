package com.willian.nextnote;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.widget.RemoteViews;

import java.util.Calendar;

/** Agenda do dia: compromissos de hoje, com botão para novo lembrete. */
public class AgendaWidget extends WidgetBase {
    @Override
    String kind() {
        return "agenda";
    }

    @Override
    void render(Context c, AppWidgetManager m, int id) {
        WidgetTheme t = WidgetTheme.of(c, id);
        RemoteViews rv = new RemoteViews(c.getPackageName(), R.layout.widget_list);
        frame(rv, t);
        text(rv, R.id.title, "Hoje · " + titleFor(Calendar.getInstance()), t.text, t.sp(15));
        text(rv, R.id.empty, "Nada marcado para hoje", t.sub, t.sp(13));
        text(rv, R.id.plus, "+", t.accent, t.sp(24));
        rv.setViewVisibility(R.id.plus, t.plus ? android.view.View.VISIBLE : android.view.View.GONE);
        rv.setOnClickPendingIntent(R.id.title, NN.openPI(c, id * 10 + 1, "day", NN.todayKey(), null));
        rv.setOnClickPendingIntent(R.id.plus, NN.openPI(c, id * 10 + 2, "rem", NN.todayKey(), null));
        rv.setRemoteAdapter(R.id.list, service(c, ListService.class, id, "agenda"));
        rv.setEmptyView(R.id.list, R.id.empty);
        rv.setPendingIntentTemplate(R.id.list, NN.template(c, id));
        m.updateAppWidget(id, rv);
    }
}
