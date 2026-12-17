package com.willian.nextnote;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.widget.RemoteViews;

/** Atalho para os cadernos usados por último. */
public class NotebooksWidget extends WidgetBase {
    @Override
    String kind() {
        return "notebooks";
    }

    @Override
    void render(Context c, AppWidgetManager m, int id) {
        WidgetTheme t = WidgetTheme.of(c, id);
        RemoteViews rv = new RemoteViews(c.getPackageName(), R.layout.widget_list);
        frame(rv, t);
        text(rv, R.id.title, "Cadernos recentes", t.text, t.sp(15));
        text(rv, R.id.empty, "Nenhum caderno ainda", t.sub, t.sp(13));
        text(rv, R.id.plus, "+", t.accent, t.sp(24));
        rv.setViewVisibility(R.id.plus, t.plus ? android.view.View.VISIBLE : android.view.View.GONE);
        rv.setOnClickPendingIntent(R.id.title, NN.openPI(c, id * 10 + 1, "home", null, null));
        rv.setOnClickPendingIntent(R.id.plus, NN.openPI(c, id * 10 + 2, "new", null, null));
        rv.setRemoteAdapter(R.id.list, service(c, ListService.class, id, "notebooks"));
        rv.setEmptyView(R.id.list, R.id.empty);
        rv.setPendingIntentTemplate(R.id.list, NN.template(c, id));
        m.updateAppWidget(id, rv);
    }
}
